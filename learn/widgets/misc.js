/* learn/widgets/misc.js – vlastník: agent misc.
 * Widgety: license-groups, points-meter, inspection-timeline, tyre-tread, first-aid-flow, cpr-trainer, recovery-position.
 * Kresby pro bloky „figure“ v learn/content/misc.js: window.MiscArt.*  · Logika pro testy: window.MiscLogic.
 * Při načtení se nesahá na DOM – vše až v mount() / při volání kreslicí funkce. */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;
  var h = L.h, s = L.s;

  /* ---------------------------------------------------------------- společné */
  var C = {
    skin: "#f1c6a1", skinLine: "#c48e66", hair: "#4d3a2c",
    victim: "#4f7cc4", victimD: "#3b609e", rescuer: "#e8742a", rescuerD: "#b9581a",
    blood: "#c62828", cloth: "#efe7d6", red: "#d43a2f", tyre: "#2c3038", tyreHi: "#474d58",
    wheel: "#2a2e35", hub: "#c9ced6"
  };
  function reduced() { try { return root.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function svgEl(vb, label, cls) { return s("svg", { viewBox: vb, class: "mi-svg" + (cls ? " " + cls : ""), role: "img", "aria-label": label }); }
  function txt(x, y, t, o) {
    o = o || {};
    return s("text", { x: x, y: y, "text-anchor": o.anchor || "middle", "font-size": o.size || 12, "font-weight": o.weight || 650,
      class: o.cls || "mi-t", fill: o.fill || null, transform: o.transform || null, text: t });
  }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function fmtDec(n, d) { return n.toFixed(d).replace(".", ","); }
  function chipBtn(label, pressed, fn) {
    var b = h("button", { type: "button", class: "w-chip", "aria-pressed": pressed ? "true" : "false", onclick: fn });
    L.append(b, label);
    return b;
  }
  function setPressed(list, i) { list.forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); }); }
  function slider(label, min, max, step, val, show, onInput) {
    var out = h("output", { text: show(val) });
    var inp = h("input", { type: "range", min: min, max: max, step: step, value: val, "aria-label": label });
    inp.addEventListener("input", function () { var v = Number(inp.value); out.textContent = show(v); onInput(v); });
    var lab = h("label", { class: "w-slider" }, h("span", { class: "mi-sl-head" }, h("span", { text: label }), out), inp);
    lab.set = function (v) { inp.value = v; out.textContent = show(v); };
    return lab;
  }
  function poly(pts) { return pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "); }
  function centroid(pts) { var x = 0, y = 0; pts.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / pts.length, y / pts.length]; }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function line(x1, y1, x2, y2, attrs) { var a = attrs || {}; a.x1 = x1; a.y1 = y1; a.x2 = x2; a.y2 = y2; return s("line", a); }
  var MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];

  /* ================================================================ KONTROLNÍ NÁLEPKA
   * Šestiúhelník: vnější kruh = měsíce 1–12 (po dvou na každé straně), vnitřní kruh = 4 roky
   * a 4 pozice pro proražení roku. Proražený otvor = rok a měsíc, do kterého platí osvědčení (otázka RP1401141). */
  function hexV(R, k) { var a = (240 + 60 * k) * Math.PI / 180; return [R * Math.cos(a), R * Math.sin(a)]; }
  function ringRot(side) {
    var r = 270 + 60 * side + 90;
    while (r > 180) r -= 360;
    if (r > 90) r -= 180;
    if (r < -90) r += 180;
    return r;
  }
  function drawSticker(o) {
    var R = 100, r1 = 64, r2 = 34;
    var base = o.year - (((o.year - 2022) % 4) + 4) % 4;
    var g = s("g", { class: "mi-sticker", transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ") scale(" + ((o.size || 200) / 212) + ")" });
    var hex = function (r) { return [0, 1, 2, 3, 4, 5].map(function (k) { return hexV(r, k); }); };
    g.appendChild(s("polygon", { points: poly(hex(R + 5)), fill: "#1d1d1d" }));
    var holes = [];
    function hole(p, punched, r) {
      if (punched) holes.push(s("circle", { cx: p[0], cy: p[1], r: r, class: "mi-hole" }));
      else g.appendChild(s("circle", { cx: p[0], cy: p[1], r: r * 0.72, fill: "#1d1d1d" }));
    }
    // měsíce
    for (var i = 0; i < 12; i++) {
      var side = i >> 1, pts;
      if (i % 2 === 0) pts = [hexV(R, side), mid(hexV(R, side), hexV(R, side + 1)), mid(hexV(r1, side), hexV(r1, side + 1)), hexV(r1, side)];
      else pts = [mid(hexV(R, side), hexV(R, side + 1)), hexV(R, side + 1), hexV(r1, side + 1), mid(hexV(r1, side), hexV(r1, side + 1))];
      var month = ((3 + i) % 12) + 1, c = centroid(pts);
      g.appendChild(s("polygon", { points: poly(pts), fill: C.red, stroke: "#1d1d1d", "stroke-width": 2.2, "stroke-linejoin": "round" }));
      g.appendChild(s("text", { x: c[0], y: c[1] + 5.5, "text-anchor": "middle", "font-size": 16, "font-weight": 500, fill: "#1d1d1d",
        transform: "rotate(" + ringRot(side) + " " + c[0].toFixed(1) + " " + c[1].toFixed(1) + ")", text: String(month) }));
      if (month === o.month) hole(c, true, 10.5);
    }
    // roky: [strana, polovina (0 první, 1 druhá, -1 celá), rok, typ]
    var inner = [
      [0, 0, base + 2, "hole"], [0, 1, base + 3, "hole"], [1, -1, base + 3, "year"], [2, -1, base, "year"],
      [3, 0, base, "hole"], [3, 1, base + 1, "hole"], [4, -1, base + 1, "year"], [5, -1, base + 2, "year"]
    ];
    inner.forEach(function (it) {
      var sd = it[0], a1 = hexV(r1, sd), a2 = hexV(r1, sd + 1), b1 = hexV(r2, sd), b2 = hexV(r2, sd + 1), pts2;
      if (it[1] === -1) pts2 = [a1, a2, b2, b1];
      else if (it[1] === 0) pts2 = [a1, mid(a1, a2), mid(b1, b2), b1];
      else pts2 = [mid(a1, a2), a2, b2, mid(b1, b2)];
      var c2 = centroid(pts2);
      g.appendChild(s("polygon", { points: poly(pts2), fill: C.red, stroke: "#1d1d1d", "stroke-width": 2.2, "stroke-linejoin": "round" }));
      if (it[3] === "year") {
        g.appendChild(s("text", { x: c2[0], y: c2[1] + 7, "text-anchor": "middle", "font-size": 21, "font-weight": 800, fill: "#1d1d1d",
          transform: "rotate(" + ringRot(sd) + " " + c2[0].toFixed(1) + " " + c2[1].toFixed(1) + ")", text: String(it[2] % 100) }));
      } else hole(c2, it[2] === o.year, 9.5);
    });
    g.appendChild(s("polygon", { points: poly(hex(r2)), fill: "#d6d6d3", stroke: "#1d1d1d", "stroke-width": 2.2 }));
    g.appendChild(s("text", { x: 0, y: -5, "text-anchor": "middle", "font-size": 17, "font-weight": 500, fill: "#1d1d1d", text: "TK" }));
    g.appendChild(s("rect", { x: -11, y: 2, width: 22, height: 17, fill: "none", stroke: "#1d1d1d", "stroke-width": 1.2 }));
    g.appendChild(s("text", { x: 0, y: 14, "text-anchor": "middle", "font-size": 7, fill: "#1d1d1d", text: "ATEST" }));
    holes.forEach(function (x) { g.appendChild(x); });
    return g;
  }
  /** Tabulka RZ s nálepkou (pevné barvy – předmět ze zákona). */
  function plateWithSticker(o) {
    var g = s("g", { transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ")" });
    g.appendChild(s("rect", { x: 0, y: 0, width: 300, height: 66, rx: 7, fill: "#fbfbf8", stroke: "#2a2a2a", "stroke-width": 2.5 }));
    g.appendChild(s("rect", { x: 2, y: 2, width: 28, height: 62, rx: 5, fill: "#1f4fbf" }));
    g.appendChild(s("text", { x: 16, y: 54, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#fff", text: "CZ" }));
    for (var k = 0; k < 12; k++) { var a = k * Math.PI / 6; g.appendChild(s("circle", { cx: 16 + 7 * Math.cos(a), cy: 22 + 7 * Math.sin(a), r: 1.3, fill: "#ffd200" })); }
    g.appendChild(s("text", { x: 82, y: 50, "text-anchor": "middle", "font-size": 40, "font-weight": 700, fill: "#1d1d1d", "font-family": "system-ui, sans-serif", text: "1AB" }));
    g.appendChild(s("circle", { cx: 160, cy: 33, r: 26, fill: "#e9e9e6", stroke: "#bdbdb8" }));
    g.appendChild(drawSticker({ x: 160, y: 33, size: 46, month: o.month, year: o.year }));
    g.appendChild(s("text", { x: 238, y: 50, "text-anchor": "middle", "font-size": 40, "font-weight": 700, fill: "#1d1d1d", "font-family": "system-ui, sans-serif", text: "2345" }));
    return g;
  }

  /* ================================================================ OSOBY (vlastní piktogramy, bokorys) */
  function strk(d, col, w, cls) { return s("path", { d: d, fill: "none", stroke: col, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", class: cls || null }); }
  /** Plynulá sada snímků: el.at(t) prolne sousední snímky (t = číslo snímku, i desetinné). */
  function sequence(name) {
    var G = root.Gfx, a = G.frames(name, null, 0), b = G.frames(name, null, 0), out = s("g", { class: "mi-seq" }, a, b);
    b.style.opacity = 0;
    out.at = function (t) {
      var i = Math.floor(t + 1e-6), k = Math.max(0, t - i);
      a.frame(i);
      if (k) b.frame(i + 1);
      b.style.opacity = k;
    };
    return out;
  }
  /** Jedno stlačení hrudníku na snímcích aid_cpr (0 nahoře, 1 v půli, 2 stlačeno). */
  function compress(fr) {
    var id = fr.beat = (fr.beat || 0) + 1;
    [[0, 1], [45, 2], [190, 1], [250, 0]].forEach(function (q) { setTimeout(function () { if (fr.beat === id) fr.frame(q[1]); }, q[0]); });
  }

  /* ================================================================ MiscArt – obrázky do bloků figure */
  var MiscArt = {};
  MiscArt.sticker = drawSticker;

  MiscArt.stickerFigure = function () {
    var el = svgEl("0 0 640 250", "Kontrolní nálepka technické prohlídky na zadní tabulce registrační značky");
    el.appendChild(plateWithSticker({ x: 18, y: 92, month: 1, year: 2025 }));
    el.appendChild(drawSticker({ x: 470, y: 125, size: 210, month: 1, year: 2025 }));
    el.appendChild(s("path", { d: "M204 122 C 260 70, 320 70, 362 96", class: "mi-arrow", "marker-end": "" }));
    el.appendChild(s("path", { d: "M354 88 l10 9 l-13 4", class: "mi-arrow" }));
    el.appendChild(txt(140, 60, "zadní tabulka RZ", { size: 14, cls: "mi-t-muted" }));
    el.appendChild(txt(585, 30, "měsíc: 1", { size: 13, anchor: "end", cls: "mi-t-muted" }));
    el.appendChild(txt(585, 240, "rok: 2025", { size: 13, anchor: "end", cls: "mi-t-muted" }));
    return el;
  };

  MiscArt.plateFigure = function () {
    var el = svgEl("0 0 640 230", "Zadní tabulka musí být čitelná; zakrytá tabulka je protiprávní");
    function rear(x, ok) {
      var g = s("g", { transform: "translate(" + x + " 0)" });
      var car = s("g", { transform: "translate(140 192) scale(1.14)" }, s("ellipse", { cy: 6, rx: 130, ry: 13, fill: "url(#g-soft)" }), root.Gfx.sprite("carRear", "#8a96a8")), pl = s("g", { transform: "translate(-34 -82.4) scale(.227)" });
      pl.appendChild(plateWithSticker({ x: 0, y: 0, month: 6, year: 2027 }));
      car.appendChild(pl);
      if (!ok) { // kolo na nosiči zakrývá tabulku
        car.appendChild(strk("M-74 -36 H74", "#2a2e35", 7)); car.appendChild(strk("M-74 -37.6 H74", "#8b929c", 1.6));
        [-52, 52].forEach(function (cx) {
          car.appendChild(s("circle", { cx: cx, cy: -72, r: 33, fill: "none", stroke: "#1b1e23", "stroke-width": 4.6 })); car.appendChild(s("circle", { cx: cx, cy: -72, r: 30, fill: "none", stroke: "#b9c0c8", "stroke-width": 1.8 }));
          for (var a = 0; a < 14; a++) car.appendChild(line(cx, -72, cx + 29.5 * Math.cos(a * Math.PI / 7), -72 + 29.5 * Math.sin(a * Math.PI / 7), { stroke: "#c9ced4", "stroke-width": .6 }));
          car.appendChild(s("circle", { cx: cx, cy: -72, r: 3, fill: "#737a84" })); car.appendChild(strk("M" + (cx - 9) + " -40 v-9 M" + (cx + 9) + " -40 v-9", "#d43a2f", 3));
        });
        car.appendChild(strk("M-52 -72 L-6 -68 L-22 -112 Z M-22 -112 L36 -116 L-6 -68 M36 -122 L38 -112 L52 -72", "#14648c", 5)); car.appendChild(strk("M-51 -73.4 L-7 -69.4 M-21 -113.2 L36 -117.2 M37 -113 L51 -74", "#5eb0df", 1.4));
        car.appendChild(strk("M-22 -112 L-25 -122 M-34 -124 H-15", "#1b1e23", 4)); car.appendChild(strk("M36 -122 L34 -128 L44 -130 q6 3 1 8", "#1b1e23", 3));
        car.appendChild(s("circle", { cx: -6, cy: -68, r: 8, fill: "none", stroke: "#737a84", "stroke-width": 2.6 })); car.appendChild(strk("M-6 -68 L2 -56 M-3 -55 h10", "#30353d", 3));
      }
      g.appendChild(car);
      var badge = s("g", { transform: "translate(262 24)" });
      badge.appendChild(s("circle", { cx: 0, cy: 0, r: 17, class: ok ? "mi-ok-fill" : "mi-bad-fill" }));
      badge.appendChild(s("path", { d: ok ? "M-7 0 l5 5 l9 -10" : "M-6 -6 l12 12 M6 -6 l-12 12", stroke: "#fff", "stroke-width": 3.5, fill: "none", "stroke-linecap": "round" }));
      g.appendChild(badge);
      return g;
    }
    el.appendChild(rear(20, true));
    el.appendChild(rear(340, false));
    el.appendChild(txt(160, 227, "čitelná a nezakrytá", { size: 16, cls: "mi-t-muted" }));
    el.appendChild(txt(480, 227, "zakrytá nosičem: protiprávní", { size: 16, cls: "mi-t-muted" }));
    return el;
  };

  MiscArt.massFigure = function () {
    var el = svgEl("0 0 640 250", "Největší povolená, okamžitá a provozní hmotnost");
    var g = s("g", { transform: "translate(20 18) scale(1.6)" });
    vehicleArt(g, "carTrailer", 0);
    el.appendChild(g);
    var bars = [
      ["největší povolená", "pevná hodnota z technického průkazu – rozhoduje pro skupinu ŘO", 1.0, "mi-bar-a"],
      ["okamžitá", "kolik vozidlo váží právě teď (náklad, cestující)", 0.72, "mi-bar-b"],
      ["provozní", "prázdné vozidlo připravené k jízdě", 0.5, "mi-bar-c"]
    ];
    bars.forEach(function (b, i) {
      var y = 108 + i * 46;
      el.appendChild(txt(20, y + 5, b[0], { anchor: "start", size: 18, weight: 750 }));
      el.appendChild(s("rect", { x: 186, y: y - 12, width: 284, height: 20, rx: 10, class: "mi-bar-bg" }));
      el.appendChild(s("rect", { x: 186, y: y - 12, width: 284 * b[2], height: 20, rx: 10, class: b[3] }));
      el.appendChild(txt(20, y + 25, b[1], { anchor: "start", size: 13.5, weight: 500, cls: "mi-t-muted" }));
    });
    el.appendChild(txt(485, 105, "← pro B / B96 / B+E", { anchor: "start", size: 14, cls: "mi-t-accent" }));
    el.appendChild(txt(485, 150, "← nesmí překročit", { anchor: "start", size: 14, cls: "mi-t-muted" }));
    el.appendChild(txt(485, 167, "   limity z TP", { anchor: "start", size: 14, cls: "mi-t-muted" }));
    return el;
  };

  MiscArt.insuranceFigure = function () {
    var el = svgEl("0 0 640 260", "Kdo platí škodu: pojišťovna viníka, u nepojištěného vozidla Česká kancelář pojistitelů");
    function box(x, y, w, t1, t2, cls) {
      var g = s("g");
      g.appendChild(s("rect", { x: x, y: y, width: w, height: 58, rx: 12, class: cls || "mi-box" }));
      g.appendChild(txt(x + w / 2, y + 26, t1, { size: 16.5, weight: 750 }));
      if (t2) g.appendChild(txt(x + w / 2, y + 47, t2, { size: 12.5, weight: 500, cls: "mi-t-muted" }));
      return g;
    }
    function arrow(d, cls) {
      var g = s("g");
      g.appendChild(s("path", { d: d, class: cls || "mi-arrow" }));
      return g;
    }
    el.appendChild(box(16, 100, 150, "Nehoda", "škoda poškozenému"));
    el.appendChild(box(240, 24, 200, "Vozidlo pojištěno", "povinné ručení platí"));
    el.appendChild(box(240, 178, 200, "Vozidlo nepojištěno", "bez povinného ručení", "mi-box mi-box-bad"));
    el.appendChild(box(470, 24, 155, "Pojišťovna", "vyplatí poškozenému", "mi-box mi-box-good"));
    el.appendChild(box(470, 178, 155, "ČKP", "garanční fond, vymáhá", "mi-box mi-box-good"));
    el.appendChild(arrow("M166 120 C 200 120, 205 53, 236 53"));
    el.appendChild(arrow("M166 140 C 200 140, 205 207, 236 207"));
    el.appendChild(arrow("M440 53 L466 53"));
    el.appendChild(arrow("M440 207 L466 207"));
    [[236, 53], [236, 207], [466, 53], [466, 207]].forEach(function (p) {
      el.appendChild(s("path", { d: "M" + (p[0] - 9) + " " + (p[1] - 6) + " L" + p[0] + " " + p[1] + " L" + (p[0] - 9) + " " + (p[1] + 6), class: "mi-arrow" }));
    });
    el.appendChild(txt(320, 253, "Provozovatel navíc platí ČKP příspěvek za každý den bez pojištění.", { size: 15, cls: "mi-t-bad", weight: 650 }));
    return el;
  };

  MiscArt.driveTimeFigure = function () {
    var el = svgEl("0 0 640 200", "Doba řízení 4,5 hodiny a přestávka 45 minut, případně rozdělená na 15 a 30 minut");
    var x0 = 40, sc = 104; // px za hodinu
    function seg(y, from, to, cls, label) {
      el.appendChild(s("rect", { x: x0 + from * sc, y: y, width: (to - from) * sc - 2, height: 34, rx: 8, class: cls }));
      if (label) el.appendChild(txt(x0 + (from + to) / 2 * sc, y + 22, label, { size: 15, weight: 750, cls: cls === "mi-drive" ? "mi-t-onaccent" : "mi-t" }));
    }
    for (var hh = 0; hh <= 5; hh++) {
      el.appendChild(line(x0 + hh * sc, 22, x0 + hh * sc, 170, { class: "mi-grid" }));
      el.appendChild(txt(x0 + hh * sc, 190, hh + " h", { size: 14, cls: "mi-t-muted", weight: 500 }));
    }
    el.appendChild(txt(x0, 16, "A) najednou", { anchor: "start", size: 14, cls: "mi-t-muted" }));
    seg(24, 0, 4.5, "mi-drive", "řízení 4,5 h");
    seg(24, 4.5, 5.25, "mi-rest", "45 min");
    el.appendChild(txt(x0, 96, "B) rozděleně", { anchor: "start", size: 14, cls: "mi-t-muted" }));
    seg(104, 0, 2, "mi-drive", "2 h");
    seg(104, 2, 2.25, "mi-rest", "15");
    seg(104, 2.25, 4.75, "mi-drive", "2,5 h");
    seg(104, 4.75, 5.25, "mi-rest", "30 min");
    return el;
  };

  /* Řez hlavou ležícího: tvary podle „Tongue blocking airway.svg“ (Wikimedia Commons, volné dílo / public domain),
     https://commons.wikimedia.org/wiki/File:Tongue_blocking_airway.svg – přebarveno a doplněno o proud vzduchu a popisky.
     Levá polovina (x 3–242) = hlava v předklonu, jazyk zapadl; pravá (x 253–492) = záklon, dýchací cesty volné. */
  var AIRWAY_PD = {
    airway: "m189.58 134.42 29.126-35.317 22.513 3.2362-0.14071 39.679z",
    tongue: "m180.04 131.55c-5.5191-1.8017-14.681-7.1192-17.696-10.271-6.3448-6.6321-11.966-24-11.035-34.097 0.54891-5.9543 6.1579-17.199 9.9127-19.873 5.0402-3.5889 8.7136-2.3339 10.593 5.6295 3.0131 12.77 9.9955 21.414 15.585 23.559 0.87756 0.33675 1.5956 1.291 1.5956 2.1206 0 0.82958 1.2375 2.2772 2.75 3.217 3.6524 2.2693 6.2004 5.4128 6.2278 7.6831 0.0122 1.0151 0.96909 3.1754 2.1264 4.8006 2.0934 2.9399-0.0161 4.3855-1.9041 8.986-1.0437 2.5432-3.8862 5.3377-5.2849 6.382-2.8958 2.162-9.1714 3.0706-12.87 1.8632zm212.25-40.379c-5.2838-3.0019-10.635-7.8976-12.482-11.419-2.7663-5.2753-6.5184-18.655-6.5184-23.244 0-4.1038 0.34996-4.9586 2.4152-5.8996 2.0496-0.93387 3.2985-0.60367 8.25 2.1813 5.6987 3.2052 18.344 12.639 21.335 15.917 0.825 0.90409 4.1426 1.7919 6.1685 2.8327 2.026 1.0409 3.2353 3.5988 3.8913 4.8245 0.67066 1.2531 1.794 1.9978 2.5664 1.7014 3.3835-1.2984 0.91366 3.9366-4.5165 9.5729-5.7788 5.9982-5.9917 6.1137-11.25 6.1018-3.8926-0.009-6.5915-0.71187-9.8597-2.5687z",
    tissue: "m348.71 220.45c-4.4623-1.0085-11.227-2.9165-15.033-4.2402-7.7872-2.7081-21.875-11.534-27.744-17.381-5.1713-5.1519-11.641-15.195-17.215-26.726-3.7656-7.7888-4.8213-11.292-6.1125-20.283-2.466-17.171-2.3172-18.502 3.7277-33.368 4.5622-11.219 5.2413-12.617 8.748-18 6.6424-10.197 9.0374-12.739 12.641-13.415 1.93-0.36207 4.0183-1.6031 4.8161-2.8622 2.0685-3.2645 7.5668-18.591 8.3314-23.223 2.7581-16.711 8.6899-22.423 14.794-14.247 2.0655 2.7665 1.5617 4.7467-1.2077 4.7467-3.1126 0-5.1546 2.3991-6.5526 7.6985-1.153 4.3708-1.1569 6.9669-0.0248 16.494 2.6988 22.713 5.7209 27.186 24.749 36.631 22.729 11.283 27.779 12 39.697 5.6411 13.764-7.3445 25.577-12.625 31.418-14.044 13.784-3.3483 45.344-2.5138 59.575 1.5753 5.5366 1.5908 7.0066 1.3024 7.0066-1.3749 0-1.6634-0.82695-2.7072-2.75-3.4713-2.6472-1.0518-18.683-3.3591-32.282-4.6449-3.5926-0.33969-7.1926-1.026-8-1.5252-2.4497-1.5145 0.91659-3.9049 7.099-5.0409 14.242-2.6169 21.481-2.2627 34.245 1.6759 1.5844 0.48892 1.7726 0.01988 1.5-3.7379l-0.31176-4.297-8.5-2.7966c-10.955-3.6044-21.72-3.5898-26.574 0.0361-2.3834 1.7806-5.3342 2.5421-13.134 3.3899-5.5332 0.60137-10.803 0.80837-11.711 0.46-1.4927-0.57282-1.5076-0.90992-0.15552-3.5246 0.8223-1.5902 1.2309-3.1554 0.90795-3.4783-1.2428-1.2429-7.9354 2.6043-12.11 6.9616-2.4028 2.5076-4.6405 4.2875-4.9728 3.9552-0.33227-0.33228 0.58552-1.8459 2.0395-3.3635 1.8629-1.9444 2.4723-3.4147 2.0634-4.9783-0.31914-1.2204-0.94897-1.991-1.3996-1.7125-0.45064 0.27851-1.5988-0.8132-2.5516-2.426-1.7149-2.9031-5.1414-5.1029-7.9487-5.1029-0.79912 0-1.453-0.37736-1.453-0.83858 0-1.2638-16.097-13.763-20.315-15.774-4.0349-1.9241-4.6316-3.0383-1.9354-3.614 1.3221-0.28226 0.91296-0.81742-1.673-2.1885l-3.423-1.8149 2.1991-1.6588c2.8186-2.1261 1.1566-4.1109-3.4422-4.1109-1.7541 0-4.2516-0.87181-5.55-1.9374-3.4503-2.8314-1.5464-5.466 4.2411-5.8687 2.9787-0.20725 5.5278-1.2038 7.8982-3.0877 5.2194-4.1482 7.4524-5.1063 11.901-5.1063 4.7646 0 7.3432 2.2716 16.532 14.564 8.4269 11.273 12.376 15.256 17.963 18.113 4.8094 2.4601 5.1699 2.4922 20.5 1.8234l15.604-0.68081 7.5 3.1594c4.3577 1.8357 10.119 3.3972 13.75 3.7271l6.25 0.56779v53.363c0 29.35-0.37156 53.363-0.82569 53.363-1.1081 0-4.2154-3.6157-7.3048-8.5-1.3916-2.2-3.7613-5.9479-5.2661-8.3287-3.6428-5.7634-7.3111-7.1713-18.685-7.1713-7.5501 0-9.824 0.3811-13.032 2.1841-4.1945 2.3574-7.8862 8.4883-7.8862 13.097 0 1.4571-0.62564 4.5776-1.3903 6.9343-0.76467 2.3567-1.6459 5.41-1.9583 6.785-1.2105 5.3277-7.3085 14.787-13.587 21.076-12.44 12.461-29.291 20.038-50.065 22.513-13.984 1.6656-13.586 1.6756-23.613-0.59057zm-251.39-10.64c-7.142-1.08-20.486-5.99-30.5-11.24-10.12-5.3-25.386-23.16-34.13-39.93-9.159-17.58-10.243-40.09-2.745-57.05 9.203-20.831 9.914-21.957 21.111-33.462 7.1747-7.372 7.8131-7.7916 10.958-7.2015 2.6131 0.49022 5.1308-0.19984 11.573-3.1719 7.4702-3.4464 9.0209-3.7999 16.733-3.8145 9.9504-0.01872 10.841-0.43627 26.134-12.253 16.757-12.948 18.366-13.438 21.17-6.4425 1.8517 4.6201 1.3234 5.552-2.7174 4.794-3.8343-0.71932-4.8435 0.01982-10.81 7.9177-2.4931 3.3-5.5357 6.9-6.7612 8-5.2851 4.7437-7.7107 12.747-8.5612 28.247-0.94565 17.233-0.25695 18.702 16.284 34.74 7.3809 7.1562 14.815 13.894 16.52 14.974 5.266 3.3342 26.131 3.2545 38.124-0.14553 1.5052-0.42675 1.6053-0.70891 0.5-1.409-0.8961-0.56754 0.41203-0.88075 3.72-0.89068 6.4133-0.0192 10.867-2.8428 14.073-8.9226 2.6612-5.0458 2.9835-8.0927 0.85586-8.0927-0.91191 0-1.2445-0.5841-0.87731-1.5409 0.35971-0.9374 0.10106-1.427-0.6604-1.25-0.68843 0.15999-1.3435-0.60911-1.4557-1.7091-0.43266-4.2423-1.7052-6.2751-5.059-8.0812-1.9134-1.0305-3.479-2.3922-3.479-3.026 0-0.63385-2.3625-2.9484-5.25-5.1434-4.7226-3.5901-5.5262-4.7864-8-11.91-3.2845-9.4579-3.3197-9.9573-0.75-10.629 3.0995-0.81054 2.4265-4.4837-1.55-8.4603-2.3828-2.3828-3.219-3.881-2.5431-4.5569 0.67585-0.67585 0.21286-1.9505-1.4082-3.8771-1.3418-1.5946-2.1566-3.544-1.8334-4.3862 0.31997-0.83383 0.82227-1.2755 1.1162-0.9816 0.29395 0.29395 1.1041 0.06172 1.8003-0.51607 0.90993-0.75518 2.4006-0.47159 5.3022 1.0087 5.1084 2.6061 6.4793 2.5558 12.616-0.46293 10.764-5.2951 15.606-2.24 23.993 15.139 6.7682 14.025 12.273 20.404 20.152 23.352 2.9867 1.1175 6.7635 2.0318 8.3929 2.0318h2.9625v46c0 30-0.34783 46-1 46-0.55 0-1-0.37642-1-0.83648s-2.5875-2.1476-5.75-3.75c-5.4065-2.7395-6.5959-2.9339-19.91-3.2554-22.765-0.5496-33.258 2.4227-43.84 12.419-12.629 11.929-27.917 20.26-42.194 22.991-6.7418 1.2899-24.92 1.7444-31.306 0.78267zm143-74.668c0-3.3039-0.0257-3.3213-6.75-4.571-3.7125-0.68997-10.07-2.235-14.129-3.4335-6.2528-1.8465-7.9108-2.8266-10.866-6.4237l-3.4875-4.2447-3.6339 4.671c-1.9986 2.569-4.8714 5.9763-6.3839 7.5716-1.5125 1.5954-2.75 3.091-2.75 3.3237s3.7517 0.42308 8.3371 0.42308c8.379 0 22.008 1.7914 33.163 4.3588 3.3 0.75955 6.1125 1.4395 6.25 1.5111 0.1375 0.0715 0.25-1.3624 0.25-3.1865zm0-17.575c0-5.2841-0.23199-5.9469-2.25-6.4282-10.076-2.4031-19.53-1.4349-25.512 2.6126-4.9276 3.3343-3.8475 5.0632 3.7711 6.036 3.57 0.45586 9.4158 1.4083 12.991 2.1165 11.413 2.2611 11 2.4241 11-4.337zm-93.972-8.3759c-3.1474-1.6091-7.2675-7.8276-9.3821-14.161-2.7864-8.3449-1.621-27.313 2.3902-38.904 1.1183-3.2313 1.757-6.841 1.4194-8.0215-0.33761-1.1805-0.83345-2.9339-1.1019-3.8964-0.70046-2.5117 1.374-2.1573 4.9409 0.84405 2.8699 2.4149 3.6188 2.563 10.843 2.1444 5.9273-0.34348 7.8828-0.12953 8.2801 0.90595 0.83172 2.1674-0.49066 4.4331-3.1854 5.4577-2.3085 0.87769-2.3763 1.0806-0.90465 2.7068 1.4844 1.6403 1.265 1.9127-3.2764 4.0688-2.677 1.271-6.2586 4.0421-7.959 6.158-3.0408 3.7838-3.0916 4.0305-3.0916 15.001 0 9.617 0.28059 11.548 2.0359 14.013 1.184 1.6628 2.623 2.6339 3.439 2.3208 0.99407-0.38146 1.605 0.57911 2.0957 3.2952 0.38094 2.1085 1.1198 4.6596 1.642 5.6692 1.1408 2.2056 1.0861 2.267-2.7126 3.0458-1.6955 0.34759-4.0751 0.0654-5.4723-0.64893zm220.19-10.303c-7.9316-3.9525-13.201-10.532-16.438-20.526-1.4955-4.6175-3.4246-11.309-4.2869-14.87-0.86226-3.5612-2.448-7.4118-3.5238-8.557-2.2-2.3417-1.0917-4.4682 2.3287-4.4682 1.0443 0 3.0918-1.2752 4.55-2.8337 4.7632-5.0911 8.3139-6.2302 11.701-3.7539 1.8769 1.3725 1.854 1.4844-0.80887 3.9523-3.3887 3.1405-3.4853 4.6353-0.29952 4.6353 3.5588 0 3.793 1.2681 0.82528 4.4686-1.9489 2.1018-2.7392 4.189-3.0626 8.0886-0.78361 9.4493 6.8148 22.133 16.716 27.902 2.7933 1.6278 5.3523 3.8214 5.6866 4.8748 1.3677 4.3093-5.7601 4.8882-13.388 1.0872z"
  };

  var airwayClipN = 0;
  MiscArt.airwayFigure = function () {
    var el = h("div", { class: "mi-airway" });
    function panel(ok) {
      var g = svgEl("0 0 300 322", ok
        ? "Řez hlavou ležícího v záklonu: jazyk se zvedne a vzduch proudí nosem a hrdlem do průdušnice"
        : "Řez hlavou ležícího bez záklonu: kořen jazyka zapadne do hrdla a vzduch neprojde do průdušnice");
      // řez vyplní celý zaoblený rámeček; pravý okraj výřezu = místo, kde je krk v předloze useknutý
      var clipId = "mi-aw-clip-" + (++airwayClipN);
      var defs = s("defs"), cp = s("clipPath", { id: clipId });
      cp.appendChild(s("rect", { x: 0, y: 0, width: 300, height: 284, rx: 14 }));
      defs.appendChild(cp); g.appendChild(defs);
      var vb = ok ? "264 8 228 216" : "13 8 228 216";
      var sv = s("svg", { x: 0, y: 0, width: 300, height: 284, viewBox: vb, preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" });
      sv.appendChild(s("rect", { x: 0, y: 0, width: 500, height: 250, class: "mi-air" }));
      sv.appendChild(s("path", { d: AIRWAY_PD.airway, class: "mi-air-deep" }));
      sv.appendChild(s("path", { d: AIRWAY_PD.tongue, fill: "#e98a96", stroke: "#b85a66", "stroke-width": 0.8 }));
      sv.appendChild(s("path", { d: AIRWAY_PD.tissue, fill: C.skin, stroke: C.skinLine, "stroke-width": 1 }));
      // proud vzduchu nosem do hltanu a dál
      sv.appendChild(s("path", { class: "mi-airflow", d: ok
        ? "M350 10 L350 56 C 342 80, 345 105, 370 114 C 392 118, 410 100, 426 92 C 434 88, 442 86, 452 85 L486 86"
        : "M139 10 L139 50 C 126 72, 114 102, 133 126 C 148 136, 166 134, 180 130" }));
      if (ok) {
        sv.appendChild(s("path", { class: "mi-airflow-head", d: "M478 80 L488 86 L478 92" }));
      } else {
        sv.appendChild(s("path", { d: "M184 119 l11 11 M195 119 l-11 11", stroke: "#d43a2f", "stroke-width": 4, "stroke-linecap": "round" }));
      }
      // popisky (v souřadnicích viewBoxu)
      function tag(tx, ty, lx, ly, t, anchor) {
        sv.appendChild(s("path", { d: "M" + tx + " " + ty + " L" + lx + " " + ly, class: "mi-lead" }));
        sv.appendChild(txt(lx + (anchor === "end" ? -2 : 2), ly + (ly < ty ? -2 : 7), t, { size: 9, weight: 700, anchor: anchor || "start", cls: "mi-t-ink" }));
      }
      if (ok) {
        tag(398, 70, 420, 30, "jazyk");
        tag(462, 86, 470, 118, "průdušnice", "end");
        sv.appendChild(txt(358, 20, "vzduch", { size: 9, weight: 700, anchor: "start", cls: "mi-t-accent" }));
      } else {
        tag(172, 92, 168, 34, "jazyk");
        tag(228, 117, 236, 166, "průdušnice", "end");
        sv.appendChild(txt(133, 20, "vzduch", { size: 9, weight: 700, anchor: "end", cls: "mi-t-accent" }));
      }
      var clip = s("g", { "clip-path": "url(#" + clipId + ")" });
      clip.appendChild(sv); g.appendChild(clip);
      g.appendChild(s("rect", { x: 0.5, y: 0.5, width: 299, height: 283, rx: 14, fill: "none", class: "mi-air-frame" }));
      var badge = s("g", { transform: "translate(274 26)" });
      badge.appendChild(s("circle", { r: 15, class: ok ? "mi-ok-fill" : "mi-bad-fill" }));
      badge.appendChild(s("path", { d: ok ? "M-6 0 l4 5 l8 -9" : "M-5 -5 l10 10 M5 -5 l-10 10", stroke: "#fff", "stroke-width": 3.2, fill: "none", "stroke-linecap": "round" }));
      g.appendChild(badge);
      g.appendChild(txt(150, 310, ok ? "záklon hlavy: jazyk se zvedne, vzduch projde" : "bez záklonu: jazyk zapadne a ucpe hrdlo", { size: 13, cls: "mi-t-muted" }));
      return g;
    }
    el.appendChild(panel(false));
    el.appendChild(panel(true));
    return el;
  };

  MiscArt.bleedFigure = function () { return firstAidArt("press", "0 0 640 200"); };

  /* ================================================================ VOZIDLA (bokorys) pro license-groups */
  // [měřítko v jednotkách na metr, souprava zleva doprava (vpředu je poslední), barva]
  var ART = {
    moped: [20, ["mopedrider"], "#2f9d5b"], moto125: [18.5, ["motorider"], "#2f6fd4"], moto35: [20, ["motorider"], "#c9362b"], motoA: [21.5, ["motorider"], "#33383f"],
    car: [18.5, ["car"]], carLight: [15.2, ["trailer", "car"]], carTrailer: [12.2, ["caravan", "car"]], car96: [12.2, ["caravan", "car"]], carHeavy: [11.6, ["caravan", "pickup"], "#c9362b"],
    van9: [15.5, ["van"]], truck75: [12.9, ["truck75"]], truck: [11.1, ["truck"], "#c9362b"], truckTrailer: [7.4, ["bigTrailer", "truck"], "#c9362b"],
    minibus: [13, ["minibus"], "#e9b50f"], bus: [10.3, ["bus"], "#2f9d5b"], busTrailer: [8, ["trailer", "bus"], "#2f9d5b"], tractor: [13.6, ["tractor"], "#2f9d5b"]
  };
  /** Vykreslené vozidlo nebo souprava do rámečku 120 × 42, vozovka y = 40. */
  function vehicleArt(g, kind, accent) {
    var A = ART[kind], G = root.Gfx, k = A[0] / 100, gap = -3, total = -gap;
    var ext = A[1].map(function (n) { var S = G.sideExtent(n); total += S[1] - S[0] + gap; return S; });
    var x = 60 / k - total / 2;
    A[1].forEach(function (n, i) {
      g.appendChild(G.sideVehicle(n, { x: (x - ext[i][0]) * k, y: 39.4, scale: A[0], color: accent || A[2] || "#2f6fd4" }));
      x += ext[i][1] - ext[i][0] + gap;
    });
    return g;
  }

  /* ================================================================ LOGIKA skupin ŘO (§ 80a, § 81, § 83 zákona 361/2000 Sb.) */
  var GROUP_NAME = { AM: "AM", A1: "A1", A2: "A2", A: "A", B: "B", B96: "B + kód 96", BE: "B+E", C1: "C1", C1E: "C1+E", C: "C", CE: "C+E", D1: "D1", D1E: "D1+E", D: "D", DE: "D+E", T: "T" };
  var GROUP_AGE = { AM: "15 let", A1: "16 let", A2: "18 let", A: "24 let (20 let po 2 letech s A2)", B: "18 let (17 let s mentorem)", B96: "18 let", BE: "18 let", C1: "18 let", C1E: "18 let", C: "21 let", CE: "21 let", D1: "21 let", D1E: "21 let", D: "24 let", DE: "24 let", T: "17 let" };
  var GROUP_PRE = { BE: "B", C1: "B", C: "B", D1: "B", D: "B", C1E: "C1", CE: "C", D1E: "D1", DE: "D", B96: "B" };
  // Co které oprávnění samo zahrnuje (§ 81): vlastní skupinu, skupiny nižší a předpoklady.
  // Součástí licence je vždy i skupina B, bez níž se C1/C/D1/D/B+E ani vydat nedají.
  var HAS = {
    AM: ["AM"], A1: ["A1", "AM"], A2: ["A2", "A1", "AM"], A: ["A", "A2", "A1", "AM"],
    B: ["B", "AM"], B96: ["B96", "B", "AM"], BE: ["BE", "B96", "B", "AM"],
    C1: ["C1", "B", "AM"], C1E: ["C1E", "C1", "BE", "B96", "B", "AM"],
    C: ["C", "C1", "T", "B", "AM"], CE: ["CE", "C", "C1", "T", "C1E", "BE", "B96", "B", "AM"],
    D1: ["D1", "B", "AM"], D1E: ["D1E", "D1", "BE", "B96", "B", "AM"],
    D: ["D", "D1", "B", "AM"], DE: ["DE", "D", "D1", "D1E", "BE", "B96", "B", "AM"],
    T: ["T"]
  };
  // Která oprávnění pokrývají daný požadavek (§ 81). "B*" = jen motocykl A1 s automatickou převodovkou.
  var COVER = { none: [] };
  ["AM", "A1", "A2", "A", "B", "B96", "BE", "C1", "C1E", "C", "CE", "D1", "D1E", "D", "DE", "T"].forEach(function (sel) {
    HAS[sel].forEach(function (r) { (COVER[r] = COVER[r] || []).push(sel); });
  });
  COVER.A1.push("B*");
  var PRESETS = [
    { id: "moped", label: "Moped", kind: "moto", speed: 45, kw: 3, ccm: 50 },
    { id: "moto125", label: "Motocykl 125", kind: "moto", speed: 110, kw: 11, ccm: 125 },
    { id: "moto35", label: "Motocykl 35 kW", kind: "moto", speed: 170, kw: 35, ccm: 500 },
    { id: "motoA", label: "Silný motocykl", kind: "moto", speed: 230, kw: 90, ccm: 1000 },
    { id: "car", label: "Osobní auto", kind: "motor", mass: 1800, seats: 5, short: true, trailer: 0 },
    { id: "carLight", label: "Auto + lehký přívěs", kind: "motor", mass: 1600, seats: 5, short: true, trailer: 600 },
    { id: "car96", label: "Auto + přívěs (kód 96)", kind: "motor", mass: 2300, seats: 5, short: true, trailer: 1500 },
    { id: "carHeavy", label: "Auto + těžký přívěs", kind: "motor", mass: 2500, seats: 5, short: true, trailer: 1800 },
    { id: "van9", label: "Dodávka 9 míst", kind: "motor", mass: 3350, seats: 9, short: true, trailer: 0 },
    { id: "truck75", label: "Nákladní do 7,5 t", kind: "motor", mass: 7000, seats: 3, short: true, trailer: 0 },
    { id: "truck", label: "Nákladní auto", kind: "motor", mass: 18000, seats: 2, short: false, trailer: 0 },
    { id: "truckTrailer", label: "Nákladní + přívěs", kind: "motor", mass: 18000, seats: 2, short: false, trailer: 18000 },
    { id: "minibus", label: "Minibus", kind: "motor", mass: 5000, seats: 17, short: true, trailer: 0 },
    { id: "bus", label: "Autobus", kind: "motor", mass: 14800, seats: 50, short: false, trailer: 0 },
    { id: "busTrailer", label: "Autobus + přívěs", kind: "motor", mass: 14800, seats: 50, short: false, trailer: 900 },
    { id: "tractor", label: "Traktor", kind: "tractor" }
  ];
  function requiredGroup(v) {
    if (v.kind === "tractor") return "T";
    if (v.kind === "moto") {
      if (v.speed <= 45) return "AM";
      if (v.kw <= 11 && v.ccm <= 125) return "A1";
      if (v.kw <= 35) return "A2";
      return "A";
    }
    var pass = v.seats - 1, base;
    if (pass > 8) base = pass <= 16 && v.short ? "D1" : "D";
    else base = v.mass <= 3500 ? "B" : v.mass <= 7500 ? "C1" : "C";
    var t = v.trailer || 0, comb = v.mass + t;
    if (t <= 750) return base;
    if (base === "B") {
      if (comb <= 3500) return "B";
      if (comb <= 4250) return "B96";
      if (t <= 3500) return "BE";
      return comb <= 12000 ? "C1E" : "none";
    }
    if (base === "C1") return comb <= 12000 ? "C1E" : "CE";
    return { C: "CE", D1: "D1E", D: "DE" }[base];
  }
  function explain(v, g) {
    if (v.kind === "tractor") return "Traktor řídíte se skupinou <b>T</b> (od 17 let). Skupina C opravňuje i k řízení traktorů.";
    if (v.kind === "moto") {
      if (g === "AM") return "Konstrukční rychlost do 45 km/h: jde o <b>moped</b>, rozhoduje rychlost, ne objem motoru.";
      if (g === "A1") return "Nad 45 km/h, ale do 125 cm³ a 11 kW: <b>lehký motocykl A1</b>. Se samotným B jen s automatickou převodovkou.";
      if (g === "A2") return "Výkon do 35 kW (a poměr výkon/hmotnost do 0,2 kW/kg): <b>A2</b>.";
      return "Výkon nad 35 kW: potřebujete <b>A</b>.";
    }
    var pass = v.seats - 1, t = v.trailer || 0, comb = v.mass + t, parts = [];
    if (pass > 8) parts.push(v.seats + " míst včetně řidiče = " + pass + " kromě řidiče, tedy víc než 8: vozidlo pro <b>skupinu D" + (pass <= 16 && v.short ? "1" : "") + "</b>" + (pass <= 16 && !v.short ? " (delší než 8 m)" : "") + ".");
    else parts.push("Nejvýše 8 míst kromě řidiče a největší povolená hmotnost " + fmt(v.mass) + " kg: " + (v.mass <= 3500 ? "do 3 500 kg = <b>B</b>." : v.mass <= 7500 ? "3 500–7 500 kg = <b>C1</b>." : "nad 3 500 kg = <b>C</b>."));
    if (t > 0 && t <= 750) parts.push("Přívěs " + fmt(t) + " kg je do 750 kg, „+E“ ani kód 96 nepotřebujete.");
    if (t > 750) {
      var base = pass > 8 ? "D" : v.mass <= 3500 ? "B" : "C";
      if (base === "B") {
        if (comb <= 3500) parts.push("Přívěs nad 750 kg, ale souprava " + fmt(v.mass) + " + " + fmt(t) + " = " + fmt(comb) + " kg nepřevyšuje 3 500 kg: stačí <b>B</b>.");
        else if (comb <= 4250) parts.push("Souprava " + fmt(comb) + " kg je nad 3 500 kg, ale do 4 250 kg: stačí <b>B s kódem 96</b> (nebo B+E).");
        else if (t <= 3500) parts.push("Souprava " + fmt(comb) + " kg je víc než 4 250 kg: kód 96 nestačí, potřebujete <b>B+E</b>.");
        else if (comb <= 12000) parts.push("Přívěs nad 3 500 kg za vozidlem B: <b>C1+E</b> (souprava do 12 000 kg).");
        else parts.push("Takovou soupravu žádná skupina nepokrývá (přívěs nad 3 500 kg a souprava nad 12 000 kg za vozidlem B).");
      } else parts.push("K C i D se smí připojit přívěs jen do 750 kg. Přívěs " + fmt(t) + " kg znamená skupinu <b>+E</b>.");
    }
    return parts.join(" ");
  }
  root.MiscLogic = { requiredGroup: requiredGroup, COVER: COVER, PRESETS: PRESETS };

  /* ================================================================ WIDGET: license-groups */
  L.widget("license-groups", {
    title: "Jaké řidičské oprávnění potřebuji?",
    mount: function (el, ctx, opts) {
      var root2 = h("div", { class: "mi-lg" });
      el.appendChild(root2);
      var mode = opts.mode === "group" ? 1 : 0;
      var cur = null;
      var modeBtns = [
        chipBtn("Mám vozidlo → skupina", mode === 0, function () { mode = 0; setPressed(modeBtns, 0); render(); }),
        chipBtn("Mám skupinu → co smím řídit", mode === 1, function () { mode = 1; setPressed(modeBtns, 1); render(); })
      ];
      root2.appendChild(h("div", { class: "w-chips mi-mode", role: "group", "aria-label": "Režim" }, modeBtns));
      var body = h("div");
      root2.appendChild(body);

      function pict(kind, small) {
        var sv = svgEl("0 0 120 42", "", "mi-pict" + (small ? " small" : ""));
        sv.setAttribute("aria-hidden", "true"); sv.removeAttribute("role");
        sv.appendChild(line(0, 40, 120, 40, { class: "mi-ground" }));
        vehicleArt(sv, kind);
        return sv;
      }
      function pickPreset(id) {
        var p = PRESETS.filter(function (x) { return x.id === id; })[0] || PRESETS[4];
        cur = JSON.parse(JSON.stringify(p));
      }
      pickPreset(opts.preset || "car");

      function render() {
        L.clear(body);
        if (mode === 0) renderVehicle(); else renderGroup(opts.group || lastGroup);
      }
      var lastGroup = "B";

      function renderVehicle() {
        var grid = h("div", { class: "mi-lg-grid", role: "group", "aria-label": "Vyberte vozidlo" });
        var btns = PRESETS.map(function (p) {
          var b = h("button", { type: "button", class: "mi-lg-card", "aria-pressed": p.id === cur.id ? "true" : "false",
            onclick: function () { pickPreset(p.id); render(); } }, pict(p.id), h("span", { text: p.label }));
          return b;
        });
        L.append(grid, btns);
        body.appendChild(grid);
        var ctl = h("div", { class: "mi-lg-ctl" });
        var res = h("div", { class: "mi-lg-res", "aria-live": "polite" });
        if (cur.kind === "moto") {
          ctl.appendChild(h("div", { class: "w-row" },
            slider("Konstrukční rychlost", 30, 250, 5, cur.speed, function (v) { return v + " km/h"; }, function (v) { cur.speed = v; cur.id = "custom"; update(); }),
            slider("Výkon motoru", 1, 150, 1, cur.kw, function (v) { return v + " kW"; }, function (v) { cur.kw = v; cur.id = "custom"; update(); }),
            slider("Objem válců", 50, 1800, 5, cur.ccm, function (v) { return v + " cm³"; }, function (v) { cur.ccm = v; cur.id = "custom"; update(); })));
        } else if (cur.kind === "motor") {
          var shortBox = h("input", { type: "checkbox" });
          shortBox.checked = !!cur.short;
          shortBox.addEventListener("change", function () { cur.short = shortBox.checked; cur.id = "custom"; update(); });
          ctl.appendChild(h("div", { class: "w-row" },
            slider("Největší povolená hmotnost vozidla", 500, 26000, 50, cur.mass, function (v) { return fmt(v) + " kg"; }, function (v) { cur.mass = v; cur.id = "custom"; update(); }),
            slider("Místa k sezení včetně řidiče", 1, 60, 1, cur.seats, function (v) { return String(v); }, function (v) { cur.seats = v; cur.id = "custom"; update(); }),
            slider("Přívěs: největší povolená hmotnost", 0, 24000, 50, cur.trailer, function (v) { return v ? fmt(v) + " kg" : "bez přívěsu"; }, function (v) { cur.trailer = v; cur.id = "custom"; update(); })));
          ctl.appendChild(h("label", { class: "mi-check" }, shortBox, h("span", { text: "Délka vozidla do 8 m (rozhoduje u D1)" })));
        }
        body.appendChild(ctl);
        body.appendChild(res);
        function update() {
          btns.forEach(function (b, i) { b.setAttribute("aria-pressed", PRESETS[i].id === cur.id ? "true" : "false"); });
          var g = requiredGroup(cur);
          L.clear(res);
          if (g === "none") {
            res.appendChild(h("div", { class: "w-result bad", text: "Takovou soupravu nelze řídit s žádnou skupinou." }));
            res.appendChild(h("p", { class: "w-note", html: explain(cur, g) }));
            return;
          }
          var cov = COVER[g];
          res.appendChild(h("div", { class: "mi-lg-head" },
            h("div", { class: "mi-badge big", text: GROUP_NAME[g] }),
            h("div", null, h("b", { text: "Potřebujete nejméně: " + GROUP_NAME[g] }),
              h("div", { class: "mi-muted", text: "Minimální věk: " + GROUP_AGE[g] + (GROUP_PRE[g] ? " · podmínkou je skupina " + GROUP_NAME[GROUP_PRE[g]] : "") }))));
          res.appendChild(h("p", { class: "mi-lg-why", html: explain(cur, g) }));
          var chips = h("div", { class: "mi-lg-cover" }, h("span", { class: "mi-muted", text: "Smí řídit držitel skupiny: " }));
          cov.forEach(function (c) {
            var auto = c === "B*";
            chips.appendChild(h("span", { class: "mi-badge" + (auto ? " soft" : ""), title: auto ? "jen s automatickou převodovkou" : "", text: auto ? "B (jen automat)" : GROUP_NAME[c] }));
          });
          res.appendChild(chips);
          if (cur.kind === "motor" && cur.trailer > 750) res.appendChild(h("p", { class: "w-note", text: "Pozor: sčítají se největší povolené hmotnosti z technického průkazu, ne okamžité ani provozní." }));
        }
        update();
      }

      function renderGroup(sel) {
        var groups = ["AM", "A1", "A2", "A", "B", "B96", "BE", "C1", "C1E", "C", "CE", "D1", "D1E", "D", "DE", "T"];
        var gb = groups.map(function (g, i) {
          return chipBtn(GROUP_NAME[g], g === sel, function () { lastGroup = g; opts.group = null; renderGroup(g); });
        });
        L.clear(body);
        body.appendChild(h("div", { class: "w-chips mi-lg-groups", role: "group", "aria-label": "Skupina řidičského oprávnění" }, gb));
        var ok = 0;
        var grid = h("div", { class: "mi-lg-grid" });
        PRESETS.forEach(function (p) {
          var r = requiredGroup(p), cov = COVER[r] || [];
          var hasB = (HAS[sel] || []).indexOf("B") !== -1;
          var yes = cov.indexOf(sel) !== -1, auto = !yes && hasB && cov.indexOf("B*") !== -1;
          if (yes) ok++;
          grid.appendChild(h("div", { class: "mi-lg-card static " + (yes ? "yes" : auto ? "auto" : "no") },
            pict(p.id), h("span", { text: p.label }),
            h("i", { class: "mi-mark", "aria-label": yes ? "smí" : auto ? "jen s automatickou převodovkou" : "nesmí", text: yes ? "✓" : auto ? "A" : "✕" })));
        });
        var info = h("div", { class: "mi-lg-head", "aria-live": "polite" },
          h("div", { class: "mi-badge big", text: GROUP_NAME[sel] }),
          h("div", null, h("b", { text: "Skupina " + GROUP_NAME[sel] + ": " + ok + " z " + PRESETS.length + " příkladů" }),
            h("div", { class: "mi-muted", text: "Minimální věk: " + GROUP_AGE[sel] + (GROUP_PRE[sel] ? " · lze získat jen s " + GROUP_NAME[GROUP_PRE[sel]] + " (a tedy smíte řídit i to, co dovoluje " + GROUP_NAME[GROUP_PRE[sel]] + ")" : "") })));
        body.appendChild(info);
        body.appendChild(grid);
        body.appendChild(h("p", { class: "w-note", html: "Každá skupina kromě T opravňuje i k řízení mopedů (AM). „A“ = motocykl A1 jen s automatickou převodovkou (§ 81 odst. 1 písm. c)." }));
      }
      render();
    }
  });

  /* ================================================================ WIDGET: points-meter */
  var OFFENCES = [
    [6, "Alkohol nad 0,3 ‰ nebo jiná návyková látka"],
    [6, "Odmítnutí vyšetření na alkohol či drogy"],
    [6, "Nehoda s usmrcením nebo těžkou újmou na zdraví"],
    [6, "Otáčení, couvání nebo jízda v protisměru na dálnici"],
    [6, "Vjetí na železniční přejezd, kde je to zakázáno"],
    [6, "Předjíždění, kde je to zakázáno"],
    [6, "Rychlost +40 km/h v obci nebo +50 km/h mimo obec"],
    [6, "Nezastavení na signál nebo pokyn k zastavení"],
    [6, "Ohrožení chodce na přechodu (i při odbočování, couvání)"],
    [6, "Jízda s nebezpečnou technickou závadou"],
    [4, "Nedání přednosti v jízdě"],
    [4, "Telefon v ruce za jízdy"],
    [4, "Jízda bez pásu nebo bez přilby"],
    [4, "Dítě bez autosedačky nebo pásu"],
    [4, "Rychlost +20 km/h v obci nebo +30 km/h mimo obec"],
    [4, "Omezení chodce na přechodu"],
    [4, "Ujetí od dopravní nehody"],
    [4, "Řízení bez řidičského oprávnění pro danou skupinu"],
    [4, "Řízení se zadrženým řidičským průkazem"],
    [4, "Ohrožení jiného řidiče při přejíždění pruhů"],
    [4, "Ohrožení jiného řidiče při odbočování"],
    [2, "Rychlost +10 km/h"],
    [2, "Nezastavení před přechodem, kde je to povinné"],
    [2, "Stání na místě pro osoby se zdravotním postižením"],
    [2, "Řízení bez profesní způsobilosti"]
  ];
  L.widget("points-meter", {
    title: "Bodové hodnocení řidiče",
    mount: function (el) {
      var st = { log: [], months: 0, school: false };
      var wrap = h("div", { class: "mi-pm" });
      el.appendChild(wrap);
      var gauge = svgEl("0 0 240 150", "Ukazatel bodů 0 až 12", "mi-gauge");
      var gaugeBox = h("div", { class: "mi-pm-gauge" }, gauge);
      var status = h("div", { class: "mi-pm-status", "aria-live": "polite" });
      var logEl = h("ol", { class: "mi-pm-log" });
      var timeSl = slider("Měsíců bez dalšího bodovaného přestupku", 0, 36, 1, 0, function (v) { return v + " měs."; }, function (v) { st.months = v; draw(); });
      var schoolBtn = h("button", { type: "button", class: "btn small", text: "Absolvovat školení bezpečné jízdy (−4)", onclick: function () { st.school = true; draw(); } });
      var resetBtn = h("button", { type: "button", class: "btn small ghost", text: "Začít znovu", onclick: function () { st = { log: [], months: 0, school: false }; timeSl.set(0); draw(); } });
      var left = h("div", { class: "mi-pm-left" }, gaugeBox, status, h("div", { class: "mi-pm-time" }, timeSl,
        h("div", { class: "mi-pm-ticks", "aria-hidden": "true" }, h("span", { text: "0" }), h("span", { text: "12 → −4" }), h("span", { text: "24 → −4" }), h("span", { text: "36 → vše" }))),
        h("div", { class: "btn-row mi-pm-btns" }, schoolBtn, resetBtn), logEl);
      var list = h("div", { class: "mi-pm-list" });
      [6, 4, 2].forEach(function (p) {
        list.appendChild(h("div", { class: "mi-pm-gh" }, h("span", { class: "mi-pts p" + p, text: p + " b." }), h("span", { text: p === 6 ? "nejzávažnější" : p === 4 ? "závažné" : "méně závažné" })));
        OFFENCES.filter(function (o) { return o[0] === p; }).forEach(function (o) {
          list.appendChild(h("button", { type: "button", class: "mi-pm-off", onclick: function () { add(o); } },
            h("span", { text: o[1] }), h("b", { class: "mi-pts p" + p, text: "+" + p })));
        });
      });
      wrap.appendChild(left);
      wrap.appendChild(h("div", { class: "mi-pm-right" }, h("p", { class: "mi-muted mi-small", text: "Klepněte na přestupek. Každý se počítá jako samostatně projednaný (ve společném řízení by se zapsal jen ten nejzávažnější)." }), list));

      function rawSum() { return st.log.reduce(function (a, x) { return a + x.pts; }, 0); }
      function current() {
        var base = Math.min(12, rawSum());
        if (base >= 12) return { pts: 12, lost: true, ded: 0 };
        var ded = st.months >= 36 ? base : st.months >= 24 ? 8 : st.months >= 12 ? 4 : 0;
        var v = Math.max(0, base - ded);
        var schoolOk = st.school && lowSum() <= 10;
        if (schoolOk) v = Math.max(0, v - 4);
        return { pts: v, lost: false, ded: Math.min(ded, base), schoolOk: schoolOk };
      }
      function lowSum() { return st.log.reduce(function (a, x) { return a + (x.pts < 6 ? x.pts : 0); }, 0); }
      function add(o) {
        var c = current();
        if (c.lost) return;
        if (st.months > 0 || st.school) { // časový odpočet se uzavře, nový přestupek běží od nuly
          st.log = c.pts ? [{ pts: c.pts, label: "zbývající body", carry: true }] : [];
          st.months = 0; st.school = false; timeSl.set(0);
        }
        st.log.push({ pts: o[0], label: o[1] });
        draw();
      }
      function arc(cx, cy, r1, r2, a1, a2) {
        function p(r, a) { var t = a * Math.PI / 180; return (cx + r * Math.cos(t)).toFixed(2) + " " + (cy + r * Math.sin(t)).toFixed(2); }
        return "M" + p(r2, a1) + " A" + r2 + " " + r2 + " 0 0 1 " + p(r2, a2) + " L" + p(r1, a2) + " A" + r1 + " " + r1 + " 0 0 0 " + p(r1, a1) + " Z";
      }
      function draw() {
        var c = current();
        L.clear(gauge);
        for (var i = 0; i < 12; i++) {
          var a1 = 180 + i * 15 + 0.8, a2 = 180 + (i + 1) * 15 - 0.8;
          var zone = i < 4 ? "z1" : i < 8 ? "z2" : i < 11 ? "z3" : "z4";
          gauge.appendChild(s("path", { d: arc(120, 125, 80, 108, a1, a2), class: "mi-seg " + (i < c.pts ? zone : "off") }));
        }
        [0, 4, 8, 12].forEach(function (v) {
          var a = (180 + v * 15) * Math.PI / 180;
          gauge.appendChild(txt(120 + 70 * Math.cos(a), 125 + 70 * Math.sin(a) + 4, String(v), { size: 10, cls: "mi-t-muted", weight: 600 }));
        });
        var na = (180 + c.pts * 15) * Math.PI / 180;
        gauge.appendChild(line(120, 125, 120 + 62 * Math.cos(na), 125 + 62 * Math.sin(na), { class: "mi-needle" }));
        gauge.appendChild(s("circle", { cx: 120, cy: 125, r: 6, class: "mi-needle-hub" }));
        gauge.appendChild(txt(120, 108, String(c.pts), { size: 30, weight: 800, cls: c.lost ? "mi-t-bad" : "mi-t" }));
        gauge.appendChild(txt(120, 146, "bodů z 12", { size: 11, cls: "mi-t-muted", weight: 600 }));
        gauge.setAttribute("aria-label", "Stav: " + c.pts + " bodů z 12");
        L.clear(status);
        if (c.lost) {
          status.appendChild(h("div", { class: "w-result bad", text: "12 bodů: pozbytí řidičského oprávnění" }));
          status.appendChild(h("ol", { class: "mi-pm-steps" },
            h("li", { html: "Úřad (ORP) vás vyzve k odevzdání průkazu do <b>5 pracovních dnů</b>. Pak oprávnění pozbýváte a všechny body se vynulují." }),
            h("li", { html: "O vrácení můžete žádat nejdříve <b>po 1 roce</b> od pozbytí." }),
            h("li", { html: "Doložíte <b>přezkoušení</b> z odborné způsobilosti a <b>posudek o zdravotní způsobilosti</b> včetně <b>dopravně psychologického vyšetření</b>." })));
        } else {
          var msg = c.pts === 0 ? "Čisté konto." : c.pts <= 4 ? "Zatím v pohodě, ale body se sčítají." : c.pts <= 8 ? "Pozor, jste v polovině cesty ke ztrátě oprávnění." : "Kritické: ještě " + (12 - c.pts) + " " + (12 - c.pts === 1 ? "bod" : "body") + " a přijdete o řidičák.";
          status.appendChild(h("div", { class: "w-result " + (c.pts <= 4 ? "good" : "bad"), text: msg }));
          var notes = [];
          if (c.ded) notes.push("Za " + st.months + " měsíců bez přestupku odečteno " + c.ded + " b.");
          if (st.school) notes.push(c.schoolOk ? "Školení bezpečné jízdy: −4 b." : "Školení se nezapočte: máte víc než 10 bodů za přestupky ohodnocené méně než 6 body.");
          if (notes.length) status.appendChild(h("p", { class: "w-note", text: notes.join(" ") }));
        }
        schoolBtn.disabled = c.lost || st.school || rawSum() === 0;
        timeSl.querySelector("input").disabled = c.lost || rawSum() === 0;
        L.clear(logEl);
        st.log.forEach(function (x, i) {
          logEl.appendChild(h("li", null, h("span", { class: "mi-pts p" + (x.carry ? 2 : x.pts), text: (x.carry ? "" : "+") + x.pts }), h("span", { text: x.label }),
            x.carry ? null : h("button", { type: "button", class: "mi-x", "aria-label": "Odebrat " + x.label, text: "×", onclick: function () { st.log.splice(i, 1); draw(); } })));
        });
      }
      draw();
    }
  });

  /* ================================================================ WIDGET: inspection-timeline */
  var STK_KINDS = [
    { id: "car", label: "Osobní auto", first: 4, next: 2 },
    { id: "moto", label: "Motocykl", first: 6, next: 4 },
    { id: "o1", label: "Nebrzděný přívěs do 750 kg", first: 6, next: 4 },
    { id: "o2", label: "Přívěs 750–3 500 kg", first: 4, next: 2 },
    { id: "heavy", label: "Nákladní nad 3,5 t, autobus", first: 1, next: 1 },
    { id: "taxi", label: "Taxi, půjčovna, s majákem", first: 1, next: 1 }
  ];
  function mm(m) { return (m % 12 + 1) + "/" + Math.floor(m / 12); }
  function stkSchedule(reg, kind, early, upto) {
    var out = [], d = reg + kind.first * 12, done = d - early, k = 0;
    // Prohlídka se počítá ode dne provedení; když ji uděláte dřív, posune se i další termín.
    out.push({ due: done, done: done });
    d = done + kind.next * 12;
    while (d <= upto && k++ < 60) { out.push({ due: d, done: d }); d += kind.next * 12; }
    out.push({ due: d, done: d });
    return out;
  }
  root.MiscLogic.stkSchedule = stkSchedule;
  L.widget("inspection-timeline", {
    title: "Kdy na STK? Lhůty a kontrolní nálepka",
    mount: function (el) {
      var now = new Date(), T = now.getFullYear() * 12 + now.getMonth();
      var st = { kind: STK_KINDS[0], regY: now.getFullYear() - 4, regM: now.getMonth(), early: 0 };
      var wrap = h("div", { class: "mi-it" });
      el.appendChild(wrap);
      var kindBtns = STK_KINDS.map(function (k, i) { return chipBtn(k.label, i === 0, function () { st.kind = k; setPressed(kindBtns, i); draw(); }); });
      wrap.appendChild(h("div", { class: "w-chips", role: "group", "aria-label": "Druh vozidla" }, kindBtns));
      var mSel = h("select", { class: "mi-select", "aria-label": "Měsíc registrace" });
      MONTHS.forEach(function (m, i) { mSel.appendChild(h("option", { value: i, text: m })); });
      mSel.value = st.regM;
      var ySel = h("select", { class: "mi-select", "aria-label": "Rok registrace" });
      for (var y = now.getFullYear(); y >= now.getFullYear() - 20; y--) ySel.appendChild(h("option", { value: y, text: String(y) }));
      ySel.value = st.regY;
      mSel.addEventListener("change", function () { st.regM = Number(mSel.value); draw(); });
      ySel.addEventListener("change", function () { st.regY = Number(ySel.value); draw(); });
      var earlySl = slider("První STK jsem udělal(a) dříve o", 0, 11, 1, 0, function (v) { return v ? v + " měs." : "ne, v termínu"; }, function (v) { st.early = v; draw(); });
      wrap.appendChild(h("div", { class: "w-row mi-it-ctl" },
        h("label", { class: "mi-field" }, h("span", { text: "První registrace" }), h("span", { class: "mi-selrow" }, mSel, ySel)), earlySl));
      var stage = h("div", { class: "w-stage mi-it-stage" });
      var side = h("div", { class: "mi-it-side" });
      wrap.appendChild(h("div", { class: "mi-it-main" }, stage, side));
      var out = h("div", { class: "mi-it-out", "aria-live": "polite" });
      wrap.appendChild(out);

      function draw() {
        var reg = st.regY * 12 + st.regM, kind = st.kind;
        var spanEnd = Math.max(reg + 13 * 12, T + 30);
        var sch = stkSchedule(reg, kind, st.early, spanEnd);
        var ghost = st.early ? stkSchedule(reg, kind, 0, spanEnd) : null;
        var y0 = Math.floor(reg / 12), y1 = Math.ceil((spanEnd + 1) / 12);
        var W = 480, x0 = 24, x1 = 456;
        function X(m) { return x0 + (m - y0 * 12) / ((y1 - y0) * 12) * (x1 - x0); }
        var sv = svgEl("0 0 480 170", "Časová osa technických prohlídek");
        sv.appendChild(s("rect", { x: x0, y: 92, width: x1 - x0, height: 6, rx: 3, class: "mi-axis" }));
        for (var yy = y0; yy <= y1; yy++) {
          var xx = X(yy * 12), lx = Math.min(X(yy * 12 + 6), x1 - 12);
          var ystep = (y1 - y0) <= 8 ? 1 : (y1 - y0) <= 20 ? 2 : 4;
          sv.appendChild(line(xx, 88, xx, 102, { class: "mi-grid" }));
          if (yy % ystep === 0) sv.appendChild(txt(lx, 120, String(yy), { size: 13, cls: "mi-t-muted", weight: 500 }));
        }
        sv.appendChild(line(X(T), 30, X(T), 108, { class: "mi-today" }));
        sv.appendChild(txt(X(T), 24, "dnes", { size: 13, cls: "mi-t-bad" }));
        sv.appendChild(s("circle", { cx: X(reg), cy: 95, r: 8, class: "mi-dot-reg" }));
        sv.appendChild(txt(X(reg), 141, "registrace", { size: 13, cls: "mi-t-accent" }));
        if (ghost) ghost.forEach(function (g, i) { if (i > 0 && g.due <= spanEnd) sv.appendChild(s("path", { d: diamond(X(g.due), 95, 8), class: "mi-dia ghost" })); });
        var next = null;
        sch.forEach(function (it, i) {
          if (it.due > spanEnd) return;
          var valid = it.due >= T && !next;
          if (valid) next = it;
          sv.appendChild(s("path", { d: diamond(X(it.due), 95, valid ? 10 : 8), class: "mi-dia" + (valid ? " next" : "") }));
          sv.appendChild(txt(X(it.due), i % 2 ? 161 : 72, mm(it.due).replace(/\/(\d\d)(\d\d)$/, "/$2"), { size: 12.5, cls: valid ? "mi-t-warn" : "mi-t-muted", weight: 600 }));
          if (i === 0 && st.early && it.done <= T) {
            sv.appendChild(s("circle", { cx: X(it.done), cy: 95, r: 6, class: "mi-dot-done" }));
            sv.appendChild(s("path", { d: "M" + X(it.done) + " 84 L" + X(it.done) + " 50", class: "mi-thin" }));
            sv.appendChild(txt(X(it.done), 44, "STK provedena", { size: 12.5, cls: "mi-t-good" }));
          }
        });
        L.clear(stage);
        stage.appendChild(sv);
        if (!next) next = sch[sch.length - 1];
        L.clear(side);
        var ns = svgEl("-110 -110 220 220", "Kontrolní nálepka: platí do " + MONTHS[next.due % 12] + " " + Math.floor(next.due / 12), "mi-it-stk");
        ns.appendChild(drawSticker({ month: next.due % 12 + 1, year: Math.floor(next.due / 12), size: 200 }));
        side.appendChild(ns);
        side.appendChild(h("div", { class: "mi-muted mi-small", text: "nálepka: platí do" }));
        var left = next.due - T;
        L.clear(out);
        out.appendChild(h("div", { class: "w-result " + (left <= 2 ? "bad" : "good"),
          text: "Příští STK nejpozději: " + MONTHS[next.due % 12] + " " + Math.floor(next.due / 12) + (left === 0 ? " (tento měsíc!)" : " (za " + left + " měs.)") }));
        out.appendChild(h("p", { class: "w-note", html: "<b>" + kind.label + ":</b> první prohlídka do " + kind.first + " " + (kind.first === 1 ? "roku" : "let") + " od registrace, pak každé " + (kind.next === 1 ? "rok" : kind.next + " roky") + " <b>ode dne provedení</b> předchozí prohlídky." +
          (st.early ? " Protože je první STK o " + st.early + " měs. dřív, posouvají se i všechny další termíny (šedé kosočtverce = původní termíny)." : "") }));
      }
      function diamond(x, y, r) { return "M" + x + " " + (y - r) + " L" + (x + r) + " " + y + " L" + x + " " + (y + r) + " L" + (x - r) + " " + y + " Z"; }
      draw();

      // Kvíz: platí nálepka?
      var quiz = h("div", { class: "mi-it-quiz" });
      wrap.appendChild(quiz);
      var q = null;
      function newQ() {
        var off = Math.floor(Math.random() * 25) - 12;
        q = T + off;
        L.clear(quiz);
        var sv = svgEl("-110 -110 220 220", "Kontrolní nálepka ke kvízu", "mi-it-qstk");
        sv.appendChild(drawSticker({ month: q % 12 + 1, year: Math.floor(q / 12), size: 200 }));
        var fb = h("div", { "aria-live": "polite", class: "mi-it-fb" });
        function answer(yes) {
          var valid = q >= T;
          var right = yes === valid;
          L.clear(fb);
          fb.appendChild(h("div", { class: "w-result " + (right ? "good" : "bad"), text: (right ? "Správně. " : "Ne. ") + "Nálepka ukazuje " + MONTHS[q % 12] + " " + Math.floor(q / 12) + ": STK " + (valid ? "platí do konce tohoto měsíce." : "už propadla.") }));
        }
        quiz.appendChild(sv);
        quiz.appendChild(h("div", { class: "mi-it-qtext" },
          h("b", { text: "Vyzkoušejte se: má vozidlo podle této nálepky dnes (" + MONTHS[now.getMonth()] + " " + now.getFullYear() + ") platnou STK?" }),
          h("div", { class: "btn-row" },
            h("button", { type: "button", class: "btn small", text: "Ano", onclick: function () { answer(true); } }),
            h("button", { type: "button", class: "btn small", text: "Ne", onclick: function () { answer(false); } }),
            h("button", { type: "button", class: "btn small ghost", text: "Jiná nálepka", onclick: newQ })),
          fb, h("p", { class: "w-note", text: "Vnější kruh = měsíc, vnitřní kruh = rok (proražený otvor u čísla roku). Bílý otvor = proraženo." })));
      }
      newQ();
    }
  });

  /* ================================================================ WIDGET: tyre-tread */
  L.widget("tyre-tread", {
    title: "Hloubka dezénu: je to ještě legální?",
    mount: function (el) {
      var st = { depth: 3.0, veh: 1, cond: 0 };
      var VEH = ["Moped", "Vozidlo do 3,5 t", "Vozidlo nad 3,5 t"];
      var COND = ["Běžný provoz", "Zima: 1. 11.–31. 3. při sněhu, ledu, námraze", "Za značkou Zimní výbava"];
      var wrap = h("div", { class: "mi-tt" });
      el.appendChild(wrap);
      var vb = VEH.map(function (t, i) { return chipBtn(t, i === st.veh, function () { st.veh = i; setPressed(vb, i); draw(); }); });
      var cb = COND.map(function (t, i) { return chipBtn(t, i === st.cond, function () { st.cond = i; setPressed(cb, i); draw(); }); });
      wrap.appendChild(h("div", { class: "w-chips", role: "group", "aria-label": "Vozidlo" }, vb));
      wrap.appendChild(h("div", { class: "w-chips mi-tt-cond", role: "group", "aria-label": "Podmínky" }, cb));
      var stage = h("div", { class: "w-stage mi-tt-stage" });
      wrap.appendChild(stage);
      var sl = slider("Naměřená hloubka hlavních drážek", 0, 9, 0.1, st.depth, function (v) { return fmtDec(v, 1) + " mm"; }, function (v) { st.depth = v; draw(); });
      wrap.appendChild(sl);
      var res = h("div", { "aria-live": "polite" });
      wrap.appendChild(res);
      function req() {
        if (st.veh === 0) return { min: 1.0, note: st.cond ? "Povinnost zimních pneumatik se týká vozidel kategorie M a N (auta, autobusy, nákladní). U mopedu platí 1,0 mm." : "Moped: nejméně 1,0 mm." };
        if (st.cond === 0) return { min: 1.6, note: "Nejméně 1,6 mm po celém obvodu a v celé šíři běhounu." };
        var min = st.veh === 1 ? 4 : 6;
        return { min: min, winter: true, note: (st.veh === 1 ? "Zimní pneumatiky na všech kolech, " : "Zimní pneumatiky na hnacích nápravách, ") + "nejméně " + min + " mm" + (st.cond === 2 ? ", a to bez ohledu na datum a počasí." : ".") };
      }
      function draw() {
        var r = req(), d = st.depth, sc = 13, floor = 196, top = floor - d * sc, PX = 11, PY = 9; // PX, PY = zkosení (hloubka bloku)
        var sv = svgEl("0 0 640 250", "Řez běhounem pneumatiky, hloubka dezénu " + fmtDec(d, 1) + " mm");
        function grad(id, stops, horiz) { return s("linearGradient", { id: "mi-tt-" + id, x1: 0, y1: 0, x2: horiz ? 1 : 0, y2: horiz ? 0 : 1 }, stops.map(function (q) { return s("stop", { offset: q[0], "stop-color": q[1] }); })); }
        sv.appendChild(s("defs", null, grad("rub", [[0, "#4a4f57"], [.12, "#363a41"], [1, "#24272c"]]), grad("base", [[0, "#24272c"], [1, "#2f333a"]]), grad("side", [[0, "#1b1d21"], [1, "#0f1114"]]), grad("top", [[0, "#5d636c"], [1, "#4b5058"]]),
          grad("steel", [[0, "#8e96a0"], [.35, "#eef1f4"], [.6, "#aab1ba"], [1, "#6d747e"]], true), grad("body", [[0, "#4a525e"], [.5, "#2d333c"], [1, "#1c2026"]])));
        sv.appendChild(s("path", { d: "M30 " + floor + " H610 V" + (floor + 34) + " Q610 " + (floor + 42) + " 602 " + (floor + 42) + " H38 Q30 " + (floor + 42) + " 30 " + (floor + 34) + " Z", fill: "url(#mi-tt-base)" }));
        // řez kostrou: dvě vrstvy ocelového nárazníku a textilní kord
        [[floor + 18, 34, "#c3a06a"], [floor + 25, 38, "#d3b27c"]].forEach(function (q) {
          sv.appendChild(line(q[1], q[0], 606, q[0], { stroke: "#14161a", "stroke-width": 5.4, "stroke-dasharray": "0 8", "stroke-linecap": "round" })); sv.appendChild(line(q[1] - .4, q[0] - .5, 606, q[0] - .5, { stroke: q[2], "stroke-width": 3.6, "stroke-dasharray": "0 8", "stroke-linecap": "round" }));
        });
        sv.appendChild(line(34, floor + 34, 606, floor + 34, { stroke: "#d8d2c2", "stroke-width": 2, "stroke-dasharray": "3 1.6", opacity: .8 }));
        var blocks = [[30, 128], [160, 248], [280, 368], [400, 488], [520, 610]];
        blocks.forEach(function (b, i) {
          var lean = i === 4 ? 0 : PX, seed = i * 7;
          if (d <= .05) return;
          if (lean) { // stěna drážky vzadu a bok bloku
            sv.appendChild(s("path", { d: "M" + b[1] + " " + (floor + 1) + " V" + floor + " l" + PX + " " + -PY + " H" + (b[1] + 32 + Math.min(PX, 0)) + " V" + (floor + 1) + " Z", fill: "#33383f" }));
            sv.appendChild(s("path", { d: "M" + b[1] + " " + top + " l" + PX + " " + -PY + " V" + Math.max(top - PY, floor - PY) + " L" + b[1] + " " + floor + " Z", fill: "url(#mi-tt-side)" }));
          }
          sv.appendChild(s("path", { d: "M" + b[0] + " " + top + " l" + PX + " " + -PY + " H" + (b[1] + lean) + " L" + b[1] + " " + top + " Z", fill: "url(#mi-tt-top)" }));
          sv.appendChild(s("rect", { x: b[0], y: top, width: b[1] - b[0], height: floor - top + 1, fill: "url(#mi-tt-rub)" }));
          sv.appendChild(line(b[0], top + .5, b[1], top + .5, { stroke: "#7b828c", "stroke-width": 1, opacity: .8 }));
          var sip = Math.min(d, 5) * sc * .72; // lamely
          for (var x = b[0] + 16; x < b[1] - 8; x += 17) {
            if (sip > 2) sv.appendChild(s("path", { d: "M" + x + " " + top + " l1.6 " + (sip * .3).toFixed(1) + " l-3 " + (sip * .35).toFixed(1) + " l1.6 " + (sip * .35).toFixed(1) + " M" + x + " " + top + " l" + (PX * .85).toFixed(1) + " " + (-PY * .85).toFixed(1), stroke: "#101215", "stroke-width": 1.3, fill: "none" }));
          }
          for (var q = 0; q < 14; q++) { var gx0 = b[0] + 5 + (seed * 13 + q * 29) % (b[1] - b[0] - 10), gy0 = top + 6 + (seed * 17 + q * 23) % Math.max(4, floor - top - 6); if (gy0 < floor) sv.appendChild(s("circle", { cx: gx0, cy: gy0, r: .7, fill: "#6d747d", opacity: .5 })); }
        });
        // TWI (indikátor opotřebení 1,6 mm) v drážce
        var worn = d <= 1.6 + 0.05, twi = floor - 1.6 * sc;
        sv.appendChild(s("path", { d: "M128 " + twi + " l" + PX + " " + -PY + " h21 V" + twi + " Z", fill: worn ? "#e8685d" : "#575d66" }));
        sv.appendChild(s("rect", { x: 128, y: twi, width: 32, height: 1.6 * sc + 1, fill: worn ? C.red : "#3d424a" }));
        sv.appendChild(txt(144, floor - 5, "TWI", { size: 12.5, cls: "mi-tt-twi", weight: 800 }));
        // čára minima
        var my = floor - r.min * sc;
        sv.appendChild(line(20, my, 620, my, { class: "mi-minline" }));
        sv.appendChild(s("rect", { x: 468, y: my - 20, width: 152, height: 21, rx: 6, class: "mi-tt-min-bg" }));
        sv.appendChild(txt(544, my - 5, "minimum " + fmtDec(r.min, 1).replace(",0", "") + " mm", { size: 14, anchor: "middle", cls: "mi-t-bad", weight: 750 }));
        // digitální hloubkoměr: patka dosedá na bloky, trn na dno drážky
        var gx = 266, foot = Math.min(top, floor) - 5;
        L.append(sv, [s("ellipse", { cx: gx + 6, cy: foot + 6, rx: 44, ry: 3, fill: "#000", opacity: .3 }), s("rect", { x: gx - 1.6, y: foot, width: 3.2, height: Math.max(0, floor - foot), fill: "url(#mi-tt-steel)" }),
          s("rect", { x: gx - 6, y: 58, width: 12, height: Math.max(4, foot - 58), fill: "url(#mi-tt-steel)" }), s("rect", { x: gx - 42, y: foot - 5, width: 84, height: 8, rx: 2, fill: "url(#mi-tt-steel)", stroke: "#5b626c", "stroke-width": .6 }),
          s("rect", { x: gx - 50, y: 8, width: 100, height: 52, rx: 9, fill: "url(#mi-tt-body)", stroke: "#0f1216", "stroke-width": 1 }), s("rect", { x: gx - 42, y: 14, width: 84, height: 28, rx: 4, fill: "#cdd8c2", stroke: "#11151a", "stroke-width": 1.4 }),
          txt(gx, 35, fmtDec(d, 1) + " mm", { size: 19, weight: 750, fill: "#1a2119", cls: "mi-tt-lcd" }), s("circle", { cx: gx - 24, cy: 51, r: 3.6, fill: "#d43a2f" }), s("circle", { cx: gx + 24, cy: 51, r: 3.6, fill: "#aab1ba" }), txt(gx, 54, "ON · mm · 0", { size: 6.5, fill: "#c9ced6", cls: "mi-tt-lcd" })]);
        // měřítko
        for (var mmv = 0; mmv <= 9; mmv++) {
          var yy = floor - mmv * sc;
          sv.appendChild(line(18, yy, mmv % 2 ? 24 : 28, yy, { class: "mi-grid" }));
          if (mmv % 2 === 0) sv.appendChild(txt(14, yy + 4, String(mmv), { size: 13, anchor: "end", cls: "mi-t-muted", weight: 600 }));
        }
        L.clear(stage);
        stage.appendChild(sv);
        var ok = d + 1e-9 >= r.min;
        L.clear(res);
        res.appendChild(h("div", { class: "w-result " + (ok ? "good" : "bad"), text: ok ? "V pořádku: " + fmtDec(d, 1) + " mm ≥ " + fmtDec(r.min, 1) + " mm." : "Nevyhovuje: " + fmtDec(d, 1) + " mm < " + fmtDec(r.min, 1) + " mm. S takovou pneumatikou nesmíte jet." }));
        res.appendChild(h("p", { class: "w-note", text: r.note + (d <= 1.65 ? " Dezén je zarovnaný s indikátorem TWI (asi 1,6 mm): pneumatika je sjetá." : "") }));
      }
      draw();
    }
  });

  /* ================================================================ ILUSTRACE PRVNÍ POMOCI */
  var artId = 0;
  /** Krajnice silnice: obloha, stromy, tráva, asfalt s okrajovou čárou. */
  function roadside(el, w, horizon) {
    L.append(el, [root.Gfx.backdrop({ w: w, y: horizon, h: horizon + 60 }), s("rect", { x: 0, y: horizon - 4, width: w, height: 16, class: "g-grass" }), s("rect", { x: 0, y: horizon + 11, width: w, height: 4, class: "g-verge" }),
      s("rect", { x: 0, y: horizon + 14, width: w, height: 200, class: "g-asphalt" }), s("rect", { x: 0, y: horizon + 22, width: w, height: 2.4, fill: "var(--g-line)" })]);
  }
  function ring(x, y, r) { return s("g", { class: "mi-ring" }, s("circle", { cx: x, cy: y, r: r, class: "mi-ring-b" }), s("circle", { cx: x, cy: y, r: r, class: "mi-ring-a" })); }
  function firstAidArt(name, vb) {
    var G = root.Gfx, big = !!vb && vb.indexOf("640") !== -1, W = big ? 640 : 320, id = "mi-fa" + (++artId);
    var LABEL = { safety: "auto s výstražnými světly, trojúhelník a reflexní vesta", unsafe: "hořící auto, nepřibližovat se", bleed: "ležící zraněný silně krvácí ze stehna", press: "zachránce tlačí složenou látkou na krvácející ránu", talk: "zachránce oslovuje ležícího", airway: "zachránce zaklání hlavu a předsouvá čelist", breath: "zachránce naslouchá dechu u úst", phone: "telefon volá 155 s hlasitým odposlechem", cpr: "zachránce stlačuje hrudník", awake: "zraněný sedí zabalený v izotermické fólii, zachránce je u něj", recovery: "zraněný leží v zotavovací poloze" };
    var el = svgEl(vb || "0 0 320 190", "Ilustrace: " + (LABEL[name] || name), "mi-fa-art");
    var X = 128, Y = 158, K = 1.14; // počátek a měřítko vykreslených postav
    function at(x, y) { return [X + x * K, Y + y * K]; }
    function scene(sprite) { return el.appendChild(s("g", { transform: "translate(" + X + " " + Y + ") scale(" + K + ")" }, typeof sprite === "string" ? G.sprite(sprite) : sprite)); }
    function label(x, y, a, b, cls) { el.appendChild(txt(x, y, a, { size: 14, weight: 750, cls: cls || "mi-t mi-lab" })); if (b) el.appendChild(txt(x, y + 18, b, { size: 13, cls: "mi-t-muted mi-lab" })); }
    if (name === "phone") {
      L.append(el, [s("defs", null, s("linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#24385c" }), s("stop", { offset: 1, "stop-color": "#0c1424" })), s("linearGradient", { id: id + "f", x1: 0, y1: 0, x2: 1, y2: 0 }, [[0, "#5c636d"], [.08, "#15181d"], [.92, "#15181d"], [1, "#4a5059"]].map(function (q) { return s("stop", { offset: q[0], "stop-color": q[1] }); }))),
        s("ellipse", { cx: 160, cy: 181, rx: 62, ry: 6, fill: "url(#g-soft)" }), s("rect", { x: 113, y: 6, width: 94, height: 174, rx: 15, fill: "url(#" + id + "f)" }), s("rect", { x: 117.5, y: 10.5, width: 85, height: 165, rx: 11, fill: "url(#" + id + ")" }), s("rect", { x: 146, y: 14.5, width: 28, height: 6.4, rx: 3.2, fill: "#000" }),
        txt(127, 21, "12:04", { size: 6, anchor: "start", fill: "#dfe6f2", cls: "mi-ph" }), txt(160, 45, "Záchranná služba", { size: 8.4, weight: 600, fill: "#c3cfe2", cls: "mi-ph" }), txt(160, 76, "155", { size: 30, weight: 800, fill: "#fff", cls: "mi-ph" }), txt(160, 90, "hovor 00:12", { size: 7.6, weight: 550, fill: "#9fb0c9", cls: "mi-ph" }),
        s("circle", { cx: 139, cy: 114, r: 11, fill: "#2b3a55" }), s("rect", { x: 136.6, y: 107.5, width: 4.8, height: 8, rx: 2.4, fill: "#dfe6f2" }), strk("M133.6 113 q0 5.6 5.4 5.6 t5.4 -5.6 M139 118.6 v2.4", "#dfe6f2", 1.4), txt(139, 133, "mikrofon", { size: 5.6, weight: 550, fill: "#9fb0c9", cls: "mi-ph" }),
        s("circle", { cx: 181, cy: 114, r: 11, fill: "#fff" }), s("path", { d: "M174.6 111.4 h3 l4 -3.4 v12 l-4 -3.4 h-3 z", fill: "#14203a" }), strk("M184 110.6 q2.6 3.4 0 6.8 M186.6 108.4 q4.4 5.6 0 11.2", "#14203a", 1.4), txt(181, 133, "reproduktor", { size: 5.6, weight: 700, fill: "#fff", cls: "mi-ph" }),
        s("circle", { cx: 160, cy: 153, r: 13, fill: "#e0382c" }), s("path", { d: "M151.6 156 q-1.6 -5.6 8.4 -5.6 t8.4 5.6 q0 1.8 -1.8 1.5 l-3 -.8 q-1.4 -.4 -1.3 -2.6 q-2.3 -.6 -4.6 0 q.1 2.2 -1.3 2.6 l-3 .8 q-1.8 .3 -1.8 -1.5 z", fill: "#fff" })]);
      [[214, 1], [106, -1]].forEach(function (q) { [0, 1, 2].forEach(function (i) { el.appendChild(s("path", { d: "M" + (q[0] + q[1] * i * 11) + " " + (62 - i * 7) + " q" + q[1] * (13 + i * 3) + " " + (18 + i * 7) + " 0 " + (36 + i * 14), class: "mi-wave", style: "animation-delay:" + (i * 0.25) + "s" })); }); });
      return el;
    }
    roadside(el, W, big ? 88 : 92);
    switch (name) {
      case "safety": {
        el.appendChild(G.carSide({ x: 132, y: 168, scale: 1.2, color: "#4f74b3" }));
        var bl = s("g", { class: "mi-blink" });
        [[139, 128, 17], [300, 132, 17], [252, 122, 10]].forEach(function (b) { bl.appendChild(G.glow(b[0], b[1], b[2], "amber")); bl.appendChild(s("ellipse", { cx: b[0], cy: b[1], rx: b[2] * .2, ry: b[2] * .14, fill: "#ffd27a" })); }); // výstražná světla
        el.appendChild(bl);
        el.appendChild(G.sideVehicle("triangle", { x: 50, y: 172, scale: 78 }));
        L.append(el, [s("rect", { x: 14, y: 12, width: 78, height: 92, rx: 12, class: "mi-fa-card-bg" }), s("g", { transform: "translate(53 58) scale(1.08)" }, G.sprite("vest"))]);
        break;
      }
      case "unsafe": {
        el.appendChild(s("defs", null, [["o", [[0, "#ffb03a"], [.45, "#f4711f"], [1, "#d8341b"]]], ["m", [[0, "#ffe58a"], [.6, "#ffab2e"], [1, "#f47a1f"]]], ["i", [[0, "#fffbe2"], [1, "#ffdf6b"]]]].map(function (q) {
          return s("linearGradient", { id: id + q[0], x1: 0, y1: 1, x2: 0, y2: 0 }, q[1].map(function (c) { return s("stop", { offset: c[0], "stop-color": c[1], "stop-opacity": q[0] === "i" ? 1 : .96 }); }));
        }), s("radialGradient", { id: id + "s" }, s("stop", { offset: 0, "stop-color": "#2c2f34", "stop-opacity": .78 }), s("stop", { offset: .55, "stop-color": "#3b3f45", "stop-opacity": .45 }), s("stop", { offset: 1, "stop-color": "#4a4e55", "stop-opacity": 0 }))));
        var smoke = s("g", { class: "mi-smoke" });
        [[150, 92, 24], [140, 70, 30], [158, 52, 34], [136, 32, 38], [166, 14, 40], [132, 2, 36]].forEach(function (c, i) { smoke.appendChild(s("circle", { cx: c[0], cy: c[1], r: c[2], fill: "url(#" + id + "s)", style: "animation-delay:" + (-i * .55) + "s" })); });
        el.appendChild(G.carSide({ x: 8, y: 168, scale: 1.2, color: "#7d8694" }));
        el.appendChild(smoke);
        el.appendChild(G.glow(148, 112, 62, "amber"));
        [[146, 134, 1, 0], [166, 137, .62, .3], [126, 126, .55, .5]].forEach(function (q) {
          var fire = s("g", { transform: "translate(" + q[0] + " " + q[1] + ") scale(" + q[2] + ")" });
          [["o", 1], ["m", .68], ["i", .4]].forEach(function (l, i) {
            fire.appendChild(s("g", { transform: "scale(" + l[1] + ")" }, s("path", { class: "mi-flame", style: "animation-delay:" + (-q[3] - i * .17) + "s", fill: "url(#" + id + l[0] + ")", d: "M-24 0 C-38 -20 -22 -30 -26 -56 C-12 -46 -10 -58 -4 -84 C12 -64 6 -50 16 -58 C32 -38 36 -16 23 0 Q0 7 -24 0 Z" })));
          });
          el.appendChild(fire);
        });
        var hand = s("g", { transform: "translate(262 56)" });
        L.append(hand, [s("circle", { r: 40, fill: "#fff" }), s("circle", { r: 37, class: "mi-bad-fill" }), s("path", { d: "M-13 22 L-14 -8 Q-14 -13 -9.6 -13 Q-5.4 -13 -5.2 -8 V-19 Q-5 -24 -.8 -24 Q3.4 -24 3.4 -19 V-17 Q3.8 -21.4 7.8 -21 Q11.8 -20.6 11.8 -16 V-8 Q12.4 -11.4 15.8 -11 Q19 -10.4 18.8 -6 L18 10 Q17 24 4 26 H-3 Q-10 26 -13 22 Z M-13 10 Q-22 0 -23.6 -3 Q-24.4 -7.6 -20 -7.6 Q-17 -7 -13.6 -2 Z", fill: "#fff" }), strk("M-5.2 -8 V2 M3.4 -17 V1 M11.8 -9 V2", "#b3261c", 1.6)]);
        el.appendChild(hand);
        break;
      }
      case "bleed": {
        scene("aid_bleed");
        var w = at(39, -13);
        el.appendChild(ring(w[0], w[1], 23));
        L.append(el, [s("g", { transform: "translate(" + w[0] + " 58)" }, s("path", { d: "M0 -27 L28 21 H-28 Z", class: "mi-bad-fill", "stroke-linejoin": "round", stroke: "#fff", "stroke-width": 3 }), txt(0, 15, "!", { size: 34, weight: 900, fill: "#fff", cls: "mi-ph" }))]);
        break;
      }
      case "press": {
        if (big) { X = 288; Y = 160; K = 1.55; }
        scene("aid_press");
        var p = at(37, -20);
        el.appendChild(ring(p[0], p[1], big ? 26 : 22));
        if (big) {
          L.append(el, [txt(92, 64, "TLAK", { size: 26, weight: 900, cls: "mi-t-bad mi-lab" }), txt(92, 84, "hned", { size: 15, weight: 700, cls: "mi-t mi-lab" })]);
          label(552, 60, "prsty, dlaň", "nebo složený oděv");
        } else label(262, 44, "tlačit hned", "prsty, dlaň, látka");
        break;
      }
      case "talk": {
        scene("aid_talk");
        var bub = s("g", { transform: "translate(140 14)" });
        bub.appendChild(s("path", { d: "M0 12 Q0 0 12 0 H152 Q164 0 164 12 V38 Q164 50 152 50 H12 Q2 50 .4 42 L-24 48 L0 28 Z", class: "mi-bubble" }));
        bub.appendChild(txt(82, 32, "Slyšíte mě?", { size: 18, weight: 750 }));
        el.appendChild(bub);
        break;
      }
      case "airway":
        scene("aid_airway");
        el.appendChild(strk("M" + at(-60, -30).join(" ") + " Q" + at(-88, -30).join(" ") + " " + at(-86, -4).join(" ") + " m-6 -8 l6 9 l8 -7", null, 3, "mi-arrow mi-arrow-hi"));
        el.appendChild(strk("M" + at(-46, -26).join(" ") + " l14 -20 m-10 2 l10 -2 l1 10", null, 3, "mi-arrow mi-arrow-hi"));
        label(240, 44, "záklon hlavy", "+ předsunutí čelisti");
        break;
      case "breath":
        scene("aid_breath");
        [0, 1, 2].forEach(function (i) { var q = at(-68 - i * 7, -16 - i * 2); el.appendChild(s("path", { d: "M" + q[0] + " " + q[1] + " q" + (-7 - i * 2) + " " + (-8 - i * 2) + " 0 " + (-17 - i * 4), class: "mi-wave", style: "animation-delay:" + (i * 0.25) + "s" })); });
        label(240, 44, "slyším a cítím dech", "nejvýš 10 s");
        break;
      case "cpr": {
        var fr = G.frames("aid_cpr", null, 0);
        scene(fr);
        if (!reduced()) { var alive = 0, timer = setInterval(function () { if (el.isConnected) { alive = 1; compress(fr); } else if (alive || ++alive > 20) clearInterval(timer); }, 545); } // 110 stlačení za minutu
        el.appendChild(txt(246, 46, "30 : 2", { size: 26, weight: 900, cls: "mi-t-bad mi-lab" }));
        el.appendChild(txt(246, 66, "100–120/min", { size: 14, weight: 700, cls: "mi-t mi-lab" }));
        break;
      }
      case "awake":
        scene("aid_awake");
        label(262, 40, "sledovat", "nedávat pít");
        break;
      case "recovery":
        X = 132; scene("aid_recovery");
        label(246, 44, "na boku", "volné dýchací cesty");
        break;
    }
    return el;
  }

  /* ================================================================ WIDGET: first-aid-flow */
  var FA = {
    safe: { n: 1, title: "Vlastní bezpečí", art: "safety", html: "Zastavte bezpečně, zapněte <b>výstražná světla</b>, oblékněte <b>reflexní vestu</b> a postavte <b>výstražný trojúhelník</b>. Hrozí požár nebo projíždějící auta?", q: "Je místo nehody bezpečné?", yes: "bleed", no: "unsafe" },
    unsafe: { n: 1, title: "Nevstupujte do nebezpečí", art: "unsafe", html: "Pomáháte, jen když to jde <b>bez nebezpečí pro sebe nebo jiné</b>. Varujte ostatní, volejte <b>155</b> (nebo 112) a místo zajistěte z bezpečné vzdálenosti.", next: [["Místo je zajištěné →", "bleed"]] },
    bleed: { n: 2, title: "Masivní krvácení?", art: "bleed", html: "Rozhlédněte se: tryská nebo silně teče krev? Masivní krvácení zabíjí během minut, proto má přednost i před ostatními kroky.", q: "Vidíte masivní krvácení?", yes: "press", no: "conscious" },
    press: { n: 2, title: "Ránu stlačte okamžitě", art: "press", html: "Hned stlačte krvácející místo <b>prsty, dlaní nebo složeným kusem oděvu</b>. Lékárničku nehledejte, obvaz přiložíte až potom. Platí to i pro krk.", next: [["Krvácení je pod kontrolou →", "conscious"]] },
    conscious: { n: 3, title: "Vědomí", art: "talk", html: "Hlasitě zraněného <b>oslovte</b>. Nereaguje-li, zkuste <b>bolestivý podnět</b>, třeba štípnutí do ušního lalůčku.", q: "Reaguje?", yes: "awake", no: "airway" },
    awake: { n: 3, title: "Při vědomí", art: "awake", end: true, html: "Zavolejte <b>155</b>. Zraněného zbytečně nepřesunujte (podezření na páteř → co nejméně manipulace). Zlomeninu případně stabilizujte, <b>nedávejte pít ani jíst</b>, chraňte před chladem a do příjezdu záchranky <b>sledujte vědomí a dýchání</b>.", topic: "aid.injuries" },
    airway: { n: 4, title: "Uvolněte dýchací cesty", art: "airway", html: "<b>Mírně zakloňte hlavu</b> a <b>předsuňte dolní čelist</b>. Je-li třeba, vyčistěte ústa (zvratky, krev). Nepředklánějte hlavu, netahejte za jazyk.", next: [["Zkontrolovat dýchání →", "breath"]] },
    breath: { n: 5, title: "Dýchá normálně?", art: "breath", html: "Skloňte se k ústům a nosu: dech musíte <b>slyšet a cítit na tváři</b> (nejdéle 10 sekund). Barva kůže nic nedokazuje.", q: "Dýchá normálně?", yes: "breathing", no: "call" },
    breathing: { n: 5, title: "Bezvědomí, ale dýchá", art: "recovery", end: true, html: "Zavolejte <b>155</b>, udržujte volné dýchací cesty a zraněného <b>nepřetržitě sledujte</b>. Když zvrací, otočte hlavu na stranu a vyčistěte ústa. Když musíte odejít, uložte ho do <b>zotavovací polohy</b>. Přestane-li dýchat, zahajte resuscitaci.", topic: "aid.unconscious" },
    call: { n: 6, title: "Volejte 155", art: "phone", html: "Zapněte <b>hlasitý odposlech</b> a řekněte, co a kde se stalo a že zraněný <b>nedýchá</b>. Dispečer vás povede. Je-li po ruce někdo další, ať volá on a sežene AED.", next: [["Zahájit resuscitaci →", "cpr"]] },
    cpr: { n: 7, title: "Resuscitace", art: "cpr", end: true, html: "<b>30 stlačení : 2 vdechy</b>, frekvence asi <b>100–120 za minutu</b>, hloubka asi na šířku dvou palců. Resuscitaci <b>nepřerušujte</b> až do příjezdu záchranky, obnovení dýchání nebo vlastního vyčerpání. Bez vdechů jen stlačujte. Nepovede-li se uvolnit dýchací cesty ani po 3–4 pokusech, rovnou stlačujte.", topic: "aid.cpr" }
  };
  L.widget("first-aid-flow", {
    title: "Postup u nehody krok za krokem",
    mount: function (el, ctx) {
      var path = ["safe"];
      var wrap = h("div", { class: "mi-fa" });
      el.appendChild(wrap);
      var crumbs = h("ol", { class: "mi-fa-crumbs", "aria-label": "Prošlé kroky" });
      var card = h("div", { class: "mi-fa-card", "aria-live": "polite" });
      wrap.appendChild(crumbs);
      wrap.appendChild(card);
      function go(id) { path.push(id); draw(true); }
      function draw(focus) {
        var id = path[path.length - 1], n = FA[id];
        L.clear(crumbs);
        path.forEach(function (p, i) {
          var last = i === path.length - 1;
          crumbs.appendChild(h("li", null, h("button", { type: "button", class: "mi-fa-crumb" + (last ? " cur" : ""), "aria-current": last ? "step" : null, disabled: last,
            onclick: function () { path = path.slice(0, i + 1); draw(true); } }, h("i", { text: String(FA[p].n) }), h("span", { text: FA[p].title }))));
        });
        L.clear(card);
        var art = h("div", { class: "mi-fa-art-box" + (n.end ? " end" : "") }, firstAidArt(n.art));
        var title = h("h4", { class: "mi-fa-title", tabindex: "-1", text: n.title });
        var info = h("div", { class: "mi-fa-info" }, title, h("p", { html: n.html }));
        var btns = h("div", { class: "btn-row" });
        if (n.q) {
          info.appendChild(h("p", { class: "mi-fa-q", text: n.q }));
          btns.appendChild(h("button", { type: "button", class: "btn primary", text: "Ano", onclick: function () { go(n.yes); } }));
          btns.appendChild(h("button", { type: "button", class: "btn", text: "Ne", onclick: function () { go(n.no); } }));
        }
        (n.next || []).forEach(function (x) { btns.appendChild(h("button", { type: "button", class: "btn primary", text: x[0], onclick: function () { go(x[1]); } })); });
        if (n.end) {
          if (n.topic && ctx && ctx.openTopic && ctx.learn && ctx.learn.topicById(n.topic))
            btns.appendChild(h("button", { type: "button", class: "btn", text: "Více v tématu: " + ctx.learn.topicById(n.topic).title, onclick: function () { ctx.openTopic(n.topic); } }));
        }
        if (path.length > 1) btns.appendChild(h("button", { type: "button", class: "btn ghost", text: "↺ Znovu od začátku", onclick: function () { path = ["safe"]; draw(true); } }));
        info.appendChild(btns);
        card.appendChild(art);
        card.appendChild(info);
        if (focus) try { title.focus({ preventScroll: true }); } catch (e) { /* starší prohlížeče */ }
      }
      draw(false);
      wrap.appendChild(h("p", { class: "w-note", html: "Bez dýchání a krevního oběhu vznikají nevratné změny mozku do <b>5 minut</b>. Proto jednejte hned." }));
    }
  });

  /* ================================================================ WIDGET: cpr-trainer */
  L.widget("cpr-trainer", {
    title: "Trenažér srdeční masáže",
    mount: function (el) {
      var st = { bpm: 110, running: false, sound: false, ratio: true, count: 0, phase: "push", taps: [], lastTap: 0, cycles: 0, breathT: 0 };
      var timer = null, breathTimer = null, actx = null;
      var wrap = h("div", { class: "mi-cpr" });
      el.appendChild(wrap);
      // scéna
      var sv = svgEl("0 0 320 190", "Zachránce stlačuje hrudník ležícího", "mi-cpr-scene");
      roadside(sv, 320, 92);
      var press = root.Gfx.frames("aid_cpr", null, 0), breathe = root.Gfx.sprite("aid_give");
      press.classList.add("mi-cpr-press"); breathe.classList.add("mi-cpr-give");
      sv.appendChild(s("g", { transform: "translate(120 160) scale(1.12)" }, breathe, press));
      // hloubka
      var depth = s("g", { transform: "translate(228 30)" });
      depth.appendChild(s("rect", { x: -13, y: -24, width: 93, height: 112, rx: 10, class: "mi-fa-card-bg" }));
      depth.appendChild(s("rect", { x: 0, y: 0, width: 14, height: 80, rx: 7, class: "mi-bar-bg" }));
      depth.appendChild(s("rect", { x: 0, y: 46, width: 14, height: 20, rx: 4, class: "mi-depth-ok" }));
      depth.appendChild(s("path", { d: "M-7 -4.5 L0 0 L-7 4.5 Z M21 -4.5 L14 0 L21 4.5 Z M0 0 H14", class: "mi-cpr-depth" }));
      depth.appendChild(txt(33, -10, "hloubka", { size: 11, cls: "mi-t-muted" }));
      depth.appendChild(txt(26, 54, "≈ 5 cm", { anchor: "start", size: 13, weight: 800 }));
      depth.appendChild(txt(26, 70, "2 palce", { anchor: "start", size: 11.5, cls: "mi-t-muted" }));
      sv.appendChild(depth);
      var pulse = s("circle", { cx: 94, cy: 135, r: 22, class: "mi-cpr-pulse" });
      sv.appendChild(pulse);
      var stage = h("div", { class: "w-stage mi-cpr-stage" }, sv);
      // panel
      var countEl = h("div", { class: "mi-cpr-count", "aria-live": "off" });
      var rateEl = h("div", { class: "mi-cpr-rate", "aria-live": "polite" });
      var meter = svgEl("0 0 300 46", "Vaše tempo na stupnici 60 až 160 stlačení za minutu", "mi-cpr-meter");
      var startBtn = h("button", { type: "button", class: "btn primary", text: "▶ Spustit metronom", onclick: toggle });
      var tapBtn = h("button", { type: "button", class: "mi-cpr-tap", "aria-label": "Stlačit – klepejte v rytmu (mezerník nebo Enter)" }, h("b", { text: "Stlačit" }), h("span", { text: "klepejte v rytmu" }));
      tapBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); tap(); });
      tapBtn.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) tap(); } });
      var bpmBtns = [100, 110, 120].map(function (b, i) { return chipBtn(b + "/min", b === st.bpm, function () { st.bpm = b; setPressed(bpmBtns, i); if (st.running) { stop(); start(); } }); });
      var soundBtn = chipBtn("Zvuk", false, function () { st.sound = !st.sound; soundBtn.setAttribute("aria-pressed", st.sound ? "true" : "false"); if (st.sound) ensureAudio(); });
      var ratioBtns = [chipBtn("30 : 2", true, function () { st.ratio = true; setPressed(ratioBtns, 0); reset(); }), chipBtn("Jen stlačování", false, function () { st.ratio = false; setPressed(ratioBtns, 1); reset(); })];
      wrap.appendChild(h("div", { class: "mi-cpr-grid" }, stage,
        h("div", { class: "mi-cpr-panel" }, countEl, rateEl, meter, tapBtn)));
      wrap.appendChild(h("div", { class: "mi-cpr-ctl" }, startBtn,
        h("div", { class: "w-chips", role: "group", "aria-label": "Tempo metronomu" }, bpmBtns),
        h("div", { class: "w-chips", role: "group", "aria-label": "Režim" }, ratioBtns), soundBtn));
      wrap.appendChild(h("p", { class: "w-note", html: "Klepejte do tlačítka (nebo mačkejte mezerník) v rytmu metronomu. Ideální tempo je <b>100–120/min</b> (zelené pásmo). Po 30 stlačeních přijdou 2 vdechy. Přestávka má být co nejkratší." }));

      function ensureAudio() {
        if (actx) return;
        try { var AC = root.AudioContext || root.webkitAudioContext; if (AC) actx = new AC(); } catch (e) { actx = null; }
      }
      function click(hi) {
        if (!st.sound || !actx) return;
        try {
          var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
          o.frequency.value = hi ? 1320 : 880; o.type = "square";
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.06);
        } catch (e) { /* ignore */ }
      }
      function alive() {
        if (!el.isConnected) { stop(); return false; }
        return true;
      }
      function beatAnim() {
        wrap.classList.remove("beat"); void wrap.offsetWidth; wrap.classList.add("beat");
        setTimeout(function () { wrap.classList.remove("beat"); }, 170);
        if (!reduced()) compress(press);
      }
      function advance() {
        if (st.phase === "breath") return;
        st.count++;
        beatAnim();
        if (st.ratio && st.count >= 30) {
          st.phase = "breath"; st.breathT = 2; st.cycles++;
          drawCount();
          var step = 0;
          clearInterval(breathTimer);
          breathTimer = setInterval(function () {
            if (!alive()) return;
            step++;
            st.breathT = Math.max(0, 2 - Math.floor(step / 2));
            drawCount();
            if (step >= 4) { clearInterval(breathTimer); st.phase = "push"; st.count = 0; drawCount(); }
          }, 1000);
        }
        drawCount();
      }
      function onBeat() {
        if (!alive()) return;
        click(st.count === 0 || st.count === 29);
        pulse.classList.remove("on"); pulse.getBoundingClientRect(); pulse.classList.add("on");
        setTimeout(function () { pulse.classList.remove("on"); }, 160);
        if (Date.now() - st.lastTap > 2000) advance();
      }
      function start() { st.running = true; startBtn.textContent = "■ Zastavit"; clearInterval(timer); timer = setInterval(onBeat, 60000 / st.bpm); onBeat(); }
      function stop() { st.running = false; clearInterval(timer); timer = null; startBtn.textContent = "▶ Spustit metronom"; }
      function toggle() { if (st.running) stop(); else start(); }
      function reset() { clearInterval(breathTimer); st.count = 0; st.phase = "push"; st.cycles = 0; drawCount(); }
      function tap() {
        var t = Date.now();
        if (t - st.lastTap > 2000) st.taps = [];
        st.taps.push(t); if (st.taps.length > 7) st.taps.shift();
        st.lastTap = t;
        if (st.sound) { ensureAudio(); click(false); }
        advance();
        drawRate();
      }
      function rate() {
        if (st.taps.length < 3) return null;
        var d = (st.taps[st.taps.length - 1] - st.taps[0]) / (st.taps.length - 1);
        return 60000 / d;
      }
      function drawCount() {
        L.clear(countEl);
        wrap.classList.toggle("is-breath", st.phase === "breath");
        if (st.phase === "breath") {
          countEl.appendChild(h("div", { class: "mi-cpr-big breath", text: "2 vdechy" }));
          countEl.appendChild(h("div", { class: "mi-muted", text: "záklon hlavy, ucpat nos, normální vdech asi 1 s · " + (st.breathT ? "zbývá " + st.breathT : "a hned zpět na hrudník") }));
        } else {
          countEl.appendChild(h("div", { class: "mi-cpr-big" }, h("b", { text: String(st.count) }), h("span", { text: st.ratio ? " / 30" : " stlačení" })));
          var bar = h("div", { class: "mi-cpr-prog" }, h("i", { style: "width:" + (st.ratio ? Math.min(100, st.count / 30 * 100) : 100) + "%" }));
          countEl.appendChild(bar);
          countEl.appendChild(h("div", { class: "mi-muted mi-small", text: st.cycles ? "Dokončené cykly: " + st.cycles : (st.ratio ? "30 stlačení, pak 2 vdechy" : "bez vdechů, nepřetržitě") }));
        }
      }
      function drawRate() {
        var r = rate();
        L.clear(meter);
        function X(v) { return 10 + (Math.max(60, Math.min(160, v)) - 60) / 100 * 280; }
        meter.appendChild(s("rect", { x: 10, y: 10, width: 280, height: 12, rx: 6, class: "mi-bar-bg" }));
        meter.appendChild(s("rect", { x: X(100), y: 10, width: X(120) - X(100), height: 12, rx: 3, class: "mi-depth-ok" }));
        [60, 100, 120, 160].forEach(function (v) { meter.appendChild(txt(X(v), 40, String(v), { size: 10, cls: "mi-t-muted", weight: 600 })); });
        if (r) meter.appendChild(s("path", { d: "M" + X(r) + " 6 l-6 -6 h12 z M" + X(r) + " 26 l-6 6 h12 z", class: "mi-meter-mark", transform: "translate(0 2)" }));
        L.clear(rateEl);
        if (!r) { rateEl.appendChild(h("span", { class: "mi-muted", text: "Vaše tempo: zatím neměřeno" })); return; }
        var ok = r >= 100 && r <= 120;
        rateEl.appendChild(h("span", { class: "mi-cpr-rv " + (ok ? "good" : "bad"), text: Math.round(r) + "/min" }));
        rateEl.appendChild(h("span", { text: ok ? " výborně, držte tempo" : r < 100 ? " rychleji" : " pomaleji" }));
      }
      drawCount(); drawRate();
    }
  });

  /* ================================================================ WIDGET: recovery-position (zotavovací poloha, pohled shora) */
  // Vykreslená sekvence aidtop: krok n = snímek 6·n, mezi nimi jsou přechodové polohy. mark = zvýrazněná místa [x, y, poloměr], arrow = směr pohybu.
  var RP_STEPS = [
    { t: "Připravte se", d: "Klekněte si vedle postiženého. Natáhněte mu obě nohy a sundejte brýle, pokud je má.", mark: [] },
    { t: "Bližší paže do pravého úhlu", d: "Paži blíž k vám položte od těla v pravém úhlu, loket ohnutý a dlaň nahoru.", mark: [[52, -72, 15]], arrow: "M41 8 Q60 -4 62 -42" },
    { t: "Vzdálenější ruka ke tváři", d: "Vzdálenější paži přeložte přes hrudník a hřbet jeho ruky přiložte k jeho tváři na vaší straně. Držte ji tam.", mark: [[9, -67, 14]], arrow: "M-38 -6 Q-44 -52 -22 -66" },
    { t: "Pokrčte vzdálenější nohu", d: "Druhou rukou chyťte vzdálenější nohu nad kolenem a pokrčte ji, chodidlo zůstává na zemi.", mark: [[-17, 26, 14]], arrow: "M-34 74 Q-42 52 -34 34" },
    { t: "Přetočte ho k sobě na bok", d: "Tahem za koleno přetočte postiženého k sobě na bok. Ruka pod tváří podpírá hlavu.", mark: [[41, 6, 14]], arrow: "M-44 -14 H-20" },
    { t: "Upravte a kontrolujte", d: "Horní nohu upravte tak, aby kyčel i koleno byly v pravém úhlu. Mírně zakloňte hlavu, ať zůstanou volné dýchací cesty. Pravidelně kontrolujte dýchání; když přestane dýchat, otočte ho na záda a zahajte resuscitaci.", mark: [[4, -69, 17], [44, 4, 14]] }
  ];
  L.widget("recovery-position", {
    title: "Zotavovací (stabilizovaná) poloha",
    mount: function (el) {
      var cur = 0, pos = 0, run = 0;
      var wrap = h("div", { class: "mi-rp" });
      el.appendChild(wrap);
      var stage = h("div", { class: "w-stage mi-rp-stage" });
      var info = h("div", { class: "mi-rp-info", "aria-live": "polite" });
      var dots = h("div", { class: "mi-rp-dots", role: "group", "aria-label": "Kroky" });
      var prev = h("button", { type: "button", class: "btn", text: "← Zpět", onclick: function () { goTo(cur - 1); } });
      var next = h("button", { type: "button", class: "btn primary", text: "Další krok →", onclick: function () { goTo(cur + 1); } });
      wrap.appendChild(h("div", { class: "mi-rp-grid" }, stage, h("div", null, dots, info, h("div", { class: "btn-row" }, prev, next))));
      var dotBtns = RP_STEPS.map(function (x, i) { return h("button", { type: "button", class: "mi-rp-dot", "aria-label": "Krok " + (i + 1) + ": " + x.t, text: String(i + 1), onclick: function () { goTo(i); } }); });
      L.append(dots, dotBtns);
      var sv = svgEl("-66 -90 190 192", "Zotavovací poloha, krok 1", "mi-rp-svg");
      stage.appendChild(sv);

      var body = sequence("aidtop"), marks = s("g", { class: "mi-rp-marks" });
      L.append(sv, [s("rect", { x: -66, y: -90, width: 190, height: 192, class: "g-grass" }), body, marks, txt(104, 20, "vy", { size: 11, weight: 800, cls: "mi-t mi-lab" })]);
      function drawMarks() {
        var st = RP_STEPS[cur];
        L.clear(marks);
        st.mark.forEach(function (m) { marks.appendChild(ring(m[0], m[1], m[2])); });
        if (st.arrow) {
          var n = st.arrow.match(/-?[\d.]+/g).map(Number), end = /H/.test(st.arrow) ? [n[2], n[1]] : n.slice(-2), from = /H/.test(st.arrow) ? n : n.slice(-4, -2);
          var a = Math.atan2(end[1] - from[1], end[0] - from[0]) * 180 / Math.PI;
          L.append(marks, [strk(st.arrow, null, 5, "mi-rp-arrow-b"), strk(st.arrow, null, 2.6, "mi-rp-arrow"), s("path", { d: "M6 0 L-4 -5.5 L-4 5.5 Z", class: "mi-rp-tip", transform: "translate(" + end + ") rotate(" + a.toFixed(1) + ")" })]);
        }
        sv.setAttribute("aria-label", "Zotavovací poloha, krok " + (cur + 1) + ": " + st.t);
      }
      function goTo(i) {
        if (i < 0 || i >= RP_STEPS.length) return;
        var from = pos, to = i * 6, id = ++run;
        cur = i;
        drawInfo();
        L.clear(marks);
        root.Gfx.tween(sv, reduced() ? 0 : 700 + 200 * Math.abs(to - from) / 6, function (k) {
          if (id !== run) return;
          pos = from + (to - from) * (k * k * (3 - 2 * k));
          body.at(pos);
        }).then(function () { if (id === run) { pos = to; body.at(to); drawMarks(); } });
      }
      function drawInfo() {
        L.clear(info);
        info.appendChild(h("div", { class: "mi-rp-step", text: "Krok " + (cur + 1) + " z " + RP_STEPS.length }));
        info.appendChild(h("h4", { class: "mi-rp-t", text: RP_STEPS[cur].t }));
        info.appendChild(h("p", { text: RP_STEPS[cur].d }));
        dotBtns.forEach(function (b, i) { b.setAttribute("aria-current", i === cur ? "step" : "false"); b.classList.toggle("done", i < cur); });
        prev.disabled = cur === 0; next.disabled = cur === RP_STEPS.length - 1;
      }
      drawInfo();
      drawMarks();
      wrap.appendChild(h("p", { class: "w-note", html: "Pohled shora, vy klečíte vpravo. Při podezření na poranění páteře s postiženým hýbejte jen tolik, kolik je nutné k udržení volných dýchacích cest." }));
    }
  });

  root.MiscArt = MiscArt;
})(typeof window !== "undefined" ? window : globalThis);
