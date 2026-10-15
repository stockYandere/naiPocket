package com.example.novelaiaccount;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.GZIPInputStream;
import java.util.zip.InflaterInputStream;

public class MainActivity extends Activity {
    private static final int IMAGE_PICKER_REQUEST = 7001;
    private static final int NOTIFICATION_PERMISSION_REQUEST = 7002;
    private static final long BACK_EXIT_WINDOW_MS = 2_000L;
    private static final String IMAGE_SEQUENCE_PREFS = "nai_image_sequence";
    private static final String IMAGE_SEQUENCE_MONTH = "month";
    private static final String IMAGE_SEQUENCE_COUNT = "count";
    private static final String DRAFT_PREFS = "nai_last_draft";
    private static final String DRAFT_JSON = "json";
    private static final String RANDOM_PREFS = "nai_random_preferences";
    private static final int MAX_RANDOM_PREFS_LENGTH = 4 * 1024 * 1024;
    private static final int MAX_DRAFT_LENGTH = 8_000_000;
    private static final int MAX_METADATA_TEXT_BYTES = 8 * 1024 * 1024;
    private static final String BACKGROUND_PREFS = "nai_background_setup";
    private static final String BACKGROUND_PROMPT_SHOWN = "prompt_shown";
    private WebView webView;
    private ExecutorService executor;
    private ValueCallback<Uri[]> imageFileCallback;
    private long lastBackPressedAt;
    private Object api33BackCallback;
    private BroadcastReceiver autoGenerationReceiver;
    private GeneratedImageCache generatedImageCache;
    private boolean exitRequested;
    private ExecutorService incomingExecutor;
    private SharedImageFiles incomingFiles;
    private volatile int incomingSerial;
    private boolean importPageReady;
    private JSONObject pendingSharedImage;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        executor = Executors.newSingleThreadExecutor();
        incomingExecutor = Executors.newSingleThreadExecutor();
        try { incomingFiles = new SharedImageFiles(getCacheDir()); }
        catch (java.io.IOException ignored) {}
        generatedImageCache = new GeneratedImageCache(getFilesDir(), getCacheDir());
        registerAutoGenerationReceiver();

        getWindow().setStatusBarColor(Color.BLACK);
        getWindow().setNavigationBarColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().setNavigationBarDividerColor(Color.BLACK);
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Api30Insets.enableEdgeToEdge(getWindow());
            root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                int[] safe = Api30Insets.read(windowInsets);
                view.setPadding(safe[0], safe[1], safe[2], safe[3]);
                return windowInsets;
            });
        } else {
            root.setFitsSystemWindows(true);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.BLACK);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(false);
        webView.getSettings().setAllowContentAccess(true);
        webView.getSettings().setAllowFileAccess(true);
        webView.getSettings().setAllowFileAccessFromFileURLs(false);
        webView.getSettings().setAllowUniversalAccessFromFileURLs(false);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            webView.getSettings().setOffscreenPreRaster(true);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if ("file:///android_asset/v01139.html".equals(url)) {
                    importPageReady = true;
                    deliverSharedImage();
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                return !url.startsWith("file:///android_asset/");
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return url == null || !url.startsWith("file:///android_asset/");
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                return cachedImageResponse(request == null ? null : request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return cachedImageResponse(url == null ? null : Uri.parse(url));
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (imageFileCallback != null) imageFileCallback.onReceiveValue(null);
                imageFileCallback = callback;
                String[] accepts = params == null ? null : params.getAcceptTypes();
                boolean dataFile = false;
                if (accepts != null) {
                    for (String accept : accepts) {
                        String value = accept == null ? "" : accept.toLowerCase(Locale.ROOT);
                        if (value.contains("text") || value.contains("zip") || value.contains("tsv")
                                || value.contains(".txt") || value.contains(".tsv") || value.contains(".zip")) {
                            dataFile = true;
                        }
                    }
                }
                Intent intent;
                if (dataFile) {
                    intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
                            "text/plain", "text/tab-separated-values", "application/zip", "application/octet-stream"
                    });
                } else {
                    // Open Samsung Gallery directly instead of Android's system photo picker.
                    intent = new Intent(Intent.ACTION_PICK);
                    intent.setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*");
                    intent.setPackage("com.sec.android.gallery3d");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(intent, IMAGE_PICKER_REQUEST);
                    return true;
                } catch (Exception e) {
                    if (!dataFile) {
                        try {
                            Intent galleryFallback = new Intent(Intent.ACTION_PICK);
                            galleryFallback.setDataAndType(
                                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                                    "image/*");
                            galleryFallback.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                            startActivityForResult(galleryFallback, IMAGE_PICKER_REQUEST);
                            return true;
                        } catch (Exception ignored) {
                            // The WebView callback is cancelled below when no gallery is available.
                        }
                    }
                    imageFileCallback.onReceiveValue(null);
                    imageFileCallback = null;
                    return true;
                }
            }
        });

        webView.addJavascriptInterface(new AccountBridge(), "AndroidNovelAI");
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        root.requestApplyInsets();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            api33BackCallback = Api33Back.register(this, this::handleBackPressed);
        }
        webView.loadUrl("file:///android_asset/v01139.html");
        receiveSharedImage(getIntent());
    }


    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != IMAGE_PICKER_REQUEST || imageFileCallback == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clipData = data.getClipData();
            if (clipData != null && clipData.getItemCount() > 0) {
                int count = Math.min(clipData.getItemCount(), 60);
                result = new Uri[count];
                for (int index = 0; index < count; index++) {
                    result[index] = clipData.getItemAt(index).getUri();
                }
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        imageFileCallback.onReceiveValue(result);
        imageFileCallback = null;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions,
                                           int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != NOTIFICATION_PERMISSION_REQUEST) return;
        boolean granted = grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        if (webView != null) {
            webView.evaluateJavascript(
                    "window.NAIAutoUI&&window.NAIAutoUI.onNotificationPermissionResult("+
                            (granted ? "true" : "false") + ")", null);
        }
    }

    @Override
    protected void onPause() {
        lastBackPressedAt = 0L;
        if (webView != null) {
            webView.evaluateJavascript(
                    "window.NAIDraft&&window.NAIDraft.flush()", null);
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.post(this::notifyBackgroundExecutionStatus);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        receiveSharedImage(intent);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBackPressed();
    }

    @Override
    protected void onDestroy() {
        stopAutoGenerationForeground();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && api33BackCallback != null) {
            Api33Back.unregister(this, api33BackCallback);
            api33BackCallback = null;
        }
        incomingSerial++;
        if (incomingExecutor != null) incomingExecutor.shutdownNow();
        if (executor != null) executor.shutdownNow();
        if (autoGenerationReceiver != null) {
            try {
                unregisterReceiver(autoGenerationReceiver);
            } catch (IllegalArgumentException ignored) {}
            autoGenerationReceiver = null;
        }
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidNovelAI");
            webView.destroy();
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void receiveSharedImage(Intent intent) {
        if (intent == null) return;
        final boolean multiple = Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction());
        if (!multiple && !Intent.ACTION_SEND.equals(intent.getAction())) return;
        final java.util.ArrayList<Uri> sources = new java.util.ArrayList<>();
        try {
            if (multiple) {
                java.util.ArrayList<Uri> streams = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (streams != null) sources.addAll(streams);
            } else {
                Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (stream != null) sources.add(stream);
            }
            if (sources.isEmpty() && intent.getClipData() != null) {
                for (int i = 0; i < intent.getClipData().getItemCount(); i++)
                    sources.add(intent.getClipData().getItemAt(i).getUri());
            }
            if (sources.isEmpty() || sources.size() > 200 || (!multiple && sources.size() != 1))
                throw new IllegalArgumentException("한 세트에는 1~200장의 이미지를 보낼 수 있습니다.");
            for (Uri uri : sources) if (uri == null || !"content".equals(uri.getScheme()))
                throw new IllegalArgumentException("공유된 이미지 파일을 읽을 수 없습니다.");
        } catch (RuntimeException error) {
            Toast.makeText(this, error.getMessage() == null ? "공유된 이미지를 읽을 수 없습니다." : error.getMessage(), Toast.LENGTH_LONG).show();
            return;
        }
        final boolean set = sources.size() > 1;
        final String title = intent.getStringExtra(Intent.EXTRA_TITLE);
        final int serial = ++incomingSerial;
        pendingSharedImage = null;
        intent.removeExtra(Intent.EXTRA_STREAM);
        intent.setClipData(null);
        intent.setAction(null);
        if (importPageReady && webView != null)
            webView.evaluateJavascript("window.NAISharedImage&&window.NAISharedImage.cancel()", null);
        if (set) Toast.makeText(this, sources.size() + "장 프롬프트 세트 불러오는 중…", Toast.LENGTH_SHORT).show();
        incomingExecutor.execute(() -> {
            final java.util.ArrayList<File> received = new java.util.ArrayList<>();
            try {
                if (incomingFiles == null) throw new java.io.IOException("이미지 전달 위치를 만들지 못했습니다.");
                JSONArray images = new JSONArray();
                for (int index = 0; index < sources.size(); index++) {
                    if (serial != incomingSerial || Thread.currentThread().isInterrupted())
                        throw new java.io.IOException("새 이미지 요청으로 교체되었습니다.");
                    File file = incomingFiles.copy(getContentResolver().openInputStream(sources.get(index)), "png");
                    received.add(file);
                    android.graphics.BitmapFactory.Options bounds = new android.graphics.BitmapFactory.Options();
                    bounds.inJustDecodeBounds = true;
                    android.graphics.BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
                    if (bounds.outWidth <= 0 || bounds.outHeight <= 0)
                        throw new java.io.IOException((index + 1) + "번 이미지를 읽을 수 없습니다.");
                    String mime = bounds.outMimeType == null ? "image/png" : bounds.outMimeType;
                    String extension = "image/jpeg".equals(mime) ? "jpg" : "image/webp".equals(mime) ? "webp"
                            : "image/gif".equals(mime) ? "gif" : "image/bmp".equals(mime) ? "bmp" : "png";
                    JSONObject image = new JSONObject();
                    image.put("token", file.getName());
                    image.put("name", "Arca-" + (index + 1) + "-" + file.getName().substring(0, 8) + "." + extension);
                    image.put("mime", mime);
                    image.put("size", file.length());
                    images.put(image);
                }
                final JSONObject data;
                if (set) {
                    data = new JSONObject();data.put("images", images);
                    data.put("title", title == null ? "Arca 프롬프트 세트" : title.substring(0, Math.min(100, title.length())));
                } else data = images.getJSONObject(0);
                runOnUiThread(() -> {
                    if (serial != incomingSerial || isFinishing() || isDestroyed()) {
                        for (File file : received) file.delete();return;
                    }
                    pendingSharedImage = data;deliverSharedImage();
                });
            } catch (Exception error) {
                for (File file : received) file.delete();
                runOnUiThread(() -> {
                    if (serial == incomingSerial && !isFinishing() && !isDestroyed())
                        Toast.makeText(this, "이미지 불러오기 실패 · " + error.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void deliverSharedImage() {
        if (!importPageReady || pendingSharedImage == null || webView == null) return;
        JSONObject data = pendingSharedImage;pendingSharedImage = null;
        String method = data.has("images") ? "openSet" : "open";
        webView.evaluateJavascript("window.NAISharedImage&&window.NAISharedImage." + method + "(" + data.toString() + ")", null);
    }

    private void registerAutoGenerationReceiver() {
        autoGenerationReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (webView == null || intent == null) return;
                String action = intent.getAction();
                if (AutoGenerationService.ACTION_STOP_REQUESTED.equals(action)) {
                    webView.evaluateJavascript(
                            "window.NAIAutoUI&&window.NAIAutoUI.stopFromNotification()", null);
                } else if (AutoGenerationService.ACTION_NEXT_DUE.equals(action)) {
                    webView.evaluateJavascript(
                            "window.NAIAutoUI&&window.NAIAutoUI.nextFromNativeTimer()", null);
                }
            }
        };
        IntentFilter filter = new IntentFilter(AutoGenerationService.ACTION_STOP_REQUESTED);
        filter.addAction(AutoGenerationService.ACTION_NEXT_DUE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(autoGenerationReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(autoGenerationReceiver, filter);
        }
    }

    private void handleBackPressed() {
        if (webView == null) {
            handleExitBackPress();
            return;
        }
        webView.evaluateJavascript(
                "(window.NAIApp&&window.NAIApp.handleSystemBack)" +
                        "?window.NAIApp.handleSystemBack():false",
                result -> {
                    if ("true".equals(result)) {
                        lastBackPressedAt = 0L;
                    } else {
                        handleExitBackPress();
                    }
                });
    }

    private void handleExitBackPress() {
        long now = SystemClock.elapsedRealtime();
        if (lastBackPressedAt != 0L && now - lastBackPressedAt <= BACK_EXIT_WINDOW_MS) {
            lastBackPressedAt = 0L;
            flushDraftAndExit();
            return;
        }
        lastBackPressedAt = now;
        Toast.makeText(this, "한 번 더 누르면 앱이 종료됩니다.", Toast.LENGTH_SHORT).show();
    }

    private void flushDraftAndExit() {
        if (exitRequested) return;
        exitRequested = true;
        if (webView == null) {
            completeAppExit();
            return;
        }
        webView.evaluateJavascript(
                "window.NAIDraft&&window.NAIDraft.flush()",
                result -> completeAppExit());
        webView.postDelayed(this::completeAppExit, 400L);
    }

    private void completeAppExit() {
        if (!exitRequested) return;
        exitRequested = false;
        stopAutoGenerationForeground();
        finishAndRemoveTask();
    }

    private boolean isBackgroundExecutionAllowedNative() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager powerManager = (PowerManager) getSystemService(POWER_SERVICE);
        return powerManager != null &&
                powerManager.isIgnoringBatteryOptimizations(getPackageName());
    }

    private void notifyBackgroundExecutionStatus() {
        if (webView == null) return;
        String allowed = isBackgroundExecutionAllowedNative() ? "true" : "false";
        webView.evaluateJavascript(
                "window.NAIApp&&window.NAIApp.onBackgroundPermissionStatus(" +
                        allowed + ")", null);
    }

    private void openBackgroundExecutionSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                || isBackgroundExecutionAllowedNative()) {
            notifyBackgroundExecutionStatus();
            return;
        }
        Uri packageUri = Uri.parse("package:" + getPackageName());
        try {
            startActivity(new Intent(
                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    packageUri));
        } catch (Exception directRequestError) {
            try {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception settingsListError) {
                try {
                    startActivity(new Intent(
                            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            packageUri));
                } catch (Exception ignored) {
                    Toast.makeText(this, "백그라운드 설정 화면을 열 수 없습니다.",
                            Toast.LENGTH_SHORT).show();
                }
            }
        }
    }

    private boolean hasNotificationPermissionNative() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void requestNotificationPermissionNative() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || hasNotificationPermissionNative()) {
            if (webView != null) {
                webView.evaluateJavascript(
                        "window.NAIAutoUI&&window.NAIAutoUI.onNotificationPermissionResult(true)",
                        null);
            }
            return;
        }
        requestPermissions(
                new String[]{Manifest.permission.POST_NOTIFICATIONS},
                NOTIFICATION_PERMISSION_REQUEST);
    }

    private void startAutoGenerationForeground(int completed, int target,
                                               boolean infinite, String status) {
        Intent intent = AutoGenerationService.command(
                this, AutoGenerationService.ACTION_START,
                completed, target, infinite, status);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(intent);
            } else {
                startService(intent);
            }
        } catch (RuntimeException error) {
            Toast.makeText(this, "자동생성 알림을 시작하지 못했습니다.",
                    Toast.LENGTH_SHORT).show();
            if (webView != null) {
                webView.evaluateJavascript(
                        "window.NAIAutoUI&&window.NAIAutoUI.stopFromNativeError()", null);
            }
        }
    }

    private void updateAutoGenerationForeground(int completed, int target,
                                                boolean infinite, String status) {
        try {
            startService(AutoGenerationService.command(
                    this, AutoGenerationService.ACTION_UPDATE,
                    completed, target, infinite, status));
        } catch (RuntimeException ignored) {}
    }

    private void stopAutoGenerationForeground() {
        stopService(new Intent(this, AutoGenerationService.class));
    }

    private void completeAutoGenerationForeground(int completed, int target, String status) {
        try {
            startService(AutoGenerationService.command(
                    this, AutoGenerationService.ACTION_COMPLETE,
                    completed, target, false, status));
        } catch (RuntimeException ignored) {}
    }

    private boolean scheduleAutoGenerationNext(long delayMs) {
        try {
            startService(AutoGenerationService.scheduleNext(this, delayMs));
            return true;
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    private void cancelAutoGenerationNext() {
        try {
            startService(AutoGenerationService.cancelNext(this));
        } catch (RuntimeException ignored) {}
    }

    private WebResourceResponse cachedImageResponse(Uri uri) {
        if (uri == null || !"https".equals(uri.getScheme())
                || !"nai-pocket.invalid".equals(uri.getHost())) return null;
        java.util.List<String> segments = uri.getPathSegments();
        if (segments.size() != 2) return null;
        GeneratedImageCache.CachedFile cached;
        if ("cache".equals(segments.get(0))) {
            cached = generatedImageCache.resolve(segments.get(1));
        } else if ("cache-thumb".equals(segments.get(0))) {
            cached = generatedImageCache.resolveThumbnail(segments.get(1));
        } else {
            return null;
        }
        if (cached == null) return null;
        try {
            return new WebResourceResponse(
                    cached.mimeType, null, new FileInputStream(cached.file));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static final class Api30Insets {
        static void enableEdgeToEdge(android.view.Window window) {
            window.setDecorFitsSystemWindows(false);
        }

        static int[] read(WindowInsets windowInsets) {
            android.graphics.Insets safe = windowInsets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            return new int[]{safe.left, safe.top, safe.right, safe.bottom};
        }
    }

    private static final class Api33Back {
        static Object register(Activity activity, Runnable callbackAction) {
            android.window.OnBackInvokedCallback callback = callbackAction::run;
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    callback);
            return callback;
        }

        static void unregister(Activity activity, Object callback) {
            activity.getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(
                    (android.window.OnBackInvokedCallback) callback);
        }
    }

    private final class AccountBridge {
        @JavascriptInterface
        public String sharedImageChunk(String token, long offset) {
            try { return Base64.encodeToString(incomingFiles.chunk(token, offset), Base64.NO_WRAP); }
            catch (Exception error) { return ""; }
        }

        @JavascriptInterface
        public void releaseSharedImage(String token) {
            if (incomingFiles != null) incomingFiles.remove(token);
        }

        private final SecureTokenStore tokenStore = new SecureTokenStore(MainActivity.this);
        private final NovelAIClient client = new NovelAIClient();

        @JavascriptInterface
        public boolean hasToken() {
            return tokenStore.hasToken();
        }

        @JavascriptInterface
        public String maskedToken() {
            try {
                String token = tokenStore.read();
                if (token == null || token.length() < 10) return token == null ? "" : "••••••••";
                return token.substring(0, 4) + "••••••••" + token.substring(token.length() - 4);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void saveAndRefresh(String token) {
            executor.execute(() -> {
                try {
                    String candidate = token == null ? "" : token.trim();
                    JSONObject data = client.fetchAccountSnapshot(candidate);
                    tokenStore.save(candidate);
                    callbackSuccess(data);
                } catch (Exception e) {
                    callbackError(e);
                }
            });
        }

        @JavascriptInterface
        public void generateImage(String requestJson) {
            executor.execute(() -> {
                try {
                    String token = tokenStore.read();
                    if (token == null || token.isEmpty()) {
                        throw new IllegalStateException("저장된 API 키가 없습니다.");
                    }
                    JSONObject request = new JSONObject(requestJson == null ? "{}" : requestJson);
                    NovelAIClient.GenerationResult result = client.generateImage(token, request);
                    callbackGenerationSuccess(result);
                    try {
                        callbackSuccess(client.fetchAccountSnapshot(token));
                    } catch (Exception ignored) {
                        // The generated image is still valid if the follow-up balance refresh fails.
                    }
                } catch (Exception e) {
                    callbackGenerationError(e);
                }
            });
        }

        @JavascriptInterface
        public void refreshAccount() {
            executor.execute(() -> {
                try {
                    String token = tokenStore.read();
                    if (token == null || token.isEmpty()) {
                        throw new IllegalStateException("저장된 API 토큰이 없습니다.");
                    }
                    JSONObject data = client.fetchAccountSnapshot(token);
                    callbackSuccess(data);
                } catch (Exception e) {
                    callbackError(e);
                }
            });
        }

        @JavascriptInterface
        public void clearToken() {
            tokenStore.clear();
            runOnUiThread(() -> webView.evaluateJavascript(
                    "window.NAIApp&&window.NAIApp.onTokenCleared()", null));
        }

        @JavascriptInterface
        public String loadDraft() {
            return getSharedPreferences(DRAFT_PREFS, MODE_PRIVATE)
                    .getString(DRAFT_JSON, "");
        }

        @JavascriptInterface
        public String loadFrequentWords() {
            return getSharedPreferences("nai_frequent_words", MODE_PRIVATE).getString(DRAFT_JSON, "");
        }

        @JavascriptInterface
        public boolean saveFrequentWords(String wordsJson) {
            if (wordsJson == null || wordsJson.length() > 2 * 1024 * 1024) return false;
            try {
                JSONObject value = new JSONObject(wordsJson);
                if (value.optInt("version") != 1 || value.getJSONArray("main").length() > 300
                        || value.getJSONArray("characters").length() > 300) return false;
                return getSharedPreferences("nai_frequent_words", MODE_PRIVATE).edit()
                        .putString(DRAFT_JSON, wordsJson).commit();
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public String loadRandomPreferences() {
            return getSharedPreferences(RANDOM_PREFS, MODE_PRIVATE)
                    .getString(DRAFT_JSON, "");
        }

        @JavascriptInterface
        public String loadSeedPreferences() {
            return getSharedPreferences("nai_seed_preferences", MODE_PRIVATE)
                    .getString(DRAFT_JSON, "");
        }

        @JavascriptInterface
        public boolean saveSeedPreferences(String preferencesJson) {
            if (preferencesJson == null || preferencesJson.length() > 512) return false;
            try {
                JSONObject value = new JSONObject(preferencesJson);
                if (value.optInt("version", 0) != 1) return false;
                if (!value.isNull("value")) NovelAIClient.parseSeed(value.get("value"));
                if (value.optBoolean("fixed", false) && value.isNull("value")) return false;
                return getSharedPreferences("nai_seed_preferences", MODE_PRIVATE).edit()
                        .putString(DRAFT_JSON, preferencesJson).commit();
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean saveRandomPreferences(String preferencesJson) {
            if (preferencesJson == null || preferencesJson.isEmpty()
                    || preferencesJson.length() > MAX_RANDOM_PREFS_LENGTH) return false;
            try {
                JSONObject preferences = new JSONObject(preferencesJson);
                if (preferences.optInt("version") != 1
                        || preferences.optJSONArray("characters") == null
                        || preferences.getJSONArray("characters").length() > 32) return false;
                // Separate from the image-session/draft state. Commit each user change
                // before returning to JavaScript; task removal needs no exit callback.
                return getSharedPreferences(RANDOM_PREFS, MODE_PRIVATE)
                        .edit().putString(DRAFT_JSON, preferencesJson).commit();
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean saveDraft(String draftJson) {
            if (draftJson == null || draftJson.isEmpty()
                    || draftJson.length() > MAX_DRAFT_LENGTH) return false;
            try {
                new JSONObject(draftJson);
                return getSharedPreferences(DRAFT_PREFS, MODE_PRIVATE)
                        .edit()
                        .putString(DRAFT_JSON, draftJson)
                        .commit();
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public String listArchivedImages(int page, int pageSize) {
            int safePageSize = Math.max(1, Math.min(pageSize, 24));
            int total = generatedImageCache.countEntries();
            int maxPage = Math.max(0, (total - 1) / safePageSize);
            int safePage = Math.max(0, Math.min(page, maxPage));
            JSONArray items = new JSONArray();
            for (GeneratedImageCache.CachedEntry entry : generatedImageCache.listEntries(
                    safePage * safePageSize, safePageSize)) {
                JSONObject item = new JSONObject();
                try {
                    item.put("cacheId", entry.id);
                    item.put("mimeType", entry.mimeType);
                    item.put("modifiedAt", entry.modifiedAt);
                    if (entry.metadataJson != null && !entry.metadataJson.isEmpty()) {
                        JSONObject saved = new JSONObject(entry.metadataJson);
                        item.put("fileName", saved.optString("fileName", ""));
                        JSONObject metadata = saved.optJSONObject("meta");
                        if (metadata != null) item.put("meta", metadata);
                    }
                    items.put(item);
                } catch (Exception ignored) {}
            }
            JSONObject result = new JSONObject();
            try {
                result.put("total", total);
                result.put("max", GeneratedImageCache.MAX_ENTRIES);
                result.put("page", safePage);
                result.put("pageSize", safePageSize);
                result.put("items", items);
            } catch (Exception ignored) {}
            return result.toString();
        }

        @JavascriptInterface
        public void updateArchivedImageMetadata(String cacheId, String metadataJson) {
            if (metadataJson == null || metadataJson.isEmpty()) return;
            try {
                new JSONObject(metadataJson);
                generatedImageCache.saveMetadata(cacheId, metadataJson);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String inflateMetadataText(String encoded, boolean utf8) {
            if (encoded == null || encoded.isEmpty()) return "";
            try {
                byte[] compressed = Base64.decode(encoded, Base64.DEFAULT);
                try (InflaterInputStream input = new InflaterInputStream(
                        new ByteArrayInputStream(compressed));
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    byte[] block = new byte[8192];
                    int total = 0;
                    int read;
                    while ((read = input.read(block)) != -1) {
                        total += read;
                        if (total > MAX_METADATA_TEXT_BYTES) return "";
                        output.write(block, 0, read);
                    }
                    return new String(
                            output.toByteArray(),
                            utf8 ? StandardCharsets.UTF_8 : StandardCharsets.ISO_8859_1);
                }
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public String gunzipMetadataText(String encoded) {
            if (encoded == null || encoded.isEmpty()) return "";
            try {
                byte[] compressed = Base64.decode(encoded, Base64.DEFAULT);
                try (GZIPInputStream input = new GZIPInputStream(
                        new ByteArrayInputStream(compressed));
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    byte[] block = new byte[8192];
                    int total = 0;
                    int read;
                    while ((read = input.read(block)) != -1) {
                        total += read;
                        if (total > MAX_METADATA_TEXT_BYTES) return "";
                        output.write(block, 0, read);
                    }
                    return new String(output.toByteArray(), StandardCharsets.UTF_8);
                }
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public String inflateRawText(String encoded) {
            if (encoded == null || encoded.isEmpty()) return "";
            try {
                byte[] compressed = Base64.decode(encoded, Base64.DEFAULT);
                java.util.zip.Inflater inflater = new java.util.zip.Inflater(true);
                try (InflaterInputStream input = new InflaterInputStream(
                        new ByteArrayInputStream(compressed), inflater);
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    byte[] block = new byte[8192];
                    int total = 0, read;
                    while ((read = input.read(block)) != -1) {
                        total += read;
                        if (total > MAX_METADATA_TEXT_BYTES) return "";
                        output.write(block, 0, read);
                    }
                    return new String(output.toByteArray(), StandardCharsets.UTF_8);
                }
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public String loadRandomAsset(String fileName) {
            if (fileName == null || !fileName.matches("characters(?:2)?\\.tsv|outfit(?:-coordinates-2026)?\\.txt|location(?:-dates-scenery)?\\.txt|emotion\\.txt|action\\.txt|composition\\.txt|weather\\.txt")) return "";
            try (java.io.InputStream input = getAssets().open("random/" + fileName);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] block = new byte[8192];
                int total = 0, read;
                while ((read = input.read(block)) != -1) {
                    total += read;
                    if (total > MAX_METADATA_TEXT_BYTES) return "";
                    output.write(block, 0, read);
                }
                return new String(output.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean isBackgroundExecutionAllowed() {
            return isBackgroundExecutionAllowedNative();
        }

        @JavascriptInterface
        public boolean shouldShowBackgroundSetup() {
            return !isBackgroundExecutionAllowedNative() &&
                    !getSharedPreferences(BACKGROUND_PREFS, MODE_PRIVATE)
                            .getBoolean(BACKGROUND_PROMPT_SHOWN, false);
        }

        @JavascriptInterface
        public void dismissBackgroundSetup() {
            getSharedPreferences(BACKGROUND_PREFS, MODE_PRIVATE)
                    .edit()
                    .putBoolean(BACKGROUND_PROMPT_SHOWN, true)
                    .apply();
        }

        @JavascriptInterface
        public void requestBackgroundExecution() {
            dismissBackgroundSetup();
            runOnUiThread(MainActivity.this::openBackgroundExecutionSettings);
        }

        @JavascriptInterface
        public boolean prepareAutoGenerationNotification() {
            if (hasNotificationPermissionNative()) return true;
            runOnUiThread(MainActivity.this::requestNotificationPermissionNative);
            return false;
        }

        @JavascriptInterface
        public void startAutoGenerationForeground(int completed, int target,
                                                  boolean infinite, String status) {
            runOnUiThread(() -> MainActivity.this.startAutoGenerationForeground(
                    completed, target, infinite, status));
        }

        @JavascriptInterface
        public void updateAutoGenerationForeground(int completed, int target,
                                                   boolean infinite, String status) {
            runOnUiThread(() -> MainActivity.this.updateAutoGenerationForeground(
                    completed, target, infinite, status));
        }

        @JavascriptInterface
        public void stopAutoGenerationForeground() {
            runOnUiThread(MainActivity.this::stopAutoGenerationForeground);
        }

        @JavascriptInterface
        public void completeAutoGenerationForeground(int completed, int target,
                                                     String status) {
            runOnUiThread(() -> MainActivity.this.completeAutoGenerationForeground(
                    completed, target, status));
        }

        @JavascriptInterface
        public boolean scheduleAutoGenerationNext(long delayMs) {
            return MainActivity.this.scheduleAutoGenerationNext(delayMs);
        }

        @JavascriptInterface
        public void cancelAutoGenerationNext() {
            MainActivity.this.cancelAutoGenerationNext();
        }

        @JavascriptInterface
        public void saveImage(String dataUrl, String requestedName) {
            executor.execute(() -> {
                try {
                    SavedImage saved = writeImageToGallery(dataUrl);
                    String name = JSONObject.quote(saved.displayName);
                    runOnUiThread(() -> webView.evaluateJavascript(
                            "window.NAIApp&&window.NAIApp.onImageSaved(" + name + ")", null));
                } catch (Exception e) {
                    String message = JSONObject.quote(e.getMessage() == null ? "이미지 저장 오류" : e.getMessage());
                    runOnUiThread(() -> webView.evaluateJavascript(
                            "window.NAIApp&&window.NAIApp.onImageSaveError(" + message + ")", null));
                }
            });
        }

        @JavascriptInterface
        public void saveCachedImage(String cacheId, String requestedName) {
            executor.execute(() -> {
                try {
                    SavedImage saved = writeCachedImageToGallery(cacheId);
                    String quotedCacheId = JSONObject.quote(cacheId == null ? "" : cacheId);
                    String name = JSONObject.quote(saved.displayName);
                    runOnUiThread(() -> webView.evaluateJavascript(
                            "window.NAIApp&&(window.NAIApp.onCachedImageSaved" +
                                    "?window.NAIApp.onCachedImageSaved(" + quotedCacheId + "," + name + ")" +
                                    ":window.NAIApp.onImageSaved(" + name + "))", null));
                } catch (Exception e) {
                    String quotedCacheId = JSONObject.quote(cacheId == null ? "" : cacheId);
                    String message = JSONObject.quote(
                            e.getMessage() == null ? "이미지 저장 오류" : e.getMessage());
                    runOnUiThread(() -> webView.evaluateJavascript(
                            "window.NAIApp&&(window.NAIApp.onCachedImageSaveError" +
                                    "?window.NAIApp.onCachedImageSaveError(" + quotedCacheId + "," + message + ")" +
                                    ":window.NAIApp.onImageSaveError(" + message + "))", null));
                }
            });
        }

        @JavascriptInterface
        public void saveCachedImageAs(String cacheId, String requestedName) {
            executor.execute(() -> {
                try {
                    SavedImage saved = writeCachedImageToGallery(cacheId, requestedName);
                    String quotedCacheId = JSONObject.quote(cacheId == null ? "" : cacheId);
                    String name = JSONObject.quote(saved.displayName);
                    runOnUiThread(() -> webView.evaluateJavascript(
                            "window.NAIApp&&(window.NAIApp.onCachedImageSaved" +
                                    "?window.NAIApp.onCachedImageSaved(" + quotedCacheId + "," + name + ")" +
                                    ":window.NAIApp.onImageSaved(" + name + "))", null));
                } catch (Exception e) {
                    String quotedCacheId = JSONObject.quote(cacheId == null ? "" : cacheId);
                    String message = JSONObject.quote(
                            e.getMessage() == null ? "이미지 저장 오류" : e.getMessage());
                    runOnUiThread(() -> webView.evaluateJavascript(
                            "window.NAIApp&&(window.NAIApp.onCachedImageSaveError" +
                                    "?window.NAIApp.onCachedImageSaveError(" + quotedCacheId + "," + message + ")" +
                                    ":window.NAIApp.onImageSaveError(" + message + "))", null));
                }
            });
        }

        @JavascriptInterface
        public void deleteCachedImage(String cacheId) {
            executor.execute(() -> generatedImageCache.delete(cacheId));
        }

        private SavedImage writeImageToGallery(String dataUrl) throws Exception {
            if (dataUrl == null || !dataUrl.startsWith("data:image/")) {
                throw new IllegalArgumentException("저장할 이미지 데이터가 없습니다.");
            }
            int comma = dataUrl.indexOf(',');
            if (comma < 0 || !dataUrl.substring(0, comma).contains(";base64")) {
                throw new IllegalArgumentException("지원하지 않는 이미지 형식입니다.");
            }

            String header = dataUrl.substring(5, comma).toLowerCase(Locale.ROOT);
            String mime = header.substring(0, header.indexOf(';'));
            String ext = mime.contains("jpeg") ? ".jpg" : mime.contains("webp") ? ".webp" : ".png";
            byte[] bytes = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT);
            if (bytes.length == 0) throw new IllegalArgumentException("빈 이미지입니다.");

            MonthlyImageName imageName = nextMonthlyImageName(ext);
            String displayName = imageName.displayName;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, displayName);
                values.put(MediaStore.Images.Media.MIME_TYPE, mime);
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/NAI Pocket");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IllegalStateException("갤러리 저장 위치를 만들 수 없습니다.");
                boolean ok = false;
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) throw new IllegalStateException("이미지 파일을 열 수 없습니다.");
                    out.write(bytes);
                    out.flush();
                    ok = true;
                } finally {
                    if (!ok) getContentResolver().delete(uri, null, null);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(uri, values, null, null);
                commitMonthlyImageName(imageName);
                return new SavedImage(displayName);
            }

            File base = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
            if (base == null) throw new IllegalStateException("저장 폴더를 사용할 수 없습니다.");
            File dir = new File(base, "NAI Pocket");
            if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("저장 폴더를 만들 수 없습니다.");
            File file = new File(dir, displayName);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(bytes);
            }
            commitMonthlyImageName(imageName);
            return new SavedImage(displayName);
        }

        private SavedImage writeCachedImageToGallery(String cacheId) throws Exception {
            return writeCachedImageToGallery(cacheId, null);
        }

        private SavedImage writeCachedImageToGallery(String cacheId, String requestedName) throws Exception {
            GeneratedImageCache.CachedFile cached = generatedImageCache.resolve(cacheId);
            if (cached == null) throw new IllegalArgumentException("원본 임시 이미지를 찾을 수 없습니다.");
            String extension = cached.mimeType.contains("jpeg") ? ".jpg"
                    : cached.mimeType.contains("webp") ? ".webp" : ".png";
            String preferredName = safeRequestedImageName(requestedName, extension);
            MonthlyImageName imageName = preferredName == null
                    ? nextMonthlyImageName(extension) : null;
            String displayName = preferredName == null ? imageName.displayName : preferredName;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, displayName);
                values.put(MediaStore.Images.Media.MIME_TYPE, cached.mimeType);
                values.put(MediaStore.Images.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_PICTURES + "/NAI Pocket");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = getContentResolver().insert(
                        MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IllegalStateException("갤러리 저장 위치를 만들 수 없습니다.");
                boolean ok = false;
                try (InputStream input = new FileInputStream(cached.file);
                     OutputStream output = getContentResolver().openOutputStream(uri)) {
                    if (output == null) throw new IllegalStateException("이미지 파일을 열 수 없습니다.");
                    copy(input, output);
                    output.flush();
                    ok = true;
                } finally {
                    if (!ok) getContentResolver().delete(uri, null, null);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(uri, values, null, null);
            } else {
                File base = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                if (base == null) throw new IllegalStateException("저장 폴더를 사용할 수 없습니다.");
                File dir = new File(base, "NAI Pocket");
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new IllegalStateException("저장 폴더를 만들 수 없습니다.");
                }
                try (InputStream input = new FileInputStream(cached.file);
                     OutputStream output = new FileOutputStream(new File(dir, displayName))) {
                    copy(input, output);
                }
            }
            if (imageName != null) commitMonthlyImageName(imageName);
            return new SavedImage(displayName);
        }

        private String safeRequestedImageName(String requestedName, String extension) {
            if (requestedName == null || requestedName.trim().isEmpty()) return null;
            String value = new File(requestedName).getName()
                    .replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_")
                    .replaceAll("(?i)\\.(png|jpe?g|webp)$", "")
                    .trim();
            while (value.startsWith(".")) value = value.substring(1).trim();
            if (value.isEmpty()) return null;
            if (value.length() > 90) value = value.substring(0, 90).trim();
            return value + extension;
        }

        private void copy(InputStream input, OutputStream output) throws Exception {
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
        }

        private MonthlyImageName nextMonthlyImageName(String extension) {
            String month = new SimpleDateFormat("yyMM", Locale.US).format(new Date());
            SharedPreferences preferences = getSharedPreferences(
                    IMAGE_SEQUENCE_PREFS, MODE_PRIVATE);
            String savedMonth = preferences.getString(IMAGE_SEQUENCE_MONTH, "");
            int nextCount = month.equals(savedMonth)
                    ? preferences.getInt(IMAGE_SEQUENCE_COUNT, 0) + 1
                    : 1;
            return new MonthlyImageName(month, nextCount,
                    month + "_" + nextCount + extension);
        }

        private void commitMonthlyImageName(MonthlyImageName imageName) {
            getSharedPreferences(IMAGE_SEQUENCE_PREFS, MODE_PRIVATE)
                    .edit()
                    .putString(IMAGE_SEQUENCE_MONTH, imageName.month)
                    .putInt(IMAGE_SEQUENCE_COUNT, imageName.count)
                    .commit();
        }

        private final class MonthlyImageName {
            final String month;
            final int count;
            final String displayName;

            MonthlyImageName(String month, int count, String displayName) {
                this.month = month;
                this.count = count;
                this.displayName = displayName;
            }
        }

        private final class SavedImage {
            final String displayName;
            SavedImage(String displayName) { this.displayName = displayName; }
        }

        private void callbackSuccess(JSONObject data) {
            String payload = JSONObject.quote(data.toString());
            runOnUiThread(() -> webView.evaluateJavascript(
                    "window.NAIApp&&window.NAIApp.onAccountData(" + payload + ")", null));
        }

        private void callbackError(Exception e) {
            int code = e instanceof NovelAIClient.ApiException
                    ? ((NovelAIClient.ApiException) e).statusCode : 0;
            JSONObject error = new JSONObject();
            try {
                error.put("status", code);
                error.put("message", e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
            } catch (Exception ignored) {}
            String payload = JSONObject.quote(error.toString());
            runOnUiThread(() -> webView.evaluateJavascript(
                    "window.NAIApp&&window.NAIApp.onAccountError(" + payload + ")", null));
        }

        private void callbackGenerationSuccess(NovelAIClient.GenerationResult result) {
            JSONObject response = new JSONObject();
            try {
                GeneratedImageCache.Entry cached = generatedImageCache.store(
                        result.imageBytes, result.mimeType);
                response.put("cacheId", cached.id);
                response.put("thumbnailDataUrl", cached.thumbnailDataUrl);
                response.put("fileName", result.fileName);
                response.put("seed", result.seed);
                response.put("model", result.model);
            } catch (Exception e) {
                callbackGenerationError(e);
                return;
            }
            String payload = JSONObject.quote(response.toString());
            runOnUiThread(() -> webView.evaluateJavascript(
                    "window.NAIApp&&window.NAIApp.onGenerationSuccess(" + payload + ")", null));
        }

        private void callbackGenerationError(Exception e) {
            int code = e instanceof NovelAIClient.ApiException
                    ? ((NovelAIClient.ApiException) e).statusCode : 0;
            JSONObject error = new JSONObject();
            try {
                error.put("status", code);
                error.put("message", e.getMessage() == null ? "이미지 생성 오류" : e.getMessage());
            } catch (Exception ignored) {}
            String payload = JSONObject.quote(error.toString());
            runOnUiThread(() -> webView.evaluateJavascript(
                    "window.NAIApp&&window.NAIApp.onGenerationError(" + payload + ")", null));
        }
    }
}
