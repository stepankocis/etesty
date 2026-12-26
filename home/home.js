/* home/home.js – úvodní stránka: jízda autoškoly obcí Nanečisto řízená posouváním stránky.
 *
 * Posouvání zůstává nativní. Obraz je „sticky“ za textem a stav scény se počítá jen z toho, kde ve které kapitole jste:
 *   T = pořadí kapitoly + podíl jejího odscrollování (0,0 = začátek první, 5,99 = konec poslední).
 * Bez WebGL nebo při omezeném pohybu stránka funguje taky: jeden klidný obrázek na kapitolu, texty beze změny.
 *
 * Volá app.js:  HomePage.render(app, ctx) → { destroy }.   ctx: { h, all, logic, go, startExam, openLearn, openTopic, startNode, footerNote } */
(function (root) {
  "use strict";

  var CROSS = 240, HAZARD = 306, BALL_Y = 345, L_OFF_Y = 408, LANE = 1.75;
  var QUESTION = "RP2205013"; // „Tato dopravní značka:“ – A 3 Křižovatka; hned za ní křižovatka opravdu je
  var MU_WET = 0.5, REACT = 1; // stejný model jako ukázka „Brzdná dráha“ v Učení: μ na mokru 0,5, reakce 1 s

  var WHITE = [.70, .72, .75], YELLOW = [1.5, .86, .05], BLUE = [.04, .20, .80], RED = [.55, .035, .03];

  /* ---------- drobná matematika ---------- */
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(k) { k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); }
  function ramp(x, a, b) { return clamp((x - a) / (b - a), 0, 1); }
  /** Monotónní kubická interpolace: auto nikdy necukne ani nepřejede klíčový bod. */
  function pchip(K, x) {
    var n = K.length;
    if (x <= K[0][0]) return K[0][1];
    if (x >= K[n - 1][0]) return K[n - 1][1];
    var i = 0; while (x > K[i + 1][0]) i++;
    function slope(j) { return (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); }
    function tan(j) {
      if (j === 0 || j === n - 1) return 0;
      var a = slope(j - 1), b = slope(j);
      return a * b <= 0 ? 0 : 2 * a * b / (a + b);
    }
    var hh = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / hh, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * hh * tan(i) + (-2 * t3 + 3 * t2) * K[i + 1][1] + (t3 - t2) * hh * tan(i + 1);
  }

  /* ---------- zastavení ---------- */
  function stopping(kmh) {
    var v = kmh / 3.6, a = MU_WET * 9.81, tb = v / a;
    return { v: v, a: a, tb: tb, react: v * REACT, brake: v * v / (2 * a) };
  }
  function brakeTravel(s, u) { // u 0–1 = podíl času od spatření překážky do zastavení
    var t = u * (REACT + s.tb);
    if (t <= REACT) return s.v * t;
    t -= REACT; return s.react + s.v * t - s.a * t * t / 2;
  }
  var BRAKE_FROM = 4.26, BRAKE_TO = 4.80;

  /* ---------- kamera ----------
   * t = cíl [x, y, z]; rel: y se počítá od auta. p = úpravy pro displej na výšku. Význam ostatních viz setCamera ve scene.js. */
  var CAM = [
    { T: 0.00, az: -150, el: 4.2, w: 6.4, h: 3.5, t: [LANE, .1, .80], rel: 1, sx: .40, sy: -.20, p: { w: 5.0, sx: .02, sy: -.42 } },
    { T: 0.16, az: -146, el: 4.4, w: 6.4, h: 3.5, t: [LANE, .1, .80], rel: 1, sx: .40, sy: -.20, p: { w: 5.0, sx: .02, sy: -.42 } },
    { T: 0.58, az: -78, el: 5, w: 7.0, h: 3.6, t: [LANE, .3, .80], rel: 1, sx: .10, sy: -.12, p: { w: 5.4, sx: 0, sy: -.30 } },
    { T: 0.98, az: -17, el: 8, w: 9.5, h: 5.0, t: [2.1, 4.5, 1.0], rel: 1, sx: .25, sy: -.18, p: { w: 6.6, sx: 0, sy: -.25 } },
    { T: 1.22, az: -3, el: 16, w: 17.5, h: 9.6, t: [.2, 5.2, .4], rel: 1, sx: .27, sy: -.22, p: { w: 10.5, sx: 0, sy: -.34, el: 19 } },
    { T: 1.92, az: 2, el: 13, w: 17.5, h: 9.6, t: [.2, 5.2, .4], rel: 1, sx: .27, sy: -.22, p: { w: 10.5, sx: 0, sy: -.34, el: 16 } },
    { T: 2.18, az: -15, el: 3.6, w: 7.6, h: 4.2, t: [3.4, 9, 1.55], rel: 1, sx: .32, sy: -.05, p: { t: [3.4, 20, 1.55], el: 7, w: 5.6, sx: 0, sy: .34 } },
    { T: 2.46, az: -13, el: 3.4, w: 7.6, h: 4.2, t: [3.4, 10, 1.55], rel: 1, sx: .32, sy: -.05, p: { t: [3.6, 24, 1.55], w: 5.2, sx: 0, sy: .40 } },
    { T: 2.74, az: -12, el: 1.5, w: 4.3, h: 2.6, t: [5.0, 196, 1.86], sx: .44, sy: -.04, p: { w: 2.5, h: 2.5, sx: 0, sy: .56 } },
    { T: 3.00, az: -10, el: 1.5, w: 4.1, h: 2.5, t: [5.0, 196, 1.86], sx: .44, sy: -.04, p: { w: 2.5, h: 2.5, sx: 0, sy: .56 } },
    { T: 3.32, az: 0, el: 87, w: 34, h: 31, t: [0, CROSS, 0], sx: .32, sy: -.02, p: { w: 29, h: 30, sx: -.06, sy: -.36 } },
    { T: 3.90, az: 0, el: 87, w: 34, h: 31, t: [0, CROSS, 0], sx: .32, sy: -.02, p: { w: 29, h: 30, sx: -.06, sy: -.36 } },
    { T: 4.20, az: -27, el: 19, w: 30, h: 15, t: [0, 322, 0], sx: .24, sy: -.16, p: { az: -9, el: 24, w: 12, h: 26, sx: .05, sy: -.42 } },
    { T: 4.86, az: -21, el: 17, w: 30, h: 15, t: [0, 326, 0], sx: .24, sy: -.16, p: { az: -7, el: 22, w: 12, h: 26, sx: .05, sy: -.42 } },
    { T: 5.26, az: 13, el: 5, w: 9.4, h: 5.2, t: [2.0, 1.5, 1.2], rel: 1, sx: .34, sy: -.20, p: { w: 5.8, sx: 0, sy: -.36 } },
    { T: 5.50, az: 9, el: 4, w: 9.0, h: 5.0, t: [2.1, L_OFF_Y + 1, 1.5], sx: .34, sy: -.18, p: { t: [3.3, L_OFF_Y + 1, 1.5], w: 6.0, sx: 0, sy: -.34 } },
    { T: 6.00, az: 4, el: 3.4, w: 8.0, h: 4.4, t: [2.2, L_OFF_Y + 1, 1.7], sx: .32, sy: -.14, p: { t: [3.95, L_OFF_Y + 1, 1.7], w: 6.3, sx: 0, sy: -.32 } }
  ];
  function camAt(T, carY, aspect, nudge) {
    var portrait = aspect < .95, side = .1 * ramp(aspect, 1.85, 2.1); // nízké široké okno: scénu dál od textu
    var i = 0; while (i < CAM.length - 2 && T > CAM[i + 1].T) i++;
    var a = CAM[i], b = CAM[i + 1], k = ease((T - a.T) / (b.T - a.T));
    function g(o, f) { return portrait && o.p && o.p[f] != null ? o.p[f] : o[f]; }
    function m(f) { return mix(g(a, f), g(b, f), k); }
    function tm(j) { var p = g(a, "t")[j], q = g(b, "t")[j]; if (j === 1) { if (a.rel) p += carY; if (b.rel) q += carY; } return mix(p, q, k); }
    return {
      az: m("az") + nudge[0], el: clamp(m("el") + nudge[1], 1, 89), w: m("w"), h: m("h"), fov: 34, sx: m("sx") + side, sy: m("sy"),
      t: [tm(0), tm(1), tm(2)]
    };
  }

  /* ---------- stav světa v čase T ---------- */
  function carY(T, s) {
    var stop = HAZARD - 2 + s.react + s.brake;
    if (T > BRAKE_FROM && T < BRAKE_TO) return HAZARD - 2 + brakeTravel(s, ramp(T, BRAKE_FROM, BRAKE_TO));
    if (T <= BRAKE_FROM) return pchip([[0, 0], [.30, 0], [1, 20], [1.45, 62], [1.92, 106], [2.0, 113], [2.6, 178], [2.8, 185], [2.96, 186], [3.34, 230.6], [3.74, 230.6], [3.93, 262], [BRAKE_FROM, HAZARD - 2], [BRAKE_FROM + .1, HAZARD + 9]], T);
    return pchip([[BRAKE_TO, stop], [4.98, stop], [5.28, L_OFF_Y], [5.52, L_OFF_Y], [5.7, L_OFF_Y + 16], [6, L_OFF_Y + 92]], T);
  }

  var PAINTED = [
    { id: "p25", x: 0, y: 46, w: 6.3, h: 15, lines: [{ t: "25", f: .60 }, { t: "OTÁZEK", f: .40 }] },
    { id: "p30", x: 0, y: 72, w: 6.3, h: 15, lines: [{ t: "30", f: .60 }, { t: "MINUT", f: .40 }] },
    { id: "p43", x: 0, y: 98, w: 6.3, h: 15, lines: [{ t: "43", f: .60 }, { t: "BODŮ", f: .40 }] }
  ];

  function worldAt(T, o) {
    var s = stopping(o.speed), y = carY(T, s), T5 = 5.30;
    var cars = [{ x: LANE, y: y, h: 0, paint: WHITE, lights: o.lights, brake: o.brake, reverse: o.reverse, pitch: o.pitch, spin: y / .322 }];
    if (T < 2.86) { // protijedoucí auto mezi značkami
      if (T > 1.98) { var oy = mix(300, 60, ramp(T, 1.98, 2.7)); cars.push({ x: -LANE, y: oy, h: Math.PI, model: "suv", paint: RED, lights: 1, spin: -oy / .35 }); }
    } else if (T < 4.25) { // křižovatka: modré (od severu), žluté (od východu)
      var by = mix(250.5, 196, Math.pow(ramp(T, 3.47, 3.68), 1.7)), yx = mix(10.5, -46, Math.pow(ramp(T, 3.58, 3.80), 1.7));
      cars.push({ x: -LANE, y: by, h: Math.PI, model: "suv", paint: BLUE, lights: 1, spin: -by / .35, vis: T < 4.1 ? 1 : 0 });
      cars.push({ x: yx, y: CROSS + LANE, h: -Math.PI / 2, model: "city", paint: YELLOW, lights: 1, spin: -yx / .30, vis: T < 4.0 ? 1 : 0 });
    }
    var decals = [];
    PAINTED.forEach(function (d) { decals.push({ id: d.id, x: d.x, y: d.y, w: d.w, h: d.h, lines: d.lines, c: [.80, .81, .82], a: T < 2.6 ? 1 : 0 }); });
    if (T > 3.85) {
      var k = ramp(T, 4.10, 4.28), a = 1 - ramp(T, 5.05, 5.2), r = s.react, b = s.brake, tot = r + b, lab = Math.round(r) + " m", lab2 = Math.round(b) + " m";
      decals.push({ id: "br", x: LANE, y: HAZARD + r / 2, w: 2.7, h: r, c: [.95, .60, .03], a: .92 * a, retro: .5, reveal: k * tot / r });
      decals.push({ id: "bb", x: LANE, y: HAZARD + r + b / 2, w: 2.7, h: b, c: [.72, .05, .035], a: .92 * a, retro: .5, reveal: (k * tot - r) / b });
      var lh = Math.min(6.5, r * .7);
      decals.push({ id: "l" + lab, x: -LANE, y: HAZARD + r / 2, w: 2.8, h: lh, lines: [{ t: lab, f: 1 }], c: [.80, .81, .82], a: a * ramp(k, .3, .5) });
      decals.push({ id: "l" + lab2, x: -LANE, y: HAZARD + r + b / 2, w: 2.8, h: 6.5, lines: [{ t: lab2, f: 1 }], c: [.80, .81, .82], a: a * ramp(k, .7, 1) });
    }
    var ell = { glow: o.glow };
    if (T > T5) { // „L“ se zvedne ze střechy a zůstane viset ve vzduchu, auto odjede bez něj
      var q = ease(ramp(T, T5, 5.62)), q2 = ramp(T, 5.5, 6), yaw = q * Math.PI * 2 + q2 * .35, sc = mix(1, 1.9, q);
      var c = Math.cos(yaw) * sc, sn = Math.sin(yaw) * sc;
      ell.k = sc; ell.m = new Float32Array([c, sn, 0, 0, -sn, c, 0, 0, 0, 0, sc, 0, mix(LANE, 2.25, q), L_OFF_Y - .12, mix(1.695, 2.45, q) + q2 * .12, 1]);
    }
    var bx = mix(6.2, .55, 1 - Math.pow(1 - ramp(T, 4.24, 4.66), 2));
    return {
      night: o.night, wet: mix(.55, 1, o.night), time: o.time, noDash: [36, 108], cars: cars, L: ell, decals: decals,
      ball: T > 4.2 && T < 5.2 ? [bx, BALL_Y, Math.abs(Math.sin(ramp(T, 4.24, 4.56) * 9)) * .5 * (1 - ramp(T, 4.24, 4.56))] : null,
      signGain: { A3: ramp(T, 2.5, 2.74) * (1 - ramp(T, 3.05, 3.2)), town: .35, townEnd: .5 * ramp(T, 5.1, 5.3) },
      cam: camAt(T, y, o.aspect, o.nudge)
    };
  }

  /* ======================= Stránka ======================= */
  function render(app, ctx) {
    var h = ctx.h, L = ctx.logic, dead = false, scene = null, off = [];
    var reduced = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); off.push(function () { t.removeEventListener(ev, fn, o); }); }
    var speed = 50, speedNow = 50;

    /* ---------- kapitoly ---------- */
    var canvas = h("canvas", { class: "drive-canvas", "aria-hidden": "true" });
    var tags = [["Modré auto", "blue"], ["Žluté auto", "yellow"], ["Vy", "you"]].map(function (t) { return h("span", { class: "drive-tag " + t[1], text: t[0] }); });
    var stage = h("div", { class: "drive-stage" }, canvas, h("div", { class: "drive-scrim", "aria-hidden": "true" }), h("div", { class: "drive-tags", "aria-hidden": "true" }, tags));

    function chapter(cls, body) { return h("section", { class: "ch " + cls }, h("div", { class: "ch-pin wrap-wide" }, h("div", { class: "ch-text" }, body))); }

    var hero = chapter("ch-hero", [
      h("h1", { text: "Nejdřív nanečisto." }),
      h("p", { class: "lead", text: "Otázky k řidičáku, zkouška na čas a pravidla vysvětlená tak, abyste je viděli. Zdarma a bez registrace." }),
      h("div", { class: "btn-row" },
        h("button", { class: "btn primary big", type: "button", text: "Spustit zkoušku", onclick: ctx.startExam }),
        h("button", { class: "btn glass big", type: "button", text: "Vybrat otázky", onclick: function () { ctx.go("tests"); } })),
      h("p", { class: "drive-hint" }, h("span", { class: "drive-hint-road", "aria-hidden": "true" }), "Posouváním stránky se auto rozjede")
    ]);

    var examCh = chapter("ch-exam", [
      h("h2", { text: "Pětadvacet otázek, půl hodiny" }),
      h("p", { text: "Zkouška nanečisto má stejnou skladbu jako ta u komisaře. K úspěchu potřebujete 43 bodů z 50 a nápověda žádná." })
    ]);

    var signsCh = chapter("ch-signs", [
      h("h2", { text: "Poznáte ji dřív, než ji minete?" }),
      questionCard()
    ]);

    var steps = [["Modré auto", "Zprava nemá nikoho, jede první."], ["Žluté auto", "Pustí modré, které má po pravé ruce."], ["Vy", "Žluté přijíždí zprava, takže jedete poslední."]].map(function (s) {
      return h("li", null, h("b", { text: s[0] }), h("span", { text: s[1] }));
    });
    var crossCh = chapter("ch-cross", [
      h("h2", { text: "Kdo jede první?" }),
      h("p", { text: "Žádná značka, platí pravá ruka. Z auta vidíte kus křižovatky, v testu ji uvidíte takhle shora." }),
      h("ol", { class: "order" }, steps),
      h("button", { class: "textlink", type: "button", text: "Projít si pravidla přednosti", onclick: function () { ctx.openTopic("rules.priority"); } })
    ]);

    var bTitle = h("h2"), bText = h("p", { "aria-live": "polite" }), bSeg = h("div", { class: "seg on-road", role: "group", "aria-label": "Rychlost" });
    [30, 50, 70].forEach(function (v) {
      bSeg.appendChild(h("button", { type: "button", "aria-pressed": v === speed ? "true" : "false", text: v + " km/h", onclick: function () {
        speed = v; if (reduced.matches) speedNow = v;
        bSeg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b === this ? "true" : "false"); }, this);
        brakeTexts(); wake();
      } }));
    });
    function brakeTexts() {
      var s = stopping(speed), r = Math.round(s.react), b = Math.round(s.brake), gap = Math.round(BALL_Y - HAZARD - s.react - s.brake);
      bTitle.textContent = r + " metrů, než šlápnete na brzdu";
      bText.textContent = "Tolik ujedete v " + speed + " km/h za vteřinu, kdy teprve reagujete. Na mokru pak brzdíte dalších " + b + " metrů. " +
        (gap >= 0 ? "Před míčem zastavíte s rezervou " + gap + " metrů." : "Před míčem už nezastavíte, stojíte " + -gap + " metrů za ním.");
    }
    brakeTexts();
    var brakeCh = chapter("ch-brake", [
      bTitle, bText, bSeg,
      h("p", { class: "ch-more" }, "Takových ukázek je v Učení víc. ", h("button", { class: "textlink", type: "button", text: "Otevřít Učení", onclick: ctx.openLearn }))
    ]);

    var endCh = chapter("ch-end", [
      h("h2", { text: "A pak už bez L." }),
      h("p", { text: "Až vám zkoušky nanečisto začnou vycházet jedna za druhou, jděte na tu opravdovou." }),
      h("div", { class: "btn-row" }, h("button", { class: "btn primary big", type: "button", text: "Spustit zkoušku", onclick: ctx.startExam }))
    ]);

    var chapters = [hero, examCh, signsCh, crossCh, brakeCh, endCh];
    var texts = chapters.map(function (c) { return c.querySelector(".ch-text"); });
    var drive = h("div", { class: "drive is-loading" }, stage, chapters);
    app.appendChild(drive);
    app.appendChild(composition());
    app.appendChild(ctx.startNode());

    /* ---------- skutečná otázka z testu ---------- */
    function questionCard() {
      var q = (ctx.all || []).filter(function (x) { return x.code === QUESTION; })[0];
      if (!q) return h("p", { text: "V otázkách je přes dvě stě značek a signálů. Tahle upozorňuje na křižovatku, kde přednost žádná značka neupravuje." });
      var out = h("p", { class: "tryq-out", "aria-live": "polite" }), picked = false;
      var list = h("div", { class: "tryq-answers" });
      L.answerOrder(q).forEach(function (id) {
        var a = q.a.filter(function (x) { return x.id === id; })[0];
        var b = h("button", { class: "tryq-a", type: "button", text: a.text, "data-id": id, onclick: function () {
          if (picked) return; picked = true;
          list.querySelectorAll("button").forEach(function (x) { x.disabled = true; if (Number(x.getAttribute("data-id")) === q.ok) x.classList.add("ok"); });
          if (id !== q.ok) b.classList.add("ko");
          out.textContent = id === q.ok ? "Správně. A ta křižovatka je hned za ní." : "Tahle ne. Značka jen upozorňuje, že přednost si musíte určit sami. Křižovatka je hned za ní.";
        } });
        list.appendChild(b);
      });
      return h("div", { class: "tryq" }, h("p", { class: "tryq-q" }, "Tato dopravní značka:"), list, out);
    }

    /* ---------- skladba zkoušky: 25 čar na silnici, délka čáry = body ---------- */
    function composition() {
      var plan = L.EXAM_PLAN, road = h("div", { class: "mixroad", "aria-hidden": "true" }), rows = h("ul", { class: "mixlist" }), n = 0;
      plan.slice().sort(function (a, b) { return b.pts - a.pts || b.n - a.n; }).forEach(function (p, i) {
        var g = h("span", { class: "mixgroup", style: "flex:" + p.n * p.pts + " 1 0", "data-i": i });
        for (var k = 0; k < p.n; k++) g.appendChild(h("i", { style: "flex:" + p.pts + " 1 0;--n:" + n++ }));
        road.appendChild(g);
        var row = h("li", { "data-i": i }, h("b", { text: p.short }),
          h("span", { text: p.n + " × " + p.pts + " " + (p.pts === 1 ? "bod" : "body") }), h("span", { class: "sum", text: String(p.n * p.pts) }));
        [g, row].forEach(function (el) {
          el.addEventListener("pointerenter", function () { mark(i); }); el.addEventListener("pointerleave", function () { mark(-1); });
        });
        rows.appendChild(row);
      });
      function mark(i) { sec.querySelectorAll("[data-i]").forEach(function (e) { e.classList.toggle("dim", i >= 0 && Number(e.getAttribute("data-i")) !== i); }); }
      var sec = h("section", { class: "mix wrap-wide" },
        h("h2", { text: "Dvě chyby v dopravních situacích a zkoušku nemáte" }),
        h("p", { class: "lead", text: "Ztratit smíte sedm bodů a situace jsou po čtyřech. Délka každé čáry na silnici odpovídá bodům za jednu otázku." }),
        road, rows);
      if ("IntersectionObserver" in root && !reduced.matches) {
        sec.classList.add("wait");
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { sec.classList.remove("wait"); io.disconnect(); } }, { threshold: .35 });
        io.observe(road); off.push(function () { io.disconnect(); });
      }
      return sec;
    }

    /* ---------- posouvání → T ---------- */
    var tops = [], heights = [], tagW = [0, 0, 0], vh = 1, stageH = 1, visible = true;
    function measure() {
      vh = root.innerHeight; stageH = stage.offsetHeight;
      chapters.forEach(function (c, i) { tops[i] = c.offsetTop; heights[i] = c.offsetHeight; });
      tagW = tags.map(function (t) { return t.offsetWidth; });
      if (scene) scene.resize();
      wake();
    }
    function targetT() {
      var y = root.scrollY - drive.offsetTop, last = chapters.length - 1;
      if (y <= 0) return 0;
      for (var i = last; i >= 0; i--) if (y >= tops[i]) {
        var hgt = i === last ? heights[i] - stageH : heights[i];
        return i + clamp((y - tops[i]) / Math.max(1, hgt), 0, .9999);
      }
      return 0;
    }
    /** Omezený pohyb: v každé kapitole jeden stojící záběr. */
    var STILL = [0, 1.36, 2.86, 3.42, 4.84, 5.62];

    /* ---------- smyčka ---------- */
    var T = null, raf = 0, last = 0, velY = 0, lastY = null, fx = { brake: 0, reverse: 0, pitch: 0 }, on0 = 0, bootAt = 0;
    var night = isDark() ? 1 : 0, nudge = [0, 0], nudgeTo = [0, 0], slow = 0, quality = 1;
    function isDark() { return document.documentElement.getAttribute("data-theme") === "dark"; }
    function wake() { if (!raf && scene && visible && !dead && !document.hidden) { last = 0; raf = root.requestAnimationFrame(frame); } }

    function frame(now) {
      raf = 0; if (dead || !scene) return;
      if (scene.isLost()) { fallback(); return; }
      var dt = last ? Math.min(.05, (now - last) / 1000) : .016, raw = last ? now - last : 16, still = reduced.matches; last = now;
      // když zařízení nestíhá, ubereme rozlišení
      if (raw > 30 && raw < 200) slow++; else slow = Math.max(0, slow - .5);
      if (slow > 14 && quality > .5) { quality = Math.max(.5, quality - .2); slow = 0; scene.setQuality(quality); }

      var goal = targetT(); if (still) goal = STILL[Math.floor(goal)];
      if (T == null || still) T = goal; else T += (goal - T) * (1 - Math.exp(-dt * 7.5));
      var nGoal = isDark() ? 1 : 0; night += (nGoal - night) * (still ? 1 : 1 - Math.exp(-dt * 3.2)); if (Math.abs(nGoal - night) < .004) night = nGoal;
      speedNow += (speed - speedNow) * (still ? 1 : 1 - Math.exp(-dt * 7));
      nudge[0] += (nudgeTo[0] - nudge[0]) * (1 - Math.exp(-dt * 4)); nudge[1] += (nudgeTo[1] - nudge[1]) * (1 - Math.exp(-dt * 4));

      // rozsvícení po načtení: nejdřív „L“, pak bliknou a naskočí světlomety
      if (!bootAt) bootAt = now;
      on0 = still ? 9 : (now - bootAt) / 1000;
      var glow = ease(ramp(on0, .15, .55)), lights = on0 < .75 ? 0 : on0 < .83 ? .8 : on0 < .93 ? .1 : mix(.55, 1, ramp(on0, .93, 1.5));

      var y = carY(T, stopping(speedNow)), v = lastY == null ? 0 : (y - lastY) / dt; lastY = y;
      var acc = (v - velY) / dt; velY = v;
      var bg = v > .3 && acc < -22 ? 1 : 0; if (T > BRAKE_FROM + .20 && T < 4.99) bg = 1; if (T > 3.2 && T < 3.76 && Math.abs(v) < 2) bg = 1;
      if (T > 5.2 && T < 5.5 && Math.abs(v) < 2) bg = 1;
      fx.brake += (bg - fx.brake) * (1 - Math.exp(-dt * 14)); fx.reverse += ((v < -1.2 ? 1 : 0) - fx.reverse) * (1 - Math.exp(-dt * 10));
      fx.pitch += (clamp(-acc * .0004, -.028, .028) * (still ? 0 : 1) - fx.pitch) * (1 - Math.exp(-dt * 7));

      var aspect = canvas.clientWidth / canvas.clientHeight;
      var st = worldAt(T, { speed: speedNow, night: night, lights: lights, glow: glow, brake: fx.brake, reverse: still ? 0 : fx.reverse, pitch: fx.pitch, time: now / 1000, aspect: aspect, nudge: still ? [0, 0] : nudge });
      scene.render(st);
      overlay(st, aspect < .95);

      var busy = Math.abs(goal - T) > .0004 || night !== nGoal || on0 < 1.6 || Math.abs(speedNow - speed) > .05 || Math.abs(nudgeTo[0] - nudge[0]) > .02 || fx.brake % 1 > .01 && fx.brake < .99 || Math.abs(fx.reverse) > .02;
      if (busy) raf = root.requestAnimationFrame(frame); else last = 0;
    }

    function overlay(st, portrait) {
      var a = Math.min(ramp(T, 3.24, 3.32), 1 - ramp(T, 3.86, 3.92)), done = [ramp(T, 3.52, 3.53), ramp(T, 3.63, 3.64), ramp(T, 3.80, 3.81)];
      stage.lastChild.style.opacity = a;
      if (a > 0) [st.cars[1], st.cars[2], st.cars[0]].forEach(function (c, i) {
        if (!c) return;
        var o = [[-4.2, 0], [portrait ? 1.4 : 0, 2.8], [3.4, 0]][i], p = scene.project([c.x + o[0], c.y + o[1], .5]); // vedle auta, ať je vidět
        var half = tagW[i] / 2 + 10, px = clamp(p[0], half, stage.clientWidth - half);
        tags[i].style.transform = "translate(" + px.toFixed(1) + "px," + p[1].toFixed(1) + "px) translate(-50%,-50%)";
      });
      // text odjíždí nahoru pod lištu: cestou zmizí, aby se s ní nepřekrýval
      var sy = root.scrollY - drive.offsetTop;
      chapters.forEach(function (c, i) {
        var up = sy - (tops[i] + heights[i] - stageH), down = tops[i] - sy;
        var o = (1 - ramp(up, .05 * stageH, .34 * stageH)) * (1 - ramp(down, .45 * stageH, .85 * stageH));
        texts[i].style.opacity = i === chapters.length - 1 ? 1 - ramp(down, .45 * stageH, .85 * stageH) : o;
      });
      steps.forEach(function (li, i) { li.classList.toggle("on", done[i] > .5 || reduced.matches); });
      drive.style.setProperty("--hint", 1 - ramp(T, .04, .14));
      drive.setAttribute("data-ch", Math.min(chapters.length - 1, Math.floor(T + .12)));
    }

    function fallback() { scene = null; texts.forEach(function (t) { t.style.opacity = ""; }); drive.classList.remove("is-loading"); drive.classList.add("no-3d"); measureLater(); }
    function measureLater() { root.requestAnimationFrame(function () { if (!dead) measure(); }); }

    ctx.loadScene(function (ok) {
      if (dead) return;
      if (!ok || !root.HomeScene) { fallback(); return; }
      root.HomeScene.create(canvas, function (s) {
        if (dead) { if (s) s.dispose(); return; }
        if (!s) { fallback(); return; }
        scene = s; drive.classList.remove("is-loading"); measure();
      });
    });

    function bar() { document.body.classList.toggle("over-drive", root.scrollY < drive.offsetTop + drive.offsetHeight - 70); }
    on(root, "scroll", function () { bar(); wake(); }, { passive: true });
    on(root, "resize", measure);
    on(document, "visibilitychange", wake);
    if (root.matchMedia && root.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      on(stage.parentNode, "pointermove", function (ev) {
        nudgeTo = [(ev.clientX / root.innerWidth - .5) * -3.2, (ev.clientY / root.innerHeight - .5) * 1.4]; wake();
      }, { passive: true });
    }
    if (reduced.addEventListener) on(reduced, "change", wake);
    var mo = new MutationObserver(wake); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); off.push(function () { mo.disconnect(); });
    if ("IntersectionObserver" in root) {
      var vis = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) wake(); }); vis.observe(drive); off.push(function () { vis.disconnect(); });
    }
    if ("ResizeObserver" in root) { var ro = new ResizeObserver(function () { measure(); }); ro.observe(drive); off.push(function () { ro.disconnect(); }); }
    drive.setAttribute("data-ch", 0); measure(); bar();

    return {
      destroy: function () {
        dead = true; if (raf) root.cancelAnimationFrame(raf);
        off.forEach(function (f) { f(); }); off = [];
        if (scene) scene.dispose(); scene = null;
      }
    };
  }

  root.HomePage = { render: render, worldAt: worldAt, carY: carY, stopping: stopping };
})(typeof window !== "undefined" ? window : globalThis);
