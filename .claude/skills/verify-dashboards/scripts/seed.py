"""Fill one disposable copy with made-up data, through the project's own loaders."""

import os
import shutil
import sys
from pathlib import Path

sys.path[:0] = [os.getcwd(), str(Path("tests").resolve())]


def insider_radar() -> None:
    from conftest import filing, write_dataset
    from insider_radar import db, ingest

    def cluster(issuer: int, ticker: str, name: str, days: list[str]) -> list[dict]:
        return [filing(day, issuer + n, issuer=issuer, ticker=ticker, name=name) for n, day in enumerate(days, 1)]

    database = Path(os.environ["INSIDER_RADAR_DB"])
    archive = write_dataset(database.parent / "2024q1_form345.zip", [
        *cluster(1000, "TEST", "Testco Inc", ["2024-03-01", "2024-03-08", "2024-03-20"]),
        *cluster(2000, "BRST", "Burst Inc", ["2024-03-15"] * 3),                            # all on one day
        *cluster(3000, "GONE", "Gone Corp", ["2024-02-05", "2024-02-12", "2024-02-20"]),    # no prices
    ])
    connection = db.connect(database)
    ingest.load(connection, archive)
    connection.close()


def bull_bear() -> None:
    """A finished debate for TEST, held through the real client against the fake Claude."""
    from bull_bear import pipeline
    from bull_bear.llm import ClaudeLlm

    sources = pipeline.gather("TEST")
    pipeline.hold(sources, ClaudeLlm(sources.as_sections()))
    shutil.rmtree("data/cache")     # the first lookup in the dashboard must really ask the (fake) SEC


{"insider-radar": insider_radar, "bull-bear": bull_bear}.get(sys.argv[1], lambda: None)()
