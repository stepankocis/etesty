/* learn/rightofway.js – logika přednosti v jízdě na křižovatce (agent intersection). Čistá logika, bez DOM.
 *
 * Model: křižovatka s rameny n/e/s/w („+“ nebo „T“). Režim přednosti:
 *   { type: "equal" }                         – přednost není upravena značkami → pravidlo pravé ruky (§ 22 odst. 2)
 *   { type: "main", main: ["s","w"], sign }   – hlavní silnice spojuje dvě ramena (rovně nebo lomeně),
 *                                               ostatní ramena mají P4 („Dej přednost“) nebo P6 („Stůj“) – pro pořadí stejné.
 *   lightsOff: true                           – jen popisek: semafor nesvítí / bliká žlutá → platí značky.
 * Vozidlo: { id, from:"s", to:"n"|"e"|"w" nebo "straight"|"left"|"right", kind:"car"|"tram"|"bike"|"truck"|"bus"|"moto"|"emergency", name }
 *
 * Pravidla (ověřeno na otázkách z questions.json – viz BANK níže):
 *  1. Vozidlu s právem přednostní jízdy (maják + siréna) dávají přednost všichni (§ 41).
 *  2. Vozidla na hlavní silnici mají přednost před vozidly z vedlejší (§ 22 odst. 1).
 *  3. Mezi vozidly na stejné úrovni (obě na hlavní – i lomené –, obě na vedlejší, nebo křižovatka bez značek):
 *     – přijíždí-li druhé vozidlo z boku zprava → dávám přednost (pravidlo pravé ruky, § 22 odst. 2),
 *     – protijedoucí: kdo odbočuje vlevo, dává přednost protijedoucímu jedoucímu rovně nebo vpravo (§ 21 odst. 4),
 *       dva protijedoucí odbočující vlevo jedou současně (vyhýbají se vlevo).
 *  4. Vozidla z boku (kolmá ramena) se vždy považují za střetávající se (konzervativně – tak to řeší i testové otázky,
 *     např. RP0605454: náklaďák zprava odbočující vlevo čeká na protijedoucího odbočujícího vpravo).
 *     Protijedoucí se střetávají jen tehdy, když právě jeden z nich odbočuje vlevo.
 *  5. Tramvaj nemá na křižovatce bez značek žádnou zvláštní přednost (RP0606110), řídí se stejnými pravidly
 *     (i tramvaj odbočující vlevo dává přednost protijedoucím – RP2202018). Řidič odbočující vlevo přes koleje
 *     dává přednost tramvaji jedoucí v obou směrech (§ 21 odst. 4, RP2110023).
 *  6. Kdo nemusí nikomu (z dosud čekajících) dávat přednost, jede – všichni takoví jedou současně (jedna „vlna“).
 *     Pokud nemůže jet nikdo (kruhová závislost, např. 4 vozidla ze všech stran na rovnocenné křižovatce),
 *     jde o zablokování – řidiči se musí dohodnout; logika to nahlásí a jedno vozidlo pustí „dohodou“.
 */
(function (root) {
  "use strict";

  var ARMS = ["n", "e", "s", "w"];
  var IDX = { n: 0, e: 1, s: 2, w: 3 };
  var FROM_TXT = { n: "shora", e: "zprava", s: "zdola", w: "zleva" };
  var TURN_TXT = { straight: "rovně", left: "vlevo", right: "vpravo" };

  function turnOf(from, to) {
    var d = (IDX[to] - IDX[from] + 4) % 4;
    return d === 2 ? "straight" : d === 1 ? "left" : d === 3 ? "right" : "uturn";
  }
  function armOf(from, dir) {
    if (IDX[dir] != null) return dir;
    var d = dir === "straight" ? 2 : dir === "left" ? 1 : dir === "right" ? 3 : 0;
    return ARMS[(IDX[from] + d) % 4];
  }
  /** Vztah ramene b k vozidlu z ramene a: "same" | "opposite" | "right" (b je vpravo od a) | "left". */
  function relation(a, b) {
    var d = (IDX[b] - IDX[a] + 4) % 4;
    return d === 0 ? "same" : d === 2 ? "opposite" : d === 3 ? "right" : "left";
  }

  function normArms(scn) {
    if (scn.arms) return scn.arms;
    return { n: true, e: true, s: true, w: true };
  }

  /** Doplní vozidlům to (rameno), turn, level, index. Vrací nové pole. */
  function normalize(scn) {
    var reg = scn.regime || { type: "equal" };
    var main = reg.type === "main" ? (reg.main || []) : [];
    return (scn.vehicles || []).map(function (v, i) {
      var to = armOf(v.from, v.to || "straight");
      return {
        id: v.id, from: v.from, to: to, turn: turnOf(v.from, to), kind: v.kind || "car", index: i,
        name: v.name || ("vozidlo " + v.id), level: main.indexOf(v.from) !== -1 ? 1 : 0,
        emergency: v.kind === "emergency" || !!v.emergency, src: v
      };
    });
  }

  /**
   * Musí vozidlo a dát přednost vozidlu b? Vrací kód důvodu nebo null.
   * Kódy: "emergency" | "main" | "right" | "left-turn" | "tram-same" | "queue" | "tram-cross"
   */
  function yieldsTo(a, b, reg) {
    if (a === b) return null;
    if (b.emergency && !a.emergency) return "emergency";
    if (a.emergency && !b.emergency) return null;
    var rel = relation(a.from, b.from);
    var main = reg && reg.type === "main";
    if (rel === "same") {
      var at = a.kind === "tram", bt = b.kind === "tram";
      if (at !== bt) { // tramvaj na kolejích vedle auta ve stejném směru
        var car = at ? b : a, tram = at ? a : b;
        if (car.turn === "left") return a === car ? "tram-same" : null;        // auto odbočuje vlevo přes koleje
        if (tram.turn === "right" && car.turn !== "right") return a === tram ? "tram-cross" : null;
        return null;
      }
      return a.index > b.index ? "queue" : null; // stojí za ním v témže pruhu
    }
    var conflict = rel !== "opposite" || ((a.turn === "left") !== (b.turn === "left"));
    if (!conflict) return null;
    if (main && a.level !== b.level) return a.level < b.level ? "main" : null;
    if (rel === "opposite") return a.turn === "left" ? "left-turn" : null;
    return rel === "right" ? "right" : null;
  }

  function conflicts(a, b, reg) { return !!(yieldsTo(a, b, reg) || yieldsTo(b, a, reg)); }

  var REASON_TXT = { // z pohledu čekajícího vozidla – co platí o tom druhém
    emergency: "má maják a sirénu",
    main: "jede po hlavní silnici",
    right: "přijíždí zprava",
    "left-turn": "je protijedoucí – kdo odbočuje vlevo, čeká",
    "tram-same": "tramvaj ve stejném směru – při odbočení vlevo přes koleje se čeká",
    "tram-cross": "tramvaj odbočuje přes pruh vedle jedoucího auta",
    queue: "stojí před ním ve stejném pruhu"
  };

  function dirText(v) { return FROM_TXT[v.from] + ", " + (TURN_TXT[v.turn] || v.turn); }

  /**
   * Vyřeší pořadí. Vrací:
   * { waves: [{ ids:[..], deadlock:bool, text }], order: {id: číslo vlny 1..}, steps:[text], deadlock:bool,
   *   vehicles:[normalizovaná], yields: {id: [{id, code, text}]} }
   */
  function solve(scn) {
    var reg = scn.regime || { type: "equal" };
    var vs = normalize(scn);
    var yields = {};
    vs.forEach(function (a) {
      yields[a.id] = [];
      vs.forEach(function (b) {
        var c = yieldsTo(a, b, reg);
        if (c) yields[a.id].push({ id: b.id, code: c, text: REASON_TXT[c], name: b.name });
      });
    });
    var left = vs.slice(), waves = [], order = {}, steps = [], dead = false;
    var byId = {};
    vs.forEach(function (v) { byId[v.id] = v; });
    var guard = 0;
    while (left.length && guard++ < 50) {
      var ids = left.map(function (v) { return v.id; });
      var free = left.filter(function (v) {
        return !yields[v.id].some(function (y) { return ids.indexOf(y.id) !== -1; });
      });
      var isDead = false;
      if (!free.length) {
        // zablokování: dohodou pustíme vozidlo s nejmenším počtem čekání (při shodě prvního v seznamu)
        isDead = dead = true;
        var best = null, bestN = 1e9;
        left.forEach(function (v) {
          var n = yields[v.id].filter(function (y) { return ids.indexOf(y.id) !== -1; }).length;
          if (n < bestN) { best = v; bestN = n; }
        });
        free = [best];
      }
      var w = waves.length + 1;
      free.forEach(function (v) { order[v.id] = w; });
      var wave = { ids: free.map(function (v) { return v.id; }), deadlock: isDead, text: "" };
      wave.text = waveText(free, yields, byId, isDead, ids, reg);
      waves.push(wave);
      steps.push(w + ". " + wave.text);
      left = left.filter(function (v) { return free.indexOf(v) === -1; });
    }
    return { waves: waves, order: order, steps: steps, deadlock: dead, vehicles: vs, yields: yields };
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function joinCz(arr) {
    if (arr.length <= 1) return arr.join("");
    return arr.slice(0, -1).join(", ") + " a " + arr[arr.length - 1];
  }

  function waveText(free, yields, byId, isDead, remainingIds, reg) {
    // „vy“ = vozidlo z výhledu → druhá osoba množného čísla („nemusíte“, „pustíte“).
    function vy(v) { return v.name === "vy"; }
    function conj(v, third, second) { return vy(v) ? second : third; }
    if (isDead) {
      var who = free.length > 1 ? joinCz(free.map(function (v) { return v.name; })) : free[0].name;
      return "Zablokování: " + who + " – každý by musel někomu dát přednost. Řidiči se musí dohodnout (např. pokynem ruky) a jeden pustí ostatní.";
    }
    var parts = free.map(function (v) {
      var waited = yields[v.id];
      var why = [];
      if (v.emergency) why.push(conj(v, "má právo přednostní jízdy", "máte právo přednostní jízdy"));
      else if (reg && reg.type === "main" && v.level === 1) why.push(conj(v, "je na hlavní silnici", "jste na hlavní silnici"));
      if (!waited.length) why.push(conj(v, "nemusí na nikoho čekat", "nemusíte na nikoho čekat"));
      else why.push(conj(v, "nejdřív pustí: ", "nejdřív pustíte: ") + joinCz(waited.map(function (y) { return byId[y.id].name + " (" + y.text + ")"; })));
      return cap(v.name) + " " + why.join(", ") + ".";
    });
    return (free.length > 1 ? "Současně: " : "") + parts.join(" ");
  }

  /* ---------- Scénáře ověřené otázkami z banky ---------- */
  // „me“ = vozidlo z výhledu (vždy zdola). Směry odečteny z obrázků/videí (blinkry, značky E2).
  var T_NO_W = { n: false, e: true, s: true, w: true }; // pomocné konstanty níže
  var BANK = [
    { code: "RP0605135", title: "STOP na vedlejší, hlavní rovně zleva doprava",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["w", "e"], sign: "P6" },
      vehicles: [{ id: "red", from: "w", to: "e", name: "červené" }, { id: "green", from: "e", to: "s", name: "zelené" },
        { id: "blue", from: "n", to: "s", name: "modré" }, { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: [["red"], ["green"], ["me", "blue"]], note: "Zelené bliká vlevo." },
    { code: "RP1401112", title: "Lomená hlavní zdola doleva",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["s", "w"], sign: "P4" },
      vehicles: [{ id: "me", from: "s", to: "w", name: "vaše vozidlo" }, { id: "yellow", from: "n", to: "w", name: "žluté" },
        { id: "green", from: "e", to: "w", name: "zelené" }],
      expect: [["me"], ["yellow"], ["green"]], note: "Žluté bliká vpravo; vy pokračujete po hlavní vlevo." },
    { code: "RP0605519", title: "Lomená hlavní shora doleva, vy na vedlejší",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "w"], sign: "P4" },
      vehicles: [{ id: "blue", from: "w", to: "e", name: "modré" }, { id: "red", from: "n", to: "s", name: "červené" },
        { id: "green", from: "e", to: "w", name: "zelené" }, { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: [["blue"], ["red"], ["green"], ["me"]] },
    { code: "RP0605542", title: "Lomená hlavní shora doleva – kolikátý jste",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "w"], sign: "P4" },
      vehicles: [{ id: "blue", from: "w", to: "e", name: "modré" }, { id: "red", from: "n", to: "s", name: "červené" },
        { id: "green", from: "e", to: "w", name: "zelené" }, { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: { last: "me" } },
    { code: "RP0605541", title: "Lomená hlavní, náklaďák zprava na vedlejší",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "w"], sign: "P4" },
      vehicles: [{ id: "gl", from: "w", to: "e", name: "zelené zleva" }, { id: "go", from: "n", to: "s", name: "protijedoucí zelené" },
        { id: "truck", from: "e", to: "w", kind: "truck", name: "oranžové nákladní" }, { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: [["gl"], ["go"], ["truck"], ["me"]] },
    { code: "RP0605543", title: "Vy na lomené hlavní, protijedoucí na vedlejší",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["w", "s"], sign: "P4" },
      vehicles: [{ id: "me", from: "s", to: "n", name: "vaše vozidlo" }, { id: "red", from: "n", to: "s", name: "červené" },
        { id: "green", from: "e", to: "s", name: "zelené" }],
      expect: [["me", "red"], ["green"]], note: "Zelené bliká vlevo." },
    { code: "RP0605455", title: "Lomená hlavní zdola doprava, náklaďák zprava",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["s", "e"], sign: "P4" },
      vehicles: [{ id: "truck", from: "e", to: "s", kind: "truck", name: "červené nákladní" }, { id: "me", from: "s", to: "n", name: "vaše vozidlo" },
        { id: "blue", from: "n", to: "s", name: "modré" }],
      expect: [["truck"], ["me", "blue"]] },
    { code: "RP0605454", title: "Lomená hlavní, vy po hlavní vlevo",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["w", "s"], sign: "P4" },
      vehicles: [{ id: "me", from: "s", to: "w", name: "vaše vozidlo" }, { id: "blue", from: "n", to: "w", name: "modré" },
        { id: "truck", from: "e", to: "s", kind: "truck", name: "oranžové nákladní" }],
      expect: [["me"], ["blue"], ["truck"]], note: "Modré bliká vpravo, náklaďák vlevo." },
    { code: "RP0605520", title: "Lomená hlavní, vy rovně",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["w", "s"], sign: "P4" },
      vehicles: [{ id: "me", from: "s", to: "n", name: "vaše vozidlo" }, { id: "green", from: "n", to: "w", name: "zelené" },
        { id: "truck", from: "e", to: "s", kind: "truck", name: "žluté nákladní" }],
      expect: [["me", "green"], ["truck"]], note: "Zelené bliká vpravo, náklaďák vlevo." },
    { code: "RP0606045", title: "Hlavní rovně, protijedoucí odbočuje vlevo",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "s"], sign: "P4" },
      vehicles: [{ id: "me", from: "s", to: "n", name: "vaše vozidlo" }, { id: "blue", from: "n", to: "e", name: "modré" },
        { id: "green", from: "e", to: "s", name: "zelené" }],
      expect: [["me"], ["blue"], ["green"]] },
    { code: "RP0606444", title: "Vy na vedlejší odbočujete vlevo",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "w"], sign: "P4" },
      vehicles: [{ id: "red", from: "n", to: "s", name: "červené" }, { id: "truck", from: "e", to: "w", kind: "truck", name: "zelené nákladní" },
        { id: "me", from: "s", to: "w", name: "vaše vozidlo" }],
      expect: [["red"], ["truck"], ["me"]] },
    { code: "RP1011027", title: "STOP, lomená hlavní shora doprava",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "e"], sign: "P6" },
      vehicles: [{ id: "truck", from: "n", to: "e", kind: "truck", name: "modré nákladní" }, { id: "yellow", from: "w", to: "e", name: "žluté" },
        { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: { last: "yellow" } },
    { code: "RP1011028", title: "STOP, lomená hlavní shora doprava – kolikátý jste",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["n", "e"], sign: "P6" },
      vehicles: [{ id: "truck", from: "n", to: "e", kind: "truck", name: "modré nákladní" }, { id: "yellow", from: "w", to: "e", name: "žluté" },
        { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: { rank: { me: 2 } } },
    { code: "RP1011043", title: "Bez značek, vozidlo zprava",
      arms: { n: true, e: true, s: true, w: false }, regime: { type: "equal" },
      vehicles: [{ id: "green", from: "e", to: "n", name: "zelené" }, { id: "me", from: "s", to: "n", name: "vaše vozidlo" }],
      expect: { rank: { me: 2 } } },
    { code: "RP0606311", title: "Bez značek: kdo má přednost",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "equal" },
      vehicles: [{ id: "blue", from: "w", to: "e", color: "blue", name: "modré" }, { id: "red", from: "n", to: "s", color: "red", name: "červené" }],
      expect: [["blue"], ["red"]], note: "Modré je pro protijedoucí červené vpravo → modré jede první." },
    { code: "RP1011003", title: "Tramvaje na vedlejší",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["s", "n"], sign: "P4" }, tram: { ew: true },
      vehicles: [{ id: "me", from: "s", to: "n", name: "vaše vozidlo" }, { id: "t1", from: "w", to: "e", kind: "tram", name: "tramvaj 1" },
        { id: "t2", from: "e", to: "w", kind: "tram", name: "tramvaj 2" }, { id: "truck", from: "e", to: "w", kind: "truck", name: "zelené nákladní" }],
      expect: [["me"], ["t1", "t2", "truck"]] },
    { code: "RP1011001", title: "Tramvaje na vedlejší – kdo první",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["s", "n"], sign: "P4" }, tram: { ew: true },
      vehicles: [{ id: "me", from: "s", to: "n", name: "vaše vozidlo" }, { id: "t1", from: "w", to: "e", kind: "tram", name: "tramvaj 1" },
        { id: "t2", from: "e", to: "w", kind: "tram", name: "tramvaj 2" }, { id: "truck", from: "e", to: "w", kind: "truck", name: "zelené nákladní" }],
      expect: { first: ["me"] } },
    { code: "RP1011016", title: "Lomená hlavní s tramvají",
      arms: { n: false, e: true, s: true, w: true }, regime: { type: "main", main: ["w", "s"], sign: "P4" }, tram: { ew: true },
      vehicles: [{ id: "me", from: "s", to: "w", name: "vaše vozidlo" }, { id: "t1", from: "w", to: "e", kind: "tram", name: "tramvaj 1" },
        { id: "t2", from: "e", to: "w", kind: "tram", name: "tramvaj 2" }, { id: "green", from: "e", to: "s", name: "zelené" }],
      expect: [["me"], ["t1", "t2"], ["green"]], note: "RP1011009/10/11 – stejná situace: vozidlo z výhledu jede první." },
    { code: "RP2110030", title: "Odbočení vlevo, protijedoucí tramvaj",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["s", "n"], sign: "P4" }, tram: { ns: true },
      vehicles: [{ id: "me", from: "s", to: "w", name: "vaše vozidlo" }, { id: "tram", from: "n", to: "s", kind: "tram", name: "tramvaj" }],
      expect: [["tram"], ["me"]] },
    { code: "RP2202021", title: "Vedlejší silnice, tramvaj po hlavní",
      arms: { n: false, e: true, s: true, w: true }, regime: { type: "main", main: ["w", "e"], sign: "P4" }, tram: { ew: true },
      vehicles: [{ id: "me", from: "s", to: "w", name: "vaše vozidlo" }, { id: "tram", from: "w", to: "e", kind: "tram", name: "tramvaj" }],
      expect: [["tram"], ["me"]] },
    { code: "RP2202018", title: "Tramvaj odbočuje vlevo, auto jede rovně",
      arms: { n: true, e: true, s: true, w: false }, regime: { type: "equal" }, tram: { ns: true },
      vehicles: [{ id: "me", from: "s", to: "n", name: "osobní automobil" }, { id: "tram", from: "n", to: "e", kind: "tram", name: "tramvaj" }],
      expect: [["me"], ["tram"]] },
    { code: "RP2110023", title: "Odbočení vlevo přes koleje – tramvaje v obou směrech",
      arms: { n: true, e: true, s: true, w: true }, regime: { type: "main", main: ["s", "n"], sign: "P4" }, tram: { ns: true },
      vehicles: [{ id: "me", from: "s", to: "w", name: "osobní vozidlo" }, { id: "ts", from: "s", to: "n", kind: "tram", name: "tramvaj za vámi" },
        { id: "tn", from: "n", to: "s", kind: "tram", name: "protijedoucí tramvaj" }],
      expect: [["ts", "tn"], ["me"]] }
  ];
  void T_NO_W;

  /* ---------- Kontrola očekávání ---------- */
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    return a.every(function (x) { return b.indexOf(x) !== -1; });
  }
  function check(scn, res) {
    res = res || solve(scn);
    var e = scn.expect, got = res.waves.map(function (w) { return w.ids; });
    if (!e) return { ok: true, detail: "" };
    var detail = "dostal " + JSON.stringify(got);
    if (Array.isArray(e)) {
      var ok = e.length === got.length && e.every(function (w, i) { return sameSet(w, got[i]); });
      return { ok: ok && !res.deadlock, detail: ok ? "" : "čekal " + JSON.stringify(e) + ", " + detail };
    }
    var okk = true;
    if (e.last) okk = okk && got[got.length - 1].indexOf(e.last) !== -1 && got[got.length - 1].length === 1;
    if (e.first) okk = okk && sameSet(e.first, got[0]);
    if (e.rank) Object.keys(e.rank).forEach(function (id) { okk = okk && res.order[id] === e.rank[id]; });
    if (res.deadlock) okk = false;
    return { ok: okk, detail: okk ? "" : "čekal " + JSON.stringify(e) + ", " + detail };
  }

  /* ---------- Náhodný generátor ---------- */
  function rng(seed) {
    var x = (seed >>> 0) || 1;
    return function () { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  }
  var GEN_COLORS = ["red", "blue", "green", "yellow", "purple", "teal", "white", "grey"];
  var COLOR_NAME = { red: "červené", blue: "modré", green: "zelené", yellow: "žluté", purple: "fialové", teal: "tyrkysové", white: "bílé", grey: "šedé" };

  /**
   * Náhodná situace, která se dá jednoznačně vyřešit (bez zablokování).
   * opts: {seed, n (2–4), regime: "equal"|"main-straight"|"main-bent"|"any", tram:bool, emergency:bool, me:bool}
   */
  function random(opts) {
    opts = opts || {};
    var r = rng(opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9));
    function pick(a) { return a[Math.floor(r() * a.length)]; }
    for (var attempt = 0; attempt < 200; attempt++) {
      var tShape = r() < 0.3;
      var arms = { n: true, e: true, s: true, w: true };
      if (tShape) arms[pick(["n", "e", "w"])] = false;
      var present = ARMS.filter(function (a) { return arms[a]; });
      var rt = opts.regime && opts.regime !== "any" ? opts.regime : pick(["equal", "main-straight", "main-bent", "main-bent"]);
      var regime = { type: "equal" };
      if (rt === "main-straight") {
        var pairs = [["n", "s"], ["e", "w"]].filter(function (p) { return arms[p[0]] && arms[p[1]]; });
        if (!pairs.length) continue;
        regime = { type: "main", main: pick(pairs).slice(), sign: r() < 0.3 ? "P6" : "P4" };
      } else if (rt === "main-bent") {
        var bp = [["s", "w"], ["s", "e"], ["n", "w"], ["n", "e"]].filter(function (p) { return arms[p[0]] && arms[p[1]]; });
        if (!bp.length) continue;
        regime = { type: "main", main: pick(bp).slice(), sign: r() < 0.3 ? "P6" : "P4" };
      }
      var n = Math.max(2, Math.min(present.length, opts.n || (2 + Math.floor(r() * 3))));
      var fromArms = present.slice().sort(function () { return r() - 0.5; }).slice(0, n);
      if (opts.me !== false && fromArms.indexOf("s") === -1 && arms.s) fromArms[0] = "s";
      var colors = GEN_COLORS.slice().sort(function () { return r() - 0.5; });
      var tramAxis = null;
      if (opts.tram && r() < 0.6) tramAxis = pick(["ns", "ew"].filter(function (ax) { return ax === "ns" ? arms.n && arms.s : arms.e && arms.w; }));
      var vehicles = fromArms.map(function (from, i) {
        var outs = present.filter(function (a) { return a !== from; });
        var to = pick(outs);
        var kind = "car";
        var axisOk = tramAxis && ((tramAxis === "ns" && (from === "n" || from === "s")) || (tramAxis === "ew" && (from === "e" || from === "w")));
        if (axisOk && from !== "s" && r() < 0.7) { kind = "tram"; to = armOf(from, "straight"); if (!arms[to]) kind = "car", to = pick(outs); }
        else if (r() < 0.12) kind = pick(["truck", "bike"]);
        var me = from === "s" && opts.me !== false;
        var col = colors[i];
        return { id: me ? "me" : "v" + i, from: from, to: to, kind: kind, color: me ? "me" : col,
          name: me ? "vy" : kind === "tram" ? "tramvaj" : (COLOR_NAME[col] || "vozidlo") + (kind === "bike" ? " kolo" : kind === "truck" ? " nákladní" : "") };
      });
      if (opts.emergency && r() < 0.5) {
        var ev = pick(vehicles.filter(function (v) { return v.id !== "me" && v.kind === "car"; }) || []);
        if (ev) { ev.kind = "emergency"; ev.name = "sanitka"; ev.color = "ambulance"; }
      }
      var scn = { arms: arms, regime: regime, vehicles: vehicles, tram: tramAxis ? (tramAxis === "ns" ? { ns: true } : { ew: true }) : null };
      var res = solve(scn);
      if (res.deadlock) continue;
      if (opts.minWaves && res.waves.length < opts.minWaves) continue;
      scn.expect = res.waves.map(function (w) { return w.ids; });
      scn.title = "Náhodná situace";
      return scn;
    }
    return null;
  }

  /* ---------- Samotest ---------- */
  function selfTest() {
    var out = [];
    function t(name, ok, detail) { out.push({ name: name, ok: !!ok, detail: detail || "" }); }
    function waves(scn) { return solve(scn).waves.map(function (w) { return w.ids.slice().sort(); }); }
    var X = { n: true, e: true, s: true, w: true };

    t("turnOf: zdola doprava = vpravo", turnOf("s", "e") === "right");
    t("turnOf: zdola doleva = vlevo", turnOf("s", "w") === "left");
    t("turnOf: zleva doprava = rovně", turnOf("w", "e") === "straight");
    t("armOf: shora vlevo → vpravo (e)", armOf("n", "left") === "e");
    t("relation: pro vozidlo zdola je rameno e vpravo", relation("s", "e") === "right" && relation("e", "n") === "right");

    var w;
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "e", to: "w" }] });
    t("Pravá ruka: vozidlo zprava jede první", JSON.stringify(w) === '[["b"],["a"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "e" }, { id: "b", from: "e", to: "w" }] });
    t("Pravá ruka platí i při odbočování vpravo", JSON.stringify(w) === '[["b"],["a"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "n", to: "s" }] });
    t("Protijedoucí rovně jedou současně", JSON.stringify(w) === '[["a","b"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "w" }, { id: "b", from: "n", to: "s" }] });
    t("Odbočující vlevo dává přednost protijedoucímu rovně", JSON.stringify(w) === '[["b"],["a"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "w" }, { id: "b", from: "n", to: "w" }] });
    t("Odbočující vlevo dává přednost protijedoucímu vpravo (stejný výjezd)", JSON.stringify(w) === '[["b"],["a"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "w" }, { id: "b", from: "n", to: "e" }] });
    t("Dva protijedoucí vlevo jedou současně (vyhýbají se vlevo)", JSON.stringify(w) === '[["a","b"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "main", main: ["e", "w"], sign: "P6" }, vehicles: [{ id: "a", from: "s", to: "e" }, { id: "b", from: "e", to: "w" }] });
    t("Z vedlejší dávám přednost vozidlu na hlavní (i při odbočení vpravo)", JSON.stringify(w) === '[["b"],["a"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "main", main: ["e", "w"], sign: "P4" }, vehicles: [{ id: "a", from: "w", to: "e" }, { id: "b", from: "n", to: "s" }, { id: "c", from: "s", to: "n" }] });
    t("Hlavní rovně: dvě vozidla z vedlejších proti sobě jedou spolu po hlavní", JSON.stringify(w) === '[["a"],["b","c"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "main", main: ["s", "e"] }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "e", to: "s" }] });
    t("Lomená hlavní: mezi vozidly na hlavní platí pravá ruka", JSON.stringify(w) === '[["b"],["a"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "amb", from: "w", to: "e", kind: "emergency" }, { id: "c", from: "n", to: "s" }] });
    t("Vozidlo s majákem a sirénou jede první, i zleva", w[0].join() === "amb", JSON.stringify(w));
    var dl = solve({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "e", to: "w" }, { id: "c", from: "n", to: "s" }, { id: "d", from: "w", to: "e" }] });
    t("Čtyři vozidla ze všech stran → zablokování (dohoda)", dl.deadlock && dl.waves[0].deadlock, JSON.stringify(dl.waves.map(function (x) { return x.ids; })));
    var dl3 = solve({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "e", to: "w" }, { id: "c", from: "n", to: "e" }] });
    t("Tři vozidla: protijedoucí vlevo + vozidlo zprava → zablokování", dl3.deadlock);
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "s", to: "e" }] });
    t("Dvě auta v jednom pruhu: druhé čeká za prvním", JSON.stringify(w) === '[["a"],["b"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "main", main: ["n", "s"] }, tram: { ns: true }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "t", from: "s", to: "n", kind: "tram" }] });
    t("Auto a tramvaj vedle sebe rovně jedou současně", JSON.stringify(w) === '[["a","t"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "equal" }, vehicles: [{ id: "t", from: "s", to: "n", kind: "tram" }, { id: "b", from: "e", to: "w" }] });
    t("Tramvaj nemá bez značek přednost – vozidlo zprava jede první", JSON.stringify(w) === '[["b"],["t"]]', JSON.stringify(w));
    w = waves({ arms: X, regime: { type: "main", main: ["e", "w"], sign: "P4" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "e", to: "w" }] });
    var w6 = waves({ arms: X, regime: { type: "main", main: ["e", "w"], sign: "P6" }, vehicles: [{ id: "a", from: "s", to: "n" }, { id: "b", from: "e", to: "w" }] });
    t("P4 a P6 dávají stejné pořadí", JSON.stringify(w) === JSON.stringify(w6));

    BANK.forEach(function (scn) {
      var c = check(scn);
      t("Otázka " + scn.code + ": " + scn.title, c.ok, c.detail);
    });

    var bad = 0, msg = "";
    for (var i = 0; i < 300; i++) {
      var s = random({ seed: 1000 + i, tram: i % 3 === 0, emergency: i % 7 === 0 });
      if (!s) { bad++; msg = "nevygenerováno seed " + (1000 + i); continue; }
      var res = solve(s), all = [];
      res.waves.forEach(function (x) { all = all.concat(x.ids); });
      if (all.length !== s.vehicles.length || res.deadlock) { bad++; msg = "seed " + (1000 + i); }
    }
    t("Generátor: 300 náhodných situací bez zablokování, každé vozidlo projede", bad === 0, msg);
    return out;
  }

  var API = {
    ARMS: ARMS, FROM_TXT: FROM_TXT, TURN_TXT: TURN_TXT, REASON_TXT: REASON_TXT,
    turnOf: turnOf, armOf: armOf, relation: relation, normalize: normalize, yieldsTo: yieldsTo, conflicts: conflicts,
    solve: solve, check: check, random: random, dirText: dirText, BANK: BANK, selfTest: selfTest, normArms: normArms
  };
  if (root.Learn) root.Learn.rightOfWay = API;
  root.RightOfWay = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
