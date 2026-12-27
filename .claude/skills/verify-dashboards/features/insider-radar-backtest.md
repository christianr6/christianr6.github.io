# Backtest

A user tests whether buying after each cluster beat the S&P 500, and downloads the results.

## Sub-features

- `backtest-run` shows returns against SPY for one, three and six months.
- `backtest-download` downloads one row per cluster.
- `backtest-errors` explains a price failure in one line and works on the next try.

## How to get to it (user POV)

- Choose the `Backtest` tab, then `Run backtest on 3 clusters`.
- Choose `Download per-cluster returns (CSV)`.

## Driving it with verify

Preconditions: SPY never moves. Testco and Burst gain 0.1% each trading day, so `1.001^21 − 1 = 2.1%`, `1.001^63 − 1 = 6.5%`, `1.001^126 − 1 = 13.4%`. Gone has no prices.

- **Run and download.** `verify drive --fresh insider-radar tab:Backtest 'click:Run backtest on 3 clusters' 'see:2 of 3 clusters had prices' 'metric:1 month=+2.1%' 'metric:3 months=+6.5%' 'metric:6 months=+13.4%' 'download:Download per-cluster returns' 'file:cluster_returns.csv=TEST'`
- **Prices are unreachable, then return.** `verify drive --fresh insider-radar mode:down tab:Backtest 'click:Run backtest' 'see:Price source kept failing for SPY' 'gone:clusters had prices' mode:ok 'click:Run backtest' 'metric:1 month=+2.1%'`
- **Prices come back as a web page, then recover.** `verify drive --fresh insider-radar mode:html tab:Backtest 'click:Run backtest' 'see:the reply was not JSON' 'gone:clusters had prices' mode:ok 'click:Run backtest' 'metric:1 month=+2.1%'`

## Gotchas

- A 401 or 403 is handled differently from a dropped connection, and is broken. See [known-bugs.md](./known-bugs.md).
