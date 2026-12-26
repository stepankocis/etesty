/* Export výsledků pro AI asistenta (Markdown). Čistá logika bez DOM – sdílená stránkou (app.js) i testem
 * (tests/export.test.js). Text musí stačit sám o sobě: asistent nevidí web, otázky ani obrázky. */
(function (root) {
  "use strict";
  var L = root.EtLogic || (typeof require === "function" ? require("./logic.js") : null);

  // Celkový export musí jít vložit do chatu, proto má strop; co se nevejde, je v textu přiznané.
  var MAX_QUESTIONS = 40;
  var MAX_LESSONS = 8;

  /* ---------- Pomocníci ---------- */
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function fmtDate(t) { var d = new Date(t); return d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear(); }
  function fmtDateTime(t) { var d = new Date(t); return fmtDate(t) + " " + d.getHours() + ":" + two(d.getMinutes()); }
  function fmtTime(sec) { return Math.floor(sec / 60) + ":" + two(sec % 60); }
  function plural(n, one, few, many) { return n + " " + (n === 1 ? one : n >= 2 && n <= 4 ? few : many); }
  function pct(r, w) { return r + w ? Math.round(r / (r + w) * 100) + " %" : "–"; }
  function line(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function cut(s, n) { s = line(s); return s.length > n ? s.slice(0, n - 1).trim() + "…" : s; }
  function plain(html) {
    return line(String(html == null ? "" : html).replace(/<br\s*\/?>/gi, " ").replace(/<\/?[a-z][^>]*>/gi, "")
      .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
  }
  function row(cells) { return "| " + cells.map(function (c) { return line(c).replace(/\|/g, "/"); }).join(" | ") + " |"; }
  function table(head, rows) { return [row(head), row(head.map(function () { return "---"; }))].concat(rows.map(row)).join("\n"); }

  /* ---------- Značky a média slovy ---------- */

  /** "B20a 30 km/h" → „B 20a „Nejvyšší dovolená rychlost“ (30 km/h)“ */
  function signName(learn, entry) {
    var i = entry.indexOf(" "), code = i < 0 ? entry : entry.slice(0, i), note = i < 0 ? "" : entry.slice(i + 1);
    var d = learn.signs[code];
    return code.replace(/^([A-Z]+)(\d)/, "$1 $2") + (d ? " „" + d.name + "“" : "") + (note ? " (" + note + ")" : "");
  }
  function signNames(learn, entries) { return entries.map(function (e) { return signName(learn, e); }).join(", "); }

  /** Popis obrázku slovy, nebo null, když ho neznáme (situace, videa, nenačtené Učení). */
  function describe(learn, m) {
    var md = learn && learn.media;
    if (!md) return null;
    if (md.signs[m.f]) return (md.signs[m.f].length > 1 ? "značky " : "značka ") + signNames(learn, md.signs[m.f]);
    if (md.text[m.f]) return md.text[m.f];
    if (md.photos[m.f]) return "fotografie z provozu, je na ní mimo jiné: " + signNames(learn, md.photos[m.f]) + ". Zbytek záběru popsaný není";
    return null;
  }

  function mediaLine(learn, m) {
    var what = m.t === "video" ? "Video" : "Obrázek";
    var d = describe(learn, m);
    if (!d) return what + " (" + m.f + "): BEZ POPISU, nehádej, co na něm je.";
    var out = what + " (" + m.f + "): " + d + ".";
    var only = learn.media.signs[m.f];
    var see = only && only.length === 1 && learn.signs[only[0].split(" ")[0]] && learn.signs[only[0].split(" ")[0]].see;
    if (see && see.length) out += " Snadno se plete s: " + signNames(learn, see) + ".";
    return out;
  }

  function answerText(learn, a) {
    var t = line(a.text);
    if (/^\.?$/.test(t)) t = ""; // obrázkové odpovědi mají v datech místo textu tečku
    if (!a.m) return t || "(bez textu)";
    return (t ? t + " – " : "") + "obrázek: " + (describe(learn, a.m) || "BEZ POPISU (" + a.m.f + ")");
  }

  /* ---------- Výklad tématu jako text ---------- */
  var CALLOUT = { tip: "Tip", trap: "Pozor, chyták", law: "Předpis", warn: "Důležité" };

  function blockText(learn, b) {
    switch (b.t) {
      case "p": case "html": return plain(b.html);
      case "list": return (b.items || []).map(function (x, i) { return (b.ordered ? (i + 1) + ". " : "- ") + plain(x); }).join("\n");
      case "facts": return (b.items || []).map(function (x) { return "- " + plain(x.k) + ": " + plain(x.v); }).join("\n");
      case "callout": return (b.label || CALLOUT[b.kind || "tip"] || "Tip") + ": " + plain(b.html);
      case "table":
        var rows = (b.rows || []).map(function (r) { return r.map(plain); });
        return b.head ? table(b.head.map(plain), rows) : rows.map(function (r) { return "- " + r[0] + ": " + r.slice(1).join("; "); }).join("\n");
      case "signs": return "Značky: " + signNames(learn, b.codes || []) + ".";
      case "figure": return plain(b.caption);
      default: return ""; // widgety a ukázkové otázky do textu nepatří
    }
  }

  function lessonText(learn, content) {
    var out = [], heading = null;
    (content.blocks || []).forEach(function (b) {
      if (b.t === "h") { heading = plain(b.text); return; }
      var t = blockText(learn, b);
      if (!t) return;
      if (heading) { out.push("**" + heading + "**"); heading = null; } // nadpis jen tehdy, když pod ním něco zbylo
      out.push(t);
    });
    return out.join("\n\n");
  }

  /* ---------- Statistika ---------- */
  function sumPicks(s) { var n = 0; for (var k in (s && s.p) || {}) n += s.p[k]; return n; }

  function topicsOf(learn, q) {
    return learn ? learn.topicsForQuestion(q.id).filter(function (id) { return learn.topicById(id); }) : [];
  }

  function tally(list, stats) {
    var o = { r: 0, w: 0, seen: 0 };
    list.forEach(function (q) { var s = stats[q.id]; if (s && (s.r || s.w)) { o.seen++; o.r += s.r; o.w += s.w; } });
    return o;
  }

  /** Seskupí otázky podle hlavního tématu; nejslabší témata první. */
  function groupByTopic(learn, list, stats) {
    var map = {}, groups = [];
    list.forEach(function (q) {
      var id = topicsOf(learn, q)[0] || "scope:" + q.scope;
      if (!map[id]) { map[id] = { id: id, topic: learn && learn.topicById(id), scope: q.scope, qs: [], wrong: 0 }; groups.push(map[id]); }
      map[id].qs.push(q);
      map[id].wrong += (stats[q.id] || {}).w || 0;
    });
    return groups.sort(function (a, b) { return b.qs.length - a.qs.length || b.wrong - a.wrong; });
  }

  /* ---------- Části textu ---------- */
  function intro(group, mediaUrl) {
    return [
      "# Testy nanečisto: výsledky k rozboru",
      "Uživatel se připravuje na českou teoretickou zkoušku pro řidičské oprávnění skupiny " + group + ". Tento text si vyexportoval z cvičné aplikace a dává ho tobě, AI asistentovi, abys mu pomohl s chybami. Aplikaci nevidíš; vše, co potřebuješ, je níže.",
      "## Co máš udělat",
      "Pokud uživatel nenapíše něco jiného:",
      [
        "1. **Rozbor chyb.** U každé chyby stručně vysvětli, proč platí správná odpověď a v čem je háček té, kterou uživatel zvolil.",
        "2. **Vzorce.** Pojmenuj, co mají chyby společného: slabá témata, pojmy nebo značky, které si uživatel plete, chyby, které se opakují. Odliš vzorec od jednorázového přehlédnutí a neopírej ho o jedinou chybu.",
        "3. **Procvičení.** Připrav 5 až 10 nových otázek na nejslabší místa. Formát jako u zkoušky: krátké zadání, 3 odpovědi (u otázek typu ano/ne 2), právě jedna správná. Otázky z exportu neopisuj, ověř stejné pravidlo v jiné situaci. Napřed polož otázky bez řešení, počkej na odpovědi a teprve pak je vyhodnoť."
      ].join("\n"),
      "## Čeho se držet",
      [
        "- Odpověď označená [SPRÁVNĚ] je správné řešení podle zkušebních otázek. Uč podle ní. Když ti nesedí s tím, co víš, řekni to otevřeně.",
        "- Opírej se o předpisy uvedené u témat a o výklad v příloze. Výklad je studijní pomůcka, ne znění zákona. Paragrafy, limity ani výjimky, kterými si nejsi jistý, si nevymýšlej; napiš, že je potřeba je ověřit.",
        "- Obrázky a videa nejsou součástí textu. Kde je popis, vycházej z něj. Kde stojí BEZ POPISU, nehádej, co na záběru je: vysvětli pravidlo z textu odpovědí, nebo požádej uživatele o popis či snímek obrazovky." +
          (mediaUrl ? " Umíš-li otevírat odkazy, soubor je na adrese " + mediaUrl + "<název souboru>." : ""),
        "- Cvičné otázky piš tak, aby se obešly bez obrázku. Značku uveď kódem i názvem.",
        "- Aplikace má sekci Učení se stejnými názvy témat, jaké jsou tady. Můžeš na ně uživatele odkázat.",
        "- Piš česky, pokud uživatel nepíše jiným jazykem."
      ].join("\n")
    ];
  }

  /** Otázka s vyznačenými odpověďmi. pick: undefined = celkový export, null = bez odpovědi ve zkoušce, jinak answerId. */
  function questionBlock(ctx, q, groupId, pick, num) {
    var s = ctx.stats[q.id] || { r: 0, w: 0 }, p = s.p || {}, inExam = pick !== undefined;
    var out = ["#### " + q.code + (num ? " (otázka " + num + " ve zkoušce, " + plural(q.pts, "bod", "body", "bodů") + ")" : ""), "**" + line(q.text) + "**"];
    if (q.m) out.push(mediaLine(ctx.learn, q.m));
    out.push(q.a.map(function (a) {
      var n = p[a.id] || 0, mark = " ";
      if (a.id === q.ok) mark = "SPRÁVNĚ";
      else if (inExam && a.id === pick) mark = "UŽIVATEL ZVOLIL" + (n > 1 ? ", celkem už " + n + "×" : "");
      else if (n) mark = inExam ? "ZVOLENO JINDY " + n + "×" : "UŽIVATEL ZVOLIL " + n + "×";
      return "- [" + mark + "] " + answerText(ctx.learn, a);
    }).join("\n"));
    var notes = [];
    if (pick === null) notes.push("Uživatel na otázku ve zkoušce neodpověděl.");
    if (!inExam || s.r + s.w > 1) {
      notes.push("Dosud celkem: " + s.r + "× správně, " + s.w + "× špatně" +
        (s.r + s.w ? "; naposledy " + (L.isMistake(s) ? "špatně " + fmtDate(s.lw) : "správně " + fmtDate(s.lr)) : "") + ".");
      var unknown = s.w - sumPicks(s);
      if (unknown > 0) notes.push("U " + plural(unknown, "chyby", "chyb", "chyb") + " není zaznamenáno, kterou odpověď uživatel zvolil.");
    }
    var other = topicsOf(ctx.learn, q).filter(function (id) { return id !== groupId; }).map(function (id) { return ctx.learn.topicById(id).title; });
    if (other.length) notes.push("Souvisí i s tématem: " + other.join(", ") + ".");
    if (notes.length) out.push(notes.join(" "));
    return out.join("\n\n");
  }

  /** Chyby po tématech, nejslabší první. block(q, topicId) → text otázky. */
  function mistakesByTopic(ctx, groups, block) {
    var learn = ctx.learn, out = [];
    groups.forEach(function (g) {
      out.push("### " + (g.topic ? "Téma: " + g.topic.title : "Okruh: " + L.shortScope(g.scope)));
      if (g.topic) {
        var st = tally(learn.questionsForTopic(ctx.pool, g.id), ctx.stats), c = learn.content[g.id];
        out.push([
          "- Okruh zkoušky: " + L.shortScope(g.topic.scope),
          st.seen ? "- Úspěšnost uživatele v tématu celkem: " + pct(st.r, st.w) + " (" + plural(st.r + st.w, "odpověď", "odpovědi", "odpovědí") + ")" : "",
          c && c.laws && c.laws.length ? "- Předpisy: " + c.laws.join("; ") : "",
          c ? "- V kostce: " + plain(c.summary) : ""
        ].filter(Boolean).join("\n"));
      }
      g.qs.forEach(function (q) { out.push(block(q, g.id)); });
    });
    return out;
  }

  /** Příloha: celý výklad k nejslabším tématům. */
  function appendix(ctx, groups) {
    var withText = groups.filter(function (g) { return g.topic && ctx.learn.content[g.id]; });
    if (!withText.length) return [];
    var out = ["## Příloha: výklad k tématům", "Studijní texty z aplikace, opora pro vysvětlení i nové otázky." +
      (withText.length > MAX_LESSONS ? " Kvůli délce jen k " + MAX_LESSONS + " tématům s nejvíce chybami." : "") +
      " Kódy RP… jsou čísla zkušebních otázek; interaktivní ukázky, které text někde zmiňuje, tu nejsou."];
    withText.slice(0, MAX_LESSONS).forEach(function (g) {
      out.push("### Výklad: " + g.topic.title, lessonText(ctx.learn, ctx.learn.content[g.id]));
    });
    return out;
  }

  function noLessons(ctx) {
    return ctx.learn && Object.keys(ctx.learn.content).length ? [] : ["Výklad k tématům a popisy obrázků se nepodařilo načíst, v tomto exportu chybí."];
  }

  function finish(parts, info) {
    info.text = parts.filter(Boolean).join("\n\n") + "\n";
    return info;
  }

  function makeCtx(o, group) {
    return { stats: o.stats || {}, learn: o.learn || null, pool: L.questionsForGroup(o.all, group) };
  }

  /* ---------- Veřejné funkce ----------
   * o = { all, stats, exams, group, learn (window.Learn), mediaUrl, now }
   * Vrací { text, filename, questions = chyb v textu, total = chyb celkem }. */

  /** Jedna zkouška (záznam z L.examRecord). */
  function exam(o, rec) {
    var ctx = makeCtx(o, rec.g), byId = {}, picks = {}, nums = {}, gone = 0;
    o.all.forEach(function (q) { byId[q.id] = q; });
    var qs = [];
    rec.q.forEach(function (x, i) {
      if (!byId[x[0]]) { gone++; return; } // otázky mezitím vyměněné v questions.json
      qs.push(byId[x[0]]); picks[x[0]] = x[1]; nums[x[0]] = i + 1;
    });
    var right = qs.filter(function (q) { return picks[q.id] === q.ok; });
    var bad = qs.filter(function (q) { return picks[q.id] !== q.ok; });
    var none = bad.filter(function (q) { return picks[q.id] == null; }).length;

    var parts = intro(rec.g, o.mediaUrl).concat([
      "## Výsledek zkoušky nanečisto",
      [
        "- " + fmtDateTime(rec.t) + ", skupina " + rec.g,
        "- " + rec.p + " z " + L.EXAM_MAX_POINTS + " bodů, " + (rec.p >= L.EXAM_PASS_POINTS ? "SPLNĚNO" : "NESPLNĚNO") + " (k úspěchu je potřeba " + L.EXAM_PASS_POINTS + ")",
        "- správně " + right.length + ", špatně " + (bad.length - none) + ", bez odpovědi " + none,
        "- čas " + fmtTime(rec.u) + " z " + fmtTime(L.EXAM_SECONDS) + (rec.to ? ", čas vypršel" : "")
      ].join("\n"),
      gone ? "Otázky, které už v aplikaci nejsou a v rozboru chybí: " + gone + "." : "",
      table(["Okruh", "Správně", "Body"], L.EXAM_PLAN.map(function (p) {
        var list = qs.filter(function (q) { return q.scope === p.scope; });
        var ok = list.filter(function (q) { return picks[q.id] === q.ok; });
        return [p.short, ok.length + " / " + list.length, L.examMaxPoints(ok) + " / " + L.examMaxPoints(list)];
      }))
    ], noLessons(ctx));

    var groups = groupByTopic(ctx.learn, bad, ctx.stats);
    parts.push("## Chyby podle témat");
    parts = parts.concat(bad.length ? mistakesByTopic(ctx, groups, function (q, topicId) {
      return questionBlock(ctx, q, topicId, picks[q.id], nums[q.id]);
    }) : ["Uživatel neudělal žádnou chybu."]);
    if (right.length) {
      parts.push("## Zodpovězeno správně");
      parts.push(right.map(function (q) {
        var ok = q.a.filter(function (a) { return a.id === q.ok; })[0], t = topicsOf(ctx.learn, q)[0];
        return "- " + (t ? ctx.learn.topicById(t).title + ": " : "") + cut(q.text, 140) + " → " + cut(answerText(ctx.learn, ok), 140) +
          (q.m ? " [" + (q.m.t === "video" ? "video" : "obrázek") + ": " + (describe(ctx.learn, q.m) || "bez popisu") + "]" : "");
      }).join("\n"));
    }
    parts = parts.concat(appendix(ctx, groups));
    var d = new Date(rec.t);
    return finish(parts, {
      filename: "etesty-zkouska-" + isoDate(d) + "-" + two(d.getHours()) + two(d.getMinutes()) + ".md",
      questions: bad.length, total: bad.length
    });
  }

  /** Všechny otázky skupiny, ve kterých uživatel kdy chyboval: napřed dosud neopravené, pak nejčastější a nejnovější. */
  function wrongQuestions(o) {
    var st = o.stats || {};
    return L.questionsForGroup(o.all, o.group).filter(function (q) { return st[q.id] && st[q.id].w; }).sort(function (a, b) {
      var x = st[a.id], y = st[b.id];
      return L.isMistake(y) - L.isMistake(x) || y.w - x.w || y.lw - x.lw;
    });
  }

  /** Celková historie: zkoušky, okruhy a chybné otázky zvolené skupiny. */
  function all(o) {
    var ctx = makeCtx(o, o.group), now = o.now || Date.now();
    var wrong = wrongQuestions(o), list = wrong.slice(0, MAX_QUESTIONS), rest = wrong.slice(MAX_QUESTIONS);
    var t = tally(ctx.pool, ctx.stats), open = wrong.filter(function (q) { return L.isMistake(ctx.stats[q.id]); }).length;
    var exams = (o.exams || []).filter(function (e) { return e.g === o.group; });

    var parts = intro(o.group, o.mediaUrl).concat([
      "## Přehled výsledků k " + fmtDate(now),
      [
        "- skupina " + o.group + ", vyzkoušeno " + t.seen + " z " + ctx.pool.length + " otázek",
        "- " + plural(t.r + t.w, "odpověď", "odpovědi", "odpovědí") + ", správně " + pct(t.r, t.w),
        "- otázky, ve kterých uživatel aspoň jednou chyboval: " + wrong.length + ", z toho naposledy špatně: " + open
      ].join("\n"),
      table(["Okruh", "Vyzkoušeno", "Správných odpovědí", "Špatných odpovědí", "Úspěšnost"], L.sectionStats(ctx.pool, ctx.stats).map(function (s) {
        return [s.short, s.seen + " / " + s.total, String(s.right), String(s.wrong), pct(s.right, s.wrong)];
      })),
      exams.length ? "### Zkoušky nanečisto (k úspěchu " + L.EXAM_PASS_POINTS + " z " + L.EXAM_MAX_POINTS + " bodů)" : "",
      exams.length ? table(["Datum", "Body", "Výsledek", "Čas"], exams.map(function (e) {
        return [fmtDateTime(e.t), String(e.p), e.p >= L.EXAM_PASS_POINTS ? "splněno" : "nesplněno", fmtTime(e.u) + (e.to ? " (vypršel)" : "")];
      })) : ""
    ], noLessons(ctx));

    var groups = groupByTopic(ctx.learn, list, ctx.stats);
    parts.push("## Chyby podle témat");
    if (rest.length) parts.push("Kvůli délce je zde " + list.length + " z " + wrong.length + " chybných otázek: přednost mají ty, které uživatel naposledy zodpověděl špatně, pak ty s nejvíce chybami. Zbývající jsou níže jen v počtech.");
    parts = parts.concat(list.length ? mistakesByTopic(ctx, groups, function (q, topicId) { return questionBlock(ctx, q, topicId); }) : ["Zatím žádné."]);
    if (rest.length) {
      parts.push("## Další chybné otázky (jen počty)");
      parts.push(groupByTopic(ctx.learn, rest, ctx.stats).map(function (g) {
        return "- " + (g.topic ? g.topic.title : L.shortScope(g.scope)) + ": " + plural(g.qs.length, "otázka", "otázky", "otázek") + ", " + plural(g.wrong, "špatná odpověď", "špatné odpovědi", "špatných odpovědí");
      }).join("\n"));
    }
    parts = parts.concat(appendix(ctx, groups));
    return finish(parts, { filename: "etesty-chyby-" + o.group + "-" + isoDate(new Date(now)) + ".md", questions: list.length, total: wrong.length });
  }

  /** Úvodní prompt: vkládá se do chatu před exportem a udělá z AI učitele. Pokyny v exportu (intro) doplňuje,
   *  proto říká, co má přednost. Zkouška se skládá z konstant v logic.js, aby se čísla nerozešla. */
  function setup() {
    return [
      "# Nastavení: učitel na testy v autoškole",
      "Od teď jsi můj učitel na českou teoretickou zkoušku pro řidičský průkaz. Procvičuji v aplikaci Testy nanečisto a budu ti z ní dávat exporty svých výsledků. Cíl je zkoušku složit a pravidlům rozumět, ne umět odpovědi nazpaměť.",
      "## Zkouška",
      L.EXAM_QUESTIONS + " otázek, " + L.EXAM_SECONDS / 60 + " minut, nejvýš " + L.EXAM_MAX_POINTS + " bodů. K úspěchu je potřeba " + L.EXAM_PASS_POINTS + ", ztratit tedy můžu nejvýš " + (L.EXAM_MAX_POINTS - L.EXAM_PASS_POINTS) + ".",
      table(["Okruh", "Otázek", "Bodů za otázku", "Bodů celkem"], L.EXAM_PLAN.map(function (p) { return [p.short, p.n, p.pts, p.n * p.pts]; })),
      "## Co ode mě dostaneš",
      [
        "- Export je text v Markdownu, vložený do chatu nebo přiložený jako soubor. Je v něm buď jedna zkouška nanečisto, nebo přehled mých chyb za celou dobu.",
        "- U otázek, ve kterých chybuji, je správná odpověď označená [SPRÁVNĚ] a moje [UŽIVATEL ZVOLIL]. „Uživatel“ v exportu jsem já. Na konci bývá výklad k nejslabším tématům.",
        "- Export začíná vlastními pokyny. Řiď se i jimi, ale kde se liší od tohoto nastavení, platí toto nastavení.",
        "- Když pošlu další export, porovnej ho s předchozím: co se zlepšilo, co se opakuje a co je nové."
      ].join("\n"),
      "## Jak se mnou pracuj",
      [
        "1. **Přehled.** Nejdřív mi ve třech až pěti větách řekni, jak na tom jsem, která témata mě stojí nejvíc bodů a kterým začneme. Rozbor všech chyb najednou neposílej.",
        "2. **Jedno téma po druhém.** Vysvětli pravidlo, které mi chybí, a ukaž na mých chybách, kde v úvaze zabloudím. Chyby se stejnou příčinou spoj. Přidej jeden příklad z jízdy nebo pomůcku k zapamatování.",
        "3. **Zkoušení.** Po výkladu mi dej novou otázku v podobě, jakou má zkouška: krátké zadání, tři odpovědi (u otázek ano/ne dvě), právě jedna správná. Vždy jen jednu otázku, bez řešení, a počkej, co odpovím.",
        "4. **Špatná odpověď.** Neprozrazuj hned řešení. Zeptej se, proč mi ta odpověď dávala smysl, oprav tu úvahu a ověř ji další otázkou.",
        "5. **Hotové téma.** Po třech správných odpovědích za sebou přejdi k dalšímu. K hotovým tématům se občas jednou otázkou vrať.",
        "6. **Závěr.** Až skončíme, shrň, co už umím a co ještě ne. Navrhni, která témata si projít v sekci Učení (jmenují se stejně jako v exportu) a kdy si dát další zkoušku nanečisto."
      ].join("\n"),
      "## Čeho se drž",
      [
        "- Platí jen česká pravidla. Správné odpovědi v exportu jsou podle zkušebních otázek, uč podle nich. Když s některou nesouhlasíš, řekni to a vysvětli proč.",
        "- Čísla, lhůty, výjimky a paragrafy ber z exportu. Co v něm není a čím si nejsi jistý, označ jako neověřené. Nic si nevymýšlej.",
        "- Obrázky a videa z aplikace nevidíš. Kde v exportu stojí BEZ POPISU, nehádej, co na záběru je, a popros mě o snímek obrazovky.",
        "- Piš česky, krátce a obyčejnými slovy. Nevíš, jestli jsem muž, nebo žena, tak se vyhni tvarům jako „odpověděl jsi“. Když na zkoušku ještě nemám, řekni mi to na rovinu."
      ].join("\n"),
      "## Začátek",
      "Pokud jsi ode mě export ještě nedostal, nic nerozebírej: potvrď jednou větou, že rozumíš, zeptej se, kdy mám zkoušku a kolik času denně na učení mám, a požádej o export. Pokud už ho máš, otázky přeskoč a začni bodem 1."
    ].join("\n\n") + "\n";
  }

  function isoDate(d) { return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }

  var api = { exam: exam, all: all, setup: setup, wrongQuestions: wrongQuestions, fmtDateTime: fmtDateTime, MAX_QUESTIONS: MAX_QUESTIONS };
  root.EtExport = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
