#!/usr/bin/env python3
"""
Copy your recordings into the layout the website expects:

    assets/audio/<word>/<language>.wav      e.g. assets/audio/bird/palauan.wav

Usage (run from the repo folder, or pass --repo). Give one option per language
folder you want to process (any of them, at least one):

    python3 organize_audio.py \\
        --ambonese-malay "/path/to/Ambon folder" \\
        --manado-malay   "/path/to/Manado folder" \\
        --javanese       "/path/to/Javanese folder" \\
        --palauan        "/path/to/Palauan folder" \\
        --pohnpeian      "/path/to/Pohnpeian folder" \\
        --chuukese       "/path/to/Chuukese folder" \\
        --kosraen        "/path/to/Kosraean folder"      (--kosraean also works)

Filenames it understands:
    pau_bird_suebek-el-charm.wav               (prefix_word_nativeword)
    jav-sun-matahari.m4a.wav                   (prefix-word-nativeword)
    BAHASA AMBON - AIR_water.m4a.mp4.wav       (nativeword_word)
Short codes (amb, xmm, jav, kos, chk, pau, pon) are labels and are ignored.
The English word is matched against assets/javascripts/data/words.json.

It also writes assets/javascripts/data/texts.json from the filenames (the text
shown in the popup). Existing entries in texts.json are kept, so your manual
edits are never overwritten (use --overwrite-text to rebuild them from the
filenames instead). Use --no-text to skip this.

Add --dry-run first to preview without copying anything.
Originals are never moved or changed (files are copied).
"""
import argparse, json, os, shutil, sys

EXTS = (".wav", ".mp4", ".m4a", ".mp3")
LANGUAGES = ["ambonese-malay", "manado-malay", "javanese", "palauan", "pohnpeian", "chuukese", "kosraen"]
# short codes used at the start/middle of filenames (e.g. pau_bird_..., cry_chk_...).
# They are labels, not part of the word, so they are never put in texts.json.
PREFIXES = {"amb", "xmm", "mnd", "mdo", "jav", "pau", "pon", "chk", "chu", "kos"}


def stem(name):
    """Strip every audio extension: 'X_water.m4a.mp4.wav' -> 'X_water'."""
    base = name
    while True:
        root, ext = os.path.splitext(base)
        if ext.lower() in EXTS:
            base = root
        else:
            return base


def parse(language_id, filename, words):
    """Return (word_id, native_text) or (None, reason)."""
    base = stem(filename)
    # 'pau_bird_native' uses underscores; 'jav-sun-matahari' uses hyphens
    sep = "_" if "_" in base else "-"
    t = [x.strip() for x in base.split(sep)]
    last = len(t) - 1
    if language_id == "ambonese-malay" or " - " in t[0]:
        order = [last] + list(range(last))
    else:
        order = [1] + [last] + [i for i in range(last + 1) if i not in (1, last)]
    for i in order:
        if 0 <= i <= last and t[i].lower() in words:
            word = t[i].lower()
            keep = lambda toks: sep.join(x for x in toks if x.lower() not in PREFIXES)
            after = keep(t[i + 1:])
            head = "_".join(t[:i])
            has_header = " - " in head          # 'BAHASA AMBON - AIR' style
            before = keep([head.rsplit(" - ", 1)[-1].strip()] if has_header else t[:i])
            if after:                         # pau_bird_suebek-el-charm
                text = after
            elif has_header or language_id == "ambonese-malay" or (i == last and i != 1):
                text = before                 # BAHASA AMBON - AIR_water
            else:                             # pau_bird  (no native word given)
                text = ""
            return word, text
    return None, "no known word found"


def looks_like_wav(path):
    with open(path, "rb") as f:
        head = f.read(12)
    return head[:4] == b"RIFF" and head[8:12] == b"WAVE"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for lang in LANGUAGES:
        names = ["--" + lang] + (["--kosraean"] if lang == "kosraen" else [])
        ap.add_argument(*names, dest=lang.replace("-", "_"), metavar="DIR")
    ap.add_argument("--repo", default=".", help="repo folder (default: current folder)")
    ap.add_argument("--no-text", action="store_true", help="don't create/update texts.json")
    ap.add_argument("--overwrite-text", action="store_true",
                    help="replace existing texts.json entries for the files processed (fixes wrong text)")
    ap.add_argument("--dry-run", action="store_true", help="show what would happen, copy nothing")
    a = ap.parse_args()

    sources = {l: getattr(a, l.replace("-", "_")) for l in LANGUAGES if getattr(a, l.replace("-", "_"))}
    if not sources:
        ap.error("give at least one language folder, e.g. --palauan \"/path/to/folder\"")

    words_json = os.path.join(a.repo, "assets", "javascripts", "data", "words.json")
    if not os.path.isfile(words_json):
        sys.exit(f"Can't find {words_json}\nRun this from the repo folder or pass --repo.")
    words = {w["id"] for w in json.load(open(words_json, encoding="utf-8"))}
    dest_root = os.path.join(a.repo, "assets", "audio")

    found = {}      # (word, language) -> (source path, native text)
    problems = []

    for lang, folder in sources.items():
        if not os.path.isdir(folder):
            sys.exit(f"Folder not found for {lang}: {folder}")
        for name in sorted(os.listdir(folder)):
            path = os.path.join(folder, name)
            if not os.path.isfile(path) or not name.lower().endswith(".wav"):
                continue
            word, text = parse(lang, name, words)
            if word is None:
                problems.append(f"[{lang}] {text}: {name}")
                continue
            if (word, lang) in found:
                problems.append(f"[{lang}] duplicate for '{word}': {name}  (keeping the first one)")
                continue
            if not looks_like_wav(path):
                problems.append(f"[{lang}] not a real WAV file (may not play in browsers): {name}")
            found[(word, lang)] = (path, text)

    for (word, lang), (src, _) in sorted(found.items()):
        dst = os.path.join(dest_root, word, lang + ".wav")
        print(("WOULD COPY " if a.dry_run else "COPY ") + f"{os.path.basename(src)}\n      -> {dst}")
        if not a.dry_run:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)

    if not a.no_text:
        texts_path = os.path.join(a.repo, "assets", "javascripts", "data", "texts.json")
        texts = {}
        if os.path.isfile(texts_path):
            texts = json.load(open(texts_path, encoding="utf-8"))
        added = 0
        for (word, lang), (_, t) in sorted(found.items()):
            if t and (a.overwrite_text or not texts.get(word, {}).get(lang)):
                texts.setdefault(word, {})[lang] = t
                added += 1
        print(f"\ntexts.json: {added} text(s) {'would be ' if a.dry_run else ''}added from filenames.")
        if not a.dry_run:
            with open(texts_path, "w", encoding="utf-8") as f:
                json.dump(texts, f, ensure_ascii=False, indent=2)

    missing = [f"{w}/{l}.wav" for w in sorted(words) for l in sources if (w, l) not in found]
    print(f"\n{len(found)} of {len(words) * len(sources)} files {'found' if a.dry_run else 'copied'} "
          f"(for the {len(sources)} language folder(s) you gave).")
    if missing:
        print(f"\nMissing ({len(missing)}):")
        for m in missing: print("  -", m)
    if problems:
        print(f"\nCheck these ({len(problems)}):")
        for p in problems: print("  !", p)


if __name__ == "__main__":
    main()
