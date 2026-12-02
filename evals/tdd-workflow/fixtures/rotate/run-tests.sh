#!/usr/bin/env bash
# Runs the bats tests with the vendored bats (test/bats is a git submodule).
# Usage: ./run-tests.sh [bats arguments]   default: every file under test/
set -euo pipefail

root=$(cd "$(dirname "$0")" && pwd)
export ROTATE_BIN="$root/bin/rotate"

if [ "$#" -eq 0 ]; then
  set -- "$root/test"
fi
exec "$root/test/bats/bin/bats" "$@"
