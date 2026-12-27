"""Stand-ins for the SEC, Yahoo, BLS and Claude, below the app's own HTTP libraries.

$VERIFY_RUN_DIR/mode picks the behaviour: ok, html (200 with an error page), down
(no connection), or an HTTP status such as 403, 429 or 503. Every request is logged
to $VERIFY_RUN_DIR/requests.log. All companies, prices and indexes are made up.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import requests

RUN = Path(os.environ["VERIFY_RUN_DIR"])
RISK = "The company depends on a small number of suppliers for key components."
REVIEW = "Net sales rose because customers bought more units at higher prices."
COMPANIES = {7: ("TEST", "Testco Inc"), 8: ("NEWC", "Newco Inc")}   # Testco has a saved debate, Newco does not


def ten_k() -> str:
    return (
        "<html><body><p>Item 1A. Risk Factors</p><p>" + f"{RISK} " * 60 + "</p><p>Item 1B. Unresolved Staff Comments</p>"
        "<p>Item 7. Management's Discussion and Analysis</p><p>" + f"{REVIEW} " * 60 + "</p>"
        "<p>Item 7A. Quantitative and Qualitative Disclosures</p></body></html>"
    )


def facts() -> dict:
    def year(end: int, value: float) -> dict:
        return {"start": f"{end - 1}-10-01", "end": f"{end}-09-30", "val": value, "form": "10-K", "filed": f"{end}-11-01"}
    return {"facts": {"us-gaap": {"Revenues": {"units": {"USD": [year(2025, 1.0e9), year(2026, 1.2e9)]}}}}}


def edgar(url: str) -> object | None:
    if url.endswith("company_tickers.json"):
        return {str(i): {"cik_str": cik, "ticker": t, "title": name} for i, (cik, (t, name)) in enumerate(COMPANIES.items())}
    for cik in COMPANIES:
        if url.endswith(f"submissions/CIK{cik:010d}.json"):
            return {"filings": {"recent": {
                "form": ["10-Q", "10-K"], "accessionNumber": ["0-0-1", f"{cik:010d}-26-000001"],
                "filingDate": ["2026-12-01", "2026-11-01"], "reportDate": ["2026-10-31", "2026-09-30"],
                "primaryDocument": ["q.htm", "annual.htm"]}}}
        if url.endswith(f"companyfacts/CIK{cik:010d}.json"):
            return facts()
    return ten_k() if url.endswith("annual.htm") else None


def yahoo(url: str) -> dict | None:
    """SPY never moves. Every other known stock gains 0.1% each trading day."""
    parts = urlsplit(url)
    symbol, query = parts.path.rsplit("/", 1)[-1], parse_qs(parts.query)
    if symbol not in ("SPY", "TEST", "BRST"):
        return None
    start, end = (datetime.fromtimestamp(int(query[key][0]), timezone.utc) for key in ("period1", "period2"))
    days = [start + timedelta(days=n) for n in range((end - start).days)]
    days = [day for day in days if day.weekday() < 5]
    closes = [100.0 if symbol == "SPY" else 100 * 1.001**n for n in range(len(days))]
    return {"chart": {"result": [{
        "timestamp": [int(day.timestamp()) + 52_200 for day in days], "meta": {"gmtoffset": 0},
        "indicators": {"adjclose": [{"adjclose": closes}]}}]}}


def bls(body: bytes) -> dict:
    """Monthly data to November 2026. Indexes grow 3% a year, groceries 6%, gasoline falls 10%. October 2025 is missing."""
    asked, growth = json.loads(body), {"CUUR0000SAF11": 1.06, "CUUR0000SETB": 0.90}
    series = []
    for name in asked["seriesid"]:
        data = []
        for n in range(12 * (2027 - int(asked["startyear"])) - 1):
            year, month = int(asked["startyear"]) + n // 12, n % 12 + 1
            value = 4.0 if name.startswith("APU") else 100 * growth.get(name, 1.03) ** (n / 12)
            data.append({"year": str(year), "period": f"M{month:02d}",
                         "value": "-" if (year, month) == (2025, 10) else f"{value:.6f}"})
        series.append({"seriesID": name, "data": data})
    return {"status": "REQUEST_SUCCEEDED", "message": [], "Results": {"series": series}}


INVENTED = "Profits will certainly double within the next two years."
ANSWERS = {     # a phrase from each prompt -> Claude's reply
    "You argue the bull case:": {"thesis": "Demand is growing.", "claims": [
        {"point": "Sales are rising", "quote": REVIEW, "source": "mdna"},
        {"point": "Invented claim", "quote": INVENTED, "source": "mdna"}]},     # the quote check must drop this one
    "You argue the bear case:": {"thesis": "Supply is fragile.", "claims": [
        {"point": "Few suppliers", "quote": RISK, "source": "risk_factors"}]},
    "You argue the bull case. Below": {"rebuttals": []},
    "You argue the bear case. Below": {"rebuttals": [
        {"target": 1, "response": "Growth needs parts that may not arrive.", "quote": RISK, "source": "risk_factors"}]},
    "You are the judge.": {
        "winner": "bull", "bull_score": 7, "bear_score": 4, "reasoning": "Sales growth is documented.",
        "strongest_bull_point": "Growth", "strongest_bear_point": "Suppliers", "missing_evidence": "Next year's demand."},
}


def record(mode: str, status: int, method: str, url: object) -> None:
    with RUN.joinpath("requests.log").open("a") as log:
        log.write(f"{mode} {'-' if mode == 'down' else status} {method} {url}\n")


def claude(transport, request):
    """Replaces httpx's transport, so nothing the app sends through it leaves this machine."""
    httpx = sys.modules[type(request).__module__.split(".")[0]]
    mode = RUN.joinpath("mode").read_text().strip()
    status = int(mode) if mode.isdigit() else 200
    record(mode, status, request.method, request.url)
    if mode == "down":
        raise httpx.ConnectError("no network (verification fake)")
    if mode == "html":
        return httpx.Response(200, html="<html><body>Please try again later</body></html>", request=request)
    if status != 200:
        return httpx.Response(status, json={"type": "error", "error": {"type": "api_error", "message": "fake"}}, request=request)
    asked = json.loads(request.read())
    prompt = json.dumps(asked["messages"])
    answer = next(reply for phrase, reply in ANSWERS.items() if phrase in prompt)
    return httpx.Response(200, request=request, json={
        "id": "msg_fake", "type": "message", "role": "assistant", "model": asked["model"], "stop_reason": "end_turn",
        "stop_sequence": None, "content": [{"type": "text", "text": json.dumps(answer)}],
        "usage": {"input_tokens": 100, "output_tokens": 50}})


def send(adapter, request: requests.PreparedRequest, **_) -> requests.Response:
    mode, host = RUN.joinpath("mode").read_text().strip(), urlsplit(request.url).hostname
    status, body = 200, None
    if mode == "html":
        body = "<html><body>Please try again later</body></html>"
    elif mode.isdigit():
        status = int(mode)
    elif mode == "ok":
        if host.endswith("sec.gov"):
            body = edgar(request.url)
        elif host.endswith("finance.yahoo.com"):
            body = yahoo(request.url)
        elif host == "api.bls.gov":
            body = bls(request.body)
        if body is None:
            status = 404
    record(mode, status, request.method, request.url)
    if mode == "down":
        raise requests.ConnectionError("no network (verification fake)")
    response = requests.Response()
    response.status_code, response.url, response.request = status, request.url, request
    response._content = (body if isinstance(body, str) else json.dumps(body or {})).encode()
    return response
