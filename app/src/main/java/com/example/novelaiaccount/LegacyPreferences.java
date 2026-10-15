package com.example.novelaiaccount;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Moves values saved by the Java-only releases (SharedPreferences) into the
 * Rust store once. A value is removed only after Rust has stored it, and
 * Rust never overwrites a key it already holds.
 */
final class LegacyPreferences {
    private static final String JSON = "json";

    private LegacyPreferences() {}

    static void migrate(Context context) {
        moveJson(context, "nai_last_draft", "last_draft");
        moveJson(context, "nai_frequent_words", "frequent_words");
        moveJson(context, "nai_random_preferences", "random_preferences");
        moveJson(context, "nai_seed_preferences", "seed_preferences");
        moveImageSequence(context);
    }

    private static void moveJson(Context context, String prefsName, String key) {
        SharedPreferences prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE);
        String value = prefs.getString(JSON, null);
        if (value == null) return;
        if (value.isEmpty() || NativeCore.migrateLegacyPreference(key, value)) {
            prefs.edit().remove(JSON).commit();
        }
    }

    private static void moveImageSequence(Context context) {
        SharedPreferences prefs = context.getSharedPreferences("nai_image_sequence", Context.MODE_PRIVATE);
        String month = prefs.getString("month", null);
        if (month == null) return;
        int count = prefs.getInt("count", 0);
        String value = "{\"month\":\"" + month.replaceAll("[^0-9]", "") + "\",\"count\":" + count + "}";
        if (NativeCore.migrateLegacyPreference("image_sequence", value)) {
            prefs.edit().remove("month").remove("count").commit();
        }
    }
}
