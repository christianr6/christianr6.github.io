# Known bugs

Journeys that should work and don't. Each command states the correct behaviour, so it must fail today. When `verify map` prints `FIXED?`, move the command to its feature file.

## Sub-features

- `bug-backtest-403` a refused price request crashes the backtest and is remembered as "no prices".

## How to get to it (user POV)

- `Backtest` tab, `Run backtest`, while Yahoo answers 403.

## Driving it with verify

- **insider-radar: a 403 from Yahoo.** Should show one line and work on the next try. Shows `RuntimeError: No prices for benchmark SPY`, and keeps doing so after Yahoo recovers. `verify drive --fresh insider-radar mode:403 tab:Backtest 'click:Run backtest' mode:ok 'click:Run backtest' 'metric:1 month=+2.1%'`

## Gotchas

- **bull-bear with no API key** isn't run by `verify map`, because it needs a copy started without the key. `Run the debate` shows a raw `TypeError: "Could not resolve authentication method"`. To see it: `VERIFY_NO_KEY=1 verify drive --fresh bull-bear fill:Ticker=NEWC 'click:Run the debate'`
- **inflation-tracker charts**, seen in the screenshots only. In `Where your inflation comes from`, a negative bar's label is drawn on top of the bar and can't be read. In `You vs. official CPI over time`, the axis repeats labels (`+3%`, `+3%`, `+2%`, `+2%`) when the range is narrow, because half steps are rounded.
