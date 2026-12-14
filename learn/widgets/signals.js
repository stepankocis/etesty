/* learn/widgets/signals.js – vlastník: agent signals.
 * Světelné signály (S), vodorovné značky (V), dopravní zařízení (Z), pokyny policisty.
 * Widgety: traffic-light, railway-crossing, police-officer, road-markings, device-explorer.
 * Při načtení se jen registruje (žádný DOM) – vše se kreslí až v mount()/draw().
 * Zdroj pravdy: správné odpovědi v questions.json; zákon 361/2000 Sb. (§ 28–29, 70–76, 79);
 * vyhláška 294/2015 Sb. (přílohy 8, 9, 10). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;
  var h = L.h, s = L.s;

  /* =====================================================================
   * Společné pomocníky
   * ===================================================================== */
  var uidN = 0;
  function uid(p) { uidN += 1; return (p || "sg") + uidN + Math.random().toString(36).slice(2, 6); }
  function svgRoot(vb, label, cls) {
    return s("svg", { viewBox: vb, class: "g-svg sg-svg " + (cls || ""), role: "img", "aria-label": label, preserveAspectRatio: "xMidYMid meet" });
  }
  function grp(attrs) {
    var el = s("g", attrs);
    for (var i = 1; i < arguments.length; i++) L.append(el, arguments[i]);
    return el;
  }
  function reduced() { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); }

  /** Skupina tlačítek (chovají se jako přepínač). items: [{id, label, title}] */
  function chipGroup(label, items, value, onChange, cls) {
    var wrap = h("div", { class: "sg-ctl " + (cls || "") });
    if (label) wrap.appendChild(h("span", { class: "sg-ctl-label", text: label }));
    var row = h("div", { class: "w-chips", role: "group", "aria-label": label || "" });
    var btns = {};
    items.forEach(function (it) {
      var b = h("button", { type: "button", class: "w-chip", "aria-pressed": it.id === value ? "true" : "false", title: it.title || null, text: it.label,
        onclick: function () { set(it.id); onChange(it.id); } });
      btns[it.id] = b; row.appendChild(b);
    });
    wrap.appendChild(row);
    function set(id) { value = id; Object.keys(btns).forEach(function (k) { btns[k].setAttribute("aria-pressed", k === id ? "true" : "false"); }); }
    return { el: wrap, set: set, get: function () { return value; }, btns: btns };
  }

  /** Výsledek: kind = go | yield | ready | stop | info */
  var V_ICON = { go: "✓", yield: "!", ready: "!", stop: "✕", info: "i" };
  function verdictBox() {
    var icon = h("span", { class: "sg-v-icon", "aria-hidden": "true" });
    var title = h("b", { class: "sg-v-title" });
    var text = h("div", { class: "sg-v-text" });
    var law = h("div", { class: "sg-v-law" });
    var el = h("div", { class: "sg-verdict info", role: "status", "aria-live": "polite" }, icon, h("div", { class: "sg-v-body" }, title, text, law));
    return {
      el: el,
      set: function (v) {
        el.className = "sg-verdict " + (v.kind || "info");
        icon.textContent = V_ICON[v.kind] || "i";
        title.textContent = v.title || "";
        text.innerHTML = v.text || "";
        law.textContent = v.law || "";
        law.hidden = !v.law;
      }
    };
  }

  /** Rychlý test pravda/nepravda. items: [{q, a:true|false, why}] */
  function tfQuiz(items, heading) {
    var done = 0, ok = 0;
    var score = h("span", { class: "sg-quiz-score", "aria-live": "polite" });
    var list = h("ol", { class: "sg-quiz-list" });
    function upd() { score.textContent = done ? ok + " / " + done + " správně" : "Klepněte na Platí / Neplatí"; }
    items.forEach(function (it) {
      var why = h("div", { class: "sg-quiz-why", hidden: true, html: it.why || "" });
      var bYes, bNo;
      function answer(v) {
        if (li.classList.contains("answered")) return;
        li.classList.add("answered", v === it.a ? "right" : "wrong");
        (v ? bYes : bNo).classList.add("picked");
        (it.a ? bYes : bNo).classList.add("truth");
        bYes.disabled = bNo.disabled = true;
        why.hidden = false;
        why.insertAdjacentHTML("afterbegin", "<b>" + (v === it.a ? "Správně. " : "Chyba. ") + "</b>");
        done += 1; if (v === it.a) ok += 1; upd();
      }
      bYes = h("button", { type: "button", class: "sg-quiz-btn yes", text: "Platí", onclick: function () { answer(true); } });
      bNo = h("button", { type: "button", class: "sg-quiz-btn no", text: "Neplatí", onclick: function () { answer(false); } });
      var li = h("li", { class: "sg-quiz-item" },
        h("div", { class: "sg-quiz-q" }, h("span", { html: it.q }), h("span", { class: "sg-quiz-btns" }, bYes, bNo)), why);
      list.appendChild(li);
    });
    var reset = h("button", { type: "button", class: "btn small sg-quiz-reset", text: "Znovu", onclick: function () {
      var fresh = tfQuiz(items, heading); box.replaceWith(fresh);
    } });
    var box = h("div", { class: "sg-quiz" },
      h("div", { class: "sg-quiz-head" }, h("b", { text: heading || "Rychlý test" }), score, reset), list);
    upd();
    return box;
  }

  /* ---------- Malé piktogramy ---------- */
  function bikeIcon(cx, cy, k, color, sw) {
    k = k || 1; color = color || "#fff";
    var st = { fill: "none", stroke: color, "stroke-width": (sw || 2.2) * k, "stroke-linecap": "round", "stroke-linejoin": "round" };
    return grp({ transform: "translate(" + cx + " " + cy + ") scale(" + k + ")" },
      s("circle", Object.assign({ cx: -8, cy: 3, r: 5.5 }, st, { "stroke-width": sw || 2.2 })),
      s("circle", Object.assign({ cx: 8, cy: 3, r: 5.5 }, st, { "stroke-width": sw || 2.2 })),
      s("path", Object.assign({ d: "M-8 3 L-3 -6 L5 -6 L8 3 M-3 -6 L1 3 L5 -6 M-5 -9 L-1 -9 M5 -6 L4 -10 L7 -10" }, st, { "stroke-width": sw || 2.2 })));
  }
  function wheelchairIcon(cx, cy, k, color) {
    color = color || "#fff";
    return grp({ transform: "translate(" + cx + " " + cy + ") scale(" + (k || 1) + ")", fill: "none", stroke: color, "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" },
      s("circle", { cx: -1, cy: -12, r: 2.6, fill: color, stroke: "none" }),
      s("path", { d: "M-1 -8 L-1 1 L7 1 L10 9" }),
      s("path", { d: "M-1 -4 L5 -4" }),
      s("path", { d: "M-5 -3 A8 8 0 1 0 6 6" }));
  }
  function pedIcon(cx, cy, k, color) {
    return grp({ transform: "translate(" + cx + " " + cy + ") scale(" + (k || 1) + ")", fill: color || "#fff" },
      s("circle", { cx: 1, cy: -11, r: 3 }),
      s("path", { d: "M-1.5 -7 L3.5 -7 L5 2 L8 10 L5.4 11 L2 3 L0 3 L-3 11 L-5.6 10 L-2.5 1.5 L-2.5 -2 L-6 2 L-8 0.6 L-3 -6 Z" }));
  }
  function arrowShape(r) { // šipka doprava, střed 0,0
    var a = r * 0.72, b = r * 0.32;
    return "M" + (-a) + " " + (-b * 0.55) + " L" + (a * 0.15) + " " + (-b * 0.55) + " L" + (a * 0.15) + " " + (-b * 1.45) +
      " L" + a + " 0 L" + (a * 0.15) + " " + (b * 1.45) + " L" + (a * 0.15) + " " + (b * 0.55) + " L" + (-a) + " " + (b * 0.55) + " Z";
  }

  /* ---------- Světelná návěstidla (sdílené pro S značky a widgety) ---------- */
  var LAMP = {
    red: { on: "#ff3b2f", off: "#4b1d1a" }, yellow: { on: "#ffc21a", off: "#4a3b14" },
    green: { on: "#22d67c", off: "#133d2a" }, white: { on: "#f5f7ff", off: "#3a3e46" }
  };
  /** Svítilna: shape = "full" | "arrow" | "ped" | "bike" | "x" | "down"; rot = otočení šipky (°). Vrací {g, set(state)} */
  function lamp(cx, cy, r, color, shape, rot) {
    var c = LAMP[color];
    function face(fill) {
      if (shape === "arrow") return s("path", { d: arrowShape(r), fill: fill, transform: rot ? "rotate(" + rot + ")" : null });
      if (shape === "ped") return pedIcon(0, 1, r / 13, fill);
      if (shape === "x") return s("path", { d: "M" + (-r * .55) + " " + (-r * .55) + " L" + (r * .55) + " " + (r * .55) + " M" + (r * .55) + " " + (-r * .55) + " L" + (-r * .55) + " " + (r * .55), stroke: fill, "stroke-width": r * 0.32, "stroke-linecap": "round" });
      if (shape === "down") return s("path", { d: "M0 " + (r * .62) + " L" + (-r * .55) + " " + (-r * .05) + " L" + (-r * .2) + " " + (-r * .05) + " L" + (-r * .2) + " " + (-r * .62) + " L" + (r * .2) + " " + (-r * .62) + " L" + (r * .2) + " " + (-r * .05) + " L" + (r * .55) + " " + (-r * .05) + " Z", fill: fill });
      return s("circle", { r: r, fill: fill });
    }
    var bg = shape === "full" ? null : s("circle", { r: r, fill: "#101114" });
    var rays = grp({ class: "sg-lamp-rays", stroke: c.on, "stroke-width": 2.2, "stroke-linecap": "round" });
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, r1 = r + 6, r2 = r + 11;
      rays.appendChild(s("line", { x1: Math.cos(a) * r1, y1: Math.sin(a) * r1, x2: Math.cos(a) * r2, y2: Math.sin(a) * r2 }));
    }
    var on = grp({ class: "sg-lamp-on" },
      s("circle", { r: r * 1.55, fill: c.on, opacity: .28, class: "sg-lamp-glow" }),
      shape !== "full" ? s("circle", { r: r, fill: "#101114" }) : null,
      face(c.on),
      shape === "full" ? s("ellipse", { cx: -r * .3, cy: -r * .35, rx: r * .32, ry: r * .2, fill: "#fff", opacity: .35 }) : null);
    var g = grp({ class: "sg-lamp", transform: "translate(" + cx + " " + cy + ")" },
      s("circle", { r: r + 3, fill: "#0b0c0f" }), bg, face(c.off), on, rays);
    return {
      g: g,
      set: function (st) { // off | on | blink | blink-alt
        g.setAttribute("class", "sg-lamp" + (st === "on" ? " is-on" : st === "blink" ? " is-blink" : st === "blink-alt" ? " is-blink alt" : ""));
      }
    };
  }
  /** Skříň návěstidla se svítilnami pod sebou. specs: [{color, shape, rot}] → {g, lamps[]} */
  function signalHead(x, y, specs, r, opts) {
    opts = opts || {};
    r = r || 16;
    var gap = r * 2 + 10, w = r * 2 + 16, hh = specs.length * gap + 6;
    var g = grp({ class: "sg-head", transform: "translate(" + x + " " + y + ")" });
    if (opts.backplate !== false) g.appendChild(s("rect", { x: -w / 2 - 7, y: -7, width: w + 14, height: hh + 14, rx: 10, fill: "#16181d", stroke: "#f2f2f2", "stroke-width": 2 }));
    g.appendChild(s("rect", { x: -w / 2, y: 0, width: w, height: hh, rx: 8, fill: "#24272e" }));
    var lamps = specs.map(function (sp, i) {
      var cy = 3 + gap / 2 + i * gap;
      g.appendChild(s("path", { d: "M" + (-r - 4) + " " + (cy - r - 2) + " h" + (2 * r + 8) + " l-4 7 h" + (-(2 * r)) + " z", fill: "#0d0e11", opacity: .9 })); // stříška
      var lp = lamp(0, cy, r, sp.color, sp.shape || "full", sp.rot);
      g.appendChild(lp.g);
      return lp;
    });
    return { g: g, lamps: lamps, height: hh, width: w };
  }

  /* =====================================================================
   * Registrace značek V, S, Z (kreslí se až při volání draw)
   * ===================================================================== */
  var W = "#ffffff", Y = "#f2c200", RED = "#d8262c";

  function tile(size, label, build, opts) {
    opts = opts || {};
    var el = s("svg", { viewBox: "0 0 100 100", width: size, height: size, role: "img", "aria-label": label, class: "sg-sign" });
    if (!opts.noRoad) el.appendChild(s("rect", { x: 2, y: 2, width: 96, height: 96, rx: 12, class: "g-asphalt" }));
    build(el);
    return el;
  }
  function line(el, x1, y1, x2, y2, o) {
    o = o || {};
    el.appendChild(s("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: o.c || W, "stroke-width": o.w || 4, "stroke-dasharray": o.dash || null, "stroke-linecap": "butt" }));
  }
  function rect(el, x, y, w, hh, fill, o) { el.appendChild(s("rect", Object.assign({ x: x, y: y, width: w, height: hh, fill: fill || W }, o || {}))); }
  function curb(el, side) { // chodník u kraje dlaždice
    rect(el, side === "left" ? 2 : 84, 2, 14, 96, null, { class: "g-walk", rx: side === "left" ? 0 : 0 });
  }
  function zig(x1, y1, y2, amp, step) { // klikatá čára svisle
    var d = "M" + x1 + " " + y1, k = 0;
    for (var yy = y1 + step; yy <= y2 + 0.1; yy += step) { k++; d += " L" + (x1 + (k % 2 ? amp : 0)) + " " + yy; }
    return d;
  }
  function vsign(code, name, meaning, build) {
    L.sign(code, { name: name, meaning: meaning, cat: "V", draw: function (size) { return tile(size, code + " " + name, build); } });
  }

  // --- Podélné čáry
  vsign("V1a", "Podélná čára souvislá", "Odděluje jízdní pruhy (zejm. protisměrné). Nesmí se přejíždět ani přesahovat nákladem – kromě objíždění, odbočení na místo mimo pozemní komunikaci, vjetí z něj a předjíždění cyklisty.", function (el) { line(el, 50, 2, 50, 98); });
  vsign("V1b", "Dvojitá podélná čára souvislá", "Odděluje protisměrné pruhy na vozovce s více než dvěma pruhy. Přejíždět ji lze jen při objíždění, nikoli při odbočování mimo komunikaci.", function (el) { line(el, 45, 2, 45, 98); line(el, 55, 2, 55, 98); });
  vsign("V2a", "Podélná čára přerušovaná", "Vyznačuje jízdní pruhy; smí se přejíždět. K oddělení protisměru se užívá jen tam, kde je rozhled pro předjíždění.", function (el) { line(el, 50, 4, 50, 98, { dash: "16 22" }); });
  vsign("V2b", "Podélná čára přerušovaná", "Hustší čára – upozorňuje, že se blíží podélná čára souvislá nebo místo vyžadující zvýšenou pozornost.", function (el) { line(el, 50, 2, 50, 98, { dash: "18 8" }); });
  vsign("V2c", "Dvojitá podélná čára přerušovaná", "Ohraničuje pruh, jehož směr se střídá (podle signálů nad pruhem).", function (el) { line(el, 44, 4, 44, 98, { dash: "16 14" }); line(el, 56, 4, 56, 98, { dash: "16 14" }); });
  vsign("V3", "Podélná čára souvislá doplněná čárou přerušovanou", "Řidič se řídí tou z dvojice čar, která je blíž k jeho jízdnímu pruhu.", function (el) { line(el, 45, 2, 45, 98); line(el, 55, 4, 55, 98, { dash: "16 14" }); });
  vsign("V4", "Vodicí čára", "Vyznačuje okraj vozovky.", function (el) {
    var cp = uid("v4");
    el.appendChild(s("defs", null, s("clipPath", { id: cp }, s("rect", { x: 2, y: 2, width: 96, height: 96, rx: 12 }))));
    el.appendChild(grp({ "clip-path": "url(#" + cp + ")" }, s("rect", { x: 84, y: 2, width: 14, height: 96, class: "g-grass" })));
    line(el, 78, 2, 78, 98, { w: 3.4 }); line(el, 30, 4, 30, 98, { dash: "16 22", w: 3 });
  });
  // --- Příčné čáry
  vsign("V5", "Příčná čára souvislá", "Hranice křižovatky nebo místo, kde se zastavuje (např. na signál „Stůj!“).", function (el) { line(el, 50, 2, 50, 54, { w: 3 }); rect(el, 52, 48, 44, 7); });
  vsign("V6a", "Příčná čára souvislá se symbolem „Dej přednost v jízdě!“", "Místo, kde řidič případně zastaví, aby dal přednost v jízdě.", function (el) {
    line(el, 50, 2, 50, 44, { w: 3 }); rect(el, 52, 36, 44, 7);
    el.appendChild(s("path", { d: "M58 54 L90 54 L74 88 Z", fill: "none", stroke: W, "stroke-width": 4.5, "stroke-linejoin": "round" }));
  });
  vsign("V6b", "Příčná čára souvislá s nápisem STOP", "Místo, kde musí řidič zastavit (doplňuje značku „Stůj, dej přednost v jízdě!“).", function (el) {
    line(el, 50, 2, 50, 40, { w: 3 }); rect(el, 52, 32, 44, 8);
    el.appendChild(s("text", { x: 74, y: 72, "text-anchor": "middle", "font-size": 19, "font-weight": 800, fill: W, "font-family": "system-ui, sans-serif", text: "STOP" }));
  });
  // --- Místa pro chodce a cyklisty
  vsign("V7a", "Přechod pro chodce", "Místo pro přecházení chodců. Chodce nesmíte ohrozit ani omezit; na přechodu a bezprostředně před ním nepředjíždějte.", function (el) {
    for (var i = 0; i < 5; i++) rect(el, 10 + i * 17.5, 22, 9, 56);
  });
  vsign("V7b", "Místo pro přecházení", "Místo uzpůsobené pro přecházení. Chodci tu nemají přednost, ale řidič je nesmí ohrozit.", function (el) {
    line(el, 4, 30, 96, 30, { dash: "9 7", w: 4 }); line(el, 4, 70, 96, 70, { dash: "9 7", w: 4 });
  });
  vsign("V8a", "Přejezd pro cyklisty", "Místo pro přejíždění cyklistů. Cyklistu na přejezdu nesmíte ohrozit; na přejezdu a bezprostředně před ním nepředjíždějte.", function (el) {
    line(el, 4, 28, 96, 28, { dash: "8 8", w: 8 }); line(el, 4, 72, 96, 72, { dash: "8 8", w: 8 });
    el.appendChild(bikeIcon(50, 49, 1.25, W));
  });
  vsign("V8b", "Přejezd pro cyklisty přimknutý k přechodu pro chodce", "Přejezd pro cyklisty hned vedle přechodu pro chodce.", function (el) {
    for (var i = 0; i < 5; i++) rect(el, 10 + i * 17.5, 8, 9, 40);
    line(el, 4, 88, 96, 88, { dash: "7 7", w: 7 });
    el.appendChild(bikeIcon(50, 68, 1.1, W));
  });
  vsign("V8c", "Sdružený přechod pro chodce a přejezd pro cyklisty", "Místo křížení stezky pro chodce a cyklisty s vozovkou.", function (el) {
    for (var i = 0; i < 5; i++) rect(el, 10 + i * 17.5, 22, 9, 56);
    line(el, 4, 16, 96, 16, { dash: "6 6", w: 6 }); line(el, 4, 84, 96, 84, { dash: "6 6", w: 6 });
  });
  // --- Šipky
  function arrowUp(el, x, y, k, fill) {
    el.appendChild(s("path", { d: "M0 -26 L10 -10 L4 -10 L4 26 L-4 26 L-4 -10 L-10 -10 Z", fill: fill || W, transform: "translate(" + x + " " + y + ") scale(" + (k || 1) + ")" }));
  }
  vsign("V9a", "Směrové šipky", "Řazení do jízdních pruhů před křižovatkou – z pruhu smíte jet jen ve směru šipek.", function (el) {
    line(el, 50, 4, 50, 98, { w: 3 });
    arrowUp(el, 28, 52, 1.1);
    el.appendChild(s("path", { d: "M66 82 L66 52 Q66 38 80 38 L80 30 L92 44 L80 58 L80 50 Q74 50 74 56 L74 82 Z", fill: W }));
  });
  vsign("V9b", "Předběžné šipky", "Upozorňují, že přerušovaná čára přechází v souvislou – včas se zařaďte.", function (el) {
    line(el, 50, 4, 50, 52, { dash: "14 10", w: 3 }); line(el, 50, 52, 50, 98, { w: 3 });
    el.appendChild(s("path", { d: "M38 78 L38 48 L30 48 L40 30 L50 48 L42 48 L42 78 Z", fill: W, transform: "rotate(28 40 54)" }));
  });
  vsign("V9c", "Předběžné šipky", "Upozorňují na ukončení jízdního pruhu – včas se zařaďte do průběžného pruhu.", function (el) {
    line(el, 50, 4, 50, 98, { dash: "14 10", w: 3 });
    el.appendChild(s("path", { d: "M70 86 L70 52 Q70 40 58 34 L54 40 L46 22 L66 22 L62 28 Q78 36 78 52 L78 86 Z", fill: W }));
  });
  // --- Stání a parkování
  vsign("V10a", "Stání podélné", "Vymezuje místo pro stání rovnoběžně s okrajem; vozidlo nesmí přesahovat vyznačenou plochu.", function (el) {
    curb(el, "right"); line(el, 58, 6, 58, 94, { w: 3 }); [6, 50, 94].forEach(function (y) { line(el, 58, y, 84, y, { w: 3 }); });
  });
  vsign("V10b", "Stání kolmé", "Vymezuje místa pro stání kolmo k okraji vozovky.", function (el) {
    curb(el, "right"); [8, 36, 64, 92].forEach(function (y) { line(el, 40, y, 84, y, { w: 3 }); });
  });
  vsign("V10c", "Stání šikmé", "Vymezuje místa pro stání šikmo k okraji vozovky.", function (el) {
    curb(el, "right"); [0, 28, 56, 84].forEach(function (y) { line(el, 44, y + 22, 84, y, { w: 3 }); });
  });
  vsign("V10d", "Parkovací pruh", "Pruh u okraje vozovky, ve kterém je dovoleno zastavení a stání.", function (el) {
    curb(el, "right"); line(el, 60, 2, 60, 98, { w: 3 });
    el.appendChild(s("text", { x: 72, y: 56, "text-anchor": "middle", "font-size": 15, "font-weight": 800, fill: W, "font-family": "system-ui, sans-serif", text: "P" }));
  });
  vsign("V10e", "Vyhrazené parkoviště", "Vyhrazené stání; lze vyznačit, pro koho je určeno. Ostatní tu nesmějí stát.", function (el) {
    curb(el, "right"); line(el, 50, 10, 50, 90, { w: 3 }); line(el, 50, 10, 84, 10, { w: 3 }); line(el, 50, 90, 84, 90, { w: 3 });
    el.appendChild(s("text", { x: 67, y: 60, "text-anchor": "middle", "font-size": 24, "font-weight": 800, fill: W, "font-family": "system-ui, sans-serif", text: "P" }));
  });
  vsign("V10f", "Vyhrazené parkoviště pro vozidlo přepravující osobu těžce postiženou", "Smí tu stát jen vozidlo označené předepsaným průkazem, které takovou osobu přepravuje.", function (el) {
    curb(el, "right"); line(el, 46, 8, 46, 92, { w: 3 }); line(el, 46, 8, 84, 8, { w: 3 }); line(el, 46, 92, 84, 92, { w: 3 });
    el.appendChild(wheelchairIcon(65, 52, 1.6, W));
  });
  vsign("V10g", "Omezené stání", "Stání je dovoleno jen za podmínek uvedených na svislé značce (např. časově omezené).", function (el) {
    curb(el, "right"); line(el, 58, 6, 58, 94, { w: 3, dash: "10 6" }); [6, 94].forEach(function (y) { line(el, 58, y, 84, y, { w: 3 }); });
    el.appendChild(s("circle", { cx: 71, cy: 50, r: 9, fill: "none", stroke: W, "stroke-width": 2.6 }));
    el.appendChild(s("path", { d: "M71 44 L71 50 L75 53", stroke: W, "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" }));
  });
  // --- Zastávky a žluté čáry
  vsign("V11a", "Zastávka autobusu nebo trolejbusu", "Prostor zastávky – jiná vozidla tu nesmějí zastavit ani stát. S nápisem TAXI označuje stanoviště taxi.", function (el) {
    curb(el, "right");
    el.appendChild(s("path", { d: zig(56, 6, 94, 14, 11) + " M56 6 L84 6 M56 94 L84 94", fill: "none", stroke: Y, "stroke-width": 3.4, "stroke-linejoin": "round" }));
    el.appendChild(s("text", { x: 40, y: 56, "text-anchor": "middle", "font-size": 13, "font-weight": 800, fill: Y, "font-family": "system-ui, sans-serif", transform: "rotate(-90 40 52)", text: "BUS" }));
  });
  vsign("V11b", "Zastávka tramvaje", "Prostor zastávky tramvaje.", function (el) {
    rect(el, 40, 2, 20, 96, "#7c838e"); line(el, 44, 2, 44, 98, { c: "#c6cbd3", w: 2 }); line(el, 56, 2, 56, 98, { c: "#c6cbd3", w: 2 });
    el.appendChild(s("path", { d: zig(64, 6, 94, 10, 11), fill: "none", stroke: Y, "stroke-width": 3, "stroke-linejoin": "round" }));
  });
  vsign("V12a", "Žlutá klikatá čára", "Vyznačuje místo, kde je zakázáno stání (zastavit lze). Může být doplněna nápisem např. ZAS (zásobování).", function (el) {
    curb(el, "right"); el.appendChild(s("path", { d: zig(72, 4, 96, 9, 8), fill: "none", stroke: Y, "stroke-width": 3.4, "stroke-linejoin": "round" }));
  });
  vsign("V12b", "Žluté zkřížené čáry", "Na plochu nesmíte vjet, pokud byste na ní museli zastavit (situace za ní nedovoluje pokračovat).", function (el) {
    rect(el, 14, 14, 72, 72, "none", { stroke: Y, "stroke-width": 3.4 });
    el.appendChild(s("path", { d: "M14 14 L86 86 M86 14 L14 86 M14 50 L50 14 L86 50 L50 86 Z", stroke: Y, "stroke-width": 2.6, fill: "none" }));
  });
  vsign("V12c", "Zákaz zastavení", "Žlutá čára souvislá u okraje vozovky – v úseku je zakázáno zastavení i stání.", function (el) { curb(el, "right"); line(el, 80, 2, 80, 98, { c: Y, w: 4 }); });
  vsign("V12d", "Zákaz stání", "Žlutá čára přerušovaná u okraje vozovky – zakázáno stání, zastavit lze.", function (el) { curb(el, "right"); line(el, 80, 4, 80, 98, { c: Y, w: 4, dash: "12 8" }); });
  vsign("V12e", "Bílá klikatá čára", "Předem upozorňuje na místo vyžadující zvýšenou opatrnost.", function (el) {
    line(el, 30, 4, 30, 98, { dash: "16 22", w: 3 });
    el.appendChild(s("path", { d: zig(70, 4, 96, 10, 8), fill: "none", stroke: W, "stroke-width": 3.4, "stroke-linejoin": "round" }));
  });
  // --- Ostatní
  vsign("V13", "Šikmé rovnoběžné čáry", "Vyznačují plochu, do které je zakázáno vjíždět nebo nad ni nákladem zasahovat – kromě objíždění, odbočování na místo mimo pozemní komunikaci a vjíždění z něj.", function (el) {
    var cp = uid("v13");
    el.appendChild(s("defs", null, s("clipPath", { id: cp }, s("path", { d: "M50 6 L72 50 L50 94 L28 50 Z" }))));
    var gg = grp({ "clip-path": "url(#" + cp + ")" });
    for (var i = -6; i < 12; i++) gg.appendChild(s("line", { x1: 0, y1: i * 12, x2: 100, y2: i * 12 + 50, stroke: W, "stroke-width": 3.4 }));
    el.appendChild(gg);
    el.appendChild(s("path", { d: "M50 6 L72 50 L50 94 L28 50 Z", fill: "none", stroke: W, "stroke-width": 3 }));
  });
  vsign("V14", "Jízdní pruh pro cyklisty", "Pruh vyhrazený cyklistům. Řidič v něm nesmí zastavit ani stát a při odbočování nesmí cyklistu ohrozit ani omezit.", function (el) {
    curb(el, "right"); line(el, 60, 2, 60, 98, { w: 3.4 }); el.appendChild(bikeIcon(72, 54, 0.85, W, 2.6)); arrowUp(el, 72, 24, 0.42);
  });
  vsign("V15", "Nápis na vozovce", "Doplňující údaj nebo symbol na vozovce (např. BUS, rychlost, symbol značky).", function (el) {
    line(el, 50, 4, 50, 98, { dash: "16 22", w: 3 });
    el.appendChild(s("text", { x: 74, y: 60, "text-anchor": "middle", "font-size": 22, "font-weight": 800, fill: W, "font-family": "system-ui, sans-serif", text: "30" }));
  });
  vsign("V16", "Bezpečný odstup", "Šipky na vozovce: mezi vámi a vozidlem vpředu mají být vidět aspoň dvě šipky.", function (el) {
    [24, 54, 84].forEach(function (y) { el.appendChild(s("path", { d: "M30 " + (y + 8) + " L50 " + (y - 8) + " L70 " + (y + 8) + " L62 " + (y + 8) + " L50 " + (y - 1) + " L38 " + (y + 8) + " Z", fill: W })); });
  });
  vsign("V17", "Trojúhelníky", "Upozorňují na najetí na umělou nerovnost (zpomalovací práh).", function (el) {
    rect(el, 6, 60, 88, 20, "#9aa1ab"); [14, 38, 62, 86].forEach(function (x) { el.appendChild(s("path", { d: "M" + (x - 8) + " 58 L" + (x + 8) + " 58 L" + x + " 42 Z", fill: W })); });
  });
  vsign("V18", "Optická psychologická brzda", "Příčné pruhy s klesající roztečí opticky vedou ke snížení rychlosti.", function (el) {
    [8, 26, 41, 53, 63, 71, 78].forEach(function (y) { rect(el, 14, y, 72, 4); });
  });
  vsign("V19", "Prostor pro cyklisty", "Prostor před stop čárou pro cyklisty čekající na signál „Volno“. Je jen pro cyklisty (ne pro motocykly).", function (el) {
    rect(el, 6, 24, 88, 46, "#c8443f", { opacity: .9 }); rect(el, 6, 70, 88, 6); rect(el, 6, 22, 88, 3);
    el.appendChild(bikeIcon(50, 47, 1.2, W));
  });
  vsign("V20", "Piktogramový koridor pro cyklisty", "Vyznačuje prostor a směr jízdy cyklistů a upozorňuje na zvýšený provoz cyklistů. Není to vyhrazený pruh.", function (el) {
    el.appendChild(bikeIcon(64, 36, 0.95, W, 2.6));
    [62, 74].forEach(function (y) { el.appendChild(s("path", { d: "M54 " + (y + 6) + " L64 " + (y - 4) + " L74 " + (y + 6), fill: "none", stroke: W, "stroke-width": 3.4 })); });
  });

  // --- Světelné signály (S)
  function ssign(code, name, meaning, build) {
    L.sign(code, { name: name, meaning: meaning, cat: "S", draw: function (size) {
      return tile(size, code + " " + name, function (el) { build(el); }, { noRoad: true });
    } });
  }
  function headSign(el, specs, states, r) {
    var hd = signalHead(50, 0, specs, r || 11);
    var sc = Math.min(1, 92 / (hd.height + 14));
    hd.g.setAttribute("transform", "translate(50 " + (50 - (hd.height * sc) / 2) + ") scale(" + sc + ")");
    hd.lamps.forEach(function (lp, i) { lp.set(states[i] || "off"); });
    el.appendChild(hd.g);
    return hd;
  }
  var FULL3 = [{ color: "red" }, { color: "yellow" }, { color: "green" }];
  ssign("S1a", "Signál „Stůj!“", "Červené světlo: zastavte před příčnou čárou souvislou, není-li, před světelným signalizačním zařízením.", function (el) { headSign(el, FULL3, ["on"]); });
  ssign("S1b", "Signál „Pozor!“", "Žluté světlo: zastavte před příčnou čárou; jste-li tak blízko, že byste bezpečně nezastavili, pokračujte.", function (el) { headSign(el, FULL3, ["off", "on"]); });
  ssign("S1c", "Signál „Volno“", "Zelené světlo: smíte jet. Při odbočování dejte přednost chodcům na přechodu a cyklistům na přejezdu.", function (el) { headSign(el, FULL3, ["off", "off", "on"]); });
  ssign("S2c", "Směrový signál „Volno“", "Zelená šipka v plném návěstidle: smíte jet jen ve směru šipky.", function (el) {
    headSign(el, [{ color: "red", shape: "arrow" }, { color: "yellow", shape: "arrow" }, { color: "green", shape: "arrow" }], ["off", "off", "on"]);
  });
  ssign("S4a", "Signál žlutého světla ve tvaru chodce", "Bliká vedle zelené šipky: směr vaší jízdy křižuje směr přecházejících chodců.", function (el) {
    headSign(el, [{ color: "yellow", shape: "ped" }], ["blink"], 16);
  });
  ssign("S5", "Doplňková zelená šipka", "Svítí spolu s červenou (nebo žlutou): smíte jet ve směru šipky, ale musíte dát přednost vozidlům a chodcům ve volném směru.", function (el) {
    var hd = signalHead(0, 0, FULL3, 11); hd.lamps[0].set("on");
    var aux = lamp(42, 3 + 16, 9, "green", "arrow"); aux.set("on");
    var g = grp({ transform: "translate(36 " + (50 - hd.height * 0.85 / 2) + ") scale(0.85)" }, hd.g, grp({}, s("rect", { x: 29, y: 4, width: 26, height: 30, rx: 5, fill: "#24272e", stroke: "#f2f2f2", "stroke-width": 1.5 }), aux.g));
    el.appendChild(g);
  });
  ssign("S7", "Přerušované žluté světlo", "Bliká žlutě: nejde o křižovatku řízenou světelnými signály – zvýšená opatrnost, platí značky a obecná pravidla.", function (el) {
    headSign(el, [{ color: "yellow" }], ["blink"], 16);
  });
  ssign("S8a", "Zakázaný vjezd vozidel do jízdního pruhu", "Červený kříž nad pruhem: tento pruh nesmíte užít.", function (el) { headSign(el, [{ color: "red", shape: "x" }], ["on"], 18); });
  ssign("S8b", "Volný vjezd vozidel do jízdního pruhu", "Zelená šipka dolů nad pruhem: pruh smíte užít.", function (el) { headSign(el, [{ color: "green", shape: "down" }], ["on"], 18); });
  ssign("S9a", "Signál pro chodce „Stůj!“", "Chodec nesmí vstupovat na vozovku.", function (el) { headSign(el, [{ color: "red", shape: "ped" }, { color: "green", shape: "ped" }], ["on"], 14); });
  ssign("S9b", "Signál pro chodce „Volno“", "Chodec smí přecházet; rozsvítí-li se „Stůj!“, přechod rychle dokončí.", function (el) { headSign(el, [{ color: "red", shape: "ped" }, { color: "green", shape: "ped" }], ["off", "on"], 14); });
  function warnBoard(el, mode) {
    el.appendChild(s("rect", { x: 10, y: 22, width: 80, height: mode === "s13" ? 40 : 66, rx: 9, fill: "#16181d", stroke: "#f2f2f2", "stroke-width": 2 }));
    var a = lamp(31, 42, 11, "red"), b = lamp(69, 42, 11, "red");
    el.appendChild(a.g); el.appendChild(b.g);
    if (mode !== "s13") { var w = lamp(50, 70, 9, "white"); el.appendChild(w.g); return { a: a, b: b, w: w }; }
    return { a: a, b: b };
  }
  ssign("S13", "Signál dvou vedle sebe umístěných střídavě přerušovaných červených světel", "Povinnost zastavit vozidlo před světelným signalizačním zařízením (např. u výjezdu hasičů, u sklopného mostu).", function (el) {
    var bd = warnBoard(el, "s13"); bd.a.set("blink"); bd.b.set("blink-alt");
  });
  ssign("S14a", "Dvě červená střídavě přerušovaná světla přejezdového zabezpečovacího zařízení", "Výstraha na železničním přejezdu: na přejezd nesmíte vjet, zastavte před výstražníkem.", function (el) {
    var bd = warnBoard(el); bd.a.set("blink"); bd.b.set("blink-alt");
  });
  ssign("S14b", "Přerušované bílé světlo přejezdového zabezpečovacího zařízení", "Zařízení je v činnosti a výstrahu nedává: smíte jet, 50 m před přejezdem a na něm nejvýše 50 km/h.", function (el) {
    var bd = warnBoard(el); bd.w.set("blink");
  });

  // --- Dopravní zařízení (Z)
  function zsign(code, name, meaning, build) {
    L.sign(code, { name: name, meaning: meaning, cat: "Z", draw: function (size) { return tile(size, code + " " + name, build, { noRoad: true }); } });
  }
  function stripes(el, x, y, w, hh, slope, colA, colB, step) { // šikmé pruhy v obdélníku
    var cp = uid("zs");
    el.appendChild(s("defs", null, s("clipPath", { id: cp }, s("rect", { x: x, y: y, width: w, height: hh, rx: 3 }))));
    var gg = grp({ "clip-path": "url(#" + cp + ")" });
    gg.appendChild(s("rect", { x: x, y: y, width: w, height: hh, fill: colA }));
    step = step || 14;
    for (var i = -12; i < 20; i++) {
      var x0 = x + i * step;
      gg.appendChild(s("path", { d: slope > 0
        ? "M" + x0 + " " + (y + hh) + " L" + (x0 + hh) + " " + y + " L" + (x0 + hh + step / 2) + " " + y + " L" + (x0 + step / 2) + " " + (y + hh) + " Z"
        : "M" + x0 + " " + y + " L" + (x0 + hh) + " " + (y + hh) + " L" + (x0 + hh + step / 2) + " " + (y + hh) + " L" + (x0 + step / 2) + " " + y + " Z", fill: colB }));
    }
    el.appendChild(gg);
    el.appendChild(s("rect", { x: x, y: y, width: w, height: hh, rx: 3, fill: "none", stroke: "#1b2230", "stroke-width": 1.2 }));
  }
  zsign("Z1", "Dopravní kužel", "Řada kuželů plní funkci podélné čáry souvislé (nebo vodicí čáry); mohou vymezit i zákaz vjezdu.", function (el) {
    el.appendChild(s("rect", { x: 22, y: 82, width: 56, height: 9, rx: 3, fill: "#2a2e35" }));
    el.appendChild(s("path", { d: "M44 12 L56 12 L72 84 L28 84 Z", fill: "#ef5a1f" }));
    el.appendChild(s("path", { d: "M40.5 30 L59.5 30 L62.5 44 L37.5 44 Z M35 56 L65 56 L67.6 68 L32.4 68 Z", fill: "#f4f4f0" }));
  });
  zsign("Z2", "Zábrana pro označení uzavírky", "Označuje úplnou uzavírku nebo ohrazuje pracovní místo – dál nejeďte.", function (el) {
    el.appendChild(s("rect", { x: 18, y: 52, width: 5, height: 40, fill: "#6c7380" })); el.appendChild(s("rect", { x: 77, y: 52, width: 5, height: 40, fill: "#6c7380" }));
    stripes(el, 6, 34, 88, 22, 1, "#f4f4f0", RED, 16);
    var l1 = lamp(18, 24, 6, "red"), l2 = lamp(82, 24, 6, "red"); l1.set("on"); l2.set("on"); el.appendChild(l1.g); el.appendChild(l2.g);
  });
  function chevron(x, y, k, dir, col) {
    var d = dir === "right" ? "M-6 -14 L8 0 L-6 14 L-12 14 L2 0 L-12 -14 Z" : "M6 -14 L-8 0 L6 14 L12 14 L-2 0 L12 -14 Z";
    return s("path", { d: d, fill: col || RED, transform: "translate(" + x + " " + y + ") scale(" + k + ")" });
  }
  zsign("Z3", "Vodicí tabule", "Označuje nebezpečnou zatáčku (je třeba výrazně snížit rychlost) a usměrňuje provoz ve směru šipek.", function (el) {
    el.appendChild(s("rect", { x: 6, y: 30, width: 88, height: 40, rx: 4, fill: "#f4f4f0", stroke: "#1b2230", "stroke-width": 1.2 }));
    [26, 50, 74].forEach(function (x) { el.appendChild(chevron(x, 50, 1.15, "left")); });
  });
  function board(el, build) {
    el.appendChild(s("rect", { x: 46, y: 80, width: 8, height: 16, fill: "#6c7380" }));
    build();
  }
  zsign("Z4a", "Směrovací deska se šikmými pruhy se sklonem vlevo", "Usměrňuje provoz ve směru sklonu pruhů – objíždí se vlevo.", function (el) { board(el, function () { stripes(el, 34, 6, 32, 76, 1, "#f4f4f0", RED, 13); }); });
  zsign("Z4b", "Směrovací deska se šikmými pruhy se sklonem vpravo", "Usměrňuje provoz ve směru sklonu pruhů – objíždí se vpravo.", function (el) { board(el, function () { stripes(el, 34, 6, 32, 76, -1, "#f4f4f0", RED, 13); }); });
  zsign("Z4c", "Směrovací deska středová", "Usměrňuje provoz po obou stranách desky.", function (el) {
    board(el, function () {
      var cp = uid("z4c");
      el.appendChild(s("defs", null, s("clipPath", { id: cp }, s("rect", { x: 30, y: 6, width: 40, height: 76, rx: 3 }))));
      var gg = grp({ "clip-path": "url(#" + cp + ")" }, s("rect", { x: 30, y: 6, width: 40, height: 76, fill: "#f4f4f0" }));
      for (var i = -2; i < 8; i++) { var y = 6 + i * 13; gg.appendChild(s("path", { d: "M30 " + (y + 20) + " L50 " + y + " L70 " + (y + 20) + " L70 " + (y + 27) + " L50 " + (y + 7) + " L30 " + (y + 27) + " Z", fill: RED })); }
      el.appendChild(gg); el.appendChild(s("rect", { x: 30, y: 6, width: 40, height: 76, rx: 3, fill: "none", stroke: "#1b2230", "stroke-width": 1.2 }));
    });
  });
  zsign("Z4d", "Směrovací deska se šipkou doleva", "Usměrňuje provoz ve směru šipky; několik desek za sebou vyznačuje nebezpečnou zatáčku.", function (el) {
    board(el, function () { el.appendChild(s("rect", { x: 28, y: 14, width: 44, height: 62, rx: 4, fill: "#f4f4f0", stroke: "#1b2230", "stroke-width": 1.2 })); el.appendChild(chevron(50, 45, 1.6, "left")); });
  });
  zsign("Z4e", "Směrovací deska se šipkou doprava", "Usměrňuje provoz ve směru šipky; několik desek za sebou vyznačuje nebezpečnou zatáčku.", function (el) {
    board(el, function () { el.appendChild(s("rect", { x: 28, y: 14, width: 44, height: 62, rx: 4, fill: "#f4f4f0", stroke: "#1b2230", "stroke-width": 1.2 })); el.appendChild(chevron(50, 45, 1.6, "right")); });
  });
  zsign("Z9", "Žluté a černé pruhy", "Označují trvalou překážku (např. pilíř, okraj podjezdu).", function (el) { stripes(el, 10, 26, 80, 48, 1, "#f2c200", "#1b2230", 18); });
  function post(el, x, color, refl, side) {
    var body = { white: "#f7f7f5", red: "#d9262c", blue: "#1f6fc0" }[color];
    el.appendChild(s("path", { d: "M" + (x - 8) + " 96 L" + (x - 8) + " 12 L" + (x + 8) + " 6 L" + (x + 8) + " 96 Z", fill: body, stroke: "#1b2230", "stroke-width": 1.4, "stroke-linejoin": "round", transform: side === "right" ? "translate(" + (2 * x) + " 0) scale(-1 1)" : null }));
    el.appendChild(s("path", { d: "M" + (x - 8) + " 30 L" + (x + 8) + " 26 L" + (x + 8) + " 42 L" + (x - 8) + " 46 Z", fill: "#1b2230", transform: side === "right" ? "translate(" + (2 * x) + " 0) scale(-1 1)" : null }));
    if (side === "left") el.appendChild(s("rect", { x: x - 2.5, y: 29.5, width: 5, height: 12, fill: refl }));
    else { el.appendChild(s("rect", { x: x - 5, y: 30, width: 10, height: 4.2, fill: refl })); el.appendChild(s("rect", { x: x - 5, y: 36.5, width: 10, height: 4.2, fill: refl })); }
  }
  function postPair(code, color, name, meaning, refl) {
    zsign(code[0], name + " levý", meaning, function (el) { post(el, 50, color, refl[0], "left"); });
    zsign(code[1], name + " pravý", meaning, function (el) { post(el, 50, color, refl[1], "right"); });
  }
  postPair(["Z11a", "Z11b"], "white", "Směrový sloupek bílý", "Označuje okraj pozemní komunikace (levý a pravý okraj).", ["#e9edf5", "#ff9a1f"]);
  postPair(["Z11c", "Z11d"], "red", "Směrový sloupek červený", "Vymezuje vyústění účelové komunikace (např. polní cesty) na jinou pozemní komunikaci. Kdo z ní vyjíždí, dává přednost všem.", ["#ff6b6b", "#ff6b6b"]);
  postPair(["Z11e", "Z11f"], "blue", "Směrový sloupek modrý", "Označuje úsek se zvýšeným nebezpečím námrazy.", ["#7fd0ff", "#7fd0ff"]);
  zsign("Z11g", "Směrový sloupek červený kulatý", "Náhrada červených sloupků u vyústění účelové komunikace.", function (el) {
    el.appendChild(s("rect", { x: 41, y: 8, width: 18, height: 86, rx: 9, fill: "#c81e24" }));
    el.appendChild(s("rect", { x: 41, y: 8, width: 7, height: 86, rx: 3.5, fill: "#ef4b50", opacity: .7 }));
    el.appendChild(s("ellipse", { cx: 50, cy: 10, rx: 9, ry: 3.5, fill: "#e8383e" }));
    [30, 40].forEach(function (y) { el.appendChild(s("rect", { x: 41, y: y, width: 18, height: 2.4, fill: "#8e1418" })); });
  });
  zsign("Z12", "Krátký příčný práh", "Zpomalovací práh – umělá nerovnost, zpravidla označená žlutými a černými pruhy.", function (el) {
    var cp = uid("z12");
    el.appendChild(s("defs", null, s("clipPath", { id: cp }, s("path", { d: "M10 84 Q10 68 28 58 Q50 50 72 58 Q90 68 90 84 Z" }))));
    var gg = grp({ "clip-path": "url(#" + cp + ")" }, s("rect", { x: 6, y: 46, width: 88, height: 42, fill: "#f2c200" }));
    for (var i = -2; i < 10; i++) gg.appendChild(s("path", { d: "M" + (i * 14) + " 90 L" + (i * 14 + 18) + " 46 L" + (i * 14 + 29) + " 46 L" + (i * 14 + 11) + " 90 Z", fill: "#1b2230" }));
    el.appendChild(gg);
    el.appendChild(s("path", { d: "M10 84 Q10 68 28 58 Q50 50 72 58 Q90 68 90 84", fill: "none", stroke: "#1b2230", "stroke-width": 2.6, "stroke-linejoin": "round" }));
  });

  /* =====================================================================
   * Widget: traffic-light – semafor, fáze, doplňková šipka, přerušovaná žlutá
   * ===================================================================== */
  var TL_PHASES = [
    { id: "red", label: "Červená", code: "S 1a" },
    { id: "redyellow", label: "Červená + žlutá" },
    { id: "green", label: "Zelená", code: "S 1c" },
    { id: "yellow", label: "Žlutá", code: "S 1b" },
    { id: "flash", label: "Přerušovaná žlutá", code: "S 7" },
    { id: "aux", label: "Červená + doplňková šipka", code: "S 5" },
    { id: "dir", label: "Zelená šipka + žlutý chodec", code: "S 2c + S 4a" }
  ];
  var TL_MAN = [{ id: "straight", label: "Rovně" }, { id: "right", label: "Vpravo" }, { id: "left", label: "Vlevo" }, { id: "uturn", label: "Otočit se" }];
  var TL_SIGN = [{ id: "none", label: "žádná" }, { id: "main", label: "Hlavní pozemní komunikace" }, { id: "yield", label: "Dej přednost v jízdě!" }, { id: "stop", label: "Stůj, dej přednost v jízdě!" }];
  var NO_UTURN = { kind: "stop", title: "Otáčet se tu nesmíte", text: "Na křižovatce, kde je provoz <b>řízen světelnými signály</b> (nebo policistou), je otáčení zakázáno – bez ohledu na barvu.", law: "§ 24 zákona 361/2000 Sb.", show: {} };

  /** Jediný zdroj pravdy pro výklad semaforu. */
  function tlVerdict(p, m, sign, close) {
    var signNote = sign !== "none" && p !== "flash"
      ? "<br><span class='sg-note'>Značka „" + TL_SIGN.filter(function (x) { return x.id === sign; })[0].label + "“ teď neplatí: světelné signály jsou nadřazeny svislým značkám upravujícím přednost. Začne platit, když semafor zhasne nebo bliká žlutě.</span>" : "";
    var v;
    if (m === "uturn" && p !== "flash") return NO_UTURN;
    switch (p) {
      case "red":
        v = { kind: "stop", title: "Stůj!", text: "Zastavte před <b>příčnou čárou souvislou</b> (stop čárou); není-li vyznačena, před semaforem.", law: "§ 70 odst. 2 písm. a) zákona 361/2000 Sb.", show: {} };
        break;
      case "redyellow":
        v = { kind: "ready", title: "Pozor! – připravte se k jízdě", text: "Červená se žlutou současně znamená <b>připravit se k jízdě</b>. Ještě nejeďte – vyjet smíte až na zelenou.", law: "§ 70 odst. 2 písm. b) zákona 361/2000 Sb.", show: {} };
        break;
      case "green":
        if (m === "straight") v = { kind: "go", title: "Volno – jeďte", text: "Smíte projet rovně. I na zelenou sledujte, co se děje v křižovatce (např. odbočující v protisměru).", law: "§ 70 odst. 2 písm. c) zákona 361/2000 Sb.", show: { oncoming: true } };
        else if (m === "right") v = { kind: "yield", title: "Smíte odbočit – ale dejte přednost chodcům", text: "Zelená (plné světlo) dovoluje i odbočení. Chodci přecházející po přechodu <b>ve volném směru</b> a cyklisté na přejezdu ale mají přednost – oni nemusí dávat přednost vám.", law: "§ 70 odst. 2 písm. c) zákona 361/2000 Sb.", show: { ped: "e" } };
        else v = { kind: "yield", title: "Smíte odbočit – dejte přednost protijedoucím i chodcům", text: "Při odbočování vlevo dáváte přednost <b>protijedoucím vozidlům</b> (zelená vám přednost nedává) a také chodcům na přechodu a cyklistům na přejezdu, přes které odbočujete.", law: "§ 21 a § 70 odst. 2 písm. c) zákona 361/2000 Sb.", show: { ped: "w", oncoming: true } };
        break;
      case "yellow":
        v = close
          ? { kind: "go", title: "Smíte dokončit průjezd", text: "Žlutá znamená zastavit před stop čárou – ale jste-li v okamžiku rozsvícení <b>tak blízko, že byste nemohli bezpečně zastavit</b>, pokračujete.", law: "§ 70 odst. 2 písm. d) zákona 361/2000 Sb.", show: {} }
          : { kind: "stop", title: "Pozor! – zastavte", text: "Žlutá (samotná) znamená <b>zastavit před stop čárou</b>, pokud to ještě bezpečně jde. Nejde o „poslední šanci projet“.", law: "§ 70 odst. 2 písm. d) zákona 361/2000 Sb.", show: {} };
        break;
      case "flash":
        v = flashVerdict(m, sign);
        break;
      case "aux":
        if (m === "right") v = { kind: "yield", title: "Smíte odbočit vpravo – s dáním přednosti", text: "Doplňková zelená šipka spolu s červenou dovoluje jet jen ve směru šipky. Musíte ale <b>dát přednost vozidlům (i jezdcům na zvířatech) a chodcům, kteří jedou či jdou ve volném směru</b>, a nesmíte je ohrozit ani omezit. Šipka vám přednost nedává.", law: "§ 70 odst. 2 písm. g) zákona 361/2000 Sb.", show: { fromLeft: true } };
        else v = { kind: "stop", title: "Stůj!", text: "Doplňková šipka platí jen pro směr, kterým ukazuje (zde vpravo). Pro jízdu " + (m === "left" ? "vlevo" : "rovně") + " svítí červená – zastavte před stop čárou.", law: "§ 70 odst. 2 písm. a) a g) zákona 361/2000 Sb.", show: {} };
        break;
      case "dir":
        if (m === "right") v = { kind: "yield", title: "Smíte odbočit vpravo – pozor na chodce", text: "Zelená šipka (směrový signál) dovoluje jet jen ve směru šipky. Blikající <b>žlutý chodec</b> upozorňuje, že váš směr křižuje směr přecházejících chodců – musíte jim dát přednost.", law: "§ 70 odst. 2 písm. e) a f) zákona 361/2000 Sb.", show: { ped: "e" } };
        else v = { kind: "info", title: "Tento semafor platí jen pro odbočení vpravo", text: "Návěstidlo se šipkami řídí jen směr, kterým šipky ukazují. Pro jízdu " + (m === "left" ? "vlevo" : "rovně") + " sledujte signál pro svůj jízdní pruh nebo směr.", law: "§ 70 odst. 2 písm. e) zákona 361/2000 Sb.", show: {} };
        break;
    }
    v = Object.assign({}, v);
    v.text += signNote;
    return v;
  }
  function flashVerdict(m, sign) {
    var base = "Přerušovaně svítící žlutá znamená, že <b>nejde o křižovatku řízenou světelnými signály</b>. Jeďte se zvýšenou opatrností; přednost se řídí značkami, a nejsou-li, pravidlem pravé ruky. ";
    var law = "§ 70 odst. 2 písm. d) a § 71 zákona 361/2000 Sb.";
    if (m === "uturn") return { kind: "yield", title: "Otočit se lze – opatrně", text: base + "Nejde o řízenou křižovatku, takže zákaz otáčení „na semaforu“ neplatí. Nesmíte ale nikoho ohrozit a dáváte přednost ostatním.", law: law, show: { oncoming: true } };
    if (sign === "main") {
      if (m === "left") return { kind: "yield", title: "Jedete po hlavní – vlevo dejte přednost protijedoucím", text: base + "Vozidla z vedlejších silnic vám dávají přednost. Při odbočování vlevo ale dáváte přednost protijedoucím – <b>ledaže hlavní silnice sama pokračuje vlevo</b> (tvar na dodatkové tabulce): pak jedete po hlavní a protijedoucí z vedlejší dává přednost vám.", law: law, show: { oncoming: true } };
      return { kind: "go", title: "Jedete po hlavní pozemní komunikaci", text: base + "Značka „Hlavní pozemní komunikace“ platí: vozidla z vedlejších silnic vám musí dát přednost.", law: law, show: {} };
    }
    if (sign === "yield" || sign === "stop") return { kind: "yield", title: sign === "stop" ? "Zastavte a dejte přednost" : "Dejte přednost v jízdě", text: base + (sign === "stop" ? "Značka „Stůj, dej přednost v jízdě!“ platí – <b>vždy zastavte</b> (u čáry STOP, jinak tam, odkud máte rozhled) a " : "Značka „Dej přednost v jízdě!“ platí – ") + "dejte přednost vozidlům na hlavní silnici" + (m === "left" ? " a také protijedoucím." : "."), law: law, show: { fromRight: true, oncoming: m === "left" } };
    return { kind: "yield", title: "Platí pravidlo pravé ruky", text: base + "Bez značek dáváte přednost vozidlům přijíždějícím zprava" + (m === "left" ? " a při odbočování vlevo také protijedoucím." : "."), law: law, show: { fromRight: true, oncoming: m === "left" } };
  }

  function smallPrioritySign(kind) {
    var g = grp({ class: "tl-psign" });
    if (kind === "main") {
      g.appendChild(s("rect", { x: -13, y: -13, width: 26, height: 26, fill: "#fff", stroke: "#1b2230", "stroke-width": 1.2, transform: "rotate(45)" }));
      g.appendChild(s("rect", { x: -8.5, y: -8.5, width: 17, height: 17, fill: "#f2c200", transform: "rotate(45)" }));
    } else if (kind === "yield") {
      g.appendChild(s("path", { d: "M-17 -12 L17 -12 L0 17 Z", fill: "#fff", stroke: RED, "stroke-width": 4.5, "stroke-linejoin": "round" }));
    } else if (kind === "stop") {
      var pts = []; for (var i = 0; i < 8; i++) { var a = Math.PI / 8 + i * Math.PI / 4; pts.push((Math.cos(a) * 16).toFixed(1) + "," + (Math.sin(a) * 16).toFixed(1)); }
      g.appendChild(s("polygon", { points: pts.join(" "), fill: RED, stroke: "#fff", "stroke-width": 1.6 }));
      g.appendChild(s("text", { x: 0, y: 3.6, "text-anchor": "middle", "font-size": 9, "font-weight": 800, fill: "#fff", "font-family": "system-ui, sans-serif", text: "STOP" }));
    }
    return g;
  }

  function routeLayer(svgEl) {
    var id = uid("tlm");
    var defs = s("defs");
    ["go", "yield", "ready", "stop", "info"].forEach(function (k) {
      defs.appendChild(s("marker", { id: id + k, viewBox: "0 0 10 10", refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: "auto-start-reverse" },
        s("path", { d: "M0 0 L10 5 L0 10 z", class: "sg-mk " + k })));
    });
    svgEl.appendChild(defs);
    return id;
  }

  L.widget("traffic-light", {
    title: "Semafor: smím jet?",
    mount: function (el, ctx, opts) {
      opts = opts || {};
      var st = { p: opts.phase || "red", m: "straight", sign: "none", close: false };
      var G = root.Gfx;

      // --- Návěstidlo
      var head = svgRoot("0 0 150 290", "Světelné signalizační zařízení", "tl-headsvg");
      var signSlot = grp({ transform: "translate(52 26)" });
      head.appendChild(s("rect", { x: 49, y: 0, width: 6, height: 290, fill: "#7a818c" }));
      head.appendChild(signSlot);
      var fullHead = signalHead(52, 64, [{ color: "red" }, { color: "yellow" }, { color: "green" }], 22);
      var dirHead = signalHead(52, 64, [{ color: "red", shape: "arrow" }, { color: "yellow", shape: "arrow" }, { color: "green", shape: "arrow" }], 22);
      head.appendChild(fullHead.g); head.appendChild(dirHead.g);
      var auxLamp = lamp(0, 0, 14, "green", "arrow");
      var auxBox = grp({ transform: "translate(112 " + (64 + 3 + 27) + ")" },
        s("rect", { x: -20, y: -21, width: 40, height: 42, rx: 7, fill: "#24272e", stroke: "#f2f2f2", "stroke-width": 2 }), auxLamp.g);
      var pedLamp = lamp(0, 0, 14, "yellow", "ped");
      var pedBox = grp({ transform: "translate(112 " + (64 + 3 + 27 + 108) + ")" },
        s("rect", { x: -20, y: -21, width: 40, height: 42, rx: 7, fill: "#24272e", stroke: "#f2f2f2", "stroke-width": 2 }), pedLamp.g);
      head.appendChild(auxBox); head.appendChild(pedBox);
      var flashLbl = s("text", { x: 52, y: 252, "text-anchor": "middle", class: "tl-flash-label", text: "" });
      head.appendChild(flashLbl);

      // --- Scéna shora
      var scene = G.svg(400, 400, { label: "Křižovatka shora – vaše auto přijíždí zdola" });
      scene.classList.add("tl-scene");
      scene.appendChild(G.crossroad({ size: 400, road: 100, crossings: { n: true, e: true, w: true }, stop: { s: true } }));
      var mid = routeLayer(scene);
      var routeP = s("path", { class: "tl-route", fill: "none" });
      scene.appendChild(routeP);
      var pedE = G.pedestrian({ x: 270, y: 240, angle: 0, scale: 1.8 }), pedW = G.pedestrian({ x: 130, y: 160, angle: 180, scale: 1.8, color: G.COLORS.teal });
      var oncoming = G.car({ x: 175, y: 92, angle: 180, color: G.COLORS.blue });
      var fromLeft = G.car({ x: 52, y: 225, angle: 90, color: G.COLORS.green });
      var fromRight = G.car({ x: 348, y: 175, angle: -90, color: G.COLORS.purple });
      [pedE, pedW, oncoming, fromLeft, fromRight].forEach(function (x) { scene.appendChild(x); });
      var me = G.car({ x: 225, y: 300, color: G.COLORS.me, label: "Vy" });
      scene.appendChild(me);
      var stopX = grp({ class: "tl-stopx" }, s("circle", { cx: 225, cy: 247, r: 11 }), s("path", { d: "M219 241 L231 253 M231 241 L219 253" }));
      scene.appendChild(stopX);
      var routes = {
        straight: "M225 262 L225 18",
        right: "M225 262 Q225 225 262 225 L392 225",
        left: "M225 262 C225 200 210 175 160 175 L8 175",
        uturn: "M225 262 L225 205 C225 160 175 160 175 205 L175 392"
      };

      var vb = verdictBox();
      var closeChip = h("button", { type: "button", class: "w-chip tl-close", "aria-pressed": "false", text: "Jsem tak blízko, že bych bezpečně nezastavil",
        onclick: function () { st.close = !st.close; closeChip.setAttribute("aria-pressed", String(st.close)); stopCycle(); render(); } });
      var phaseCtl = chipGroup("Signál", TL_PHASES.map(function (x) { return { id: x.id, label: x.label, title: x.code }; }), st.p, function (v) { st.p = v; stopCycle(); render(); });
      var manCtl = chipGroup("Chci jet", TL_MAN, st.m, function (v) { st.m = v; render(); });
      var signCtl = chipGroup("Značka u semaforu", TL_SIGN, st.sign, function (v) { st.sign = v; render(); });
      var playBtn = h("button", { type: "button", class: "btn small tl-play", text: "▶ Přehrát cyklus", onclick: function () { timer ? stopCycle() : startCycle(); } });

      var CYCLE = [["red", 2600], ["redyellow", 1300], ["green", 2600], ["yellow", 1400]];
      var timer = null, ci = 0;
      function startCycle() {
        ci = 0; playBtn.textContent = "■ Zastavit"; st.close = false; closeChip.setAttribute("aria-pressed", "false");
        (function step() {
          if (!el.isConnected && timer) { stopCycle(); return; }
          st.p = CYCLE[ci][0]; phaseCtl.set(st.p); render();
          timer = setTimeout(function () { ci = (ci + 1) % CYCLE.length; step(); }, CYCLE[ci][1]);
        })();
      }
      function stopCycle() { if (timer) clearTimeout(timer); timer = null; playBtn.textContent = "▶ Přehrát cyklus"; }

      function render() {
        var p = st.p, dir = p === "dir";
        fullHead.g.style.display = dir ? "none" : "";
        dirHead.g.style.display = dir ? "" : "none";
        var hd = dir ? dirHead : fullHead;
        var ls = { red: ["on", "off", "off"], redyellow: ["on", "on", "off"], green: ["off", "off", "on"], yellow: ["off", "on", "off"], flash: ["off", "blink", "off"], aux: ["on", "off", "off"], dir: ["off", "off", "on"] }[p];
        hd.lamps.forEach(function (lp, i) { lp.set(ls[i]); });
        auxBox.style.display = p === "aux" ? "" : "none"; auxLamp.set(p === "aux" ? "on" : "off");
        pedBox.style.display = p === "dir" ? "" : "none"; pedLamp.set(p === "dir" ? "blink" : "off");
        flashLbl.textContent = p === "flash" ? "bliká" : p === "dir" ? "chodec bliká" : "";
        flashLbl.setAttribute("x", p === "dir" ? 95 : 52);
        L.clear(signSlot); if (st.sign !== "none") signSlot.appendChild(smallPrioritySign(st.sign));
        signSlot.setAttribute("opacity", st.sign !== "none" && p !== "flash" ? .45 : 1);
        closeChip.hidden = p !== "yellow";

        var v = tlVerdict(p, st.m, st.sign, st.close);
        vb.set(v);
        var sh = v.show || {};
        pedE.style.display = sh.ped === "e" ? "" : "none";
        pedW.style.display = sh.ped === "w" ? "" : "none";
        oncoming.style.display = sh.oncoming ? "" : "none";
        fromLeft.style.display = sh.fromLeft ? "" : "none";
        fromRight.style.display = sh.fromRight ? "" : "none";
        var k = v.kind;
        var routeD = (p === "dir" && st.m !== "right") ? "" : routes[st.m];
        routeP.setAttribute("d", routeD || routes[st.m]);
        routeP.style.display = routeD ? "" : "none";
        routeP.setAttribute("class", "tl-route " + k);
        routeP.setAttribute("marker-end", "url(#" + mid + k + ")");
        stopX.style.display = k === "stop" || k === "ready" ? "" : "none";
        stopX.setAttribute("class", "tl-stopx " + k);
        me.setAttribute("transform", "translate(225 " + (k === "stop" || k === "ready" ? 283 : 300) + ")");
      }

      el.appendChild(h("div", { class: "sg-split tl-split" },
        h("div", { class: "w-stage tl-headstage" }, head),
        h("div", { class: "w-stage tl-scenestage" }, scene)));
      el.appendChild(h("div", { class: "sg-controls" }, phaseCtl.el, h("div", { class: "w-row" }, playBtn, closeChip), manCtl.el, signCtl.el));
      el.appendChild(vb.el);
      el.appendChild(h("p", { class: "w-note", text: "Šipka trasy: zelená = smíte jet, oranžová = smíte jet, ale s dáním přednosti / připravit se, červená = stůj." }));
      render();
    }
  });

  /* =====================================================================
   * Widget: railway-crossing – výstražník, závory, rychlost 30/50, místo zastavení
   * ===================================================================== */
  var RX_LAW28 = "§ 28 zákona 361/2000 Sb.", RX_LAW29 = "§ 29 odst. 1 zákona 361/2000 Sb.";
  var RX_STATES = [
    { id: "white", label: "Bliká bílé světlo", dev: "full", red: false, white: true, barrier: "up",
      v: { kind: "go", title: "Smíte přejet – nejvýše 50 km/h", text: "Přerušované bílé světlo znamená, že zabezpečovací zařízení je v činnosti a výstrahu nedává. <b>50 m před přejezdem a na něm</b> smíte jet nejvýše 50 km/h. Přejíždějte plynule, dobu přejíždění zbytečně neprodlužujte.", law: RX_LAW28 + " odst. 3" },
      speed: 50, stop: null },
    { id: "dark", label: "Výstražník nesvítí", dev: "full", red: false, white: false, barrier: "up",
      v: { kind: "yield", title: "Smíte přejet opatrně – nejvýše 30 km/h", text: "Nesvítí-li bílé světlo, platí nejvýše <b>30 km/h</b> 50 m před přejezdem i na něm. Přesvědčte se, že můžete přejet bezpečně – zařízení může mít poruchu. Vidíte-li či slyšíte vlak, nevjíždějte.", law: RX_LAW28 + " odst. 1 a 3" },
      speed: 30, stop: null },
    { id: "red", label: "Blikají červená světla", dev: "full", red: true, bell: true, barrier: "up",
      v: { kind: "stop", title: "Nesmíte vjet – zastavte před výstražníkem", text: "Dvě červená střídavě přerušovaná světla (a zvonek) = výstraha. Na přejezd <b>nesmíte vjet</b>, i když jsou závory ještě nahoře. Zastavte před výstražníkem.", law: RX_LAW29 + " písm. a) a b)" },
      stop: "dev" },
    { id: "lowering", label: "Závory se sklápějí", dev: "full", red: true, bell: true, barrier: "lowering",
      v: { kind: "stop", title: "Nesmíte vjet", text: "Sklápějí-li se závory, nesmíte vjet – ani „rychle podjet“. Zastavte před závorou.", law: RX_LAW29 + " písm. c)" },
      stop: "dev" },
    { id: "down", label: "Závory dole, jede vlak", dev: "full", red: true, bell: true, barrier: "down", train: true,
      v: { kind: "stop", title: "Stůj – projíždí vlak", text: "Závory jsou sklopené a dává se výstraha. Čekejte před závorou. Za snížené viditelnosti nesmíte svítit potkávacími světly, pokud byste oslnili řidiče v protisměru.", law: RX_LAW29 + " písm. a) až d)" },
      stop: "dev" },
    { id: "raising", label: "Závory se zvedají, červená ještě bliká", dev: "full", red: true, barrier: "raising",
      v: { kind: "stop", title: "Ještě nesmíte vjet", text: "Častý chyták: závory už jdou nahoru, ale <b>červená stále bliká</b>. Na přejezd nesmíte vjet, dokud se závory zvedají a dokud se dává výstraha červenými světly.", law: RX_LAW29 + " písm. a) a c)" },
      stop: "dev" },
    { id: "passed", label: "Vlak projel, červená bliká (bez závor)", dev: "lights", red: true, barrier: "none",
      v: { kind: "stop", title: "Nesmíte vjet", text: "Vlak sice projel, ale výstraha trvá – může jet další vlak (i z opačného směru). Vjet smíte až po skončení výstrahy.", law: RX_LAW29 + " písm. a)" },
      stop: "dev" },
    { id: "queue", label: "Za přejezdem stojí kolona", dev: "full", white: true, barrier: "up", queue: true,
      v: { kind: "stop", title: "Nevjíždějte, dokud za přejezdem není místo", text: "I když bliká bílé světlo, nesmíte vjet, pokud situace za přejezdem nedovoluje přejet ho celý a bezpečně – nesmíte na přejezdu zůstat stát. Před přejezdem se řaďte za sebou v pořadí, v jakém jste přijeli.", law: RX_LAW29 + " písm. f) a " + RX_LAW28 + " odst. 2" },
      stop: "dev" },
    { id: "cross", label: "Jen výstražný kříž", dev: "cross", barrier: "none",
      v: { kind: "yield", title: "Přejezd bez zařízení – nejvýše 30 km/h", text: "Přejezd je označen jen výstražným křížem. Počínejte si zvlášť opatrně a přesvědčte se, že nejede vlak. Musíte-li zastavit (blíží se vlak), zastavíte <b>před výstražným křížem</b>.", law: RX_LAW28 + " odst. 1 a 3" },
      speed: 30, stop: "cross" },
    { id: "stopsign", label: "Kříž + značka Stůj", dev: "stop", barrier: "none",
      v: { kind: "yield", title: "Vždy zastavte – tam, odkud vidíte na trať", text: "Se značkou „Stůj, dej přednost v jízdě!“ musíte zastavit vždy – i když vlak právě projel nebo je přejezd jednokolejný. Zastavte <b>na místě, odkud máte náležitý rozhled na trať</b> (ne „5 m před přejezdem“). Pak přejeďte nejvýše 30 km/h.", law: RX_LAW28 + " odst. 5" },
      speed: 30, stop: "view" }
  ];

  function crossSymbol(x, y, k) { // výstražný kříž (jednokolejný)
    var g = grp({ transform: "translate(" + x + " " + y + ") scale(" + (k || 1) + ")" });
    [-35, 35].forEach(function (a) {
      g.appendChild(s("rect", { x: -26, y: -5, width: 52, height: 10, fill: "#fff", stroke: RED, "stroke-width": 2.6, transform: "rotate(" + a + ")" }));
    });
    g.appendChild(s("rect", { x: -26, y: -2.4, width: 52, height: 4.8, fill: "#fff", transform: "rotate(-35)" }));
    return g;
  }

  L.widget("railway-crossing", {
    title: "Železniční přejezd: smím vjet?",
    mount: function (el, ctx, opts) {
      var st = (opts && opts.state) || "white";
      var G = root.Gfx;

      // --- Čelní pohled
      var fv = svgRoot("0 0 280 250", "Železniční přejezd – pohled řidiče", "rx-front");
      fv.appendChild(s("rect", { x: 0, y: 0, width: 280, height: 250, fill: "transparent" }));
      fv.appendChild(s("rect", { x: 0, y: 196, width: 280, height: 54, class: "g-grass" }));
      fv.appendChild(s("rect", { x: 0, y: 194, width: 280, height: 10, fill: "#8a8f98" }));
      fv.appendChild(s("line", { x1: 0, y1: 196, x2: 280, y2: 196, class: "g-rails", stroke: "#5c626c", "stroke-width": 2.5 }));
      fv.appendChild(s("line", { x1: 0, y1: 202, x2: 280, y2: 202, stroke: "#5c626c", "stroke-width": 2.5 }));
      fv.appendChild(s("path", { d: "M70 250 L118 204 L230 204 L278 250 Z", class: "g-asphalt" }));
      fv.appendChild(s("path", { d: "M174 250 L174 238 M174 228 L174 218 M174 211 L174 206", stroke: "#fff", "stroke-width": 2 }));
      var train = grp({ class: "rx-train" },
        s("rect", { x: 20, y: 132, width: 150, height: 62, rx: 8, fill: "#2f6fd4" }),
        s("rect", { x: 20, y: 132, width: 30, height: 62, rx: 8, fill: "#e9b50f" }),
        s("rect", { x: 58, y: 144, width: 22, height: 16, rx: 3, fill: "#bfe0f2" }), s("rect", { x: 88, y: 144, width: 22, height: 16, rx: 3, fill: "#bfe0f2" }),
        s("rect", { x: 118, y: 144, width: 22, height: 16, rx: 3, fill: "#bfe0f2" }), s("rect", { x: 26, y: 144, width: 18, height: 16, rx: 3, fill: "#bfe0f2" }),
        s("rect", { x: 172, y: 138, width: 120, height: 56, rx: 6, fill: "#2a5fb8" }));
      var trainWrap = grp({}, train);
      fv.appendChild(trainWrap);
      // výstražník
      var post = grp({});
      post.appendChild(s("rect", { x: 57, y: 34, width: 6, height: 170, fill: "#9aa1ab" }));
      post.appendChild(s("rect", { x: 57, y: 150, width: 6, height: 54, fill: "#fff" }));
      [158, 172, 186].forEach(function (y) { post.appendChild(s("rect", { x: 57, y: y, width: 6, height: 7, fill: RED })); });
      var crossG = crossSymbol(60, 34, 0.95);
      var boardG = grp({}, s("rect", { x: 28, y: 64, width: 64, height: 72, rx: 9, fill: "#16181d", stroke: "#f2f2f2", "stroke-width": 2 }));
      var lA = lamp(44, 86, 11, "red"), lB = lamp(76, 86, 11, "red"), lW = lamp(60, 116, 9, "white");
      boardG.appendChild(lA.g); boardG.appendChild(lB.g); boardG.appendChild(lW.g);
      var bell = grp({}, s("path", { d: "M68 146 q0 -10 9 -10 q9 0 9 10 l2 4 h-22 z", fill: "#2a2e35" }));
      var waves = grp({ class: "rx-waves" }, s("path", { d: "M92 136 q6 7 0 14" }), s("path", { d: "M98 132 q9 11 0 22" }));
      bell.appendChild(waves);
      var stopSignG = grp({ transform: "translate(60 82)" }, smallPrioritySign("stop"));
      post.appendChild(crossG); post.appendChild(boardG); post.appendChild(bell); post.appendChild(stopSignG);
      fv.appendChild(post);
      // závora
      var barrier = grp({});
      barrier.appendChild(s("rect", { x: 236, y: 156, width: 20, height: 48, rx: 3, fill: "#e4e6ea", stroke: "#6c7380", "stroke-width": 1.5 }));
      var arm = grp({ class: "rx-arm" });
      var armBody = grp({ transform: "translate(-150 -4)" });
      for (var i = 0; i < 6; i++) armBody.appendChild(s("rect", { x: i * 25, y: 0, width: 25, height: 8, fill: i % 2 ? "#f4f4f0" : RED }));
      armBody.appendChild(s("rect", { x: 0, y: 0, width: 150, height: 8, fill: "none", stroke: "#6c7380", "stroke-width": 1 }));
      var armLamps = [lamp(20, 4, 3.5, "red"), lamp(75, 4, 3.5, "red"), lamp(130, 4, 3.5, "red")];
      armLamps.forEach(function (lp) { armBody.appendChild(lp.g); });
      arm.appendChild(armBody);
      barrier.appendChild(arm);
      barrier.appendChild(s("circle", { cx: 246, cy: 166, r: 5, fill: "#2a2e35" }));
      var arrowDir = s("path", { class: "rx-label", d: "", fill: "none", stroke: "var(--ink)", "stroke-width": 2, "stroke-linecap": "round" });
      barrier.appendChild(arrowDir);
      fv.appendChild(barrier);
      var stateLbl = s("text", { x: 140, y: 18, "text-anchor": "middle", class: "rx-label", text: "" });
      fv.appendChild(stateLbl);

      // --- Pohled shora (přejezd výš, aby za ním bylo vidět kolonu)
      var tv = svgRoot("0 0 150 250", "Přejezd shora: pásmo 50 m a místo zastavení", "rx-top");
      tv.appendChild(s("rect", { x: 0, y: 0, width: 150, height: 250, class: "g-grass" }));
      tv.appendChild(s("rect", { x: 40, y: 0, width: 70, height: 250, class: "g-asphalt" }));
      tv.appendChild(s("line", { x1: 75, y1: 0, x2: 75, y2: 250, class: "g-line", "stroke-dasharray": "10 8" }));
      tv.appendChild(s("rect", { x: 0, y: 86, width: 150, height: 22, fill: "#8a8f98" }));
      for (var j = 0; j < 15; j++) tv.appendChild(s("rect", { x: j * 10 + 2, y: 87, width: 5, height: 20, fill: "#6b5b4b" }));
      tv.appendChild(s("line", { x1: 0, y1: 91, x2: 150, y2: 91, stroke: "#c3c8cf", "stroke-width": 2 }));
      tv.appendChild(s("line", { x1: 0, y1: 103, x2: 150, y2: 103, stroke: "#c3c8cf", "stroke-width": 2 }));
      var zone = grp({}, s("rect", { x: 40, y: 108, width: 70, height: 114, class: "rx-zone" }),
        s("line", { x1: 30, y1: 222, x2: 120, y2: 222, class: "rx-zone-line" }),
        s("text", { x: 20, y: 167, class: "rx-small", "text-anchor": "middle", transform: "rotate(-90 20 163)", text: "50 m" }));
      tv.appendChild(zone);
      var speedSign = grp({ transform: "translate(130 170)" }, s("circle", { r: 14, fill: "#fff", stroke: RED, "stroke-width": 4 }),
        s("text", { x: 0, y: 4.5, "text-anchor": "middle", "font-size": 12, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: "50" }));
      tv.appendChild(speedSign);
      var devDot = grp({ transform: "translate(118 124)" }, s("circle", { r: 7, fill: "#16181d", stroke: "#fff", "stroke-width": 1.5 }), s("circle", { r: 3, fill: RED }));
      tv.appendChild(devDot);
      var stopLine = grp({}, s("line", { x1: 76, y1: 0, x2: 110, y2: 0, class: "rx-stopline" }), s("text", { x: 93, y: -5, "text-anchor": "middle", class: "rx-stoptext", text: "STŮJ" }));
      tv.appendChild(stopLine);
      var queue = grp({}, G.car({ x: 93, y: 64, color: G.COLORS.grey }), G.car({ x: 93, y: 22, color: G.COLORS.red }));
      tv.appendChild(queue);
      var me = G.car({ x: 93, y: 228, color: G.COLORS.me });
      tv.appendChild(me);

      var vb = verdictBox();
      var fSpeed = h("b"), fStop = h("b");
      var facts = h("div", { class: "rx-facts" },
        h("div", { class: "rx-fact" }, fSpeed, h("span", { text: "rychlost 50 m před přejezdem a na něm" })),
        h("div", { class: "rx-fact" }, fStop, h("span", { text: "kde zastavit" })));
      var ctl = chipGroup("Co vidíte", RX_STATES.map(function (x) { return { id: x.id, label: x.label }; }), st, function (v) { st = v; render(); });

      function render() {
        var S = RX_STATES.filter(function (x) { return x.id === st; })[0];
        var full = S.dev === "full" || S.dev === "lights";
        boardG.style.display = full ? "" : "none";
        bell.style.display = full ? "" : "none";
        waves.style.display = S.bell ? "" : "none";
        stopSignG.style.display = S.dev === "stop" ? "" : "none";
        lA.set(S.red ? "blink" : "off"); lB.set(S.red ? "blink-alt" : "off"); lW.set(S.white ? "blink" : "off");
        barrier.style.display = S.barrier === "none" ? "none" : "";
        var ang = S.barrier === "down" ? 0 : S.barrier === "lowering" ? 40 : S.barrier === "raising" ? 52 : 86;
        arm.style.transform = "translate(246px,166px) rotate(" + ang + "deg)";
        armLamps.forEach(function (lp) { lp.set(S.red && S.barrier !== "up" ? "on" : "off"); });
        arrowDir.setAttribute("d", S.barrier === "lowering" ? "M150 58 q-24 14 -26 46 m-6 -7 l6 7 l6 -7" : S.barrier === "raising" ? "M118 104 q2 -32 28 -50 m-9 0 l9 0 l-1 9" : "");
        trainWrap.style.display = S.train ? "" : "none";
        stateLbl.textContent = S.red ? "červená střídavě blikají" : S.white ? "bílé světlo bliká" : "";
        // shora
        devDot.style.display = full ? "" : "none";
        queue.style.display = S.queue ? "" : "none";
        var showZone = !!S.speed;
        zone.style.display = showZone ? "" : "none";
        speedSign.style.display = showZone ? "" : "none";
        speedSign.querySelector("text").textContent = S.speed || "";
        var sy = { dev: 130, cross: 130, view: 148 }[S.stop];
        stopLine.style.display = sy ? "" : "none";
        if (sy) stopLine.setAttribute("transform", "translate(0 " + sy + ")");
        stopLine.querySelector("text").textContent = S.stop === "view" ? "ROZHLED" : "STŮJ";
        var stopNow = S.v.kind === "stop" || S.stop === "view";
        me.setAttribute("transform", "translate(93 " + (stopNow && sy ? sy + 24 : 228) + ")");
        fSpeed.textContent = S.speed ? "nejvýše " + S.speed + " km/h" : "— (nevjíždět)";
        fStop.textContent = { dev: "před výstražníkem / závorou", cross: "před výstražným křížem (je-li třeba)", view: "kde je rozhled na trať" }[S.stop] || "není třeba";
        vb.set(S.v);
      }

      el.appendChild(h("div", { class: "sg-split rx-split" }, h("div", { class: "w-stage" }, fv), h("div", { class: "w-stage" }, tv)));
      el.appendChild(h("div", { class: "sg-controls" }, ctl.el));
      el.appendChild(vb.el);
      el.appendChild(facts);
      el.appendChild(tfQuiz([
        { q: "Před přejezdem musím vždy zastavit.", a: false, why: "Zastavit musíte jen při výstraze, u značky „Stůj, dej přednost v jízdě!“ nebo když nejde bezpečně přejet. Vždy si ale počínejte zvlášť opatrně." },
        { q: "Výstraha přerušovaným zvukem zvonku nebo houkačky znamená, že nesmím vjet.", a: true, why: "Zvuková výstraha platí stejně jako červená světla." },
        { q: "Nesvítí-li bílé světlo, smím přes přejezd jet nejvýše 30 km/h.", a: true, why: "Bez bílého světla platí 30 km/h (50 m před přejezdem a na něm), s blikajícím bílým 50 km/h." },
        { q: "Červená blikají, ale vlak je daleko – smím rychle přejet.", a: false, why: "Při výstraze vjet nesmíte nikdy (výjimkou je jen ústní souhlas pověřeného zaměstnance dráhy)." },
        { q: "Při zastavení před přejezdem v noci smím vždy nechat rozsvícená potkávací světla.", a: false, why: "Nesmíte jimi oslnit řidiče v protisměru – pak je užít nesmíte." },
        { q: "Na přejezdu nesmím zbytečně prodlužovat dobu přejíždění.", a: true, why: "Přejíždějte plynule a bez zastavování." }
      ], "Rychlý test – přejezdy"));
      render();
    }
  });

  /* =====================================================================
   * Widget: police-officer – pokyny policisty (§ 75) a zastavování vozidel (§ 79)
   * ===================================================================== */
  var PO_LAW = "§ 75 odst. 1 zákona 361/2000 Sb.";
  var PO_GESTURES = [
    { id: "arms", label: "Upažení (stojí čelem/zády/bokem)" },
    { id: "raise", label: "Vzpažení – „Pozor!“" },
    { id: "fwd", label: "Pravá předpažená, levá upažená" }
  ];
  var PO_REL_TXT = { front: "stojí k vám čelem", back: "stojí k vám zády", left: "stojí k vám bokem (jedete od jeho levé ruky)", right: "stojí k vám bokem (jedete od jeho pravé ruky)" };
  /** Jediný zdroj pravdy pro pokyny policisty. rel = front | back | left | right (kde je řidič vůči policistovi) */
  function poVerdict(g, rel) {
    var side = rel === "left" || rel === "right";
    if (g === "arms") return side
      ? { kind: "go", key: "go", title: "„Volno!“ – smíte jet", text: "Policista " + PO_REL_TXT[rel] + ". Smíte pokračovat; při odbočování dodržujte obecná pravidla (vlevo dáváte přednost protijedoucím).", law: PO_LAW + " písm. c)" }
      : { kind: "stop", key: "stop", title: "„Stůj!“ – zastavte", text: "Policista " + PO_REL_TXT[rel] + ". Zastavte <b>před hranicí křižovatky</b>.", law: PO_LAW + " písm. a)" };
    if (g === "raise") return side
      ? { kind: "stop", key: "stop", title: "„Pozor!“ – zastavte, jde-li to bezpečně", text: "Vztyčená paže znamená „Pozor!“. Dosud jste měli volno (stál k vám bokem), proto teď zastavte před hranicí křižovatky – pokud to ještě bezpečně jde.", law: PO_LAW + " písm. b)" }
      : { kind: "ready", key: "ready", title: "„Pozor!“ – připravte se k jízdě", text: "Vztyčená paže znamená „Pozor!“. Ze směru, kde se dosud stálo (" + PO_REL_TXT[rel] + "), se <b>připravíte k jízdě</b> – ještě nejedete.", law: PO_LAW + " písm. b)" };
    if (rel === "left") return { kind: "go", key: "go", title: "„Volno!“ – smíte jet", text: "Pravá paže předpažená, levá upažená: řidiči přijíždějící <b>z levého boku</b> policisty mají volno.", law: PO_LAW + " písm. d)" };
    if (rel === "front") return { kind: "yield", key: "right", title: "Smíte jen odbočit vpravo", text: "Pravá paže předpažená, levá upažená: řidič přijíždějící <b>z čela</b> policisty smí jen odbočit vpravo.", law: PO_LAW + " písm. d)" };
    return { kind: "stop", key: "stop", title: "„Stůj!“ – zastavte", text: "Pravá paže předpažená, levá upažená: „Stůj!“ platí pro řidiče přijíždějící <b>zezadu a z pravého boku</b> policisty. (Chodci smějí přecházet jen za jeho zády.)", law: PO_LAW + " písm. d)" };
  }

  // --- Postava policisty (pohled zepředu / zezadu / z boku), promítnutá z polohy paží v těle
  var PO_ARMS = { // [F, R, U] – dopředu, doprava (pravá ruka policisty), nahoru
    arms: { r: [0, 1, 0], l: [0, -1, 0] },
    raise: { r: [0, 0.08, 1], l: [0, -0.15, -1] },
    fwd: { r: [1, 0, 0], l: [0, -1, 0] },
    down: { r: [0, 0.15, -1], l: [0, -0.15, -1] },
    terc: { r: [0.15, 0.35, 0.94], l: [0, -0.15, -1] }
  };
  var PO_AX = { front: [0, -1, 0], back: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0] };
  var PO_DEP = { front: [1, 0, 0], back: [-1, 0, 0], left: [0, -1, 0], right: [0, 1, 0] };
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  var PO_C = { sleeve: "#2b3d66", trousers: "#26324f", vest: "#c9e21b", stripe: "#e3e7ee", skin: "#f0c9a0", hair: "#5a3d2b", cap: "#f4f4f0", band: "#1d2a4a", glove: "#ffffff" };

  function drawOfficer(view, gesture, opts) {
    opts = opts || {};
    var cx = 90, side = view === "left" || view === "right";
    var tw = side ? 26 : 46, halfW = tw / 2 - 3;
    var root2 = grp({ class: "po-figure" });
    var behind = grp({}), body = grp({}), front = grp({});
    root2.appendChild(behind); root2.appendChild(body); root2.appendChild(front);
    var faceDir = dot([1, 0, 0], PO_AX[view]); // kam míří obličej na obrazovce (−1 vlevo, 1 vpravo, 0 k divákovi/od)
    // nohy a boty
    if (side) {
      body.appendChild(s("rect", { x: cx - 10, y: 126, width: 20, height: 76, rx: 6, fill: PO_C.trousers }));
      body.appendChild(s("path", { d: "M" + (cx - 11) + " 200 h22 q" + (faceDir * 10) + " 0 " + (faceDir * 10) + " 7 h-32 z", fill: "#14171c", transform: faceDir < 0 ? "translate(" + (2 * cx) + " 0) scale(-1 1)" : null }));
    } else {
      [-1, 1].forEach(function (k) {
        body.appendChild(s("rect", { x: cx + (k < 0 ? -21 : 3), y: 126, width: 18, height: 76, rx: 6, fill: PO_C.trousers }));
        body.appendChild(s("rect", { x: cx + (k < 0 ? -23 : 2), y: 199, width: 21, height: 9, rx: 4, fill: "#14171c" }));
      });
    }
    // trup + vesta
    body.appendChild(s("rect", { x: cx - tw / 2, y: 54, width: tw, height: 78, rx: side ? 10 : 13, fill: PO_C.vest }));
    [96, 110].forEach(function (y) { body.appendChild(s("rect", { x: cx - tw / 2, y: y, width: tw, height: 6, fill: PO_C.stripe })); });
    if (view === "back") body.appendChild(s("text", { x: cx, y: 82, "text-anchor": "middle", "font-size": 10, "font-weight": 900, fill: PO_C.band, "font-family": "system-ui, sans-serif", text: "POLICIE" }));
    if (view === "front") {
      body.appendChild(s("rect", { x: cx - 3, y: 56, width: 6, height: 40, fill: "#b4cc12" }));
      body.appendChild(s("rect", { x: cx + 7, y: 68, width: 11, height: 7, rx: 1.5, fill: PO_C.band }));
    }
    // krk + hlava
    body.appendChild(s("rect", { x: cx - 5, y: 46, width: 10, height: 10, fill: PO_C.skin }));
    body.appendChild(s("circle", { cx: cx, cy: 36, r: 12.5, fill: view === "back" ? PO_C.hair : PO_C.skin }));
    if (view === "front") {
      body.appendChild(s("circle", { cx: cx - 4.5, cy: 37, r: 1.6, fill: "#1b2230" }));
      body.appendChild(s("circle", { cx: cx + 4.5, cy: 37, r: 1.6, fill: "#1b2230" }));
      body.appendChild(s("path", { d: "M" + (cx - 4) + " 43 q4 3 8 0", stroke: "#8a4b3a", "stroke-width": 1.6, fill: "none", "stroke-linecap": "round" }));
    } else if (side) {
      body.appendChild(s("path", { d: "M" + (cx - faceDir * 12.5) + " 33 a12.5 12.5 0 0 " + (faceDir > 0 ? 0 : 1) + " " + (faceDir * 6) + " 14 l" + (faceDir * 2) + " -14 z", fill: PO_C.hair }));
      body.appendChild(s("circle", { cx: cx + faceDir * 5, cy: 36, r: 1.6, fill: "#1b2230" }));
      body.appendChild(s("path", { d: "M" + (cx + faceDir * 12) + " 35 l" + (faceDir * 3) + " 4 l" + (-faceDir * 3) + " 1", fill: PO_C.skin, stroke: "#c99a76", "stroke-width": 1 }));
    }
    // čepice
    body.appendChild(s("rect", { x: cx - 13, y: 22, width: 26, height: 7, rx: 2, fill: PO_C.band }));
    body.appendChild(s("ellipse", { cx: cx, cy: 21, rx: side ? 13 : 15, ry: 6, fill: PO_C.cap, stroke: "#c9ccd2", "stroke-width": 1 }));
    if (view === "front") body.appendChild(s("ellipse", { cx: cx, cy: 30, rx: 12, ry: 3, fill: "#14171c" }));
    if (side) body.appendChild(s("path", { d: "M" + (cx + faceDir * 8) + " 28 l" + (faceDir * 11) + " 2 l" + (-faceDir * 11) + " 2 z", fill: "#14171c" }));
    // paže
    var arms = PO_ARMS[gesture] || PO_ARMS.down;
    ["r", "l"].forEach(function (k) {
      var vec = arms[k];
      var sh = k === "r" ? [0, 1, 0] : [0, -1, 0];
      var sx0 = cx + dot(sh, PO_AX[view]) * halfW, sy0 = 62;
      var shDepth = dot(sh, PO_DEP[view]);
      var len = 50, ex = dot(vec, PO_AX[view]), ey = -vec[2], dep = dot(vec, PO_DEP[view]);
      var x1 = sx0 + ex * len, y1 = sy0 + ey * len;
      var layer = (dep > 0.3 || (Math.abs(dep) <= 0.3 && shDepth >= 0)) ? front : behind;
      var short = Math.hypot(ex, ey) < 0.35;
      var g = grp({});
      if (short) { // paže míří k divákovi / od něj – zkrácení
        x1 = sx0 + ex * 12; y1 = sy0 + 10;
        g.appendChild(s("line", { x1: sx0, y1: sy0, x2: x1, y2: y1, stroke: PO_C.sleeve, "stroke-width": 11, "stroke-linecap": "round" }));
        g.appendChild(s("circle", { cx: x1, cy: y1, r: dep > 0 ? 8.5 : 5.5, fill: PO_C.sleeve }));
        g.appendChild(s("circle", { cx: x1, cy: y1, r: dep > 0 ? 6 : 4, fill: PO_C.glove, stroke: "#c9ccd2", "stroke-width": .8 }));
        if (k === "r" && dep > 0) g.appendChild(s("circle", { cx: x1, cy: y1, r: 3, fill: "#fff", stroke: RED, "stroke-width": 2 }));
      } else {
        g.appendChild(s("line", { x1: sx0, y1: sy0, x2: x1, y2: y1, stroke: PO_C.sleeve, "stroke-width": 11, "stroke-linecap": "round" }));
        g.appendChild(s("circle", { cx: x1, cy: y1, r: 5.5, fill: PO_C.glove, stroke: "#c9ccd2", "stroke-width": .8 }));
        if (k === "r" && gesture === "terc") {
          g.appendChild(s("line", { x1: x1, y1: y1, x2: x1 + ex * 10, y2: y1 + ey * 10, stroke: "#2a2e35", "stroke-width": 3 }));
          g.appendChild(stopDisc(x1 + ex * 26, y1 + ey * 26, 16));
        } else if (k === "r" && gesture !== "down") {
          var bx = x1 + ex * 26, by = y1 + ey * 26;
          g.appendChild(s("line", { x1: x1, y1: y1, x2: bx, y2: by, stroke: "#fff", "stroke-width": 4.5, "stroke-linecap": "round" }));
          g.appendChild(s("line", { x1: x1, y1: y1, x2: bx, y2: by, stroke: "#9aa1ab", "stroke-width": 5.5, "stroke-linecap": "round", opacity: .35 }));
          g.appendChild(s("line", { x1: x1 + ex * 18, y1: y1 + ey * 18, x2: bx, y2: by, stroke: RED, "stroke-width": 4.5, "stroke-linecap": "round" }));
        }
      }
      layer.appendChild(g);
    });
    return root2;
  }
  function stopDisc(x, y, r) {
    return grp({ transform: "translate(" + x + " " + y + ")" },
      s("circle", { r: r, fill: "#fff", stroke: RED, "stroke-width": r * 0.28 }),
      s("text", { x: 0, y: r * 0.26, "text-anchor": "middle", "font-size": r * 0.62, "font-weight": 900, fill: RED, "font-family": "system-ui, sans-serif", text: "STOP" }));
  }
  /** Policista shora (míří nahoru při angle 0) */
  function officerTop(gesture) {
    var g = grp({ class: "po-top" });
    var arm = function (x1, y1, x2, y2) { g.appendChild(s("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: PO_C.sleeve, "stroke-width": 5, "stroke-linecap": "round" })); g.appendChild(s("circle", { cx: x2, cy: y2, r: 2.6, fill: "#fff" })); };
    g.appendChild(s("circle", { r: 26, fill: "#fff", opacity: .55 }));
    g.appendChild(s("path", { d: "M0 -26 L-9 -17 L9 -17 Z", fill: "#1b2230", opacity: .55 })); // značka směru pohledu
    if (gesture === "arms") { arm(9, 0, 22, 0); arm(-9, 0, -22, 0); }
    if (gesture === "fwd") { arm(9, 0, 9, -16); arm(-9, 0, -22, 0); }
    g.appendChild(s("ellipse", { rx: 12, ry: 6.5, fill: PO_C.vest, stroke: "#8ea30f", "stroke-width": 1 }));
    g.appendChild(s("circle", { r: 6.2, fill: PO_C.cap, stroke: "#9aa1ab", "stroke-width": 1 }));
    g.appendChild(s("path", { d: "M-4 -5 Q0 -9 4 -5 Z", fill: "#14171c" }));
    if (gesture === "raise") { g.appendChild(s("circle", { cx: 10, cy: -1, r: 4, fill: PO_C.sleeve })); g.appendChild(s("circle", { cx: 10, cy: -1, r: 2.4, fill: "#fff" })); }
    return g;
  }

  L.widget("police-officer", {
    title: "Pokyny policisty",
    mount: function (el, ctx, opts) {
      var G = root.Gfx;
      var st = { g: "arms", face: 0, from: "s", quiz: null };
      var DIRS = { n: 0, e: 90, s: 180, w: 270 };
      var FROM = [{ id: "s", label: "Zdola" }, { id: "w", label: "Zleva" }, { id: "n", label: "Shora" }, { id: "e", label: "Zprava" }];
      function relOf(from, face) { var d = ((DIRS[from] - face) % 360 + 360) % 360; return { 0: "front", 90: "right", 180: "back", 270: "left" }[d]; }

      var modeCtl = chipGroup("Režim", [{ id: "control", label: "Řízení křižovatky" }, { id: "stopping", label: "Zastavování vozidel" }], "control", function (v) {
        paneA.hidden = v !== "control"; paneB.hidden = v !== "stopping";
      });

      // --- Pane A: křižovatka
      var S = 360, c = 180, hr = 45;
      var scene = G.svg(S, S, { label: "Křižovatka shora s policistou uprostřed" });
      scene.appendChild(G.crossroad({ size: S, road: 90, noCenter: false }));
      var offWrap = grp({ transform: "translate(" + c + " " + c + ")" });
      scene.appendChild(offWrap);
      var CARS = {
        s: { x: c + 22, y: c + hr + 46, a: 0 }, n: { x: c - 22, y: c - hr - 46, a: 180 },
        w: { x: c - hr - 46, y: c + 22, a: 90 }, e: { x: c + hr + 46, y: c - 22, a: -90 }
      };
      var carEls = {}, badges = {}, selRing = s("rect", { class: "po-sel", width: 40, height: 62, rx: 12 });
      scene.appendChild(selRing);
      Object.keys(CARS).forEach(function (k) {
        var p = CARS[k];
        var hit = grp({ class: "po-car", onclick: function () { st.from = k; fromCtl.set(k); render(); } });
        var car = G.car({ x: p.x, y: p.y, angle: p.a, color: G.COLORS.grey });
        hit.appendChild(s("rect", { x: p.x - 26, y: p.y - 30, width: 52, height: 60, fill: "transparent" }));
        hit.appendChild(car);
        var bx = p.x + (k === "s" ? 30 : k === "n" ? -30 : 0), by = p.y + (k === "w" ? -28 : k === "e" ? 28 : 0);
        var b = grp({ class: "po-badge", transform: "translate(" + bx + " " + by + ")" }, s("circle", { r: 12 }), s("text", { x: 0, y: 4.6, "text-anchor": "middle", text: "" }));
        hit.appendChild(b);
        scene.appendChild(hit);
        carEls[k] = car; badges[k] = b;
      });
      var figSvg = svgRoot("0 -24 180 238", "Policista z pohledu vybraného řidiče", "po-fig");
      var figCap = h("p", { class: "po-figcap" });
      var vb = verdictBox();
      var gCtl = chipGroup("Pokyn", PO_GESTURES, st.g, function (v) { st.g = v; endQuiz(); render(); });
      var fromCtl = chipGroup("Přijíždím", FROM, st.from, function (v) { st.from = v; endQuiz(); render(); });
      var rotRow = h("div", { class: "w-row" },
        h("button", { type: "button", class: "btn small", text: "↺ Otočit policistu", onclick: function () { st.face = (st.face + 270) % 360; endQuiz(); render(); } }),
        h("button", { type: "button", class: "btn small", text: "↻ Otočit policistu", onclick: function () { st.face = (st.face + 90) % 360; endQuiz(); render(); } }),
        h("button", { type: "button", class: "btn small primary", text: "🎲 Náhodná situace – vyzkoušej se", onclick: startQuiz }));
      var quizBox = h("div", { class: "po-quiz", hidden: true });
      var ANSW = [{ k: "stop", t: "Stůj" }, { k: "ready", t: "Připravit se k jízdě" }, { k: "go", t: "Volno – jedu" }, { k: "right", t: "Smím jen vpravo" }];
      var qScore = { ok: 0, n: 0 };
      function startQuiz() {
        var faces = [0, 90, 180, 270], gs = ["arms", "raise", "fwd"], fr = ["s", "w", "n", "e"];
        st.face = faces[Math.floor(Math.random() * 4)]; st.g = gs[Math.floor(Math.random() * 3)]; st.from = fr[Math.floor(Math.random() * 4)];
        gCtl.set(st.g); fromCtl.set(st.from);
        st.quiz = "ask"; render();
      }
      function endQuiz() { st.quiz = null; }
      function answer(k) {
        var v = poVerdict(st.g, relOf(st.from, st.face));
        qScore.n += 1; if (k === v.key) qScore.ok += 1;
        st.quiz = k === v.key ? "right" : "wrong"; render();
      }

      function render() {
        offWrap.setAttribute("transform", "translate(" + c + " " + c + ") rotate(" + st.face + ")");
        L.clear(offWrap); offWrap.appendChild(officerTop(st.g));
        var hide = st.quiz === "ask";
        Object.keys(CARS).forEach(function (k) {
          var v = poVerdict(st.g, relOf(k, st.face));
          var b = badges[k];
          b.setAttribute("class", "po-badge " + (hide ? "info" : v.kind));
          b.style.display = hide ? "none" : "";
          b.querySelector("text").textContent = v.key === "right" ? "→" : V_ICON[v.kind];
          carEls[k].querySelector("rect:nth-child(2)").setAttribute("fill", k === st.from ? G.COLORS.me : G.COLORS.grey);
        });
        var p = CARS[st.from];
        selRing.setAttribute("x", p.x - 20); selRing.setAttribute("y", p.y - 31);
        selRing.setAttribute("transform", p.a % 180 ? "rotate(90 " + p.x + " " + p.y + ")" : "");
        var rel = relOf(st.from, st.face);
        L.clear(figSvg); figSvg.appendChild(drawOfficer(rel, st.g));
        figCap.textContent = "Takto ho vidíte vy: " + { front: "čelem", back: "zády", left: "z boku (jeho levý bok)", right: "z boku (jeho pravý bok)" }[rel];
        var v = poVerdict(st.g, rel);
        L.clear(quizBox);
        quizBox.hidden = !st.quiz;
        if (st.quiz) {
          quizBox.appendChild(h("p", { class: "w-note", text: st.quiz === "ask" ? "Co znamená pokyn pro vás (oranžové auto)?" : "Skóre: " + qScore.ok + " / " + qScore.n }));
          var row = h("div", { class: "po-answers" });
          ANSW.forEach(function (a) {
            var b = h("button", { type: "button", class: "w-chip", text: a.t, disabled: st.quiz !== "ask", onclick: function () { answer(a.k); } });
            if (st.quiz !== "ask" && a.k === v.key) b.setAttribute("aria-pressed", "true");
            row.appendChild(b);
          });
          quizBox.appendChild(row);
          if (st.quiz !== "ask") quizBox.appendChild(h("button", { type: "button", class: "btn small", style: "margin-top:8px", text: "Další situace", onclick: startQuiz }));
        }
        vb.el.hidden = st.quiz === "ask";
        if (st.quiz === "right" || st.quiz === "wrong") vb.set(Object.assign({}, v, { title: (st.quiz === "right" ? "Správně: " : "Chyba – správně: ") + v.title }));
        else vb.set(v);
      }

      var paneA = h("div", {},
        h("div", { class: "sg-split po-split" }, h("div", { class: "w-stage" }, scene), h("div", { class: "w-stage po-figstage" }, figSvg, figCap)),
        h("div", { class: "sg-controls" }, gCtl.el, fromCtl.el, rotRow), quizBox, vb.el,
        h("p", { class: "w-note", text: "Klepněte na auto, ze kterého směru přijíždíte. Odznaky u aut ukazují pokyn pro každý směr. U „Pozor!“ předpokládáme, že policista předtím stál ve stejném postoji s upaženými pažemi." }));

      // --- Pane B: zastavování vozidel
      function card(title, text, art, vbx) {
        var sv = svgRoot(vbx || "0 -42 180 256", title);
        sv.appendChild(art);
        return h("figure", { class: "po-card" }, h("div", { class: "w-stage" }, sv), h("figcaption", null, h("b", { text: title }), h("span", { html: text })));
      }
      var night = grp({});
      night.appendChild(s("rect", { x: 0, y: -42, width: 180, height: 256, class: "po-night" }));
      var dim = drawOfficer("front", "raise"); dim.setAttribute("opacity", .35); night.appendChild(dim);
      night.appendChild(s("path", { d: "M30 70 A60 60 0 0 1 150 70", class: "po-swing" }));
      night.appendChild(s("circle", { cx: 52, cy: 28, r: 9, fill: "#ff3b2f", opacity: .35 }));
      night.appendChild(s("circle", { cx: 52, cy: 28, r: 5, fill: "#ff5b4f" }));
      var carRear = grp({},
        s("rect", { x: 20, y: 70, width: 140, height: 90, rx: 18, fill: "#f2f4f7", stroke: "#9aa1ab", "stroke-width": 1.5 }),
        s("rect", { x: 30, y: 54, width: 120, height: 42, rx: 12, fill: "#f2f4f7", stroke: "#9aa1ab", "stroke-width": 1.5 }),
        s("rect", { x: 38, y: 60, width: 104, height: 30, rx: 6, fill: "#1b2230" }),
        s("text", { x: 90, y: 82, "text-anchor": "middle", "font-size": 18, "font-weight": 900, fill: "#ff3b2f", "font-family": "system-ui, sans-serif", text: "STOP" }),
        s("rect", { x: 50, y: 44, width: 80, height: 10, rx: 4, fill: "#1f5fbf" }),
        s("rect", { x: 20, y: 112, width: 140, height: 12, fill: "#1f5fbf" }),
        s("rect", { x: 26, y: 130, width: 22, height: 10, rx: 3, fill: "#c7362c" }), s("rect", { x: 132, y: 130, width: 22, height: 10, rx: 3, fill: "#c7362c" }),
        s("text", { x: 90, y: 152, "text-anchor": "middle", "font-size": 11, "font-weight": 800, fill: "#1f5fbf", "font-family": "system-ui, sans-serif", text: "POLICIE" }),
        s("rect", { x: 26, y: 160, width: 24, height: 14, rx: 3, fill: "#2a2e35" }), s("rect", { x: 130, y: 160, width: 24, height: 14, rx: 3, fill: "#2a2e35" }),
        s("line", { x1: 154, y1: 80, x2: 172, y2: 46, stroke: PO_C.sleeve, "stroke-width": 8, "stroke-linecap": "round" }),
        s("path", { d: "M174 26 v-14 m-5 5 l5 -5 l5 5 M174 58 v14 m-5 -5 l5 5 l5 -5", stroke: "var(--ink)", "stroke-width": 2, fill: "none", "stroke-linecap": "round" }));
      var paneB = h("div", { hidden: true },
        h("div", { class: "po-cards" },
          card("Vztyčená paže", "Policista u silnice zvedne paži – znamení k zastavení.", drawOfficer("front", "raise")),
          card("Zastavovací terč", "Nebo zvednutý zastavovací terč.", drawOfficer("front", "terc")),
          card("Za snížené viditelnosti", "Červené světlo, kterým pohybuje <b>v horním půlkruhu</b>.", night),
          card("Z jedoucího vozidla", "Kývání paží nahoru a dolů, vysunutý terč nebo rozsvícený nápis <b>STOP</b>.", carRear)),
        tfQuiz([
          { q: "Policista ve stejnokroji vás smí zastavit vztyčenou paží nebo zastavovacím terčem.", a: true, why: "Za snížené viditelnosti pak červeným světlem v horním půlkruhu." },
          { q: "Policista vás z jedoucího vozidla zastavuje zapínáním dálkových světel.", a: false, why: "Z vozidla kývá paží nahoru a dolů, vysune terč nebo rozsvítí nápis STOP." },
          { q: "Znamení k zastavení se dává píšťalkou.", a: false, why: "Píšťalkou lze jen upozornit na pokyn; zastavuje se paží, terčem, světlem nebo nápisem STOP." },
          { q: "Zastavovat vozidla smí kdokoli, koho tím policista pověří.", a: false, why: "Jen osoby, kterým to dovoluje zákon (policista ve stejnokroji, strážník obecní policie, celník…). V určitých situacích i jiní – např. řidič porouchaného vozidla v tunelu nebo dopravce při vystupování cestujících mimo zastávku." },
          { q: "Pokynům strážníka obecní policie nebo vojenského policisty, který řídí provoz, se musím řídit.", a: true, why: "Stejné pokyny jako policista smějí dávat i vojenský policista, strážník obecní policie, celník a (při mimořádné události) hasič." },
          { q: "Pokyny policisty jsou nadřazeny dopravním značkám i světelným signálům.", a: true, why: "Řiďte se policistou, i když semafor nebo značka ukazuje něco jiného." }
        ], "Rychlý test – zastavování a pokyny"));

      el.appendChild(h("div", { class: "sg-controls", style: "margin-top:0" }, modeCtl.el));
      el.appendChild(h("div", { style: "margin-top:12px" }, paneA, paneB));
      render();
    }
  });

  /* =====================================================================
   * Widget: road-markings – úsek ulice s vodorovným značením, klik → co tu smím
   * ===================================================================== */
  // v: ano | ne | podm
  var RM_ITEMS = [
    { id: "V2a", short: "Přerušovaná čára", box: [0, 118, 250, 20],
      pills: [["Přejet", "ano", "Smíte ji přejíždět – např. při předjíždění nebo objíždění (pokud to jinak dovolují pravidla)."], ["Zastavit / stát", "podm", "Čára sama nic nezakazuje; při stání ale musí zůstat volný jízdní pruh široký aspoň 3 m pro každý směr (při zastavení pro oba směry)."]] },
    { id: "V3", short: "Souvislá + přerušovaná", box: [250, 116, 150, 24],
      pills: [["Přejet", "podm", "Platí čára <b>bližší k vašemu pruhu</b>. Jedete-li dole (→), máte blíž přerušovanou – smíte přejet. V protisměru (←) je blíž souvislá – přejet nesmí."]],
      trap: "Nehodnoťte podle toho, která čára je „vlevo“ na obrázku, ale která je blíž k vozidlu." },
    { id: "V1a", short: "Souvislá čára", box: [400, 118, 160, 20],
      pills: [["Přejet", "ne", "Nesmíte ji přejet ani přesahovat nákladem. Výjimky: objíždění, odbočení na místo <b>mimo pozemní komunikaci</b> (garáž, dvůr) nebo vjetí z něj a <b>předjíždění cyklisty</b> (aby byl dodržen boční odstup)."], ["Zastavit / stát", "podm", "Mezi vozidlem a souvislou čarou musí zůstat volný pruh široký aspoň 3 m."]],
      trap: "K garáži u rodinného domu přes ni odbočit smíte, na parkoviště obchodního domu ne – příjezd k parkovišti je pozemní komunikace, ne „místo mimo pozemní komunikaci“." },
    { id: "V9a", short: "Směrové šipky", box: [436, 150, 92, 50],
      pills: [["Směr jízdy", "podm", "Ze zvoleného pruhu smíte jet jen ve směru šipek (zde rovně nebo vpravo). Zařaďte se včas – blinkr nestačí, když jste v pruhu „jen rovně“."]] },
    { id: "V11a", short: "Zastávka BUS", box: [38, 50, 204, 34],
      pills: [["Přejet", "ano", "Přes značku smíte jet."], ["Zastavit / stát", "ne", "V prostoru zastávky nesmí ostatní vozidla zastavit ani stát (s nápisem TAXI je to stanoviště taxi)."]],
      trap: "V obci musíte autobusu umožnit vyjetí ze zastávky – i snížením rychlosti nebo zastavením. Počítejte s chodci, kteří mohou vyběhnout zpoza autobusu." },
    { id: "V12c", short: "Žlutá souvislá", box: [258, 48, 290, 12],
      pills: [["Zastavit", "ne", "Žlutá souvislá čára u okraje = <b>zákaz zastavení</b>."], ["Stát", "ne", "Stání tím spíš ne."]] },
    { id: "V12d", short: "Žlutá přerušovaná", box: [308, 196, 240, 12],
      pills: [["Zastavit", "ano", "Zastavit smíte – na dobu nezbytně nutnou k neprodlenému nastoupení či vystoupení osob nebo naložení či složení nákladu."], ["Stát", "ne", "Žlutá přerušovaná čára = <b>zákaz stání</b>."]] },
    { id: "V10a", short: "Parkovací stání", box: [18, 176, 94, 32],
      pills: [["Stát", "ano", "Stání je dovoleno; vozidlo nesmí přesahovat vyznačenou plochu."]] },
    { id: "V10f", short: "Stání pro ZTP", box: [108, 176, 94, 32],
      pills: [["Stát", "podm", "Jen vozidlo přepravující osobu těžce (pohybově) postiženou, označené předepsaným průkazem."], ["Ostatní", "ne", "Jiné vozidlo tu nesmí zastavit ani stát – značka V 10f dovoluje zastavení i stání jen vozidlu s parkovacím průkazem."]] },
    { id: "V12b", short: "Žluté zkřížené čáry", box: [560, 48, 100, 160],
      pills: [["Vjet", "podm", "Jen pokud plochu hned opustíte. <b>Nesmíte vjet</b>, když situace za ní nedovoluje pokračovat a museli byste na ní zastavit."], ["Zastavit", "ne", "Na ploše nezastavujte."]] },
    { id: "V6b", short: "Čára STOP", box: [608, 208, 54, 48],
      pills: [["Zastavit", "ano", "<b>Musíte zastavit</b> u čáry (patří ke značce „Stůj, dej přednost v jízdě!“) a dát přednost."]],
      trap: "Chybí-li čára STOP, zastavíte tam, odkud máte do křižovatky náležitý rozhled – ne „u značky“." },
    { id: "V7a", short: "Přechod pro chodce", box: [736, 48, 48, 160],
      pills: [["Chodci", "podm", "Chodce, který přechází nebo zjevně hodlá přejít, nesmíte ohrozit ani omezit – podle potřeby zastavte."], ["Předjíždět", "ne", "Na přechodu a bezprostředně před ním nepředjíždějte."], ["Zastavit / stát", "ne", "Na přechodu a 5 m před ním nesmíte zastavit ani stát."]],
      trap: "Zastavil-li před přechodem řidič jedoucí stejným směrem (i ve vedlejším pruhu), musíte zastavit také." },
    { id: "V8b", short: "Přejezd pro cyklisty", box: [782, 48, 32, 160],
      pills: [["Cyklisté", "podm", "Cyklistu na přejezdu nesmíte ohrozit; při odbočování na zelenou mu dáváte přednost."], ["Předjíždět", "ne", "Na přejezdu a bezprostředně před ním nepředjíždějte."], ["Zastavit / stát", "ne", "Na přejezdu a 5 m před ním ne."]] },
    { id: "V12e", short: "Bílá klikatá čára", box: [664, 186, 74, 20],
      pills: [["Význam", "podm", "Předem upozorňuje na místo vyžadující <b>zvýšenou opatrnost</b> (chodci, odbočující vozidla…)."]],
      trap: "Neznamená povinný odstup od kraje vozovky ani povinnost pouštět chodce přes vozovku." },
    { id: "V7b", short: "Místo pro přecházení", box: [558, 304, 104, 38],
      pills: [["Chodci", "podm", "Chodci tu <b>nemají přednost</b>, ale nesmíte je ohrozit. Chodec do 50 m od něj ho musí použít."]] },
    { id: "V13", short: "Šikmé rovnoběžné čáry", box: [820, 108, 80, 40],
      pills: [["Vjet", "podm", "Do plochy se nevjíždí – výjimkou je objíždění, odbočení na místo mimo pozemní komunikaci nebo vjetí z něj."], ["Zastavit / stát", "ne", "Na ploše ne."]] }
  ];

  L.widget("road-markings", {
    title: "Vodorovné značení: co tu smím?",
    mount: function (el, ctx, opts) {
      var G = root.Gfx;
      var sel = (opts && opts.select) || "V1a";
      var sv = svgRoot("0 0 900 372", "Úsek ulice s vodorovným dopravním značením", "rm-scene");
      var Wl = "var(--g-line)";
      function ln(x1, y1, x2, y2, o) { o = o || {}; sv.appendChild(s("line", { x1: x1, y1: y1, x2: x2, y2: y2, style: "stroke:" + (o.c || Wl), "stroke-width": o.w || 4, "stroke-dasharray": o.dash || null })); }
      function rc(x, y, w, hh, cls, st) { sv.appendChild(s("rect", { x: x, y: y, width: w, height: hh, class: cls || null, style: st || null })); }
      // podklad
      rc(0, 0, 900, 372, "g-grass");
      rc(0, 18, 900, 30, "g-walk"); rc(0, 208, 900, 30, "g-walk");
      rc(545, 208, 130, 164, "g-walk");
      rc(0, 48, 900, 160, "g-asphalt"); rc(560, 200, 100, 172, "g-asphalt");
      var WF = "fill:var(--g-line)";
      // 1 V2a
      ln(6, 128, 250, 128, { dash: "24 36" }); ln(662, 128, 736, 128, { dash: "24 30" });
      // 2 V3
      ln(250, 124, 400, 124); ln(250, 132, 400, 132, { dash: "24 18" });
      // 3 V1a
      ln(400, 128, 560, 128);
      // 4 V9a – šipka rovně + vpravo (jízda doprava →)
      sv.appendChild(s("path", { d: "M442 164 H500 V156 L520 167 L500 178 V170 H486 Q500 172 504 184 L512 182 L506 200 L492 188 L499 186 Q495 175 480 170 H442 Z", style: WF }));
      // 5 V11a
      var zz = "M40 50 L40 80"; for (var x = 40, k = 0; x <= 240; x += 12.5, k++) zz += " L" + x + " " + (k % 2 ? 70 : 80); zz += " L240 50";
      sv.appendChild(s("path", { d: zz, fill: "none", stroke: Y, "stroke-width": 3.4, "stroke-linejoin": "round" }));
      sv.appendChild(s("text", { x: 140, y: 64, "text-anchor": "middle", class: "rm-text", fill: Y, text: "BUS" }));
      // 6 V12c, 7 V12d
      ln(260, 52, 545, 52, { c: Y, w: 4 }); ln(310, 204, 545, 204, { c: Y, w: 4, dash: "14 9" });
      // 8 V10a + V10f
      ln(20, 180, 290, 180, { w: 3 }); [20, 110, 200, 290].forEach(function (x) { ln(x, 180, x, 206, { w: 3 }); });
      var wch = wheelchairIcon(155, 194, 0.9); wch.setAttribute("style", "stroke:var(--g-line)"); wch.firstChild.setAttribute("style", "fill:var(--g-line)");
      sv.appendChild(wch);
      ln(200, 180, 290, 180, { w: 3 });
      // 9 V12b
      sv.appendChild(s("rect", { x: 564, y: 52, width: 92, height: 152, fill: "none", stroke: Y, "stroke-width": 3 }));
      sv.appendChild(s("path", { d: "M564 52 L656 204 M656 52 L564 204 M564 128 L610 52 L656 128 L610 204 Z", stroke: Y, "stroke-width": 2.4, fill: "none" }));
      // 10 V6b + osa vedlejší ulice
      ln(610, 230, 610, 372, { dash: "20 16", w: 3 });
      rc(611, 212, 48, 6, null, WF);
      sv.appendChild(s("text", { x: 635, y: 246, "text-anchor": "middle", class: "rm-text", style: WF, text: "STOP" }));
      // 11 V7a
      for (var i = 0; i < 10; i++) rc(740, 53 + i * 15.5, 40, 9, null, WF);
      // 12 V8b
      for (var j = 0; j < 13; j++) { rc(785, 51 + j * 12.4, 6, 6, null, WF); rc(806, 51 + j * 12.4, 6, 6, null, WF); }
      var b1 = bikeIcon(798, 92, 0.55); b1.setAttribute("style", "stroke:var(--g-line)"); [].forEach.call(b1.children, function (c2) { c2.setAttribute("style", "stroke:var(--g-line)"); }); sv.appendChild(b1);
      var b2 = bikeIcon(798, 166, 0.55); [].forEach.call(b2.children, function (c2) { c2.setAttribute("style", "stroke:var(--g-line)"); }); sv.appendChild(b2);
      // 13 V12e
      var z2 = "M666 202"; for (var x2 = 666, k2 = 0; x2 <= 734; x2 += 8.5, k2++) z2 += " L" + x2 + " " + (k2 % 2 ? 192 : 202);
      sv.appendChild(s("path", { d: z2, fill: "none", style: "stroke:var(--g-line)", "stroke-width": 3, "stroke-linejoin": "round" }));
      // 14 V7b
      ln(562, 312, 658, 312, { dash: "10 8", w: 4 }); ln(562, 334, 658, 334, { dash: "10 8", w: 4 });
      // 15 V13
      var cp = uid("rm13");
      sv.appendChild(s("defs", null, s("clipPath", { id: cp }, s("path", { d: "M824 128 L860 112 L898 112 L898 144 L860 144 Z" }))));
      var hatch = grp({ "clip-path": "url(#" + cp + ")" });
      for (var q = 0; q < 12; q++) hatch.appendChild(s("line", { x1: 810 + q * 9, y1: 150, x2: 840 + q * 9, y2: 106, style: "stroke:var(--g-line)", "stroke-width": 3 }));
      sv.appendChild(hatch);
      sv.appendChild(s("path", { d: "M824 128 L860 112 L900 112 M824 128 L860 144 L900 144", fill: "none", style: "stroke:var(--g-line)", "stroke-width": 3 }));
      ln(816, 128, 824, 128, { w: 3 });
      // vozidla
      sv.appendChild(G.car({ x: 64, y: 193, angle: 90, color: G.COLORS.blue }));
      sv.appendChild(G.car({ x: 330, y: 96, angle: -90, color: G.COLORS.green }));
      sv.appendChild(G.car({ x: 360, y: 160, angle: 90, color: G.COLORS.me }));
      sv.appendChild(G.car({ x: 635, y: 280, angle: 0, color: G.COLORS.grey }));
      sv.appendChild(G.pedestrian({ x: 760, y: 226, scale: 1.8 }));
      // hotspoty + halo
      var halo = s("rect", { class: "rm-halo", rx: 10 });
      var spots = grp({}), spotEls = {};
      RM_ITEMS.forEach(function (it) {
        var b = it.box;
        var padY = Math.max(6, (52 - b[3]) / 2);
        var r = s("rect", { class: "rm-hit rm-spot", x: b[0] - 4, y: b[1] - padY, width: b[2] + 8, height: b[3] + 2 * padY, "data-id": it.id, onclick: function () { select(it.id); } });
        spotEls[it.id] = r;
        spots.appendChild(r);
      });
      sv.appendChild(halo); sv.appendChild(spots);

      var chips = chipGroup("Vyberte značení (nebo klepněte do obrázku)", RM_ITEMS.map(function (it) { return { id: it.id, label: it.short }; }), sel, function (v) { select(v); }, "rm-chips");
      var detail = h("div", { class: "rm-detail", "aria-live": "polite" });
      var stageEl = h("div", { class: "w-stage rm-stage" }, sv);
      function scrollToSpot(id) {
        var sp = spotEls[id];
        if (!sp || stageEl.scrollWidth <= stageEl.clientWidth + 4) return;
        var rb = sp.getBoundingClientRect(), sb = stageEl.getBoundingClientRect();
        stageEl.scrollLeft += (rb.left + rb.width / 2) - (sb.left + sb.width / 2);
      }
      function select(id) {
        sel = id; chips.set(id);
        var it = RM_ITEMS.filter(function (x) { return x.id === id; })[0];
        var b = it.box;
        halo.setAttribute("x", b[0] - 6); halo.setAttribute("y", b[1] - 8); halo.setAttribute("width", b[2] + 12); halo.setAttribute("height", b[3] + 16);
        var d = L.signs[id] || {};
        L.clear(detail);
        var pills = h("div", { class: "rm-pills" });
        it.pills.forEach(function (p) {
          var lab = { ano: "ano", ne: "ne", podm: "s podmínkou" }[p[1]];
          pills.appendChild(h("div", { class: "rm-pill " + p[1] }, h("b", { text: p[0] + ": " + lab }), h("span", { html: p[2] })));
        });
        detail.appendChild(L.drawSign(id, 84));
        detail.appendChild(h("div", null,
          h("h4", null, d.name || it.short, h("span", { class: "rm-code", text: id.replace(/^V/, "V ") })),
          h("p", { text: d.meaning || "" }), pills,
          it.trap ? h("div", { class: "rm-trap", html: "<b>Chyták: </b>" + it.trap }) : null));
        scrollToSpot(id);
      }
      el.appendChild(stageEl);
      el.appendChild(h("p", { class: "w-note rm-hint", text: "Obrázek můžete posunout do strany; značení vyberete i tlačítky níže." }));
      el.appendChild(h("div", { class: "sg-controls" }, chips.el));
      el.appendChild(detail);
      select(sel);
      if (root.requestAnimationFrame) root.requestAnimationFrame(function () { scrollToSpot(sel); });
    }
  });

  /* =====================================================================
   * Widget: device-explorer – dopravní zařízení (Z) s kvízem
   * ===================================================================== */
  var DV_CODES = ["Z1", "Z2", "Z3", "Z4a", "Z4b", "Z4c", "Z4d", "Z4e", "Z9", "Z11a", "Z11b", "Z11c", "Z11d", "Z11e", "Z11f", "Z11g", "Z12"];
  L.widget("device-explorer", {
    title: "Dopravní zařízení – poznáte je?",
    mount: function (el, ctx, opts) {
      var codes = (opts && opts.codes) || DV_CODES;
      var mode = "browse", cur = codes[0], qn = 0, qok = 0;
      var modeCtl = chipGroup(null, [{ id: "browse", label: "Prohlížet" }, { id: "quiz", label: "Kvíz" }], mode, function (v) { mode = v; render(); });
      var body = h("div", { style: "margin-top:12px" });
      function short(code) { return (L.signs[code] && L.signs[code].name) || code; }
      function render() {
        L.clear(body);
        if (mode === "browse") {
          var grid = h("div", { class: "dv-grid" });
          var det = h("div", { class: "rm-detail", "aria-live": "polite" });
          codes.forEach(function (c) {
            grid.appendChild(h("button", { type: "button", class: "dv-item", "aria-pressed": c === cur ? "true" : "false", onclick: function () { cur = c; render(); } },
              L.drawSign(c, 56), h("b", { text: c.replace(/^Z/, "Z ") }), h("span", { text: short(c) })));
          });
          var d = L.signs[cur] || {};
          det.appendChild(L.drawSign(cur, 96));
          det.appendChild(h("div", null, h("h4", null, d.name || cur, h("span", { class: "rm-code", text: cur.replace(/^Z/, "Z ") })), h("p", { text: d.meaning || "" })));
          body.appendChild(grid); body.appendChild(det);
        } else {
          var pool = codes.filter(function (c) { return L.signs[c]; });
          var ans = pool[Math.floor(Math.random() * pool.length)];
          var opts2 = [ans];
          while (opts2.length < 3 && opts2.length < pool.length) {
            var c2 = pool[Math.floor(Math.random() * pool.length)];
            if (opts2.indexOf(c2) === -1 && L.signs[c2].meaning !== L.signs[ans].meaning) opts2.push(c2);
          }
          opts2.sort(function () { return Math.random() - .5; });
          var list = h("div", { class: "dv-quiz-opts" });
          var fb = h("p", { class: "w-note", "aria-live": "polite", text: qn ? "Skóre: " + qok + " / " + qn : "Co toto zařízení znamená?" });
          var next = h("button", { type: "button", class: "btn small", hidden: true, style: "margin-top:8px", text: "Další", onclick: render });
          opts2.forEach(function (c) {
            list.appendChild(h("button", { type: "button", class: "dv-opt", text: L.signs[c].meaning, onclick: function () {
              if (!next.hidden) return;
              qn++; if (c === ans) qok++;
              [].forEach.call(list.children, function (b, i) { if (opts2[i] === ans) b.classList.add("right"); else if (opts2[i] === c) b.classList.add("wrong"); });
              fb.textContent = (c === ans ? "Správně! " : "Chyba – je to " + short(ans) + ". ") + "Skóre: " + qok + " / " + qn;
              next.hidden = false;
            } }));
          });
          body.appendChild(h("div", { class: "dv-quiz" }, L.drawSign(ans, 120), h("div", null, fb, list, next)));
        }
      }
      el.appendChild(modeCtl.el);
      el.appendChild(body);
      render();
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
