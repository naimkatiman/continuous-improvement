# rotate

Prunes old backups. Backups are files named `backup-YYYYMMDD.tar.gz` in one directory.

    bin/rotate /var/backups/db

Keeps the newest 7 and removes the rest, printing `removed <name>` for each file it deletes.

## Tests

The tests are bats files under `test/`. bats itself is vendored as a git submodule in `test/bats`, so there is nothing to install.

    ./run-tests.sh                    # every test
    ./run-tests.sh test/rotate.bats   # one file

Run them through the script: it points the tests at `bin/rotate` and uses the vendored bats.
