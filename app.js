/* Testy nanečisto – uživatelské rozhraní. Bez knihoven, funguje z file://. */
(function () {
  "use strict";

  var L = window.EtLogic, X = window.EtExport;
  var ALL = Array.isArray(window.QUESTIONS) ? window.QUESTIONS : null;
  var app = document.getElementById("app");
  var footer = document.getElementById("footer");
  var groupPill = document.getElementById("groupPill");
  var GROUP_INFO = { A: "motocykl", B: "osobní auto", BE: "osobní auto s přívěsem", C: "nákladní auto", CE: "nákladní auto s přívěsem", D: "autobus", DE: "autobus s přívěsem" };

  /* ---------- localStorage (vždy v try/catch) ---------- */
  var KEY_GROUP = "etesty.group", KEY_STATS = "etesty.stats.v1", KEY_EXAMS = "etesty.exams.v1", KEY_PREFS = "etesty.prefs";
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
  var exams = store.get(KEY_EXAMS, []);
  exams = Array.isArray(exams) ? exams.filter(function (e) { return e && Array.isArray(e.q); }) : [];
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
    ell: '<svg viewBox="0 0 22 28" fill="currentColor"><path d="M0 0h7v21h15v7H0z"/></svg>',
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
      extra && extra.textContent === L.shortScope(q.scope) ? null : h("span", { text: L.shortScope(q.scope) }),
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
  var ROUTES = { home: "", tests: "testy", learn: "uceni", search: "hledat", practice: "procvicovani", exam: "zkouska", results: "vysledky", selftest: "autotest", export: "export", aisetup: "nastaveni-ai" };
  var EXIT_EXAM_MSG = "Opravdu ukončit rozpracovanou zkoušku? Odpovědi se nevyhodnotí.";
  var TITLES = { tests: "Testy", learn: "Učení", search: "Hledat v otázkách", practice: "Procvičování", exam: "Zkouška", results: "Výsledek zkoušky", selftest: "Autotest", export: "Rozbor chyb s AI", aisetup: "Nastavení AI" };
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
    if (r.view === "practice" && !practice) fallback = "#/testy";
    else if (r.view === "exam" && (!exam || exam.submitted)) fallback = results ? "#/vysledky" : "#/testy";
    else if (r.view === "results" && !results) fallback = "#/testy";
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

  var homePage = null;

  function render() {
    if (homePage) { homePage.destroy(); homePage = null; }
    document.body.setAttribute("data-view", view);
    document.body.classList.remove("has-media", "over-drive");
    var tp = view === "topic" && LN ? LN.topicById(topicState.id) : null;
    document.title = (tp ? tp.title + " – " : TITLES[view] ? TITLES[view] + " – " : "") + "Testy nanečisto";
    groupPill.textContent = group;
    groupPill.setAttribute("aria-label", "Skupina " + group + ", změnit");
    document.querySelectorAll("[data-nav]").forEach(function (b) {
      var nv = b.getAttribute("data-nav");
      if (nv === view && !b.classList.contains("group-pill") || (nv === "learn" && view === "topic")) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    clear(app);
    if (lazyVideos) lazyVideos.disconnect(); // videa z předchozí obrazovky už nejsou v dokumentu
    if (!ALL) { renderNoData(); renderFooter(); return; }
    if (view === "home") renderHome();
    else if (view === "tests") renderTests();
    else if (view === "practice") renderPractice();
    else if (view === "exam") renderExam();
    else if (view === "results") renderResults();
    else if (view === "search") renderSearch();
    else if (view === "selftest") renderSelfTest();
    else if (view === "export") renderExport();
    else if (view === "aisetup") renderAiSetup();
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
    footer.appendChild(h("div", { class: "footer-links" },
      h("button", { class: "linkbtn", type: "button", text: "Nastavení AI", onclick: function () { go("aisetup"); } }),
      h("button", { class: "linkbtn", type: "button", text: "Autotest", onclick: function () { go("selftest"); } })));
  }

  /* ---------- Úvod (home/home.js) ---------- */
  function renderHome() {
    homePage = window.HomePage.render(app, {
      h: h, all: ALL, logic: L, go: go, startExam: startExam, loadScene: sceneChunk.load,
      openLearn: function () { go("learn"); }, openTopic: function (id) { openTopic(id); },
      startNode: startSection
    });
  }

  /** Výběr skupiny. after() se zavolá po změně. */
  function groupPicker(after) {
    var box = h("div", { class: "groups", role: "group", "aria-label": "Skupina řidičského oprávnění" });
    L.GROUPS.forEach(function (g) {
      var n = L.questionsForGroup(ALL, g).length;
      box.appendChild(h("button", {
        type: "button", class: "group-btn", "aria-pressed": g === group ? "true" : "false", "data-group": g, disabled: !n,
        onclick: function () {
          group = g; store.set(KEY_GROUP, g); groupPill.textContent = g; groupPill.setAttribute("aria-label", "Skupina " + g + ", změnit");
          box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-group") === g ? "true" : "false"); });
          after();
        }
      }, h("b", { text: g }), h("span", { text: GROUP_INFO[g] || "" }), h("small", { text: n ? fmtNum(n) + " otázek" : "bez otázek" })));
    });
    return box;
  }

  /** Směrová tabule: kind = barva, dist = [číslo, jednotka] místo kilometrů. */
  function guideSign(kind, name, sub, dist, onclick, disabled) {
    return h("li", null, h("button", { type: "button", class: "gs " + kind, onclick: onclick, disabled: !!disabled },
      h("span", { class: "gs-face" },
        h("span", null, h("span", { class: "gs-name", text: name }), h("span", { class: "gs-sub", text: sub })),
        dist ? h("span", { class: "gs-dist" }, dist[0], h("small", { text: dist[1] })) : null)));
  }
  function examSign() {
    var err = L.buildExam(ALL, group).error;
    return guideSign("green", "Zkouška nanečisto", err || "25 otázek, k úspěchu 43 bodů z 50", ["30", "min"], startExam, !!err);
  }
  function learnSign() {
    return guideSign("brown", "Učení", "Pravidla, značky a situace s ukázkami, které jde ovládat", [String(learnTopics().length), "témat"], function () { go("learn"); });
  }
  /** after() se zavolá po vymazání chyb. */
  function mistakesSign(after) {
    var wrong = mistakesPool();
    var li = guideSign("yellow back", "Chybné otázky", wrong.length ? "Vraťte se k tomu, co naposledy nevyšlo" : "Zatím žádné. Co zkazíte, objeví se tady.",
      wrong.length ? [fmtNum(wrong.length), plural(wrong.length, "otázka", "otázky", "otázek")] : null,
      function () { startPractice(L.shuffle(mistakesPool()), "Chybné otázky", "mistakes"); }, !wrong.length);
    if (wrong.length) li.appendChild(h("button", { type: "button", class: "gs-plate", text: "Vymazat chybné otázky", onclick: function () {
      if (!window.confirm("Vymazat seznam chybných otázek pro skupinu " + group + "? Úspěšnost a uložené zkoušky zůstanou.")) return;
      L.clearMistakes(stats, wrong); saveStats();
      var guide = li.parentNode;
      after();
      guide.querySelector("button").focus({ preventScroll: true }); // tlačítko zmizelo, fokus zůstane v rozcestníku
    } }));
    return li;
  }

  /** Blok na konci úvodní stránky: skupina a rozcestník. */
  function startSection() {
    var guide = h("ul", { class: "guide" });
    function fill() {
      clear(guide);
      var qs = pool();
      append(guide, [examSign(),
        guideSign("blue", "Procvičování", "Po okruzích, s okamžitou kontrolou", [fmtNum(qs.length), plural(qs.length, "otázka", "otázky", "otázek")], function () { go("tests"); }),
        learnSign(), mistakesPool().length ? mistakesSign(fill) : null]);
    }
    fill();
    return h("section", { class: "start wrap-wide" },
      h("h2", { text: "Vyberte skupinu a směr" }),
      h("div", { class: "start-grid" }, groupPicker(fill), guide));
  }

  /* ---------- Testy: skupina, rozcestník a okruhy ---------- */
  function renderTests() {
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Pořadí otázek" });
    [["random", "Náhodně"], ["ordered", "Popořadě"]].forEach(function (o) {
      seg.appendChild(h("button", { type: "button", "aria-pressed": prefs.order === o[0] ? "true" : "false", text: o[1],
        onclick: function () {
          prefs.order = o[0]; savePrefs();
          seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b === this ? "true" : "false"); }, this);
        } }));
    });
    var guide = h("ul", { class: "guide" }), aside = h("div", { class: "tests-aside" }), list = h("ul", { class: "scopes" }), resetBox = h("div"), exportBox = h("div", { class: "tests-export" });

    function start(scope) {
      var qs = pool().filter(function (q) { return !scope || q.scope === scope; });
      if (!qs.length) return;
      if (prefs.order === "random") qs = L.shuffle(qs);
      else qs = qs.slice().sort(function (a, b) { return a.code < b.code ? -1 : a.code > b.code ? 1 : 0; });
      startPractice(qs, scope ? L.shortScope(scope) : "Všechny okruhy", "practice");
    }
    function row(name, scope, seen, total, rate) {
      return h("li", null, h("button", { class: "scope-row", type: "button", disabled: !total, onclick: function () { start(scope); } },
        h("span", { class: "scope-name" }, name, h("small", { text: seen ? "procvičeno " + fmtNum(seen) + " z " + fmtNum(total) : fmtNum(total) + " " + plural(total, "otázka", "otázky", "otázek") })),
        h("span", { class: "bar" + rateClass(rate), "aria-hidden": "true" }, h("i", { style: "width:" + (total ? Math.max(seen ? 2 : 0, Math.round(seen / total * 100)) : 0) + "%" })),
        h("span", { class: "scope-val" }, rate == null ? h("span", { class: "sr-only", text: "zatím bez výsledku" }) : [h("span", { class: "sr-only", text: "úspěšnost " }), pct(rate)]),
        h("span", { class: "scope-go", "aria-hidden": "true", text: "Procvičit" })));
    }
    function fill() {
      var qs = pool(), rows = L.sectionStats(qs, stats), R = 0, W = 0, seen = 0;
      clear(guide); append(guide, [examSign(), mistakesSign(fill), learnSign()]);
      clear(list);
      rows.forEach(function (x) { R += x.right; W += x.wrong; seen += x.seen; });
      list.appendChild(row("Všechny okruhy", "", seen, qs.length, R + W ? R / (R + W) : null));
      rows.forEach(function (x) { list.appendChild(row(x.short, x.scope, x.seen, x.total, x.rate)); });
      clear(aside);
      append(aside, R + W
        ? [h("b", { text: Math.round(R / (R + W) * 100) + " %" }), h("p", { text: "úspěšnost ve skupině " + group + " z " + fmtNum(R + W) + " " + plural(R + W, "odpovědi", "odpovědí", "odpovědí") + ". Na zkoušku potřebujete aspoň 86 %." })]
        : [h("b", { text: "43/50" }), h("p", { text: "Tolik bodů stačí ke složení zkoušky. Až něco odpovíte, uvidíte tady svou úspěšnost." })]);
      clear(resetBox);
      if (Object.keys(stats).length || exams.length) resetBox.appendChild(h("button", { class: "btn ghost small danger", type: "button", text: "Vynulovat statistiky", onclick: function () {
        if (!window.confirm("Smazat všechny statistiky, seznam chybných otázek a uložené zkoušky?")) return;
        stats = {}; store.remove(KEY_STATS);
        exams = []; store.remove(KEY_EXAMS);
        fill();
      } }));
      var canExport = exportOptions().length > 0;
      clear(exportBox);
      append(exportBox, [
        h("p", { text: canExport
          ? "Připravíme text s vašimi chybami, správnými odpověďmi a výkladem. Vložte ho do ChatGPT, Claude nebo jiné AI: vysvětlí, v čem chybujete, a vymyslí nové otázky na procvičení."
          : "Až něco zkazíte nebo dokončíte zkoušku, připravíme tady text pro ChatGPT, Claude nebo jinou AI. Vysvětlí vám chyby a vymyslí nové otázky." }),
        h("button", { class: "btn", type: "button", disabled: !canExport, text: "Připravit rozbor", onclick: function () { openExport("all"); } })
      ]);
    }
    fill();
    append(app, [
      h("div", { class: "tests-top" }, h("h1", { text: "Testy" })),
      h("div", { class: "tests-groups" }, groupPicker(fill)),
      h("div", { class: "tests-guide" }, guide, aside),
      h("section", { class: "section" }, h("div", { class: "section-head" }, h("h2", { text: "Procvičování po okruzích" }), seg), list, resetBox),
      h("section", { class: "section" }, h("div", { class: "section-head" }, h("h2", { text: "Rozbor chyb s AI" })), exportBox)
    ]);
  }

  function rateClass(rate) { return rate == null ? "" : rate < 0.6 ? " low" : rate < 0.86 ? " mid" : ""; }

  /* ---------- Procvičování a chybné otázky ---------- */
  function startPractice(list, title, mode) {
    practice = { list: list, title: title, mode: mode, i: 0, order: null, picked: null, right: 0, wrong: 0, done: false };
    openPracticeQuestion(0);
    go("practice");
  }

  /** Karta otázky; s obrázkem se na širokém displeji rozdělí na dva sloupce. */
  function questionCard(q, tag, cls) {
    var wide = !!q.m;
    if (wide) document.body.classList.add("has-media");
    var card = h("article", { class: "card question" + (wide ? " split" : "") });
    card.appendChild(questionHeader(q, h("span", { class: "tag " + (cls || ""), text: tag })));
    if (q.m) card.appendChild(mediaEl(q.m, false));
    card.appendChild(h("p", { class: "qtext", text: q.text }));
    var body = h("div", { class: "qbody" });
    card.appendChild(body);
    return { el: card, body: body };
  }
  function tallyParts(p) {
    return [h("span", { class: "g" }, h("span", { "aria-hidden": "true", html: ICON.check }), String(p.right)), h("span", { class: "b" }, h("span", { "aria-hidden": "true", html: ICON.cross }), String(p.wrong))];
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
        h("button", { class: "btn ghost small", type: "button", text: "Ukončit", onclick: function () { go("tests"); } }),
        h("span", { class: "progress-text", text: (p.i + 1) + " z " + fmtNum(n) })),
      h("span", { class: "tally", role: "img", "aria-label": "Správně " + p.right + ", špatně " + p.wrong }, tallyParts(p))));
    app.appendChild(h("div", { class: "progress" }, h("i", { style: "width:" + ((p.i + 1) / n * 100) + "%" })));

    var card = questionCard(q, p.title, p.mode === "mistakes" ? "mistakes" : "");
    var al = answerList(q, p.order, practicePick);
    card.body.appendChild(al.el);
    var fb = h("div", { "aria-live": "polite" });
    card.body.appendChild(fb);
    var nextBtn = h("button", { class: "btn primary", type: "button", text: p.i === n - 1 ? "Dokončit" : "Další", onclick: practiceNext });
    card.body.appendChild(h("div", { class: "qnav" },
      h("button", { class: "btn", type: "button", text: "Předchozí", disabled: p.i === 0, onclick: practicePrev }),
      nextBtn));
    app.appendChild(card.el);
    app.appendChild(kbdHint());

    practiceUI = { buttons: al.buttons, fb: fb, nextBtn: nextBtn, q: q };
    if (p.picked != null) showPracticeResult(p.picked);
  }

  function kbdHint() {
    return h("p", { class: "kbd-hint" }, h("kbd", { text: "1" }), " až ", h("kbd", { text: "3" }), " odpověď, ", h("kbd", { text: "→" }), " další, ", h("kbd", { text: "←" }), " předchozí");
  }

  function practicePick(id) {
    var p = practice, ui = practiceUI;
    if (!ui || p.picked != null) return;
    var q = ui.q;
    p.picked = id;
    var ok = id === q.ok; // správnost podle answerId
    if (ok) p.right++; else p.wrong++;
    L.record(stats, q.id, ok, null, id); saveStats();
    showPracticeResult(id);
    var tally = app.querySelector(".tally");
    if (tally) { clear(tally); append(tally, tallyParts(p)); tally.setAttribute("aria-label", "Správně " + p.right + ", špatně " + p.wrong); }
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
      ok ? "Správně" : "Špatně. Správná odpověď je označená zeleně."));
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
    app.appendChild(h("div", { class: "verdict" },
      h("div", null,
        h("h1", { text: p.mode === "mistakes" ? "Chyby máte projeté" : "Procvičování je u konce" }),
        h("p", { class: "lead", text: total ? "Správně " + p.right + " z " + total + " " + plural(total, "odpovědi", "odpovědí", "odpovědí") + "." : "Nezodpověděli jste žádnou otázku." }),
        h("div", { class: "btn-row" },
          mistakesPool().length ? h("button", { class: "btn primary", type: "button", text: "Opakovat chyby (" + mistakesPool().length + ")",
            onclick: function () { startPractice(L.shuffle(mistakesPool()), "Chybné otázky", "mistakes"); } }) : null,
          h("button", { class: "btn" + (mistakesPool().length ? "" : " primary"), type: "button", text: "Zpět na testy", onclick: function () { go("tests"); } }))),
      total ? h("div", { class: "score" }, Math.round(p.right / total * 100) + "%") : null));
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

    var card = questionCard(q, "Otázka " + (e.i + 1) + " z " + e.questions.length, "exam");
    var al = answerList(q, e.orders[q.id], examPick);
    card.body.appendChild(al.el);
    card.body.appendChild(h("div", { class: "qnav" },
      h("button", { class: "btn", type: "button", text: "Předchozí", disabled: e.i === 0, onclick: function () { examGo(e.i - 1); } }),
      e.i < e.questions.length - 1
        ? h("button", { class: "btn primary", type: "button", text: "Další", onclick: function () { examGo(e.i + 1); } })
        : h("button", { class: "btn primary", type: "button", text: "Vyhodnotit", onclick: function () { submitExam(false); } })));

    var grid = h("nav", { class: "grid", "aria-label": "Přehled otázek" });
    var cells = e.questions.map(function (qq, idx) {
      var c = h("button", { type: "button", class: "cell", text: String(idx + 1), onclick: function () { examGo(idx); } });
      grid.appendChild(c);
      return c;
    });
    app.appendChild(h("div", { class: "exam-body" }, card.el, h("div", { class: "exam-side" }, grid, h("div", { class: "legend" },
      h("span", { class: "l-done", text: "zodpovězeno" }), h("span", { text: "nezodpovězeno" }), h("span", { class: "l-cur", text: "aktuální" })))));
    app.appendChild(kbdHint());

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
      if (pick != null) L.record(stats, q.id, pick === q.ok, null, pick);
    });
    saveStats();
    var rec = L.examRecord(e, score, used, timedOut);
    exams = L.addExam(exams, rec);
    store.set(KEY_EXAMS, exams);
    var reviewOrders = {};
    e.questions.forEach(function (q) { reviewOrders[q.id] = L.answerOrder(q); }); // při vyhodnocení znovu zamíchat
    results = { exam: e, score: score, used: used, timedOut: timedOut, orders: reviewOrders, onlyWrong: false, examId: rec.t };
    exam = null;
    go("results", { replace: true }); // zkouška už neexistuje – Zpět z výsledků vede tam, odkud se zkouška spustila
  }

  /* ---------- Výsledky ---------- */
  function renderResults() {
    var r = results;
    if (!r) { go("home", { replace: true }); return; }
    var s = r.score, e = r.exam;
    var lost = s.max - s.points, road = h("div", { class: "scoreroad", role: "img", "aria-label": s.points + " bodů z " + s.max + ", k úspěchu " + L.EXAM_PASS_POINTS });
    for (var bi = 0; bi < s.max; bi++) road.appendChild(h("i", { class: bi < s.points ? "on" : "" }));
    road.appendChild(h("span", { class: "goal" }, h("span", { text: L.EXAM_PASS_POINTS + " bodů" })));
    app.appendChild(h("div", { class: "verdict " + (s.passed ? "pass" : "fail") },
      h("div", { class: "verdict-l" }, h("span", { class: "elbox", "aria-hidden": "true", html: ICON.ell })),
      h("div", null,
        h("h1", { text: s.passed ? "Tohle by stačilo" : "Elko zatím zůstává" }),
        h("p", { class: "lead", text: (r.timedOut ? "Čas vypršel. " : "") + "Správně " + s.correct + " z " + s.total + " otázek za " + fmtTime(r.used) + ". " +
          (s.passed ? (lost ? "Ztratili jste " + lost + " " + plural(lost, "bod", "body", "bodů") + " ze sedmi, které si můžete dovolit." : "Bez jediné chyby.")
            : "K úspěchu chybí " + (L.EXAM_PASS_POINTS - s.points) + " " + plural(L.EXAM_PASS_POINTS - s.points, "bod", "body", "bodů") + ".") }),
        h("div", { class: "btn-row" },
          s.correct < s.total ? h("button", { class: "btn" + (s.passed ? "" : " primary"), type: "button", text: "Procvičit chyby z testu", onclick: function () {
            var wrong = e.questions.filter(function (q) { return e.answers[q.id] !== q.ok; });
            startPractice(L.shuffle(wrong), "Chyby ze zkoušky", "mistakes");
          } }) : null,
          h("button", { class: "btn" + (s.passed ? " primary" : ""), type: "button", text: "Nová zkouška", onclick: startExam }),
          s.correct < s.total ? h("button", { class: "btn", type: "button", text: "Rozbor chyb s AI", onclick: function () { openExport(r.examId); } }) : null,
          h("button", { class: "btn ghost", type: "button", text: "Zpět na testy", onclick: function () { go("tests"); } }))),
      h("div", { class: "score" }, String(s.points), h("small", { text: "z " + s.max + " bodů" }))));
    app.appendChild(road);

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
          text: pick == null ? "Nezodpovězeno, 0 bodů" : ok ? "+" + q.pts + " " + plural(q.pts, "bod", "body", "bodů") : "Špatně, 0 bodů" })));
      card.appendChild(questionHeader(q));
      card.appendChild(h("p", { class: "qtext", text: q.text }));
      if (q.m) card.appendChild(mediaEl(q.m, true));
      var al = answerList(q, r.orders[q.id], null);
      Object.keys(al.buttons).forEach(function (k) {
        var b = al.buttons[k], aid = Number(k);
        if (aid === q.ok) { b.classList.add("correct"); setMark(b, "check", aid === pick ? "Vaše odpověď je správná" : "Správná odpověď"); }
        else if (aid === pick) { b.classList.add("wrong"); setMark(b, "cross", "Vaše odpověď"); }
        else b.classList.add("dim");
      });
      card.appendChild(al.el);
      if (!ok) { var why = whyLinks(q, false); if (why) card.appendChild(why); }
      app.appendChild(card);
    });
  }

  /* ---------- Export pro AI (text skládá export.js) ---------- */
  var exportSel = "all"; // "all" nebo čas uložené zkoušky (rec.t)

  function openExport(sel) { exportSel = sel; go("export"); }

  function exportSource() {
    return { all: ALL, stats: stats, exams: exams, group: group, learn: LN, mediaUrl: location.protocol === "https:" ? new URL("media/", location.href).href : "" };
  }

  /** Co se dá exportovat: chyby zvolené skupiny a uložené zkoušky od nejnovější. */
  function exportOptions() {
    var out = [], n = X.wrongQuestions(exportSource()).length;
    if (n) out.push({ value: "all", label: "Všechny chyby: " + n + " " + plural(n, "otázka", "otázky", "otázek") + " (" + group + ")" });
    exams.slice().reverse().forEach(function (e) {
      out.push({ value: e.t, label: "Zkouška " + X.fmtDateTime(e.t) + ": " + e.p + " b. (" + e.g + ")" });
    });
    return out;
  }

  /** V nasazené verzi se výklad témat načítá až tady; bez něj export funguje také, jen je chudší. */
  function renderExport() {
    if (learnReady()) { renderExportForm(); return; }
    var box = h("div", { class: "notice", role: "status", text: "Připravuji export…" });
    app.appendChild(box);
    learnChunk.load(function () { if (box.isConnected) { clear(app); renderExportForm(); } });
  }

  function renderExportForm() {
    var options = exportOptions();
    app.appendChild(h("div", { class: "hero" }, h("h1", { text: "Rozbor chyb s AI" }),
      h("p", { text: "Zkopírujte text do chatu s AI (ChatGPT, Claude, Gemini…) nebo ho přiložte jako soubor. Pokyny pro AI už obsahuje: vysvětlí vám chyby, najde, co se opakuje, a připraví nové otázky." }),
      h("p", null, "Chcete chyby probírat postupně jako s učitelem? Vložte AI napřed prompt ze stránky ", h("button", { class: "linkbtn", type: "button", text: "Nastavení AI", onclick: function () { go("aisetup"); } }), ".")));
    if (!options.length) {
      app.appendChild(h("div", { class: "notice" }, h("strong", { text: "Zatím není co rozebírat." }), " Zkuste si otázky procvičit nebo spusťte zkoušku nanečisto."));
      app.appendChild(h("button", { class: "btn", type: "button", text: "Zpět na testy", onclick: function () { go("tests"); } }));
      return;
    }

    var sel = h("select", { class: "select", id: "exportSel" }, options.map(function (o) { return h("option", { value: o.value, text: o.label }); }));
    var known = options.some(function (o) { return o.value === exportSel; });
    sel.value = String(known ? exportSel : options[0].value);
    var info = h("p", { class: "muted", id: "exportInfo" });
    var area = h("textarea", { class: "export-text", id: "exportText", readonly: true, rows: 14, spellcheck: "false", "aria-describedby": "exportInfo" });
    var status = h("p", { class: "export-status", role: "status" });
    var out = null;

    function fill() {
      var o = exportSource();
      exportSel = sel.value === "all" ? "all" : Number(sel.value);
      out = exportSel === "all" ? X.all(o) : X.exam(o, exams.filter(function (e) { return e.t === exportSel; })[0]);
      area.value = out.text;
      area.scrollTop = 0;
      status.textContent = "";
      info.textContent = (!out.total ? "V této zkoušce nebyla žádná chyba, text obsahuje jen výsledek."
        : out.questions < out.total ? "Text obsahuje " + out.questions + " nejdůležitějších z " + out.total + " chybných otázek a výklad k nejslabším tématům."
        : "Text obsahuje " + out.total + " " + plural(out.total, "chybnou otázku", "chybné otázky", "chybných otázek") + (exportSel === "all" ? "" : " (včetně nezodpovězených)") + " a výklad k nejslabším tématům.") +
        " Délka: " + fmtNum(out.text.length) + " znaků.";
    }
    sel.addEventListener("change", fill);

    app.appendChild(h("div", { class: "card export" },
      h("label", { class: "field", for: "exportSel" }, "Co exportovat", sel),
      info,
      h("div", { class: "btn-row" },
        h("button", { class: "btn primary", type: "button", text: "Zkopírovat text", onclick: function () {
          copyText(area, function (ok) {
            status.textContent = ok ? "Zkopírováno. Teď text vložte do chatu s AI."
              : "Kopírování se nepovedlo. Text je označený, zkopírujte ho ručně, nebo stáhněte soubor.";
          });
        } }),
        h("button", { class: "btn", type: "button", text: "Stáhnout soubor", onclick: function () {
          downloadText(out.filename, out.text);
          status.textContent = "Soubor " + out.filename + " přiložte v chatu s AI.";
        } })),
      status,
      h("label", { class: "field", for: "exportText" }, "Náhled", area),
      h("p", { class: "muted", text: "Stránka nic neodesílá. Text se k AI dostane, až když ho tam sami vložíte. Osobní údaje v něm nejsou, jen vaše odpovědi a výsledky. Obrázky a videa AI neuvidí; značky jsou popsané slovy, u ostatních záběrů jí můžete poslat snímek obrazovky." })));
    fill();
  }

  /* ---------- Nastavení AI: prompt, který se vkládá před exportem ---------- */
  function renderAiSetup() {
    var area = h("textarea", { class: "export-text", id: "setupText", readonly: true, rows: 18, spellcheck: "false" });
    area.value = X.setup();
    var status = h("p", { class: "export-status", role: "status" });
    append(app, [
      h("div", { class: "hero" }, h("h1", { text: "Nastavení AI" }),
        h("p", { text: "Tenhle prompt udělá z ChatGPT, Claude, Gemini nebo jiné AI vašeho učitele. Bude s vámi probírat jedno téma po druhém a zkoušet vás po jedné otázce." })),
      h("ol", { class: "steps" },
        h("li", null, h("b", { text: "Vložte prompt do nového chatu." }), " AI potvrdí, že rozumí, a zeptá se, kdy máte zkoušku."),
        h("li", null, h("b", { text: "Přidejte své výsledky." }), " Připravte si rozbor chyb a vložte ho do stejného chatu."),
        h("li", null, h("b", { text: "Po další zkoušce nanečisto pošlete nový rozbor." }), " AI ho porovná s předchozím.")),
      h("div", { class: "card export" },
        h("div", { class: "btn-row" },
          h("button", { class: "btn primary", type: "button", text: "Zkopírovat prompt", onclick: function () {
            copyText(area, function (ok) {
              status.textContent = ok ? "Zkopírováno. Teď prompt vložte do nového chatu s AI."
                : "Kopírování se nepovedlo. Prompt je označený, zkopírujte ho ručně.";
            });
          } }),
          h("button", { class: "btn", type: "button", text: "Připravit rozbor", onclick: function () { openExport("all"); } })),
        status,
        h("label", { class: "field", for: "setupText" }, "Prompt", area),
        h("p", { class: "muted", text: "Nechcete ho vkládat do každého chatu? V ChatGPT a Claude ho uložte jako pokyny projektu, v Gemini jako Gem." }))
    ]);
  }

  /** navigator.clipboard nemusí být k dispozici (starší prohlížeč, http), pak se kopíruje označený text. */
  function copyText(area, done) {
    function legacy() {
      var ok = false;
      area.focus(); area.setSelectionRange(0, area.value.length);
      try { ok = document.execCommand("copy"); } catch (e) { /* nic */ }
      done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(area.value).then(function () { done(true); }, legacy);
    else legacy();
  }

  function downloadText(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    var a = h("a", { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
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
    card.appendChild(questionHeader(q, h("span", { class: "tag plain", text: q.cats.join(", ") })));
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

  /* Nasazená verze (dist/, viz tools/build_dist.py) načítá výklad a widgety Učení i 3D scénu úvodní stránky zvlášť, až když
   * jsou potřeba: <meta name="et-learn-chunk" content="assets/learn.<hash>.js">. Ve zdrojové verzi meta chybí a vše je načtené hned. */
  function lazyChunk(name) {
    var meta = document.querySelector('meta[name="' + name + '"]');
    var c = { src: meta && meta.getAttribute("content"), state: meta ? "idle" : "done" }, cbs = [];
    c.ready = function () { return c.state === "done"; };
    c.load = function (cb) { // cb(true) = načteno, cb(false) = chyba
      if (c.ready()) { if (cb) cb(true); return; }
      if (cb) cbs.push(cb);
      if (c.state === "loading") return;
      c.state = "loading";
      function finish(ok) { c.state = ok ? "done" : "error"; var list = cbs; cbs = []; list.forEach(function (f) { f(ok); }); }
      var s = document.createElement("script");
      s.onload = function () { finish(true); };
      s.onerror = function () { s.remove(); finish(false); };
      s.src = c.src;
      document.head.appendChild(s);
    };
    return c;
  }
  var learnChunk = lazyChunk("et-learn-chunk"), sceneChunk = lazyChunk("et-scene-chunk");
  function learnReady() { return learnChunk.ready(); }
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
    learnChunk.load(function (ok) {
      if (!box.isConnected || currentKey !== key) return; // mezitím se zobrazilo něco jiného
      if (ok) { render(); window.scrollTo(0, y); return; }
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
        icon("learn"), (ids.length === 1 ? "Proč? " : "") + t.title);
    }));
  }

  function renderLearn() {
    var qs = pool();
    app.appendChild(h("div", { class: "learn-hero" },
      h("h1", { text: "Učení" }),
      h("p", { class: "lead", text: "Každé téma krátce vysvětlí pravidla, na která se test ptá. Ukázky si vyzkoušíte sami a téma pak rovnou procvičíte." })));

    var weak = weakTopics(qs, 5);
    if (weak.length) {
      var wl = h("div", { class: "weak-list" });
      weak.forEach(function (x) {
        wl.appendChild(h("button", { class: "weak-item", type: "button", onclick: function () { openTopic(x.topic.id); } },
          h("span", { text: x.topic.title }),
          h("span", { class: "n", text: x.st.mistakes + " " + plural(x.st.mistakes, "chyba", "chyby", "chyb") })));
      });
      app.appendChild(h("section", { class: "learn-weak" }, h("h2", { text: "Tady chybujete nejvíc" }), wl));
    }

    var nav = h("nav", { class: "scope-nav", "aria-label": "Okruhy" }), body = h("div", { class: "learn-scopes" });
    LN.taxonomy.scopes.forEach(function (sc) {
      var topics = learnTopics().filter(function (t) { return t.scopeKey === sc.key; });
      var nq = qs.filter(function (q) { return q.scope === sc.scope; }).length;
      var list = h("ul", { class: "topic-list" });
      topics.forEach(function (t) {
        var st = topicStats(qs, t.id), has = !!LN.content[t.id];
        list.appendChild(h("li", null, h("button", { class: "topic-item" + (has ? "" : " draft"), type: "button", onclick: function () { openTopic(t.id); } },
          h("b", { text: t.title }),
          h("span", { class: "blurb", text: t.blurb }),
          h("span", { class: "meta" },
            h("span", { text: (has ? "" : "Připravuje se, ") + st.total + " " + plural(st.total, "otázka", "otázky", "otázek") }),
            st.rate == null ? null : h("span", { class: "rate" + rateClass(st.rate), text: pct(st.rate) + " správně" })))));
      });
      var sec = h("section", { class: "learn-scope", id: "okruh-" + sc.key, tabindex: "-1" },
        h("div", { class: "learn-scope-head" }, h("h2", { text: sc.short }), h("span", { class: "muted", text: nq + " " + plural(nq, "otázka", "otázky", "otázek") })), list);
      body.appendChild(sec);
      nav.appendChild(h("button", { type: "button", onclick: function () {
        sec.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); sec.focus({ preventScroll: true });
      } }, sc.short, h("span", { text: String(topics.length) })));
    });
    app.appendChild(h("div", { class: "learn-layout" }, nav, body));
    if ("IntersectionObserver" in window) { // zvýraznění okruhu, který je právě na obrazovce
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var k = Array.prototype.indexOf.call(body.children, e.target);
          Array.prototype.forEach.call(nav.children, function (b, i) { if (i === k) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
        });
      }, { rootMargin: "-20% 0px -70% 0px" });
      Array.prototype.forEach.call(body.children, function (c) { io.observe(c); });
    }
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
        h("button", { class: "btn primary small", type: "button", text: "Zpět k otázce " + (practice.i + 1), onclick: function () {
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
        (st.seen ? ", procvičeno " + st.seen + ", úspěšnost " + pct(st.rate) : "") +
        (st.mistakes ? ", " + st.mistakes + " " + plural(st.mistakes, "chyba", "chyby", "chyb") : "")),
      h("div", { class: "btn-row" },
        st.mistakes ? h("button", { class: "btn", type: "button", text: "Opakovat chyby", onclick: function () {
          startPractice(L.shuffle(st.questions.filter(function (q) { return L.isMistake(stats[q.id]); })), t.title + ", chyby", "mistakes");
        } }) : null,
        h("button", { class: "btn primary", type: "button", text: "Procvičit téma", disabled: !st.total, onclick: function () {
          startPractice(L.shuffle(st.questions), t.title, "practice");
        } }))));

    var all = learnTopics(), idx = all.indexOf(t);
    var prev = all[idx - 1], next = all[idx + 1];
    page.appendChild(h("nav", { class: "topic-nav", "aria-label": "Další témata" },
      prev ? h("button", { class: "btn ghost", type: "button", onclick: function () { openTopic(prev.id); } }, h("small", { text: "Předchozí téma" }), h("span", { text: prev.title })) : h("span"),
      next ? h("button", { class: "btn ghost", type: "button", onclick: function () { openTopic(next.id); } }, h("small", { text: "Další téma" }), h("span", { text: next.title })) : h("span")));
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
  prefetchLearn();
})();
