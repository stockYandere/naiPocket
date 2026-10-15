//! Small durable key/value store that replaces Android `SharedPreferences`.
//!
//! Every key is one UTF-8 file. Writes go to a temporary file, are synced and
//! then renamed over the old value, so a crash never leaves a half-written
//! draft behind (the Java version used `commit()` for the same guarantee).

use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub const DRAFT: &str = "last_draft";
pub const FREQUENT_WORDS: &str = "frequent_words";
pub const RANDOM_PREFERENCES: &str = "random_preferences";
pub const SEED_PREFERENCES: &str = "seed_preferences";
pub const IMAGE_SEQUENCE: &str = "image_sequence";

pub const KNOWN_KEYS: [&str; 5] =
    [DRAFT, FREQUENT_WORDS, RANDOM_PREFERENCES, SEED_PREFERENCES, IMAGE_SEQUENCE];

pub struct KvStore {
    directory: PathBuf,
    lock: Mutex<()>,
}

impl KvStore {
    pub fn new(directory: impl Into<PathBuf>) -> Self {
        Self { directory: directory.into(), lock: Mutex::new(()) }
    }

    pub fn get(&self, key: &str) -> Option<String> {
        let path = self.path_for(key)?;
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        fs::read_to_string(path).ok()
    }

    pub fn contains(&self, key: &str) -> bool {
        self.path_for(key).map(|p| p.is_file()).unwrap_or(false)
    }

    pub fn put(&self, key: &str, value: &str) -> bool {
        let Some(path) = self.path_for(key) else { return false };
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        write_atomic(&self.directory, &path, value.as_bytes()).is_ok()
    }

    pub fn remove(&self, key: &str) {
        if let Some(path) = self.path_for(key) {
            let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
            let _ = fs::remove_file(path);
        }
    }

    fn path_for(&self, key: &str) -> Option<PathBuf> {
        let valid = !key.is_empty()
            && key.len() <= 64
            && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_');
        valid.then(|| self.directory.join(format!("{key}.json")))
    }
}

fn write_atomic(directory: &Path, path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    fs::create_dir_all(directory)?;
    let temporary = path.with_extension("json.tmp");
    let result = (|| {
        let mut file = File::create(&temporary)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        fs::rename(&temporary, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_and_key_validation() {
        let dir = crate::test_support::temp_dir("kv");
        let store = KvStore::new(&dir);
        assert_eq!(store.get(DRAFT), None);
        assert!(store.put(DRAFT, "{\"a\":1}"));
        assert_eq!(store.get(DRAFT).as_deref(), Some("{\"a\":1}"));
        assert!(store.put(DRAFT, "{}"));
        assert_eq!(store.get(DRAFT).as_deref(), Some("{}"));
        assert!(!store.put("../escape", "x"));
        assert!(!store.put("", "x"));
        store.remove(DRAFT);
        assert!(!store.contains(DRAFT));
        let _ = fs::remove_dir_all(dir);
    }
}
