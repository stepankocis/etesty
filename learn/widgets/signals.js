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
    var c = LAMP[color], G = root.Gfx, full = !shape || shape === "full", halo = color === "yellow" ? "amber" : color;
    if (G && G.ensureTextures) G.ensureTextures();
    function face(fill) {
      if (shape === "arrow") return s("path", { d: arrowShape(r), fill: fill, transform: rot ? "rotate(" + rot + ")" : null });
      if (shape === "ped") return pedIcon(0, 1, r / 13, fill);
      if (shape === "x") return s("path", { d: "M" + (-r * .55) + " " + (-r * .55) + " L" + (r * .55) + " " + (r * .55) + " M" + (r * .55) + " " + (-r * .55) + " L" + (-r * .55) + " " + (r * .55), stroke: fill, "stroke-width": r * 0.32, "stroke-linecap": "round" });
      if (shape === "down") return s("path", { d: "M0 " + (r * .62) + " L" + (-r * .55) + " " + (-r * .05) + " L" + (-r * .2) + " " + (-r * .05) + " L" + (-r * .2) + " " + (-r * .62) + " L" + (r * .2) + " " + (-r * .62) + " L" + (r * .2) + " " + (-r * .05) + " L" + (r * .55) + " " + (-r * .05) + " Z", fill: fill });
      return s("circle", { r: r, fill: fill });
    }
    function lens(on) { return full ? s("circle", { r: r, fill: "url(#g-lens-" + color + (on ? "" : "-off") + ") " + (on ? c.on : c.off) }) : face(on ? c.on : c.off); }
    var rays = grp({ class: "sg-lamp-rays", stroke: c.on, "stroke-width": 2.2, "stroke-linecap": "round" }); // „bliká“, jen když jsou animace vypnuté
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, r1 = r + 6, r2 = r + 11;
      rays.appendChild(s("line", { x1: Math.cos(a) * r1, y1: Math.sin(a) * r1, x2: Math.cos(a) * r2, y2: Math.sin(a) * r2 }));
    }
    function led() { return s("circle", { r: r, fill: "url(#g-led)" }); }
    var on = grp({ class: "sg-lamp-on" },
      full ? null : s("circle", { r: r, fill: "#0d0e11" }), s("circle", { r: r * 2.3, fill: "url(#g-glow-" + halo + ")", class: "sg-lamp-glow" }),
      full ? null : grp({ opacity: .55 }, face(c.on)), lens(true), led(),
      full ? s("circle", { r: r * .62, fill: "url(#g-glow-white)", opacity: .55 }) : null);
    var el = grp({ class: "sg-lamp", transform: "translate(" + cx + " " + cy + ")" },
      s("circle", { r: r + 3, fill: "#07080a" }), s("circle", { r: r + 2.2, fill: "none", stroke: "#3b4048", "stroke-width": .7 }), full ? null : s("circle", { r: r, fill: "#0d0e11" }), lens(false), led(),
      s("path", { d: "M" + (-r * .74) + " " + (-r * .3) + " A" + r * .8 + " " + r * .8 + " 0 0 1 " + r * .16 + " " + (-r * .78) + " A" + r * 1.05 + " " + r * 1.05 + " 0 0 0 " + (-r * .74) + " " + (-r * .3) + " Z", fill: "#fff", opacity: full ? .22 : .1 }), on, rays);
    return {
      g: el,
      set: function (st) { // off | on | blink | blink-alt
        el.setAttribute("class", "sg-lamp" + (st === "on" ? " is-on" : st === "blink" ? " is-blink" : st === "blink-alt" ? " is-blink alt" : ""));
      }
    };
  }
  /** Stínítko nad svítilnou (0, cy) o poloměru r. */
  function visor(cy, r, m) {
    var a = r + (m || 5), y = cy + r * .22, d = "M" + -a + " " + y + " A" + a + " " + a + " 0 0 1 " + a + " " + y + " L" + (a - 2.6) + " " + y;
    return grp(null, s("path", { d: d + " A" + (a - 2.6) + " " + r * .98 + " 0 0 0 " + (2.6 - a) + " " + y + " Z", fill: "#08090b" }), s("path", { d: "M" + -a + " " + y + " A" + a + " " + a + " 0 0 1 " + a + " " + y, fill: "none", stroke: "#4d535c", "stroke-width": .9 }));
  }
  /** Skříň pro jednu či více svítilen: černá plocha s bílým lemem a vystouplé komory. */
  function housing(x, y, w, hh, rx) {
    return grp(null, s("rect", { x: x + 2, y: y + 3, width: w, height: hh, rx: rx, fill: "#000", opacity: .22 }), s("rect", { x: x, y: y, width: w, height: hh, rx: rx, fill: "#15171b" }),
      s("rect", { x: x + 1.6, y: y + 1.6, width: w - 3.2, height: hh - 3.2, rx: rx - 1.2, fill: "none", stroke: "#f2f2f2", "stroke-width": 1.8 }));
  }
  /** Skříň návěstidla se svítilnami pod sebou. specs: [{color, shape, rot}] → {g, lamps[]} */
  function signalHead(x, y, specs, r, opts) {
    opts = opts || {};
    r = r || 16;
    var gap = r * 2 + 10, w = r * 2 + 16, hh = specs.length * gap + 6;
    var g = grp({ class: "sg-head", transform: "translate(" + x + " " + y + ")" });
    if (opts.backplate !== false) g.appendChild(housing(-w / 2 - 7, -7, w + 14, hh + 14, 10));
    specs.forEach(function (sp, i) {
      L.append(g, [s("rect", { x: -w / 2, y: i * gap + 3, width: w, height: gap - .8, rx: 5, fill: "url(#g-housing) #24272e" }), s("path", { d: "M" + (-w / 2 + 4) + " " + (i * gap + 3.6) + " h" + (w - 8), stroke: "#fff", "stroke-width": .7, opacity: .16 })]);
    });
    var lamps = specs.map(function (sp, i) {
      var cy = 3 + gap / 2 + i * gap, lp = lamp(0, cy, r, sp.color, sp.shape || "full", sp.rot);
      L.append(g, [lp.g, visor(cy, r)]);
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
    var aux = lamp(45, 21, 11, "green", "arrow"); aux.set("on");
    var g = grp({ transform: "translate(34 " + (50 - hd.height * 0.85 / 2) + ") scale(0.85)" }, hd.g, grp({}, housing(28, 1, 34, 40, 6), aux.g, grp({ transform: "translate(45 0)" }, visor(21, 11, 3.6))));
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
    el.appendChild(housing(10, 22, 80, mode === "s13" ? 40 : 66, 9));
    var a = lamp(31, 42, 11, "red"), b = lamp(69, 42, 11, "red");
    [a, b].forEach(function (l, i) { L.append(el, [l.g, grp({ transform: "translate(" + (i ? 69 : 31) + " 0)" }, visor(42, 11, 3.6))]); });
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
    L.append(el, [s("path", { d: "M53 12 L56 12 L72 84 L58 84 Z", fill: "#000", opacity: .2 }), s("path", { d: "M46 12 L48.5 12 L42 84 L35 84 Z", fill: "#fff", opacity: .28 }), s("ellipse", { cx: 50, cy: 12, rx: 6, ry: 2, fill: "#b53f10" }), s("path", { d: "M28 84 h44", stroke: "#8c2f0c", "stroke-width": 1.4, opacity: .6 }), s("path", { d: "M24 83.4 h52", stroke: "#fff", "stroke-width": .8, opacity: .3 })]);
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
    el.appendChild(s("rect", { x: 46, y: 80, width: 8, height: 16, fill: "url(#g-metal) #6c7380" }));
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
    var turn = side === "right" ? "translate(" + (2 * x) + " 0) scale(-1 1)" : null;
    L.append(el, [s("path", { d: "M" + (x + 3) + " 8 L" + (x + 7.3) + " 6.8 V95.3 H" + (x + 3) + " Z", fill: "#000", opacity: .16, transform: turn }), s("path", { d: "M" + (x - 6.4) + " 12.2 L" + (x - 3.8) + " 11.2 V95.3 H" + (x - 6.4) + " Z", fill: "#fff", opacity: color === "white" ? .9 : .3, transform: turn })]);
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
    L.append(el, [s("path", { d: "M14 74 Q22 63 34 59 Q50 53 66 58 Q50 57 36 64 Q24 70 18 80 Z", fill: "#fff", opacity: .3 }), s("path", { d: "M10 84 Q10 78 14 73 Q50 84 86 73 Q90 78 90 84 Z", fill: "#000", opacity: .22 })]);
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
      L.append(head, [G.backdrop({ w: 150, y: 292, h: 292 }), s("rect", { x: 48.5, y: 0, width: 7, height: 290, fill: "url(#g-metal)" })]);
      head.appendChild(signSlot);
      var fullHead = signalHead(52, 64, [{ color: "red" }, { color: "yellow" }, { color: "green" }], 22);
      var dirHead = signalHead(52, 64, [{ color: "red", shape: "arrow" }, { color: "yellow", shape: "arrow" }, { color: "green", shape: "arrow" }], 22);
      head.appendChild(fullHead.g); head.appendChild(dirHead.g);
      var auxLamp = lamp(0, 0, 14, "green", "arrow");
      var auxBox = grp({ transform: "translate(112 " + (64 + 3 + 27) + ")" },
        s("rect", { x: -32, y: -3, width: 16, height: 6, fill: "#2a2e35" }), housing(-20, -21, 40, 42, 7), auxLamp.g, visor(0, 14));
      var pedLamp = lamp(0, 0, 14, "yellow", "ped");
      var pedBox = grp({ transform: "translate(112 " + (64 + 3 + 27 + 108) + ")" },
        s("rect", { x: -32, y: -3, width: 16, height: 6, fill: "#2a2e35" }), housing(-20, -21, 40, 42, 7), pedLamp.g, visor(0, 14));
      head.appendChild(auxBox); head.appendChild(pedBox);
      var flashLbl = s("text", { x: 52, y: 264, "text-anchor": "middle", class: "tl-flash-label", text: "" });
      head.appendChild(flashLbl);

      // --- Scéna shora
      var scene = G.svg(400, 400, { label: "Křižovatka shora – vaše auto přijíždí zdola" });
      scene.classList.add("tl-scene");
      scene.appendChild(G.crossroad({ size: 400, road: 100, crossings: { n: true, e: true, w: true }, stop: { s: true } }));
      var mid = routeLayer(scene);
      var routeP = s("path", { class: "tl-route", fill: "none" });
      scene.appendChild(routeP);
      var cast = grp({ class: "tl-cast" }), run = 0, waiting = false, first = true;
      scene.appendChild(cast);
      /** Účastníci na výchozích místech. Při každé změně vznikají znovu, takže rozjetá animace předchozí situace skončí. */
      function setCast(sh, y) {
        var A = { me: G.car({ x: 225, y: y, color: G.COLORS.me, label: "Vy", blink: { left: "left", uturn: "left", right: "right" }[st.m] }) };
        if (sh.ped === "e") A.ped = G.pedestrian({ x: 270, y: 234, angle: 0, scale: 1.35 });
        if (sh.ped === "w") A.ped = G.pedestrian({ x: 130, y: 172, angle: 180, scale: 1.35, color: G.COLORS.teal });
        if (sh.oncoming) A.oncoming = G.car({ x: 175, y: 92, angle: 180, color: G.COLORS.blue });
        if (sh.fromLeft) A.fromLeft = G.car({ x: 52, y: 225, angle: 90, color: G.COLORS.green });
        if (sh.fromRight) A.fromRight = G.car({ x: 348, y: 175, angle: -90, color: G.COLORS.purple });
        L.clear(cast); cast.classList.remove("in"); cast.getBoundingClientRect(); cast.classList.add("in");
        ["ped", "oncoming", "fromLeft", "fromRight", "me"].forEach(function (k) { if (A[k]) cast.appendChild(A[k]); });
        return A;
      }
      function later(ms, fn) { var id = run; setTimeout(function () { if (id === run && el.isConnected) fn(); }, ms); }
      /** Stůj: auto dojede k čáře a zastaví. Volno: nejdřív projedou a projdou ti, kdo mají přednost, pak odbočí „Vy“. */
      function perform(v, canGo) {
        var sh = v.show || {}, halt = v.kind === "stop" || v.kind === "ready", still = first || reduced(), was = waiting;
        run++; first = false; waiting = halt;
        var A = setCast(sh, halt ? 283 : 300);
        if (halt) { if (!still && !was) G.drive(A.me, "M225 396 V283", 1500, { from: 90 }); return; }
        if (still || !canGo) return;
        if (A.ped) { var e = sh.ped === "e"; A.ped.setAttribute("transform", "translate(" + (e ? "270 268" : "130 134") + ") scale(1.35)"); }
        later(timer ? 200 : 700, function () {
          var wait = 0;
          if (A.ped) { G.walk(A.ped, e ? 270 : 130, e ? 130 : 268, 3700); wait = 1900; }
          if (A.oncoming) { G.drive(A.oncoming, "M175 92 V440", 2300, { stop: false, from: 40 }); if (st.m !== "straight") wait = Math.max(wait, 1300); }
          if (A.fromLeft) { G.drive(A.fromLeft, "M52 225 H440", 2300, { stop: false, from: 60 }); wait = Math.max(wait, 1500); }
          if (A.fromRight) { G.drive(A.fromRight, "M348 175 H-40", 2300, { stop: false, from: 60 }); wait = Math.max(wait, 1300); }
          later(wait, function () {
            var id = run;
            G.drive(A.me, "M225 300 L" + routes[st.m].slice(1).replace("L225 18", "L225 -40").replace("L392 225", "L440 225").replace("L8 175", "L-40 175").replace("L175 392", "L175 440"), { straight: 2100, right: 2500, left: 2800, uturn: 3600 }[st.m], { stop: false })
              .then(function () { if (id === run && !timer) later(900, function () { setCast(sh, 300); }); });
          });
        });
      }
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

      var CYCLE = [["red", 2800], ["redyellow", 1300], ["green", 4300], ["yellow", 1900]];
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
        var k = v.kind;
        var routeD = (p === "dir" && st.m !== "right") ? "" : routes[st.m];
        routeP.setAttribute("d", routeD || routes[st.m]);
        routeP.style.display = routeD ? "" : "none";
        routeP.setAttribute("class", "tl-route " + k);
        routeP.setAttribute("marker-end", "url(#" + mid + k + ")");
        stopX.style.display = k === "stop" || k === "ready" ? "" : "none";
        stopX.setAttribute("class", "tl-stopx " + k);
        perform(v, !!routeD);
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
      var fv = svgRoot("0 -34 280 312", "Železniční přejezd – pohled řidiče", "rx-front");
      L.append(fv, [G.backdrop({ w: 280, y: 184, h: 218 }), s("rect", { x: 0, y: 178, width: 280, height: 100, class: "g-grass" }),
        s("path", { d: "M122 192 L150 172 H194 L226 192 Z", class: "g-asphalt" }), // silnice za přejezdem
        s("rect", { x: 0, y: 188, width: 280, height: 21, class: "g-ballast" }), s("rect", { x: 0, y: 205, width: 280, height: 5, fill: "#000", opacity: .18 })]);
      var ties = "";
      for (var tie = 3; tie < 280; tie += 11) ties += "M" + tie + " 207 L" + (tie + (140 - tie) * .06) + " 190 h4.6 L" + (tie + 6) + " 207 Z ";
      fv.appendChild(s("path", { d: ties, fill: "#a39d93", class: "g-dimmable" }));
      fv.appendChild(s("path", { d: "M121.6 187.4 H226.4 L233 209 H113 Z", fill: "#494d53", class: "g-dimmable" })); // přejezdové panely
      fv.appendChild(s("path", { d: "M44 278 L113 209 L233 209 L304 278 Z", class: "g-asphalt" }));
      [[193.5, 1.5], [203, 2.2]].forEach(function (q) {
        L.append(fv, [s("path", { d: "M0 " + (q[0] + q[1] * .7) + " H280", stroke: "#1c1d20", "stroke-width": q[1] * 1.4, opacity: .8 }), s("path", { d: "M0 " + q[0] + " H280", stroke: "#7a6a5e", "stroke-width": q[1], class: "g-dimmable" }), s("path", { d: "M0 " + (q[0] - q[1] * .35) + " H280", stroke: "#e2e6ea", "stroke-width": q[1] * .45, class: "g-dimmable" })]);
      });
      fv.appendChild(s("path", { d: "M48.5 278 L117 209.6 H119 L52.5 278 Z M299.5 278 L229 209.6 H227 L295.5 278 Z", style: "fill:var(--g-line)" }));
      fv.appendChild(s("path", { d: "M172.6 278 L172.8 259 H175.2 L175.4 278 Z M173 247 L173.1 236 H174.9 L175 247 Z M173.2 229 V221 H174.8 V229 Z M173.4 216 V211 H174.6 V216 Z M150 172 L122 192 M194 172 L226 192", style: "fill:var(--g-line);stroke:var(--g-line);stroke-width:.4" }));
      var train = grp({ class: "rx-train" }, G.sideVehicle("railcar", { x: -5, y: 202, scale: 16, color: "#1f5fae" }), G.sideVehicle("railcar", { x: 285, y: 202, scale: 16, color: "#1f5fae" })); // dva motorové vozy, jedou vlevo
      var trainWrap = grp({}, train);
      fv.appendChild(trainWrap);
      // výstražník
      var post = grp({});
      L.append(post, [s("ellipse", { cx: 66, cy: 216, rx: 22, ry: 5, fill: "url(#g-soft)" }), s("rect", { x: 53, y: 208, width: 14, height: 7, rx: 1.5, fill: "#8d9298" }), s("rect", { x: 57, y: 34, width: 6, height: 176, fill: "url(#g-metal)" }), s("rect", { x: 57, y: 150, width: 6, height: 58, fill: "#f6f6f3" })]);
      [156, 172, 188].forEach(function (y) { post.appendChild(s("rect", { x: 57, y: y, width: 6, height: 8, fill: RED })); });
      L.append(post, [s("rect", { x: 61, y: 150, width: 2, height: 58, fill: "#000", opacity: .22 }), s("rect", { x: 57.6, y: 150, width: 1.3, height: 58, fill: "#fff", opacity: .5 })]);
      var crossG = crossSymbol(60, 34, 0.95);
      var boardG = grp({}, housing(28, 64, 64, 72, 9));
      var lA = lamp(44, 86, 11, "red"), lB = lamp(76, 86, 11, "red"), lW = lamp(60, 116, 9, "white");
      [[lA, 44, 86, 11], [lB, 76, 86, 11], [lW, 60, 116, 9]].forEach(function (q) { L.append(boardG, [q[0].g, grp({ transform: "translate(" + q[1] + " 0)" }, visor(q[2], q[3], 3.6))]); });
      var bell = grp({}, s("path", { d: "M62 141 h9", stroke: "#4c525a", "stroke-width": 2.6 }), s("path", { d: "M68 146 q0 -10 9 -10 q9 0 9 10 l2 4 h-22 z", fill: "url(#g-metal)" }), s("circle", { cx: 77, cy: 151, r: 2, fill: "#2a2e35" }));
      var waves = grp({ class: "rx-waves" }, s("path", { d: "M92 136 q6 7 0 14" }), s("path", { d: "M98 132 q9 11 0 22" }));
      bell.appendChild(waves);
      var stopSignG = grp({ transform: "translate(60 82)" }, smallPrioritySign("stop"));
      post.appendChild(crossG); post.appendChild(boardG); post.appendChild(bell); post.appendChild(stopSignG);
      fv.appendChild(post);
      // závora
      var barrier = grp({});
      L.append(barrier, [s("ellipse", { cx: 250, cy: 213, rx: 24, ry: 5, fill: "url(#g-soft)" }), s("rect", { x: 234, y: 205, width: 24, height: 8, rx: 1.5, fill: "#8d9298" }), s("rect", { x: 236, y: 156, width: 20, height: 52, rx: 3, fill: "#d9dce1", stroke: "#5b626b", "stroke-width": 1 }), s("rect", { x: 249, y: 157, width: 6.5, height: 50, fill: "#000", opacity: .16 }), s("rect", { x: 238, y: 176, width: 9, height: 24, rx: 1, fill: "none", stroke: "#8a919b", "stroke-width": .8 })]);
      var arm = grp({ class: "rx-arm" });
      var armBody = grp({ transform: "translate(-150 -4)" });
      for (var i = 0; i < 6; i++) armBody.appendChild(s("rect", { x: i * 25, y: 0, width: 25, height: 8, fill: i % 2 ? "#f4f4f0" : RED }));
      L.append(armBody, [s("rect", { x: 0, y: 0, width: 150, height: 2, fill: "#fff", opacity: .35 }), s("rect", { x: 0, y: 5.4, width: 150, height: 2.6, fill: "#000", opacity: .24 }), s("rect", { x: 148, y: -1, width: 26, height: 10, rx: 1.5, fill: "url(#g-metal)" }), s("rect", { x: 166, y: -5, width: 14, height: 18, rx: 2, fill: "#33383f" })]);
      var armLamps = [lamp(20, 4, 3.5, "red"), lamp(75, 4, 3.5, "red"), lamp(130, 4, 3.5, "red")];
      armLamps.forEach(function (lp) { armBody.appendChild(lp.g); });
      arm.appendChild(armBody);
      barrier.appendChild(arm);
      L.append(barrier, [s("circle", { cx: 246, cy: 166, r: 5.4, fill: "#2a2e35" }), s("circle", { cx: 246, cy: 166, r: 2.2, fill: "#aab1ba" })]);
      var arrowDir = s("path", { class: "rx-label", d: "", fill: "none", stroke: "#1b2230", "stroke-width": 2.4, "stroke-linecap": "round", style: "fill:none" });
      barrier.appendChild(arrowDir);
      fv.appendChild(barrier);
      var stateLbl = s("text", { x: 140, y: -15, "text-anchor": "middle", class: "rx-label", text: "" });
      fv.appendChild(stateLbl);

      // --- Pohled shora (přejezd výš, aby za ním bylo vidět kolonu)
      var tv = svgRoot("0 0 150 250", "Přejezd shora: pásmo 50 m a místo zastavení", "rx-top");
      L.append(tv, [s("rect", { x: 0, y: 0, width: 150, height: 250, class: "g-grass" }), s("rect", { x: 37, y: 0, width: 76, height: 250, class: "g-verge" }), s("rect", { x: 40, y: 0, width: 70, height: 250, class: "g-asphalt" })]);
      [51, 63, 87, 99].forEach(function (x) { tv.appendChild(s("path", { d: "M" + x + " 0 V250", class: "g-wear" })); });
      L.append(tv, [s("path", { d: "M75 0 V82 M75 116 V250", class: "g-line", "stroke-dasharray": "10 8" }), s("path", { d: "M43 0 V250 M107 0 V250", class: "g-line", "stroke-width": 1.4 }), G.track({ x: 97, y1: 0, y2: 150, gauge: 13, road: [40, 110], horizontal: true })]);
      [[16, 28, 13, 0], [136, 34, 12, 2], [17, 226, 14, 1], [18, 134, 8, 0], [135, 214, 11, 0]].forEach(function (t) { tv.appendChild(G.tree({ x: t[0], y: t[1], r: t[2], kind: t[3] })); });
      var zone = grp({}, s("rect", { x: 40, y: 112, width: 70, height: 110, class: "rx-zone" }),
        s("line", { x1: 30, y1: 222, x2: 120, y2: 222, class: "rx-zone-line" }),
        s("text", { x: 20, y: 167, class: "rx-small", "text-anchor": "middle", transform: "rotate(-90 20 163)", text: "50 m" }));
      tv.appendChild(zone);
      var speedSign = grp({ transform: "translate(130 170)" }, s("circle", { r: 14, fill: "#fff", stroke: RED, "stroke-width": 4 }),
        s("text", { x: 0, y: 4.5, "text-anchor": "middle", "font-size": 12, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: "50" }));
      tv.appendChild(speedSign);
      var tA = lamp(-3.6, 0, 2.4, "red"), tB = lamp(3.6, 0, 2.4, "red");
      var devDot = grp({ transform: "translate(133 131)" }, s("ellipse", { cx: 3, cy: 4, rx: 13, ry: 8, fill: "url(#g-soft)" }), s("rect", { x: -9.5, y: -6, width: 19, height: 12, rx: 3, fill: "#15171b", stroke: "#fff", "stroke-width": 1.2 }), tA.g, tB.g);
      tv.appendChild(devDot);
      var stopLine = grp({}, s("line", { x1: 76, y1: 0, x2: 110, y2: 0, class: "rx-stopline" }), s("text", { x: 57, y: 3, "text-anchor": "middle", class: "rx-stoptext", text: "STŮJ" }));
      tv.appendChild(stopLine);
      var queue = grp({}, G.car({ x: 93, y: 58, color: G.COLORS.grey, cls: "g-braking" }), G.car({ x: 93, y: 8, color: G.COLORS.red, cls: "g-braking" }));
      tv.appendChild(queue);
      var cast = grp({ class: "tl-cast" }), run = 0, first = true, halted = false;
      tv.appendChild(cast);
      // závora shora: rameno přes pravou polovinu vozovky, při zvedání se zkracuje
      var topArm = grp({ class: "rx-toparm" }), topBar = grp({ transform: "translate(0 117)" }, s("rect", { x: 111, y: -5, width: 9, height: 10, rx: 1.5, fill: "#d9dce1", stroke: "#5b626b", "stroke-width": .8 }), grp({ transform: "translate(113 0)" }, topArm));
      for (var ti = 0; ti < 6; ti++) topArm.appendChild(s("rect", { x: -6.5 * (ti + 1), y: -1.4, width: 6.5, height: 2.8, fill: ti % 2 ? "#f4f4f0" : RED }));
      tv.appendChild(topBar);
      var topTrain = grp({ class: "rx-train-top" }, G.tram({ x: 0, y: 97, angle: -90, scale: .95, color: "#1f5fae" }), G.tram({ x: 145, y: 97, angle: -90, scale: .95, color: "#1f5fae" }));
      tv.appendChild(topTrain);
      /** Vaše auto: k výstražníku dojede a zastaví, jinak přejezd plynule přejede (na 30 km/h pomaleji). */
      function perform(S, sy) {
        var halt = S.v.kind === "stop", look = S.stop === "view", still = first || reduced(), was = halted, id = ++run;
        first = false; halted = halt;
        function put(y) { var c = G.car({ x: 93, y: y, color: G.COLORS.me }); L.clear(cast); cast.classList.remove("in"); cast.getBoundingClientRect(); cast.classList.add("in"); cast.appendChild(c); return c; }
        var rest = halt || look ? sy + 24 : 228, me = put(rest);
        if (still) return;
        function cross(from) {
          return G.drive(me, "M93 " + from + " V-40", S.speed === 50 ? 2300 : 3600, { stop: false, from: look ? 0 : 60 }).then(function () { setTimeout(function () { if (id === run && el.isConnected) put(rest); }, 900); });
        }
        if (halt) { if (!was) G.drive(me, "M93 290 V" + rest, 1800, { from: 60 }); }
        else if (look) G.drive(me, "M93 290 V" + rest, 1800, { from: 60 }).then(function (ok) { setTimeout(function () { if (ok && id === run && el.isConnected) cross(rest); }, 1300); });
        else setTimeout(function () { if (id === run && el.isConnected) cross(rest); }, 700);
      }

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
        topBar.style.display = S.barrier === "none" ? "none" : "";
        topArm.style.transform = "scaleX(" + Math.max(.07, Math.cos(ang * Math.PI / 180)).toFixed(3) + ")";
        topTrain.style.display = S.train ? "" : "none";
        tA.set(S.red ? "blink" : "off"); tB.set(S.red ? "blink-alt" : "off");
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
        perform(S, sy);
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

  // --- Postava policisty je vykreslený model po_<pokyn>_<pohled> (100 jednotek = 1 m, počátek u nohou)
  var PO_BOX = "0 0 240 270";
  /** Ulice za policistou: pohled řidiče. */
  function poStreet(el, night) {
    L.append(el, [root.Gfx.backdrop({ w: 240, y: 176, h: 176, night: night }), s("rect", { x: 0, y: 172, width: 240, height: 14, class: "g-grass" + (night ? " po-dark" : "") }), s("rect", { x: 0, y: 183, width: 240, height: 3.4, class: "g-verge" + (night ? " po-dark" : "") }),
      s("rect", { x: 0, y: 186, width: 240, height: 84, class: "g-asphalt" + (night ? " po-dark" : "") }), s("path", { d: "M0 194 H240", style: "stroke:var(--g-line)", "stroke-width": 2.4, class: night ? "po-dark" : null })]);
  }
  function drawOfficer(view, gesture) {
    var out = grp({ class: "po-figure", transform: "translate(120 254) scale(.98)" }, s("ellipse", { cx: 4, cy: 1, rx: 42, ry: 8, fill: "url(#g-soft)" }), root.Gfx.sprite("po_" + gesture + "_" + view));
    function word(x, y, size) { out.appendChild(s("text", { x: x, y: y, "text-anchor": "middle", "font-size": size, "font-weight": 900, fill: "#1a2850", "font-family": "system-ui, sans-serif", "letter-spacing": ".04em", text: "POLICIE" })); }
    if (view === "back") word(0, -130, 7.6);
    if (view === "front") word(8.6, -131.5, 3.2);
    if (gesture === "terc") out.appendChild(stopDisc(-58, -233, 17));
    return out;
  }
  function stopDisc(x, y, r) {
    return grp({ transform: "translate(" + x + " " + y + ")" }, s("circle", { cx: 1, cy: 1.4, r: r, fill: "#000", opacity: .25 }),
      s("circle", { r: r, fill: RED }), s("circle", { r: r * .74, fill: "#fbfbf8" }), s("path", { d: "M" + -r * .7 + " " + -r * .7 + " A" + r + " " + r + " 0 0 1 " + r * .7 + " " + -r * .7 + " A" + r * 1.5 + " " + r * 1.5 + " 0 0 0 " + -r * .7 + " " + -r * .7 + " Z", fill: "#fff", opacity: .25 }),
      s("text", { x: 0, y: r * .2, "text-anchor": "middle", "font-size": r * .54, "font-weight": 900, fill: RED, "font-family": "system-ui, sans-serif", text: "STOP" }));
  }
  /** Policista shora (při angle 0 hledí nahoru); světlý kruh ho odliší od vozovky, šipka ukazuje směr pohledu. */
  function officerTop(gesture) {
    return grp({ class: "po-top" }, s("circle", { r: 31, fill: "#fff", opacity: .34 }), s("circle", { r: 31, fill: "none", stroke: "#fff", "stroke-width": 1.4, opacity: .8 }), s("path", { d: "M0 -38.5 L-7 -29 Q0 -31.6 7 -29 Z", fill: "#fff", stroke: "#1b2230", "stroke-width": 1 }),
      s("ellipse", { cx: 3, cy: 4, rx: 15, ry: 10, fill: "url(#g-soft)" }), grp({ transform: gesture === "arms" ? "translate(-3 0) scale(.31)" : "scale(.36)" }, root.Gfx.sprite("potop_" + gesture)));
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
      // rovně / vpravo z jednotlivých směrů
      var WAYS = { s: ["M202 271 V-40", "M202 271 V244 Q202 202 244 202 H400"], n: ["M158 89 V400", "M158 89 V116 Q158 158 116 158 H-40"], w: ["M89 202 H400", "M89 202 H116 Q158 202 158 244 V400"], e: ["M271 158 H-40", "M271 158 H244 Q202 158 202 116 V-40"] };
      var run = 0, faceNow = 0, first = true;
      function swapCar(k, blink) { // nové auto na místě starého: případná rozjetá jízda tím skončí
        var p = CARS[k], n = G.car({ x: p.x, y: p.y, angle: p.a, color: k === st.from ? G.COLORS.me : G.COLORS.grey, blink: blink });
        carEls[k].replaceWith(n); carEls[k] = n;
        return n;
      }
      function perform(v) { // policista se otočí; má-li vybraný řidič volno, projede
        var id = ++run, still = first || reduced(), from = faceNow, d = ((st.face - from + 540) % 360) - 180;
        first = false; faceNow = st.face;
        Object.keys(CARS).forEach(function (k) { swapCar(k, k === st.from && v.key === "right" ? "right" : null); });
        G.tween(offWrap, still || !d ? 0 : 420, function (q) { if (id === run) offWrap.setAttribute("transform", "translate(" + c + " " + c + ") rotate(" + (from + d * q * (2 - q)).toFixed(1) + ")"); });
        if (still || st.quiz || (v.key !== "go" && v.key !== "right")) return;
        setTimeout(function () {
          if (id !== run || !el.isConnected) return;
          selRing.style.opacity = 0; badges[st.from].style.opacity = 0;
          G.drive(carEls[st.from], WAYS[st.from][v.key === "right" ? 1 : 0], 2500, { stop: false }).then(function () { setTimeout(function () { if (id === run && el.isConnected) { swapCar(st.from); showMine(); } }, 700); });
        }, 900);
      }
      function showMine() { selRing.style.opacity = ""; Object.keys(badges).forEach(function (k) { badges[k].style.opacity = ""; }); }
      var figSvg = svgRoot(PO_BOX, "Policista z pohledu vybraného řidiče", "po-fig");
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
        showMine();
        L.clear(offWrap); offWrap.appendChild(officerTop(st.g));
        var hide = st.quiz === "ask";
        Object.keys(CARS).forEach(function (k) {
          var v = poVerdict(st.g, relOf(k, st.face));
          var b = badges[k];
          b.setAttribute("class", "po-badge " + (hide ? "info" : v.kind));
          b.style.display = hide ? "none" : "";
          b.querySelector("text").textContent = v.key === "right" ? "→" : V_ICON[v.kind];
        });
        var p = CARS[st.from];
        selRing.setAttribute("x", p.x - 20); selRing.setAttribute("y", p.y - 31);
        selRing.setAttribute("transform", p.a % 180 ? "rotate(90 " + p.x + " " + p.y + ")" : "");
        var rel = relOf(st.from, st.face);
        L.clear(figSvg); poStreet(figSvg); figSvg.appendChild(drawOfficer(rel, st.g));
        figCap.textContent = "Takto ho vidíte vy: " + { front: "čelem", back: "zády", left: "z boku (jeho levý bok)", right: "z boku (jeho pravý bok)" }[rel];
        var v = poVerdict(st.g, rel);
        perform(v);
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
        var sv = svgRoot(vbx || PO_BOX, title);
        poStreet(sv, title === "Za snížené viditelnosti");
        sv.appendChild(art);
        return h("figure", { class: "po-card" }, h("div", { class: "w-stage" }, sv), h("figcaption", null, h("b", { text: title }), h("span", { html: text })));
      }
      var dim = drawOfficer("front", "raise");
      dim.classList.add("is-dim");
      var swing = grp({ class: "po-swing" }, grp({ transform: "translate(0 -92)" }, G.glow(0, 0, 34, "red"), s("circle", { r: 6.4, fill: "#ff4b3c" }), s("circle", { r: 3, fill: "#ffd9d2" })));
      var night = grp(null, dim, s("path", { d: "M28 122 A92 92 0 0 1 212 122", class: "po-arc" }), grp({ transform: "translate(120 122)" }, swing));
      var sleeve = { stroke: "#1f2c50", "stroke-width": 13, "stroke-linecap": "round" };
      var carRear = grp({ transform: "translate(106 246) scale(.9)" }, s("ellipse", { cy: 6, rx: 128, ry: 12, fill: "url(#g-soft)" }),
        grp({ transform: "translate(100 -108)" }, grp({ class: "po-wave" }, s("line", Object.assign({ x1: 0, y1: 0, x2: 30, y2: -2 }, sleeve)), s("line", { x1: 32, y1: -2, x2: 42, y2: -2, stroke: "#f7f7f4", "stroke-width": 10, "stroke-linecap": "round" }))),
        G.sprite("carRear", "#dfe4ea"),
        s("path", { d: "M-88 -66 H88 L90 -52 H-90 Z", fill: "#1f5fbf" }), s("path", { d: "M-90 -52 H90 L90.5 -48 H-90.5 Z", fill: "#e5e11f" }), // pruhy policejního polepu
        s("text", { x: 0, y: -55, "text-anchor": "middle", "font-size": 11, "font-weight": 900, fill: "#fff", "font-family": "system-ui, sans-serif", "letter-spacing": ".1em", text: "POLICIE" }),
        s("rect", { x: -33, y: -81.8, width: 66, height: 13.4, rx: 1.2, fill: "#f7f8f6" }), s("rect", { x: -33, y: -81.8, width: 7, height: 13.4, rx: 1.2, fill: "#1f4fae" }), s("text", { x: 4, y: -71.2, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: "#15181d", "font-family": "system-ui, sans-serif", text: "7P2 0158" }),
        s("rect", { x: -50, y: -170, width: 100, height: 10, rx: 4, fill: "#12305f" }), s("rect", { x: -12, y: -170, width: 24, height: 10, fill: "#c9d2de" }),
        grp({ class: "g-beacon" }, grp({ class: "g-beacon-l" }, G.glow(-32, -165, 34, "blue"), s("rect", { x: -47, y: -168, width: 32, height: 6, rx: 2, fill: "#cfe4ff" })), grp({ class: "g-beacon-r" }, G.glow(32, -165, 34, "blue"), s("rect", { x: 15, y: -168, width: 32, height: 6, rx: 2, fill: "#cfe4ff" }))),
        s("rect", { x: -40, y: -139, width: 80, height: 22, rx: 3, fill: "#0b0c0f", stroke: "#2d333c", "stroke-width": 1 }),
        s("text", { x: 0, y: -121.6, "text-anchor": "middle", "font-size": 19, "font-weight": 900, fill: "#ff3b2c", "font-family": "system-ui, sans-serif", "letter-spacing": ".12em", class: "po-led", text: "STOP" }));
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
      rc(557.5, 206, 105, 166, "g-curb");
      sv.appendChild(G.road({ x: 0, y: 48, w: 900, h: 160 })); rc(560, 200, 100, 172, "g-asphalt");
      [[-20, 262, 190, 104, 0], [708, 262, 168, 104, 1]].forEach(function (q) { sv.appendChild(G.house({ x: q[0], y: q[1], w: q[2], h: q[3], flat: !!q[4] })); });
      [[206, 270, 19, 0], [236, 338, 24, 1], [300, 276, 16, 2], [356, 330, 26, 0], [424, 274, 18, 1], [486, 334, 22, 2], [516, 268, 13, 0], [690, 340, 15, 1], [888, 258, 14, 0], [70, 8, 13, 1], [186, 6, 11, 0], [318, 8, 12, 2], [470, 6, 13, 0], [606, 8, 11, 1], [700, 6, 12, 0], [846, 8, 13, 2]].forEach(function (t) { sv.appendChild(G.tree({ x: t[0], y: t[1], r: t[2], kind: t[3] })); });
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
      sv.appendChild(G.pedestrian({ x: 760, y: 214, scale: 1.2, stand: true }));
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
