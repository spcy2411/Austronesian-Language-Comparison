#!/usr/bin/env python3
"""
Copy your recordings into the layout the website expects:

    assets/audio/<word>/<language>.wav      e.g. assets/audio/bird/palauan.wav

Usage (run from the repo folder, or pass --repo):

    python3 organize_audio.py \
        --ambonese-malay "/path/to/Ambon folder" \
        --palauan        "/path/to/Palauan folder" \
        --pohnpeian      "/path/to/Pohnpeian folder"

Add --dry-run first to preview without copying anything.
Originals are never moved or changed (files are copied).
"""
import argparse, json, os, shutil, sys

EXTS = (".wav", ".mp4", ".m4a", ".mp3")


def stem(name):
    """Strip every audio extension: 'X_water.m4a.mp4.wav' -> 'X_water'."""
    base = name
    while True:
        root, ext = os.path.splitext(base)
        if ext.lower() in EXTS:
            base = root
        else:
            return base


def word_from(language_id, filename):
    tokens = stem(filename).split("_")
    if language_id == "ambonese-malay":
        # 'BAHASA AMBON - AIR_water'  -> English word is the last part
        return tokens[-1].strip().lower()
    # 'pau_bird_suebek-el-charm' / 'pon_bird_menpihr' -> English word is the 2nd part
    return tokens[1].strip().lower() if len(tokens) > 1 else ""


def looks_like_wav(path):
    with open(path, "rb") as f:
        head = f.read(12)
    return head[:4] == b"RIFF" and head[8:12] == b"WAVE"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ambonese-malay", required=True, metavar="DIR")
    ap.add_argument("--palauan", required=True, metavar="DIR")
    ap.add_argument("--pohnpeian", required=True, metavar="DIR")
    ap.add_argument("--repo", default=".", help="repo folder (default: current folder)")
    ap.add_argument("--dry-run", action="store_true", help="show what would happen, copy nothing")
    a = ap.parse_args()

    words_json = os.path.join(a.repo, "assets", "javascripts", "data", "words.json")
    if not os.path.isfile(words_json):
        sys.exit(f"Can't find {words_json}\nRun this from the repo folder or pass --repo.")
    words = {w["id"] for w in json.load(open(words_json, encoding="utf-8"))}
    dest_root = os.path.join(a.repo, "assets", "audio")

    sources = {"ambonese-malay": a.ambonese_malay, "palauan": a.palauan, "pohnpeian": a.pohnpeian}
    found = {}      # (word, language) -> source path
    problems = []

    for lang, folder in sources.items():
        if not os.path.isdir(folder):
            sys.exit(f"Folder not found for {lang}: {folder}")
        for name in sorted(os.listdir(folder)):
            path = os.path.join(folder, name)
            if not os.path.isfile(path) or not name.lower().endswith(".wav"):
                continue
            word = word_from(lang, name)
            if word not in words:
                problems.append(f"[{lang}] can't match a word in: {name}  (read '{word}')")
                continue
            if (word, lang) in found:
                problems.append(f"[{lang}] duplicate for '{word}': {name}  (keeping the first one)")
                continue
            if not looks_like_wav(path):
                problems.append(f"[{lang}] not a real WAV file (may not play in browsers): {name}")
            found[(word, lang)] = path

    for (word, lang), src in sorted(found.items()):
        dst = os.path.join(dest_root, word, lang + ".wav")
        print(("WOULD COPY " if a.dry_run else "COPY ") + f"{os.path.basename(src)}\n      -> {dst}")
        if not a.dry_run:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)

    missing = [f"{w}/{l}.wav" for w in sorted(words) for l in sources if (w, l) not in found]
    print(f"\n{len(found)} of {len(words) * len(sources)} files {'found' if a.dry_run else 'copied'}.")
    if missing:
        print(f"\nMissing ({len(missing)}):")
        for m in missing: print("  -", m)
    if problems:
        print(f"\nCheck these ({len(problems)}):")
        for p in problems: print("  !", p)


if __name__ == "__main__":
    main()
