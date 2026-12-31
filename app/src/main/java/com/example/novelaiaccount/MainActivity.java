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
import android.os.ParcelFileDescriptor;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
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

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Android shell around the WebView UI. Application logic lives in the Rust
 * core (see {@link NativeCore}); this class only wires Android framework
 * pieces — WebView, intents, permissions, MediaStore, notifications.
 */
public class MainActivity extends Activity {
    private static final int IMAGE_PICKER_REQUEST = 7001;
    private static final int NOTIFICATION_PERMISSION_REQUEST = 7002;
    private static final long BACK_EXIT_WINDOW_MS = 2_000L;
    private static final String BACKGROUND_PREFS = "nai_background_setup";
    private static final String BACKGROUND_PROMPT_SHOWN = "prompt_shown";
    private static final int MAX_ASSET_BYTES = 8 * 1024 * 1024;
    private WebView webView;
    private ValueCallback<Uri[]> imageFileCallback;
    private long lastBackPressedAt;
    private Object api33BackCallback;
    private BroadcastReceiver autoGenerationReceiver;
    private boolean exitRequested;
    private boolean importPageReady;
    private String pendingStoryboard;
    private int storyboardTicket;
    private String pendingSharedImage;
    private boolean pendingSharedSet;
    private SecureTokenStore tokenStore;
    private AppUpdater updater;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tokenStore = new SecureTokenStore(this);
        NativeCore.init(new Platform(), getFilesDir().getAbsolutePath(), getCacheDir().getAbsolutePath());
        LegacyPreferences.migrate(this);
        updater = new AppUpdater(this);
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
                    deliverStoryboard();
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
                boolean multiple = params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                String[] accepts = params == null ? null : params.getAcceptTypes();
                boolean dataFile = false;
                if (accepts != null) {
                    for (String accept : accepts) {
                        String value = accept == null ? "" : accept.toLowerCase(Locale.ROOT);
                        if (value.contains("text") || value.contains("zip") || value.contains("tsv")
                                || value.contains("json")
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
                            "text/plain", "text/tab-separated-values", "application/zip", "application/json",
                            "application/octet-stream"
                    });
                } else {
                    // Open Samsung Gallery directly instead of Android's system photo picker.
                    intent = new Intent(Intent.ACTION_PICK);
                    intent.setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*");
                    intent.setPackage("com.sec.android.gallery3d");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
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
                            galleryFallback.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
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
        if (updater != null) updater.onResume();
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
        if (updater != null) updater.release();
        NativeCore.detach();
        if (autoGenerationReceiver != null) {
            try {
                unregisterReceiver(autoGenerationReceiver);
            } catch (IllegalArgumentException ignored) {}
            autoGenerationReceiver = null;
        }
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidNovelAI");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void deliverStoryboard() {
        if (!importPageReady || webView == null || pendingStoryboard == null) return;
        String quoted = org.json.JSONObject.quote(pendingStoryboard);
        pendingStoryboard = null;
        webView.evaluateJavascript("window.NAIPromptSet.importStoryboard(" + quoted + ")", null);
    }

    // Resolve one entire plan on the import thread. No network or prompt
    // text is involved in this lookup. Older senders need no coordinates.
    private String withDirectionPositions(String raw) throws org.json.JSONException {
        org.json.JSONArray rows = new org.json.JSONArray(raw);
        org.json.JSONObject first = rows.optJSONObject(0);
        String id = first == null ? "" : first.optString("plan_id");
        if (!id.matches("[0-9]{10,18}-[a-f0-9]{24}")) return raw;
        String authority = "io.github.stockyandere.mvtool.positions";
        android.content.pm.ProviderInfo provider = getPackageManager().resolveContentProvider(authority, 0);
        if (provider == null || !"io.github.stockyandere.mvtool".equals(provider.packageName)) return raw;
        Uri lookup = new Uri.Builder().scheme("content").authority(authority).appendPath(id).build();
        java.util.Map<String, org.json.JSONObject> positions = new java.util.HashMap<>();
        try (android.database.Cursor cursor = getContentResolver().query(lookup, null, null, null, null)) {
            if (cursor == null) throw new IllegalStateException();
            while (cursor.moveToNext()) positions.put(cursor.getString(0), new org.json.JSONObject(cursor.getString(1)));
        } catch (RuntimeException | org.json.JSONException unavailable) {
            runOnUiThread(() -> Toast.makeText(this, "MVTool 연출을 확인할 수 없어 Pocket의 기본 위치를 사용해요.", Toast.LENGTH_LONG).show());
            return raw;
        }
        if (positions.isEmpty()) return raw;
        for (int i = 0; i < rows.length(); i++) {
            org.json.JSONObject row = rows.getJSONObject(i);
            org.json.JSONObject slots = positions.get(row.optString("frame_id"));
            if (slots != null && id.equals(row.optString("plan_id"))) row.put("character_positions", slots);
        }
        return rows.toString();
    }

    private void readStoryboard(Intent intent) {
        Uri uri = intent.getData();
        intent.setAction(null);
        if (uri == null || !"content".equals(uri.getScheme()) ||
                !"com.stockyandere.mvstoryboard.transfer".equals(uri.getAuthority())) return;
        final int ticket = ++storyboardTicket;
        pendingStoryboard = null;
        new Thread(() -> {
            try (java.io.InputStream in = getContentResolver().openInputStream(uri);
                 java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream()) {
                if (in == null) throw new java.io.IOException();
                byte[] block = new byte[8192];
                int n;
                while ((n = in.read(block)) != -1) {
                    if (bytes.size() + n > 12 * 1024 * 1024) throw new java.io.IOException();
                    bytes.write(block, 0, n);
                }
                String json = withDirectionPositions(bytes.toString("UTF-8"));
                runOnUiThread(() -> {
                    if (isDestroyed() || ticket != storyboardTicket) return;
                    pendingStoryboard = json;
                    deliverStoryboard();
                });
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(this, "스토리보드 전송 파일을 읽을 수 없습니다.", Toast.LENGTH_LONG).show());
            }
        }, "StoryboardImport").start();
    }

    @SuppressWarnings("deprecation")
    private void receiveSharedImage(Intent intent) {
        if (intent == null) return;
        if ("com.stockyandere.mvstoryboard.IMPORT_PROMPTS".equals(intent.getAction())) {
            readStoryboard(intent);
            return;
        }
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
        final String title = intent.getStringExtra(Intent.EXTRA_TITLE);
        pendingSharedImage = null;
        intent.removeExtra(Intent.EXTRA_STREAM);
        intent.setClipData(null);
        intent.setAction(null);
        if (importPageReady && webView != null)
            webView.evaluateJavascript("window.NAISharedImage&&window.NAISharedImage.cancel()", null);
        if (sources.size() > 1) Toast.makeText(this, sources.size() + "장 프롬프트 세트 불러오는 중…", Toast.LENGTH_SHORT).show();
        String[] uris = new String[sources.size()];
        for (int i = 0; i < uris.length; i++) uris[i] = sources.get(i).toString();
        // Copying, decoding and cancellation by newer shares happen in Rust.
        NativeCore.importSharedImages(uris, title);
    }

    private void deliverSharedImage() {
        if (!importPageReady || pendingSharedImage == null || webView == null) return;
        String data = pendingSharedImage;pendingSharedImage = null;
        String method = pendingSharedSet ? "openSet" : "open";
        webView.evaluateJavascript("window.NAISharedImage&&window.NAISharedImage." + method + "(" + data + ")", null);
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
                    long ticket = intent.getLongExtra(AutoGenerationService.EXTRA_SET_TICKET, 0L);
                    webView.evaluateJavascript(ticket == 0L
                            ? "window.NAIAutoUI&&window.NAIAutoUI.nextFromNativeTimer()"
                            : "window.NAIPromptSet&&window.NAIPromptSet.nextFromNativeTimer(" + ticket + ")", null);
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

    private boolean scheduleAutoGenerationNext(long delayMs, long setTicket) {
        try {
            return startService(AutoGenerationService.scheduleNext(this, delayMs, setTicket)) != null;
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
        String[] cached = NativeCore.resolveCachedFile(segments.get(0), segments.get(1));
        if (cached == null) return null;
        try {
            return new WebResourceResponse(cached[1], null, new FileInputStream(cached[0]));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static final class Api30Insets {
        static void enableEdgeToEdge(android.view.Window window) {
            window.setDecorFitsSystemWindows(false);
        }

        // Includes the keyboard: edge-to-edge windows no longer get adjustResize, so the
        // WebView is shrunk here and its bottom (tag suggestions, footer) stays above the keyboard.
        static int[] read(WindowInsets windowInsets) {
            android.graphics.Insets safe = windowInsets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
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
    /** Android services exposed to the Rust core. May be called from any thread. */
    private final class Platform implements NativePlatform {
        @Override
        public void evaluateJavascript(String script) {
            runOnUiThread(() -> {
                if (webView != null) webView.evaluateJavascript(script, null);
            });
        }

        @Override
        public String readToken() {
            try {
                return tokenStore.read();
            } catch (Exception e) {
                return null;
            }
        }

        @Override
        public void saveToken(String token) throws Exception {
            tokenStore.save(token);
        }

        @Override
        public boolean hasToken() {
            return tokenStore.hasToken();
        }

        @Override
        public void clearToken() {
            tokenStore.clear();
        }

        @Override
        public void writeGalleryImage(String displayName, String mimeType, byte[] data) throws Exception {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, displayName);
                values.put(MediaStore.Images.Media.MIME_TYPE, mimeType);
                values.put(MediaStore.Images.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_PICTURES + "/NAI Pocket");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = getContentResolver().insert(
                        MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IllegalStateException("갤러리 저장 위치를 만들 수 없습니다.");
                boolean ok = false;
                try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                    if (output == null) throw new IllegalStateException("이미지 파일을 열 수 없습니다.");
                    output.write(data);
                    output.flush();
                    ok = true;
                } finally {
                    if (!ok) getContentResolver().delete(uri, null, null);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(uri, values, null, null);
                return;
            }
            File base = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
            if (base == null) throw new IllegalStateException("저장 폴더를 사용할 수 없습니다.");
            File dir = new File(base, "NAI Pocket");
            if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("저장 폴더를 만들 수 없습니다.");
            try (FileOutputStream output = new FileOutputStream(new File(dir, displayName))) {
                output.write(data);
            }
        }

        @Override
        public int openContentFd(String uri) throws Exception {
            ParcelFileDescriptor descriptor =
                    getContentResolver().openFileDescriptor(Uri.parse(uri), "r");
            if (descriptor == null) throw new java.io.IOException("이미지를 읽지 못했어요.");
            return descriptor.detachFd();
        }

        @Override
        public byte[] readAsset(String path) {
            try (InputStream input = getAssets().open(path);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] block = new byte[8192];
                int total = 0, read;
                while ((read = input.read(block)) != -1) {
                    total += read;
                    if (total > MAX_ASSET_BYTES) return null;
                    output.write(block, 0, read);
                }
                return output.toByteArray();
            } catch (Exception ignored) {
                return null;
            }
        }

        @Override
        public String monthStamp() {
            return new SimpleDateFormat("yyMM", Locale.US).format(new Date());
        }

        @Override
        public void sharedImagesReady(int serial, String payloadJson, String[] tokens) {
            runOnUiThread(() -> {
                if (!NativeCore.isCurrentImport(serial) || isFinishing() || isDestroyed()) {
                    for (String token : tokens) NativeCore.releaseSharedImage(token);
                    return;
                }
                pendingSharedImage = payloadJson;
                pendingSharedSet = tokens.length > 1;
                deliverSharedImage();
            });
        }

        @Override
        public void sharedImagesFailed(int serial, String message) {
            runOnUiThread(() -> {
                if (NativeCore.isCurrentImport(serial) && !isFinishing() && !isDestroyed())
                    Toast.makeText(MainActivity.this, "이미지 불러오기 실패 · " + message, Toast.LENGTH_LONG).show();
            });
        }

        @Override
        public void updateCheckResult(String infoJson, String error) {
            if (updater != null) updater.onCheckResult(infoJson, error);
        }

        @Override
        public void updateProgress(long downloaded, long total) {
            if (updater != null) updater.onProgress(downloaded, total);
        }

        @Override
        public void updateReady(String apkPath) {
            if (updater != null) updater.onReady(apkPath);
        }

        @Override
        public void updateFailed(String message) {
            if (updater != null) updater.onFailed(message);
        }
    }

    /** {@code window.AndroidNovelAI}: same surface as before, now backed by Rust. */
    private final class AccountBridge {
        @JavascriptInterface
        public void sendMvFrames(String payload) {
            try {
                Intent delivery=MvFrames.delivery(payload);
                runOnUiThread(()->{
                    try { startActivity(delivery); }
                    catch(RuntimeException e){Toast.makeText(MainActivity.this,"MVTool을 0.1.30 이상으로 업데이트하세요.",Toast.LENGTH_LONG).show();}
                });
            } catch(Exception e) {
                runOnUiThread(()->Toast.makeText(MainActivity.this,e.getMessage(),Toast.LENGTH_LONG).show());
            }
        }

        @JavascriptInterface
        public String sharedImageChunk(String token, long offset) {
            return NativeCore.sharedImageChunk(token, offset);
        }

        @JavascriptInterface
        public void releaseSharedImage(String token) {
            NativeCore.releaseSharedImage(token);
        }

        @JavascriptInterface
        public boolean hasToken() {
            return NativeCore.hasToken();
        }

        @JavascriptInterface
        public String maskedToken() {
            return NativeCore.maskedToken();
        }

        @JavascriptInterface
        public void saveAndRefresh(String token) {
            NativeCore.saveAndRefresh(token);
        }

        @JavascriptInterface
        public void generateImage(String requestJson) {
            NativeCore.generateImage(requestJson);
        }

        @JavascriptInterface
        public void refreshAccount() {
            NativeCore.refreshAccount();
        }

        @JavascriptInterface
        public void clearToken() {
            NativeCore.clearToken();
        }

        @JavascriptInterface
        public String loadDraft() {
            return NativeCore.loadDraft();
        }

        @JavascriptInterface
        public boolean saveDraft(String draftJson) {
            return NativeCore.saveDraft(draftJson);
        }

        @JavascriptInterface
        public String loadFrequentWords() {
            return NativeCore.loadFrequentWords();
        }

        @JavascriptInterface
        public boolean saveFrequentWords(String wordsJson) {
            return NativeCore.saveFrequentWords(wordsJson);
        }

        @JavascriptInterface
        public String loadRandomPreferences() {
            return NativeCore.loadRandomPreferences();
        }

        @JavascriptInterface
        public boolean saveRandomPreferences(String preferencesJson) {
            return NativeCore.saveRandomPreferences(preferencesJson);
        }

        @JavascriptInterface
        public String loadSeedPreferences() {
            return NativeCore.loadSeedPreferences();
        }

        @JavascriptInterface
        public boolean saveSeedPreferences(String preferencesJson) {
            return NativeCore.saveSeedPreferences(preferencesJson);
        }

        @JavascriptInterface
        public String archiveIndex() {
            return NativeCore.archiveIndex();
        }

        @JavascriptInterface
        public String archiveMetadata(String ids, boolean promptsOnly) {
            return NativeCore.archiveMetadata(ids, promptsOnly);
        }

        @JavascriptInterface
        public void deleteArchivedImages(String ids) {
            NativeCore.deleteArchivedImages(ids);
        }

        @JavascriptInterface
        public String listArchivedImages(int page, int pageSize) {
            return NativeCore.listArchivedImages(page, pageSize);
        }

        @JavascriptInterface
        public void updateArchivedImageMetadata(String cacheId, String metadataJson) {
            NativeCore.updateArchivedImageMetadata(cacheId, metadataJson);
        }

        @JavascriptInterface
        public String inflateMetadataText(String encoded, boolean utf8) {
            return NativeCore.inflateMetadataText(encoded, utf8);
        }

        @JavascriptInterface
        public String gunzipMetadataText(String encoded) {
            return NativeCore.gunzipMetadataText(encoded);
        }

        @JavascriptInterface
        public String inflateRawText(String encoded) {
            return NativeCore.inflateRawText(encoded);
        }

        @JavascriptInterface
        public String loadRandomAsset(String fileName) {
            return NativeCore.loadRandomAsset(fileName);
        }

        @JavascriptInterface
        public void saveImage(String dataUrl, String requestedName) {
            NativeCore.saveImage(dataUrl);
        }

        @JavascriptInterface
        public void saveCachedImage(String cacheId, String requestedName) {
            NativeCore.saveCachedImage(cacheId, null);
        }

        @JavascriptInterface
        public void saveCachedImageAs(String cacheId, String requestedName) {
            NativeCore.saveCachedImage(cacheId, requestedName);
        }

        @JavascriptInterface
        public void deleteCachedImage(String cacheId) {
            NativeCore.deleteCachedImage(cacheId);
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
            return MainActivity.this.scheduleAutoGenerationNext(delayMs, 0L);
        }

        @JavascriptInterface
        public boolean schedulePromptSetNext(long delayMs, long ticket) {
            return ticket > 0L && MainActivity.this.scheduleAutoGenerationNext(delayMs, ticket);
        }

        @JavascriptInterface
        public void cancelAutoGenerationNext() {
            MainActivity.this.cancelAutoGenerationNext();
        }
    }
}
