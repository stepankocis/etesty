/* learn/signs-data.js – registr dopravních značek (agent signs).
 * Learn.sign(code, { name, meaning, cat, frame, shape, tip, test, see, draw(size) })
 *   meaning – přesný význam (v souladu s vyhláškou 294/2015 Sb. a správnými odpověďmi testu)
 *   tip     – typický chyták / jak značku poznat
 *   test    – značka se objevuje v otázkách testu
 *   see     – snadno zaměnitelné značky
 * Kreslení je líné (až v draw), při načtení se DOM nepoužívá. */
(function (root) {
  "use strict";
  var L = root.Learn, SL = root.SignLib;
  if (!L || !SL) return;
  var P = SL.P, C = SL.C, g = SL.g, T = SL.text, line = SL.line, rect = SL.rect, circ = SL.circ;

  function catOf(code) { var m = /^(IP|IJ|IS|IZ|A|P|B|C|E)/.exec(code); return m ? m[1] : "?"; }
  function add(code, name, frame, art, meaning, x) {
    x = x || {};
    var opts = x.o || {};
    var def = {
      name: name, meaning: meaning, cat: catOf(code), frame: frame,
      shape: x.shape || SL.shapeOf(frame), tip: x.tip || "", test: !!x.test, see: x.see || []
    };
    def.draw = function (size) { return SL.render(code, name, frame, art, size, opts); };
    L.sign(code, def);
  }
  function M(fn, o) { var f = function () { return SL.mirror(fn(o)); }; f.raw = fn.raw; return f; }
  function F(fn, o) { var f = function () { return fn(o); }; f.raw = fn.raw; return f; } // raw = piktogram kreslí rovnou v souřadnicích značky
  var R = SL.real; // symbol z vyhlášky na jeho skutečném místě: R(id, barva, zrcadlit)
  function at(id, x, y, size, c) { return SL.place(SL.sym(id, c), x, y, size / 100); } // symbol se středem x, y a delší stranou size
  function num(n, color, fs) { // číslo přímo v rámečku 100×100
    var str = String(n); fs = fs || (str.length >= 3 ? 46 : 58);
    var f = function () { return T(50, 50 + fs * 0.3575, str, fs, color || C.black, { "max-width": 62 }); };
    f.raw = true; return f;
  }
  var RAW = { raw: true };
  var GREY = { c: C.grey, bg: C.white };
  var W = { c: C.white, bg: C.blue };
  function endStripe() { return line("M9 60.500L91 5.5", C.red, 6, { "stroke-linecap": "butt" }); }
  function endStripeSq() { return line("M12.5 94.500L87.5 5.5", C.red, 8, { "stroke-linecap": "butt" }); }

  /* =========================== A – VÝSTRAŽNÉ =========================== */
  var A = "tri";
  add("A1a", "Zatáčka vpravo", A, R("curve"), "Upozorňuje na zatáčku (směrový oblouk) vpravo, jejíž bezpečné projetí vyžaduje výrazné snížení rychlosti jízdy.",
    { test: 1, see: ["A1b", "A2a", "C2b"], tip: "Výstražná značka nic nepřikazuje – jen varuje, kam se silnice stáčí. Příkaz směru by byl na modrém kruhu (C 2b)." });
  add("A1b", "Zatáčka vlevo", A, R("curve", null, true), "Upozorňuje na zatáčku (směrový oblouk) vlevo, jejíž bezpečné projetí vyžaduje výrazné snížení rychlosti jízdy.",
    { test: 1, see: ["A1a", "A2b"] });
  add("A2a", "Dvojitá zatáčka, první vpravo", A, R("curve2"), "Upozorňuje na dvě nebo více po sobě následujících zatáček, z nichž první je vpravo a jejichž bezpečné projetí vyžaduje výrazné snížení rychlosti.",
    { test: 1, see: ["A2b", "A1a"], tip: "Čtěte symbol zdola nahoru: rozhoduje směr PRVNÍ zatáčky." });
  add("A2b", "Dvojitá zatáčka, první vlevo", A, R("curve2", null, true), "Upozorňuje na dvě nebo více po sobě následujících zatáček, z nichž první je vlevo a jejichž bezpečné projetí vyžaduje výrazné snížení rychlosti.",
    { test: 1, see: ["A2a", "A1b"] });
  add("A3", "Křižovatka", A, F(P.xcross), "Upozorňuje na křižovatku, na které není přednost v jízdě upravena svislými dopravními značkami – uplatní se pravidlo pravé ruky. Typicky tam, kde silnice na rozdíl od předchozího průběhu už není hlavní.",
    { test: 1, see: ["P1", "P3"], tip: "Křížek přednost neupravuje (proto nepatří mezi P-značky). Tlustá svislá čára s tenkou příčnou je P 1 – tam jedete po hlavní." });
  add("A4", "Křižovatka s kruhovým objezdem", A, R("roundA"), "Upozorňuje (v odůvodněných případech) na křižovatku s kruhovým objezdem.",
    { test: 1, see: ["C1", "IP1"], tip: "Černé šipky v trojúhelníku = výstraha. Bílé šipky na modrém kruhu (C 1) = příkaz jet po objezdu. Modrý čtverec s kruhovou šipkou (IP 1) = okruh kolem obce." });
  add("A5a", "Nebezpečné klesání", A, R("slopeDown"), "Upozorňuje na úsek, kde místní podmínky činí klesání nebezpečným. Na značce je uveden skutečný nejvyšší podélný sklon vozovky v procentech.",
    { test: 1, see: ["A5b"], tip: "Klesání: černý klín je vysoko vlevo a klesá doprava – silnice před vámi jde dolů. Stoupání (A 5b) je zrcadlově." });
  add("A5b", "Nebezpečné stoupání", A, R("slopeUp"), "Upozorňuje na úsek s prudkým stoupáním. Na značce je uveden skutečný nejvyšší podélný sklon vozovky v procentech.",
    { test: 1, see: ["A5a"] });
  add("A6a", "Zúžená vozovka (z obou stran)", A, R("narrow2"), "Upozorňuje na místo, kde se vozovka oproti předcházejícímu úseku výrazně zužuje, a to z obou stran. Jízdu je třeba zúžení přizpůsobit.",
    { test: 1, see: ["A6b", "P7"], tip: "Nejde o snížení počtu pruhů ani o střídavé řazení (zip) – to značí IP 18b a IP 29." });
  add("A6b", "Zúžená vozovka (z jedné strany)", A, R("narrow1"), "Upozorňuje na místo, kde se vozovka výrazně zužuje z jedné strany – ze které, ukazuje symbol (zde zprava; značka může být i zrcadlová).",
    { test: 1, see: ["A6a"] });
  add("A7a", "Nerovnost vozovky", A, R("bumps"), "Upozorňuje na hrboly, výtluky, díry a jiné nerovnosti ve vozovce nebo na úsek s nerovným povrchem, vyžadující zvýšenou opatrnost nebo výrazné snížení rychlosti.",
    { test: 1, see: ["A7b", "IP2"], tip: "Dva hrboly = nerovnost vozovky. Jeden hrb = zpomalovací práh (A 7b)." });
  add("A7b", "Zpomalovací práh", A, R("hump"), "Upozorňuje na umělou nerovnost na vozovce (zpomalovací práh), jejímž účelem je zejména snížení rychlosti jedoucích vozidel.",
    { test: 1, see: ["A7a", "IP2"], tip: "Výstražná A 7b upozorňuje předem. Modrá IP 2 označuje práh bezprostředně v místě, kde je." });
  add("A8", "Nebezpečí smyku", A, R("skid"), "Upozorňuje na místo nebo úsek, kde může dojít ke smyku vozidla i za neztížených povětrnostních podmínek.",
    { test: 1, see: ["A24"], tip: "Klíčová slova v testu: „i za neztížených povětrnostních podmínek“ – ne „pouze za deště, sněhu nebo náledí“." });
  add("A9", "Provoz v obou směrech", A, R("twoway"), "Upozorňuje na úsek, kde je na rozdíl od předcházejícího úseku provoz veden dočasně nebo trvale v obou směrech.",
    { test: 1, see: ["P7", "P8"], tip: "Neupravuje přednost ani střídavý provoz – jen varuje, že po jednosměrném úseku začnou jezdit vozidla i proti vám." });
  add("A10", "Světelné signály", A, F(P.signals), "Upozorňuje na místo, kde je provoz řízen světelnými signály, které by řidič jinak neočekával, nebo které nejsou s ohledem na místní podmínky viditelné z dostatečné vzdálenosti.",
    { test: 1, tip: "Nestojí před každým semaforem – jen tam, kde by ho řidič nečekal nebo ho včas neuvidí." });
  add("A11", "Přechod pro chodce", A, R("crossing"), "Upozorňuje na přechod pro chodce, který by řidič jinak neočekával nebo který není viditelný z dostatečné vzdálenosti.",
    { test: 1, see: ["A12a", "IP6"], tip: "Chodec na pruzích přechodu = A 11. Samotný chodec bez pruhů = A 12a (chodci). Modrý čtverec IP 6 označuje přechod přímo na místě." });
  add("A12a", "Chodci", A, function () { return at("man", 50, 58.5, 38); }, "Upozorňuje na místo nebo úsek se zvýšeným výskytem chodců nebo s častým přecházením chodců mimo přechod pro chodce.",
    { see: ["A11", "A12b", "B30"], o: RAW });
  add("A12b", "Děti", A, R("children"), "Upozorňuje na místo, v jehož blízkosti se děti často pohybují nebo shromažďují, přecházejí vozovku, nebo kde hrozí zvýšené nebezpečí jejich nenadálého vběhnutí do vozovky.",
    { test: 1, see: ["A12a"], tip: "Neoznačuje zastávku školního autobusu – jen místo, kde se děti často pohybují (škola, hřiště)." });
  add("A12c", "Osoby na osobních přepravnících", A, R("scooter"), "Upozorňuje na místo nebo úsek se zvýšeným výskytem osob jedoucích na osobních přepravnících.", { see: ["B30a"] });
  add("A13", "Zvířata", A, R("cow"), "Upozorňuje na místo, kde může docházet k častému výskytu domácích zvířat na pozemní komunikaci; na značce může být i jiný symbol zvířete.",
    { test: 1, see: ["A14"], tip: "Kráva (domácí zvíře) = A 13, jelen (divoká zvěř) = A 14." });
  add("A14", "Zvěř", A, R("deer"), "Upozorňuje na místo, kde může docházet k častému výskytu volně žijící zvěře na pozemní komunikaci; na značce může být i jiný symbol volně žijícího živočicha.",
    { test: 1, see: ["A13"] });
  add("A15", "Práce na silnici", A, R("worker"), "Upozorňuje na práci na pozemní komunikaci nebo v jejím bezprostředním okolí, která by mohla ohrozit bezpečnost provozu, nebo při níž by mohli být provozem ohroženi pracovníci.",
    { test: 1, see: ["A18"] });
  add("A16", "Boční vítr", A, R("wind"), "Upozorňuje na místo s nebezpečím náhlého poryvu bočního větru, který může ohrozit bezpečnost provozu.", { test: 1 });
  add("A17", "Odlétávající štěrk", A, R("gravel"), "Upozorňuje na místo nebo úsek, kde se na vozovce vyskytuje volný štěrk, který by mohl ohrozit bezpečnost účastníků provozu.",
    { test: 1, see: ["A18"], tip: "Auto, od jehož kol odlétávají kamínky = štěrk (A 17). Skála s padajícími kameny = kamení na vozovce (A 18)." });
  add("A18", "Kamení na vozovce", A, R("rocks"), "Upozorňuje na místo nebo úsek, kde se může vlivem sesuvů nebo padání kamenů na vozovce vyskytovat kamení nebo zemina.",
    { test: 1, see: ["A17"] });
  add("A19", "Cyklisté", A, R("cyclist"), "Upozorňuje na místo, kde cyklisté vjíždějí na vozovku nebo ji přejíždějí, anebo na úsek, kde se cyklisté často vyskytují.",
    { test: 1, see: ["B8", "C8a"], tip: "Trojúhelník s cyklistou nic nezakazuje ani nepřikazuje. Zákaz vjezdu kol je B 8, stezka pro cyklisty C 8a." });
  add("A20", "Letadla", A, R("plane"), "Upozorňuje na místo, kde v malé výšce nad pozemní komunikací přelétávají letadla.", { test: 1 });
  add("A21", "Tunel", A, R("tunnel"), "Upozorňuje na blížící se tunel.", { see: ["A26"] });
  add("A22", "Jiné nebezpečí", A, R("excl"), "Upozorňuje na jiné nebezpečí než to, které lze označit příslušnou výstražnou značkou. Druh nebezpečí může upřesnit dodatková tabulka.",
    { test: 1 });
  add("A23", "Kolona", A, R("queue"), "Upozorňuje na nebezpečí výskytu kolony stojících nebo pomalu jedoucích vozidel.", { test: 1 });
  add("A24", "Náledí", A, R("snow"), "Upozorňuje na úsek se zvýšeným nebezpečím výskytu náledí na vozovce.",
    { test: 1, see: ["C15a", "A8"], tip: "Vločka v trojúhelníku = výstraha před náledím. Vločka s autem na modrém kruhu (C 15a) = příkaz zimní výbavy." });
  add("A25", "Tramvaj", A, R("tram"), "Upozorňuje zejména na místo, kde tramvaj křižuje směr jízdy ostatních vozidel.",
    { test: 1, see: ["P5"], tip: "Sama povinnost dát tramvaji přednost neukládá a neznamená ani jízdu podél tramvaje vlevo." });
  add("A26", "Mlha", A, R("fog"), "Upozorňuje na nebezpečí výskytu mlhy nebo kouře.", { test: 1, see: ["A21"] });
  add("A27", "Nehoda", A, R("accident"), "Označuje místo dopravní nehody.",
    { test: 1, see: ["A28", "A34"], tip: "Jde o místo konkrétní nehody (zpravidla přenosná značka), ne o „úsek častých nehod“." });
  add("A28", "Nebezpečná krajnice", A, R("verge"), "Upozorňuje na úsek pozemní komunikace, kde je nebezpečné vjet na krajnici.", { test: 1, see: ["A27"] });
  add("A29", "Železniční přejezd se závorami", A, R("fence"), "Upozorňuje na železniční přejezd se závorami nebo s polovičními závorami.",
    { test: 1, see: ["A30", "A31a"], tip: "Plot = přejezd SE závorami. Lokomotiva = přejezd BEZ závor (A 30)." });
  add("A30", "Železniční přejezd bez závor", A, R("loco"), "Upozorňuje na železniční přejezd bez závor.", { test: 1, see: ["A29", "A32a"] });

  function plate(n) { // návěstní deska – bílý obdélník s červenými šikmými pruhy
    return function () {
      var parts = [rect(34.5, 1, 31, 98, 3.4, C.rim), rect(35.5, 2, 29, 96, 2.6, C.white), rect(36.6, 3.1, 26.8, 93.8, 2, C.black), rect(38, 4.5, 24, 91, 1, C.white)];
      for (var i = 0; i < n; i++) { var y = 78 - i * 19.5; parts.push(SL.path("M38 " + y + "L62 " + (y - 14) + "V" + (y - 4.5) + "L38 " + (y + 9.5) + "Z", C.red)); }
      return g(null, parts);
    };
  }
  add("A31a", "Návěstní deska (240 m)", "none", plate(3), "Upozorňuje na železniční přejezd; umisťuje se ve vzdálenosti 240 m před ním (tři šikmé pruhy), zpravidla pod značkou A 29 nebo A 30.",
    { test: 1, see: ["A31b", "A31c"], tip: "Počet pruhů = vzdálenost: 3 pruhy 240 m, 2 pruhy 160 m, 1 pruh 80 m." });
  add("A31b", "Návěstní deska (160 m)", "none", plate(2), "Upozorňuje na železniční přejezd; umisťuje se ve vzdálenosti 160 m před ním (dva šikmé pruhy).", { test: 1, see: ["A31a", "A31c"] });
  add("A31c", "Návěstní deska (80 m)", "none", plate(1), "Upozorňuje na železniční přejezd; umisťuje se ve vzdálenosti 80 m před ním (jeden šikmý pruh).", { see: ["A31a", "A31b"] });
  function bars(d) { // bílá ramena s červeným okrajem, uprostřed splývají
    return [line(d, C.red, 13, { "stroke-linecap": "butt", "stroke-linejoin": "miter" }), line(d.replace("M4 81.4", "M6.7 80.03").replace("L96 81.4", "L93.3 80.03"), C.white, 6.6, { "stroke-linecap": "butt", "stroke-linejoin": "miter" })];
  }
  function cross(y) {
    function arm(a, w, c, l) { return g({ transform: "rotate(" + a + " 50 " + y + ")" }, rect(50 - l, y - w / 2, 2 * l, w, 1.2, c)); }
    return g(null, [27, -27].map(function (a) { return arm(a, 13, C.red, 51); }), [27, -27].map(function (a) { return arm(a, 6.8, C.white, 48); }));
  }
  add("A32a", "Výstražný kříž pro železniční přejezd jednokolejný", "none", function () {
    return cross(50);
  }, "Označuje jednokolejný železniční přejezd. Je-li řidič povinen před přejezdem zastavit vozidlo, zastaví před touto značkou.",
    { test: 1, see: ["A32b", "A30"], tip: "Zastavuje se PŘED výstražným křížem, ne až na místě s rozhledem na trať." });
  add("A32b", "Výstražný kříž pro železniční přejezd vícekolejný", "none", function () {
    return g(null, bars("M4 81.400L50 58L96 81.4"), cross(34)); // pod křížem druhý, poloviční
  }, "Označuje vícekolejný železniční přejezd (s více než jednou kolejí).", { see: ["A32a"] });
  add("A33", "Pohyblivý most", A, R("bridge"), "Upozorňuje na zvedací nebo jiný pohyblivý most.", { test: 1, see: ["A34"] });
  add("A34", "Nábřeží", A, R("quay"), "Upozorňuje na úsek pozemní komunikace směřující na nechráněné nábřeží nebo břeh vodní plochy.", { test: 1, see: ["A33"] });

  /* =========================== P – PŘEDNOST =========================== */
  add("P1", "Křižovatka s vedlejší pozemní komunikací", A, R("sideRoad"), "Upozorňuje na křižovatku s vedlejší pozemní komunikací (zpravidla mimo obec) a označuje, že jedete po hlavní – vozidla z vedlejší silnice vám dávají přednost.",
    { test: 1, see: ["A3", "P2"], tip: "Má tvar výstražného trojúhelníku, ale patří mezi značky upravující přednost. Tlustá čára = hlavní silnice (vaše), tenká = vedlejší." });
  add("P2", "Hlavní pozemní komunikace", "diamond", null, "Označuje hlavní pozemní komunikaci: na křižovatkách s vedlejšími silnicemi máte přednost v jízdě. Tvar hlavní silnice může upřesnit dodatková tabulka E 2b; konec ohlašuje značka P 3.",
    { test: 1, see: ["P3", "P1"], tip: "Hlavní silnice nemusí vést rovně – sledujte dodatkovou tabulku s tvarem křižovatky. Při odbočování vlevo z hlavní dáváte přednost protijedoucím." });
  add("P3", "Konec hlavní pozemní komunikace", "diamond", function () {
    var parts = [];
    [0.36, 0.44, 0.52, 0.6, 0.68].forEach(function (t) {
      parts.push(line("M" + (3 + 47 * t) + " " + (50 + 47 * t) + " L" + (50 + 47 * t) + " " + (3 + 47 * t), C.black, 1.8, { "stroke-linecap": "butt" }));
    });
    return g(null, parts);
  }, "Ukončuje hlavní pozemní komunikaci. Na následující křižovatce se přednost řídí jinými značkami, a nejsou-li, pravidlem pravé ruky.",
    { test: 1, see: ["P2", "A3"], tip: "Žlutý kosočtverec přeškrtnutý černými čarami = konec hlavní. Často ho doprovází A 3 Křižovatka nebo P 4." });
  add("P4", "Dej přednost v jízdě!", "invtri", null, "Přikazuje dát přednost v jízdě na křižovatce, na kterou vjíždíte (vozidlům, jezdcům na zvířatech, organizovaným skupinám chodců a průvodcům hnaných zvířat). Platí jen pro nejbližší křižovatku.",
    { test: 1, see: ["P6", "P5"], tip: "Platí jen pro nejbližší křižovatku. Svítí-li na křižovatce semafor, řídíte se světelnými signály – mají před značkou přednost." });
  add("P5", "Dej přednost v jízdě tramvaji!", "invtri", F(P.tram), "Přikazuje dát přednost v jízdě tramvaji.", { see: ["P4", "A25"] });
  add("P6", "Stůj, dej přednost v jízdě!", "oct", function () { return T(50, 60, "STOP", 27, C.white, { "letter-spacing": -0.5, "font-weight": 800 }); },
    "Přikazuje zastavit vozidlo a dát přednost v jízdě. Bez čáry „STOP“ na vozovce zastavíte na místě, odkud máte do křižovatky náležitý rozhled; je-li čára vyznačena, zastavíte před ní. Platí jen pro nejbližší křižovatku.",
    { test: 1, see: ["P4", "B27"], tip: "Zastavit musíte vždy, i když nic nejede. Bez vodorovné čáry STOP zastavujete tam, kam je vidět do křižovatky – ne nutně u sloupku značky." });
  add("P7", "Přednost protijedoucích vozidel", "ring", function () { return P.priorityArrows({ mine: C.red, other: C.black }); },
    "Přikazuje dát přednost v jízdě protijedoucím vozidlům v úseku, kde se vozidla nemohou bezpečně vyhnout (např. zúžený most). Vaše šipka je červená, přednost má černá.",
    { test: 1, see: ["P8", "A9"], o: RAW, tip: "Kruh s červeným okrajem = zákaz/příkaz pro vás: dáváte přednost. Přednost má směr označený černou šipkou." });
  add("P8", "Přednost před protijedoucími vozidly", "sq", function () { return P.priorityArrows({ mine: C.white, other: C.red, big: true }); },
    "Informuje, že máte přednost před protijedoucími vozidly. Řidič v protisměru smí do úseku vjet jen tehdy, když se může s vaším vozidlem bezpečně vyhnout.",
    { test: 1, see: ["P7"], o: RAW, tip: "Modrý čtverec = informace pro vás: máte přednost (vaše je bílá šipka). Opatrnost ale platí dál." });

  /* =========================== B – ZÁKAZOVÉ =========================== */
  var B = "ring";
  add("B1", "Zákaz vjezdu všech vozidel (v obou směrech)", B, null, "Zakazuje vjezd všem vozidlům v obou směrech.",
    { test: 1, see: ["B2", "B11"], tip: "Prázdný bílý kruh s červeným okrajem: nesmí sem žádné vozidlo – ani motorové, ani nemotorové." });
  add("B2", "Zákaz vjezdu všech vozidel", B, function () { return g(null, circ(50, 50, 38, C.red), rect(13, 41, 74, 18, 0, C.white)); },
    "Zakazuje vjezd všem vozidlům z tohoto směru – typicky na výjezdu z jednosměrné pozemní komunikace, kde je provoz veden opačným směrem.",
    { test: 1, see: ["B1", "IP4a"], o: RAW });
  add("B3", "Zákaz vjezdu všech motorových vozidel s výjimkou motocyklů bez postranního vozíku", B, R("car"),
    "Zakazuje vjezd všem motorovým vozidlům kromě motocyklů bez postranního vozíku. Vjet smějí nemotorová vozidla a motocykly bez vozíku.",
    { test: 1, see: ["B11"], tip: "Jen auto = motocykl bez vozíku smí. Auto nad motocyklem = zákaz pro VŠECHNA motorová vozidla (B 11)." });
  add("B4", "Zákaz vjezdu nákladních automobilů", B, function () { return SL.sym("truck", null, 1.02); },
    "Zakazuje vjezd nákladním automobilům. Je-li na značce hmotnost, platí jen pro nákladní automobily a jejich soupravy, jejichž největší povolená hmotnost – u soupravy součet největších povolených hmotností vozidel – převyšuje vyznačenou mez.",
    { test: 1, see: ["B13", "B12"], tip: "U soupravy se sčítá: nákladní auto 3 300 kg + přívěs 2 000 kg = 5 300 kg > 3,5 t, takže dovnitř nesmí." });
  add("B5", "Zákaz vjezdu autobusů", B, R("bus"), "Zakazuje vjezd autobusům.", { test: 1, tip: "Nejde o zastávku autobusu – červený kruh vždy něco zakazuje." });
  add("B6", "Zákaz vjezdu traktorů", B, F(P.tractor), "Zakazuje vjezd traktorům (a dalším zemědělským a lesnickým strojům).");
  add("B7", "Zákaz vjezdu motocyklů", B, R("moto"), "Zakazuje vjezd motocyklům (i s postranním vozíkem).", { test: 1, see: ["B3", "B11"] });
  add("B8", "Zákaz vjezdu jízdních kol", B, R("bike"), "Zakazuje vjezd cyklistům a jízdu na jízdním kole. Vedení jízdního kola je dovoleno.",
    { test: 1, see: ["A19", "C8a"], tip: "Kolo smíte vést – zakázaná je jen jízda na kole." });
  add("B9", "Zákaz vjezdu potahových vozidel", B, R("horse"), "Zakazuje vjezd potahovým vozidlům.", { test: 1, see: ["B31", "B10"] });
  add("B10", "Zákaz vjezdu ručních vozíků", B, R("handcart"), "Zakazuje vjezd ručních vozíků o okamžité šířce větší než 600 mm.",
    { test: 1, see: ["B9"], tip: "Zákaz se týká jen vozíků širších než 600 mm." });
  add("B11", "Zákaz vjezdu všech motorových vozidel", B, function () {
    return g(null, at("car", 50, 32, 29.5), rect(15, 46, 70, 8, 0, C.red), at("moto", 50, 68.3, 28.5));
  }, "Zakazuje vjezd všem motorovým vozidlům (včetně motocyklů). Nemotorová vozidla vjet smějí.",
    { test: 1, see: ["B3", "B1"], o: RAW, tip: "Auto i motocykl na značce = zákaz pro všechna motorová vozidla, ne jen pro osobní auta a motocykly." });
  add("B12", "Zákaz vjezdu vyznačených vozidel", B, function () {
    return g(null, line("M50 86V50M19.3 32.300L50 50L80.7 32.3", C.red, 5, { "stroke-linecap": "butt", "stroke-linejoin": "miter" }),
      at("truck", 49, 29, 30.5), at("moto", 32.5, 58, 24.5), at("bike", 67.3, 59.5, 25));
  }, "Zakazuje vjezd vozidlům těch druhů, které jsou vyznačeny na značce.", { test: 1, see: ["B4", "B7", "B8"], o: RAW });
  add("B13", "Zákaz vjezdu vozidel, jejichž okamžitá hmotnost přesahuje vyznačenou mez", B, function () { return g(null, T(44.5, 65, "6", 42, C.black), T(63, 65, "t", 31, C.black)); },
    "Zakazuje vjezd vozidel, jejichž okamžitá hmotnost přesahuje údaj na značce (u soupravy se počítá celá souprava).",
    { test: 1, see: ["B14", "B4"], o: RAW, tip: "Rozhoduje OKAMŽITÁ hmotnost (kolik vozidlo právě váží), ne největší povolená hmotnost z technického průkazu." });
  add("B14", "Zákaz vjezdu vozidel, jejichž okamžitá hmotnost připadající na nápravu přesahuje vyznačenou mez", B, F(P.axle, { t: "2t" }),
    "Zakazuje vjezd vozidel, jejichž okamžitá hmotnost připadající na nápravu přesahuje údaj na značce.", { test: 1, see: ["B13"] });
  add("B15", "Zákaz vjezdu vozidel, jejichž šířka přesahuje vyznačenou mez", B, F(P.width, { t: "2,5" }),
    "Zakazuje vjezd vozidel, jejichž okamžitá šířka včetně nákladu a zpětných zrcátek je větší než údaj na značce.",
    { test: 1, see: ["B16", "B17"], tip: "Počítá se i náklad a zpětná zrcátka – rozhoduje okamžitá šířka, ne údaj v technickém průkazu." });
  add("B16", "Zákaz vjezdu vozidel, jejichž výška přesahuje vyznačenou mez", B, F(P.height, { t: "3,5" }),
    "Zakazuje vjezd vozidel, jejichž okamžitá výška včetně nákladu je větší než údaj na značce.",
    { test: 1, see: ["B15"], tip: "Počítá se i náklad. Nejde o výstrahu před podjezdem – je to zákaz vjezdu." });
  add("B17", "Zákaz vjezdu vozidel nebo souprav vozidel, jejichž délka přesahuje vyznačenou mez", B, F(P.length, { t: "10 m" }),
    "Zakazuje vjezd vozidel nebo jízdních souprav, jejichž okamžitá délka včetně nákladu přesahuje údaj na značce. U soupravy se počítá celková délka.",
    { test: 1, see: ["B34"], tip: "Auto 5 m + přívěs 6 m = 11 m – na most „8 m“ nesmíte, i když žádné vozidlo samo delší není. Nezaměňte s B 34 (odstup)." });
  add("B18", "Zákaz vjezdu vozidel přepravujících nebezpečný náklad", B, F(P.dangerGoods),
    "Zakazuje vjezd vozidlům přepravujícím výbušniny, snadno hořlavý nebo jinak nebezpečný náklad, označeným podle zvláštních předpisů.",
    { test: 1, see: ["B19"], tip: "Vozidlo s oranžovou zádí = nebezpečný náklad (B 18). Oranžová cisterna nad modrými vlnami = náklad ohrožující vodu (B 19)." });
  add("B19", "Zákaz vjezdu vozidel přepravujících náklad, který může způsobit ohrožení životního prostředí", B, F(P.waterGoods),
    "Zakazuje vjezd vozidlům přepravujícím ropu, ropné materiály nebo jiné látky, které by mohly způsobit ohrožení životního prostředí, zejména znečištění vody.",
    { test: 1, see: ["B18"] });
  add("B20a", "Nejvyšší dovolená rychlost", B, num(50), "Zakazuje jet rychlostí vyšší než vyznačenou (v km/h). Platnost končí značkou B 20b, B 26, jinou B 20a, nebo na nejbližší křižovatce; vyústění polní či lesní cesty ji neukončuje.",
    { test: 1, see: ["C6a", "IP5", "B20b"], tip: "Červený kruh = nejvýše. Modrý kruh = nejméně (C 6a). Modrý čtverec = doporučená rychlost (IP 5). Přenosná značka na vozidle pohyblivého pracoviště platí do 100 m za posledním vozidlem." });
  add("B20b", "Konec nejvyšší dovolené rychlosti", "end", function () { return g(null, T(25.5, 70.7, "5", 58, C.grey), T(74.5, 70.7, "0", 58, C.grey)); },
    "Ukončuje platnost značky Nejvyšší dovolená rychlost s vyznačenou hodnotou.", { see: ["B20a", "B26", "C6b"], o: RAW });
  add("B21a", "Zákaz předjíždění", B, function () {
    return g(null, at("carRear", 34.8, 48.4, 24.5, C.red), at("carRear", 65, 48.4, 24.5), rect(19.5, 58, 61, 1, 0, C.black));
  }, "Zakazuje předjíždět vlevo motorové vozidlo, s výjimkou motocyklu bez postranního vozíku.",
    { test: 1, see: ["B22a", "B21b"], o: RAW, tip: "Motocykl bez vozíku předjet smíte; nemotorové vozidlo (cyklistu) také – zákaz se týká motorových vozidel." });
  add("B21b", "Konec zákazu předjíždění", "end", function () {
    return g(null, at("carRear", 27, 52, 26, C.grey), at("carRear", 73, 52, 26, C.grey), rect(12, 62.2, 76, 1.2, 0, C.grey));
  }, "Ukončuje platnost značky Zákaz předjíždění.", { see: ["B21a", "B26"], o: RAW });
  add("B22a", "Zákaz předjíždění pro nákladní automobily", B, function () {
    return g(null, SL.place(P.truckRear({ c: C.red }), 37, 43.6, 0.425), at("carRear", 64.7, 52.7, 24.5), rect(21.2, 61.6, 57, 2, 0, C.black));
  }, "Zakazuje řidiči nákladního automobilu o největší povolené hmotnosti převyšující 3 500 kg předjíždět vlevo motorové vozidlo.",
    { see: ["B21a", "B22b"], o: RAW, tip: "Zákaz se týká jen řidičů nákladních automobilů nad 3,5 t – osobní auto předjíždět smí." });
  add("B22b", "Konec zákazu předjíždění pro nákladní automobily", "end", function () {
    return g(null, SL.place(P.truckRear(GREY), 25, 45.6, 0.41), at("carRear", 72.5, 54.5, 25.5, C.grey), rect(12, 64.3, 75, 1.2, 0, C.grey));
  }, "Ukončuje platnost značky Zákaz předjíždění pro nákladní automobily.", { test: 1, see: ["B22a", "B26"], o: RAW });
  add("B23a", "Zákaz zvukových výstražných znamení", B, function () { return SL.place(P.horn(), 50, 51, 1.1); }, "Zakazuje užívání zvukových výstražných znamení (troubení), s výjimkou odvrácení hrozícího nebezpečí.",
    { test: 1, see: ["B23b"], o: { over: SL.strike }, tip: "Týká se jen ZVUKOVÝCH znamení – světelné výstražné znamení zakázané není." });
  add("B23b", "Konec zákazu zvukových výstražných znamení", "end", F(P.horn, GREY), "Ukončuje platnost značky Zákaz zvukových výstražných znamení.", { test: 1, see: ["B23a"] });
  add("B24a", "Zákaz odbočování vpravo", B, SL.noTurn(false),
    "Zakazuje odbočovat vpravo na nejbližší křižovatce, na účelovou komunikaci v místě jejího připojení nebo na místo ležící mimo pozemní komunikaci.",
    { test: 1, see: ["B24b", "C2b"], o: { over: SL.strike } });
  add("B24b", "Zákaz odbočování vlevo", B, SL.noTurn(true),
    "Zakazuje odbočovat vlevo na nejbližší křižovatce, na účelovou komunikaci v místě jejího připojení nebo na místo ležící mimo pozemní komunikaci.",
    { test: 1, see: ["B24a", "B25"], o: { over: SL.strike } });
  add("B25", "Zákaz otáčení", B, F(P.uturn), "Zakazuje otáčení vozidla.", { test: 1, see: ["B24b"], o: { over: SL.strike } });
  add("B26", "Konec všech zákazů", "end", null, "Ukončuje platnost všech zákazů, které jsou stanoveny pro jedoucí vozidla (např. nejvyšší dovolená rychlost, zákaz předjíždění).",
    { test: 1, see: ["B20b", "B21b"], tip: "Ukončuje jen zákazy pro JEDOUCÍ vozidla – na zákaz zastavení nebo stání nemá vliv." });
  add("B27", "Povinnost zastavit vozidlo", B, function () {
    return g(null, T(50, 45.2, "STOP", 21, C.black, { "max-width": 45 }), rect(17.5, 48.6, 65, 1.7, 0, C.black), T(50, 68.3, "KONTROLA", 19, C.black, { "max-width": 58, "font-weight": 800 }));
  }, "Zakazuje řidiči pokračovat v jízdě bez zastavení vozidla v prostoru u značky; důvod zastavení bývá uveden nápisem (např. KONTROLA).",
    { test: 1, see: ["P6"], o: RAW });
  add("B28", "Zákaz zastavení", "ringblue", function () { return line("M25 25L75 75M75 25L25 75", C.red, 8.4, { "stroke-linecap": "butt" }); },
    "Zakazuje zastavení i stání – kromě zastavení vyvolaného okolnostmi provozu (např. stojící kolona). Platí na té straně silnice, kde je umístěna, zpravidla do nejbližší křižovatky; úsek může upřesnit dodatková tabulka.",
    { test: 1, see: ["B29"], tip: "Křížek X = nesmíte ani zastavit (ani k vyložení nákladu či vystoupení). Jedna čára = zákaz stání (B 29)." });
  add("B29", "Zákaz stání", "ringblue", function () { return line("M25 25L75 75", C.red, 8.4, { "stroke-linecap": "butt" }); },
    "Zakazuje stání. Zastavit smíte jen na dobu nezbytně nutnou k neprodlenému nastoupení nebo vystoupení přepravovaných osob anebo k neprodlenému naložení nebo složení nákladu.",
    { test: 1, see: ["B28"], tip: "Jedna šikmá čára = zákaz stání: krátce zastavit pro vystoupení osob nebo vyložení nákladu smíte." });
  add("B30", "Zákaz vstupu chodců", B, R("man"), "Zakazuje chodcům vstoupit na pozemní komunikaci nacházející se za značkou.", { test: 1, see: ["C7a", "A12a"] });
  add("B30a", "Zákaz vjezdu osobních přepravníků", B, F(P.scooterPerson), "Zakazuje vjezd osobám na osobních přepravnících.", { see: ["A12c"] });
  add("B31", "Zákaz vjezdu pro jezdce na zvířeti", B, R("rider"), "Zakazuje jezdci na zvířeti vjet se zvířetem na pozemní komunikaci za značkou; zákaz platí i pro vedení nebo hnaní takového zvířete.",
    { test: 1, see: ["B9", "C11a"] });
  add("B32", "Jiný zákaz", B, function () { return g(null, T(50, 46.5, "Průjezd", 17, C.black), T(50, 65, "zakázán", 17, C.black)); },
    "Zákaz je vyjádřen nápisem na značce (např. „Průjezd zakázán“). S nápisem SMOG zakazuje jízdu (nikoli jen vjezd) určeným vozidlům v území, kde byla vyhlášena smogová situace.",
    { test: 1, see: ["B1"], o: RAW, tip: "„Průjezd zakázán“: vjet smíte jen s cílem uvnitř úseku (např. zaparkovat), ne si jím zkrátit cestu nebo objet kolonu." });
  add("B33", "Zákaz vjezdu motorových vozidel s přípojným vozidlem", B, R("trailer"), "Zakazuje vjezd motorovým vozidlům s přívěsem nebo návěsem.", { test: 1, see: ["B9", "B10"] });
  add("B34", "Nejmenší vzdálenost mezi vozidly", B, F(P.distance, { t: "50 m" }), "Zakazuje řidiči udržovat za vozidlem jedoucím před ním menší vzdálenost, než je vyznačena na značce.",
    { see: ["B17", "IP32"] });

  /* =========================== C – PŘÍKAZOVÉ =========================== */
  var Cb = "blue";
  add("C1", "Kruhový objezd", Cb, F(P.roundabout, W), "Přikazuje jet po kruhovém objezdu ve směru šipek. Zpravidla je doplněna značkou P 4 – vozidlům na kruhovém objezdu dáváte přednost.",
    { test: 1, see: ["A4", "IP1"], tip: "Sama C 1 přednost neupravuje; tu dává P 4 umístěná s ní. Zastavit na hranici objezdu nemusíte vždy – jen když musíte dát přednost." });
  add("C2a", "Přikázaný směr jízdy přímo", Cb, F(P.arrowUp), "Přikazuje jet na nejbližší křižovatce přímo.", { see: ["C2d", "C2e"] });
  add("C2b", "Přikázaný směr jízdy vpravo", Cb, R("aRight", C.white), "Přikazuje odbočit na nejbližší křižovatce vpravo.",
    { test: 1, see: ["C3a", "C4a", "A1a"], tip: "Modrý kruh s šipkou = příkaz. Neplést s výstrahou na zatáčku (A 1a) ani s jednosměrkou (IP 4)." });
  add("C2c", "Přikázaný směr jízdy vlevo", Cb, R("aRight", C.white, true), "Přikazuje odbočit na nejbližší křižovatce vlevo.", { see: ["C3b", "C4b"] });
  add("C2d", "Přikázaný směr jízdy přímo a vpravo", Cb, R("aStraightRight", C.white), "Přikazuje jet na nejbližší křižovatce přímo nebo vpravo.", { see: ["C2e"] });
  add("C2e", "Přikázaný směr jízdy přímo a vlevo", Cb, R("aStraightRight", C.white, true), "Přikazuje jet na nejbližší křižovatce přímo nebo vlevo.", { see: ["C2d"] });
  add("C2f", "Přikázaný směr jízdy vpravo a vlevo", Cb, R("aLeftRight", C.white), "Přikazuje odbočit na nejbližší křižovatce vpravo nebo vlevo – jet přímo nelze.", { test: 1, see: ["C2d"] });
  add("C3a", "Přikázaný směr jízdy zde vpravo", Cb, F(P.arrowHere), "Přikazuje jet vpravo již v místě značky (ne až na následující křižovatce).", { see: ["C2b", "C4a"] });
  add("C3b", "Přikázaný směr jízdy zde vlevo", Cb, M(P.arrowHere), "Přikazuje jet vlevo již v místě značky.", { see: ["C2c", "C4b"] });
  add("C4a", "Přikázaný směr objíždění vpravo", Cb, F(P.arrowDiag), "Přikazuje objíždět překážku (např. dělicí ostrůvek) zprava, ve směru šipky.",
    { see: ["C2b", "C3a"], tip: "Šikmá šipka dolů = objíždění překážky, ne odbočení." });
  add("C4b", "Přikázaný směr objíždění vlevo", Cb, M(P.arrowDiag), "Přikazuje objíždět překážku zleva, ve směru šipky.", { see: ["C4a"] });
  add("C4c", "Přikázaný směr objíždění vpravo a vlevo", Cb, F(P.arrowsBothDiag), "Dovoluje objet překážku zprava i zleva.", { see: ["C4a"] });
  add("C5a", "Sněhové řetězy", Cb, R("chains", C.white), "Přikazuje řidiči motorového vozidla o třech a více kolech pokračovat v jízdě až po nasazení sněhových řetězů na nejméně dvě hnací kola.",
    { test: 1, see: ["C15a", "C5b"], tip: "Je to příkaz, ne doporučení. Platí pro motorová vozidla o třech a více kolech, řetězy nejméně na dvou hnacích kolech." });
  add("C5b", "Sněhové řetězy – konec", "blueend", R("chains", C.white), "Ukončuje povinnost jet se sněhovými řetězy.", { see: ["C5a"] });
  add("C6a", "Nejnižší dovolená rychlost", Cb, num(30, C.white, 62), "Přikazuje jet nejméně vyznačenou rychlostí (v km/h), pokud to okolnosti provozu dovolují.",
    { test: 1, see: ["B20a", "IP5", "C6b"], o: RAW, tip: "Modrý kruh = NEJMÉNĚ 30 km/h. Rychlostí 25 km/h tu jet nesmíte (pokud vás k tomu nenutí provoz)." });
  add("C6b", "Konec nejnižší dovolené rychlosti", "blueend", function () { return g(null, T(21.8, 72, "3", 61, C.white), T(77.8, 72, "0", 61, C.white)); }, "Ukončuje úsek s nejnižší dovolenou rychlostí.", { test: 1, see: ["C6a", "B20b"], o: RAW });
  function stezka(pict) { return function () { return SL.place(pict, 50, 50, 1); }; }
  add("C7a", "Stezka pro chodce", Cb, R("pedChild", C.white), "Přikazuje chodcům užít v daném směru takto označené stezky; ostatním účastníkům provozu je její užívání zakázáno.", { see: ["B30", "C7b"] });
  add("C7b", "Konec stezky pro chodce", "blueend", R("pedChild", C.white), "Označuje konec stezky pro chodce.", { see: ["C7a"] });
  add("C8a", "Stezka pro cyklisty", Cb, function () { return SL.sym("bike", C.white, .92); }, "Přikazuje cyklistům užít v daném směru takto označené stezky; ostatním účastníkům provozu je její užívání zakázáno.",
    { see: ["B8", "A19", "C9a"] });
  add("C8b", "Konec stezky pro cyklisty", "blueend", function () { return SL.sym("bike", C.white, .92); }, "Označuje konec stezky pro cyklisty.", { see: ["C8a"] });
  function shared(split) {
    return function () {
      if (split) return g(null, rect(48, -9.8, 4, 119.6, 0, C.white), SL.place(P.pedChild(W), 20, 50, 0.6), SL.place(P.bike(W), 79, 54, 0.44));
      return g(null, SL.place(P.pedChild(W), 50, 21, 0.52), rect(-9.8, 50.5, 119.6, 4, 0, C.white), SL.place(P.bike(W), 50, 79, 0.62));
    };
  }
  add("C9a", "Stezka pro chodce a cyklisty společná", Cb, shared(false), "Přikazuje chodcům a cyklistům užít společné stezky; cyklista nesmí ohrozit chodce. Ostatním je užívání stezky zakázáno.", { see: ["C10a", "C8a"] });
  add("C9b", "Konec stezky pro chodce a cyklisty společné", "blueend", shared(false), "Označuje konec společné stezky pro chodce a cyklisty.", { see: ["C9a"] });
  add("C10a", "Stezka pro chodce a cyklisty dělená", Cb, shared(true), "Přikazuje chodcům a cyklistům užít stezky rozdělené na část pro chodce a část pro cyklisty; každý jede či jde ve své části.", { see: ["C9a"] });
  add("C10b", "Konec stezky pro chodce a cyklisty dělené", "blueend", shared(true), "Označuje konec dělené stezky pro chodce a cyklisty.", { see: ["C10a"] });
  add("C11a", "Stezka pro jezdce na zvířeti", Cb, function () { return SL.sym("rider", C.white, .84); }, "Přikazuje jezdcům na zvířeti užít takto označené stezky; ostatním je její užívání zakázáno.", { see: ["B31"] });
  add("C11b", "Konec stezky pro jezdce na zvířeti", "blueend", function () { return SL.sym("rider", C.white, .84); }, "Označuje konec stezky pro jezdce na zvířeti.", { see: ["C11a"] });
  add("C13a", "Rozsviť světla", Cb, R("lamp", C.white), "Přikazuje rozsvítit předepsaná světla.", { see: ["C13b"] });
  add("C13b", "Rozsviť světla – konec", "blueend", R("lamp", C.white), "Ukončuje příkaz Rozsviť světla.", { see: ["C13a"] });
  add("C14a", "Jiný příkaz", Cb, function () { return g(null, T(50, 46.5, "Vjezd", 18, C.white), T(50, 66, "vpravo", 18, C.white)); }, "Příkaz je vyjádřen nápisem na značce.", { o: RAW, see: ["B32"] });
  function winter() { return g(null, at("car", 50, 28.5, 48, C.white), at("snow", 50, 70, 43, C.white)); }
  add("C15a", "Zimní výbava", Cb, winter, "Přikazuje řidiči motorového vozidla kategorie M nebo N pokračovat v jízdě jen při splnění podmínek stanovených zákonem pro provoz v zimním období – bez ohledu na datum a aktuální nebo předpokládané povětrnostní podmínky.",
    { test: 1, see: ["A24", "C5a"], o: RAW, tip: "U vozidla do 3 500 kg to znamená zimní pneumatiky s hloubkou hlavních drážek nejméně 4 mm – a to i v létě, je-li značka umístěna." });
  add("C15b", "Zimní výbava – konec", "blueend", winter, "Ukončuje platnost značky Zimní výbava.", { o: RAW, see: ["C15a"] });

  /* =========================== IP – PROVOZNÍ =========================== */
  var SQ = "sq", PT = "portrait";
  function pLetter(y, fs) { return T(51, y, "P", fs || 60, C.white, { "font-weight": 800 }); }
  add("IP1", "Okruh", SQ, P.roundArrow, "Označuje dopravní okruh zřízený pro objíždění obce nebo její části. Přednost v jízdě neupravuje.",
    { test: 1, see: ["A4", "C1"], tip: "Patří mezi informativní značky – v otázce „která značka neupravuje přednost“ je to správná volba." });
  add("IP2", "Zpomalovací práh", SQ, function () { return g(null, SL.place(P.hump({ c: C.white }), 50, 42, 0.8)); }, "Označuje zpomalovací práh bezprostředně v místě, kde se nachází.",
    { see: ["A7b"], o: RAW });
  add("IP3", "Podchod nebo nadchod", SQ, function () {
    return g(null, at("man", 53, 47, 66, C.white), line("M22 87H39V83H52V79H64V75.2H76V71.6H89", C.white, 4.4, { "stroke-linecap": "butt", "stroke-linejoin": "miter" }));
  }, "Označuje podchod nebo nadchod pro chodce.", { o: RAW });
  add("IP4a", "Jednosměrný provoz", SQ, F(P.arrowUp, { w: 20 }), "Označuje pozemní komunikaci s jednosměrným provozem ve směru šipky. Couvat se v ní smí jen tehdy, je-li to nezbytné (např. při zajíždění do řady stojících vozidel nebo vyjíždění z ní).",
    { test: 1, see: ["IP4b", "B2", "C2a"], tip: "Modrý čtverec = informace o jednosměrce. S tabulkou „cyklista + šipky“ (E 12a) v ní mohou cyklisté jet v protisměru – nesmíte je ohrozit." });
  add("IP4b", "Jednosměrný provoz", "wide", function () { return SL.place(P.oneWayH(), 50, 33, 0.66); }, "Informuje o jednosměrném provozu na pozemní komunikaci, na kterou vjíždíte nebo odbočujete; šipka ukazuje dovolený směr jízdy.",
    { see: ["IP4a"] });
  add("IP5", "Doporučená rychlost", SQ, num(30, C.white), "Doporučuje rychlost jízdy v km/h. Nic nepřikazuje ani nezakazuje.",
    { test: 1, see: ["B20a", "C6a"], o: RAW, tip: "Modrý ČTVEREC = doporučení („měl by jet“). Modrý KRUH = povinná nejnižší rychlost. Červený kruh = nejvyšší." });
  add("IP6", "Přechod pro chodce", SQ, function () {
    return g(null, SL.path("M50 13L90 83H10Z", C.white, { stroke: C.white, "stroke-width": 1.5, "stroke-linejoin": "round" }), at("crossing", 50, 56.5, 46));
  }, "Označuje přechod pro chodce.", { see: ["A11", "IP7"], o: RAW });
  add("IP7", "Přejezd pro cyklisty", SQ, function () {
    return g(null, SL.path("M50 13L90 83H10Z", C.white, { stroke: C.white, "stroke-width": 1.5, "stroke-linejoin": "round" }), line("M31.5 54.5H70M26.5 78.5H76", C.black, 5.6, { "stroke-linecap": "butt", "stroke-dasharray": "5.6 5.2" }), SL.path("M37.5 50H63.5V60H37.5Z", C.white), at("cyclist", 50, 57, 36));
  }, "Označuje přejezd pro cyklisty.", { see: ["IP6", "A19"], o: RAW });
  add("IP10a", "Slepá pozemní komunikace", SQ, F(P.deadEnd), "Označuje pozemní komunikaci, která nemá průjezd (slepou).", {});
  add("IP11a", "Parkoviště", PT, function () { return pLetter(74, 68); }, "Označuje parkoviště – místo, kde je dovoleno stání vozidel.", { o: RAW, see: ["IP12"] });
  function parkSub(kind) {
    return function () {
      var parts = [pLetter(50, 50), rect(24, 58, 52, 33, 2, C.white)];
      if (kind === "b") parts.push(at("car", 50, 74.5, 26));
      if (kind === "c") parts.push(SL.place(P.carSide(), 50, 75, 0.46));
      if (kind === "e") parts.push(rect(27, 79.5, 46, 7, 0, C.black), SL.place(P.carSide(), 50, 70.5, 0.42));
      return g(null, parts);
    };
  }
  add("IP11b", "Parkoviště (kolmé nebo šikmé stání)", PT, parkSub("b"), "Označuje parkoviště s kolmým nebo šikmým stáním vozidel.", { o: RAW, see: ["IP11c"] });
  add("IP11c", "Parkoviště (podélné stání)", PT, parkSub("c"), "Označuje parkoviště s podélným stáním vozidel.", { o: RAW, see: ["IP11b", "IP11e"] });
  add("IP11e", "Parkoviště (stání na chodníku podélné)", PT, parkSub("e"), "Označuje parkoviště, kde vozidla stojí podélně na chodníku.", { test: 1, o: RAW, see: ["IP11c"] });
  add("IP12", "Vyhrazené parkoviště", PT, function () {
    return g(null, pLetter(45, 44), T(50, 62.5, "RÉSERVÉ", 13, C.white, { "max-width": 54 }), SL.place(P.wheelchair(), 50, 78.5, 0.27));
  }, "Označuje parkoviště vyhrazené pro určitá vozidla nebo osoby (např. pro vozidlo přepravující osobu těžce postiženou – smí jen vozidlo se speciálním označením). Doba vyhrazení bývá na dodatkové tabulce; mimo ni smí parkovat kdokoli.",
    { test: 1, see: ["IP11a", "E13"], o: RAW, tip: "Tabulka „PO–PÁ 8–20 h s platným parkovacím oprávněním“ – v sobotu tu smí parkovat kdokoli, a to bezplatně." });
  function parkCombo(pict) { // velké P, vpravo dole bílé pole se symbolem
    return function () { return g(null, pLetter(66, 70), rect(48.7, 61.8, 30, 29, 1, C.white), pict()); };
  }
  add("IP13b", "Parkoviště s parkovacím kotoučem", PT, parkCombo(function () { return SL.place(P.parkDisc({ c: C.blue, bg: C.white }), 63.7, 76.3, 0.32); }),
    "Označuje parkoviště, na kterém musí řidič ve vozidle viditelně umístit parkovací kotouč s nastaveným začátkem stání.", { test: 1, o: RAW, see: ["IP13c"] });
  add("IP13c", "Parkoviště s parkovacím automatem", PT, parkCombo(function () { return SL.place(P.parkMeter({ c: C.blue, bg: C.white }), 63.7, 76.3, 0.25); }),
    "Označuje parkoviště, kde se stání platí v parkovacím automatu.", { o: RAW, see: ["IP13b"] });
  function textPark(t) { return function () { return g(null, rect(23, 16, 54, 54, 2, C.white), T(50, 56.5, t, 38, C.black, { "max-width": 47, "font-weight": 800 })); }; }
  add("IP13d", "Parkoviště P + R", PT, textPark("P+R"), "Záchytné parkoviště, odkud řidič pokračuje v cestě prostředkem hromadné dopravy osob (Park and Ride).",
    { o: RAW, see: ["IP13e", "IP13f"] });
  add("IP13e", "Parkoviště K + R", PT, textPark("K+R"), "Parkoviště, na kterém lze zastavit za účelem vystoupení a nastoupení osob (Kiss and Ride).",
    { test: 1, o: RAW, see: ["IP13d", "IP13f"] });
  add("IP13f", "Parkoviště P + D", PT, textPark("P+D"), "Parkoviště pro vozidla, jejichž řidič odtud bezprostředně pokračuje v jízdě jako cestující v jiném vozidle v rámci spolujízdy (Park and Drive).",
    { test: 1, o: RAW, see: ["IP13d", "IP13e"], tip: "P+R = dál hromadnou dopravou, K+R = jen vystoupit/nastoupit, P+D = dál spolujízdou." });
  add("IP32", "Bezpečný odstup", "portrait", function () {
    return g(null, T(50, 20.5, "BEZPEČNÝ", 12.6, C.black, { "max-width": 55 }), T(50, 34.5, "ODSTUP", 12.6, C.black, { "max-width": 43 }), line("M32 47.500L24 87M68 47.500L76 87", C.black, 2.8, { "stroke-linecap": "butt" }),
      at("carRear", 50, 50, 13.5), at("carRear", 50, 81, 20.5), line("M40.5 61.500L50 57L59.5 61.500M38.5 71L50 66L61.5 71", C.black, 1.7, { "stroke-linecap": "butt" }),
      circ(42.9, 82.5, 1.8, C.red), circ(57.1, 82.5, 1.8, C.red));
  }, "Ve spojení s vodorovnou dopravní značkou Bezpečný odstup informuje o bezpečném odstupu mezi jedoucími vozidly.",
    { test: 1, see: ["B34"], o: { raw: true, color: C.white, border: C.black } });

  /* =========================== IJ – JINÉ =========================== */
  function ij(pict) {
    return function () { return g(null, rect(23, 16, 54, 54, 2, C.white), SL.place(pict(), 50, 43, 0.5)); };
  }
  add("IJ2", "Nemocnice", PT, function () { return g(null, rect(23, 16, 54, 54, 2, C.white), T(50, 58, "H", 42, C.blue, { "font-weight": 800 })); }, "Informuje o nemocnici.", { o: RAW });
  add("IJ3", "První pomoc", PT, ij(function () { return P.cross({ c: C.red }); }), "Informuje o stanici první pomoci.", { o: RAW });
  add("IJ7", "Čerpací stanice", PT, ij(function () { return P.fuel(); }), "Informuje o čerpací stanici pohonných hmot.", { o: RAW });
  add("IJ15", "Servisní místo pro sanitaci hygienických zařízení obytných vozidel", PT, function () {
    return g(null, rect(23, 16, 54, 54, 2, C.white), SL.place(P.camper(), 50, 36, 0.48), line("M27 52.500H41V61H59V52.500H73", C.black, 1.4, { "stroke-linecap": "butt", "stroke-linejoin": "miter" }), SL.path("M46 48.500H54L50 52Z", C.black), line("M43 55.500Q46.5 53.5 50 55.500T57 55.500M43 58.400Q46.5 56.4 50 58.400T57 58.4", C.black, 1.1));
  }, "Označuje servisní místo pro sanitaci hygienických zařízení obytných automobilů a obytných přívěsů.", { test: 1, o: RAW });

  /* =========================== IS – SMĚROVÉ =========================== */
  function arrowBoard(color, fg, txt, dist) {
    return function () {
      return g(null, SL.path("M4 18H78L96 33L78 48H4Z", color, { stroke: color === C.white ? C.rim : color, "stroke-width": 1.4, "stroke-linejoin": "round" }),
        SL.path("M7.5 21.5 L76.5 21.5 L91 33 L76.5 44.5 L7.5 44.5 Z", "none", { stroke: fg, "stroke-width": 1.6 }),
        T(12, 38.3, txt, 15, fg, { "text-anchor": "start", "max-width": 44 }), dist ? T(73, 38.3, dist, 15, fg) : null);
    };
  }
  add("IS3c", "Směrová tabule s cílem (vpravo)", "none", arrowBoard(C.blue, C.white, "Brno", "25"), "Informuje o směru a vzdálenosti (v km) k cíli. Modrá barva = silnice I. až III. třídy, zelená = dálnice.",
    { see: ["IS4c"], o: { vb: [100, 66], raw: true }, shape: "rect" });
  add("IS4c", "Směrová tabule s místním cílem (vpravo)", "none", arrowBoard(C.white, C.black, "Nádraží", ""), "Informuje o směru k místnímu cíli (např. nádraží, centrum) – bílá tabule s černým písmem.",
    { see: ["IS3c"], o: { vb: [100, 66], raw: true }, shape: "rect" });
  add("IS16a", "Číslo dálnice", "none", function () { return g(null, rect(14, 16, 72, 34, 5, C.red, { stroke: C.white, "stroke-width": 2 }), T(50, 41.6, "D1", 24, C.white)); },
    "Označuje číslo dálnice (bílé písmo na červeném podkladu).", { o: { vb: [100, 66], raw: true }, shape: "rect", see: ["IS16b"] });
  add("IS16b", "Číslo silnice", "none", function () { return g(null, rect(14, 16, 72, 34, 5, C.blue, { stroke: C.white, "stroke-width": 2 }), T(50, 41.6, "35", 24, C.white)); },
    "Označuje číslo silnice.", { o: { vb: [100, 66], raw: true }, shape: "rect", see: ["IS16a"] });
  add("IS21a", "Směrová tabulka pro cyklisty", "wide", function () {
    return g(null, T(50, 27.5, "6", 23, C.black), at("bike", 50, 44.5, 36));
  }, "Žlutá tabulka pro cyklisty informuje o čísle cyklistické trasy (a případně směru). Neoznačuje stezku ani pruh pro cyklisty.",
    { test: 1, see: ["C8a"], o: { raw: true, color: C.yellow, border: C.black } });

  /* =========================== IZ – ZÓNOVÉ =========================== */
  function zone(color, inner, end, border) {
    return function () {
      var parts = [inner()];
      if (end) parts.push(typeof end === "function" ? end() : endStripe());
      return g(null, parts);
    };
  }
  function motorway() {
    return g(null, SL.path("M37 12H48L47.3 38.500H31.200ZM52 12H63L68.8 38.500H52.700ZM30.2 47H47L45.8 87H23.200ZM53 47H69.800L76.8 87H54.200Z", C.white), // jízdní pásy a nadjezd
      SL.path("M12.5 40.500H87.500V44H84L82.5 50.500H79Q77.5 45.8 74 45.500H26Q22.5 45.8 21 50.500H17.500L16 44H12.500Z", C.white));
  }
  var ZW = { raw: true };
  add("IZ1a", "Dálnice", "sq", zone(C.green, motorway), "Označuje začátek dálnice; platí zvláštní pravidla pro provoz na dálnici (mimo jiné nejvyšší rychlost 130 km/h, vjezd jen pro motorová vozidla s konstrukční rychlostí nejméně 80 km/h).",
    { o: { raw: true, color: C.green }, see: ["IZ1b", "IZ2a"] });
  add("IZ1b", "Konec dálnice", "sq", zone(C.green, motorway, endStripeSq), "Označuje konec dálnice.", { o: { raw: true, color: C.green }, see: ["IZ1a"] });
  function smv() { return at("car", 50, 50, 68, C.white); }
  add("IZ2a", "Silnice pro motorová vozidla", "sq", zone(C.blue, smv), "Označuje začátek silnice pro motorová vozidla; platí pro ni obdobná pravidla jako pro dálnici. V obci se po ní smí jet nejvýše 80 km/h.",
    { test: 1, o: ZW, see: ["IZ2b", "IZ1a"], tip: "Bílé auto na modrém = silnice pro motorová vozidla. I v obci tu platí 80 km/h (mimo obec 110 km/h)." });
  add("IZ2b", "Konec silnice pro motorová vozidla", "sq", zone(C.blue, smv, endStripeSq), "Označuje konec silnice pro motorová vozidla.", { o: ZW, see: ["IZ2a"] });
  function town() { return T(50, 41.5, "Lhota", 24, C.black); }
  add("IZ4a", "Obec", "wide", zone(C.white, town), "Označuje začátek obce. Platí pravidla pro jízdu v obci – mimo jiné nejvyšší dovolená rychlost 50 km/h.",
    { test: 1, o: { raw: true, color: C.white, border: C.black }, see: ["IZ4b"], tip: "Rozhoduje tato značka s názvem obce, ne zástavba. Za ní 50 km/h (pokud jiná značka nestanoví jinak)." });
  add("IZ4b", "Konec obce", "wide", zone(C.white, town, true), "Označuje konec obce; dále platí pravidla pro jízdu mimo obec.", { o: { raw: true, color: C.white, border: C.black }, see: ["IZ4a"] });
  function living() { // chodec, auto, dům u ulice a dítě s míčem
    return g(null, at("man", 19.5, 36.5, 25, C.white), at("car", 43.5, 21.5, 18.5, C.white), R("childBall", C.white)(), circ(39.6, 48, 1.7, C.white),
      line("M56 25C56 32 58 36 65 36H91", C.white, 1.8, { "stroke-linecap": "butt" }), line("M66.5 22.5L77 14L87.5 22.500M69 21V32.500H85V21M75 32.500V26H79V32.500M75.5 19.500H78.500V22.500H75.500Z", C.white, 1.3, { "stroke-linecap": "butt", "stroke-linejoin": "miter" }));
  }
  add("IZ5a", "Obytná zóna", "wide", zone(C.blue, living), "Označuje obytnou zónu: nejvyšší dovolená rychlost 20 km/h, chodci smějí užívat celou šířku silnice (řidič je nesmí ohrozit), stát se smí jen na místech označených jako parkoviště.",
    { test: 1, o: ZW, see: ["IZ6a", "IZ10a", "IZ5b"], tip: "V obytné i pěší zóně: 20 km/h, stání jen na parkovišti (zastavit smíte i mimo), chodci mohou chodit po celé silnici." });
  add("IZ5b", "Konec obytné zóny", "wide", zone(C.blue, living, true), "Označuje konec obytné zóny.", { o: ZW, see: ["IZ5a"] });
  function walk(end) { // bílá tabule: modrý kruh Stezka pro chodce a komu je vjezd povolen
    return function () {
      return g(null, T(50, 19, "PĚŠÍ ZÓNA", 13, C.black, { "max-width": 59 }), circ(50, 42, 18, C.blue), at("pedChild", 49.4, 41.7, 27, C.white), rect(17, 65.5, 66, .9, 0, C.black),
        T(50, 76.5, "ZÁSOBOVÁNÍ", 8.4, C.black, { "max-width": 40 }), T(50, 88, "10–14 h", 8.4, C.black), end ? line("M21 92L79 8", C.red, 8, { "stroke-linecap": "butt" }) : null);
    };
  }
  add("IZ6a", "Pěší zóna", PT, walk(false), "Označuje pěší zónu: vjíždět smějí jen vozidla vyznačená ve spodní části značky; platí rychlost nejvýše 20 km/h, ohleduplnost k chodcům a stání jen na parkovištích.",
    { o: { raw: true, color: C.white, border: C.black }, see: ["IZ5a", "IZ10a"] });
  add("IZ6b", "Konec pěší zóny", PT, walk(true), "Označuje konec pěší zóny.", { o: { raw: true, color: C.white, border: C.black }, see: ["IZ6a"] });
  function limited() {
    return g(null, T(29.5, 39, "ZÓNA", 16.5, C.black, { "max-width": 36 }),
      circ(71, 33, 20.5, C.red), circ(71, 33, 15.4, C.blue), line("M59.7 21.700L82.3 44.3", C.red, 3.8, { "stroke-linecap": "butt" }));
  }
  add("IZ8a", "Zóna s dopravním omezením", "wide", zone(C.white, limited), "Označuje oblast (zpravidla část obce), ve které platí omezení vyznačené na značce (např. zákaz stání), pokud místní úprava uvnitř oblasti nestanoví jinak. Platí až ke značce konce zóny.",
    { test: 1, o: { raw: true, color: C.white, border: C.black }, see: ["IZ8b", "B29"], tip: "Zónová značka neplatí jen do nejbližší křižovatky – platí až ke značce, která zónu ukončuje." });
  add("IZ8b", "Konec zóny s dopravním omezením", "wide", zone(C.white, limited, true), "Označuje konec zóny s dopravním omezením.", { o: { raw: true, color: C.white, border: C.black }, see: ["IZ8a"] });
  function sharedZone(end) {
    return function () {
      return g(null, T(50, 26, "ZÓNA", 19, C.white, { "max-width": 46 }), at("car", 36.5, 41, 18, C.white), at("cyclist", 64, 45, 21, C.white),
        at("man", 34, 71, 32, C.white), circ(65, 77, 14.5, C.white), circ(65, 77, 13.6, end ? "#a9adb1" : C.red), circ(65, 77, 10.3, C.white), T(65, 82.2, "20", 14.5, end ? "#8d9195" : C.black));
    };
  }
  add("IZ10a", "Sdílená zóna", PT, sharedZone(false), "Označuje sdílenou zónu – oblast, kde se o prostor dělí motorová vozidla, cyklisté a chodci a platí v ní pravidla pro jízdu ve sdílené zóně; nejvyšší dovolená rychlost je vyznačena na značce.",
    { test: 1, o: ZW, see: ["IZ10b", "IZ5a"], tip: "Pravidla sdílené zóny platí jen mezi značkami IZ 10a a IZ 10b; za koncem zóny už ne." });
  add("IZ10b", "Konec sdílené zóny", PT, function () { return g(null, sharedZone(true)(), line("M21 92L79 8", C.red, 8, { "stroke-linecap": "butt" })); }, "Označuje konec sdílené zóny; dále už se pravidla pro sdílenou zónu nepoužijí.", { test: 1, o: ZW, see: ["IZ10a"] });
  add("IZ3a", "Tunel", "wide", zone(C.blue, function () {
    return g(null, rect(22, 9, 56, 48, 1.5, C.white), at("tunnel", 50, 33.5, 40));
  }), "Označuje vjezd do tunelu, kde vedle obecných pravidel platí zvláštní pravidla pro provoz v tunelu (např. při poruše nebo nehodě).",
    { o: ZW, see: ["A21"], tip: "A 21 (trojúhelník) na tunel teprve upozorňuje; IZ 3a označuje vjezd, od kterého platí pravidla pro tunel." });

  /* =========================== E – DODATKOVÉ TABULKY =========================== */
  var E = "plate";
  function et(t, fs) { return function () { return T(50, 25 + (fs || 16) * 0.36, t, fs || 16, C.black); }; }
  add("E1", "Počet", E, et("3×", 28), "Vyjadřuje skutečný počet (např. počet zatáček nebo přejezdů).");
  function junction(main, side) { // tvar křižovatky: main = tlustá dráha, side = tenké
    return function () { return g(null, side ? line(side, C.black, 2.4) : null, line(main, C.black, 5)); };
  }
  add("E2a", "Tvar křižovatky", E, junction("M50 44 L50 8 M30 25 L70 25"), "Vyznačuje skutečný tvar křižovatky.", { see: ["E2b"] });
  add("E2b", "Tvar křižovatky", E, junction("M50 44 L50 25 L28 12", "M50 25 L50 6 M50 25 L74 25"),
    "Vyznačuje tvar křižovatky i průběh hlavní pozemní komunikace (tlustá čára) a vedlejších (tenké). Používá se se značkami P 2, P 4 a P 6.",
    { see: ["P2", "E2c"], tip: "Tlustá čára = kudy vede hlavní silnice. Když se hlavní stáčí, kdo po ní jede, odbočuje – a musí to dát najevo směrovkou." });
  add("E2c", "Tvar křižovatky", E, junction("M24 30 L50 25 L50 6", "M50 44 L50 25 L76 25"), "Vyznačuje tvar křižovatky a průběh hlavní a vedlejších pozemních komunikací (varianta s jiným uspořádáním).", { see: ["E2b"] });
  add("E3a", "Vzdálenost", E, et("150 m", 25), "Udává vzdálenost k místu, od kterého platí značka, pod níž je tabulka umístěna (např. přechod za 150 m, zákaz vjezdu za 1500 m).",
    { test: 1, see: ["E4", "E8d"], tip: "Pod zákazovou značkou neříká „úsek je dlouhý…“, ale „zákaz začne za…“." });
  add("E4", "Délka úseku", E, function () {
    return g(null, line("M19 16V34", C.black, 3), SL.head(19, 8, 0, C.black, 9, 6), SL.head(19, 42, 180, C.black, 9, 6), T(58, 33, "800 m", 23, C.black));
  }, "Udává délku úseku, v němž platí značka, pod kterou je tabulka umístěna.", { see: ["E3a"] });
  add("E5", "Největší povolená hmotnost", E, et("7,5 t", 25), "Omezuje platnost značky jen na vozidla, jejichž největší povolená hmotnost převyšuje údaj na tabulce.", { see: ["B4", "B13"] });
  add("E6", "Za mokra", E, function () {
    return g(null, SL.path("M30 30 Q24 30 24 24 Q24 18 31 18 Q33 10 42 11 Q48 6 55 12 Q64 10 66 18 Q74 18 74 24 Q74 30 68 30 Z", C.black),
      line("M34 35 L31 42 M44 35 L41 42 M54 35 L51 42 M64 35 L61 42", C.black, 2.5));
  }, "Omezuje platnost značky jen na dobu, kdy je vozovka mokrá.");
  add("E7a", "Směrová šipka pro směr přímo", E, function () { return SL.arrow("M50 42V20", 50, 8, 0, C.black, 5, 13, 9); }, "Vyznačuje směr k místu, ke kterému se vztahuje značka (přímo).", { see: ["E7b"] });
  add("E7b", "Směrová šipka pro odbočení", E, function () { return SL.arrow("M18 25H70", 84, 25, 90, C.black, 5, 14, 9); },
    "Vyznačuje směr k místu, ke kterému se vztahuje značka, pod níž je tabulka umístěna.", { test: 1, see: ["E7a", "E8d"] });
  add("E8a", "Začátek úseku", "tall", function () { return g(null, SL.arrow("M19 86V28", 19, 11, 0, C.black, 5.5, 15, 9.5), rect(9, 84, 20, 5.5, 0, C.black)); },
    "Vyznačuje začátek úseku, v němž platí značka (např. zákaz zastavení).", { see: ["E8b", "E8c"] });
  add("E8b", "Průběh úseku", "tall", function () { return g(null, SL.arrow("M19 74V28", 19, 11, 0, C.black, 5.5, 15, 9.5), SL.head(19, 89, 180, C.black, 15, 9.5)); },
    "Vyznačuje, že se nacházíte uvnitř úseku, v němž značka platí.", { see: ["E8a", "E8c"] });
  add("E8c", "Konec úseku", "tall", function () { return g(null, SL.arrow("M19 14V72", 19, 89, 180, C.black, 5.5, 15, 9.5), rect(9, 10.5, 20, 5.5, 0, C.black)); },
    "Vyznačuje konec úseku, v němž platí značka.", { see: ["E8a", "E8b"] });
  add("E8d", "Úsek platnosti", E, function () { return g(null, SL.arrow("M87 31H26", 13, 31, 270, C.black, 5, 13, 8.5), T(56, 22, "10 m", 14, C.black)); },
    "Vyznačuje úsek platnosti značky, pod kterou je umístěna – šipka ukazuje směr a číslo délku úseku (např. zákaz zastavení 10 m doleva od značky).",
    { test: 1, see: ["E7b", "E3a"], tip: "Šipka + délka = úsek platnosti (E 8d). Šipka bez čísla = směr k místu (E 7b)." });
  add("E9", "Druh vozidla", E, function () { return at("truck", 50, 25, 42); }, "Omezuje platnost značky jen na vyznačený druh vozidla (nebo z ní tento druh vyjímá, je-li uvedeno „mimo“).", { see: ["B12"] });
  add("E12a", "Jízda cyklistů v protisměru", E, function () {
    return g(null, at("bike", 27, 25, 32), SL.arrow("M54 10V32", 54, 41, 180, C.black, 3.4, 9, 6), SL.arrow("M77 41V20", 77, 8.5, 0, C.black, 5.4, 13, 9));
  }, "Informuje, že v jednosměrné pozemní komunikaci jezdí cyklisté v protisměru. Řidič je nesmí ohrozit.",
    { test: 1, see: ["IP4a"], tip: "Cyklista v protisměru přednost automaticky nemá – ale řidič ho nesmí ohrozit." });
  add("E13", "Text nebo symbol", E, function () { return g(null, T(50, 22.6, "PO–PÁ", 16, C.black), T(50, 40, "8–20 h", 16, C.black)); },
    "Upřesňuje značku textem nebo symbolem – např. dobu platnosti, pro koho platí nebo výjimku.", { test: 1, see: ["IP12"] });
  add("E14", "Tranzit", E, et("TRANZIT", 23), "Omezuje platnost značky jen na nákladní automobily, jejichž jízda úsekem není nutná k nakládce, vykládce nebo obsluze (tranzitní doprava).");
})(typeof window !== "undefined" ? window : globalThis);
