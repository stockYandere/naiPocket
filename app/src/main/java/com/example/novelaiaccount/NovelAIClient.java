package com.example.novelaiaccount;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

final class NovelAIClient {
    private static final String IMAGE_BASE = "https://image.novelai.net";
    private static final String API_BASE = "https://api.novelai.net";
    private static final int MAX_JSON_BYTES = 128 * 1024;
    private static final int MAX_IMAGE_RESPONSE_BYTES = 48 * 1024 * 1024;
    private static final int MAX_IMAGE_BYTES = 32 * 1024 * 1024;

    private final SecureRandom random = new SecureRandom();

    JSONObject fetchAccountSnapshot(String token) throws Exception {
        requireToken(token);

        JSONObject subscription = fetchSubscription(token);
        JSONObject information;
        try {
            information = getJson(IMAGE_BASE + "/user/information", token);
        } catch (ApiException first) {
            if (!canFallback(first.statusCode)) throw first;
            try {
                information = getJson(API_BASE + "/user/information", token);
            } catch (Exception ignored) {
                information = new JSONObject();
            }
        }

        JSONObject merged = new JSONObject();
        merged.put("information", information);
        merged.put("subscription", subscription);
        return merged;
    }

    GenerationResult generateImage(String token, JSONObject config) throws Exception {
        return generate(token, config);
    }

    private GenerationResult generate(String token, JSONObject config) throws Exception {
        requireToken(token);
        if (config == null) throw new IllegalArgumentException("생성 설정이 없습니다.");

        String prompt = sanitizePrompt(config.optString("prompt", "").trim());
        if (prompt.isEmpty()) throw new IllegalArgumentException("메인 긍정 프롬프트를 입력해 주세요.");
        String negative = sanitizePrompt(config.optString("negativePrompt", "").trim());

        String model = requireModel(config.optString("model", "nai-diffusion-5-full"));
        boolean isV5 = model.startsWith("nai-diffusion-5-");
        String sampler = requireSampler(config.optString("sampler", "k_euler_ancestral"));
        int width = config.optInt("width", 832);
        int height = config.optInt("height", 1216);
        validateDimensions(width, height);
        int steps = clamp(config.optInt("steps", 23), 1, 50);
        double scale = clamp(config.optDouble("scale", isV5 ? 7.0 : 5.0), 0.0, 10.0);
        long seed = config.has("seed") ? parseSeed(config.get("seed")) : (random.nextInt() & 0xffffffffL);

        JSONArray positiveCaptions = new JSONArray();
        JSONArray negativeCaptions = new JSONArray();
        JSONArray characterPrompts = new JSONArray();
        JSONArray requestedCharacters = config.optJSONArray("characters");
        boolean useCoordinates = "custom".equals(config.optString("positionMode", "ai"));
        int maxCharacters = isV5 ? 32 : 6;
        if (requestedCharacters != null) {
            for (int i = 0; i < requestedCharacters.length() && positiveCaptions.length() < maxCharacters; i++) {
                JSONObject character = requestedCharacters.optJSONObject(i);
                if (character == null) continue;
                String positive = sanitizePrompt(character.optString("positive", "").trim());
                String characterNegative = sanitizePrompt(character.optString("negative", "").trim());
                if (positive.isEmpty() && characterNegative.isEmpty()) continue;
                double x = normalizedCoordinate(character.optDouble("x", 0.5));
                double y = normalizedCoordinate(character.optDouble("y", 0.5));

                JSONObject positiveCaption = new JSONObject();
                positiveCaption.put("char_caption", positive);
                positiveCaption.put("centers", new JSONArray().put(center(x, y)));
                positiveCaptions.put(positiveCaption);

                JSONObject negativeCaption = new JSONObject();
                negativeCaption.put("char_caption", characterNegative);
                negativeCaption.put("centers", new JSONArray().put(center(x, y)));
                negativeCaptions.put(negativeCaption);

                JSONObject compactPrompt = new JSONObject();
                compactPrompt.put("prompt", positive);
                compactPrompt.put("center", center(x, y));
                characterPrompts.put(compactPrompt);
            }
        }

        JSONObject positiveCaptionRoot = new JSONObject();
        positiveCaptionRoot.put("base_caption", prompt);
        positiveCaptionRoot.put("char_captions", positiveCaptions);
        JSONObject v4Prompt = new JSONObject();
        v4Prompt.put("caption", positiveCaptionRoot);
        v4Prompt.put("use_coords", useCoordinates && positiveCaptions.length() > 0);
        v4Prompt.put("use_order", true);

        JSONObject negativeCaptionRoot = new JSONObject();
        negativeCaptionRoot.put("base_caption", negative);
        negativeCaptionRoot.put("char_captions", negativeCaptions);
        JSONObject v4NegativePrompt = new JSONObject();
        v4NegativePrompt.put("caption", negativeCaptionRoot);

        JSONObject parameters = new JSONObject();
        parameters.put("params_version", isV5 ? 4 : 3);
        parameters.put("width", width);
        parameters.put("height", height);
        parameters.put("scale", scale);
        parameters.put("sampler", sampler);
        parameters.put("steps", steps);
        parameters.put("seed", seed);
        parameters.put("n_samples", 1);
        parameters.put("noise_schedule", "karras");
        if (!isV5) {
            parameters.put("sm", false);
            parameters.put("sm_dyn", false);
            parameters.put("skip_cfg_above_sigma", JSONObject.NULL);
        }
        parameters.put("dynamic_thresholding", false);
        parameters.put("cfg_rescale", 0);
        parameters.put("uc", negative);
        if (characterPrompts.length() > 0) parameters.put("characterPrompts", characterPrompts);
        parameters.put("v4_prompt", v4Prompt);
        parameters.put("v4_negative_prompt", v4NegativePrompt);
        if (isV5 && "k_euler_ancestral".equals(sampler)) {
            parameters.put("deliberate_euler_ancestral_bug", false);
            parameters.put("prefer_brownian", true);
        }
        JSONObject request = new JSONObject();
        request.put("input", prompt);
        request.put("model", model);
        request.put("action", "generate");
        request.put("parameters", parameters);

        RawResponse response = postJsonForBytes(IMAGE_BASE + "/ai/generate-image", token, request);
        ImagePayload image = extractImage(response.body, response.contentType);
        String fileName = "novelai_" + System.currentTimeMillis() + "_" + seed + image.extension;
        return new GenerationResult(image.bytes, image.mimeType, fileName, seed, model);
    }

    static long parseSeed(Object value) {
        String text = String.valueOf(value).trim();
        if (!text.matches("[0-9]{1,10}")) {
            throw new IllegalArgumentException("시드는 0~4294967295 사이의 정수여야 합니다.");
        }
        long seed = Long.parseLong(text);
        if (seed > 4294967295L) {
            throw new IllegalArgumentException("시드는 0~4294967295 사이의 정수여야 합니다.");
        }
        return seed;
    }

    private JSONObject fetchSubscription(String token) throws Exception {
        ApiException firstError;
        try {
            return unwrapSubscription(getJson(IMAGE_BASE + "/user/subscription", token));
        } catch (ApiException e) {
            firstError = e;
            if (!canFallback(e.statusCode)) throw e;
        }

        try {
            return unwrapSubscription(getJson(API_BASE + "/user/subscription", token));
        } catch (ApiException second) {
            if (!canFallback(second.statusCode)) throw second;
        }

        try {
            return unwrapSubscription(getJson(IMAGE_BASE + "/user/data", token));
        } catch (ApiException ignored) {
            throw firstError;
        }
    }

    private JSONObject unwrapSubscription(JSONObject response) {
        JSONObject nested = response.optJSONObject("subscription");
        return nested == null ? response : nested;
    }

    private JSONObject getJson(String absoluteUrl, String token) throws Exception {
        HttpURLConnection connection = null;
        try {
            connection = openConnection(absoluteUrl, token);
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(25000);

            int code = connection.getResponseCode();
            InputStream stream = code >= 200 && code < 300
                    ? connection.getInputStream() : connection.getErrorStream();
            String body = new String(readLimited(stream, MAX_JSON_BYTES), StandardCharsets.UTF_8);
            if (code < 200 || code >= 300) throw apiException(code, body);
            return body.trim().isEmpty() ? new JSONObject() : new JSONObject(body);
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private RawResponse postJsonForBytes(String absoluteUrl, String token, JSONObject payload) throws Exception {
        HttpURLConnection connection = null;
        try {
            byte[] body = payload.toString().getBytes(StandardCharsets.UTF_8);
            connection = openConnection(absoluteUrl, token);
            connection.setRequestMethod("POST");
            connection.setDoOutput(true);
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(300000);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            connection.setRequestProperty("Accept", "application/zip,image/png,image/webp,application/octet-stream");
            connection.setFixedLengthStreamingMode(body.length);
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body);
            }

            int code = connection.getResponseCode();
            InputStream stream = code >= 200 && code < 300
                    ? connection.getInputStream() : connection.getErrorStream();
            byte[] responseBody = readLimited(stream,
                    code >= 200 && code < 300 ? MAX_IMAGE_RESPONSE_BYTES : MAX_JSON_BYTES);
            if (code < 200 || code >= 300) {
                throw apiException(code, new String(responseBody, StandardCharsets.UTF_8));
            }
            return new RawResponse(responseBody, connection.getContentType());
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private HttpURLConnection openConnection(String absoluteUrl, String token) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(absoluteUrl).openConnection();
        connection.setUseCaches(false);
        connection.setRequestProperty("Authorization", "Bearer " + token);
        connection.setRequestProperty("User-Agent", "NAI-Pocket/0.11.2 Android");
        connection.setRequestProperty("Accept-Encoding", "identity");
        return connection;
    }

    private static ImagePayload extractImage(byte[] response, String contentType) throws Exception {
        if (response == null || response.length == 0) {
            throw new IOException("NovelAI가 빈 이미지 응답을 반환했습니다.");
        }
        if (isPng(response)) return new ImagePayload(response, "image/png", ".png");
        if (isWebp(response)) return new ImagePayload(response, "image/webp", ".webp");
        if (isJpeg(response)) return new ImagePayload(response, "image/jpeg", ".jpg");

        boolean zip = isZip(response) || (contentType != null
                && contentType.toLowerCase(Locale.ROOT).contains("zip"));
        if (!zip) throw new IOException("지원하지 않는 이미지 응답 형식입니다.");

        try (ZipInputStream input = new ZipInputStream(new ByteArrayInputStream(response))) {
            ZipEntry entry;
            while ((entry = input.getNextEntry()) != null) {
                if (entry.isDirectory()) continue;
                byte[] bytes = readLimited(input, MAX_IMAGE_BYTES);
                if (isPng(bytes)) return new ImagePayload(bytes, "image/png", ".png");
                if (isWebp(bytes)) return new ImagePayload(bytes, "image/webp", ".webp");
                if (isJpeg(bytes)) return new ImagePayload(bytes, "image/jpeg", ".jpg");
            }
        }
        throw new IOException("NovelAI ZIP 응답에서 이미지를 찾지 못했습니다.");
    }

    private static byte[] readLimited(InputStream stream, int limit) throws IOException {
        if (stream == null) return new byte[0];
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[16 * 1024];
        int total = 0;
        int read;
        while ((read = stream.read(buffer)) != -1) {
            total += read;
            if (total > limit) throw new IOException("서버 응답이 허용 크기를 초과했습니다.");
            output.write(buffer, 0, read);
        }
        return output.toByteArray();
    }

    private static ApiException apiException(int statusCode, String body) {
        String detail = extractErrorDetail(body);
        String hint;
        switch (statusCode) {
            case 401:
            case 403:
                hint = "API 키가 올바르지 않거나 권한이 없습니다.";
                break;
            case 402:
                hint = "활성 구독 또는 Anlas가 필요합니다.";
                break;
            case 429:
                hint = "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
                break;
            default:
                hint = "NovelAI API 요청에 실패했습니다.";
        }
        if (!detail.isEmpty()) hint += " " + detail;
        return new ApiException(statusCode, hint);
    }

    private static String extractErrorDetail(String body) {
        if (body == null || body.trim().isEmpty()) return "";
        String trimmed = body.trim();
        try {
            JSONObject json = new JSONObject(trimmed);
            Object message = json.opt("message");
            if (message == null || message == JSONObject.NULL) message = json.opt("error");
            if (message != null && message != JSONObject.NULL) trimmed = String.valueOf(message);
        } catch (Exception ignored) {
            // Non-JSON error bodies are still useful after truncation.
        }
        trimmed = trimmed.replaceAll("[\\r\\n\\t]+", " ").trim();
        return trimmed.length() > 320 ? trimmed.substring(0, 320) + "…" : trimmed;
    }

    private static void requireToken(String token) {
        if (token == null || token.trim().isEmpty()) {
            throw new IllegalArgumentException("저장된 API 키가 없습니다.");
        }
    }

    private static String requireModel(String model) {
        if ("nai-diffusion-5-full".equals(model)
                || "nai-diffusion-5-curated".equals(model)
                || "nai-diffusion-4-5-full".equals(model)) return model;
        throw new IllegalArgumentException("지원하지 않는 NovelAI 모델입니다.");
    }

    private static String requireSampler(String sampler) {
        if ("k_dpmpp_2m_sde".equals(sampler)
                || "k_euler_ancestral".equals(sampler)
                || "k_euler".equals(sampler)
                || "k_dpmpp_2s_ancestral".equals(sampler)
                || "k_dpmpp_2m".equals(sampler)
                || "k_dpmpp_sde".equals(sampler)) return sampler;
        throw new IllegalArgumentException("지원하지 않는 샘플러입니다.");
    }

    private static void validateDimensions(int width, int height) {
        long pixels = (long) width * height;
        if (width < 64 || height < 64 || width > 2048 || height > 2048
                || width % 64 != 0 || height % 64 != 0 || pixels > 3_145_728L) {
            throw new IllegalArgumentException("해상도는 64 배수이며 총 3,145,728픽셀 이하여야 합니다.");
        }
    }

    private static String sanitizePrompt(String prompt) {
        return prompt == null ? "" : prompt.replace("\\", "");
    }

    private static JSONObject center(double x, double y) throws Exception {
        JSONObject center = new JSONObject();
        center.put("x", x);
        center.put("y", y);
        return center;
    }

    private static double normalizedCoordinate(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return 0.5;
        return Math.max(0.0, Math.min(1.0, value));
    }

    private static boolean canFallback(int status) {
        return status == 404 || status == 405 || status == 410 || status >= 500;
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static double clamp(double value, double min, double max) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return min;
        return Math.max(min, Math.min(max, value));
    }

    private static boolean isZip(byte[] data) {
        return data.length >= 4 && data[0] == 'P' && data[1] == 'K'
                && data[2] == 3 && data[3] == 4;
    }

    private static boolean isPng(byte[] data) {
        return data.length >= 8 && (data[0] & 0xff) == 0x89 && data[1] == 'P'
                && data[2] == 'N' && data[3] == 'G';
    }

    private static boolean isWebp(byte[] data) {
        return data.length >= 12 && data[0] == 'R' && data[1] == 'I'
                && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P';
    }

    private static boolean isJpeg(byte[] data) {
        return data.length >= 3 && (data[0] & 0xff) == 0xff
                && (data[1] & 0xff) == 0xd8 && (data[2] & 0xff) == 0xff;
    }

    static final class GenerationResult {
        final byte[] imageBytes;
        final String mimeType;
        final String fileName;
        final long seed;
        final String model;

        GenerationResult(byte[] imageBytes, String mimeType, String fileName, long seed, String model) {
            this.imageBytes = imageBytes;
            this.mimeType = mimeType;
            this.fileName = fileName;
            this.seed = seed;
            this.model = model;
        }
    }

    private static final class RawResponse {
        final byte[] body;
        final String contentType;

        RawResponse(byte[] body, String contentType) {
            this.body = body;
            this.contentType = contentType;
        }
    }

    private static final class ImagePayload {
        final byte[] bytes;
        final String mimeType;
        final String extension;

        ImagePayload(byte[] bytes, String mimeType, String extension) {
            this.bytes = bytes;
            this.mimeType = mimeType;
            this.extension = extension;
        }
    }

    static final class ApiException extends Exception {
        final int statusCode;

        ApiException(int statusCode, String message) {
            super(message);
            this.statusCode = statusCode;
        }
    }
}
