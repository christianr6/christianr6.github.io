# Mule ring results

A user reads how well the detector did and looks inside single rings. Everything comes from the committed files in `mule-rings/results/`.

## Sub-features

- `rings-headline` shows the test scores.
- `rings-models` compares the models.
- `rings-viewer` draws one ring and lists its transfers.

## How to get to it (user POV)

- Open the dashboard for the scores and the `Models` tab.
- Choose the `Rings` tab, then a ring in the menu.

## Driving it with verify

Preconditions: the committed `results/summary.json`: 428 of 488 flags right, 428 of 956 caught, 75 of 86 rings.

- **Headline and models.** `428/488 = 88%`, `428/956 = 45%`. `verify drive --fresh mule-rings 'metric:Flags that are right=88%' 'metric:Laundering caught=45%' 'metric:Labeled rings caught=75 of 86' 'cell:Graph neural network'`
- **Switch rings.** The second account below is only in ring 2. `verify drive --fresh mule-rings tab:Rings 'metric:Suspected rings=82' 'choice:Ring 1: 18 accounts' nocell:013862_8078765D0 'pick:Ring 2' 'choice:Ring 2: 12 accounts' cell:013862_8078765D0`

## Gotchas

- If `mule_rings` is rerun, the results change and so must these numbers. Take them from `summary.json`, not from the page.
- The ring drawing has no text to assert on. Check the screenshot.
