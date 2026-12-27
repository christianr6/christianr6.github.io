# Insider clusters

A user scans a table of companies where several insiders bought, opens one, and adjusts the rule in the sidebar.

## Sub-features

- `radar-table` lists clusters, newest first, with totals above.
- `radar-detail` shows who bought and the price chart for the selected row.
- `radar-rule` recalculates when a sidebar setting changes.
- `radar-errors` keeps the page usable when prices can't load.

## How to get to it (user POV)

- Open the dashboard. `Radar` is the first tab.
- Tick the box at the left of a table row.
- Change a setting under `Cluster rule`.

## Driving it with verify

Preconditions: three clusters of three insiders. Testco (`TEST`) is newest, then Burst (`BRST`, all filed on one day), then Gone (`GONE`, no prices).

- **First load.** `verify drive --fresh insider-radar 'metric:Clusters found=3' 'metric:Qualifying purchases=9' 'see:Testco Inc (TEST)' 'see:TEST adjusted close'`
- **Open other rows.** `verify drive --fresh insider-radar row:2 'see:Burst Inc (BRST)' 'see:BRST adjusted close' row:3 'see:No prices found for GONE'`
- **Skip same-day bursts.** Only Burst goes. `verify drive --fresh insider-radar 'check:Skip same-day bursts' 'metric:Clusters found=2' 'nocell:Burst Inc' 'cell:Gone Corp'`
- **Require more insiders.** `verify drive --fresh insider-radar 'slide:Insiders required=4' 'see:No clusters match this rule'`
- **Prices are unreachable.** The table must stay. `verify drive --fresh insider-radar mode:down 'see:Could not load prices' 'metric:Clusters found=3' 'cell:Testco Inc'`

## Gotchas

- Row numbers count from 1 below the header.
- A copy keeps the prices it has loaded, so an outage only shows on a fresh one.
