"""Fetch a company's latest 10-K and reported financials from SEC EDGAR.

The SEC asks automated clients to identify themselves and to stay under
10 requests per second. Set SEC_USER_AGENT to something like
"Your Name your.email@example.com".
"""

from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, TypeVar

import requests

from .sections import Section, filing_sections

TICKERS_URL = "https://www.sec.gov/files/company_tickers.json"
SUBMISSIONS_URL = "https://data.sec.gov/submissions/CIK{cik:010d}.json"
FACTS_URL = "https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json"
DOCUMENT_URL = "https://www.sec.gov/Archives/edgar/data/{cik}/{accession}/{document}"
PAUSE_SECONDS = 0.25

T = TypeVar("T")


class EdgarError(RuntimeError):
    pass


@dataclass(frozen=True)
class Filing:
    cik: int
    company: str
    ticker: str
    accession: str      # 0000320193-26-000026
    filed: str          # YYYY-MM-DD
    period: str         # fiscal year end, YYYY-MM-DD
    url: str


def user_agent() -> str:
    value = os.environ.get("SEC_USER_AGENT", "").strip()
    if not value:
        raise EdgarError(
            "Set SEC_USER_AGENT to your name and contact email, for example:\n"
            '  export SEC_USER_AGENT="Jane Doe jane@example.com"\n'
            "The SEC rejects automated requests that do not identify themselves."
        )
    return value


# Readers turn a reply into what the program needs, or raise ValueError. A reply
# is saved only after its reader accepts it.

def _read_json(raw: bytes) -> dict:
    try:
        return json.loads(raw)
    except ValueError as problem:
        raise ValueError("the reply was not JSON; try again in a few minutes") from problem


def _read_tickers(raw: bytes) -> list[tuple[str, int, str]]:
    """(ticker, CIK, company name) for every registrant."""
    try:
        rows = [(row["ticker"].upper(), int(row["cik_str"]), row["title"]) for row in _read_json(raw).values()]
    except (AttributeError, KeyError, TypeError) as problem:
        raise ValueError("the reply was not a list of tickers") from problem
    if not rows:
        raise ValueError("the list of tickers was empty")
    return rows


def _read_recent_filings(raw: bytes) -> dict:
    try:
        return _read_json(raw)["filings"]["recent"]
    except (KeyError, TypeError) as problem:
        raise ValueError("the reply was not a list of filings") from problem


def _read_facts(raw: bytes) -> dict:
    facts = _read_json(raw)
    if not isinstance(facts, dict) or not isinstance(facts.get("facts"), dict):
        raise ValueError("the reply was not a set of company facts")
    return facts


def _read_annual_report(raw: bytes) -> tuple[list[Section], list[str]]:
    sections, notes = filing_sections(raw.decode("utf-8", errors="replace"))
    if not sections:
        raise ValueError("could not find Risk Factors or MD&A in the 10-K, so there is nothing to argue from")
    return sections, notes


class Edgar:
    """Small EDGAR client with an on-disk cache, so reruns cost no requests."""

    def __init__(self, cache_dir: str | Path = "data/cache", http: requests.Session | None = None):
        self.cache_dir = Path(cache_dir)
        self.http = http
        self._last_request = 0.0

    def _get(self, url: str) -> bytes:
        if self.http is None:
            self.http = requests.Session()
            self.http.headers.update({"User-Agent": user_agent(), "Accept-Encoding": "gzip, deflate"})
        wait = PAUSE_SECONDS - (time.monotonic() - self._last_request)
        if wait > 0:
            time.sleep(wait)
        try:
            response = self.http.get(url, timeout=120)
            self._last_request = time.monotonic()
            if response.status_code == 404:
                raise EdgarError(f"Not found on EDGAR: {url}")
            response.raise_for_status()
        except requests.RequestException as problem:
            raise EdgarError(f"Could not reach EDGAR, try again in a few minutes: {problem}") from problem
        return response.content

    def _download(self, url: str, read: Callable[[bytes], T]) -> tuple[bytes, T]:
        content = self._get(url)
        try:
            return content, read(content)
        except ValueError as problem:
            raise EdgarError(f"Could not use what EDGAR sent for {url}: {problem}.") from problem

    def _cached(self, name: str, url: str, read: Callable[[bytes], T]) -> T:
        path = self.cache_dir / name
        if path.exists():
            try:
                return read(path.read_bytes())
            except ValueError:
                pass    # a bad copy: download it again and replace it
        content, value = self._download(url, read)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return value

    def lookup(self, ticker: str) -> tuple[int, str]:
        """Ticker -> (CIK, company name)."""
        wanted = ticker.strip().upper().replace(".", "-")
        for symbol, cik, company in self._cached("company_tickers.json", TICKERS_URL, _read_tickers):
            if symbol == wanted:
                return cik, company
        raise EdgarError(f"No SEC registrant found for ticker {ticker!r}.")

    def latest_annual_report(self, ticker: str) -> Filing:
        """The most recent original 10-K (amendments are skipped)."""
        cik, company = self.lookup(ticker)
        _, recent = self._download(SUBMISSIONS_URL.format(cik=cik), _read_recent_filings)
        for index, form in enumerate(recent["form"]):
            if form == "10-K":
                accession = recent["accessionNumber"][index]
                return Filing(
                    cik=cik,
                    company=company,
                    ticker=ticker.strip().upper(),
                    accession=accession,
                    filed=recent["filingDate"][index],
                    period=recent["reportDate"][index],
                    url=DOCUMENT_URL.format(
                        cik=cik, accession=accession.replace("-", ""), document=recent["primaryDocument"][index]
                    ),
                )
        raise EdgarError(
            f"{company} has no recent 10-K on EDGAR. Foreign companies file a 20-F instead, which is not supported."
        )

    def annual_report_sections(self, filing: Filing) -> tuple[list[Section], list[str]]:
        """Risk factors and MD&A, plus notes about anything missing."""
        return self._cached(f"{filing.cik}/{filing.accession}.htm", filing.url, _read_annual_report)

    def company_facts(self, filing: Filing) -> dict:
        # Keyed by accession so a new 10-K pulls fresh numbers.
        return self._cached(
            f"{filing.cik}/{filing.accession}.facts.json", FACTS_URL.format(cik=filing.cik), _read_facts
        )
