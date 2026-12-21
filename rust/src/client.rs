//! NovelAI HTTP client (port of `NovelAIClient.java`).

use std::io::{Cursor, Read};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};

use crate::error::{AppError, AppResult};
use crate::json::{self, Object};

const IMAGE_BASE: &str = "https://image.novelai.net";
const API_BASE: &str = "https://api.novelai.net";
const MAX_JSON_BYTES: usize = 128 * 1024;
const MAX_IMAGE_RESPONSE_BYTES: usize = 48 * 1024 * 1024;
const MAX_IMAGE_BYTES: usize = 32 * 1024 * 1024;
const USER_AGENT: &str = "NAI-Pocket/0.11.2 Android";

const MODELS: [&str; 4] = [
    "nai-diffusion-5-full",
    "nai-diffusion-5-full-medium",
    "nai-diffusion-5-curated",
    "nai-diffusion-4-5-full",
];

/// V5 Full's "Medium" effort is a distilled checkpoint with settings NovelAI
/// pins: 14 Euler Ancestral steps, no rescale, and its Heavy Undesired Content
/// in place of any custom negative prompt (main or per character).
const MEDIUM_EFFORT_MODEL: &str = "nai-diffusion-5-full-medium";
const MEDIUM_EFFORT_STEPS: i32 = 14;
const MEDIUM_EFFORT_SAMPLER: &str = "k_euler_ancestral";
const MEDIUM_EFFORT_UC: &str = "lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, \
jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, \
too many watermarks, negative space, blank page";
const SAMPLERS: [&str; 6] = [
    "k_dpmpp_2m_sde",
    "k_euler_ancestral",
    "k_euler",
    "k_dpmpp_2s_ancestral",
    "k_dpmpp_2m",
    "k_dpmpp_sde",
];

const SEED_ERROR: &str = "시드는 0~4294967295 사이의 정수여야 합니다.";

#[derive(Debug, Clone)]
pub struct GenerationResult {
    pub image_bytes: Vec<u8>,
    pub mime_type: &'static str,
    pub file_name: String,
    pub seed: u64,
    pub model: String,
}

/// Fully validated `/ai/generate-image` request.
#[derive(Debug, Clone)]
pub struct GenerationRequest {
    pub body: Value,
    pub seed: u64,
    pub model: String,
}

pub struct NovelAiClient {
    json_agent: ureq::Agent,
    image_agent: ureq::Agent,
}

impl Default for NovelAiClient {
    fn default() -> Self {
        Self::new()
    }
}

impl NovelAiClient {
    pub fn new() -> Self {
        let agent = |connect: u64, read: u64| {
            ureq::AgentBuilder::new()
                .timeout_connect(Duration::from_secs(connect))
                .timeout_read(Duration::from_secs(read))
                .timeout_write(Duration::from_secs(read))
                .user_agent(USER_AGENT)
                .try_proxy_from_env(true)
                .build()
        };
        Self { json_agent: agent(15, 25), image_agent: agent(20, 300) }
    }

    pub fn fetch_account_snapshot(&self, token: &str) -> AppResult<Value> {
        require_token(token)?;
        let subscription = self.fetch_subscription(token)?;
        let information = match self.get_json(&format!("{IMAGE_BASE}/user/information"), token) {
            Ok(value) => value,
            Err(first) => {
                if !can_fallback(first.status) {
                    return Err(first);
                }
                self.get_json(&format!("{API_BASE}/user/information"), token)
                    .unwrap_or_else(|_| Value::Object(Object::new()))
            }
        };
        Ok(json!({ "information": information, "subscription": subscription }))
    }

    pub fn generate_image(&self, token: &str, config: &Object) -> AppResult<GenerationResult> {
        require_token(token)?;
        let request = build_generation_request(config, random_seed)?;
        let (body, content_type) =
            self.post_json_for_bytes(&format!("{IMAGE_BASE}/ai/generate-image"), token, &request.body)?;
        let image = extract_image(&body, content_type.as_deref())?;
        let file_name = format!("novelai_{}_{}{}", now_millis(), request.seed, image.extension);
        Ok(GenerationResult {
            image_bytes: image.bytes,
            mime_type: image.mime_type,
            file_name,
            seed: request.seed,
            model: request.model,
        })
    }

    fn fetch_subscription(&self, token: &str) -> AppResult<Value> {
        let first_error = match self.get_json(&format!("{IMAGE_BASE}/user/subscription"), token) {
            Ok(value) => return Ok(unwrap_subscription(value)),
            Err(e) if !can_fallback(e.status) => return Err(e),
            Err(e) => e,
        };
        match self.get_json(&format!("{API_BASE}/user/subscription"), token) {
            Ok(value) => return Ok(unwrap_subscription(value)),
            Err(e) if e.is_api() && !can_fallback(e.status) => return Err(e),
            Err(e) if !e.is_api() => return Err(e),
            Err(_) => {}
        }
        match self.get_json(&format!("{IMAGE_BASE}/user/data"), token) {
            Ok(value) => Ok(unwrap_subscription(value)),
            Err(e) if e.is_api() => Err(first_error),
            Err(e) => Err(e),
        }
    }

    fn get_json(&self, url: &str, token: &str) -> AppResult<Value> {
        let response = self
            .json_agent
            .get(url)
            .set("Authorization", &format!("Bearer {token}"))
            .set("Accept-Encoding", "identity")
            .call();
        let response = match response {
            Ok(response) => response,
            Err(ureq::Error::Status(code, response)) => {
                let body = read_limited(response.into_reader(), MAX_JSON_BYTES)?;
                return Err(api_error(code, &String::from_utf8_lossy(&body)));
            }
            Err(ureq::Error::Transport(transport)) => return Err(transport_error(&transport)),
        };
        let body = read_limited(response.into_reader(), MAX_JSON_BYTES)?;
        let text = String::from_utf8_lossy(&body);
        if text.trim().is_empty() {
            return Ok(Value::Object(Object::new()));
        }
        match serde_json::from_str::<Value>(&text) {
            Ok(value @ Value::Object(_)) => Ok(value),
            _ => Err(AppError::msg("NovelAI 응답을 해석할 수 없습니다.")),
        }
    }

    fn post_json_for_bytes(&self, url: &str, token: &str, payload: &Value) -> AppResult<(Vec<u8>, Option<String>)> {
        let body = serde_json::to_vec(payload).map_err(|e| AppError::msg(e.to_string()))?;
        let response = self
            .image_agent
            .post(url)
            .set("Authorization", &format!("Bearer {token}"))
            .set("Accept-Encoding", "identity")
            .set("Content-Type", "application/json; charset=utf-8")
            .set("Accept", "application/zip,image/png,image/webp,application/octet-stream")
            .send_bytes(&body);
        let response = match response {
            Ok(response) => response,
            Err(ureq::Error::Status(code, response)) => {
                let body = read_limited(response.into_reader(), MAX_JSON_BYTES)?;
                return Err(api_error(code, &String::from_utf8_lossy(&body)));
            }
            Err(ureq::Error::Transport(transport)) => return Err(transport_error(&transport)),
        };
        let content_type = response.header("Content-Type").map(str::to_owned);
        let bytes = read_limited(response.into_reader(), MAX_IMAGE_RESPONSE_BYTES)?;
        Ok((bytes, content_type))
    }
}

/// Builds the request exactly like the Java client did. `seed_source` is only
/// called when the config carries no seed.
pub fn build_generation_request(config: &Object, seed_source: impl FnOnce() -> u64) -> AppResult<GenerationRequest> {
    let prompt = sanitize_prompt(json::opt_string(config, "prompt", "").trim());
    if prompt.is_empty() {
        return Err(AppError::msg("메인 긍정 프롬프트를 입력해 주세요."));
    }
    let model = require_model(&json::opt_string(config, "model", "nai-diffusion-5-full"))?;
    let is_v5 = model.starts_with("nai-diffusion-5-");
    let medium_effort = model == MEDIUM_EFFORT_MODEL;
    let negative = if medium_effort {
        medium_effort_uc(&prompt)
    } else {
        sanitize_prompt(json::opt_string(config, "negativePrompt", "").trim())
    };
    let sampler = if medium_effort {
        MEDIUM_EFFORT_SAMPLER
    } else {
        require_sampler(&json::opt_string(config, "sampler", "k_euler_ancestral"))?
    };
    let width = json::opt_int(config, "width", 832);
    let height = json::opt_int(config, "height", 1216);
    validate_dimensions(width, height)?;
    let steps = if medium_effort { MEDIUM_EFFORT_STEPS } else { json::opt_int(config, "steps", 23).clamp(1, 50) };
    let scale = clamp_double(json::opt_double(config, "scale", if is_v5 { 7.0 } else { 5.0 }), 0.0, 10.0);
    let seed = match config.get("seed") {
        Some(value) => parse_seed(value)?,
        None => seed_source(),
    };

    let mut positive_captions = Vec::new();
    let mut negative_captions = Vec::new();
    let mut character_prompts = Vec::new();
    let use_coordinates = json::opt_string(config, "positionMode", "ai") == "custom";
    let max_characters = if is_v5 { 32 } else { 6 };
    if let Some(characters) = config.get("characters").and_then(Value::as_array) {
        for character in characters.iter().filter_map(Value::as_object) {
            if positive_captions.len() >= max_characters {
                break;
            }
            let positive = sanitize_prompt(json::opt_string(character, "positive", "").trim());
            let character_negative = if medium_effort {
                String::new()
            } else {
                sanitize_prompt(json::opt_string(character, "negative", "").trim())
            };
            if positive.is_empty() && character_negative.is_empty() {
                continue;
            }
            let x = normalized_coordinate(json::opt_double(character, "x", 0.5));
            let y = normalized_coordinate(json::opt_double(character, "y", 0.5));
            positive_captions.push(json!({ "char_caption": positive, "centers": [center(x, y)] }));
            negative_captions.push(json!({ "char_caption": character_negative, "centers": [center(x, y)] }));
            character_prompts.push(json!({ "prompt": positive, "center": center(x, y) }));
        }
    }

    let v4_prompt = json!({
        "caption": { "base_caption": prompt, "char_captions": positive_captions },
        "use_coords": use_coordinates && !positive_captions.is_empty(),
        "use_order": true,
    });
    let v4_negative_prompt = json!({
        "caption": { "base_caption": negative, "char_captions": negative_captions },
    });

    let mut parameters = Object::new();
    parameters.insert("params_version".into(), json!(if is_v5 { 4 } else { 3 }));
    parameters.insert("width".into(), json!(width));
    parameters.insert("height".into(), json!(height));
    parameters.insert("scale".into(), json!(scale));
    parameters.insert("sampler".into(), json!(sampler));
    parameters.insert("steps".into(), json!(steps));
    parameters.insert("seed".into(), json!(seed));
    parameters.insert("n_samples".into(), json!(1));
    parameters.insert("noise_schedule".into(), json!("karras"));
    if !is_v5 {
        parameters.insert("sm".into(), json!(false));
        parameters.insert("sm_dyn".into(), json!(false));
        parameters.insert("skip_cfg_above_sigma".into(), Value::Null);
    }
    parameters.insert("dynamic_thresholding".into(), json!(false));
    parameters.insert("cfg_rescale".into(), json!(0));
    parameters.insert("uc".into(), json!(negative));
    if !character_prompts.is_empty() {
        parameters.insert("characterPrompts".into(), Value::Array(character_prompts));
    }
    parameters.insert("v4_prompt".into(), v4_prompt);
    parameters.insert("v4_negative_prompt".into(), v4_negative_prompt);
    if is_v5 && sampler == "k_euler_ancestral" {
        parameters.insert("deliberate_euler_ancestral_bug".into(), json!(false));
        parameters.insert("prefer_brownian".into(), json!(true));
    }

    let body = json!({
        "input": prompt,
        "model": model,
        "action": "generate",
        "parameters": Value::Object(parameters),
    });
    Ok(GenerationRequest { body, seed, model: model.to_owned() })
}

/// The Undesired Content NovelAI's client sends on Medium effort: Heavy, with
/// "nsfw" in front unless the prompt asks for it.
fn medium_effort_uc(prompt: &str) -> String {
    if prompt.to_lowercase().contains("nsfw") {
        MEDIUM_EFFORT_UC.to_owned()
    } else {
        format!("nsfw, {MEDIUM_EFFORT_UC}")
    }
}

/// Accepts exactly the unsigned 32-bit decimal integers `0..=4294967295`.
pub fn parse_seed(value: &Value) -> AppResult<u64> {
    let text = json::java_string_value(value);
    let text = text.trim();
    if text.is_empty() || text.len() > 10 || !text.bytes().all(|b| b.is_ascii_digit()) {
        return Err(AppError::msg(SEED_ERROR));
    }
    match text.parse::<u64>() {
        Ok(seed) if seed <= u32::MAX as u64 => Ok(seed),
        _ => Err(AppError::msg(SEED_ERROR)),
    }
}

pub fn random_seed() -> u64 {
    let mut bytes = [0u8; 4];
    getrandom::getrandom(&mut bytes).expect("system random source unavailable");
    u32::from_le_bytes(bytes) as u64
}

fn unwrap_subscription(response: Value) -> Value {
    match response {
        Value::Object(mut map) => match map.remove("subscription") {
            Some(nested @ Value::Object(_)) => nested,
            Some(other) => {
                map.insert("subscription".into(), other);
                Value::Object(map)
            }
            None => Value::Object(map),
        },
        other => other,
    }
}

#[derive(Debug)]
pub struct ImagePayload {
    pub bytes: Vec<u8>,
    pub mime_type: &'static str,
    pub extension: &'static str,
}

fn classify(bytes: Vec<u8>) -> Result<ImagePayload, Vec<u8>> {
    let kind = if is_png(&bytes) {
        Some(("image/png", ".png"))
    } else if is_webp(&bytes) {
        Some(("image/webp", ".webp"))
    } else if is_jpeg(&bytes) {
        Some(("image/jpeg", ".jpg"))
    } else {
        None
    };
    match kind {
        Some((mime_type, extension)) => Ok(ImagePayload { bytes, mime_type, extension }),
        None => Err(bytes),
    }
}

pub fn extract_image(response: &[u8], content_type: Option<&str>) -> AppResult<ImagePayload> {
    if response.is_empty() {
        return Err(AppError::msg("NovelAI가 빈 이미지 응답을 반환했습니다."));
    }
    if let Ok(payload) = classify(response.to_vec()) {
        return Ok(payload);
    }
    let zip = is_zip(response) || content_type.map(|t| t.to_ascii_lowercase().contains("zip")).unwrap_or(false);
    if !zip {
        return Err(AppError::msg("지원하지 않는 이미지 응답 형식입니다."));
    }
    let mut archive = zip::ZipArchive::new(Cursor::new(response))
        .map_err(|_| AppError::msg("NovelAI ZIP 응답에서 이미지를 찾지 못했습니다."))?;
    for index in 0..archive.len() {
        let Ok(entry) = archive.by_index(index) else { continue };
        if entry.is_dir() {
            continue;
        }
        let bytes = read_limited(entry, MAX_IMAGE_BYTES)?;
        if let Ok(payload) = classify(bytes) {
            return Ok(payload);
        }
    }
    Err(AppError::msg("NovelAI ZIP 응답에서 이미지를 찾지 못했습니다."))
}

fn read_limited(reader: impl Read, limit: usize) -> AppResult<Vec<u8>> {
    let mut output = Vec::new();
    reader
        .take(limit as u64 + 1)
        .read_to_end(&mut output)
        .map_err(|e| AppError::msg(e.to_string()))?;
    if output.len() > limit {
        return Err(AppError::msg("서버 응답이 허용 크기를 초과했습니다."));
    }
    Ok(output)
}

pub fn api_error(status: u16, body: &str) -> AppError {
    let detail = extract_error_detail(body);
    let mut hint = match status {
        401 | 403 => "API 키가 올바르지 않거나 권한이 없습니다.",
        402 => "활성 구독 또는 Anlas가 필요합니다.",
        429 => "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
        _ => "NovelAI API 요청에 실패했습니다.",
    }
    .to_owned();
    if !detail.is_empty() {
        hint.push(' ');
        hint.push_str(&detail);
    }
    AppError::api(status, hint)
}

fn transport_error(error: &ureq::Transport) -> AppError {
    let detail = error.message().map(str::to_owned).unwrap_or_else(|| error.kind().to_string());
    AppError::msg(format!("NovelAI 서버에 연결하지 못했습니다. {detail}"))
}

fn extract_error_detail(body: &str) -> String {
    let mut trimmed = body.trim().to_owned();
    if trimmed.is_empty() {
        return String::new();
    }
    if let Some(object) = json::parse_object(&trimmed) {
        let message = match object.get("message") {
            None | Some(Value::Null) => object.get("error"),
            found => found,
        };
        if let Some(message) = message.filter(|m| !m.is_null()) {
            trimmed = json::java_string_value(message);
        }
    }
    let mut collapsed = String::with_capacity(trimmed.len());
    let mut in_break = false;
    for ch in trimmed.chars() {
        if matches!(ch, '\r' | '\n' | '\t') {
            if !in_break {
                collapsed.push(' ');
            }
            in_break = true;
        } else {
            collapsed.push(ch);
            in_break = false;
        }
    }
    let collapsed = collapsed.trim();
    if json::java_length(collapsed) > 320 {
        format!("{}…", take_utf16(collapsed, 320))
    } else {
        collapsed.to_owned()
    }
}

/// Prefix of at most `units` UTF-16 code units, never splitting a character.
pub fn take_utf16(text: &str, units: usize) -> &str {
    let mut count = 0;
    for (index, ch) in text.char_indices() {
        count += ch.len_utf16();
        if count > units {
            return &text[..index];
        }
    }
    text
}

fn require_token(token: &str) -> AppResult<()> {
    if token.trim().is_empty() {
        return Err(AppError::msg("저장된 API 키가 없습니다."));
    }
    Ok(())
}

fn require_model(model: &str) -> AppResult<&'static str> {
    MODELS
        .iter()
        .copied()
        .find(|m| *m == model)
        .ok_or_else(|| AppError::msg("지원하지 않는 NovelAI 모델입니다."))
}

fn require_sampler(sampler: &str) -> AppResult<&'static str> {
    SAMPLERS
        .iter()
        .copied()
        .find(|s| *s == sampler)
        .ok_or_else(|| AppError::msg("지원하지 않는 샘플러입니다."))
}

fn validate_dimensions(width: i32, height: i32) -> AppResult<()> {
    let pixels = width as i64 * height as i64;
    if width < 64 || height < 64 || width > 2048 || height > 2048 || width % 64 != 0 || height % 64 != 0 || pixels > 3_145_728 {
        return Err(AppError::msg("해상도는 64 배수이며 총 3,145,728픽셀 이하여야 합니다."));
    }
    Ok(())
}

fn sanitize_prompt(prompt: &str) -> String {
    prompt.replace('\\', "")
}

fn center(x: f64, y: f64) -> Value {
    json!({ "x": x, "y": y })
}

fn normalized_coordinate(value: f64) -> f64 {
    if !value.is_finite() {
        return 0.5;
    }
    value.clamp(0.0, 1.0)
}

fn clamp_double(value: f64, min: f64, max: f64) -> f64 {
    if !value.is_finite() {
        return min;
    }
    value.clamp(min, max)
}

fn can_fallback(status: u16) -> bool {
    matches!(status, 404 | 405 | 410) || status >= 500
}

fn now_millis() -> u128 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0)
}

fn is_zip(data: &[u8]) -> bool {
    data.len() >= 4 && data[..4] == [b'P', b'K', 3, 4]
}

pub fn is_png(data: &[u8]) -> bool {
    data.len() >= 8 && data[..4] == [0x89, b'P', b'N', b'G']
}

pub fn is_webp(data: &[u8]) -> bool {
    data.len() >= 12 && &data[..4] == b"RIFF" && &data[8..12] == b"WEBP"
}

pub fn is_jpeg(data: &[u8]) -> bool {
    data.len() >= 3 && data[..3] == [0xff, 0xd8, 0xff]
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn config(value: Value) -> Object {
        value.as_object().unwrap().clone()
    }

    #[test]
    fn medium_effort_pins_steps_sampler_and_undesired_content() {
        let request = build_generation_request(
            &config(json!({
                "prompt": "1girl, solo",
                "negativePrompt": "lowres, hat",
                "model": "nai-diffusion-5-full-medium",
                "sampler": "k_dpmpp_2m_sde",
                "steps": 28,
                "scale": 6,
                "seed": 7,
                "characters": [{"positive": "girl", "negative": "hat"}]
            })),
            || unreachable!("seed given"),
        )
        .unwrap();
        let body = &request.body;
        let p = &body["parameters"];
        let uc = format!("nsfw, {MEDIUM_EFFORT_UC}");
        assert_eq!(body["model"], "nai-diffusion-5-full-medium");
        assert_eq!(p["steps"], 14);
        assert_eq!(p["sampler"], "k_euler_ancestral");
        assert_eq!(p["cfg_rescale"], 0);
        assert_eq!(p["scale"], 6.0);
        assert_eq!(p["uc"], uc.as_str());
        assert_eq!(p["v4_negative_prompt"]["caption"]["base_caption"], uc.as_str());
        assert_eq!(p["v4_negative_prompt"]["caption"]["char_captions"][0]["char_caption"], "");
        assert_eq!(p["v4_prompt"]["caption"]["char_captions"][0]["char_caption"], "girl");
        assert!(MEDIUM_EFFORT_UC.starts_with("lowres, artistic error, film grain"));
        assert!(MEDIUM_EFFORT_UC.contains("bad quality, jpeg artifacts"));
        assert!(MEDIUM_EFFORT_UC.ends_with("negative space, blank page"));

        // A prompt that asks for nsfw keeps it out of the negative.
        let nsfw = build_generation_request(
            &config(json!({"prompt": "1girl, NSFW", "model": "nai-diffusion-5-full-medium", "seed": 1})),
            || unreachable!("seed given"),
        )
        .unwrap();
        assert_eq!(nsfw.body["parameters"]["uc"], MEDIUM_EFFORT_UC);
    }

    #[test]
    fn high_effort_keeps_the_users_settings() {
        let request = build_generation_request(
            &config(json!({
                "prompt": "1girl", "negativePrompt": "hat", "model": "nai-diffusion-5-full",
                "sampler": "k_dpmpp_2m_sde", "steps": 28, "seed": 1
            })),
            || unreachable!("seed given"),
        )
        .unwrap();
        let p = &request.body["parameters"];
        assert_eq!(p["steps"], 28);
        assert_eq!(p["sampler"], "k_dpmpp_2m_sde");
        assert_eq!(p["uc"], "hat");
    }

    /// Port of tests/SeedValidationTest.java.
    #[test]
    fn seed_validation() {
        for value in [json!(0), json!(42), json!(2147483648u64), json!(3000000000u64), json!(4294967295u64), json!("4294967295")] {
            let expected: u64 = json::java_string_value(&value).parse().unwrap();
            assert_eq!(parse_seed(&value).unwrap(), expected, "{value}");
        }
        for value in [Value::Null, json!(""), json!(-1), json!(4294967296u64), json!(1.5), json!("1e4"), json!("0x10"), json!(true), json!(42.0)] {
            assert!(parse_seed(&value).is_err(), "accepted {value}");
        }
        assert_eq!(parse_seed(&json!(" 7 ")).unwrap(), 7);
    }

    #[test]
    fn duo_prompts_stay_separate_in_both_caption_formats() {
        let first = "girl, arcana_(reverse:1999), alternate costume, school blouse, apron, source#hug";
        let second = "girl, windsong_(reverse:1999), alternate costume, school uniform, target#hug";
        for model in ["nai-diffusion-4-5-full", "nai-diffusion-5-full", "nai-diffusion-5-full-medium"] {
            let request = build_generation_request(&config(json!({
                "model": model, "prompt": "2girls, artist:example,\ndecorated classroom, full body", "positionMode": "ai",
                "characters": [
                    {"positive":first, "x":0.3, "y":0.5},
                    {"positive":second, "x":0.7, "y":0.5}
                ]
            })), || 42).unwrap();
            let params = &request.body["parameters"];
            let caption = &params["v4_prompt"]["caption"];
            assert_eq!(caption["base_caption"], "2girls, artist:example,\ndecorated classroom, full body");
            assert_eq!(caption["char_captions"].as_array().unwrap().len(), 2);
            assert_eq!(params["characterPrompts"].as_array().unwrap().len(), 2);
            for (i, expected) in [first, second].iter().copied().enumerate() {
                assert_eq!(caption["char_captions"][i]["char_caption"], expected);
                assert_eq!(params["characterPrompts"][i]["prompt"], expected);
            }
        }
    }

    #[test]
    fn v5_request_shape() {
        let request = build_generation_request(
            &config(json!({
                "prompt": " 1girl, \\(test\\) ",
                "negativePrompt": "lowres",
                "seed": "123",
                "positionMode": "custom",
                "characters": [
                    {"positive": "girl A", "negative": "bad", "x": 0.1, "y": 2},
                    {"positive": "", "negative": ""},
                    "not an object",
                    {"positive": "girl B", "x": "NaN"}
                ]
            })),
            || unreachable!("seed given"),
        )
        .unwrap();
        assert_eq!(request.seed, 123);
        assert_eq!(request.model, "nai-diffusion-5-full");
        let body = &request.body;
        assert_eq!(body["input"], "1girl, (test)");
        assert_eq!(body["action"], "generate");
        let p = &body["parameters"];
        assert_eq!(p["params_version"], 4);
        assert_eq!(p["width"], 832);
        assert_eq!(p["height"], 1216);
        assert_eq!(p["steps"], 23);
        assert_eq!(p["scale"].as_f64(), Some(7.0));
        assert_eq!(p["uc"], "lowres");
        assert!(p.get("sm").is_none());
        assert_eq!(p["prefer_brownian"], true);
        assert_eq!(p["v4_prompt"]["use_coords"], true);
        let chars = p["v4_prompt"]["caption"]["char_captions"].as_array().unwrap();
        assert_eq!(chars.len(), 2);
        assert_eq!(chars[0]["centers"][0]["x"].as_f64(), Some(0.1));
        assert_eq!(chars[0]["centers"][0]["y"].as_f64(), Some(1.0));
        assert_eq!(chars[1]["centers"][0]["x"].as_f64(), Some(0.5));
        assert_eq!(p["v4_negative_prompt"]["caption"]["char_captions"][0]["char_caption"], "bad");
        assert_eq!(p["characterPrompts"].as_array().unwrap().len(), 2);
        let keys: Vec<_> = p.as_object().unwrap().keys().cloned().collect();
        assert_eq!(&keys[..3], ["params_version", "width", "height"]);
    }

    #[test]
    fn v45_request_and_limits() {
        let chars: Vec<Value> = (0..10).map(|i| json!({ "positive": format!("c{i}") })).collect();
        let request = build_generation_request(
            &config(json!({ "prompt": "x", "model": "nai-diffusion-4-5-full", "sampler": "k_euler", "steps": 99, "scale": 50, "characters": chars })),
            || 77,
        )
        .unwrap();
        let p = &request.body["parameters"];
        assert_eq!(request.seed, 77);
        assert_eq!(p["params_version"], 3);
        assert_eq!(p["steps"], 50);
        assert_eq!(p["scale"].as_f64(), Some(10.0));
        assert_eq!(p["sm"], false);
        assert!(p["skip_cfg_above_sigma"].is_null());
        assert!(p.get("prefer_brownian").is_none());
        assert_eq!(p["v4_prompt"]["use_coords"], false);
        assert_eq!(p["characterPrompts"].as_array().unwrap().len(), 6);
    }

    #[test]
    fn request_validation_errors() {
        let err = |v: Value| build_generation_request(&config(v), || 1).unwrap_err().message;
        assert_eq!(err(json!({ "prompt": "  " })), "메인 긍정 프롬프트를 입력해 주세요.");
        assert_eq!(err(json!({ "prompt": "a", "model": "x" })), "지원하지 않는 NovelAI 모델입니다.");
        assert_eq!(err(json!({ "prompt": "a", "sampler": "ddim" })), "지원하지 않는 샘플러입니다.");
        assert!(err(json!({ "prompt": "a", "width": 2048, "height": 2048 })).starts_with("해상도"));
        assert!(err(json!({ "prompt": "a", "width": 100 })).starts_with("해상도"));
        assert!(err(json!({ "prompt": "a", "seed": null })).starts_with("시드"));
    }

    #[test]
    fn extracts_images_from_raw_and_zip() {
        let png = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3];
        let direct = extract_image(&png, Some("image/png")).unwrap();
        assert_eq!((direct.mime_type, direct.extension), ("image/png", ".png"));

        let mut buffer = Cursor::new(Vec::new());
        {
            let mut writer = zip::ZipWriter::new(&mut buffer);
            let options = zip::write::SimpleFileOptions::default();
            writer.add_directory("dir/", options).unwrap();
            writer.start_file("readme.txt", options).unwrap();
            writer.write_all(b"hello").unwrap();
            writer.start_file("image_0.png", options).unwrap();
            writer.write_all(&png).unwrap();
            writer.finish().unwrap();
        }
        let zipped = extract_image(buffer.get_ref(), Some("application/x-zip-compressed")).unwrap();
        assert_eq!(zipped.bytes, png);

        assert!(extract_image(&[], None).is_err());
        assert_eq!(extract_image(b"hello", None).unwrap_err().message, "지원하지 않는 이미지 응답 형식입니다.");
    }

    #[test]
    fn api_error_messages() {
        let e = api_error(401, "{\"message\":\"bad\\ntoken\"}");
        assert_eq!(e.status, 401);
        assert_eq!(e.message, "API 키가 올바르지 않거나 권한이 없습니다. bad token");
        assert_eq!(api_error(402, "").message, "활성 구독 또는 Anlas가 필요합니다.");
        assert_eq!(api_error(500, "{\"error\":\"x\"}").message, "NovelAI API 요청에 실패했습니다. x");
        let long = api_error(500, &"가".repeat(400)).message;
        assert!(long.ends_with('…'));
        assert_eq!(long.chars().filter(|c| *c == '가').count(), 320);
    }

    #[test]
    fn subscription_unwrap() {
        assert_eq!(unwrap_subscription(json!({"subscription": {"tier": 3}})), json!({"tier": 3}));
        assert_eq!(unwrap_subscription(json!({"tier": 1})), json!({"tier": 1}));
    }
}
