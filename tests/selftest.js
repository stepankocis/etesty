// Spuštění: node tests/selftest.js   (načte data.js a logic.js, bez prohlížeče)
const path = require("path");
const fs = require("fs");
const root = path.join(__dirname, "..");
globalThis.window = globalThis;
const L = require(path.join(root, "logic.js"));
const dataFile = path.join(root, "data.js");
if (!fs.existsSync(dataFile)) { console.error("Chybí data.js – spusťte python3 build_data.py"); process.exit(1); }
new Function(fs.readFileSync(dataFile, "utf8"))();
const Q = globalThis.QUESTIONS;
console.log(`Načteno ${Q.length} otázek.`);
const res = L.selfTest(Q, { examRuns: 500, opens: 1200 });
let fail = 0;
for (const r of res) {
  console.log(`${r.ok ? "OK  " : "CHYBA"} ${r.name}${r.detail ? "  (" + r.detail + ")" : ""}`);
  if (!r.ok) fail++;
}
console.log(fail ? `\n${fail} kontrol selhalo.` : "\nVšechny kontroly prošly.");
process.exit(fail ? 1 : 0);
