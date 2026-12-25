/* Učení – jádro: registr obsahu a widgetů, vykreslení bloků, pomocníci pro DOM a SVG.
 * Načítá se PŘED všemi soubory v learn/content a learn/widgets.
 * Obsah a widgety jsou statické a autorské (z tohoto repozitáře), proto smí obsahovat HTML. */
(function (root) {
  "use strict";

  var SVGNS = "http://www.w3.org/2000/svg";

  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }

  /** h("div", {class, text, html, onclick, ...attrs}, ...children) */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    setAttrs(el, attrs);
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  /** s("circle", {cx, cy, r, fill}, ...children) – SVG element. s("svg", {viewBox}) přidá xmlns. */
  function s(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    setAttrs(el, attrs);
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function setAttrs(el, attrs) {
    if (!attrs) return;
    for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") el.setAttribute("class", v);
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
  }

  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  var Learn = {
    taxonomy: root.LEARN_TAXONOMY || { topics: [], scopes: [] },
    content: {},   // id tématu -> { summary, laws:[], blocks:[] }
    widgets: {},   // jméno -> { title, mount(el, ctx, opts) }
    tags: {},      // id otázky -> [id témat]   (naplní learn/tags.js)
    signs: {},     // kód značky -> { code, name, meaning, cat, draw(size) -> SVGElement }  (learn/signs-lib.js)
    h: h, s: s, clear: clear, append: append,

    /** Zaregistruje obsah tématu. */
    topic: function (id, def) {
      if (Learn.content[id]) console.warn("Learn: téma " + id + " je registrováno dvakrát – přepisuji.");
      Learn.content[id] = def;
    },
    /** Zaregistruje interaktivní widget. def = { title, mount: function (el, ctx, opts) {} } */
    widget: function (name, def) {
      if (typeof def === "function") def = { title: name, mount: def };
      Learn.widgets[name] = def;
    },
    /** Zaregistruje dopravní značku. */
    sign: function (code, def) { def.code = code; Learn.signs[code] = def; },

    topicById: function (id) {
      var t = Learn.taxonomy.topics;
      for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i];
      return null;
    },
    topicsForQuestion: function (qid) { return Learn.tags[qid] || []; },
    questionsForTopic: function (list, topicId) {
      return list.filter(function (q) { return (Learn.tags[q.id] || []).indexOf(topicId) !== -1; });
    },
    /** Vykreslí značku jako SVG (nebo zástupný symbol, když chybí). */
    drawSign: function (code, size) {
      size = size || 64;
      var d = Learn.signs[code];
      if (d && d.draw) {
        try { return d.draw(size); } catch (e) { console.error("Learn: kreslení značky " + code, e); }
      }
      var el = s("svg", { viewBox: "0 0 100 100", width: size, height: size, class: "sign-missing", role: "img", "aria-label": "Značka " + code });
      el.appendChild(s("rect", { x: 4, y: 4, width: 92, height: 92, rx: 12, fill: "none", stroke: "currentColor", "stroke-dasharray": "6 5", "stroke-width": 3 }));
      el.appendChild(s("text", { x: 50, y: 57, "text-anchor": "middle", "font-size": 22, "font-weight": 700, fill: "currentColor", text: code }));
      return el;
    },

    /** Vykreslí bloky obsahu do el. ctx viz app.js (makeCtx). */
    renderBlocks: function (el, blocks, ctx) {
      if (root.Gfx) root.Gfx.ensureTextures();
      (blocks || []).forEach(function (b) {
        try { el.appendChild(renderBlock(b, ctx)); }
        catch (e) {
          console.error("Learn: chyba bloku", b, e);
          el.appendChild(h("div", { class: "lb-error", text: "Tento blok se nepodařilo zobrazit (" + (b && b.t) + ")." }));
        }
      });
    },
    mountWidget: function (name, el, ctx, opts) {
      var w = Learn.widgets[name];
      if (!w) { el.appendChild(h("div", { class: "lb-error", text: "Widget „" + name + "“ zatím chybí." })); return; }
      try { w.mount(el, ctx, opts || {}); }
      catch (e) { console.error("Learn: widget " + name, e); el.appendChild(h("div", { class: "lb-error", text: "Widget „" + name + "“ selhal." })); }
    }
  };

  function renderBlock(b, ctx) {
    switch (b.t) {
      case "h":
        return h("h3", { class: "lb-h", text: b.text });
      case "p":
        return h("p", { class: "lb-p", html: b.html });
      case "list":
        var ul = h(b.ordered ? "ol" : "ul", { class: "lb-list" });
        b.items.forEach(function (it) { ul.appendChild(h("li", { html: it })); });
        return ul;
      case "facts": // [{k:"50 km/h", v:"v obci"}]  – velká čísla / klíčové hodnoty
        var g = h("div", { class: "lb-facts" });
        b.items.forEach(function (it) {
          g.appendChild(h("div", { class: "lb-fact" }, h("b", { html: it.k }), h("span", { html: it.v })));
        });
        return g;
      case "callout": // kind: tip | trap | law | warn
        var labels = { tip: "Tip", trap: "Pozor, chyták", law: "Předpis", warn: "Důležité" };
        return h("aside", { class: "lb-callout " + (b.kind || "tip") },
          h("span", { class: "lb-callout-label", text: b.label || labels[b.kind || "tip"] }),
          h("div", { html: b.html }));
      case "table": // {head:[..], rows:[[..]], caption}
        var tbl = h("table", { class: "lb-table" });
        if (b.caption) tbl.appendChild(h("caption", { html: b.caption }));
        if (b.head) {
          var tr = h("tr");
          b.head.forEach(function (c) { tr.appendChild(h("th", { html: c })); });
          tbl.appendChild(h("thead", null, tr));
        }
        var tb = h("tbody");
        b.rows.forEach(function (r) {
          var row = h("tr");
          r.forEach(function (c, i) { row.appendChild(h(i === 0 && b.rowHeads ? "th" : "td", { html: c })); });
          tb.appendChild(row);
        });
        tbl.appendChild(tb);
        return h("div", { class: "lb-table-wrap" }, tbl);
      case "signs": // {codes:[..], size}
        var grid = h("div", { class: "lb-signs" });
        b.codes.forEach(function (code) {
          var d = Learn.signs[code];
          grid.appendChild(h("figure", { class: "lb-sign" },
            Learn.drawSign(code, b.size || 72),
            h("figcaption", null, h("b", { text: root.SignLib ? root.SignLib.fmt(code) : code }), d && d.name ? h("span", { text: d.name }) : null)));
        });
        return grid;
      case "figure": // {svg: fn(ctx) -> Element | string, caption}
        var fig = h("figure", { class: "lb-figure" });
        var art = typeof b.svg === "function" ? b.svg(ctx) : b.svg;
        if (typeof art === "string") fig.appendChild(h("div", { class: "lb-figure-art", html: art }));
        else if (art) fig.appendChild(h("div", { class: "lb-figure-art" }, art));
        if (b.caption) fig.appendChild(h("figcaption", { html: b.caption }));
        return fig;
      case "widget": // {name, opts}
        var box = h("div", { class: "lb-widget", "data-widget": b.name });
        var w = Learn.widgets[b.name];
        if (w && w.title !== false) box.appendChild(h("div", { class: "lb-widget-title", text: b.title || w.title }));
        var inner = h("div", { class: "lb-widget-body" });
        box.appendChild(inner);
        Learn.mountWidget(b.name, inner, ctx, b.opts);
        return box;
      case "examples": // {n} – ukázkové otázky tématu (vykreslí app.js přes ctx.renderExamples)
        var ex = h("div", { class: "lb-examples" });
        if (ctx && ctx.renderExamples) ctx.renderExamples(ex, b.n || 3, b.codes);
        return ex;
      case "html":
        return h("div", { class: "lb-html", html: b.html });
      default:
        return h("div", { class: "lb-error", text: "Neznámý typ bloku: " + b.t });
    }
  }

  root.Learn = Learn;
})(typeof window !== "undefined" ? window : globalThis);
