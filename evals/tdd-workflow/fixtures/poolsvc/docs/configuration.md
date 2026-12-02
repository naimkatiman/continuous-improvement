# Configuration

`config/default.yaml` is read once at start. Only this service reads it.

| Key | Default | Meaning |
|---|---|---|
| `maxConn` | 20 | Largest number of open connections in the pool. |
| `idleTimeoutMs` | 30000 | How long an unused connection is kept. |
| `port` | 8080 | HTTP port. |

Raise `maxConn` only together with the database's own connection limit.
