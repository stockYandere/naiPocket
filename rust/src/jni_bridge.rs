//! JNI entry points for `com.example.novelaiaccount.NativeCore` and the
//! [`Platform`] implementation that calls back into `NativePlatform` (Java).

use std::io::Read;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::path::PathBuf;
use std::sync::{Arc, OnceLock};

use jni::objects::{GlobalRef, JByteArray, JClass, JObject, JObjectArray, JString, JThrowable, JValue};
use jni::sys::{jboolean, jint, jlong, jobjectArray, jstring, JNI_FALSE, JNI_TRUE};
use jni::{JNIEnv, JavaVM};

use crate::app::{App, Platform};

static APP: OnceLock<Arc<App>> = OnceLock::new();
static VM: OnceLock<JavaVM> = OnceLock::new();

fn app() -> Option<&'static Arc<App>> {
    APP.get()
}

/// Runs `body`, turning a Rust panic into `fallback` instead of unwinding
/// across the FFI boundary.
fn guarded<R>(fallback: R, body: impl FnOnce() -> R) -> R {
    catch_unwind(AssertUnwindSafe(body)).unwrap_or(fallback)
}

fn read_string(env: &mut JNIEnv, value: &JString) -> Option<String> {
    if value.is_null() {
        return None;
    }
    env.get_string(value).ok().map(Into::into)
}

fn string_or_empty(env: &mut JNIEnv, value: &JString) -> String {
    read_string(env, value).unwrap_or_default()
}

fn new_jstring(env: &mut JNIEnv, value: &str) -> jstring {
    env.new_string(value).map(JString::into_raw).unwrap_or(std::ptr::null_mut())
}

fn to_jboolean(value: bool) -> jboolean {
    if value {
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}

/// Clears a pending Java exception and returns its message.
fn take_exception_message(env: &mut JNIEnv) -> String {
    let throwable: JThrowable = match env.exception_occurred() {
        Ok(t) if !t.is_null() => t,
        _ => return "알 수 없는 오류".to_owned(),
    };
    let _ = env.exception_clear();
    let message = env
        .call_method(&throwable, "getMessage", "()Ljava/lang/String;", &[])
        .and_then(|v| v.l())
        .ok()
        .filter(|o| !o.is_null())
        .and_then(|o| env.get_string(&JString::from(o)).ok().map(String::from));
    let _ = env.exception_clear();
    message.unwrap_or_else(|| "알 수 없는 오류".to_owned())
}

/// `NativePlatform` object living in Java.
struct JavaPlatform {
    target: GlobalRef,
}

impl JavaPlatform {
    /// Calls into Java inside a local frame so long-lived worker threads
    /// never accumulate local references.
    fn with_env<R>(&self, fallback: R, body: impl FnOnce(&mut JNIEnv, &JObject) -> Result<R, String>) -> Result<R, String> {
        let Some(vm) = VM.get() else { return Ok(fallback) };
        // Threads created by Java are already attached; Rust workers attach as
        // daemons so they never keep the VM alive.
        let mut env = match vm.get_env() {
            Ok(env) => env,
            Err(_) => vm.attach_current_thread_as_daemon().map_err(|e| e.to_string())?,
        };
        let target = self.target.as_obj();
        let mut outcome: Option<Result<R, String>> = None;
        let _ = env.with_local_frame(16, |env| -> jni::errors::Result<()> {
            outcome = Some(body(env, target));
            Ok(())
        });
        if env.exception_check().unwrap_or(false) {
            let message = take_exception_message(&mut env);
            if outcome.as_ref().map(Result::is_ok).unwrap_or(true) {
                return Err(message);
            }
        }
        outcome.unwrap_or_else(|| Err("JNI 호출에 실패했습니다.".to_owned()))
    }

    fn call_error(env: &mut JNIEnv, error: jni::errors::Error) -> String {
        match error {
            jni::errors::Error::JavaException => take_exception_message(env),
            other => other.to_string(),
        }
    }
}

impl Platform for JavaPlatform {
    fn evaluate_javascript(&self, script: &str) {
        let _ = self.with_env((), |env, target| {
            let script = env.new_string(script).map_err(|e| e.to_string())?;
            env.call_method(target, "evaluateJavascript", "(Ljava/lang/String;)V", &[JValue::Object(&script)])
                .map(|_| ())
                .map_err(|e| Self::call_error(env, e))
        });
    }

    fn read_token(&self) -> Option<String> {
        self.with_env(None, |env, target| {
            let value = env
                .call_method(target, "readToken", "()Ljava/lang/String;", &[])
                .and_then(|v| v.l())
                .map_err(|e| Self::call_error(env, e))?;
            if value.is_null() {
                return Ok(None);
            }
            Ok(env.get_string(&JString::from(value)).ok().map(String::from))
        })
        .ok()
        .flatten()
    }

    fn save_token(&self, token: &str) -> Result<(), String> {
        self.with_env((), |env, target| {
            let token = env.new_string(token).map_err(|e| e.to_string())?;
            env.call_method(target, "saveToken", "(Ljava/lang/String;)V", &[JValue::Object(&token)])
                .map(|_| ())
                .map_err(|e| Self::call_error(env, e))
        })
    }

    fn has_token(&self) -> bool {
        self.with_env(false, |env, target| {
            env.call_method(target, "hasToken", "()Z", &[])
                .and_then(|v| v.z())
                .map_err(|e| Self::call_error(env, e))
        })
        .unwrap_or(false)
    }

    fn clear_token(&self) {
        let _ = self.with_env((), |env, target| {
            env.call_method(target, "clearToken", "()V", &[]).map(|_| ()).map_err(|e| Self::call_error(env, e))
        });
    }

    fn write_gallery_image(&self, display_name: &str, mime_type: &str, bytes: &[u8]) -> Result<(), String> {
        self.with_env((), |env, target| {
            let name = env.new_string(display_name).map_err(|e| e.to_string())?;
            let mime = env.new_string(mime_type).map_err(|e| e.to_string())?;
            let data = env.byte_array_from_slice(bytes).map_err(|e| e.to_string())?;
            env.call_method(
                target,
                "writeGalleryImage",
                "(Ljava/lang/String;Ljava/lang/String;[B)V",
                &[JValue::Object(&name), JValue::Object(&mime), JValue::Object(&data)],
            )
            .map(|_| ())
            .map_err(|e| Self::call_error(env, e))
        })
    }

    fn open_content(&self, uri: &str) -> Result<Box<dyn Read + Send>, String> {
        let fd = self.with_env(-1, |env, target| {
            let uri = env.new_string(uri).map_err(|e| e.to_string())?;
            env.call_method(target, "openContentFd", "(Ljava/lang/String;)I", &[JValue::Object(&uri)])
                .and_then(|v| v.i())
                .map_err(|e| Self::call_error(env, e))
        })?;
        if fd < 0 {
            return Err("이미지를 읽지 못했어요.".to_owned());
        }
        open_fd(fd)
    }

    fn read_asset(&self, path: &str) -> Option<Vec<u8>> {
        self.with_env(None, |env, target| {
            let path = env.new_string(path).map_err(|e| e.to_string())?;
            let value = env
                .call_method(target, "readAsset", "(Ljava/lang/String;)[B", &[JValue::Object(&path)])
                .and_then(|v| v.l())
                .map_err(|e| Self::call_error(env, e))?;
            if value.is_null() {
                return Ok(None);
            }
            Ok(env.convert_byte_array(JByteArray::from(value)).ok())
        })
        .ok()
        .flatten()
    }

    fn month_stamp(&self) -> String {
        self.with_env(String::new(), |env, target| {
            let value = env
                .call_method(target, "monthStamp", "()Ljava/lang/String;", &[])
                .and_then(|v| v.l())
                .map_err(|e| Self::call_error(env, e))?;
            Ok(env.get_string(&JString::from(value)).map(String::from).unwrap_or_default())
        })
        .unwrap_or_default()
    }

    fn shared_images_ready(&self, serial: i32, payload: &str, tokens: &[String]) {
        let _ = self.with_env((), |env, target| {
            let payload = env.new_string(payload).map_err(|e| e.to_string())?;
            let array = env
                .new_object_array(tokens.len() as i32, "java/lang/String", JObject::null())
                .map_err(|e| e.to_string())?;
            for (index, token) in tokens.iter().enumerate() {
                let value = env.new_string(token).map_err(|e| e.to_string())?;
                env.set_object_array_element(&array, index as i32, value).map_err(|e| e.to_string())?;
            }
            env.call_method(
                target,
                "sharedImagesReady",
                "(ILjava/lang/String;[Ljava/lang/String;)V",
                &[JValue::Int(serial), JValue::Object(&payload), JValue::Object(&array)],
            )
            .map(|_| ())
            .map_err(|e| Self::call_error(env, e))
        });
    }

    fn shared_images_failed(&self, serial: i32, message: &str) {
        let _ = self.with_env((), |env, target| {
            let message = env.new_string(message).map_err(|e| e.to_string())?;
            env.call_method(target, "sharedImagesFailed", "(ILjava/lang/String;)V", &[JValue::Int(serial), JValue::Object(&message)])
                .map(|_| ())
                .map_err(|e| Self::call_error(env, e))
        });
    }

    fn update_check_result(&self, info_json: Option<&str>, error: Option<&str>) {
        let _ = self.with_env((), |env, target| {
            let info = match info_json {
                Some(text) => JObject::from(env.new_string(text).map_err(|e| e.to_string())?),
                None => JObject::null(),
            };
            let error = match error {
                Some(text) => JObject::from(env.new_string(text).map_err(|e| e.to_string())?),
                None => JObject::null(),
            };
            env.call_method(
                target,
                "updateCheckResult",
                "(Ljava/lang/String;Ljava/lang/String;)V",
                &[JValue::Object(&info), JValue::Object(&error)],
            )
            .map(|_| ())
            .map_err(|e| Self::call_error(env, e))
        });
    }

    fn update_progress(&self, downloaded: u64, total: u64) {
        let _ = self.with_env((), |env, target| {
            env.call_method(target, "updateProgress", "(JJ)V", &[JValue::Long(downloaded as i64), JValue::Long(total as i64)])
                .map(|_| ())
                .map_err(|e| Self::call_error(env, e))
        });
    }

    fn update_ready(&self, apk_path: &str) {
        let _ = self.with_env((), |env, target| {
            let path = env.new_string(apk_path).map_err(|e| e.to_string())?;
            env.call_method(target, "updateReady", "(Ljava/lang/String;)V", &[JValue::Object(&path)])
                .map(|_| ())
                .map_err(|e| Self::call_error(env, e))
        });
    }

    fn update_failed(&self, message: &str) {
        let _ = self.with_env((), |env, target| {
            let message = env.new_string(message).map_err(|e| e.to_string())?;
            env.call_method(target, "updateFailed", "(Ljava/lang/String;)V", &[JValue::Object(&message)])
                .map(|_| ())
                .map_err(|e| Self::call_error(env, e))
        });
    }
}

#[cfg(unix)]
fn open_fd(fd: i32) -> Result<Box<dyn Read + Send>, String> {
    use std::os::fd::FromRawFd;
    // SAFETY: Java hands over a detached descriptor (ParcelFileDescriptor#detachFd);
    // this File becomes its only owner and closes it on drop.
    Ok(Box::new(unsafe { std::fs::File::from_raw_fd(fd) }))
}

#[cfg(not(unix))]
fn open_fd(_fd: i32) -> Result<Box<dyn Read + Send>, String> {
    Err("unsupported platform".to_owned())
}

// ---- exports ---------------------------------------------------------------

macro_rules! export {
    ($name:ident ( $env:ident $(, $arg:ident : $ty:ty)* ) -> $ret:ty = $fallback:expr ; $body:block) => {
        #[no_mangle]
        pub extern "system" fn $name<'local>(
            #[allow(unused_mut)] mut $env: JNIEnv<'local>,
            _class: JClass<'local>
            $(, $arg: $ty)*
        ) -> $ret {
            guarded($fallback, move || $body)
        }
    };
}

export!(Java_com_example_novelaiaccount_NativeCore_init(env, platform: JObject<'local>, files_dir: JString<'local>, cache_dir: JString<'local>) -> () = (); {
    if VM.get().is_none() {
        if let Ok(vm) = env.get_java_vm() {
            let _ = VM.set(vm);
        }
    }
    let files_dir = PathBuf::from(string_or_empty(&mut env, &files_dir));
    let cache_dir = PathBuf::from(string_or_empty(&mut env, &cache_dir));
    let app = APP.get_or_init(|| {
        App::new(&files_dir, &cache_dir, Arc::new(|| {
            if let Some(vm) = VM.get() {
                let _ = vm.attach_current_thread_as_daemon();
            }
        }))
    });
    let platform: Option<Arc<dyn Platform>> = if platform.is_null() {
        None
    } else {
        env.new_global_ref(&platform).ok().map(|target| Arc::new(JavaPlatform { target }) as Arc<dyn Platform>)
    };
    app.set_platform(platform);
});

export!(Java_com_example_novelaiaccount_NativeCore_detach(env) -> () = (); {
    let _ = &mut env;
    if let Some(app) = app() {
        app.cancel_shared_import();
        app.set_platform(None);
    }
});

export!(Java_com_example_novelaiaccount_NativeCore_hasToken(env) -> jboolean = JNI_FALSE; {
    let _ = &mut env;
    to_jboolean(app().map(|a| a.has_token()).unwrap_or(false))
});

export!(Java_com_example_novelaiaccount_NativeCore_maskedToken(env) -> jstring = std::ptr::null_mut(); {
    let value = app().map(|a| a.masked_token()).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_saveAndRefresh(env, token: JString<'local>) -> () = (); {
    let token = string_or_empty(&mut env, &token);
    if let Some(app) = app() { app.save_and_refresh(token) }
});

export!(Java_com_example_novelaiaccount_NativeCore_generateImage(env, request: JString<'local>) -> () = (); {
    let request = string_or_empty(&mut env, &request);
    if let Some(app) = app() { app.generate_image(request) }
});

export!(Java_com_example_novelaiaccount_NativeCore_refreshAccount(env) -> () = (); {
    let _ = &mut env;
    if let Some(app) = app() { app.refresh_account() }
});

export!(Java_com_example_novelaiaccount_NativeCore_clearToken(env) -> () = (); {
    let _ = &mut env;
    if let Some(app) = app() { app.clear_token() }
});

macro_rules! export_load {
    ($name:ident, $method:ident) => {
        export!($name(env) -> jstring = std::ptr::null_mut(); {
            let value = app().map(|a| a.$method()).unwrap_or_default();
            new_jstring(&mut env, &value)
        });
    };
}

macro_rules! export_save {
    ($name:ident, $method:ident) => {
        export!($name(env, value: JString<'local>) -> jboolean = JNI_FALSE; {
            match read_string(&mut env, &value) {
                Some(value) => to_jboolean(app().map(|a| a.$method(&value)).unwrap_or(false)),
                None => JNI_FALSE,
            }
        });
    };
}

export_load!(Java_com_example_novelaiaccount_NativeCore_loadDraft, load_draft);
export_save!(Java_com_example_novelaiaccount_NativeCore_saveDraft, save_draft);
export_load!(Java_com_example_novelaiaccount_NativeCore_loadFrequentWords, load_frequent_words);
export_save!(Java_com_example_novelaiaccount_NativeCore_saveFrequentWords, save_frequent_words);
export_load!(Java_com_example_novelaiaccount_NativeCore_loadRandomPreferences, load_random_preferences);
export_save!(Java_com_example_novelaiaccount_NativeCore_saveRandomPreferences, save_random_preferences);
export_load!(Java_com_example_novelaiaccount_NativeCore_loadSeedPreferences, load_seed_preferences);
export_save!(Java_com_example_novelaiaccount_NativeCore_saveSeedPreferences, save_seed_preferences);

export!(Java_com_example_novelaiaccount_NativeCore_migrateLegacyPreference(env, key: JString<'local>, value: JString<'local>) -> jboolean = JNI_FALSE; {
    let key = string_or_empty(&mut env, &key);
    let Some(value) = read_string(&mut env, &value) else { return JNI_FALSE };
    to_jboolean(app().map(|a| a.migrate_legacy_preference(&key, &value)).unwrap_or(false))
});

export!(Java_com_example_novelaiaccount_NativeCore_archiveIndex(env) -> jstring = std::ptr::null_mut(); {
    let value = app().map(|a| a.archive_index()).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_archiveMetadata(env, ids: JString<'local>, prompts_only: jboolean) -> jstring = std::ptr::null_mut(); {
    let ids = string_or_empty(&mut env, &ids);
    let value = app().map(|a| a.archive_metadata(&ids, prompts_only != JNI_FALSE)).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_deleteArchivedImages(env, ids: JString<'local>) -> () = (); {
    let ids = string_or_empty(&mut env, &ids);
    if let Some(app) = app() { app.delete_archived_images(ids) }
});

export!(Java_com_example_novelaiaccount_NativeCore_listArchivedImages(env, page: jint, page_size: jint) -> jstring = std::ptr::null_mut(); {
    let value = app().map(|a| a.list_archived_images(page, page_size)).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_updateArchivedImageMetadata(env, cache_id: JString<'local>, metadata: JString<'local>) -> () = (); {
    let cache_id = string_or_empty(&mut env, &cache_id);
    let metadata = string_or_empty(&mut env, &metadata);
    if let Some(app) = app() { app.update_archived_image_metadata(&cache_id, &metadata) }
});

export!(Java_com_example_novelaiaccount_NativeCore_deleteCachedImage(env, cache_id: JString<'local>) -> () = (); {
    let cache_id = string_or_empty(&mut env, &cache_id);
    if let Some(app) = app() { app.delete_cached_image(cache_id) }
});

// Returns `{absolutePath, mimeType}` or null.
export!(Java_com_example_novelaiaccount_NativeCore_resolveCachedFile(env, kind: JString<'local>, id: JString<'local>) -> jobjectArray = std::ptr::null_mut(); {
    let kind = string_or_empty(&mut env, &kind);
    let id = string_or_empty(&mut env, &id);
    let Some((path, mime)) = app().and_then(|a| a.resolve_cached_file(&kind, &id)) else { return std::ptr::null_mut() };
    let build = |env: &mut JNIEnv<'local>| -> jni::errors::Result<JObjectArray<'local>> {
        let array = env.new_object_array(2, "java/lang/String", JObject::null())?;
        let path = env.new_string(path.to_string_lossy())?;
        let mime = env.new_string(mime)?;
        env.set_object_array_element(&array, 0, path)?;
        env.set_object_array_element(&array, 1, mime)?;
        Ok(array)
    };
    build(&mut env).map(JObjectArray::into_raw).unwrap_or(std::ptr::null_mut())
});

export!(Java_com_example_novelaiaccount_NativeCore_saveImage(env, data_url: JString<'local>) -> () = (); {
    let data_url = string_or_empty(&mut env, &data_url);
    if let Some(app) = app() { app.save_image(data_url) }
});

export!(Java_com_example_novelaiaccount_NativeCore_saveCachedImage(env, cache_id: JString<'local>, requested_name: JString<'local>) -> () = (); {
    let cache_id = string_or_empty(&mut env, &cache_id);
    let requested_name = read_string(&mut env, &requested_name);
    if let Some(app) = app() { app.save_cached_image(cache_id, requested_name) }
});

export!(Java_com_example_novelaiaccount_NativeCore_inflateMetadataText(env, encoded: JString<'local>, utf8: jboolean) -> jstring = std::ptr::null_mut(); {
    let encoded = string_or_empty(&mut env, &encoded);
    let value = app().map(|a| a.inflate_metadata_text(&encoded, utf8 != JNI_FALSE)).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_gunzipMetadataText(env, encoded: JString<'local>) -> jstring = std::ptr::null_mut(); {
    let encoded = string_or_empty(&mut env, &encoded);
    let value = app().map(|a| a.gunzip_metadata_text(&encoded)).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_inflateRawText(env, encoded: JString<'local>) -> jstring = std::ptr::null_mut(); {
    let encoded = string_or_empty(&mut env, &encoded);
    let value = app().map(|a| a.inflate_raw_text(&encoded)).unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_loadRandomAsset(env, file_name: JString<'local>) -> jstring = std::ptr::null_mut(); {
    let file_name = string_or_empty(&mut env, &file_name);
    let value = app().map(|a| a.load_random_asset(&file_name)).unwrap_or_default();
    new_jstring(&mut env, &value)
});

// Base64 (no wrap) of up to 128 KiB starting at `offset`, or "" on error.
export!(Java_com_example_novelaiaccount_NativeCore_sharedImageChunk(env, token: JString<'local>, offset: jlong) -> jstring = std::ptr::null_mut(); {
    use base64::Engine;
    let token = string_or_empty(&mut env, &token);
    let value = app()
        .and_then(|a| a.shared_image_chunk(&token, offset))
        .map(|bytes| base64::engine::general_purpose::STANDARD.encode(bytes))
        .unwrap_or_default();
    new_jstring(&mut env, &value)
});

export!(Java_com_example_novelaiaccount_NativeCore_releaseSharedImage(env, token: JString<'local>) -> () = (); {
    let token = string_or_empty(&mut env, &token);
    if let Some(app) = app() { app.release_shared_image(&token) }
});

export!(Java_com_example_novelaiaccount_NativeCore_importSharedImages(env, uris: JObjectArray<'local>, title: JString<'local>) -> jint = 0; {
    let Some(app) = app() else { return 0 };
    let title = read_string(&mut env, &title);
    let mut list = Vec::new();
    if !uris.is_null() {
        let length = env.get_array_length(&uris).unwrap_or(0);
        for index in 0..length {
            let Ok(item) = env.get_object_array_element(&uris, index) else { continue };
            if let Some(uri) = read_string(&mut env, &JString::from(item)) {
                list.push(uri);
            }
        }
    }
    app.import_shared_images(list, title)
});

export!(Java_com_example_novelaiaccount_NativeCore_cancelSharedImport(env) -> () = (); {
    let _ = &mut env;
    if let Some(app) = app() { app.cancel_shared_import() }
});

export!(Java_com_example_novelaiaccount_NativeCore_isCurrentImport(env, serial: jint) -> jboolean = JNI_FALSE; {
    let _ = &mut env;
    to_jboolean(app().map(|a| a.is_current_import(serial)).unwrap_or(false))
});

export!(Java_com_example_novelaiaccount_NativeCore_checkForUpdate(env, manifest_url: JString<'local>, version_code: jlong, package_name: JString<'local>) -> () = (); {
    let manifest_url = string_or_empty(&mut env, &manifest_url);
    let package_name = string_or_empty(&mut env, &package_name);
    if let Some(app) = app() { app.check_for_update(manifest_url, version_code, package_name) }
});

export!(Java_com_example_novelaiaccount_NativeCore_downloadUpdate(env, info_json: JString<'local>) -> () = (); {
    let info_json = string_or_empty(&mut env, &info_json);
    if let Some(app) = app() { app.download_update(info_json) }
});

export!(Java_com_example_novelaiaccount_NativeCore_cancelUpdateDownload(env) -> () = (); {
    let _ = &mut env;
    if let Some(app) = app() { app.cancel_update_download() }
});
