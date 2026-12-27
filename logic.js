/* Čistá logika bez DOM – sdílená stránkou (app.js) i testem (tests/selftest.js). */
(function (root) {
  "use strict";

  var GROUPS = ["A", "B", "BE", "C", "CE", "D", "DE"];

  // Rozložení zkoušky: okruh, počet otázek, body za otázku.
  var EXAM_PLAN = [
    { scope: "Znalost pravidel provozu na pozemních komunikacích", short: "Pravidla provozu", n: 10, pts: 2 },
    { scope: "Znalost zásad bezpečné jízdy a ovládání vozidla", short: "Bezpečná jízda", n: 4, pts: 2 },
    { scope: "Znalost dopravních značek, světelných a akustických signálů", short: "Dopravní značky", n: 3, pts: 1 },
    { scope: "Schopnost řešení dopravních situací", short: "Dopravní situace", n: 3, pts: 4 },
    { scope: "Znalost předpisů o podmínkách provozu vozidel", short: "Podmínky provozu vozidel", n: 2, pts: 1 },
    { scope: "Znalost předpisů souvisejících s provozem", short: "Související předpisy", n: 2, pts: 2 },
    { scope: "Znalost zdravotnické přípravy", short: "Zdravotnická příprava", n: 1, pts: 1 }
  ];
  var EXAM_QUESTIONS = 25;
  var EXAM_MAX_POINTS = 50;
  var EXAM_PASS_POINTS = 43;
  var EXAM_SECONDS = 30 * 60;

  function shortScope(scope) {
    for (var i = 0; i < EXAM_PLAN.length; i++) if (EXAM_PLAN[i].scope === scope) return EXAM_PLAN[i].short;
    return scope;
  }

  /** Fisher–Yates: vrací NOVÉ zamíchané pole, vstup nemění. */
  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** Nové náhodné pořadí odpovědí jako pole answerId (nikdy ne podle sortOrder). */
  function answerOrder(q, rng) {
    return shuffle(q.a.map(function (x) { return x.id; }), rng);
  }

  function inGroup(q, group) { return q.cats.indexOf(group) !== -1; }

  function questionsForGroup(all, group) {
    return all.filter(function (q) { return inGroup(q, group); });
  }

  /**
   * Sestaví zkoušku pro skupinu. Vrací { questions, orders } nebo { error }.
   * orders: mapa id otázky -> pevné pořadí answerId po celou dobu zkoušky.
   */
  function buildExam(all, group, rng) {
    var pool = questionsForGroup(all, group);
    var picked = [];
    for (var i = 0; i < EXAM_PLAN.length; i++) {
      var p = EXAM_PLAN[i];
      var bucket = pool.filter(function (q) { return q.scope === p.scope; });
      if (bucket.length < p.n) {
        return { error: "Okruh „" + p.short + "“ má pro skupinu " + group + " jen " + bucket.length + " otázek, zkouška potřebuje " + p.n + "." };
      }
      picked = picked.concat(shuffle(bucket, rng).slice(0, p.n));
    }
    var orders = {};
    picked.forEach(function (q) { orders[q.id] = answerOrder(q, rng); });
    return { questions: picked, orders: orders };
  }

  function examMaxPoints(questions) {
    return questions.reduce(function (s, q) { return s + q.pts; }, 0);
  }

  /** answers: mapa id otázky -> zvolené answerId. Správnost jen podle answerId. */
  function scoreExam(questions, answers) {
    var points = 0, correct = 0, answered = 0;
    questions.forEach(function (q) {
      var pick = answers[q.id];
      if (pick != null) answered++;
      if (pick === q.ok) { points += q.pts; correct++; }
    });
    var max = examMaxPoints(questions);
    return { points: points, max: max, correct: correct, answered: answered, total: questions.length, passed: points >= EXAM_PASS_POINTS };
  }

  /** Malá písmena bez diakritiky, sjednocené mezery. */
  function normalize(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function searchIndex(q) {
    if (!q._idx) q._idx = normalize(q.code + " " + q.text + " " + q.a.map(function (x) { return x.text; }).join(" "));
    return q._idx;
  }

  /** Všechna slova dotazu musí být obsažena (v otázce nebo odpovědích). */
  function search(list, query) {
    var words = normalize(query).split(" ").filter(Boolean);
    if (!words.length) return [];
    return list.filter(function (q) {
      var idx = searchIndex(q);
      for (var i = 0; i < words.length; i++) if (idx.indexOf(words[i]) === -1) return false;
      return true;
    });
  }

  /* ---------- Statistiky: { id: { r, w, lr, lw, p } } ----------
   * p = { answerId: kolikrát } – které špatné odpovědi uživatel zvolil. Starší uložená data p nemají,
   * takže součet v p může být menší než w. Volitelné c = lw v okamžiku, kdy uživatel chybu vymazal ze seznamu. */

  function record(stats, id, isRight, now, pick) {
    var s = stats[id] || (stats[id] = { r: 0, w: 0, lr: 0, lw: 0 });
    var t = now || Date.now();
    if (isRight) { s.r++; s.lr = Math.max(t, (s.lw || 0) + 1); }
    else {
      s.w++; s.lw = Math.max(t, (s.lr || 0) + 1, (s.c || 0) + 1);
      if (pick != null) { if (!s.p) s.p = {}; s.p[pick] = (s.p[pick] || 0) + 1; }
    }
    return s;
  }

  /* ---------- Uložené zkoušky: [{ t, g, u, to, p, q }] od nejstarší ----------
   * t = kdy byla vyhodnocena (zároveň id), g = skupina, u = sekund, to = vypršel čas, p = body,
   * q = [[id otázky, zvolené answerId nebo null], …] v pořadí zkoušky. */
  var EXAMS_KEPT = 20;

  function examRecord(exam, score, used, timedOut, now) {
    return {
      t: now || Date.now(), g: exam.group, u: Math.round(used), to: !!timedOut, p: score.points,
      q: exam.questions.map(function (q) { var a = exam.answers[q.id]; return [q.id, a == null ? null : a]; })
    };
  }

  /** Vrací nové pole; nejstarší zkoušky nad limit zahodí. */
  function addExam(exams, rec) { return exams.concat([rec]).slice(-EXAMS_KEPT); }

  /** Naposledy zodpovězena špatně (špatně později než správně). */
  function lastWrong(s) { return !!s && (s.lw || 0) > (s.lr || 0); }

  /** V seznamu chybných = naposledy špatně a uživatel ji od té doby nevymazal. */
  function isMistake(s) { return lastWrong(s) && s.lw > (s.c || 0); }

  /** Vyprázdní seznam chybných pro dané otázky; počty odpovědí (úspěšnost) zůstanou. */
  function clearMistakes(stats, list) {
    list.forEach(function (q) { var s = stats[q.id]; if (isMistake(s)) s.c = s.lw; });
  }

  function sectionStats(list, stats) {
    return EXAM_PLAN.map(function (p) {
      var qs = list.filter(function (q) { return q.scope === p.scope; });
      var r = 0, w = 0, seen = 0;
      qs.forEach(function (q) {
        var s = stats[q.id];
        if (s && (s.r || s.w)) { seen++; r += s.r; w += s.w; }
      });
      return { scope: p.scope, short: p.short, total: qs.length, seen: seen, right: r, wrong: w, rate: r + w ? r / (r + w) : null };
    });
  }

  /* ---------- Autotest (stránka i Node) ---------- */

  function selfTest(all, opts) {
    opts = opts || {};
    var runs = opts.examRuns || 200, opens = opts.opens || 600;
    var results = [];
    function check(name, ok, detail) { results.push({ name: name, ok: !!ok, detail: detail || "" }); }

    // 1) Fisher–Yates nemění vstup a zachová prvky.
    var base = [1, 2, 3, 4, 5];
    var sh = shuffle(base);
    check("Míchání zachová všechny prvky a nemění vstup",
      base.join() === "1,2,3,4,5" && sh.slice().sort().join() === "1,2,3,4,5");

    // 2) Opakované otevření otázky dává různá pořadí (všechny permutace, zhruba rovnoměrně).
    var q3 = all.filter(function (q) { return q.a.length === 3; })[0];
    var q2 = all.filter(function (q) { return q.a.length === 2; })[0];
    [q3, q2].forEach(function (q) {
      if (!q) return;
      var counts = {};
      for (var i = 0; i < opens; i++) {
        var key = answerOrder(q).join(",");
        counts[key] = (counts[key] || 0) + 1;
      }
      var keys = Object.keys(counts);
      var expectPerms = q.a.length === 3 ? 6 : 2;
      var expected = opens / expectPerms;
      var maxDev = Math.max.apply(null, keys.map(function (k) { return Math.abs(counts[k] - expected) / expected; }));
      check("Otázka s " + q.a.length + " odpověďmi: " + keys.length + "/" + expectPerms + " různých pořadí při " + opens + " otevřeních",
        keys.length === expectPerms && maxDev < 0.35,
        "max. odchylka od rovnoměrnosti " + Math.round(maxDev * 100) + " %");
      var allValid = true;
      for (var k = 0; k < 50; k++) {
        var ord = answerOrder(q);
        if (ord.slice().sort().join() !== q.a.map(function (x) { return x.id; }).sort().join() || ord.indexOf(q.ok) === -1) allValid = false;
      }
      check("Zamíchané pořadí vždy obsahuje všechna answerId včetně správného (" + q.code + ")", allValid);
    });

    // 3) Každá vygenerovaná zkouška má 25 otázek a 50 bodů.
    GROUPS.forEach(function (g) {
      var pool = questionsForGroup(all, g);
      if (!pool.length) { check("Skupina " + g + ": v datech nejsou otázky – přeskočeno", true); return; }
      var bad = 0, err = null;
      for (var i = 0; i < runs; i++) {
        var ex = buildExam(all, g);
        if (ex.error) { err = ex.error; break; }
        var ids = {}, dup = false;
        ex.questions.forEach(function (q) { if (ids[q.id]) dup = true; ids[q.id] = 1; });
        var perScope = EXAM_PLAN.every(function (p) {
          return ex.questions.filter(function (q) { return q.scope === p.scope; }).length === p.n;
        });
        var stable = ex.questions.every(function (q) { return ex.orders[q.id] && ex.orders[q.id].length === q.a.length; });
        if (ex.questions.length !== EXAM_QUESTIONS || examMaxPoints(ex.questions) !== EXAM_MAX_POINTS || dup || !perScope || !stable) bad++;
      }
      check("Skupina " + g + ": " + runs + " zkoušek, každá 25 otázek / 50 bodů", !err && bad === 0, err || (bad ? bad + " vadných" : ""));
    });

    // 4) Hodnocení podle answerId, ne podle pozice.
    var ex2 = buildExam(all, GROUPS.filter(function (g) { return questionsForGroup(all, g).length; })[0] || "B");
    if (!ex2.error) {
      var allRight = {}, allWrong = {};
      ex2.questions.forEach(function (q) {
        allRight[q.id] = q.ok;
        allWrong[q.id] = q.a.filter(function (x) { return x.id !== q.ok; })[0].id;
      });
      var sr = scoreExam(ex2.questions, allRight), sw = scoreExam(ex2.questions, allWrong);
      check("Vše správně = 50 b. a splněno, vše špatně = 0 b.", sr.points === 50 && sr.passed && sw.points === 0 && !sw.passed);
    }

    // 5) Chybné otázky podle času.
    var st = {};
    record(st, 1, false, 100); record(st, 1, true, 100);
    record(st, 2, true, 50); record(st, 2, false, 60);
    check("„Chybné otázky“: špatně později než správně", !isMistake(st[1]) && isMistake(st[2]));
    record(st, 3, false, 60);
    clearMistakes(st, [{ id: 1 }, { id: 2 }, { id: 4 }]);
    check("Vymazání chyb: jen vybrané otázky, počty zůstanou", !isMistake(st[2]) && isMistake(st[3]) && st[2].r === 1 && st[2].w === 1 && !st[4]);
    record(st, 2, false, 60);
    check("Vymazaná otázka se po nové chybě vrátí", isMistake(st[2]));

    check("Hledání ignoruje diakritiku", normalize("Řidič NA křižovatce") === "ridic na krizovatce");

    return results;
  }

  var api = {
    GROUPS: GROUPS, EXAM_PLAN: EXAM_PLAN, EXAM_QUESTIONS: EXAM_QUESTIONS, EXAM_MAX_POINTS: EXAM_MAX_POINTS,
    EXAM_PASS_POINTS: EXAM_PASS_POINTS, EXAM_SECONDS: EXAM_SECONDS,
    shortScope: shortScope, shuffle: shuffle, answerOrder: answerOrder, questionsForGroup: questionsForGroup,
    buildExam: buildExam, examMaxPoints: examMaxPoints, scoreExam: scoreExam, normalize: normalize, search: search,
    record: record, examRecord: examRecord, addExam: addExam, EXAMS_KEPT: EXAMS_KEPT, isMistake: isMistake, lastWrong: lastWrong, clearMistakes: clearMistakes, sectionStats: sectionStats, selfTest: selfTest
  };
  root.EtLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
