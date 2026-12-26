// Kontrola exportu pro AI bez prohlížeče: node tests/export.test.js
// Ukládání zvolených odpovědí a zkoušek (logic.js), text exportu (export.js) a popisy obrázků (learn/media-signs.js).
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const root = path.join(__dirname, "..");
globalThis.window = globalThis;

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const m of html.matchAll(/<script src="([^"]+)"/g)) {
  if (m[1] !== "app.js") new Function(fs.readFileSync(path.join(root, m[1]), "utf8"))();
}
const L = globalThis.EtLogic, X = globalThis.EtExport, LN = globalThis.Learn, Q = globalThis.QUESTIONS;

let fail = 0;
function test(name, fn) {
  try { fn(); console.log("OK    " + name); }
  catch (e) { fail++; console.log("CHYBA " + name + "\n      " + e.message); }
}

const T = new Date(2026, 11, 25, 14, 5).getTime(), DAY = 864e5;
const B = L.questionsForGroup(Q, "B");
const wrongOf = (q, i = 0) => q.a.filter((a) => a.id !== q.ok)[i].id;
const has = (text, part) => assert.ok(text.includes(part), `v textu chybí: ${part}`);
const hasNot = (text, part) => assert.ok(!text.includes(part), `v textu nemá být: ${part}`);
const byCode = (code) => Q.find((q) => q.code === code);
const source = (o) => Object.assign({ all: Q, stats: {}, exams: [], group: "B", learn: LN, now: T }, o);
/** Část textu patřící jedné otázce. */
function block(text, q) {
  const from = text.indexOf("#### " + q.code);
  assert.ok(from >= 0, `otázka ${q.code} v exportu chybí`);
  return text.slice(from).split(/\n(?=#{2,4} )/)[0];
}

/** Zkouška: wrong špatných odpovědí, none nezodpovězených, zbytek správně. Rovnou ji zapíše do statistik jako app.js. */
function takeExam(stats, wrong, none, t = T) {
  const ex = L.buildExam(Q, "B");
  const exam = { group: "B", questions: ex.questions, answers: {} };
  exam.questions.forEach((q, i) => {
    if (i >= wrong && i < wrong + none) return;
    const pick = i < wrong ? wrongOf(q) : q.ok;
    exam.answers[q.id] = pick;
    L.record(stats, q.id, pick === q.ok, t, pick);
  });
  return { exam, rec: L.examRecord(exam, L.scoreExam(exam.questions, exam.answers), 754.4, false, t) };
}

/* ---------- ukládání ---------- */
test("record() počítá zvolené špatné odpovědi, správné neukládá", () => {
  const st = {}, q = B[0];
  L.record(st, q.id, false, 1, wrongOf(q));
  L.record(st, q.id, false, 2, wrongOf(q));
  L.record(st, q.id, true, 3, q.ok);
  assert.deepStrictEqual(st[q.id], { r: 1, w: 2, lr: 3, lw: 2, p: { [wrongOf(q)]: 2 } });
});
test("record() doplňuje starší uložené statistiky bez pole p", () => {
  const st = JSON.parse('{"1":{"r":2,"w":3,"lr":5,"lw":4}}');
  L.record(st, 1, false, 10, 77);
  assert.deepStrictEqual(st[1], { r: 2, w: 4, lr: 5, lw: 10, p: { 77: 1 } });
});
test("Uložená zkouška přežije JSON a drží se limit počtu", () => {
  const { exam, rec } = takeExam({}, 3, 2);
  const back = JSON.parse(JSON.stringify(rec));
  assert.deepStrictEqual(back, rec);
  assert.strictEqual(back.q.length, 25);
  assert.deepStrictEqual(back.q[3], [exam.questions[3].id, null]);
  assert.strictEqual(back.u, 754);
  let list = [];
  for (let i = 0; i < L.EXAMS_KEPT + 5; i++) list = L.addExam(list, { t: i, q: [] });
  assert.strictEqual(list.length, L.EXAMS_KEPT);
  assert.strictEqual(list[list.length - 1].t, L.EXAMS_KEPT + 4);
});

/* ---------- export zkoušky ---------- */
test("Export zkoušky: výsledek, každá chyba se zvolenou i správnou odpovědí, nezodpovězené zvlášť", () => {
  const stats = {}, { exam, rec } = takeExam(stats, 6, 2);
  const r = X.exam(source({ stats, exams: [rec] }), rec);
  assert.strictEqual(r.total, 8);
  assert.strictEqual(r.filename, "etesty-zkouska-2026-12-25-1405.md");
  has(r.text, "25. 12. 2026 14:05, skupina B");
  has(r.text, `${rec.p} z 50 bodů, ${rec.p >= 43 ? "SPLNĚNO" : "NESPLNĚNO"}`);
  has(r.text, "správně 17, špatně 6, bez odpovědi 2");
  has(r.text, "čas 12:34 z 30:00");
  exam.questions.forEach((q, i) => {
    if (i >= 8) { hasNot(r.text, "#### " + q.code + " "); return; }
    const b = block(r.text, q);
    has(b, `(otázka ${i + 1} ve zkoušce`);
    assert.strictEqual((b.match(/- \[SPRÁVNĚ\]/g) || []).length, 1);
    assert.strictEqual((b.match(/- \[UŽIVATEL ZVOLIL\]/g) || []).length, i < 6 ? 1 : 0);
    assert.strictEqual(b.includes("neodpověděl"), i >= 6);
  });
  has(r.text, "## Zodpovězeno správně");
  has(r.text, "## Příloha: výklad k tématům");
});
test("Zvolená odpověď je u správného textu, i když má v datech jiné pořadí", () => {
  const q = byCode("RP1401114"), pick = 30580, stats = {};
  L.record(stats, q.id, false, T, pick);
  const b = block(X.exam(source({ stats }), { t: T, g: "B", u: 60, to: false, p: 0, q: [[q.id, pick]] }).text, q);
  has(b, "- [SPRÁVNĚ] Přípojné vozidlo a vozidlo pohybující se");
  has(b, "- [UŽIVATEL ZVOLIL] Kolejové vozidlo");
  has(b, "- [ ] Každé vozidlo poháněné");
  hasNot(b, "Dosud celkem"); // jediný pokus = tato zkouška
});
test("Opakovaná stejná chyba a jiná dřívější odpověď jsou ve zkoušce vidět", () => {
  const q = byCode("RP1401114"), stats = {};
  L.record(stats, q.id, false, T - 3 * DAY, 30579);
  L.record(stats, q.id, false, T - 2 * DAY, 30580);
  L.record(stats, q.id, false, T, 30580);
  const b = block(X.exam(source({ stats }), { t: T, g: "B", u: 60, to: false, p: 0, q: [[q.id, 30580]] }).text, q);
  has(b, "- [UŽIVATEL ZVOLIL, celkem už 2×] Kolejové");
  has(b, "- [ZVOLENO JINDY 1×] Každé vozidlo");
  has(b, "0× správně, 3× špatně; naposledy špatně 25. 12. 2026");
});
test("Zkouška bez chyby a zkouška s otázkami, které už v datech nejsou", () => {
  const { rec } = takeExam({}, 0, 0);
  has(X.exam(source(), rec).text, "Uživatel neudělal žádnou chybu.");
  rec.q[0] = [-1, 5];
  has(X.exam(source(), rec).text, "už v aplikaci nejsou a v rozboru chybí: 1.");
});

/* ---------- celkový export ---------- */
test("Celkový export: jen chyby zvolené skupiny, starší data bez zvolené odpovědi přizná", () => {
  const q = byCode("RP1401114"), onlyC = Q.find((x) => !x.cats.includes("B")), fine = B.find((x) => x.id !== q.id), stats = {};
  stats[q.id] = { r: 1, w: 3, lr: T - 5 * DAY, lw: T - DAY };       // starý formát
  L.record(stats, q.id, false, T, 30579);
  L.record(stats, onlyC.id, false, T, wrongOf(onlyC));
  L.record(stats, fine.id, true, T, fine.ok);
  const r = X.all(source({ stats }));
  assert.strictEqual(r.total, 1);
  const b = block(r.text, q);
  has(b, "- [UŽIVATEL ZVOLIL 1×] Každé vozidlo");
  has(b, "1× správně, 4× špatně; naposledy špatně 25. 12. 2026");
  has(b, "U 3 chyb není zaznamenáno, kterou odpověď uživatel zvolil.");
  hasNot(r.text, "#### " + onlyC.code + "\n");
  hasNot(r.text, "#### " + fine.code + "\n");
});
test("Celkový export: strop na počet otázek je v textu přiznaný a neopravené chyby mají přednost", () => {
  const stats = {}, many = B.slice(0, X.MAX_QUESTIONS + 25);
  many.forEach((q, i) => {
    L.record(stats, q.id, false, T - DAY, wrongOf(q));
    if (i < 25) L.record(stats, q.id, true, T, q.ok); // prvních 25 už opravil
  });
  const r = X.all(source({ stats }));
  assert.strictEqual((r.text.match(/^#### /gm) || []).length, X.MAX_QUESTIONS);
  has(r.text, `je zde ${X.MAX_QUESTIONS} z ${many.length} chybných otázek`);
  has(r.text, "## Další chybné otázky (jen počty)");
  many.slice(25).forEach((q) => block(r.text, q));
});
test("Celkový export vypíše zkoušky téže skupiny", () => {
  const stats = {}, { rec } = takeExam(stats, 5, 0);
  const text = X.all(source({ stats, exams: [rec, Object.assign({}, rec, { g: "C", p: 11 })] })).text;
  has(text, `| 25. 12. 2026 14:05 | ${rec.p} |`);
  hasNot(text, "| 11 |");
});

/* ---------- obrázky ---------- */
const examOf = (q, pick, o) => block(X.exam(source(o), { t: T, g: "B", u: 1, to: false, p: 0, q: [[q.id, pick]] }).text, q);
test("Značka na obrázku je popsaná kódem a názvem včetně snadno zaměnitelných", () => {
  const q = Q.find((x) => x.m && x.m.f === "Q_W_2057.avif");
  const b = examOf(q, wrongOf(q));
  has(b, "značka B 28 „Zákaz zastavení“");
  has(b, "Snadno se plete s:");
  has(b, "B 29 „Zákaz stání“");
});
test("Obrázkové odpovědi mají popis místo tečky", () => {
  const q = byCode("RP0606002"), b = examOf(q, wrongOf(q));
  has(b, "- [SPRÁVNĚ] obrázek: značka B 28 „Zákaz zastavení“");
  has(b, "- [UŽIVATEL ZVOLIL] obrázek: značka B 29 „Zákaz stání“");
  hasNot(b, "] .");
});
test("Nepopsané médium je označené a u každé mediální otázky je buď popis, nebo BEZ POPISU", () => {
  const video = B.find((q) => q.m && q.m.t === "video");
  has(examOf(video, wrongOf(video)), `Video (${video.m.f}): BEZ POPISU`);
  Q.filter((q) => q.m).forEach((q) => assert.ok(/\n(Obrázek|Video) \(/.test(examOf(q, null)), q.code));
});
test("Bez načteného Učení (dist/ offline) export funguje a přizná, co chybí", () => {
  const bare = Object.assign({}, LN, { content: {}, signs: {}, media: undefined });
  const q = Q.find((x) => x.m && x.m.f === "Q_W_2057.avif");
  has(examOf(q, wrongOf(q), { learn: bare }), "BEZ POPISU");
  const r = X.exam(source({ learn: bare }), { t: T, g: "B", u: 1, to: false, p: 0, q: [[q.id, null]] });
  has(r.text, "nepodařilo načíst");
  hasNot(r.text, "## Příloha");
  X.all(source({ learn: null }));
});
test("Adresa médií je v textu jen tehdy, když ji stránka předá", () => {
  const { rec } = takeExam({}, 1, 0);
  has(X.exam(source({ mediaUrl: "https://example.org/media/" }), rec).text, "https://example.org/media/<název souboru>");
  hasNot(X.exam(source(), rec).text, "://");
});
test("learn/media-signs.js odkazuje jen na existující média a značky", () => {
  const files = new Set(Q.flatMap((q) => [q.m, ...q.a.map((a) => a.m)]).filter(Boolean).map((m) => m.f));
  const M = LN.media, all = [...Object.keys(M.signs), ...Object.keys(M.photos), ...Object.keys(M.text)];
  assert.strictEqual(new Set(all).size, all.length, "soubor je popsaný dvakrát");
  all.forEach((f) => assert.ok(files.has(f), `${f} není v datech`));
  [...Object.values(M.signs), ...Object.values(M.photos)].flat().forEach((e) => assert.ok(LN.signs[e.split(" ")[0]], `značka ${e} není v knihovně`));
  Q.flatMap((q) => q.a).filter((a) => a.m).forEach((a) => assert.ok(M.signs[a.m.f] || M.text[a.m.f], `obrázková odpověď ${a.m.f} nemá popis`));
});

/* ---------- úvodní prompt (Nastavení AI) ---------- */
test("Prompt: čísla zkoušky sedí a značky, na které se odkazuje, export opravdu používá", () => {
  const p = X.setup(), stats = {}, { rec } = takeExam(stats, 6, 0);
  has(p, "25 otázek, 30 minut, nejvýš 50 bodů. K úspěchu je potřeba 43, ztratit tedy můžu nejvýš 7.");
  const rows = [...p.matchAll(/^\| [^|]+ \| (\d+) \| (\d+) \| (\d+) \|$/gm)].map((m) => m.slice(1).map(Number));
  assert.strictEqual(rows.length, L.EXAM_PLAN.length);
  assert.strictEqual(rows.reduce((s, r) => s + r[0], 0), 25);
  assert.strictEqual(rows.reduce((s, r) => s + r[2], 0), 50);
  const text = X.exam(source({ stats, exams: [rec] }), rec).text + X.all(source({ stats, exams: [rec] })).text;
  ["[SPRÁVNĚ]", "[UŽIVATEL ZVOLIL", "BEZ POPISU", "Učení"].forEach((s) => { has(p, s); has(text, s); });
  has(text, "Pokud uživatel nenapíše něco jiného:"); // jinak by si pokyny promptu a exportu odporovaly
  hasNot(p, "undefined");
  assert.ok(p.length < 8000, `prompt má ${p.length} znaků`); // aby se vešel do pokynů projektu
  console.log(`      délka promptu: ${p.length} znaků`);
});

/* ---------- celek ---------- */
test("Text je čistý: žádné HTML, undefined ani NaN; všechny otázky a všechna témata projdou", () => {
  const stats = {};
  Q.forEach((q) => L.record(stats, q.id, false, T, wrongOf(q)));
  const texts = L.GROUPS.map((group) => X.all(source({ stats, group })).text);
  for (let i = 0; i < Q.length; i += 25) {
    texts.push(X.exam(source({ stats }), { t: T, g: "B", u: 1, to: true, p: 0, q: Q.slice(i, i + 25).map((q) => [q.id, wrongOf(q)]) }).text);
  }
  texts.forEach((t) => {
    const bad = /<\/?(b|i|br|span|p|div)\b|undefined|NaN|\[object|\bnull\b/.exec(t);
    assert.ok(!bad, bad && t.slice(Math.max(0, bad.index - 60), bad.index + 60));
  });
  const longest = Math.max(...L.GROUPS.map((group) => X.all(source({ stats, group })).text.length));
  assert.ok(longest < 90000, `export má ${longest} znaků, do chatu je to moc`);
  console.log(`      nejdelší celkový export: ${longest} znaků`);
});

console.log(fail ? `\n${fail} testů selhalo.` : "\nVšechny testy exportu prošly.");
process.exit(fail ? 1 : 0);
