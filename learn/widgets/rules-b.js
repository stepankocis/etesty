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

  /* Auto zepředu a zezadu je vykreslený model; lampy leží v samostatné vrstvě nad ním (i nad mlhou) a rozsvěcí je třída .on, viz upd().
   * Souřadnice: 100 jednotek = 1 m, počátek na vozovce uprostřed auta. */
  function plate(y) {
    return grp(null, s("rect", { x: -33.5, y: y, width: 67, height: 13.6, rx: 1.2, fill: "#f7f8f6" }), s("rect", { x: -33.5, y: y, width: 7, height: 13.6, rx: 1.2, fill: "#1f4fae" }),
      txt(-30, y + 11.4, "CZ", { size: 4, fill: "#fff" }), txt(3.5, y + 11, "1AB 2345", { size: 11.5, weight: 700, fill: "#15181d" }));
  }
  function lamps(cx, list) {
    var out = grp({ class: "rb-lampset", transform: "translate(" + cx + " 250)" });
    list.forEach(function (q) { // [druh světla, třída, tvar kreslený pro stranu k = −1 | 1, [x, y, poloměr, barva záře]]
      (q[4] || [-1, 1]).forEach(function (k) {
        if (q[3]) { var gl = root.Gfx.glow(k * q[3][0], q[3][1], q[3][2], q[3][3], "rb-glow " + (q[1] === "rb-head" ? "rb-glow-head" : "")); gl.setAttribute("data-l", q[0]); out.appendChild(gl); }
        var n = q[2](k); n.setAttribute("class", "rb-lamp " + q[1]); n.setAttribute("data-l", q[0]); out.appendChild(n);
      });
    });
    return out;
  }
  function carView(cx, name, plateY, cap) {
    return grp({ class: "rb-carview", transform: "translate(" + cx + " 250)" }, s("ellipse", { cx: 0, cy: 7, rx: 128, ry: 13, fill: "url(#g-soft)" }), s("ellipse", { cx: 0, cy: 7, rx: 106, ry: 6, fill: "url(#g-soft)" }),
      root.Gfx.sprite(name, "#e8742a"), plate(plateY), txt(0, 38, cap, { size: 13, cls: "rb-cap" }));
  }
  function circ(x, y, r) { return function (k) { return s("circle", { cx: k * x, cy: y, r: r }); }; }
  function poly(pts) { return function (k) { return s("path", { d: "M" + pts.map(function (p) { return k * p[0] + " " + p[1]; }).join(" L") + " Z", "stroke-linejoin": "round" }); }; }
  function strip_(pts) { return function (k) { return s("path", { d: "M" + pts.map(function (p) { return k * p[0] + " " + p[1]; }).join(" L"), fill: "none" }); }; }
  function frontLamps(cx) {
    return lamps(cx, [
      ["drl", "rb-drl", strip_([[65.5, -63.5], [78, -60.6], [103.5, -65.5]]), [86, -63, 22, "white"]],
      ["obrys", "rb-pos", strip_([[62, -78.6], [84, -84.5], [101, -85]])],
      ["potk dalk", "rb-head", circ(96.2, -71, 4.6), [92, -70, 30, "white"]],
      ["dalk", "rb-head", circ(80.8, -68.6, 4.2)],
      ["vystr", "rb-ind", poly([[99, -89], [104.5, -86], [105.5, -77], [101.5, -79]]), [102, -83, 24, "amber"]],
      ["mlhaP", "rb-fog", circ(89.8, -28, 6.8), [89.8, -28, 21, "white"]]
    ]);
  }
  function rearLamps(cx) {
    return lamps(cx, [
      ["obrys", "rb-tail", poly([[78, -98.5], [101, -98.8], [105.5, -94], [106, -88], [75.5, -88.5], [74, -94.5]]), [92, -92, 24, "red"]],
      ["vystr", "rb-ind", poly([[91, -85.6], [106, -85.6], [105.5, -79], [91, -80]]), [99, -82, 25, "amber"]],
      ["mlhaZ", "rb-rfog", function (k) { return s("rect", { x: k * 86.5 - 8.8, y: -27.2, width: 17.6, height: 6, rx: .8 }); }, [86.5, -24, 27, "red"], [-1]] // vlevo – na straně ke středu silnice
    ]);
  }

  L.widget("lights-chooser", {
    title: "Která světla rozsvítit?",
    mount: function (el, ctx) {
      var G = ctx.gfx;
      var st = { time: "den", place: "mimo", weather: "jasno", sit: "jizda", drl: true };
      var ids = { glowY: uid("gy"), fog: uid("fg") };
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
      svg.appendChild(s("defs", null, // osvětlená vozovka před autem, mlha a kužel pouliční lampy
        s("linearGradient", { id: ids.fog, x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#dfe4e9", "stop-opacity": 1 }), s("stop", { offset: .38, "stop-color": "#e3e8ec", "stop-opacity": .8 }), s("stop", { offset: .68, "stop-color": "#e6eaee", "stop-opacity": .82 }), s("stop", { offset: 1, "stop-color": "#e6eaee", "stop-opacity": .34 })),
        s("linearGradient", { id: ids.glowY, x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#ffe9b0", "stop-opacity": .5 }), s("stop", { offset: 1, "stop-color": "#ffe9b0", "stop-opacity": .04 }))));
      var deco = grp({ class: "rb-deco" }), weather = grp({ class: "rb-weather", "pointer-events": "none" });
      L.append(svg, [deco, carView(170, "carFront", -51.8, "zepředu"), carView(470, "carRear", -81.8, "zezadu"), weather, frontLamps(170), rearLamps(470)]);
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
        svg.setAttribute("class", "g-svg rb-svg rb-scene " + (night ? "is-night" : tun ? "is-tunnel" : "is-day"));
        deco.appendChild(G.backdrop({ w: 640, y: 206, h: 206, night: night, trees: !tun && st.place.indexOf("obec") !== 0 }));
        function facade(x, w, hh, i) { // dům z ulice; v noci se v některých oknech svítí
          var out = grp(null, s("rect", { x: x, y: 206 - hh, width: w, height: hh, fill: ["#c9b79c", "#b7a08a", "#c4c0b6", "#a9b0b5"][i % 4] }),
            s("path", { d: "M" + (x - 4) + " " + (206 - hh) + " l12 -20 h" + (w - 16) + " l12 20 z", fill: ["#8d4a38", "#6f4a3f", "#59616b"][i % 3] }), s("rect", { x: x, y: 206 - hh, width: w, height: 3, fill: "#000", opacity: .22 }));
          for (var wy = 206 - hh + 12, r = 0; wy < 186; wy += 27, r++) for (var wx = x + 9, c = 0; wx < x + w - 14; wx += 23, c++) {
            var lit = night && (r * 3 + c * 5 + i * 7) % 4 === 0;
            L.append(out, [s("rect", { x: wx - 1.2, y: wy - 1.2, width: 14.4, height: 18.4, fill: "#efece4" }), s("rect", { x: wx, y: wy, width: 12, height: 16, fill: lit ? "#ffd98a" : "#4d5f70", class: lit ? "rb-lit" : null }), s("path", { d: "M" + (wx + 6) + " " + wy + " v16", stroke: "#efece4", "stroke-width": 1.2 })]);
          }
          return out;
        }
        if (tun) {
          L.append(deco, [s("rect", { x: 0, y: 0, width: 640, height: 206, fill: "#15181d" }), s("path", { d: "M0 206 V70 Q320 -78 640 70 V206 Z", fill: "#4b4f55" }), s("path", { d: "M96 206 V104 Q320 18 544 104 V206 Z", fill: "#33373d" }), s("path", { d: "M196 206 V138 Q320 92 444 138 V206 Z", fill: "#1f2227" }),
            s("path", { d: "M0 150 L96 158 V206 H0 Z M640 150 L544 158 V206 H640 Z", fill: "#6a6e73", opacity: .55 })]);
          [[90, 44, 60, 9], [550, 44, 60, 9], [190, 62, 36, 6], [450, 62, 36, 6], [250, 100, 18, 3.4], [390, 100, 18, 3.4]].forEach(function (q) {
            L.append(deco, [s("ellipse", { cx: q[0], cy: q[1], rx: q[2], ry: q[2] * .5, fill: "url(#g-glow-amber)", opacity: .75 }), s("rect", { x: q[0] - q[2] * .32, y: q[1] - q[3] / 2, width: q[2] * .64, height: q[3], rx: q[3] / 2, fill: "#ffeec2" })]);
          });
        } else if (st.place === "obec-lit" || st.place === "obec-dark") {
          var town = grp({ class: "rb-town" });
          [[-14, 92, 118], [84, 70, 88], [160, 84, 104], [252, 62, 80], [322, 92, 112], [420, 72, 92], [498, 78, 120], [582, 74, 96]].forEach(function (b, i) { town.appendChild(facade(b[0], b[1], b[2], i)); });
          deco.appendChild(town);
          if (st.place === "obec-lit") [40, 320, 600].forEach(function (x, i) {
            var d = i === 2 ? -1 : 1;
            if (night) deco.appendChild(s("path", { d: "M" + (x + d * 22) + " 62 L" + (x + d * 22 - 62) + " 222 H" + (x + d * 22 + 62) + " Z", fill: "url(#" + ids.glowY + ")" }));
            L.append(deco, [s("path", { d: "M" + x + " 210 V66 Q" + x + " 56 " + (x + d * 10) + " 56 H" + (x + d * 18), stroke: "#4c535d", "stroke-width": 3.4, fill: "none", "stroke-linecap": "round" }), s("path", { d: "M" + (x + d * 12) + " 54 h" + d * 20 + " l" + -d * 3 + " 6 h" + -d * 15 + " z", fill: "#3a4049" })]);
            if (night) L.append(deco, [G.glow(x + d * 22, 61, 30, "amber"), s("ellipse", { cx: x + d * 22, cy: 60.5, rx: 8, ry: 2.2, fill: "#fff3cf" })]);
          });
        } else if (st.place === "dalnice") {
          var posts = "";
          for (var p = 14; p < 640; p += 46) posts += "M" + p + " 188 V212 ";
          L.append(deco, [s("path", { d: posts, stroke: "#767d86", "stroke-width": 4 }), s("path", { d: "M0 190 H640", stroke: "#8d949d", "stroke-width": 9 }), s("path", { d: "M0 187.6 H640", stroke: "#d6dbe0", "stroke-width": 2.6 }), s("path", { d: "M0 192.4 H640", stroke: "#c1c7ce", "stroke-width": 1.8 }), s("path", { d: "M0 190 H640", stroke: "#5f666f", "stroke-width": 1 })]);
        }
        if (night && !tun) {
          [[60, 30], [210, 22], [380, 40], [600, 26], [520, 14], [130, 52], [455, 60], [288, 12]].forEach(function (p) { deco.appendChild(s("circle", { cx: p[0], cy: p[1], r: .9, fill: "#fff", opacity: .8 })); });
          L.append(deco, [G.glow(318, 36, 34, "white"), s("circle", { cx: 318, cy: 36, r: 9, fill: "#f6f2e2" }), s("circle", { cx: 315, cy: 34, r: 2, fill: "#d9d3bd" }), s("circle", { cx: 321, cy: 39, r: 1.4, fill: "#d9d3bd" })]);
        }
        var wet = st.weather === "dest" || st.weather === "husty";
        L.append(deco, [s("rect", { x: 0, y: 206, width: 640, height: 94, class: "g-asphalt rb-road" }), s("rect", { x: 0, y: 206, width: 640, height: 10, fill: "#000", opacity: .25 }), s("rect", { x: 0, y: 212, width: 640, height: 2.4, class: "g-line rb-road", fill: "var(--g-line)" })]);
        if (wet) L.append(deco, [170, 470].map(function (x) { return s("ellipse", { cx: x, cy: 268, rx: 112, ry: 20, class: "rb-reflect" }); }));
        if (st.weather === "snih") deco.appendChild(s("path", { d: "M0 206 H640 V226 Q560 220 470 228 T260 226 T0 230 Z M0 292 Q120 284 300 291 T640 286 V300 H0 Z", fill: "#f3f6f9", opacity: night ? .5 : .88 }));
        // počasí
        if (st.weather === "mlha") {
          weather.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 300, fill: "url(#" + ids.fog + ")", opacity: night ? .42 : .82 }));
        } else if (wet || st.weather === "snih") {
          if (st.weather !== "dest") weather.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 300, fill: "#c3ccd6", opacity: night ? .12 : .3 }));
          var fall = grp({ class: st.weather === "snih" ? "rb-snowfall" : "rb-rainfall" + (st.weather === "husty" ? " heavy" : "") });
          var near = "", far = "", n = st.weather === "husty" ? 150 : st.weather === "snih" ? 120 : 60;
          for (var k = 0; k < n; k++) { // dlaždice 640×300 nakreslená dvakrát nad sebou → padá bez konce
            var x = (k * 73.7) % 680, y = (k * 47.3) % 300, big = k % 3 === 0;
            [0, -300].forEach(function (o) {
              var sx = (x + (o ? 34 : 0)).toFixed(1), sy = (y + o).toFixed(1);
              if (st.weather === "snih") { var r = big ? 2.3 : 1.3, c = "M" + (sx - r) + " " + sy + " a" + r + " " + r + " 0 1 0 " + 2 * r + " 0 a" + r + " " + r + " 0 1 0 " + -2 * r + " 0 "; if (big) near += c; else far += c; }
              else { var q = "M" + sx + " " + sy + (big ? " l-2.4 21 " : " l-1.5 13 "); if (big) near += q; else far += q; }
            });
          }
          if (st.weather === "snih") L.append(fall, [s("path", { d: far, fill: "#fff", opacity: .7 }), s("path", { d: near, fill: "#fff", opacity: .95 })]);
          else L.append(fall, [s("path", { d: far, stroke: "#dce8f4", "stroke-width": .8, opacity: .5 }), s("path", { d: near, stroke: "#eaf2fa", "stroke-width": 1.2, opacity: .6 })]);
          weather.appendChild(fall);
        }
      }

      function drawStrip(res) {
        L.clear(strip);
        var night = st.time === "noc" || st.place === "tunel";
        strip.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 96, class: "g-grass" }));
        strip.appendChild(G.road({ x: 0, y: 14, w: 640, h: 68, edge: st.place.indexOf("obec") === 0 ? "curb" : "verge" }));
        strip.appendChild(s("defs", null, [["Y", "#fff0a8", 250, .75], ["B", "#9cc2ff", 520, .7], ["F", "#fff3c4", 120, .7]].map(function (q) {
          return s("linearGradient", { id: ids.fog + q[0], gradientUnits: "userSpaceOnUse", x1: 70, y1: 0, x2: 70 + q[2], y2: 0 }, s("stop", { offset: 0, "stop-color": q[1], "stop-opacity": q[3] }), s("stop", { offset: .5, "stop-color": q[1], "stop-opacity": q[3] * .5 }), s("stop", { offset: 1, "stop-color": q[1], "stop-opacity": q[3] * .06 }));
        })));
        strip.appendChild(s("line", { x1: 0, y1: 48, x2: 640, y2: 48, class: "g-line", "stroke-dasharray": "16 12" }));
        if (night) strip.appendChild(s("rect", { x: 0, y: 0, width: 640, height: 96, fill: "#070b16", opacity: st.place === "obec-lit" || st.place === "tunel" ? .35 : .62 }));
        var L_ = res.lamps, cones = grp({ class: "rb-cones" });
        var stopped = st.sit === "porucha" || st.sit === "parkoviste";
        var x0 = 70, y = 66;
        if (!stopped) {
          if (lampShown(L_.dalk.st) || L_.dalk.st === "may") {
            cones.appendChild(s("path", { d: "M" + x0 + " " + (y - 6) + " L" + (x0 + 520) + " " + (y - 30) + " L" + (x0 + 520) + " " + (y + 18) + " L" + x0 + " " + (y + 6) + " Z", class: "rb-cone dalk" + (L_.dalk.st === "may" ? " may" : ""), fill: "url(#" + ids.fog + "B)" }));
          }
          if (lampShown(L_.potk.st)) {
            cones.appendChild(s("path", { d: "M" + x0 + " " + (y - 6) + " L" + (x0 + 210) + " " + (y - 18) + " L" + (x0 + 250) + " " + (y + 14) + " L" + x0 + " " + (y + 6) + " Z", class: "rb-cone potk", fill: "url(#" + ids.fog + "Y)" }));
          }
          if (L_.mlhaP.st === "may") cones.appendChild(s("path", { d: "M" + x0 + " " + (y - 8) + " L" + (x0 + 110) + " " + (y - 24) + " L" + (x0 + 110) + " " + (y + 16) + " L" + x0 + " " + (y + 8) + " Z", class: "rb-cone fog", fill: "url(#" + ids.fog + "F)" }));
        }
        strip.appendChild(cones);
        var me = G.car({ x: 50, y: y, angle: 90, color: G.COLORS.me, blink: L_.vystr.st === "on" ? "both" : null });
        strip.appendChild(me);
        if (lampShown(L_.potk.st) && !stopped) [-7, 7].forEach(function (k) { L.append(strip, [G.glow(70, y + k, 7, "white"), G.glow(29, y + k, 6, "red")]); });
        if (L_.mlhaZ.st === "on") strip.appendChild(G.glow(29, y - 6, 12, "red"));
        if (st.sit === "protijede") strip.appendChild(G.car({ x: 470, y: 31, angle: -90, color: G.COLORS.blue }));
        if (st.sit === "zavozidlem") strip.appendChild(G.car({ x: 190, y: 66, angle: 90, color: G.COLORS.green }));
        if (st.sit === "brzdi") { strip.appendChild(G.car({ x: 160, y: 66, angle: 90, color: G.COLORS.grey })); strip.appendChild(G.car({ x: 215, y: 66, angle: 90, color: G.COLORS.red })); }
        if (st.sit === "porucha") {
          // trojúhelník je ZA vozidlem – vozidlo stojí vpravo
          G.pose(me, 560, y, 90);
          strip.appendChild(G.sideVehicle("triangle", { x: 560 - (st.place === "dalnice" ? 500 : 250), y: 80, scale: 36 }));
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
        svg.appendChild(s("rect", { x: 0, y: TOP - 11, width: 640, height: lanes * LW + SH + 8, class: "g-verge" }));
        svg.appendChild(s("rect", { x: 0, y: TOP - 8, width: 640, height: lanes * LW + 8 + SH - 6, class: "g-asphalt" }));
        for (var kw = 0; kw < lanes; kw++) [.32, .68].forEach(function (q) { svg.appendChild(s("path", { d: "M0 " + (TOP + (kw + q) * LW) + " H640", class: "g-wear" })); });
        var posts = "";
        for (var px = 12; px < 640; px += 32) posts += "M" + px + " " + (TOP - 19) + " v5 ";
        L.append(svg, [s("path", { d: "M0 " + (TOP - 12.5) + " H640", stroke: "#000", "stroke-width": 3, opacity: .28 }), s("path", { d: posts, stroke: "#6f767f", "stroke-width": 3 }), s("path", { d: "M0 " + (TOP - 15) + " H640", stroke: "#9aa1aa", "stroke-width": 3.4, class: "g-dimmable" }), s("path", { d: "M0 " + (TOP - 16) + " H640", stroke: "#e3e7eb", "stroke-width": 1, class: "g-dimmable" })]);
        svg.appendChild(txt(8, 13, "střední dělicí pás", { anchor: "start", size: 11, weight: 700, cls: "rb-cap" }));
        svg.appendChild(s("line", { x1: 0, y1: TOP - 4, x2: 640, y2: TOP - 4, class: "g-line" }));
        for (var k = 1; k < lanes; k++) svg.appendChild(s("line", { x1: 0, y1: TOP + k * LW, x2: 640, y2: TOP + k * LW, class: "g-line", "stroke-dasharray": "18 14" }));
        var yS = TOP + lanes * LW;
        svg.appendChild(s("line", { x1: 0, y1: yS + 2, x2: 640, y2: yS + 2, class: "g-line" }));
        svg.appendChild(txt(8, yS + 24, "krajnice (zpevněná – „nouzový pruh“)", { anchor: "start", size: 11, weight: 600, fill: "#ffffff" }));
        laneGroups = [];
        var cols = [G.COLORS.blue, G.COLORS.grey, G.COLORS.red, G.COLORS.green, G.COLORS.white, G.COLORS.yellow, G.COLORS.teal, G.COLORS.purple];
        for (var i2 = 0; i2 < lanes; i2++) {
          var lg = [];
          var cy = TOP + i2 * LW + LW / 2;
          [150, 250, 350, 450, 560].forEach(function (x, j) {
            var tr = i2 === lanes - 1 && j === 2, cx = tr ? x + 10 : x + (i2 % 2) * 22;
            var el_ = tr ? G.truck({ x: cx, y: cy, angle: 90, cls: "g-braking" }) : G.car({ x: cx, y: cy, angle: 90, color: cols[(i2 * 3 + j) % cols.length], cls: "g-braking" });
            svg.appendChild(el_);
            lg.push({ el: el_, x: cx, y: cy, off: 0, run: 0, wait: (4 - j) * 130 + (j * 53) % 90 }); // první uhýbá ten vpředu
          });
          laneGroups.push(lg);
        }
        amb = G.car({ x: 30, y: TOP + LW, angle: 90, color: G.COLORS.ambulance, ambulance: true, beacon: true });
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
            laneGroups[i].forEach(function (c) { shift(c, moves[i] * 13); });
            result.hidden = true;
          }
          bl.addEventListener("click", function () { setMove(-1); });
          br.addEventListener("click", function () { setMove(1); });
          laneCtl.appendChild(h("div", { class: "rb-lane-row" }, h("b", { text: laneName(i) }), h("div", { class: "w-chips" }, bl, br)));
        })(i3);
      }
      /** Auto popojede a stočí se ke straně (dy jednotek od osy pruhu); vrací se couvnutím stejnou cestou. */
      function shift(c, off) {
        var from = c.off, id = ++c.run, ms = 900, creep = 9, wait = reduced() ? 0 : c.wait;
        function put(k) {
          if (id !== c.run) return;
          var e = k * k * (3 - 2 * k), o = from + (off - from) * e, dir = Math.abs(off) >= Math.abs(from) ? 1 : -1;
          c.off = o;
          G.pose(c.el, c.x + Math.abs(o) / 13 * creep, c.y + o, 90 + dir * (off - from) * 1.5 * Math.sin(Math.PI * k));
        }
        setTimeout(function () {
          if (id !== c.run || !c.el.isConnected) return;
          c.el.classList.remove("g-braking");
          G.tween(c.el, ms, put).then(function () { if (id === c.run) c.el.classList.add("g-braking"); });
        }, wait);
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
        G.drive(amb, d, r.ok ? 3400 : 1600, { stop: !r.ok, from: 90 }).then(function () {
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
          svg.appendChild(G.house({ x: b[0], y: b[1], w: b[2], h: b[3] }));
        });
        // ulice – v zónách bez obrubníků: jednolitá plocha
        svg.appendChild(s("rect", { x: 0, y: 86, width: 420, height: 130, class: paved ? "rb-paving" : "rb-shared" }));
        svg.appendChild(s("path", { d: "M0 86 H420 M0 216 H420", class: "rb-pave-line" }));
        if (!paved) svg.appendChild(s("path", { d: "M0 100 H420 M0 202 H420", class: "rb-gutter" }));
        // stromy
        [[232, 38, 19], [286, 48, 14], [270, 260, 19], [152, 262, 17], [212, 268, 13]].forEach(function (t) { svg.appendChild(G.tree({ x: t[0], y: t[1], r: t[2] })); });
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
          stop.appendChild(G.pedestrian({ x: 60, y: 97, color: "#1f9aa8", angle: 0, scale: 1.15 }));
        }
        svg.appendChild(stop); items.stop = stop;
        // chodci po celé šířce
        var walk = grp({ class: "rb-z rb-z-walk" });
        [[184, 134, -90, "#c0392b"], [214, 158, 90, "#7a4fc9"], [170, 194, 90, "#2f6fd4"], [372, 162, -90, "#e8e3d6"]].forEach(function (p, j) { walk.appendChild(G.pedestrian({ x: p[0], y: p[1], angle: p[2], color: p[3], look: j, scale: 1.15 })); });
        if (zone === "sdilena") walk.appendChild(G.bike({ x: 262, y: 160, angle: -90, scale: 1.4 }));
        svg.appendChild(walk); items.walk = walk;
        // děti a míč
        var kids = grp({ class: "rb-z rb-z-kids" + (zone === "obytna" ? "" : " is-no") });
        kids.appendChild(G.pedestrian({ x: 290, y: 176, color: "#e9b50f", child: true, angle: 90, look: 1, scale: 1.5 }));
        kids.appendChild(G.pedestrian({ x: 338, y: 174, color: "#2f9d5b", child: true, angle: -90, look: 0, scale: 1.5 }));
        kids.appendChild(G.ball(314, 184, 4));
        if (zone !== "obytna") kids.appendChild(s("path", { d: "M288 156 L340 190 M340 156 L288 190", stroke: "#d43a2f", "stroke-width": 4, "stroke-linecap": "round" }));
        if (zone !== "sdilena") { svg.appendChild(kids); items.kids = kids; }
        else { items.kids = kids; }
        // vjezd / výjezd – okraj vlevo dole
        var entry = grp({ class: "rb-z rb-z-entry" });
        entry.appendChild(s("rect", { x: 393, y: 104, width: 3, height: 34, fill: "#8a919c" }));
        entry.appendChild(G.postSign({ obytna: "IZ5a", pesi: "IZ6a", sdilena: "IZ10a" }[zone], 394, 106, 38));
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
  var TOW_M = 34.8; // jednotek na metr v boční scéně vlečení
  function sideVehicle(kind, x, color, o) {
    // x = zadní konec, směr jízdy doprava, vozovka y = 163; vrací {g, len}
    o = o || {};
    var G = root.Gfx, g = grp({ class: "rb-side" });
    if (kind === "moto" || kind === "moped") {
      var len = kind === "moto" ? 72 : 63;
      if (kind === "moto") g.appendChild(G.motoSide({ x: x, y: 163, scale: len / 74, color: color }));
      else g.appendChild(G.sideVehicle("mopedrider", { x: x + len / 2, y: 163, scale: TOW_M, color: color }));
      if (o.lights) g.appendChild(G.glow(x + len - 4, 163 - .86 * TOW_M, 13, "white"));
      return { g: g, len: len };
    }
    if (kind === "bus") {
      var k = 26, bus = G.sideVehicle("bus", { x: x + 5.5 * k, y: 163, scale: k, color: "#e9b50f" });
      if (o.passengers) [[-470, 0], [-410, 1], [-300, 2], [-240, 3], [-130, 1], [100, 0], [190, 3], [310, 2]].forEach(function (p) { // cestující za tónovaným sklem
        L.append(bus, [s("path", { d: "M" + (p[0] - 26) + " -140 q2 -34 26 -34 q24 0 26 34 z", fill: ["#a8453b", "#3b7f58", "#8f9bb0", "#7a5fa8"][p[1]], opacity: .75 }),
          s("ellipse", { cx: p[0], cy: -190, rx: 12.5, ry: 16, fill: ["#c99b78", "#a8764f", "#c99b78", "#7a4f35"][p[1]], opacity: .85 }), s("path", { d: "M" + (p[0] - 13.5) + " -190 a13.5 17 0 0 1 27 -2 q-13 -7 -27 2 z", fill: "#2a1d16", opacity: .9 })]);
      });
      g.appendChild(bus);
      return { g: g, len: 11.05 * k };
    }
    if (o.lights) g.appendChild(s("path", { d: "M" + (x + 143) + " 137 L" + (x + 236) + " 122 V163 L" + (x + 143) + " 140 Z", fill: "url(#g-beam-h)" }));
    g.appendChild(G.carSide({ x: x, y: 163, color: color, lights: o.lights }));
    if (o.triangle) g.appendChild(G.sideVehicle("triangle", { x: x + 9, y: 136, scale: 26, shadow: false }));
    return { g: g, len: 146 };
  }

  /** Červený praporek zavěšený v bodě (x, y): dir −1 vlevo, 1 vpravo; size = strana. */
  function flag(x, y, dir, size) {
    var a = size, d = "M0 0 Q" + dir * a * .3 + " " + -a * .08 + " " + dir * a * .55 + " " + a * .04 + " T" + dir * a + " " + a * .02 + " Q" + dir * a * .94 + " " + a * .5 + " " + dir * a * 1.02 + " " + a + " Q" + dir * a * .7 + " " + a * 1.1 + " " + dir * a * .45 + " " + a * 1.02 + " T0 " + a * 1.04 + " Z";
    return grp({ class: "rb-flag", transform: "translate(" + x + " " + y + ")" }, s("path", { d: d, fill: "#d8291d" }), s("path", { d: "M" + dir * a * .3 + " 0 q" + dir * a * .08 + " " + a * .5 + " 0 " + a + " M" + dir * a * .72 + " " + a * .05 + " q" + dir * a * .07 + " " + a * .5 + " 0 " + a * .96, stroke: "#7d120b", "stroke-width": a * .1, opacity: .35, fill: "none" }), s("path", { d: "M" + dir * a * .5 + " " + a * .04 + " q" + dir * a * .07 + " " + a * .5 + " 0 " + a * .96, stroke: "#ff8a7c", "stroke-width": a * .1, opacity: .5, fill: "none" }));
  }

  L.widget("towing-check", {
    title: "Vlečení – je to podle pravidel?",
    mount: function (el, ctx) {
      var G = ctx.gfx;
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
          s("rect", { width: 6, height: 6, fill: "#d43a2f" }), s("rect", { x: 6, width: 6, height: 6, fill: "#ffffff" })),
          s("linearGradient", { id: stripeId + "h", x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": .45 }), s("stop", { offset: .4, "stop-color": "#fff", "stop-opacity": 0 }), s("stop", { offset: 1, "stop-color": "#000", "stop-opacity": .45 }))));
        var PX = TOW_M, TR = 112; // TR = délka přívěsu i s ojí
        var towerKind = st.tower === "privěs" ? "auto" : st.tower;
        var towedKind = st.towed === "privěs" ? "auto" : st.towed;
        var towerLen = towerKind === "moto" ? 72 : towerKind === "moped" ? 63 : 146;
        var towedLen = towedKind === "bus" ? 287 : towedKind === "moto" ? 72 : 146, towedTr = st.towed === "privěs" ? TR : 0;
        var gap = Math.max(4, st.dist * PX);
        var total = towedTr + towedLen + gap + towerLen + (st.tower === "privěs" ? TR : 0);
        W = Math.max(660, total + 12);
        var x0 = Math.max(6, (W - total) / 2);
        svg.setAttribute("viewBox", "0 0 " + W + " 190");
        L.append(svg, [G.backdrop({ w: W, y: 156, h: 156 }), s("rect", { x: 0, y: 150, width: W, height: 8, class: "g-grass" }), s("rect", { x: 0, y: 156, width: W, height: 3, class: "g-verge" }),
          s("rect", { x: 0, y: 158, width: W, height: 32, class: "g-asphalt" }), s("line", { x1: 0, y1: 174, x2: W, y2: 174, class: "g-line", "stroke-dasharray": "26 18", "stroke-width": 1.8 })]);
        if (towedTr) svg.appendChild(G.sideVehicle("trailer", { x: x0 + 1.17 * PX, y: 163, scale: PX }));
        var towedX = x0 + towedTr, linkA = towedX + towedLen, linkB = linkA + gap;
        var towed = sideVehicle(towedKind, towedX, "#2f6fd4", { triangle: st.triangle, passengers: st.towed === "bus" });
        svg.appendChild(towed.g);
        var towerX = linkB + (st.tower === "privěs" ? TR : 0);
        if (st.tower === "privěs") svg.appendChild(G.sideVehicle("trailer", { x: linkB + 1.17 * PX, y: 163, scale: PX }));
        var tower = sideVehicle(towerKind, towerX, "#e8742a", { lights: st.lights });
        svg.appendChild(tower.g);
        // spojnice
        var okD = st.dist >= (st.link === "tyc" ? 1 : 2.5) && st.dist <= 6;
        if (st.link === "tyc") {
          L.append(svg, [s("rect", { x: linkA - 3, y: 146, width: gap + 6, height: 4.6, rx: 2.2, fill: st.marked ? "url(#" + stripeId + ")" : "#7d848e" }), s("rect", { x: linkA - 3, y: 146, width: gap + 6, height: 4.6, rx: 2.2, fill: "url(#" + stripeId + "h)" }),
            s("circle", { cx: linkA - 2, cy: 148.3, r: 3.2, fill: "none", stroke: "#3a3f47", "stroke-width": 1.8 }), s("circle", { cx: linkB + 2, cy: 148.3, r: 3.2, fill: "none", stroke: "#3a3f47", "stroke-width": 1.8 })]);
        } else {
          var mid = (linkA + linkB) / 2, sag = Math.min(7, gap / 14), rope = "M" + (linkA - 2) + " 148 Q" + mid + " " + (148 + sag * 2) + " " + (linkB + 2) + " 148";
          L.append(svg, [s("path", { d: rope, fill: "none", stroke: "#1d4f9e", "stroke-width": 3 }), s("path", { d: rope, fill: "none", stroke: "#dfe7f2", "stroke-width": 1.4, "stroke-dasharray": "2.4 3.6" })]);
          if (st.marked) svg.appendChild(flag(mid, 148 + sag, 1, 13)); // praporek visí z lana
        }
        // kóta
        var kc = okD ? "var(--good)" : "var(--bad)";
        svg.appendChild(s("path", { d: "M" + linkA + " 52 V62 M" + linkB + " 52 V62 M" + linkA + " 57 H" + linkB, stroke: kc, "stroke-width": 1.8, fill: "none" }));
        svg.appendChild(s("text", { x: (linkA + linkB) / 2, y: 46, "text-anchor": "middle", "font-size": 13, "font-weight": 800, fill: kc, "font-family": "system-ui, sans-serif", text: st.dist.toLocaleString("cs-CZ") + " m" }));
        // tachometr
        var sc = st.speed <= 60 ? "var(--good)" : "var(--bad)";
        svg.appendChild(grp({ transform: "translate(34 30)", class: "rb-tow-badge" },
          s("circle", { r: 22, fill: "var(--surface)", stroke: sc, "stroke-width": 3 }),
          s("text", { y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: sc, "font-family": "system-ui, sans-serif", text: String(st.speed) }),
          s("text", { y: 16, "text-anchor": "middle", "font-size": 7, fill: "currentColor", "font-family": "system-ui, sans-serif", text: "km/h" })));
        svg.appendChild(txt(towedX + towedLen / 2, 187, "vlečené", { size: 11, fill: "#ffffff" }));
        svg.appendChild(txt(towerX + (towerKind === "auto" ? 73 : 36), 187, "vlečné", { size: 11, fill: "#ffffff" }));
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

      var PX = 55, SK = 60.6; // jednotek na metr (kóty) a měřítko pick-upu, aby byl v obou pohledech stejně dlouhý (5,2 m)
      function lampOn(svgEl, x, y, col, r) { L.append(svgEl, [ctx.gfx.glow(x, y, r || 17, col), s("circle", { cx: x, cy: y, r: 3.6, fill: col === "red" ? "#ff5a4c" : "#fffdf0" })]); }
      function mark(svgEl, x, y, dir, isFront) {
        // dir: -1 vlevo (zadní konec), +1 vpravo (přední konec)
        if (!st.night) { svgEl.appendChild(flag(x, y - 2, dir, 20)); return; }
        var low = 122; // 1,5 m nad vozovkou (vozovka y = 190, 1 m = 55 px)
        svgEl.appendChild(s("path", { d: "M" + x + " " + y + " V" + (low + 12), stroke: "#aab3c5", "stroke-width": 1.6 }));
        lampOn(svgEl, x, low + 4, isFront ? "white" : "red", 22);
        svgEl.appendChild(s("rect", { x: x - 6, y: low + 13, width: 12, height: 8, rx: 1.5, fill: isFront ? "#f4f4f0" : "#c8271c", stroke: "#20242b", "stroke-width": 1 }));
      }
      /** Svazek prken: světlejší hrany, léta a čela. */
      function boards(x, y, w, hh, n) {
        var out = grp({ class: "rb-boards" }), t = hh / n;
        for (var i = 0; i < n; i++) {
          var o = (i * 7) % 5 - 2, yy = y + i * t;
          L.append(out, [s("rect", { x: x + (i ? Math.abs(o) : 0), y: yy, width: w - (i ? Math.abs(o) * 2 : 0), height: t - .5, rx: .6, fill: "url(#g-wood)" }), s("path", { d: "M" + (x + 6) + " " + (yy + t * .45) + " q" + w * .3 + " " + (i % 2 ? .9 : -.9) + " " + w * .62 + " 0 t" + (w * .32) + " .4", stroke: "#7a4f22", "stroke-width": .5, opacity: .55, fill: "none" })]);
        }
        return out;
      }

      function drawSide() {
        L.clear(side);
        var ground = 190, G = ctx.gfx;
        L.append(side, [G.backdrop({ w: 720, y: 184, h: 184, night: st.night }), s("rect", { x: 0, y: 178, width: 720, height: 8, class: "g-grass" + (st.night ? " rb-nightfall" : "") }), s("rect", { x: 0, y: 185, width: 720, height: 25, class: "g-asphalt" + (st.night ? " rb-nightfall" : "") })]);
        var vx0 = 190, vlen = 5.2 * PX, vx1 = vx0 + vlen; // zadní a přední konec vozidla
        var car = G.sideVehicle("pickup", { x: vx0 + 2.523 * SK, y: ground, scale: SK, color: "#e8742a" });
        if (st.night) car.classList.add("rb-nightcar");
        // nosič: stojky na korbě a střeše
        side.appendChild(s("path", { d: "M" + (vx0 + 10) + " 130 V82 M" + (vx0 + 60) + " 130 V82 M" + (vx0 + 128) + " 90 V82 M" + (vx0 + 172) + " 88 V82 M" + (vx0 + 6) + " 82 H" + (vx0 + 178), stroke: st.night ? "#59616d" : "#2f343c", "stroke-width": 3, fill: "none", "stroke-linecap": "round" }));
        side.appendChild(car);
        if (st.night) { lampOn(side, vx1 - 5, 141, "white", 20); lampOn(side, vx0 + 3, 138, "red", 14); side.appendChild(s("path", { d: "M" + (vx1 - 2) + " 139 L" + (vx1 + 190) + " 122 V190 H" + (vx1 + 70) + " L" + (vx1 - 2) + " 143 Z", fill: "url(#g-beam-h)" })); }
        var xL = vx0 - st.rear * PX, xR = vx1 + st.front * PX;
        if (st.front === 0) xR = vx1 - 10;
        var wood = boards(xL, 67, xR - xL, 14, 3);
        if (st.night) wood.classList.add("rb-nightcar");
        side.appendChild(wood);
        [vx0 + 34, vx0 + 150].forEach(function (x) { side.appendChild(s("path", { d: "M" + x + " 66 V83", stroke: "#1f4fae", "stroke-width": 3.4 })); }); // upínací popruhy
        // kóty
        function dim(a, b, y, label, warn) {
          var c = warn ? "var(--bad)" : "var(--muted)";
          side.appendChild(s("path", { d: "M" + a + " " + (y - 5) + " V" + (y + 5) + " M" + b + " " + (y - 5) + " V" + (y + 5) + " M" + a + " " + y + " H" + b, stroke: c, "stroke-width": 1.5, fill: "none" }));
          side.appendChild(s("text", { x: (a + b) / 2, y: y - 7, "text-anchor": "middle", "font-size": 12, "font-weight": 800, fill: c, "font-family": "system-ui, sans-serif", text: label }));
        }
        if (st.rear > 0) dim(xL, vx0, 30, st.rear.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }) + " m", st.rear > 1);
        if (st.front > 0) dim(vx1, xR, 30, st.front.toLocaleString("cs-CZ", { minimumFractionDigits: 1 }) + " m", st.front > 1);
        if (st.rear > 1) mark(side, xL + 1, 80, 1, false);
        if (st.front > 1) mark(side, xR - 1, 80, -1, true);
        if (st.night && (st.rear > 1 || st.front > 1)) {
          side.appendChild(s("path", { d: "M0 " + 117 + " H720", stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "4 4" }));
          side.appendChild(txt(714, 112, "max. 1,5 m nad vozovkou (odrazky)", { anchor: "end", size: 10, weight: 600, cls: "rb-cap" }));
        }
        side.appendChild(txt(24, 204, "← vzad", { anchor: "start", size: 10, weight: 600, fill: "#ffffff" }));
        side.appendChild(txt(700, 204, "směr jízdy →", { anchor: "end", size: 10, weight: 600, fill: "#ffffff" }));
      }
      function drawTop() {
        L.clear(top);
        var G = ctx.gfx, vx0 = 190, vx1 = vx0 + 5.2 * PX, yT = 36, w = 1.84 * SK, dark = st.night ? " rb-nightfall" : ""; // vozidlo shora
        L.append(top, [s("rect", { x: 0, y: 0, width: 720, height: 250, class: "g-grass" + dark }), s("rect", { x: 0, y: 11, width: 720, height: 230, class: "g-verge" + dark }), s("rect", { x: 0, y: 14, width: 720, height: 224, class: "g-asphalt" + dark }),
          s("line", { x1: 0, y1: 222, x2: 720, y2: 222, class: "g-line" + dark })]);
        [62, 122].forEach(function (y) { top.appendChild(s("path", { d: "M0 " + y + " H720", class: "g-wear", "stroke-width": 16 })); });
        var S = root.GfxSprites && root.GfxSprites.pickupTop, body = grp({ transform: "translate(" + (vx0 + 2.5 * SK) + " " + (yT + w / 2) + ") rotate(90) scale(" + SK / 100 + ")", class: st.night ? "rb-nightcar" : null });
        if (S && S.s) body.appendChild(grp({ class: "g-shadow", transform: "translate(9 -7)" }, s("image", { href: S.s.i, x: S.s.x, y: S.s.y, width: S.s.w, height: S.s.h, preserveAspectRatio: "none" })));
        body.appendChild(G.sprite("pickupTop", "#e8742a"));
        top.appendChild(body);
        // obrysová světla (vpředu i vzadu u boku)
        var edge = yT + w; // spodní (pravý) bok vozidla
        [[vx1 - 12, edge - 7, "white"], [vx0 + 3, edge - 7, "red"]].forEach(function (p) { lampOn(top, p[0], p[1], p[2], st.night ? 22 : 9); });
        top.appendChild(s("path", { d: "M" + (vx0 - 20) + " " + edge + " H" + (vx1 + 30), stroke: "#fff", "stroke-width": 1.2, "stroke-dasharray": "5 4" }));
        top.appendChild(txt(vx1 + 34, edge + 4, "okraj obrysových světel", { anchor: "start", size: 10, weight: 600, fill: "#ffffff" }));
        // náklad do boku: prkna napříč korbou
        var so = st.side * 1.1; // px
        var lx0 = vx0 + 14, lx1 = vx0 + 106, len = w - 18 + so;
        var load = grp({ transform: "translate(" + lx0 + " " + (yT + 9) + ") matrix(0 1 1 0 0 0)", class: st.night ? "rb-nightcar" : null }, s("rect", { x: 5, y: 4, width: len, height: lx1 - lx0 + 2, fill: "#000", opacity: .3 }), boards(0, 0, len, lx1 - lx0, 7));
        top.appendChild(load);
        if (st.side > 0) {
          var c = st.side > 40 ? "var(--bad)" : "#ffffff";
          top.appendChild(s("path", { d: "M" + (lx1 + 12) + " " + edge + " V" + (edge + so - 10 + 10) + " M" + (lx1 + 6) + " " + edge + " H" + (lx1 + 18) + " M" + (lx1 + 6) + " " + (edge + so) + " H" + (lx1 + 18), stroke: c, "stroke-width": 1.6, fill: "none" }));
          top.appendChild(s("text", { x: lx1 + 24, y: edge + so / 2 + 4, "font-size": 12, "font-weight": 800, fill: c, "font-family": "system-ui, sans-serif", text: st.side + " cm" }));
        }
        var needSide = st.side > 40 && !(st.agri && !st.night);
        if (needSide) {
          var yy = edge + so - 10;
          if (!st.night) top.appendChild(flag(lx0 + 2, yy + 7, 1, 18));
          else { lampOn(top, lx0 + 5, yy + 6, "red"); lampOn(top, lx1 - 5, yy + 6, "white"); }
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
    var svg = svgRoot("88 6 404 226", "Situace u přechodu: " + sc.q);
    var P = { hints: [] }; // části, které se po odpovědi pohnou
    function hint(d, color, dashed) { // šipka „kam se kdo chystá“
      var r = G.route(d, { color: color, width: 2.8, dashed: dashed });
      r.classList.add("rb-hint"); P.hints.push(r); svg.appendChild(r);
    }
    svg.appendChild(s("rect", { x: 0, y: 0, width: 520, height: 240, class: "g-grass" }));
    svg.appendChild(s("rect", { x: 0, y: 28, width: 520, height: 32, class: "g-walk" }));
    svg.appendChild(s("rect", { x: 0, y: 180, width: 520, height: 32, class: "g-walk" }));
    svg.appendChild(G.road({ x: 0, y: 60, w: 520, h: 120 }));
    [[120, 14, 11, 1], [206, 10, 13, 0], [420, 14, 12, 2], [150, 226, 12, 2], [262, 230, 13, 1], [472, 226, 12, 0]].forEach(function (t) { svg.appendChild(G.tree({ x: t[0], y: t[1], r: t[2], kind: t[3] })); });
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
      svg.appendChild(P.bike = G.bike({ x: 367, y: 146, angle: 0, scale: 2 }));
      hint("M367 118 V86", "#2f9d5b");
    }
    svg.appendChild(P.me = G.car({ x: 130, y: 150, angle: 90, color: G.COLORS.me, scale: 1.3 }));
    hint("M164 150 H262", "#e8742a", true);
    if (sc.id === "adj") {
      svg.appendChild(G.car({ x: 254, y: 90, angle: 90, color: G.COLORS.blue, scale: 1.3, cls: "g-braking" }));
      svg.appendChild(P.ped = G.pedestrian({ x: 315, y: 84, angle: 180, color: "#7a4fc9", scale: 1.8, cls: "rb-hidden-ped" }));
    } else {
      svg.appendChild(G.car({ x: 446, y: 90, angle: -90, color: G.COLORS.grey, scale: 1.3 }));
    }
    if (sc.id === "wait") { svg.appendChild(P.ped = G.pedestrian({ x: 315, y: 188, angle: 0, color: "#7a4fc9", scale: 1.8, stand: true })); hint("M315 142 V104", "#7a4fc9"); }
    if (sc.id === "far") { svg.appendChild(P.ped = G.pedestrian({ x: 315, y: 92, angle: 180, color: "#7a4fc9", scale: 1.8 })); hint("M315 112 V146", "#7a4fc9"); }
    if (sc.id === "back") {
      svg.appendChild(G.pedestrian({ x: 384, y: 197, angle: 180, color: "#7a4fc9", scale: 1.8, stand: true }));
      svg.appendChild(G.pedestrian({ x: 412, y: 199, angle: 180, color: "#c0392b", scale: 1.8, stand: true }));
      var bub = grp({ transform: "translate(6 -12)", fill: "#fff", stroke: "#1b2230", "stroke-width": .8 }, s("path", { d: "M424 156 h26 a5 5 0 0 1 5 5 v6 a5 5 0 0 1 -5 5 h-20 l-6 5 l1 -5 a5 5 0 0 1 -5 -5 v-6 a5 5 0 0 1 4 -5 z" }));
      [430, 437, 444].forEach(function (x) { bub.appendChild(s("circle", { cx: x, cy: 164, r: 1.5, fill: "#1b2230", stroke: "none" })); });
      svg.appendChild(bub);
    }
    if (sc.id === "blind") {
      svg.appendChild(P.ped = G.pedestrian({ x: 312, y: 188, angle: 0, color: "#1f9aa8", cane: true, scale: 1.8, stand: true, cls: "rb-cane-wave" }));
    }
    return { svg: svg, parts: P };
  }

  /** Po odpovědi scéna ukáže správné chování: auto zastaví před přechodem, chodec (cyklista) přejde, auto se rozjede. */
  function pcPlay(G, sc, P) {
    var STOP = 256;
    function at(x) { G.pose(P.me, x, 150, 90, 1.3); }
    P.hints.forEach(function (n) { n.classList.add("is-off"); });
    if (reduced()) { // bez pohybu: jen výsledek – auto stojí před přechodem
      if (sc.id !== "back") { P.me.classList.add("g-braking"); at(STOP); }
      return;
    }
    if (sc.id === "back") return G.tween(P.me, 5000, function (k) { // u přechodu zpomalí, sleduje je a projede
      P.me.classList.toggle("g-braking", k > .12 && k < .42);
      at(130 + 410 * (k + 0.11 * Math.sin(2 * Math.PI * k)));
    });
    var stopped = G.drive(P.me, "M130 150 H" + STOP, 1900, { scale: 1.3, from: 90 }).then(function (ok) { P.me.classList.add("g-braking"); return ok; }), gone;
    if (P.bike) {
      gone = G.tween(P.bike, 2800, function (k) { G.pose(P.bike, 367, 146 - 190 * k, 0, 2); P.bike.__ride(95 * k); });
    } else {
      var down = sc.id === "far" || sc.id === "adj";
      gone = (down ? Promise.resolve() : stopped).then(function () {
        P.ped.classList.remove("rb-cane-wave");
        return G.walk(P.ped, down ? 315 : 312, down ? 198 : 44, down ? 3400 : 4200);
      });
    }
    return Promise.all([stopped, gone]).then(function () {
      P.me.classList.remove("g-braking");
      return G.drive(P.me, "M" + STOP + " 150 H545", 2300, { scale: 1.3, stop: false });
    });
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
        var scene = pcScene(G, sc);
        L.clear(stage); stage.appendChild(scene.svg);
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
            pcPlay(G, sc, scene.parts);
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
      police: [grp({ transform: "translate(20 62) scale(.25)" }, root.Gfx.sprite("po_raise_front"))],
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
