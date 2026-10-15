package com.example.novelaiaccount;

/**
 * Android services the Rust core calls back into. Methods may be invoked from
 * Rust worker threads; implementations must hop to the UI thread themselves.
 */
interface NativePlatform {
    void evaluateJavascript(String script);

    String readToken();
    void saveToken(String token) throws Exception;
    boolean hasToken();
    void clearToken();

    void writeGalleryImage(String displayName, String mimeType, byte[] data) throws Exception;
    /** Opens a content:// URI and returns a detached file descriptor owned by the caller. */
    int openContentFd(String uri) throws Exception;
    byte[] readAsset(String path);
    /** Local month as yyMM, used for gallery file names. */
    String monthStamp();

    void sharedImagesReady(int serial, String payloadJson, String[] tokens);
    void sharedImagesFailed(int serial, String message);

    /** {@code infoJson} is non-null when a newer release exists; {@code error} when the check failed. */
    void updateCheckResult(String infoJson, String error);
    void updateProgress(long downloaded, long total);
    void updateReady(String apkPath);
    void updateFailed(String message);
}
