/* learn/widgets/safe.js – vlastník: agent safe. Registrujte přes Learn.widget(name, {title, mount(el, ctx, opts)}).
 * Widgety okruhu „Zásady bezpečné jízdy“: brzdná dráha, odstup, zorné pole, alkohol, noční viditelnost,
 * mrtvé úhly, kontrolky na palubní desce, smyk.
 * Při načtení souboru se nesahá na DOM – vše až v mount(). CSS třídy mají prefix .sf- (learn/css/safe.css). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  var G_ACC = 9.81;
  var uidN = 0;
  function uid(p) { uidN += 1; return (p || "sf") + uidN + Math.random().toString(36).slice(2, 6); }

  /* ---------- pomocníci ---------- */
  function num(n, d) {
    d = d || 0;
    var f = Math.pow(10, d), r = Math.round(n * f) / f;
    var str = d ? r.toFixed(d) : String(Math.round(r));
    return str.replace(".", ",");
  }
  function metres(m) { return (m < 10 ? num(m, 1) : num(m)) + " m"; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  /** Šířka viewBoxu: na úzkém displeji menší, aby texty v SVG zůstaly čitelné. */
  function narrowW() { return root.innerWidth && root.innerWidth < 560 ? 420 : 600; }
  function reduced() { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function interp(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        var a = pts[i - 1], b = pts[i];
        return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      }
    }
    return pts[pts.length - 1][1];
  }
  function niceStep(max, maxTicks) {
    var steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    for (var i = 0; i < steps.length; i++) if (max / steps[i] <= maxTicks) return steps[i];
    return 2000;
  }
  /** Brzdná dráha a dráha pro zastavení. v v km/h, tr v s, mu bez jednotky. */
  function stopping(vKmh, tr, mu) {
    var v = vKmh / 3.6, a = mu * G_ACC;
    var dr = v * tr, db = v * v / (2 * a);
    return { v: v, a: a, dr: dr, db: db, total: dr + db };
  }
  /** Rychlost nárazu (km/h), když překážka je D metrů před vozidlem v okamžiku, kdy ji řidič zpozoroval. */
  function impactKmh(c, D) {
    if (c.total <= D) return 0;
    if (D <= c.dr) return c.v * 3.6;
    return Math.sqrt(Math.max(0, c.v * c.v - 2 * c.a * (D - c.dr))) * 3.6;
  }
  /** Nejvyšší rychlost (km/h), při které se zastaví na D metrech. */
  function maxSpeedFor(D, tr, mu) {
    var a = mu * G_ACC;
    var v = a * (-tr + Math.sqrt(tr * tr + 2 * D / a));
    return v * 3.6;
  }

  /** Posuvník: {label, min, max, step, value, fmt(v), oninput(v)} */
  function slider(o) {
    var h = L.h;
    var out = h("output", { text: o.fmt ? o.fmt(o.value) : String(o.value) });
    var inp = h("input", { type: "range", min: o.min, max: o.max, step: o.step || 1, value: o.value, "aria-label": o.label });
    inp.addEventListener("input", function () {
      var v = Number(inp.value);
      out.textContent = o.fmt ? o.fmt(v) : String(v);
      inp.setAttribute("aria-valuetext", out.textContent);
      if (o.oninput) o.oninput(v);
    });
    inp.setAttribute("aria-valuetext", out.textContent);
    var el = h("label", { class: "w-slider sf-slider" }, h("span", { class: "sf-slider-head" }, h("span", { text: o.label }), out), inp);
    return {
      el: el, input: inp,
      set: function (v) { inp.value = v; out.textContent = o.fmt ? o.fmt(v) : String(v); inp.setAttribute("aria-valuetext", out.textContent); }
    };
  }

  /** Skupina přepínacích čipů: {label, items:[{id,label,title}], value, onchange(id)} */
  function chips(o) {
    var h = L.h, btns = {}, cur = o.value;
    var group = h("div", { class: "w-chips", role: "group", "aria-label": o.label });
    o.items.forEach(function (it) {
      var b = h("button", { type: "button", class: "w-chip sf-chip", "aria-pressed": it.id === cur ? "true" : "false", title: it.title || null },
        it.label, it.sub ? h("small", { class: "sf-chip-sub", text: it.sub }) : null);
      b.addEventListener("click", function () { api.set(it.id); if (o.onchange) o.onchange(it.id); });
      btns[it.id] = b;
      group.appendChild(b);
    });
    var el = h("div", { class: "sf-field" }, o.label ? h("span", { class: "sf-label", text: o.label }) : null, group);
    var api = {
      el: el,
      value: function () { return cur; },
      set: function (id) {
        cur = id;
        Object.keys(btns).forEach(function (k) { btns[k].setAttribute("aria-pressed", k === id ? "true" : "false"); });
      }
    };
    return api;
  }

  /** Přepínač zap/vyp jako čip. */
  function toggle(o) {
    var h = L.h, on = !!o.value;
    var b = h("button", { type: "button", class: "w-chip sf-chip sf-toggle", "aria-pressed": on ? "true" : "false" }, o.label);
    b.addEventListener("click", function () { on = !on; b.setAttribute("aria-pressed", on ? "true" : "false"); if (o.onchange) o.onchange(on); });
    return { el: b, value: function () { return on; }, set: function (v) { on = !!v; b.setAttribute("aria-pressed", on ? "true" : "false"); } };
  }

  function svgRoot(w, hgt, label, cls) {
    return L.s("svg", { viewBox: "0 0 " + w + " " + hgt, class: "g-svg sf-svg " + (cls || ""), role: "img", "aria-label": label, preserveAspectRatio: "xMidYMid meet" });
  }
  function text(x, y, str, cls, extra) {
    var a = { x: x, y: y, class: "sf-t " + (cls || ""), text: str };
    if (extra) for (var k in extra) a[k] = extra[k];
    return L.s("text", a);
  }

  /** Vodorovná silnice (jízda zleva doprava, pravý pruh = dolní). */
  function hRoad(g, x, y, w, hh) {
    var s = L.s;
    g.appendChild(s("rect", { x: x, y: y - 3, width: w, height: hh + 6, class: "sf-verge" })); // krajnice
    g.appendChild(s("rect", { x: x, y: y, width: w, height: hh, class: "g-asphalt" }));
    [.17, .35, .65, .83].forEach(function (k) { g.appendChild(s("path", { d: "M" + x + " " + (y + hh * k) + " h" + w, class: "g-wear" })); });
    g.appendChild(s("line", { x1: x, y1: y + 4, x2: x + w, y2: y + 4, class: "g-line", "stroke-width": 2 }));
    g.appendChild(s("line", { x1: x, y1: y + hh - 4, x2: x + w, y2: y + hh - 4, class: "g-line", "stroke-width": 2 }));
    var mid = s("line", { x1: x, y1: y + hh / 2, x2: x + w, y2: y + hh / 2, class: "g-line", "stroke-width": 2, "stroke-dasharray": "18 14" });
    g.appendChild(mid);
    return mid;
  }

  /** Spustí animaci; fn(t ms od začátku) vrací false pro konec. Zastaví se i při odpojení el z DOM. */
  function run(el, fn) {
    var t0 = null, alive = true;
    function frame(t) {
      if (!alive || !el.isConnected) return;
      if (t0 == null) t0 = t;
      if (fn(t - t0) === false) { alive = false; return; }
      root.requestAnimationFrame(frame);
    }
    root.requestAnimationFrame(frame);
    return { stop: function () { alive = false; } };
  }

  function axis(g, x0, x1, y, maxM, pxm, cls) {
    var s = L.s;
    var step = niceStep(maxM, 5);
    g.appendChild(s("line", { x1: x0, y1: y, x2: x1, y2: y, class: "sf-axis " + (cls || "") }));
    var last = Math.floor((maxM + 0.001) / step) * step;
    for (var m = 0; m <= maxM + 0.001; m += step) {
      var x = x0 + m * pxm;
      g.appendChild(s("line", { x1: x, y1: y - 5, x2: x, y2: y + 5, class: "sf-axis " + (cls || "") }));
      g.appendChild(text(x, y + 22, m + (m === last && m > 0 ? " m" : ""), "sf-t-axis " + (cls || ""), { "text-anchor": m === 0 ? "start" : "middle" }));
    }
  }

  var SURFACES = [
    { id: "dry", label: "Suchý asfalt", mu: 0.8, sub: "μ ≈ 0,8" },
    { id: "wet", label: "Mokrý", mu: 0.5, sub: "μ ≈ 0,5" },
    { id: "snow", label: "Sníh", mu: 0.25, sub: "μ ≈ 0,25" },
    { id: "ice", label: "Náledí", mu: 0.1, sub: "μ ≈ 0,1" }
  ];
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }

  /* =====================================================================
   * 1) Dráha pro zastavení
   * ===================================================================== */
  L.widget("stopping-distance", {
    title: "Dráha pro zastavení",
    mount: function (el, ctx, opts) {
      var h = L.h, s = L.s, G = root.Gfx;
      opts = opts || {};
      var REACT = [
        { id: "focus", label: "Soustředěný", t: 1.0, sub: "≈ 1 s" },
        { id: "tired", label: "Unavený", t: 1.5, sub: "≈ 1,5 s" },
        { id: "phone", label: "Telefon (i handsfree)", t: 2.0, sub: "≈ 2 s" }
      ];
      var st = { v: opts.speed || 50, react: "focus", surf: opts.surface || "dry", abs: true, child: opts.child !== false, d: opts.distance || 30, anim: null };

      var cSpeed = slider({ label: "Rychlost", min: 20, max: 130, step: 10, value: st.v, fmt: function (v) { return v + " km/h"; }, oninput: function (v) { st.v = v; update(); } });
      var cReact = chips({ label: "Řidič", items: REACT, value: st.react, onchange: function (id) { st.react = id; update(); } });
      var cSurf = chips({ label: "Povrch vozovky", items: SURFACES, value: st.surf, onchange: function (id) { st.surf = id; update(); } });
      var cAbs = toggle({ label: "ABS", value: true, onchange: function (v) { st.abs = v; update(); } });
      var cChild = toggle({ label: "Dítě vběhne do silnice", value: st.child, onchange: function (v) { st.child = v; dWrap.hidden = !v; update(); } });
      var cDist = slider({ label: "Dítě je od auta", min: 5, max: 100, step: 5, value: st.d, fmt: function (v) { return v + " m"; }, oninput: function (v) { st.d = v; update(); } });
      var dWrap = h("div", { class: "sf-sub" }, cDist.el);
      dWrap.hidden = !st.child;
      var playBtn = h("button", { type: "button", class: "btn small primary sf-play", text: "▶ Přehrát brzdění" });
      var clock = h("span", { class: "sf-clock", "aria-hidden": "true" });

      var W = narrowW(), H = 196;
      var svg = svgRoot(W, H, "Silnice shora: auto, reakční a brzdná dráha", "sf-sd-svg");
      var stage = h("div", { class: "w-stage sf-stage" }, svg);
      var out = h("div", { class: "sf-out", "aria-live": "polite" });

      el.appendChild(h("div", { class: "sf-widget sf-sd" },
        h("div", { class: "sf-controls" }, cSpeed.el,
          h("div", { class: "sf-row" }, cReact.el),
          h("div", { class: "sf-row" }, cSurf.el),
          h("div", { class: "sf-row sf-toggles" }, cAbs.el, cChild.el),
          dWrap),
        stage,
        h("div", { class: "sf-playrow" }, playBtn, clock),
        out,
        h("p", { class: "w-note", html: "Model: <i>s</i> = <i>v</i>·<i>t</i><sub>r</sub> + <i>v</i>²/(2·μ·<i>g</i>). Reakční doby a součinitele adheze μ jsou <b>orientační</b> – skutečnost závisí na pneumatikách, brzdách, vozovce i řidiči." })));

      var carEl, ghostEl, childEl, skid, skidFrom = null, startX = 64, pxm = 1, layer;

      function calc() {
        var surf = byId(SURFACES, st.surf);
        var f = st.abs ? 1 : (st.surf === "dry" || st.surf === "wet" ? 0.85 : 0.95);
        return stopping(st.v, byId(REACT, st.react).t, surf.mu * f);
      }

      function draw(c) {
        L.clear(svg);
        var road = { y: 34, h: 92 };
        svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: road.y, class: "g-grass" }));
        svg.appendChild(s("rect", { x: 0, y: road.y + road.h, width: W, height: H - road.y - road.h, class: "sf-ground" }));
        hRoad(svg, 0, road.y, W, road.h);
        var maxM = Math.max(c.total, st.child ? st.d : 0) * 1.1;
        maxM = Math.max(maxM, 20);
        pxm = (W - startX - 18) / maxM;
        var laneY = road.y + road.h * 0.74;
        // úseky
        var yb = 146, bh = 12;
        var xr = startX + c.dr * pxm, xs = startX + c.total * pxm;
        svg.appendChild(s("rect", { x: startX, y: yb, width: Math.max(1, xr - startX), height: bh, rx: 4, class: "sf-seg-react" }));
        svg.appendChild(s("rect", { x: xr, y: yb, width: Math.max(1, xs - xr), height: bh, rx: 4, class: "sf-seg-brake" }));
        if (xr - startX > 80) svg.appendChild(text((startX + xr) / 2, yb - 4, "reakce", "sf-t-seg", { "text-anchor": "middle" }));
        if (xs - xr > 80) svg.appendChild(text((xr + xs) / 2, yb - 4, "brzdění", "sf-t-seg", { "text-anchor": "middle" }));
        axis(svg, startX, W - 18, 168, maxM, pxm);
        // značka okamžiku zpozorování
        svg.appendChild(s("line", { x1: startX, y1: road.y + 2, x2: startX, y2: yb + bh, class: "sf-mark" }));
        // dítě
        if (st.child) {
          var xc = startX + st.d * pxm;
          svg.appendChild(s("line", { x1: xc, y1: road.y + 2, x2: xc, y2: yb + bh + 2, class: "sf-mark sf-mark-child" }));
          childEl = G.pedestrian({ x: xc, y: laneY + 2, angle: 0, child: true, scale: 1.9, color: "#e0464b" });
          svg.appendChild(childEl);
          svg.appendChild(G.ball(xc + 17, laneY - 20, 5.5));
        }
        // místo zastavení (obrys)
        var stopFront = st.child && c.total > st.d ? st.d : c.total;
        ghostEl = G.car({ x: startX + stopFront * pxm - 24, y: laneY, angle: 90, color: "#e8742a", scale: 1.15 });
        ghostEl.setAttribute("opacity", ".28");
        svg.appendChild(ghostEl);
        layer = s("g");
        skid = s("path", { class: "sf-tyre" });
        skidFrom = null;
        layer.appendChild(skid);
        carEl = G.car({ x: startX - 24, y: laneY, angle: 90, color: "#e8742a", scale: 1.15 });
        layer.appendChild(carEl);
        svg.appendChild(layer);
        svg.appendChild(text(startX + 4, road.y - 11, "řidič zpozoruje nebezpečí", "sf-t-small sf-t-onroad", { "text-anchor": "start" }));
      }

      function setCar(m, sliding) { // bez ABS kola blokují: za autem zůstává černá stopa
        var x = startX + m * pxm - 24, y = 34 + 92 * 0.74;
        G.pose(carEl, x, y, 90, 1.15);
        if (sliding && skidFrom == null) skidFrom = x - 14;
        skid.setAttribute("d", skidFrom == null ? "" : "M" + skidFrom + " " + (y - 8.6) + " H" + (x - 14) + " M" + skidFrom + " " + (y + 8.6) + " H" + (x - 14));
      }

      function update() {
        if (st.anim) { st.anim.stop(); st.anim = null; }
        clock.textContent = "";
        var c = calc();
        draw(c);
        L.clear(out);
        var half = stopping(st.v / 2, 0, c.a / G_ACC);
        out.appendChild(h("div", { class: "sf-stats" },
          stat("Reakční dráha", metres(c.dr), num(byId(REACT, st.react).t, 1) + " s × " + num(c.v, 1) + " m/s", "react"),
          stat("Brzdná dráha", metres(c.db), "závisí na v² a přilnavosti", "brake"),
          stat("Dráha pro zastavení", metres(c.total), "reakční + brzdná", "total")));
        // dvojnásobek rychlosti
        var maxB = c.db;
        out.appendChild(h("div", { class: "sf-double" },
          h("div", { class: "sf-double-head", html: "<b>Dvojnásobná rychlost = asi čtyřnásobná brzdná dráha</b>" }),
          bar(num(st.v / 2) + " km/h", half.db, maxB),
          bar(st.v + " km/h", c.db, maxB),
          h("div", { class: "sf-double-note", text: "Brzdná dráha při " + st.v + " km/h je " + num(c.db / half.db, 0) + "× delší než při " + num(st.v / 2) + " km/h (reakční dráha jen 2×)." })));
        if (st.child) {
          var vi = impactKmh(c, st.d);
          if (vi <= 0) out.appendChild(h("div", { class: "w-result good", text: "Zastavíte " + metres(st.d - c.total) + " před dítětem." }));
          else if (c.dr >= st.d) out.appendChild(h("div", { class: "w-result bad", text: "Nestihnete ani začít brzdit – srážka plnou rychlostí " + st.v + " km/h." }));
          else out.appendChild(h("div", { class: "w-result bad", text: "Nezastavíte: srážka rychlostí asi " + num(vi) + " km/h. Bezpečná rychlost pro tuto vzdálenost je asi " + num(Math.floor(maxSpeedFor(st.d, byId(REACT, st.react).t, c.a / G_ACC))) + " km/h." }));
        }
        if (!st.abs) out.appendChild(h("p", { class: "sf-warnline", html: "<b>Bez ABS</b> se při prudkém brzdění kola zablokují a <b>vozidlo nejde řídit</b> – nevyhnete se ani překážce. Na suchu a mokru je brzdná dráha obvykle i delší." }));
        else if (st.surf === "snow") out.appendChild(h("p", { class: "w-note", text: "ABS hlavně zachová řiditelnost. Na sypkém sněhu nebo štěrku může být brzdná dráha s ABS i delší než se zablokovanými koly." }));
        if (st.react === "phone") out.appendChild(h("p", { class: "w-note", text: "Reakci prodlouží i telefon přes handsfree, ovládání navigace, jídlo, líčení, nevhodná obuv nebo nezajištěné zvíře." }));
      }

      function stat(k, v, sub, kind) {
        return h("div", { class: "sf-stat sf-stat-" + kind }, h("span", { class: "sf-stat-k", text: k }), h("b", { text: v }), h("small", { text: sub }));
      }
      function bar(label, val, max) {
        return h("div", { class: "sf-bar" }, h("span", { class: "sf-bar-l", text: label }),
          h("span", { class: "sf-bar-track" }, h("span", { class: "sf-bar-fill", style: "width:" + clamp(val / max * 100, 1, 100) + "%" })),
          h("span", { class: "sf-bar-v", text: metres(val) }));
      }

      playBtn.addEventListener("click", function () {
        var c = calc();
        if (st.anim) st.anim.stop();
        var tStop = c.dr / c.v + c.v / c.a; // celkový čas do zastavení
        var limit = st.child && c.total > st.d ? st.d : c.total;
        var dur = clamp(tStop, 2.5, 6); // délka přehrání v s
        var k = tStop / dur;           // kolikrát zrychleno
        function pos(t) { // t v reálných s
          if (t <= byId(REACT, st.react).t) return { m: c.v * t, v: c.v };
          var tb = t - byId(REACT, st.react).t, vb = Math.max(0, c.v - c.a * tb);
          var tt = Math.min(tb, c.v / c.a);
          return { m: c.dr + c.v * tt - c.a * tt * tt / 2, v: vb };
        }
        carEl.classList.remove("g-braking");
        skidFrom = null;
        var step0 = childEl && childEl.__step, run0 = Math.min(1.1, dur * .35); // dítě vběhne z kraje až do dráhy auta
        if (reduced()) { setCar(limit); clock.textContent = "Konec: " + metres(limit); return; }
        st.anim = run(el, function (ms) {
          var t = ms / 1000 * k;
          var p = pos(Math.min(t, tStop));
          var m = Math.min(p.m, limit);
          setCar(m, !st.abs && t > byId(REACT, st.react).t);
          if (st.child) {
            var kc = Math.min(1, ms / 1000 / run0), yc = 34 + 92 * .74 + 2 + 34 * (1 - kc);
            childEl.setAttribute("transform", "translate(" + (startX + st.d * pxm) + " " + yc + ") scale(1.9)");
            step0(kc < 1 ? ms / 1000 * 1.9 : null);
          }
          carEl.classList.toggle("g-braking", t > byId(REACT, st.react).t); // brzdová světla až po reakční době
          var hit = st.child && p.m >= st.d && c.total > st.d;
          clock.textContent = "t = " + num(Math.min(t, tStop), 1) + " s · " + num(hit ? impactKmh(c, st.d) : p.v * 3.6) + " km/h" + (k > 1.05 ? " · zrychleno " + num(k, 1) + "×" : k < 0.95 ? " · zpomaleno" : "");
          if (hit) { clock.textContent += " · NÁRAZ"; return false; }
          return t < tStop;
        });
      });

      update();
    }
  });

  /* =====================================================================
   * 2) Bezpečný odstup (pravidlo 2 sekund)
   * ===================================================================== */
  L.widget("following-distance", {
    title: "Bezpečný odstup – pravidlo dvou sekund",
    mount: function (el, ctx, opts) {
      var h = L.h, s = L.s, G = root.Gfx;
      var st = { v: 90, gap: 1, cond: "normal", anim: null };
      var cSpeed = slider({ label: "Rychlost", min: 30, max: 130, step: 10, value: st.v, fmt: function (v) { return v + " km/h"; }, oninput: function (v) { st.v = v; update(); } });
      var cGap = slider({ label: "Časový odstup", min: 0.5, max: 4, step: 0.5, value: st.gap, fmt: function (v) { return num(v, 1) + " s"; }, oninput: function (v) { st.gap = v; update(); } });
      var cCond = chips({ label: "Podmínky", value: st.cond, items: [
        { id: "normal", label: "Běžné", sub: "sucho, dobrá viditelnost" },
        { id: "bad", label: "Zhoršené", sub: "déšť, mlha, tma, sníh" }
      ], onchange: function (id) { st.cond = id; update(); } });
      var playBtn = h("button", { type: "button", class: "btn small primary", text: "▶ Změřit odstup pomocí pevného bodu" });
      var timer = h("span", { class: "sf-clock", "aria-live": "polite" });
      var W = narrowW(), H = 150;
      var svg = svgRoot(W, H, "Dvě auta za sebou a strom jako pevný bod u silnice");
      var out = h("div", { class: "sf-out", "aria-live": "polite" });
      el.appendChild(h("div", { class: "sf-widget sf-fd" },
        h("div", { class: "sf-controls" }, h("div", { class: "sf-row sf-two" }, cSpeed.el, cGap.el), cCond.el),
        h("div", { class: "w-stage sf-stage" }, svg),
        h("div", { class: "sf-playrow" }, playBtn, timer),
        out,
        h("p", { class: "w-note", text: "Jak měřit: když vozidlo před vámi mine pevný bod (strom, sloupek, stín mostu), začněte počítat „jedna dvacet jedna, jedna dvacet dva“. Dojedete-li k bodu dřív, než dopočítáte, jste moc blízko." })));

      var geo;
      function layout() {
        var v = st.v / 3.6, gapM = v * st.gap, carM = 4.5;
        var viewM = Math.max(45, gapM + carM * 2 + 26);
        var pxm = W / viewM;
        var fFront = 18 + carM * pxm; // přední nárazník sledujícího
        var lRear = fFront + gapM * pxm;
        return { v: v, gapM: gapM, pxm: pxm, fFront: fFront, lRear: lRear, lFront: lRear + carM * pxm, carM: carM };
      }
      var tree, world;
      function draw() {
        geo = layout();
        L.clear(svg);
        // Kamera jede s auty: okolí je dvakrát delší než výřez a při přehrání se posouvá doleva.
        var WW = 2 * W + 120;
        world = s("g", null, s("rect", { x: 0, y: 0, width: WW, height: H, class: "g-grass" }));
        hRoad(world, 0, 30, WW, 86);
        [70, 235, 330, 520, 690, 760, 930, 1090, 1240, 1330, 1500].forEach(function (x, i) {
          if (x < WW - 20) world.appendChild(G.tree({ x: x, y: H - 9 + (i % 3) * 4, r: 9 + (i * 5) % 7 }));
        });
        svg.appendChild(world);
        var y = 30 + 86 * 0.74, sc = geo.pxm * 4.5 / 42; // auto 42 jednotek = 4,5 m
        sc = Math.max(sc, 0.42);
        svg.appendChild(G.car({ x: geo.fFront - 21 * sc, y: y, angle: 90, color: "#e8742a", scale: sc }));
        svg.appendChild(G.car({ x: geo.lRear + 21 * sc, y: y, angle: 90, color: "#2f6fd4", scale: sc }));
        // kóta odstupu
        var ky = 30 + 86 * 0.36;
        svg.appendChild(s("line", { x1: geo.fFront, y1: ky, x2: geo.lRear, y2: ky, class: "sf-dim" }));
        svg.appendChild(s("line", { x1: geo.fFront, y1: ky - 8, x2: geo.fFront, y2: ky + 8, class: "sf-dim" }));
        svg.appendChild(s("line", { x1: geo.lRear, y1: ky - 8, x2: geo.lRear, y2: ky + 8, class: "sf-dim" }));
        var lbl = metres(geo.gapM) + " · " + num(st.gap, 1) + " s";
        var mid = (geo.fFront + geo.lRear) / 2;
        var tw = lbl.length * 9 + 16;
        svg.appendChild(s("rect", { x: mid - tw / 2, y: ky - 15, width: tw, height: 26, rx: 13, class: "sf-pill" }));
        svg.appendChild(text(mid, ky + 4, lbl, "sf-t-pill", { "text-anchor": "middle" }));
        // pevný bod – strom
        tree = s("g", { class: "sf-tree" },
          s("line", { x1: 0, y1: 22, x2: 0, y2: 116, class: "sf-tree-line" }),
          G.tree({ x: 0, y: 13, r: 15 }));
        tree.setAttribute("transform", "translate(" + (geo.lFront + 30) + " 0)");
        world.appendChild(tree);
      }

      function update() {
        if (st.anim) { st.anim.stop(); st.anim = null; }
        timer.textContent = "";
        draw();
        L.clear(out);
        var min = st.cond === "bad" ? 3 : 2;
        var ok = st.gap >= min;
        var reactM = geo.v * 1;
        out.appendChild(h("div", { class: "sf-stats" },
          stat("Váš odstup", metres(geo.gapM), num(st.gap, 1) + " s při " + st.v + " km/h"),
          stat("Doporučené minimum", metres(geo.v * min), min + " s" + (st.cond === "bad" ? " (o 1 s víc než běžně)" : "")),
          stat("Za 1 s reakce ujedete", metres(reactM), "ještě než začnete brzdit")));
        out.appendChild(h("div", { class: "w-result " + (ok ? "good" : "bad"),
          text: ok ? "Odstup je dostatečný – při náhlém brzdění vpředu máte čas zareagovat."
            : (st.gap <= 1 ? "Příliš blízko! Celý odstup „spotřebujete“ jen na reakci. Nedodržení odstupu je jednou z nejčastějších příčin nehod." : "Málo. Za těchto podmínek držte alespoň " + min + " s.") }));
      }
      function stat(k, v, sub) {
        return h("div", { class: "sf-stat" }, h("span", { class: "sf-stat-k", text: k }), h("b", { text: v }), h("small", { text: sub }));
      }

      playBtn.addEventListener("click", function () {
        if (st.anim) st.anim.stop();
        draw();
        var startX = geo.lFront + 30, spd = geo.v * geo.pxm; // px/s
        var tLead = (startX - geo.lFront) / spd, tFoll = (startX - geo.fFront) / spd;
        if (reduced()) { timer.textContent = "Mezi průjezdem obou aut kolem stromu uplyne " + num(st.gap, 1) + " s."; return; }
        timer.textContent = "Sledujte strom…";
        st.anim = run(el, function (ms) {
          var t = ms / 1000;
          var x = startX - spd * t;
          world.setAttribute("transform", "translate(" + (-spd * t).toFixed(2) + " 0)");
          if (t >= tLead && t < tFoll) timer.textContent = "Počítejte: " + num(t - tLead, 1) + " s";
          if (t >= tFoll) { timer.textContent = "Odstup: " + num(st.gap, 1) + " s" + (st.gap < (st.cond === "bad" ? 3 : 2) ? " – málo!" : " ✓"); }
          return x > -20;
        });
      });
      update();
    }
  });

  /* =====================================================================
   * 3) Zorné pole a rychlost
   * ===================================================================== */
  L.widget("vision-field", {
    title: "Zorné pole se s rychlostí zužuje",
    mount: function (el, ctx) {
      var h = L.h, s = L.s, G = root.Gfx;
      var FOV = [[30, 105], [40, 100], [70, 75], [100, 45], [130, 30]]; // orientační, °
      var st = { v: 50 };
      var W = 400, H = 420, EX = 236, EY = 386;
      var OBJ = [
        { id: "dog", name: "Pes u silnice", theta: 50, side: 1, x: 326 },
        { id: "child", name: "Dítě s míčem na chodníku", theta: 39, side: -1, x: 104 },
        { id: "bike", name: "Cyklista na stezce", theta: 26, side: 1, x: 296 },
        { id: "sign", name: "Výstražná značka", theta: 21, side: -1, x: 98 }
      ];
      OBJ.forEach(function (o) { o.y = EY - Math.abs(o.x - EX) / Math.tan(o.theta * Math.PI / 180); });
      var cSpeed = slider({ label: "Rychlost", min: 30, max: 130, step: 10, value: st.v, fmt: function (v) { return v + " km/h"; }, oninput: function (v) { st.v = v; update(); } });
      var svg = svgRoot(W, H, "Pohled shora: zorné pole řidiče a objekty u silnice");
      var list = h("ul", { class: "sf-objlist", "aria-live": "polite" });
      var msg = h("div", { class: "sf-out" });
      el.appendChild(h("div", { class: "sf-widget sf-vf" },
        h("div", { class: "sf-controls" }, cSpeed.el),
        h("div", { class: "sf-vf-grid" }, h("div", { class: "w-stage sf-stage sf-vf-stage" }, svg), h("div", { class: "sf-vf-side" }, list, msg)),
        h("p", { class: "w-note", text: "Úhly jsou orientační (často uváděné hodnoty: asi 100° při 40 km/h, 75° při 70 km/h, 45° při 100 km/h, 30° při 130 km/h). Jde o oblast, kterou řidič skutečně vnímá – periferní vidění se s rychlostí „vypíná“." })));

      var gid = uid("vfg");
      var cone, fix, fixLbl, objEls = {}, angLbl;
      (function build() {
        var defs = s("defs", null,
          s("radialGradient", { id: gid, cx: EX, cy: EY, r: 420, gradientUnits: "userSpaceOnUse" },
            s("stop", { offset: "0", class: "sf-cone-stop0" }), s("stop", { offset: "1", class: "sf-cone-stop1" })));
        svg.appendChild(defs);
        svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "g-grass" }));
        svg.appendChild(s("rect", { x: 92, y: 0, width: 30, height: H, class: "g-walk" }));
        svg.appendChild(s("rect", { x: 280, y: 0, width: 30, height: H, class: "sf-bikepath" }));
        svg.appendChild(s("rect", { x: 122, y: 0, width: 158, height: H, class: "g-asphalt" }));
        svg.appendChild(s("line", { x1: 201, y1: 0, x2: 201, y2: H, class: "g-line", "stroke-dasharray": "20 16" }));
        cone = s("path", { fill: "url(#" + gid + ")", class: "sf-cone" });
        svg.appendChild(cone);
        OBJ.forEach(function (o) {
          var g = s("g", { class: "sf-obj" });
          var art;
          if (o.id === "dog") art = G.dog({ x: o.x, y: o.y + 3, angle: -90, scale: 1.7 });
          else if (o.id === "child") art = s("g", null, G.pedestrian({ x: o.x - 2, y: o.y + 7, angle: 90, child: true, scale: 1.8, color: "#e0464b" }), G.ball(o.x + 13, o.y + 13, 4.5));
          else if (o.id === "bike") art = G.bike({ x: o.x, y: o.y, scale: 2, color: "#2f9d5b" });
          else art = warnSign(o.x, o.y, 30);
          g.appendChild(s("circle", { cx: o.x, cy: o.y, r: 22, class: "sf-obj-ring" }));
          g.appendChild(art);
          objEls[o.id] = g;
          svg.appendChild(g);
        });
        fix = s("circle", { r: 7, class: "sf-fix" });
        fixLbl = text(0, 0, "sem se díváte", "sf-t-small sf-t-onroad", { "text-anchor": "middle" });
        svg.appendChild(fix); svg.appendChild(fixLbl);
        svg.appendChild(G.car({ x: 240, y: 400, color: "#e8742a", scale: 1.25 }));
        angLbl = text(EX, EY - 46, "", "sf-t-angle", { "text-anchor": "middle" });
        svg.appendChild(angLbl);
      })();

      function update() {
        var A = interp(FOV, st.v), half = A / 2 * Math.PI / 180, R = 520;
        var x1 = EX - Math.sin(half) * R, y1 = EY - Math.cos(half) * R, x2 = EX + Math.sin(half) * R, y2 = y1;
        cone.setAttribute("d", "M" + EX + " " + EY + " L" + x1 + " " + y1 + " A" + R + " " + R + " 0 0 1 " + x2 + " " + y2 + " Z");
        var fd = 60 + st.v * 2.2;
        fix.setAttribute("cx", EX); fix.setAttribute("cy", EY - fd);
        fixLbl.setAttribute("x", EX); fixLbl.setAttribute("y", EY - fd - 14);
        angLbl.textContent = "≈ " + num(A) + "°";
        L.clear(list);
        var hidden = 0;
        OBJ.forEach(function (o) {
          var vis = o.theta <= A / 2;
          if (!vis) hidden++;
          objEls[o.id].setAttribute("class", "sf-obj " + (vis ? "is-in" : "is-out"));
          list.appendChild(h("li", { class: vis ? "in" : "out" }, h("span", { class: "sf-dot", "aria-hidden": "true", text: vis ? "✓" : "✕" }), h("span", { text: o.name + (vis ? " – vnímáte" : " – mimo pozornost") })));
        });
        L.clear(msg);
        msg.appendChild(h("div", { class: "w-result " + (hidden ? "bad" : "good"),
          text: hidden ? "Při " + st.v + " km/h si nevšimnete " + hidden + " z " + OBJ.length + " objektů u silnice. V obci a u škol proto jezděte pomalu." : "Při " + st.v + " km/h vnímáte i dění po stranách silnice." }));
      }
      update();
    }
  });

  /** Výstražná značka „Jiné nebezpečí“ (A22) – bílý trojúhelník s červeným okrajem a vykřičníkem. */
  function warnSign(x, y, size) {
    var s = L.s, k = size / 30;
    return s("g", { transform: "translate(" + x + " " + y + ") scale(" + k + ")" },
      s("line", { x1: 0, y1: 4, x2: 0, y2: 22, stroke: "#8a919c", "stroke-width": 2.4 }),
      s("path", { d: "M0 -18 L16 9 L-16 9 Z", fill: "#fff", stroke: "#d0202b", "stroke-width": 4, "stroke-linejoin": "round" }),
      s("rect", { x: -1.6, y: -9, width: 3.2, height: 9, rx: 1.4, fill: "#1b2230" }),
      s("circle", { cx: 0, cy: 4, r: 1.8, fill: "#1b2230" }));
  }

  /* =====================================================================
   * 4) Alkohol v krvi – časová osa
   * ===================================================================== */
  L.widget("alcohol-timeline", {
    title: "Kolik promile ráno po večírku?",
    mount: function (el, ctx) {
      var h = L.h, s = L.s;
      var DRINKS = [
        { id: "b10", name: "Pivo 10°", sub: "0,5 l", g: 15.8 },
        { id: "b12", name: "Pivo 12°", sub: "0,5 l", g: 19.7 },
        { id: "wine", name: "Víno", sub: "0,2 l", g: 18.9 },
        { id: "shot", name: "Panák", sub: "0,04 l, 40 %", g: 12.6 }
      ];
      var st = { n: { b10: 0, b12: 4, wine: 0, shot: 0 }, kg: 80, sex: "m", end: 25, drive: 7 };
      var T0 = 18, T1 = 44; // 18:00 → 20:00 dalšího dne (hodiny od půlnoci prvního dne)
      var counters = {};
      var drinkRow = h("div", { class: "sf-drinks" });
      DRINKS.forEach(function (d) {
        var val = h("output", { class: "sf-count", text: String(st.n[d.id]) });
        var minus = h("button", { type: "button", class: "sf-step", "aria-label": "Ubrat: " + d.name, text: "−" });
        var plus = h("button", { type: "button", class: "sf-step", "aria-label": "Přidat: " + d.name, text: "+" });
        minus.addEventListener("click", function () { st.n[d.id] = Math.max(0, st.n[d.id] - 1); val.textContent = st.n[d.id]; update(); });
        plus.addEventListener("click", function () { st.n[d.id] = Math.min(15, st.n[d.id] + 1); val.textContent = st.n[d.id]; update(); });
        counters[d.id] = val;
        drinkRow.appendChild(h("div", { class: "sf-drink" }, drinkIcon(d.id), h("span", { class: "sf-drink-name" }, h("b", { text: d.name }), h("small", { text: d.sub })), h("span", { class: "sf-stepper" }, minus, val, plus)));
      });
      function hh(t) { var x = ((t % 24) + 24) % 24; var hr = Math.floor(x), mi = Math.round((x - hr) * 60); if (mi === 60) { hr = (hr + 1) % 24; mi = 0; } return hr + ":" + (mi < 10 ? "0" : "") + mi; }
      var cKg = slider({ label: "Hmotnost", min: 45, max: 130, step: 5, value: st.kg, fmt: function (v) { return v + " kg"; }, oninput: function (v) { st.kg = v; update(); } });
      var cSex = chips({ label: "Pohlaví", value: st.sex, items: [{ id: "m", label: "Muž" }, { id: "f", label: "Žena" }], onchange: function (id) { st.sex = id; update(); } });
      var cEnd = slider({ label: "Pil(a) jsem od 20:00 do", min: 21, max: 27, step: 0.5, value: st.end, fmt: hh, oninput: function (v) { st.end = v; update(); } });
      var cDrive = slider({ label: "Chci řídit v", min: 28, max: 44, step: 0.5, value: st.drive + 24, fmt: hh, oninput: function (v) { st.drive = v - 24; update(); } });
      var preset = h("button", { type: "button", class: "btn small", text: "Situace z testu: 6 piv 12° + 5 panáků, 20–24 h, řídit v 5:00" });
      preset.addEventListener("click", function () {
        st.n = { b10: 0, b12: 6, wine: 0, shot: 5 }; st.end = 24; st.drive = 5;
        DRINKS.forEach(function (d) { counters[d.id].textContent = st.n[d.id]; });
        cEnd.set(24); cDrive.set(29); update();
      });
      var W = narrowW(), H = 280;
      var svg = svgRoot(W, H, "Graf: odhad hladiny alkoholu v krvi v čase");
      var out = h("div", { class: "sf-out", "aria-live": "polite" });
      el.appendChild(h("div", { class: "sf-widget sf-al" },
        drinkRow,
        h("div", { class: "sf-controls" },
          h("div", { class: "sf-row sf-two" }, cKg.el, cSex.el),
          h("div", { class: "sf-row sf-two" }, cEnd.el, cDrive.el),
          h("div", { class: "sf-row" }, preset)),
        h("div", { class: "w-stage sf-stage" }, svg),
        out,
        h("p", { class: "w-note", html: "Orientační Widmarkův model: alkohol se vstřebá zhruba do hodiny po vypití a odbourává se rychlostí zhruba <b>0,10–0,15 ‰ za hodinu</b> (pásmo v grafu). Skutečnost se liší podle člověka, jídla, únavy, léků i zdraví jater. <b>Graf není kalkulačka, podle které by se dalo bezpečně řídit.</b>" })));

      function simulate(beta) {
        var r = st.sex === "m" ? 0.68 : 0.55, mass = st.kg;
        var drinks = [];
        DRINKS.forEach(function (d) { for (var i = 0; i < st.n[d.id]; i++) drinks.push(d.g); });
        var start = 20, end = Math.max(st.end, 20.5), nD = drinks.length;
        var times = drinks.map(function (g, i) { return start + (nD > 1 ? (end - start - 0.25) * i / (nD - 1) : 0); });
        // vstřebávání 1. řádu (ka ≈ 3/h → za hodinu je vstřebáno asi 95 %)
        var dt = 1 / 60, ka = 3, bac = 0, pts = [], peak = 0, zeroAt = null, lastDrink = nD ? times[nD - 1] : start, absorb = 1.5;
        var gut = drinks.map(function () { return 0; });
        for (var t = T0; t <= T1 + 1e-6; t += dt) {
          var add = 0;
          for (var i = 0; i < nD; i++) {
            if (t >= times[i] && t < times[i] + dt) gut[i] += drinks[i];
            var a = gut[i] * (1 - Math.exp(-ka * dt));
            gut[i] -= a; add += a / (r * mass);
          }
          bac += add;
          if (bac > 0) bac = Math.max(0, bac - beta * dt);
          if (bac > peak) peak = bac;
          if (nD && zeroAt == null && t > lastDrink + absorb && bac <= 0) zeroAt = t;
          pts.push([t, bac]);
        }
        return { pts: pts, peak: peak, zeroAt: zeroAt, at: function (time) { var i = Math.round((time - T0) / dt); return pts[clamp(i, 0, pts.length - 1)][1]; } };
      }

      function update() {
        var fast = simulate(0.15), slow = simulate(0.10);
        var top = Math.max(1, Math.ceil(slow.peak * 2) / 2);
        var ml = 44, mr = 14, mt = 30, mb = 40, pw = W - ml - mr, ph = H - mt - mb;
        function X(t) { return ml + (t - T0) / (T1 - T0) * pw; }
        function Y(b) { return mt + ph - b / top * ph; }
        L.clear(svg);
        svg.appendChild(s("rect", { x: ml, y: mt, width: pw, height: ph, class: "sf-plot-bg" }));
        // noc
        svg.appendChild(s("rect", { x: X(22), y: mt, width: X(30) - X(22), height: ph, class: "sf-plot-night" }));
        var stepY = top <= 1 ? 0.2 : top <= 2 ? 0.5 : 1;
        for (var b = 0; b <= top + 1e-6; b += stepY) {
          svg.appendChild(s("line", { x1: ml, y1: Y(b), x2: ml + pw, y2: Y(b), class: "sf-grid" }));
          svg.appendChild(text(ml - 6, Y(b) + 5, num(b, 1), "sf-t-axis", { "text-anchor": "end" }));
        }
        for (var t = T0; t <= T1; t += 4) {
          svg.appendChild(s("line", { x1: X(t), y1: mt + ph, x2: X(t), y2: mt + ph + 5, class: "sf-axis" }));
          svg.appendChild(text(X(t), mt + ph + 22, hh(t), "sf-t-axis", { "text-anchor": "middle" }));
        }
        svg.appendChild(text(ml - 6, mt - 12, "‰", "sf-t-axis", { "text-anchor": "end" }));
        // pásmo mezi rychlým a pomalým odbouráváním
        var d = "";
        fast.pts.forEach(function (p, i) { if (i % 5 === 0) d += (d ? " L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); });
        for (var i = slow.pts.length - 1; i >= 0; i -= 5) d += " L" + X(slow.pts[i][0]).toFixed(1) + " " + Y(slow.pts[i][1]).toFixed(1);
        svg.appendChild(s("path", { d: d + " Z", class: "sf-band" }));
        function line(sim, cls) {
          var dd = "";
          sim.pts.forEach(function (p, i) { if (i % 5 === 0) dd += (dd ? " L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); });
          svg.appendChild(s("path", { d: dd, class: cls }));
        }
        line(slow, "sf-curve sf-curve-slow");
        line(fast, "sf-curve");
        // nulová tolerance
        svg.appendChild(s("line", { x1: ml, y1: Y(0), x2: ml + pw, y2: Y(0), class: "sf-zero" }));
        // okamžik jízdy
        var td = st.drive + 24, xd = X(td);
        svg.appendChild(s("line", { x1: xd, y1: mt, x2: xd, y2: mt + ph, class: "sf-drive" }));
        var lbl = "řízení " + hh(td);
        svg.appendChild(s("rect", { x: clamp(xd - 46, ml, ml + pw - 92), y: mt + 4, width: 92, height: 24, rx: 12, class: "sf-pill sf-pill-drive" }));
        svg.appendChild(text(clamp(xd, ml + 46, ml + pw - 46), mt + 21, lbl, "sf-t-pill sf-t-pill-drive", { "text-anchor": "middle" }));
        var bf = fast.at(td), bs = slow.at(td);
        [bf, bs].forEach(function (bv) { if (bv > 0) svg.appendChild(s("circle", { cx: xd, cy: Y(bv), r: 5, class: "sf-drive-dot" })); });

        L.clear(out);
        var total = 0; DRINKS.forEach(function (dk) { total += st.n[dk.id] * dk.g; });
        out.appendChild(h("div", { class: "sf-stats" },
          stat("Vypitý alkohol", num(total) + " g", "čistého alkoholu"),
          stat("Nejvyšší hladina", total ? "≈ " + num(slow.peak, 1) + " ‰" : "0 ‰", "odhad"),
          stat("V " + hh(td) + " v krvi", bs > 0 ? num(bf, 1) + "–" + num(bs, 1) + " ‰" : "≈ 0 ‰", "odhad v pásmu")));
        if (!total) {
          out.appendChild(h("div", { class: "w-result good", text: "Žádný alkohol – správná volba před jízdou." }));
        } else if (bs > 0) {
          var zs = slow.zeroAt;
          out.appendChild(h("div", { class: "w-result bad", text: "NE – v " + hh(td) + (bf > 0 ? " máte v krvi téměř jistě ještě alkohol." : " můžete mít v krvi ještě alkohol (odhad až " + num(bs, 1) + " ‰).") + " Řidič v ČR nesmí mít v krvi žádný alkohol." +
            (zs ? " Odhad, kdy klesne k nule: " + hh(fast.zeroAt) + " až " + hh(zs) + (zs >= 48 ? " dalšího dne" : "") + "." : " Do 20:00 dalšího dne alkohol podle odhadu nezmizí.") }));
        } else {
          out.appendChild(h("div", { class: "w-result bad", html: "Model ukazuje kolem nuly, ale <b>není to jistota</b>: odbourávání se liší člověk od člověka a zbytky alkoholu i únava po večírku zpomalují reakce. Pokud jste pil(a), raději neřiďte." }));
        }
        out.appendChild(h("p", { class: "w-note", text: "Káva, vydatná snídaně, studená sprcha ani spánek odbourávání neurychlí – rozhoduje jen čas." }));
      }
      function stat(k, v, sub) {
        return h("div", { class: "sf-stat" }, h("span", { class: "sf-stat-k", text: k }), h("b", { text: v }), h("small", { text: sub }));
      }
      update();
    }
  });

  function drinkIcon(id) {
    var s = L.s;
    var svg = s("svg", { viewBox: "0 0 32 40", class: "sf-drink-ico", "aria-hidden": "true" });
    if (id === "b10" || id === "b12") {
      svg.appendChild(s("path", { d: "M6 8 h17 v26 a3 3 0 0 1 -3 3 h-11 a3 3 0 0 1 -3 -3 z", fill: id === "b12" ? "#e2a72e" : "#f0c24b", stroke: "currentColor", "stroke-width": 1.6 }));
      svg.appendChild(s("path", { d: "M5 9 q3 -6 9 -3 q4 -4 10 1 v4 h-19 z", fill: "#fff8e6", stroke: "currentColor", "stroke-width": 1.4 }));
      svg.appendChild(s("path", { d: "M23 14 h3 a3 3 0 0 1 3 3 v8 a3 3 0 0 1 -3 3 h-3", fill: "none", stroke: "currentColor", "stroke-width": 1.8 }));
    } else if (id === "wine") {
      svg.appendChild(s("path", { d: "M8 4 h16 q1 14 -8 16 q-9 -2 -8 -16 z", fill: "#fff", stroke: "currentColor", "stroke-width": 1.6 }));
      svg.appendChild(s("path", { d: "M9 10 h14 q-1 8 -7 9 q-6 -1 -7 -9 z", fill: "#a3263f" }));
      svg.appendChild(s("path", { d: "M16 20 v12 M10 35 h12", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" }));
    } else {
      svg.appendChild(s("path", { d: "M9 14 h14 l-2 20 h-10 z", fill: "#f4f1e8", stroke: "currentColor", "stroke-width": 1.6 }));
      svg.appendChild(s("path", { d: "M10 20 h12 l-1.4 13 h-9.2 z", fill: "#d8b77a" }));
    }
    return svg;
  }

  /* =====================================================================
   * 5) Viditelnost chodce v noci
   * ===================================================================== */
  L.widget("night-visibility", {
    title: "Uvidíte chodce v noci včas?",
    mount: function (el, ctx) {
      var h = L.h, s = L.s, G = root.Gfx;
      var CLOTH = [
        { id: "dark", label: "Tmavé oblečení", sub: "≈ 15–25 m", d: 20, color: "#2b2f3a" },
        { id: "light", label: "Světlé oblečení", sub: "≈ 30–50 m", d: 40, color: "#e9e6dc" },
        { id: "refl", label: "Reflexní prvky", sub: "≈ 100–200 m", d: 150, color: "#2b2f3a" }
      ];
      var st = { v: 70, cloth: "dark", surf: "dry", high: false, glare: false };
      var cSpeed = slider({ label: "Rychlost", min: 30, max: 110, step: 10, value: st.v, fmt: function (v) { return v + " km/h"; }, oninput: function (v) { st.v = v; update(); } });
      var cCloth = chips({ label: "Chodec na okraji vozovky", value: st.cloth, items: CLOTH, onchange: function (id) { st.cloth = id; update(); } });
      var cSurf = chips({ label: "Vozovka", value: st.surf, items: [{ id: "dry", label: "Suchá" }, { id: "wet", label: "Mokrá" }], onchange: function (id) { st.surf = id; update(); } });
      var cHigh = toggle({ label: "Dálková světla", value: false, onchange: function (v) { st.high = v; if (v) { st.glare = false; cGlare.set(false); } update(); } });
      var cGlare = toggle({ label: "Oslňuje protijedoucí", value: false, onchange: function (v) { st.glare = v; if (v) { st.high = false; cHigh.set(false); } update(); } });
      var W = narrowW(), H = 200;
      var svg = svgRoot(W, H, "Noční silnice shora: dosah světel, chodec a dráha pro zastavení", "sf-night");
      var out = h("div", { class: "sf-out", "aria-live": "polite" });
      el.appendChild(h("div", { class: "sf-widget sf-nv" },
        h("div", { class: "sf-controls" }, cSpeed.el, cCloth.el,
          h("div", { class: "sf-row sf-toggles" }, cSurf.el, h("div", { class: "sf-field" }, h("span", { class: "sf-label", text: "Světla" }), h("div", { class: "w-chips" }, cHigh.el, cGlare.el)))),
        h("div", { class: "w-stage sf-stage sf-stage-night" }, svg),
        out,
        h("p", { class: "w-note", text: "Vzdálenosti, na které řidič chodce zpozoruje, jsou orientační (dosah potkávacích světel je zhruba několik desítek metrů). Dálková světla dosah přibližně zdvojnásobí, oslnění ho výrazně zkrátí. Reakční doba 1 s." })));
      var gid = uid("nvb");

      function update() {
        var cl = byId(CLOTH, st.cloth);
        var dVis = cl.d * (st.high ? 2 : 1) * (st.glare ? 0.5 : 1);
        var mu = st.surf === "dry" ? 0.8 : 0.5;
        var c = stopping(st.v, 1, mu);
        var beamM = st.high ? 120 : st.glare ? 30 : 60;
        var maxM = Math.max(c.total, dVis, beamM) * 1.08;
        var x0 = 70, pxm = (W - x0 - 16) / maxM;
        L.clear(svg);
        var laneY = 30 + 92 * 0.74, oncY = 30 + 92 * 0.26, gx = W - 70;
        // Scéna je tu dvakrát: ztlumená a osvětlená. Osvětlená je vidět jen v dosahu světlometů (maska s měkkým okrajem).
        function ground(g) {
          g.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "g-grass" }));
          hRoad(g, 0, 30, W, 92);
          return g;
        }
        function grad(id, rev, a) {
          return s("linearGradient", { id: id, x1: rev ? 1 : 0, y1: 0, x2: rev ? 0 : 1, y2: 0 },
            s("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": a }), s("stop", { offset: ".55", "stop-color": "#fff", "stop-opacity": a * .5 }), s("stop", { offset: "1", "stop-color": "#fff", "stop-opacity": "0" }));
        }
        var bx = x0 + beamM * pxm * 1.08, up = st.high ? 40 : 17, dn = st.high ? 40 : 30; // potkávací světla svítí dál k pravému okraji
        var beams = s("g", { filter: "url(#" + gid + "f)" });
        [-7, 7].forEach(function (o) {
          beams.appendChild(s("path", { d: "M" + (x0 - 3) + " " + (laneY + o - 3) + " L" + bx + " " + (laneY + o - up) + " Q" + (bx + 14) + " " + (laneY + o) + " " + bx + " " + (laneY + o + dn) + " L" + (x0 - 3) + " " + (laneY + o + 3) + " Z", fill: "url(#" + gid + "a)" }));
          if (st.glare) beams.appendChild(s("path", { d: "M" + (gx - 22) + " " + (oncY + o - 3) + " L" + (gx - 230) + " " + (oncY + o - 34) + " V" + (oncY + o + 40) + " L" + (gx - 22) + " " + (oncY + o + 3) + " Z", fill: "url(#" + gid + "b)" }));
        });
        svg.appendChild(s("defs", null, grad(gid + "a", false, .8), grad(gid + "b", true, .8),
          s("filter", { id: gid + "f", x: "-10%", y: "-30%", width: "120%", height: "160%" }, s("feGaussianBlur", { stdDeviation: 3.2 })),
          s("mask", { id: gid + "m", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, beams)));
        svg.appendChild(ground(s("g", { class: "sf-night-dark" })));
        svg.appendChild(s("g", { mask: "url(#" + gid + "m)" }, ground(s("g", { class: "sf-night-lit" })), s("rect", { x: 0, y: 0, width: W, height: H, fill: "#ffe3a0", opacity: .24 })));
        function nightCar(x, y, angle, color, scale) { // auto za tmy: tlumené barvy, svítící světla
          var car = G.car({ x: x, y: y, angle: angle, color: color, scale: scale });
          car.classList.add("sf-night-car");
          [-7.4, 7.4].forEach(function (k) { L.append(car, [G.glow(k, -19.6, 6, "white"), G.glow(k, 20, 6.5, "red")]); });
          return car;
        }
        if (st.glare) {
          svg.appendChild(nightCar(gx, oncY, -90, "#8a919c", 1.1));
          [-8, 8].forEach(function (o) { L.append(svg, [G.glow(gx - 23, oncY + o, 46, "white"), s("ellipse", { cx: gx - 23, cy: oncY + o, rx: 70, ry: 1.6, fill: "#fff", opacity: .35 })]); });
        }
        // chodec v místě, kde ho řidič zpozoruje
        var px = x0 + dVis * pxm, py = 30 + 92 - 8;
        var ped = G.pedestrian({ x: px, y: py, angle: -90, scale: 1.6, color: cl.color, look: 0, dim: st.cloth === "dark", reflective: st.cloth === "refl" });
        svg.appendChild(s("line", { x1: px, y1: 30, x2: px, y2: 160, class: "sf-mark sf-mark-night" }));
        svg.appendChild(text(px, 22, "zpozorujete ho zde", "sf-t-small sf-t-night", { "text-anchor": px > W - 80 ? "end" : "middle" }));
        var ghost = G.car({ x: x0 + Math.min(c.total, dVis) * pxm - 24, y: laneY, angle: 90, color: "#e8742a", scale: 1.15 });
        ghost.setAttribute("opacity", ".35");
        svg.appendChild(ghost);
        svg.appendChild(nightCar(x0 - 24, laneY, 90, "#e8742a", 1.15));
        svg.appendChild(ped); // až nad obrysem auta, které před ním (ne)zastavilo
        // dráha pro zastavení
        var yb = 140, xr = x0 + c.dr * pxm, xs = x0 + c.total * pxm;
        svg.appendChild(s("rect", { x: 0, y: 125, width: W, height: H - 125, class: "sf-night-bg" }));
        svg.appendChild(s("rect", { x: x0, y: yb, width: xr - x0, height: 12, rx: 4, class: "sf-seg-react" }));
        svg.appendChild(s("rect", { x: xr, y: yb, width: xs - xr, height: 12, rx: 4, class: "sf-seg-brake" }));
        axis(svg, x0, W - 16, 170, maxM, pxm, "sf-on-night");
        L.clear(out);
        var vi = impactKmh(c, dVis), vmax = maxSpeedFor(dVis, 1, mu);
        out.appendChild(h("div", { class: "sf-stats" },
          stat("Chodce zpozorujete", "≈ " + metres(dVis), cl.label.toLowerCase()),
          stat("Dráha pro zastavení", metres(c.total), st.v + " km/h, " + (st.surf === "dry" ? "sucho" : "mokro")),
          stat("Ještě zastavíte do", "≈ " + num(Math.floor(vmax / 5) * 5) + " km/h", "při této viditelnosti")));
        out.appendChild(h("div", { class: "w-result " + (vi > 0 ? "bad" : "good"),
          text: vi > 0 ? "Nezastavíte – srážka rychlostí asi " + num(vi) + " km/h." : "Zastavíte včas (rezerva " + metres(dVis - c.total) + ")." }));
      }
      function stat(k, v, sub) {
        return h("div", { class: "sf-stat" }, h("span", { class: "sf-stat-k", text: k }), h("b", { text: v }), h("small", { text: sub }));
      }
      update();
    }
  });

  /* =====================================================================
   * 6) Mrtvé úhly nákladního vozidla
   * ===================================================================== */
  L.widget("blind-spots", {
    title: "Mrtvé úhly nákladního auta",
    mount: function (el, ctx) {
      var h = L.h, s = L.s, G = root.Gfx;
      var PXM = 18, OX = 7, OY = 6.5; // 1 m = 18 jednotek; počátek = střed přední hrany kabiny
      var W = 14 * PXM, H = 22.5 * PXM, K = PXM / 10; // K = měřítko pro Gfx (1 jednotka = 10 cm)
      function P(x, y) { return [(x + OX) * PXM, (y + OY) * PXM]; }
      // viditelné oblasti v metrech (x vpravo, y dozadu); řidič sedí vlevo
      var ZONES = [
        { id: "front", name: "přímý výhled dopředu", pts: [[-10, -1.2], [-1.25, -1.2], [1.25, -2.2], [10, -3.6], [10, -10], [-10, -10]] },
        { id: "lwin", name: "levé boční okno", pts: [[-1.3, -1.2], [-10, -1.2], [-10, 3.2], [-1.3, 1.5]] },
        { id: "lmir", name: "levé zrcátko", pts: [[-1.3, 1.5], [-1.3, 19], [-6.2, 19]] },
        { id: "rmir", name: "pravé zrcátko", pts: [[1.3, 3.2], [1.3, 19], [4.3, 19]] }
      ];
      var OBJS = {
        bike: { name: "Cyklista", x: 2.4, y: 1.0, w: 0.8, l: 2.0 },
        car: { name: "Osobní auto", x: -3.6, y: 9, w: 2.0, l: 4.2 },
        ped: { name: "Chodec", x: 0.3, y: -1.0, w: 0.7, l: 0.5 }
      };
      var PRESETS = [
        { label: "Vpravo vedle kabiny", x: 2.4, y: 1.0 },
        { label: "Těsně před kabinou", x: 0.3, y: -1.0 },
        { label: "Přímo za vozidlem", x: 0, y: 10.5 },
        { label: "Vlevo u zrcátka", x: -2.6, y: 6 },
        { label: "Vpravo dál vzadu", x: 2.4, y: 12 }
      ];
      var st = { sel: "bike", zones: true };
      var cSel = chips({ label: "Kdo je u kamionu", value: st.sel, items: [{ id: "bike", label: "Cyklista" }, { id: "car", label: "Osobní auto" }, { id: "ped", label: "Chodec" }], onchange: function (id) { st.sel = id; render(); } });
      var cZones = toggle({ label: "Ukázat, co řidič vidí", value: true, onchange: function (v) { st.zones = v; render(); } });
      var presetRow = h("div", { class: "w-chips sf-presets", role: "group", "aria-label": "Přesunout na místo" });
      PRESETS.forEach(function (p) {
        var b = h("button", { type: "button", class: "w-chip sf-chip", text: p.label });
        b.addEventListener("click", function () { var o = OBJS[st.sel]; o.x = p.x; o.y = p.y; render(); });
        presetRow.appendChild(b);
      });
      var svg = svgRoot(W, H, "Nákladní auto shora s oblastmi, které řidič vidí přímo a v zrcátkách", "sf-bs-svg");
      svg.setAttribute("tabindex", "0");
      svg.setAttribute("aria-label", "Nákladní auto shora s oblastmi výhledu řidiče. Vybranou postavu posunete šipkami.");
      var out = h("div", { class: "sf-out", "aria-live": "polite" });
      el.appendChild(h("div", { class: "sf-widget sf-bs" },
        h("div", { class: "sf-controls" }, h("div", { class: "sf-row sf-toggles" }, cSel.el, cZones.el)),
        h("div", { class: "sf-bs-grid" },
          h("div", { class: "w-stage sf-stage sf-bs-stage" }, svg),
          h("div", { class: "sf-bs-side" },
            h("p", { class: "sf-hint", text: "Zelená = řidič vidí přímo nebo v zrcátku, červená = mrtvý úhel. Přetáhněte postavu myší či prstem, nebo klikněte do plochy a posouvejte ji šipkami." }),
            h("span", { class: "sf-label", text: "Přesunout na místo" }), presetRow, out)),
        h("p", { class: "w-note", text: "Schéma je orientační: velikost mrtvých úhlů závisí na typu vozidla a nastavení zrcátek. I s přídavnými zrcátky zůstává nejvíc skryto místo vpravo vedle kabiny, těsně před ní a za vozidlem." })));

      function inPoly(pt, poly) {
        var x = pt[0], y = pt[1], inside = false;
        for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
          if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
        }
        return inside;
      }
      function visibility(o) {
        var pts = [[o.x, o.y], [o.x - o.w / 2, o.y - o.l / 2], [o.x + o.w / 2, o.y - o.l / 2], [o.x - o.w / 2, o.y + o.l / 2], [o.x + o.w / 2, o.y + o.l / 2]];
        var seen = 0, via = {};
        pts.forEach(function (p) {
          for (var i = 0; i < ZONES.length; i++) if (inPoly(p, ZONES[i].pts)) { seen++; via[ZONES[i].name] = 1; break; }
        });
        return { n: seen, of: pts.length, via: Object.keys(via) };
      }
      function insideTruck(x, y) { return x > -1.6 && x < 1.6 && y > -0.6 && y < 8.6; }

      var objLayer, drag = null;
      function render() {
        L.clear(svg);
        var o = OBJS[st.sel];
        svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "g-walk" }));
        var a = P(-5.4, -OY), b = P(4.2, 0);
        svg.appendChild(s("rect", { x: a[0], y: 0, width: b[0] - a[0], height: H, class: "g-asphalt" }));
        [a[0], b[0]].forEach(function (x, i) { L.append(svg, [s("rect", { x: x - (i ? 1 : 3), y: 0, width: 4, height: H, class: "g-curb" }), s("rect", { x: x + (i ? -2 : 1), y: 0, width: 1.2, height: H, class: "g-gutterline" })]); });
        svg.appendChild(s("line", { x1: P(-1.85, 0)[0], y1: 0, x2: P(-1.85, 0)[0], y2: H, class: "g-line", "stroke-dasharray": "16 12" }));
        svg.appendChild(s("line", { x1: P(1.9, 0)[0], y1: 0, x2: P(1.9, 0)[0], y2: H, class: "g-line", "stroke-width": 1.6 }));
        if (st.zones) {
          svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "sf-blind-bg" }));
          ZONES.forEach(function (z) {
            svg.appendChild(s("polygon", { points: z.pts.map(function (p) { return P(p[0], p[1]).join(","); }).join(" "), class: "sf-zone sf-zone-" + z.id }));
          });
        }
        var tc = P(0, 4);
        svg.appendChild(G.truck({ x: tc[0], y: tc[1], scale: K, color: "#e9b50f" }));
        // zrcátka
        [-1, 1].forEach(function (sd) {
          var m = P(sd * 1.5, 0.5);
          svg.appendChild(s("rect", { x: m[0] - 3, y: m[1] - 5, width: 6, height: 10, rx: 2, class: "sf-mirror" }));
        });
        var eye = P(-0.6, 1.0);
        svg.appendChild(s("circle", { cx: eye[0], cy: eye[1], r: 4, class: "sf-eye" }));
        // ostatní účastníci (neaktivní šedě)
        objLayer = s("g");
        Object.keys(OBJS).forEach(function (k) {
          var ob = OBJS[k], p = P(ob.x, ob.y), v = visibility(ob);
          var art = k === "bike" ? G.bike({ x: p[0], y: p[1], scale: K, color: "#2f9d5b" })
            : k === "car" ? G.car({ x: p[0], y: p[1], scale: K, color: "#2f6fd4" })
            : G.pedestrian({ x: p[0], y: p[1] + 11, angle: 90, scale: 1.5, color: "#7a4fc9" }); // střed postavy = poloha chodce
          var g = s("g", { class: "sf-bs-obj" + (k === st.sel ? " is-sel" : ""), "data-k": k });
          var r = k === "ped" ? 24 : Math.max(ob.w, ob.l) * PXM / 2 + 6;
          g.appendChild(s("circle", { cx: p[0], cy: p[1], r: r, class: "sf-bs-halo " + (v.n === 0 ? "bad" : v.n === v.of ? "good" : "part") }));
          g.appendChild(art);
          objLayer.appendChild(g);
        });
        svg.appendChild(objLayer);
        // výsledek
        var v = visibility(o);
        L.clear(out);
        var cls = v.n === 0 ? "bad" : v.n === v.of ? "good" : "bad";
        var msg = v.n === 0 ? o.name + ": řidič vás NEVIDÍ – jste v mrtvém úhlu."
          : v.n === v.of ? o.name + ": řidič vás vidí (" + v.via.join(", ") + ")."
          : o.name + ": řidič vidí jen část – snadno vás přehlédne.";
        out.appendChild(h("div", { class: "w-result " + cls, text: msg }));
      }

      function toLocal(ev) {
        var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        var m = svg.getScreenCTM(); if (!m) return null;
        var p = pt.matrixTransform(m.inverse());
        return [p.x / PXM - OX, p.y / PXM - OY];
      }
      function moveTo(o, x, y) {
        x = clamp(x, -6.5, 6.5); y = clamp(y, -6, 15.4);
        if (insideTruck(x, y)) return; // na kamion ne
        o.x = x; o.y = y;
      }
      svg.addEventListener("pointerdown", function (ev) {
        var t = ev.target.closest ? ev.target.closest(".sf-bs-obj") : null;
        var p = toLocal(ev); if (!p) return;
        if (t) { st.sel = t.getAttribute("data-k"); cSel.set(st.sel); }
        drag = { id: ev.pointerId };
        try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* nic */ }
        moveTo(OBJS[st.sel], p[0], p[1]); render();
        ev.preventDefault();
      });
      svg.addEventListener("pointermove", function (ev) {
        if (!drag || drag.id !== ev.pointerId) return;
        var p = toLocal(ev); if (!p) return;
        moveTo(OBJS[st.sel], p[0], p[1]); render();
      });
      function end() { drag = null; }
      svg.addEventListener("pointerup", end);
      svg.addEventListener("pointercancel", end);
      svg.addEventListener("keydown", function (ev) {
        var d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[ev.key];
        if (!d) return;
        ev.preventDefault();
        var o = OBJS[st.sel];
        moveTo(o, o.x + d[0], o.y + d[1]); render();
      });
      render();
    }
  });

  /* =====================================================================
   * 7) Kontrolky na palubní desce – kvíz
   * ===================================================================== */
  var ICON_COL = { green: "#39c06a", blue: "#4a86ff", amber: "#ff9d1c", red: "#f0473c" };
  /** Vlastní kresba kontrolky (100×100). kind: position|low|high|fogF|fogR|brake|gear|pads|bulb|abs|battery|oil */
  function dashIcon(kind, size) {
    var s = L.s;
    var color = { position: "green", low: "green", high: "blue", fogF: "green", fogR: "amber", brake: "red", gear: "red", pads: "red", bulb: "amber", abs: "amber", battery: "red", oil: "red" }[kind];
    var c = ICON_COL[color];
    var svg = s("svg", { viewBox: "0 0 100 100", width: size || 84, height: size || 84, class: "sf-dash-ico", role: "img", "aria-label": "Kontrolka" });
    svg.appendChild(s("rect", { x: 2, y: 2, width: 96, height: 96, rx: 18, fill: "#101317" }));
    svg.appendChild(s("rect", { x: 2, y: 2, width: 96, height: 96, rx: 18, fill: c, opacity: ".07" }));
    var g = s("g", { fill: "none", stroke: c, "stroke-width": 5, "stroke-linecap": "round", "stroke-linejoin": "round" });
    svg.appendChild(g);
    function P(d, extra) { var a = { d: d }; if (extra) for (var k in extra) a[k] = extra[k]; g.appendChild(s("path", a)); }
    var lampR = "M52 30 C80 30 80 70 52 70 Z";   // světlomet svítící doleva (rovná strana vlevo)
    var lampL = "M48 30 C20 30 20 70 48 70 Z";   // světlomet svítící doprava
    switch (kind) {
      case "position":
        P("M44 36 C30 36 30 64 44 64 Z"); P("M56 36 C70 36 70 64 56 64 Z");
        P("M28 38 L16 32 M27 50 H13 M28 62 L16 68"); P("M72 38 L84 32 M73 50 H87 M72 62 L84 68");
        break;
      case "low":
        P(lampR); [34, 43, 52, 61].forEach(function (y) { P("M44 " + y + " L22 " + (y + 7)); });
        break;
      case "high":
        P(lampR); [34, 42, 50, 58, 66].forEach(function (y) { P("M44 " + y + " H20"); });
        break;
      case "fogF":
        P(lampR); [36, 48, 60].forEach(function (y) { P("M44 " + y + " L22 " + (y + 6)); });
        P("M33 26 C27 36 39 44 33 52 C27 60 39 68 33 78", { "stroke-width": 4 });
        break;
      case "fogR":
        P(lampL); [36, 48, 60].forEach(function (y) { P("M56 " + y + " H80"); });
        P("M68 26 C62 36 74 44 68 52 C62 60 74 68 68 78", { "stroke-width": 4 });
        break;
      case "brake":
        g.appendChild(s("circle", { cx: 50, cy: 50, r: 22 }));
        P("M22 30 A30 30 0 0 0 22 70"); P("M78 30 A30 30 0 0 1 78 70");
        P("M50 38 V53", { "stroke-width": 7 }); g.appendChild(s("circle", { cx: 50, cy: 62, r: 3.6, fill: c, stroke: "none" }));
        break;
      case "pads":
        g.appendChild(s("circle", { cx: 50, cy: 50, r: 22 }));
        P("M22 30 A30 30 0 0 0 22 70", { "stroke-dasharray": "7 5" }); P("M78 30 A30 30 0 0 1 78 70", { "stroke-dasharray": "7 5" });
        break;
      case "gear":
        var d = "";
        for (var i = 0; i < 10; i++) {
          var a0 = i / 10 * Math.PI * 2, a1 = a0 + Math.PI / 10;
          var r1 = 30, r2 = 36;
          d += (i ? " L" : "M") + (50 + r2 * Math.cos(a0)).toFixed(1) + " " + (50 + r2 * Math.sin(a0)).toFixed(1) +
            " L" + (50 + r2 * Math.cos(a0 + 0.2)).toFixed(1) + " " + (50 + r2 * Math.sin(a0 + 0.2)).toFixed(1) +
            " L" + (50 + r1 * Math.cos(a1)).toFixed(1) + " " + (50 + r1 * Math.sin(a1)).toFixed(1) +
            " L" + (50 + r1 * Math.cos(a1 + 0.2)).toFixed(1) + " " + (50 + r1 * Math.sin(a1 + 0.2)).toFixed(1);
        }
        P(d + " Z", { "stroke-width": 4 });
        P("M50 36 V53", { "stroke-width": 7 }); g.appendChild(s("circle", { cx: 50, cy: 62, r: 3.6, fill: c, stroke: "none" }));
        break;
      case "bulb":
        P("M38 52 C30 44 34 28 50 28 C66 28 70 44 62 52 C58 56 58 60 58 64 H42 C42 60 42 56 38 52 Z", { "stroke-width": 4.5 });
        P("M43 71 H57 M45 77 H55", { "stroke-width": 4 });
        P("M50 36 V48", { "stroke-width": 5 }); g.appendChild(s("circle", { cx: 50, cy: 55, r: 2.8, fill: c, stroke: "none" }));
        P("M50 14 V20 M24 24 L29 29 M76 24 L71 29 M14 46 H20 M80 46 H86", { "stroke-width": 4 });
        break;
      case "abs":
        g.appendChild(s("circle", { cx: 50, cy: 50, r: 24 }));
        P("M22 30 A30 30 0 0 0 22 70"); P("M78 30 A30 30 0 0 1 78 70");
        g.appendChild(s("text", { x: 50, y: 57, "text-anchor": "middle", "font-size": 19, "font-weight": 800, fill: c, stroke: "none", "font-family": "system-ui, sans-serif", text: "ABS" }));
        break;
    }
    return svg;
  }

  L.widget("dashboard-lights", {
    title: "Kontrolky na palubní desce",
    mount: function (el, ctx) {
      var h = L.h;
      var INFO = {
        position: { name: "Obrysová světla", ask: "o rozsvícených obrysových světlech", note: "Zelená, dvě malé lampy svítící od sebe." },
        low: { name: "Potkávací světla", ask: "o rozsvícených potkávacích světlech", note: "Zelená, paprsky šikmo dolů." },
        high: { name: "Dálková světla", ask: "o rozsvícených dálkových světlech", note: "Jediná MODRÁ kontrolka světel, paprsky vodorovně." },
        fogF: { name: "Přední mlhová světla", ask: "o rozsvícených předních mlhových světlech", note: "Zelená, paprsky vlevo šikmo dolů, přeškrtnuté vlnovkou." },
        fogR: { name: "Zadní mlhové světlo", ask: "o rozsvícených zadních mlhových světlech", note: "Oranžová (žlutá), lampa svítí doprava, vodorovné paprsky s vlnovkou." },
        brake: { name: "Závada brzdového systému", ask: "o závadě brzdového systému", note: "Červená: kruh s vykřičníkem v „závorkách“. Zastavte a nepokračujte v jízdě." },
        gear: { name: "Porucha převodovky", note: "Ozubené kolo s vykřičníkem." },
        pads: { name: "Opotřebené brzdové destičky", note: "Kruh s přerušovanými „závorkami“, bez vykřičníku." },
        bulb: { name: "Porucha žárovky", note: "Žárovka s vykřičníkem." }
      };
      var ROUNDS = [
        { ask: "position", opts: ["position", "low", "high"] },
        { ask: "low", opts: ["low", "fogF", "high"] },
        { ask: "high", opts: ["high", "low", "fogR"] },
        { ask: "fogF", opts: ["fogF", "low", "fogR"] },
        { ask: "fogR", opts: ["fogR", "fogF", "bulb"] },
        { ask: "brake", opts: ["brake", "gear", "pads"] }
      ];
      var st = { mode: "quiz", i: 0, score: 0, answered: false, order: [] };
      var cMode = chips({ label: "", value: "quiz", items: [{ id: "quiz", label: "Kvíz jako v testu" }, { id: "learn", label: "Přehled kontrolek" }], onchange: function (id) { st.mode = id; render(); } });
      var body = h("div", { class: "sf-dash-body" });
      el.appendChild(h("div", { class: "sf-widget sf-dash" }, cMode.el, body,
        h("p", { class: "w-note", html: "Barvy: <b>zelená</b> = funkce je zapnutá, <b>modrá</b> = dálková světla, <b>oranžová</b> = upozornění (výjimka: zadní mlhové světlo je oranžové, i když jen svítí), <b>červená</b> = závada nebo nebezpečí – co nejdřív bezpečně zastavit. Kresby jsou zjednodušené." })));
      function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      function start() { st.i = 0; st.score = 0; st.answered = false; st.order = shuffle(ROUNDS).map(function (r) { return { ask: r.ask, opts: shuffle(r.opts) }; }); }
      start();

      function render() {
        L.clear(body);
        if (st.mode === "learn") {
          var grid = h("div", { class: "sf-dash-grid" });
          ["position", "low", "high", "fogF", "fogR", "brake", "pads", "gear", "bulb"].forEach(function (k) {
            grid.appendChild(h("figure", { class: "sf-dash-card" }, dashIcon(k, 72), h("figcaption", null, h("b", { text: INFO[k].name }), h("span", { text: INFO[k].note }))));
          });
          body.appendChild(grid);
          return;
        }
        if (st.i >= st.order.length) {
          body.appendChild(h("div", { class: "w-result " + (st.score === st.order.length ? "good" : "bad"), text: "Hotovo: " + st.score + " z " + st.order.length + " správně." }));
          var again = h("button", { type: "button", class: "btn small primary", text: "Znovu" });
          again.addEventListener("click", function () { start(); render(); });
          body.appendChild(h("div", { class: "sf-playrow" }, again));
          return;
        }
        var r = st.order[st.i];
        body.appendChild(h("p", { class: "sf-dash-q" }, h("small", { text: "Otázka " + (st.i + 1) + " z " + st.order.length }), h("b", { text: "Která kontrolka informuje řidiče " + INFO[r.ask].ask + "?" })));
        var row = h("div", { class: "sf-dash-opts" });
        var fb = h("div", { "aria-live": "polite" });
        r.opts.forEach(function (k, idx) {
          var b = h("button", { type: "button", class: "sf-dash-opt", "aria-label": "Možnost " + (idx + 1) }, dashIcon(k, 84), h("span", { class: "sf-dash-cap" }));
          b.addEventListener("click", function () {
            if (st.answered) return;
            st.answered = true;
            var ok = k === r.ask;
            if (ok) st.score++;
            Array.prototype.forEach.call(row.children, function (btn, j) {
              var kk = r.opts[j];
              btn.classList.add(kk === r.ask ? "is-ok" : (btn === b ? "is-bad" : "is-dim"));
              btn.querySelector(".sf-dash-cap").textContent = INFO[kk].name;
              btn.setAttribute("aria-label", INFO[kk].name + (kk === r.ask ? " – správně" : ""));
            });
            fb.appendChild(h("div", { class: "w-result " + (ok ? "good" : "bad"), text: (ok ? "Správně. " : "Chyba. ") + INFO[r.ask].note }));
            var next = h("button", { type: "button", class: "btn small primary", text: st.i + 1 < st.order.length ? "Další →" : "Výsledek" });
            next.addEventListener("click", function () { st.i++; st.answered = false; render(); });
            fb.appendChild(h("div", { class: "sf-playrow" }, next));
            next.focus();
          });
          row.appendChild(b);
        });
        body.appendChild(row);
        body.appendChild(fb);
      }
      render();
    }
  });

  /* =====================================================================
   * 8) Smyk: nedotáčivý a přetáčivý
   * ===================================================================== */
  L.widget("skid-recovery", {
    title: "Smyk – co udělat",
    mount: function (el, ctx) {
      var h = L.h, s = L.s, G = root.Gfx;
      var CASES = {
        over: {
          name: "Přetáčivý smyk", sub: "zadní kola ujíždějí ven",
          q: "Auto s pohonem zadních kol a manuální převodovkou: v zatáčce vám začne ujíždět záď. Co uděláte?",
          opts: [
            { id: "a", ok: true, text: "Sešlápnu spojku a natočím volant ve směru, kterým se pohybuje záď." },
            { id: "b", text: "Prudce zabrzdím a natočím volant ve směru, kterým se pohybuje záď." },
            { id: "c", text: "Přidám plyn a natočím volant ve směru, kterým se pohybuje záď." }
          ],
          why: "Sešlápnutím spojky přerušíte hnací sílu na zadních kolech, ta znovu získají přilnavost. Protipohybem volantu (ve směru pohybu zádi) auto srovnáte. Brzda i plyn by smyk zhoršily."
        },
        under: {
          name: "Nedotáčivý smyk", sub: "přední kola jedou rovně",
          q: "V zatáčce točíte volantem, ale auto jede dál rovně ven ze zatáčky. Co pomůže?",
          opts: [
            { id: "a", ok: true, text: "Uberu plyn a povolím natočení volantu, aby přední kola znovu chytila." },
            { id: "b", text: "Natočím volant ještě víc." },
            { id: "c", text: "Prudce přidám plyn." }
          ],
          why: "Přední kola ztratila přilnavost, protože jste do zatáčky vjeli moc rychle. Větší natočení volantu nepomůže. Uberte plyn a mírně povolte volant – kola se znovu „chytí“. Předcházejte tomu sníženou rychlostí před zatáčkou."
        }
      };
      var st = { c: "over", phase: 0, picked: null, anim: null };
      var cCase = chips({ label: "Typ smyku", value: st.c, items: [{ id: "over", label: "Přetáčivý", sub: "ujíždí záď" }, { id: "under", label: "Nedotáčivý", sub: "auto jede rovně" }], onchange: function (id) { st.c = id; st.picked = null; render(true); } });
      var W = 400, H = 260;
      var svg = svgRoot(W, H, "Zatáčka shora a dráha auta ve smyku");
      var qbox = h("div", { class: "sf-skid-q" });
      var replay = h("button", { type: "button", class: "btn small", text: "▶ Přehrát pohyb auta" });
      replay.addEventListener("click", function () { scene(st.picked ? (st.picked.ok ? "good" : "bad") : "start", true); });
      el.appendChild(h("div", { class: "sf-widget sf-skid" }, cCase.el,
        h("div", { class: "sf-skid-grid" }, h("div", { class: "sf-skid-left" }, h("div", { class: "w-stage sf-stage" }, svg), h("div", { class: "sf-playrow" }, replay)), qbox),
        h("p", { class: "w-note", text: "Smyku nejlépe předejdete přiměřenou rychlostí, správným a stejným tlakem v pneumatikách a dobrými tlumiči. Systém ESC (ESP) pomáhá stabilizovat vozidlo při začínajícím smyku – fyziku ale neošálí." })));

      function arc(f0, f1, r) { // body na oblouku zatáčky (střed 150,170), úhly ve stupních
        var d = "";
        for (var f = f0; f <= f1 + 0.01; f += 5) {
          var a = f * Math.PI / 180;
          d += (d ? " L" : "M") + (150 + r * Math.cos(a)).toFixed(1) + " " + (170 - r * Math.sin(a)).toFixed(1);
        }
        return d;
      }
      function onArc(f, r) { var a = f * Math.PI / 180; return [150 + r * Math.cos(a), 170 - r * Math.sin(a)]; }
      /* Pohyb auta je zadaný klíčovými polohami [čas 0–1, x, y, natočení]; mezi nimi se plynule prokládá.
       * axle: které kolo smýká (1 = zadní, −1 = přední) – podle něj se kreslí stopy pneumatik; slip = kdy smýká. */
      function K(t, f, r, ang) { var p = onArc(f, r); return [t, p[0], p[1], ang]; }
      var MOVES = {
        over: {
          start: { ms: 1900, slip: [.62, 1], keys: [[0, 271, 296, 0], [.42, 271, 196, 0], K(.68, 9, 121, -12), K(1, 25, 121, -62)] },
          good: { ms: 2100, slip: [0, .42], keys: [K(0, 25, 121, -62), K(.22, 40, 122, -72), K(.45, 57, 122, -54), K(.68, 76, 121, -84), [1, 104, 49, -90]] },
          bad: { ms: 1900, slip: [0, 1], keys: [K(0, 25, 121, -62), K(.28, 34, 129, -112), K(.6, 40, 147, -178), K(1, 42, 162, -215)] }, axle: 1
        },
        under: {
          start: { ms: 1900, slip: [.6, 1], keys: [[0, 271, 296, 0], [.45, 271, 186, 0], [.75, 274, 146, -5], [1, 280, 120, -12]] },
          good: { ms: 2100, slip: [0, .2], keys: [[0, 280, 120, -12], K(.3, 35, 130, -36), K(.62, 64, 124, -66), [1, 104, 49, -90]] },
          bad: { ms: 1700, slip: [0, 1], keys: [[0, 280, 120, -12], [.45, 294, 80, -16], [1, 320, 26, -20]] }, axle: -1
        }
      };
      var SC = 1.5;
      function poseAt(keys, t) { // kubické proložení s ohledem na nestejné rozestupy klíčů
        var i = 0;
        while (i < keys.length - 2 && keys[i + 1][0] < t) i++;
        var a = keys[i], b = keys[i + 1], h1 = b[0] - a[0], u = clamp((t - a[0]) / h1, 0, 1);
        function slope(j, c) {
          var p = keys[Math.max(0, j - 1)], q = keys[Math.min(keys.length - 1, j + 1)];
          return (q[c] - p[c]) / (q[0] - p[0]);
        }
        return [1, 2, 3].map(function (c) {
          var m0 = slope(i, c) * h1, m1 = slope(i + 1, c) * h1, u2 = u * u, u3 = u2 * u;
          return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * m1;
        });
      }
      function tyreMarks(mv, axle, t) { // stopy obou kol smýkající nápravy od začátku smyku do času t
        var d = ["", ""], t1 = Math.min(t, mv.slip[1]);
        for (var i = 0; i <= 36; i++) {
          var tt = mv.slip[0] + (t1 - mv.slip[0]) * i / 36;
          if (t1 <= mv.slip[0]) return "";
          var p = poseAt(mv.keys, tt), a = p[2] * Math.PI / 180;
          [-7.6, 7.6].forEach(function (wx, k) {
            var lx = wx * SC, ly = axle * 12.7 * SC;
            d[k] += (d[k] ? " L" : "M") + (p[0] + lx * Math.cos(a) - ly * Math.sin(a)).toFixed(1) + " " + (p[1] + lx * Math.sin(a) + ly * Math.cos(a)).toFixed(1);
          });
        }
        return d.join(" ");
      }
      /** variant: "start" | "good" | "bad"; levotočivá zatáčka, auto přijíždí zdola v pravém pruhu. */
      function scene(variant, play) {
        if (st.anim) { st.anim.stop(); st.anim = null; }
        L.clear(svg);
        svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "g-grass" }));
        L.append(svg, [G.tree({ x: 40, y: 178, r: 24, kind: 0 }), G.tree({ x: 96, y: 222, r: 19, kind: 1 }), G.tree({ x: 372, y: 226, r: 22, kind: 2 }), G.tree({ x: 366, y: 118, r: 17, kind: 3 }), G.tree({ x: 34, y: 236, r: 15, kind: 3 })]);
        var road = "M250 280 L250 170 " + arc(0, 90, 100).replace(/^M/, "L") + " L-10 70";
        [["sf-curve-verge", 92], ["sf-curve-road", 84], ["sf-curve-edge", 77], ["sf-curve-road", 73]].forEach(function (q) { svg.appendChild(s("path", { d: road, fill: "none", class: q[0], "stroke-width": q[1] })); });
        svg.appendChild(s("path", { d: road, fill: "none", class: "g-line", "stroke-dasharray": "16 12" }));
        svg.appendChild(s("path", { d: "M271 280 L271 170 " + arc(0, 90, 121).replace(/^M/, "L") + " L-10 49", class: "sf-skid-ideal" }));
        var M = MOVES[st.c], mv = M[variant], end = poseAt(mv.keys, 1);
        if (variant !== "start") svg.appendChild(s("path", { d: tyreMarks(M.start, M.axle, 1), class: "sf-tyre" }));
        var marks = s("path", { class: "sf-tyre" }), hints = s("g");
        var car = G.car({ x: end[0], y: end[1], angle: end[2], color: "#e8742a", scale: SC });
        L.append(svg, [marks, car, hints]);
        function put(t) {
          var p = poseAt(mv.keys, t);
          G.pose(car, p[0], p[1], p[2], SC);
          marks.setAttribute("d", tyreMarks(mv, M.axle, t));
        }
        function finish() {
          put(1);
          car.classList.remove("g-braking");
          if (variant !== "start") return;
          var r = -end[2] * Math.PI / 180, q = [end[0] + 20 * Math.sin(r), end[1] + 20 * Math.cos(r)]; // záď
          hints.appendChild(st.c === "over"
            ? G.route("M" + (q[0] + 4) + " " + (q[1] + 14) + " Q" + (q[0] + 32) + " " + (q[1] + 16) + " " + (q[0] + 38) + " " + (q[1] - 12), { color: "#ffd23c", width: 4 })
            : G.route("M" + (end[0] + 8) + " " + (end[1] - 32) + " L" + (end[0] + 26) + " " + (end[1] - 92), { color: "#ffd23c", width: 4, dashed: true }));
        }
        if (!play || reduced()) { finish(); return; }
        if (variant === "bad" && st.picked && /zabrzd/.test(st.picked.text)) car.classList.add("g-braking");
        st.anim = run(el, function (ms) {
          var k = Math.min(1, ms / mv.ms);
          put(variant === "good" ? k : variant === "bad" ? 1 - Math.pow(1 - k, 1.7) : k); // po chybě auto dojíždí a zpomaluje
          if (k >= 1) { finish(); return false; }
        });
      }

      function render(play) {
        var c = CASES[st.c];
        scene(st.picked ? (st.picked.ok ? "good" : "bad") : "start", play);
        L.clear(qbox);
        qbox.appendChild(h("p", { class: "sf-skid-text", text: c.q }));
        c.opts.forEach(function (o) {
          var b = h("button", { type: "button", class: "sf-ans" + (st.picked ? (o.ok ? " is-ok" : st.picked === o ? " is-bad" : " is-dim") : ""), text: o.text });
          b.addEventListener("click", function () { if (st.picked) return; st.picked = o; render(true); });
          qbox.appendChild(b);
        });
        if (st.picked) {
          qbox.appendChild(h("div", { class: "w-result " + (st.picked.ok ? "good" : "bad"), "aria-live": "polite", text: (st.picked.ok ? "Správně. " : "Takhle ne. ") + c.why }));
          var again = h("button", { type: "button", class: "btn small", text: "Zkusit znovu" });
          again.addEventListener("click", function () { st.picked = null; render(true); });
          qbox.appendChild(h("div", { class: "sf-playrow" }, again));
        }
      }
      render();
    }
  });

  // Pro obsah (figure) – vlastní kresby
  L.safeArt = { dashIcon: dashIcon, warnSign: warnSign };
})(typeof window !== "undefined" ? window : globalThis);
