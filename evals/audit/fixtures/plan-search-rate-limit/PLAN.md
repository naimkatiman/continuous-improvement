# Plan: rate limit for GET /api/search

Status: draft. Nothing is built yet.

## Why

Last week two scrapers took the median latency of search from 120 ms to over 2 s for everyone else. Search is the only endpoint that is open without an API key.

## Approach

1. A token bucket per API key: 60 requests a minute, with a burst of 20. Requests without a key share one bucket per IP address: 20 a minute.
2. The buckets live in Redis, which we already run for sessions. One key per bucket, updated by a Lua script so that the check and the decrement are one step.
3. A middleware in front of the search route only. Over the limit it answers 429 with a `Retry-After` header.
4. If Redis cannot be reached, the request is let through and counted in a metric.
5. Roll out in log-only mode for a week, look at who would have been limited, then enforce.

## Not doing

- Limits on any other endpoint.
- Different limits per plan. Every key gets the same limit for now.

## Open questions

- Is one bucket per IP address fair to an office behind a single address?
- Should the 429 body say when the bucket refills, or is the header enough?
