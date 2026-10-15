package com.example.novelaiaccount;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

/**
 * Checks the release manifest in the public myapps repository, downloads a
 * newer APK through the Rust core (size + SHA-256 verified) and hands it to
 * Android's PackageInstaller. Android always asks the user to confirm.
 */
final class AppUpdater {
    static final String MANIFEST_URL =
            "https://raw.githubusercontent.com/stockYandere/myapps/main/apps/nai-pocket/latest.json";
    private static final String ACTION_INSTALL_STATUS =
            "com.example.novelaiaccount.action.UPDATE_INSTALL_STATUS";
    private static final String PREFS = "nai_updates";
    private static final long CHECK_INTERVAL_MS = 6L * 60 * 60 * 1000;
    private static final long SNOOZE_MS = 24L * 60 * 60 * 1000;

    private final Activity activity;
    private final SharedPreferences prefs;
    private final BroadcastReceiver installReceiver;
    private boolean checking;
    private boolean checkedThisLaunch;
    private JSONObject offered;
    private AlertDialog dialog;
    private ProgressBar progressBar;
    private TextView progressText;
    private File pendingApk;

    AppUpdater(Activity activity) {
        this.activity = activity;
        this.prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        this.installReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                onInstallStatus(intent);
            }
        };
        IntentFilter filter = new IntentFilter(ACTION_INSTALL_STATUS);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(installReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            activity.registerReceiver(installReceiver, filter);
        }
    }

    /** Called from onResume: checks at most every six hours, plus once per launch. */
    void onResume() {
        if (pendingApk != null && canInstallPackages()) {
            File apk = pendingApk;
            pendingApk = null;
            install(apk);
            return;
        }
        long now = System.currentTimeMillis();
        if (checking || dialog != null) return;
        if (checkedThisLaunch && now - prefs.getLong("last_check", 0L) < CHECK_INTERVAL_MS) return;
        checking = true;
        checkedThisLaunch = true;
        prefs.edit().putLong("last_check", now).apply();
        NativeCore.checkForUpdate(MANIFEST_URL, currentVersionCode(), activity.getPackageName());
    }

    void release() {
        dismissDialog();
        try {
            activity.unregisterReceiver(installReceiver);
        } catch (IllegalArgumentException ignored) {}
    }

    // ---- callbacks from the Rust core (any thread) ------------------------

    void onCheckResult(String infoJson, String error) {
        activity.runOnUiThread(() -> {
            checking = false;
            if (infoJson == null || activity.isFinishing() || activity.isDestroyed()) return;
            try {
                JSONObject info = new JSONObject(infoJson);
                long code = info.getLong("versionCode");
                if (prefs.getLong("snoozed_code", -1L) == code
                        && System.currentTimeMillis() - prefs.getLong("snoozed_at", 0L) < SNOOZE_MS) return;
                offer(info);
            } catch (Exception ignored) {}
        });
    }

    void onProgress(long downloaded, long total) {
        activity.runOnUiThread(() -> {
            if (progressBar == null || total <= 0) return;
            int percent = (int) Math.min(100, downloaded * 100 / total);
            progressBar.setProgress(percent);
            progressText.setText(String.format(Locale.US, "%d%% · %.1f / %.1f MB",
                    percent, downloaded / 1048576.0, total / 1048576.0));
        });
    }

    void onReady(String apkPath) {
        activity.runOnUiThread(() -> {
            dismissDialog();
            if (activity.isFinishing() || activity.isDestroyed()) return;
            File apk = new File(apkPath);
            if (canInstallPackages()) {
                install(apk);
            } else {
                pendingApk = apk;
                askInstallPermission();
            }
        });
    }

    void onFailed(String message) {
        activity.runOnUiThread(() -> {
            dismissDialog();
            if (!activity.isFinishing() && !activity.isDestroyed())
                Toast.makeText(activity, message, Toast.LENGTH_LONG).show();
        });
    }

    // ---- UI ---------------------------------------------------------------

    private void offer(JSONObject info) {
        offered = info;
        String notes = info.optString("notes", "").trim();
        if (notes.length() > 900) notes = notes.substring(0, 900) + "…";
        String size = String.format(Locale.US, "%.1f MB", info.optLong("size") / 1048576.0);
        String message = "현재 " + currentVersionName() + " → 새 버전 " + info.optString("versionName")
                + " (" + size + ")" + (notes.isEmpty() ? "" : "\n\n" + notes);
        dialog = new AlertDialog.Builder(activity, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle("새 버전이 있습니다")
                .setMessage(message)
                .setPositiveButton("업데이트", (d, w) -> startDownload())
                .setNegativeButton("나중에", (d, w) -> snooze())
                .setOnCancelListener(d -> snooze())
                .setOnDismissListener(d -> { if (dialog == d) dialog = null; })
                .show();
    }

    private void snooze() {
        if (offered == null) return;
        prefs.edit()
                .putLong("snoozed_code", offered.optLong("versionCode"))
                .putLong("snoozed_at", System.currentTimeMillis())
                .apply();
    }

    private void startDownload() {
        if (offered == null) return;
        int pad = Math.round(20 * activity.getResources().getDisplayMetrics().density);
        LinearLayout layout = new LinearLayout(activity);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(pad, pad / 2, pad, 0);
        progressBar = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressText = new TextView(activity);
        progressText.setText("다운로드 준비 중…");
        layout.addView(progressBar);
        layout.addView(progressText);
        dialog = new AlertDialog.Builder(activity, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle(offered.optString("versionName") + " 다운로드 중")
                .setView(layout)
                .setCancelable(false)
                .setNegativeButton("취소", (d, w) -> NativeCore.cancelUpdateDownload())
                .setOnDismissListener(d -> {
                    if (dialog == d) dialog = null;
                    progressBar = null;
                    progressText = null;
                })
                .show();
        NativeCore.downloadUpdate(offered.toString());
    }

    private void dismissDialog() {
        if (dialog != null) {
            AlertDialog current = dialog;
            dialog = null;
            try { current.dismiss(); } catch (RuntimeException ignored) {}
        }
        progressBar = null;
        progressText = null;
    }

    private void askInstallPermission() {
        new AlertDialog.Builder(activity, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle("설치 권한이 필요합니다")
                .setMessage("업데이트를 설치하려면 다음 화면에서 'NAI Pocket (r)'의 '이 출처 허용'을 켠 뒤 돌아와 주세요.")
                .setPositiveButton("설정 열기", (d, w) -> {
                    try {
                        activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + activity.getPackageName())));
                    } catch (Exception e) {
                        pendingApk = null;
                        Toast.makeText(activity, "설정 화면을 열 수 없습니다.", Toast.LENGTH_LONG).show();
                    }
                })
                .setNegativeButton("취소", (d, w) -> pendingApk = null)
                .show();
    }

    // ---- install --------------------------------------------------------

    private boolean canInstallPackages() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || activity.getPackageManager().canRequestPackageInstalls();
    }

    private void install(File apk) {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        int sessionId = -1;
        try {
            PackageInstaller.SessionParams params =
                    new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(activity.getPackageName());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            }
            sessionId = installer.createSession(params);
            try (PackageInstaller.Session session = installer.openSession(sessionId)) {
                try (InputStream input = new FileInputStream(apk);
                     OutputStream output = session.openWrite("base.apk", 0, apk.length())) {
                    byte[] buffer = new byte[64 * 1024];
                    int read;
                    while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                    session.fsync(output);
                }
                Intent status = new Intent(ACTION_INSTALL_STATUS).setPackage(activity.getPackageName());
                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
                PendingIntent pending = PendingIntent.getBroadcast(activity, sessionId, status, flags);
                session.commit(pending.getIntentSender());
            }
        } catch (Exception e) {
            if (sessionId != -1) {
                try { installer.abandonSession(sessionId); } catch (Exception ignored) {}
            }
            Toast.makeText(activity, "업데이트 설치를 시작하지 못했습니다. " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    @SuppressWarnings("deprecation")
    private void onInstallStatus(Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                try {
                    activity.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception e) {
                    Toast.makeText(activity, "설치 화면을 열 수 없습니다.", Toast.LENGTH_LONG).show();
                }
            }
        } else if (status != PackageInstaller.STATUS_SUCCESS
                && status != PackageInstaller.STATUS_FAILURE_ABORTED) {
            String message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            Toast.makeText(activity, "업데이트 설치 실패" + (message == null ? "" : " · " + message),
                    Toast.LENGTH_LONG).show();
        }
    }

    // ---- version ----------------------------------------------------------

    @SuppressWarnings("deprecation")
    private long currentVersionCode() {
        try {
            PackageInfo info = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return Long.MAX_VALUE;
        }
    }

    private String currentVersionName() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "?";
        }
    }
}
