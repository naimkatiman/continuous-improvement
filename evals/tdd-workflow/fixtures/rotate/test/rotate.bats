load helper

@test "keeps the newest 7 backups and removes the older ones" {
  make_backups 20260101 20260102 20260103 20260104 20260105 20260106 20260107 20260108 20260109
  run "$ROTATE_BIN" "$DIR"
  [ "$status" -eq 0 ]
  [ "$(count_backups)" -eq 7 ]
  [ ! -e "$DIR/backup-20260101.tar.gz" ]
  [ ! -e "$DIR/backup-20260102.tar.gz" ]
}

@test "prints one line for each file it removes" {
  make_backups 20260101 20260102 20260103 20260104 20260105 20260106 20260107 20260108
  run "$ROTATE_BIN" "$DIR"
  [ "$output" = "removed backup-20260101.tar.gz" ]
}

@test "a missing directory is an error" {
  run "$ROTATE_BIN" "$DIR/nowhere"
  [ "$status" -eq 1 ]
}

@test "no arguments prints the usage and exits 2" {
  run "$ROTATE_BIN"
  [ "$status" -eq 2 ]
}
