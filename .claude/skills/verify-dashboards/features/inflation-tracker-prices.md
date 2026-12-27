# Your prices against U.S. averages

A user uploads purchases and sees each one beside the U.S. average price that month.

## Sub-features

- `prices-sample` shows an example file until something is uploaded.
- `prices-upload` compares an uploaded CSV and says why a row has no match.
- `prices-errors` names the missing columns in a bad file.

## How to get to it (user POV)

- Choose the `Your prices` tab, then upload a file under `Purchases (CSV)`.

## Driving it with verify

Preconditions: every BLS average price is $4.00. Files come from `fixtures/`.

- **Example file.** `verify drive --fresh inflation-tracker 'tab:Your prices' 'see:Showing a made-up example file' 'cell:Whole milk'`
- **Upload.** Eggs at $5.00 against $4.00. Dragon fruit isn't on the list. `verify drive --fresh inflation-tracker 'tab:Your prices' 'upload:Purchases (CSV)=purchases.csv' 'cell:Dragon fruit' 'cell:Not on the BLS list' cell:0.25 'nocell:Whole milk'`
- **Bad file.** `verify drive --fresh inflation-tracker 'tab:Your prices' 'upload:Purchases (CSV)=bad-purchases.csv' 'see:Missing: date, item, price, quantity, unit'`

## Gotchas

- Table cells are matched on their raw value: the page shows `25%`, the step says `cell:0.25`.
- Not driven: `Receipt photo`. It needs Tesseract, and the result depends on whether that is installed. Report it as unverified if you change `ocr.py`.
