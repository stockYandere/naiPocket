package com.example.novelaiaccount;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.nio.charset.StandardCharsets;

final class GeneratedImageCache {
    static final int MAX_ENTRIES = 1000;
    private static final int THUMBNAIL_LONG_EDGE = 256;
    private static final int THUMBNAIL_QUALITY = 82;
    private static final int MAX_METADATA_BYTES = 1_000_000;
    private static final String ID_PATTERN = "[a-zA-Z0-9_]{1,80}";

    private final File directory;
    private final File thumbnailDirectory;
    private final File metadataDirectory;

    GeneratedImageCache(File filesDirectory, File legacyCacheDirectory) {
        directory = new File(filesDirectory, "generated_image_archive");
        thumbnailDirectory = new File(filesDirectory, "generated_image_archive_thumbnails");
        metadataDirectory = new File(filesDirectory, "generated_image_archive_metadata");
        migrateLegacyCache(legacyCacheDirectory);
        pruneToLimit(MAX_ENTRIES);
    }

    synchronized Entry store(byte[] imageBytes, String mimeType) throws IOException {
        if (imageBytes == null || imageBytes.length == 0) {
            throw new IOException("빈 이미지입니다.");
        }
        String normalizedMime = normalizeMime(mimeType);
        ensureDirectory();
        String id = "img_" + UUID.randomUUID().toString().replace("-", "");
        File original = new File(directory, id + extensionFor(normalizedMime));
        try (FileOutputStream output = new FileOutputStream(original)) {
            output.write(imageBytes);
        }

        try {
            byte[] thumbnailBytes = createThumbnailBytes(imageBytes);
            try {
                writeThumbnail(id, thumbnailBytes);
            } catch (IOException ignored) {
                // The original remains usable; a thumbnail can be regenerated on demand.
            }
            String thumbnailDataUrl = "data:image/webp;base64,"
                    + Base64.encodeToString(thumbnailBytes, Base64.NO_WRAP);
            pruneToLimit(MAX_ENTRIES);
            return new Entry(id, normalizedMime, thumbnailDataUrl);
        } catch (IOException | RuntimeException error) {
            original.delete();
            throw error;
        }
    }

    synchronized CachedFile resolve(String id) {
        if (!validId(id) || !directory.isDirectory()) return null;
        String[] extensions = {".png", ".webp", ".jpg"};
        for (String extension : extensions) {
            File candidate = new File(directory, id + extension);
            if (candidate.isFile()) {
                return new CachedFile(candidate, mimeForExtension(extension));
            }
        }
        return null;
    }

    synchronized void delete(String id) {
        CachedFile cached = resolve(id);
        if (cached != null) cached.file.delete();
        thumbnailFile(id).delete();
        metadataFile(id).delete();
    }

    synchronized CachedFile resolveThumbnail(String id) {
        CachedFile original = resolve(id);
        if (original == null) return null;
        File thumbnail = thumbnailFile(id);
        if (!thumbnail.isFile() || thumbnail.lastModified() < original.file.lastModified()) {
            try {
                writeThumbnail(id, createThumbnailBytes(readFile(original.file)));
            } catch (IOException | RuntimeException error) {
                return null;
            }
        }
        return new CachedFile(thumbnail, "image/webp");
    }

    synchronized int countEntries() {
        File[] files = originalFilesNewestFirst();
        return files == null ? 0 : files.length;
    }

    synchronized List<CachedEntry> listEntries(int offset, int limit) {
        File[] files = originalFilesNewestFirst();
        if (files == null || files.length == 0) return new ArrayList<>();
        int start = Math.max(0, Math.min(offset, files.length));
        int end = Math.min(files.length, start + Math.max(1, Math.min(limit, 50)));
        List<CachedEntry> result = new ArrayList<>(end - start);
        for (int index = start; index < end; index++) {
            File file = files[index];
            String id = idFromFile(file);
            String extension = extensionOf(file.getName());
            if (id != null && extension != null) {
                result.add(new CachedEntry(
                        id,
                        mimeForExtension(extension),
                        file.lastModified(),
                        readMetadata(id)));
            }
        }
        return result;
    }

    synchronized void saveMetadata(String id, String json) {
        if (!validId(id) || resolve(id) == null || json == null) return;
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        if (bytes.length == 0 || bytes.length > MAX_METADATA_BYTES) return;
        try {
            ensureMetadataDirectory();
            try (FileOutputStream output = new FileOutputStream(metadataFile(id))) {
                output.write(bytes);
            }
        } catch (IOException ignored) {}
    }

    private File[] originalFilesNewestFirst() {
        File[] files = directory.listFiles(file -> file.isFile() && idFromFile(file) != null);
        if (files == null || files.length == 0) return files;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
        return files;
    }

    private void ensureDirectory() throws IOException {
        if (!directory.isDirectory() && !directory.mkdirs()) {
            throw new IOException("임시 이미지 폴더를 만들 수 없습니다.");
        }
    }

    private void ensureThumbnailDirectory() throws IOException {
        if (!thumbnailDirectory.isDirectory() && !thumbnailDirectory.mkdirs()) {
            throw new IOException("임시 썸네일 폴더를 만들 수 없습니다.");
        }
    }

    private void ensureMetadataDirectory() throws IOException {
        if (!metadataDirectory.isDirectory() && !metadataDirectory.mkdirs()) {
            throw new IOException("이미지 기록 정보 폴더를 만들 수 없습니다.");
        }
    }

    private File thumbnailFile(String id) {
        return new File(thumbnailDirectory, validId(id) ? id + ".webp" : "invalid.webp");
    }

    private File metadataFile(String id) {
        return new File(metadataDirectory, validId(id) ? id + ".json" : "invalid.json");
    }

    private void writeThumbnail(String id, byte[] bytes) throws IOException {
        if (!validId(id)) throw new IOException("잘못된 이미지 식별자입니다.");
        ensureThumbnailDirectory();
        File outputFile = thumbnailFile(id);
        try (FileOutputStream output = new FileOutputStream(outputFile)) {
            output.write(bytes);
        }
    }

    private static byte[] readFile(File file) throws IOException {
        try (FileInputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] block = new byte[8192];
            int read;
            while ((read = input.read(block)) != -1) output.write(block, 0, read);
            return output.toByteArray();
        }
    }

    private String readMetadata(String id) {
        File file = metadataFile(id);
        if (!file.isFile() || file.length() <= 0 || file.length() > MAX_METADATA_BYTES) return "";
        try {
            return new String(readFile(file), StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            return "";
        }
    }

    private void pruneToLimit(int limit) {
        File[] files = directory.listFiles(File::isFile);
        if (files == null || files.length <= limit) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified));
        for (int index = 0; index < files.length - limit; index++) {
            String id = idFromFile(files[index]);
            files[index].delete();
            if (id != null) {
                thumbnailFile(id).delete();
                metadataFile(id).delete();
            }
        }
    }

    private void migrateLegacyCache(File legacyCacheDirectory) {
        if (legacyCacheDirectory == null) return;
        migrateDirectory(new File(legacyCacheDirectory, "generated_images"), directory);
        migrateDirectory(new File(legacyCacheDirectory, "generated_image_thumbnails"), thumbnailDirectory);
    }

    private void migrateDirectory(File source, File destination) {
        File[] files = source.listFiles(file -> file.isFile() && idFromFile(file) != null);
        if (files == null || files.length == 0) return;
        if (!destination.isDirectory() && !destination.mkdirs()) return;
        for (File file : files) {
            File target = new File(destination, file.getName());
            if (target.isFile()) {
                file.delete();
                continue;
            }
            long modifiedAt = file.lastModified();
            boolean moved = file.renameTo(target);
            if (!moved) {
                try {
                    copyFile(file, target);
                    file.delete();
                } catch (IOException ignored) {
                    target.delete();
                    continue;
                }
            }
            if (modifiedAt > 0) target.setLastModified(modifiedAt);
        }
    }

    private static void copyFile(File source, File destination) throws IOException {
        try (FileInputStream input = new FileInputStream(source);
             FileOutputStream output = new FileOutputStream(destination)) {
            byte[] block = new byte[8192];
            int read;
            while ((read = input.read(block)) != -1) output.write(block, 0, read);
        }
    }

    private static byte[] createThumbnailBytes(byte[] bytes) throws IOException {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            throw new IOException("썸네일용 이미지를 읽을 수 없습니다.");
        }

        int sample = 1;
        int longest = Math.max(bounds.outWidth, bounds.outHeight);
        while (longest / (sample * 2) >= THUMBNAIL_LONG_EDGE) sample *= 2;

        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = sample;
        Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (decoded == null) throw new IOException("썸네일 생성에 실패했습니다.");

        Bitmap thumbnail = decoded;
        try {
            int width = decoded.getWidth();
            int height = decoded.getHeight();
            int decodedLongest = Math.max(width, height);
            if (decodedLongest > THUMBNAIL_LONG_EDGE) {
                float scale = THUMBNAIL_LONG_EDGE / (float) decodedLongest;
                thumbnail = Bitmap.createScaledBitmap(
                        decoded,
                        Math.max(1, Math.round(width * scale)),
                        Math.max(1, Math.round(height * scale)),
                        true);
            }

            ByteArrayOutputStream output = new ByteArrayOutputStream(64 * 1024);
            if (!thumbnail.compress(
                    Bitmap.CompressFormat.WEBP, THUMBNAIL_QUALITY, output)) {
                throw new IOException("썸네일 압축에 실패했습니다.");
            }
            return output.toByteArray();
        } finally {
            if (thumbnail != decoded) thumbnail.recycle();
            decoded.recycle();
        }
    }

    private static boolean validId(String id) {
        return id != null && id.matches(ID_PATTERN);
    }

    private static String extensionOf(String name) {
        String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".webp")) return ".webp";
        if (lower.endsWith(".jpg")) return ".jpg";
        if (lower.endsWith(".png")) return ".png";
        return null;
    }

    private static String idFromFile(File file) {
        String extension = extensionOf(file == null ? null : file.getName());
        if (extension == null) return null;
        String name = file.getName();
        String id = name.substring(0, name.length() - extension.length());
        return validId(id) ? id : null;
    }

    private static String normalizeMime(String mimeType) {
        String value = mimeType == null ? "" : mimeType.toLowerCase(Locale.ROOT);
        if (value.contains("webp")) return "image/webp";
        if (value.contains("jpeg") || value.contains("jpg")) return "image/jpeg";
        return "image/png";
    }

    private static String extensionFor(String mimeType) {
        if ("image/webp".equals(mimeType)) return ".webp";
        if ("image/jpeg".equals(mimeType)) return ".jpg";
        return ".png";
    }

    private static String mimeForExtension(String extension) {
        if (".webp".equals(extension)) return "image/webp";
        if (".jpg".equals(extension)) return "image/jpeg";
        return "image/png";
    }

    static final class Entry {
        final String id;
        final String mimeType;
        final String thumbnailDataUrl;

        Entry(String id, String mimeType, String thumbnailDataUrl) {
            this.id = id;
            this.mimeType = mimeType;
            this.thumbnailDataUrl = thumbnailDataUrl;
        }
    }

    static final class CachedFile {
        final File file;
        final String mimeType;

        CachedFile(File file, String mimeType) {
            this.file = file;
            this.mimeType = mimeType;
        }
    }

    static final class CachedEntry {
        final String id;
        final String mimeType;
        final long modifiedAt;
        final String metadataJson;

        CachedEntry(String id, String mimeType, long modifiedAt, String metadataJson) {
            this.id = id;
            this.mimeType = mimeType;
            this.modifiedAt = modifiedAt;
            this.metadataJson = metadataJson;
        }
    }
}
