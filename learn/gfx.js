/* Učení – sdílená vlastní grafika (SVG, pohled shora). Jednotný styl pro všechny widgety.
 * Souřadnice: 1 jednotka ≈ 10 cm. Vozidlo s angle=0 míří NAHORU (−y). angle ve stupních po směru hodinových ručiček.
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
  function place(el, o) {
    var tr = "translate(" + (o.x || 0) + " " + (o.y || 0) + ")";
    if (o.angle) tr += " rotate(" + o.angle + ")";
    if (o.scale && o.scale !== 1) tr += " scale(" + o.scale + ")";
    el.setAttribute("transform", tr);
    if (o.id) el.setAttribute("id", o.id);
    if (o.cls) el.setAttribute("class", (el.getAttribute("class") || "") + " " + o.cls);
    var lab = el.querySelector(".g-label");
    if (lab && o.angle) lab.setAttribute("transform", "rotate(" + (-o.angle) + ")"); // číslo vždy svisle
    return el;
  }
  function shade(hex, f) { // f<0 tmavší, f>0 světlejší
    var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); }
    return "#" + ((1 << 24) + (m(r) << 16) + (m(gg) << 8) + m(b)).toString(16).slice(1);
  }
  function blinkers(w, l, side) {
    if (!side) return null;
    var xs = side === "both" ? [-w / 2, w / 2] : [side === "left" ? -w / 2 : w / 2];
    var out = g({ class: "g-blink" });
    xs.forEach(function (x) {
      out.appendChild(s("circle", { cx: x, cy: -l / 2 + 3, r: 2.6, fill: "#ffb300" }));
      out.appendChild(s("circle", { cx: x, cy: l / 2 - 3, r: 2.6, fill: "#ffb300" }));
    });
    return out;
  }
  function label(text, l) {
    if (text == null || text === "") return null;
    return g({ class: "g-label" },
      s("circle", { cx: 0, cy: 0, r: 7.5, fill: "#fff", stroke: "#1b2230", "stroke-width": 1.4 }),
      s("text", { x: 0, y: 3.6, "text-anchor": "middle", "font-size": 10, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: String(text) }));
  }

  /** Osobní auto 20×42. o: {x,y,angle,color,label,blink:'left'|'right'|'both',beacon:bool} */
  function car(o) {
    o = o || {};
    var c = o.color || COLORS.blue, w = 20, l = 42;
    var el = g({ class: "g-vehicle g-car" },
      s("rect", { x: -w / 2 - 1, y: -l / 2 + 1, width: w + 2, height: l, rx: 7, fill: "rgba(0,0,0,.18)" }),
      s("rect", { x: -w / 2, y: -l / 2, width: w, height: l, rx: 6.5, fill: c, stroke: shade(c, -0.35), "stroke-width": 1 }),
      s("path", { d: "M-7.5 -9 Q0 -12.5 7.5 -9 L6.5 -3 L-6.5 -3 Z", fill: "#bfe0f2", opacity: .9 }),   // čelní sklo
      s("path", { d: "M-6.5 9 L6.5 9 L7 12.5 Q0 14.5 -7 12.5 Z", fill: "#bfe0f2", opacity: .75 }),   // zadní sklo
      s("rect", { x: -6.5, y: -3, width: 13, height: 12, rx: 2, fill: shade(c, -0.12) }),             // střecha
      s("rect", { x: -8.5, y: -l / 2 + 0.6, width: 4.5, height: 2, rx: 1, fill: "#fff8d6" }),
      s("rect", { x: 4, y: -l / 2 + 0.6, width: 4.5, height: 2, rx: 1, fill: "#fff8d6" }),
      s("rect", { x: -8.5, y: l / 2 - 2.4, width: 4, height: 1.8, rx: .9, fill: "#b3261e" }),
      s("rect", { x: 4.5, y: l / 2 - 2.4, width: 4, height: 1.8, rx: .9, fill: "#b3261e" }),
      blinkers(w, l, o.blink),
      o.beacon ? beacon(0, 1) : null,
      label(o.label, l));
    return place(el, o);
  }

  function beacon(x, y) {
    return g({ class: "g-beacon" },
      s("rect", { x: x - 6, y: y - 1.8, width: 12, height: 3.6, rx: 1.8, fill: "#1f5fbf" }),
      s("circle", { cx: x - 3.5, cy: y, r: 2, fill: "#5aa2ff", class: "g-beacon-l" }),
      s("circle", { cx: x + 3.5, cy: y, r: 2, fill: "#5aa2ff", class: "g-beacon-r" }));
  }

  /** Nákladní auto 25×80. */
  function truck(o) {
    o = o || {};
    var c = o.color || COLORS.white, w = 25, l = 80;
    var el = g({ class: "g-vehicle g-truck" },
      s("rect", { x: -w / 2 - 1, y: -l / 2 + 1.5, width: w + 2, height: l, rx: 4, fill: "rgba(0,0,0,.18)" }),
      s("rect", { x: -w / 2, y: -l / 2 + 20, width: w, height: l - 20, rx: 2.5, fill: "#d9dbe0", stroke: "#8a919c", "stroke-width": 1 }),
      s("path", { d: "M" + (-w / 2 + 3) + " " + (-l / 2 + 26) + "h" + (w - 6) + "M" + (-w / 2 + 3) + " " + (-l / 2 + 40) + "h" + (w - 6) + "M" + (-w / 2 + 3) + " " + (-l / 2 + 54) + "h" + (w - 6), stroke: "#b5b9c1", "stroke-width": 1 }),
      s("rect", { x: -w / 2 + 0.5, y: -l / 2, width: w - 1, height: 18, rx: 4, fill: c, stroke: shade(c, -0.35), "stroke-width": 1 }),
      s("path", { d: "M-9 -" + (l / 2 - 4) + " h18 v5 h-18 z", fill: "#bfe0f2" }),
      blinkers(w, l, o.blink),
      label(o.label, l));
    return place(el, o);
  }

  /** Autobus 25×110 (o.school = autobus přepravující děti – oranžová tabulka). */
  function bus(o) {
    o = o || {};
    var c = o.color || COLORS.yellow, w = 25, l = 110;
    var el = g({ class: "g-vehicle g-bus" },
      s("rect", { x: -w / 2 - 1, y: -l / 2 + 1.5, width: w + 2, height: l, rx: 5, fill: "rgba(0,0,0,.18)" }),
      s("rect", { x: -w / 2, y: -l / 2, width: w, height: l, rx: 5, fill: c, stroke: shade(c, -0.35), "stroke-width": 1 }),
      s("rect", { x: -w / 2 + 3, y: -l / 2 + 4, width: w - 6, height: 7, rx: 2, fill: "#bfe0f2" }),
      s("rect", { x: -w / 2 + 4, y: -l / 2 + 16, width: w - 8, height: l - 24, rx: 3, fill: shade(c, -0.1) }),
      o.school ? s("rect", { x: -6, y: l / 2 - 10, width: 12, height: 7, fill: "#ff8a00", stroke: "#1b2230", "stroke-width": 0.8 }) : null,
      blinkers(w, l, o.blink),
      label(o.label, l));
    return place(el, o);
  }

  /** Tramvaj 24×150, symetrická. */
  function tram(o) {
    o = o || {};
    var c = o.color || COLORS.tram, w = 24, l = 150;
    var el = g({ class: "g-vehicle g-tram" },
      s("rect", { x: -w / 2 - 1, y: -l / 2 + 1.5, width: w + 2, height: l, rx: 9, fill: "rgba(0,0,0,.18)" }),
      s("rect", { x: -w / 2, y: -l / 2, width: w, height: l, rx: 9, fill: c, stroke: shade(c, -0.35), "stroke-width": 1 }),
      s("rect", { x: -w / 2 + 3, y: -l / 2 + 3, width: w - 6, height: 9, rx: 4, fill: "#bfe0f2" }),
      s("rect", { x: -w / 2 + 3, y: l / 2 - 12, width: w - 6, height: 9, rx: 4, fill: "#bfe0f2" }),
      s("rect", { x: -4, y: -l / 2 + 18, width: 8, height: l - 36, rx: 3, fill: "#f1f1ee", opacity: .85 }),
      s("path", { d: "M-12 -25 h24 M-12 25 h24", stroke: shade(c, -0.4), "stroke-width": 1.2 }),
      blinkers(w, l, o.blink),
      label(o.label, l));
    return place(el, o);
  }

  /** Cyklista 8×20. */
  function bike(o) {
    o = o || {};
    var c = o.color || COLORS.green;
    var el = g({ class: "g-vehicle g-bike" },
      s("rect", { x: -1.2, y: -10, width: 2.4, height: 20, rx: 1.2, fill: "#2a2e35" }),
      s("path", { d: "M-4.5 -6 h9", stroke: "#2a2e35", "stroke-width": 1.6, "stroke-linecap": "round" }),
      s("ellipse", { cx: 0, cy: 0, rx: 5.2, ry: 3.6, fill: c }),
      s("circle", { cx: 0, cy: -1.2, r: 2.6, fill: shade(c, -0.3) }),
      blinkers(8, 18, null),
      label(o.label, 20));
    return place(el, o);
  }

  /** Motocykl 9×24. */
  function moto(o) {
    o = o || {};
    var c = o.color || COLORS.black;
    var el = g({ class: "g-vehicle g-moto" },
      s("rect", { x: -2.2, y: -12, width: 4.4, height: 24, rx: 2.2, fill: "#2a2e35" }),
      s("path", { d: "M-5.5 -7 h11", stroke: "#2a2e35", "stroke-width": 1.8, "stroke-linecap": "round" }),
      s("ellipse", { cx: 0, cy: 0, rx: 4.6, ry: 6, fill: c }),
      s("circle", { cx: 0, cy: -1, r: 3, fill: "#e9ebef", stroke: "#2a2e35", "stroke-width": .8 }),
      label(o.label, 24));
    return place(el, o);
  }

  /** Chodec (shora) – hlava a ramena. o.cane = nevidomý s bílou holí. */
  function pedestrian(o) {
    o = o || {};
    var c = o.color || COLORS.purple;
    var el = g({ class: "g-ped" },
      s("ellipse", { cx: 0, cy: 0, rx: 6, ry: 3.4, fill: c }),
      s("circle", { cx: 0, cy: 0, r: 2.8, fill: "#f0c9a0", stroke: shade(c, -0.4), "stroke-width": .6 }),
      o.cane ? s("path", { d: "M4 -1 L9 -12", stroke: "#fff", "stroke-width": 1.6, "stroke-linecap": "round" }) : null,
      o.cane ? s("path", { d: "M8 -10 L9 -12", stroke: "#d43a2f", "stroke-width": 1.8, "stroke-linecap": "round" }) : null,
      label(o.label, 8));
    return place(el, o);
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
    return s("svg", { viewBox: (o.x || 0) + " " + (o.y || 0) + " " + w + " " + h, class: "g-svg " + (o.cls || ""), role: "img",
      "aria-label": o.label || null, preserveAspectRatio: "xMidYMid meet" });
  }

  /**
   * Jednoduchá křižovatka „+“ nebo „T“ v obdélníku size×size, střed uprostřed.
   * o: {size=400, road=80 (šířka vozovky), arms:{n,e,s,w:true/false}, center:true, crossings:{n,e,s,w}, stop:{n,..}, tramNS:bool, tramEW:bool}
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
    // asfalt
    if (arms.n || arms.s) out.appendChild(s("rect", { x: c - hr, y: arms.n ? 0 : c - hr, width: R, height: (arms.s ? S : c + hr) - (arms.n ? 0 : c - hr), class: "g-asphalt" }));
    if (arms.e || arms.w) out.appendChild(s("rect", { x: arms.w ? 0 : c - hr, y: c - hr, width: (arms.e ? S : c + hr) - (arms.w ? 0 : c - hr), height: R, class: "g-asphalt" }));
    out.appendChild(s("rect", { x: c - hr, y: c - hr, width: R, height: R, class: "g-asphalt" }));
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
    if (!o.noCenter) {
      if (arms.n) mid(c, 0, c, c - hr - 4);
      if (arms.s) mid(c, c + hr + 4, c, S);
      if (arms.w) mid(0, c, c - hr - 4, c);
      if (arms.e) mid(c + hr + 4, c, S, c);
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
    holder.appendChild(art);
    return holder;
  }

  /** Animace: posune element po cestě (SVG path d) za ms; vrací Promise. Respektuje prefers-reduced-motion. */
  function animateAlong(el, d, ms, opts) {
    opts = opts || {};
    var reduce = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var path = s("path", { d: d });
    var tmp = s("svg", { width: 0, height: 0, style: "position:absolute;visibility:hidden" }, path);
    document.body.appendChild(tmp);
    var len = path.getTotalLength();
    var startScale = opts.scale || 1;
    return new Promise(function (resolve) {
      var t0 = null;
      function frame(t) {
        if (t0 == null) t0 = t;
        var k = reduce ? 1 : Math.min(1, (t - t0) / ms);
        var e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        var p = path.getPointAtLength(e * len), q = path.getPointAtLength(Math.min(len, e * len + 1));
        var ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90;
        if (e * len + 1 > len) { var p0 = path.getPointAtLength(Math.max(0, len - 1)); ang = Math.atan2(p.y - p0.y, p.x - p0.x) * 180 / Math.PI + 90; }
        el.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + ang + ")" + (startScale !== 1 ? " scale(" + startScale + ")" : ""));
        if (k < 1) root.requestAnimationFrame(frame); else { tmp.remove(); resolve(); }
      }
      root.requestAnimationFrame(frame);
    });
  }

  root.Gfx = {
    COLORS: COLORS, shade: shade, g: g, svg: svg,
    car: car, truck: truck, bus: bus, tram: tram, bike: bike, moto: moto, pedestrian: pedestrian,
    route: route, crossroad: crossroad, postSign: postSign, beacon: beacon, animateAlong: animateAlong
  };
})(typeof window !== "undefined" ? window : globalThis);
