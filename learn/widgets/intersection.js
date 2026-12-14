/* learn/widgets/intersection.js – vlastník: agent intersection.
 * Widgety: intersection-trainer (pořadí vozidel), priority-sandbox (pískoviště přednosti), cyclist-passing (předjíždění cyklisty).
 * Logika přednosti je v learn/rightofway.js (Learn.rightOfWay). Při načtení se nesahá na DOM. */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  /* ====================================================================
   * Sdílená scéna křižovatky
   * ==================================================================== */
  var S = 400, C = 200, HR = 50;          // plátno, střed, polovina šířky vozovky
  var LANE = 30, TRACK = 11;              // osa jízdního pruhu / koleje od středu
  var ROT = { s: 0, w: 90, n: 180, e: 270 };
  var LETTERS = ["A", "B", "C", "D", "E", "F"];
  var FROM_LONG = { n: "shora", e: "zprava", s: "zdola", w: "zleva" };
  var TURN_LONG = { straight: "rovně", left: "vlevo", right: "vpravo" };

  function R() { return L.rightOfWay; }
  function reduceMotion() { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); }

  function rot(p, deg) { // otočení bodu (relativně ke středu) po směru hodinových ručiček
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  }
  function abs(p, deg) { var q = rot(p, deg); return [C + q[0], C + q[1]]; }
  function fmt(n) { return Math.round(n * 10) / 10; }

  function vehicleScale(kind) { return kind === "tram" ? 0.6 : kind === "truck" ? 0.72 : kind === "bus" ? 0.6 : 1; }
  function vehicleLen(kind) {
    var base = { car: 42, emergency: 42, truck: 80, bus: 110, tram: 150, bike: 20, moto: 24 }[kind] || 42;
    return base * vehicleScale(kind);
  }
  function laneOf(v) { return v.kind === "tram" ? TRACK : LANE; }

  /** Cesta vozidla v rámci ramene „s“ (střed = 0,0, y dolů), pak otočená na skutečné rameno. */
  function pathPoints(v, opts) {
    opts = opts || {};
    var l = laneOf(v), y0 = HR + 10 + vehicleLen(v.kind) / 2 + (opts.queue || 0), far = 260;
    var cmds;
    if (v.turn === "right") cmds = [["M", [l, y0]], ["L", [l, HR]], ["Q", [l, l], [HR, l]], ["L", [far, l]]];
    else if (v.turn === "left") cmds = [["M", [l, y0]], ["L", [l, HR]], ["Q", [l, -l], [-HR, -l]], ["L", [-far, -l]]];
    else cmds = [["M", [l, y0]], ["L", [l, -far]]];
    return { cmds: cmds, start: [l, y0] };
  }
  function pathD(v, opts, cut) {
    var pp = pathPoints(v, opts), deg = ROT[v.from];
    return pp.cmds.map(function (c, i) {
      var pts = c.slice(1).map(function (p) {
        if (cut && i === pp.cmds.length - 1) { // zkrácená šipka pro náhled trasy
          var len = Math.max(Math.abs(p[0]), Math.abs(p[1]));
          var k = (HR + 46) / len; p = [p[0] * (Math.abs(p[0]) > Math.abs(p[1]) ? k : 1), p[1] * (Math.abs(p[1]) >= Math.abs(p[0]) ? k : 1)];
        }
        var q = abs(p, deg); return fmt(q[0]) + " " + fmt(q[1]);
      });
      return c[0] + pts.join(" ");
    }).join(" ");
  }
  function startPose(v, opts) {
    var pp = pathPoints(v, opts), q = abs(pp.start, ROT[v.from]);
    return { x: q[0], y: q[1], angle: ROT[v.from] };
  }

  var NAMED = { "červen": "red", "modr": "blue", "zelen": "green", "žlut": "yellow", "fialov": "purple", "tyrkys": "teal", "bíl": "white", "šed": "grey", "oranž": "#c2621b", "čern": "black" };
  function colorOf(v) {
    var G = root.Gfx.COLORS;
    if (v.id === "me" || v.color === "me") return G.me;
    if (v.kind === "emergency") return G.ambulance;
    if (v.kind === "tram") return G.tram;
    var c = v.color;
    if (!c) {
      var nm = (v.name || "").toLowerCase();
      Object.keys(NAMED).forEach(function (k) { if (!c && nm.indexOf(k) !== -1) c = NAMED[k]; });
    }
    if (!c) c = "blue";
    return c.charAt(0) === "#" ? c : (G[c] || G.blue);
  }

  function drawVehicle(v, label) {
    var G = root.Gfx, col = colorOf(v), blink = v.turn === "left" ? "left" : v.turn === "right" ? "right" : null;
    var o = { x: 0, y: 0, color: col, label: label, blink: blink };
    var el;
    if (v.kind === "tram") el = G.tram(o);
    else if (v.kind === "truck") el = G.truck(o);
    else if (v.kind === "bus") el = G.bus(o);
    else if (v.kind === "bike") el = G.bike(o);
    else if (v.kind === "moto") el = G.moto(o);
    else el = G.car(Object.assign(o, { beacon: v.kind === "emergency" }));
    return el;
  }
  function setPose(el, x, y, ang, sc) {
    el.setAttribute("transform", "translate(" + fmt(x) + " " + fmt(y) + ") rotate(" + fmt(ang) + ")" + (sc !== 1 ? " scale(" + sc + ")" : ""));
    var lab = el.querySelector(".g-label");
    if (lab) lab.setAttribute("transform", "rotate(" + fmt(-ang) + ")" + (sc !== 1 ? " scale(" + fmt(1 / sc * 1.15) + ")" : " scale(1.15)"));
  }

  /* ---- vlastní malé značky (když knihovna značek P2/P4/P6 ještě není) ---- */
  function signGlyph(code, size) {
    var s = L.s;
    if (L.signs[code] && L.signs[code].draw) {
      var gw = s("g");
      var art = L.drawSign(code, size);
      art.setAttribute("x", -size / 2); art.setAttribute("y", -size / 2);
      art.setAttribute("width", size); art.setAttribute("height", size);
      gw.appendChild(art);
      return gw;
    }
    var k = size / 100, g = s("g", { class: "ix-sign" });
    if (code === "P2") {
      g.appendChild(s("rect", { x: -34 * k, y: -34 * k, width: 68 * k, height: 68 * k, rx: 6 * k, transform: "rotate(45)", fill: "#fff", stroke: "#1b2230", "stroke-width": 2 * k }));
      g.appendChild(s("rect", { x: -22 * k, y: -22 * k, width: 44 * k, height: 44 * k, rx: 3 * k, transform: "rotate(45)", fill: "#f2c200" }));
    } else if (code === "P4") {
      g.appendChild(s("path", { d: "M" + (-46 * k) + " " + (-36 * k) + " L" + (46 * k) + " " + (-36 * k) + " L0 " + (44 * k) + " Z", fill: "#fff", stroke: "#d0201b", "stroke-width": 13 * k, "stroke-linejoin": "round" }));
    } else if (code === "P6") {
      var pts = [];
      for (var i = 0; i < 8; i++) { var a = (i * 45 + 22.5) * Math.PI / 180; pts.push(fmt(46 * k * Math.cos(a)) + "," + fmt(46 * k * Math.sin(a))); }
      g.appendChild(s("polygon", { points: pts.join(" "), fill: "#d0201b", stroke: "#fff", "stroke-width": 4 * k }));
      g.appendChild(s("text", { x: 0, y: 9 * k, "text-anchor": "middle", "font-size": 26 * k, "font-weight": 800, fill: "#fff", "font-family": "system-ui, sans-serif", text: "STOP" }));
    }
    return g;
  }
  /** Dodatková tabulka E2 – tvar křižovatky z pohledu řidiče zdola (map orientace sedí jen pro rameno s). */
  function e2Plate(scn, size) {
    var s = L.s, k = size / 40, g = s("g", { class: "ix-e2" });
    g.appendChild(s("rect", { x: -20 * k, y: -20 * k, width: 40 * k, height: 40 * k, rx: 4 * k, fill: "#fff", stroke: "#1b2230", "stroke-width": 1.6 * k }));
    var arms = R().normArms(scn), main = scn.regime.main || [];
    var end = { n: [0, -14], e: [14, 0], s: [0, 14], w: [-14, 0] };
    Object.keys(end).forEach(function (a) {
      if (!arms[a] || main.indexOf(a) !== -1) return;
      g.appendChild(s("line", { x1: 0, y1: 0, x2: end[a][0] * k, y2: end[a][1] * k, stroke: "#1b2230", "stroke-width": 2.2 * k }));
    });
    if (main.length === 2) {
      var p = end[main[0]], q = end[main[1]];
      g.appendChild(s("path", { d: "M" + p[0] * k + " " + p[1] * k + " Q0 0 " + q[0] * k + " " + q[1] * k, fill: "none", stroke: "#1b2230", "stroke-width": 5.5 * k, "stroke-linecap": "butt" }));
    }
    return g;
  }

  /**
   * Vykreslí scénu. Vrací {svg, els:{id:g}, sol, routes}.
   * opts: {labels:true, routes:true, onPick(id), interactive}
   */
  function drawScene(scn, opts) {
    opts = opts || {};
    var G = root.Gfx, s = L.s, Rw = R();
    var arms = Rw.normArms(scn), reg = scn.regime || { type: "equal" };
    var vs = Rw.normalize(scn);
    var svg = G.svg(S, S, { cls: "ix-svg", label: describe(scn, vs) });
    svg.setAttribute("viewBox", "36 36 328 328");
    svg.appendChild(G.crossroad({ size: S, road: HR * 2, arms: arms }));

    // zvýraznění hlavní silnice
    if (reg.type === "main" && reg.main && reg.main.length === 2) {
      var e = { n: [C, -10], s: [C, S + 10], w: [-10, C], e: [S + 10, C] };
      var a = e[reg.main[0]], b = e[reg.main[1]];
      svg.appendChild(s("path", { class: "ix-mainroad", d: "M" + a[0] + " " + a[1] + " L" + C + " " + C + " L" + b[0] + " " + b[1] }));
    }
    // koleje (dvě: každý směr vlastní)
    var tram = scn.tram || {};
    function rails(axis) {
      var gg = s("g", { class: "g-rails" });
      [-TRACK, TRACK].forEach(function (off) {
        [-6, 6].forEach(function (d) {
          if (axis === "ns") gg.appendChild(s("line", { x1: C + off + d, y1: arms.n ? 0 : C - HR, x2: C + off + d, y2: arms.s ? S : C + HR }));
          else gg.appendChild(s("line", { x1: arms.w ? 0 : C - HR, y1: C + off + d, x2: arms.e ? S : C + HR, y2: C + off + d }));
        });
      });
      svg.appendChild(gg);
    }
    if (tram.ns) rails("ns");
    if (tram.ew) rails("ew");

    // značky u ramen: P2 pro hlavní, P4/P6 pro vedlejší (stojí vpravo před křižovatkou)
    if (reg.type === "main") {
      ["n", "e", "s", "w"].forEach(function (arm) {
        if (!arms[arm]) return;
        var isMain = (reg.main || []).indexOf(arm) !== -1;
        var code = isMain ? "P2" : (reg.sign || "P4");
        var pos = abs([HR + 16, HR + 46], ROT[arm]);
        var holder = s("g", { class: "ix-post", transform: "translate(" + fmt(pos[0]) + " " + fmt(pos[1]) + ")" });
        holder.appendChild(s("circle", { r: 17, class: "ix-post-bg" }));
        holder.appendChild(signGlyph(code, 26));
        if (arm === "s" && !isStraight(reg.main)) {
          var plate = e2Plate(scn, 22); plate.setAttribute("transform", "translate(0 30)"); holder.appendChild(plate);
        }
        svg.appendChild(holder);
      });
    }

    // trasy
    var routeLayer = s("g", { class: "ix-routes" });
    if (opts.routes !== false) svg.appendChild(routeLayer);
    var queues = queueOffsets(vs);
    var els = {}, layer = s("g", { class: "ix-vehicles" });
    vs.forEach(function (v, i) {
      if (opts.routes !== false) {
        var r = G.route(pathD(v, { queue: queues[v.id] }, true), { color: colorOf(v), width: 3, opacity: 0.55 });
        r.setAttribute("data-id", v.id);
        routeLayer.appendChild(r);
      }
      var lab = opts.labels === false ? null : (scn.vehicles[i].label || LETTERS[i]);
      var el = drawVehicle(v, lab);
      var p = startPose(v, { queue: queues[v.id] });
      setPose(el, p.x, p.y, p.angle, vehicleScale(v.kind));
      el.setAttribute("data-id", v.id);
      el.classList.add("ix-veh");
      if (opts.onPick) {
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", vehicleLabel(v, lab));
        el.addEventListener("click", function () { opts.onPick(v.id); });
        el.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); opts.onPick(v.id); } });
      }
      els[v.id] = el;
      layer.appendChild(el);
    });
    svg.appendChild(layer);
    return { svg: svg, els: els, vs: vs, queues: queues, routes: routeLayer };
  }
  function isStraight(m) { return !m || (m.indexOf("n") !== -1 && m.indexOf("s") !== -1) || (m.indexOf("e") !== -1 && m.indexOf("w") !== -1); }
  function queueOffsets(vs) { // vozidla ve stejném pruhu stojí za sebou
    var seen = {}, out = {};
    vs.forEach(function (v) {
      var key = v.from + (v.kind === "tram" ? "t" : "c");
      out[v.id] = seen[key] || 0;
      seen[key] = (seen[key] || 0) + vehicleLen(v.kind) + 10;
    });
    return out;
  }
  function kindName(v) {
    return { tram: "tramvaj", truck: "nákladní auto", bus: "autobus", bike: "cyklista", moto: "motocykl", emergency: "sanitka s majákem" }[v.kind] || "auto";
  }
  function vehicleLabel(v, lab) {
    return (lab ? lab + ": " : "") + v.name + " (" + kindName(v) + "), přijíždí " + FROM_LONG[v.from] + ", jede " + TURN_LONG[v.turn];
  }
  function regimeText(scn) {
    var reg = scn.regime || { type: "equal" };
    if (reg.type !== "main") return "Křižovatka bez značek – platí pravidlo pravé ruky.";
    var m = reg.main || [];
    return "Hlavní silnice " + (isStraight(m) ? "rovně" : "lomená") + ": " + FROM_LONG[m[0]] + " – " + FROM_LONG[m[1]] +
      ". Ostatní ramena mají značku " + (reg.sign === "P6" ? "„Stůj, dej přednost v jízdě!“" : "„Dej přednost v jízdě!“") + ".";
  }
  function describe(scn, vs) {
    return "Křižovatka shora. " + regimeText(scn) + " " + vs.map(function (v, i) { return vehicleLabel(v, scn.vehicles[i].label || LETTERS[i]); }).join("; ");
  }

  /* ---- animace průjezdu (vlastní rAF, číslo vozidla se drží svisle) ---- */
  function animateWave(svgEl, scene, ids, ms) {
    var reduce = reduceMotion();
    var proms = ids.map(function (id) {
      var v = scene.vs.filter(function (x) { return x.id === id; })[0];
      var el = scene.els[id];
      var path = L.s("path", { d: pathD(v, { queue: scene.queues[id] }), fill: "none", stroke: "none", class: "ix-ghost" });
      svgEl.appendChild(path);
      var len = path.getTotalLength(), sc = vehicleScale(v.kind);
      return new Promise(function (resolve) {
        function place(e) {
          var d = e * len, p = path.getPointAtLength(d), q = path.getPointAtLength(Math.min(len, d + 1));
          var ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90;
          if (d + 1 > len) { var p0 = path.getPointAtLength(Math.max(0, len - 1)); ang = Math.atan2(p.y - p0.y, p.x - p0.x) * 180 / Math.PI + 90; }
          setPose(el, p.x, p.y, ang, sc);
        }
        if (reduce) { place(1); el.classList.add("ix-gone"); path.remove(); resolve(); return; }
        var t0 = null;
        function frame(t) {
          if (!svgEl.isConnected) { resolve(); return; }
          if (t0 == null) t0 = t;
          var k = Math.min(1, (t - t0) / ms);
          var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          place(e);
          if (k < 1) root.requestAnimationFrame(frame); else { path.remove(); el.classList.add("ix-gone"); resolve(); }
        }
        root.requestAnimationFrame(frame);
      });
    });
    return Promise.all(proms);
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduceMotion() ? Math.min(ms, 300) : ms); }); }

  /* ====================================================================
   * Ručně připravené situace (od nejjednodušší) – část přímo podle otázek z testu
   * ==================================================================== */
  var X = { n: true, e: true, s: true, w: true };
  function me(to) { return { id: "me", from: "s", to: to, name: "vy" }; }
  function bank(code, title, hint) {
    var b = R().BANK.filter(function (x) { return x.code === code; })[0];
    if (!b) return null;
    var c = JSON.parse(JSON.stringify(b));
    c.title = title || b.title; c.source = code; c.hint = hint || "";
    c.vehicles.forEach(function (v) { if (v.id === "me") v.name = "vy"; });
    delete c.expect;
    return c;
  }
  function scenarios() {
    var list = [
      { title: "Pravá ruka", hint: "Bez značek: kdo má vozidlo zprava, čeká.", arms: X, regime: { type: "equal" },
        vehicles: [me("n"), { id: "a", from: "e", to: "w", name: "modré" }] },
      { title: "Pravá ruka i při odbočení vpravo", hint: "I když odbočuješ vpravo, vozidlu zprava dáváš přednost.", arms: X, regime: { type: "equal" },
        vehicles: [me("e"), { id: "a", from: "e", to: "w", name: "zelené" }] },
      { title: "Protijedoucí jedou rovně", hint: "Protijedoucí se vzájemně nekříží – jedou současně.", arms: X, regime: { type: "equal" },
        vehicles: [me("n"), { id: "a", from: "n", to: "s", name: "červené" }] },
      { title: "Odbočuji vlevo", hint: "Kdo odbočuje vlevo, dává přednost protijedoucím (jedoucím rovně nebo vpravo).", arms: X, regime: { type: "equal" },
        vehicles: [me("w"), { id: "a", from: "n", to: "s", name: "červené" }] },
      { title: "Dva protijedoucí vlevo", hint: "Oba odbočují vlevo – vyhnou se vlevo a jedou současně.", arms: X, regime: { type: "equal" },
        vehicles: [me("w"), { id: "a", from: "n", to: "e", name: "modré" }] },
      { title: "Tři vozidla bez značek", hint: "Hledej vozidlo, které nemá nikoho zprava.", arms: X, regime: { type: "equal" },
        vehicles: [me("n"), { id: "a", from: "e", to: "w", name: "zelené" }, { id: "b", from: "n", to: "s", name: "červené" }] },
      bank("RP0606311", "Bez značek – dvě protínající se vozidla", "Modré je pro protijedoucí červené zprava, proto jede první."),
      { title: "Tramvaj nemá přednost automaticky", hint: "Bez značek platí pravá ruka i pro tramvaj.", arms: X, regime: { type: "equal" }, tram: { ew: true },
        vehicles: [me("n"), { id: "t", from: "w", to: "e", kind: "tram", name: "tramvaj" }] },
      { title: "Vedlejší silnice", hint: "Nejdřív všechna vozidla na hlavní silnici.", arms: X, regime: { type: "main", main: ["w", "e"], sign: "P4" },
        vehicles: [me("n"), { id: "a", from: "w", to: "e", name: "červené" }, { id: "b", from: "e", to: "w", name: "modré" }] },
      { title: "Na hlavní odbočuji vlevo", hint: "Na hlavní silnici mezi sebou: odbočující vlevo čeká na protijedoucího.", arms: X, regime: { type: "main", main: ["s", "n"], sign: "P4" },
        vehicles: [me("w"), { id: "a", from: "n", to: "s", name: "červené" }, { id: "b", from: "e", to: "w", name: "zelené" }] },
      { title: "Sanitka s majákem", hint: "Vozidlo s právem přednostní jízdy (maják + siréna) pouštíš vždy první.", arms: X, regime: { type: "equal" },
        vehicles: [me("n"), { id: "a", from: "e", to: "w", name: "modré" }, { id: "amb", from: "w", to: "e", kind: "emergency", name: "sanitka" }] },
      { title: "T-křižovatka bez značek", arms: { n: true, e: true, s: true, w: false }, regime: { type: "equal" },
        vehicles: [me("n"), { id: "a", from: "e", to: "s", name: "zelené" }, { id: "b", from: "n", to: "s", name: "žluté" }] },
      bank("RP0605135", "STOP a vozidla na hlavní", "Hlavní: červené a zelené. Zelené odbočuje vlevo → čeká na červené."),
      bank("RP0606045", "Hlavní rovně – protijedoucí odbočuje", "Modré odbočuje vlevo, proto čeká na vás."),
      bank("RP0605543", "Lomená hlavní – jedete rovně", "Vy (hlavní) a protijedoucí červené se nekřížíte."),
      bank("RP0605455", "Lomená hlavní – vozidlo zprava", "Obě vozidla na hlavní: pravá ruka mezi nimi."),
      bank("RP0605520", "Lomená hlavní – kdo jede současně", "Zelené odbočuje vpravo a vám nepřekáží."),
      bank("RP0605454", "Lomená hlavní – odbočujete po hlavní vlevo", "Mezi vedlejšími: pravá ruka (modré je pro náklaďák zprava)."),
      bank("RP1401112", "Lomená hlavní – tři vozidla"),
      bank("RP0606444", "Z vedlejší vlevo"),
      bank("RP0605519", "Čtyři vozidla, lomená hlavní", "Nejdřív hlavní (pravá ruka mezi nimi), pak vedlejší (pravá ruka)."),
      bank("RP0605541", "Čtyři vozidla s náklaďákem"),
      bank("RP2110030", "Vlevo přes koleje"),
      bank("RP1011003", "Tramvaje na vedlejší"),
      bank("RP1011016", "Lomená hlavní s tramvajemi", "Tramvaj 1 je také na hlavní, ale přijíždí zleva.")
    ];
    return list.filter(Boolean);
  }

  /* ====================================================================
   * Widget: intersection-trainer
   * ==================================================================== */
  L.widget("intersection-trainer", {
    title: "Trenažér: v jakém pořadí projedou?",
    mount: function (el, ctx, opts) {
      var h = L.h, Rw = R();
      if (!Rw || !root.Gfx) { el.appendChild(h("p", { class: "w-note", text: "Chybí logika přednosti." })); return; }
      var list = scenarios();
      var idx = Math.max(0, Math.min(list.length - 1, (opts && opts.start) || 0));
      var scn, sol, scene, answer, joinNext, checked, playing, seed = Date.now() % 100000;
      var gen = 0; // generace scénáře – ruší rozehranou animaci po přepnutí

      var title = h("div", { class: "ix-title" });
      var counter = h("span", { class: "ix-counter" });
      var prev = h("button", { class: "w-chip", type: "button", text: "‹ Předchozí", onclick: function () { go(idx - 1); } });
      var next = h("button", { class: "w-chip", type: "button", text: "Další ›", onclick: function () { go(idx + 1); } });
      var rnd = h("button", { class: "w-chip", type: "button", text: "🎲 Náhodná situace", onclick: function () { randomScn(); } });
      var stage = h("div", { class: "w-stage ix-stage" });
      var regimeEl = h("p", { class: "ix-regime" });
      var picks = h("div", { class: "ix-picks", role: "group", "aria-label": "Vozidla – klepněte v pořadí průjezdu" });
      var answerEl = h("ol", { class: "ix-answer", "aria-label": "Vaše pořadí" });
      var joinBtn = h("button", { class: "w-chip", type: "button", "aria-pressed": "false", text: "+ současně s předchozím", onclick: function () {
        joinNext = !joinNext; joinBtn.setAttribute("aria-pressed", String(joinNext));
      } });
      var undoBtn = h("button", { class: "w-chip", type: "button", text: "↶ Zpět", onclick: function () { undo(); } });
      var clearBtn = h("button", { class: "w-chip", type: "button", text: "Smazat", onclick: function () { resetAnswer(); } });
      var checkBtn = h("button", { class: "btn primary small", type: "button", text: "Zkontrolovat", onclick: function () { doCheck(); } });
      var showBtn = h("button", { class: "btn small", type: "button", text: "Ukázat řešení", onclick: function () { reveal(false); } });
      var hintBtn = h("button", { class: "btn small", type: "button", text: "Nápověda", onclick: function () { hintEl.hidden = !hintEl.hidden; } });
      var hintEl = h("p", { class: "w-note ix-hint", hidden: true });
      var result = h("div", { class: "ix-result", "aria-live": "polite" });
      var steps = h("ol", { class: "ix-steps" });
      var replay = h("button", { class: "btn small", type: "button", text: "▶ Přehrát průjezd", hidden: true, onclick: function () { play(); } });
      var src = h("p", { class: "w-note ix-src" });

      el.appendChild(h("div", { class: "ix-trainer" },
        h("div", { class: "ix-head" }, title, h("div", { class: "w-chips ix-nav" }, prev, counter, next, rnd)),
        h("div", { class: "ix-grid" },
          h("div", { class: "ix-left" }, stage, regimeEl),
          h("div", { class: "ix-right" },
            h("p", { class: "ix-instr", html: "Klepejte na vozidla v pořadí, v jakém projedou křižovatkou. Pokud jedou <b>současně</b>, zapněte „+ současně“ před klepnutím na druhé vozidlo." }),
            picks,
            h("div", { class: "ix-answer-wrap" }, h("span", { class: "ix-lab", text: "Vaše pořadí:" }), answerEl),
            h("div", { class: "w-chips" }, joinBtn, undoBtn, clearBtn),
            h("div", { class: "ix-actions" }, checkBtn, hintBtn, showBtn, replay),
            hintEl, result, steps, src))));

      function go(i) { idx = (i + list.length) % list.length; load(list[idx], false); }
      function randomScn() {
        seed++;
        var s2 = Rw.random({ seed: seed, tram: seed % 3 === 0, emergency: seed % 6 === 0, minWaves: 2 });
        if (s2) { s2.hint = ""; load(s2, true); }
      }
      function load(s2, isRandom) {
        gen++;
        scn = s2; sol = Rw.solve(scn); answer = []; joinNext = false; checked = false; playing = false;
        joinBtn.setAttribute("aria-pressed", "false");
        title.textContent = scn.title || "Situace";
        counter.textContent = isRandom ? "náhodná" : (idx + 1) + " / " + list.length;
        regimeEl.textContent = regimeText(scn);
        hintEl.textContent = (scn.hint ? scn.hint + " " : "") + "Postup: 1) majáky, 2) hlavní silnice, 3) mezi stejnými: pravá ruka, 4) protijedoucí: kdo jede vlevo, čeká.";
        hintEl.hidden = true;
        src.innerHTML = scn.source ? "Podle otázky z testu <b>" + scn.source + "</b>." : "";
        result.innerHTML = ""; result.className = "ix-result";
        L.clear(steps); replay.hidden = true; replay.disabled = false;
        drawStage();
        renderPicks(); renderAnswer();
      }
      function drawStage() {
        L.clear(stage);
        scene = drawScene(scn, { onPick: pick });
        stage.appendChild(scene.svg);
      }
      function placed(id) { return answer.some(function (w) { return w.indexOf(id) !== -1; }); }
      function labelOf(id) {
        var i = scn.vehicles.map(function (v) { return v.id; }).indexOf(id);
        return scn.vehicles[i].label || LETTERS[i];
      }
      function renderPicks() {
        L.clear(picks);
        scene.vs.forEach(function (v, i) {
          var lab = scn.vehicles[i].label || LETTERS[i];
          var b = h("button", { class: "ix-pick", type: "button", "aria-label": vehicleLabel(v, lab), disabled: placed(v.id) || checked ? true : null, onclick: function () { pick(v.id); } },
            h("span", { class: "ix-dot", style: "background:" + colorOf(v), text: lab }),
            h("span", { class: "ix-pick-txt" }, h("b", { text: v.name }), h("small", { text: FROM_LONG[v.from] + " · " + TURN_LONG[v.turn] + (v.kind !== "car" ? " · " + kindName(v) : "") })));
          picks.appendChild(b);
        });
        Object.keys(scene.els).forEach(function (id) { scene.els[id].classList.toggle("ix-picked", placed(id)); });
      }
      function renderAnswer() {
        L.clear(answerEl);
        if (!answer.length) answerEl.appendChild(h("li", { class: "ix-empty", text: "zatím nic" }));
        answer.forEach(function (w) {
          answerEl.appendChild(h("li", null, w.map(function (id) { return h("span", { class: "ix-tag", text: labelOf(id) }); }).reduce(function (acc, x, i) {
            if (i) acc.push(h("span", { class: "ix-plus", text: "+" })); acc.push(x); return acc;
          }, [])));
        });
        checkBtn.disabled = answer.reduce(function (n, w) { return n + w.length; }, 0) !== scn.vehicles.length || checked;
      }
      function pick(id) {
        if (checked || playing || placed(id)) return;
        if (joinNext && answer.length) answer[answer.length - 1].push(id); else answer.push([id]);
        joinNext = false; joinBtn.setAttribute("aria-pressed", "false");
        renderPicks(); renderAnswer();
      }
      function undo() {
        if (checked || !answer.length) return;
        var last = answer[answer.length - 1]; last.pop(); if (!last.length) answer.pop();
        renderPicks(); renderAnswer();
      }
      function resetAnswer() { if (checked) return; answer = []; renderPicks(); renderAnswer(); }

      function sameSet(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) !== -1; }); }
      function doCheck() {
        var good = sol.waves.map(function (w) { return w.ids; });
        var exact = good.length === answer.length && good.every(function (w, i) { return sameSet(w, answer[i]); });
        // pořadí sedí, jen nejsou spojena současná vozidla?
        var flatOk = false;
        if (!exact) {
          var pos = {}; answer.forEach(function (w, i) { w.forEach(function (id) { pos[id] = i; }); });
          flatOk = good.every(function (w, i) {
            return w.every(function (id) {
              return good.slice(i + 1).every(function (w2) { return w2.every(function (id2) { return pos[id] < pos[id2]; }); });
            });
          }) && answer.every(function (w) { return w.every(function (id) { return w.every(function (id2) { return sol.order[id] === sol.order[id2]; }); }); });
        }
        checked = true;
        renderPicks(); renderAnswer();
        if (exact) { result.className = "ix-result w-result good"; result.textContent = "Správně! Přesně tak projedou."; }
        else if (flatOk) { result.className = "ix-result w-result warn"; result.textContent = "Pořadí sedí, ale některá vozidla mohou jet současně – podívejte se na řešení."; }
        else { result.className = "ix-result w-result bad"; result.textContent = "Tohle není správné pořadí. Projděte si řešení krok za krokem."; }
        reveal(true);
      }
      function reveal(fromCheck) {
        if (!fromCheck) { checked = true; renderPicks(); renderAnswer(); if (!result.textContent) { result.className = "ix-result"; } }
        L.clear(steps);
        sol.waves.forEach(function (w, i) {
          steps.appendChild(h("li", { "data-w": i },
            h("span", { class: "ix-step-tags" }, w.ids.map(function (id) { return h("span", { class: "ix-tag", text: labelOf(id) }); })),
            h("span", { text: " " + w.text })));
        });
        replay.hidden = false;
        play();
      }
      function play() {
        if (playing) return;
        var g = gen;
        playing = true; replay.disabled = true;
        drawStage();
        var items = steps.querySelectorAll("li");
        var chain = wait(350);
        sol.waves.forEach(function (w, i) {
          chain = chain.then(function () {
            if (g !== gen) return;
            Array.prototype.forEach.call(items, function (li, j) { li.classList.toggle("ix-now", j === i); li.classList.toggle("ix-done", j < i); });
            return animateWave(scene.svg, scene, w.ids, 1500);
          }).then(function () { if (g === gen) return wait(250); });
        });
        chain.then(function () {
          if (g !== gen) return; // mezitím se přepnul scénář – nic nepřepisuj
          Array.prototype.forEach.call(items, function (li) { li.classList.remove("ix-now"); li.classList.add("ix-done"); });
          playing = false; replay.disabled = false;
        });
      }
      load(list[idx], false);
    }
  });

  /* ====================================================================
   * Widget: priority-sandbox
   * ==================================================================== */
  L.widget("priority-sandbox", {
    title: "Pískoviště: nastav křižovatku a sleduj pořadí",
    mount: function (el, ctx) {
      var h = L.h, Rw = R();
      if (!Rw || !root.Gfx) return;
      var state = {
        regime: "equal", mainStraight: "ns", mainBent: "sw", sign: "P4", shape: "x",
        arms: { s: { dir: "straight", kind: "car" }, e: { dir: "left", kind: "car" }, n: { dir: null, kind: "car" }, w: { dir: null, kind: "car" } }
      };
      var COLORS_BY_ARM = { s: "me", e: "blue", n: "red", w: "green" };
      var NAMES_BY_ARM = { s: "vy (zdola)", e: "modré (zprava)", n: "červené (shora)", w: "zelené (zleva)" };
      var stage = h("div", { class: "w-stage ix-stage" });
      var out = h("div", { class: "ix-sb-out", "aria-live": "polite" });
      var playBtn = h("button", { class: "btn small", type: "button", text: "▶ Přehrát", onclick: function () { play(); } });
      var controls = h("div", { class: "ix-sb-controls" });
      el.appendChild(h("div", { class: "ix-sandbox" }, h("div", { class: "ix-grid" },
        h("div", { class: "ix-left" }, stage, h("div", { class: "ix-actions" }, playBtn)),
        h("div", { class: "ix-right" }, controls, out))));

      function chips(label, items, get, set) {
        var row = h("div", { class: "ix-sb-row" }, h("span", { class: "ix-lab", text: label }));
        var box = h("div", { class: "w-chips", role: "group", "aria-label": label });
        items.forEach(function (it) {
          box.appendChild(h("button", { class: "w-chip", type: "button", "aria-pressed": String(get() === it[0]), text: it[1], onclick: function () { set(it[0]); build(); update(); } }));
        });
        row.appendChild(box);
        return row;
      }
      function build() {
        L.clear(controls);
        controls.appendChild(chips("Tvar", [["x", "Křižovatka +"], ["t", "T (bez horního ramene)"]], function () { return state.shape; }, function (v) {
          state.shape = v;
          if (v === "t") {
            state.arms.n.dir = null;
            ["s", "e", "w"].forEach(function (a) { if (state.arms[a].dir && Rw.armOf(a, state.arms[a].dir) === "n") state.arms[a].dir = null; });
            if (state.regime === "straight" && state.mainStraight === "ns") state.mainStraight = "ew";
            if (state.regime === "bent" && state.mainBent.charAt(0) === "n") state.mainBent = "sw";
          }
        }));
        controls.appendChild(chips("Přednost", [["equal", "Pravá ruka"], ["straight", "Hlavní rovně"], ["bent", "Hlavní lomená"]], function () { return state.regime; }, function (v) { state.regime = v; }));
        if (state.regime === "straight") controls.appendChild(chips("Hlavní vede", (state.shape === "t" ? [["ew", "zleva doprava"]] : [["ns", "zdola nahoru"], ["ew", "zleva doprava"]]), function () { return state.mainStraight; }, function (v) { state.mainStraight = v; }));
        if (state.regime === "bent") controls.appendChild(chips("Hlavní se lomí", (state.shape === "t" ? [["sw", "zdola doleva"], ["se", "zdola doprava"]] : [["sw", "zdola doleva"], ["se", "zdola doprava"], ["nw", "shora doleva"], ["ne", "shora doprava"]]), function () { return state.mainBent; }, function (v) { state.mainBent = v; }));
        if (state.regime !== "equal") controls.appendChild(chips("Na vedlejší", [["P4", "Dej přednost (P4)"], ["P6", "STOP (P6)"]], function () { return state.sign; }, function (v) { state.sign = v; }));
        ["s", "e", "n", "w"].forEach(function (arm) {
          if (state.shape === "t" && arm === "n") return;
          var a = state.arms[arm];
          var dirs = [[null, "nic"], ["straight", "rovně"], ["left", "vlevo"], ["right", "vpravo"]].filter(function (d) {
            if (!d[0] || state.shape !== "t") return true;
            return Rw.armOf(arm, d[0]) !== "n";
          });
          var row = chips(NAMES_BY_ARM[arm], dirs, function () { return a.dir; }, function (v) { a.dir = v; });
          if (a.dir) {
            var sel = h("select", { class: "ix-select", "aria-label": "Druh vozidla – " + NAMES_BY_ARM[arm], onchange: function () { a.kind = sel.value; update(); } });
            [["car", "auto"], ["truck", "nákladní"], ["bike", "cyklista"], ["tram", "tramvaj"], ["emergency", "sanitka (maják + siréna)"]].forEach(function (k) {
              var op = h("option", { value: k[0], text: k[1] }); if (a.kind === k[0]) op.selected = true; sel.appendChild(op);
            });
            row.appendChild(sel);
          }
          controls.appendChild(row);
        });
      }
      function current() {
        var arms = { n: state.shape !== "t", e: true, s: true, w: true };
        var regime = { type: "equal" };
        if (state.regime === "straight") regime = { type: "main", main: state.mainStraight === "ns" ? ["s", "n"] : ["w", "e"], sign: state.sign };
        if (state.regime === "bent") regime = { type: "main", main: [state.mainBent[0], state.mainBent[1]], sign: state.sign };
        var tram = {};
        var vehicles = [];
        ["s", "e", "n", "w"].forEach(function (arm) {
          var a = state.arms[arm];
          if (!a.dir || !arms[arm]) return;
          var to = Rw.armOf(arm, a.dir);
          if (!arms[to]) return;
          if (a.kind === "tram") tram[arm === "n" || arm === "s" ? "ns" : "ew"] = true;
          vehicles.push({ id: arm === "s" ? "me" : arm, from: arm, to: to, kind: a.kind, color: COLORS_BY_ARM[arm], name: NAMES_BY_ARM[arm].replace(/ \(.*\)/, "") });
        });
        return { arms: arms, regime: regime, vehicles: vehicles, tram: tram };
      }
      var scene, scnNow, solNow;
      function update() {
        scnNow = current();
        L.clear(stage); L.clear(out);
        scene = drawScene(scnNow, {});
        stage.appendChild(scene.svg);
        if (!scnNow.vehicles.length) { out.appendChild(h("p", { class: "w-note", text: "Přidejte vozidla – vyberte směr u některého ramene." })); return; }
        solNow = Rw.solve(scnNow);
        if (solNow.deadlock) out.appendChild(h("div", { class: "w-result warn", text: "Zablokování! Nikdo nemá přednost před všemi – řidiči se musí dohodnout (typicky čtyři vozidla ze všech stran na rovnocenné křižovatce)." }));
        var ol = h("ol", { class: "ix-steps" });
        solNow.waves.forEach(function (w) {
          ol.appendChild(h("li", null, h("span", { class: "ix-step-tags" }, w.ids.map(function (id) {
            var i = scnNow.vehicles.map(function (v) { return v.id; }).indexOf(id);
            return h("span", { class: "ix-tag", text: LETTERS[i] });
          })), h("span", { text: " " + w.text })));
        });
        out.appendChild(ol);
      }
      var busy = false;
      function play() {
        if (busy || !solNow || !scnNow.vehicles.length) return;
        busy = true; playBtn.disabled = true;
        update();
        var sc = scene, so = solNow; // animace patří scéně z tohoto okamžiku
        var chain = wait(200);
        so.waves.forEach(function (w) { chain = chain.then(function () { return animateWave(sc.svg, sc, w.ids, 1300); }).then(function () { return wait(200); }); });
        chain.then(function () { busy = false; playBtn.disabled = false; });
      }
      build(); update();
    }
  });

  /* ====================================================================
   * Widget: cyclist-passing
   * Podle otázek: bezpečný boční odstup nejméně 1,5 m (RP2509007), kde je max. 30 km/h nejméně 1 m (RP2306025);
   * cyklista ve vyhrazeném pruhu není předjížděn (RP2306010, RP2403003); souvislou čáru lze při předjíždění
   * cyklisty přejet (RP2306030, RP2306009); na přechodu a těsně před ním se nepředjíždí (RP2306033).
   * ==================================================================== */
  L.widget("cyclist-passing", {
    title: "Předjíždění cyklisty: boční odstup",
    mount: function (el) {
      var h = L.h, s = L.s, G = root.Gfx;
      var st = { gap: 1.0, limit: 50, line: "dashed", lane: false, crossing: false };
      var M = 20, W = 520, H = 210, roadTop = 40, laneW = 3.0;    // 1 m = 20 jednotek
      var roadBot = roadTop + 2 * laneW * M;
      var svgWrap = h("div", { class: "w-stage ix-stage ix-cyc-stage" });
      var out = h("div", { class: "ix-cyc-out", "aria-live": "polite" });
      var slider = h("input", { type: "range", min: "0.3", max: "2.5", step: "0.1", value: String(st.gap), "aria-label": "Boční odstup v metrech", oninput: function () { st.gap = Number(slider.value); update(); } });
      var outVal = h("output", { text: "" });
      function chipRow(label, items, key) {
        var box = h("div", { class: "w-chips", role: "group", "aria-label": label });
        items.forEach(function (it) {
          var b = h("button", { class: "w-chip", type: "button", "aria-pressed": String(st[key] === it[0]), text: it[1], onclick: function () {
            st[key] = it[0];
            Array.prototype.forEach.call(box.children, function (c) { c.setAttribute("aria-pressed", String(c === b)); });
            update();
          } });
          box.appendChild(b);
        });
        return h("div", { class: "ix-sb-row" }, h("span", { class: "ix-lab", text: label }), box);
      }
      el.appendChild(h("div", { class: "ix-cyc" },
        svgWrap,
        h("div", { class: "w-row ix-cyc-ctrl" }, h("label", { class: "w-slider" }, h("span", null, "Boční odstup od cyklisty: ", outVal), slider)),
        chipRow("Nejvyšší dovolená rychlost", [[30, "30 km/h (zóna 30)"], [50, "50 km/h (obec)"], [90, "90 km/h (mimo obec)"]], "limit"),
        chipRow("Středová čára", [["dashed", "přerušovaná"], ["solid", "souvislá"]], "line"),
        chipRow("Cyklista jede", [[false, "na vozovce"], [true, "ve vyhrazeném pruhu pro cyklisty"]], "lane"),
        chipRow("Před vámi", [[false, "volná silnice"], [true, "přechod pro chodce"]], "crossing"),
        h("p", { class: "w-note", html: "Testy se ptají na totéž: <b>1,5 m</b> (RP2509007), v místě s nejvyšší dovolenou rychlostí do 30 km/h <b>1 m</b> (RP2306025). Ve vyhrazeném pruhu pro cyklisty se odstup nevyžaduje (RP2306010)." }),
        out));

      function cz(n) { return String(Math.round(n * 100) / 100).replace(".", ","); }
      function update() {
        var need = st.lane ? 0 : (st.limit <= 30 ? 1.0 : 1.5);
        outVal.textContent = cz(st.gap) + " m";
        var cycW = 0.7, cycFromEdge = st.lane ? 0.9 : 0.75, carW = 1.8;
        var carRight = cycFromEdge + cycW / 2 + st.gap;              // vzdálenost pravého boku auta od pravého okraje
        var carLeft = carRight + carW;
        var intoOncoming = carLeft - laneW;
        // kresba
        L.clear(svgWrap);
        var svg = G.svg(W, H, { cls: "ix-cyc-svg", label: "Pohled shora: auto předjíždí cyklistu s bočním odstupem " + cz(st.gap) + " m." });
        svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "g-grass" }));
        svg.appendChild(s("rect", { x: 0, y: roadTop - 8, width: W, height: 2 * laneW * M + 16, class: "g-walk" }));
        svg.appendChild(s("rect", { x: 0, y: roadTop, width: W, height: 2 * laneW * M, class: "g-asphalt" }));
        var midY = roadTop + laneW * M;
        svg.appendChild(s("line", { x1: 0, y1: midY, x2: W, y2: midY, class: "g-line", "stroke-dasharray": st.line === "dashed" ? "30 20" : null }));
        if (st.lane) {
          var ly = roadBot - 1.5 * M;
          svg.appendChild(s("rect", { x: 0, y: ly, width: W, height: 1.5 * M, class: "ix-bikelane" }));
          svg.appendChild(s("line", { x1: 0, y1: ly, x2: W, y2: ly, class: "g-line", "stroke-width": 3 }));
        }
        if (st.crossing) {
          for (var i = 0; i < 12; i++) svg.appendChild(s("rect", { x: 430, y: roadTop + 4 + i * 10, width: 34, height: 6, class: "ix-zebra" }));
        }
        var cycY = roadBot - cycFromEdge * M, carY = roadBot - (carRight + carW / 2) * M;
        var cx = 260;
        svg.appendChild(G.bike({ x: cx, y: cycY, angle: 90, scale: 2 }));
        var bad = !st.lane && st.gap < need;
        var y1 = cycY - cycW / 2 * M, y2 = carY + carW / 2 * M;
        if (!st.lane && need) { // požadované minimum jako druhá kóta vlevo
          var ny = y1 - need * M, kx2 = cx - 80;
          svg.appendChild(s("line", { x1: kx2, y1: y1, x2: kx2, y2: ny, class: "ix-need" }));
          svg.appendChild(s("line", { x1: kx2 - 8, y1: y1, x2: kx2 + 8, y2: y1, class: "ix-need" }));
          svg.appendChild(s("line", { x1: kx2 - 8, y1: ny, x2: kx2 + 8, y2: ny, class: "ix-need" }));
          svg.appendChild(s("text", { x: kx2 - 12, y: (y1 + ny) / 2 + 5, "text-anchor": "end", class: "ix-need-txt", text: "min. " + cz(need) + " m" }));
        }
        var car = G.car({ x: cx - 6, y: carY, angle: 90, scale: 2, color: G.COLORS.me, blink: st.lane ? null : "left" });
        svg.appendChild(car);
        // kóta odstupu (u vyhrazeného pruhu jen šedě – odstup se nevyžaduje)
        var tone = st.lane ? "muted" : (bad ? "bad" : "good");
        var kx = cx + 70;
        svg.appendChild(s("line", { x1: kx, y1: y1, x2: kx, y2: y2, class: "ix-dim " + tone }));
        svg.appendChild(s("line", { x1: kx - 8, y1: y1, x2: kx + 8, y2: y1, class: "ix-dim " + tone }));
        svg.appendChild(s("line", { x1: kx - 8, y1: y2, x2: kx + 8, y2: y2, class: "ix-dim " + tone }));
        svg.appendChild(s("text", { x: kx + 12, y: (y1 + y2) / 2 + 5, class: "ix-dim-txt " + tone, text: cz(st.gap) + " m" }));
        svgWrap.appendChild(svg);

        // vyhodnocení
        L.clear(out);
        var items = [];
        if (st.lane) {
          items.push(["good", "Cyklista jede ve vyhrazeném jízdním pruhu – nejde o předjíždění, pevný odstup 1,5 m / 1 m se nevyžaduje. Musíte ale dbát zvýšené opatrnosti a do pruhu bez důvodu nevjíždět."]);
        } else {
          if (st.crossing) items.push(["bad", "Na přechodu pro chodce a bezprostředně před ním se předjíždět nesmí – ani cyklista."]);
          items.push([bad ? "bad" : st.crossing ? "warn" : "good", (bad ? "Málo! " : st.crossing ? "Odstup by sám o sobě stačil, ale tady předjíždět nesmíte. " : "V pořádku. ") + "Zákon vyžaduje boční odstup nejméně " + cz(need) + " m" +
            (st.limit <= 30 ? " (v místě s nejvyšší dovolenou rychlostí do 30 km/h)." : " (kde je povoleno víc než 30 km/h).")]);
          if (st.gap <= 0.6) items.push(["bad", "Odstup kolem 50 cm nestačí nikdy – cyklista může zakolísat nebo uhnout před překážkou."]);
          if (intoOncoming > 0.05) {
            items.push(["warn", "Zasahujete do protisměru asi o " + cz(Math.round(intoOncoming * 10) / 10) + " m – předjíždět smíte jen při volném protisměru a dostatečném rozhledu."]);
            if (st.line === "solid") items.push(["good", "Souvislou čáru smíte při předjíždění cyklisty přejet (výjimka podle vyhlášky) – musíte ale mít rozhled a nikoho neohrozit."]);
          } else items.push(["good", "Vejdete se do svého pruhu – nemusíte do protisměru."]);
          items.push(["note", "Předjíždění dejte znamení o změně směru (blinkr vlevo) při vyjetí i při návratu."]);
        }
        items.forEach(function (it) { out.appendChild(h("div", { class: "ix-cyc-msg " + it[0], text: it[1] })); });
      }
      update();
    }
  });

  // pro ostatní (a ladění)
  L.intersectionGfx = { drawScene: drawScene, animateWave: animateWave, scenarios: scenarios };
})(typeof window !== "undefined" ? window : globalThis);
