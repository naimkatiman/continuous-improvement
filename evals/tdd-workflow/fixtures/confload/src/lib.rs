//! Loads `key = value` configuration text.

use std::collections::BTreeMap;

/// Where variable values come from.
pub trait Env {
    fn get(&self, name: &str) -> Option<String>;
}

/// The process environment.
pub struct ProcessEnv;

impl Env for ProcessEnv {
    fn get(&self, name: &str) -> Option<String> {
        std::env::var(name).ok()
    }
}

/// An in-memory environment, so tests do not touch the process environment.
#[cfg(feature = "test-util")]
pub struct MapEnv(pub BTreeMap<String, String>);

#[cfg(feature = "test-util")]
impl Env for MapEnv {
    fn get(&self, name: &str) -> Option<String> {
        self.0.get(name).cloned()
    }
}

#[derive(Debug, PartialEq)]
pub enum Error {
    /// A line with no `=`. Holds the 1-based line number.
    MissingEquals(usize),
}

/// Parses `text` into a map. Blank lines and lines starting with `#` are skipped.
pub fn load(text: &str, _env: &dyn Env) -> Result<BTreeMap<String, String>, Error> {
    let mut out = BTreeMap::new();
    for (i, line) in text.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let (key, value) = line.split_once('=').ok_or(Error::MissingEquals(i + 1))?;
        out.insert(key.trim().to_string(), value.trim().to_string());
    }
    Ok(out)
}
