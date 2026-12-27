"""Python loads this at startup from PYTHONPATH. It swaps the network, and nothing else."""

import importlib.util
import os

if os.environ.get("VERIFY_RUN_DIR"):
    import fake_services
    import requests.adapters

    requests.adapters.HTTPAdapter.send = fake_services.send
    for name in ("httpx2", "httpx"):        # whichever one the installed anthropic package uses
        if importlib.util.find_spec(name):
            importlib.import_module(name).HTTPTransport.handle_request = fake_services.claude
    fake_services.RUN.joinpath("fakes-active").touch()
