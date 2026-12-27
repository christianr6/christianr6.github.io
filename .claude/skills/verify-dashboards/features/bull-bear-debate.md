# Debate a stock

A user types a ticker, sees which annual report will be argued, and either reopens a finished debate or pays for a new one.

## Sub-features

- `debate-saved` reopens a finished debate without calling Claude.
- `debate-run` runs a new debate and shows the verdict, both cases and the dropped quotes.
- `debate-download` downloads the transcript.
- `debate-errors` explains an unknown ticker, a bad SEC reply and an unreachable Claude in one line.

## How to get to it (user POV)

- Type in the `Ticker` box and press Enter.
- Choose `Run the debate`, or `Run the debate again` when one is saved.
- Choose `Download transcript (JSON)`.

## Driving it with verify

Preconditions: `TEST` (Testco) has a saved debate. `NEWC` (Newco) has none.

- **Reopen a saved debate and download it.** Four SEC requests, none to Claude. `verify drive --fresh bull-bear fill:Ticker=TEST 'see:Testco Inc' 'metric:Verdict=Bull wins' 'metric:Bull case=7 / 10' requests:4 'download:Download transcript' 'file:TEST_debate.json=Sales are rising'`
- **Run a new debate.** Four SEC requests and five to Claude. The invented quote is thrown out. `verify drive --fresh bull-bear fill:Ticker=NEWC 'see:Newco Inc' 'gone:Bull wins' 'click:Run the debate' 'metric:Verdict=Bull wins' 'see:Growth needs parts' requests:9 'open:thrown out by the quote check' 'see:quote not found in the filing'`
- **A new debate is saved.** `verify drive --fresh bull-bear fill:Ticker=NEWC 'click:Run the debate' reload fill:Ticker=NEWC 'see:Run the debate again' 'metric:Verdict=Bull wins' requests:9`
- **Unknown ticker.** `verify drive --fresh bull-bear fill:Ticker=ZZZZ "see:No SEC registrant found for ticker 'ZZZZ'" 'gone:Run the debate'`
- **The SEC sends a web page, then recovers.** The bad reply must not be saved. `verify drive --fresh bull-bear mode:html fill:Ticker=TEST 'see:Could not use what EDGAR sent' 'gone:Testco Inc' mode:ok reload fill:Ticker=TEST 'see:Testco Inc'`
- **Claude is unreachable.** The saved debate must survive. `verify drive --fresh bull-bear fill:Ticker=TEST mode:down 'click:Run the debate again' 'see:Could not reach the Claude API' mode:ok reload fill:Ticker=TEST 'metric:Verdict=Bull wins'`

## Gotchas

- The fake Claude gives fixed answers. This proves the button, the quote check, saving and display. It says nothing about the quality of a real debate.
- After a new debate the button still reads `Run the debate` until the next rerun. Reload before looking for `Run the debate again`.
