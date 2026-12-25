/* Učení – sdílená grafika. Vozidla, lidé, stromy a povrchy jsou předrenderované z vlastních 3D modelů (tools/render → learn/sprites.js),
 * čáry, světla, značky a trasy kreslí SVG. Pohled shora; lidé a zvířata jsou v šikmém pohledu, aby byli k poznání.
 * Souřadnice: 1 jednotka ≈ 10 cm. Vozidlo s angle=0 míří NAHORU (−y). angle ve stupních po směru hodinových ručiček.
 * Světlo svítí vždy zleva shora: stín vozidla se proto při otáčení počítá znovu (viz pose()).
 * Barvy povrchů jdou přes CSS třídy (.g-asphalt, .g-grass, …) v learn/learn.css, aby fungoval tmavý režim.
 * Barvy vozidel jsou pevné (jako na obrázcích v testech: „vozidlo z výhledu“ apod.). */
(function (root) {
  "use strict";
  var L = root.Learn;
  var s = L.s;

  var COLORS = {
    me: "#e8742a",      // vozidlo z výhledu / „vaše“ vozidlo – oranžová
    red: "#d43a2f", blue: "#2f6fd4", green: "#2f9d5b", yellow: "#e9b50f", white: "#f1f1ee",
    grey: "#8a919c", black: "#2a2e35", purple: "#7a4fc9", teal: "#1f9aa8",
    police: "#1f5fbf", ambulance: "#f4f4f0", tram: "#d8323b"
  };

  function g(attrs) {
    var el = s("g", attrs);
    for (var i = 1; i < arguments.length; i++) L.append(el, arguments[i]);
    return el;
  }
  function shade(hex, f) { // f<0 tmavší, f>0 světlejší
    var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); }
    return "#" + ((1 << 24) + (m(r) << 16) + (m(gg) << 8) + m(b)).toString(16).slice(1);
  }
  function num(v) { return Math.round(v * 100) / 100; }
  function reduced() { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); }

  /* ---------- Poloha a stín ----------
   * Stín je potomek vozidla, takže by se otáčel s ním. Posun podle světla se proto převádí do natočené soustavy. */
  function castShadow(el, angle) {
    var sh = el.__shadow;
    if (!sh) return;
    var a = -(angle || 0) * Math.PI / 180, dx = sh.d * .72, dy = sh.d;
    sh.el.setAttribute("transform", "translate(" + num(dx * Math.cos(a) - dy * Math.sin(a)) + " " + num(dx * Math.sin(a) + dy * Math.cos(a)) + ")");
  }
  /** Postaví vozidlo na (x, y) s natočením angle; číslo zůstane svisle a stín padá stále stejným směrem. */
  function pose(el, x, y, angle, scale) {
    angle = angle || 0;
    el.setAttribute("transform", "translate(" + num(x) + " " + num(y) + ")" + (angle ? " rotate(" + num(angle) + ")" : "") + (scale && scale !== 1 ? " scale(" + scale + ")" : ""));
    if (el.__label) el.__label.setAttribute("transform", (angle ? "rotate(" + num(-angle) + ")" : "") + (el.__labelScale ? " scale(" + el.__labelScale + ")" : ""));
    castShadow(el, angle);
    return el;
  }
  function place(el, o) {
    el.__label = el.querySelector(".g-label");
    pose(el, o.x || 0, o.y || 0, o.angle, o.scale);
    if (o.id) el.setAttribute("id", o.id);
    if (o.cls) el.setAttribute("class", (el.getAttribute("class") || "") + " " + o.cls);
    return el;
  }

  /* ---------- Obrázky ----------
   * Každý obrázek leží na stránce jednou (skryté SVG #g-tx) a scény se na něj odkazují přes <use>. */
  function data(name) { return (root.GfxSprites || {})[name]; }
  function defsBox() {
    var d = root.document, box = d && d.getElementById("g-tx");
    if (!box && d && d.body) { ensureTextures(); box = d.getElementById("g-tx"); }
    return box ? box.querySelector("defs") : null;
  }
  function imageRef(name, part) {
    var S = data(name), id = "g-i-" + name + (part ? "-" + part : ""), box = defsBox();
    if (!S) return null;
    if (box && !root.document.getElementById(id)) {
      var q = part ? S[part] : S, sheet = !part && S.c;
      box.appendChild(s("image", { id: id, href: q.i, x: sheet ? 0 : q.x || 0, y: sheet ? 0 : q.y || 0, width: q.w * (sheet ? S.c : 1), height: q.h * (sheet ? S.r : 1), preserveAspectRatio: "none" }));
    }
    return s("use", { href: "#" + id });
  }
  function painted(tag, attrs, color) {
    attrs.fill = color;
    attrs.class = "g-paint";
    return s(tag, attrs);
  }
  /** Obrázek podle jména; je-li přebarvitelný, leží pod ním plocha v dané barvě. */
  function sprite(name, color) {
    var S = data(name), out = g({ class: "g-sprite" });
    if (!S) return out;
    if (S.p && typeof S.p === "string") out.appendChild(painted("path", { d: S.p, "fill-rule": "evenodd" }, color || COLORS.blue));
    out.appendChild(imageRef(name));
    return out;
  }
  /** Sada snímků (chodec, kolo): el.frame(i) přepne snímek. */
  function frames(name, color, first) {
    var S = data(name), out = g({ class: "g-sprite" });
    if (!S) { out.frame = function () {}; return out; }
    var body = S.p ? painted("path", { "fill-rule": "evenodd" }, color) : null;
    var win = s("svg", { x: S.x, y: S.y, width: S.w, height: S.h, overflow: "hidden" }, imageRef(name));
    var last = -1;
    if (body) out.appendChild(body);
    out.appendChild(win);
    out.frame = function (i) {
      if (i === last) return;
      last = i;
      win.setAttribute("viewBox", num((i % S.c) * S.w) + " " + num(Math.floor(i / S.c) * S.h) + " " + S.w + " " + S.h);
      if (body) body.setAttribute("d", S.p[i]);
    };
    out.frame(first || 0);
    return out;
  }
  /** Přebarví už nakreslené vozidlo. */
  function paint(el, color) {
    var list = el.querySelectorAll(".g-paint");
    for (var i = 0; i < list.length; i++) list[i].setAttribute("fill", color);
    return el;
  }

  /* ---------- Světla ---------- */
  function glow(x, y, r, col, cls) { return s("circle", { cx: x, cy: y, r: r, fill: "url(#g-glow-" + col + ")", class: cls || null }); }
  function blinkers(xf, yf, xr, yr, side) {
    if (!side) return null;
    var out = g({ class: "g-blink" });
    (side === "both" ? [-1, 1] : [side === "left" ? -1 : 1]).forEach(function (k) {
      [[xf, yf], [xr, yr]].forEach(function (p) {
        out.appendChild(g(null, glow(k * p[0], p[1], 8.5, "amber"), s("ellipse", { cx: k * p[0], cy: p[1], rx: 1.5, ry: 2, fill: "#ffd98a" })));
      });
    });
    return out;
  }
  function brakeLights(x, y, w) { // svítí jen s třídou .g-braking na vozidle
    var out = g({ class: "g-brake" });
    [-1, 1].forEach(function (k) {
      L.append(out, [s("ellipse", { cx: k * x, cy: y + 2.5, rx: w * 1.5, ry: 6, fill: "url(#g-glow-red)" }), s("rect", { x: k * x - w / 2, y: y - .9, width: w, height: 1.8, rx: .9, fill: "#ff6a5a" })]);
    });
    return out;
  }
  /** Rozsvícené světlomety: kužely před vozidlem (o.lights). */
  function headBeams(x, y, len) {
    var out = g({ class: "g-beams" });
    [-1, 1].forEach(function (k) {
      L.append(out, [s("path", { d: "M" + (k * x - 1.6) + " " + y + " L" + (k * x - len * .20 + k * 2) + " " + (y - len) + " Q" + (k * x + k * 2) + " " + (y - len * 1.12) + " " + (k * x + len * .20 + k * 2) + " " + (y - len) + " L" + (k * x + 1.6) + " " + y + " Z", fill: "url(#g-beam)" }), glow(k * x, y, 5, "white")]);
    });
    return out;
  }
  function label(text) {
    if (text == null || text === "") return null;
    return g({ class: "g-label" },
      s("circle", { cx: .4, cy: .8, r: 7.9, fill: "#000", opacity: .28 }),
      s("circle", { cx: 0, cy: 0, r: 7.5, fill: "#fff", stroke: "#1b2230", "stroke-width": 1.2 }),
      s("text", { x: 0, y: 3.6, "text-anchor": "middle", "font-size": 10, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: String(text) }));
  }
  function beacon(x, y) { // majáková rampa: dva moduly blikají střídavě dvojzábleskem
    return g({ class: "g-beacon" },
      s("rect", { x: x - 6.8, y: y - 1.7, width: 13.6, height: 3.6, rx: 1.3, fill: "#12305f", stroke: "rgba(0,0,0,.5)", "stroke-width": .4 }),
      s("rect", { x: x - 1.6, y: y - 1.7, width: 3.2, height: 3.6, fill: "#c9d2de" }),
      g({ class: "g-beacon-l" }, glow(x - 4.4, y, 15, "blue"), s("rect", { x: x - 6.4, y: y - 1.2, width: 4.4, height: 2.6, rx: .9, fill: "#cfe4ff" })),
      g({ class: "g-beacon-r" }, glow(x + 4.4, y, 15, "blue"), s("rect", { x: x + 2, y: y - 1.2, width: 4.4, height: 2.6, rx: .9, fill: "#cfe4ff" })));
  }

  /* ---------- Vozidla (shora) ----------
   * Rozměry (20×42, 25×80, …) neměňte: podle nich počítají pruhy, fronty i odstupy ve widgetech. */
  function vehicle(cls, name, color, height, axle) {
    var el = g({ class: "g-vehicle " + cls }), S = data(name);
    if (S && S.s) {
      var sh = g({ class: "g-shadow" }, imageRef(name, "s"));
      el.appendChild(sh);
      el.__shadow = { el: sh, d: height };
    }
    el.__axle = axle; // polovina rozvoru – jízda po trase vede po ní obě nápravy
    el.appendChild(sprite(name, color));
    return el;
  }

  /** Osobní auto 20×42. o: {x,y,angle,color,label,blink:'left'|'right'|'both',beacon:bool,ambulance:bool,lights:bool} */
  function car(o) {
    o = o || {};
    var amb = o.ambulance, el = vehicle("g-car", amb ? "ambulance" : "car", o.color || COLORS.blue, amb ? 3 : 2, 12.7);
    L.append(el, [amb ? star(0, 8.6, 5) : null, o.lights ? headBeams(7, -19.5, 62) : null, brakeLights(7.6, 19.6, 3.8), blinkers(8.4, -17.6, 8.6, 18.2, o.blink), o.beacon ? beacon(0, amb ? -4.6 : 1) : null, label(o.label)]);
    return place(el, o);
  }
  function star(x, y, r) { // hvězda života na střeše sanitky
    var out = g({ fill: "#1f5fbf", transform: "translate(" + x + " " + y + ")" });
    [0, 60, 120].forEach(function (a) { out.appendChild(s("rect", { x: -r * .27, y: -r, width: r * .54, height: r * 2, rx: r * .1, transform: "rotate(" + a + ")" })); });
    out.appendChild(s("path", { d: "M0 " + -r * .7 + " V" + r * .7, stroke: "#fff", "stroke-width": r * .12, "stroke-linecap": "round" }));
    return out;
  }
  /** Nákladní auto 25×80. */
  function truck(o) {
    o = o || {};
    var el = vehicle("g-truck", "truck", o.color || COLORS.white, 4.6, 27);
    L.append(el, [brakeLights(9.5, 39.8, 4.4), blinkers(11, -38.5, 11.2, 38.6, o.blink), label(o.label)]);
    return place(el, o);
  }
  /** Autobus 25×110 (o.school = autobus přepravující děti – oranžová tabulka). */
  function bus(o) {
    o = o || {};
    var el = vehicle("g-bus", "bus", o.color || COLORS.yellow, 4.4, 30);
    L.append(el, [o.school ? s("rect", { x: -6, y: 45, width: 12, height: 7, rx: .6, fill: "#ff8a00", stroke: "#1b2230", "stroke-width": .8 }) : null,
      brakeLights(8.8, 54.6, 4.4), blinkers(11, -53, 11.4, 53, o.blink), label(o.label)]);
    return place(el, o);
  }
  /** Tramvaj 24×150, symetrická (dva kloubové články, sběrač). */
  function tram(o) {
    o = o || {};
    var el = vehicle("g-tram", "tram", o.color || COLORS.tram, 4.6, 46);
    L.append(el, [blinkers(9, -66, 9, 66, o.blink), label(o.label)]);
    return place(el, o);
  }

  /** Číslo u kola a motorky je až za nimi, aby nezakrylo jezdce. */
  function tailLabel(text, y) {
    var lab = label(text);
    return lab ? g({ transform: "translate(0 " + y + ")" }, lab) : null;
  }
  /** Cyklista 8×20. Nohy šlapou podle ujeté dráhy (viz drive(), ride()). */
  function bike(o) {
    o = o || {};
    var el = g({ class: "g-vehicle g-bike" }), body = frames("bike", o.color || COLORS.green, 1);
    var sh = g({ class: "g-shadow" }, s("ellipse", { cx: 0, cy: 0, rx: 3.6, ry: 9.6, fill: "url(#g-soft)" }));
    L.append(el, [sh, body, tailLabel(o.label, 17)]);
    el.__shadow = { el: sh, d: 2.6 };
    el.__axle = 5.5;
    el.__ride = function (dist) { body.frame(((Math.floor(dist / 7) % 6) + 6) % 6); };
    return place(el, o);
  }
  /** Motocykl 9×24. */
  function moto(o) {
    o = o || {};
    var el = vehicle("g-moto", "moto", o.color || COLORS.black, 2, 8);
    L.append(el, [brakeLights(0, 11, 2.4), tailLabel(o.label, 19)]);
    return place(el, o);
  }

  /* ---------- Lidé ----------
   * Pohled přesně shora by z člověka nechal jen elipsu s tečkou. Postavy proto stojí svisle (šikmý pohled) a `angle` určuje,
   * kterou stranou jsou k nám: 0 = zády (jde nahoru), 180 = čelem (jde dolů), ±90 = z boku. Celá postava se nikdy neotáčí.
   * Snímky v sadě: řádek 0 zády, 1 vpravo, 2 čelem; sloupec 0 stoj, 1–10 krokový cyklus. */
  var VIEW_ROW = { back: 0, right: 1, left: 1, front: 2 };
  function lookOf(o, c) {
    var n = 0, str = String(c);
    if (o.look != null) return o.look % 5;
    for (var i = 1; i < str.length; i++) n += str.charCodeAt(i) * i;
    return n % 5;
  }
  /** Chodec. angle: 0 zády / 90 vpravo / 180 čelem / −90 vlevo; střed (x, y) je u pasu, nohy asi 6 jednotek níž.
   *  o: {color, child, cane (bílá hůl), reflective (reflexní pásky), stand (stojí, nekráčí), look: 0–4, dim (bez světlého obrysu)} */
  function pedestrian(o) {
    o = o || {};
    var c = o.color || COLORS.purple;
    var a = (((o.angle || 0) % 360) + 360) % 360;
    var view = a < 45 || a > 315 ? "back" : a <= 135 ? "right" : a < 225 ? "front" : "left";
    var set = o.child ? "child" : o.cane ? "cane" : o.reflective ? "reflex" : "p" + lookOf(o, c);
    var rowAt = VIEW_ROW[view] * 11, step = 1 + Math.abs(Math.round((o.x || 0) * 3 + (o.y || 0))) % 10;
    var fig = frames("ped_" + set, c, rowAt + (o.stand ? 0 : step)), cane = null, inner = g(null);
    if (o.cane) { // hůl jako čára, aby s ní šlo mávat
      var d = { back: "M3.9 -12.4 L10.4 -20", right: "M5.6 -9.2 L14.4 5.2", front: "M-3.4 -8 L-5.4 9" }[VIEW_ROW[view] === 1 ? "right" : view];
      var tip = { back: "M8.5 -17.8 L9.8 -19.3", right: "M12 1.3 L13.4 3.6", front: "M-4.8 4 L-5.2 7" }[VIEW_ROW[view] === 1 ? "right" : view];
      cane = g({ class: "g-cane" }, line(d, "rgba(0,0,0,.45)", 1.7), line(d, "#fbfbf9", 1.15), line(tip, "#d43a2f", 1.25));
    }
    if (view === "left") inner.setAttribute("transform", "scale(-1 1)");
    L.append(inner, view === "back" ? [cane, fig] : [fig, cane]);
    var k = o.child ? .74 : 1;
    var el = g({ class: "g-ped g-ped-" + view },
      s("ellipse", { cx: 5 * k, cy: 8.2, rx: 8.6 * k, ry: 2.5 * k, fill: "url(#g-soft)", transform: "rotate(14 0 6)" }),
      s("ellipse", { cx: .4, cy: 6.1, rx: 4.4 * k, ry: 1.7 * k, fill: "url(#g-soft)" }),
      g({ class: "g-ped-body" + (o.dim ? " is-dim" : "") + (o.reflective ? " is-reflex" : "") }, inner),
      o.label != null && o.label !== "" ? g({ transform: "translate(0 -30)" }, label(o.label)) : null);
    el.__step = function (cycle) { fig.frame(rowAt + (cycle == null ? 0 : 1 + ((Math.floor(cycle * 10) % 10) + 10) % 10)); };
    el.__stride = 24 * k * (o.scale || 1); // délka dvojkroku: nohy nekloužou po zemi
    el.__phase = (step - 1) / 10;
    var p = {}; for (var key in o) p[key] = o[key];
    p.angle = 0;
    return place(el, p);
  }
  function line(d, col, w) { return s("path", { d: d, fill: "none", stroke: col, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }); }

  /** Chůze postavy do bodu (x, y): kroky odpovídají ujité vzdálenosti, na konci se postava zastaví. Vrací Promise. */
  function walk(el, x, y, ms) {
    var tr = el.getAttribute("transform"), m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(tr), x0 = +m[1], y0 = +m[2];
    var dist = Math.sqrt((x - x0) * (x - x0) + (y - y0) * (y - y0));
    var cycles = Math.max(.7, Math.min(1.25, dist / (el.__stride || 24) / (ms / 1000))) * ms / 1000; // lidská kadence
    function at(k) {
      el.setAttribute("transform", tr.replace(m[0], "translate(" + num(x0 + (x - x0) * k) + " " + num(y0 + (y - y0) * k) + ")"));
      if (el.__step) el.__step(k < 1 ? (el.__phase || 0) + k * cycles : null);
    }
    return tween(el, ms, at, function () { el.classList.add("is-walking"); }, function () { el.classList.remove("is-walking"); });
  }
  /** Společné časování: fn(0…1); respektuje prefers-reduced-motion a skončí, když prvek zmizí ze stránky. */
  function tween(el, ms, fn, start, end) {
    return new Promise(function (resolve) {
      if (reduced()) { fn(1); resolve(true); return; }
      if (start) start();
      var t0 = null;
      function frame(t) {
        if (!el.isConnected) { resolve(false); return; }
        if (t0 == null) t0 = t;
        var k = ms > 0 ? Math.min(1, (t - t0) / ms) : 1;
        fn(k);
        if (k < 1) root.requestAnimationFrame(frame); else { if (end) end(); resolve(true); }
      }
      root.requestAnimationFrame(frame);
    });
  }

  function ball(x, y, r) {
    return g({ transform: "translate(" + x + " " + y + ") scale(" + (r || 3) / 3 + ")" },
      s("ellipse", { cx: 1.7, cy: 2.9, rx: 3.6, ry: 1.3, fill: "url(#g-soft)" }),
      s("circle", { r: 3, fill: "#f4f1e8" }),
      s("path", { d: "M-3 0 A3 3 0 0 1 0 -3 Q-.4 -.6 -3 0 Z M3 0 A3 3 0 0 1 0 3 Q.4 .6 3 0 Z", fill: "#cf2f26" }),
      s("circle", { r: 3, fill: "url(#g-ball)" }));
  }

  /** Pes z boku. o: {x, y, angle: 90 vpravo | -90 vlevo, scale} */
  function dog(o) {
    o = o || {};
    var el = g({ class: "g-dog" }, s("ellipse", { cx: 1.5, cy: 6.6, rx: 10, ry: 2, fill: "url(#g-soft)" }),
      g({ transform: o.angle < 0 ? "scale(-1 1)" : null }, sprite("dog")));
    var p = {}; for (var key in o) p[key] = o[key];
    p.angle = 0;
    return place(el, p);
  }

  /* ---------- Vozidla z boku ----------
   * Všechna ve stejném měřítku (100 jednotek = 1 m), předek vpravo. */
  var SIDE = { car: "carSide", pickup: "pickupSide", moto: "motoSide", motorider: "motoriderSide", moped: "mopedSide", mopedrider: "mopedriderSide", tractor: "tractorSide", van: "vanSide", bus: "busSide",
    minibus: "minibusSide", truck: "truckSide", truck75: "truck75Side", bigTrailer: "trailerBigSide", trailer: "trailerSide", caravan: "caravanSide",
    bike: "bikeSide", cart: "cartSide", railcar: "railcar", triangle: "triangle" };
  /** Krajní body vozidla z boku [x zádě, x přídě] v setinách metru od středu (přívěsy včetně oje). */
  function sideExtent(kind) { var S = data(SIDE[kind]); return S ? [S.x, S.x + S.w] : [-100, 100]; }
  /** Vozidlo z boku: x = střed, y = vozovka, scale = jednotek scény na metr. */
  function sideVehicle(kind, o) {
    var S = data(SIDE[kind]), k = o.scale / 100, out = g({ class: "g-side g-side-" + kind, transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ") scale(" + num(k * 1000) / 1000 + ")" });
    if (!S) return out;
    if (o.shadow !== false) out.appendChild(s("ellipse", { cx: S.x + S.w / 2, cy: 1, rx: S.w * .53, ry: 11, fill: "url(#g-soft)" }));
    out.appendChild(sprite(SIDE[kind], o.color));
    return out;
  }
  /** Osobní auto z boku, předek vpravo. x = záď, y = vozovka, délka 146, výška 52. o: {x, y, scale, color, lights} */
  function carSide(o) {
    var k = 146 / 4.2, out = g({ class: "g-car-side", transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ") scale(" + (o.scale || 1) + ")" }, sideVehicle("car", { x: 73, y: 0, scale: k, color: o.color || COLORS.me }));
    if (o.lights) L.append(out, [glow(142, -26, 17, "white"), s("ellipse", { cx: 140.5, cy: -26.5, rx: 3.4, ry: 2, fill: "#fffdf0" }), glow(3, -30, 12, "red"), s("ellipse", { cx: 5, cy: -30.5, rx: 3, ry: 2.2, fill: "#ff5a4c" })]);
    return out;
  }
  /** Motocykl z boku, předek vpravo. x = záď, y = vozovka, délka 74. o: {x, y, scale, color, rider: false = bez jezdce} */
  function motoSide(o) {
    return g({ class: "g-moto-side", transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ") scale(" + (o.scale || 1) + ")" },
      sideVehicle(o.rider === false ? "moto" : "motorider", { x: 36, y: 0, scale: 74 / 2.05, color: o.color || COLORS.red }));
  }

  /* ---------- Okolí ---------- */
  /** Vodorovná silnice shora: obrubník nebo krajnice, asfalt a vyježděné stopy. o: {x, y, w, h, lanes = 2, edge: "curb" | "verge" | false} – čáry si kreslí scéna. */
  function road(o) {
    var out = g({ class: "g-road" }), n = o.lanes || 2, lw = o.h / n;
    if (o.edge === "verge") out.appendChild(s("rect", { x: o.x, y: o.y - 3, width: o.w, height: o.h + 6, class: "g-verge" }));
    else if (o.edge !== false) L.append(out, [s("rect", { x: o.x, y: o.y - 2, width: o.w, height: o.h + 4, class: "g-curb" }), s("rect", { x: o.x, y: o.y - .6, width: o.w, height: o.h + 1.2, class: "g-gutterline" })]);
    out.appendChild(s("rect", { x: o.x, y: o.y, width: o.w, height: o.h, class: "g-asphalt" }));
    for (var i = 0; i < n; i++) [.3, .7].forEach(function (k) { out.appendChild(s("path", { d: "M" + o.x + " " + num(o.y + lw * (i + k)) + " h" + o.w, class: "g-wear", "stroke-width": num(Math.min(9, lw * .16)) })); });
    return out;
  }
  /** Pozadí bočních scén: obloha, vzdálené kopce a řada stromů. o: {x, w, y (zem), h (výška oblohy), night, trees: false} */
  function backdrop(o) {
    var x = o.x || 0, w = o.w, y = o.y, out = g({ class: "g-backdrop" + (o.night ? " is-night" : "") });
    out.appendChild(s("rect", { x: x, y: y - o.h, width: w, height: o.h, fill: "url(#g-sky-" + (o.night ? "night" : "day") + ")" }));
    var hill = "M" + x + " " + y + " V" + (y - 30) + " Q" + (x + w * .16) + " " + (y - 58) + " " + (x + w * .36) + " " + (y - 38) + " T" + (x + w * .7) + " " + (y - 42) + " T" + (x + w) + " " + (y - 28) + " V" + y + " Z";
    var near = "M" + x + " " + y + " V" + (y - 16) + " Q" + (x + w * .22) + " " + (y - 12) + " " + (x + w * .45) + " " + (y - 20) + " T" + (x + w) + " " + (y - 13) + " V" + y + " Z";
    L.append(out, [s("path", { d: hill, class: "g-hill-far" }), s("path", { d: near, class: "g-hill-near" })]);
    if (o.trees !== false) for (var i = 0, tx = x + 14; tx < x + w; i++, tx += 26 + (i * 37) % 41) out.appendChild(g({ class: "g-far" }, treeSide({ x: tx, y: y - 3 - (i * 13) % 6, h: 22 + (i * 29) % 21, kind: i % 5 === 3 ? 2 : i % 2 })));
    return out;
  }
  /** Strom shora. Druh se liší podle polohy (o.kind 0–3; 3 = jehličnan). */
  function tree(o) {
    var r = o.r || 16, seed = Math.abs(Math.round((o.x || 0) * 7 + (o.y || 0) * 13)), n = o.kind != null ? o.kind : seed % 7 === 0 ? 3 : seed % 3;
    return g({ class: "g-tree", transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ") scale(" + num(r / 100 * 1000) / 1000 + ")" }, imageRef("tree" + n));
  }
  /** Strom z boku: x = kmen, y = zem, h = výška. */
  function treeSide(o) {
    var n = o.kind || 0, S = data("treeSide" + n), k = S ? (o.h || 60) / -S.y : 1;
    return g({ class: "g-tree", transform: "translate(" + (o.x || 0) + " " + (o.y || 0) + ") scale(" + num(k * 1000) / 1000 + ")" }, imageRef("treeSide" + n));
  }

  /** Střecha domu shora (šířka ≥ výška). o: {x, y, w, h, flat: plochá střecha (panelák, obchod)} */
  function house(o) {
    var x = o.x, y = o.y, w = o.w, hh = o.h, out = g({ class: "g-house" }), sh = o.flat ? 7 : 5;
    [[1, .11], [.72, .12], [.42, .13]].forEach(function (q) { // stín na zemi doprava dolů, k okraji řídne
      var dx = sh * q[0] * .8, dy = sh * q[0] * 1.15;
      out.appendChild(s("path", { d: "M" + x + " " + (y + hh) + " V" + (y + 1) + " L" + (x + w) + " " + y + " L" + (x + w + dx) + " " + (y + dy) + " V" + (y + hh + dy) + " H" + (x + dx) + " Z", fill: "#0a0f16", opacity: q[1], "stroke-linejoin": "round" }));
    });
    function box(bx, by, bw, bh, z, cls) { // nástavba na střeše i se stínem
      return [s("path", { d: "M" + bx + " " + (by + bh) + " l" + z * .8 + " " + z + " h" + bw + " v" + -bh + " l" + -z * .8 + " " + -z + " v" + bh + " z", fill: "#0a0f16", opacity: .28 }), s("rect", { x: bx, y: by, width: bw, height: bh, rx: .8, class: cls })];
    }
    if (o.flat) {
      L.append(out, [s("rect", { x: x, y: y, width: w, height: hh, rx: 1.2, class: "g-flat-edge" }), s("rect", { x: x + 3, y: y + 3, width: w - 6, height: hh - 6, class: "g-flat" }),
        s("path", { d: "M" + (x + 3) + " " + (y + hh - 3) + " V" + (y + 3) + " H" + (x + w - 3) + " l-3 3 H" + (x + 6) + " V" + (y + hh - 6) + " Z", fill: "#0a0f16", opacity: .22 }), // stín atiky
        s("path", { d: "M" + (x + .5) + " " + (y + hh) + " V" + (y + .5) + " H" + (x + w), fill: "none", stroke: "#fff", "stroke-width": .8, opacity: .5 })]);
      for (var fx = x + 22; fx < x + w - 24; fx += 62) {
        var fy = y + hh * .3;
        L.append(out, box(fx, fy, 15, 10, 3, "g-flat-box"));
        L.append(out, [s("circle", { cx: fx + 5, cy: fy + 5, r: 3.4, class: "g-flat-fan" }), s("path", { d: "M" + (fx + 5) + " " + (fy + 1.8) + " v6.4 M" + (fx + 1.8) + " " + (fy + 5) + " h6.4", class: "g-flat-line" }),
          s("path", { d: "M" + (fx + 10.5) + " " + (fy + 2.6) + " h3 m-3 1.7 h3 m-3 1.7 h3 m-3 1.7 h3", class: "g-flat-line" })]);
      }
      return out;
    }
    var i = Math.min(w, hh) / 2, my = y + hh / 2;
    [["n", "M" + x + " " + y + " H" + (x + w) + " L" + (x + w - i) + " " + my + " H" + (x + i) + " Z", "#fff", .13],
      ["s", "M" + x + " " + (y + hh) + " H" + (x + w) + " L" + (x + w - i) + " " + my + " H" + (x + i) + " Z", "#0a0f16", .26],
      ["w", "M" + x + " " + y + " V" + (y + hh) + " L" + (x + i) + " " + my + " Z", "#fff", .05],
      ["e", "M" + (x + w) + " " + y + " V" + (y + hh) + " L" + (x + w - i) + " " + my + " Z", "#0a0f16", .16]].forEach(function (f) {
      L.append(out, [s("path", { d: f[1], class: "g-roof g-roof-" + f[0] }), s("path", { d: f[1], fill: f[2], opacity: f[3] })]);
    });
    var ridge = "M" + x + " " + y + " L" + (x + i) + " " + my + " H" + (x + w - i) + " L" + (x + w) + " " + y + " M" + (x + i) + " " + my + " L" + x + " " + (y + hh) + " M" + (x + w - i) + " " + my + " L" + (x + w) + " " + (y + hh);
    L.append(out, [s("path", { d: ridge, class: "g-ridge" }), s("path", { d: ridge, class: "g-ridge-hi" }), s("rect", { x: x, y: y, width: w, height: hh, class: "g-gutter" })]);
    L.append(out, box(x + w * .62, y + hh * .2, 7, 7, 4, "g-chimney"));
    out.appendChild(s("rect", { x: x + w * .62 + 1.9, y: y + hh * .2 + 1.9, width: 3.2, height: 3.2, fill: "#1a1d22" }));
    if (w > 70) { // střešní okno
      var ox = x + w * .32, oy = y + hh * .72;
      L.append(out, [s("rect", { x: ox, y: oy, width: 9, height: 6.5, rx: .5, fill: "#3b4450" }), s("rect", { x: ox + 1, y: oy + 1, width: 7, height: 4.5, fill: "#7fa3bf" }), s("path", { d: "M" + (ox + 1) + " " + (oy + 5.5) + " l4 -4.5 h2 l-4 4.5 z", fill: "#fff", opacity: .4 })]);
    }
    return out;
  }

  /* Povrchy (tráva, asfalt, dlažba, střechy) i všechny obrázky leží v jednom skrytém SVG na stránce a CSS se na ně odkazuje
   * (viz .g-grass apod. v learn.css); kde by odkaz nefungoval, zůstane plná barva. Tmavý režim textury ztlumí přes --g-night. */
  function ensureTextures() {
    var d = root.document;
    if (!d || !d.body || d.getElementById("g-tx")) return;
    var defs = s("defs");
    function pat(id, tx, o) {
      var T = data(tx);
      if (!T) return;
      o = o || {};
      defs.appendChild(s("pattern", { id: id, width: T.w, height: T.h, patternUnits: "userSpaceOnUse", patternTransform: o.tr || null },
        s("image", { href: T.i, width: T.w, height: T.h, preserveAspectRatio: "none" }), s("rect", { width: T.w, height: T.h, class: "g-tx-night" })));
    }
    pat("g-tx-grass", "tx_grass"); pat("g-tx-asphalt", "tx_asphalt"); pat("g-tx-walk", "tx_walk");
    pat("g-tx-setts", "tx_walk", { tr: "rotate(45) scale(.8)" }); // dlažba kladená šikmo (pěší zóna)
    pat("g-tx-gravel", "tx_gravel"); pat("g-tx-ballast", "tx_ballast", { tr: "scale(.6)" });
    [["s", ""], ["n", "rotate(180) "], ["w", "rotate(90) "], ["e", "rotate(-90) "]].forEach(function (q) { pat("g-tx-roof-" + q[0], "tx_roof", { tr: q[1] + "scale(.8)" }); });
    function radial(id, stops, o) {
      var gr = s("radialGradient", Object.assign({ id: id }, o || {}));
      stops.forEach(function (q) { gr.appendChild(s("stop", { offset: q[0], "stop-color": q[1], "stop-opacity": q[2] })); });
      defs.appendChild(gr);
    }
    [["amber", "#ffd27a", "#ff9f0a"], ["red", "#ff8a7a", "#ff1f10"], ["blue", "#cfe4ff", "#2f7dff"], ["white", "#ffffff", "#fff3c4"], ["green", "#c8ffd8", "#1fd866"]].forEach(function (q) {
      radial("g-glow-" + q[0], [[0, q[1], .95], [.22, q[2], .62], [.55, q[2], .2], [1, q[2], 0]]);
    });
    // čočky návěstidel [svítí: střed, plocha, okraj; zhasnuto: střed, okraj], LED rastr, sloupek a skříň
    [["red", "#ffe6de", "#ff5344", "#de150b", "#7c2f29", "#2f100d"], ["yellow", "#fffbe2", "#ffd23a", "#f09c00", "#867031", "#3a2e10"], ["green", "#ecfff2", "#3fee90", "#06b459", "#2e6f55", "#0e3024"], ["white", "#ffffff", "#fbfcff", "#cfd8e6", "#8b919a", "#3a3e45"]].forEach(function (q) {
      radial("g-lens-" + q[0], [[0, q[1], 1], [.4, q[2], 1], [1, q[3], 1]]);
      radial("g-lens-" + q[0] + "-off", [[0, q[4], 1], [1, q[5], 1]], { cx: .4, cy: .34, r: .75 });
    });
    defs.appendChild(s("pattern", { id: "g-led", width: 2.5, height: 2.5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s("circle", { cx: 1.25, cy: 1.25, r: .8, fill: "#000", opacity: .2 })));
    [["g-metal", [[0, "#5f666f"], [.3, "#cdd2d8"], [.55, "#949ba4"], [1, "#4c525a"]]], ["g-housing", [[0, "#41464e"], [.18, "#262a30"], [.8, "#191c21"], [1, "#0e1013"]]]].forEach(function (q) {
      var lg = s("linearGradient", { id: q[0], x1: 0, y1: 0, x2: 1, y2: 0 });
      q[1].forEach(function (k) { lg.appendChild(s("stop", { offset: k[0], "stop-color": k[1] })); });
      defs.appendChild(lg);
    });
    radial("g-soft", [[0, "#05080d", .46], [.45, "#05080d", .3], [1, "#05080d", 0]]);
    radial("g-ball", [[0, "#fff", .55], [.35, "#fff", 0], [.7, "#000", .08], [1, "#000", .42]], { cx: .34, cy: .28, r: .85 });
    [["day", [[0, "#7fb2e0"], [.6, "#bcdaf0"], [1, "#eef5f8"]]], ["night", [[0, "#0a1020"], [.7, "#17223c"], [1, "#2b3650"]]]].forEach(function (q) {
      var sky = s("linearGradient", { id: "g-sky-" + q[0], x1: 0, y1: 0, x2: 0, y2: 1 });
      q[1].forEach(function (c) { sky.appendChild(s("stop", { offset: c[0], "stop-color": c[1] })); });
      defs.appendChild(sky);
    });
    var beamH = s("linearGradient", { id: "g-beam-h" }); // vodorovný kužel světel (boční pohled)
    [[0, .75], [.35, .32], [1, 0]].forEach(function (q) { beamH.appendChild(s("stop", { offset: q[0], "stop-color": "#fff1bd", "stop-opacity": q[1] })); });
    defs.appendChild(beamH);
    var wood = s("linearGradient", { id: "g-wood", x1: 0, y1: 0, x2: 0, y2: 1 });
    [[0, "#dcb37a"], [.45, "#c69355"], [1, "#94652f"]].forEach(function (q) { wood.appendChild(s("stop", { offset: q[0], "stop-color": q[1] })); });
    defs.appendChild(wood);
    var beam = s("linearGradient", { id: "g-beam", x1: 0, y1: 1, x2: 0, y2: 0 });
    [[0, .62], [.35, .3], [1, 0]].forEach(function (q) { beam.appendChild(s("stop", { offset: q[0], "stop-color": "#fff4cc", "stop-opacity": q[1] })); });
    defs.appendChild(beam);
    d.body.appendChild(s("svg", { id: "g-tx", width: 0, height: 0, "aria-hidden": "true", style: "position:absolute;width:0;height:0;overflow:hidden" }, defs));
  }

  /** Šipka trasy: d = SVG path; o: {color, width, dashed} */
  function route(d, o) {
    o = o || {};
    var col = o.color || "currentColor";
    var id = "arr" + Math.random().toString(36).slice(2, 8);
    return g({ class: "g-route" },
      s("defs", null, s("marker", { id: id, viewBox: "0 0 10 10", refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: "auto-start-reverse" },
        s("path", { d: "M0 0 L10 5 L0 10 z", fill: col }))),
      s("path", { d: d, fill: "none", stroke: col, "stroke-width": o.width || 3, "stroke-linecap": "round", "stroke-linejoin": "round",
        "stroke-dasharray": o.dashed ? "6 5" : null, "marker-end": "url(#" + id + ")", opacity: o.opacity || 0.9 }));
  }

  /** Kořenové SVG. */
  function svg(w, h, o) {
    o = o || {};
    ensureTextures();
    return s("svg", { viewBox: (o.x || 0) + " " + (o.y || 0) + " " + w + " " + h, class: "g-svg " + (o.cls || ""), role: "img",
      "aria-label": o.label || null, preserveAspectRatio: "xMidYMid meet" });
  }

  /**
   * Jednoduchá křižovatka „+“ nebo „T“ v obdélníku size×size, střed uprostřed.
   * o: {size=400, road=80 (šířka vozovky), arms:{n,e,s,w:true/false}, center:true, crossings:{n,e,s,w}, stop:{n,..}, tramNS:bool, tramEW:bool, scenery:false = bez domů a stromů, inset: o kolik je ořezaný okraj výřezu (viewBox)}
   * Jízda vpravo: vozidlo jedoucí na sever jede v pravé polovině vozovky (x > střed).
   */
  function crossroad(o) {
    o = o || {};
    var S = o.size || 400, R = o.road || 80, c = S / 2, hr = R / 2;
    var arms = o.arms || { n: true, e: true, s: true, w: true };
    var out = g({ class: "g-crossroad" });
    out.appendChild(s("rect", { x: 0, y: 0, width: S, height: S, class: "g-grass" }));
    // chodníky
    var sw = 10;
    if (arms.n || arms.s) out.appendChild(s("rect", { x: c - hr - sw, y: arms.n ? 0 : c - hr - sw, width: R + 2 * sw, height: (arms.s ? S : c + hr + sw) - (arms.n ? 0 : c - hr - sw), class: "g-walk" }));
    if (arms.e || arms.w) out.appendChild(s("rect", { x: arms.w ? 0 : c - hr - sw, y: c - hr - sw, width: (arms.e ? S : c + hr + sw) - (arms.w ? 0 : c - hr - sw), height: R + 2 * sw, class: "g-walk" }));
    corners(hr + sw, 5, "g-walk");
    // obrubník (o kousek širší vozovka) a asfalt, oba se zaoblenými rohy
    [[hr + 1.6, 12.4, "g-curb"], [hr + .5, 13.5, "g-gutterline"], [hr, 14, "g-asphalt"]].forEach(function (q) {
      var e = q[0], d = "";
      if (arms.n || arms.s) d += box(c - e, arms.n ? 0 : c - e, c + e, arms.s ? S : c + e);
      if (arms.e || arms.w) d += box(arms.w ? 0 : c - e, c - e, arms.e ? S : c + e, c + e);
      out.appendChild(s("path", { d: d + box(c - e, c - e, c + e, c + e), class: q[2] }));
      corners(e, q[1], q[2]);
    });
    function box(x1, y1, x2, y2) { return "M" + x1 + " " + y1 + " H" + x2 + " V" + y2 + " H" + x1 + " Z "; }
    function corners(e, r, cls) { // vyplní vnitřní roh mezi dvěma sousedními rameny obloukem
      [["n", "e", 1, -1], ["e", "s", 1, 1], ["s", "w", -1, 1], ["w", "n", -1, -1]].forEach(function (q) {
        if (!arms[q[0]] || !arms[q[1]]) return;
        var x = c + q[2] * e, y = c + q[3] * e;
        out.appendChild(s("path", { d: "M" + (x - q[2]) + " " + (y - q[3]) + " H" + (x + q[2] * r) + " V" + y + " A" + r + " " + r + " 0 0 " + (q[2] * q[3] > 0 ? 0 : 1) + " " + x + " " + (y + q[3] * r) + " H" + (x - q[2]) + " Z", class: cls }));
      });
    }
    // vyježděné stopy v pruzích a kanálová mříž
    [-1, 1].forEach(function (k) {
      [-7.5, 7.5].forEach(function (t) {
        var p = c + k * hr / 2 + t;
        if (arms.n || arms.s) out.appendChild(s("path", { d: "M" + p + " " + (arms.n ? 0 : c) + " V" + (arms.s ? S : c), class: "g-wear" }));
        if (arms.e || arms.w) out.appendChild(s("path", { d: "M" + (arms.w ? 0 : c) + " " + p + " H" + (arms.e ? S : c), class: "g-wear" }));
      });
    });
    if (arms.w) out.appendChild(grate(c - hr - 44, c + hr - 4.4, true));
    if (arms.n) out.appendChild(grate(c + hr - 4.4, c - hr - 52, false));
    // tramvajové koleje
    function rails(x1, y1, x2, y2, vertical) {
      var gg = g({ class: "g-rails" });
      [-7, 7].forEach(function (d) {
        gg.appendChild(s("line", vertical ? { x1: x1 + d, y1: y1, x2: x2 + d, y2: y2 } : { x1: x1, y1: y1 + d, x2: x2, y2: y2 + d }));
      });
      return gg;
    }
    if (o.tramNS) out.appendChild(rails(c, arms.n ? 0 : c, c, arms.s ? S : c, true));
    if (o.tramEW) out.appendChild(rails(arms.w ? 0 : c, c, arms.e ? S : c, c, false));
    // středové čáry ramen (přerušované) a hranice
    var dash = { class: "g-line", "stroke-dasharray": "14 10" };
    function mid(x1, y1, x2, y2) { out.appendChild(s("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, dash))); }
    if (o.noCenter !== true) { // "ns" / "ew" = bez čáry jen v tomto směru (koleje uprostřed vozovky)
      if (o.noCenter) o = Object.assign({}, o, o.noCenter === "ns" ? { tramNS: true } : { tramEW: true });
      var gap = function (k) { return hr + (o.crossings && o.crossings[k] ? 34 : 4); }; // přes přechod čára nevede…
      if (arms.n && !o.tramNS) mid(c, 0, c, c - gap("n")); // …a mezi kolejnicemi také ne
      if (arms.s && !o.tramNS) mid(c, S, c, c + gap("s"));
      if (arms.w && !o.tramEW) mid(0, c, c - gap("w"), c);
      if (arms.e && !o.tramEW) mid(S, c, c + gap("e"), c);
    }
    // stopčáry
    var stop = o.stop || {};
    function stopLine(dir) {
      var d = { n: [c - hr, c - hr - 6, c, c - hr - 6], s: [c, c + hr + 6, c + hr, c + hr + 6], w: [c - hr - 6, c, c - hr - 6, c + hr], e: [c + hr + 6, c - hr, c + hr + 6, c] }[dir];
      out.appendChild(s("line", { x1: d[0], y1: d[1], x2: d[2], y2: d[3], class: "g-line g-stopline" }));
    }
    Object.keys(stop).forEach(function (k) { if (stop[k] && arms[k]) stopLine(k); });
    // přechody pro chodce
    var cr = o.crossings || {};
    function zebra(dir) {
      var gg = g({ class: "g-zebra" }), n = Math.floor(R / 10);
      for (var i = 0; i < n; i++) {
        var p = c - hr + 3 + i * 10;
        if (dir === "n") gg.appendChild(s("rect", { x: p, y: c - hr - 30, width: 6, height: 20 }));
        if (dir === "s") gg.appendChild(s("rect", { x: p, y: c + hr + 10, width: 6, height: 20 }));
        if (dir === "w") gg.appendChild(s("rect", { x: c - hr - 30, y: p, width: 20, height: 6 }));
        if (dir === "e") gg.appendChild(s("rect", { x: c + hr + 10, y: p, width: 20, height: 6 }));
      }
      return gg;
    }
    Object.keys(cr).forEach(function (k) { if (cr[k] && arms[k]) out.appendChild(zebra(k)); });
    if (o.scenery !== false) {
      var inset = o.inset || 0, sc = scenery(S - 2 * inset, c - inset, hr + sw, arms);
      if (inset) sc.setAttribute("transform", "translate(" + inset + " " + inset + ")");
      out.appendChild(sc);
    }
    return out;
  }
  function grate(x, y, horiz) { // uliční vpusť u obrubníku
    var w = horiz ? 9 : 4.4, hh = horiz ? 4.4 : 9, d = "";
    for (var i = 1; i < 6; i++) d += horiz ? "M" + (x + i * 1.5) + " " + (y + .8) + " v2.8 " : "M" + (x + .8) + " " + (y + i * 1.5) + " h2.8 ";
    return g(null, s("rect", { x: x, y: y, width: w, height: hh, rx: .5, fill: "#2b2e33", opacity: .75 }), s("path", { d: d, stroke: "#777d86", "stroke-width": .55 }));
  }
  /** Domy a stromy v rozích křižovatky. Pás 50 jednotek podél silnic zůstává volný pro značky. */
  function scenery(S, c, e, arms) {
    var out = g({ class: "g-scenery" }), q = c - e, k = q / 150, m = 52 * Math.min(1, k + .1); // q = strana travnatého rohu
    function T(sx, sy, u, v, r, kind) { return { x: sx < 0 ? u : S - u, y: sy < 0 ? v : S - v, r: r * Math.min(1, k + .25), kind: kind }; }
    var free = q - m;
    if (free < 34) return out;
    out.appendChild(house({ x: 6, y: 8, w: Math.min(96, free + 8), h: Math.min(62, free * .72) }));
    L.append(out, [tree(T(-1, -1, 14, free * .72 + 30, 13, 0)), tree(T(1, -1, 18, 24, 19, 2)), tree(T(1, -1, free * .62 + 8, 15, 13, 1)), tree(T(1, -1, 16, 66 * k + 6, 14, 3)),
      tree(T(-1, 1, 20, 22, 18, 1)), tree(T(-1, 1, free * .6 + 12, 16, 14, 0)), tree(T(-1, 1, 14, free * .62 + 14, 12, 2))]);
    if (arms.s && arms.e) out.appendChild(house({ x: S - Math.min(92, free + 4) - 6, y: S - Math.min(58, free * .68) - 6, w: Math.min(92, free + 4), h: Math.min(58, free * .68), flat: true }));
    if (!arms.n) L.append(out, [tree({ x: c - 24, y: q * .42, r: 17 * k, kind: 0 }), tree({ x: c + 22, y: q * .30, r: 15 * k, kind: 1 }), tree({ x: c + 4, y: q * .66, r: 11 * k, kind: 2 })]);
    return out;
  }

  /** Kolej shora: štěrk, pražce, kolejnice. o: {x (osa), y1, y2, gauge: rozchod, road: [y1, y2] = přejezdová deska místo štěrku, horizontal: osa vodorovně (x ↔ y)} */
  function track(o) {
    var k = (o.gauge || 15) / 15, w = 34 * k, out = g({ class: "g-track", transform: o.horizontal ? "matrix(0 1 1 0 0 0)" : null }), y, r = o.road || [1e9, 1e9];
    [[w + 5 * k, .35], [w, 1]].forEach(function (q) { out.appendChild(s("rect", { x: o.x - q[0] / 2, y: o.y1, width: q[0], height: o.y2 - o.y1, class: "g-ballast", opacity: q[1] })); });
    var ties = "", step = 6.2 * k;
    for (y = o.y1 + step / 2; y < o.y2; y += step) if (y < r[0] - 1 || y > r[1] + 1) ties += "M" + (o.x - 13 * k) + " " + num(y) + " h" + 26 * k + " ";
    L.append(out, [s("path", { d: ties, stroke: "#2b2925", "stroke-width": 3.4 * k, opacity: .35, transform: "translate(" + .5 * k + " " + .8 * k + ")" }), s("path", { d: ties, stroke: "#a39d93", "stroke-width": 2.7 * k, class: "g-dimmable" })]);
    if (o.road) L.append(out, [s("rect", { x: o.x - w / 2, y: r[0], width: w, height: r[1] - r[0], fill: "#3d4045" }), s("path", { d: "M" + (o.x - w / 2) + " " + r[0] + " V" + r[1] + " M" + (o.x + w / 2) + " " + r[0] + " V" + r[1], stroke: "#23262a", "stroke-width": .8 })]);
    [-1, 1].forEach(function (q) {
      var x = o.x + q * 7.5 * k;
      [[2.6, "#26272a", .9], [1.9, "#6b5f56", 1], [.95, "#d5dae0", 1]].forEach(function (c) { out.appendChild(s("line", { x1: x, y1: o.y1, x2: x, y2: o.y2, stroke: c[1], "stroke-width": c[0] * k, opacity: c[2], class: "g-dimmable" })); });
    });
    return out;
  }

  /** Vlastní symbol svislé značky na sloupku v pohledu shora (malý puntík s piktogramem) – pro scénáře.
   *  code se nakreslí přes Learn.drawSign, pokud existuje. */
  function postSign(code, x, y, size) {
    size = size || 26;
    var holder = g({ class: "g-postsign", transform: "translate(" + (x - size / 2) + " " + (y - size / 2) + ")" });
    var art = L.drawSign(code, size);
    art.setAttribute("x", 0); art.setAttribute("y", 0);
    art.setAttribute("width", size); art.setAttribute("height", size);
    holder.appendChild(s("ellipse", { cx: size * .58, cy: size * .64, rx: size * .55, ry: size * .5, fill: "url(#g-soft)" }));
    holder.appendChild(art);
    return holder;
  }

  /* ---------- Jízda ----------
   * Vozidlo se rozjíždí a brzdí se skutečným zrychlením, v zatáčce zpomalí podle poloměru a po trase vede obě nápravy,
   * takže se natáčí jako auto, ne jako šipka. Brzdová světla svítí jen při brzdění, blinkr se po odbočení vypne. */
  function plan(path, o) {
    var len = path.getTotalLength(), n = Math.max(12, Math.ceil(len / 3)), ds = len / n, i;
    var P = [], v = [], t = [0];
    for (i = 0; i <= n; i++) P.push(path.getPointAtLength(i * ds));
    var V = o.speed || 130, A = o.accel || 95, B = o.brake || 120, LAT = o.lateral || 105; // jednotky za s, s²
    function head(a, b) { return Math.atan2(P[b].y - P[a].y, P[b].x - P[a].x); }
    for (i = 0; i <= n; i++) {
      var a = Math.max(0, i - 3), b = Math.min(n, i + 3), m = i, lim = V;
      if (m > a && b > m) {
        var d = head(m, b) - head(a, m);
        d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        var kap = d / ((b - a) * ds / 2);
        if (kap > 1e-4) lim = Math.min(V, Math.sqrt(LAT / kap));
      }
      v.push(lim);
    }
    v[0] = Math.min(v[0], o.from || 0);
    if (o.stop !== false) v[n] = 0;
    for (i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * A * ds));
    for (i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * B * ds));
    for (i = 1; i <= n; i++) t.push(t[i - 1] + 2 * ds / Math.max(v[i] + v[i - 1], 4));
    return { len: len, ds: ds, n: n, v: v, t: t, T: t[n] };
  }
  /** Projede trasu d za ms. o: {scale, stop: false = na konci nezastavovat (vyjede ze scény), from: počáteční rychlost, onframe(s, v)} */
  function drive(el, d, ms, o) {
    o = o || {};
    var path = s("path", { d: d });
    var tmp = s("svg", { width: 0, height: 0, style: "position:absolute;visibility:hidden" }, path);
    root.document.body.appendChild(tmp);
    var pl = plan(path, o), sc = o.scale || 1, half = (el.__axle || 12) * sc, len = pl.len;
    var a0 = path.getPointAtLength(0), a1 = path.getPointAtLength(Math.min(len, 1)), b0 = path.getPointAtLength(Math.max(0, len - 1)), b1 = path.getPointAtLength(len);
    function at(q) { // bod i před začátkem a za koncem trasy (v přímém směru)
      if (q < 0) return { x: a0.x + (a1.x - a0.x) * q, y: a0.y + (a1.y - a0.y) * q };
      if (q > len) return { x: b1.x + (b1.x - b0.x) * (q - len), y: b1.y + (b1.y - b0.y) * (q - len) };
      return path.getPointAtLength(q);
    }
    function headingAt(q) { var f = at(q + half), r = at(q - half); return Math.atan2(f.y - r.y, f.x - r.x) * 180 / Math.PI + 90; }
    function put(q) {
      var f = at(q + half), r = at(q - half);
      pose(el, (f.x + r.x) / 2, (f.y + r.y) / 2, Math.atan2(f.y - r.y, f.x - r.x) * 180 / Math.PI + 90, sc);
      if (el.__ride) el.__ride(q / sc);
    }
    var h0 = headingAt(0), h1 = headingAt(len), dh = Math.abs(Math.atan2(Math.sin((h1 - h0) * Math.PI / 180), Math.cos((h1 - h0) * Math.PI / 180))) * 180 / Math.PI;
    var bl = el.querySelector(".g-blink");
    if (bl) bl.style.display = "";
    return new Promise(function (resolve) {
      function done(ok) { tmp.remove(); el.classList.remove("g-braking"); resolve(ok); }
      if (reduced()) { put(len); done(true); return; }
      var t0 = null, i = 0, hold = o.stop === false ? 0 : 350;
      function frame(now) {
        if (!el.isConnected) { done(false); return; }
        if (t0 == null) t0 = now;
        var k = Math.min(1, (now - t0) / ms), t = k * pl.T;
        while (i < pl.n - 1 && pl.t[i + 1] < t) i++;
        var u = (t - pl.t[i]) / Math.max(pl.t[i + 1] - pl.t[i], 1e-6), va = pl.v[i], vb = pl.v[i + 1];
        u = Math.max(0, Math.min(1, u));
        var dt = pl.t[i + 1] - pl.t[i], q = pl.ds * i + (va * u + (vb - va) * u * u / 2) * dt, full = (va + vb) / 2 * dt;
        q = pl.ds * (i + (full > 0 ? (q - pl.ds * i) / full : u));
        put(k >= 1 ? len : q);
        el.classList.toggle("g-braking", vb < va - .4 || (k >= 1 && o.stop !== false));
        if (bl && dh > 30) { var left = Math.abs(Math.atan2(Math.sin((h1 - headingAt(q)) * Math.PI / 180), Math.cos((h1 - headingAt(q)) * Math.PI / 180))) * 180 / Math.PI; if (left < 4 && q > len * .3) bl.style.display = "none"; }
        if (o.onframe) o.onframe(q, va + (vb - va) * u);
        if (k < 1) root.requestAnimationFrame(frame);
        else if (hold) { root.setTimeout(function () { done(true); }, hold); hold = 0; }
        else done(true);
      }
      root.requestAnimationFrame(frame);
    });
  }
  /** Zpětná kompatibilita: posune element po cestě (SVG path d) za ms; vrací Promise. */
  function animateAlong(el, d, ms, opts) { return drive(el, d, ms, opts); }

  root.Gfx = {
    COLORS: COLORS, shade: shade, g: g, svg: svg, sprite: sprite, frames: frames, glow: glow,
    car: car, truck: truck, bus: bus, tram: tram, bike: bike, moto: moto, pedestrian: pedestrian, paint: paint,
    carSide: carSide, motoSide: motoSide, sideVehicle: sideVehicle, sideExtent: sideExtent, treeSide: treeSide,
    pose: pose, drive: drive, walk: walk, tween: tween, dog: dog, ball: ball, tree: tree, house: house, track: track, road: road, backdrop: backdrop, ensureTextures: ensureTextures,
    route: route, crossroad: crossroad, postSign: postSign, beacon: beacon, animateAlong: animateAlong
  };
})(typeof window !== "undefined" ? window : globalThis);
