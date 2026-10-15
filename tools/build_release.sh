#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Full resource/manifest build: image receiving requires a new intent filter.
NAI_ANDROID_JAR="${1:?Android SDK android.jar is required}"
NAI_BUILD_TOOLS="${2:?Android build-tools directory is required}"
# Rust core (libnai_pocket.so): needs ANDROID_NDK_HOME, the Android rustup targets and cargo-ndk.
: "${ANDROID_NDK_HOME:?ANDROID_NDK_HOME must point to an Android NDK}"
NAI_ABIS="${NAI_ABIS:-arm64-v8a armeabi-v7a x86_64}"
# Rust build ships as its own app (not an update of com.example.novelaiaccount);
# Java classes and JNI symbols keep the original package.
NAI_APPLICATION_ID="com.example.novelaiaccount.r"
NAI_VERSION_NAME="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' app/src/main/AndroidManifest.xml)"
NAI_APK="dist/v${NAI_VERSION_NAME}-NAI-Pocket.apk"
(cd rust && cargo test --quiet)
rm -rf app/src/main/jniLibs
(cd rust && cargo ndk $(for abi in $NAI_ABIS; do printf -- '-t %s ' "$abi"; done) --platform 23 -o ../app/src/main/jniLibs build --release)
rm -rf build-release
mkdir -p build-release/classes build-release/dex build-release/generated dist
"$NAI_BUILD_TOOLS/aapt2" compile --dir app/src/main/res -o build-release/resources.zip
"$NAI_BUILD_TOOLS/aapt2" link -I "$NAI_ANDROID_JAR" --manifest app/src/main/AndroidManifest.xml -A app/src/main/assets --rename-manifest-package "$NAI_APPLICATION_ID" --min-sdk-version 23 --target-sdk-version 36 --java build-release/generated -o build-release/resources.apk build-release/resources.zip
java -m jdk.compiler/com.sun.tools.javac.Main -source 17 -target 17 -encoding UTF-8 -cp "$NAI_ANDROID_JAR" -d build-release/classes app/src/main/java/com/example/novelaiaccount/*.java build-release/generated/com/example/novelaiaccount/R.java
java -m jdk.jartool/sun.tools.jar.Main cf build-release/classes.jar -C build-release/classes .
"$NAI_BUILD_TOOLS/d8" --min-api 23 --lib "$NAI_ANDROID_JAR" --output build-release/dex build-release/classes.jar
for test in random-persistence seed-flow history-scroll history-viewer random-editing tag-tap-copyright random-group-details frequent-words prompt-characters prompt-set-characters prompt-set-results cleanup-favorites shared-image-import shared-prompt-set ui-smoke; do node "tests/$test.js"; done
cp build-release/resources.apk build-release/unsigned.apk
(cd build-release/dex && zip -q -u ../unsigned.apk classes.dex)
mkdir -p build-release/native/lib && cp -r app/src/main/jniLibs/. build-release/native/lib/
(cd build-release/native && zip -q -r -u ../unsigned.apk lib)
"$NAI_BUILD_TOOLS/zipalign" -f 4 build-release/unsigned.apk build-release/aligned.apk
"$NAI_BUILD_TOOLS/apksigner" sign --ks signing.keystore --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out "$NAI_APK" build-release/aligned.apk
"$NAI_BUILD_TOOLS/apksigner" verify --verbose --print-certs "$NAI_APK"
"$NAI_BUILD_TOOLS/zipalign" -c 4 "$NAI_APK"
