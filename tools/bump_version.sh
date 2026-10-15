#!/usr/bin/env bash
# Sets the app version for the next release.
#   tools/bump_version.sh 0.11.41      -> versionName 0.11.41(r), versionCode +1
# Then add a "## 0.11.41(r)" section to CHANGELOG.md, commit, and push the tag
# printed at the end; the Release workflow builds and publishes the APK.
set -euo pipefail
cd "$(dirname "$0")/.."
version="${1:?usage: tools/bump_version.sh <version, e.g. 0.11.41>}"
[[ "$version" =~ ^[0-9]+(\.[0-9]+)*$ ]] || { echo "version must look like 0.11.41" >&2; exit 1; }
manifest=app/src/main/AndroidManifest.xml
gradle=app/build.gradle.kts
code="$(sed -n 's/.*android:versionCode="\([0-9]*\)".*/\1/p' "$manifest")"
next=$((code + 1))
sed -i "s/android:versionCode=\"$code\"/android:versionCode=\"$next\"/; s/android:versionName=\"[^\"]*\"/android:versionName=\"$version(r)\"/" "$manifest"
sed -i "s/versionCode = $code/versionCode = $next/; s/versionName = \"[^\"]*\"/versionName = \"$version(r)\"/" "$gradle"
echo "versionCode $code -> $next, versionName $version(r)"
echo "Next: update CHANGELOG.md, commit, then: git tag v${version}r && git push origin main v${version}r"
