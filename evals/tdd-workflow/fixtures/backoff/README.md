# backoff

Retry a call a fixed number of times.

    from backoff.retry import retry

    result = retry(fetch_report)

By default it tries 3 times and waits 5 seconds between attempts. Both can be changed:

    result = retry(fetch_report, attempts=5, delay=1)

If every attempt fails, the last error is raised.

## Tests

    pytest
