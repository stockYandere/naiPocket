#!/usr/bin/env python3
"""Write apps/<app>/latest.json and history.json in a checkout of the myapps repository.

Used by .github/workflows/release.yml after the APK has been uploaded as a
release asset. The app's in-app updater reads latest.json.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
from pathlib import Path

HISTORY_LIMIT = 30


def changelog_notes(changelog: Path, version_name: str) -> str:
    """Body of the '## <version_name>' section (up to the next '## ')."""
    lines = changelog.read_text(encoding="utf-8").splitlines()
    body: list[str] = []
    inside = False
    for line in lines:
        if line.startswith("## "):
            if inside:
                break
            heading = line[3:].strip()
            inside = heading == version_name or heading.startswith(version_name + " ")
            continue
        if inside:
            body.append(line)
    return "\n".join(body).strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--myapps", required=True, type=Path)
    parser.add_argument("--app", default="nai-pocket")
    parser.add_argument("--package-name", required=True)
    parser.add_argument("--apk", required=True, type=Path)
    parser.add_argument("--version-name", required=True)
    parser.add_argument("--version-code", required=True, type=int)
    parser.add_argument("--apk-url", required=True)
    parser.add_argument("--changelog", required=True, type=Path)
    args = parser.parse_args()

    if not re.match(r"^https://", args.apk_url):
        raise SystemExit("apk url must be https")
    data = args.apk.read_bytes()
    entry = {
        "app": args.app,
        "packageName": args.package_name,
        "versionCode": args.version_code,
        "versionName": args.version_name,
        "apkUrl": args.apk_url,
        "sha256": hashlib.sha256(data).hexdigest(),
        "size": len(data),
        "minSdk": 23,
        "publishedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "notes": changelog_notes(args.changelog, args.version_name),
    }

    folder = args.myapps / "apps" / args.app
    folder.mkdir(parents=True, exist_ok=True)
    latest = folder / "latest.json"
    if latest.exists():
        previous = json.loads(latest.read_text(encoding="utf-8"))
        if int(previous.get("versionCode", 0)) >= args.version_code:
            raise SystemExit(f"versionCode {args.version_code} is not newer than published {previous.get('versionCode')}")
    latest.write_text(json.dumps(entry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    history_file = folder / "history.json"
    history = json.loads(history_file.read_text(encoding="utf-8")) if history_file.exists() else []
    history = [entry] + [h for h in history if h.get("versionCode") != args.version_code]
    history_file.write_text(json.dumps(history[:HISTORY_LIMIT], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: entry[k] for k in ("versionName", "versionCode", "sha256", "size")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
