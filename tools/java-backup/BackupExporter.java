package com.example.novelaiaccount;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * One-time bridge to NAI Pocket (r): writes this app's random lists,
 * favorites, presets and frequent words to Downloads as a JSON backup that
 * the (r) app imports with "백업 가져오기". Nothing in this app is changed.
 */
final class BackupExporter {
    static final String FORMAT = "nai-pocket-backup";

    private BackupExporter() {}

    static void run(Activity activity) {
        new Thread(() -> {
            String message;
            try {
                String location = write(activity, build(activity));
                message = "랜덤 목록·즐겨찾기·프리셋·자주 쓰는 문구를 저장했습니다.\n\n" + location
                        + "\n\nNAI Pocket (r) → 4번 화면 → 랜덤 분류의 '관리' → '백업 가져오기'에서 이 파일을 고르세요.";
            } catch (Exception e) {
                message = "백업을 저장하지 못했습니다. " + e.getMessage();
            }
            String text = message;
            activity.runOnUiThread(() -> {
                if (activity.isFinishing() || activity.isDestroyed()) return;
                new AlertDialog.Builder(activity, android.R.style.Theme_Material_Dialog_Alert)
                        .setTitle("NAI Pocket 백업")
                        .setMessage(text)
                        .setPositiveButton("확인", null)
                        .show();
            });
        }, "backup-export").start();
    }

    static JSONObject build(Context context) throws Exception {
        JSONObject backup = new JSONObject();
        backup.put("format", FORMAT);
        backup.put("version", 1);
        backup.put("source", context.getPackageName());
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        backup.put("exportedAt", iso.format(new Date()));

        JSONObject draft = readJson(context, "nai_last_draft");
        if (draft != null) {
            if (draft.has("autoLibrary")) backup.put("autoLibrary", draft.get("autoLibrary"));
            if (draft.has("presets")) backup.put("presets", draft.get("presets"));
        }
        JSONObject random = readJson(context, "nai_random_preferences");
        if (random != null) backup.put("randomPreferences", random);
        JSONObject words = readJson(context, "nai_frequent_words");
        if (words != null) backup.put("frequentWords", words);
        if (!backup.has("autoLibrary") && !backup.has("randomPreferences")) {
            throw new IllegalStateException("저장된 랜덤 목록이 없습니다.");
        }
        return backup;
    }

    private static JSONObject readJson(Context context, String prefsName) {
        SharedPreferences prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE);
        String value = prefs.getString("json", "");
        if (value == null || value.isEmpty()) return null;
        try {
            return new JSONObject(value);
        } catch (Exception ignored) {
            return null;
        }
    }

    /** Returns where the file went, for the dialog. */
    private static String write(Context context, JSONObject backup) throws Exception {
        String stamp = new SimpleDateFormat("yyMMdd-HHmm", Locale.US).format(new Date());
        String name = "NAI-Pocket-backup-" + stamp + ".json";
        byte[] bytes = backup.toString().getBytes(StandardCharsets.UTF_8);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, name);
            values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = context.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IllegalStateException("다운로드 폴더에 파일을 만들 수 없습니다.");
            boolean ok = false;
            try (OutputStream out = context.getContentResolver().openOutputStream(uri)) {
                if (out == null) throw new IllegalStateException("파일을 열 수 없습니다.");
                out.write(bytes);
                ok = true;
            } finally {
                if (!ok) context.getContentResolver().delete(uri, null, null);
            }
            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            context.getContentResolver().update(uri, values, null, null);
            return "다운로드 폴더 · " + name;
        }
        File dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null || (!dir.isDirectory() && !dir.mkdirs())) {
            throw new IllegalStateException("저장 폴더를 사용할 수 없습니다.");
        }
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return file.getAbsolutePath();
    }
}
