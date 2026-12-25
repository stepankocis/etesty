/* learn/signs-lib.js – kreslení svislých dopravních značek (agent signs).
 * Tvary, barvy a poměry podle vyhlášky 294/2015 Sb. Piktogramy jsou obtažené symboly z přílohy vyhlášky
 * (úřední dílo) v learn/signs-symbols.js – generuje je tools/signs/trace.py, ručně je neupravujte.
 * Nápisy a čísla kreslí SignLib.text tahy ve stylu písma dopravních značek, nezávisle na fontech zařízení.
 * Při načtení nesahá na DOM – prvky vznikají až uvnitř draw funkcí (Learn.s).
 * Žádná id / defs / clipPath / gradienty: stejná značka se kreslí na stránce mnohokrát.
 *
 * API (window.SignLib):
 *   SignLib.render(code, name, frame, art, size, opts)  -> <svg role="img">
 *   SignLib.P.*            piktogramy (vracejí <g>/<path> v rámečku 0..100)
 *   SignLib.sym(id, barva, k)   symbol vystředěný v rámečku 0..100, delší strana = 100·k
 *   SignLib.real(id, barva, zrcadlit)  -> art funkce: symbol přesně tam, kde je na skutečné značce
 *   SignLib.FRAMES         rámečky: tri, invtri, diamond, oct, ring, ringblue, end, blue, blueend, sq, portrait, plate, tall, wide
 *   SignLib.shapeOf(frame) -> "triangle" | "circle" | "square" | "rect" | "diamond" | "octagon" | "inverted"
 *   SignLib.stack(codes, size) -> <div> se značkou a dodatkovými tabulkami pod sebou
 *   SignLib.fmt("B28") -> "B 28"
 */
(function (root) {
  "use strict";

  var C = {
    red: "#d3221c", redDark: "#9e1914", blue: "#0d4c97", blueDark: "#0a3a75",
    yellow: "#f9cf1c", black: "#1a1a1a", white: "#ffffff", green: "#0a7d4b",
    orange: "#ee7f1a", grey: "#a5a5a5", brown: "#8a5a2b", rim: "#1f1f1f"
  };
  var FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'DejaVu Sans', Arial, sans-serif";
  var SYM = root.SignSymbols || {}; // id -> [cesta vystředěná na 0 (delší strana 1000), střed x, střed y, velikost na značce]

  function s() { var L = root.Learn; return L.s.apply(L, arguments); }
  function g(attrs) {
    var el = s("g", attrs || null);
    for (var i = 1; i < arguments.length; i++) root.Learn.append(el, arguments[i]);
    return el;
  }
  function path(d, fill, extra) {
    var a = { d: d, fill: fill || C.black };
    if (extra) for (var k in extra) a[k] = extra[k];
    return s("path", a);
  }
  function line(d, color, w, extra) {
    var a = { d: d, fill: "none", stroke: color || C.black, "stroke-width": w || 6, "stroke-linecap": "round", "stroke-linejoin": "round" };
    if (extra) for (var k in extra) a[k] = extra[k];
    return s("path", a);
  }
  function circ(cx, cy, r, fill, extra) {
    var a = { cx: cx, cy: cy, r: r, fill: fill };
    if (extra) for (var k in extra) a[k] = extra[k];
    return s("circle", a);
  }
  function rect(x, y, w, h, rx, fill, extra) {
    var a = { x: x, y: y, width: w, height: h, rx: rx || 0, fill: fill };
    if (extra) for (var k in extra) a[k] = extra[k];
    return s("rect", a);
  }

  /* ======================= PÍSMO ZNAČEK =======================
   * Osy tahů na výšku verzálky 100 (účaří y = 100). [šířka včetně mezery, cesta] */
  var OO = "M27 36C39 36 46 46 46 64C46 82 39 92 27 92C15 92 8 82 8 64C8 46 15 36 27 36Z", ZERO = "M28 8C41 8 49 17 49 31V69C49 83 41 92 28 92C15 92 7 83 7 69V31C7 17 15 8 28 8Z";
  var GL = {
    "0": [70, ZERO], "1": [54, "M6 30L31 9V100"], "2": [69, "M8 31C8 17 16 8 28 8C40 8 48 16 48 28C48 39 43 46 36 55L10 91M3 92H51"],
    "3": [69, "M8 27C9 15 17 8 28 8C40 8 47 16 47 27C47 39 40 46 28 47C42 47 49 56 49 69C49 83 41 92 28 92C16 92 8 85 7 73"],
    "4": [70, "M36 0L8 73H55M41 44V100"], "5": [69, "M48 8H13L11 47C16 42 22 39 29 39C41 39 49 49 49 65C49 82 41 92 28 92C16 92 9 86 7 75"],
    "6": [70, "M36 0L13 47C9 55 7 60 7 68C7 83 15 92 28 92C41 92 49 83 49 69C49 55 41 46 29 46C22 46 16 49 12 54"],
    "7": [65, "M4 8H47L20 100"], "8": [70, "M28 8C39 8 46 16 46 27C46 39 39 47 28 47C17 47 10 39 10 27C10 16 17 8 28 8ZM28 47C41 47 49 56 49 69C49 83 41 92 28 92C15 92 7 83 7 69C7 56 15 47 28 47Z"],
    "9": [70, "M20 100L43 53C47 45 49 40 49 32C49 17 41 8 28 8C15 8 7 17 7 31C7 45 15 54 27 54C34 54 40 51 44 46"],
    ",": [30, "M12 86V97L5 114"], ".": [28, "M10 85V100"], "+": [68, "M28 34V84M3 59H53"], "–": [60, "M4 58H46"], "-": [60, "M4 58H46"], "×": [60, "M6 44L46 88M46 44L6 88"],
    "%": [104, "M20 8C29 8 33 14 33 25C33 36 29 42 20 42C11 42 7 36 7 25C7 14 11 8 20 8ZM70 58C79 58 83 64 83 75C83 86 79 92 70 92C61 92 57 86 57 75C57 64 61 58 70 58ZM64 0L26 100"],
    A: [66, "M4 100L27 6L50 100M12 71H42"], B: [68, "M8 8H28C40 8 46 16 46 27C46 39 40 47 28 47H8M28 47C42 47 49 56 49 69C49 84 42 92 28 92H8V8"], C: [67, "M48 30C47 15 40 8 28 8C15 8 7 17 7 31V69C7 83 15 92 28 92C40 92 47 85 48 70"],
    D: [69, "M8 8H25C41 8 49 17 49 33V67C49 83 41 92 25 92H8Z"], E: [60, "M46 8H9V92H46M9 48H42"], H: [71, "M9 0V100M49 0V100M9 49H49"], I: [32, "M10 0V100"], J: [58, "M38 0V70C38 85 32 92 21 92C12 92 6 86 4 76"], K: [66, "M9 0V100M49 0L11 58M25 40L52 100"],
    L: [58, "M9 0V92H46"], M: [82, "M9 100V4L36 66L62 4V100"], N: [73, "M9 100V3L50 97V0"], O: [71, ZERO], P: [66, "M9 100V8H28C42 8 49 17 49 30C49 44 42 53 28 53H9"], R: [68, "M9 100V8H28C42 8 49 17 49 30C49 44 42 52 28 52H9M30 52L51 100"],
    S: [66, "M47 27C46 15 38 8 27 8C15 8 8 16 8 27C8 39 17 43 28 48C40 53 48 59 48 72C48 85 40 92 27 92C15 92 7 85 6 73"], T: [61, "M2 8H50M26 8V100"], U: [71, "M9 0V69C9 84 16 92 29 92C42 92 49 84 49 69V0"], V: [64, "M4 0L27 94L50 0"], Y: [62, "M3 0L26 50L49 0M26 50V100"], Z: [63, "M5 8H47L8 92H49"],
    a: [63, "M46 30V100M46 58C45 44 38 36 27 36C15 36 8 46 8 64C8 82 15 92 27 92C38 92 45 84 46 70"], b: [62, "M9 0V100M9 58C10 44 17 36 28 36C40 36 47 46 47 64C47 82 40 92 28 92C17 92 10 84 9 70"], c: [55, "M44 50C42 41 36 36 27 36C15 36 8 46 8 64C8 82 15 92 27 92C36 92 42 87 44 78"], d: [63, "M46 0V100M46 58C45 44 38 36 27 36C15 36 8 46 8 64C8 82 15 92 27 92C38 92 45 84 46 70"],
    e: [60, "M9 63H45V60C45 45 39 36 27 36C15 36 8 46 8 64C8 82 15 92 28 92C36 92 42 88 45 81"], h: [62, "M9 0V100M9 56C11 43 17 36 27 36C38 36 44 43 44 56V100"], i: [31, "M10 30V100M10 6V18"], j: [32, "M13 30V101C13 112 8 116 -1 116M13 6V18"], k: [57, "M9 0V100M43 30L12 69M23 56L46 100"], l: [31, "M10 0V100"],
    m: [92, "M9 100V30M9 56C11 43 17 36 25 36C35 36 41 43 41 56V100M41 56C43 43 49 36 57 36C67 36 73 43 73 56V100"], n: [62, "M9 100V30M9 56C11 43 17 36 27 36C38 36 44 43 44 56V100"], o: [61, OO], p: [62, "M9 30V126M9 58C10 44 17 36 28 36C40 36 47 46 47 64C47 82 40 92 28 92C17 92 10 84 9 70"],
    r: [47, "M9 100V30M9 60C11 45 20 36 34 38"], s: [53, "M41 47C38 39 32 36 25 36C16 36 10 41 10 49C10 58 17 61 25 63C35 66 42 70 42 79C42 88 35 92 25 92C15 92 9 88 7 79"], t: [47, "M15 16V74C15 87 21 92 34 91M2 40H34"], u: [62, "M44 30V100M9 30V74C9 86 15 92 25 92C36 92 43 84 44 72"], v: [54, "M4 30L25 95L46 30"], z: [54, "M4 37H41L6 92H43"], " ": [34, ""]
  };
  /* háčky a čárky: [základ, posun x, znaménko] */
  var ACC = { "á": ["a", "M22 20L35 2"], "í": ["ı", "M8 20L21 2"], "ř": ["r", "M9 3L21 17L33 3"], "š": ["s", "M13 3L25 17L37 3"], "ž": ["z", "M11 3L23 17L35 3"], "č": ["c", "M14 3L27 17L40 3"], "ů": ["u", "M26 1A8 8 0 1 1 25.9 1Z"], "ý": ["v", "M20 20L33 2"], "é": ["e", "M21 20L34 2"],
    "Ó": ["O", "M22 -10L36 -28"], "Á": ["A", "M21 -10L35 -28"], "Í": ["I", "M5 -10L19 -28"], "Ě": ["E", "M14 -27L28 -12L42 -27"], "ě": ["e", "M14 3L27 17L40 3"], "É": ["E", "M22 -10L36 -28"], "Ý": ["Y", "M20 -10L34 -28"], "Č": ["C", "M14 -27L28 -12L42 -27"], "Ř": ["R", "M14 -27L28 -12L42 -27"], "Š": ["S", "M13 -27L27 -12L41 -27"], "Ž": ["Z", "M14 -27L28 -12L42 -27"] };
  GL["ı"] = [31, "M10 30V100"];
  function glyph(ch) { var a = ACC[ch]; return a ? [GL[a[0]][0], GL[a[0]][1] + a[1]] : GL[ch]; }

  /** Nápis vystředěný na x, účaří y. extra["max-width"] zúží delší nápis, extra["text-anchor"]="start" zarovná vlevo. */
  function text(x, y, str, size, fill, extra) {
    str = String(str); extra = extra || {};
    var gl = str.split("").map(glyph), H = size * 0.715, col = fill || C.black, i;
    if (gl.some(function (q) { return !q; })) {
      var a = { x: x, y: y, "text-anchor": "middle", "font-family": FONT, "font-size": size, "font-weight": 700, fill: col, text: str };
      for (var k in extra) if (k !== "max-width") a[k] = extra[k];
      return s("text", a);
    }
    var w = 0; for (i = 0; i < gl.length; i++) w += gl[i][0]; w -= 13;
    var sy = H / 100, sx = sy, max = extra["max-width"];
    if (max && w * sx > max) sx = max / w;
    var bold = (extra["font-weight"] || 700) >= 800 ? 18 : 15, x0 = x - (extra["text-anchor"] === "start" ? 0 : w * sx / 2), out = "", at = 0;
    // celý nápis jako jedna cesta: posun jednotlivých písmen přímo v absolutních souřadnicích
    for (i = 0; i < gl.length; i++) { out += shift(gl[i][1], at); at += gl[i][0]; }
    return s("path", { d: out, fill: "none", stroke: col, "stroke-width": bold, "stroke-linejoin": "round", transform: "translate(" + x0.toFixed(2) + " " + (y - H).toFixed(2) + ") scale(" + sx.toFixed(4) + " " + sy.toFixed(4) + ")" });
  }
  var shiftCache = {};
  function shift(d, dx) { // posune cestu z tabulky GL o dx (umí M L H V C A Z)
    if (!dx) return d;
    var key = dx + d;
    if (shiftCache[key]) return shiftCache[key];
    return (shiftCache[key] = d.replace(/([MLHVCAZ])([^MLHVCAZ]*)/g, function (all, c, body) {
      if (c === "Z" || c === "V") return all;
      var n = body.match(/-?[\d.]+/g).map(Number);
      return c + n.map(function (v, i) { return (c === "H" || (c === "A" ? i % 7 === 5 : i % 2 === 0)) ? +(v + dx).toFixed(1) : v; }).join(" ");
    }));
  }

  /** Hrot šipky se zpětnými břity: vrchol (x,y), směr ve stupních (0 = nahoru, 90 = vpravo), stem = polovina šířky dříku (naváže ho). */
  function head(x, y, deg, color, len, half, stem) {
    len = len || 16; half = half || 12;
    return s("path", {
      d: "M0 0L" + half + " " + (len * 1.12).toFixed(2) + "L" + (stem || half * .5).toFixed(2) + " " + (len * .97).toFixed(2) + (stem ? "V" + (len * 1.3).toFixed(2) + "H" + (-stem).toFixed(2) + "V" + (len * .97).toFixed(2) : "H" + (-half * .5).toFixed(2)) + "L" + (-half) + " " + (len * 1.12).toFixed(2) + "Z",
      fill: color || C.black, transform: "translate(" + x + " " + y + ") rotate(" + deg + ")"
    });
  }
  /** Šipka: dráha d (tah), hrot na konci. */
  function arrow(d, tipX, tipY, deg, color, w, len, half) {
    return g(null, line(d, color, w || 9, { "stroke-linecap": "butt", "stroke-linejoin": "miter" }), head(tipX, tipY, deg, color, len, half, (w || 9) / 2));
  }
  function mirror(el) { return g({ transform: "translate(100 0) scale(-1 1)" }, el); }
  function place(el, x, y, sc) { return g({ transform: "translate(" + x + " " + y + ") scale(" + sc + ") translate(-50 -50)" }, el); }

  /* ======================= SYMBOLY Z VYHLÁŠKY ======================= */
  function sym(id, c, k) {
    var d = SYM[id];
    return d ? path(d[0], c || C.black, { transform: "translate(50 50) scale(" + (k || 1) / 10 + ")" }) : g(null);
  }
  /** Symbol na místě a ve velikosti jako na skutečné značce (souřadnice značky). */
  function real(id, c, flip) {
    function art() {
      var d = SYM[id];
      if (!d) return g(null);
      var k = d[3] / 1000;
      return path(d[0], c || C.black, { transform: "translate(" + (flip ? 100 - d[1] : d[1]) + " " + d[2] + ") scale(" + (flip ? -k : k).toFixed(5) + " " + k.toFixed(5) + ")" });
    }
    art.raw = true;
    return art;
  }

  /* ======================= PIKTOGRAMY (rámeček 0..100) ======================= */
  var P = {};
  function def(name, id, k) { P[name] = function (o) { return sym(id, o && o.c, k); }; }
  def("pedestrian", "man", .96);      // chodec v kroku
  def("pedStand", "man", .9);
  def("children", "children", .92);
  def("crossing", "crossing", 1);     // chodec na přechodu
  def("worker", "worker", .94);
  def("riderHorse", "rider", .96);
  def("horseCart", "horse", 1);
  def("handcart", "handcart", 1);
  def("scooterPerson", "scooter", .96);
  def("carFront", "car", .72);
  def("carRear", "carRear", .72);
  def("truckSide", "truck", .96);     // kabina vlevo
  def("busSide", "bus", .98);
  def("moto", "moto", .98);
  def("bike", "bike", .98);
  def("cyclist", "cyclist", .96);
  def("tractor", "tractor", .94);
  def("tram", "tram", .96);
  def("loco", "loco", .96);
  def("trailer", "trailer", .94);
  def("plane", "plane", .9);
  def("cow", "cow", .96);
  def("deer", "deer", .96);
  def("snow", "snow", .92);
  def("pedChild", "pedChild", .96);   // dospělý s dítětem (C7a)
  def("roundabout", "roundA", .96);   // tři šipky do kruhu, proti směru hodinových ručiček
  def("tunnel", "tunnel", .9);
  P.ice = P.snow;
  P.carSide = function (o) { // míří vpravo
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null,
      path("M5 63C4 56 5 51 10 49L24 46L39 33.5Q42 31 47 31H63Q68 31 71 34L82 45.5L91 48Q95.5 49.5 95.5 55V61Q95.5 64 92 64H86A11 11 0 0 0 64.4 64H37.2A11 11 0 0 0 15.6 64H7Q5.2 64 5 63Z", c),
      path("M31 45L42.5 35.8Q44 34.6 46.5 34.6H52V45.2ZM56 45.2V34.6H63Q66.4 34.6 68.4 36.6L76.6 45.6Z", bg),
      circ(26.4, 65.6, 8.6, c), circ(26.4, 65.6, 3.6, bg), circ(75.2, 65.6, 8.6, c), circ(75.2, 65.6, 3.6, bg));
  };
  P.truckRear = function (o) { // nákladní automobil zezadu (B22)
    var c = (o && o.c) || C.black;
    return g(null, rect(25, 8, 50, 72, 4, c), rect(28, 76, 13, 17, 2.5, c), rect(59, 76, 13, 17, 2.5, c));
  };
  P.camper = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null, path("M92 66V30Q92 25 87 25H16Q8 25 7 31L6 37H24L17 47L9 50Q6 51 6 55V66Z", c),
      path("M19 48L26 39H33V48Z", bg), rect(66, 34, 16, 11, 1.5, bg), rect(45, 32, 13, 30, 1.5, "none", { stroke: bg, "stroke-width": 1.6 }),
      circ(24, 66, 9, c), circ(24, 66, 3.4, bg), circ(76, 66, 9, c), circ(76, 66, 3.4, bg));
  };

  /* ---- příroda a povrch ---- */
  P.water = function (o) {
    var c = (o && o.c) || C.black;
    return line("M6 80 Q14 74 22 80 T38 80 T54 80 T70 80 T86 80 T100 80", c, 4);
  };
  P.hump = function (o) { // zpomalovací práh (IP2)
    return path("M4 74H31C35 60 42 53 50 53C58 53 65 60 69 74H96V82H4Z", (o && o.c) || C.black);
  };
  P.signals = function () { // světelné signály (A10): tři světla nad sebou
    return g(null, [["#d3221c", 0], ["#fbe200", 1], ["#138a43", 2]].map(function (q) { return circ(50, 43.6 + q[1] * 14.3, 6.1, q[0], { stroke: C.black, "stroke-width": 1 }); }));
  };
  P.signals.raw = true;
  P.xcross = function (o) { // křižovatka (A3)
    var c = (o && o.c) || C.black;
    return line("M39 54.8L61 76.8M61 54.8L39 76.8", c, 7.4, { "stroke-linecap": "butt" });
  };
  P.xcross.raw = true;
  P.horn = function (o) { // trubka (B23)
    var c = (o && o.c) || C.black;
    return g(null, path("M1 24C5 36 15 38 30 38V44C15 44 5 46 1 58Z", c, { stroke: c, "stroke-width": 1, "stroke-linejoin": "round" }),
      line("M14 41H57C63 41 67 45 67 50C67 55 63 59 57 59H23C19.5 59 18 57 18 54.5C18 52 19.5 50 23 50H80", c, 5.6), circ(87.6, 50, 11.4, c));
  };
  P.dangerGoods = function () { // B18 – cisterna zezadu s oranžovým čelem
    return g(null, path("M38 28.6H62L65 55.2H35Z", C.orange, { stroke: C.black, "stroke-width": 1.9, "stroke-linejoin": "round" }), rect(34, 57.6, 32, .9, 0, C.black), axle(66.5, 14, 5, 11.6, 2.7, 2.2));
  };
  P.dangerGoods.raw = true;
  function axle(y, half, ww, wh, disc, bar) { // náprava zezadu (B14, B18)
    return g(null, rect(50 - half, y - bar / 2, 2 * half, bar, 0, C.black), circ(50, y, disc, C.black), rect(50 - half - ww + 1.2, y - wh / 2, ww, wh, 1.4, C.black), rect(50 + half - 1.2, y - wh / 2, ww, wh, 1.4, C.black));
  }
  P.waterGoods = function () { // B19 – cisterna nad vodní hladinou
    return g(null, s("ellipse", { cx: 50, cy: 33.4, rx: 15.8, ry: 10.8, fill: C.orange }), rect(28.8, 43.8, 42.4, 2.6, 0, C.black), axle(53.2, 16.2, 6.2, 12, 2.7, 2.4),
      line("M28.6 63.4Q32.1 60.4 35.6 63.4T42.6 63.4T49.6 63.4T56.6 63.4T63.6 63.4T71.4 63.4M28.6 70Q32.1 67 35.6 70T42.6 70T49.6 70T56.6 70T63.6 70T71.4 70", C.blue, 3.4, { "stroke-linecap": "butt" }));
  };
  P.waterGoods.raw = true;
  def("chains", "chains", .92);       // pneumatika se sněhovým řetězem (C5a)
  P.wheelchair = function (o) {
    var c = (o && o.c) || C.white;
    return g(null, circ(43, 12, 7.6, c), line("M43 24V52H65L75 82L84 78", c, 8, { "stroke-linecap": "butt" }), line("M43 36H62", c, 6.5, { "stroke-linecap": "butt" }),
      path("M34 42A25 25 0 1 0 67 74", "none", { stroke: c, "stroke-width": 7 }));
  };
  P.parkDisc = function (o) { // parkovací kotouč
    var c = (o && o.c) || C.white, bg = (o && o.bg) || C.blue;
    return g(null, rect(14, 14, 72, 72, 8, c), circ(50, 50, 26, bg), circ(50, 50, 18, c), line("M50 50V36M50 50L60 56", bg, 5));
  };
  P.parkMeter = function (o) { // hlava parkovacích hodin
    var c = (o && o.c) || C.white, bg = (o && o.bg) || C.blue;
    return g(null, path("M6 24Q50 -8 94 24L76 80H60V94H40V80H24Z", c), path("M20 28Q50 8 80 28L74 46Q50 32 26 46Z", bg), line("M39 18L42 40M61 18L58 40", c, 6, { "stroke-linecap": "butt" }));
  };
  P.hospital = function (o) { return text(50, 70, "H", 64, (o && o.c) || C.white); };
  P.cross = function (o) { var c = (o && o.c) || C.red; return path("M38 14H62V38H86V62H62V86H38V62H14V38H38Z", c); };
  P.fuel = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null, path("M22 18Q22 10 30 10H54Q62 10 62 18V84H22Z", c), rect(29, 18, 26, 19, 2.5, bg), rect(16, 83, 52, 8, 1.5, c),
      line("M62 48H68Q73 48 73 53V72Q73 78 78.5 78Q84 78 84 72V38L73 26", c, 5), path("M77 30L87 39V48H80Q77 48 77 45Z", c));
  };
  P.house = function (o) {
    var c = (o && o.c) || C.white, bg = (o && o.bg) || C.blue;
    return g(null, path("M50 8L94 44H84V92H16V44H6Z", c), rect(42, 60, 16, 32, 0, bg), rect(62, 54, 13, 13, 0, bg), rect(25, 54, 13, 13, 0, bg));
  };

  /* ---- šipky ---- */
  P.arrowUp = function (o) {
    var c = (o && o.c) || C.white, w = (o && o.w) || 17;
    return arrow("M50 94V34", 50, 4, 0, c, w, 32, 24);
  };
  P.arrowHere = function (o) { // C3a – „zde vpravo“: vodorovná šipka vpravo
    var c = (o && o.c) || C.white;
    return arrow("M4 50H68", 98, 50, 90, c, 17, 33, 25);
  };
  P.arrowDiag = function (o) { // C4a – objíždění vpravo: šipka šikmo dolů vpravo
    var c = (o && o.c) || C.white;
    return arrow("M18 18L64 64", 84, 84, 135, c, 17, 32, 24);
  };
  P.arrowsBothDiag = function (o) { // C4c
    var c = (o && o.c) || C.white;
    return g(null, arrow("M50 12V38L27 61", 11, 77, 225, c, 13, 25, 18), arrow("M50 12V38L73 61", 89, 77, 135, c, 13, 25, 18));
  };
  function noTurn(flip) { // B24 odbočování vpravo (vlevo zrcadlově)
    var f = function () { var a = arrow("M36.7 75V47Q36.7 38.7 45 38.7H61", 75.5, 38.7, 90, C.black, 10.5, 15.6, 13.6); return flip ? mirror(a) : a; };
    f.raw = true; return f;
  }
  P.uturn = function () { // B25 otáčení
    return arrow("M63.7 73.4V41.700A13.85 13.85 0 0 0 36 41.700V60", 36, 74.2, 180, C.black, 10.5, 15.6, 12);
  };
  P.uturn.raw = true;
  P.roundArrow = function () { // IP1 okruh – šikmý ovál se šipkou
    return g({ transform: "translate(50 50) rotate(-45)" }, line("M8.5 -24.3A33.5 25.1 0 1 1 -12 -23.4", C.white, 6.6, { "stroke-linecap": "butt" }), head(4.6, -24.8, 86, C.white, 14, 10.5, 3.3));
  };
  P.roundArrow.raw = true;
  P.priorityArrows = function (o) { // P7 / P8 – šipky: o.mine = barva vlastní (nahoru), o.other = protisměr (dolů)
    var a = [[38.6, 23.6, 75.8, 9.8, 15.5, 11.4, 61.1], [31, 12.4, 87.6, 15.6, 24, 18.4, 68.9]][o.big ? 1 : 0], y0 = a[1], y1 = a[2];
    return g(null, arrow("M" + a[0] + " " + y0 + "V" + (y1 - a[4]), a[0], y1, 180, o.other, a[3], a[4], a[5]), arrow("M" + a[6] + " " + y1 + "V" + (y0 + a[4]), a[6], y0, 0, o.mine, a[3], a[4], a[5]));
  };
  P.oneWayH = function (o) { // vodorovná šipka →
    var c = (o && o.c) || C.white;
    return arrow("M8 50H66", 96, 50, 90, c, 15, 30, 21);
  };
  P.deadEnd = function () { // IP10a – bílá svislá, červený příčný pruh
    return g(null, rect(39, 33, 22, 61, 0, C.white), rect(20, 13, 60, 20, 0, C.red, { stroke: C.white, "stroke-width": 2.4 }));
  };

  /* ---- čísla a rozměry (souřadnice značky) ---- */
  P.axle = function (o) {
    return g(null, text(45.8, 44.5, (o.t || "2t").charAt(0), 26.5, C.black), text(57.4, 44.5, "t", 21, C.black), line("M50 48V54", C.black, 2.8, { "stroke-linecap": "butt" }), head(50, 59.6, 180, C.black, 6.4, 5.4), axle(66.5, 17.6, 6.4, 16.4, 4, 2.8));
  };
  P.axle.raw = true;
  function mainPart(t) { // „2,5“: velké číslo a menší desetina
    var q = t.split(",");
    return g(null, text(40.6, 58.6, q[0], 31.5, C.black), text(51.6, 58.6, ",", 31.5, C.black), text(60.8, 58.6, q[1], 21, C.black));
  }
  P.width = function (o) {
    return g(null, path("M19 38Q15.6 50 19 62L26.8 50Z", C.black), path("M81 38Q84.4 50 81 62L73.2 50Z", C.black), mainPart(o.t || "2,5"), text(50, 73.2, "m", 15.5, C.black));
  };
  P.width.raw = true;
  P.height = function (o) {
    return g(null, path("M37.5 20Q50 15.8 62.5 20L50 27.600Z", C.black), path("M37.5 80Q50 84.2 62.5 80L50 72.400Z", C.black), g({ transform: "translate(0 -4)" }, mainPart(o.t || "3,5")), text(50, 68.4, "m", 15.5, C.black));
  };
  P.height.raw = true;
  P.length = function (o) {
    var c = C.black;
    return g(null, real("truck")(), line("M31 70.500H39.500M69 70.500H60.5", c, 2.2, { "stroke-linecap": "butt" }), head(25.5, 70.5, 270, c, 6.4, 4.2), head(74.5, 70.5, 90, c, 6.4, 4.2), text(50, 73.4, o.t || "10 m", 8, c));
  };
  P.length.raw = true;
  P.distance = function (o) { // B34 – dvě vozidla a odstup
    var c = C.black;
    return g(null, place(P.truckSide(), 32.5, 45, .3), place(P.truckSide(), 67.5, 45, .3), line("M31 62.500H69", c, 1.8, { "stroke-linecap": "butt" }), head(26, 62.5, 270, c, 6, 4), head(74, 62.5, 90, c, 6, 4), text(50, 75, o.t || "50 m", 11.5, c));
  };
  P.distance.raw = true;

  /* ======================= RÁMEČKY ======================= */
  /** Rovnostranný trojúhelník kolem středu (50, cy) s poloměrem vepsané kružnice r; dir -1 = špičkou dolů. */
  function tri(r, dir) {
    var cy = dir < 0 ? 37.2 : 62.3, d = dir < 0 ? -1 : 1, w = r * 1.7320508;
    return "50," + (cy - 2 * r * d).toFixed(2) + " " + (50 + w).toFixed(2) + "," + (cy + r * d).toFixed(2) + " " + (50 - w).toFixed(2) + "," + (cy + r * d).toFixed(2);
  }
  function triFrame(dir) { // černá linka, bílý lem, červený okraj, bílá plocha – poměry podle skutečné značky
    function p(r, w, col) { return s("polygon", { points: tri(r, dir), fill: col, stroke: w ? col : null, "stroke-width": w || null, "stroke-linejoin": "round" }); }
    return [p(25.05, 11.3, C.rim), p(25.05, 9.6, C.white), p(25.05, 5.6, C.red), p(18.4, 0, C.white)];
  }
  function disc(inner, ring) { // kulatá značka: černá linka, bílý lem, (mezikruží) a plocha
    return [circ(50, 50, 49, C.rim), circ(50, 50, 48, C.white), circ(50, 50, 45.8, ring || inner), ring ? circ(50, 50, 34.5, inner) : null];
  }
  var DX = 0.4226, DY = -0.9063; // konce zákazů: čáry pod úhlem 65°
  function slashes(n, color, w, r, gap) { // rovnoběžné čáry přes kruh (tětivy)
    var out = [];
    for (var i = 0; i < n; i++) {
      var d = (i - (n - 1) / 2) * (gap || 2.85), half = Math.sqrt(Math.max(0, r * r - d * d)), cx = 50 - DY * d, cy = 50 + DX * d;
      out.push(line("M" + (cx - DX * half).toFixed(1) + " " + (cy - DY * half).toFixed(1) + " L" + (cx + DX * half).toFixed(1) + " " + (cy + DY * half).toFixed(1), color, w, { "stroke-linecap": "butt" }));
    }
    return out;
  }
  function board(x, y, w, h, rx, o, fill, border) { // obdélníková značka s vnitřním lemem
    var col = o.color || fill, fg = o.border || border, light = col === C.white || col === C.yellow;
    return [rect(x, y, w, h, rx, light ? C.rim : col), light ? rect(x + .8, y + .8, w - 1.6, h - 1.6, rx - .8, col) : null, rect(x + 3.2, y + 3.2, w - 6.4, h - 6.4, rx - 2, "none", { stroke: fg, "stroke-width": 2.5 })];
  }

  var FRAMES = {
    /* výstražný trojúhelník */
    tri: { shape: "triangle", vb: [100, 100], bg: function () { return triFrame(1); }, art: function (el) { return place(el, 50, 65, 0.43); } },
    /* obrácený trojúhelník (P4, P5) */
    invtri: { shape: "inverted", vb: [100, 100], bg: function () { return triFrame(-1); }, art: function (el) { return place(el, 50, 34, 0.36); } },
    /* kosočtverec (P2, P3) */
    diamond: { shape: "diamond", vb: [100, 100], bg: function () {
      return [s("polygon", { points: "50,3.4 96.6,50 50,96.6 3.4,50", fill: C.white, stroke: C.rim, "stroke-width": 3.6, "stroke-linejoin": "round" }),
        s("polygon", { points: "50,3.4 96.6,50 50,96.6 3.4,50", fill: C.white, stroke: C.white, "stroke-width": 1.8, "stroke-linejoin": "round" }),
        s("polygon", { points: "50,9 91,50 50,91 9,50", fill: "none", stroke: C.black, "stroke-width": 1.8, "stroke-linejoin": "round" }),
        s("polygon", { points: "50,22 78,50 50,78 22,50", fill: C.yellow, stroke: C.black, "stroke-width": 1.4, "stroke-linejoin": "round" })];
    }, art: function (el) { return el; } },
    /* osmiúhelník STOP */
    oct: { shape: "octagon", vb: [100, 100], bg: function () {
      function oc(r, col) {
        var pts = [];
        for (var i = 0; i < 8; i++) { var a = Math.PI / 8 + i * Math.PI / 4; pts.push((50 + r * Math.cos(a)).toFixed(2) + "," + (50 + r * Math.sin(a)).toFixed(2)); }
        return s("polygon", { points: pts.join(" "), fill: col, stroke: col, "stroke-width": 2, "stroke-linejoin": "round" });
      }
      return [oc(51, C.rim), oc(49.9, C.white), oc(47.2, C.red)];
    }, art: function (el) { return el; } },
    /* zákazový kruh: bílý s červeným mezikružím */
    ring: { shape: "circle", vb: [100, 100], bg: function () { return disc(C.white, C.red); }, art: function (el) { return place(el, 50, 50, 0.52); } },
    /* zákaz zastavení/stání: modrý s červeným mezikružím */
    ringblue: { shape: "circle", vb: [100, 100], bg: function () { return disc(C.blue, C.red); }, art: function (el) { return el; } },
    /* konec zákazu: bílý kruh, šedý symbol, pět černých šikmých čar */
    end: { shape: "circle", vb: [100, 100], bg: function () { return [circ(50, 50, 49, C.black), circ(50, 50, 46.2, C.white)]; },
      art: function (el) { return place(el, 50, 50, 0.72); }, fg: function () { return slashes(5, C.black, 1.5, 46.6); } },
    /* příkazový modrý kruh */
    blue: { shape: "circle", vb: [100, 100], bg: function () { return disc(C.blue); }, art: function (el) { return place(el, 50, 50, 0.76); } },
    /* konec příkazu: modrý kruh s červeným pruhem */
    blueend: { shape: "circle", vb: [100, 100], bg: function () { return disc(C.blue); }, art: function (el) { return place(el, 50, 50, 0.76); }, fg: function () { return slashes(1, C.red, 9.4, 45.6); } },
    /* informativní čtverec (modrý; opts.color mění barvu) */
    sq: { shape: "square", vb: [100, 100], bg: function (o) { return board(1.5, 1.5, 97, 97, 8, o, C.blue, C.white); }, art: function (el, o) { return place(el, 50, 50, o.scale || 0.72); } },
    /* informativní obdélník na výšku (3 : 4) */
    portrait: { shape: "rect", vb: [100, 100], bg: function (o) { return board(13.5, 1.5, 73, 97, 8, o, C.blue, C.white); }, art: function (el, o) { return place(el, 50, 50, o.scale || 0.6); } },
    /* dodatková tabulka (E) – bílý obdélník s černým okrajem, 100×50 */
    plate: { shape: "rect", vb: [100, 50], bg: function (o) { return board(1.5, 1.5, 97, 47, 5.5, o, C.white, C.black); }, art: function (el) { return el; } },
    /* úzká svislá tabulka (E 8a–c) */
    tall: { shape: "rect", vb: [38, 100], bg: function (o) { return board(1.5, 1.5, 35, 97, 5.5, o, C.white, C.black); }, art: function (el) { return el; } },
    /* široký obdélník 100×66 (IP, IZ, IS) */
    wide: { shape: "rect", vb: [100, 66], bg: function (o) { return board(1.5, 1.5, 97, 63, 7, o, C.blue, C.white); }, art: function (el) { return el; } },
    /* bez rámečku (např. návěstní desky, výstražné kříže) */
    none: { shape: "rect", vb: [100, 100], bg: function () { return []; }, art: function (el) { return el; } }
  };

  function fmt(code) { return String(code).replace(/^([A-Z]+)(\d.*)$/, "$1 $2"); }

  /** Vykreslí značku. art = funkce vracející piktogram/obsah (volá se až tady); art.raw = kreslí rovnou v souřadnicích značky. */
  function render(code, name, frame, art, size, opts) {
    opts = opts || {};
    var F = FRAMES[frame] || FRAMES.none;
    var vb = opts.vb || F.vb, big = Math.max(vb[0], vb[1]);
    size = size || 64;
    var svg = s("svg", {
      viewBox: "0 0 " + vb[0] + " " + vb[1], width: Math.round(size * vb[0] / big), height: Math.round(size * vb[1] / big),
      role: "img", "aria-label": fmt(code) + " – " + name, class: "sl-sign sl-" + F.shape, focusable: "false"
    });
    root.Learn.append(svg, F.bg(opts));
    if (art) {
      var content = art(opts);
      if (content) root.Learn.append(svg, opts.raw || art.raw ? content : F.art(content, opts));
    }
    if (F.fg) root.Learn.append(svg, F.fg(opts));
    if (opts.over) root.Learn.append(svg, opts.over()); // nad piktogramem (červené přeškrtnutí apod.)
    return svg;
  }

  /** Červené přeškrtnutí přes zákazový kruh („\“). */
  function strike() { return line("M25 25L75 75", C.red, 8.4, { "stroke-linecap": "butt" }); }

  /** Značka + dodatkové tabulky pod sebou (pro obrázky v obsahu). */
  function stack(codes, size) {
    var L = root.Learn, wrap = L.h("div", { class: "sl-stack", role: "group", "aria-label": codes.map(fmt).join(" + ") });
    codes.forEach(function (c, i) {
      var d = L.signs[c];
      var isPlate = d && d.cat === "E";
      wrap.appendChild(L.drawSign(c, isPlate ? Math.round(size * 0.92) : size));
    });
    return wrap;
  }

  function shapeOf(frame) { return (FRAMES[frame] || FRAMES.none).shape; }

  root.SignLib = {
    C: C, FONT: FONT, P: P, FRAMES: FRAMES, SYM: SYM,
    g: g, path: path, line: line, circ: circ, rect: rect, text: text, head: head, arrow: arrow, mirror: mirror, place: place, sym: sym, real: real, noTurn: noTurn,
    slashes: slashes, strike: strike, render: render, stack: stack, fmt: fmt, shapeOf: shapeOf
  };
})(typeof window !== "undefined" ? window : globalThis);
