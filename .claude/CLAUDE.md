# Rules and what enforces them

When Christian corrects a mistake, fix it and add a row here. If the row already
exists and nothing enforces it, add the enforcement in the same change.
Delete a row once its mistake can't happen.

| Rule | Enforced by |
|---|---|
| A failed web request ends in the project's own error (`EdgarError`, `BlsError`, `SecError`, `PriceError`), never a raw `requests` traceback | `python3 .github/checks/network_errors.py`, plus the network tests in each project; both run in CI |
