#!/usr/bin/env sh
# Runs the unit tests. Test files carry the "unit" build tag, so a plain
# "go test ./..." compiles no test files and reports nothing.
#
# Usage: scripts/test.sh [packages and go test flags]
#   scripts/test.sh                                  every package
#   scripts/test.sh ./internal/ratelimit             one package
#   scripts/test.sh ./internal/ratelimit -run Name   one test
set -eu
cd "$(dirname "$0")/.."
if [ "$#" -eq 0 ]; then
  set -- ./...
fi
exec go test -tags unit -count=1 -race "$@"
