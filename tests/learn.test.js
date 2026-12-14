// Kontrola sekce Učení bez prohlížeče: node tests/learn.test.js [--strict]
// Načte taxonomii, jádro, knihovny, widgety, obsah a tagy a ověří, že do sebe zapadají.
// --strict: varování (chybějící obsah, neotagované otázky) se počítají jako chyby.
const path = require("path");
const fs = require("fs");
const root = path.join(__dirname, "..");
const strict = process.argv.includes("--strict");
globalThis.window = globalThis;

function load(rel) {
  const f = path.join(root, rel);
  if (!fs.existsSync(f)) return;
  new Function(fs.readFileSync(f, "utf8"))();
}

// Pořadí musí odpovídat index.html
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => s !== "app.js");
const errors = [], warns = [];
for (const s of scripts) {
  try { load(s); } catch (e) { errors.push(`Načtení ${s} selhalo: ${e.message}`); }
}
const L = globalThis.Learn;
const Q = globalThis.QUESTIONS || [];
if (!L) { console.error("Learn není definováno"); process.exit(1); }

const topicIds = new Set(L.taxonomy.topics.map((t) => t.id));
const BLOCKS = new Set(["h", "p", "list", "facts", "callout", "table", "signs", "figure", "widget", "examples", "html"]);
const usedWidgets = new Set();
const usedSigns = new Set();

// Taxonomie
const seen = new Set();
for (const t of L.taxonomy.topics) {
  if (seen.has(t.id)) errors.push(`Duplicitní id tématu ${t.id}`);
  seen.add(t.id);
  if (!t.scope) errors.push(`Téma ${t.id} nemá okruh`);
}

// Obsah
for (const [id, c] of Object.entries(L.content)) {
  if (!topicIds.has(id)) errors.push(`Obsah pro neznámé téma ${id}`);
  if (!Array.isArray(c.blocks) || !c.blocks.length) errors.push(`Téma ${id} nemá bloky`);
  (c.blocks || []).forEach((b, i) => {
    const where = `${id} blok ${i}`;
    if (!BLOCKS.has(b.t)) errors.push(`${where}: neznámý typ ${b.t}`);
    if (b.t === "widget") { usedWidgets.add(b.name); if (!L.widgets[b.name]) errors.push(`${where}: widget „${b.name}“ není registrovaný`); }
    if (b.t === "signs") (b.codes || []).forEach((c2) => { usedSigns.add(c2); if (!L.signs[c2]) warns.push(`${where}: značka ${c2} není v knihovně`); });
    if ((b.t === "p" || b.t === "callout" || b.t === "html") && typeof b.html !== "string") errors.push(`${where}: chybí html`);
    if (b.t === "list" && !Array.isArray(b.items)) errors.push(`${where}: chybí items`);
    if (b.t === "facts" && !(b.items || []).every((x) => x.k != null && x.v != null)) errors.push(`${where}: facts potřebují {k, v}`);
    if (b.t === "table" && !Array.isArray(b.rows)) errors.push(`${where}: chybí rows`);
    if (b.t === "examples" && b.codes) b.codes.forEach((code) => { if (!Q.some((q) => q.code === code)) errors.push(`${where}: otázka ${code} neexistuje`); });
  });
}
for (const t of L.taxonomy.topics) if (!L.content[t.id]) warns.push(`Téma bez obsahu: ${t.id}`);

// Widgety
for (const [n, w] of Object.entries(L.widgets)) {
  if (typeof w.mount !== "function") errors.push(`Widget ${n} nemá mount()`);
  if (!usedWidgets.has(n)) warns.push(`Widget ${n} není použit v žádném tématu`);
}

// Značky
for (const [code, d] of Object.entries(L.signs)) {
  if (typeof d.draw !== "function") errors.push(`Značka ${code} nemá draw()`);
  if (!d.name) errors.push(`Značka ${code} nemá název`);
}

// Tagy
const qids = new Set(Q.map((q) => q.id));
let tagged = 0;
for (const [qid, ids] of Object.entries(L.tags)) {
  if (!qids.has(Number(qid))) errors.push(`Tag pro neexistující otázku ${qid}`);
  for (const id of ids) if (!topicIds.has(id)) errors.push(`Otázka ${qid}: neznámé téma ${id}`);
}
const perTopic = {};
for (const q of Q) {
  const ids = L.tags[q.id] || [];
  if (ids.length) tagged++;
  for (const id of ids) {
    perTopic[id] = (perTopic[id] || 0) + 1;
    const t = L.topicById(id);
    if (t && t.scope !== q.scope && !(t.scopeKey === "rules" && q.scope === L.taxonomy.SCOPE.sit) && !(t.scopeKey === "sit" && q.scope === L.taxonomy.SCOPE.rules)) {
      // přeskupení mezi okruhy je povolené, jen informujeme
    }
  }
}
if (Q.length && tagged < Q.length) warns.push(`Neotagované otázky: ${Q.length - tagged} z ${Q.length}`);
for (const t of L.taxonomy.topics) if (Q.length && !perTopic[t.id]) warns.push(`Téma bez otázek: ${t.id}`);

// Pravidla přednosti (pokud existují testy logiky)
if (L.rightOfWay && typeof L.rightOfWay.selfTest === "function") {
  try {
    const res = L.rightOfWay.selfTest();
    res.filter((r) => !r.ok).forEach((r) => errors.push(`Přednost: ${r.name} ${r.detail || ""}`));
    console.log(`Přednost v jízdě: ${res.length - res.filter((r) => !r.ok).length}/${res.length} scénářů OK`);
  } catch (e) { errors.push("rightOfWay.selfTest selhal: " + e.message); }
}

console.log(`Témata: ${topicIds.size}, s obsahem: ${Object.keys(L.content).length}, widgety: ${Object.keys(L.widgets).length}, značky: ${Object.keys(L.signs).length}, otagováno: ${tagged}/${Q.length}`);
warns.forEach((w) => console.log("VAROVÁNÍ " + w));
errors.forEach((e) => console.log("CHYBA   " + e));
const fail = errors.length + (strict ? warns.length : 0);
console.log(fail ? `\n${fail} problémů.` : "\nOK.");
process.exit(fail ? 1 : 0);
