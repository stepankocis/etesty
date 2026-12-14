#!/usr/bin/env python3
"""Převede questions.json na data.js (window.QUESTIONS = [...];).

Použití:  python3 build_data.py [vstup.json] [výstup.js]
Výchozí:  questions.json -> data.js ve stejné složce jako tento skript.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# Volitelné přejmenování médií (deduplikace + AVIF), viz media_map.json.
MEDIA_MAP = {}
_map_path = os.path.join(HERE, "media_map.json")
if os.path.exists(_map_path):
    with open(_map_path, encoding="utf-8") as fh:
        MEDIA_MAP = json.load(fh)


def clean_text(s):
    if not s:
        return ""
    s = s.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.strip() for line in s.split("\n")]
    return "\n".join(lines).strip()


def media(m):
    if not m or not m.get("mediaUrl"):
        return None
    name = m["mediaUrl"].rsplit("/", 1)[-1]
    name = MEDIA_MAP.get(name, name)
    fmt = (m.get("mediaFormatCode") or "").lower()
    kind = "video" if "video" in fmt or name.lower().endswith(".mp4") else "image"
    return {"f": name, "t": kind}


def convert(q):
    answers = []
    for a in q.get("questionAnswers") or []:
        texts = a.get("multilingualAnswerTexts") or {}
        answers.append({
            "id": a["answerId"],
            "text": clean_text(texts.get("cs", "")),
            "m": media(a.get("mediaContent")),
        })
    return {
        "id": q["id"],
        "code": q.get("questionCode") or "",
        "text": clean_text(q.get("questionText")),
        "pts": int(q.get("pointsCount") or 0),
        "scope": (q.get("_scope") or "").strip(),
        "cats": list(q.get("_categories") or []),
        "ok": q["correctAnswerId"],
        "m": media(q.get("mediaContent")),
        "a": answers,
    }


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "questions.json")
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "data.js")
    with open(src, encoding="utf-8") as fh:
        raw = json.load(fh)

    out, skipped, seen = [], 0, set()
    for q in raw:
        try:
            item = convert(q)
        except (KeyError, TypeError, ValueError):
            skipped += 1
            continue
        if item["id"] in seen:
            continue
        if item["ok"] not in [a["id"] for a in item["a"]] or len(item["a"]) < 2:
            skipped += 1
            continue
        seen.add(item["id"])
        out.append(item)

    body = json.dumps(out, ensure_ascii=True, separators=(",", ":"))
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Vygenerováno skriptem build_data.py – neupravujte ručně. */\n")
        fh.write("window.QUESTIONS = " + body + ";\n")

    with_media = sum(1 for q in out if q["m"] or any(a["m"] for a in q["a"]))
    print(f"Zapsáno {len(out)} otázek do {dst} (s médii: {with_media}, přeskočeno: {skipped}).")

    # Přiřazení otázek k tématům sekce Učení (learn/tags.js).
    tagger = os.path.join(HERE, "tools", "tag_questions.py")
    if os.path.exists(tagger):
        import subprocess
        r = subprocess.run([sys.executable, tagger, src], cwd=HERE)
        if r.returncode != 0:
            print("Pozor: tools/tag_questions.py skončil chybou – zkontrolujte learn/coverage.md.")


if __name__ == "__main__":
    main()
