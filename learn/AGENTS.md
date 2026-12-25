# Sekce Učení – pravidla pro přispěvatele (lidi i agenty)

Učení je část offline webu `index.html` (bez serveru, bez buildu, funguje z `file://`, bez internetu).
Výklad pravidel + vlastní interaktivní vizualizace, provázané s otázkami testu.

## Architektura

| Soubor | Co dělá |
|---|---|
| `learn/taxonomy.js` | **Smlouva:** seznam témat (id, okruh, název). Id neměňte. |
| `learn/core.js` | `window.Learn`: registry `topic()`, `widget()`, `sign()`; vykreslení bloků; `Learn.h` (DOM) a `Learn.s` (SVG) |
| `learn/gfx.js` | `window.Gfx`: sdílená grafika (viz „Vlastní grafika“) – vozidla, lidé, okolí, silnice, pozadí a pohyb |
| `learn/sprites.js` | **generováno** (`tools/render/pack.py`): vykreslené obrázky vozidel, lidí, stromů a povrchů jako AVIF v data URI. Ručně neupravujte. |
| `learn/signs-symbols.js` | **generováno** (`tools/signs/trace.py`): symboly značek podle přílohy vyhlášky 294/2015 Sb. jako SVG cesty |
| `learn/learn.css` | jádro stylů, tokeny `--g-*`, společné třídy widgetů (`.w-row`, `.w-slider`, `.w-chip`, `.w-result`, `.w-stage`, `.w-note`) |
| `learn/gallery.html` | vývojová galerie: `?w=widget`, `?topic=id`, `?scope=rules`, `?signs=1`, `?gfx=1` |
| `tests/learn.test.js` | `node tests/learn.test.js` – kontrola, že vše do sebe zapadá |
| `tools/shot.sh` | screenshot: `tools/shot.sh "learn/gallery.html?w=x" /cesta/out.png 1000 1200 [dark]` |
| `tools/console.sh` | JS chyby při načtení: `tools/console.sh "learn/gallery.html?w=x"` |
| `app.js` | views `learn` a `topic`, odkazy „Proč? → téma“, směrování přes adresy `#/uceni/<id>` s historií prohlížeče (needitovat bez koordinace) |

**Nasazení (`tools/build_dist.py`):** v `dist/` se z `learn/` načítají hned jen `taxonomy.js`, `core.js` a `tags.js`; vše ostatní (gfx, značky, rightofway, widgets/*, content/*) přijde jako samostatný soubor až při otevření Učení. Mimo obrazovky Učení proto na tyto soubory nespoléhejte. Nové soubory v `learn/` přidané do `index.html` build zařadí mezi odložené automaticky. Úvodní stránka (`home/`) má vlastní odložený soubor se 3D scénou a z `learn/` za běhu nic nepoužívá; po změně značek nebo stromů pro ni spusťte `node tools/home_world.js`.

Pořadí skriptů je v `index.html` a `learn/gallery.html` (taxonomy → core → sprites → gfx → signs-symbols → signs-lib → signs-data → rightofway → tags → widgets/* → content/* → app). **Soubory nepřidávejte do index.html** – použijte svoje přidělené soubory.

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
- Žádné externí knihovny, fonty, obrázky z internetu. Vše vlastní SVG/CSS/JS nebo vlastní rendery zabalené v `learn/sprites.js` (stránka smí načítat jen `self` a `data:`). Obrázky z `media/` (otázky) smíte použít přes `ctx.media`.
- Styl kódu jako zbytek projektu: `var`, `function`, bez build kroku (moderní API prohlížeče jsou OK).
- **Barvy přes tokeny** (`var(--ink)`, `--muted`, `--line`, `--surface`, `--surface-2`, `--accent`, `--good`, `--bad`, `--warn`, `--g-asphalt`, `--g-grass`, …) aby fungoval tmavý režim. V SVG použijte třídy nebo `style="fill:var(--…)"`. Pevné barvy jen pro věci, které mají barvu ze zákona (značky, semafory, vozidla).
- **Přístupnost:** ovládání klávesnicí (tlačítka = `<button>`), `aria-label` u SVG (`role="img"`), `aria-live` u výsledků, dostatečný kontrast, `prefers-reduced-motion` u animací.
- **Mobil:** musí fungovat na šířce 360 px (SVG s `viewBox`, `width:100%`), dotykové cíle ≥ 40 px.
- Interaktivita má učit: uživatel něco nastaví/zvolí a vidí důsledek, nebo si ověří odpověď (kvíz se zpětnou vazbou).

## Vlastní grafika
Vozidla, lidé, stromy a povrchy jsou vlastní 3D rendery (`learn/sprites.js`), scény kolem nich SVG. Nekreslete znovu vozidla a postavy ze základních tvarů – vezměte je z `Gfx`:

| Co | Funkce |
|---|---|
| Shora (1 jednotka = 10 cm, vozidlo míří nahoru) | `car`, `truck`, `bus`, `tram`, `bike`, `moto`, `pedestrian`, `dog`, `ball`, `tree`, `house` – volby `x, y, angle, scale, color, blink, lights, beacon, label` |
| Z boku / zepředu (100 jednotek = 1 m, počátek = zem pod středem) | `sideVehicle(druh, {x, y, scale, color, flip})`, `sideExtent(druh)` (obrys v ose x), `treeSide` |
| Ostatní obrázky | `sprite(jméno, barva)`; řada snímků `frames(jméno, barva, první)` → `.frame(i)`; plynulé prolínání snímků ukazuje `sequence` ve `widgets/misc.js` |
| Prostředí | `road({x, y, w, h, lanes, edge})`, `track` (koleje), `crossroad`, `backdrop({x, w, y, h, night, trees})` (obloha a krajina), `route`, `postSign` |
| Světla | `glow(x, y, r, "red"/"amber"/"green"/"white")`; sdílené přechody `url(#g-lens-red)`, `…-off`, `#g-housing`, `#g-metal`, `#g-soft` (měkký stín) – nejdřív `ensureTextures()` |
| Pohyb | `drive(el, cesta, ms, {stop, from, scale, onframe})` – rozjezd, brzdění, natáčení obou náprav, brzdová světla; `walk` (chůze v kroku), `tween`, `pose` |

- `drive`, `walk` a `tween` samy skončí, když prvek zmizí z DOM, a při `prefers-reduced-motion` skočí rovnou na konec. Rychlosti a brzdění nechte na `drive`, ať se vozidla nerozjíždějí skokem.
- Lidé (`Gfx.pedestrian`) se kreslí **vzpřímeně**, ne shora: `angle` jen vybírá pohled (0 zády, 90 vpravo, 180 čelem, −90 vlevo), bod x, y je pas. Měřítko volte tak, aby postava měla na mobilu (380 px) aspoň 20 px na výšku. Dítě `child`, hůl `cane`, reflexní prvky `reflective`, stojící `stand`, vzhled `look: 0–4`.
- **Rozměry vozidel shora neměňte** (auto 20×42, nákladní 25×80, autobus 25×110, tramvaj 24×150, kolo 8×20, motocykl 9×24), závisí na nich jízdní pruhy a kolony.
- V tmavém režimu se scéna ztlumí proměnnou `--g-lit`; vlastní světlé plochy uvnitř scény dostanou třídu `g-dimmable`.
- Přechod (`fill="url(#…)"`) nedávejte na tah vodorovné či svislé čáry – má nulový obrys a prohlížeč ho nevykreslí.

### Rendery (`tools/render/`)
Tvary jsou popsané funkcemi vzdálenosti v Pythonu, vykreslí je Blender (Cycles, stačí CPU; vyzkoušeno s 5.2 LTS) a zabalí `pack.py`:

```sh
blender -b -P tools/render/render.py -- /tmp/r all          # nebo jména úloh: car_top,po_stop …; RENDER_FAST=1 = rychlý náhled
python3 tools/render/pack.py /tmp/r                         # → learn/sprites.js (pillow s AVIF, numpy)
```
Lak se kreslí jako cesta `p` pod průhledným obrázkem, takže jeden obrázek stačí pro všechny barvy (`paint(el, barva)`).

### Značky
Značky musí odpovídat skutečným českým značkám (tvar, barvy, symbol, orientace), aby je šlo v testu poznat. Symboly bereme z přílohy vyhlášky (úřední dílo, § 3 autorského zákona): `SignLib.real("cow")` nakreslí symbol přesně tam, kde na značce je, `SignLib.sym(id, barva, k)` ho vystředí do rámečku 0–100. Nápisy a čísla kreslí `SignLib.text` tahy ve stylu písma značek (bez závislosti na fontech). Nový symbol přidejte do `tools/signs/symbols.json` a spusťte `python3 tools/signs/trace.py`. Než značku upravíte, porovnejte ji s obrázky v `media/`.

## Ověření před odevzdáním
1. `node tests/learn.test.js` – bez CHYB (varování o cizích tématech ignorujte).
2. `node tests/selftest.js` – stále prochází.
3. `tools/console.sh "learn/gallery.html?…"` – žádné JS chyby.
4. `tools/shot.sh … out.png` pro světlý i tmavý režim a pro šířku 380 px; screenshot si **prohlédněte** (Read na PNG) a opravte, co vypadá špatně (přetékání, nečitelný text, překryvy).
