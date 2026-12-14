/* learn/widgets/rules-b.js – vlastník: agent rules-b.
 * Widgety: lights-chooser, rescue-lane, zone-explorer, towing-check, load-overhang,
 * accident-steps, pedestrian-crossing, traffic-hierarchy.
 * Při načtení se jen registruje (žádný DOM) – vše se kreslí až v mount().
 * Zdroj pravdy: správné odpovědi v questions.json a zákon 361/2000 Sb. (§ 26, 30–36, 39–41, 45–47, 52–58, 75–76). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;
  var h = L.h, s = L.s;

  /* =====================================================================
   * Společné pomocníky
   * ===================================================================== */
  var uidN = 0;
  function uid(p) { uidN += 1; return (p || "rb") + uidN + Math.random().toString(36).slice(2, 6); }
  function svgRoot(vb, label, cls) {
    return s("svg", { viewBox: vb, class: "g-svg rb-svg " + (cls || ""), role: "img", "aria-label": label, preserveAspectRatio: "xMidYMid meet" });
  }
  function grp(attrs) {
    var el = s("g", attrs);
    for (var i = 1; i < arguments.length; i++) L.append(el, arguments[i]);
    return el;
  }
  function reduced() { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function txt(x, y, t, o) {
    o = o || {};
    return s("text", { x: x, y: y, "text-anchor": o.anchor || "middle", "font-size": o.size || 12, "font-weight": o.weight || 700,
      fill: o.fill || "currentColor", class: o.cls || null, "font-family": "system-ui, sans-serif", text: t });
  }

  /** Skupina přepínacích tlačítek. items: [{id, label}] */
  function chipGroup(label, items, value, onChange) {
    var wrap = h("div", { class: "rb-ctl" });
    if (label) wrap.appendChild(h("span", { class: "rb-ctl-label", text: label }));
    var row = h("div", { class: "w-chips", role: "group", "aria-label": label || "" });
    var btns = {};
    items.forEach(function (it) {
      var b = h("button", { type: "button", class: "w-chip", "aria-pressed": it.id === value ? "true" : "false", text: it.label,
        onclick: function () { set(it.id); onChange(it.id); } });
      btns[it.id] = b; row.appendChild(b);
    });
    wrap.appendChild(row);
    function set(id) { value = id; Object.keys(btns).forEach(function (k) { btns[k].setAttribute("aria-pressed", k === String(id) ? "true" : "false"); }); }
    return { el: wrap, set: set, get: function () { return value; } };
  }
  /** Zapínací tlačítko (checkbox jako chip). */
  function toggleChip(label, value, onChange) {
    var b = h("button", { type: "button", class: "w-chip rb-toggle", "aria-pressed": value ? "true" : "false" },
      h("span", { class: "rb-tick", "aria-hidden": "true" }), h("span", { text: label }));
    b.addEventListener("click", function () { value = !value; b.setAttribute("aria-pressed", value ? "true" : "false"); onChange(value); });
    return { el: b, get: function () { return value; }, set: function (v) { value = v; b.setAttribute("aria-pressed", v ? "true" : "false"); } };
  }
  function slider(label, min, max, step, value, fmt, onInput) {
    var out = h("output", { text: fmt(value) });
    var inp = h("input", { type: "range", min: min, max: max, step: step, value: value, "aria-label": label });
    inp.addEventListener("input", function () { out.textContent = fmt(Number(inp.value)); onInput(Number(inp.value)); });
    return { el: h("label", { class: "w-slider" }, h("span", null, label + ": ", out)), input: inp, wrap: function () { this.el.appendChild(inp); return this.el; } };
  }
  function mkSlider(label, min, max, step, value, fmt, onInput) { var sl = slider(label, min, max, step, value, fmt, onInput); return sl.wrap(); }

  /** Seznam kontrol: rows [{ok: true|false|null, title, text}] */
  function checkList(el, rows) {
    L.clear(el);
    rows.forEach(function (r) {
      var cls = r.ok === true ? "ok" : r.ok === false ? "bad" : "info";
      var icon = r.ok === true ? "✓" : r.ok === false ? "✕" : "i";
      el.appendChild(h("li", { class: "rb-check " + cls },
        h("span", { class: "rb-check-icon", "aria-hidden": "true", text: icon }),
        h("div", null, h("b", { html: r.title }), r.text ? h("span", { html: r.text }) : null)));
    });
  }

  /* =====================================================================
   * 1) lights-chooser – jaká světla musí / smí svítit
   * ===================================================================== */
  var LAMPS = [
    { id: "obrys", name: "Obrysová světla" },
    { id: "potk", name: "Potkávací světla" },
    { id: "dalk", name: "Dálková světla" },
    { id: "drl", name: "Světla pro denní svícení" },
    { id: "mlhaP", name: "Přední mlhová světla" },
    { id: "mlhaZ", name: "Zadní mlhové světlo" },
    { id: "vystr", name: "Výstražná světla (všechny směrovky)" }
  ];
  var STATE_LABEL = { on: "musí svítit", alt: "svítí", may: "smí", off: "nesvítí", no: "nesmí" };

  /** Logika podle § 31, § 32, § 33 odst. 2, § 26 odst. 3. Vrací {lamps:{id:{st, why}}, notes:[]}. */
  function lightsLogic(c) {
    var fogW = c.weather === "mlha" || c.weather === "snih" || c.weather === "husty";
    var RV = c.time === "noc" || c.place === "tunel" || fogW;
    var lit = c.place === "obec-lit" || c.place === "tunel";
    var stopped = c.sit === "porucha" || c.sit === "parkoviste";
    var R = {}, notes = [];
    function set(id, st, why) { R[id] = { st: st, why: why }; }

    if (c.sit === "parkoviste") {
      LAMPS.forEach(function (l) { set(l.id, "off", "Na parkovišti nemusí stojící vozidlo svítit (§ 33 odst. 2 na parkovišti neplatí)."); });
      notes.push("Mimo parkoviště by stojící vozidlo za snížené viditelnosti (mimo obec, nebo v obci, kde tvoří překážku) muselo mít obrysová nebo parkovací světla aspoň na straně ke středu silnice.");
      return { lamps: R, notes: notes, RV: RV };
    }
    if (c.sit === "porucha") {
      set("vystr", "on", "Nouzové stání: výstražná světla musí svítit nejméně do doby, než umístíte výstražný trojúhelník (§ 26 odst. 3).");
      if (RV) set("obrys", "on", "Vozidlo stojící za snížené viditelnosti mimo obec nebo tam, kde tvoří překážku: obrysová (nebo parkovací) světla aspoň na straně ke středu silnice (§ 33 odst. 2).");
      else set("obrys", "off", "Za nesnížené viditelnosti stojící vozidlo svítit nemusí.");
      set("potk", "off", "Při stání se potkávací světla nevyžadují.");
      set("dalk", "off", "Při stání ne.");
      set("drl", "off", "Svítí jen za jízdy.");
      set("mlhaP", "off", "Při stání ne.");
      set("mlhaZ", "off", "Při stání se nevyžaduje.");
      notes.push("Výstražný trojúhelník na okraj vozovky nejméně " + (c.place === "dalnice" ? "<b>100 m</b> za vozidlem (dálnice)." : "<b>50 m</b> za vozidlem" + (c.place.indexOf("obec") === 0 ? " – v obci může být, vyžadují-li to okolnosti, i blíž." : ", na dálnici 100 m.")));
      notes.push("Než vystoupíte na silnici, oblečte reflexní vestu.");
      if (c.place === "tunel") notes.push("V tunelu navíc vypnout motor i nezávislé topení a oznámit zastavení policii nebo dohledu tunelu (§ 46).");
      return { lamps: R, notes: notes, RV: RV };
    }

    // jízda
    if (!RV) {
      if (c.drl) {
        set("drl", "alt", "Za nesnížené viditelnosti stačí samotná světla pro denní svícení – bez obrysových (§ 32 odst. 1).");
        set("obrys", "off", "Nemusí – svítí denní svícení. (Místo něj můžete mít obrysová + potkávací.)");
        set("potk", "off", "Nemusí – svítí denní svícení. (Místo něj můžete mít obrysová + potkávací.)");
      } else {
        set("drl", "off", "Vozidlo jimi není vybaveno.");
        set("obrys", "on", "Za jízdy vždy obrysová + potkávací, nemá-li auto denní svícení (§ 32 odst. 1).");
        set("potk", "on", "Za jízdy vždy obrysová + potkávací, nemá-li auto denní svícení (§ 32 odst. 1).");
      }
      set("dalk", "off", "Za nesnížené viditelnosti je nepotřebujete; nikoho nesmíte oslnit.");
    } else {
      set("obrys", "on", "Snížená viditelnost: obrysová + potkávací nebo dálková (§ 32 odst. 2).");
      set("potk", "on", c.place === "tunel" ? "V tunelu je vždy snížená viditelnost – potkávací musí svítit." : "Snížená viditelnost: obrysová + potkávací (nebo dálková, kde smíte).");
      set("drl", c.drl ? "no" : "off", c.drl ? "Denní svícení jen za nesnížené viditelnosti – teď nestačí." : "Vozidlo jimi není vybaveno.");
      if (lit) set("dalk", "no", c.place === "tunel" ? "V osvětleném tunelu ne – vozovka je dostatečně a souvisle osvětlena." : "Vozovka je dostatečně a souvisle osvětlena – dálková nesmíte (§ 32 odst. 3).");
      else if (c.sit === "protijede") set("dalk", "no", "Oslnili byste řidiče protijedoucího vozidla – přepněte na potkávací.");
      else if (c.sit === "zavozidlem") set("dalk", "no", "Oslnili byste řidiče vozidla před vámi (přes zrcátka).");
      else set("dalk", "may", "Smíte je užít místo potkávacích, pokud nikoho neoslníte" + (fogW ? " – v mlze či sněžení se ale světlo odráží zpět a výhled spíš zhorší." : "."));
    }
    if (fogW) {
      set("mlhaP", "may", "Přední mlhová smíte užít jen za mlhy, sněžení nebo hustého deště (§ 32 odst. 4).");
      set("mlhaZ", "on", "Za mlhy, sněžení nebo hustého deště musí zadní mlhové světlo svítit vždy (§ 32 odst. 4).");
    } else {
      set("mlhaP", "no", "Jen za mlhy, sněžení nebo hustého deště.");
      set("mlhaZ", "no", "Jen za mlhy, sněžení nebo hustého deště – jinak oslňuje řidiče za vámi.");
    }
    if (c.sit === "brzdi") set("vystr", "on", "Musíte náhle snížit rychlost nebo zastavit (konec kolony) – upozorněte výstražnými světly (§ 31 odst. 3).");
    else set("vystr", "off", "Jen když hrozí nebezpečí, např. při náhlém zpomalení nebo nouzovém stání.");

    if (c.sit === "protijede" || c.sit === "zavozidlem") notes.push("Chcete-li upozornit předjížděného řidiče, smíte krátce bliknout dálkovými (i v obci). Houkačku k tomu jen mimo obec.");
    if (c.place === "tunel") notes.push("Tunel se pro světla posuzuje jako snížená viditelnost i v poledne.");
    if (RV && c.time === "den") notes.push("I ve dne je snížená viditelnost, když kvůli počasí nerozeznáte vozidla a předměty dost zřetelně.");
    if (RV) notes.push("Zastavíte-li před železničním přejezdem, nesmíte užít ani potkávací světla, pokud byste jimi oslnili řidiče v protisměru.");
    return { lamps: R, notes: notes, RV: RV };
  }

  // kontrolky (podle obrázků v testu)
  function telltale(kind, on) {
    var col = { obrys: "#36c46b", potk: "#36c46b", dalk: "#3f86ff", mlhaP: "#36c46b", mlhaZ: "#ff9a1f" }[kind];
    var c = on ? col : "currentColor";
    var g = grp({ class: "rb-tt" + (on ? " on" : ""), fill: "none", stroke: c, "stroke-width": 2.2, "stroke-linecap": "round" });
    if (kind === "obrys") {
      g.appendChild(s("path", { d: "M-4 -6 A6 6 0 0 0 -4 6 Z M4 -6 A6 6 0 0 1 4 6 Z" }));
      g.appendChild(s("path", { d: "M-9 -5 h-5 M-9 0 h-5 M-9 5 h-5 M9 -5 h5 M9 0 h5 M9 5 h5" }));
    } else if (kind === "mlhaZ") {
      g.appendChild(s("path", { d: "M-2 -7 A7 7 0 0 0 -2 7 Z" }));
      g.appendChild(s("path", { d: "M3 -5 h9 M3 0 h9 M3 5 h9 M7 -9 q3 4.5 0 9 q-3 4.5 0 9" }));
    } else {
      g.appendChild(s("path", { d: "M1 -7 A7 7 0 0 1 1 7 Z" }));
      if (kind === "dalk") g.appendChild(s("path", { d: "M-3 -5 h-9 M-3 -1.7 h-9 M-3 1.7 h-9 M-3 5 h-9" }));
      else g.appendChild(s("path", { d: "M-3 -5 l-9 3 M-3 -1.5 l-9 3 M-3 2 l-9 3 M-3 5.5 l-9 3" }));
      if (kind === "mlhaP") g.appendChild(s("path", { d: "M-7 -9 q3 4.5 0 9 q-3 4.5 0 9" }));
    }
    return g;
  }

  function drawCarFront(cx, ids) {
    var body = "#e8742a", dark = "#b45412";
    var g = grp({ class: "rb-carview" });
    g.appendChild(s("ellipse", { cx: cx, cy: 252, rx: 118, ry: 8, fill: "rgba(0,0,0,.28)" }));
    g.appendChild(s("rect", { x: cx - 98, y: 226, width: 28, height: 30, rx: 5, fill: "#1e2127" }));
    g.appendChild(s("rect", { x: cx + 70, y: 226, width: 28, height: 30, rx: 5, fill: "#1e2127" }));
    g.appendChild(s("path", { d: "M" + (cx - 72) + " 152 L" + (cx - 58) + " 104 Q" + (cx - 55) + " 97 " + (cx - 47) + " 97 L" + (cx + 47) + " 97 Q" + (cx + 55) + " 97 " + (cx + 58) + " 104 L" + (cx + 72) + " 152 Z", fill: dark }));
    g.appendChild(s("path", { d: "M" + (cx - 61) + " 148 L" + (cx - 50) + " 107 L" + (cx + 50) + " 107 L" + (cx + 61) + " 148 Z", fill: "#9cc7de" }));
    g.appendChild(s("path", { d: "M" + (cx - 105) + " 238 L" + (cx - 108) + " 186 Q" + (cx - 104) + " 160 " + (cx - 80) + " 151 L" + (cx + 80) + " 151 Q" + (cx + 104) + " 160 " + (cx + 108) + " 186 L" + (cx + 105) + " 238 Q" + (cx + 105) + " 247 " + (cx + 96) + " 247 L" + (cx - 96) + " 247 Q" + (cx - 105) + " 247 " + (cx - 105) + " 238 Z", fill: body }));
    g.appendChild(s("rect", { x: cx - 116, y: 150, width: 14, height: 9, rx: 3, fill: dark }));
    g.appendChild(s("rect", { x: cx + 102, y: 150, width: 14, height: 9, rx: 3, fill: dark }));
    g.appendChild(s("rect", { x: cx - 36, y: 196, width: 72, height: 18, rx: 6, fill: "#2a2e35" }));
    g.appendChild(s("rect", { x: cx - 30, y: 221, width: 60, height: 14, rx: 2, fill: "#fff", stroke: "#2a2e35", "stroke-width": 1 }));
    g.appendChild(s("rect", { x: cx - 30, y: 221, width: 8, height: 14, fill: "#2f5fbf" }));
    [-1, 1].forEach(function (side) {
      var x0 = side < 0 ? cx - 99 : cx + 47;
      g.appendChild(s("rect", { x: x0, y: 169, width: 52, height: 22, rx: 9, fill: "#dfe6ee", stroke: "#8a919c", "stroke-width": 1 }));
      // směrovka (vnější roh)
      var ix = side < 0 ? x0 + 2 : x0 + 38;
      g.appendChild(s("rect", { x: ix, y: 172, width: 12, height: 7, rx: 3, class: "rb-lamp rb-ind", "data-l": "vystr" }));
      // obrysové
      var ox = side < 0 ? x0 + 9 : x0 + 43;
      g.appendChild(s("circle", { cx: ox, cy: 185, r: 3.2, class: "rb-lamp rb-pos", "data-l": "obrys" }));
      // hlavní světlomet
      var hx = side < 0 ? x0 + 32 : x0 + 20;
      g.appendChild(s("circle", { cx: hx, cy: 180, r: 16, class: "rb-glow rb-glow-head", "data-l": "potk dalk", fill: "url(#" + ids.glowW + ")" }));
      g.appendChild(s("circle", { cx: hx, cy: 180, r: 8, class: "rb-lamp rb-head", "data-l": "potk dalk" }));
      // denní svícení – LED pás
      g.appendChild(s("rect", { x: x0 + 6, y: 194, width: 40, height: 4, rx: 2, class: "rb-lamp rb-drl", "data-l": "drl" }));
      // mlhovky
      var fx = side < 0 ? cx - 78 : cx + 78;
      g.appendChild(s("circle", { cx: fx, cy: 225, r: 13, class: "rb-glow", "data-l": "mlhaP", fill: "url(#" + ids.glowY + ")" }));
      g.appendChild(s("circle", { cx: fx, cy: 225, r: 6.5, class: "rb-lamp rb-fog", "data-l": "mlhaP" }));
    });
    g.appendChild(txt(cx, 278, "zepředu", { size: 13, cls: "rb-cap" }));
    return g;
  }
  function drawCarRear(cx, ids) {
    var body = "#e8742a", dark = "#b45412";
    var g = grp({ class: "rb-carview" });
    g.appendChild(s("ellipse", { cx: cx, cy: 252, rx: 118, ry: 8, fill: "rgba(0,0,0,.28)" }));
    g.appendChild(s("rect", { x: cx - 98, y: 226, width: 28, height: 30, rx: 5, fill: "#1e2127" }));
    g.appendChild(s("rect", { x: cx + 70, y: 226, width: 28, height: 30, rx: 5, fill: "#1e2127" }));
    g.appendChild(s("path", { d: "M" + (cx - 70) + " 152 L" + (cx - 56) + " 104 Q" + (cx - 53) + " 97 " + (cx - 45) + " 97 L" + (cx + 45) + " 97 Q" + (cx + 53) + " 97 " + (cx + 56) + " 104 L" + (cx + 70) + " 152 Z", fill: dark }));
    g.appendChild(s("path", { d: "M" + (cx - 58) + " 146 L" + (cx - 48) + " 108 L" + (cx + 48) + " 108 L" + (cx + 58) + " 146 Z", fill: "#86b3cc" }));
    g.appendChild(s("path", { d: "M" + (cx - 105) + " 238 L" + (cx - 108) + " 186 Q" + (cx - 104) + " 160 " + (cx - 80) + " 151 L" + (cx + 80) + " 151 Q" + (cx + 104) + " 160 " + (cx + 108) + " 186 L" + (cx + 105) + " 238 Q" + (cx + 105) + " 247 " + (cx + 96) + " 247 L" + (cx - 96) + " 247 Q" + (cx - 105) + " 247 " + (cx - 105) + " 238 Z", fill: body }));
    g.appendChild(s("rect", { x: cx - 30, y: 196, width: 60, height: 14, rx: 2, fill: "#fff", stroke: "#2a2e35", "stroke-width": 1 }));
    g.appendChild(s("rect", { x: cx - 30, y: 196, width: 8, height: 14, fill: "#2f5fbf" }));
    g.appendChild(s("rect", { x: cx - 100, y: 218, width: 200, height: 20, rx: 8, fill: dark }));
    [-1, 1].forEach(function (side) {
      var x0 = side < 0 ? cx - 100 : cx + 46;
      g.appendChild(s("rect", { x: x0, y: 168, width: 54, height: 22, rx: 7, fill: "#5a1513" }));
      g.appendChild(s("rect", { x: x0 + 3, y: 171, width: 34, height: 16, rx: 5, class: "rb-lamp rb-tail", "data-l": "obrys" }));
      var ix = side < 0 ? x0 + 39 : x0 + 3;
      if (side > 0) { g.lastChild.setAttribute("x", x0 + 17); }
      g.appendChild(s("rect", { x: ix, y: 171, width: 12, height: 16, rx: 4, class: "rb-lamp rb-ind", "data-l": "vystr" }));
    });
    // zadní mlhové světlo – vlevo (na straně ke středu silnice)
    g.appendChild(s("circle", { cx: cx - 72, cy: 228, r: 14, class: "rb-glow", "data-l": "mlhaZ", fill: "url(#" + ids.glowR + ")" }));
    g.appendChild(s("rect", { x: cx - 82, y: 223, width: 20, height: 10, rx: 4, class: "rb-lamp rb-rfog", "data-l": "mlhaZ" }));
    g.appendChild(txt(cx, 278, "zezadu", { size: 13, cls: "rb-cap" }));
    return g;
  }

  L.widget("lights-chooser", {
    title: "Která světla rozsvítit?",
    mount: function (el, ctx) {
      var G = ctx.gfx;
      var st = { time: "den", place: "mimo", weather: "jasno", sit: "jizda", drl: true };
      var ids = { glowW: uid("gw"), glowY: uid("gy"), glowR: uid("gr"), fog: uid("fg") };
      var wrap = h("div", { class: "rb-lights" });
      el.appendChild(wrap);

      var ctl = h("div", { class: "rb-ctls" });
      var cTime = chipGroup("Doba", [{ id: "den", label: "Den" }, { id: "noc", label: "Noc (soumrak–svítání)" }], st.time, function (v) { st.time = v; upd(); });
      var cPlace = chipGroup("Kde", [{ id: "mimo", label: "Silnice mimo obec" }, { id: "dalnice", label: "Dálnice" }, { id: "obec-lit", label: "Obec – osvětlená ulice" }, { id: "obec-dark", label: "Obec – neosvětlená" }, { id: "tunel", label: "Tunel" }], st.place, function (v) { st.place = v; upd(); });
      var cWeather = chipGroup("Počasí", [{ id: "jasno", label: "Jasno" }, { id: "dest", label: "Slabý déšť" }, { id: "husty", label: "Hustý déšť" }, { id: "mlha", label: "Mlha" }, { id: "snih", label: "Sněžení" }], st.weather, function (v) { st.weather = v; upd(); });
      var cSit = chipGroup("Situace", [{ id: "jizda", label: "Jedu, volná silnice" }, { id: "protijede", label: "Proti mně jede auto" }, { id: "zavozidlem", label: "Jedu za autem" }, { id: "brzdi", label: "Náhle brzdím – konec kolony" }, { id: "porucha", label: "Stojím – porucha na silnici" }, { id: "parkoviste", label: "Stojím na parkovišti" }], st.sit, function (v) { st.sit = v; upd(); });
      var tDrl = toggleChip("Auto má světla pro denní svícení", st.drl, function (v) { st.drl = v; upd(); });
      [cTime, cPlace, cWeather, cSit].forEach(function (c) { ctl.appendChild(c.el); });
      ctl.appendChild(h("div", { class: "rb-ctl" }, h("span", { class: "rb-ctl-label", text: "Vozidlo" }), h("div", { class: "w-chips" }, tDrl.el)));
      wrap.appendChild(ctl);

      // hlavní obraz
      var svg = svgRoot("0 0 640 300", "Auto zepředu a zezadu s rozsvícenými světly podle zvolených podmínek");
      var defs = s("defs", null,
        s("radialGradient", { id: ids.glowW }, s("stop", { offset: "0", "stop-color": "#fffbe0", "stop-opacity": ".95" }), s("stop", { offset: "1", "stop-color": "#fff6c0", "stop-opacity": "0" })),
        s("radialGradient", { id: ids.glowY }, s("stop", { offset: "0", "stop-color": "#fff3b0", "stop-opacity": ".9" }), s("stop", { offset: "1", "stop-color": "#ffe27a", "stop-opacity": "0" })),
        s("radialGradient", { id: ids.glowR }, s("stop", { offset: "0", "stop-color": "#ff5040", "stop-opacity": ".95" }), s("stop", { offset: "1", "stop-color": "#ff2a1a", "stop-opacity": "0" })));
      svg.appendChild(defs);
      var sky = s("rect", { x: 0, y: 0, width: 640, height: 300, class: "rb-sky" });
      var ground = s("rect", { x: 0, y: 200, width: 640, height: 100, class: "rb-ground" });
      var deco = grp({ class: "rb-deco" });
      svg.appendChild(sky); svg.appendChild(ground); svg.appendChild(deco);
      svg.appendChild(drawCarFront(170, ids));
      svg.appendChild(drawCarRear(470, ids));
      var weather = grp({ class: "rb-weather", "pointer-events": "none" });
      svg.appendChild(weather);
      var stage = h("div", { class: "w-stage rb-lights-stage" }, svg);
      wrap.appendChild(stage);

      // pruh s dosvitem (pohled shora)
      var strip = svgRoot("0 0 640 96", "Pohled shora: dosvit světel a okolní provoz");
      wrap.appendChild(h("div", { class: "w-stage rb-strip" }, strip));

      // kontrolky
      var dash = svgRoot("0 0 300 40", "Kontrolky na palubní desce", "rb-dash");
      wrap.appendChild(h("div", { class: "rb-dash-row" }, h("span", { class: "rb-ctl-label", text: "Kontrolky" }), dash));

      var list = h("ul", { class: "rb-lamp-list", "aria-live": "polite" });
      var notes = h("ul", { class: "rb-notes" });
      wrap.appendChild(list); wrap.appendChild(notes);

      function lampShown(stt) { return stt === "on" || stt === "alt"; }

      function drawDeco() {
        L.clear(deco); L.clear(weather);
        var night = st.time === "noc", tun = st.place === "tunel";
        svg.setAttribute("class", "g-svg rb-svg rb-scene " + (night || tun ? "is-night" : "is-day"));
        if (tun) {
          deco.appendChild(s("path", { d: "M0 0 H640 V200 H0 Z", fill: "#262a31" }));
          deco.appendChild(s("path", { d: "M-20 210 Q320 -40 660 210 L660 0 L-20 0 Z", fill: "#3a3f47" }));
          for (var i = 0; i < 8; i++) deco.appendChild(s("rect", { x: 40 + i * 80, y: 40 + Math.abs(3.5 - i) * 14, width: 26, height: 5, rx: 2.5, fill: "#ffe9a8", opacity: .9 }));
        } else if (st.place === "obec-lit" || st.place === "obec-dark") {
          [[20, 90, 70], [100, 120, 60], [540, 100, 80], [600, 70, 60]].forEach(function (b) {
            deco.appendChild(s("rect", { x: b[0], y: 200 - b[2], width: b[1] - 30, height: b[2], class: "rb-house" }));
          });
          if (st.place === "obec-lit") [320, 90, 560].forEach(function (x) {
            deco.appendChild(s("rect", { x: x - 2, y: 110, width: 4, height: 92, fill: "#6c7380" }));
            deco.appendChild(s("path", { d: "M" + x + " 112 h16", stroke: "#6c7380", "stroke-width": 4, "stroke-linecap": "round" }));
            if (night) deco.appendChild(s("circle", { cx: x + 16, cy: 118, r: 26, fill: "url(#" + ids.glowY + ")" }));
            deco.appendChild(s("rect", { x: x + 10, y: 113, width: 12, height: 5, rx: 2, fill: night ? "#fff1b3" : "#c9ced6" }));
          });
        } else {
          deco.appendChild(s("path", { d: "M0 200 Q120 150 260 185 T640 170 V200 H0 Z", class: "rb-hill" }));
          if (st.place === "dalnice") {
            deco.appendChild(s("path", { d: "M0 196 H640", stroke: "#a9b0ba", "stroke-width": 5 }));
            for (var p = 10; p < 640; p += 40) deco.appendChild(s("rect", { x: p, y: 196, width: 4, height: 10, fill: "#8a919c" }));
          }
        }
        if (night && !tun) {
          [[60, 30], [210, 22], [380, 40], [600, 26], [520, 14]].forEach(function (p) { deco.appendChild(s("circle", { cx: p[0], cy: p[1], r: 1.4, fill: "#fff", opacity: .8 })); });
          deco.appendChild(s("circle", { cx: 300, cy: 40, r: 11, fill: "#f2efe2", opacity: .9 }));
        }
        // počasí
        if (st.weather === "mlha") {
          weather.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 300, fill: night ? "#9aa2ad" : "#f2f4f6", opacity: night ? .34 : .55 }));
        } else if (st.weather === "dest" || st.weather === "husty") {
          var n = st.weather === "husty" ? 90 : 30;
          for (var k = 0; k < n; k++) {
            var x = (k * 73) % 640, y = (k * 47) % 280;
            weather.appendChild(s("line", { x1: x, y1: y, x2: x - 5, y2: y + 14, stroke: night ? "#9fb4d0" : "#6f8fb5", "stroke-width": 1.4, opacity: .7 }));
          }
          if (st.weather === "husty") weather.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 300, fill: "#c7d0db", opacity: .22 }));
        } else if (st.weather === "snih") {
          for (var q = 0; q < 80; q++) weather.appendChild(s("circle", { cx: (q * 67) % 640, cy: (q * 53) % 290, r: 2.2, fill: "#fff", opacity: .9 }));
          weather.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 300, fill: "#e8edf2", opacity: .25 }));
        }
      }

      function drawStrip(res) {
        L.clear(strip);
        var night = st.time === "noc" || st.place === "tunel";
        strip.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 96, class: "g-grass" }));
        strip.appendChild(s("rect", { x: 0, y: 14, width: 640, height: 68, class: "g-asphalt" }));
        strip.appendChild(s("line", { x1: 0, y1: 48, x2: 640, y2: 48, class: "g-line", "stroke-dasharray": "16 12" }));
        if (night) strip.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 96, fill: "#0b1020", opacity: .35 }));
        var L_ = res.lamps, cones = grp({ class: "rb-cones" });
        var stopped = st.sit === "porucha" || st.sit === "parkoviste";
        var x0 = 70, y = 66;
        if (!stopped) {
          if (lampShown(L_.dalk.st) || L_.dalk.st === "may") {
            cones.appendChild(s("path", { d: "M" + x0 + " " + (y - 6) + " L" + (x0 + 520) + " " + (y - 30) + " L" + (x0 + 520) + " " + (y + 18) + " L" + x0 + " " + (y + 6) + " Z", class: "rb-cone dalk" + (L_.dalk.st === "may" ? " may" : "") }));
          }
          if (lampShown(L_.potk.st)) {
            cones.appendChild(s("path", { d: "M" + x0 + " " + (y - 6) + " L" + (x0 + 210) + " " + (y - 18) + " L" + (x0 + 250) + " " + (y + 14) + " L" + x0 + " " + (y + 6) + " Z", class: "rb-cone potk" }));
          }
          if (L_.mlhaP.st === "may") cones.appendChild(s("path", { d: "M" + x0 + " " + (y - 8) + " L" + (x0 + 110) + " " + (y - 24) + " L" + (x0 + 110) + " " + (y + 16) + " L" + x0 + " " + (y + 8) + " Z", class: "rb-cone fog" }));
        }
        strip.appendChild(cones);
        var me = G.car({ x: 50, y: y, angle: 90, color: G.COLORS.me, blink: L_.vystr.st === "on" ? "both" : null });
        strip.appendChild(me);
        if (L_.mlhaZ.st === "on") strip.appendChild(s("circle", { cx: 29, cy: y - 6, r: 6, fill: "url(#" + ids.glowR + ")" }));
        if (st.sit === "protijede") strip.appendChild(G.car({ x: 470, y: 31, angle: -90, color: G.COLORS.blue }));
        if (st.sit === "zavozidlem") strip.appendChild(G.car({ x: 190, y: 66, angle: 90, color: G.COLORS.green }));
        if (st.sit === "brzdi") { strip.appendChild(G.car({ x: 160, y: 66, angle: 90, color: G.COLORS.grey })); strip.appendChild(G.car({ x: 215, y: 66, angle: 90, color: G.COLORS.red })); }
        if (st.sit === "porucha") {
          // trojúhelník je ZA vozidlem – vozidlo stojí vpravo
          me.setAttribute("transform", "translate(560 " + y + ") rotate(90)");
          strip.appendChild(grp({ transform: "translate(" + (560 - (st.place === "dalnice" ? 500 : 250)) + " 74)" },
            s("path", { d: "M0 -9 L8 6 L-8 6 Z", fill: "none", stroke: "#d43a2f", "stroke-width": 2.6, "stroke-linejoin": "round" })));
          strip.appendChild(txt(560 - (st.place === "dalnice" ? 500 : 250) / 2, 80, st.place === "dalnice" ? "≥ 100 m" : "≥ 50 m", { size: 11, fill: "#ffffff" }));
        }
        if (st.sit === "parkoviste") {
          strip.appendChild(txt(150, 40, "P", { size: 20, fill: "#ffffff" }));
        }
      }

      function upd() {
        var res = lightsLogic(st);
        drawDeco();
        // rozsvícení lamp v obraze
        svg.querySelectorAll("[data-l]").forEach(function (n) {
          var keys = n.getAttribute("data-l").split(" ");
          var on = false, may = false, high = false;
          keys.forEach(function (k) {
            var r = res.lamps[k]; if (!r) return;
            if (lampShown(r.st)) { on = true; if (k === "dalk") high = true; }
            if (r.st === "may") may = true;
          });
          n.classList.toggle("on", on);
          n.classList.toggle("may", !on && may);
          n.classList.toggle("high", high);
          n.classList.toggle("blink", on && keys[0] === "vystr");
        });
        drawStrip(res);
        // kontrolky
        L.clear(dash);
        ["obrys", "potk", "dalk", "mlhaP", "mlhaZ"].forEach(function (k, i) {
          var t = telltale(k, lampShown(res.lamps[k].st));
          t.setAttribute("transform", "translate(" + (30 + i * 60) + " 20)");
          dash.appendChild(t);
        });
        // seznam
        L.clear(list);
        LAMPS.forEach(function (l) {
          var r = res.lamps[l.id];
          list.appendChild(h("li", { class: "rb-lamp-row st-" + r.st },
            h("span", { class: "rb-lamp-dot", "aria-hidden": "true" }),
            h("b", { text: l.name }),
            h("span", { class: "rb-state", text: STATE_LABEL[r.st] }),
            h("span", { class: "rb-why", html: r.why })));
        });
        L.clear(notes);
        res.notes.forEach(function (n) { notes.appendChild(h("li", { html: n })); });
      }
      upd();
    }
  });

  /* =====================================================================
   * 2) rescue-lane – záchranářská ulička
   * ===================================================================== */
  L.widget("rescue-lane", {
    title: "Záchranářská ulička",
    mount: function (el, ctx) {
      var G = ctx.gfx;
      var lanes = 2, moves = [], busy = false;
      var LW = 46, TOP = 34, SH = 36;
      var wrap = h("div", { class: "rb-rescue" });
      el.appendChild(wrap);
      var cLanes = chipGroup("Počet pruhů v jednom směru", [{ id: 2, label: "2 pruhy" }, { id: 3, label: "3 pruhy" }], 2, function (v) { lanes = v; build(); });
      wrap.appendChild(h("div", { class: "rb-ctls" }, cLanes.el));
      wrap.appendChild(h("p", { class: "w-note", text: "Kolona zpomaluje a stojí. Kam má uhnout každý pruh, aby vznikla ulička pro sanitku? Vozidla jedou zleva doprava – jejich levá strana je nahoře." }));
      var stage = h("div", { class: "w-stage" });
      var laneCtl = h("div", { class: "rb-lane-ctl" });
      var btnGo = h("button", { type: "button", class: "btn primary small", text: "Pustit sanitku" });
      var btnReset = h("button", { type: "button", class: "btn small", text: "Znovu" });
      var result = h("div", { class: "w-result", role: "status", "aria-live": "polite", hidden: true });
      wrap.appendChild(stage); wrap.appendChild(laneCtl);
      wrap.appendChild(h("div", { class: "btn-row rb-btns" }, btnGo, btnReset));
      wrap.appendChild(result);

      var svg, laneGroups = [], amb;
      function laneName(i) {
        if (lanes === 2) return i === 0 ? "Levý pruh" : "Pravý pruh";
        return ["Levý pruh", "Prostřední pruh", "Pravý pruh"][i];
      }
      function build() {
        moves = []; for (var i = 0; i < lanes; i++) moves.push(0);
        result.hidden = true; busy = false;
        var H = TOP + lanes * LW + SH;
        svg = svgRoot("0 0 640 " + H, "Dálnice s " + lanes + " pruhy, kolona stojících vozidel");
        svg.appendChild(s("rect", { x: 0, y: 0, width: 640, height: H, class: "g-grass" }));
        // střední dělicí pás se svodidlem
        svg.appendChild(s("rect", { x: 0, y: 0, width: 640, height: TOP - 8, class: "rb-median" }));
        svg.appendChild(s("path", { d: "M0 " + (TOP - 10) + " H640", stroke: "#a9b0ba", "stroke-width": 3 }));
        svg.appendChild(txt(8, 15, "střední dělicí pás", { anchor: "start", size: 11, weight: 600, cls: "rb-cap" }));
        svg.appendChild(s("rect", { x: 0, y: TOP - 8, width: 640, height: lanes * LW + 8 + SH - 6, class: "g-asphalt" }));
        svg.appendChild(s("line", { x1: 0, y1: TOP - 4, x2: 640, y2: TOP - 4, class: "g-line" }));
        for (var k = 1; k < lanes; k++) svg.appendChild(s("line", { x1: 0, y1: TOP + k * LW, x2: 640, y2: TOP + k * LW, class: "g-line", "stroke-dasharray": "18 14" }));
        var yS = TOP + lanes * LW;
        svg.appendChild(s("line", { x1: 0, y1: yS + 2, x2: 640, y2: yS + 2, class: "g-line" }));
        svg.appendChild(txt(8, yS + 24, "krajnice (zpevněná – „nouzový pruh“)", { anchor: "start", size: 11, weight: 600, fill: "#ffffff" }));
        laneGroups = [];
        var cols = [G.COLORS.blue, G.COLORS.grey, G.COLORS.red, G.COLORS.green, G.COLORS.white, G.COLORS.yellow, G.COLORS.teal, G.COLORS.purple];
        for (var i2 = 0; i2 < lanes; i2++) {
          var lg = grp({ class: "rb-lane-cars" });
          var cy = TOP + i2 * LW + LW / 2;
          [150, 250, 350, 450, 560].forEach(function (x, j) {
            if (i2 === lanes - 1 && j === 2) lg.appendChild(G.truck({ x: x + 10, y: cy, angle: 90 }));
            else lg.appendChild(G.car({ x: x + (i2 % 2) * 22, y: cy, angle: 90, color: cols[(i2 * 3 + j) % cols.length] }));
          });
          svg.appendChild(lg);
          laneGroups.push(lg);
        }
        amb = grp({ class: "rb-amb" });
        var ambCar = G.car({ x: 0, y: 0, angle: 0, color: G.COLORS.ambulance, beacon: true });
        amb.appendChild(ambCar);
        amb.appendChild(s("rect", { x: -10, y: 4, width: 20, height: 3, fill: "#d43a2f", transform: "" }));
        amb.setAttribute("transform", "translate(30 " + (TOP + LW) + ") rotate(90)");
        svg.appendChild(amb);
        L.clear(stage); stage.appendChild(svg);
        // ovládání pruhů
        L.clear(laneCtl);
        for (var i3 = 0; i3 < lanes; i3++) (function (i) {
          var bl = h("button", { type: "button", class: "w-chip", "aria-pressed": "false", text: "↑ uhnout vlevo" });
          var br = h("button", { type: "button", class: "w-chip", "aria-pressed": "false", text: "↓ uhnout vpravo" });
          function setMove(m) {
            if (busy) return;
            moves[i] = moves[i] === m ? 0 : m;
            bl.setAttribute("aria-pressed", moves[i] === -1 ? "true" : "false");
            br.setAttribute("aria-pressed", moves[i] === 1 ? "true" : "false");
            laneGroups[i].style.transform = "translateY(" + (moves[i] * 13) + "px)";
            result.hidden = true;
          }
          bl.addEventListener("click", function () { setMove(-1); });
          br.addEventListener("click", function () { setMove(1); });
          laneCtl.appendChild(h("div", { class: "rb-lane-row" }, h("b", { text: laneName(i) }), h("div", { class: "w-chips" }, bl, br)));
        })(i3);
      }
      function check() {
        var want = lanes === 2 ? [-1, 1] : [-1, 1, 1];
        if (moves.some(function (m) { return m === 0; })) return { ok: false, msg: "Uhnout musí všechny pruhy – stojící auto uprostřed by uličku zablokovalo." };
        for (var i = 0; i < lanes; i++) if (moves[i] !== want[i]) {
          if (lanes === 3 && i === 1) return { ok: false, msg: "Při třech pruzích vzniká ulička mezi nejlevějším pruhem a pruhem vedle něj. Prostřední pruh proto uhýbá doprava, ne doleva." };
          if (i === 0) return { ok: false, msg: "Levý pruh uhýbá doleva – k dělicímu pásu (smí i na něj najet)." };
          return { ok: false, msg: "Pravý pruh uhýbá doprava – smí najet i na krajnici." };
        }
        return { ok: true, msg: lanes === 2 ? "Správně: levý pruh vlevo, pravý vpravo – ulička je mezi nimi." : "Správně: nejlevější pruh vlevo, ostatní vpravo – ulička je mezi levým a prostředním pruhem." };
      }
      btnGo.addEventListener("click", function () {
        if (busy) return;
        var r = check();
        busy = true;
        var y = TOP + LW;
        var d = r.ok ? "M-30 " + y + " L680 " + y : "M-30 " + y + " L95 " + y;
        G.animateAlong(amb, d, r.ok ? 3200 : 1400).then(function () {
          busy = false;
          result.hidden = false;
          result.className = "w-result " + (r.ok ? "good" : "bad");
          result.textContent = r.msg + (r.ok ? "" : " Sanitka neprojede.");
        });
      });
      btnReset.addEventListener("click", function () { build(); });
      build();
      wrap.appendChild(h("ul", { class: "rb-notes" },
        h("li", { html: "Uličku tvořte <b>hned, jak kolona zpomaluje</b> – ne až když uslyšíte sirénu." }),
        h("li", { html: "Platí na dálnici a silnici pro motorová vozidla s nejméně dvěma pruhy v jednom směru (§ 41 odst. 8)." }),
        h("li", { html: "Do uličky smí jen vozidla s právem přednostní jízdy, správce komunikace a vozidla odstraňující následky nehody." })));
    }
  });

  /* =====================================================================
   * 3) zone-explorer – obytná, pěší a sdílená zóna
   * ===================================================================== */
  function zoneSign(kind, end) {
    var code = { obytna: "IZ5", pesi: "IZ6", sdilena: "IZ10" }[kind] + (end ? "b" : "a");
    var d = L.signs[code];
    if (d && d.draw) { try { return d.draw(96); } catch (e) { /* vlastní kresba níže */ } }
    var svg = s("svg", { viewBox: "0 0 80 100", width: 72, height: 90, role: "img", "aria-label": "Značka " + code });
    svg.appendChild(s("rect", { x: 2, y: 2, width: 76, height: 96, rx: 6, fill: "#1f5fae", stroke: "#fff", "stroke-width": 2.5 }));
    svg.appendChild(s("rect", { x: 9, y: 9, width: 62, height: kind === "sdilena" ? 82 : 62, rx: 3, fill: kind === "sdilena" ? "#1f5fae" : "#fff" }));
    var ink = kind === "sdilena" ? "#fff" : "#1b2230";
    if (kind === "obytna") {
      svg.appendChild(s("path", { d: "M14 40 L26 30 L38 40 V52 H14 Z", fill: ink }));       // dům
      svg.appendChild(s("circle", { cx: 50, cy: 31, r: 3, fill: ink }));                    // dospělý
      svg.appendChild(s("path", { d: "M50 35 V48 M50 48 l-3 9 M50 48 l3 9 M45 40 h10", stroke: ink, "stroke-width": 2.4 }));
      svg.appendChild(s("circle", { cx: 62, cy: 41, r: 2.3, fill: ink }));                  // dítě
      svg.appendChild(s("path", { d: "M62 44 V52 M62 52 l-2 6 M62 52 l2 6", stroke: ink, "stroke-width": 2 }));
      svg.appendChild(s("circle", { cx: 40, cy: 60, r: 3, fill: ink }));                    // míč
      svg.appendChild(s("rect", { x: 16, y: 58, width: 18, height: 8, rx: 3, fill: ink }));  // auto
    } else if (kind === "pesi") {
      svg.appendChild(s("circle", { cx: 34, cy: 24, r: 4, fill: ink }));
      svg.appendChild(s("path", { d: "M34 29 V48 M34 48 l-5 14 M34 48 l5 14 M27 36 h14", stroke: ink, "stroke-width": 3.2 }));
      svg.appendChild(s("circle", { cx: 50, cy: 36, r: 3, fill: ink }));
      svg.appendChild(s("path", { d: "M50 40 V52 M50 52 l-3 10 M50 52 l3 10 M45 45 h10 M41 36 l4 9", stroke: ink, "stroke-width": 2.6 }));
      svg.appendChild(txt(40, 86, "zásobování", { size: 8, fill: "#fff" }));
    } else {
      svg.appendChild(txt(40, 24, "ZÓNA", { size: 12, fill: "#fff" }));
      svg.appendChild(s("rect", { x: 14, y: 33, width: 22, height: 10, rx: 3, fill: "none", stroke: "#fff", "stroke-width": 2 }));
      svg.appendChild(s("circle", { cx: 50, cy: 40, r: 4, fill: "none", stroke: "#fff", "stroke-width": 1.8 }));
      svg.appendChild(s("circle", { cx: 62, cy: 40, r: 4, fill: "none", stroke: "#fff", "stroke-width": 1.8 }));
      svg.appendChild(s("path", { d: "M50 40 L55 33 L62 40 M55 33 h4", stroke: "#fff", "stroke-width": 1.8, fill: "none" }));
      svg.appendChild(s("circle", { cx: 24, cy: 52, r: 3, fill: "#fff" }));
      svg.appendChild(s("path", { d: "M24 56 V68 M24 68 l-4 10 M24 68 l4 10 M19 60 h10", stroke: "#fff", "stroke-width": 2.6 }));
      svg.appendChild(s("circle", { cx: 56, cy: 68, r: 12, fill: "#fff", stroke: "#d43a2f", "stroke-width": 3.5 }));
      svg.appendChild(txt(56, 72.5, "20", { size: 11, fill: "#1b2230" }));
    }
    if (end) svg.appendChild(s("path", { d: "M8 92 L72 8", stroke: "#d43a2f", "stroke-width": 5, "stroke-linecap": "round" }));
    return svg;
  }

  var ZONES = {
    obytna: { name: "Obytná zóna", rows: [
      { id: "speed", ok: true, t: "Nejvýše 20 km/h", d: "Řidič dbá zvýšené ohleduplnosti k chodcům, nesmí je ohrozit a v případě nutnosti zastaví." },
      { id: "walk", ok: true, t: "Chodci smějí po celé šířce", d: "…ale musí vozidlům umožnit jízdu." },
      { id: "kids", ok: true, t: "Děti si smějí hrát na ulici", d: "Jen v obytné zóně. I hrající si děti musí vozidlům umožnit jízdu." },
      { id: "park", ok: true, t: "Stát jen na parkovišti", d: "Stání mimo místa označená jako parkoviště je zakázané." },
      { id: "stop", ok: true, t: "Zastavit smíte i mimo parkoviště", d: "Krátké zastavení (vystoupení, vyložení) je dovoleno." },
      { id: "entry", ok: false, t: "Vjezd jen vyznačeným vozidlům", d: "Neplatí – do obytné zóny smí kdokoli." },
      { id: "exit", ok: true, t: "Při výjezdu dát přednost všem", d: "Vjíždíte-li ze zóny na jinou silnici, dáváte přednost všem na ní (§ 23)." }
    ] },
    pesi: { name: "Pěší zóna", rows: [
      { id: "speed", ok: true, t: "Nejvýše 20 km/h", d: "Ne 10 km/h. Chodce nesmíte ohrozit; v případě nutnosti zastavit." },
      { id: "walk", ok: true, t: "Chodci smějí po celé šířce", d: "…ale musí vozidlům umožnit jízdu." },
      { id: "kids", ok: false, t: "Děti si smějí hrát na ulici", d: "Ne – hry dětí jsou dovoleny jen v obytné zóně." },
      { id: "park", ok: true, t: "Stát jen na parkovišti", d: "Stání jen na místech označených jako parkoviště." },
      { id: "stop", ok: true, t: "Zastavit smíte i mimo parkoviště", d: "Smí-li vozidlo do zóny vjet, smí i krátce zastavit." },
      { id: "entry", ok: true, t: "Vjezd jen vyznačeným vozidlům", d: "Jen vozidla uvedená ve spodní části značky (např. zásobování)." },
      { id: "exit", ok: true, t: "Při výjezdu dát přednost všem", d: "Platí jako u obytné zóny (§ 23)." }
    ] },
    sdilena: { name: "Sdílená zóna", rows: [
      { id: "speed", ok: true, t: "Nejvýše 20 km/h", d: "Všichni účastníci dbají zvýšené ohleduplnosti a nesmějí ostatní ohrozit." },
      { id: "walk", ok: true, t: "Chodci (i cyklisté) smějí po celé šířce", d: "Přijíždí-li vozidlo s právem přednostní jízdy, musí mu chodci uvolnit prostor." },
      { id: "kids", ok: false, t: "Děti si smějí hrát na ulici", d: "Ne – jen v obytné zóně." },
      { id: "park", ok: true, t: "Stát jen na parkovišti", d: "Motorová vozidla jen na parkovišti, kola a jiná nemotorová vozidla na místech k tomu určených." },
      { id: "stop", ok: true, t: "Zastavit smíte i mimo parkoviště", d: "Zákon ve sdílené zóně omezuje jen stání." },
      { id: "tram", ok: true, t: "Tramvaj má vždy přednost", d: "Řidiče tramvaje nesmí nikdo ani omezit." },
      { id: "entry", ok: false, t: "Vjezd jen vyznačeným vozidlům", d: "Neplatí – zóna je určena všem účastníkům provozu." }
    ] }
  };

  L.widget("zone-explorer", {
    title: "Průzkumník zón",
    mount: function (el, ctx) {
      var G = ctx.gfx;
      var zone = "obytna", active = null;
      var wrap = h("div", { class: "rb-zones" });
      el.appendChild(wrap);
      var cZone = chipGroup("Zóna", [{ id: "obytna", label: "Obytná" }, { id: "pesi", label: "Pěší" }, { id: "sdilena", label: "Sdílená" }], zone, function (v) { zone = v; active = null; draw(); });
      wrap.appendChild(h("div", { class: "rb-ctls" }, cZone.el));
      var grid = h("div", { class: "rb-zone-grid" });
      var signBox = h("div", { class: "rb-zone-signs" });
      var stage = h("div", { class: "w-stage rb-zone-stage" });
      var rowsBox = h("div", { class: "rb-zone-rows", role: "list" });
      var detail = h("p", { class: "rb-zone-detail", "aria-live": "polite" });
      grid.appendChild(h("div", { class: "rb-zone-left" }, signBox, stage));
      grid.appendChild(h("div", null, h("p", { class: "w-note", text: "Klepněte na pravidlo – ve scéně se zvýrazní, čeho se týká." }), rowsBox, detail));
      wrap.appendChild(grid);

      function scene() {
        var svg = svgRoot("0 0 420 300", ZONES[zone].name + " – pohled shora");
        var paved = zone === "pesi";
        svg.appendChild(s("rect", { x: 0, y: 0, width: 420, height: 300, class: "g-grass" }));
        // domy
        [[10, 10, 90, 60], [120, 10, 80, 56], [320, 10, 90, 64], [10, 230, 110, 60], [300, 236, 110, 54]].forEach(function (b) {
          svg.appendChild(s("rect", { x: b[0], y: b[1], width: b[2], height: b[3], rx: 4, class: "rb-roof" }));
          svg.appendChild(s("path", { d: "M" + b[0] + " " + (b[1] + b[3] / 2) + " H" + (b[0] + b[2]), class: "rb-ridge" }));
        });
        // ulice – v zónách bez obrubníků: jednolitá plocha
        svg.appendChild(s("rect", { x: 0, y: 86, width: 420, height: 130, class: paved ? "rb-paving" : "rb-shared" }));
        if (paved) for (var i = 0; i < 420; i += 28) svg.appendChild(s("path", { d: "M" + i + " 86 V216", class: "rb-pave-line" }));
        else svg.appendChild(s("path", { d: "M0 100 H420 M0 202 H420", class: "rb-gutter" }));
        // stromy
        [[230, 40], [270, 262], [150, 258]].forEach(function (t) { svg.appendChild(s("circle", { cx: t[0], cy: t[1], r: 16, class: "rb-tree" })); });
        var items = {};
        // parkovací stání
        var park = grp({ class: "rb-z rb-z-park" });
        [[250, 92], [282, 92], [314, 92]].forEach(function (p) {
          park.appendChild(s("rect", { x: p[0], y: p[1], width: 28, height: 46, rx: 2, class: "rb-bay" }));
        });
        park.appendChild(txt(266, 134, "P", { size: 14, fill: "#ffffff" }));
        park.appendChild(G.car({ x: 296, y: 115, angle: 0, color: G.COLORS.blue }));
        svg.appendChild(park); items.park = park;
        // tramvaj (sdílená)
        if (zone === "sdilena") {
          var tr = grp({ class: "rb-z rb-z-tram" });
          tr.appendChild(grp({ class: "g-rails" }, s("line", { x1: 0, y1: 182, x2: 420, y2: 182 }), s("line", { x1: 0, y1: 196, x2: 420, y2: 196 })));
          tr.appendChild(G.tram({ x: 330, y: 189, angle: -90 }));
          svg.appendChild(tr); items.tram = tr;
        }
        // auto jede 20
        var drive = grp({ class: "rb-z rb-z-speed" });
        drive.appendChild(G.car({ x: 120, y: zone === "sdilena" ? 158 : 175, angle: 90, color: G.COLORS.me }));
        drive.appendChild(grp({ transform: "translate(120 " + (zone === "sdilena" ? 132 : 149) + ")" },
          s("circle", { r: 11, fill: "#fff", stroke: "#d43a2f", "stroke-width": 3 }), txt(0, 4, "20", { size: 10, fill: "#1b2230" })));
        svg.appendChild(drive); items.speed = drive;
        // zastavení (vystupuje spolujezdec)
        var stop = grp({ class: "rb-z rb-z-stop" });
        if (zone !== "pesi" || true) {
          stop.appendChild(G.car({ x: 50, y: 118, angle: 90, color: G.COLORS.green, blink: "right" }));
          stop.appendChild(G.pedestrian({ x: 52, y: 96, color: "#1f9aa8" }));
        }
        svg.appendChild(stop); items.stop = stop;
        // chodci po celé šířce
        var walk = grp({ class: "rb-z rb-z-walk" });
        [[200, 150], [216, 158], [175, 190], [360, 150]].forEach(function (p, j) { walk.appendChild(G.pedestrian({ x: p[0], y: p[1], angle: j % 2 ? 90 : -90, color: j % 2 ? "#7a4fc9" : "#c0392b" })); });
        if (zone === "sdilena") walk.appendChild(G.bike({ x: 250, y: 160, angle: -90 }));
        svg.appendChild(walk); items.walk = walk;
        // děti a míč
        var kids = grp({ class: "rb-z rb-z-kids" + (zone === "obytna" ? "" : " is-no") });
        kids.appendChild(G.pedestrian({ x: 300, y: 172, color: "#e9b50f", scale: .8 }));
        kids.appendChild(G.pedestrian({ x: 330, y: 160, color: "#2f9d5b", scale: .8 }));
        kids.appendChild(s("circle", { cx: 316, cy: 176, r: 4, fill: "#ffffff", stroke: "#d43a2f", "stroke-width": 1.5 }));
        if (zone !== "obytna") kids.appendChild(s("path", { d: "M292 150 L342 186 M342 150 L292 186", stroke: "#d43a2f", "stroke-width": 4, "stroke-linecap": "round" }));
        if (zone !== "sdilena") { svg.appendChild(kids); items.kids = kids; }
        else { items.kids = kids; }
        // vjezd / výjezd – okraj vlevo dole
        var entry = grp({ class: "rb-z rb-z-entry" });
        entry.appendChild(s("rect", { x: 384, y: 92, width: 30, height: 40, rx: 3, fill: "#1f5fae", stroke: "#fff", "stroke-width": 1.5 }));
        entry.appendChild(txt(399, 116, zone === "pesi" ? "IZ6" : zone === "obytna" ? "IZ5" : "IZ10", { size: 8, fill: "#fff" }));
        svg.appendChild(entry); items.entry = entry;
        var exit = grp({ class: "rb-z rb-z-exit" });
        exit.appendChild(s("path", { d: "M10 190 L36 190 L23 212 Z", fill: "#fff", stroke: "#d43a2f", "stroke-width": 3, "stroke-linejoin": "round" }));
        exit.appendChild(txt(80, 206, "výjezd ze zóny", { size: 10, cls: "rb-cap" }));
        svg.appendChild(exit); items.exit = exit;
        if (zone === "sdilena") items.tram = items.tram;
        return { svg: svg, items: items };
      }

      var sc;
      function draw() {
        L.clear(signBox);
        signBox.appendChild(h("figure", { class: "rb-zsign" }, zoneSign(zone, false), h("figcaption", { text: "začátek" })));
        signBox.appendChild(h("figure", { class: "rb-zsign" }, zoneSign(zone, true), h("figcaption", { text: "konec" })));
        sc = scene();
        L.clear(stage); stage.appendChild(sc.svg);
        L.clear(rowsBox);
        detail.textContent = "";
        ZONES[zone].rows.forEach(function (r) {
          var b = h("button", { type: "button", class: "rb-zrow " + (r.ok ? "ok" : "no"), "aria-pressed": "false" },
            h("span", { class: "rb-zrow-icon", "aria-hidden": "true", text: r.ok ? "✓" : "✕" }),
            h("span", { text: r.t }),
            h("span", { class: "sr-only", text: r.ok ? " – platí" : " – neplatí" }));
          b.addEventListener("click", function () {
            active = active === r.id ? null : r.id;
            rowsBox.querySelectorAll(".rb-zrow").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
            if (active) b.setAttribute("aria-pressed", "true");
            Object.keys(sc.items).forEach(function (k) { sc.items[k].classList.toggle("rb-hl", k === active); });
            sc.svg.classList.toggle("rb-dim", !!active);
            detail.innerHTML = active ? "<b>" + r.t + (r.ok ? " – ano." : " – ne.") + "</b> " + r.d : "";
          });
          rowsBox.appendChild(h("div", { role: "listitem" }, b));
        });
      }
      draw();
    }
  });

  /* =====================================================================
   * 4) towing-check – je vlečení v pořádku?
   * ===================================================================== */
  function sideVehicle(kind, x, color, o) {
    // x = zadní konec, směr jízdy doprava, základna y = 150; vrací {g, len}
    o = o || {};
    var g = grp({ class: "rb-side" });
    var dark = color === "#f1f1ee" ? "#9aa1ab" : "rgba(0,0,0,.25)";
    function wheel(cx) { g.appendChild(s("circle", { cx: cx, cy: 150, r: 13, fill: "#1e2127" })); g.appendChild(s("circle", { cx: cx, cy: 150, r: 5, fill: "#a9b0ba" })); }
    if (kind === "moto" || kind === "moped") {
      var len = kind === "moto" ? 72 : 60;
      g.appendChild(s("path", { d: "M" + (x + 8) + " 140 L" + (x + len * .45) + " 118 L" + (x + len - 12) + " 116 L" + (x + len - 4) + " 140 Z", fill: color }));
      g.appendChild(s("rect", { x: x + len * .3, y: 108, width: 24, height: 7, rx: 3, fill: "#2a2e35" }));
      g.appendChild(s("circle", { cx: x + len * .5, cy: 92, r: 9, fill: "#2a2e35" }));
      g.appendChild(s("path", { d: "M" + (x + len * .48) + " 100 L" + (x + len * .45) + " 116", stroke: "#2a2e35", "stroke-width": 8, "stroke-linecap": "round" }));
      wheel(x + 12); wheel(x + len - 10);
      return { g: g, len: len, hook: 128 };
    }
    if (kind === "bus") {
      var lb = 230;
      g.appendChild(s("rect", { x: x, y: 70, width: lb, height: 72, rx: 8, fill: "#e9b50f", stroke: "#9a7a00", "stroke-width": 1 }));
      for (var i = 0; i < 6; i++) g.appendChild(s("rect", { x: x + 12 + i * 34, y: 80, width: 26, height: 24, rx: 3, fill: "#9cc7de" }));
      if (o.passengers) for (var j = 0; j < 4; j++) g.appendChild(s("circle", { cx: x + 30 + j * 44, cy: 94, r: 6, fill: "#5b4b3b" }));
      wheel(x + 36); wheel(x + lb - 40);
      return { g: g, len: lb, hook: 128 };
    }
    var lc = 146;
    g.appendChild(s("path", { d: "M" + (x + 4) + " 142 L" + (x + 2) + " 112 Q" + (x + 4) + " 104 " + (x + 16) + " 102 L" + (x + 34) + " 100 L" + (x + 52) + " 78 Q" + (x + 56) + " 74 " + (x + 64) + " 74 L" + (x + 98) + " 74 Q" + (x + 106) + " 74 " + (x + 112) + " 80 L" + (x + 126) + " 100 L" + (x + 138) + " 104 Q" + (x + 146) + " 108 " + (x + 146) + " 118 L" + (x + 145) + " 142 Z", fill: color, stroke: dark, "stroke-width": 1 }));
    g.appendChild(s("path", { d: "M" + (x + 38) + " 99 L" + (x + 55) + " 80 L" + (x + 76) + " 80 L" + (x + 76) + " 99 Z", fill: "#9cc7de" }));
    g.appendChild(s("path", { d: "M" + (x + 80) + " 99 L" + (x + 80) + " 80 L" + (x + 99) + " 80 L" + (x + 116) + " 99 Z", fill: "#9cc7de" }));
    g.appendChild(s("rect", { x: x + 139, y: 108, width: 7, height: 6, rx: 2, class: "rb-hl-lamp" + (o.lights ? " on" : "") }));
    g.appendChild(s("rect", { x: x + 1, y: 108, width: 5, height: 7, rx: 2, fill: o.lights ? "#ff3b2f" : "#8c2a24" }));
    if (o.lights) g.appendChild(s("path", { d: "M" + (x + 146) + " 111 l44 -10 v22 Z", fill: "#fff6c0", opacity: .45 }));
    if (o.triangle) g.appendChild(grp({ transform: "translate(" + (x + 44) + " 92)" }, s("path", { d: "M0 -6 L6 5 L-6 5 Z", fill: "none", stroke: "#d43a2f", "stroke-width": 2.2, "stroke-linejoin": "round" })));
    wheel(x + 30); wheel(x + 116);
    return { g: g, len: lc, hook: 128 };
  }

  L.widget("towing-check", {
    title: "Vlečení – je to podle pravidel?",
    mount: function (el, ctx) {
      var st = { link: "tyc", dist: 3, speed: 50, tower: "auto", towed: "auto", road: "silnice",
        steer: true, brakes: true, heavier: false, marked: true, triangle: true, lights: true, agreed: true };
      var stripeId = uid("stripe");
      var wrap = h("div", { class: "rb-tow" });
      el.appendChild(wrap);
      var ctl = h("div", { class: "rb-ctls" });
      ctl.appendChild(chipGroup("Spojnice", [{ id: "tyc", label: "Tyč" }, { id: "lano", label: "Lano" }], st.link, function (v) { st.link = v; upd(); }).el);
      ctl.appendChild(chipGroup("Vlečné vozidlo (vpředu)", [{ id: "auto", label: "Osobní auto" }, { id: "privěs", label: "Auto s přívěsem" }, { id: "moto", label: "Motocykl bez vozíku" }, { id: "moped", label: "Moped" }], st.tower, function (v) { st.tower = v; upd(); }).el);
      ctl.appendChild(chipGroup("Vlečené vozidlo (vzadu)", [{ id: "auto", label: "Osobní auto" }, { id: "privěs", label: "Auto s přívěsem" }, { id: "moto", label: "Motocykl bez vozíku" }, { id: "bus", label: "Autobus s cestujícími" }], st.towed, function (v) { st.towed = v; upd(); }).el);
      ctl.appendChild(chipGroup("Kde", [{ id: "silnice", label: "Silnice, obec" }, { id: "dalnice-exit", label: "Dálnice – k nejbližšímu výjezdu" }, { id: "dalnice-far", label: "Dálnice – až domů" }], st.road, function (v) { st.road = v; upd(); }).el);
      var sliders = h("div", { class: "w-row" },
        mkSlider("Vzdálenost mezi vozidly", 0.5, 8, 0.5, st.dist, function (v) { return v.toLocaleString("cs-CZ") + " m"; }, function (v) { st.dist = v; upd(); }),
        mkSlider("Rychlost", 20, 90, 5, st.speed, function (v) { return v + " km/h"; }, function (v) { st.speed = v; upd(); }));
      ctl.appendChild(sliders);
      var toggles = h("div", { class: "w-chips rb-toggles" });
      [["steer", "Vlečené má funkční řízení"], ["brakes", "Vlečené má účinné brzdy"], ["heavier", "Vlečené je těžší než vlečné"], ["marked", "Spojnice je označená"],
        ["triangle", "Trojúhelník na zádi vlečeného"], ["lights", "Vlečné svítí obrysovými + potkávacími"], ["agreed", "Řidiči mají domluvená znamení"]].forEach(function (t) {
        toggles.appendChild(toggleChip(t[1], st[t[0]], function (v) { st[t[0]] = v; upd(); }).el);
      });
      ctl.appendChild(h("div", { class: "rb-ctl" }, h("span", { class: "rb-ctl-label", text: "Stav a výbava" }), toggles));
      wrap.appendChild(ctl);
      var svg = svgRoot("0 0 660 190", "Bokorys: vlečné a vlečené vozidlo a spojnice mezi nimi");
      wrap.appendChild(h("div", { class: "w-stage" }, svg));
      var verdict = h("div", { class: "w-result", role: "status", "aria-live": "polite" });
      var list = h("ul", { class: "rb-checks" });
      wrap.appendChild(verdict); wrap.appendChild(list);

      function checks() {
        var r = [], tyc = st.link === "tyc";
        var minD = tyc ? 1 : 2.5;
        r.push({ ok: st.speed <= 60, title: "Rychlost " + st.speed + " km/h", text: "Při vlečení nejvýše <b>60 km/h</b>." });
        r.push({ ok: st.dist >= minD && st.dist <= 6, title: "Vzdálenost " + st.dist.toLocaleString("cs-CZ") + " m", text: tyc ? "Na tyči <b>1–6 m</b>." : "Na laně <b>2,5–6 m</b>." });
        r.push({ ok: st.steer, title: "Řízení vlečeného vozidla", text: "Bez závad řízení se nesmí vléci na laně ani na tyči." });
        if (!tyc) r.push({ ok: st.brakes, title: "Brzdy vlečeného vozidla", text: "Na laně jen s <b>účinnými brzdami</b>." + (st.brakes ? "" : " Vozidlo bez brzd zkuste vléci na tyči.") });
        else if (!st.brakes) r.push({ ok: !st.heavier, title: "Bez brzd jen na tyči a jen lehčí vozidlo", text: "Nemá-li vlečené účinné brzdy, nesmí být jeho okamžitá hmotnost vyšší než hmotnost vlečného." });
        else r.push({ ok: true, title: "Brzdy vlečeného vozidla", text: "Na tyči stačí funkční řízení; s účinnými brzdami na hmotnosti nezáleží." });
        var mot = { moto: "Motocykl bez postranního vozíku", moped: "Moped" };
        if (mot[st.tower]) r.push({ ok: false, title: mot[st.tower] + " nesmí vléci", text: "Motocykl bez postranního vozíku a moped se nesmí užít jako vlečné vozidlo." });
        if (mot[st.towed]) r.push({ ok: false, title: mot[st.towed] + " se nesmí vléci", text: "Motocykl bez postranního vozíku a moped se vléci nesmí." });
        if (st.tower === "privěs") r.push({ ok: false, title: "Za soupravou s přívěsem se nevleče", text: "Za motorovým vozidlem s přívěsem se jiné motorové vozidlo vléci nesmí." });
        if (st.towed === "privěs") r.push({ ok: false, title: "Nelze vléci vozidlo s přívěsem", text: "Vléci se smí jen jedno motorové vozidlo, ne motorové vozidlo s přívěsem (s návěsem ano)." });
        if (st.towed === "bus") r.push({ ok: false, title: "Autobus jen bez cestujících", text: "Autobus se smí vléci jen bez přepravovaných osob." });
        r.push({ ok: st.marked, title: "Označení spojnice", text: tyc ? "Tyč: příčné červené a bílé pruhy široké 75 mm." : "Lano: červený praporek nebo štítek nejméně 300 × 300 mm." });
        r.push({ ok: st.triangle, title: "Výstražný trojúhelník", text: "Vlečené vozidlo musí být zezadu viditelně označeno trojúhelníkem (např. za zadním sklem)." });
        r.push({ ok: st.lights, title: "Světla vlečného vozidla", text: "Vlečné vozidlo má rozsvícená obrysová a potkávací světla." });
        r.push({ ok: st.agreed, title: "Dorozumívání", text: "Řidiči si musí předem dohodnout, jak se budou za jízdy dorozumívat." });
        if (st.road !== "silnice") r.push({ ok: st.road === "dalnice-exit", title: "Vlečení na dálnici", text: "Na dálnici a SMV jen k odstranění vozidla – k <b>nejbližšímu výjezdu</b>, kde ji musíte opustit." });
        return r;
      }

      function draw() {
        L.clear(svg);
        var W = 660;
        svg.appendChild(s("defs", null, s("pattern", { id: stripeId, width: 12, height: 6, patternUnits: "userSpaceOnUse" },
          s("rect", { width: 6, height: 6, fill: "#d43a2f" }), s("rect", { x: 6, width: 6, height: 6, fill: "#ffffff" }))));
        var bg = s("rect", { x: 0, y: 0, width: W, height: 190, class: "rb-tow-bg" });
        var road = s("rect", { x: 0, y: 160, width: W, height: 30, class: "g-asphalt" });
        var lane = s("line", { x1: 0, y1: 176, x2: W, y2: 176, class: "g-line", "stroke-dasharray": "18 14" });
        L.append(svg, [bg, road, lane]);
        var PX = 32;
        var towerKind = st.tower === "privěs" ? "auto" : st.tower;
        var towedKind = st.towed === "privěs" ? "auto" : st.towed;
        var towerLen = towerKind === "moto" ? 72 : towerKind === "moped" ? 60 : 146;
        var towedLen = towedKind === "bus" ? 230 : towedKind === "moto" ? 72 : 146;
        var gap = Math.max(4, st.dist * PX);
        var total = towedLen + gap + towerLen + (st.tower === "privěs" ? 70 : 0);
        W = Math.max(660, total + 12);
        var x0 = Math.max(6, (W - total) / 2);
        svg.setAttribute("viewBox", "0 0 " + W + " 190");
        bg.setAttribute("width", W); road.setAttribute("width", W); lane.setAttribute("x2", W);
        var towedX = x0, linkA = towedX + towedLen, linkB = linkA + gap;
        var towed = sideVehicle(towedKind, towedX, "#2f6fd4", { triangle: st.triangle, passengers: st.towed === "bus" });
        svg.appendChild(towed.g);
        var towerX = linkB + (st.tower === "privěs" ? 70 : 0);
        if (st.tower === "privěs") {
          svg.appendChild(s("rect", { x: linkB, y: 104, width: 60, height: 36, rx: 4, fill: "#8a919c", stroke: "#5d6470" }));
          svg.appendChild(s("circle", { cx: linkB + 30, cy: 150, r: 11, fill: "#1e2127" }));
          svg.appendChild(s("path", { d: "M" + (linkB + 60) + " 128 H" + towerX, stroke: "#5d6470", "stroke-width": 3 }));
        }
        var tower = sideVehicle(towerKind, towerX, "#e8742a", { lights: st.lights });
        svg.appendChild(tower.g);
        // spojnice
        var okD = st.dist >= (st.link === "tyc" ? 1 : 2.5) && st.dist <= 6;
        if (st.link === "tyc") {
          svg.appendChild(s("rect", { x: linkA, y: 125, width: gap, height: 6, rx: 2, fill: st.marked ? "url(#" + stripeId + ")" : "#6c7380", stroke: "#5d6470", "stroke-width": .8 }));
        } else {
          var mid = (linkA + linkB) / 2, sag = Math.min(16, gap / 6);
          svg.appendChild(s("path", { d: "M" + linkA + " 128 Q" + mid + " " + (128 + sag * 2) + " " + linkB + " 128", fill: "none", stroke: "#3a3f47", "stroke-width": 2.6 }));
          if (st.marked) svg.appendChild(grp({ transform: "translate(" + mid + " " + (128 + sag) + ")" },
            s("path", { d: "M0 0 V-6", stroke: "#3a3f47", "stroke-width": 1.4 }), s("rect", { x: 0, y: -18, width: 13, height: 13, fill: "#d43a2f", stroke: "#8c1d16", "stroke-width": .8 })));
        }
        // kóta
        var kc = okD ? "var(--good)" : "var(--bad)";
        svg.appendChild(s("path", { d: "M" + linkA + " 52 V62 M" + linkB + " 52 V62 M" + linkA + " 57 H" + linkB, stroke: kc, "stroke-width": 1.8, fill: "none" }));
        svg.appendChild(s("text", { x: (linkA + linkB) / 2, y: 46, "text-anchor": "middle", "font-size": 13, "font-weight": 800, fill: kc, "font-family": "system-ui, sans-serif", text: st.dist.toLocaleString("cs-CZ") + " m" }));
        // tachometr
        var sc = st.speed <= 60 ? "var(--good)" : "var(--bad)";
        svg.appendChild(grp({ transform: "translate(34 30)" },
          s("circle", { r: 22, fill: "var(--surface)", stroke: sc, "stroke-width": 3 }),
          s("text", { y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: sc, "font-family": "system-ui, sans-serif", text: String(st.speed) }),
          s("text", { y: 16, "text-anchor": "middle", "font-size": 7, fill: "currentColor", "font-family": "system-ui, sans-serif", text: "km/h" })));
        svg.appendChild(txt(towedX + towedLen / 2, 186, "vlečené", { size: 11, fill: "#ffffff" }));
        svg.appendChild(txt(towerX + (towerKind === "auto" ? 73 : 36), 186, "vlečné", { size: 11, fill: "#ffffff" }));
      }
      function upd() {
        draw();
        var r = checks();
        var bad = r.filter(function (x) { return x.ok === false; });
        verdict.className = "w-result " + (bad.length ? "bad" : "good");
        verdict.textContent = bad.length ? "Takhle vléci nesmíte – " + bad.length + " " + (bad.length === 1 ? "problém" : bad.length < 5 ? "problémy" : "problémů") + "." : "Vlečení je v pořádku.";
        checkList(list, r);
      }
      upd();
    }
  });

  /* =====================================================================
   * 5) load-overhang – přesah nákladu a jeho označení
   * ===================================================================== */
  L.widget("load-overhang", {
    title: "Přesah nákladu",
    mount: function (el, ctx) {
      var st = { rear: 1.4, front: 0, side: 0, night: false, agri: false };
      var wrap = h("div", { class: "rb-load" });
      el.appendChild(wrap);
      var ctl = h("div", { class: "rb-ctls" });
      ctl.appendChild(chipGroup("Viditelnost", [{ id: "den", label: "Den" }, { id: "noc", label: "Snížená viditelnost" }], "den", function (v) { st.night = v === "noc"; upd(); }).el);
      var tAgri = toggleChip("Vezu zemědělské produkty (seno, sláma…)", false, function (v) { st.agri = v; upd(); });
      ctl.appendChild(h("div", { class: "rb-ctl" }, h("span", { class: "rb-ctl-label", text: "Náklad" }), h("div", { class: "w-chips" }, tAgri.el)));
      ctl.appendChild(h("div", { class: "w-row" },
        mkSlider("Přesah vzadu", 0, 3, 0.1, st.rear, function (v) { return v.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }) + " m"; }, function (v) { st.rear = v; upd(); }),
        mkSlider("Přesah vpředu", 0, 2, 0.1, st.front, function (v) { return v.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }) + " m"; }, function (v) { st.front = v; upd(); }),
        mkSlider("Přesah z boku za obrysová světla", 0, 80, 5, st.side, function (v) { return v + " cm"; }, function (v) { st.side = v; upd(); })));
      wrap.appendChild(ctl);
      var side = svgRoot("0 0 720 210", "Bokorys vozidla s nákladem přečnívajícím vpředu a vzadu a jeho označení");
      var top = svgRoot("0 0 720 250", "Pohled shora: přesah nákladu do strany za vnější okraj obrysových světel");
      wrap.appendChild(h("div", { class: "w-stage rb-load-stage" }, side));
      wrap.appendChild(h("div", { class: "w-stage rb-load-stage" }, top));
      var list = h("ul", { class: "rb-checks", "aria-live": "polite" });
      wrap.appendChild(list);

      function mark(svgEl, x, y, dir, isFront) {
        // dir: -1 vlevo (zadní konec), +1 vpravo (přední konec)
        if (!st.night) {
          svgEl.appendChild(s("path", { d: "M" + x + " " + y + " v24", stroke: "#3a3f47", "stroke-width": 1.4 }));
          svgEl.appendChild(s("rect", { x: dir < 0 ? x - 18 : x, y: y + 4, width: 18, height: 18, fill: "#d43a2f", stroke: "#8c1d16", "stroke-width": .8, class: "rb-flag" }));
          return;
        }
        var low = 122; // 1,5 m nad vozovkou (vozovka y = 190, 1 m = 55 px)
        svgEl.appendChild(s("path", { d: "M" + x + " " + y + " V" + (low + 12), stroke: "#3a3f47", "stroke-width": 1.6 }));
        var col = isFront ? "#fffbe0" : "#ff3b2f";
        svgEl.appendChild(s("circle", { cx: x, cy: low + 4, r: 14, fill: col, opacity: .35 }));
        svgEl.appendChild(s("circle", { cx: x, cy: low + 4, r: 5, fill: col, stroke: "#3a3f47", "stroke-width": 1 }));
        svgEl.appendChild(s("rect", { x: x - 6, y: low + 13, width: 12, height: 8, rx: 1.5, fill: isFront ? "#f4f4f0" : "#c8271c", stroke: "#3a3f47", "stroke-width": 1 }));
      }

      function drawSide() {
        L.clear(side);
        var PX = 55, ground = 190;
        side.appendChild(s("rect", { x: 0, y: 0, width: 720, height: 210, class: st.night ? "rb-load-bg night" : "rb-load-bg" }));
        side.appendChild(s("rect", { x: 0, y: ground, width: 720, height: 20, class: "g-asphalt" }));
        var vx0 = 190, vlen = 5.2 * PX, vx1 = vx0 + vlen; // zadní a přední konec vozidla
        // pickup: korba vzadu, kabina vpředu
        side.appendChild(s("path", { d: "M" + vx0 + " 176 V128 H" + (vx0 + 150) + " V100 L" + (vx0 + 178) + " 78 H" + (vx0 + 236) + " L" + (vx0 + 262) + " 118 L" + (vx1 - 4) + " 128 Q" + vx1 + " 132 " + vx1 + " 140 V176 Z", fill: "#e8742a", stroke: "#b45412", "stroke-width": 1 }));
        side.appendChild(s("path", { d: "M" + (vx0 + 182) + " 84 H" + (vx0 + 232) + " L" + (vx0 + 254) + " 116 H" + (vx0 + 176) + " Z", fill: "#9cc7de" }));
        side.appendChild(s("rect", { x: vx1 - 8, y: 132, width: 8, height: 7, rx: 2, class: "rb-hl-lamp" + (st.night ? " on" : "") }));
        side.appendChild(s("rect", { x: vx0, y: 132, width: 5, height: 9, rx: 2, fill: st.night ? "#ff3b2f" : "#8c2a24" }));
        [vx0 + 52, vx1 - 52].forEach(function (cx) { side.appendChild(s("circle", { cx: cx, cy: 176, r: 15, fill: "#1e2127" })); side.appendChild(s("circle", { cx: cx, cy: 176, r: 6, fill: "#a9b0ba" })); });
        // nosič a náklad (prkna)
        side.appendChild(s("path", { d: "M" + (vx0 + 4) + " 128 V70 M" + (vx0 + 180) + " 78 V70", stroke: "#3a3f47", "stroke-width": 3 }));
        var xL = vx0 - st.rear * PX, xR = vx1 + st.front * PX;
        if (st.front === 0) xR = vx1 - 10;
        side.appendChild(s("rect", { x: xL, y: 58, width: xR - xL, height: 12, rx: 2, fill: "#c99a5b", stroke: "#8a6232", "stroke-width": 1 }));
        side.appendChild(s("path", { d: "M" + xL + " 64 H" + xR, stroke: "#8a6232", "stroke-width": .8 }));
        // kóty
        function dim(a, b, y, label, warn) {
          var c = warn ? "var(--bad)" : "var(--muted)";
          side.appendChild(s("path", { d: "M" + a + " " + (y - 5) + " V" + (y + 5) + " M" + b + " " + (y - 5) + " V" + (y + 5) + " M" + a + " " + y + " H" + b, stroke: c, "stroke-width": 1.5, fill: "none" }));
          side.appendChild(s("text", { x: (a + b) / 2, y: y - 7, "text-anchor": "middle", "font-size": 12, "font-weight": 800, fill: c, "font-family": "system-ui, sans-serif", text: label }));
        }
        if (st.rear > 0) dim(xL, vx0, 30, st.rear.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }) + " m", st.rear > 1);
        if (st.front > 0) dim(vx1, xR, 30, st.front.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }) + " m", st.front > 1);
        if (st.rear > 1) mark(side, xL, 70, -1, false);
        if (st.front > 1) mark(side, xR, 70, 1, true);
        if (st.night && (st.rear > 1 || st.front > 1)) {
          side.appendChild(s("path", { d: "M0 " + 117 + " H720", stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "4 4" }));
          side.appendChild(txt(714, 112, "max. 1,5 m nad vozovkou (odrazky)", { anchor: "end", size: 10, weight: 600, cls: "rb-cap" }));
        }
        side.appendChild(txt(24, 204, "← vzad", { anchor: "start", size: 10, weight: 600, fill: "#ffffff" }));
        side.appendChild(txt(700, 204, "směr jízdy →", { anchor: "end", size: 10, weight: 600, fill: "#ffffff" }));
      }
      function drawTop() {
        L.clear(top);
        top.appendChild(s("rect", { x: 0, y: 0, width: 720, height: 250, class: st.night ? "rb-load-bg night" : "rb-load-bg" }));
        top.appendChild(s("rect", { x: 0, y: 14, width: 720, height: 236, class: "g-asphalt" }));
        var PX = 55, vx0 = 190, vx1 = vx0 + 5.2 * PX, yT = 40, w = 1.9 * PX; // vozidlo shora
        top.appendChild(s("rect", { x: vx0, y: yT, width: vx1 - vx0, height: w, rx: 10, fill: "#e8742a", stroke: "#b45412" }));
        top.appendChild(s("rect", { x: vx0 + 150, y: yT + 6, width: 110, height: w - 12, rx: 8, fill: "#b45412" }));
        // obrysová světla (vpředu i vzadu u boku)
        var edge = yT + w; // spodní (pravý) bok vozidla
        [[vx1 - 6, edge - 4, "#fff6c0"], [vx0 + 2, edge - 4, "#ff3b2f"]].forEach(function (p) { top.appendChild(s("rect", { x: p[0] - 3, y: p[1] - 3, width: 7, height: 6, rx: 2, fill: p[2], stroke: "#3a3f47", "stroke-width": .6 })); });
        top.appendChild(s("path", { d: "M" + (vx0 - 20) + " " + edge + " H" + (vx1 + 30), stroke: "var(--g-line)", "stroke-width": 1, "stroke-dasharray": "5 4" }));
        top.appendChild(txt(vx1 + 34, edge + 4, "okraj obrysových světel", { anchor: "start", size: 10, weight: 600, fill: "#ffffff" }));
        // náklad do boku
        var so = st.side * 1.1; // px
        var lx0 = vx0 + 20, lx1 = vx0 + 150;
        top.appendChild(s("rect", { x: lx0, y: yT + 10, width: lx1 - lx0, height: w - 20 + so, rx: 2, fill: "#c99a5b", stroke: "#8a6232", opacity: .95 }));
        if (st.side > 0) {
          var c = st.side > 40 ? "var(--bad)" : "#ffffff";
          top.appendChild(s("path", { d: "M" + (lx1 + 12) + " " + edge + " V" + (edge + so - 10 + 10) + " M" + (lx1 + 6) + " " + edge + " H" + (lx1 + 18) + " M" + (lx1 + 6) + " " + (edge + so) + " H" + (lx1 + 18), stroke: c, "stroke-width": 1.6, fill: "none" }));
          top.appendChild(s("text", { x: lx1 + 24, y: edge + so / 2 + 4, "font-size": 12, "font-weight": 800, fill: c, "font-family": "system-ui, sans-serif", text: st.side + " cm" }));
        }
        var needSide = st.side > 40 && !(st.agri && !st.night);
        if (needSide) {
          var yy = edge + so - 10;
          if (!st.night) top.appendChild(s("rect", { x: lx0 - 2, y: yy, width: 14, height: 14, fill: "#d43a2f", stroke: "#8c1d16", class: "rb-flag" }));
          else {
            top.appendChild(s("circle", { cx: lx0 + 4, cy: yy + 6, r: 5, fill: "#ff3b2f", stroke: "#3a3f47" }));
            top.appendChild(s("circle", { cx: lx1 - 4, cy: yy + 6, r: 5, fill: "#fffbe0", stroke: "#3a3f47" }));
          }
        }
      }
      function fmt(v) { return v.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }); }
      function upd() {
        side.classList.toggle("is-night", st.night); top.classList.toggle("is-night", st.night);
        drawSide(); drawTop();
        var r = [];
        var nightTxt = "vzadu <b>červené světlo + červená odrazka</b>, vpředu <b>bílé neoslňující světlo + bílá odrazka</b>; odrazky ne trojúhelníkové, nejvýše 1,5 m nad vozovkou";
        r.push(st.rear > 1
          ? { ok: null, title: "Vzadu přečnívá " + fmt(st.rear) + " m – musí být označen", text: st.night ? "Za snížené viditelnosti: na zadním konci červené světlo a červená odrazka (ne trojúhelníková)." : "Červený praporek nejméně <b>30 × 30 cm</b>." }
          : { ok: true, title: "Vzadu " + fmt(st.rear) + " m – bez zvláštního označení", text: "Označuje se až přesah <b>více než 1 m</b>." });
        r.push(st.front > 1
          ? { ok: null, title: "Vpředu přečnívá " + fmt(st.front) + " m – musí být označen", text: st.night ? "Za snížené viditelnosti: na předním konci bílé neoslňující světlo a bílá odrazka (ne trojúhelníková)." : "Červený praporek nejméně <b>30 × 30 cm</b>." }
          : { ok: true, title: "Vpředu " + fmt(st.front) + " m – bez zvláštního označení", text: "Označuje se až přesah <b>více než 1 m</b>." });
        if (st.side > 40) {
          if (st.agri && !st.night) r.push({ ok: true, title: "Z boku " + st.side + " cm – zemědělské produkty", text: "Za nesnížené viditelnosti se boční přesah zemědělských produktů označovat nemusí (přesah vpředu a vzadu ano)." });
          else r.push({ ok: null, title: "Z boku " + st.side + " cm za obrysová světla – musí být označen", text: st.night ? nightTxt.charAt(0).toUpperCase() + nightTxt.slice(1) + "." + (st.agri ? " (U zemědělských produktů světla, odrazky nebo odrazové desky.)" : "") : "Červený praporek nejméně <b>30 × 30 cm</b>." });
        } else r.push({ ok: true, title: "Z boku " + st.side + " cm – bez zvláštního označení", text: "Označuje se až přesah <b>více než 40 cm</b> za vnější okraj obrysových světel." });
        r.push({ ok: null, title: "Vždy platí", text: "Snadno přehlédnutelné předměty (jednotlivé tyče, roury) nesmějí z boku vyčnívat vůbec. Náklad ani upínací plachta či lana nesmějí zakrývat světla, odrazky a registrační značku." });
        checkList(list, r);
      }
      upd();
    }
  });

  /* =====================================================================
   * 6) accident-steps – postup po dopravní nehodě
   * ===================================================================== */
  var ACC_Q = [
    { id: "injury", q: "Je někdo <b>zraněn</b> nebo usmrcen?", hint: "I lehké zranění, bolest krku, zranění chodce či cyklisty." },
    { id: "over", q: "Je škoda na <b>některém</b> ze zúčastněných vozidel (včetně věcí v něm) zřejmě <b>vyšší než 200 000 Kč</b>?", hint: "Posuzuje se každé vozidlo zvlášť, ne součet." },
    { id: "third", q: "Je poškozen <b>majetek třetí osoby</b> – tedy něco jiného než vozidla řidičů, kteří mají na nehodě účast (plot, dům, cizí věc)?", hint: "Výše škody tu nehraje roli." },
    { id: "infra", q: "Je poškozena <b>silnice</b> nebo její součást (svodidlo, značka), <b>obecně prospěšné zařízení</b> nebo <b>životní prostředí</b> (únik oleje či paliva)?", hint: "" },
    { id: "flow", q: "Dokážete sami bez nepřiměřeného úsilí <b>obnovit plynulost provozu</b> (odstavit vozidla mimo jízdní pruh)?", hint: "Nepojízdná auta, která blokují silnici, = ne.", invert: true }
  ];
  var ACC_PRESETS = [
    { label: "Ťukanec v koloně, škoda asi 20 000 Kč", a: { injury: false, over: false, third: false, infra: false, flow: true } },
    { label: "Spolujezdce bolí za krkem", a: { injury: true, over: false, third: false, infra: false, flow: true } },
    { label: "Smyk do svodidla", a: { injury: false, over: false, third: false, infra: true, flow: true } },
    { label: "Couvání do cizího plotu", a: { injury: false, over: false, third: true, infra: false, flow: true } },
    { label: "Z nádrže teče palivo", a: { injury: false, over: false, third: false, infra: true, flow: true } },
    { label: "Nové auto, škoda 250 000 Kč", a: { injury: false, over: true, third: false, infra: false, flow: true } }
  ];
  function accIcon(kind) {
    var svg = s("svg", { viewBox: "0 0 32 32", width: 30, height: 30, "aria-hidden": "true", class: "rb-acc-ic" });
    var P = {
      stop: [s("path", { d: "M10 3h12l7 7v12l-7 7H10l-7-7V10z", fill: "#d43a2f" }), s("rect", { x: 9, y: 14, width: 14, height: 4, rx: 1, fill: "#fff" })],
      tri: [s("path", { d: "M16 4 L29 27 H3 Z", fill: "none", stroke: "#d43a2f", "stroke-width": 3.4, "stroke-linejoin": "round" }), s("path", { d: "M16 13 L21 23 H11 Z", fill: "#ffb300" })],
      phone: [s("rect", { x: 9, y: 3, width: 14, height: 26, rx: 3, fill: "#2550b8" }), s("rect", { x: 11, y: 7, width: 10, height: 15, rx: 1, fill: "#dfe8fb" }), s("circle", { cx: 16, cy: 25, r: 1.6, fill: "#fff" })],
      aid: [s("rect", { x: 3, y: 3, width: 26, height: 26, rx: 6, fill: "#1c7246" }), s("path", { d: "M13 8h6v5h5v6h-5v5h-6v-5H8v-6h5z", fill: "#fff" })],
      doc: [s("path", { d: "M7 3h13l6 6v20H7z", fill: "#f4f4f0", stroke: "#5d6470", "stroke-width": 1.6 }), s("path", { d: "M11 13h11M11 17h11M11 21h7", stroke: "#5d6470", "stroke-width": 1.6 })],
      noalc: [s("path", { d: "M11 5h10l-1 14a4 4 0 0 1-8 0z", fill: "#e9b50f" }), s("rect", { x: 14.5, y: 22, width: 3, height: 6, fill: "#5d6470" }), s("path", { d: "M5 5 L27 27", stroke: "#d43a2f", "stroke-width": 3.2, "stroke-linecap": "round" })],
      id: [s("rect", { x: 3, y: 7, width: 26, height: 18, rx: 3, fill: "#dfe8fb", stroke: "#2550b8", "stroke-width": 1.6 }), s("circle", { cx: 11, cy: 15, r: 3, fill: "#2550b8" }), s("path", { d: "M17 13h8M17 17h6", stroke: "#2550b8", "stroke-width": 1.6 })],
      car: [s("rect", { x: 3, y: 12, width: 26, height: 11, rx: 4, fill: "#e8742a" }), s("path", { d: "M8 12l3-6h10l3 6", fill: "#b45412" }), s("circle", { cx: 9, cy: 24, r: 3, fill: "#1e2127" }), s("circle", { cx: 23, cy: 24, r: 3, fill: "#1e2127" })],
      police: [s("path", { d: "M16 3 L27 7 V15 C27 22 22 27 16 29 C10 27 5 22 5 15 V7 Z", fill: "#1f5fbf" }), s("text", { x: 16, y: 20, "text-anchor": "middle", "font-size": 9, "font-weight": 800, fill: "#fff", "font-family": "system-ui, sans-serif", text: "158" })]
    }[kind];
    P.forEach(function (n) { svg.appendChild(n); });
    return svg;
  }

  L.widget("accident-steps", {
    title: "Co dělat po nehodě",
    mount: function (el) {
      var answers = {}, step = 0;
      var wrap = h("div", { class: "rb-acc" });
      el.appendChild(wrap);
      var presets = h("div", { class: "w-chips rb-acc-presets", role: "group", "aria-label": "Příklady nehod" });
      ACC_PRESETS.forEach(function (p) {
        presets.appendChild(h("button", { type: "button", class: "w-chip", text: p.label, onclick: function () { answers = Object.assign({}, p.a); step = ACC_Q.length; render(); } }));
      });
      wrap.appendChild(h("div", { class: "rb-ctl" }, h("span", { class: "rb-ctl-label", text: "Vyzkoušejte příklad, nebo odpovězte na otázky" }), presets));
      var first = h("ol", { class: "rb-acc-first" },
        h("li", null, accIcon("stop"), h("span", { html: "<b>Zastavit</b> – vždy, i při drobné škodě." })),
        h("li", null, accIcon("tri"), h("span", { html: "<b>Zajistit místo</b>: výstražná světla, vesta, trojúhelník; smíte zastavovat jiná vozidla." })),
        h("li", null, accIcon("aid"), h("span", { html: "<b>Zraněným pomoci</b> a přivolat záchrannou službu (155 / 112)." })));
      wrap.appendChild(h("div", { class: "rb-acc-card first" }, h("b", { class: "rb-acc-h", text: "Vždy hned po nehodě" }), first));
      var box = h("div", { class: "rb-acc-card", "aria-live": "polite" });
      wrap.appendChild(box);

      function verdict() {
        var why = [];
        if (answers.injury) why.push("došlo ke zranění");
        if (answers.over) why.push("škoda na vozidle zřejmě přesahuje 200 000 Kč");
        if (answers.third) why.push("je poškozen majetek třetí osoby");
        if (answers.infra) why.push("je poškozena silnice, zařízení nebo životní prostředí");
        if (answers.flow === false) why.push("sami neobnovíte plynulost provozu");
        return why;
      }
      function render() {
        L.clear(box);
        var dots = h("div", { class: "rb-acc-dots", "aria-hidden": "true" });
        ACC_Q.forEach(function (q, i) { dots.appendChild(h("span", { class: i < step ? "done" : i === step ? "cur" : "" })); });
        box.appendChild(dots);
        if (step < ACC_Q.length) {
          var q = ACC_Q[step];
          box.appendChild(h("p", { class: "rb-acc-q", html: (step + 1) + ". " + q.q }));
          if (q.hint) box.appendChild(h("p", { class: "w-note", text: q.hint }));
          box.appendChild(h("div", { class: "btn-row" },
            h("button", { type: "button", class: "btn primary small", text: "Ano", onclick: function () { answers[q.id] = true; step++; render(); } }),
            h("button", { type: "button", class: "btn small", text: "Ne", onclick: function () { answers[q.id] = false; step++; render(); } }),
            step > 0 ? h("button", { type: "button", class: "btn ghost small", text: "← Zpět", onclick: function () { step--; render(); } }) : null));
          return;
        }
        var why = verdict(), police = why.length > 0;
        box.appendChild(h("div", { class: "w-result " + (police ? "bad" : "good") },
          police ? "Nehodu musíte neprodleně ohlásit policii (158 / 112), protože " + why.join(", ") + "." : "Policii volat nemusíte – sepište společný záznam o dopravní nehodě."));
        var steps = police ? [
          ["police", "<b>Ohlásit nehodu policistovi</b> (158 nebo 112)."],
          answers.injury ? ["phone", "<b>Zraněným</b> poskytnout první pomoc a volat <b>155</b> (záchranná služba)."] : null,
          ["car", "<b>Nepřemisťovat vozidla</b> a neměnit stopy. Musí-li se situace změnit (vyproštění zraněného, uvolnění pro MHD), nejdřív <b>vyznačit polohu vozidel a stopy</b>."],
          ["stop", "<b>Zůstat na místě</b> do příchodu policisty (nebo se neprodleně vrátit po přivolání pomoci)."],
          ["noalc", "<b>Nepít alkohol</b> ani neužít jinou návykovou látku – nejméně do příjezdu policisty."],
          ["id", "Prokázat si navzájem <b>totožnost</b> a sdělit <b>údaje o vozidle</b>."]
        ] : [
          ["doc", "Sepsat a podepsat <b>společný záznam o dopravní nehodě</b> (místo, datum, čas, příčina, průběh, následky, účastníci, vozidla, nákres nebo fotky) – na papíře nebo v aplikaci."],
          ["id", "Prokázat si navzájem <b>totožnost</b> a sdělit <b>údaje o vozidle</b>."],
          ["car", "<b>Umožnit obnovení provozu</b> – zejména MHD; vozidla odstavit z jízdních pruhů."],
          ["noalc", "<b>Nepít alkohol</b> po nehodě, dokud by to ztížilo zjištění, zda jste pili před jízdou."]
        ];
        var ol = h("ol", { class: "rb-acc-steps" });
        steps.filter(Boolean).forEach(function (x) { ol.appendChild(h("li", null, accIcon(x[0]), h("span", { html: x[1] }))); });
        box.appendChild(ol);
        var sum = h("ul", { class: "rb-acc-sum" });
        ACC_Q.forEach(function (q) {
          var a = answers[q.id];
          sum.appendChild(h("li", { class: (q.invert ? a === false : a) ? "hit" : "" }, h("span", { html: q.q.replace(/<[^>]+>/g, "") }), h("b", { text: a ? " Ano" : " Ne" })));
        });
        box.appendChild(h("details", { class: "rb-acc-det" }, h("summary", { text: "Vaše odpovědi" }), sum));
        box.appendChild(h("div", { class: "btn-row" }, h("button", { type: "button", class: "btn small", text: "Začít znovu", onclick: function () { answers = {}; step = 0; render(); } })));
      }
      render();
    }
  });

  /* =====================================================================
   * 7) pedestrian-crossing – kvíz: chodci a cyklisté na přechodu
   * ===================================================================== */
  var PC_STD = ["Zastavím před přechodem a nechám ho přejít", "Zpomalím a projedu opatrně", "Projedu beze změny"];
  var PC_SC = [
    { id: "wait", q: "Chodec stojí na kraji chodníku u přechodu čelem k vozovce.", opts: PC_STD, ok: 0,
      why: "Chodec <b>zjevně hodlá přecházet</b>. Řidič ho nesmí ohrozit ani omezit, a je-li to potřeba, musí zastavit před přechodem (§ 5 odst. 2 písm. f)." },
    { id: "far", q: "Chodec už jde po přechodu v protisměrném pruhu směrem k vám.", opts: PC_STD, ok: 0,
      why: "Chodec na přechodu nesmí být omezen – kdybyste projeli, musel by zpomalit nebo se zastavit. Zastavte a nechte ho dojít." },
    { id: "back", q: "Dva lidé stojí na chodníku kousek od přechodu zády k vozovce a povídají si.", opts: PC_STD, ok: 1,
      why: "Nejeví úmysl přecházet, zastavovat nemusíte. Přechod je ale vždy místo zvýšené opatrnosti – sledujte je a buďte připraveni brzdit." },
    { id: "adj", q: "Dva pruhy v jednom směru. Auto v levém pruhu zastavilo před přechodem, za ním nic nevidíte.", opts: PC_STD, ok: 0,
      why: "Na přechodu a bezprostředně před ním se nesmí předjíždět – a za stojícím autem může být chodec. Zastavte také." },
    { id: "blind", q: "Chodec s bílou holí u přechodu mávne holí směrem do vozovky.", opts: PC_STD, ok: 0,
      why: "Nevidomý tak <b>ohlašuje úmysl přejít</b> (mávnutí bílou holí ve směru přecházení). Zastavte a umožněte mu bezpečné přejití." },
    { id: "bike", q: "Cyklista už vjel na přejezd pro cyklisty a přejíždí do vašeho pruhu.", opts: ["Zpomalím, případně zastavím – nesmím ho ohrozit", "Mám přednost, pokračuji", "Zatroubím, ať zastaví"], ok: 0,
      why: "Cyklistu přejíždějícího po přejezdu pro cyklisty řidič nesmí ohrozit (§ 5 odst. 2 písm. h). Cyklista sám ale nesmí vjet těsně před auto." }
  ];
  function pcScene(G, sc) {
    var svg = svgRoot("0 0 520 240", "Situace u přechodu: " + sc.q);
    svg.appendChild(s("rect", { x: 0, y: 0, width: 520, height: 240, class: "g-grass" }));
    svg.appendChild(s("rect", { x: 0, y: 28, width: 520, height: 32, class: "g-walk" }));
    svg.appendChild(s("rect", { x: 0, y: 180, width: 520, height: 32, class: "g-walk" }));
    svg.appendChild(s("rect", { x: 0, y: 60, width: 520, height: 120, class: "g-asphalt" }));
    svg.appendChild(s("line", { x1: 0, y1: 120, x2: 285, y2: 120, class: "g-line", "stroke-dasharray": sc.id === "adj" ? "16 12" : null }));
    svg.appendChild(s("line", { x1: 345, y1: 120, x2: 520, y2: 120, class: "g-line", "stroke-dasharray": sc.id === "adj" ? "16 12" : null }));
    var z = grp({ class: "g-zebra" });
    for (var y = 64; y < 178; y += 12) z.appendChild(s("rect", { x: 292, y: y, width: 46, height: 7 }));
    svg.appendChild(z);
    if (sc.id === "bike") {
      for (var y2 = 62; y2 < 178; y2 += 14) {
        svg.appendChild(s("rect", { x: 348, y: y2, width: 7, height: 7, fill: "var(--g-line)" }));
        svg.appendChild(s("rect", { x: 380, y: y2, width: 7, height: 7, fill: "var(--g-line)" }));
      }
      svg.appendChild(G.bike({ x: 367, y: 140, angle: 0 }));
      svg.appendChild(G.route("M367 128 V100", { color: "#2f9d5b", width: 2.4 }));
    }
    svg.appendChild(G.car({ x: 150, y: 150, angle: 90, color: G.COLORS.me }));
    svg.appendChild(G.route("M178 150 H260", { color: "#e8742a", width: 2.6, dashed: true }));
    if (sc.id === "adj") {
      svg.appendChild(G.car({ x: 262, y: 90, angle: 90, color: G.COLORS.blue }));
      svg.appendChild(G.pedestrian({ x: 315, y: 88, angle: 180, color: "#7a4fc9", cls: "rb-hidden-ped" }));
      svg.appendChild(G.route("M200 90 H236", { color: "#ffffff", width: 2 }));
    } else {
      svg.appendChild(G.car({ x: 440, y: 90, angle: -90, color: G.COLORS.grey }));
    }
    if (sc.id === "wait") { svg.appendChild(G.pedestrian({ x: 315, y: 190, angle: 0, color: "#7a4fc9" })); svg.appendChild(G.route("M315 182 V170", { color: "#7a4fc9", width: 2.2 })); }
    if (sc.id === "far") { svg.appendChild(G.pedestrian({ x: 315, y: 96, angle: 180, color: "#7a4fc9" })); svg.appendChild(G.route("M315 104 V124", { color: "#7a4fc9", width: 2.2 })); }
    if (sc.id === "back") { svg.appendChild(G.pedestrian({ x: 392, y: 202, angle: 180, color: "#7a4fc9" })); svg.appendChild(G.pedestrian({ x: 410, y: 202, angle: 180, color: "#c0392b" })); }
    if (sc.id === "blind") {
      svg.appendChild(G.pedestrian({ x: 315, y: 192, angle: 0, color: "#3a3f47", cane: true }));
      svg.appendChild(s("path", { d: "M318 178 a14 14 0 0 1 14 -2", fill: "none", stroke: "#ffffff", "stroke-width": 1.6, "stroke-dasharray": "3 3" }));
    }
    return svg;
  }

  L.widget("pedestrian-crossing", {
    title: "U přechodu: co uděláte?",
    mount: function (el, ctx) {
      var G = ctx.gfx, i = 0, score = 0, answered = false;
      var wrap = h("div", { class: "rb-pc" });
      el.appendChild(wrap);
      var head = h("div", { class: "rb-pc-head" });
      var stage = h("div", { class: "w-stage" });
      var q = h("p", { class: "rb-pc-q" });
      var opts = h("div", { class: "rb-pc-opts" });
      var fb = h("div", { class: "w-result", role: "status", "aria-live": "polite", hidden: true });
      var next = h("button", { type: "button", class: "btn primary small", text: "Další situace", hidden: true });
      wrap.appendChild(head); wrap.appendChild(stage); wrap.appendChild(q); wrap.appendChild(opts); wrap.appendChild(fb);
      wrap.appendChild(h("div", { class: "btn-row" }, next));
      function render() {
        var sc = PC_SC[i]; answered = false;
        head.textContent = "Situace " + (i + 1) + " z " + PC_SC.length + (score ? " · správně " + score : "");
        L.clear(stage); stage.appendChild(pcScene(G, sc));
        q.textContent = sc.q + " Jste řidič oranžového auta.";
        L.clear(opts); fb.hidden = true; next.hidden = true;
        sc.opts.forEach(function (o, k) {
          var b = h("button", { type: "button", class: "rb-pc-opt", text: o });
          b.addEventListener("click", function () {
            if (answered) return;
            answered = true;
            var good = k === sc.ok;
            if (good) score++;
            opts.querySelectorAll("button").forEach(function (x, kk) { x.classList.add(kk === sc.ok ? "is-ok" : kk === k ? "is-bad" : "is-dim"); x.disabled = true; });
            fb.hidden = false;
            fb.className = "w-result " + (good ? "good" : "bad");
            fb.innerHTML = (good ? "Správně. " : "Ne tak docela. ") + sc.why;
            stage.querySelectorAll(".rb-hidden-ped").forEach(function (n) { n.classList.add("show"); });
            next.hidden = false;
            next.textContent = i < PC_SC.length - 1 ? "Další situace" : "Začít znovu (" + score + " / " + PC_SC.length + ")";
          });
          opts.appendChild(b);
        });
      }
      next.addEventListener("click", function () { if (i < PC_SC.length - 1) i++; else { i = 0; score = 0; } render(); });
      render();
    }
  });

  /* =====================================================================
   * 8) traffic-hierarchy – co má přednost: pokyn, semafor, značka, zákon
   * ===================================================================== */
  var TH_LEVELS = [
    { id: "police", t: "Pokyny policisty", d: "a dalších osob oprávněných řídit či usměrňovat provoz" },
    { id: "temp", t: "Přechodná úprava", d: "přenosné značky (červenobílý sloupek), žluté čáry, dočasné semafory" },
    { id: "lights", t: "Světelné signály", d: "mají přednost před svislými značkami upravujícími přednost" },
    { id: "vert", t: "Svislé dopravní značky", d: "stálé – mají přednost před vodorovnými" },
    { id: "horiz", t: "Vodorovné dopravní značky", d: "čáry a symboly na vozovce" },
    { id: "law", t: "Obecná úprava – zákon", d: "např. pravidlo pravé ruky, 50 km/h v obci" }
  ];
  var TH_CONF = [
    { a: "Policista ukazuje „Volno“, semafor svítí červeně", w: "police", l: "lights", x: "Pokyny policisty jsou nadřazeny všem úpravám provozu – i semaforu." },
    { a: "Přenosná značka 30 km/h × stálá značka 50 km/h", w: "temp", l: "vert", x: "Přenosné svislé značky jsou nadřazeny všem dopravním značkám." },
    { a: "Žlutá přechodná čára × bílá stálá čára", w: "temp", l: "horiz", x: "Přechodné (žluté, oranžové) vodorovné značky jsou nadřazeny stálým." },
    { a: "Zelená na semaforu × značka „Dej přednost v jízdě!“", w: "lights", l: "vert", x: "Světelné signály jsou nadřazeny svislým značkám upravujícím přednost." },
    { a: "Svislá značka × vodorovná značka", w: "vert", l: "horiz", x: "Svislé stálé značky jsou nadřazeny vodorovným." },
    { a: "Značka „Hlavní pozemní komunikace“ × pravidlo pravé ruky", w: "vert", l: "law", x: "Místní úprava (značky) je nadřazena obecné úpravě (zákonu) – a platí i za snížené viditelnosti." },
    { a: "Přerušovaně bliká žlutá × značka „Stůj, dej přednost v jízdě!“", w: "vert", l: "lights", x: "Přerušované žluté světlo „Pozor!“ neřídí provoz – nejde o křižovatku řízenou semaforem. Platí značky." }
  ];
  function thIcon(id) {
    var svg = s("svg", { viewBox: "0 0 40 40", width: 34, height: 34, "aria-hidden": "true", class: "rb-th-ic" });
    var P = {
      police: [s("circle", { cx: 20, cy: 9, r: 5, fill: "#2a3a5c" }), s("rect", { x: 16, y: 3, width: 8, height: 3, rx: 1, fill: "#fff" }), s("path", { d: "M12 38 V20 Q12 15 20 15 Q28 15 28 20 V38 Z", fill: "#2f5fbf" }), s("path", { d: "M28 18 L36 7", stroke: "#2f5fbf", "stroke-width": 4, "stroke-linecap": "round" }), s("rect", { x: 33, y: 2, width: 4, height: 8, rx: 1, fill: "#fff", stroke: "#d43a2f" })],
      temp: [s("path", { d: "M18 18h4v4h-4zM18 26h4v4h-4zM18 34h4v4h-4z", fill: "#d43a2f" }), s("path", { d: "M18 22h4v4h-4zM18 30h4v4h-4z", fill: "#fff" }), s("circle", { cx: 20, cy: 11, r: 9, fill: "#fff", stroke: "#d43a2f", "stroke-width": 3 }), s("text", { x: 20, y: 14.5, "text-anchor": "middle", "font-size": 9, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: "30" })],
      lights: [s("rect", { x: 12, y: 2, width: 16, height: 36, rx: 5, fill: "#2a2e35" }), s("circle", { cx: 20, cy: 10, r: 4, fill: "#5a1513" }), s("circle", { cx: 20, cy: 20, r: 4, fill: "#5a4a13" }), s("circle", { cx: 20, cy: 30, r: 4, fill: "#2fd06a" })],
      vert: [s("rect", { x: 18, y: 20, width: 4, height: 18, fill: "#8a919c" }), s("path", { d: "M20 2 L36 18 L20 34 L4 18 Z", transform: "scale(.7) translate(8.5 0)", fill: "#fff", stroke: "#1b2230", "stroke-width": 1.5 }), s("path", { d: "M20 6 L30 16 L20 26 L10 16 Z", transform: "scale(.7) translate(8.5 1)", fill: "#f4c400" })],
      horiz: [s("rect", { x: 2, y: 8, width: 36, height: 26, rx: 3, fill: "#5d6470" }), s("path", { d: "M20 10 V32", stroke: "#fff", "stroke-width": 3 }), s("path", { d: "M8 21 h7 M25 21 h7", stroke: "#fff", "stroke-width": 2.5, "stroke-dasharray": "4 3" })],
      law: [s("rect", { x: 7, y: 3, width: 26, height: 34, rx: 3, fill: "#f4f4f0", stroke: "#5b4bb7", "stroke-width": 1.8 }), s("text", { x: 20, y: 27, "text-anchor": "middle", "font-size": 20, "font-weight": 800, fill: "#5b4bb7", "font-family": "system-ui, sans-serif", text: "§" })]
    }[id];
    P.forEach(function (n) { svg.appendChild(n); });
    return svg;
  }

  L.widget("traffic-hierarchy", {
    title: "Co platí, když si úpravy odporují?",
    mount: function (el) {
      var wrap = h("div", { class: "rb-th" });
      el.appendChild(wrap);
      var ladder = h("ol", { class: "rb-th-ladder" });
      var rows = {};
      TH_LEVELS.forEach(function (lv, i) {
        var li = h("li", { class: "rb-th-step", style: "--i:" + i },
          h("span", { class: "rb-th-n", text: String(i + 1) }), thIcon(lv.id),
          h("div", null, h("b", { text: lv.t }), h("span", { text: lv.d })),
          h("span", { class: "rb-th-badge", "aria-hidden": "true" }));
        rows[lv.id] = li; ladder.appendChild(li);
      });
      var conf = h("div", { class: "rb-th-conf", role: "group", "aria-label": "Konfliktní situace" });
      var out = h("div", { class: "w-result", role: "status", "aria-live": "polite", hidden: true });
      TH_CONF.forEach(function (c) {
        var b = h("button", { type: "button", class: "w-chip", "aria-pressed": "false", text: c.a });
        b.addEventListener("click", function () {
          conf.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          Object.keys(rows).forEach(function (k) {
            rows[k].classList.toggle("win", k === c.w);
            rows[k].classList.toggle("lose", k === c.l);
            rows[k].classList.toggle("dim", k !== c.w && k !== c.l);
            rows[k].querySelector(".rb-th-badge").textContent = k === c.w ? "platí" : k === c.l ? "ustupuje" : "";
          });
          out.hidden = false; out.className = "w-result good";
          out.textContent = c.x;
        });
        conf.appendChild(b);
      });
      wrap.appendChild(h("div", { class: "rb-th-grid" },
        h("div", null, h("p", { class: "w-note", text: "Vyberte situaci – žebříček ukáže, co má přednost." }), conf, out),
        ladder));
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
