"""
web/takes/ ディレクトリに配置した試聴用音源 (.mp3 / .wav / .ogg) をスキャンし、
web/takes/manifest.json を自動生成するユーティリティ。
"""

import json
import os


def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    takes_dir = os.path.join(root_dir, "web", "takes")
    os.makedirs(takes_dir, exist_ok=True)

    exts = (".mp3", ".wav", ".ogg", ".m4a")
    files = sorted(
        f for f in os.listdir(takes_dir)
        if f.lower().endswith(exts) and not f.startswith(".")
    )

    manifest_path = os.path.join(takes_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"takes": files}, f, ensure_ascii=False, indent=2)

    print(f"Registered {len(files)} take(s) in {manifest_path}: {files}")


if __name__ == "__main__":
    main()
