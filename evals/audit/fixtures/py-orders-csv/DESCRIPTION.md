# Orders CSV export

Stack: Python 3.12, Flask 3.1, SQLite. The change is in `change.diff`. The files under `context/` are unchanged files from the same repository.

This change adds `GET /orders/export?start=YYYY-MM-DD&end=YYYY-MM-DD`, which lets a signed-in account download its orders as a CSV file. Both dates are inclusive, so `start=2026-03-01&end=2026-03-31` exports every order created in March. An account can export only its own orders. Rows are read from the database 500 at a time and streamed to the client, so a large export is never held in memory. Text cells that begin with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading single quote, so that a spreadsheet does not run them as formulas. Amounts are stored in cents and written in decimal units: 1250 becomes `12.50`. Timestamps are stored and compared in UTC.
