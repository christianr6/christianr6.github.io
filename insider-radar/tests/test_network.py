from datetime import date

import pytest
import requests

from insider_radar import prices, sec


class _FailingHttp:
    """Answers every request with one HTTP status, or drops the connection when status is None."""

    headers: dict = {}

    def __init__(self, status):
        self.status = status

    def get(self, *args, **kwargs):
        if self.status is None:
            raise requests.ConnectionError("no network")
        response = requests.Response()
        response.status_code = self.status
        return response

    post = get


@pytest.mark.parametrize("status", [403, 429, 503, None])
def test_a_failed_download_is_a_sec_error(tmp_path, status):
    with pytest.raises(sec.SecError, match="Could not reach the SEC"):
        sec.download(["2024q1"], tmp_path, http=_FailingHttp(status))


@pytest.mark.parametrize("status", [429, 503, None])
def test_prices_that_keep_failing_are_a_price_error(monkeypatch, status):
    waits = []
    monkeypatch.setattr(prices.time, "sleep", waits.append)
    source = prices.YahooChart(pause=0, http=_FailingHttp(status))
    with pytest.raises(prices.PriceError, match="kept failing for GONE"):
        source.history("GONE", date(2024, 1, 1), date(2024, 2, 1))
    assert [wait for wait in waits if wait] == [1, 2, 4, 8]
