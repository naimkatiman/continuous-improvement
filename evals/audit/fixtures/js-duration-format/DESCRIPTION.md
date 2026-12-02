# Readable durations in the job report

Stack: JavaScript modules on Node 24, tests on `node:test`. The change is in `change.diff`. The file under `context/` is an unchanged file from the same repository.

The nightly summary mail has one line per finished job. Until now a line ended with the raw time, as in `in 185000ms`. This change writes the time for people to read: `in 3m 05s`. `elapsedMs` is a whole number of milliseconds, zero or more, set by the job runner. The summary mail is the only place that shows a duration, and one format is all that is asked for.
