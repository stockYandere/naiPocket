#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
python3 tools/build_asset_release.py --source-root . --base-apk base-v0.11.25.apk --output dist/v0.11.39-NAI-Pocket.apk --keystore signing.keystore --old-version-name 0.11.25 --version-name 0.11.39 --version-code 91 --entry-asset v01139.html --old-entry-url file:///android_asset/v01123.html --entry-url file:///android_asset/v01139.html
