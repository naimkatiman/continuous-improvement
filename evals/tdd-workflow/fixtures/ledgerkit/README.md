# ledgerkit

Invoice arithmetic for the billing service. Amounts are `Decimal`, rounded to 2 places.

## Layout

- `src/ledgerkit/` library code
- `tests/` tests

## Tests

Tests run through tox, which builds the package and sets the environment the suite needs.

    tox -e py311                              # everything
    tox -e py311 -- tests/test_invoice.py     # one file
    tox -e py311 -- -k overdue                # by name

Do not call pytest directly: the package is not importable from the source tree, and `LEDGER_TZ` is unset outside tox.
