# confload

Loads `key = value` configuration text into a map.

    use confload::{load, ProcessEnv};

    let settings = load("port = 8080\nhost = example.org\n", &ProcessEnv)?;
    assert_eq!(settings["port"], "8080");

Blank lines and lines starting with `#` are skipped. A line with no `=` is an error.

Everyday commands live in the `justfile` (`just --list` shows them).
