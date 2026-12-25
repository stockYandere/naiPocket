//! Application core: everything the old `MainActivity.AccountBridge` did,
//! minus the Android framework calls, which go through [`Platform`].

use std::io::Read;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicI32, Ordering};
use std::sync::{mpsc, Arc, Mutex, RwLock};
use std::thread;

use serde_json::{json, Value};

use crate::cache::{self, GeneratedImageCache};
use crate::client::{self, NovelAiClient};
use crate::error::{AppError, AppResult};
use crate::json::{self, js_string_literal};
use crate::metadata;
use crate::store::{self, KvStore};
use crate::transfer::{self, SharedImageFiles};
use crate::updater::{self, UpdateInfo};

const MAX_RANDOM_PREFS_LENGTH: usize = 4 * 1024 * 1024;
const MAX_DRAFT_LENGTH: usize = 8_000_000;
const MAX_FREQUENT_WORDS_LENGTH: usize = 2 * 1024 * 1024;
const MAX_SEED_PREFS_LENGTH: usize = 512;
const MAX_SHARED_IMAGES: usize = 200;

/// Android-only services, implemented in Java (`NativePlatform`).
pub trait Platform: Send + Sync {
    /// Runs `script` in the WebView on the UI thread.
    fn evaluate_javascript(&self, script: &str);
    fn read_token(&self) -> Option<String>;
    fn save_token(&self, token: &str) -> Result<(), String>;
    fn has_token(&self) -> bool;
    fn clear_token(&self);
    /// Writes into `Pictures/NAI Pocket` (MediaStore on API 29+).
    fn write_gallery_image(&self, display_name: &str, mime_type: &str, bytes: &[u8]) -> Result<(), String>;
    fn open_content(&self, uri: &str) -> Result<Box<dyn Read + Send>, String>;
    fn read_asset(&self, path: &str) -> Option<Vec<u8>>;
    /// Current local month as `yyMM`.
    fn month_stamp(&self) -> String;
    fn shared_images_ready(&self, serial: i32, payload: &str, tokens: &[String]);
    fn shared_images_failed(&self, serial: i32, message: &str);
    /// Result of an update check: newer release JSON, or an error message, or neither.
    fn update_check_result(&self, info_json: Option<&str>, error: Option<&str>);
    fn update_progress(&self, downloaded: u64, total: u64);
    fn update_ready(&self, apk_path: &str);
    fn update_failed(&self, message: &str);
}

type Job = Box<dyn FnOnce() + Send>;

/// Single background thread, like `Executors.newSingleThreadExecutor()`.
struct Worker {
    sender: Mutex<mpsc::Sender<Job>>,
}

impl Worker {
    fn new(name: &str, thread_init: Arc<dyn Fn() + Send + Sync>) -> Self {
        let (sender, receiver) = mpsc::channel::<Job>();
        thread::Builder::new()
            .name(name.to_owned())
            .spawn(move || {
                thread_init();
                for job in receiver {
                    let _ = catch_unwind(AssertUnwindSafe(job));
                }
            })
            .expect("failed to start worker thread");
        Self { sender: Mutex::new(sender) }
    }

    fn execute(&self, job: impl FnOnce() + Send + 'static) {
        let sender = self.sender.lock().unwrap_or_else(|e| e.into_inner());
        let _ = sender.send(Box::new(job));
    }
}

pub struct App {
    platform: RwLock<Option<Arc<dyn Platform>>>,
    client: NovelAiClient,
    cache: GeneratedImageCache,
    transfer: Option<SharedImageFiles>,
    store: KvStore,
    api_worker: Worker,
    account_worker: Worker,
    refresh_queued: AtomicBool,
    gallery_worker: Worker,
    incoming_worker: Worker,
    incoming_serial: AtomicI32,
    update_worker: Worker,
    update_cancelled: AtomicBool,
    updates_dir: PathBuf,
}

pub struct SavedImage {
    pub display_name: String,
}

struct MonthlyImageName {
    month: String,
    count: i64,
    display_name: String,
}

impl App {
    pub fn new(files_dir: &Path, cache_dir: &Path, thread_init: Arc<dyn Fn() + Send + Sync>) -> Arc<Self> {
        Arc::new(Self {
            platform: RwLock::new(None),
            client: NovelAiClient::new(),
            cache: GeneratedImageCache::new(files_dir, Some(cache_dir)),
            transfer: SharedImageFiles::new(cache_dir).ok(),
            store: KvStore::new(files_dir.join("native_store")),
            api_worker: Worker::new("nai-api", thread_init.clone()),
            account_worker: Worker::new("nai-account", thread_init.clone()),
            refresh_queued: AtomicBool::new(false),
            gallery_worker: Worker::new("nai-gallery", thread_init.clone()),
            incoming_worker: Worker::new("nai-incoming", thread_init.clone()),
            incoming_serial: AtomicI32::new(0),
            update_worker: Worker::new("nai-update", thread_init),
            update_cancelled: AtomicBool::new(false),
            updates_dir: cache_dir.join("updates"),
        })
    }

    pub fn set_platform(&self, platform: Option<Arc<dyn Platform>>) {
        *self.platform.write().unwrap_or_else(|e| e.into_inner()) = platform;
    }

    fn platform(&self) -> Option<Arc<dyn Platform>> {
        self.platform.read().unwrap_or_else(|e| e.into_inner()).clone()
    }

    fn eval(&self, script: String) {
        if let Some(platform) = self.platform() {
            platform.evaluate_javascript(&script);
        }
    }

    fn read_token(&self) -> Option<String> {
        self.platform().and_then(|p| p.read_token()).filter(|t| !t.is_empty())
    }

    // ---- account -------------------------------------------------------

    pub fn has_token(&self) -> bool {
        self.platform().map(|p| p.has_token()).unwrap_or(false)
    }

    pub fn masked_token(&self) -> String {
        let Some(token) = self.platform().and_then(|p| p.read_token()) else { return String::new() };
        let chars: Vec<char> = token.chars().collect();
        if json::java_length(&token) < 10 {
            return "••••••••".to_owned();
        }
        let head: String = chars[..4].iter().collect();
        let tail: String = chars[chars.len() - 4..].iter().collect();
        format!("{head}••••••••{tail}")
    }

    pub fn save_and_refresh(self: &Arc<Self>, token: String) {
        let app = self.clone();
        // An explicit credential change must finish before the next generation.
        self.api_worker.execute(move || {
            let candidate = token.trim().to_owned();
            let result = app.client.fetch_account_snapshot(&candidate).and_then(|data| {
                let platform = app.platform().ok_or_else(|| AppError::msg("앱이 준비되지 않았습니다."))?;
                platform.save_token(&candidate).map_err(AppError::msg)?;
                Ok(data)
            });
            match result {
                Ok(data) => app.callback_account(&data),
                Err(error) => app.callback_account_error(&error),
            }
        });
    }

    pub fn refresh_account(self: &Arc<Self>) {
        // At most one trailing refresh when the previous network call is slow.
        if self.refresh_queued.swap(true, Ordering::AcqRel) { return; }
        let app = self.clone();
        self.account_worker.execute(move || {
            app.refresh_queued.store(false, Ordering::Release);
            let Some(token) = app.read_token() else {
                app.callback_account_error(&AppError::msg("저장된 API 토큰이 없습니다."));
                return;
            };
            let result = app.client.fetch_account_snapshot(&token);
            if app.read_token().as_deref() != Some(token.as_str()) { return; }
            match result {
                Ok(data) => app.callback_account(&data),
                Err(error) => app.callback_account_error(&error),
            }
        });
    }

    pub fn generate_image(self: &Arc<Self>, request_json: String) {
        let app = self.clone();
        self.api_worker.execute(move || {
            let Some(token) = app.read_token() else {
                app.callback_generation_error(&AppError::msg("저장된 API 키가 없습니다."));
                return;
            };
            let request_text = if request_json.is_empty() { "{}" } else { request_json.as_str() };
            let Some(request) = json::parse_object(request_text) else {
                app.callback_generation_error(&AppError::msg("생성 요청 형식이 올바르지 않습니다."));
                return;
            };
            match app.client.generate_image(&token, &request) {
                Ok(result) => app.callback_generation_success(&result),
                Err(error) => app.callback_generation_error(&error),
            }
        });
    }

    pub fn clear_token(&self) {
        if let Some(platform) = self.platform() {
            platform.clear_token();
        }
        self.eval("window.NAIApp&&window.NAIApp.onTokenCleared()".to_owned());
    }

    fn callback_account(&self, data: &Value) {
        let payload = js_string_literal(&data.to_string());
        self.eval(format!("window.NAIApp&&window.NAIApp.onAccountData({payload})"));
    }

    fn callback_account_error(&self, error: &AppError) {
        let payload = js_string_literal(&json!({ "status": error.status, "message": error.message }).to_string());
        self.eval(format!("window.NAIApp&&window.NAIApp.onAccountError({payload})"));
    }

    fn callback_generation_success(&self, result: &client::GenerationResult) {
        let entry = match self.cache.store(&result.image_bytes, result.mime_type) {
            Ok(entry) => entry,
            Err(error) => {
                self.callback_generation_error(&error);
                return;
            }
        };
        let response = json!({
            "cacheId": entry.id,
            "thumbnailDataUrl": entry.thumbnail_data_url,
            "fileName": result.file_name,
            "seed": result.seed,
            "model": result.model,
        });
        let payload = js_string_literal(&response.to_string());
        self.eval(format!("window.NAIApp&&window.NAIApp.onGenerationSuccess({payload})"));
    }

    fn callback_generation_error(&self, error: &AppError) {
        let message = if error.message.is_empty() { "이미지 생성 오류" } else { &error.message };
        let payload = js_string_literal(&json!({ "status": error.status, "message": message }).to_string());
        self.eval(format!("window.NAIApp&&window.NAIApp.onGenerationError({payload})"));
    }

    // ---- persisted preferences ----------------------------------------

    fn load(&self, key: &str) -> String {
        self.store.get(key).unwrap_or_default()
    }

    pub fn load_draft(&self) -> String {
        self.load(store::DRAFT)
    }

    pub fn save_draft(&self, draft: &str) -> bool {
        if draft.is_empty() || json::java_length(draft) > MAX_DRAFT_LENGTH || json::parse_object(draft).is_none() {
            return false;
        }
        self.store.put(store::DRAFT, draft)
    }

    pub fn load_frequent_words(&self) -> String {
        self.load(store::FREQUENT_WORDS)
    }

    pub fn save_frequent_words(&self, words: &str) -> bool {
        if json::java_length(words) > MAX_FREQUENT_WORDS_LENGTH {
            return false;
        }
        let Some(value) = json::parse_object(words) else { return false };
        let within = |key| matches!(json::array_len(&value, key), Some(n) if n <= 300);
        if json::opt_int(&value, "version", 0) != 1 || !within("main") || !within("characters") {
            return false;
        }
        self.store.put(store::FREQUENT_WORDS, words)
    }

    pub fn load_random_preferences(&self) -> String {
        self.load(store::RANDOM_PREFERENCES)
    }

    pub fn save_random_preferences(&self, preferences: &str) -> bool {
        if preferences.is_empty() || json::java_length(preferences) > MAX_RANDOM_PREFS_LENGTH {
            return false;
        }
        let Some(value) = json::parse_object(preferences) else { return false };
        if json::opt_int(&value, "version", 0) != 1 || !matches!(json::array_len(&value, "characters"), Some(n) if n <= 32) {
            return false;
        }
        // Separate from the image-session/draft state; durable before returning to JavaScript.
        self.store.put(store::RANDOM_PREFERENCES, preferences)
    }

    pub fn load_seed_preferences(&self) -> String {
        self.load(store::SEED_PREFERENCES)
    }

    pub fn save_seed_preferences(&self, preferences: &str) -> bool {
        if json::java_length(preferences) > MAX_SEED_PREFS_LENGTH {
            return false;
        }
        let Some(value) = json::parse_object(preferences) else { return false };
        if json::opt_int(&value, "version", 0) != 1 {
            return false;
        }
        let no_value = json::is_null_or_missing(&value, "value");
        if !no_value && client::parse_seed(&value["value"]).is_err() {
            return false;
        }
        if json::opt_bool(&value, "fixed", false) && no_value {
            return false;
        }
        self.store.put(store::SEED_PREFERENCES, preferences)
    }

    /// One-time import of a value from the Java-era `SharedPreferences`.
    pub fn migrate_legacy_preference(&self, key: &str, value: &str) -> bool {
        if !store::KNOWN_KEYS.contains(&key) {
            return false;
        }
        self.store.contains(key) || self.store.put(key, value)
    }

    // ---- archive ---------------------------------------------------------

    pub fn archive_index(&self) -> String {
        let rows: Vec<_> = self.cache.archive_index().into_iter().map(|(id, time, mime)| {
            json!({"cacheId": id, "modifiedAt": time, "mimeType": mime})
        }).collect();
        Value::Array(rows).to_string()
    }

    pub fn archive_metadata(&self, ids: &str, prompts_only: bool) -> String {
        let ids: Vec<String> = serde_json::from_str(ids).unwrap_or_default();
        let limit = if prompts_only { 24 } else { 1 };
        let rows = ids.iter().take(limit).map(|id| {
            let saved: Value = serde_json::from_str(&self.cache.archived_metadata(id)).unwrap_or(Value::Null);
            if !prompts_only { return saved; }
            let request = &saved["meta"]["request"];
            let mut texts = vec![request["prompt"].as_str().unwrap_or("")];
            if let Some(chars) = request["characters"].as_array() {
                texts.extend(chars.iter().filter_map(|c| c["positive"].as_str()));
            }
            json!(texts)
        }).collect();
        Value::Array(rows).to_string()
    }

    pub fn delete_archived_images(self: &Arc<Self>, ids: String) {
        let app = self.clone();
        // Never re-query by position or filter after the user confirms the IDs.
        self.incoming_worker.execute(move || {
            let mut ids: Vec<String> = serde_json::from_str(&ids).unwrap_or_default();
            if ids.len() > cache::MAX_ENTRIES { ids.clear(); }
            ids.retain(|id| app.cache.delete_archived(id));
            let removed = json!(ids);
            app.eval(format!("window.NAIArchive&&window.NAIArchive.onDeleted({removed})"));
        });
    }

    pub fn list_archived_images(&self, page: i32, page_size: i32) -> String {
        let safe_page_size = page_size.clamp(1, 24) as i64;
        let total = self.cache.count_entries() as i64;
        let max_page = ((total - 1) / safe_page_size).max(0);
        let safe_page = (page as i64).clamp(0, max_page);
        let items: Vec<Value> = self
            .cache
            .list_entries((safe_page * safe_page_size) as usize, safe_page_size as usize)
            .into_iter()
            .filter_map(|entry| {
                let mut item = json::Object::new();
                item.insert("cacheId".into(), json!(entry.id));
                item.insert("mimeType".into(), json!(entry.mime_type));
                item.insert("modifiedAt".into(), json!(entry.modified_at));
                if !entry.metadata_json.is_empty() {
                    // Unreadable metadata drops the item, as the Java version did.
                    let saved = json::parse_object(&entry.metadata_json)?;
                    item.insert("fileName".into(), json!(json::opt_string(&saved, "fileName", "")));
                    if let Some(meta @ Value::Object(_)) = saved.get("meta") {
                        item.insert("meta".into(), meta.clone());
                    }
                }
                Some(Value::Object(item))
            })
            .collect();
        json!({
            "total": total,
            "max": cache::MAX_ENTRIES,
            "page": safe_page,
            "pageSize": safe_page_size,
            "items": items,
        })
        .to_string()
    }

    pub fn update_archived_image_metadata(&self, cache_id: &str, metadata_json: &str) {
        if metadata_json.is_empty() || json::parse_object(metadata_json).is_none() {
            return;
        }
        self.cache.save_metadata(cache_id, metadata_json);
    }

    pub fn delete_cached_image(self: &Arc<Self>, cache_id: String) {
        let app = self.clone();
        self.gallery_worker.execute(move || app.cache.delete(&cache_id));
    }

    /// Backs `https://nai-pocket.invalid/{cache,cache-thumb}/<id>` in the WebView.
    pub fn resolve_cached_file(&self, kind: &str, id: &str) -> Option<(PathBuf, &'static str)> {
        let cached = match kind {
            "cache" => self.cache.resolve(id),
            "cache-thumb" => self.cache.resolve_thumbnail(id),
            _ => None,
        }?;
        Some((cached.path, cached.mime_type))
    }

    // ---- gallery ---------------------------------------------------------

    pub fn save_image(self: &Arc<Self>, data_url: String) {
        let app = self.clone();
        self.gallery_worker.execute(move || match app.write_image_to_gallery(&data_url) {
            Ok(saved) => {
                let name = js_string_literal(&saved.display_name);
                app.eval(format!("window.NAIApp&&window.NAIApp.onImageSaved({name})"));
            }
            Err(error) => {
                let message = js_string_literal(if error.message.is_empty() { "이미지 저장 오류" } else { &error.message });
                app.eval(format!("window.NAIApp&&window.NAIApp.onImageSaveError({message})"));
            }
        });
    }

    /// `requested_name` is honoured only for "save as"; plain save keeps the
    /// monthly `yyMM_N` sequence.
    pub fn save_cached_image(self: &Arc<Self>, cache_id: String, requested_name: Option<String>) {
        let app = self.clone();
        self.gallery_worker.execute(move || {
            let quoted_id = js_string_literal(&cache_id);
            match app.write_cached_image_to_gallery(&cache_id, requested_name.as_deref()) {
                Ok(saved) => {
                    let name = js_string_literal(&saved.display_name);
                    app.eval(format!(
                        "window.NAIApp&&(window.NAIApp.onCachedImageSaved?window.NAIApp.onCachedImageSaved({quoted_id},{name}):window.NAIApp.onImageSaved({name}))"
                    ));
                }
                Err(error) => {
                    let message = js_string_literal(if error.message.is_empty() { "이미지 저장 오류" } else { &error.message });
                    app.eval(format!(
                        "window.NAIApp&&(window.NAIApp.onCachedImageSaveError?window.NAIApp.onCachedImageSaveError({quoted_id},{message}):window.NAIApp.onImageSaveError({message}))"
                    ));
                }
            }
        });
    }

    pub fn write_image_to_gallery(&self, data_url: &str) -> AppResult<SavedImage> {
        let (mime, extension, bytes) = decode_image_data_url(data_url)?;
        let image_name = self.next_monthly_image_name(extension);
        self.write_gallery(&image_name.display_name, &mime, &bytes)?;
        self.commit_monthly_image_name(&image_name);
        Ok(SavedImage { display_name: image_name.display_name })
    }

    pub fn write_cached_image_to_gallery(&self, cache_id: &str, requested_name: Option<&str>) -> AppResult<SavedImage> {
        let cached = self.cache.resolve(cache_id).ok_or_else(|| AppError::msg("원본 임시 이미지를 찾을 수 없습니다."))?;
        let extension = if cached.mime_type.contains("jpeg") {
            ".jpg"
        } else if cached.mime_type.contains("webp") {
            ".webp"
        } else {
            ".png"
        };
        let preferred = requested_name.and_then(|name| safe_requested_image_name(name, extension));
        let monthly = preferred.is_none().then(|| self.next_monthly_image_name(extension));
        let display_name = preferred.unwrap_or_else(|| monthly.as_ref().map(|m| m.display_name.clone()).unwrap_or_default());
        let bytes = std::fs::read(&cached.path)?;
        self.write_gallery(&display_name, cached.mime_type, &bytes)?;
        if let Some(monthly) = &monthly {
            self.commit_monthly_image_name(monthly);
        }
        Ok(SavedImage { display_name })
    }

    fn write_gallery(&self, display_name: &str, mime: &str, bytes: &[u8]) -> AppResult<()> {
        let platform = self.platform().ok_or_else(|| AppError::msg("앱이 준비되지 않았습니다."))?;
        platform.write_gallery_image(display_name, mime, bytes).map_err(AppError::msg)
    }

    fn next_monthly_image_name(&self, extension: &str) -> MonthlyImageName {
        let month = self.platform().map(|p| p.month_stamp()).unwrap_or_default();
        let saved = self.store.get(store::IMAGE_SEQUENCE).and_then(|t| json::parse_object(&t));
        let count = match &saved {
            Some(s) if json::opt_string(s, "month", "") == month => json::opt_int(s, "count", 0) as i64 + 1,
            _ => 1,
        };
        let display_name = format!("{month}_{count}{extension}");
        MonthlyImageName { month, count, display_name }
    }

    fn commit_monthly_image_name(&self, name: &MonthlyImageName) {
        self.store.put(store::IMAGE_SEQUENCE, &json!({ "month": name.month, "count": name.count }).to_string());
    }

    // ---- misc helpers called synchronously from JavaScript ---------------

    pub fn inflate_metadata_text(&self, encoded: &str, as_utf8: bool) -> String {
        metadata::inflate_metadata_text(encoded, as_utf8)
    }

    pub fn gunzip_metadata_text(&self, encoded: &str) -> String {
        metadata::gunzip_metadata_text(encoded)
    }

    pub fn inflate_raw_text(&self, encoded: &str) -> String {
        metadata::inflate_raw_text(encoded)
    }

    pub fn load_random_asset(&self, file_name: &str) -> String {
        if !is_random_asset_name(file_name) {
            return String::new();
        }
        match self.platform().and_then(|p| p.read_asset(&format!("random/{file_name}"))) {
            Some(bytes) if bytes.len() <= metadata::MAX_METADATA_TEXT_BYTES => String::from_utf8_lossy(&bytes).into_owned(),
            _ => String::new(),
        }
    }

    // ---- in-app update ---------------------------------------------------

    /// Checks `manifest_url` off the UI thread and reports through
    /// [`Platform::update_check_result`].
    pub fn check_for_update(self: &Arc<Self>, manifest_url: String, current_version_code: i64, package_name: String) {
        let app = self.clone();
        self.update_worker.execute(move || {
            let Some(platform) = app.platform() else { return };
            match updater::fetch_manifest(&manifest_url) {
                Ok(info) if info.is_update_for(&package_name, current_version_code) => {
                    platform.update_check_result(Some(&info.to_json()), None)
                }
                Ok(_) => platform.update_check_result(None, None),
                Err(error) => platform.update_check_result(None, Some(&error.message)),
            }
        });
    }

    pub fn download_update(self: &Arc<Self>, info_json: String) {
        self.update_cancelled.store(false, Ordering::SeqCst);
        let app = self.clone();
        self.update_worker.execute(move || {
            let Some(platform) = app.platform() else { return };
            let result = UpdateInfo::parse(&info_json).and_then(|info| {
                // Only one pending update APK is ever kept.
                let _ = std::fs::remove_dir_all(&app.updates_dir);
                let destination = app.updates_dir.join(format!("update-{}.apk", info.version_code));
                let last_percent = AtomicI32::new(-1);
                let progress = |done: u64, total: u64| {
                    let percent = (done * 100 / total.max(1)) as i32;
                    if last_percent.swap(percent, Ordering::Relaxed) != percent {
                        platform.update_progress(done, total);
                    }
                };
                let cancelled = || app.update_cancelled.load(Ordering::SeqCst);
                updater::download(&info, &destination, &progress, &cancelled)?;
                Ok(destination)
            });
            match result {
                Ok(path) => platform.update_ready(&path.to_string_lossy()),
                Err(error) => platform.update_failed(&error.message),
            }
        });
    }

    pub fn cancel_update_download(&self) {
        self.update_cancelled.store(true, Ordering::SeqCst);
    }

    // ---- shared image import --------------------------------------------

    pub fn shared_image_chunk(&self, token: &str, offset: i64) -> Option<Vec<u8>> {
        self.transfer.as_ref()?.chunk(token, offset).ok()
    }

    pub fn release_shared_image(&self, token: &str) {
        if let Some(transfer) = &self.transfer {
            transfer.remove(token);
        }
    }

    pub fn cancel_shared_import(&self) {
        self.incoming_serial.fetch_add(1, Ordering::SeqCst);
    }

    pub fn is_current_import(&self, serial: i32) -> bool {
        self.incoming_serial.load(Ordering::SeqCst) == serial
    }

    /// Copies shared `content://` images into the transfer folder off the UI
    /// thread. Supersedes any import still in flight. Returns the serial.
    pub fn import_shared_images(self: &Arc<Self>, uris: Vec<String>, title: Option<String>) -> i32 {
        let serial = self.incoming_serial.fetch_add(1, Ordering::SeqCst) + 1;
        let app = self.clone();
        self.incoming_worker.execute(move || {
            let mut received: Vec<PathBuf> = Vec::new();
            match app.copy_shared_images(serial, &uris, title.as_deref(), &mut received) {
                Ok(payload) => {
                    let tokens: Vec<String> = received
                        .iter()
                        .filter_map(|p| p.file_name().and_then(|n| n.to_str()).map(str::to_owned))
                        .collect();
                    match app.platform() {
                        Some(platform) if app.is_current_import(serial) => {
                            platform.shared_images_ready(serial, &payload, &tokens)
                        }
                        _ => remove_all(&received),
                    }
                }
                Err(error) => {
                    remove_all(&received);
                    if let Some(platform) = app.platform() {
                        platform.shared_images_failed(serial, &error.message);
                    }
                }
            }
        });
        serial
    }

    fn copy_shared_images(&self, serial: i32, uris: &[String], title: Option<&str>, received: &mut Vec<PathBuf>) -> AppResult<String> {
        let transfer = self.transfer.as_ref().ok_or_else(|| AppError::msg("이미지 전달 위치를 만들지 못했습니다."))?;
        let platform = self.platform().ok_or_else(|| AppError::msg("앱이 준비되지 않았습니다."))?;
        if uris.is_empty() || uris.len() > MAX_SHARED_IMAGES {
            return Err(AppError::msg("한 세트에는 1~200장의 이미지를 보낼 수 있습니다."));
        }
        let cancelled = || !self.is_current_import(serial);
        let mut images = Vec::with_capacity(uris.len());
        for (index, uri) in uris.iter().enumerate() {
            if cancelled() {
                return Err(AppError::msg("새 이미지 요청으로 교체되었습니다."));
            }
            let input = platform.open_content(uri).map_err(AppError::msg)?;
            let file = transfer.copy(input, "png", &cancelled)?;
            received.push(file.clone());
            let (_, _, mime) = transfer::probe_image(&file)
                .ok_or_else(|| AppError::msg(format!("{}번 이미지를 읽을 수 없습니다.", index + 1)))?;
            let token = file.file_name().and_then(|n| n.to_str()).unwrap_or_default().to_owned();
            let size = std::fs::metadata(&file).map(|m| m.len()).unwrap_or(0);
            images.push(json!({
                "token": token,
                "name": format!("Arca-{}-{}.{}", index + 1, &token[..8], transfer::extension_for_mime(mime)),
                "mime": mime,
                "size": size,
            }));
        }
        let payload = if uris.len() > 1 {
            let title = match title {
                Some(t) => client::take_utf16(t, 100).to_owned(),
                None => "Arca 프롬프트 세트".to_owned(),
            };
            json!({ "images": images, "title": title })
        } else {
            images.into_iter().next().unwrap_or(Value::Null)
        };
        Ok(payload.to_string())
    }
}

fn remove_all(files: &[PathBuf]) {
    for file in files {
        let _ = std::fs::remove_file(file);
    }
}

/// `characters(?:2)?\.tsv|outfit(?:-coordinates-2026)?\.txt|location(?:-dates-scenery)?\.txt|emotion\.txt|action\.txt|composition\.txt|weather\.txt`
pub fn is_random_asset_name(name: &str) -> bool {
    matches!(
        name,
        "characters.tsv"
            | "characters2.tsv"
            | "outfit.txt"
            | "outfit-coordinates-2026.txt"
            | "location.txt"
            | "location-dates-scenery.txt"
            | "emotion.txt"
            | "action.txt"
            | "composition.txt"
            | "weather.txt"
    )
}

/// Parses `data:image/<type>;base64,<payload>` → (mime, extension, bytes).
pub fn decode_image_data_url(data_url: &str) -> AppResult<(String, &'static str, Vec<u8>)> {
    if !data_url.starts_with("data:image/") {
        return Err(AppError::msg("저장할 이미지 데이터가 없습니다."));
    }
    let comma = data_url.find(',').ok_or_else(|| AppError::msg("지원하지 않는 이미지 형식입니다."))?;
    if !data_url[..comma].contains(";base64") {
        return Err(AppError::msg("지원하지 않는 이미지 형식입니다."));
    }
    let header = data_url[5..comma].to_ascii_lowercase();
    let mime = header.split(';').next().unwrap_or_default().to_owned();
    let extension = if mime.contains("jpeg") {
        ".jpg"
    } else if mime.contains("webp") {
        ".webp"
    } else {
        ".png"
    };
    let bytes = metadata::decode_base64_lenient(&data_url[comma + 1..])
        .ok_or_else(|| AppError::msg("이미지 데이터를 해석할 수 없습니다."))?;
    if bytes.is_empty() {
        return Err(AppError::msg("빈 이미지입니다."));
    }
    Ok((mime, extension, bytes))
}

/// Turns a user-supplied "save as" name into a safe gallery file name.
pub fn safe_requested_image_name(requested: &str, extension: &str) -> Option<String> {
    if requested.trim().is_empty() {
        return None;
    }
    // java.io.File#getName: last path segment, trailing separators ignored.
    let base = requested.trim_end_matches('/').rsplit('/').next().unwrap_or_default();
    let mut value: String = base
        .chars()
        .map(|c| if matches!(c, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_ascii_control() { '_' } else { c })
        .collect();
    let lower = value.to_ascii_lowercase();
    if let Some(ext) = [".png", ".jpg", ".jpeg", ".webp"].iter().find(|ext| lower.ends_with(*ext)) {
        value.truncate(value.len() - ext.len());
    }
    let mut value = java_trim(&value).to_owned();
    while let Some(rest) = value.strip_prefix('.') {
        value = java_trim(rest).to_owned();
    }
    if value.is_empty() {
        return None;
    }
    if json::java_length(&value) > 90 {
        value = java_trim(client::take_utf16(&value, 90)).to_owned();
    }
    Some(format!("{value}{extension}"))
}

/// `String.trim()`: strips chars <= U+0020.
fn java_trim(text: &str) -> &str {
    text.trim_matches(|c: char| c <= ' ')
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::{sample_png, temp_dir};
    use std::sync::Mutex as StdMutex;
    use std::time::{Duration, Instant};

    #[derive(Default)]
    struct FakePlatform {
        scripts: StdMutex<Vec<String>>,
        token: StdMutex<Option<String>>,
        gallery: StdMutex<Vec<(String, String, usize)>>,
        content: StdMutex<Vec<(String, Vec<u8>)>>,
        ready: StdMutex<Vec<(i32, String, Vec<String>)>>,
        failed: StdMutex<Vec<(i32, String)>>,
    }

    impl Platform for FakePlatform {
        fn evaluate_javascript(&self, script: &str) {
            self.scripts.lock().unwrap().push(script.to_owned());
        }
        fn read_token(&self) -> Option<String> {
            self.token.lock().unwrap().clone()
        }
        fn save_token(&self, token: &str) -> Result<(), String> {
            *self.token.lock().unwrap() = Some(token.to_owned());
            Ok(())
        }
        fn has_token(&self) -> bool {
            self.token.lock().unwrap().is_some()
        }
        fn clear_token(&self) {
            *self.token.lock().unwrap() = None;
        }
        fn write_gallery_image(&self, name: &str, mime: &str, bytes: &[u8]) -> Result<(), String> {
            self.gallery.lock().unwrap().push((name.to_owned(), mime.to_owned(), bytes.len()));
            Ok(())
        }
        fn open_content(&self, uri: &str) -> Result<Box<dyn Read + Send>, String> {
            let content = self.content.lock().unwrap();
            let bytes = content.iter().find(|(u, _)| u == uri).map(|(_, b)| b.clone()).ok_or("missing")?;
            Ok(Box::new(std::io::Cursor::new(bytes)))
        }
        fn read_asset(&self, path: &str) -> Option<Vec<u8>> {
            (path == "random/emotion.txt").then(|| "smile\n".as_bytes().to_vec())
        }
        fn month_stamp(&self) -> String {
            "2610".to_owned()
        }
        fn shared_images_ready(&self, serial: i32, payload: &str, tokens: &[String]) {
            self.ready.lock().unwrap().push((serial, payload.to_owned(), tokens.to_vec()));
        }
        fn shared_images_failed(&self, serial: i32, message: &str) {
            self.failed.lock().unwrap().push((serial, message.to_owned()));
        }
        fn update_check_result(&self, info_json: Option<&str>, error: Option<&str>) {
            self.scripts.lock().unwrap().push(format!("update:{info_json:?}:{error:?}"));
        }
        fn update_progress(&self, _downloaded: u64, _total: u64) {}
        fn update_ready(&self, apk_path: &str) {
            self.scripts.lock().unwrap().push(format!("ready:{apk_path}"));
        }
        fn update_failed(&self, message: &str) {
            self.scripts.lock().unwrap().push(format!("failed:{message}"));
        }
    }

    fn setup(name: &str) -> (Arc<App>, Arc<FakePlatform>, PathBuf) {
        let root = temp_dir(name);
        let files = root.join("files");
        let cache = root.join("cache");
        std::fs::create_dir_all(&files).unwrap();
        std::fs::create_dir_all(&cache).unwrap();
        let app = App::new(&files, &cache, Arc::new(|| {}));
        let platform = Arc::new(FakePlatform::default());
        app.set_platform(Some(platform.clone()));
        (app, platform, root)
    }

    fn wait_until(condition: impl Fn() -> bool) {
        let deadline = Instant::now() + Duration::from_secs(10);
        while !condition() {
            assert!(Instant::now() < deadline, "timed out");
            thread::sleep(Duration::from_millis(5));
        }
    }

    #[test]
    fn generation_is_independent_of_balance_and_gallery_work() {
        let (app, platform, root) = setup("independent-workers");
        let (release, wait) = mpsc::channel();
        app.account_worker.execute(move || { let _ = wait.recv(); });
        let (saved, saving) = mpsc::channel();
        app.gallery_worker.execute(move || { let _ = saving.recv(); });
        // No token is installed. All refreshes before the worker is ready
        // should result in one callback, while generation can finish now.
        for _ in 0..10 { app.refresh_account(); }
        app.generate_image("{}".to_owned());
        wait_until(|| !platform.scripts.lock().unwrap().is_empty());
        assert!(platform.scripts.lock().unwrap()[0].contains("onGenerationError"));
        release.send(()).unwrap();
        saved.send(()).unwrap();
        let (done, finished) = mpsc::channel();
        app.account_worker.execute(move || { let _ = done.send(()); });
        finished.recv_timeout(Duration::from_secs(5)).unwrap();
        assert_eq!(platform.scripts.lock().unwrap().len(), 2);
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn preference_validation() {
        let (app, _, root) = setup("prefs");
        assert_eq!(app.load_draft(), "");
        assert!(!app.save_draft(""));
        assert!(!app.save_draft("[1]"));
        assert!(app.save_draft("{\"prompt\":\"x\"}"));
        assert_eq!(app.load_draft(), "{\"prompt\":\"x\"}");

        assert!(app.save_frequent_words("{\"version\":1,\"main\":[],\"characters\":[]}"));
        assert!(!app.save_frequent_words("{\"version\":1,\"main\":[]}"));
        assert!(!app.save_frequent_words("{\"version\":2,\"main\":[],\"characters\":[]}"));

        assert!(app.save_random_preferences("{\"version\":1,\"characters\":[]}"));
        let many = format!("{{\"version\":1,\"characters\":[{}]}}", vec!["{}"; 33].join(","));
        assert!(!app.save_random_preferences(&many));

        assert!(app.save_seed_preferences("{\"version\":1,\"value\":4294967295,\"fixed\":true}"));
        assert!(app.save_seed_preferences("{\"version\":1,\"value\":null,\"fixed\":false}"));
        assert!(!app.save_seed_preferences("{\"version\":1,\"value\":null,\"fixed\":true}"));
        assert!(!app.save_seed_preferences("{\"version\":1,\"value\":4294967296}"));
        assert!(!app.save_seed_preferences(&format!("{{\"version\":1,\"pad\":\"{}\"}}", "x".repeat(600))));

        assert!(app.migrate_legacy_preference(store::DRAFT, "{\"old\":1}"));
        assert_eq!(app.load_draft(), "{\"prompt\":\"x\"}", "migration never overwrites newer data");
        assert!(!app.migrate_legacy_preference("unknown", "{}"));
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn masked_token_and_clear() {
        let (app, platform, root) = setup("token");
        assert_eq!(app.masked_token(), "");
        *platform.token.lock().unwrap() = Some("short".into());
        assert_eq!(app.masked_token(), "••••••••");
        *platform.token.lock().unwrap() = Some("pst-abcdefghijklmnop".into());
        assert_eq!(app.masked_token(), "pst-••••••••mnop");
        assert!(app.has_token());
        app.clear_token();
        assert!(!app.has_token());
        assert_eq!(platform.scripts.lock().unwrap().last().unwrap(), "window.NAIApp&&window.NAIApp.onTokenCleared()");
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn generate_without_token_reports_error() {
        let (app, platform, root) = setup("gen-no-token");
        app.generate_image("{\"prompt\":\"x\"}".into());
        wait_until(|| !platform.scripts.lock().unwrap().is_empty());
        let script = platform.scripts.lock().unwrap()[0].clone();
        assert!(script.starts_with("window.NAIApp&&window.NAIApp.onGenerationError(\""));
        assert!(script.contains("저장된 API 키가 없습니다."));
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn archive_snapshot_and_selective_deletion() {
        let (app, platform, root) = setup("archive-delete");
        let first = app.cache.store(&sample_png(32, 32), "image/png").unwrap().id;
        let saved = json!({"meta":{"request":{"prompt":"main", "characters":[{"positive":"a","negative":"b"}]}}});
        app.update_archived_image_metadata(&first, &saved.to_string());
        let ids = json!([first]).to_string();
        assert_eq!(serde_json::from_str::<Value>(&app.archive_index()).unwrap()[0]["cacheId"], first.as_str());
        assert_eq!(app.archive_metadata(&ids, true), json!([["main", "a"]]).to_string());
        assert_eq!(app.archive_metadata(&ids, false), json!([saved]).to_string());
        let next = app.cache.store(&sample_png(32, 32), "image/png").unwrap().id;
        app.delete_archived_images(json!([first, "../bad"]).to_string());
        wait_until(|| !platform.scripts.lock().unwrap().is_empty());
        assert!(platform.scripts.lock().unwrap()[0].contains(&format!("onDeleted({ids})")));
        assert!(app.cache.resolve(&first).is_none());
        assert!(app.cache.archived_metadata(&first).is_empty());
        assert!(app.cache.resolve(&next).is_some());
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn archive_listing_and_gallery_saves() {
        let (app, platform, root) = setup("archive");
        let entry = app.cache.store(&sample_png(32, 32), "image/png").unwrap();
        app.update_archived_image_metadata(&entry.id, "{\"fileName\":\"n.png\",\"meta\":{\"prompt\":\"p\"}}");
        app.update_archived_image_metadata(&entry.id, "not json");
        let listing: Value = serde_json::from_str(&app.list_archived_images(5, 100)).unwrap();
        assert_eq!(listing["total"], 1);
        assert_eq!(listing["max"], 1000);
        assert_eq!(listing["page"], 0);
        assert_eq!(listing["pageSize"], 24);
        assert_eq!(listing["items"][0]["cacheId"], entry.id.as_str());
        assert_eq!(listing["items"][0]["fileName"], "n.png");
        assert_eq!(listing["items"][0]["meta"]["prompt"], "p");

        let saved = app.write_cached_image_to_gallery(&entry.id, None).unwrap();
        assert_eq!(saved.display_name, "2610_1.png");
        let saved = app.write_cached_image_to_gallery(&entry.id, Some("../my: pic?.PNG")).unwrap();
        assert_eq!(saved.display_name, "my_ pic_.png");
        let data_url = format!("data:image/jpeg;base64,{}", base64::Engine::encode(&base64::engine::general_purpose::STANDARD, b"jpegbytes"));
        assert_eq!(app.write_image_to_gallery(&data_url).unwrap().display_name, "2610_2.jpg");
        assert_eq!(platform.gallery.lock().unwrap().len(), 3);
        assert!(app.write_cached_image_to_gallery("img_missing", None).is_err());

        let (kind_path, mime) = app.resolve_cached_file("cache-thumb", &entry.id).unwrap();
        assert!(kind_path.is_file());
        assert_eq!(mime, "image/jpeg");
        assert!(app.resolve_cached_file("other", &entry.id).is_none());

        app.save_cached_image(entry.id.clone(), None);
        wait_until(|| platform.scripts.lock().unwrap().iter().any(|s| s.contains("onCachedImageSaved")));
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn shared_import_single_and_set() {
        let (app, platform, root) = setup("import");
        platform.content.lock().unwrap().push(("content://a".into(), sample_png(10, 20)));
        platform.content.lock().unwrap().push(("content://b".into(), sample_png(30, 40)));

        let serial = app.import_shared_images(vec!["content://a".into()], None);
        wait_until(|| !platform.ready.lock().unwrap().is_empty());
        let (ready_serial, payload, tokens) = platform.ready.lock().unwrap()[0].clone();
        assert_eq!(ready_serial, serial);
        let single: Value = serde_json::from_str(&payload).unwrap();
        assert_eq!(single["mime"], "image/png");
        assert_eq!(single["token"], tokens[0].as_str());
        assert!(single["name"].as_str().unwrap().starts_with("Arca-1-"));
        let chunk = app.shared_image_chunk(&tokens[0], 0).unwrap();
        assert_eq!(chunk, sample_png(10, 20));
        app.release_shared_image(&tokens[0]);
        assert!(app.shared_image_chunk(&tokens[0], 0).is_none());

        app.import_shared_images(vec!["content://a".into(), "content://b".into()], Some("제목".into()));
        wait_until(|| platform.ready.lock().unwrap().len() == 2);
        let set: Value = serde_json::from_str(&platform.ready.lock().unwrap()[1].1).unwrap();
        assert_eq!(set["title"], "제목");
        assert_eq!(set["images"].as_array().unwrap().len(), 2);

        app.import_shared_images(vec!["content://missing".into()], None);
        wait_until(|| !platform.failed.lock().unwrap().is_empty());
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn data_urls_and_names() {
        assert!(decode_image_data_url("hello").is_err());
        assert!(decode_image_data_url("data:image/png,abc").is_err());
        assert_eq!(decode_image_data_url("data:image/png;base64,").unwrap_err().message, "빈 이미지입니다.");
        let (mime, ext, bytes) = decode_image_data_url("data:image/WEBP;base64,AQID").unwrap();
        assert_eq!((mime.as_str(), ext, bytes), ("image/webp", ".webp", vec![1, 2, 3]));

        assert_eq!(safe_requested_image_name("  ", ".png"), None);
        assert_eq!(safe_requested_image_name("...", ".png"), None);
        assert_eq!(safe_requested_image_name("a/b/.hidden.jpeg", ".jpg").as_deref(), Some("hidden.jpg"));
        assert_eq!(safe_requested_image_name("x\u{1}y", ".png").as_deref(), Some("x_y.png"));
        let long = safe_requested_image_name(&"가".repeat(120), ".png").unwrap();
        assert_eq!(long.chars().count(), 94);

        assert!(is_random_asset_name("characters2.tsv"));
        assert!(!is_random_asset_name("../characters.tsv"));
    }

    #[test]
    fn update_errors_are_reported() {
        let (app, platform, root) = setup("update-app");
        app.check_for_update("http://insecure.example/latest.json".into(), 1, "pkg".into());
        app.download_update("{}".into());
        wait_until(|| platform.scripts.lock().unwrap().len() == 2);
        let scripts = platform.scripts.lock().unwrap().clone();
        assert_eq!(scripts[0], "update:None:Some(\"업데이트 주소가 올바르지 않습니다.\")");
        assert_eq!(scripts[1], "failed:업데이트 정보가 올바르지 않습니다.");
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn random_assets() {
        let (app, _, root) = setup("assets");
        assert_eq!(app.load_random_asset("emotion.txt"), "smile\n");
        assert_eq!(app.load_random_asset("secret.txt"), "");
        assert_eq!(app.load_random_asset("weather.txt"), "");
        let _ = std::fs::remove_dir_all(root);
    }
}
