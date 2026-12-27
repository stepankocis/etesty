# Testy nanečisto – offline

Offline practice site for the Czech driving-licence theory test. Plain HTML, CSS and JS. It needs no server, no internet and no build tools beyond one Python script. This is a personal study tool, not the official test.

## How to run

1. Put `questions.json` in this folder. A new version just replaces the old one.
2. Build the data file:

   ```sh
   python3 build_data.py
   ```

   This writes `data.js` (`window.QUESTIONS = [...]`). A browser can't load a local JSON file with `fetch()` under `file://`, so the data goes in as a normal script instead. Rerun the script after every change to `questions.json`.
3. Open `index.html` directly from disk by double-clicking it. Nothing else is needed.

## Images and videos

`media/` holds 486 files: 163 videos and 323 images (about 336 MB in total). They are already optimized:

- images are AVIF, with transparent signs keeping their transparency;
- videos are H.264 720p and their audio tracks (all silent) were removed; the index (`moov`) sits at the start of each file ("faststart"), so a video starts playing over HTTP before it has fully downloaded;
- identical files that appeared under several names are stored once.

`data.js` uses these names. `media_map.json` maps the original names from `questions.json` (for example `Q_W_5599.png`) to the optimized files (`Q_W_5599.avif`), and `build_data.py` applies the map automatically. Names that aren't in the map are used as they are.

If a file is missing, the question shows a neat placeholder with the file name ("Obrázek není k dispozici"), and you can still answer it as usual.

## Deployment

The folder above is the development version: it opens from disk and loads about 45 separate files. For a web server, build the optimized version:

```sh
python3 tools/build_dist.py            # writes dist/
python3 tools/build_dist.py --precompress   # also writes .gz/.br next to text files (nginx, Caddy)
```

Then upload the **contents** of `dist/` (about 340 MB, mostly `media/`). The build doesn't change any source file. It needs Python 3 and, optionally, `ffprobe` (image sizes) and `esbuild` or `npx` (minification). Without them it still works, just with less optimization. What the build does:

- **A small first load.** The text and buttons of the homepage need 6 files: the page, styles, `data` (the questions), `app` and two fonts. That's about 260 kB with brotli or 315 kB with gzip. On a slow mobile connection (1.6 Mbit/s, 150 ms latency, gzip) they show after about 2 s. Both scripts are `defer` in `<head>`, so they download while the page is parsed.
- The **3D scene** of the homepage goes in a separate `scene` file (about 325 kB with brotli). It loads after the text is on screen, roughly 5 to 6 s into the visit on the same slow connection. Other screens don't load it.
- **Fonts and the homepage pictures** are copied into `assets/` with a hash in their names, and the paths in the styles are rewritten to match.
- The **Učení** widgets and text go in a separate `learn` file (about 1.1 MB compressed, 0.85 MB of it rendered pictures). It loads only when someone opens Učení, and the browser prefetches it once the page is idle. In the development version everything still loads at once.
- The questions are stored as UTF-8 instead of `\uXXXX` escapes (−20 % raw). Images get `width` and `height`, so the page doesn't jump while they load.
- Only media the questions actually reference are copied (as hardlinks when possible).
- File names in `assets/` contain a content hash. They can be cached forever, and every rebuild changes the names, so visitors never get a stale mix.
- The build writes `_headers` (Netlify, Cloudflare Pages) and `.htaccess` (Apache). They set the cache policy (`index.html` is always revalidated, `assets/` is immutable, `media/` is cached for 30 days) and the security headers (CSP, `nosniff`, no framing). The CSP allows the inline theme script through its hash, which the build recomputes every time.

Two things can silently switch the headers off or break them:

- **Apache:** `.htaccess` takes effect only when the host allows it (`AllowOverride`) and has `mod_headers` enabled. Without that, the site still works but sends no cache or security headers. Check with `curl -I https://…/index.html`.
- **Cloudflare:** turn off features that inject their own scripts into the page (Rocket Loader, Email Address Obfuscation, automatic Web Analytics injection). The CSP blocks those scripts, and Rocket Loader would also delay the page.

Rebuild after every change to the code, `questions.json` or `media/`. `dist/` is generated, so don't edit it by hand.

**nginx** (not covered by the generated files):

```nginx
root /srv/etesty;              # contents of dist/
include mime.types;
types { image/avif avif; }     # older nginx mime.types lack AVIF; with nosniff the image would not show
gzip on; gzip_types text/css text/javascript application/javascript image/svg+xml;
gzip_static on;                # uses .gz files from --precompress
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
add_header X-Frame-Options DENY always;
# Content-Security-Policy: copy the value from dist/_headers (it changes when the inline script changes)
location = /index.html { add_header Cache-Control "no-cache"; }
location = /           { add_header Cache-Control "no-cache"; }
location /assets/      { add_header Cache-Control "public, max-age=31536000, immutable"; }
location /media/       { add_header Cache-Control "public, max-age=2592000"; }
```

(In nginx, `add_header` inside a `location` replaces the server-level headers, so repeat the security headers there if you need them on assets too.)

Hosting limits: the largest file is 11 MB, and there are about 500 files. That fits Netlify, Cloudflare Pages (25 MB per file limit) and GitHub Pages. GitHub Pages ignores `_headers`, but it compresses files and sets a short cache on its own.

Browser support: AVIF images need Safari 16.4+ (2023), Chrome 85+ or Firefox 93+. The 3D scene needs WebGL 2. Without it the homepage shows a still picture and the same text.

## Features

- **Úvodní stránka:** scrolling drives a driving-school car through the town of Nanečisto, in six chapters: the start, what the exam looks like, a real sign question, who goes first at a junction, stopping distance at 30, 50 and 70 km/h, and the end of the town, where the car loses its L. The scene is drawn live in WebGL and follows the light and dark theme (morning fog, blue hour). With reduced motion turned on in the system, each chapter is a still shot.
- **Testy** (`#/testy`): licence group, exam, mistakes and practice by section on one screen.
- **Skupina oprávnění** A, B, BE, C, CE, D or DE. The site remembers your choice and filters the questions by it.
- **Procvičování:** by section or across all sections, in random order or in order, with instant feedback.
- **Zkouška nanečisto:** 25 questions, 30 minutes, 50 points, pass at 43 or more. Questions are drawn per section the same way as the real test. You get no feedback during the test, and it submits automatically when time runs out. Afterwards you see a full review.
- **Chybné otázky:** questions you last answered wrong. "Vymazat chybné otázky" under the sign empties the list for the chosen group and keeps your success rate, saved exams and AI export.
- **Úspěšnost podle okruhů**, plus a button to reset the statistics. Statistics live in `localStorage` in your browser only.
- **Hledání** in questions and answers. Diacritics don't matter.
- **Učení:** 59 topics across the seven test sections. Each has a short explanation, the relevant § of the law, custom interactive diagrams (right-of-way trainer, stopping distance, lights, signs, first aid…), sample questions and a "Procvičit téma" button. The overview puts your weakest topics first. In practice and in the exam review, every question has a "Proč? → téma" link.
- **Rozbor chyb s AI:** exports your results as a text you give to any AI assistant, see [Export for AI](#export-for-ai).
- **Nastavení AI** (link in the footer): a prompt that turns any AI assistant into a teacher, see [Setup prompt](#setup-prompt).
- **Real addresses:** every screen has its own address (`#/testy`, `#/uceni`, `#/uceni/rules.speed`, `#/hledat`, `#/procvicovani`, `#/zkouska`, `#/vysledky`, `#/export`, `#/nastaveni-ai`), so the browser's back and forward buttons, touchpad gestures and `Alt+←` work. Scroll position is restored when you go back. Leaving a running exam asks for confirmation.
- **Klávesnice:** `1`–`3` picks an answer, `Enter` or `→` goes to the next question, `←` goes back.
- Answers are **reshuffled** with a Fisher–Yates shuffle every time a question is shown. During one exam the order stays fixed, and it changes again on restart and in the review. Correctness is always checked by `answerId`.

## Export for AI

"Rozbor chyb s AI" (at the bottom of Testy and in the exam results, address `#/export`) turns your results into one Markdown text. Copy it into a chat or attach it as a file. The page itself sends nothing anywhere. You can export one exam (the last 20 are kept) or all mistakes in the chosen group.

The format is Markdown because an assistant and a person can both read it as it is, and it takes far fewer characters than JSON. The text has to work on its own, so it contains:

- **instructions for the assistant** (explain, find patterns, write new questions, don't invent paragraphs or pictures);
- **the result**: points, time and sections, or the overall statistics and exam history;
- **the mistakes by topic**, weakest first. Every question has all its answers, marked `[SPRÁVNĚ]` (correct) and `[UŽIVATEL ZVOLIL]` (picked), how many times you got it wrong, the relevant § and a summary of the topic;
- **an appendix** with the full Učení text for up to 8 of those topics.

The overall export holds at most 40 questions, so it still fits in a chat. Questions you last answered wrong go first, and the rest are listed only as counts.

**Pictures:** about half the questions have a picture or a video, which the assistant can't see. Where the picture is mainly a road sign or a symbol, `learn/media-signs.js` says in words what it shows, and the export adds the signs it is easily confused with. All other scenes and all videos are marked `BEZ POPISU` (no description) and the assistant is told not to guess. On an `https://` site the export also includes the address of the `media/` folder. After changing `questions.json`, run `node tests/export.test.js`: it reports descriptions of files that no longer exist and picture answers without a description.

### Setup prompt

"Nastavení AI" (footer, address `#/nastaveni-ai`) holds a prompt to paste into a new chat before the export. An export on its own asks for a one-off analysis. With the prompt the assistant works like a teacher: a short overview first, then one topic at a time and one question at a time, and it compares each new export with the last one. It can also be saved once as the instructions of a ChatGPT or Claude project or a Gemini Gem.

The text is `setup()` in `export.js`. It takes the exam numbers from `logic.js` and says that it wins where it differs from the instructions in the export. Those start with "Pokud uživatel nenapíše něco jiného", so the two don't contradict each other. When you change one, check the other.

**What is stored** (in `localStorage`):

| Key | Content |
|---|---|
| `etesty.stats.v1` | `{ questionId: { r, w, lr, lw, p, c } }`: right and wrong counts, last times, `c` = the `lw` value when the mistake was cleared from the list (only if it was), and `p` = `{ answerId: count }` of the wrong answers picked. Data saved before `p` existed still works; the export says for how many mistakes the picked answer is unknown. |
| `etesty.exams.v1` | the last 20 exams: `{ t, g, u, to, p, q }` = time, group, seconds used, timed out, points, `[[questionId, answerId or null], …]` |

## Checks

- In the browser, click "Autotest" at the bottom of the page.
- In the terminal, run `node tests/selftest.js`. It checks the shuffle (all answer orders appear, roughly evenly) and generates 500 exams for each group, checking that each has 25 questions and 50 points.
- Run `node tests/learn.test.js` (add `--strict` to treat warnings as errors). It checks that topics, content blocks, widgets, signs and question tags all fit together. It also runs the right-of-way engine's own scenario test.
- Run `node tests/export.test.js`. It checks what gets stored, the text of the AI export and the picture descriptions.
- Open `learn/gallery.html` for a development preview. It accepts `?w=<widget>`, `&opts=<json>`, `?topic=<id>`, `?scope=<section>`, `?signs=1` and `?gfx=1`.
- In the terminal, `tools/shot.sh "<page?query>" out.png [width] [height] [dark]` takes a headless-Chromium screenshot, and `tools/console.sh "<page?query>"` prints JavaScript errors.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css` | page and styles (automatic light and dark mode) |
| `logic.js` | logic without the DOM: shuffle, exam building, scoring, search, statistics |
| `export.js` | text of the AI export and the setup prompt, logic without the DOM |
| `app.js` | user interface |
| `home/home.js`, `home/home.css` | homepage: chapters, texts, camera path (`CAM`) and what happens at each point of the scroll (`worldAt`) |
| `home/scene.js` | the 3D engine (WebGL 2, no library): wet road with reflections, headlights, signs, fog |
| `home/car-data.js`, `home/world-data.js` | generated: the three car models (driving-school hatchback, SUV, city car), and signs and trees for the scene |
| `home/poster-*.avif` | still pictures for browsers without WebGL 2 |
| `fonts/` | Special Gothic (three widths, subset for Czech), SIL Open Font License, see `fonts/OFL.txt` |
| `build_data.py` | `questions.json` → `data.js` |
| `data.js` | generated data |
| `media_map.json` | original media names → optimized file names (applied by `build_data.py`) |
| `media/` | images (AVIF) and videos (H.264 720p) |
| `favicon.svg` | site icon |
| `tools/build_dist.py` | builds the deployable `dist/` (see Deployment) |
| `dist/` | generated output for the web server, don't edit |
| `tests/selftest.js` | logic test (Node) |
| `learn/` | Učení section: `taxonomy.js` (topic list), `core.js` (registry and block rendering), `gfx.js` (shared graphics and motion), `sprites.js` (generated: rendered vehicles, people, trees and surfaces), `signs-symbols.js` (generated: sign symbols), `signs-lib.js` and `signs-data.js` (road signs), `rightofway.js` (right-of-way engine), `tags.js` (question → topic, generated), `media-signs.js` (which signs are in the question pictures, for the AI export), `widgets/`, `content/`, `css/`. Conventions are in `learn/AGENTS.md`. |
| `tools/render/` | Python + Blender sources of the rendered pictures → `learn/sprites.js`. Needed only when you change a picture; see `learn/AGENTS.md`. |
| `tools/webcar.py` | `blender -b --python-exit-code 1 -P tools/webcar.py` builds the car models → `home/car-data.js` (about 25 s, needs only Blender). Needed only when you change a car. Afterwards re-render `home/poster-*.avif`, which show the hatchback. |
| `tools/home_world.js` | `node tools/home_world.js` → `home/world-data.js`, from the signs and trees in `learn/` |
| `tools/signs/` | traces the official sign symbols (`symbols.json`) → `learn/signs-symbols.js`; needs `potrace` and `ffmpeg` |
| `tools/tag_questions.py` | maps questions to topics (`learn/tags.js`; manual fixes in `tools/tag_overrides.json`); `build_data.py` runs it automatically |
| `tests/learn.test.js` | consistency test for the Učení section (Node) |
| `tests/export.test.js` | test of the AI export (Node) |
