"""Everything saved from EDGAR is reused on later runs, so a bad reply must never be saved."""

import json

import pytest
import requests
from test_sections import TEN_K

from bull_bear import pipeline
from bull_bear.edgar import Edgar, EdgarError

SUBMISSIONS = "submissions/CIK0000000007.json"
GOOD = {
    "company_tickers.json": json.dumps({"0": {"cik_str": 7, "ticker": "TEST", "title": "Testco"}}),
    SUBMISSIONS: json.dumps({"filings": {"recent": {
        "form": ["10-K"], "accessionNumber": ["0000000007-26-000001"], "filingDate": ["2026-11-01"],
        "reportDate": ["2026-09-30"], "primaryDocument": ["annual.htm"],
    }}}),
    "annual.htm": TEN_K,
    "companyfacts/CIK0000000007.json": json.dumps({"facts": {"us-gaap": {}}}),
}
SAVED_AS = {
    "company_tickers.json": "company_tickers.json",
    "annual.htm": "7/0000000007-26-000001.htm",
    "companyfacts/CIK0000000007.json": "7/0000000007-26-000001.facts.json",
}
HTML = "<html><body>Please try again later</body></html>"
WRONG_JSON = '{"message": "Service unavailable"}'


class Http:
    def __init__(self, **changed):
        self.pages, self.asked = GOOD | changed, []

    def get(self, url, timeout):
        self.asked.append(url)
        response = requests.Response()
        response.status_code = 200
        response._content = next(body for end, body in self.pages.items() if url.endswith(end)).encode()
        return response


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch):
    monkeypatch.setattr("bull_bear.edgar.time.sleep", lambda seconds: None)


@pytest.mark.parametrize("bad", [HTML, WRONG_JSON])
@pytest.mark.parametrize("page", GOOD)
def test_a_bad_reply_is_an_edgar_error_and_is_not_saved(tmp_path, page, bad):
    with pytest.raises(EdgarError):
        pipeline.gather("TEST", Edgar(tmp_path, Http(**{page: bad})))
    assert page == SUBMISSIONS or not (tmp_path / SAVED_AS[page]).exists()
    assert pipeline.gather("TEST", Edgar(tmp_path, Http())).company == "Testco"


@pytest.mark.parametrize("bad", [HTML, WRONG_JSON])
@pytest.mark.parametrize("page", SAVED_AS)
def test_a_bad_saved_file_heals_on_the_next_good_run(tmp_path, page, bad):
    path = tmp_path / SAVED_AS[page]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(bad)
    assert pipeline.gather("TEST", Edgar(tmp_path, Http())).company == "Testco"
    assert path.read_text() == GOOD[page]


def test_good_saved_files_are_not_downloaded_again(tmp_path):
    pipeline.gather("TEST", Edgar(tmp_path, Http()))
    second = Http()
    pipeline.gather("TEST", Edgar(tmp_path, second))
    assert len(second.asked) == 1 and second.asked[0].endswith(SUBMISSIONS)
