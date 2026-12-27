# Follow-ups

Known problems that are not fixed yet. Delete an item in the same change that fixes it.
All of these were checked against the code on 2026-12-27.

## Crashes

### insider-radar: a 403 from Yahoo breaks the backtest, and keeps it broken

- **See it:** click `Run backtest` while Yahoo answers 403. It shows a raw `RuntimeError: No prices for benchmark SPY`, and still does after Yahoo recovers.
- **Cause:** `YahooChart.history` in `insider-radar/insider_radar/prices.py` treats every 4xx except 429 as "this ticker has no prices". `PriceCache` then saves that answer, so SPY isn't requested again for those dates. Any other ticker refused this way is silently counted as having no prices.
- **Done when:** a 403 raises `PriceError`, nothing is saved, and the next run works. A test covers both runs. Prices already saved as missing need a way to be fetched again.

### bull-bear: `ANTHROPIC_CONFIG_DIR` pointing at a folder with no login

- **See it:** set it to an empty folder, set no API key, and run a debate. It shows a raw `anthropic.CredentialsError` traceback.
- **Cause:** `anthropic.Anthropic()` raises inside `_client()` in `bull-bear/bull_bear/llm.py`, before the missing-key check.
- **Done when:** the dashboard and the command line show one readable `LlmError` line, with a test in `bull-bear/tests/test_missing_key.py`.

## Display

### inflation-tracker: labels on negative bars can't be read

- **See it:** in `Where your inflation comes from`, any category whose price fell, such as gasoline. The number is drawn on top of its bar.
- **Cause:** `contribution_chart` in `inflation-tracker/app.py` always puts the label to the right of the bar's end. For a negative bar, that is inside the bar.
- **Done when:** negative labels sit to the left of the bar and aren't cut off.

### inflation-tracker: the rate chart repeats axis labels

- **See it:** in `You vs. official CPI over time`, when the range is narrow. The axis reads `+3%`, `+3%`, `+2%`, `+2%`.
- **Cause:** `rate_chart` in `inflation-tracker/app.py` rounds labels to whole percents, but the steps are half a percent.
- **Done when:** every label on the axis is different, for narrow and wide ranges.

### bull-bear: an empty "Debating…" box above the missing-key message

- **See it:** click `Run the debate` with no API key. An empty "Debating…" box appears above the error.
- **Cause:** `bull-bear/app.py` opens the box before it creates `ClaudeLlm`, which is where the key is checked.
- **Done when:** with no key, only the error line shows.
