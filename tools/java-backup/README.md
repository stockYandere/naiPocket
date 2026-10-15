# Java 버전 백업 도구 (0.11.39-backup)

이전 Java 버전 NAI Pocket(`com.example.novelaiaccount`)에 남아 있는 랜덤 목록·즐겨찾기·프리셋·자주 쓰는 문구를
NAI Pocket (r)로 옮기기 위한 일회용 업데이트입니다.

- 기존 앱과 같은 서명 키로 서명되어 **업데이트로 설치**되며 기존 데이터는 그대로 남습니다.
- 실행하면 `다운로드/NAI-Pocket-backup-<날짜>.json`을 저장하고 안내창을 띄웁니다.
- (r) 앱의 4번 화면 → 랜덤 분류 '관리' → **백업 가져오기**에서 그 파일을 고르면 지금 목록에 추가됩니다
  (`app/src/main/assets/backup-import.js`).

빌드 방법: 커밋 `f3d1172`(Java 원본)에 `BackupExporter.java`를 추가하고 `MainActivity.onCreate` 끝에
`BackupExporter.run(this);` 한 줄, 매니페스트 versionCode 92 / versionName `0.11.39-backup`으로 바꾼 뒤
aapt2 → javac → d8 → apksigner(`signing.keystore`) 순서로 빌드합니다.
