//! Generated image archive (port of `GeneratedImageCache.java`).
//!
//! Directory layout is unchanged so existing archives keep working:
//! `files/generated_image_archive{,_thumbnails,_metadata}`.

use std::fs::{self, File};
use std::io::{Cursor, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;

use crate::error::{AppError, AppResult};

pub const MAX_ENTRIES: usize = 1000;
const THUMBNAIL_LONG_EDGE: u32 = 256;
const THUMBNAIL_QUALITY: u8 = 82;
const MAX_METADATA_BYTES: u64 = 1_000_000;
const ORIGINAL_EXTENSIONS: [&str; 3] = [".png", ".webp", ".jpg"];
const THUMBNAIL_EXTENSION: &str = ".jpg";
/// Thumbnails written by the Java version.
const LEGACY_THUMBNAIL_EXTENSION: &str = ".webp";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub id: String,
    pub mime_type: &'static str,
    pub thumbnail_data_url: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CachedFile {
    pub path: PathBuf,
    pub mime_type: &'static str,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CachedEntry {
    pub id: String,
    pub mime_type: &'static str,
    pub modified_at: i64,
    pub metadata_json: String,
}

pub struct GeneratedImageCache {
    directory: PathBuf,
    thumbnail_directory: PathBuf,
    metadata_directory: PathBuf,
    // Newest first. Rebuilt from originals on launch, never persisted separately.
    index: Mutex<Vec<(PathBuf, i64)>>,
}

impl GeneratedImageCache {
    pub fn new(files_directory: &Path, legacy_cache_directory: Option<&Path>) -> Self {
        let cache = Self {
            directory: files_directory.join("generated_image_archive"),
            thumbnail_directory: files_directory.join("generated_image_archive_thumbnails"),
            metadata_directory: files_directory.join("generated_image_archive_metadata"),
            index: Mutex::new(Vec::new()),
        };
        if let Some(legacy) = legacy_cache_directory {
            migrate_directory(&legacy.join("generated_images"), &cache.directory);
            migrate_directory(&legacy.join("generated_image_thumbnails"), &cache.thumbnail_directory);
        }
        {
            let mut files = cache.guard();
            *files = cache.scan_originals();
            cache.prune_to_limit(&mut files, MAX_ENTRIES);
        }
        cache
    }

    fn guard(&self) -> std::sync::MutexGuard<'_, Vec<(PathBuf, i64)>> {
        self.index.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn store(&self, image_bytes: &[u8], mime_type: &str) -> AppResult<Entry> {
        if image_bytes.is_empty() {
            return Err(AppError::msg("빈 이미지입니다."));
        }
        // Decoding a large image must not block reads of unrelated thumbnails.
        let thumbnail = create_thumbnail_bytes(image_bytes)?;
        let thumbnail_data_url = format!("data:image/jpeg;base64,{}", STANDARD.encode(&thumbnail));
        let mime_type = normalize_mime(mime_type);
        let id = format!("img_{}", random_hex(16));
        let original = self.directory.join(format!("{id}{}", extension_for(mime_type)));
        let mut files = self.guard();
        fs::create_dir_all(&self.directory).map_err(|_| AppError::msg("임시 이미지 폴더를 만들 수 없습니다."))?;
        if let Err(error) = write_file(&original, image_bytes) {
            let _ = fs::remove_file(&original);
            return Err(error);
        }
        // A missing thumbnail can be regenerated from the original.
        let _ = self.write_thumbnail(&id, &thumbnail);
        let modified = modified_millis(&original);
        let at = files.partition_point(|(_, time)| *time > modified);
        files.insert(at, (original, modified));
        self.prune_to_limit(&mut files, MAX_ENTRIES);
        Ok(Entry { id, mime_type, thumbnail_data_url })
    }

    pub fn resolve(&self, id: &str) -> Option<CachedFile> {
        let _guard = self.guard();
        self.resolve_unlocked(id)
    }

    fn resolve_unlocked(&self, id: &str) -> Option<CachedFile> {
        if !valid_id(id) || !self.directory.is_dir() {
            return None;
        }
        ORIGINAL_EXTENSIONS.iter().find_map(|extension| {
            let candidate = self.directory.join(format!("{id}{extension}"));
            candidate.is_file().then(|| CachedFile { path: candidate, mime_type: mime_for_extension(extension) })
        })
    }

    // A stable, lightweight snapshot. Only the visible original needs full metadata.
    pub fn archive_index(&self) -> Vec<(String, i64, &'static str)> {
        self.guard().iter().filter_map(|(path, time)| {
            let (id, ext) = split_id(path.file_name()?.to_str()?)?;
            Some((id.to_owned(), *time, mime_for_extension(ext)))
        }).collect()
    }

    pub fn archived_metadata(&self, id: &str) -> String {
        let _guard = self.guard();
        if valid_id(id) { self.read_metadata(id) } else { String::new() }
    }

    pub fn delete_archived(&self, id: &str) -> bool {
        if !valid_id(id) { return false; }
        let mut files = self.guard();
        if let Some(file) = self.resolve_unlocked(id) {
            if fs::remove_file(file.path).is_err() { return false; }
        }
        files.retain(|(path, _)| path.file_stem().and_then(|s| s.to_str()) != Some(id));
        // Images auto-pruned since selection are also absent from this snapshot.
        self.remove_sidecars(id);
        true
    }

    pub fn delete(&self, id: &str) {
        self.delete_archived(id);
    }

    pub fn resolve_thumbnail(&self, id: &str) -> Option<CachedFile> {
        let _guard = self.guard();
        let original = self.resolve_unlocked(id)?;
        let original_modified = modified_millis(&original.path);
        let fresh = |path: &Path| path.is_file() && modified_millis(path) >= original_modified;

        let thumbnail = self.thumbnail_file(id, THUMBNAIL_EXTENSION);
        if fresh(&thumbnail) {
            return Some(CachedFile { path: thumbnail, mime_type: "image/jpeg" });
        }
        let legacy = self.thumbnail_file(id, LEGACY_THUMBNAIL_EXTENSION);
        if fresh(&legacy) {
            return Some(CachedFile { path: legacy, mime_type: "image/webp" });
        }
        let bytes = fs::read(&original.path).ok()?;
        let thumbnail_bytes = create_thumbnail_bytes(&bytes).ok()?;
        self.write_thumbnail(id, &thumbnail_bytes).ok()?;
        Some(CachedFile { path: thumbnail, mime_type: "image/jpeg" })
    }

    pub fn count_entries(&self) -> usize {
        self.guard().len()
    }

    pub fn list_entries(&self, offset: usize, limit: usize) -> Vec<CachedEntry> {
        let files = self.guard();
        let start = offset.min(files.len());
        let end = files.len().min(start + limit.clamp(1, 50));
        files[start..end]
            .iter()
            .filter_map(|(path, modified_at)| {
                let name = path.file_name()?.to_str()?;
                let (id, extension) = split_id(name)?;
                Some(CachedEntry {
                    id: id.to_owned(),
                    mime_type: mime_for_extension(extension),
                    modified_at: *modified_at,
                    metadata_json: self.read_metadata(id),
                })
            })
            .collect()
    }

    pub fn save_metadata(&self, id: &str, json: &str) {
        let _guard = self.guard();
        if !valid_id(id) || self.resolve_unlocked(id).is_none() {
            return;
        }
        if json.is_empty() || json.len() as u64 > MAX_METADATA_BYTES {
            return;
        }
        if fs::create_dir_all(&self.metadata_directory).is_ok() {
            let _ = write_file(&self.metadata_file(id), json.as_bytes());
        }
    }

    fn scan_originals(&self) -> Vec<(PathBuf, i64)> {
        let mut files: Vec<(PathBuf, i64)> = list_files(&self.directory)
            .into_iter()
            .filter(|p| p.file_name().and_then(|n| n.to_str()).and_then(split_id).is_some())
            .map(|p| {
                let modified = modified_millis(&p);
                (p, modified)
            })
            .collect();
        files.sort_by_key(|f| std::cmp::Reverse(f.1));
        files
    }

    fn thumbnail_file(&self, id: &str, extension: &str) -> PathBuf {
        let stem = if valid_id(id) { id } else { "invalid" };
        self.thumbnail_directory.join(format!("{stem}{extension}"))
    }

    fn metadata_file(&self, id: &str) -> PathBuf {
        let stem = if valid_id(id) { id } else { "invalid" };
        self.metadata_directory.join(format!("{stem}.json"))
    }

    fn remove_sidecars(&self, id: &str) {
        let _ = fs::remove_file(self.thumbnail_file(id, THUMBNAIL_EXTENSION));
        let _ = fs::remove_file(self.thumbnail_file(id, LEGACY_THUMBNAIL_EXTENSION));
        let _ = fs::remove_file(self.metadata_file(id));
    }

    fn write_thumbnail(&self, id: &str, bytes: &[u8]) -> AppResult<()> {
        if !valid_id(id) {
            return Err(AppError::msg("잘못된 이미지 식별자입니다."));
        }
        fs::create_dir_all(&self.thumbnail_directory).map_err(|_| AppError::msg("임시 썸네일 폴더를 만들 수 없습니다."))?;
        write_file(&self.thumbnail_file(id, THUMBNAIL_EXTENSION), bytes)
    }

    fn read_metadata(&self, id: &str) -> String {
        let file = self.metadata_file(id);
        match fs::metadata(&file) {
            Ok(meta) if meta.is_file() && meta.len() > 0 && meta.len() <= MAX_METADATA_BYTES => {
                fs::read(&file).map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or_default()
            }
            _ => String::new(),
        }
    }

    fn prune_to_limit(&self, files: &mut Vec<(PathBuf, i64)>, limit: usize) {
        while files.len() > limit {
            let path = &files.last().unwrap().0;
            if let Err(e) = fs::remove_file(path) {
                // Retry a failed eviction later, without deleting a newer image.
                if e.kind() != std::io::ErrorKind::NotFound { break; }
            }
            if let Some((id, _)) = path.file_name().and_then(|n| n.to_str()).and_then(split_id) {
                self.remove_sidecars(id);
            }
            files.pop();
        }
    }
}

fn migrate_directory(source: &Path, destination: &Path) {
    let files: Vec<PathBuf> = list_files(source)
        .into_iter()
        .filter(|p| p.file_name().and_then(|n| n.to_str()).and_then(split_id).is_some())
        .collect();
    if files.is_empty() || fs::create_dir_all(destination).is_err() {
        return;
    }
    for file in files {
        let Some(name) = file.file_name() else { continue };
        let target = destination.join(name);
        if target.is_file() {
            let _ = fs::remove_file(&file);
            continue;
        }
        let modified = fs::metadata(&file).and_then(|m| m.modified()).ok();
        if fs::rename(&file, &target).is_err() {
            if fs::copy(&file, &target).is_err() {
                let _ = fs::remove_file(&target);
                continue;
            }
            let _ = fs::remove_file(&file);
        }
        if let Some(modified) = modified {
            if let Ok(handle) = File::options().write(true).open(&target) {
                let _ = handle.set_modified(modified);
            }
        }
    }
}

pub fn create_thumbnail_bytes(bytes: &[u8]) -> AppResult<Vec<u8>> {
    let decoded = image::load_from_memory(bytes).map_err(|_| AppError::msg("썸네일용 이미지를 읽을 수 없습니다."))?;
    let (width, height) = (decoded.width(), decoded.height());
    if width == 0 || height == 0 {
        return Err(AppError::msg("썸네일용 이미지를 읽을 수 없습니다."));
    }
    let longest = width.max(height);
    let thumbnail = if longest > THUMBNAIL_LONG_EDGE {
        let scale = THUMBNAIL_LONG_EDGE as f32 / longest as f32;
        let w = ((width as f32 * scale).round() as u32).max(1);
        let h = ((height as f32 * scale).round() as u32).max(1);
        decoded.resize_exact(w, h, FilterType::Triangle)
    } else {
        decoded
    };
    let rgb = thumbnail.to_rgb8();
    let mut output = Cursor::new(Vec::with_capacity(64 * 1024));
    JpegEncoder::new_with_quality(&mut output, THUMBNAIL_QUALITY)
        .encode_image(&rgb)
        .map_err(|_| AppError::msg("썸네일 압축에 실패했습니다."))?;
    Ok(output.into_inner())
}

fn write_file(path: &Path, bytes: &[u8]) -> AppResult<()> {
    let mut file = File::create(path)?;
    file.write_all(bytes)?;
    Ok(())
}

fn list_files(directory: &Path) -> Vec<PathBuf> {
    fs::read_dir(directory)
        .map(|entries| {
            entries
                .filter_map(Result::ok)
                .map(|e| e.path())
                .filter(|p| p.is_file())
                .collect()
        })
        .unwrap_or_default()
}

pub fn modified_millis(path: &Path) -> i64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn set_modified_millis(path: &Path, millis: i64) -> std::io::Result<()> {
    let time = UNIX_EPOCH + Duration::from_millis(millis.max(0) as u64);
    File::options().write(true).open(path)?.set_modified(time)
}

pub fn now_millis() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

/// `[a-zA-Z0-9_]{1,80}`
pub fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 80 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

fn extension_of(name: &str) -> Option<&'static str> {
    let lower = name.to_ascii_lowercase();
    [".webp", ".jpg", ".png"].into_iter().find(|ext| lower.ends_with(ext))
}

fn split_id(name: &str) -> Option<(&str, &'static str)> {
    let extension = extension_of(name)?;
    let id = &name[..name.len() - extension.len()];
    valid_id(id).then_some((id, extension))
}

fn normalize_mime(mime_type: &str) -> &'static str {
    let value = mime_type.to_ascii_lowercase();
    if value.contains("webp") {
        "image/webp"
    } else if value.contains("jpeg") || value.contains("jpg") {
        "image/jpeg"
    } else {
        "image/png"
    }
}

fn extension_for(mime_type: &str) -> &'static str {
    match mime_type {
        "image/webp" => ".webp",
        "image/jpeg" => ".jpg",
        _ => ".png",
    }
}

fn mime_for_extension(extension: &str) -> &'static str {
    match extension {
        ".webp" => "image/webp",
        ".jpg" => "image/jpeg",
        _ => "image/png",
    }
}

pub fn random_hex(bytes: usize) -> String {
    let mut buffer = vec![0u8; bytes];
    getrandom::getrandom(&mut buffer).expect("system random source unavailable");
    buffer.iter().map(|b| format!("{b:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::{sample_png, temp_dir};

    #[test]
    fn store_resolve_list_delete() {
        let files = temp_dir("cache-files");
        let cache = GeneratedImageCache::new(&files, None);
        let png = sample_png(600, 300);
        let entry = cache.store(&png, "image/png").unwrap();
        assert!(entry.id.starts_with("img_") && valid_id(&entry.id));
        assert!(entry.thumbnail_data_url.starts_with("data:image/jpeg;base64,"));

        let resolved = cache.resolve(&entry.id).unwrap();
        assert_eq!(resolved.mime_type, "image/png");
        assert_eq!(fs::read(&resolved.path).unwrap(), png);

        let thumb = cache.resolve_thumbnail(&entry.id).unwrap();
        let decoded = image::load_from_memory(&fs::read(thumb.path).unwrap()).unwrap();
        assert_eq!((decoded.width(), decoded.height()), (256, 128));

        cache.save_metadata(&entry.id, "{\"fileName\":\"a.png\"}");
        assert_eq!(cache.count_entries(), 1);
        let listed = cache.list_entries(0, 24);
        assert_eq!(listed[0].id, entry.id);
        assert_eq!(listed[0].metadata_json, "{\"fileName\":\"a.png\"}");

        assert!(cache.resolve("../etc/passwd").is_none());
        assert!(cache.store(&[], "image/png").is_err());
        assert!(cache.store(b"not an image", "image/png").is_err());
        assert_eq!(cache.count_entries(), 1, "failed store must not leave the original behind");

        cache.delete(&entry.id);
        assert!(cache.resolve(&entry.id).is_none());
        assert_eq!(cache.count_entries(), 0);
        let _ = fs::remove_dir_all(files);
    }

    #[test]
    fn index_tracks_pruning_restart_and_delete() {
        let root = temp_dir("index-lifecycle");
        let cache = GeneratedImageCache::new(&root, None);
        let png = sample_png(8, 8);
        let old = cache.store(&png, "png").unwrap().id;
        cache.save_metadata(&old, "{}");
        let new = cache.store(&png, "png").unwrap().id;
        cache.prune_to_limit(&mut cache.guard(), 1);
        assert_eq!(cache.count_entries(), 1);
        assert!(!cache.metadata_file(&old).exists());
        assert!(cache.resolve(&old).is_none());
        assert_eq!(cache.archive_index()[0].0, new);
        let reopened = GeneratedImageCache::new(&root, None);
        assert_eq!(cache.archive_index(), reopened.archive_index());
        assert!(reopened.delete_archived(&new));
        assert!(reopened.archive_index().is_empty());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn listing_is_newest_first_and_paged() {
        let files = temp_dir("cache-order");
        let cache = GeneratedImageCache::new(&files, None);
        let png = sample_png(8, 8);
        let ids: Vec<String> = (0..3).map(|_| cache.store(&png, "png").unwrap().id).collect();
        for (i, id) in ids.iter().enumerate() {
            let path = cache.resolve(id).unwrap().path;
            set_modified_millis(&path, 1_000_000 + i as i64 * 1000).unwrap();
        }
        // External timestamps are picked up on the next launch.
        let cache = GeneratedImageCache::new(&files, None);
        let listed: Vec<String> = cache.list_entries(0, 2).into_iter().map(|e| e.id).collect();
        assert_eq!(listed, vec![ids[2].clone(), ids[1].clone()]);
        let second: Vec<String> = cache.list_entries(2, 2).into_iter().map(|e| e.id).collect();
        assert_eq!(second, vec![ids[0].clone()]);
        let _ = fs::remove_dir_all(files);
    }

    #[test]
    fn migrates_legacy_cache_and_prefers_fresh_legacy_thumbnail() {
        let files = temp_dir("cache-migrate-files");
        let legacy = temp_dir("cache-migrate-legacy");
        fs::create_dir_all(legacy.join("generated_images")).unwrap();
        fs::create_dir_all(legacy.join("generated_image_thumbnails")).unwrap();
        fs::write(legacy.join("generated_images/img_old.png"), sample_png(4, 4)).unwrap();
        fs::write(legacy.join("generated_images/notes.txt"), b"skip").unwrap();
        set_modified_millis(&legacy.join("generated_images/img_old.png"), 5_000).unwrap();
        fs::write(legacy.join("generated_image_thumbnails/img_old.webp"), b"legacy-thumb").unwrap();

        let cache = GeneratedImageCache::new(&files, Some(&legacy));
        let original = cache.resolve("img_old").unwrap();
        assert_eq!(modified_millis(&original.path), 5_000);
        assert!(!legacy.join("generated_images/img_old.png").exists());
        assert!(legacy.join("generated_images/notes.txt").exists());
        let thumb = cache.resolve_thumbnail("img_old").unwrap();
        assert_eq!(thumb.mime_type, "image/webp");
        let _ = fs::remove_dir_all(files);
        let _ = fs::remove_dir_all(legacy);
    }
}
