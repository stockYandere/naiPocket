//! Original image bytes received through the Android share sheet, isolated
//! from account data and generation history (port of `SharedImageFiles.java`).

use std::fs::{self, File};
use std::io::{BufReader, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use crate::cache::{modified_millis, random_hex};
use crate::error::{AppError, AppResult};

pub const LIMIT: u64 = 48 * 1024 * 1024;
pub const CHUNK: u64 = 128 * 1024;
const EXTENSIONS: [&str; 5] = ["png", "jpg", "webp", "gif", "bmp"];
const MAX_AGE_MS: i64 = 24 * 60 * 60 * 1000;

pub struct SharedImageFiles {
    directory: PathBuf,
    lock: Mutex<()>,
}

impl SharedImageFiles {
    pub fn new(cache_directory: &Path) -> AppResult<Self> {
        let directory = cache_directory.join("pocket-transfer");
        fs::create_dir_all(&directory).map_err(|_| AppError::msg("이미지 전달 위치를 만들지 못했어요."))?;
        let directory = directory.canonicalize().map_err(|_| AppError::msg("이미지 전달 위치를 만들지 못했어요."))?;
        Ok(Self { directory, lock: Mutex::new(()) })
    }

    pub fn directory(&self) -> &Path {
        &self.directory
    }

    /// Copies `input` into a fresh randomly named file. `cancelled` is polled
    /// between blocks so a newer share can abort an older one.
    pub fn copy(&self, mut input: impl Read, extension: &str, cancelled: &dyn Fn() -> bool) -> AppResult<PathBuf> {
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        if !EXTENSIONS.contains(&extension) {
            return Err(AppError::msg("지원하지 않는 이미지 형식이에요."));
        }
        self.cleanup(crate::cache::now_millis());
        let file = self.directory.join(format!("{}.{extension}", random_hex(16)));
        let result = (|| {
            let mut output = File::create(&file)?;
            let mut buffer = vec![0u8; 32 * 1024];
            let mut count: u64 = 0;
            loop {
                let length = input.read(&mut buffer)?;
                if length == 0 {
                    break;
                }
                count += length as u64;
                if count > LIMIT {
                    return Err(AppError::msg("48MB 이하 이미지만 지원해요."));
                }
                if cancelled() {
                    return Err(AppError::msg("이미지 전달이 취소됐어요."));
                }
                output.write_all(&buffer[..length])?;
            }
            if count == 0 {
                return Err(AppError::msg("이미지 파일이 비어 있어요."));
            }
            Ok(())
        })();
        match result {
            Ok(()) => Ok(file),
            Err(error) => {
                let _ = fs::remove_file(&file);
                Err(error)
            }
        }
    }

    pub fn resolve(&self, name: &str) -> AppResult<PathBuf> {
        if !valid_name(name) {
            return Err(AppError::msg("잘못된 이미지 주소예요."));
        }
        let not_found = || AppError::msg("전달할 이미지를 찾지 못했어요.");
        let file = self.directory.join(name).canonicalize().map_err(|_| not_found())?;
        let meta = fs::metadata(&file).map_err(|_| not_found())?;
        if file.parent() != Some(self.directory.as_path()) || !meta.is_file() || meta.len() > LIMIT {
            return Err(not_found());
        }
        Ok(file)
    }

    pub fn chunk(&self, name: &str, offset: i64) -> AppResult<Vec<u8>> {
        let file = self.resolve(name)?;
        let length = fs::metadata(&file)?.len();
        if offset < 0 || offset as u64 >= length {
            return Err(AppError::msg("잘못된 이미지 위치예요."));
        }
        let offset = offset as u64;
        let mut input = File::open(&file)?;
        input.seek(SeekFrom::Start(offset))?;
        let mut data = vec![0u8; CHUNK.min(length - offset) as usize];
        input.read_exact(&mut data)?;
        Ok(data)
    }

    pub fn remove(&self, name: &str) {
        if let Ok(file) = self.resolve(name) {
            let _ = fs::remove_file(file);
        }
    }

    pub fn cleanup(&self, now: i64) {
        let Ok(entries) = fs::read_dir(&self.directory) else { return };
        for entry in entries.filter_map(Result::ok) {
            let path = entry.path();
            let name_ok = path.file_name().and_then(|n| n.to_str()).map(valid_name).unwrap_or(false);
            if name_ok && now - modified_millis(&path) > MAX_AGE_MS {
                let _ = fs::remove_file(path);
            }
        }
    }
}

/// `[a-f0-9]{32}\.(png|jpg|webp|gif|bmp)`
pub fn valid_name(name: &str) -> bool {
    let Some((stem, extension)) = name.split_once('.') else { return false };
    stem.len() == 32
        && stem.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        && EXTENSIONS.contains(&extension)
}

/// Reads only the image header, like `BitmapFactory` with `inJustDecodeBounds`.
pub fn probe_image(path: &Path) -> Option<(u32, u32, &'static str)> {
    let reader = image::ImageReader::new(BufReader::new(File::open(path).ok()?)).with_guessed_format().ok()?;
    let mime = match reader.format()? {
        image::ImageFormat::Png => "image/png",
        image::ImageFormat::Jpeg => "image/jpeg",
        image::ImageFormat::WebP => "image/webp",
        image::ImageFormat::Gif => "image/gif",
        image::ImageFormat::Bmp => "image/bmp",
        _ => return None,
    };
    let (width, height) = reader.into_dimensions().ok()?;
    (width > 0 && height > 0).then_some((width, height, mime))
}

pub fn extension_for_mime(mime: &str) -> &'static str {
    match mime {
        "image/jpeg" => "jpg",
        "image/webp" => "webp",
        "image/gif" => "gif",
        "image/bmp" => "bmp",
        _ => "png",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cache::set_modified_millis;
    use crate::test_support::{sample_png, temp_dir};

    /// Port of tests/SharedImageFilesTest.java.
    #[test]
    fn shared_original_image_checks() {
        let never = || false;
        let cache = temp_dir("image-transfer-test");
        let store = SharedImageFiles::new(&cache).unwrap();
        let mut source = vec![0u8; (CHUNK * 2 + 31) as usize];
        getrandom::getrandom(&mut source).unwrap();

        let image = store.copy(source.as_slice(), "png", &never).unwrap();
        assert_eq!(fs::read(&image).unwrap(), source);
        let name = image.file_name().unwrap().to_str().unwrap().to_owned();
        let mut joined = Vec::new();
        while joined.len() < source.len() {
            joined.extend(store.chunk(&name, joined.len() as i64).unwrap());
        }
        assert_eq!(joined, source);

        assert!(store.resolve("../account.json").is_err());
        assert!(store.resolve(image.to_str().unwrap()).is_err());
        assert!(store.chunk(&name, -1).is_err());
        assert!(store.chunk(&name, source.len() as i64).is_err());
        assert!(store.copy(&[][..], "png", &never).is_err());
        assert!(store.copy(source.as_slice(), "../png", &never).is_err());

        let second = store.copy(source.as_slice(), "webp", &never).unwrap();
        assert_ne!(second, image);
        let too_big = std::io::repeat(1).take(LIMIT + 1);
        assert!(store.copy(too_big, "png", &never).is_err());
        assert!(store.copy(source.as_slice(), "png", &|| true).is_err());
        assert_eq!(fs::read_dir(store.directory()).unwrap().count(), 2);

        let secret = cache.join("account.json");
        fs::write(&secret, &source).unwrap();
        #[cfg(unix)]
        {
            let link_name = format!("{}.png", "a".repeat(32));
            std::os::unix::fs::symlink(&secret, store.directory().join(&link_name)).unwrap();
            assert!(store.resolve(&link_name).is_err());
        }

        set_modified_millis(&image, crate::cache::now_millis() - 25 * 60 * 60 * 1000).unwrap();
        store.cleanup(crate::cache::now_millis());
        assert!(!image.exists());
        assert!(second.exists());
        assert!(secret.exists());
        store.remove(second.file_name().unwrap().to_str().unwrap());
        assert!(!second.exists());
        let _ = fs::remove_dir_all(cache);
    }

    #[test]
    fn probes_image_headers() {
        let dir = temp_dir("probe");
        let png = dir.join("a.bin");
        fs::write(&png, sample_png(40, 30)).unwrap();
        assert_eq!(probe_image(&png), Some((40, 30, "image/png")));
        let junk = dir.join("b.bin");
        fs::write(&junk, b"junk junk junk").unwrap();
        assert_eq!(probe_image(&junk), None);
        assert_eq!(extension_for_mime("image/jpeg"), "jpg");
        let _ = fs::remove_dir_all(dir);
    }
}
