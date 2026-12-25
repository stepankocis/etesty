#!/usr/bin/env python3
"""Sestaví nasaditelnou verzi webu do dist/ (zdrojové soubory nemění).

Použití:  python3 tools/build_dist.py [--precompress] [--no-minify] [--out DIR]

Co dělá:
  * JS: data.js zvlášť (UTF-8 místo \\uXXXX, doplněné rozměry médií), jádro aplikace v jednom souboru
    a Učení (widgety + výklad, ~85 % kódu) jako samostatný soubor, který se načte až při otevření Učení.
    Stejně tak 3D scéna úvodní stránky (home/scene.js a její podklady): stáhne se až po vykreslení textu.
  * CSS: všechny styly v jednom souboru; písma a obrázky, na které odkazují, se kopírují do assets/ s hashem v názvu.
  * Minifikace přes esbuild (lokální `esbuild`, jinak `npx esbuild`); když není k dispozici, přeskočí se.
  * Názvy assets/*.js|css obsahují hash obsahu → smí se cachovat napořád (immutable).
  * Do dist/media kopíruje jen média, na která data odkazují (hardlink, když to jde).
  * Zapíše _headers (Netlify, Cloudflare Pages) a .htaccess (Apache) s cache a bezpečnostními hlavičkami.
  * --precompress: vedle textových souborů zapíše .gz a .br (pro nginx gzip_static/brotli_static, Caddy …).

Pořadí skriptů i stylů se čte z index.html, takže nový soubor stačí přidat tam.
"""
import argparse
import base64
import gzip
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESBUILD_VERSION = "0.24.2"
# Soubory z learn/, které aplikace potřebuje hned (domovská obrazovka, odkazy „Proč? → téma“).
LEARN_EAGER = {"learn/taxonomy.js", "learn/core.js", "learn/tags.js"}
# 3D scéna úvodní stránky; home/home.js (texty a rozvržení) zůstává v hlavním souboru.
SCENE = {"home/car-data.js", "home/world-data.js", "home/scene.js"}
# Písma, která jsou vidět hned po otevření: stáhnou se souběžně se styly, aby text neproblikl.
PRELOAD_FONTS = ("special-gothic", "special-gothic-expanded")
TEXT_EXT = (".html", ".js", ".css", ".svg", ".json")


def log(msg):
    print(msg, flush=True)


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        return fh.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def short_hash(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]


# ---------- minifikace ----------

def esbuild_cmd():
    local = shutil.which("esbuild")
    cmd = [local] if local else (["npx", "--yes", "esbuild@" + ESBUILD_VERSION] if shutil.which("npx") else None)
    if cmd:  # npx bez internetu esbuild nestáhne – pak raději bez minifikace než chyba
        try:
            subprocess.run(cmd + ["--version"], capture_output=True, check=True, timeout=120, cwd=ROOT)
        except (OSError, subprocess.SubprocessError):
            return None
    return cmd


def minify(code, loader, cmd):
    """Bez --format: esbuild jen zmenší kód a nechá globální jména (window.Learn, …) beze změny."""
    if not cmd:
        return code
    r = subprocess.run(cmd + ["--minify", "--loader=" + loader, "--charset=utf8",
                              "--legal-comments=none", "--log-level=error"],
                       input=code.encode("utf-8"), capture_output=True, cwd=ROOT)
    if r.returncode != 0:
        sys.exit("esbuild selhal (%s):\n%s" % (loader, r.stderr.decode("utf-8", "replace")))
    return r.stdout.decode("utf-8")


# ---------- data a média ----------

def load_questions():
    m = re.search(r"^window\.QUESTIONS\s*=\s*(\[.*\])\s*;?\s*\Z", read("data.js"), re.S | re.M)
    data = json.loads(m.group(1)) if m else None
    if not isinstance(data, list):
        sys.exit("data.js nemá očekávaný tvar `window.QUESTIONS = [...];` – spusťte python3 build_data.py.")
    return data


def probe(path):
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0",
                            "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", path],
                           capture_output=True, text=True, timeout=30)
        w, h = r.stdout.strip().splitlines()[0].split("x")[:2]
        return int(w), int(h)
    except Exception:
        return None


def media_refs(questions):
    refs = []
    for q in questions:
        if q.get("m"):
            refs.append(q["m"])
        for a in q.get("a") or []:
            if a.get("m"):
                refs.append(a["m"])
    return refs


def build_data(questions, out_media):
    refs = media_refs(questions)
    names = sorted({m["f"] for m in refs})
    present = [n for n in names if os.path.isfile(os.path.join(ROOT, "media", n))]
    missing = sorted(set(names) - set(present))

    dims = {}
    if shutil.which("ffprobe"):
        with ThreadPoolExecutor(max_workers=8) as ex:
            for n, d in zip(present, ex.map(lambda n: probe(os.path.join(ROOT, "media", n)), present)):
                if d:
                    dims[n] = d
    else:
        log("  ! ffprobe chybí – obrázky budou bez rozměrů (stránka může při načítání poskočit)")
    for m in refs:
        d = dims.get(m["f"])
        if d:
            m["w"], m["h"] = d

    os.makedirs(out_media, exist_ok=True)
    for n in present:
        src, dst = os.path.join(ROOT, "media", n), os.path.join(out_media, n)
        try:
            os.link(src, dst)
        except OSError:
            shutil.copy2(src, dst)

    unused = len([f for f in os.listdir(os.path.join(ROOT, "media")) if not f.startswith(".")]) - len(present)
    log("  média: %d zkopírováno, %d s rozměry, %d nepoužitých vynecháno, %d chybí"
        % (len(present), len(dims), unused, len(missing)))
    for n in missing[:10]:
        log("    chybí: media/" + n)

    body = json.dumps(questions, ensure_ascii=False, separators=(",", ":"))
    return "window.QUESTIONS=" + body + ";\n"


# ---------- hlavičky pro hosting ----------

def csp(inline_hashes):
    script = " ".join(["'self'"] + ["'sha256-%s'" % h for h in inline_hashes])
    return ("default-src 'self'; script-src %s; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            "media-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; "
            "frame-ancestors 'none'" % script)


def headers_netlify(policy):
    return """# Netlify / Cloudflare Pages. Vygenerováno tools/build_dist.py.
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Content-Security-Policy: %s

/
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/media/*
  Cache-Control: public, max-age=2592000

/favicon.svg
  Cache-Control: public, max-age=604800
""" % policy


def headers_apache(policy):
    return """# Apache (.htaccess). Vygenerováno tools/build_dist.py.
AddType image/avif .avif
AddType image/svg+xml .svg
AddType text/javascript .js
AddType video/mp4 .mp4
AddType font/woff2 .woff2
AddCharset utf-8 .html .js .css .svg

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript image/svg+xml
</IfModule>

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set X-Frame-Options "DENY"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
  Header always set Content-Security-Policy "%s"

  <FilesMatch "\\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  <FilesMatch "\\.(avif|mp4)$">
    Header set Cache-Control "public, max-age=2592000"
  </FilesMatch>
  # Soubory s hashem (assets/) až po médiích: pozdější pravidlo platí.
  <FilesMatch "\\.[0-9a-f]{10}\\.(js|css|woff2|avif)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
  <FilesMatch "\\.svg$">
    Header set Cache-Control "public, max-age=604800"
  </FilesMatch>
</IfModule>
""" % policy


# ---------- hlavní část ----------

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", default=os.path.join(ROOT, "dist"))
    ap.add_argument("--precompress", action="store_true", help="zapsat i .gz a .br vedle textových souborů")
    ap.add_argument("--no-minify", action="store_true")
    args = ap.parse_args()

    out = os.path.abspath(args.out)
    # Smazat smíme jen prázdnou složku nebo dřívější výstup tohoto skriptu, nikdy kořen projektu či nadřazenou složku.
    is_ancestor = ROOT == out or ROOT.startswith(out.rstrip(os.sep) + os.sep)
    is_old_build = os.path.isfile(os.path.join(out, "_headers")) and os.path.isdir(os.path.join(out, "assets"))
    if is_ancestor or (os.path.isdir(out) and os.listdir(out) and not is_old_build):
        sys.exit("Odmítám mazat %s – zvolte prázdnou složku nebo dřívější výstup build_dist.py." % out)
    # Staví se do dočasné složky; původní výstup se nahradí, až když build doběhne bez chyby.
    final_out, out = out, out + ".tmp"
    if os.path.exists(out):
        if not (os.path.isdir(os.path.join(out, "assets")) or not os.listdir(out)):
            sys.exit("Složka %s existuje a nevypadá jako nedokončený build – smažte ji ručně." % out)
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, "assets"))

    html = read("index.html")
    scripts = re.findall(r'<script src="([^"]+)"></script>', html)
    styles = re.findall(r'<link rel="stylesheet" href="([^"]+)">', html)
    if "data.js" not in scripts or "app.js" not in scripts:
        sys.exit("index.html neobsahuje data.js a app.js – nečekaná struktura.")

    cmd = None if args.no_minify else esbuild_cmd()
    if not args.no_minify and not cmd:
        log("  ! esbuild ani npx nenalezeny – soubory nebudou minifikované")
    log("Sestavuji %s (minifikace: %s)" % (out, "esbuild" if cmd else "ne"))

    def bundle(files):
        return "\n;\n".join(read(f) for f in files) + "\n"

    if not SCENE <= set(scripts):
        sys.exit("index.html neobsahuje soubory 3D scény (home/) – nečekaná struktura.")
    eager = [s for s in scripts if s != "data.js" and s not in SCENE and not (s.startswith("learn/") and s not in LEARN_EAGER)]
    scene = [s for s in scripts if s in SCENE]
    lazy = [s for s in scripts if s.startswith("learn/") and s not in LEARN_EAGER]

    assets = {}

    def emit(name, ext, text):
        fname = "assets/%s.%s.%s" % (name, short_hash(text), ext)
        write(os.path.join(out, fname), text)
        assets[name + "." + ext] = fname
        return fname

    fonts = {}

    def styles_with_assets(files):
        """Spojí styly a soubory z url(…) zkopíruje do assets/ (vedle výsledného stylu) s hashem v názvu."""
        def one(rel):
            def repl(m):
                ref = m.group(2)
                if ref.startswith(("#", "data:")):
                    return m.group(0)
                src = os.path.normpath(os.path.join(ROOT, os.path.dirname(rel), ref))
                with open(src, "rb") as fh:
                    raw = fh.read()
                stem, ext = os.path.splitext(os.path.basename(src))
                fname = "%s.%s%s" % (stem, hashlib.sha256(raw).hexdigest()[:10], ext)
                shutil.copy2(src, os.path.join(out, "assets", fname))
                if ext == ".woff2":
                    fonts[stem] = "assets/" + fname
                return 'url("%s")' % fname
            return re.sub(r'url\((["\']?)([^)"\']+)\1\)', repl, read(rel))
        return "\n".join(one(f) for f in files) + "\n"

    questions = load_questions()
    data_js = emit("data", "js", build_data(questions, os.path.join(out, "media")))
    app_js = emit("app", "js", minify(bundle(eager), "js", cmd))
    learn_js = emit("learn", "js", minify(bundle(lazy), "js", cmd)) if lazy else None
    scene_js = emit("scene", "js", minify(bundle(scene), "js", cmd))
    css = emit("style", "css", minify(styles_with_assets(styles), "css", cmd))
    shutil.copy2(os.path.join(ROOT, "fonts", "OFL.txt"), os.path.join(out, "assets", "fonts-OFL.txt"))

    # index.html: jeden styl, dva odložené skripty v <head>, Učení na vyžádání.
    head_tags = ['<link rel="preload" as="font" type="font/woff2" href="%s" crossorigin>' % fonts[f] for f in PRELOAD_FONTS]
    head_tags.append('<link rel="stylesheet" href="%s">' % css)
    head_tags.append('<meta name="et-scene-chunk" content="%s">' % scene_js)
    if learn_js:
        head_tags.append('<meta name="et-learn-chunk" content="%s">' % learn_js)
    head_tags.append('<script defer src="%s"></script>' % data_js)
    head_tags.append('<script defer src="%s"></script>' % app_js)
    first = True

    def repl_style(_m):
        nonlocal first
        if first:
            first = False
            return "\n  ".join(head_tags)
        return ""

    page = re.sub(r'<link rel="stylesheet" href="[^"]+">', repl_style, html)
    page = re.sub(r'[ \t]*<script src="[^"]+"></script>\n', "", page)
    page = re.sub(r"[ \t]*<!-- Učení: pořadí[^>]*-->\n", "", page)
    page = re.sub(r"[ \t]*<!-- Úvodní stránka:[^>]*-->\n", "", page)
    page = re.sub(r"\n(\s*\n)+", "\n", page)  # prázdné řádky po odstraněných značkách
    if "<script src=" in page:
        sys.exit("V dist/index.html zůstal neodložený skript – zkontrolujte tools/build_dist.py.")
    write(os.path.join(out, "index.html"), page)
    shutil.copy2(os.path.join(ROOT, "favicon.svg"), os.path.join(out, "favicon.svg"))

    inline = re.findall(r"<script>(.*?)</script>", page, re.S)
    hashes = [base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() for s in inline]
    policy = csp(hashes)
    write(os.path.join(out, "_headers"), headers_netlify(policy))
    write(os.path.join(out, ".htaccess"), headers_apache(policy))

    if args.precompress:
        brotli_cli = shutil.which("brotli")
        try:
            import brotli as brotli_mod  # type: ignore
        except ImportError:
            brotli_mod = None
        for dirpath, _dirs, files in os.walk(out):
            for f in files:
                if not f.endswith(TEXT_EXT):
                    continue
                p = os.path.join(dirpath, f)
                with open(p, "rb") as fh:
                    raw = fh.read()
                with open(p + ".gz", "wb") as fh:
                    fh.write(gzip.compress(raw, 9, mtime=0))
                if brotli_mod:
                    with open(p + ".br", "wb") as fh:
                        fh.write(brotli_mod.compress(raw, quality=11))
                elif brotli_cli:
                    subprocess.run([brotli_cli, "-q", "11", "-f", "-o", p + ".br", p], check=True)

    log("")
    log("%-34s %10s %10s %10s" % ("soubor", "velikost", "gzip", "brotli"))
    for rel in ["index.html"] + [assets[k] for k in sorted(assets)]:
        p = os.path.join(out, rel)
        with open(p, "rb") as fh:
            raw = fh.read()
        br = ""
        if shutil.which("brotli"):
            br = "%.0f kB" % (len(subprocess.run(["brotli", "-q", "11", "-c"], input=raw, capture_output=True).stdout) / 1024)
        log("%-34s %7.0f kB %7.0f kB %10s" % (rel, len(raw) / 1024, len(gzip.compress(raw, 9)) / 1024, br))
    if os.path.exists(final_out):
        shutil.rmtree(final_out)
    os.rename(out, final_out)
    log("\nHotovo. Nahrajte obsah složky %s na hosting (viz README, sekce Nasazení)." % os.path.relpath(final_out, ROOT))


if __name__ == "__main__":
    main()
