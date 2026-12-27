#!/usr/bin/env python3
"""Launch, check, drive and stop a disposable copy of one dashboard.

    verify.py launch APP            start it with seeded data and faked outside services
    verify.py doctor APP            is this copy worth driving? (read only)
    verify.py drive [--fresh] APP STEP...   act on it in a real browser; --fresh restarts from seed data
    verify.py map [APP]             run every command in features/*.md
    verify.py stop APP|all          stop what launch started; evidence is kept

APP is bull-bear, inflation-tracker, insider-radar or mule-rings.
Everything lives in $VERIFY_HOME (default: the temp folder + /verify-dashboards).
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shlex
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
SKILL = SCRIPTS.parent
REPO = SCRIPTS.parents[3]
HOME = Path(os.environ.get("VERIFY_HOME", Path(tempfile.gettempdir()) / "verify-dashboards")).resolve()
APPS = ("bull-bear", "inflation-tracker", "insider-radar", "mule-rings")


def run_dir(app: str) -> Path:
    return HOME / "runs" / os.environ.get("VERIFY_SLOT", "main") / app      # `map` gives each command its own slot


def sources(app: str) -> list[str]:
    """The project's files as they are now, committed or not. Ignored files (data/) are left out."""
    out = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "--", app],
                         cwd=REPO, capture_output=True, text=True, check=True).stdout
    return sorted(name for name in out.splitlines() if (REPO / name).is_file())


def fingerprint(app: str) -> str:
    digest = hashlib.sha256()
    for name in sources(app):
        digest.update(name.encode() + (REPO / name).read_bytes())
    return digest.hexdigest()[:12]


def environment(app: str) -> dict[str, str]:
    run = run_dir(app)
    env = {k: v for k, v in os.environ.items() if not k.startswith(("ANTHROPIC_", "BLS_API", "STREAMLIT_"))}
    env.update(
        VERIFY_RUN_DIR=str(run), PYTHONPATH=str(SCRIPTS / "fakes"), PYTHONDONTWRITEBYTECODE="1",
        SEC_USER_AGENT="Verify verify@example.invalid", INSIDER_RADAR_DB=str(run / "insider.db"),
        ANTHROPIC_BASE_URL="http://127.0.0.1:9",    # nothing listens here: if the fake ever fails, no debate is billed
        ANTHROPIC_API_KEY="not-a-real-key",
    )
    return env


def state(app: str) -> dict | None:
    path = run_dir(app) / "state.json"
    return json.loads(path.read_text()) if path.exists() else None


def ours(app: str, saved: dict) -> bool:
    """The saved pid is still the server this run started, not a reused number."""
    seen = subprocess.run(["ps", "-ww", "-o", "command=", "-p", str(saved["pid"])], capture_output=True, text=True).stdout
    return str(run_dir(app) / app / "app.py") in seen


def healthy(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/_stcore/health", timeout=2) as answer:
            return answer.read() == b"ok"
    except OSError:
        return False


def stop(app: str) -> None:
    saved = state(app)
    if saved and ours(app, saved):
        os.killpg(saved["pid"], signal.SIGTERM)
        for _ in range(50):
            if not ours(app, saved):
                break
            time.sleep(0.1)
        else:
            os.killpg(saved["pid"], signal.SIGKILL)
    shutil.rmtree(run_dir(app), ignore_errors=True)
    if run_dir(app).parent.is_dir() and not any(run_dir(app).parent.iterdir()):
        run_dir(app).parent.rmdir()


def launch(app: str) -> int:
    saved = state(app)
    if saved and ours(app, saved):
        print(f"{app} is already running at http://127.0.0.1:{saved['port']}; stop it first or use drive --fresh.")
        return 1
    stop(app)       # leftovers of a server that died
    run = run_dir(app)
    for name in sources(app):
        target = run / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(REPO / name, target)
    (run / "mode").write_text("ok")
    (run / "requests.log").touch()
    env = environment(app)
    seeded = subprocess.run([sys.executable, str(SCRIPTS / "seed.py"), app], cwd=run / app, env=env,
                            capture_output=True, text=True)
    if seeded.returncode:
        print(f"Seeding {app} failed:\n{seeded.stderr}")
        return 1
    if not (run / "fakes-active").exists():
        print(f"The fake services did not load, so {app} was not started:\n{seeded.stderr}")
        return 1
    if os.environ.get("VERIFY_NO_KEY"):
        env.pop("ANTHROPIC_API_KEY")
    (run / "requests.log").write_text("")
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    with open(run / "server.log", "w") as log:
        server = subprocess.Popen(
            [sys.executable, "-m", "streamlit", "run", str(run / app / "app.py"), f"--server.port={port}",
             "--server.address=127.0.0.1", "--server.headless=true", "--browser.gatherUsageStats=false",
             "--server.fileWatcherType=none"],
            cwd=run / app, env=env, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    (run / "state.json").write_text(json.dumps({"pid": server.pid, "port": port, "source": fingerprint(app)}))
    for _ in range(120):
        if healthy(port):
            print(f"{app} is ready at http://127.0.0.1:{port}")
            return 0
        if server.poll() is not None:
            break
        time.sleep(0.25)
    print(f"{app} did not start:\n{(run / 'server.log').read_text()[-3000:]}")
    stop(app)
    return 1


def doctor(app: str) -> int:
    saved = state(app)
    checks = {"started by this skill and still running": bool(saved and ours(app, saved))}
    if saved:
        checks["answers on its own port"] = healthy(saved["port"])
        checks["runs the code now in the repo"] = saved["source"] == fingerprint(app)
        checks["outside services are faked"] = (run_dir(app) / "fakes-active").exists()
        checks["fake services are in normal mode"] = (run_dir(app) / "mode").read_text() == "ok"
    for name, passed in checks.items():
        print(f"{'ok  ' if passed else 'FAIL'} {name}")
    if saved:
        print(f"     http://127.0.0.1:{saved['port']}  pid {saved['pid']}  {run_dir(app)}")
    return 0 if all(checks.values()) else 1


def drive(app: str, steps: list[str], fresh: bool) -> int:
    if fresh:
        stop(app)
        if launch(app):
            return 1
    saved = state(app)
    if not (saved and ours(app, saved) and healthy(saved["port"])):
        print(f"{app} is not running. Run: verify.py launch {app}")
        return 1
    evidence = HOME / "evidence" / app / f"{time.strftime('%Y%m%d-%H%M%S')}-{hashlib.sha256(repr(steps).encode()).hexdigest()[:4]}"
    evidence.mkdir(parents=True, exist_ok=True)
    env = os.environ | {"VERIFY_URL": f"http://127.0.0.1:{saved['port']}", "VERIFY_RUN_DIR": str(run_dir(app)),
                        "VERIFY_EVIDENCE": str(evidence), "VERIFY_FIXTURES": str(SKILL / "fixtures")}
    try:
        return subprocess.run(["node", str(SCRIPTS / "drive.cjs"), *steps], env=env, timeout=150).returncode
    except subprocess.TimeoutExpired:
        print(f"FAIL the drive took over 150 s and was stopped. Evidence so far: {evidence}")
        return 1


def map_commands(apps: list[str]) -> list[tuple[list[str], bool]]:
    """Each mapped command for APPS, and whether it is a known bug that must still fail."""
    return [(shlex.split(found)[1:], path.name == "known-bugs.md")
            for path in sorted((SKILL / "features").glob("*.md"))
            for found in re.findall(r"`(verify drive [^`]+)`", path.read_text()) if set(apps) & set(shlex.split(found))]


def run_map(apps: list[str]) -> int:
    def one(numbered: tuple[int, tuple[list[str], bool]]) -> bool:
        number, (command, known_bug) = numbered
        env = os.environ | {"VERIFY_SLOT": f"map-{os.getpid()}-{number}"}
        done = subprocess.run([sys.executable, __file__, *command], capture_output=True, text=True, env=env)
        subprocess.run([sys.executable, __file__, "stop", "all"], capture_output=True, env=env)
        works = done.returncode == 0
        label = ("FIXED? move it out of known-bugs.md:" if works else "known bug, still fails:") if known_bug \
            else ("pass" if works else "FAIL")
        print(f"{label} {shlex.join(command)}\n" + ("" if works or known_bug else done.stdout + done.stderr),
              end="", flush=True)
        return works != known_bug

    with ThreadPoolExecutor(max(2, min(8, os.cpu_count() or 2))) as pool:
        results = list(pool.map(one, enumerate(map_commands(apps))))
    passed, total = sum(results), len(results)
    print(f"{passed} of {total} mapped commands behave as the map says. Evidence: {HOME / 'evidence'}")
    return 0 if total and passed == total else 1


def main(argv: list[str]) -> int:
    command, rest = (argv[0], argv[1:]) if argv else ("", [])
    fresh = "--fresh" in rest[:1]
    rest = rest[1:] if fresh else rest
    chosen = list(APPS) if command in ("map", "stop") and rest in ([], ["all"]) else rest[:1]
    if command not in ("launch", "doctor", "drive", "map", "stop") or not chosen or not set(chosen) <= set(APPS):
        print(__doc__)
        return 2
    if command == "map":
        return run_map(chosen)
    if command == "stop":
        for app in chosen:
            stop(app)
        print(f"stopped: {', '.join(chosen)}. Evidence kept in {HOME / 'evidence'}")
        return 0
    if command == "drive":
        return drive(chosen[0], rest[1:], fresh)
    return {"launch": launch, "doctor": doctor}[command](chosen[0])


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
