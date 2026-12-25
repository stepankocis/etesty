#!/usr/bin/env node
/* Podklady světa pro 3D scénu na úvodní stránce → home/world-data.js.
 *   node tools/home_world.js
 * Vezme skutečné značky z learn/signs-*.js a stromy z learn/sprites.js, aby úvodní stránka nemusela stahovat celé Učení. */
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
var SIGNS = ["A14", "B21a", "B20a", "A3", "A12b"];
var SPRITES = { side: ["treeSide0", "treeSide1", "treeSide2"], top: ["tree0", "tree1", "tree3"] };

// Malý náhradní DOM: SignLib jen skládá SVG prvky.
function El(tag) { this.tag = tag; this.at = {}; this.ch = []; this.style = {}; }
El.prototype.setAttribute = function (k, v) { this.at[k] = String(v); };
El.prototype.appendChild = function (c) { this.ch.push(c); return c; };
Object.defineProperty(El.prototype, "textContent", { set: function (t) { this.ch = [{ text: t }]; } });
function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
function ser(e) {
  if (e.text != null) return esc(e.text);
  var a = Object.keys(e.at).filter(function (k) { return !/^(class|role|aria-|focusable)/.test(k); })
    .map(function (k) { return " " + k + '="' + esc(e.at[k]) + '"'; }).join("");
  return "<" + e.tag + a + (e.tag === "svg" ? ' xmlns="http://www.w3.org/2000/svg"' : "") + ">" + e.ch.map(ser).join("") + "</" + e.tag + ">";
}
global.document = {
  createElementNS: function (_n, t) { return new El(t); }, createElement: function (t) { return new El(t); },
  createTextNode: function (t) { return { text: t }; }
};
global.window = globalThis;
["taxonomy.js", "core.js", "sprites.js", "signs-symbols.js", "signs-lib.js", "signs-data.js"].forEach(function (f) { require(path.join(ROOT, "learn", f)); });

var out = { signs: {}, treeSide: [], treeTop: [] };
SIGNS.forEach(function (c) {
  if (!Learn.signs[c]) throw new Error("Neznámá značka " + c);
  out.signs[c] = ser(Learn.drawSign(c, 512));
});
SPRITES.side.forEach(function (n) { var s = GfxSprites[n]; out.treeSide.push({ x: s.x / 284, y: s.y / 284, w: s.w / 284, h: s.h / 284, i: s.i }); });
SPRITES.top.forEach(function (n) { out.treeTop.push(GfxSprites[n].i); });
var file = path.join(ROOT, "home", "world-data.js");
fs.writeFileSync(file, "/* Vygenerováno tools/home_world.js – neupravujte ručně. */\nwindow.HOME_WORLD = " + JSON.stringify(out) + ";\n");
console.log(path.relative(ROOT, file), Math.round(fs.statSync(file).size / 1024) + " kB");
