# NAI Pocket: Rust 네이티브 코어

v0.11.39부터 Java로 작성되어 있던 앱 로직을 Rust 크레이트(`rust/`)로 옮겼습니다.
WebView UI(`app/src/main/assets`)와 JS ↔ 네이티브 브리지(`window.AndroidNovelAI.*`, `window.NAIApp.on*` 콜백)는 **바뀌지 않았습니다.** 그래서 기존 화면과 동작이 그대로 유지됩니다.

## 별도 앱으로 설치됨

Rust 버전은 기존 Java 버전의 업데이트가 아니라 **별도 앱**입니다. 두 앱을 한 폰에 같이 설치할 수 있습니다.

| | Java 버전 | Rust 버전 |
|---|---|---|
| 앱 ID | `com.example.novelaiaccount` | `com.example.novelaiaccount.r` |
| 앱 이름 | NAI Pocket | NAI Pocket(R) |
| 버전 | 0.11.39 | 0.11.43(R) 등 |
| APK | `v0.11.39-NAI-Pocket.apk` | `v0.11.39(r)-NAI-Pocket.apk` |

Java 클래스 패키지(`com.example.novelaiaccount`)와 JNI 심볼은 그대로 두고, 빌드할 때 앱 ID만 바꿉니다(`aapt2 --rename-manifest-package`, Gradle은 `applicationId`).

앱 데이터는 앱마다 따로 저장되므로 Java 버전의 API 키, 초안, 설정, 보관함은 Rust 버전으로 넘어오지 않습니다. 처음 실행할 때 API 키를 다시 입력해야 합니다. (`LegacyPreferences`는 같은 앱 ID 안에서만 동작합니다.) 갤러리 저장 폴더(`Pictures/NAI Pocket`)는 두 앱이 같이 쓰며, 같은 이름의 파일이 생기면 Android가 이름 뒤에 번호를 붙입니다.

## 구조

```
WebView (HTML/JS, 변경 없음)
   │  window.AndroidNovelAI.*            ▲ window.NAIApp.on*(...)
   ▼                                     │
MainActivity.AccountBridge (Java, 위임만 함)
   │  NativeCore.* (JNI)                 │ NativePlatform 콜백
   ▼                                     │
libnai_pocket.so (Rust) ─────────────────┘
```

| 영역 | 이전 (Java) | 현재 |
|---|---|---|
| NovelAI API 요청/검증/응답 해석(ZIP 포함) | `NovelAIClient.java` | `rust/src/client.rs` |
| 생성 이미지 보관함, 썸네일, 기록 정보 | `GeneratedImageCache.java` | `rust/src/cache.rs` |
| 공유받은 원본 이미지 전달 | `SharedImageFiles.java` | `rust/src/transfer.rs` |
| 초안/자주 쓰는 단어/랜덤/시드 설정 저장 | `SharedPreferences` | `rust/src/store.rs` (원자적 파일 저장) |
| 메타데이터 압축 해제(zlib/gzip/raw) | `MainActivity` | `rust/src/metadata.rs` |
| 브리지 로직, 백그라운드 작업 스레드, 갤러리 파일명 규칙 | `MainActivity.AccountBridge` | `rust/src/app.rs` |
| JNI 진입점 / Java 콜백 | - | `rust/src/jni_bridge.rs` |

Java에 남은 것은 Android 프레임워크로만 할 수 있는 부분입니다.

- `MainActivity`: Activity/WebView, 인텐트(공유·갤러리 선택), 뒤로가기, 권한, 시스템 설정 열기
- `NativePlatform` 구현: Android Keystore 토큰 암호화(`SecureTokenStore`), MediaStore 갤러리 저장, `content://` 파일 디스크립터 열기, APK asset 읽기
- `AutoGenerationService`: 포그라운드 서비스 알림, wake lock
- `LegacyPreferences`: 이전 버전 `SharedPreferences` 값을 첫 실행 때 Rust 저장소로 한 번 옮김(덮어쓰지 않음)

## 동작 차이

- **썸네일 형식**: Rust `image` 크레이트에는 손실 WebP 인코더가 없어서, 새 썸네일은 256px JPEG(품질 82)로 만듭니다. 이전 버전이 만든 `.webp` 썸네일은 그대로 사용합니다. 원본 이미지는 바뀌지 않습니다.
- **설정 저장 위치**: `files/native_store/*.json`. 기존 값은 첫 실행 때 자동으로 옮겨집니다.
- 보관함 폴더(`files/generated_image_archive*`)와 공유 이미지 폴더(`cache/pocket-transfer`)는 이전과 같아서 기존 기록이 그대로 보입니다.
- 오류 메시지, 요청 JSON 구조, 검증 규칙(시드 0~4294967295, 해상도, 모델/샘플러 목록 등)은 Java 구현과 같습니다.

## 빌드

필요한 것: Rust, Android NDK, `cargo-ndk`, Android SDK(build-tools, platform 36), Node.js(UI 테스트용)

```bash
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
cargo install cargo-ndk
export ANDROID_NDK_HOME=/path/to/android-sdk/ndk/<version>

# Rust 테스트 → .so 빌드 → Java/dex → JS 테스트 → 서명된 APK (dist/)
tools/build_release.sh /path/to/android.jar /path/to/build-tools/<version>
```

ABI는 기본으로 `arm64-v8a armeabi-v7a x86_64`를 빌드합니다. `NAI_ABIS="arm64-v8a"`처럼 지정하면 그 ABI만 빌드합니다.

Gradle로 빌드할 때는 먼저 `.so`를 만들어 두면 됩니다. AGP는 `app/src/main/jniLibs`를 자동으로 포함합니다.

```bash
(cd rust && cargo ndk -t arm64-v8a -t armeabi-v7a -t x86_64 --platform 23 -o ../app/src/main/jniLibs build --release)
```

## 앱 내 업데이트와 자동 배포

- 앱은 `https://raw.githubusercontent.com/stockYandere/myapps/main/apps/nai-pocket/latest.json`을 확인합니다(`AppUpdater.MANIFEST_URL`).
- 새 버전이 있으면 Rust 코어(`rust/src/updater.rs`)가 APK를 받아 크기와 SHA-256을 검증하고, Java(`AppUpdater`)가 Android `PackageInstaller`로 설치 화면을 띄웁니다.
- 서명: 전용 키 `release-signing.p12`(PKCS12, 비밀번호로 암호화)와 키 교체 증명 `signing.lineage`(디버그 키 → 전용 키)로 서명합니다. 비밀번호는 Actions 비밀 값 `SIGNING_KEY_PASSWORD`, 로컬 빌드는 환경 변수 `NAI_SIGNING_PASSWORD`로 넘깁니다. **비밀번호를 잃어버리면 이후 업데이트를 만들 수 없으니 따로 보관하세요.** `signing.keystore`(디버그 키)는 키 교체 증명과 Android 6~8용 서명에만 쓰입니다.

새 버전 배포:

```bash
tools/bump_version.sh 0.11.41        # versionName 0.11.41(r), versionCode +1
# CHANGELOG.md 맨 위에 "## 0.11.41(r)" 항목 작성 (앱 업데이트 창과 릴리스 설명에 표시됨)
git commit -am "0.11.41(r)"
git push origin main                # 버전이 바뀐 커밋 → .github/workflows/release.yml 실행
```

태그(`v0.11.41r`)를 push하거나 Actions 탭의 "Run workflow"를 눌러도 실행됩니다. 이미 배포된 버전이면 main push는 조용히 건너뜁니다.

워크플로는 빌드·테스트 후 myapps에 `nai-pocket-v0.11.41r` 릴리스(APK)를 만들고 `apps/nai-pocket/latest.json`, `history.json`을 갱신합니다.

필요한 설정(한 번만): naiPocket 저장소 Settings → Secrets and variables → Actions에 `MYAPPS_TOKEN`(myapps에만 "Contents: Read and write" 권한을 준 fine-grained 토큰)과 `SIGNING_KEY_PASSWORD`(전용 키 비밀번호) 추가.

## 테스트

```bash
cd rust && cargo test        # Rust 단위 테스트 23개 (Java 테스트 SeedValidationTest, SharedImageFilesTest 이식 포함)
node tests/ui-smoke.js       # 기존 JS 테스트
```
