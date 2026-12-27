# Your inflation rate

A user enters monthly spending and sees their own 12-month inflation beside the official rate.

## Sub-features

- `rate-sample` shows a result for the example spending on first load.
- `rate-edit` recalculates when an amount changes.
- `rate-when` switches the formula between year-ago and current amounts.
- `rate-errors` explains missing BLS data and recovers when it returns.

## How to get to it (user POV)

- Open the dashboard. `Your rate` is the first tab.
- Change a number under `Monthly spending`, or choose `a year ago` or `today` below it.

## Driving it with verify

Preconditions: official prices rise 3% a year, groceries 6%, gasoline falls 10%. The example spending totals $3,355, with $420 groceries and $180 gasoline.

- **First load.** `(3355×0.03 + 420×0.03 − 180×0.13) / 3355 = 2.7%`. `verify drive --fresh inflation-tracker 'metric:Your inflation=+2.7%' 'metric:Official CPI=+3.0%' 'metric:Difference=-0.3 points' 'see:12 months to November 2026'`
- **Drop gasoline.** `(3175×0.03 + 420×0.03) / 3175 = 3.4%`. `verify drive --fresh inflation-tracker fill:Gasoline=0 'metric:Your inflation=+3.4%' 'metric:Difference=+0.4 points'`
- **Amounts are from today.** `3355 / (2755/1.03 + 420/1.06 + 180/0.9) − 1 = 2.6%`. `verify drive --fresh inflation-tracker radio:today 'metric:Your inflation=+2.6%'`
- **BLS is unreachable, then returns.** `verify drive --fresh inflation-tracker mode:down 'see:Could not load price data' mode:ok reload 'metric:Your inflation=+2.7%'`

## Gotchas

- October 2025 has no data on purpose, as in the real series. The line chart must break there, not bridge it. Check the screenshot.
- Good data is saved for the life of the copy, so an outage only shows on a fresh one.
