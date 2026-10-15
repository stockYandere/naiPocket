//! NAI Pocket native core.
//!
//! The WebView UI (`app/src/main/assets`) is unchanged. Everything the Java
//! layer used to do on its own — NovelAI requests, the image archive,
//! thumbnails, preference storage, metadata decompression and shared-image
//! transfer — lives here. Java keeps only Android framework glue
//! (Activity/WebView, Keystore, MediaStore, notifications) and reaches this
//! crate through `NativeCore` (JNI).

pub mod app;
pub mod cache;
pub mod client;
pub mod error;
pub mod jni_bridge;
pub mod json;
pub mod metadata;
pub mod store;
pub mod transfer;
pub mod updater;

#[cfg(test)]
pub(crate) mod test_support {
    use std::path::PathBuf;

    pub fn temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("nai-pocket-{label}-{}", crate::cache::random_hex(6)));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    pub fn sample_png(width: u32, height: u32) -> Vec<u8> {
        let image = image::RgbImage::from_fn(width, height, |x, y| image::Rgb([(x % 256) as u8, (y % 256) as u8, 128]));
        let mut bytes = std::io::Cursor::new(Vec::new());
        image.write_to(&mut bytes, image::ImageFormat::Png).unwrap();
        bytes.into_inner()
    }
}
