# Sekce Učení – pravidla pro přispěvatele (lidi i agenty)

Učení je část offline webu `index.html` (bez serveru, bez buildu, funguje z `file://`, bez internetu).
Výklad pravidel + vlastní interaktivní vizualizace, provázané s otázkami testu.

## Architektura

| Soubor | Co dělá |
|---|---|
| `learn/taxonomy.js` | **Smlouva:** seznam témat (id, okruh, název). Id neměňte. |
| `learn/core.js` | `window.Learn`: registry `topic()`, `widget()`, `sign()`; vykreslení bloků; `Learn.h` (DOM) a `Learn.s` (SVG) |
| `learn/gfx.js` | `window.Gfx`: sdílená grafika shora – `car`, `truck`, `bus`, `tram`, `bike`, `moto`, `pedestrian`, `crossroad`, `route`, `animateAlong`, `COLORS` |
| `learn/learn.css` | jádro stylů, tokeny `--g-*`, společné třídy widgetů (`.w-row`, `.w-slider`, `.w-chip`, `.w-result`, `.w-stage`, `.w-note`) |
| `learn/gallery.html` | vývojová galerie: `?w=widget`, `?topic=id`, `?scope=rules`, `?signs=1`, `?gfx=1` |
| `tests/learn.test.js` | `node tests/learn.test.js` – kontrola, že vše do sebe zapadá |
| `tools/shot.sh` | screenshot: `tools/shot.sh "learn/gallery.html?w=x" /cesta/out.png 1000 1200 [dark]` |
| `tools/console.sh` | JS chyby při načtení: `tools/console.sh "learn/gallery.html?w=x"` |
| `app.js` | views `learn` a `topic`, odkazy „Proč? → téma“, směrování přes adresy `#/uceni/<id>` s historií prohlížeče (needitovat bez koordinace) |

**Nasazení (`tools/build_dist.py`):** v `dist/` se z `learn/` načítají hned jen `taxonomy.js`, `core.js` a `tags.js`; vše ostatní (gfx, značky, rightofway, widgets/*, content/*) přijde jako samostatný soubor až při otevření Učení. Mimo obrazovky Učení proto na tyto soubory nespoléhejte. Nové soubory v `learn/` přidané do `index.html` build zařadí mezi odložené automaticky.

Pořadí skriptů je v `index.html` a `learn/gallery.html` (taxonomy → core → gfx → signs-lib → signs-data → rightofway → tags → widgets/* → content/* → app). **Soubory nepřidávejte do index.html** – použijte svoje přidělené soubory.

## Vlastnictví souborů (každý agent píše JEN do svých)

| Agent | Soubory | Témata (content) |
|---|---|---|
| signs | `learn/signs-lib.js`, `learn/signs-data.js`, `learn/widgets/signs.js`, `learn/content/signs.js`, `learn/css/signs.css` | signs.warning, signs.priority, signs.prohibitory, signs.mandatory, signs.information, signs.additional |
| signals | `learn/widgets/signals.js`, `learn/content/signals.js`, `learn/css/signals.css` | signs.markings, signs.lights, signs.police, signs.devices |
| intersection | `learn/rightofway.js`, `learn/widgets/intersection.js`, `learn/content/situations.js`, `learn/css/intersection.css` | sit.* (5) |
| safe | `learn/widgets/safe.js`, `learn/content/safe.js`, `learn/css/safe.css` | safe.* (8) |
| rules-a | `learn/widgets/rules-a.js`, `learn/content/rules-a.js`, `learn/css/rules-a.css` | rules.terms … rules.railway (11 témat: terms, driver, motor-driver, operator, lanes, overtaking, speed, turning, priority, stopping, railway) |
| rules-b | `learn/widgets/rules-b.js`, `learn/content/rules-b.js`, `learn/css/rules-b.css` | rules.signals … rules.traffic-control (11 témat: signals, motorway, zones, special-vehicles, obstacle, towing, transport, accident, pedestrians, cyclists, traffic-control) |
| misc | `learn/widgets/misc.js`, `learn/content/misc.js`, `learn/css/misc.css` | veh.*, law.*, aid.* (14) |
| tagger | `tools/tag_questions.py`, `learn/tags.js`, `learn/coverage.md` | — |

Pomocné skripty si dávejte do scratchpadu, ne do projektu.

## Obsah tématu

```js
Learn.topic("rules.speed", {
  summary: "Jedna až dvě věty: co si z tématu odnést.",          // smí obsahovat inline HTML
  laws: ["§ 18 zákona 361/2000 Sb."],                          // štítky s předpisy
  blocks: [
    { t: "facts", items: [{ k: "50 km/h", v: "v obci" }, { k: "90 km/h", v: "mimo obec" }] },
    { t: "p", html: "Text odstavce, <b>tučně</b> klíčové věci." },
    { t: "widget", name: "speed-limits", opts: {} },
    { t: "h", text: "Mezititulek" },
    { t: "list", items: ["bod", "bod"] },                         // ordered: true pro číslovaný
    { t: "callout", kind: "trap", html: "Typický chyták v testu…" }, // kind: tip | trap | warn | law
    { t: "table", head: ["Vozidlo", "Obec", "Mimo obec"], rows: [["…", "…", "…"]], rowHeads: true },
    { t: "signs", codes: ["B20a", "IP4b"] },                      // vykreslí značky z knihovny
    { t: "figure", svg: function (ctx) { return /* SVGElement */; }, caption: "Popisek" },
    { t: "examples", n: 3 },                                      // náhodné otázky tématu (rozbalovací, s odpovědí)
    { t: "examples", codes: ["RP1401114"] }                       // konkrétní otázky podle q.code
  ]
});
```

Kódy značek ve tvaru bez mezery: `A1a`, `P4`, `B20a`, `IP4b`, `E2b`, `V2a`, `S1`, `Z3`.

### Pravidla pro text
- **Česky**, věcně, krátce. Cílem je porozumět otázkám testu, ne opsat zákon. Raději 6 přesných bodů než 3 odstavce.
- **Zdroj pravdy č. 1 jsou správné odpovědi v `questions.json`** (pole `correctAnswerId`). Projděte otázky svých témat (filtrujte podle `_scope` a klíčových slov) a ujistěte se, že výklad pokrývá to, na co se ptají – včetně čísel (vzdálenosti, rychlosti, hmotnosti, lhůty). Text nesmí odporovat žádné správné odpovědi.
- Zdroj č. 2: zákon 361/2000 Sb., vyhláška 294/2015 Sb., zákon 247/2000 Sb., zákon 56/2001 Sb., vyhláška 341/2014 Sb., zákon 168/1999 Sb., doporučení ERC/ČČK pro první pomoc. Citujte § v `laws`. Nevymýšlejte čísla – když si nejste jistí a otázky to nepotvrzují, číslo vynechte.
- Neopisujte texty učebnic autoškol (autorská práva). Zákon citovat smíte.
- Callout `trap` = časté chytáky (vycházejte ze špatných odpovědí v otázkách).
- Do každého tématu dejte na konec `{ t: "examples", n: 3 }`.

## Widgety

```js
Learn.widget("stopping-distance", {
  title: "Brzdná dráha",            // nadpis rámečku (false = bez nadpisu)
  mount: function (el, ctx, opts) { // el = prázdný kontejner; vše vykreslete do něj
    var h = Learn.h, s = Learn.s;
    ...
  }
});
```
`ctx`: `{ h, s, gfx, learn, logic, group, stats, questions, topicQuestions(id), practice(list, title), openTopic(id), media(m), questionCard(q), renderExamples(el, n) }`.

- Jména widgetů: kebab-case, unikátní. CSS třídy prefixujte svým jménem (`.sd-…`, `.ix-…`), ať se styly nebijí.
- **Při načtení souboru nesahejte na DOM** (test běží v Node bez DOM). Vše až v `mount`.
- Žádné externí knihovny, fonty, obrázky z internetu. Vše vlastní SVG/CSS/JS. Obrázky z `media/` (otázky) smíte použít přes `ctx.media`.
- Styl kódu jako zbytek projektu: `var`, `function`, bez build kroku (moderní API prohlížeče jsou OK).
- **Barvy přes tokeny** (`var(--ink)`, `--muted`, `--line`, `--surface`, `--surface-2`, `--accent`, `--good`, `--bad`, `--warn`, `--g-asphalt`, `--g-grass`, …) aby fungoval tmavý režim. V SVG použijte třídy nebo `style="fill:var(--…)"`. Pevné barvy jen pro věci, které mají barvu ze zákona (značky, semafory, vozidla).
- **Přístupnost:** ovládání klávesnicí (tlačítka = `<button>`), `aria-label` u SVG (`role="img"`), `aria-live` u výsledků, dostatečný kontrast, `prefers-reduced-motion` u animací.
- **Mobil:** musí fungovat na šířce 360 px (SVG s `viewBox`, `width:100%`), dotykové cíle ≥ 40 px.
- Interaktivita má učit: uživatel něco nastaví/zvolí a vidí důsledek, nebo si ověří odpověď (kvíz se zpětnou vazbou).

## Vlastní grafika
Kreslete vlastní SVG (pohled shora přes `Gfx`, vlastní piktogramy). Konzistentní styl: zaoblené tvary, čisté plochy, jemný stín, tloušťky čar 2–3 jednotky. Značky musí odpovídat skutečným českým značkám (tvar, barvy, symbol), aby je šlo v testu poznat – ale kreslíme je sami.

## Ověření před odevzdáním
1. `node tests/learn.test.js` – bez CHYB (varování o cizích tématech ignorujte).
2. `node tests/selftest.js` – stále prochází.
3. `tools/console.sh "learn/gallery.html?…"` – žádné JS chyby.
4. `tools/shot.sh … out.png` pro světlý i tmavý režim a pro šířku 380 px; screenshot si **prohlédněte** (Read na PNG) a opravte, co vypadá špatně (přetékání, nečitelný text, překryvy).
