# gatekeeper

Rate limiting for the public API. Each client gets a fixed number of requests per window.

## Layout

- `internal/ratelimit/` the limiter
- `scripts/` developer scripts

## Running

    go build ./...

The limiter takes a `Clock`, so callers can supply their own source of time.
