package com.example.novelaiaccount;

public final class SeedValidationTest {
    public static void main(String[] args) {
        Object[] valid = {0, 42L, 2147483648L, 3000000000L, 4294967295L, "4294967295"};
        for (Object value : valid) {
            long expected = Long.parseLong(String.valueOf(value));
            if (NovelAIClient.parseSeed(value) != expected) throw new AssertionError("Seed changed: " + value);
        }
        Object[] invalid = {null, "", -1, 4294967296L, 1.5, "1e4", "0x10", true};
        for (Object value : invalid) {
            try {
                NovelAIClient.parseSeed(value);
                throw new AssertionError("Invalid seed accepted: " + value);
            } catch (IllegalArgumentException expected) {}
        }
        System.out.println("Native seed validation passed: exact unsigned 32-bit values and invalid input rejection.");
    }
}
