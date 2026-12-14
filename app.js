/* Testy nanečisto – uživatelské rozhraní. Bez knihoven, funguje z file://. */
(function () {
  "use strict";

  var L = window.EtLogic;
  var ALL = Array.isArray(window.QUESTIONS) ? window.QUESTIONS : null;
  var app = document.getElementById("app");
  var footer = document.getElementById("footer");
  var groupPill = document.getElementById("groupPill");

  /* ---------- localStorage (vždy v try/catch) ---------- */
  var KEY_GROUP = "etesty.group", KEY_STATS = "etesty.stats.v1", KEY_PREFS = "etesty.prefs";
  var store = {
    get: function (k, def) {
      try { var v = window.localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    },
    remove: function (k) { try { window.localStorage.removeItem(k); } catch (e) { /* nic */ } }
  };

  var stats = store.get(KEY_STATS, {}) || {};
  if (typeof stats !== "object") stats = {};
  var prefs = Object.assign({ scope: "", order: "random", searchAll: false }, store.get(KEY_PREFS, {}) || {});
  var group = store.get(KEY_GROUP, "B");
  if (L.GROUPS.indexOf(group) === -1) group = "B";

  function saveStats() { store.set(KEY_STATS, stats); }
  function savePrefs() { store.set(KEY_PREFS, prefs); }

  /* ---------- Pomocníci ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
        else if (k === "html") el.innerHTML = v; // jen pro statické ikony z tohoto souboru
        else el.setAttribute(k, v === true ? "" : v);
      }
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function plural(n, one, few, many) {
    var a = Math.abs(n);
    return a === 1 ? one : (a >= 2 && a <= 4 ? few : many);
  }
  function fmtNum(n) { return Number(n).toLocaleString("cs-CZ"); }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function pct(x) { return x == null ? "–" : Math.round(x * 100) + " %"; }

  var ICON = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5.5-5.5 4 4 2.5-2.5 4.5 4.5"/><path d="M3 3l18 18" stroke-linecap="round"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="5" width="13" height="14" rx="3"/><path d="M16 10.5l5-3v9l-5-3z"/><path d="M3 3l18 18" stroke-linecap="round"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    practice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V6a2 2 0 0 1 2-2h12v13H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h12"/><path d="M9 9h5"/></svg>',
    retry: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
    learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/></svg>'
  };
  function icon(name, cls) { return h("span", { class: cls || "icon", "aria-hidden": "true", html: ICON[name] }); }

  /* ---------- Média ---------- */
  function missing(m, compact) {
    var isVideo = m.t === "video";
    return h("div", { class: "media-missing" + (compact ? " compact" : ""), role: "note" },
      h("span", { "aria-hidden": "true", html: isVideo ? ICON.video : ICON.image }),
      h("div", null,
        h("b", { text: (isVideo ? "Video" : "Obrázek") + " není k dispozici" }),
        h("code", { text: m.f })));
  }

  /** Rozměry média (m.w, m.h doplní build pro nasazení) – prohlížeč pak předem rezervuje místo a stránka neposkakuje. */
  function sizeMedia(el, m) {
    if (m.w && m.h) { el.setAttribute("width", m.w); el.setAttribute("height", m.h); }
  }

  /* Videa v seznamech se začnou stahovat, až když se blíží k zobrazení (obdoba loading="lazy" u obrázků). */
  var lazyVideos = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting && e.target.isConnected) return;
      lazyVideos.unobserve(e.target);
      if (!e.target.isConnected) return;
      e.target.src = e.target.getAttribute("data-src");
    });
  }, { rootMargin: "400px 0px" }) : null;

  /** inList: v seznamech (hledání, vyhodnocení) se video samo nespouští. */
  function mediaEl(m, inList) {
    var src = "media/" + m.f;
    var wrap = h("div", { class: "media" });
    var el;
    if (m.t === "video") {
      el = document.createElement("video");
      el.controls = true; el.muted = true; el.playsInline = true;
      el.setAttribute("playsinline", ""); el.setAttribute("muted", "");
      el.preload = "metadata";
      if (!inList) { el.autoplay = true; el.setAttribute("autoplay", ""); el.loop = true; }
    } else {
      el = document.createElement("img");
      el.alt = "Obrázek k otázce";
      el.decoding = "async";
      if (inList) el.loading = "lazy";
    }
    sizeMedia(el, m);
    el.addEventListener("error", function () {
      if (wrap.parentNode) wrap.parentNode.replaceChild(missing(m, false), wrap);
    });
    if (m.t === "video" && inList && lazyVideos) { el.setAttribute("data-src", src); lazyVideos.observe(el); }
    else el.src = src; // přímo na prvku, aby se chyba vyvolala na něm
    wrap.appendChild(el);
    return wrap;
  }

  function answerMedia(m) {
    var holder = h("span", null);
    var img = document.createElement("img");
    img.alt = "Obrázková odpověď";
    img.decoding = "async";
    sizeMedia(img, m);
    img.addEventListener("error", function () { holder.replaceChild(missing(m, true), img); });
    img.src = "media/" + m.f;
    holder.appendChild(img);
    return holder;
  }

  function questionHeader(q, extra) {
    return h("div", { class: "qmeta" },
      extra || null,
      h("span", { text: L.shortScope(q.scope) }),
      h("span", { text: q.pts + " " + plural(q.pts, "bod", "body", "bodů") }),
      h("span", { class: "code", text: q.code }));
  }

  /** Tlačítka odpovědí v daném (zamíchaném) pořadí answerId. */
  function answerList(q, order, onPick) {
    var byId = {};
    q.a.forEach(function (a) { byId[a.id] = a; });
    var buttons = {};
    var list = h("ol", { class: "answers", "aria-label": "Odpovědi" });
    order.forEach(function (id, i) {
      var a = byId[id];
      var body = h("span", { class: "body" });
      if (a.text) body.appendChild(h("span", { text: a.text }));
      if (a.m) body.appendChild(a.m.t === "video" ? mediaEl(a.m, true) : answerMedia(a.m));
      if (!a.text && !a.m) body.appendChild(h("span", { class: "muted", text: "(bez textu)" }));
      var btn = h(onPick ? "button" : "div", {
        class: "answer", type: onPick ? "button" : null, "data-answer": id,
        onclick: onPick ? function () { onPick(id); } : null
      }, h("span", { class: "key", text: String(i + 1) }), body, h("span", { class: "mark", "aria-hidden": "true" }));
      buttons[id] = btn;
      list.appendChild(h("li", null, btn));
    });
    return { el: list, buttons: buttons };
  }

  function setMark(btn, kind, label) {
    var mark = btn.querySelector(".mark");
    mark.innerHTML = kind ? ICON[kind] : "";
    var who = btn.querySelector(".who");
    if (who) who.remove();
    if (label) btn.querySelector(".body").insertBefore(h("span", { class: "who", text: label }), btn.querySelector(".body").firstChild);
  }

  /* ---------- Stav aplikace ---------- */
  var view = "home";
  var practice = null, exam = null, results = null;
  var timerId = null;

  function pool() { return ALL ? L.questionsForGroup(ALL, group) : []; }
  function mistakesPool() { return pool().filter(function (q) { return L.isMistake(stats[q.id]); }); }

  /* ---------- Adresy a historie ----------
   * Každá obrazovka má vlastní adresu (#/uceni/rules.speed …) a vlastní záznam v historii,
   * takže funguje tlačítko Zpět, gesto na touchpadu i Alt+←. Hash, protože web běží z file://. */
  var ROUTES = { home: "", learn: "uceni", search: "hledat", practice: "procvicovani", exam: "zkouska", results: "vysledky", selftest: "autotest" };
  var EXIT_EXAM_MSG = "Opravdu ukončit rozpracovanou zkoušku? Odpovědi se nevyhodnotí.";
  var navFresh = true;       // nová navigace → nahoru; Zpět/Vpřed → obnovit pozici
  var scrollMem = {};        // hash → scrollY
  var currentKey = null;

  function normHash(hh) { return hh && hh !== "#" && hh !== "#/" ? hh : "#/"; }
  function hashFor(v) {
    if (v === "topic") return "#/uceni/" + encodeURIComponent(topicState.id || "");
    return "#/" + (ROUTES[v] || "");
  }
  function parseHash(hh) {
    var raw = (hh || "").replace(/^#\/?/, "");
    var m;
    if ((m = /^uceni\/(.+)$/.exec(raw))) return { view: "topic", topic: decodeURIComponent(m[1]) };
    if ((m = /^t\/(.+)$/.exec(raw))) return { view: "topic", topic: decodeURIComponent(m[1]), legacy: true }; // starší odkazy
    if (raw === "learn") return { view: "learn", legacy: true };
    for (var k in ROUTES) if (ROUTES[k] === raw) return { view: k };
    return { view: "home" };
  }

  /** Přejde na obrazovku a přidá záznam do historie. opts.replace = nahradí aktuální záznam. */
  function go(v, opts) {
    opts = opts || {};
    if (exam && !exam.submitted && v !== "exam") {
      if (!window.confirm(EXIT_EXAM_MSG)) return;
      stopExam();
    }
    var target = hashFor(v);
    navFresh = true;
    if (normHash(location.hash) === target) { applyRoute(parseHash(target)); return; }
    if (opts.replace) location.replace(target); else location.hash = target;
  }

  function onHashChange() {
    var r = parseHash(location.hash);
    if (exam && !exam.submitted && r.view !== "exam") {
      if (!window.confirm(EXIT_EXAM_MSG)) { navFresh = false; location.hash = "#/zkouska"; return; }
      stopExam();
    }
    applyRoute(r);
  }

  /** Zobrazí obrazovku podle adresy; když k ní chybí stav (např. po obnovení stránky), přesměruje. */
  function applyRoute(r) {
    var fallback = null;
    if (r.view === "practice" && !practice) fallback = "#/";
    else if (r.view === "exam" && (!exam || exam.submitted)) fallback = results ? "#/vysledky" : "#/";
    else if (r.view === "results" && !results) fallback = "#/";
    else if ((r.view === "learn" || r.view === "topic") && !LN) fallback = "#/";
    else if (r.view === "topic" && !LN.topicById(r.topic)) fallback = "#/uceni";
    if (!fallback && r.legacy) fallback = r.view === "topic" ? "#/uceni/" + encodeURIComponent(r.topic) : "#/uceni";
    if (fallback) { location.replace(fallback); if (normHash(location.hash) === fallback) applyRoute(parseHash(fallback)); return; }
    if (r.view === "topic" && topicState.id !== r.topic) topicState = { id: r.topic, fromPractice: false };
    view = r.view;
    currentKey = normHash(location.hash);
    render();
    window.scrollTo(0, navFresh ? 0 : (scrollMem[currentKey] || 0));
    navFresh = false;
  }

  var scrollRaf = 0;
  window.addEventListener("scroll", function () {
    if (scrollRaf) return;
    scrollRaf = window.requestAnimationFrame(function () {
      scrollRaf = 0;
      if (!currentKey || ((view === "learn" || view === "topic") && !learnReady())) return; // krátká stránka „Načítám…“ by přepsala uloženou pozici
      scrollMem[currentKey] = window.scrollY;
    });
  }, { passive: true });

  function render() {
    groupPill.textContent = group;
    document.querySelectorAll("[data-nav]").forEach(function (b) {
      var nv = b.getAttribute("data-nav");
      if (nv === view || (nv === "learn" && view === "topic")) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    clear(app);
    if (lazyVideos) lazyVideos.disconnect(); // videa z předchozí obrazovky už nejsou v dokumentu
    if (!ALL) { renderNoData(); renderFooter(); return; }
    if (view === "home") renderHome();
    else if (view === "practice") renderPractice();
    else if (view === "exam") renderExam();
    else if (view === "results") renderResults();
    else if (view === "search") renderSearch();
    else if (view === "selftest") renderSelfTest();
    else if ((view === "learn" || view === "topic") && !learnReady()) renderLearnLoading();
    else if (view === "learn") renderLearn();
    else if (view === "topic") renderTopic();
    renderFooter();
  }

  function renderNoData() {
    app.appendChild(h("div", { class: "hero" }, h("h1", { text: "Chybí data s otázkami" })));
    app.appendChild(h("div", { class: "notice" },
      h("p", null, "Soubor ", h("code", { text: "data.js" }), " nebyl nalezen. Ve složce s webem spusťte:"),
      h("p", null, h("code", { text: "python3 build_data.py" })),
      h("p", null, "a potom stránku obnovte.")));
  }

  function renderFooter() {
    clear(footer);
    footer.appendChild(h("span", { text: ALL ? fmtNum(ALL.length) + " otázek v datech. Osobní studijní pomůcka, ne oficiální test." : "" }));
    footer.appendChild(h("button", { class: "linkbtn", type: "button", text: "Autotest", onclick: function () { go("selftest"); } }));
  }

  /* ---------- Úvod ---------- */
  function renderHome() {
    var qs = pool();
    var counts = {};
    L.GROUPS.forEach(function (g) { counts[g] = L.questionsForGroup(ALL, g).length; });

    app.appendChild(h("div", { class: "hero" },
      h("h1", { text: "Příprava na teoretickou zkoušku" }),
      h("p", { text: "Procvičujte otázky z pravidel provozu, zkuste si test nanečisto a opakujte, co vám nejde. Funguje bez internetu." })));

    // Skupina
    var groups = h("div", { class: "groups", role: "group", "aria-label": "Skupina řidičského oprávnění" });
    L.GROUPS.forEach(function (g) {
      groups.appendChild(h("button", {
        type: "button", class: "group-btn" + (counts[g] ? "" : " empty"), "aria-pressed": g === group ? "true" : "false",
        title: counts[g] ? fmtNum(counts[g]) + " otázek" : "Žádné otázky v datech",
        onclick: function () { group = g; store.set(KEY_GROUP, g); render(); }
      }, g, h("small", { text: counts[g] ? fmtNum(counts[g]) : "—" })));
    });
    app.appendChild(h("section", { class: "section" },
      h("div", { class: "section-head" }, h("h2", { text: "Skupina oprávnění" }), h("span", { class: "muted", text: fmtNum(qs.length) + " " + plural(qs.length, "otázka", "otázky", "otázek") })),
      groups));

    if (!qs.length) {
      app.appendChild(h("div", { class: "notice" }, h("strong", { text: "Pro skupinu " + group + " zatím nejsou v datech žádné otázky." }),
        " Zvolte jinou skupinu, nebo doplňte questions.json a znovu spusťte python3 build_data.py."));
      return;
    }

    var modes = h("div", { class: "modes" });

    // Učení
    if (window.Learn) {
      var weak = weakTopics(qs, 3);
      modes.appendChild(h("div", { class: "card mode wide learn-mode" },
        h("h2", null, icon("learn"), "Učení"),
        h("p", { text: "Pravidla, značky a situace vysvětlené krátce a s interaktivními ukázkami. Ke každému tématu patří jeho otázky." }),
        weak.length ? h("p", { class: "learn-weak-line" }, "Nejvíc chyb máte v tématech: ",
          weak.map(function (w, i) {
            return [i ? ", " : "", h("button", { class: "linkbtn", type: "button", text: w.topic.title, onclick: function () { openTopic(w.topic.id); } })];
          })) : null,
        h("button", { class: "btn primary", type: "button", text: "Otevřít Učení", onclick: function () { go("learn"); } })));
    }

    // Zkouška
    var examCheck = L.buildExam(ALL, group);
    modes.appendChild(h("div", { class: "card mode" },
      h("h2", null, icon("exam"), "Zkouška nanečisto"),
      h("ul", { class: "facts" },
        h("li", null, h("b", { text: "25" }), " otázek"),
        h("li", null, h("b", { text: "30" }), " minut"),
        h("li", null, "k úspěchu ", h("b", { text: "43" }), " z 50 bodů")),
      examCheck.error ? h("p", { class: "muted", text: examCheck.error }) : h("p", { text: "Bez nápovědy, jako u skutečné zkoušky. Vyhodnocení až na konci." }),
      h("button", { class: "btn primary", type: "button", disabled: !!examCheck.error, text: "Spustit zkoušku", onclick: startExam })));

    // Chybné otázky
    var wrong = mistakesPool();
    modes.appendChild(h("div", { class: "card mode" },
      h("h2", null, icon("retry"), "Chybné otázky"),
      h("p", { text: wrong.length
        ? wrong.length + " " + plural(wrong.length, "otázka, kterou jste naposledy zodpověděli", "otázky, které jste naposledy zodpověděli", "otázek, které jste naposledy zodpověděli") + " špatně."
        : "Zatím žádné. Otázky, ve kterých chybujete, se tu objeví k opakování." }),
      h("button", { class: "btn", type: "button", disabled: !wrong.length, text: "Opakovat chyby",
        onclick: function () { startPractice(L.shuffle(wrong), "Chybné otázky", "mistakes"); } })));

    // Procvičování
    var scopeSel = h("select", { class: "select", id: "scopeSel" },
      h("option", { value: "", text: "Všechny okruhy (" + fmtNum(qs.length) + ")" }));
    L.EXAM_PLAN.forEach(function (p) {
      var n = qs.filter(function (q) { return q.scope === p.scope; }).length;
      scopeSel.appendChild(h("option", { value: p.scope, text: p.short + " (" + n + ")", disabled: !n }));
    });
    scopeSel.value = prefs.scope || "";
    scopeSel.addEventListener("change", function () { prefs.scope = scopeSel.value; savePrefs(); });
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Pořadí otázek" });
    [["random", "Náhodně"], ["ordered", "Popořadě"]].forEach(function (o) {
      seg.appendChild(h("button", { type: "button", "aria-pressed": prefs.order === o[0] ? "true" : "false", text: o[1],
        onclick: function () {
          prefs.order = o[0]; savePrefs();
          seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b === this ? "true" : "false"); }, this);
        } }));
    });
    modes.appendChild(h("div", { class: "card mode wide" },
      h("h2", null, icon("practice"), "Procvičování"),
      h("p", { text: "Otázky jedna po druhé s okamžitou kontrolou. Správná odpověď se zbarví zeleně, chybná červeně." }),
      h("div", { class: "practice-opts" },
        h("label", { class: "field", for: "scopeSel" }, "Okruh", scopeSel),
        h("div", { class: "field" }, h("span", { text: "Pořadí" }), seg)),
      h("button", { class: "btn primary", type: "button", text: "Začít procvičovat", onclick: function () {
        var list = qs.filter(function (q) { return !prefs.scope || q.scope === prefs.scope; });
        if (!list.length) return;
        if (prefs.order === "random") list = L.shuffle(list);
        else list = list.slice().sort(function (a, b) { return a.code < b.code ? -1 : a.code > b.code ? 1 : 0; });
        startPractice(list, prefs.scope ? L.shortScope(prefs.scope) : "Všechny okruhy", "practice");
      } })));

    app.appendChild(h("section", { class: "section" }, modes));

    // Statistiky
    var rows = L.sectionStats(qs, stats);
    var totR = 0, totW = 0, totSeen = 0;
    var box = h("div", { class: "card stats" });
    rows.forEach(function (r) {
      totR += r.right; totW += r.wrong; totSeen += r.seen;
      box.appendChild(statRow(r.short, r.seen + " / " + r.total + " procvičeno", r.rate, false));
    });
    box.appendChild(statRow("Celkem", totSeen + " / " + qs.length + " procvičeno · " + fmtNum(totR + totW) + " odpovědí", totR + totW ? totR / (totR + totW) : null, true));
    app.appendChild(h("section", { class: "section" },
      h("div", { class: "section-head" },
        h("h2", { text: "Úspěšnost podle okruhů" }),
        h("button", { class: "btn ghost small danger", type: "button", text: "Vynulovat statistiky", onclick: function () {
          if (!window.confirm("Smazat všechny statistiky a seznam chybných otázek?")) return;
          stats = {}; store.remove(KEY_STATS); render();
        } })),
      box));
  }

  function statRow(name, sub, rate, total) {
    var cls = rate == null ? "" : rate < 0.6 ? " low" : rate < 0.86 ? " mid" : "";
    return h("div", { class: "stat-row" + (total ? " total" : "") },
      h("div", { class: "stat-name" }, name, h("span", { class: "stat-sub", text: sub })),
      h("div", { class: "bar" + cls, role: "presentation" }, h("i", { style: "width:" + (rate == null ? 0 : Math.round(rate * 100)) + "%" })),
      h("div", { class: "stat-val", text: pct(rate) }));
  }

  /* ---------- Procvičování a chybné otázky ---------- */
  function startPractice(list, title, mode) {
    practice = { list: list, title: title, mode: mode, i: 0, order: null, picked: null, right: 0, wrong: 0, done: false };
    openPracticeQuestion(0);
    go("practice");
  }

  function openPracticeQuestion(i) {
    practice.i = i;
    practice.order = L.answerOrder(practice.list[i]); // nové zamíchání při každém otevření
    practice.picked = null;
    practice.done = false;
  }

  var practiceUI = null;

  function renderPractice() {
    var p = practice;
    if (p.done) return renderPracticeDone();
    var q = p.list[p.i];
    var n = p.list.length;

    app.appendChild(h("div", { class: "qtop" },
      h("div", { class: "qtop-left" },
        h("button", { class: "btn ghost small", type: "button", text: "← Konec", onclick: function () { go("home"); } }),
        h("span", { class: "progress-text", text: (p.i + 1) + " / " + fmtNum(n) })),
      h("span", { class: "tally", "aria-label": "Správně " + p.right + ", špatně " + p.wrong },
        h("span", { class: "g", text: "✓ " + p.right }), h("span", { class: "b", text: "✗ " + p.wrong }))));
    app.appendChild(h("div", { class: "progress" }, h("i", { style: "width:" + ((p.i + 1) / n * 100) + "%" })));

    var card = h("article", { class: "card question" });
    card.appendChild(questionHeader(q, h("span", { class: "tag", text: p.title })));
    card.appendChild(h("p", { class: "qtext", text: q.text }));
    if (q.m) card.appendChild(mediaEl(q.m, false));
    var al = answerList(q, p.order, practicePick);
    card.appendChild(al.el);
    var fb = h("div", { "aria-live": "polite" });
    card.appendChild(fb);
    var nextBtn = h("button", { class: "btn primary", type: "button", text: p.i === n - 1 ? "Dokončit" : "Další →", onclick: practiceNext });
    card.appendChild(h("div", { class: "qnav" },
      h("button", { class: "btn", type: "button", text: "← Předchozí", disabled: p.i === 0, onclick: practicePrev }),
      nextBtn));
    app.appendChild(card);
    app.appendChild(h("p", { class: "kbd-hint" }, h("kbd", { text: "1" }), "–", h("kbd", { text: "3" }), " výběr odpovědi · ",
      h("kbd", { text: "Enter" }), " / ", h("kbd", { text: "→" }), " další · ", h("kbd", { text: "←" }), " zpět"));

    practiceUI = { buttons: al.buttons, fb: fb, nextBtn: nextBtn, q: q };
    if (p.picked != null) showPracticeResult(p.picked);
  }

  function practicePick(id) {
    var p = practice, ui = practiceUI;
    if (!ui || p.picked != null) return;
    var q = ui.q;
    p.picked = id;
    var ok = id === q.ok; // správnost podle answerId
    if (ok) p.right++; else p.wrong++;
    L.record(stats, q.id, ok); saveStats();
    showPracticeResult(id);
    var tally = app.querySelector(".tally");
    if (tally) { tally.querySelector(".g").textContent = "✓ " + p.right; tally.querySelector(".b").textContent = "✗ " + p.wrong; }
    ui.nextBtn.focus({ preventScroll: true });
  }

  /** Obarví odpovědi a ukáže zpětnou vazbu (i po návratu z tématu Učení). */
  function showPracticeResult(id) {
    var ui = practiceUI, q = ui.q;
    var ok = id === q.ok;
    Object.keys(ui.buttons).forEach(function (k) {
      var b = ui.buttons[k], aid = Number(k);
      b.disabled = true;
      if (aid === q.ok) { b.classList.add("correct"); setMark(b, "check"); }
      else if (aid === id) { b.classList.add("wrong"); setMark(b, "cross"); }
      else b.classList.add("dim");
    });
    clear(ui.fb);
    ui.fb.appendChild(h("div", { class: "feedback " + (ok ? "good" : "bad") },
      h("span", { "aria-hidden": "true", html: ok ? ICON.check : ICON.cross }),
      ok ? "Správně!" : "Špatně. Správná odpověď je označena zeleně."));
    var why = whyLinks(q, true);
    if (why) ui.fb.appendChild(why);
  }

  function practiceNext() {
    var p = practice;
    if (p.i < p.list.length - 1) openPracticeQuestion(p.i + 1);
    else p.done = true;
    render(); window.scrollTo(0, 0);
  }
  function practicePrev() {
    var p = practice;
    if (p.done) { p.done = false; openPracticeQuestion(p.i); render(); return; }
    if (p.i > 0) { openPracticeQuestion(p.i - 1); render(); window.scrollTo(0, 0); }
  }

  function renderPracticeDone() {
    var p = practice, total = p.right + p.wrong;
    app.appendChild(h("div", { class: "card verdict " + (total && p.wrong === 0 ? "pass" : "") },
      h("h1", { text: p.mode === "mistakes" ? "Opakování chyb dokončeno" : "Procvičování dokončeno" }),
      h("div", { class: "score" }, String(p.right), h("small", { text: " / " + total })),
      h("p", { class: "muted", text: total ? "správných odpovědí (" + pct(p.right / total) + ")" : "Nezodpověděli jste žádnou otázku." }),
      h("div", { class: "btn-row" },
        mistakesPool().length ? h("button", { class: "btn primary", type: "button", text: "Opakovat chyby (" + mistakesPool().length + ")",
          onclick: function () { startPractice(L.shuffle(mistakesPool()), "Chybné otázky", "mistakes"); } }) : null,
        h("button", { class: "btn", type: "button", text: "Domů", onclick: function () { go("home"); } }))));
  }

  /* ---------- Zkouška ---------- */
  function startExam() {
    var built = L.buildExam(ALL, group);
    if (built.error) { window.alert(built.error); return; }
    stopExam();
    exam = {
      group: group, questions: built.questions, orders: built.orders, // pořadí odpovědí pevné po celou zkoušku
      answers: {}, i: 0, startedAt: Date.now(), deadline: Date.now() + L.EXAM_SECONDS * 1000, submitted: false
    };
    timerId = window.setInterval(tick, 250);
    go("exam");
  }

  function stopExam() {
    if (timerId) { window.clearInterval(timerId); timerId = null; }
    if (exam && !exam.submitted) exam = null;
  }

  var examUI = null;

  function tick() {
    if (!exam || exam.submitted) return;
    var left = (exam.deadline - Date.now()) / 1000;
    if (examUI && examUI.timer) {
      examUI.timerText.textContent = fmtTime(Math.ceil(left));
      examUI.timer.classList.toggle("low", left <= 300);
    }
    if (left <= 0) submitExam(true);
  }

  function renderExam() {
    var e = exam;
    if (!e) { go("home", { replace: true }); return; }
    var q = e.questions[e.i];
    var timerText = h("span", { text: fmtTime(Math.ceil((e.deadline - Date.now()) / 1000)) });
    var timer = h("div", { class: "timer", role: "timer", "aria-label": "Zbývající čas" }, h("span", { "aria-hidden": "true", html: ICON.clock }), timerText);
    var answeredCount = h("span", { class: "answered-count" });
    app.appendChild(h("div", { class: "exam-bar" },
      h("div", { class: "qtop-left" }, timer, answeredCount),
      h("button", { class: "btn primary small", type: "button", text: "Vyhodnotit", onclick: function () { submitExam(false); } })));

    var card = h("article", { class: "card question" });
    card.appendChild(questionHeader(q, h("span", { class: "tag", text: "Otázka " + (e.i + 1) + " z " + e.questions.length })));
    card.appendChild(h("p", { class: "qtext", text: q.text }));
    if (q.m) card.appendChild(mediaEl(q.m, false));
    var al = answerList(q, e.orders[q.id], examPick);
    card.appendChild(al.el);
    card.appendChild(h("div", { class: "qnav" },
      h("button", { class: "btn", type: "button", text: "← Předchozí", disabled: e.i === 0, onclick: function () { examGo(e.i - 1); } }),
      e.i < e.questions.length - 1
        ? h("button", { class: "btn primary", type: "button", text: "Další →", onclick: function () { examGo(e.i + 1); } })
        : h("button", { class: "btn primary", type: "button", text: "Vyhodnotit", onclick: function () { submitExam(false); } })));
    app.appendChild(card);

    var grid = h("nav", { class: "grid", "aria-label": "Přehled otázek" });
    var cells = e.questions.map(function (qq, idx) {
      var c = h("button", { type: "button", class: "cell", text: String(idx + 1), onclick: function () { examGo(idx); } });
      grid.appendChild(c);
      return c;
    });
    app.appendChild(grid);
    app.appendChild(h("div", { class: "legend" },
      h("span", { class: "l-done", text: "zodpovězeno" }), h("span", { text: "nezodpovězeno" }), h("span", { class: "l-cur", text: "aktuální" })));
    app.appendChild(h("p", { class: "kbd-hint" }, h("kbd", { text: "1" }), "–", h("kbd", { text: "3" }), " výběr · ",
      h("kbd", { text: "Enter" }), " / ", h("kbd", { text: "→" }), " další · ", h("kbd", { text: "←" }), " zpět"));

    examUI = { timer: timer, timerText: timerText, buttons: al.buttons, cells: cells, answeredCount: answeredCount, q: q };
    refreshExamState();
    tick();
  }

  function refreshExamState() {
    var e = exam, ui = examUI;
    var pick = e.answers[ui.q.id];
    Object.keys(ui.buttons).forEach(function (k) {
      var b = ui.buttons[k], sel = Number(k) === pick;
      b.classList.toggle("selected", sel);
      b.setAttribute("aria-pressed", sel ? "true" : "false");
    });
    var answered = 0;
    ui.cells.forEach(function (c, idx) {
      var done = e.answers[e.questions[idx].id] != null;
      if (done) answered++;
      c.classList.toggle("done", done);
      c.classList.toggle("current", idx === e.i);
      c.setAttribute("aria-label", "Otázka " + (idx + 1) + (done ? ", zodpovězeno" : ", nezodpovězeno"));
      if (idx === e.i) c.setAttribute("aria-current", "step"); else c.removeAttribute("aria-current");
    });
    clear(ui.answeredCount);
    append(ui.answeredCount, [h("b", { text: answered + " / " + e.questions.length }), h("span", { class: "hide-sm", text: " zodpovězeno" })]);
  }

  function examPick(id) {
    if (!exam || exam.submitted) return;
    exam.answers[examUI.q.id] = id;
    refreshExamState();
  }

  function examGo(i) {
    if (!exam || i < 0 || i >= exam.questions.length) return;
    exam.i = i;
    render(); window.scrollTo(0, 0);
  }

  function submitExam(timedOut) {
    var e = exam;
    if (!e || e.submitted) return;
    if (!timedOut) {
      var missingN = e.questions.filter(function (q) { return e.answers[q.id] == null; }).length;
      var msg = missingN
        ? "Nezodpověděli jste " + missingN + " " + plural(missingN, "otázku", "otázky", "otázek") + ". Opravdu vyhodnotit?"
        : "Vyhodnotit zkoušku?";
      if (!window.confirm(msg)) return;
    }
    e.submitted = true;
    if (timerId) { window.clearInterval(timerId); timerId = null; }
    var used = Math.min(L.EXAM_SECONDS, (Date.now() - e.startedAt) / 1000);
    var score = L.scoreExam(e.questions, e.answers);
    // Do statistik se počítají jen zodpovězené otázky.
    e.questions.forEach(function (q) {
      var pick = e.answers[q.id];
      if (pick != null) L.record(stats, q.id, pick === q.ok);
    });
    saveStats();
    var reviewOrders = {};
    e.questions.forEach(function (q) { reviewOrders[q.id] = L.answerOrder(q); }); // při vyhodnocení znovu zamíchat
    results = { exam: e, score: score, used: used, timedOut: timedOut, orders: reviewOrders, onlyWrong: false };
    exam = null;
    go("results", { replace: true }); // zkouška už neexistuje – Zpět z výsledků vede tam, odkud se zkouška spustila
  }

  /* ---------- Výsledky ---------- */
  function renderResults() {
    var r = results;
    if (!r) { go("home", { replace: true }); return; }
    var s = r.score, e = r.exam;
    app.appendChild(h("div", { class: "card verdict " + (s.passed ? "pass" : "fail") },
      h("span", { class: "badge" }, h("span", { "aria-hidden": "true", html: s.passed ? ICON.check : ICON.cross }), s.passed ? "Zkouška splněna" : "Zkouška nesplněna"),
      h("div", { class: "score" }, String(s.points), h("small", { text: " / " + s.max + " bodů" })),
      h("div", { class: "verdict-facts" },
        h("span", null, "k úspěchu ", h("b", { text: String(L.EXAM_PASS_POINTS) }), " bodů"),
        h("span", null, "správně ", h("b", { text: s.correct + " / " + s.total })),
        h("span", null, "čas ", h("b", { text: fmtTime(r.used) }), " z 30:00"),
        r.timedOut ? h("span", null, h("b", { text: "čas vypršel" })) : null),
      h("div", { class: "btn-row" },
        h("button", { class: "btn primary", type: "button", text: "Nová zkouška", onclick: startExam }),
        s.correct < s.total ? h("button", { class: "btn", type: "button", text: "Procvičit chyby z testu", onclick: function () {
          var wrong = e.questions.filter(function (q) { return e.answers[q.id] !== q.ok; });
          startPractice(L.shuffle(wrong), "Chyby ze zkoušky", "mistakes");
        } }) : null,
        h("button", { class: "btn ghost", type: "button", text: "Domů", onclick: function () { go("home"); } }))));

    // Mřížka výsledků
    var grid = h("div", { class: "grid", "aria-label": "Přehled výsledků" });
    e.questions.forEach(function (q, idx) {
      var pick = e.answers[q.id];
      var cls = pick == null ? "r-none" : pick === q.ok ? "r-ok" : "r-bad";
      grid.appendChild(h("button", { type: "button", class: "cell " + cls, text: String(idx + 1), onclick: function () {
        var t = document.getElementById("rv-" + idx);
        if (!t && r.onlyWrong) { r.onlyWrong = false; render(); t = document.getElementById("rv-" + idx); }
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      } }));
    });

    var seg = h("div", { class: "seg", role: "group", "aria-label": "Filtr" });
    [[false, "Všechny otázky"], [true, "Jen chyby"]].forEach(function (o) {
      seg.appendChild(h("button", { type: "button", "aria-pressed": r.onlyWrong === o[0] ? "true" : "false", text: o[1],
        onclick: function () { r.onlyWrong = o[0]; render(); } }));
    });
    app.appendChild(h("section", { class: "section" },
      h("div", { class: "section-head" }, h("h2", { text: "Přehled odpovědí" }), seg), grid));

    e.questions.forEach(function (q, idx) {
      var pick = e.answers[q.id];
      var ok = pick === q.ok;
      if (r.onlyWrong && ok) return;
      var card = h("article", { class: "card question review-item", id: "rv-" + idx });
      card.appendChild(h("div", { class: "review-head" },
        h("span", { class: "review-num", text: "Otázka " + (idx + 1) }),
        h("span", { class: "pts " + (pick == null ? "none" : ok ? "ok" : "bad"),
          text: pick == null ? "Nezodpovězeno · 0 b." : ok ? "+" + q.pts + " " + plural(q.pts, "bod", "body", "bodů") : "Špatně · 0 b." })));
      card.appendChild(questionHeader(q));
      card.appendChild(h("p", { class: "qtext", text: q.text }));
      if (q.m) card.appendChild(mediaEl(q.m, true));
      var al = answerList(q, r.orders[q.id], null);
      Object.keys(al.buttons).forEach(function (k) {
        var b = al.buttons[k], aid = Number(k);
        if (aid === q.ok) { b.classList.add("correct"); setMark(b, "check", aid === pick ? "Vaše odpověď · správná" : "Správná odpověď"); }
        else if (aid === pick) { b.classList.add("wrong"); setMark(b, "cross", "Vaše odpověď"); }
        else b.classList.add("dim");
      });
      card.appendChild(al.el);
      if (!ok) { var why = whyLinks(q, false); if (why) card.appendChild(why); }
      app.appendChild(card);
    });
  }

  /* ---------- Hledání ---------- */
  var searchState = { query: "", limit: 30 };
  var searchTimer = null;

  function renderSearch() {
    app.appendChild(h("div", { class: "hero" }, h("h1", { text: "Hledat v otázkách" }),
      h("p", { text: "Hledá v otázkách i odpovědích, diakritiku nemusíte psát." })));
    var input = h("input", { class: "search-input", type: "search", placeholder: "např. křižovatka, chodec, alkohol…", "aria-label": "Hledaný text", autocomplete: "off", spellcheck: "false" });
    input.value = searchState.query;
    var allBox = h("input", { type: "checkbox" });
    allBox.checked = !!prefs.searchAll;
    var meta = h("div", { class: "search-meta" });
    var out = h("div", { "aria-live": "polite" });
    app.appendChild(h("div", { class: "search-box" }, h("span", { "aria-hidden": "true", html: ICON.search }), input));
    app.appendChild(meta);
    app.appendChild(out);

    function run() {
      searchState.query = input.value;
      var list = prefs.searchAll ? ALL : pool();
      var res = searchState.query.trim().length >= 2 ? L.search(list, searchState.query) : null;
      clear(meta); clear(out);
      meta.appendChild(h("span", { text: res ? fmtNum(res.length) + " " + plural(res.length, "nalezená otázka", "nalezené otázky", "nalezených otázek") : "Zadejte alespoň 2 znaky." }));
      meta.appendChild(h("label", { class: "check" }, allBox, "Všechny skupiny (ne jen " + group + ")"));
      if (!res) return;
      if (!res.length) {
        out.appendChild(h("div", { class: "empty-state" }, h("div", { "aria-hidden": "true", html: ICON.search }), h("p", { text: "Nic nenalezeno. Zkuste jiné slovo." })));
        return;
      }
      var words = L.normalize(searchState.query).split(" ").filter(Boolean);
      res.slice(0, searchState.limit).forEach(function (q) { out.appendChild(searchResult(q, words)); });
      if (res.length > searchState.limit) {
        out.appendChild(h("div", { class: "btn-row", style: "justify-content:center;margin-top:16px" },
          h("button", { class: "btn", type: "button", text: "Zobrazit další (" + Math.min(30, res.length - searchState.limit) + ")",
            onclick: function () { searchState.limit += 30; run(); } })));
      }
    }
    input.addEventListener("input", function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () { searchState.limit = 30; run(); }, 160);
    });
    allBox.addEventListener("change", function () { prefs.searchAll = allBox.checked; savePrefs(); searchState.limit = 30; run(); });
    run();
    window.setTimeout(function () { input.focus(); }, 0);
  }

  /** Zvýraznění shod bez innerHTML: porovnává se text bez diakritiky, znak po znaku. */
  function highlight(text, words) {
    var frag = document.createDocumentFragment();
    if (!words.length || !text) { frag.appendChild(document.createTextNode(text)); return frag; }
    var map = [], norm = "";
    for (var i = 0; i < text.length; i++) {
      var n = text[i].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      if (/\s/.test(n)) n = " ";
      for (var j = 0; j < n.length; j++) { norm += n[j]; map.push(i); }
    }
    var marks = new Array(text.length).fill(false);
    words.forEach(function (w) {
      var from = 0, at;
      while ((at = norm.indexOf(w, from)) !== -1) {
        for (var k = at; k < at + w.length; k++) marks[map[k]] = true;
        from = at + w.length;
      }
    });
    var buf = "", on = false;
    function flush() {
      if (!buf) return;
      frag.appendChild(on ? h("mark", { text: buf }) : document.createTextNode(buf));
      buf = "";
    }
    for (var c = 0; c < text.length; c++) {
      if (marks[c] !== on) { flush(); on = marks[c]; }
      buf += text[c];
    }
    flush();
    return frag;
  }

  function searchResult(q, words) {
    var card = h("article", { class: "card question result" });
    card.appendChild(questionHeader(q, h("span", { class: "tag", text: q.cats.join(" · ") })));
    var qt = h("p", { class: "qtext" }); qt.appendChild(highlight(q.text, words));
    card.appendChild(qt);
    if (q.m) card.appendChild(mediaEl(q.m, true));
    var al = answerList(q, L.answerOrder(q), null);
    q.a.forEach(function (a) {
      var b = al.buttons[a.id];
      var span = b.querySelector(".body > span:not(.who)");
      if (a.text && span) { clear(span); span.appendChild(highlight(a.text, words)); }
      if (a.id === q.ok) { b.classList.add("correct"); setMark(b, "check", "Správná odpověď"); }
      else b.classList.add("dim");
    });
    card.appendChild(al.el);
    return card;
  }

  /* ---------- Autotest ---------- */
  function renderSelfTest() {
    app.appendChild(h("div", { class: "hero" }, h("h1", { text: "Autotest" }),
      h("p", { text: "Kontrola míchání odpovědí, sestavení zkoušek (25 otázek, 50 bodů) a hodnocení." })));
    var box = h("div", { class: "card" }, h("p", { class: "muted", text: "Probíhá…" }));
    app.appendChild(box);
    window.setTimeout(function () {
      var res = L.selfTest(ALL, { examRuns: 200, opens: 600 });
      var fails = res.filter(function (r) { return !r.ok; }).length;
      clear(box);
      box.appendChild(h("p", { class: fails ? "feedback bad" : "feedback good" },
        fails ? fails + " " + plural(fails, "kontrola selhala", "kontroly selhaly", "kontrol selhalo") : "Všechny kontroly prošly (" + res.length + ")."));
      var ul = h("ul", { class: "test-list" });
      res.forEach(function (r) {
        ul.appendChild(h("li", null, h("span", { class: r.ok ? "ok" : "ko", text: r.ok ? "✓" : "✗" }),
          h("span", null, r.name, r.detail ? h("small", { text: r.detail }) : null)));
      });
      box.appendChild(ul);
      box.appendChild(h("div", { class: "btn-row", style: "margin-top:12px" },
        h("button", { class: "btn", type: "button", text: "Spustit znovu", onclick: function () { render(); } }),
        h("button", { class: "btn ghost", type: "button", text: "Domů", onclick: function () { go("home"); } })));
    }, 30);
  }

  /* ---------- Učení (learn/*) ---------- */
  var LN = window.Learn || null;
  var topicState = { id: null, fromPractice: false };

  /* Nasazená verze (dist/, viz tools/build_dist.py) načítá výklad a widgety Učení zvlášť, až když jsou potřeba:
   * <meta name="et-learn-chunk" content="assets/learn.<hash>.js">. Ve zdrojové verzi meta chybí a vše je načtené hned. */
  var learnChunk = (function () {
    var meta = document.querySelector('meta[name="et-learn-chunk"]');
    return meta && LN ? { src: meta.getAttribute("content"), state: "idle", cbs: [] } : null;
  })();
  function learnReady() { return !learnChunk || learnChunk.state === "done"; }
  function loadLearn(cb) {
    if (learnReady()) { if (cb) cb(null); return; }
    if (cb) learnChunk.cbs.push(cb);
    if (learnChunk.state === "loading") return;
    learnChunk.state = "loading";
    function finish(err) {
      learnChunk.state = err ? "error" : "done";
      var cbs = learnChunk.cbs; learnChunk.cbs = [];
      cbs.forEach(function (f) { f(err); });
    }
    var s = document.createElement("script");
    s.onload = function () { finish(null); };
    s.onerror = function () { s.remove(); finish(new Error("load")); };
    s.src = learnChunk.src;
    document.head.appendChild(s);
  }
  /** Po prvním vykreslení si prohlížeč v klidu stáhne Učení do cache, aby se pak otevřelo hned. */
  function prefetchLearn() {
    if (learnReady() || learnChunk.state !== "idle") return;
    var idle = window.requestIdleCallback || function (f) { return window.setTimeout(f, 2500); };
    idle(function () {
      if (learnChunk.state !== "idle") return;
      var l = document.createElement("link");
      l.rel = "prefetch"; l.as = "script"; l.href = learnChunk.src;
      document.head.appendChild(l);
    }, { timeout: 5000 });
  }
  function renderLearnLoading() {
    var key = currentKey, y = navFresh ? 0 : (scrollMem[key] || 0);
    var box = h("div", { class: "notice", role: "status", "aria-live": "polite" }, h("span", { text: "Načítám Učení…" }));
    app.appendChild(box);
    loadLearn(function (err) {
      if (!box.isConnected || currentKey !== key) return; // mezitím se zobrazilo něco jiného
      if (!err) { render(); window.scrollTo(0, y); return; }
      clear(box);
      box.appendChild(h("strong", { text: "Učení se nepodařilo načíst." }));
      box.appendChild(document.createTextNode(" Zkontrolujte připojení k internetu. "));
      // Obnovení stránky pomůže i tehdy, když mezitím vyšla nová verze webu a starý soubor už na serveru není.
      box.appendChild(h("button", { class: "btn", type: "button", text: "Načíst znovu", onclick: function () { location.reload(); } }));
    });
  }

  function learnTopics() { return LN ? LN.taxonomy.topics : []; }

  /** Statistika tématu pro aktuální skupinu. */
  function topicStats(list, id) {
    var qs = LN.questionsForTopic(list, id);
    var r = 0, w = 0, seen = 0, mistakes = 0;
    qs.forEach(function (q) {
      var st = stats[q.id];
      if (st && (st.r || st.w)) { seen++; r += st.r; w += st.w; }
      if (L.isMistake(st)) mistakes++;
    });
    return { questions: qs, total: qs.length, seen: seen, rate: r + w ? r / (r + w) : null, mistakes: mistakes };
  }

  function weakTopics(list, n) {
    if (!LN) return [];
    return learnTopics().map(function (t) { return { topic: t, st: topicStats(list, t.id) }; })
      .filter(function (x) { return x.st.mistakes > 0; })
      .sort(function (a, b) { return b.st.mistakes - a.st.mistakes || (a.st.rate || 0) - (b.st.rate || 0); })
      .slice(0, n);
  }

  function openTopic(id, fromPractice) {
    topicState = { id: id, fromPractice: !!fromPractice };
    go("topic");
  }


  /** Odkazy „Proč? → téma“ u otázky. */
  function whyLinks(q, fromPractice) {
    if (!LN) return null;
    var ids = LN.topicsForQuestion(q.id).filter(function (id) { return LN.topicById(id); });
    if (!ids.length) return null;
    return h("div", { class: "why-row" }, ids.slice(0, 2).map(function (id) {
      var t = LN.topicById(id);
      return h("button", { class: "why-link", type: "button", onclick: function () { openTopic(id, fromPractice); } },
        icon("learn"), (ids.length === 1 ? "Proč? Téma: " : "") + t.title + " →");
    }));
  }

  function renderLearn() {
    var qs = pool();
    app.appendChild(h("div", { class: "learn-hero" },
      h("h1", { text: "Učení" }),
      h("p", { text: "Každé téma krátce vysvětluje pravidla, ke kterým se vážou otázky v testu. Interaktivní ukázky si můžete vyzkoušet, a pak téma rovnou procvičit." })));

    var weak = weakTopics(qs, 5);
    if (weak.length) {
      var wl = h("div", { class: "weak-list" });
      weak.forEach(function (x) {
        wl.appendChild(h("button", { class: "weak-item", type: "button", onclick: function () { openTopic(x.topic.id); } },
          h("span", { class: "learn-scope-dot", style: "background:" + scopeColor(x.topic.scopeKey) }),
          h("span", { text: x.topic.title }),
          h("span", { class: "n", text: x.st.mistakes + " " + plural(x.st.mistakes, "chyba", "chyby", "chyb") })));
      });
      app.appendChild(h("section", { class: "section" }, h("div", { class: "section-head" }, h("h2", { text: "Co vám nejde" })), wl));
    }

    LN.taxonomy.scopes.forEach(function (sc) {
      var topics = learnTopics().filter(function (t) { return t.scopeKey === sc.key; });
      var nq = qs.filter(function (q) { return q.scope === sc.scope; }).length;
      var grid = h("div", { class: "topic-grid" });
      topics.forEach(function (t) {
        var st = topicStats(qs, t.id);
        var has = !!LN.content[t.id];
        var cls = st.rate == null ? "" : st.rate < 0.6 ? " low" : st.rate < 0.86 ? " mid" : "";
        grid.appendChild(h("button", { class: "topic-card" + (has ? "" : " draft"), type: "button", style: "--scope-color:" + sc.color,
          onclick: function () { openTopic(t.id); } },
          h("b", { text: t.title }),
          h("span", { class: "blurb", text: t.blurb }),
          h("span", { class: "meta" },
            has ? null : h("span", { class: "soon", text: "připravuje se" }),
            h("span", { text: st.total + " " + plural(st.total, "otázka", "otázky", "otázek") }),
            h("span", { class: "bar" + cls }, h("i", { style: "width:" + (st.rate == null ? 0 : Math.round(st.rate * 100)) + "%" })),
            h("span", { text: pct(st.rate) }))));
      });
      app.appendChild(h("section", { class: "learn-scope" },
        h("div", { class: "learn-scope-head" },
          h("span", { class: "learn-scope-dot", style: "background:" + sc.color }),
          h("h2", { text: sc.short }),
          h("span", { class: "muted", text: nq + " " + plural(nq, "otázka", "otázky", "otázek") + " ve skupině " + group })),
        grid));
    });
  }

  function scopeColor(key) {
    var sc = LN.taxonomy.scopes.filter(function (x) { return x.key === key; })[0];
    return sc ? sc.color : "var(--accent)";
  }

  /** Kontext pro widgety a bloky obsahu. */
  function makeCtx(topicId) {
    return {
      h: LN.h, s: LN.s, gfx: window.Gfx, learn: LN, logic: L,
      group: group, stats: stats,
      questions: pool(),
      topicQuestions: function (id) { return LN.questionsForTopic(pool(), id || topicId); },
      practice: function (list, title) { if (list && list.length) startPractice(L.shuffle(list), title || "Procvičování", "practice"); },
      openTopic: function (id) { openTopic(id); },
      media: function (m, inList) { return mediaEl(m, inList !== false); },
      questionCard: exampleQuestion,
      renderExamples: function (el, n, codes) {
        var list = codes && codes.length
          ? ALL.filter(function (q) { return codes.indexOf(q.code) !== -1; })
          : LN.questionsForTopic(pool(), topicId);
        if (!codes) list = L.shuffle(list).slice(0, n);
        if (!list.length) return;
        list.forEach(function (q) { el.appendChild(exampleQuestion(q)); });
      }
    };
  }

  /** Rozbalovací ukázková otázka – správná odpověď je vidět až po otevření. */
  function exampleQuestion(q) {
    var body = h("div", { class: "ex-body" });
    var det = h("details", { class: "ex-q" }, h("summary", { text: q.text }), body);
    var filled = false;
    det.addEventListener("toggle", function () {
      if (!det.open || filled) return;
      filled = true;
      if (q.m) body.appendChild(mediaEl(q.m, true));
      var al = answerList(q, L.answerOrder(q), null);
      q.a.forEach(function (a) {
        var b = al.buttons[a.id];
        if (a.id === q.ok) { b.classList.add("correct"); setMark(b, "check", "Správná odpověď"); } else b.classList.add("dim");
      });
      body.appendChild(al.el);
    });
    return det;
  }

  function renderTopic() {
    var t = LN && LN.topicById(topicState.id);
    if (!t) { go("learn", { replace: true }); return; }
    var content = LN.content[t.id];
    var qs = pool();
    var st = topicStats(qs, t.id);
    var sc = LN.taxonomy.scopes.filter(function (x) { return x.key === t.scopeKey; })[0];
    var page = h("article", { class: "topic-page" });

    if (practice && !practice.done && practice.list.length) {
      page.appendChild(h("div", { class: "back-to-practice" },
        h("button", { class: "btn primary small", type: "button", text: "← Zpět k otázce " + (practice.i + 1), onclick: function () {
          if (topicState.fromPractice) history.back(); else go("practice");
        } })));
    }
    page.appendChild(h("nav", { class: "topic-crumbs", "aria-label": "Drobečková navigace" },
      h("button", { type: "button", text: "Učení", onclick: function () { go("learn"); } }), "›",
      h("span", { text: sc ? sc.short : "" })));
    page.appendChild(h("header", { class: "topic-head" },
      h("h1", { text: t.title }),
      h("p", { class: "topic-summary", html: content && content.summary ? content.summary : t.blurb }),
      content && content.laws && content.laws.length
        ? h("div", { class: "topic-laws" }, content.laws.map(function (x) { return h("span", { class: "law-chip", text: x }); }))
        : null));

    var body = h("div", { class: "topic-body" });
    if (content) LN.renderBlocks(body, content.blocks, makeCtx(t.id));
    else body.appendChild(h("div", { class: "notice", text: "Výklad k tomuto tématu se připravuje. Otázky už ale procvičit můžete." }));
    page.appendChild(body);

    page.appendChild(h("div", { class: "topic-practice" },
      h("p", null, h("b", { text: st.total + " " + plural(st.total, "otázka", "otázky", "otázek") }), " k tomuto tématu ve skupině " + group +
        (st.seen ? " · procvičeno " + st.seen + " · úspěšnost " + pct(st.rate) : "") +
        (st.mistakes ? " · " + st.mistakes + " " + plural(st.mistakes, "chyba", "chyby", "chyb") : "")),
      h("div", { class: "btn-row" },
        st.mistakes ? h("button", { class: "btn", type: "button", text: "Opakovat chyby", onclick: function () {
          startPractice(L.shuffle(st.questions.filter(function (q) { return L.isMistake(stats[q.id]); })), t.title + " · chyby", "mistakes");
        } }) : null,
        h("button", { class: "btn primary", type: "button", text: "Procvičit téma", disabled: !st.total, onclick: function () {
          startPractice(L.shuffle(st.questions), t.title, "practice");
        } }))));

    var all = learnTopics(), idx = all.indexOf(t);
    var prev = all[idx - 1], next = all[idx + 1];
    page.appendChild(h("nav", { class: "topic-nav", "aria-label": "Další témata" },
      prev ? h("button", { class: "btn ghost", type: "button", onclick: function () { openTopic(prev.id); } }, h("span", { text: "← " + prev.title })) : h("span"),
      next ? h("button", { class: "btn ghost", type: "button", onclick: function () { openTopic(next.id); } }, h("span", { text: next.title + " →" })) : h("span")));
    app.appendChild(page);
  }

  /* ---------- Klávesnice ---------- */
  document.addEventListener("keydown", function (ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var t = ev.target;
    var tag = t && t.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || (t && t.isContentEditable)) return;
    var onOtherButton = (tag === "BUTTON" || tag === "A") && !(t.classList && t.classList.contains("answer"));
    var k = ev.key;

    if (view === "practice" && practice && !practice.done && practiceUI) {
      if (k >= "1" && k <= "9") {
        var id = practice.order[Number(k) - 1];
        if (id != null) { ev.preventDefault(); practicePick(id); }
      } else if (k === "ArrowRight" || (k === "Enter" && !onOtherButton)) { ev.preventDefault(); practiceNext(); }
      else if (k === "ArrowLeft") { ev.preventDefault(); practicePrev(); }
    } else if (view === "exam" && exam && examUI) {
      if (k >= "1" && k <= "9") {
        var eid = exam.orders[examUI.q.id][Number(k) - 1];
        if (eid != null) { ev.preventDefault(); examPick(eid); }
      } else if (k === "ArrowRight" || (k === "Enter" && !onOtherButton)) { ev.preventDefault(); examGo(exam.i + 1); }
      else if (k === "ArrowLeft") { ev.preventDefault(); examGo(exam.i - 1); }
    }
  });

  // Přepínač světlého / tmavého režimu (stav drží window.Theme z index.html)
  var themeBtn = document.getElementById("themeBtn");
  function syncThemeBtn() {
    var label = window.Theme && window.Theme.get() === "dark" ? "Zapnout světlý režim" : "Zapnout tmavý režim";
    themeBtn.setAttribute("aria-label", label); themeBtn.title = label;
  }
  if (themeBtn && window.Theme) {
    syncThemeBtn();
    themeBtn.addEventListener("click", function () { window.Theme.set(window.Theme.get() === "dark" ? "light" : "dark"); syncThemeBtn(); });
    if (window.matchMedia) { var tmq = window.matchMedia("(prefers-color-scheme: dark)"); if (tmq.addEventListener) tmq.addEventListener("change", syncThemeBtn); }
  }

  document.querySelectorAll("[data-nav]").forEach(function (b) {
    b.addEventListener("click", function () { go(b.getAttribute("data-nav")); });
  });
  window.addEventListener("beforeunload", function (ev) {
    if (exam && !exam.submitted) { ev.preventDefault(); ev.returnValue = ""; }
  });

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.addEventListener("hashchange", onHashChange);
  applyRoute(parseHash(location.hash));
  if (learnChunk) prefetchLearn();
})();
