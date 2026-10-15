//! In-app update: reads the release manifest published to the `myapps`
//! repository and downloads the APK with size and SHA-256 verification.
//! Installing is left to Android (`PackageInstaller`, in Java).

use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use std::time::Duration;

use serde_json::Value;
use sha2::{Digest, Sha256};

use crate::error::{AppError, AppResult};
use crate::json::{self, Object};

const MAX_MANIFEST_BYTES: u64 = 64 * 1024;
const MAX_APK_BYTES: u64 = 256 * 1024 * 1024;
const USER_AGENT: &str = "NAI-Pocket-Updater";

/// One entry of `apps/<app>/latest.json`.
#[derive(Debug, Clone, PartialEq)]
pub struct UpdateInfo {
    pub package_name: String,
    pub version_code: i64,
    pub version_name: String,
    pub apk_url: String,
    pub sha256: String,
    pub size: u64,
    pub notes: String,
    pub published_at: String,
}

impl UpdateInfo {
    pub fn parse(text: &str) -> AppResult<Self> {
        let object = json::parse_object(text).ok_or_else(|| AppError::msg("업데이트 정보를 해석할 수 없습니다."))?;
        Self::from_object(&object)
    }

    pub fn from_object(object: &Object) -> AppResult<Self> {
        let invalid = || AppError::msg("업데이트 정보가 올바르지 않습니다.");
        let version_code = object.get("versionCode").and_then(Value::as_i64).filter(|c| *c > 0).ok_or_else(invalid)?;
        let apk_url = json::opt_string(object, "apkUrl", "");
        if !apk_url.starts_with("https://") {
            return Err(invalid());
        }
        let sha256 = json::opt_string(object, "sha256", "").to_ascii_lowercase();
        if sha256.len() != 64 || !sha256.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(invalid());
        }
        let size = object.get("size").and_then(Value::as_u64).filter(|s| *s > 0 && *s <= MAX_APK_BYTES).ok_or_else(invalid)?;
        Ok(Self {
            package_name: json::opt_string(object, "packageName", ""),
            version_code,
            version_name: json::opt_string(object, "versionName", ""),
            apk_url,
            sha256,
            size,
            notes: json::opt_string(object, "notes", ""),
            published_at: json::opt_string(object, "publishedAt", ""),
        })
    }

    pub fn to_json(&self) -> String {
        serde_json::json!({
            "packageName": self.package_name,
            "versionCode": self.version_code,
            "versionName": self.version_name,
            "apkUrl": self.apk_url,
            "sha256": self.sha256,
            "size": self.size,
            "notes": self.notes,
            "publishedAt": self.published_at,
        })
        .to_string()
    }

    /// Newer build of the same app?
    pub fn is_update_for(&self, package_name: &str, current_version_code: i64) -> bool {
        (self.package_name.is_empty() || self.package_name == package_name) && self.version_code > current_version_code
    }
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(60))
        .user_agent(USER_AGENT)
        .try_proxy_from_env(true)
        .build()
}

fn get(url: &str) -> AppResult<ureq::Response> {
    if !url.starts_with("https://") {
        return Err(AppError::msg("업데이트 주소가 올바르지 않습니다."));
    }
    match agent().get(url).set("Cache-Control", "no-cache").call() {
        Ok(response) => Ok(response),
        Err(ureq::Error::Status(code, _)) => Err(AppError::api(code, format!("업데이트 서버 응답 오류 ({code})"))),
        Err(ureq::Error::Transport(t)) => Err(AppError::msg(format!(
            "업데이트 서버에 연결하지 못했습니다. {}",
            t.message().unwrap_or_default()
        ))),
    }
}

pub fn fetch_manifest(url: &str) -> AppResult<UpdateInfo> {
    let mut body = String::new();
    get(url)?
        .into_reader()
        .take(MAX_MANIFEST_BYTES)
        .read_to_string(&mut body)
        .map_err(|_| AppError::msg("업데이트 정보를 읽지 못했습니다."))?;
    UpdateInfo::parse(&body)
}

/// Downloads `info.apk_url` to `destination`, verifying size and SHA-256.
pub fn download(info: &UpdateInfo, destination: &Path, progress: &dyn Fn(u64, u64), cancelled: &dyn Fn() -> bool) -> AppResult<()> {
    let response = get(&info.apk_url)?;
    save_verified(response.into_reader(), info, destination, progress, cancelled)
}

/// Streams `input` to `destination`; the file only appears under its final
/// name once size and hash match.
pub fn save_verified(
    input: impl Read,
    info: &UpdateInfo,
    destination: &Path,
    progress: &dyn Fn(u64, u64),
    cancelled: &dyn Fn() -> bool,
) -> AppResult<()> {
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent)?;
    }
    let partial = destination.with_extension("part");
    let result = (|| {
        let mut output = File::create(&partial)?;
        let mut hasher = Sha256::new();
        let mut reader = input.take(info.size + 1);
        let mut buffer = vec![0u8; 64 * 1024];
        let mut done: u64 = 0;
        loop {
            if cancelled() {
                return Err(AppError::msg("업데이트 다운로드를 취소했습니다."));
            }
            let read = reader.read(&mut buffer).map_err(|_| AppError::msg("업데이트 다운로드가 중단되었습니다."))?;
            if read == 0 {
                break;
            }
            done += read as u64;
            if done > info.size {
                return Err(AppError::msg("업데이트 파일 크기가 예상과 다릅니다."));
            }
            hasher.update(&buffer[..read]);
            output.write_all(&buffer[..read])?;
            progress(done, info.size);
        }
        if done != info.size {
            return Err(AppError::msg("업데이트 파일 크기가 예상과 다릅니다."));
        }
        let digest: String = hasher.finalize().iter().map(|b| format!("{b:02x}")).collect();
        if digest != info.sha256 {
            return Err(AppError::msg("업데이트 파일 검증에 실패했습니다."));
        }
        output.sync_all()?;
        drop(output);
        fs::rename(&partial, destination)?;
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(&partial);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::temp_dir;

    fn sha(bytes: &[u8]) -> String {
        Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
    }

    fn manifest(bytes: &[u8]) -> String {
        serde_json::json!({
            "app": "nai-pocket",
            "packageName": "com.example.novelaiaccount.r",
            "versionCode": 92,
            "versionName": "0.11.40(r)",
            "apkUrl": "https://github.com/stockYandere/myapps/releases/download/nai-pocket-v0.11.40r/NAI-Pocket-0.11.40r.apk",
            "sha256": sha(bytes).to_uppercase(),
            "size": bytes.len(),
            "notes": "변경 내용",
            "publishedAt": "2026-10-15T00:00:00Z"
        })
        .to_string()
    }

    #[test]
    fn parses_and_compares_versions() {
        let info = UpdateInfo::parse(&manifest(b"apk")).unwrap();
        assert_eq!(info.version_code, 92);
        assert_eq!(info.sha256, sha(b"apk"));
        assert!(info.is_update_for("com.example.novelaiaccount.r", 91));
        assert!(!info.is_update_for("com.example.novelaiaccount.r", 92));
        assert!(!info.is_update_for("com.example.novelaiaccount", 1));
        assert_eq!(UpdateInfo::parse(&info.to_json()).unwrap(), info);
    }

    #[test]
    fn rejects_bad_manifests() {
        let good: Value = serde_json::from_str(&manifest(b"apk")).unwrap();
        let broken = |key: &str, value: Value| {
            let mut v = good.clone();
            v[key] = value;
            UpdateInfo::parse(&v.to_string()).is_err()
        };
        assert!(broken("apkUrl", Value::from("http://example.com/a.apk")));
        assert!(broken("sha256", Value::from("abc")));
        assert!(broken("size", Value::from(0)));
        assert!(broken("versionCode", Value::from("92")));
        assert!(UpdateInfo::parse("[]").is_err());
    }

    #[test]
    fn verifies_downloads() {
        let dir = temp_dir("update");
        let apk = vec![7u8; 200_000];
        let info = UpdateInfo::parse(&manifest(&apk)).unwrap();
        let destination = dir.join("update.apk");
        let seen = std::cell::Cell::new(0u64);
        save_verified(apk.as_slice(), &info, &destination, &|done, total| { assert_eq!(total, 200_000); seen.set(done) }, &|| false).unwrap();
        assert_eq!(seen.get(), 200_000);
        assert_eq!(fs::read(&destination).unwrap(), apk);

        let tampered = vec![8u8; 200_000];
        let bad = dir.join("bad.apk");
        assert_eq!(save_verified(tampered.as_slice(), &info, &bad, &|_, _| {}, &|| false).unwrap_err().message, "업데이트 파일 검증에 실패했습니다.");
        assert!(!bad.exists() && !bad.with_extension("part").exists());
        assert!(save_verified(&apk[..1000], &info, &bad, &|_, _| {}, &|| false).is_err());
        let longer = [apk.clone(), vec![1]].concat();
        assert!(save_verified(longer.as_slice(), &info, &bad, &|_, _| {}, &|| false).is_err());
        assert!(save_verified(apk.as_slice(), &info, &bad, &|_, _| {}, &|| true).is_err());
        assert!(!bad.exists());
        let _ = fs::remove_dir_all(dir);
    }
}
