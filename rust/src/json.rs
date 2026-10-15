//! Lenient accessors with the same coercion rules as Android's `org.json`
//! `optString`/`optInt`/`optDouble`/`optBoolean`, so requests built by the
//! existing JavaScript keep behaving exactly as before.

use serde_json::{Map, Value};

pub type Object = Map<String, Value>;

pub fn parse_object(text: &str) -> Option<Object> {
    match serde_json::from_str::<Value>(text) {
        Ok(Value::Object(map)) => Some(map),
        _ => None,
    }
}

/// `String.valueOf(value)` for a JSON value, as org.json would print it.
pub fn java_string_value(value: &Value) -> String {
    match value {
        Value::String(s) => s.clone(),
        Value::Null => "null".to_owned(),
        other => other.to_string(),
    }
}

pub fn opt_string(object: &Object, key: &str, fallback: &str) -> String {
    match object.get(key) {
        None | Some(Value::Null) => fallback.to_owned(),
        Some(value) => java_string_value(value),
    }
}

fn to_double(value: &Value) -> Option<f64> {
    match value {
        Value::Number(n) => n.as_f64(),
        Value::String(s) => s.trim().parse::<f64>().ok(),
        _ => None,
    }
}

pub fn opt_double(object: &Object, key: &str, fallback: f64) -> f64 {
    object.get(key).and_then(to_double).unwrap_or(fallback)
}

/// Java narrows with `(int) double`: truncation toward zero, saturating,
/// NaN → 0.
pub fn opt_int(object: &Object, key: &str, fallback: i32) -> i32 {
    match object.get(key) {
        Some(Value::Number(n)) => match n.as_i64() {
            Some(i) => i as i32,
            None => n.as_f64().map(|d| d as i32).unwrap_or(fallback),
        },
        Some(Value::String(s)) => s.trim().parse::<f64>().map(|d| d as i32).unwrap_or(fallback),
        _ => fallback,
    }
}

pub fn opt_bool(object: &Object, key: &str, fallback: bool) -> bool {
    match object.get(key) {
        Some(Value::Bool(b)) => *b,
        Some(Value::String(s)) if s.eq_ignore_ascii_case("true") => true,
        Some(Value::String(s)) if s.eq_ignore_ascii_case("false") => false,
        _ => fallback,
    }
}

pub fn is_null_or_missing(object: &Object, key: &str) -> bool {
    matches!(object.get(key), None | Some(Value::Null))
}

pub fn array_len(object: &Object, key: &str) -> Option<usize> {
    object.get(key).and_then(Value::as_array).map(Vec::len)
}

/// Length in UTF-16 code units, which is what `String.length()` measured in
/// the Java version's size limits.
pub fn java_length(text: &str) -> usize {
    text.encode_utf16().count()
}

/// Java `JSONObject.quote`-style JavaScript string literal.
pub fn js_string_literal(text: &str) -> String {
    serde_json::to_string(text).unwrap_or_else(|_| "\"\"".to_owned())
}
