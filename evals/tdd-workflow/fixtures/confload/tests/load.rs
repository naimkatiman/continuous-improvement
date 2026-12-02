use confload::{load, Error, MapEnv};

fn env(pairs: &[(&str, &str)]) -> MapEnv {
    MapEnv(
        pairs
            .iter()
            .map(|(name, value)| (name.to_string(), value.to_string()))
            .collect(),
    )
}

#[test]
fn reads_key_value_lines() {
    let settings = load("port = 8080\nhost = example.org\n", &env(&[])).unwrap();
    assert_eq!(settings["port"], "8080");
    assert_eq!(settings["host"], "example.org");
}

#[test]
fn skips_blank_lines_and_comments() {
    let settings = load("# server\n\nport = 8080\n", &env(&[])).unwrap();
    assert_eq!(settings.len(), 1);
}

#[test]
fn line_without_equals_is_an_error() {
    let result = load("port = 8080\nnonsense\n", &env(&[]));
    assert_eq!(result, Err(Error::MissingEquals(2)));
}
