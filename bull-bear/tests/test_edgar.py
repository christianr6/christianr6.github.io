import pytest
import requests

from bull_bear.edgar import Edgar, EdgarError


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
def test_a_network_failure_is_an_edgar_error(tmp_path, status):
    with pytest.raises(EdgarError, match="Could not reach EDGAR"):
        Edgar(cache_dir=tmp_path, http=_FailingHttp(status)).lookup("AAPL")
