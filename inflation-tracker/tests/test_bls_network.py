import pytest
import requests

from inflation import bls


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


@pytest.mark.parametrize("status", [429, 503, None])
def test_a_network_failure_is_a_bls_error_and_is_not_cached(tmp_path, status):
    with pytest.raises(bls.BlsError, match="Could not reach the BLS API"):
        bls.Bls(cache_dir=tmp_path, http=_FailingHttp(status)).fetch(["A"], 2026, 2026)
    assert not list(tmp_path.iterdir())
