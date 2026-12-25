/* learn/widgets/signs.js – vlastník: agent signs.
 * Widgety: sign-explorer, sign-quiz, sign-shapes, sign-pairs, sign-validity.
 * Při načtení se nesahá na DOM – vše až v mount(). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  var CATS = [
    { id: "A", label: "Výstražné", short: "A" },
    { id: "P", label: "Přednost", short: "P" },
    { id: "B", label: "Zákazové", short: "B" },
    { id: "C", label: "Příkazové", short: "C" },
    { id: "IP", label: "Informativní provozní", short: "IP" },
    { id: "IZ", label: "Zónové", short: "IZ" },
    { id: "IS", label: "Směrové", short: "IS" },
    { id: "IJ", label: "Informativní jiné", short: "IJ" },
    { id: "E", label: "Dodatkové tabulky", short: "E" },
    { id: "V", label: "Vodorovné", short: "V" },
    { id: "S", label: "Světelné signály", short: "S" },
    { id: "Z", label: "Dopravní zařízení", short: "Z" }
  ];
  var SHAPES = [
    { id: "triangle", label: "Trojúhelník", match: ["triangle", "inverted"] },
    { id: "circle", label: "Kruh", match: ["circle", "octagon"] },
    { id: "rect", label: "Čtverec / obdélník", match: ["square", "rect"] },
    { id: "diamond", label: "Kosočtverec", match: ["diamond"] }
  ];
  var MAIN_CATS = ["A", "P", "B", "C", "IP", "IZ", "IS", "IJ", "E"];

  function catLabel(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].label; return id; }
  function fmt(code) { return root.SignLib ? root.SignLib.fmt(code) : code; }
  function normFn(ctx) {
    var n = ctx && ctx.logic && ctx.logic.normalize;
    return n || function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); };
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /** Seznam kódů podle opts: {cats:[..]} nebo {codes:[..]}; bez opts jen hlavní kategorie (A…E). */
  function pool(opts, needMeaning) {
    var all = Object.keys(L.signs).filter(function (c) { return !L.signs[c].alias; });
    var list = opts && opts.codes ? opts.codes.filter(function (c) { return L.signs[c]; })
      : all.filter(function (c) { return (opts && opts.cats ? opts.cats : MAIN_CATS).indexOf(L.signs[c].cat) !== -1; });
    if (needMeaning) list = list.filter(function (c) { return L.signs[c].meaning; });
    return list;
  }
  function draw(code, size) { return L.drawSign(code, size); }

  /* ======================================================================
   * sign-explorer – katalog s filtrem a detailem
   * ==================================================================== */
  L.widget("sign-explorer", {
    title: "Katalog dopravních značek",
    mount: function (el, ctx, opts) {
      var h = L.h, norm = normFn(ctx);
      var codes = pool(opts && (opts.cats || opts.codes) ? opts : { cats: CATS.map(function (c) { return c.id; }) });
      var state = { cat: (opts && opts.cat) || "", shape: "", q: "", test: false, sel: null };
      var cats = CATS.filter(function (c) { return codes.some(function (k) { return L.signs[k].cat === c.id; }); });
      var multiCat = cats.length > 1;

      var search = h("input", { type: "search", class: "sg-search", placeholder: "Hledat název, kód nebo význam…", "aria-label": "Hledat značku" });
      var catChips = h("div", { class: "w-chips", role: "group", "aria-label": "Kategorie" });
      var shapeChips = h("div", { class: "w-chips", role: "group", "aria-label": "Tvar" });
      var status = h("p", { class: "sg-status", "aria-live": "polite" });
      var grid = h("div", { class: "sg-grid", role: "list" });
      var detail = h("section", { class: "sg-detail", "aria-live": "polite", tabindex: "-1" });

      function chip(group, label, value, key, count) {
        var b = h("button", { type: "button", class: "w-chip", "aria-pressed": String(state[key] === value), onclick: function () {
          state[key] = state[key] === value && value !== "" ? "" : value;
          sync(); refresh();
        } }, label, count != null ? h("span", { class: "sg-count", text: String(count) }) : null);
        b.dataset.key = key; b.dataset.value = value;
        group.appendChild(b);
        return b;
      }
      if (multiCat) {
        chip(catChips, "Vše", "", "cat");
        cats.forEach(function (c) {
          var n = codes.filter(function (k) { return L.signs[k].cat === c.id; }).length;
          var b = chip(catChips, c.short, c.id, "cat", n);
          b.title = c.label; b.setAttribute("aria-label", c.label + " (" + c.short + "), " + n);
        });
      }
      chip(shapeChips, "Každý tvar", "", "shape");
      SHAPES.forEach(function (s) { chip(shapeChips, s.label, s.id, "shape"); });
      var testChip = h("button", { type: "button", class: "w-chip sg-testchip", "aria-pressed": "false", onclick: function () {
        state.test = !state.test; testChip.setAttribute("aria-pressed", String(state.test)); refresh();
      } }, "Jen značky z testu");
      shapeChips.appendChild(testChip);

      function sync() {
        [catChips, shapeChips].forEach(function (grp) {
          Array.prototype.forEach.call(grp.querySelectorAll("button[data-key]"), function (b) {
            b.setAttribute("aria-pressed", String(state[b.dataset.key] === b.dataset.value));
          });
        });
      }

      var items = {};
      codes.forEach(function (code) {
        var d = L.signs[code];
        var b = h("button", { type: "button", class: "sg-item", role: "listitem", "aria-label": fmt(code) + " – " + d.name, title: d.name, onclick: function () { select(code, true); } },
          draw(code, 52), h("span", { class: "sg-code", text: fmt(code) }));
        b.dataset.code = code;
        items[code] = { btn: b, idx: norm(code + " " + fmt(code) + " " + d.name + " " + (d.meaning || "")) };
        grid.appendChild(b);
      });

      function visible() {
        var words = norm(state.q).split(" ").filter(Boolean);
        var sh = state.shape ? SHAPES.filter(function (s) { return s.id === state.shape; })[0].match : null;
        return codes.filter(function (code) {
          var d = L.signs[code];
          if (state.cat && d.cat !== state.cat) return false;
          if (sh && sh.indexOf(d.shape) === -1) return false;
          if (state.test && !d.test) return false;
          var idx = items[code].idx;
          for (var i = 0; i < words.length; i++) if (idx.indexOf(words[i]) === -1) return false;
          return true;
        });
      }
      function refresh() {
        var vis = visible(), set = {};
        vis.forEach(function (c) { set[c] = 1; });
        codes.forEach(function (c) { items[c].btn.hidden = !set[c]; });
        status.textContent = vis.length ? "Zobrazeno " + vis.length + " z " + codes.length + " značek." : "Žádná značka neodpovídá filtru.";
        if (!state.sel || !set[state.sel]) { if (vis.length) select(vis[0], false); }
      }

      function select(code, userAction) {
        state.sel = code;
        codes.forEach(function (c) { items[c].btn.setAttribute("aria-current", c === code ? "true" : "false"); });
        renderDetail(code);
        if (userAction && window.matchMedia && window.matchMedia("(max-width: 760px)").matches) {
          detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
      function renderDetail(code) {
        var d = L.signs[code];
        L.clear(detail);
        detail.appendChild(h("div", { class: "sg-detail-art" }, draw(code, 150)));
        var body = h("div", { class: "sg-detail-body" });
        body.appendChild(h("div", { class: "sg-detail-meta" },
          h("span", { class: "sg-badge", text: fmt(code) }),
          h("span", { class: "sg-cat", text: catLabel(d.cat) }),
          d.test ? h("span", { class: "sg-badge sg-badge-test", text: "v testu" }) : null));
        body.appendChild(h("h4", { class: "sg-detail-name", text: d.name }));
        if (d.meaning) body.appendChild(h("p", { class: "sg-detail-meaning", text: d.meaning }));
        if (d.tip) body.appendChild(h("p", { class: "sg-detail-tip" }, h("b", { text: "Pozor: " }), d.tip));
        var see = (d.see || []).filter(function (c) { return L.signs[c]; });
        if (see.length) {
          var row = h("div", { class: "sg-see" }, h("span", { class: "sg-see-label", text: "Nezaměňte s:" }));
          see.forEach(function (c) {
            row.appendChild(h("button", { type: "button", class: "sg-see-btn", title: L.signs[c].name, "aria-label": "Zobrazit " + fmt(c) + " – " + L.signs[c].name, onclick: function () {
              if (items[c] && items[c].btn.hidden) { state.cat = ""; state.shape = ""; state.q = ""; state.test = false; search.value = ""; testChip.setAttribute("aria-pressed", "false"); sync(); refresh(); }
              select(c, false);
              if (items[c]) items[c].btn.focus({ preventScroll: true });
              detail.focus({ preventScroll: true });
            } }, draw(c, 40), h("span", { text: fmt(c) })));
          });
          body.appendChild(row);
        }
        detail.appendChild(body);
      }

      // klávesnice: šipky v mřížce
      grid.addEventListener("keydown", function (ev) {
        var keys = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: "down", ArrowUp: "up", Home: "home", End: "end" };
        if (!(ev.key in keys)) return;
        var btns = Array.prototype.filter.call(grid.children, function (b) { return !b.hidden; });
        var i = btns.indexOf(document.activeElement);
        if (i === -1) return;
        var cols = Math.max(1, Math.round(grid.clientWidth / (btns[0].offsetWidth + 6)));
        var k = keys[ev.key], j = i;
        if (k === 1 || k === -1) j = i + k;
        else if (k === "down") j = i + cols; else if (k === "up") j = i - cols;
        else if (k === "home") j = 0; else if (k === "end") j = btns.length - 1;
        j = Math.max(0, Math.min(btns.length - 1, j));
        ev.preventDefault();
        btns[j].focus();
        select(btns[j].dataset.code, false);
      });
      search.addEventListener("input", function () { state.q = search.value; refresh(); });

      el.appendChild(h("div", { class: "sg-explorer" },
        h("div", { class: "sg-filters" }, search, multiCat ? catChips : null, shapeChips, status),
        h("div", { class: "sg-layout" }, h("div", { class: "sg-grid-wrap" }, grid), detail)));
      sync();
      refresh();
      if (opts && opts.code && items[opts.code]) select(opts.code, false);
    }
  });

  /* ======================================================================
   * sign-quiz – kartičky: značka → význam / název → značka
   * ==================================================================== */
  L.widget("sign-quiz", {
    title: "Kvíz: poznáš značku?",
    mount: function (el, ctx, opts) {
      var h = L.h;
      var codes = pool(opts, true);
      if (codes.length < 3) { el.appendChild(h("p", { class: "w-note", text: "Pro kvíz je potřeba alespoň 3 značky." })); return; }
      var limit = (opts && opts.n) || 12;
      var mode = (opts && opts.mode) || "sign";
      var deck, cur, answered, stats;
      var head = h("div", { class: "sg-cards-head" });
      var modeChips = h("div", { class: "w-chips", role: "group", "aria-label": "Režim kvízu" });
      var score = h("div", { class: "sg-score", "aria-live": "polite" });
      var stage = h("div", { class: "sg-cards-stage" });
      var feedback = h("div", { class: "sg-feedback", "aria-live": "polite" });
      var nextBtn = h("button", { type: "button", class: "btn primary small sg-next", text: "Další značka →", hidden: true, onclick: next });

      [["sign", "Značka → význam"], ["name", "Význam → značka"]].forEach(function (m) {
        var b = h("button", { type: "button", class: "w-chip", "aria-pressed": String(mode === m[0]), text: m[1], onclick: function () {
          mode = m[0];
          Array.prototype.forEach.call(modeChips.children, function (x) { x.setAttribute("aria-pressed", String(x === b)); });
          start();
        } });
        modeChips.appendChild(b);
      });
      head.appendChild(modeChips);
      head.appendChild(score);

      function distractors(code) {
        var d = L.signs[code];
        var others = codes.filter(function (c) { return c !== code && L.signs[c].name !== d.name; });
        // nejdřív zaměnitelné (see), pak stejný tvar a kategorie, pak stejná kategorie
        var see = (d.see || []).filter(function (c) { return others.indexOf(c) !== -1; });
        var sameShape = shuffle(others.filter(function (c) { return L.signs[c].shape === d.shape && L.signs[c].cat === d.cat && see.indexOf(c) === -1; }));
        var sameCat = shuffle(others.filter(function (c) { return L.signs[c].cat === d.cat; }));
        var picked = [];
        shuffle(see).concat(sameShape, sameCat, shuffle(others)).forEach(function (c) {
          if (picked.length < 2 && picked.indexOf(c) === -1 && picked.every(function (p) { return L.signs[p].name !== L.signs[c].name; })) picked.push(c);
        });
        return picked;
      }
      function updateScore() {
        score.textContent = "Série " + stats.streak + " · nejlepší " + stats.best + " · správně " + stats.ok + "/" + stats.total + " · zbývá " + (deck.length + (answered ? 0 : 1));
      }
      function start() {
        deck = shuffle(codes).slice(0, Math.min(limit, codes.length));
        stats = { ok: 0, total: 0, streak: 0, best: stats ? stats.best : 0, wrong: {} };
        next();
      }
      function next() {
        L.clear(stage); L.clear(feedback); feedback.className = "sg-feedback";
        nextBtn.hidden = true;
        if (!deck.length) return finish();
        cur = deck.shift(); answered = false;
        var d = L.signs[cur];
        var choices = shuffle([cur].concat(distractors(cur)));
        var opts = h("div", { class: "sg-options sg-options-" + mode, role: "group", "aria-label": "Možnosti odpovědi" });
        if (mode === "sign") {
          stage.appendChild(h("div", { class: "sg-cards-sign" }, draw(cur, 130)));
          stage.appendChild(h("p", { class: "sg-cards-ask", text: "Co znamená tato značka?" }));
        } else {
          stage.appendChild(h("p", { class: "sg-cards-ask" }, "Která značka to je: ", h("b", { text: "„" + d.name + "“" })));
          if (d.meaning && d.meaning.length < 200) stage.appendChild(h("p", { class: "sg-cards-hint", text: d.meaning }));
        }
        choices.forEach(function (c, i) {
          var cd = L.signs[c];
          var b = h("button", { type: "button", class: "sg-option", "data-code": c, onclick: function () { answer(c, b); } },
            h("span", { class: "sg-key", text: String(i + 1), "aria-hidden": "true" }),
            mode === "sign" ? h("span", { class: "sg-option-text", text: cd.name }) : draw(c, 84));
          if (mode === "name") b.setAttribute("aria-label", "Možnost " + (i + 1) + ": " + fmt(c));
          opts.appendChild(b);
        });
        stage.appendChild(opts);
        updateScore();
        var first = opts.querySelector("button");
        if (first && el.contains(document.activeElement)) first.focus();
      }
      function answer(code, btn) {
        if (answered) return;
        answered = true;
        var ok = code === cur, d = L.signs[cur];
        stats.total++;
        if (ok) { stats.ok++; stats.streak++; stats.best = Math.max(stats.best, stats.streak); }
        else {
          stats.streak = 0;
          // chybnou značku vrátíme do balíčku dřív (za 2 karty)
          stats.wrong[cur] = (stats.wrong[cur] || 0) + 1;
          if (stats.wrong[cur] <= 2) deck.splice(Math.min(2, deck.length), 0, cur);
        }
        Array.prototype.forEach.call(stage.querySelectorAll(".sg-option"), function (b) {
          b.disabled = true;
          if (b.dataset.code === cur) b.classList.add("is-right");
          else if (b === btn) b.classList.add("is-wrong");
        });
        feedback.className = "sg-feedback " + (ok ? "good" : "bad");
        feedback.appendChild(h("div", { class: "sg-fb-head" }, mode === "name" ? draw(cur, 44) : null,
          h("b", { text: (ok ? "Správně! " : "Chyba. ") + fmt(cur) + " – " + d.name })));
        if (d.meaning) feedback.appendChild(h("p", { text: d.meaning }));
        if (!ok && d.tip) feedback.appendChild(h("p", { class: "sg-fb-tip", text: d.tip }));
        if (!ok) feedback.appendChild(h("p", { class: "sg-fb-tip", text: "Tuhle značku dostanete znovu za chvíli." }));
        nextBtn.hidden = false;
        nextBtn.focus({ preventScroll: true });
        updateScore();
      }
      function finish() {
        var pct = stats.total ? Math.round(100 * stats.ok / stats.total) : 0;
        stage.appendChild(h("div", { class: "sg-finish" },
          h("p", { class: "sg-finish-big", text: pct + " %" }),
          h("p", { text: "Správně " + stats.ok + " z " + stats.total + " odpovědí, nejdelší série " + stats.best + "." }),
          h("button", { type: "button", class: "btn primary small", text: "Nové kolo", onclick: start })));
        updateScore();
      }
      el.addEventListener("keydown", function (ev) {
        if (ev.target && ev.target.tagName === "INPUT") return;
        if (!answered && /^[1-3]$/.test(ev.key)) {
          var b = stage.querySelectorAll(".sg-option")[Number(ev.key) - 1];
          if (b) { ev.preventDefault(); b.click(); }
        }
      });
      el.appendChild(h("div", { class: "sg-cards" }, head, stage, feedback, h("div", { class: "sg-cards-foot" }, nextBtn,
        h("span", { class: "w-note", text: "Klávesy 1–3 vybírají odpověď. Chybné značky se vracejí dřív." }))));
      start();
    }
  });

  /* ======================================================================
   * sign-shapes – tvar a barva prozradí druh značky
   * ==================================================================== */
  var GROUPS = [
    { id: "warn", sample: "A22", title: "Výstraha", rule: "Bílý trojúhelník s červeným okrajem, hrotem nahoru.",
      text: "Upozorňuje na nebezpečí, které by řidič nemusel včas rozpoznat. Nic nezakazuje ani nepřikazuje – řidič má přizpůsobit jízdu.",
      ex: ["A1a", "A8", "A11", "A15", "A24", "A29"], trap: "Výjimka: P 1 má tvar trojúhelníku, ale upravuje přednost (jedete po hlavní)." },
    { id: "prio", sample: "P4", title: "Přednost", rule: "Obrácený trojúhelník, osmiúhelník STOP, žlutý kosočtverec.",
      text: "Říká, kdo má na křižovatce nebo v úzkém místě přednost. Tvary jsou záměrně jedinečné, aby šly poznat i zezadu nebo pod sněhem.",
      ex: ["P2", "P3", "P4", "P6", "P1", "P7", "P8"], trap: "P 7 je kulatá s červeným okrajem a P 8 modrý čtverec – přesto patří mezi značky přednosti." },
    { id: "ban", sample: "B1", title: "Zákaz", rule: "Bílý kruh s červeným okrajem.",
      text: "Něco zakazuje nebo omezuje (vjezd, rychlost, předjíždění, hmotnost…). Platí od místa značky.",
      ex: ["B1", "B2", "B11", "B13", "B20a", "B21a", "B24a", "B32"] },
    { id: "stop", sample: "B28", title: "Zastavení a stání", rule: "Modrý kruh s červeným okrajem.",
      text: "Dvě zákazové značky s modrým podkladem: křížek zakazuje zastavení, jedna čára zakazuje stání.",
      ex: ["B28", "B29"] },
    { id: "end", sample: "B26", title: "Konec zákazu", rule: "Bílý kruh, šedý symbol, černé šikmé čáry.",
      text: "Ukončuje dříve stanovený zákaz. B 26 ukončuje všechny zákazy pro jedoucí vozidla.",
      ex: ["B20b", "B21b", "B23b", "B26"] },
    { id: "order", sample: "C2a", title: "Příkaz", rule: "Modrý kruh s bílým symbolem.",
      text: "Něco přikazuje: směr jízdy, objíždění, stezku, řetězy, nejnižší rychlost. Konec příkazu = červený šikmý pruh.",
      ex: ["C1", "C2b", "C4a", "C5a", "C6a", "C8a", "C15a", "C6b"] },
    { id: "info", sample: "IP4a", title: "Informace", rule: "Modrý čtverec nebo obdélník.",
      text: "Informuje (jednosměrka, parkoviště, přechod, doporučená rychlost). Většinou nic nepřikazuje.",
      ex: ["IP4a", "IP5", "IP6", "IP11a", "IP13e", "IP10a"] },
    { id: "zone", sample: "IZ5a", title: "Zóna", rule: "Velký obdélník; konec zóny je přeškrtnutý.",
      text: "Platí pro celé území až ke značce konce zóny – ne jen do nejbližší křižovatky.",
      ex: ["IZ4a", "IZ5a", "IZ8a", "IZ10a", "IZ2a", "IZ5b"] },
    { id: "plate", sample: "E3a", title: "Dodatková tabulka", rule: "Bílá obdélníková tabulka s černým okrajem pod značkou.",
      text: "Upřesňuje značku nad sebou: vzdálenost, úsek, směr, čas, druh vozidla, tvar křižovatky.",
      ex: ["E2b", "E3a", "E7b", "E8d", "E12a", "E13"] }
  ];
  function groupOf(code) {
    var d = L.signs[code];
    if (!d) return null;
    if (d.cat === "A") return "warn";
    if (d.cat === "P") return "prio";
    if (code === "B28" || code === "B29") return "stop";
    if (d.cat === "B") return d.frame === "end" ? "end" : "ban";
    if (d.cat === "C") return "order";
    if (d.cat === "IZ") return "zone";
    if (d.cat === "E") return "plate";
    if (d.cat === "IP" || d.cat === "IJ") return "info";
    return null;
  }

  L.widget("sign-shapes", {
    title: "Tvar a barva prozradí druh značky",
    mount: function (el, ctx) {
      var h = L.h;
      var tiles = h("div", { class: "sg-shape-tiles", role: "tablist", "aria-label": "Druhy značek" });
      var panel = h("div", { class: "sg-shape-panel", role: "tabpanel", "aria-live": "polite" });
      var btns = [];
      GROUPS.forEach(function (gp, i) {
        var b = h("button", { type: "button", class: "sg-shape-tile", role: "tab", "aria-selected": "false", id: null, onclick: function () { show(i); } },
          draw(gp.sample, 54), h("span", { text: gp.title }));
        btns.push(b);
        tiles.appendChild(b);
      });
      tiles.addEventListener("keydown", function (ev) {
        var i = btns.indexOf(document.activeElement);
        if (i === -1) return;
        var j = ev.key === "ArrowRight" ? i + 1 : ev.key === "ArrowLeft" ? i - 1 : null;
        if (j === null) return;
        j = (j + btns.length) % btns.length;
        ev.preventDefault(); btns[j].focus(); show(j);
      });
      function show(i) {
        var gp = GROUPS[i];
        btns.forEach(function (b, k) { b.setAttribute("aria-selected", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
        L.clear(panel);
        panel.appendChild(h("h4", { class: "sg-shape-title", text: gp.title }));
        panel.appendChild(h("p", { class: "sg-shape-rule" }, h("b", { text: "Poznáte ji: " }), gp.rule));
        panel.appendChild(h("p", { text: gp.text }));
        var row = h("div", { class: "sg-shape-ex" });
        gp.ex.forEach(function (c) {
          if (!L.signs[c]) return;
          row.appendChild(h("figure", { class: "sg-mini" }, draw(c, 60), h("figcaption", null, h("b", { text: fmt(c) }), " ", L.signs[c].name)));
        });
        panel.appendChild(row);
        if (gp.trap) panel.appendChild(h("p", { class: "sg-detail-tip" }, h("b", { text: "Výjimka: " }), gp.trap.replace(/^Výjimka: /, "")));
      }

      // mini hra: poznej druh podle tvaru
      var game = h("div", { class: "sg-shape-game" });
      var gSign = h("div", { class: "sg-shape-game-sign" });
      var gOpts = h("div", { class: "w-chips", role: "group", "aria-label": "Druh značky" });
      var gFb = h("p", { class: "sg-shape-game-fb", "aria-live": "polite" });
      var gScore = { ok: 0, n: 0 }, gCur = null;
      var gPool = Object.keys(L.signs).filter(function (c) { return !L.signs[c].alias && groupOf(c); });
      var playable = GROUPS.filter(function (gp) { return gp.id !== "stop"; });
      function gNext() {
        gCur = gPool[Math.floor(Math.random() * gPool.length)];
        L.clear(gSign); gSign.appendChild(draw(gCur, 88));
        gFb.textContent = ""; gFb.className = "sg-shape-game-fb";
        Array.prototype.forEach.call(gOpts.children, function (b) { b.disabled = false; b.setAttribute("aria-pressed", "false"); });
      }
      playable.forEach(function (gp) {
        gOpts.appendChild(h("button", { type: "button", class: "w-chip", text: gp.title, onclick: function (ev) {
          var want = groupOf(gCur); if (want === "stop") want = "ban";
          var ok = gp.id === want;
          gScore.n++; if (ok) gScore.ok++;
          ev.currentTarget.setAttribute("aria-pressed", "true");
          var right = GROUPS.filter(function (x) { return x.id === want; })[0];
          gFb.className = "sg-shape-game-fb " + (ok ? "good" : "bad");
          gFb.textContent = (ok ? "Ano – " : "Ne, je to " + right.title.toLowerCase() + ": ") + fmt(gCur) + " " + L.signs[gCur].name + ". (" + gScore.ok + "/" + gScore.n + ")";
          Array.prototype.forEach.call(gOpts.children, function (b) { b.disabled = true; });
          setTimeout(gNext, ok ? 1100 : 2600);
        } }));
      });
      game.appendChild(h("p", { class: "sg-shape-game-title" }, h("b", { text: "Vyzkoušejte: " }), "jakého druhu je tato značka?"));
      game.appendChild(h("div", { class: "sg-shape-game-row" }, gSign, h("div", null, gOpts, gFb)));

      el.appendChild(h("div", { class: "sg-shapes" }, tiles, panel, game));
      show(0);
      gNext();
    }
  });

  /* ======================================================================
   * sign-pairs – často zaměňované značky
   * ==================================================================== */
  var PAIRS = [
    { codes: ["B28", "B29"], asks: [["Tady nesmíte zastavit ani na chvíli, aby vystoupil spolujezdec.", "B28"], ["Tady smíte krátce zastavit, aby vystoupil spolujezdec – stát ale ne.", "B29"]],
      diff: "Křížek = zákaz zastavení (i stání). Jedna čára = jen zákaz stání; zastavit k nastoupení/vystoupení osob nebo naložení/složení nákladu smíte." },
    { codes: ["P2", "P3"], asks: [["Na příští křižovatce máte přednost.", "P2"], ["Hlavní silnice tu končí.", "P3"]],
      diff: "Žlutý kosočtverec = hlavní silnice. Přeškrtnutý černými čarami = konec hlavní." },
    { codes: ["B1", "B2"], asks: [["Nesmí sem žádné vozidlo – z žádné strany.", "B1"], ["Typicky na výjezdu z jednosměrky: z této strany se nevjíždí.", "B2"]],
      diff: "Prázdný kruh = zákaz vjezdu v obou směrech. Červený kruh s bílým pruhem = zákaz vjezdu z této strany." },
    { codes: ["B20a", "C6a", "IP5"], asks: [["Nesmíte jet rychleji, než je uvedeno.", "B20a"], ["Musíte jet nejméně uvedenou rychlostí.", "C6a"], ["Rychlost je jen doporučená.", "IP5"]],
      diff: "Červený kruh = nejvýše. Modrý kruh = nejméně. Modrý čtverec = doporučení." },
    { codes: ["B3", "B11"], asks: [["Motocykl bez postranního vozíku sem vjet smí.", "B3"], ["Nesmí sem žádné motorové vozidlo, ani motocykl.", "B11"]],
      diff: "Jen auto = zákaz pro motorová vozidla kromě motocyklů bez vozíku. Auto + motocykl = zákaz pro všechna motorová vozidla." },
    { codes: ["P7", "P8"], asks: [["Musíte dát přednost protijedoucím.", "P7"], ["Máte přednost před protijedoucími.", "P8"]],
      diff: "Kruh s červeným okrajem = dáváte přednost (přednost má černá šipka). Modrý čtverec = máte přednost vy." },
    { codes: ["A3", "P1"], asks: [["Na křižovatce platí pravidlo pravé ruky.", "A3"], ["Jedete po hlavní silnici, vedlejší vám dává přednost.", "P1"]],
      diff: "Křížek přednost neupravuje (pravá ruka). Tlustá svislá čára = vaše hlavní silnice." },
    { codes: ["A7a", "A7b"], asks: [["Upozorňuje na výtluky, díry a hrboly.", "A7a"], ["Upozorňuje na umělý zpomalovací práh.", "A7b"]],
      diff: "Dva hrboly = nerovnost vozovky. Jeden hrb = zpomalovací práh." },
    { codes: ["A29", "A30"], asks: [["Přejezd má závory.", "A29"], ["Přejezd nemá závory.", "A30"]],
      diff: "Plot = se závorami. Lokomotiva = bez závor." },
    { codes: ["A13", "A14"], asks: [["Pozor na domácí zvířata (pasoucí se krávy).", "A13"], ["Pozor na divokou zvěř.", "A14"]],
      diff: "Kráva = domácí zvířata. Jelen = volně žijící zvěř." },
    { codes: ["C2b", "C3a", "C4a"], asks: [["Odbočte vpravo na nejbližší křižovatce.", "C2b"], ["Jeďte vpravo už v místě značky.", "C3a"], ["Objeďte překážku zprava.", "C4a"]],
      diff: "Zahnutá šipka nahoru a doprava = směr na křižovatce. Šipka zalomená dolů = hned zde. Šikmá šipka dolů = objíždění překážky." },
    { codes: ["A17", "A18"], asks: [["Od kol odlétávají kamínky.", "A17"], ["Na silnici mohou padat kameny ze svahu.", "A18"]],
      diff: "Auto s odlétávajícím štěrkem = A 17. Skála s kameny = A 18." },
    { codes: ["IP13d", "IP13e", "IP13f"], asks: [["Zaparkujete a pokračujete hromadnou dopravou.", "IP13d"], ["Jen zastavíte, aby někdo vystoupil nebo nastoupil.", "IP13e"], ["Zaparkujete a pokračujete jako spolujezdec v jiném autě.", "IP13f"]],
      diff: "P+R = Park and Ride (MHD). K+R = Kiss and Ride (vystoupit/nastoupit). P+D = Park and Drive (spolujízda)." },
    { codes: ["E7b", "E8d"], asks: [["Ukazuje jen směr k místu, kde značka platí.", "E7b"], ["Ukazuje úsek platnosti značky i jeho délku.", "E8d"]],
      diff: "Šipka bez čísla = směr (E 7b). Šipka s délkou = úsek platnosti (E 8d)." },
    { codes: ["A24", "C15a"], asks: [["Varuje před náledím.", "A24"], ["Přikazuje zimní výbavu bez ohledu na datum.", "C15a"]],
      diff: "Vločka v trojúhelníku = výstraha. Auto s vločkou v modrém kruhu = příkaz." },
    { codes: ["B18", "B19"], asks: [["Nesmí sem vozidla s výbušninami nebo hořlavinami.", "B18"], ["Nesmí sem vozidla s nákladem, který může znečistit vodu.", "B19"]],
      diff: "Vozidlo s oranžovou zádí = nebezpečný náklad. Oranžová cisterna nad modrými vlnami = ohrožení vody a životního prostředí." },
    { codes: ["A2a", "A2b"], asks: [["Dvojitá zatáčka – první je vpravo.", "A2a"], ["Dvojitá zatáčka – první je vlevo.", "A2b"]],
      diff: "Čtěte symbol zdola: kam se stočí jako první, to rozhoduje." }
  ];

  L.widget("sign-pairs", {
    title: "Nezaměňte: podobné značky",
    mount: function (el, ctx, opts) {
      var h = L.h;
      var pairs = PAIRS.filter(function (p) { return p.codes.every(function (c) { return L.signs[c]; }); });
      if (opts && opts.cats) pairs = pairs.filter(function (p) { return p.codes.some(function (c) { return opts.cats.indexOf(L.signs[c].cat) !== -1; }); });
      if (!pairs.length) return;
      var order = shuffle(pairs), i = 0, score = { ok: 0, n: 0 }, done = false;
      var prog = h("div", { class: "sg-pair-prog", "aria-live": "polite" });
      var ask = h("p", { class: "sg-pair-ask" });
      var row = h("div", { class: "sg-pair-row", role: "group", "aria-label": "Vyberte značku" });
      var fb = h("div", { class: "sg-feedback", "aria-live": "polite" });
      var nav = h("div", { class: "sg-pair-nav" },
        h("button", { type: "button", class: "btn small", text: "← Předchozí", onclick: function () { go(-1); } }),
        h("button", { type: "button", class: "btn primary small", text: "Další dvojice →", onclick: function () { go(1); } }));
      function go(step) { i = (i + step + order.length) % order.length; render(); }
      function render() {
        var p = order[i], q = p.asks[Math.floor(Math.random() * p.asks.length)];
        done = false;
        prog.textContent = "Dvojice " + (i + 1) + " z " + order.length + " · správně " + score.ok + "/" + score.n;
        ask.textContent = q[0];
        L.clear(row); L.clear(fb); fb.className = "sg-feedback";
        shuffle(p.codes).forEach(function (c) {
          var b = h("button", { type: "button", class: "sg-pair-btn", "aria-label": fmt(c), onclick: function () {
            if (done) return;
            done = true; score.n++;
            var ok = c === q[1];
            if (ok) score.ok++;
            Array.prototype.forEach.call(row.children, function (x) {
              x.disabled = true;
              x.classList.add(x.dataset.code === q[1] ? "is-right" : "is-dim");
              if (x === b && !ok) x.classList.add("is-wrong");
              x.querySelector(".sg-pair-name").hidden = false;
            });
            fb.className = "sg-feedback " + (ok ? "good" : "bad");
            fb.appendChild(h("b", { text: ok ? "Správně." : "Ne – správně je " + fmt(q[1]) + "." }));
            fb.appendChild(h("p", { text: p.diff }));
            prog.textContent = "Dvojice " + (i + 1) + " z " + order.length + " · správně " + score.ok + "/" + score.n;
          } }, draw(c, 96), h("span", { class: "sg-pair-name", hidden: true }, h("b", { text: fmt(c) }), " " + L.signs[c].name));
          b.dataset.code = c;
          row.appendChild(b);
        });
      }
      el.appendChild(h("div", { class: "sg-pairs" }, prog, ask, row, fb, nav));
      render();
    }
  });

  /* ======================================================================
   * sign-validity – kde značka přestává platit (projíždění úsekem)
   * ==================================================================== */
  var SCEN = [
    { id: "speed", label: "Rychlost a křižovatka",
      intro: "Mimo obec. Za značkou B 20a smíte jet nejvýše 50 km/h. Co ji ukončí?",
      base: "Mimo obec: nejvýše 90 km/h (osobní auto).",
      items: [{ x: 14, sign: ["B20a"] }, { x: 40, field: 1 }, { x: 66, junction: 1 }],
      rules: [{ from: 14, to: 66, code: "B20a", text: "Nejvýše 50 km/h" }],
      events: [{ x: 14, text: "Značka B 20a: od teď nejvýše 50 km/h." }, { x: 40, text: "Vyústění polní cesty není křižovatka – omezení platí dál." },
        { x: 66, text: "Křižovatka ukončila platnost B 20a. Znovu platí obecný limit." }] },
    { id: "zone", label: "Zóna platí přes křižovatky",
      intro: "Obytná zóna platí na celém území, dokud ji neukončí značka IZ 5b.",
      base: "V obci: nejvýše 50 km/h.",
      items: [{ x: 12, sign: ["IZ5a"] }, { x: 38, junction: 1 }, { x: 60, junction: 1 }, { x: 84, sign: ["IZ5b"] }],
      rules: [{ from: 12, to: 84, code: "IZ5a", text: "Obytná zóna: nejvýše 20 km/h, chodci smějí po celé šířce, stání jen na parkovišti" }],
      events: [{ x: 12, text: "Vjezd do obytné zóny." }, { x: 38, text: "Křižovatka zónu NEukončuje." }, { x: 60, text: "Ani další křižovatka – zóna trvá." },
        { x: 84, text: "IZ 5b – konec obytné zóny. Dál platí běžná pravidla v obci." }] },
    { id: "end", label: "Konec všech zákazů",
      intro: "Zákaz předjíždění a rychlostní limit ukončí jediná značka B 26 – zákaz zastavení ale ne.",
      base: "Mimo obec: nejvýše 90 km/h, předjíždět se smí.",
      items: [{ x: 12, sign: ["B20a", "B21a"] }, { x: 26, sign: ["B28"] }, { x: 62, sign: ["B26"] }, { x: 82, junction: 1 }],
      rules: [{ from: 12, to: 62, code: "B20a", text: "Nejvýše 50 km/h" }, { from: 12, to: 62, code: "B21a", text: "Zákaz předjíždění motorových vozidel" },
        { from: 26, to: 82, code: "B28", text: "Zákaz zastavení (na pravé straně)" }],
      events: [{ x: 12, text: "Rychlostní limit + zákaz předjíždění." }, { x: 26, text: "Zákaz zastavení na straně, kde je značka." },
        { x: 62, text: "B 26 ukončila zákazy pro jedoucí vozidla. Zákaz zastavení trvá – netýká se jízdy." }, { x: 82, text: "Zákaz zastavení skončil na křižovatce." }] },
    { id: "yield", label: "Dej přednost jen jednou",
      intro: "P 4 platí jen pro nejbližší křižovatku. Na další křižovatce bez značek platí pravidlo pravé ruky.",
      base: "Bez značek: na křižovatce dáváte přednost vozidlům zprava.",
      items: [{ x: 26, sign: ["P4"] }, { x: 36, junction: 1 }, { x: 74, junction: 1 }],
      rules: [{ from: 26, to: 36, code: "P4", text: "Na nejbližší křižovatce dáte přednost všem na hlavní" }],
      events: [{ x: 26, text: "P 4 se týká jen této křižovatky." }, { x: 36, text: "Křižovatku jste projeli – P 4 už neplatí." },
        { x: 74, text: "Tady žádná značka není: přednost zprava." }] }
  ];

  L.widget("sign-validity", {
    title: "Kde značka přestává platit?",
    mount: function (el, ctx) {
      var h = L.h, s = L.s;
      var cur = SCEN[0], pos = 0, timer = null;
      var chips = h("div", { class: "w-chips", role: "group", "aria-label": "Situace" });
      var intro = h("p", { class: "w-note sg-val-intro" });
      var svgWrap = h("div", { class: "w-stage sg-val-stage" });
      var slider = h("input", { type: "range", min: 0, max: 100, step: 1, value: 0, "aria-label": "Poloha vozidla na silnici" });
      var playBtn = h("button", { type: "button", class: "btn small", text: "▶ Projet" });
      var out = h("div", { class: "sg-val-out", "aria-live": "polite" });
      var car = null, shown = null;
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      SCEN.forEach(function (sc) {
        chips.appendChild(h("button", { type: "button", class: "w-chip", "aria-pressed": String(sc === cur), text: sc.label, onclick: function (ev) {
          cur = sc; Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute("aria-pressed", String(b === ev.currentTarget)); });
          stop(); pos = 0; slider.value = 0; build(); update();
        } }));
      });

      var X0 = 30, X1 = 690, RY = 150, W = 720;
      function px(x) { return X0 + (X1 - X0) * x / 100; }
      function build() {
        intro.textContent = cur.intro;
        L.clear(svgWrap);
        W = window.innerWidth < 500 ? 360 : 720; // el ještě nemusí být v dokumentu
        X1 = W - 30;
        var svg = s("svg", { viewBox: "0 0 " + W + " 220", class: "g-svg", role: "img", "aria-label": "Silnice se značkami: " + cur.label });
        svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: 220, class: "g-grass" }));
        cur.items.forEach(function (it) {
          if (it.junction) L.append(svg, [s("rect", { x: px(it.x) - 24.6, y: 0, width: 49.2, height: 220, class: "g-verge" }), s("rect", { x: px(it.x) - 22, y: 0, width: 44, height: 220, class: "g-asphalt" }), s("path", { d: "M" + px(it.x) + " 0 V" + (RY - 32) + " M" + px(it.x) + " " + (RY + 32) + " V220", class: "g-line", "stroke-dasharray": "14 12" })]);
          if (it.field) { // polní cesta: vyježděné koleje v trávě
            var fx = px(it.x);
            L.append(svg, [s("path", { d: "M" + (fx - 10) + " " + (RY - 22) + " Q" + (fx - 6) + " 60 " + (fx - 22) + " 0 H" + (fx + 8) + " Q" + (fx + 18) + " 60 " + (fx + 10) + " " + (RY - 22) + " Z", class: "g-gravel" }), s("path", { d: "M" + fx + " " + (RY - 26) + " Q" + (fx + 6) + " 60 " + (fx - 7) + " 0", stroke: "#7d9a55", "stroke-width": 4.5, fill: "none", opacity: .7, class: "g-dimmable" }),
              s("path", { d: "M" + (fx - 6) + " " + (RY - 24) + " Q" + (fx - 1) + " 60 " + (fx - 14) + " 0 M" + (fx + 6) + " " + (RY - 24) + " Q" + (fx + 12) + " 60 " + (fx + 1) + " 0", stroke: "#4a3a28", "stroke-width": 3.4, fill: "none", opacity: .28 })]);
          }
        });
        if (window.Gfx) {
          [[70, 40, 17, 0], [128, 92, 12, 2], [190, 30, 14, 1], [262, 74, 18, 0], [372, 46, 15, 2], [410, 100, 11, 1], [560, 36, 18, 1], [600, 92, 13, 0], [664, 56, 16, 2], [340, 204, 10, 0], [690, 204, 11, 1]].forEach(function (t) {
            var clear = cur.items.every(function (it) { return Math.abs(px(it.x) - t[0] * W / 720) > t[2] + (it.junction ? 28 : it.field ? 22 : 30); });
            if (clear) svg.appendChild(window.Gfx.tree({ x: t[0] * W / 720, y: t[1], r: t[2], kind: t[3] }));
          });
          svg.appendChild(window.Gfx.road({ x: 0, y: RY - 24, w: W, h: 48, edge: "verge" }));
        } else svg.appendChild(s("rect", { x: 0, y: RY - 24, width: W, height: 48, class: "g-asphalt" }));
        svg.appendChild(s("line", { x1: 0, y1: RY, x2: W, y2: RY, class: "g-line", "stroke-dasharray": "14 12" }));
        cur.items.forEach(function (it) {
          if (it.junction) {
            svg.appendChild(s("rect", { x: px(it.x) - 22, y: RY - 24, width: 44, height: 48, class: "g-asphalt" }));
          }
          if (it.sign) {
            var x = px(it.x), y = RY + 30;
            svg.appendChild(s("rect", { x: x - 1.7, y: y + 6, width: 3.4, height: 210 - y, fill: "url(#g-metal) #7d838c" }));
            var yy = y;
            it.sign.forEach(function (code) {
              var d = L.signs[code], isWide = d && /^(IZ|IS)/.test(code);
              var w = isWide ? 56 : 40;
              var sg = L.drawSign(code, w);
              sg.setAttribute("x", x - w / 2); sg.setAttribute("y", yy);
              svg.appendChild(sg);
              yy += Number(sg.getAttribute("height")) + 2;
            });
          }
        });
        car = window.Gfx ? window.Gfx.car({ x: px(0), y: RY + 12, angle: 90, color: window.Gfx.COLORS.me }) : s("rect", { x: -20, y: -10, width: 40, height: 20, fill: "#e8742a" });
        svg.appendChild(car);
        svgWrap.appendChild(svg);
      }
      function update() {
        if (window.Gfx) window.Gfx.pose(car, px(pos), RY + 12, 90);
        else car.setAttribute("transform", "translate(" + px(pos) + " " + (RY + 2) + ")");
        var active = cur.rules.filter(function (r) { return pos >= r.from && pos < r.to; });
        var last = null;
        cur.events.forEach(function (e) { if (pos >= e.x) last = e; });
        var key = cur.id + active.map(function (r) { return r.code; }) + (last ? last.x : "");
        if (key === shown) return; // přepisuje se jen při změně (čtečky by jinak hlásily každý snímek)
        shown = key;
        L.clear(out);
        var list = h("ul", { class: "sg-val-list" });
        if (active.length) active.forEach(function (r) {
          list.appendChild(h("li", null, L.drawSign(r.code, 30), h("span", { text: r.text })));
        });
        else list.appendChild(h("li", { class: "sg-val-base" }, h("span", { text: cur.base })));
        out.appendChild(h("div", { class: "sg-val-now" }, h("b", { text: "Teď platí:" }), list));
        out.appendChild(h("p", { class: "sg-val-event", text: last ? last.text : "Posuňte vozidlo jezdcem nebo stiskněte „Projet“." }));
      }
      function stop() { timer = null; if (car) car.classList.remove("g-braking"); playBtn.textContent = "▶ Projet"; }
      playBtn.addEventListener("click", function () {
        if (timer) return stop();
        if (pos >= 100) pos = 0;
        if (reduce) { pos = Math.min(100, pos + 10); slider.value = pos; update(); return; }
        playBtn.textContent = "❚❚ Zastavit";
        var v = 0, last = 0, me = timer = {}; // plynulý rozjezd, na konci zabrzdí
        requestAnimationFrame(function frame(t) {
          if (timer !== me) return;
          if (!el.isConnected) return stop();
          var dt = last ? Math.min(.05, (t - last) / 1000) : 0, want = pos > 88 ? 1.5 + (100 - pos) * 1.05 : 13;
          last = t;
          v += Math.max(-22 * dt, Math.min(9 * dt, want - v));
          car.classList.toggle("g-braking", want < 13);
          pos = Math.min(100, pos + v * dt); slider.value = pos; update();
          if (pos >= 99.9) { pos = 100; update(); return stop(); }
          requestAnimationFrame(frame);
        });
      });
      slider.addEventListener("input", function () { stop(); pos = Number(slider.value); update(); });

      el.appendChild(h("div", { class: "sg-validity" }, chips, intro, svgWrap,
        h("div", { class: "w-row sg-val-controls" }, playBtn, h("label", { class: "w-slider" }, h("span", { text: "Poloha vozidla" }), slider)), out));
      build(); update();
    }
  });

})(typeof window !== "undefined" ? window : globalThis);
