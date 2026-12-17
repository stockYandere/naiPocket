package com.example.novelaiaccount;

/**
 * JNI entry points into the Rust core ({@code rust/}, built as libnai_pocket.so).
 *
 * Asynchronous calls report back through {@link NativePlatform#evaluateJavascript}
 * with the same {@code window.NAIApp.*} callbacks the Java implementation used.
 */
final class NativeCore {
    static {
        System.loadLibrary("nai_pocket");
    }

    private NativeCore() {}

    static native void init(NativePlatform platform, String filesDir, String cacheDir);
    static native void detach();

    static native boolean hasToken();
    static native String maskedToken();
    static native void saveAndRefresh(String token);
    static native void generateImage(String requestJson);
    static native void refreshAccount();
    static native void clearToken();

    static native String loadDraft();
    static native boolean saveDraft(String draftJson);
    static native String loadFrequentWords();
    static native boolean saveFrequentWords(String wordsJson);
    static native String loadRandomPreferences();
    static native boolean saveRandomPreferences(String preferencesJson);
    static native String loadSeedPreferences();
    static native boolean saveSeedPreferences(String preferencesJson);
    static native boolean migrateLegacyPreference(String key, String value);

    static native String archiveIndex();
    static native String archiveMetadata(String ids, boolean promptsOnly);
    static native void deleteArchivedImages(String ids);
    static native String listArchivedImages(int page, int pageSize);
    static native void updateArchivedImageMetadata(String cacheId, String metadataJson);
    static native void deleteCachedImage(String cacheId);
    /** {@code kind} is "cache" or "cache-thumb"; returns {absolutePath, mimeType} or null. */
    static native String[] resolveCachedFile(String kind, String id);

    static native void saveImage(String dataUrl);
    /** {@code requestedName} null keeps the monthly yyMM_N name. */
    static native void saveCachedImage(String cacheId, String requestedName);

    static native String inflateMetadataText(String encoded, boolean utf8);
    static native String gunzipMetadataText(String encoded);
    static native String inflateRawText(String encoded);
    static native String loadRandomAsset(String fileName);

    static native String sharedImageChunk(String token, long offset);
    static native void releaseSharedImage(String token);
    static native int importSharedImages(String[] contentUris, String title);
    static native void cancelSharedImport();
    static native boolean isCurrentImport(int serial);

    /** Fetches the release manifest; answers via {@link NativePlatform#updateCheckResult}. */
    static native void checkForUpdate(String manifestUrl, long currentVersionCode, String packageName);
    /** Downloads and verifies the APK described by {@code infoJson}. */
    static native void downloadUpdate(String infoJson);
    static native void cancelUpdateDownload();
}
