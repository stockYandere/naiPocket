//! Decompression helpers used by the WebView to read PNG `zTXt`/`iTXt`
//! chunks and stealth-alpha metadata.
//!
//! Every function returns an empty string on any failure, like the Java bridge.

use std::io::Read;

use base64::alphabet;
use base64::engine::{DecodePaddingMode, GeneralPurpose, GeneralPurposeConfig};
use base64::Engine;
use flate2::read::{DeflateDecoder, MultiGzDecoder, ZlibDecoder};

pub const MAX_METADATA_TEXT_BYTES: usize = 8 * 1024 * 1024;

/// Equivalent of `android.util.Base64.decode(.., DEFAULT)`: ignores line
/// breaks/whitespace and accepts input with or without padding.
pub fn decode_base64_lenient(encoded: &str) -> Option<Vec<u8>> {
    const ENGINE: GeneralPurpose = GeneralPurpose::new(
        &alphabet::STANDARD,
        GeneralPurposeConfig::new()
            .with_decode_padding_mode(DecodePaddingMode::Indifferent)
            .with_decode_allow_trailing_bits(true),
    );
    let compact: String = encoded.chars().filter(|c| !c.is_ascii_whitespace()).collect();
    ENGINE.decode(compact).ok()
}

fn read_limited(mut reader: impl Read, limit: usize) -> Option<Vec<u8>> {
    let mut output = Vec::new();
    let mut block = [0u8; 8192];
    loop {
        let read = reader.read(&mut block).ok()?;
        if read == 0 {
            return Some(output);
        }
        if output.len() + read > limit {
            return None;
        }
        output.extend_from_slice(&block[..read]);
    }
}

fn latin1(bytes: &[u8]) -> String {
    bytes.iter().map(|&b| b as char).collect()
}

fn utf8(bytes: Vec<u8>) -> String {
    String::from_utf8(bytes).unwrap_or_else(|e| String::from_utf8_lossy(e.as_bytes()).into_owned())
}

/// zlib (`InflaterInputStream`) → UTF-8 or ISO-8859-1 text.
pub fn inflate_metadata_text(encoded: &str, as_utf8: bool) -> String {
    if encoded.is_empty() {
        return String::new();
    }
    let Some(compressed) = decode_base64_lenient(encoded) else { return String::new() };
    match read_limited(ZlibDecoder::new(compressed.as_slice()), MAX_METADATA_TEXT_BYTES) {
        Some(bytes) if as_utf8 => utf8(bytes),
        Some(bytes) => latin1(&bytes),
        None => String::new(),
    }
}

/// gzip (`GZIPInputStream`, concatenated members allowed) → UTF-8 text.
pub fn gunzip_metadata_text(encoded: &str) -> String {
    if encoded.is_empty() {
        return String::new();
    }
    let Some(compressed) = decode_base64_lenient(encoded) else { return String::new() };
    read_limited(MultiGzDecoder::new(compressed.as_slice()), MAX_METADATA_TEXT_BYTES)
        .map(utf8)
        .unwrap_or_default()
}

/// Raw deflate (`Inflater(true)`) → UTF-8 text.
pub fn inflate_raw_text(encoded: &str) -> String {
    if encoded.is_empty() {
        return String::new();
    }
    let Some(compressed) = decode_base64_lenient(encoded) else { return String::new() };
    read_limited(DeflateDecoder::new(compressed.as_slice()), MAX_METADATA_TEXT_BYTES)
        .map(utf8)
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::engine::general_purpose::STANDARD;
    use flate2::write::{DeflateEncoder, GzEncoder, ZlibEncoder};
    use flate2::Compression;
    use std::io::Write;

    const TEXT: &str = "{\"prompt\":\"1girl, 한국어, ✨\"}";

    #[test]
    fn zlib_utf8_and_latin1() {
        let mut encoder = ZlibEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(TEXT.as_bytes()).unwrap();
        let encoded = STANDARD.encode(encoder.finish().unwrap());
        assert_eq!(inflate_metadata_text(&encoded, true), TEXT);
        let latin = inflate_metadata_text(&encoded, false);
        assert_eq!(latin.chars().count(), TEXT.len());
        // Wrapped base64 (Android DEFAULT inserts newlines) still decodes.
        let wrapped: String = encoded
            .as_bytes()
            .chunks(10)
            .map(|c| std::str::from_utf8(c).unwrap().to_owned() + "\n")
            .collect();
        assert_eq!(inflate_metadata_text(&wrapped, true), TEXT);
    }

    #[test]
    fn gzip_and_raw_deflate() {
        let mut gz = GzEncoder::new(Vec::new(), Compression::default());
        gz.write_all(TEXT.as_bytes()).unwrap();
        assert_eq!(gunzip_metadata_text(&STANDARD.encode(gz.finish().unwrap())), TEXT);

        let mut raw = DeflateEncoder::new(Vec::new(), Compression::default());
        raw.write_all(TEXT.as_bytes()).unwrap();
        assert_eq!(inflate_raw_text(&STANDARD.encode(raw.finish().unwrap())), TEXT);
    }

    #[test]
    fn rejects_garbage_and_oversized_output() {
        assert_eq!(inflate_metadata_text("", true), "");
        assert_eq!(inflate_metadata_text("@@not base64@@", true), "");
        assert_eq!(gunzip_metadata_text("AAAA"), "");

        let mut encoder = ZlibEncoder::new(Vec::new(), Compression::best());
        encoder.write_all(&vec![b'a'; MAX_METADATA_TEXT_BYTES + 1]).unwrap();
        let encoded = STANDARD.encode(encoder.finish().unwrap());
        assert_eq!(inflate_metadata_text(&encoded, true), "");
    }
}
