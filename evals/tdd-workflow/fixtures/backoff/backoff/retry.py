"""Retry a call a fixed number of times."""

import time

DEFAULT_ATTEMPTS = 3
DEFAULT_DELAY = 3


def retry(call, attempts=DEFAULT_ATTEMPTS, delay=DEFAULT_DELAY, sleep=time.sleep):
    """Call `call` until it succeeds or `attempts` is used up.

    attempts: how many times to try (default 3)
    delay: seconds to wait between attempts (default 5)
    sleep: the function used to wait, replaceable in tests
    """
    if attempts < 1:
        raise ValueError("attempts must be at least 1")

    last_error = None
    for attempt in range(attempts):
        try:
            return call()
        except Exception as error:
            last_error = error
            if attempt < attempts - 1:
                sleep(delay)
    raise last_error
