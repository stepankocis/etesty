/* learn/signs-lib.js – vlastní kreslení svislých dopravních značek (agent signs).
 * Tvary a barvy podle vyhlášky 294/2015 Sb., piktogramy nakreslené ručně v SVG.
 * Při načtení nesahá na DOM – prvky vznikají až uvnitř draw funkcí (Learn.s).
 * Žádná id / defs / clipPath / gradienty: stejná značka se kreslí na stránce mnohokrát.
 *
 * API (window.SignLib):
 *   SignLib.render(code, name, frame, art, size, opts)  -> <svg role="img">
 *   SignLib.P.*            piktogramy (vracejí <g> v rámečku 0..100)
 *   SignLib.FRAMES         rámečky: tri, invtri, diamond, oct, ring, ringblue, end, blue, blueend, sq, portrait, plate, wide
 *   SignLib.shapeOf(frame) -> "triangle" | "circle" | "square" | "rect" | "diamond" | "octagon" | "inverted"
 *   SignLib.stack(codes, size) -> <div> se značkou a dodatkovými tabulkami pod sebou
 *   SignLib.fmt("B28") -> "B 28"
 */
(function (root) {
  "use strict";

  var C = {
    red: "#d3221c", redDark: "#9e1914", blue: "#1b4f9c", blueDark: "#123a75",
    yellow: "#f7c21b", black: "#1d1d1b", white: "#ffffff", green: "#15804a",
    orange: "#f08a1c", grey: "#9b9b9b", brown: "#8a5a2b", rim: "#3a3a3a"
  };
  var FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'DejaVu Sans', Arial, sans-serif";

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
  function text(x, y, str, size, fill, extra) {
    var a = { x: x, y: y, "text-anchor": "middle", "font-family": FONT, "font-size": size, "font-weight": 700, fill: fill || C.black, text: String(str) };
    if (extra) for (var k in extra) a[k] = extra[k];
    return s("text", a);
  }
  /** Hrot šipky: vrchol (x,y), směr ve stupních (0 = nahoru, 90 = vpravo). */
  function head(x, y, deg, color, len, half) {
    len = len || 16; half = half || 12;
    return s("polygon", {
      points: "0,0 " + (-half) + "," + len + " " + half + "," + len,
      fill: color || C.black, transform: "translate(" + x + " " + y + ") rotate(" + deg + ")"
    });
  }
  /** Šipka: dráha d (tah), hrot na konci. */
  function arrow(d, tipX, tipY, deg, color, w, len, half) {
    return g(null, line(d, color, w || 9, { "stroke-linecap": "butt" }), head(tipX, tipY, deg, color, len, half));
  }
  function mirror(el) { return g({ transform: "translate(100 0) scale(-1 1)" }, el); }
  function place(el, x, y, sc) { return g({ transform: "translate(" + x + " " + y + ") scale(" + sc + ") translate(-50 -50)" }, el); }

  /* ======================= PIKTOGRAMY (rámeček 0..100) ======================= */
  var P = {};

  /* ---- lidé ---- */
  function person(x, y, sc, c, pose) { // chodec do kroku; x,y = střed těla
    c = c || C.black;
    var parts = [circ(0, -32, 7.5, c)];
    if (pose === "stand") {
      parts.push(line("M0 -21 L0 6", c, 10), line("M0 6 L-5 32 M0 6 L5 32", c, 8), line("M0 -18 L-10 0 M0 -18 L10 0", c, 6.5));
    } else {
      parts.push(line("M1 -21 L-1 5", c, 10), line("M-1 5 L-12 31 M-1 5 L10 18 L12 31", c, 8), line("M1 -17 L-11 -1 M1 -17 L12 -4", c, 6.5));
    }
    return g({ transform: "translate(" + x + " " + y + ") scale(" + (sc || 1) + ")" }, parts);
  }
  P.pedestrian = function (o) { return person(50, 52, 1.15, o && o.c); };
  P.pedStand = function (o) { return person(50, 52, 1.15, o && o.c, "stand"); };
  P.children = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, person(36, 54, 1.0, c), person(64, 62, 0.75, c), line("M47 50 L56 54", c, 5));
  };
  P.crossing = function (o) { // chodec na přechodu (A11)
    var c = (o && o.c) || C.black;
    var stripes = [];
    for (var i = 0; i < 5; i++) stripes.push(rect(8 + i * 18, 82, 12, 8, 1, c));
    return g(null, stripes, person(50, 44, 1.0, c));
  };
  P.worker = function (o) { // práce na silnici (A15)
    var c = (o && o.c) || C.black;
    return g(null,
      path("M58 88 Q72 62 92 88 Z", c),
      circ(38, 22, 8, c),
      line("M40 33 L50 56", c, 11),
      line("M50 56 L40 72 L38 88 M50 56 L62 70 L64 88", c, 8),
      line("M42 38 L62 46 L72 60", c, 6),
      line("M60 36 L80 78", c, 4),
      path("M74 74 L88 80 L82 90 L72 84 Z", c));
  };
  P.riderHorse = function (o) { // jezdec na koni
    var c = (o && o.c) || C.black;
    return g(null, horse(c), circ(46, 14, 6.5, c), line("M46 22 L44 40 L52 48", c, 8), line("M46 28 L60 34", c, 5));
  };
  function horse(c) {
    return g(null,
      path("M22 50 Q20 40 30 38 L62 38 Q70 30 72 22 L80 18 L86 26 L82 30 L78 30 Q78 44 70 50 L68 54 Q50 58 30 56 Z", c),
      line("M28 54 L22 84 M36 56 L38 84 M60 54 L58 84 M68 52 L74 84", c, 5.5),
      line("M22 42 Q12 46 12 62", c, 4));
  }
  P.horseCart = function (o) { // potahové vozidlo (B9)
    var c = (o && o.c) || C.black;
    return g(null,
      g({ transform: "translate(-6 6) scale(0.72)" }, horse(c)),
      rect(54, 46, 38, 12, 2, c), circ(70, 66, 10, "none", { stroke: c, "stroke-width": 4 }), circ(70, 66, 2.5, c),
      line("M50 50 L56 52", c, 4));
  };
  P.handcart = function (o) { // ruční vozík (B10)
    var c = (o && o.c) || C.black;
    return g(null,
      circ(26, 70, 10, "none", { stroke: c, "stroke-width": 4.5 }), circ(26, 70, 2.5, c),
      path("M14 54 L58 54 L60 60 L16 60 Z", c),
      line("M58 57 L72 52", c, 4),
      circ(78, 22, 7, c),
      line("M78 31 L74 54 L66 84 M74 54 L84 84", c, 8),
      line("M77 36 L70 50", c, 6));
  };
  P.scooterPerson = function (o) { // osobní přepravník
    var c = (o && o.c) || C.black;
    return g(null, circ(50, 16, 7, c), line("M50 25 L50 58", c, 10), line("M50 30 L62 40", c, 6),
      line("M44 58 L44 80 M56 58 L56 80", c, 7), rect(30, 80, 40, 6, 3, c), circ(34, 90, 4, c), circ(66, 90, 4, c));
  };

  /* ---- vozidla ---- */
  P.carFront = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null,
      path("M18 72 L18 54 L26 38 Q29 31 37 31 L63 31 Q71 31 74 38 L82 54 L82 72 Z", c),
      rect(20, 70, 13, 11, 2, c), rect(67, 70, 13, 11, 2, c),
      path("M30 50 L35 38 Q36 36 39 36 L61 36 Q64 36 65 38 L70 50 Z", bg),
      circ(29, 60, 4.5, bg), circ(71, 60, 4.5, bg), rect(40, 58, 20, 5, 2, bg));
  };
  P.carSide = function (o) { // míří vpravo
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null,
      path("M8 64 L8 54 Q8 48 14 47 L28 45 L40 33 Q42 31 46 31 L66 31 Q70 31 72 34 L80 45 L88 47 Q93 48 93 54 L93 64 Z", c),
      path("M32 45 L42 35 L54 35 L54 45 Z M58 45 L58 35 L68 35 L76 45 Z", bg),
      circ(27, 65, 10, c), circ(27, 65, 4, bg), circ(74, 65, 10, c), circ(74, 65, 4, bg));
  };
  P.truckSide = function (o) { // kabina vlevo
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null,
      path("M6 68 L6 46 Q6 38 14 36 L30 36 L30 68 Z", c),
      path("M10 48 L13 41 L25 41 L25 48 Z", bg),
      rect(33, 22, 61, 40, 2, c), rect(6, 62, 88, 7, 0, c),
      circ(19, 70, 8.5, c), circ(19, 70, 3.2, bg), circ(68, 70, 8.5, c), circ(68, 70, 3.2, bg), circ(84, 70, 8.5, c), circ(84, 70, 3.2, bg));
  };
  P.busSide = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    var win = [];
    for (var i = 0; i < 6; i++) win.push(rect(14 + i * 12.5, 34, 9, 12, 1.5, bg));
    return g(null, rect(6, 28, 88, 38, 6, c), win, rect(6, 54, 88, 2.5, 0, bg),
      circ(24, 68, 8.5, c), circ(24, 68, 3.2, bg), circ(76, 68, 8.5, c), circ(76, 68, 3.2, bg));
  };
  P.moto = function (o) { // motocykl s jezdcem, míří vpravo
    var c = (o && o.c) || C.black;
    return g(null,
      circ(24, 70, 11, "none", { stroke: c, "stroke-width": 5 }), circ(78, 70, 11, "none", { stroke: c, "stroke-width": 5 }),
      path("M24 70 L40 52 L64 50 L78 70 L70 70 L60 58 L44 60 L30 72 Z", c),
      path("M38 50 Q44 40 58 42 L66 46 L64 52 L40 54 Z", c),
      circ(52, 18, 7, c),
      line("M50 27 L42 46 L56 50 L58 62", c, 8),
      line("M49 32 L66 40", c, 5.5),
      line("M66 40 L72 50", c, 4));
  };
  P.bike = function (o) {
    var c = (o && o.c) || C.black, w = (o && o.w) || 4.5;
    return g(null,
      circ(26, 66, 15, "none", { stroke: c, "stroke-width": w }), circ(74, 66, 15, "none", { stroke: c, "stroke-width": w }),
      line("M26 66 L40 42 L66 42 L74 66 M40 42 L50 66 L26 66 M50 66 L66 42 M36 36 L46 36 M66 42 L62 32 L70 30", c, w));
  };
  P.cyclist = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, g({ transform: "translate(0 10)" }, P.bike({ c: c, w: 4 })),
      circ(58, 16, 7, c), line("M56 25 L46 46 L56 56 L52 70", c, 7.5), line("M55 30 L70 42", c, 5));
  };
  P.tractor = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null,
      circ(30, 64, 18, c), circ(30, 64, 7, bg), circ(78, 72, 10, c), circ(78, 72, 4, bg),
      path("M18 44 L22 22 L48 22 L50 46 L88 50 L90 64 L48 64 Z", c),
      path("M26 26 L28 42 L44 42 L44 26 Z", bg),
      rect(70, 30, 5, 20, 1, c));
  };
  P.tram = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    var win = [];
    for (var i = 0; i < 4; i++) win.push(rect(16 + i * 18, 42, 12, 11, 1.5, bg));
    return g(null, line("M40 34 L54 18 L38 12 M54 18 L66 18", c, 3), rect(6, 34, 88, 36, 5, c), win,
      rect(6, 74, 88, 3, 0, c), circ(24, 72, 5, c), circ(76, 72, 5, c));
  };
  P.loco = function (o) { // parní lokomotiva (A30)
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null,
      rect(12, 42, 48, 24, 4, c), rect(18, 26, 9, 18, 1, c), path("M14 24 L31 24 L29 30 L16 30 Z", c),
      rect(56, 28, 30, 38, 2, c), rect(62, 34, 16, 12, 1.5, bg),
      rect(8, 66, 82, 5, 0, c),
      circ(22, 76, 8, c), circ(42, 76, 8, c), circ(72, 76, 8, c),
      path("M22 18 Q30 8 40 14 Q46 6 54 12", "none", { stroke: c, "stroke-width": 3.5 }));
  };
  P.trailer = function (o) { // přívěs (B33)
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null, rect(26, 34, 52, 26, 2, c), line("M26 56 L8 60", c, 4), rect(26, 60, 52, 4, 0, c), circ(52, 68, 8, c), circ(52, 68, 3, bg));
  };
  P.plane = function (o) {
    var c = (o && o.c) || C.black;
    return g({ transform: "rotate(-20 50 50)" }, path(
      "M10 50 Q10 45 18 45 L44 45 L32 16 L42 16 L62 45 L80 45 Q92 45 92 50 Q92 55 80 55 L62 55 L42 84 L32 84 L44 55 L18 55 Q10 55 10 50 Z M14 45 L8 34 L14 34 L22 45 Z", c));
  };
  P.camper = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null, path("M8 66 L8 30 Q8 24 14 24 L66 24 Q72 24 74 30 L76 40 L88 44 Q94 46 94 52 L94 66 Z", c),
      rect(16, 32, 14, 10, 1.5, bg), rect(36, 32, 14, 10, 1.5, bg), path("M76 44 L86 46 L86 52 L76 52 Z", bg),
      circ(26, 68, 8, c), circ(26, 68, 3, bg), circ(76, 68, 8, c), circ(76, 68, 3, bg));
  };

  /* ---- zvířata ---- */
  P.cow = function (o) {
    var c = (o && o.c) || C.black;
    return g(null,
      path("M24 38 L76 36 Q86 36 86 46 L86 60 Q86 64 80 64 L28 64 Q22 64 22 58 Z", c),
      path("M24 40 L10 40 Q4 42 6 50 L10 56 L22 56 Z", c),
      line("M12 38 L8 30 M20 38 L22 30", c, 3),
      line("M30 62 L30 84 M40 62 L40 84 M70 62 L70 84 M80 62 L80 84", c, 6),
      line("M86 42 Q94 48 92 64", c, 3),
      path("M60 64 Q64 72 68 64 Z", c));
  };
  P.deer = function (o) {
    var c = (o && o.c) || C.black;
    return g(null,
      path("M30 48 Q34 38 50 40 L66 40 Q72 34 72 26 L76 20 L84 24 L82 32 L78 34 Q78 46 70 52 Q58 58 40 58 Q30 58 30 48 Z", c),
      line("M74 22 L70 8 M71 14 L64 10 M72 18 L80 6 M77 12 L86 10", c, 3),
      line("M38 56 L22 76 L10 72 M44 56 L36 82 M64 52 L80 68 L90 62 M66 52 L76 82", c, 5.5),
      line("M32 46 L22 40", c, 4));
  };

  /* ---- příroda a povrch ---- */
  P.snow = function (o) {
    var c = (o && o.c) || C.black, w = (o && o.w) || 5, parts = [];
    for (var i = 0; i < 6; i++) {
      var a = i * 60;
      parts.push(g({ transform: "rotate(" + a + " 50 50)" }, line("M50 50 L50 14 M50 26 L40 18 M50 26 L60 18 M50 38 L42 32 M50 38 L58 32", c, w)));
    }
    return g(null, parts);
  };
  P.rocks = function (o) { // padající kamení (A18)
    var c = (o && o.c) || C.black;
    return g(null,
      path("M44 88 L92 88 L92 14 Q84 20 80 34 Q72 56 44 88 Z", c),
      path("M30 34 L40 30 L44 38 L36 44 Z M48 18 L56 16 L58 24 L50 26 Z M22 56 L32 52 L36 62 L26 66 Z M50 46 L58 44 L60 52 L52 54 Z M34 74 L42 72 L44 80 L36 82 Z", c));
  };
  P.gravel = function (o) { // odlétávající štěrk (A17)
    var c = (o && o.c) || C.black;
    return g(null, g({ transform: "translate(-6 4) scale(0.7)" }, mirror(P.carSide({ c: c }))),
      path("M66 52 L72 50 L74 56 L68 58 Z M78 44 L84 42 L86 48 L80 50 Z M80 60 L86 58 L88 64 L82 66 Z M90 50 L95 49 L96 54 L91 55 Z M70 64 L75 63 L76 68 L71 69 Z", c),
      rect(4, 76, 92, 4, 1, c));
  };
  P.skid = function (o) { // nebezpečí smyku (A8)
    var c = (o && o.c) || C.black;
    return g(null,
      g({ transform: "rotate(-16 50 34) translate(16 6) scale(0.68)" }, P.carFront({ c: c })),
      line("M34 58 Q26 66 34 74 Q42 82 34 92", c, 4), line("M60 56 Q52 64 60 72 Q68 80 60 90", c, 4));
  };
  P.wind = function (o) { // boční vítr – větrný rukáv
    return g(null, line("M24 12 L24 92", (o && o.c) || C.black, 5),
      path("M26 18 L84 30 L84 46 L26 56 Z", C.red),
      path("M44 22 L56 24.5 L56 51.5 L44 53 Z M68 27 L78 29 L78 47 L68 49 Z", C.white),
      path("M26 18 L84 30 L84 46 L26 56 Z", "none", { stroke: (o && o.c) || C.black, "stroke-width": 2 }));
  };
  P.fog = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, g({ transform: "translate(0 18) scale(0.62)" }, mirror(P.carSide({ c: c }))),
      line("M40 30 L94 30 M46 42 L94 42 M54 54 L94 54 M60 66 L94 66", c, 5));
  };
  P.ice = P.snow;
  P.water = function (o) {
    var c = (o && o.c) || C.black;
    return line("M6 80 Q14 74 22 80 T38 80 T54 80 T70 80 T86 80 T100 80", c, 4);
  };
  P.bumps = function (o) { // nerovnost vozovky (A7a) – dva hrboly
    return path("M6 74 L18 74 Q30 50 42 74 L58 74 Q70 50 82 74 L94 74 L94 82 L6 82 Z", (o && o.c) || C.black);
  };
  P.hump = function (o) { // zpomalovací práh (A7b, IP2) – jeden práh
    return path("M6 74 L32 74 Q50 50 68 74 L94 74 L94 82 L6 82 Z", (o && o.c) || C.black);
  };
  P.slope = function (o) { // A5a klesání (down) / A5b stoupání (up)
    var c = (o && o.c) || C.black, up = o && o.up;
    var tri = up ? "M8 84 L92 84 L92 34 Z" : "M8 84 L92 84 L8 34 Z";
    return g(null, path(tri, c), text(up ? 44 : 56, up ? 48 : 50, (o && o.pct || 12) + "%", 20, c,
      { transform: "rotate(" + (up ? -31 : 31) + " " + (up ? 44 : 56) + " " + (up ? 48 : 50) + ")" }));
  };
  P.narrowBoth = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, line("M26 92 L26 64 L40 44 L40 8", c, 9, { "stroke-linecap": "butt" }), line("M74 92 L74 64 L60 44 L60 8", c, 9, { "stroke-linecap": "butt" }));
  };
  P.narrowRight = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, line("M32 92 L32 8", c, 9, { "stroke-linecap": "butt" }), line("M74 92 L74 64 L56 44 L56 8", c, 9, { "stroke-linecap": "butt" }));
  };
  P.tunnel = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, path("M6 86 L6 50 Q6 14 50 14 Q94 14 94 50 L94 86 L76 86 L76 54 Q76 32 50 32 Q24 32 24 54 L24 86 Z", c));
  };
  P.verge = function (o) { // nebezpečná krajnice (A28)
    var c = (o && o.c) || C.black;
    return g(null, rect(4, 70, 46, 6, 0, c), path("M50 70 L60 82 L96 82 L96 88 L56 88 L46 76 Z", c),
      g({ transform: "rotate(24 50 50) translate(6 -8) scale(0.66)" }, P.carSide({ c: c })));
  };
  P.accident = function (o) { // nehoda (A27)
    var c = (o && o.c) || C.black;
    return g(null, rect(6, 82, 88, 5, 0, c),
      g({ transform: "rotate(-28 50 60) translate(10 12) scale(0.7)" }, P.carSide({ c: c })),
      line("M16 36 L24 44 M10 52 L20 54 M24 24 L28 34", c, 4));
  };
  P.quay = function (o) { // nábřeží (A34)
    var c = (o && o.c) || C.black;
    return g(null, path("M4 54 L40 54 L40 92 L4 92 Z", c),
      g({ transform: "rotate(30 50 50) translate(18 -14) scale(0.6)" }, P.carSide({ c: c })),
      line("M44 80 Q52 74 60 80 T76 80 T92 80", c, 4), line("M44 90 Q52 84 60 90 T76 90 T92 90", c, 4));
  };
  P.bridge = function (o) { // pohyblivý most (A33)
    var c = (o && o.c) || C.black;
    return g(null, rect(4, 58, 34, 8, 0, c), path("M38 58 L76 30 L80 36 L42 64 Z", c), rect(62, 58, 34, 8, 0, c),
      line("M4 80 Q12 74 20 80 T36 80 T52 80 T68 80 T84 80 T98 80", c, 4));
  };
  P.signals = function () { // světelné signály (A10)
    return g(null, rect(34, 8, 32, 84, 10, C.black), circ(50, 24, 9, "#e3261d"), circ(50, 50, 9, "#f7c21b"), circ(50, 76, 9, "#1ea04a"));
  };
  P.excl = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, path("M42 10 L58 10 L54 66 L46 66 Z", c), circ(50, 82, 8, c));
  };
  P.queue = function (o) { // kolona (A23)
    var c = (o && o.c) || C.black;
    return g(null, place(P.carFront({ c: c }), 64, 38, 0.62), place(P.carFront({ c: c }), 38, 62, 0.72));
  };
  P.xcross = function (o) { // křižovatka (A3) – ×
    var c = (o && o.c) || C.black;
    return line("M24 24 L76 76 M76 24 L24 76", c, 13, { "stroke-linecap": "butt" });
  };
  P.sideRoad = function (o) { // P1 – hlavní silnice svisle, vedlejší napříč (o.side: "both"|"left"|"right")
    var c = (o && o.c) || C.black, side = (o && o.side) || "both";
    var h = side === "left" ? "M12 52 L50 52" : side === "right" ? "M50 52 L88 52" : "M12 52 L88 52";
    return g(null, line("M50 6 L50 94", c, 22, { "stroke-linecap": "butt" }), line(h, c, 10, { "stroke-linecap": "butt" }));
  };
  P.roundabout = function (o) { // tři šipky do kruhu, proti směru hodinových ručiček
    var c = (o && o.c) || C.black, w = (o && o.w) || 8, r = 27, parts = [];
    function pt(th) { var a = th * Math.PI / 180; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; }
    for (var i = 0; i < 3; i++) {
      var ts = 60 + i * 120, te = ts - 72, p0 = pt(ts), p1 = pt(te);
      var a = te * Math.PI / 180, dx = -Math.cos(a), dy = -Math.sin(a);
      var deg = Math.atan2(dx, -dy) * 180 / Math.PI;
      parts.push(line("M" + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + " A" + r + " " + r + " 0 0 0 " + p1[0].toFixed(1) + " " + p1[1].toFixed(1), c, w, { "stroke-linecap": "butt" }),
        head(p1[0] + dx * 15, p1[1] + dy * 15, deg, c, 15, w * 1.45));
    }
    return g(null, parts);
  };
  P.twoWay = function (o) { // ↓↑ provoz v obou směrech
    var c = (o && o.c) || C.black;
    return g(null, arrow("M36 12 L36 70", 36, 88, 180, c, 9), arrow("M64 88 L64 30", 64, 12, 0, c, 9));
  };
  P.fence = function (o) { // železniční přejezd se závorami (A29)
    var c = (o && o.c) || C.black, parts = [];
    for (var i = 0; i < 5; i++) parts.push(path("M" + (16 + i * 16) + " 86 L" + (16 + i * 16) + " 30 L" + (22 + i * 16) + " 22 L" + (28 + i * 16) + " 30 L" + (28 + i * 16) + " 86 Z", c));
    return g(null, parts, rect(8, 42, 84, 6, 0, c), rect(8, 68, 84, 6, 0, c));
  };
  P.horn = function (o) {
    var c = (o && o.c) || C.black;
    return g(null, path("M8 32 Q22 46 22 50 Q22 54 8 68 Z", c), rect(20, 46, 52, 8, 3, c), path("M70 40 L92 36 L92 64 L70 60 Z", c),
      line("M30 46 Q44 30 58 46", c, 4));
  };
  P.dangerGoods = function () { // B18 – oranžová tabule nad nápravou
    return g(null, rect(24, 22, 52, 34, 3, C.orange, { stroke: C.black, "stroke-width": 3 }), rect(30, 62, 40, 6, 1, C.black),
      rect(18, 58, 10, 22, 3, C.black), rect(72, 58, 10, 22, 3, C.black));
  };
  P.waterGoods = function () { // B19 – vozidlo s kapalinou ohrožující vodu
    return g(null, P.truckSide({}), path("M60 76 Q56 84 60 88 Q64 84 60 76 Z M72 80 Q68 88 72 92 Q76 88 72 80 Z", C.black),
      path("M40 28 Q34 40 40 46 Q46 40 40 28 Z", C.white));
  };
  P.chains = function (o) { // sněhové řetězy (C5a) – pneumatika zepředu
    var c = (o && o.c) || C.white, bg = (o && o.bg) || C.blue, parts = [];
    parts.push(rect(32, 10, 36, 80, 16, c));
    for (var i = 0; i < 6; i++) {
      var y = 16 + i * 12;
      parts.push(line("M36 " + y + " L64 " + (y + 10) + " M64 " + y + " L36 " + (y + 10), bg, 3));
    }
    return g(null, parts);
  };
  P.lamp = function (o) { // rozsviť světla (C13a)
    var c = (o && o.c) || C.white;
    return g(null, path("M30 30 Q14 30 14 50 Q14 70 30 70 Q42 70 42 50 Q42 30 30 30 Z", c),
      line("M52 34 L86 28 M52 46 L86 42 M52 58 L86 56 M52 70 L86 70", c, 6));
  };
  P.wheelchair = function (o) {
    var c = (o && o.c) || C.white;
    return g(null, circ(46, 16, 7, c), line("M46 26 L46 52 L66 52 L72 74", c, 8), line("M46 36 L62 36", c, 6),
      path("M34 44 A22 22 0 1 0 64 70", "none", { stroke: c, "stroke-width": 6 }));
  };
  P.parkDisc = function (o) { // parkovací kotouč
    var c = (o && o.c) || C.white, bg = (o && o.bg) || C.blue;
    return g(null, rect(14, 14, 72, 72, 8, c), circ(50, 50, 26, bg), circ(50, 50, 18, c), line("M50 50 L50 36 M50 50 L60 56", bg, 5));
  };
  P.parkMeter = function (o) {
    var c = (o && o.c) || C.white, bg = (o && o.bg) || C.blue;
    return g(null, rect(30, 8, 40, 60, 8, c), rect(38, 18, 24, 14, 2, bg), rect(46, 40, 8, 14, 2, bg), rect(44, 68, 12, 24, 0, c));
  };
  P.hospital = function (o) { return text(50, 70, "H", 64, (o && o.c) || C.white); };
  P.cross = function (o) { var c = (o && o.c) || C.red; return path("M38 14 L62 14 L62 38 L86 38 L86 62 L62 62 L62 86 L38 86 L38 62 L14 62 L14 38 L38 38 Z", c); };
  P.fuel = function (o) {
    var c = (o && o.c) || C.black, bg = (o && o.bg) || C.white;
    return g(null, rect(24, 14, 36, 74, 4, c), rect(30, 22, 24, 18, 2, bg), rect(18, 84, 48, 6, 1, c),
      line("M60 30 L72 38 L72 70 Q72 76 78 76 Q84 76 84 70 L84 40 L76 30", c, 5));
  };
  P.police = function (o) { return text(50, 60, "POLICIE", 20, (o && o.c) || C.black); };
  P.house = function (o) {
    var c = (o && o.c) || C.white;
    return path("M50 8 L92 42 L84 42 L84 92 L16 92 L16 42 L8 42 Z", c);
  };

  /* ---- šipky a čáry ---- */
  P.curve = function (o) { // zatáčka vpravo (A1a); zrcadlit pro vlevo
    var c = (o && o.c) || C.black;
    return g(null, line("M40 92 L40 54 Q40 30 64 24", c, 12, { "stroke-linecap": "butt" }), head(76, 21, 75, c, 16, 10));
  };
  P.curve2 = function (o) { // dvojitá zatáčka, první vpravo (A2a)
    var c = (o && o.c) || C.black;
    return g(null, line("M40 94 L40 76 Q40 64 52 62 Q60 60 60 50 L60 40 Q60 28 48 22", c, 11, { "stroke-linecap": "butt" }), head(38, 18, 300, c, 14, 9));
  };
  P.arrowUp = function (o) {
    var c = (o && o.c) || C.white, w = (o && o.w) || 16;
    return arrow("M50 92 L50 34", 50, 8, 0, c, w, 28, 22);
  };
  P.arrowRightTurn = function (o) { // ↱ jízda vpravo (C2b, B24a)
    var c = (o && o.c) || C.white, w = (o && o.w) || 15;
    return arrow("M38 92 L38 56 Q38 40 54 40 L66 40", 88, 40, 90, c, w, 24, 20);
  };
  P.arrowStraightRight = function (o) { // ↑↱ přímo a vpravo (C2d)
    var c = (o && o.c) || C.white;
    return g(null, arrow("M42 92 L42 34", 42, 10, 0, c, 13, 24, 18), arrow("M42 72 Q42 54 60 54 L68 54", 90, 54, 90, c, 13, 22, 17));
  };
  P.arrowLeftRight = function (o) { // ↰↱ vpravo a vlevo (C2f)
    var c = (o && o.c) || C.white;
    return g(null, line("M50 92 L50 60", c, 13, { "stroke-linecap": "butt" }),
      arrow("M50 66 Q50 48 66 48 L70 48", 92, 48, 90, c, 13, 22, 17), arrow("M50 66 Q50 48 34 48 L30 48", 8, 48, 270, c, 13, 22, 17));
  };
  P.arrowHere = function (o) { // C3a – „zde vpravo“: šipka zalomená doprava dolů
    var c = (o && o.c) || C.white;
    return arrow("M14 40 L54 40 Q66 40 66 52 L66 62", 66, 88, 180, c, 14, 26, 20);
  };
  P.arrowDiag = function (o) { // C4a – objíždění vpravo: šipka šikmo dolů vpravo
    var c = (o && o.c) || C.white;
    return arrow("M24 24 L62 62", 78, 78, 135, c, 15, 26, 21);
  };
  P.arrowsBothDiag = function (o) { // C4c
    var c = (o && o.c) || C.white;
    return g(null, arrow("M50 22 L50 40 L32 58", 20, 70, 225, c, 12, 22, 17), arrow("M50 40 L68 58", 80, 70, 135, c, 12, 22, 17));
  };
  P.uturn = function (o) { // B25 otáčení
    var c = (o && o.c) || C.black;
    return arrow("M62 84 L62 46 Q62 26 46 26 Q32 26 32 44 L32 56", 32, 80, 180, c, 10, 20, 15);
  };
  P.roundArrow = function (o) { // IP1 okruh – kruhová šipka
    var c = (o && o.c) || C.white;
    return g(null, path("M50 18 A32 32 0 1 1 22 34", "none", { stroke: c, "stroke-width": 9 }), head(30, 22, 220, c, 18, 14));
  };
  P.priorityArrows = function (o) { // P7 / P8 – šipky: o.mine = barva vlastní (nahoru), o.other = protisměr (dolů)
    return g(null, arrow("M36 12 L36 66", 36, 90, 180, o.other, 11, 22, 16), arrow("M64 88 L64 34", 64, 10, 0, o.mine, 11, 22, 16));
  };
  P.oneWayH = function (o) { // vodorovná šipka →
    var c = (o && o.c) || C.white;
    return arrow("M10 50 L66 50", 92, 50, 90, c, 13, 24, 18);
  };
  P.deadEnd = function () { // IP10a – bílá svislá, červený příčný pruh
    return g(null, rect(40, 34, 20, 58, 0, C.white), rect(18, 16, 64, 18, 0, C.red));
  };
  P.lanes = function (o) { // C12a / IP – dva pruhy
    var c = (o && o.c) || C.white;
    return g(null, arrow("M32 92 L32 36", 32, 12, 0, c, 10, 20, 15), arrow("M68 92 L68 36", 68, 12, 0, c, 10, 20, 15), line("M50 16 L50 92", c, 3, { "stroke-dasharray": "8 7" }));
  };

  /* ---- čísla a rozměry ---- */
  P.num = function (o) {
    var str = String(o.n), c = o.c || C.black;
    var fs = o.fs || (str.length >= 3 ? 40 : 52);
    return text(50, 50 + fs * 0.36, str, fs, c, { "letter-spacing": str.length >= 3 ? -2 : -1 });
  };
  P.mass = function (o) { return text(50, 64, o.t || "6t", o.fs || 38, o.c || C.black, { "letter-spacing": -1 }); };
  P.axle = function (o) {
    var c = o.c || C.black;
    return g(null, text(50, 36, o.t || "2t", 26, c), line("M50 42 L50 54", c, 3), head(50, 60, 180, c, 7, 5),
      rect(20, 64, 60, 5, 1, c), rect(14, 56, 9, 22, 3, c), rect(77, 56, 9, 22, 3, c));
  };
  P.width = function (o) {
    var c = o.c || C.black;
    return g(null, s("polygon", { points: "8,50 20,38 20,62", fill: c }), s("polygon", { points: "92,50 80,38 80,62", fill: c }),
      text(50, 52, o.t || "2,5", 26, c), text(50, 74, "m", 18, c));
  };
  P.height = function (o) {
    var c = o.c || C.black;
    return g(null, s("polygon", { points: "50,10 38,22 62,22", fill: c }), s("polygon", { points: "50,90 38,78 62,78", fill: c }),
      text(50, 52, o.t || "3,5", 26, c), text(50, 72, "m", 18, c));
  };
  P.length = function (o) {
    var c = o.c || C.black;
    return g(null, place(P.truckSide({ c: c }), 50, 40, 0.68),
      line("M18 74 L82 74", c, 2.5), head(12, 74, 270, c, 8, 6), head(88, 74, 90, c, 8, 6),
      rect(34, 66, 32, 15, 0, C.white), text(50, 79, o.t || "10 m", 13, c));
  };
  P.distance = function (o) { // B34 – dvě vozidla a odstup
    var c = o.c || C.black;
    return g(null, place(P.truckSide({ c: c }), 26, 44, 0.42), place(P.truckSide({ c: c }), 74, 44, 0.42),
      line("M30 70 L70 70", c, 2.5), head(26, 70, 270, c, 7, 5), head(74, 70, 90, c, 7, 5), text(50, 88, o.t || "50 m", 14, c));
  };
  P.label = function (o) { // víceřádkový text
    var lines = String(o.t).split("\n"), fs = o.fs || 15, c = o.c || C.black, out = [];
    var y0 = 50 - (lines.length - 1) * fs * 0.55 + fs * 0.35;
    lines.forEach(function (l, i) { out.push(text(o.x || 50, y0 + i * fs * 1.1, l, fs, c)); });
    return g(null, out);
  };

  /* ======================= RÁMEČKY ======================= */
  var TRI = "50,11 6,89 94,89", TRI_C = [50, 63]; // incentrum
  var INV = "6,13 94,13 50,91", INV_C = [50, 39];
  function shrink(points, cx, cy, k) {
    return points.split(" ").map(function (p) {
      var xy = p.split(",").map(Number);
      return (cx + (xy[0] - cx) * k).toFixed(2) + "," + (cy + (xy[1] - cy) * k).toFixed(2);
    }).join(" ");
  }
  function slashes(n, color, w, r, dir) { // rovnoběžné čáry přes kruh (tětivy)
    var out = [], gap = 7;
    for (var i = 0; i < n; i++) {
      var d = (i - (n - 1) / 2) * gap, half = Math.sqrt(Math.max(0, r * r - d * d));
      // směr čar: "/" = (1,-1); posun kolmo (1,1)
      var ux = 0.7071, uy = -0.7071, px = 0.7071, py = 0.7071;
      if (dir === "\\") { uy = 0.7071; py = -0.7071; }
      var cx = 50 + px * d, cy = 50 + py * d;
      out.push(line("M" + (cx - ux * half).toFixed(1) + " " + (cy - uy * half).toFixed(1) + " L" + (cx + ux * half).toFixed(1) + " " + (cy + uy * half).toFixed(1), color, w, { "stroke-linecap": "butt" }));
    }
    return out;
  }

  var FRAMES = {
    /* výstražný trojúhelník */
    tri: { shape: "triangle", vb: [100, 100], bg: function () {
      return [s("polygon", { points: TRI, fill: C.red, stroke: C.red, "stroke-width": 8, "stroke-linejoin": "round" }),
        s("polygon", { points: TRI, fill: "none", stroke: C.redDark, "stroke-width": 9, "stroke-linejoin": "round", opacity: 0.35 }),
        s("polygon", { points: TRI, fill: C.red, stroke: C.red, "stroke-width": 7, "stroke-linejoin": "round" }),
        s("polygon", { points: shrink(TRI, TRI_C[0], TRI_C[1], 0.71), fill: C.white, stroke: C.white, "stroke-width": 3, "stroke-linejoin": "round" })];
    }, art: function (el) { return place(el, 50, 65, 0.43); } },
    /* obrácený trojúhelník (P4, P5) */
    invtri: { shape: "inverted", vb: [100, 100], bg: function () {
      return [s("polygon", { points: INV, fill: C.red, stroke: C.red, "stroke-width": 8, "stroke-linejoin": "round" }),
        s("polygon", { points: shrink(INV, INV_C[0], INV_C[1], 0.69), fill: C.white, stroke: C.white, "stroke-width": 3, "stroke-linejoin": "round" })];
    }, art: function (el) { return place(el, 50, 35, 0.3); } },
    /* kosočtverec (P2, P3) */
    diamond: { shape: "diamond", vb: [100, 100], bg: function () {
      return [s("polygon", { points: "50,3 97,50 50,97 3,50", fill: C.white, stroke: C.rim, "stroke-width": 1.5, "stroke-linejoin": "round" }),
        s("polygon", { points: "50,9 91,50 50,91 9,50", fill: "none", stroke: C.black, "stroke-width": 1.6 }),
        s("polygon", { points: "50,23 77,50 50,77 23,50", fill: C.yellow, stroke: C.black, "stroke-width": 1.2 })];
    }, art: function (el) { return el; } },
    /* osmiúhelník STOP */
    oct: { shape: "octagon", vb: [100, 100], bg: function () {
      var pts = [], pts2 = [];
      for (var i = 0; i < 8; i++) {
        var a = (Math.PI / 8) + i * Math.PI / 4;
        pts.push((50 + 47 * Math.cos(a)).toFixed(2) + "," + (50 + 47 * Math.sin(a)).toFixed(2));
        pts2.push((50 + 43.5 * Math.cos(a)).toFixed(2) + "," + (50 + 43.5 * Math.sin(a)).toFixed(2));
      }
      return [s("polygon", { points: pts.join(" "), fill: C.white, stroke: C.rim, "stroke-width": 1 }),
        s("polygon", { points: pts2.join(" "), fill: C.red })];
    }, art: function (el) { return el; } },
    /* zákazový kruh: bílý s červeným mezikružím */
    ring: { shape: "circle", vb: [100, 100], bg: function () {
      return [circ(50, 50, 47, C.red, { stroke: C.rim, "stroke-width": 1 }), circ(50, 50, 37, C.white)];
    }, art: function (el) { return place(el, 50, 50, 0.66); } },
    /* zákaz zastavení/stání: modrý s červeným mezikružím */
    ringblue: { shape: "circle", vb: [100, 100], bg: function () {
      return [circ(50, 50, 47, C.red, { stroke: C.rim, "stroke-width": 1 }), circ(50, 50, 37, C.blue)];
    }, art: function (el) { return el; } },
    /* konec zákazu: bílý kruh, šedý symbol, černé šikmé čáry */
    end: { shape: "circle", vb: [100, 100], bg: function () {
      return [circ(50, 50, 47, C.white, { stroke: C.black, "stroke-width": 2 })];
    }, art: function (el) { return place(el, 50, 50, 0.66); }, fg: function () { return slashes(5, C.black, 2.6, 46, "/"); } },
    /* příkazový modrý kruh */
    blue: { shape: "circle", vb: [100, 100], bg: function () {
      return [circ(50, 50, 47, C.blue, { stroke: C.white, "stroke-width": 1.5 }), circ(50, 50, 48, "none", { stroke: C.rim, "stroke-width": 0.8 })];
    }, art: function (el) { return place(el, 50, 50, 0.72); } },
    /* konec příkazu: modrý kruh s červeným pruhem */
    blueend: { shape: "circle", vb: [100, 100], bg: function () {
      return [circ(50, 50, 47, C.blue, { stroke: C.white, "stroke-width": 1.5 }), circ(50, 50, 48, "none", { stroke: C.rim, "stroke-width": 0.8 })];
    }, art: function (el) { return place(el, 50, 50, 0.72); }, fg: function () { return slashes(1, C.red, 8, 47, "/"); } },
    /* informativní čtverec (modrý; opts.color mění barvu) */
    sq: { shape: "square", vb: [100, 100], bg: function (o) {
      var col = o.color || C.blue, fg = o.border || C.white;
      return [rect(3, 3, 94, 94, 9, col, { stroke: C.rim, "stroke-width": 0.8 }), rect(7, 7, 86, 86, 6, "none", { stroke: fg, "stroke-width": 2.5 })];
    }, art: function (el, o) { return place(el, 50, 50, o.scale || 0.78); } },
    /* informativní obdélník na výšku */
    portrait: { shape: "rect", vb: [100, 100], bg: function (o) {
      var col = o.color || C.blue, fg = o.border || C.white;
      return [rect(18, 2, 64, 96, 7, col, { stroke: C.rim, "stroke-width": 0.8 }), rect(21.5, 5.5, 57, 89, 5, "none", { stroke: fg, "stroke-width": 2.2 })];
    }, art: function (el, o) { return place(el, 50, 50, o.scale || 0.6); } },
    /* dodatková tabulka (E) – bílý obdélník s černým okrajem, 100×50 */
    plate: { shape: "rect", vb: [100, 50], bg: function (o) {
      return [rect(2, 2, 96, 46, 5, o.color || C.white, { stroke: C.rim, "stroke-width": 0.8 }),
        rect(5, 5, 90, 40, 3, "none", { stroke: o.border || C.black, "stroke-width": 2.2 })];
    }, art: function (el) { return el; } },
    /* široký obdélník 100×64 (IP, IZ, IS) */
    wide: { shape: "rect", vb: [100, 66], bg: function (o) {
      var col = o.color || C.blue, fg = o.border || C.white;
      return [rect(2, 2, 96, 62, 7, col, { stroke: C.rim, "stroke-width": 0.8 }), rect(5.5, 5.5, 89, 55, 5, "none", { stroke: fg, "stroke-width": 2.2 })];
    }, art: function (el) { return el; } },
    /* bez rámečku (např. návěstní desky, výstražné kříže) */
    none: { shape: "rect", vb: [100, 100], bg: function () { return []; }, art: function (el) { return el; } }
  };

  function fmt(code) { return String(code).replace(/^([A-Z]+)(\d.*)$/, "$1 $2"); }

  /** Vykreslí značku. art = funkce vracející piktogram/obsah (volá se až tady). */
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
      if (content) root.Learn.append(svg, opts.raw ? content : F.art(content, opts));
    }
    if (F.fg) root.Learn.append(svg, F.fg(opts));
    if (opts.over) root.Learn.append(svg, opts.over()); // nad piktogramem (červené přeškrtnutí apod.)
    return svg;
  }

  /** Červené přeškrtnutí přes zákazový kruh („\“). */
  function strike() { return line("M23.5 23.5 L76.5 76.5", C.red, 8, { "stroke-linecap": "butt" }); }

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
    C: C, FONT: FONT, P: P, FRAMES: FRAMES,
    g: g, path: path, line: line, circ: circ, rect: rect, text: text, head: head, arrow: arrow, mirror: mirror, place: place,
    slashes: slashes, strike: strike, render: render, stack: stack, fmt: fmt, shapeOf: shapeOf
  };
})(typeof window !== "undefined" ? window : globalThis);
