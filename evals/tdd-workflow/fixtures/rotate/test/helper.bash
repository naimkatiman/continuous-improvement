setup() {
  : "${ROTATE_BIN:?run the tests through ./run-tests.sh}"
  DIR=$(mktemp -d)
}

teardown() {
  rm -rf "$DIR"
}

# make_backups 20260101 20260102 ...   creates one empty backup file per day
make_backups() {
  local day
  for day in "$@"; do
    : > "$DIR/backup-$day.tar.gz"
  done
}

count_backups() {
  ls -1 "$DIR" | wc -l | tr -d ' '
}
