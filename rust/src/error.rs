use std::fmt;

/// Error surfaced to the WebView as `{status, message}`.
///
/// `status` is the HTTP status for NovelAI API failures and 0 for everything
/// else, matching the old `NovelAIClient.ApiException` contract.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppError {
    pub status: u16,
    pub message: String,
}

impl AppError {
    pub fn msg(message: impl Into<String>) -> Self {
        Self { status: 0, message: message.into() }
    }

    pub fn api(status: u16, message: impl Into<String>) -> Self {
        Self { status, message: message.into() }
    }

    pub fn is_api(&self) -> bool {
        self.status != 0
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for AppError {}

impl From<std::io::Error> for AppError {
    fn from(error: std::io::Error) -> Self {
        AppError::msg(error.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
