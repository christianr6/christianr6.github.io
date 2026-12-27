# Dashboard verification map

The maintained recipes for proving what a user sees in the four dashboards. Read this index, then the file for the feature you changed. `verify map` runs every command here.

## Baseline preconditions

- Define `verify` as in [SKILL.md](../SKILL.md). Every command below starts its own copy with `--fresh`, so each one begins from seed data.
- Never drive a dashboard you started another way. It may hold real data or a real API key.
- All companies, prices and indexes are made up. The numbers asserted here follow from the rules in `scripts/fakes/fake_services.py`, worked out by hand, not copied from the screen.

## Proof and skip reporting

- A passing command is proof only of the steps it lists. Look at the screenshots before you claim anything about charts or layout.
- If a path can't be driven, report the command you tried and what was missing. Never report it as verified through another path.
- Never edit a step to make a failing command pass. A real bug goes in [known-bugs.md](./known-bugs.md), where it must keep failing until it is fixed.

## Feature entry contract

One H1 and a paragraph, then exactly four H2s: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify`, `Gotchas`. Commands go in backticks and start with `verify drive`, which is how `verify map` finds them.

## Features

- [bull-bear debate](./bull-bear-debate.md): look up a ticker, run a debate, reopen a saved one, download it.
- [inflation-tracker rate](./inflation-tracker-rate.md): your inflation against the official rate.
- [inflation-tracker prices](./inflation-tracker-prices.md): what you paid against U.S. averages.
- [insider-radar clusters](./insider-radar-clusters.md): the radar table, one cluster's detail, the sidebar rule.
- [insider-radar backtest](./insider-radar-backtest.md): returns against SPY.
- [mule-rings results](./mule-rings-results.md): headline scores and the ring viewer.
- [Known bugs](./known-bugs.md): journeys that fail today.
