#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Full resource/manifest build: image receiving requires a new intent filter.
NAI_ANDROID_JAR="${1:?Android SDK android.jar is required}"
NAI_BUILD_TOOLS="${2:?Android build-tools directory is required}"
rm -rf build-release
mkdir -p build-release/classes build-release/dex build-release/generated build-release/test-classes dist
"$NAI_BUILD_TOOLS/aapt2" compile --dir app/src/main/res -o build-release/resources.zip
"$NAI_BUILD_TOOLS/aapt2" link -I "$NAI_ANDROID_JAR" --manifest app/src/main/AndroidManifest.xml -A app/src/main/assets --min-sdk-version 23 --target-sdk-version 36 --java build-release/generated -o build-release/resources.apk build-release/resources.zip
java -m jdk.compiler/com.sun.tools.javac.Main -source 17 -target 17 -encoding UTF-8 -cp "$NAI_ANDROID_JAR" -d build-release/classes app/src/main/java/com/example/novelaiaccount/*.java build-release/generated/com/example/novelaiaccount/R.java
java -m jdk.jartool/sun.tools.jar.Main cf build-release/classes.jar -C build-release/classes .
"$NAI_BUILD_TOOLS/d8" --min-api 23 --lib "$NAI_ANDROID_JAR" --output build-release/dex build-release/classes.jar
for test in random-persistence seed-flow history-scroll history-viewer random-editing tag-tap-copyright random-group-details frequent-words prompt-characters prompt-set-characters prompt-set-results cleanup-favorites shared-image-import shared-prompt-set ui-smoke; do node "tests/$test.js"; done
java -m jdk.compiler/com.sun.tools.javac.Main -cp "build-release/classes:$NAI_ANDROID_JAR" -d build-release/test-classes tests/SeedValidationTest.java tests/SharedImageFilesTest.java
java -cp "build-release/test-classes:build-release/classes:$NAI_ANDROID_JAR" com.example.novelaiaccount.SeedValidationTest
java -cp "build-release/test-classes:build-release/classes" com.example.novelaiaccount.SharedImageFilesTest
cp build-release/resources.apk build-release/unsigned.apk
(cd build-release/dex && zip -q -u ../unsigned.apk classes.dex)
"$NAI_BUILD_TOOLS/zipalign" -f 4 build-release/unsigned.apk build-release/aligned.apk
"$NAI_BUILD_TOOLS/apksigner" sign --ks signing.keystore --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out dist/v0.11.39-NAI-Pocket.apk build-release/aligned.apk
"$NAI_BUILD_TOOLS/apksigner" verify --verbose --print-certs dist/v0.11.39-NAI-Pocket.apk
"$NAI_BUILD_TOOLS/zipalign" -c 4 dist/v0.11.39-NAI-Pocket.apk
