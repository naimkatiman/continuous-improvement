import os

import pytest


@pytest.fixture(scope="session", autouse=True)
def ledger_timezone():
    """The suite needs the time zone that tox sets. See the README."""
    if "LEDGER_TZ" not in os.environ:
        pytest.exit("LEDGER_TZ is not set. Run the tests through tox.", returncode=4)
