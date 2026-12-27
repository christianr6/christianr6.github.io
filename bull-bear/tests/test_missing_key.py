"""With no API key, both ways of starting a debate say so in one readable line."""

import os
from pathlib import Path

import pytest
from streamlit.testing.v1 import AppTest

from bull_bear import __main__ as command_line
from bull_bear import pipeline
from bull_bear.llm import ClaudeLlm

APP = Path(__file__).resolve().parents[1] / "app.py"
SOURCES = pipeline.Sources(
    company="Testco", ticker="TEST", accession="0000000000-26-000001", filed="2026-11-01",
    period="2026-09-30", url="https://example.test/10k.htm", notes=[],
    sections=[{"key": "mdna", "title": "MD&A", "text": "Net sales increased 15% during 2026."}],
)


@pytest.fixture(autouse=True)
def no_credentials(monkeypatch, tmp_path):
    """No key, token or saved login from the machine running the tests, and no saved debates."""
    for name in [name for name in os.environ if name.startswith("ANTHROPIC_")]:
        monkeypatch.delenv(name)
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(pipeline, "gather", lambda ticker: SOURCES)


def test_the_command_line_says_to_set_the_key(capsys):
    assert command_line.main(["TEST"]) == 1
    lines = capsys.readouterr().err.splitlines()
    assert len(lines) == 1 and "ANTHROPIC_API_KEY" in lines[0]


def test_the_dashboard_says_to_set_the_key():
    app = AppTest.from_file(str(APP)).run()
    app.text_input[0].input("TEST").run()
    app.button[0].click().run()
    assert not app.exception
    assert len(app.error) == 1
    message = app.error[0].value
    assert "ANTHROPIC_API_KEY" in message and "\n" not in message


@pytest.mark.parametrize("name, value", [
    ("ANTHROPIC_API_KEY", "not-a-real-key"),
    ("ANTHROPIC_AUTH_TOKEN", "not-a-real-token"),
    ("ANTHROPIC_CUSTOM_HEADERS", "X-Api-Key: not-a-real-key"),
])
def test_other_ways_to_sign_in_are_accepted(monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    ClaudeLlm(SOURCES.as_sections())
