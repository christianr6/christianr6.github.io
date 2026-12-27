---
name: verify-dashboards
description: Drive the bull-bear, inflation-tracker, insider-radar and mule-rings Streamlit dashboards in a real browser, with made-up data and no outside requests, and save screenshots as proof. Use after changing any app.py or the code behind it, to reproduce a dashboard bug, or before saying a dashboard works.
---

# Verify the dashboards

Runs a throwaway copy of a real dashboard and acts on it as a user would. Only the network is replaced: the SEC, Yahoo, BLS and Claude are faked just below the HTTP libraries, so the project's own fetching, checking and saving code all runs. Nothing is billed, and the repo's `data/` folders are never touched.

Unit tests cover the logic. This covers what they can't: a crash on click, a table that never appears, an error the user can't read.

## Setup

Run from the repo root. Needs Python 3.11+, Node, git and `ps`.

```bash
python3 -m venv .venv && .venv/bin/pip install -r bull-bear/requirements.txt -r inflation-tracker/requirements.txt -r insider-radar/requirements.txt -r mule-rings/requirements.txt
```

`node -e "require('playwright')"` must succeed. Claude Code cloud sessions already have it. Elsewhere, once: `npm install -g playwright && npx playwright install chromium`, then `export NODE_PATH="$(npm root -g)"`. Set `VERIFY_CHROMIUM` to use another Chrome.

Then, in each shell:

```bash
verify() { .venv/bin/python .claude/skills/verify-dashboards/scripts/verify.py "$@"; }
```

## Launch

```bash
verify launch insider-radar
```

Copies the project as it is on disk, uncommitted changes included, seeds it, and starts it on a free port. It is ready when it prints `is ready at http://127.0.0.1:PORT`. It refuses to start if the fakes didn't load.

The copy is a snapshot. After editing code, use `drive --fresh`.

## Doctor

```bash
verify doctor insider-radar
```

Read-only. Run it first when anything looks off. Every line must say `ok`: we started it, it answers, it runs the code now in the repo, the fakes are on, and they are in normal mode.

## Drive

```bash
verify drive --fresh insider-radar 'check:Skip same-day bursts' 'metric:Clusters found=2'
```

`--fresh` restarts from seed data. Without it, the drive continues on the running copy in a new browser tab. Steps run in order and stop at the first failure. A traceback on the page fails the drive, whatever the steps say.

| Do | |
|---|---|
| `tab:NAME` `click:BUTTON` `open:EXPANDER` `check:LABEL` `radio:OPTION` | choose something by its visible text |
| `fill:LABEL=VALUE` `slide:LABEL=VALUE` `pick:OPTION` | type and press Enter, move a slider, choose from the menu |
| `row:N` | tick the Nth row of the first table |
| `upload:LABEL=FILE` `download:BUTTON` | FILE comes from `fixtures/`; downloads land in the evidence folder |
| `reload` | reload the page |
| `mode:NAME` | make every outside service answer `ok`, `html` (an error page), `down`, or a status such as `403` or `503`. As the first step, it applies before the page opens |

| Check | |
|---|---|
| `see:TEXT` `gone:TEXT` | visible text is, or isn't, there |
| `metric:LABEL=VALUE` | a headline number, exactly |
| `cell:TEXT` `nocell:TEXT` | a table cell's raw value |
| `choice:TEXT` | the menu's current choice |
| `requests:N` | outside requests made during this drive |
| `file:NAME=TEXT` | a downloaded file contains TEXT |
| `shot:NAME` | an extra screenshot |

To check a change, find its file in [features/README.md](features/README.md) and run those commands. To run them all, which takes about two minutes on 4 cores:

```bash
verify map
```

`verify map insider-radar` runs one dashboard's. Exit code 0 means everything behaved as the map says, including the [known bugs](features/known-bugs.md) still failing.

## Evidence

Each drive prints its folder, under `$VERIFY_HOME/evidence/APP/` (by default in the system temp folder; set `VERIFY_HOME` to keep it elsewhere):

- a numbered full-page screenshot after the first load and after every action
- `steps.log`, `requests.log` and `page.aria.txt` (the final page as text)
- any downloaded files

Proof standards:

- Drive the path a user takes. Never set `session_state` or call project functions in place of a click.
- Show the action and the result. Look at the screenshots before claiming anything about a chart: no step checks one.
- Check the side effect too: the downloaded file, the request count, or a reload that still shows the saved result.
- The fakes prove the dashboard handles these replies. They don't prove the real SEC, Yahoo, BLS or Claude still answer this way. Say so when you report.

## Cleanup

```bash
verify stop all
```

Stops only servers this skill started, by saved process ID, and deletes their copies. Evidence stays. `verify map` cleans up after itself.

## Files

- `scripts/verify.py`: every command above. With no arguments it prints help.
- `scripts/drive.cjs`: the browser steps. Called by `verify drive`.
- `scripts/seed.py`: the starting data, loaded through each project's own code.
- `scripts/fakes/`: the stand-in services.
