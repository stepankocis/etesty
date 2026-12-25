/* learn/content/rules-b.js – vlastník: agent rules-b.
 * Druhá polovina okruhu „Znalost pravidel provozu“ (zákon 361/2000 Sb.):
 * znamení a osvětlení, dálnice, zóny, přednostní jízda a MHD, překážka a tunel, vlečení,
 * přeprava, dopravní nehoda, chodci, cyklisté, úprava provozu.
 * Vše ověřeno proti správným odpovědím v questions.json a proti znění zákona. */
(function () {
  "use strict";
  var L = window.Learn;
  if (!L) return;

  /* Obrázky (figure) – kreslí se až při vykreslení tématu, ne při načtení souboru. */

  // Zastávka bez nástupního ostrůvku: dvě tramvaje, auto čeká za druhou.
  function figTramStop(ctx) {
    var G = ctx.gfx, s = ctx.s;
    var svg = G.svg(520, 220, { label: "Zastávka tramvaje bez ostrůvku: řidič zastaví za druhou tramvají a čeká, až cestující nastoupí a vystoupí." });
    svg.appendChild(s("rect", { x: 0, y: 0, width: 520, height: 220, class: "g-grass" }));
    svg.appendChild(s("rect", { x: 0, y: 18, width: 520, height: 26, class: "g-walk" }));
    svg.appendChild(s("rect", { x: 0, y: 176, width: 520, height: 26, class: "g-walk" }));
    svg.appendChild(G.road({ x: 0, y: 44, w: 520, h: 132 }));
    [[34, 6, 12, 0], [150, 4, 10, 1], [292, 6, 12, 2], [450, 5, 11, 0], [70, 214, 11, 2], [312, 216, 12, 1], [505, 214, 11, 0]].forEach(function (t) { svg.appendChild(G.tree({ x: t[0], y: t[1], r: t[2], kind: t[3] })); });
    svg.appendChild(s("line", { x1: 0, y1: 110, x2: 520, y2: 110, class: "g-line", "stroke-dasharray": "16 12" }));
    var r = G.g({ class: "g-rails" });
    [136, 150].forEach(function (y) { r.appendChild(s("line", { x1: 0, y1: y, x2: 520, y2: y })); });
    svg.appendChild(r);
    // označník zastávky
    svg.appendChild(s("ellipse", { cx: 482, cy: 199, rx: 10, ry: 3, fill: "url(#g-soft)" }));
    svg.appendChild(s("rect", { x: 476.6, y: 180, width: 2.8, height: 19, fill: "url(#g-metal) #5d6470" }));
    svg.appendChild(s("rect", { x: 468, y: 170, width: 20, height: 13, rx: 2, fill: "#f4c400", stroke: "#1b2230", "stroke-width": 1 }));
    svg.appendChild(s("path", { d: "M473 173.4 h10 v6 h-10 z M473 176.6 h10 M475 181 v-1.4 M481 181 v-1.4", stroke: "#1b2230", "stroke-width": 1.1, fill: "none" }));
    svg.appendChild(G.tram({ x: 235, y: 143, angle: 90 }));
    svg.appendChild(G.tram({ x: 400, y: 143, angle: 90 }));
    svg.appendChild(G.car({ x: 108, y: 143, angle: 90, color: G.COLORS.me, cls: "g-braking" }));
    // cestující přecházejí mezi chodníkem a tramvají
    [[196, 172, 180, "#1f9aa8"], [216, 176, 180, "#e9b50f"], [262, 178, 0, "#7a4fc9"], [368, 172, 180, "#2f6fd4"], [414, 178, 0, "#c0392b"], [434, 184, 0, "#2f9d5b"]].forEach(function (p, i) {
      svg.appendChild(G.pedestrian({ x: p[0], y: p[1], angle: p[2], color: p[3], look: i, scale: 1.2 }));
    });
    svg.appendChild(s("line", { x1: 143, y1: 128, x2: 143, y2: 158, stroke: "#d43a2f", "stroke-width": 3, "stroke-linecap": "round" }));
    svg.appendChild(s("text", { x: 108, y: 104, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#ffffff", stroke: "rgba(0,0,0,.55)", "stroke-width": 2.4, "paint-order": "stroke", text: "STOP za 2. vozidlem" }));
    return svg;
  }

  // Výstražný trojúhelník za porouchaným vozidlem.
  function figTriangle(ctx) {
    var G = ctx.gfx, s = ctx.s;
    var svg = G.svg(560, 150, { label: "Porouchané vozidlo na okraji vozovky, zapnutá výstražná světla a výstražný trojúhelník nejméně 50 m za vozidlem, na dálnici nejméně 100 m." });
    svg.appendChild(s("rect", { x: 0, y: 0, width: 560, height: 150, class: "g-grass" }));
    svg.appendChild(G.road({ x: 0, y: 22, w: 560, h: 100, edge: "verge" }));
    [[30, 8, 11, 0], [300, 6, 12, 1], [384, 9, 9, 2], [530, 6, 12, 0], [28, 140, 10, 2], [190, 142, 9, 0], [524, 140, 11, 1]].forEach(function (t) { svg.appendChild(G.tree({ x: t[0], y: t[1], r: t[2], kind: t[3] })); });
    svg.appendChild(s("line", { x1: 0, y1: 72, x2: 560, y2: 72, class: "g-line", "stroke-dasharray": "18 14" }));
    svg.appendChild(s("line", { x1: 0, y1: 116, x2: 560, y2: 116, class: "g-line" }));
    // jízda vpravo: spodní pruh míří doprava
    svg.appendChild(G.car({ x: 470, y: 102, angle: 90, color: G.COLORS.grey, blink: "both" }));
    svg.appendChild(G.car({ x: 70, y: 96, angle: 90, color: G.COLORS.blue }));
    // trojúhelník
    svg.appendChild(G.sideVehicle("triangle", { x: 250, y: 114, scale: 42 }));
    // kóta
    [["#000", 4.6, .45], ["#fff", 1.8, 1]].forEach(function (q) { svg.appendChild(s("path", { d: "M262 131 H452 M262 126 v10 M452 126 v10", stroke: q[0], "stroke-width": q[1], opacity: q[2], fill: "none" })); });
    function note(x, y, size, t, a) { svg.appendChild(s("text", { x: x, y: y, "text-anchor": a || "middle", "font-size": size, "font-weight": 700, fill: "#fff", stroke: "rgba(0,0,0,.6)", "stroke-width": 2.6, "paint-order": "stroke", "stroke-linejoin": "round", text: t })); }
    note(357, 146, 12, "≥ 50 m · dálnice ≥ 100 m");
    note(120, 15, 11.5, "směr jízdy →", "start");
    return svg;
  }

  /* ======================================================================== */

  L.topic("rules.signals", {
    summary: "Kdy dávat znamení o změně směru, kdy smíte troubit nebo „bliknout“ dálkovými a jaká světla musí svítit ve dne, v noci, v mlze a v tunelu.",
    laws: ["§ 30 zákona 361/2000 Sb.", "§ 31", "§ 32", "§ 33", "§ 2 písm. ff) – snížená viditelnost"],
    blocks: [
      { t: "facts", items: [
        { k: "Vždy svítit", v: "za jízdy obrysová + potkávací světla, nebo jen světla pro denní svícení" },
        { k: "Tunel = tma", v: "v tunelu je vždy snížená viditelnost → obrysová + potkávací" },
        { k: "Zadní mlhové", v: "<b>musí</b> svítit za mlhy, sněžení nebo hustého deště" },
        { k: "Troubit", v: "jen k odvrácení nebezpečí; předjížděného upozornit jen mimo obec" }
      ] },

      { t: "h", text: "Znamení o změně směru jízdy (§ 30)" },
      { t: "p", html: "Znamení dáváte <b>vždy, když měníte směr jízdy nebo z něj vybočujete</b>, a také když to vyžaduje bezpečnost. Dává se <b>včas před</b> jízdním úkonem s ohledem na řidiče za vámi." },
      { t: "list", items: [
        "odbočování (i na místo mimo pozemní komunikaci),",
        "<b>objíždění</b> stojícího vozidla, překážky nebo chodce – i když se „vejdete“ a nepřejedete čáru,",
        "přejíždění z jednoho jízdního pruhu do druhého,",
        "předjíždění – při vybočení <b>i při zařazení zpět</b> před předjeté vozidlo,",
        "zajíždění k okraji nebo k chodníku (zastavení) a vyjíždění od okraje,",
        "<b>vyjíždění z kruhového objezdu</b> (vpravo). Při vjíždění na kruhový objezd a při jízdě po něm znamení nedáváte, pokud neměníte pruh."
      ] },
      { t: "table", head: ["Jak", "Pravidlo"], rowHeads: true, rows: [
        ["Směrová světla", "Základní způsob. Necháte je svítit jen do ukončení úkonu, tj. než vozidlo zaujme místo v novém pruhu."],
        ["Paže", "Jen když vozidlo směrovky nemá nebo jsou porouchané (např. starý motocykl). Upažení = na tu stranu, paže ohnutá v lokti nahoru = na opačnou stranu. <b>Dává se jen před započetím úkonu</b>, ne po celou dobu."],
        ["Jinak zřetelně", "Není-li znamení vidět (např. kvůli šířce nákladu nebo za snížené viditelnosti), dává se jiným zřetelným způsobem, například <b>způsobilou a náležitě poučenou osobou</b>."]
      ] },
      { t: "callout", kind: "trap", html: "Objíždíte zaparkovaná auta a „vejdete se“ mezi ně a čáru? Znamení dát <b>musíte</b> – vybočujete ze směru jízdy. Stejně tak při objíždění překážky a při zařazování zpět po předjetí." },

      { t: "h", text: "Výstražná znamení (§ 31)" },
      { t: "table", head: ["Znamení", "Kdy je smíte dát", "Pozor"], rowHeads: true, rows: [
        ["Zvukové (houkačka)", "k odvrácení hrozícího nebezpečí; <b>mimo obec</b> i k upozornění řidiče předjížděného vozidla", "v obci k upozornění předjížděného ne"],
        ["Světelné – krátké bliknutí dálkovými nebo přepínání potkávacích a dálkových", "místo zvukového: k odvrácení nebezpečí a k upozornění předjížděného řidiče – to <b>i v obci</b>", "ne kvůli silniční kontrole, ne na „popohánění“ pomalého řidiče"],
        ["Výstražné světelné zařízení (všechny směrovky)", "když hrozí nebezpečí, zejména když musíte <b>náhle snížit rychlost nebo zastavit</b> (např. na konci kolony); při nouzovém stání nejméně do umístění trojúhelníku", "ne proto, že vás někdo zdržuje, a ne při předjíždění kolony"]
      ] },
      { t: "p", html: "Každé výstražné znamení se užívá jen <b>po dobu nezbytně nutnou</b>." },

      { t: "h", text: "Osvětlení vozidla (§ 32 a 33)" },
      { t: "widget", name: "lights-chooser" },
      { t: "list", items: [
        "<b>Za jízdy vždy</b> (i ve dne): obrysová a potkávací světla, <b>nebo</b> světla pro denní svícení. Denní svícení smí svítit <b>jen za nesnížené viditelnosti</b> a bez obrysových světel. Svítit ve dne jen denním svícením tedy porušení zákona <b>není</b>.",
        "<b>Snížená viditelnost</b> je situace, kdy dostatečně zřetelně nerozeznáte vozidla, osoby, zvířata nebo předměty – typicky <b>od soumraku do svítání, za mlhy, sněžení, hustého deště a v tunelu</b>. Pak musí svítit obrysová a <b>potkávací nebo dálková</b> světla.",
        "<b>Dálková světla nesmíte</b> použít, je-li vozovka dostatečně a souvisle osvětlena, nebo pokud byste oslnili řidiče protijedoucího vozidla, řidiče vozidla jedoucího před vámi, jiného účastníka provozu, strojvedoucího, řidiče drážního vozidla nebo plavidla.",
        "Když stojíte <b>před železničním přejezdem</b>, nesmíte svítit ani potkávacími světly, pokud byste jimi oslnili řidiče v protisměru.",
        "<b>Přední mlhová</b> světla <b>smíte</b> a <b>zadní mlhové</b> světlo <b>musíte</b> použít – ale jen za mlhy, sněžení nebo hustého deště.",
        "Vozidlo, které za snížené viditelnosti <b>stojí mimo obec</b> nebo v obci tam, kde tvoří překážku, musí mít aspoň na straně ke středu silnice rozsvícena obrysová nebo parkovací světla. Na parkovišti to neplatí.",
        "Vozidlo nebo souprava s nadměrnými rozměry (i kvůli nákladu) musí mít za jízdy obrysová a potkávací světla. Činná plocha světel nesmí být zakrytá ani nadměrně znečištěná."
      ] },
      { t: "callout", kind: "trap", html: "„Za snížené viditelnosti stačí jen dálková“ nebo „jen tlumená“ – špatně. Vždy <b>obrysová + potkávací, nebo obrysová + dálková</b>. A světla pro denní svícení za snížené viditelnosti (ani v tunelu) nestačí." },
      { t: "callout", kind: "tip", html: "Kontrolky na palubní desce: <b>zelená</b> se šikmými paprsky = potkávací, <b>modrá</b> s vodorovnými paprsky = dálková, zelená se zvlněnou čarou = přední mlhová, <b>oranžová</b> = zadní mlhové světlo. Vidíte je i v kalkulačce osvětlení výše." },
      { t: "examples", codes: ["RP0606383", "RP0606095", "RP2306018"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.motorway", {
    summary: "Na dálnici a silnici pro motorová vozidla platí stejná zvláštní pravidla: jen rychlá motorová vozidla, zastavit jen na parkovišti, žádné otáčení ani couvání a při koloně hned vytvořit záchranářskou uličku.",
    laws: ["§ 35–38 zákona 361/2000 Sb.", "§ 41 odst. 8 (záchranářská ulička)", "§ 26 odst. 3", "§ 5 odst. 1 písm. l)"],
    blocks: [
      { t: "facts", items: [
        { k: "≥ 80 km/h", v: "konstrukční rychlost vozidla, aby smělo na dálnici (na rovině)" },
        { k: "130 / 110", v: "osobní auto a autobus: dálnice / silnice pro motorová vozidla mimo obec" },
        { k: "80 km/h", v: "dálnice nebo SMV procházející obcí; nákladní nad 3,5 t mimo obec" },
        { k: "≥ 100 m", v: "výstražný trojúhelník za vozidlem na dálnici" }
      ] },
      { t: "signs", codes: ["IZ1a", "IZ2a"] },
      { t: "p", html: "„Dálnice“ i „silnice pro motorová vozidla“ (SMV) jsou definovány jen <b>značkou</b> – ne počtem pruhů ani třídou silnice. <b>Ustanovení o provozu na dálnici platí i na silnici pro motorová vozidla.</b>" },

      { t: "h", text: "Kdo smí na dálnici a jak" },
      { t: "list", items: [
        "Jen motorová vozidla a soupravy s <b>konstrukční rychlostí nejméně 80 km/h</b> (v úseku přes obec i vozidla veřejné hromadné dopravy s nejméně 65 km/h). Chodci, cyklisté, mopedy, traktory pomalejší než 80 km/h ani přípojné vozidlo s nejvyšší povolenou rychlostí 75 km/h na dálnici nesmějí.",
        "Vjíždět a vyjíždět smíte <b>jen na místech k tomu určených</b> (připojovací a odbočovací pruhy).",
        "Pokud vozidlo <b>ve stoupání</b> nejede 80 km/h, nevadí – rozhoduje, zda tuto rychlost dosáhne <b>na rovině</b>.",
        "Nastane-li na vozidle nebo nákladu závada, kvůli které 80 km/h na rovině nedosáhnete, musíte dálnici <b>opustit na nejbližším výjezdu</b>.",
        "Nákladní auto nebo zvláštní vozidlo nad 3,5 t a souprava delší než 7 m nesmí předjíždět, pokud k tomu nemá dostatečnou rychlost a výrazně by tím omezilo ostatní.",
        "Na komunikaci se 3 a více pruhy v jednom směru smějí nákladní auta nad 3,5 t, soupravy delší než 7 m, zvláštní vozidla a pomalé motocykly jezdit jen ve <b>dvou pravých pruzích</b>."
      ] },
      { t: "h", text: "Co je na dálnici a SMV zakázáno" },
      { t: "list", items: [
        "<b>Zastavení a stání</b> jinde než na místech označených jako parkoviště – ani na krajnici, ani na středním dělicím pásu.",
        "<b>Otáčení, couvání a vjíždění na střední dělicí pás</b> – a to <b>i v místech, kde je pás přerušen</b>.",
        "<b>Vlečení</b> – smí se jen tehdy, je-li nutné vozidlo z dálnice odstranit, a to jen k <b>nejbližšímu výjezdu</b>."
      ] },
      { t: "callout", kind: "trap", html: "Chyták: „Na krajnici je zastavení dovoleno“ – ne. Na dálnici a SMV se zastavuje <b>jen na parkovišti</b>. Výjimkou je jen nouzové stání (porucha, nehoda, nevolnost)." },

      { t: "h", text: "Nouzové stání na dálnici" },
      { t: "list", ordered: true, items: [
        "Vozidlo odstavte na <b>krajnici</b> (zpevněnou krajnici, často zvanou nouzový pruh); jen když to nejde, na vozovce.",
        "Zapněte <b>výstražná světla</b> – nejméně do doby, než umístíte trojúhelník.",
        "Než vystoupíte na komunikaci, oblečte si <b>reflexní vestu</b> (povinnost řidiče, neplatí pro motocykl a moped).",
        "Vozidlo označte jako překážku: <b>trojúhelník na okraj vozovky nejméně 100 m za vozidlem</b>.",
        "Cestující vyveďte z vozidla do bezpečí za svodidla."
      ] },

      { t: "h", text: "Záchranářská ulička" },
      { t: "p", html: "Není-li dálnice nebo SMV s nejméně dvěma pruhy v jednom směru volně průjezdná kvůli koloně <b>stojících nebo pomalu jedoucích</b> vozidel, musí řidiči vytvořit mezi pruhy prostor pro vozidla s právem přednostní jízdy – <b>hned, jak kolona zpomaluje</b>, ne až když slyšíte sirénu." },
      { t: "widget", name: "rescue-lane" },
      { t: "list", items: [
        "<b>Dva pruhy:</b> levý pruh uhne doleva, pravý doprava – ulička vznikne mezi nimi.",
        "<b>Tři a více pruhů:</b> ulička vzniká mezi <b>nejlevějším pruhem a pruhem vedle něj</b>. Levý pruh uhne doleva, všechny ostatní doprava.",
        "Při tvoření uličky smíte vjet na <b>krajnici</b> nebo na <b>střední dělicí pás</b>.",
        "Do uličky smí jen vozidla s právem přednostní jízdy, vozidla správce komunikace a vozidla, která odstraňují následky nehody nebo překážku. Za sanitkou uličkou nejezděte."
      ] },
      { t: "callout", kind: "trap", html: "Špatné odpovědi typu „řadit se průběžně do pravého (levého) pruhu“, „snížit boční odstup“ nebo „uličku tvořit až po příjezdu záchranky“. Správně: <b>vytvořit prostor mezi pruhy, jakmile vozidla v koloně zpomalují</b>." },
      { t: "examples", codes: ["RP0606061", "RP0606417", "RP1401156"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.zones", {
    summary: "V obytné, pěší i sdílené zóně se jezdí nejvýše 20 km/h, chodci smějí po celé šířce a stát se smí jen na parkovišti. Hrát si na ulici smějí děti jen v obytné zóně.",
    laws: ["§ 39 zákona 361/2000 Sb.", "§ 39a (cyklistická zóna)", "§ 39b (sdílená zóna)", "§ 40", "§ 23"],
    blocks: [
      { t: "facts", items: [
        { k: "20 km/h", v: "obytná, pěší i sdílená zóna" },
        { k: "30 km/h", v: "cyklistická zóna (Zóna pro cyklisty)" },
        { k: "Stání", v: "jen na místech označených jako parkoviště" },
        { k: "Zastavit", v: "smíte i mimo parkoviště" }
      ] },
      { t: "widget", name: "zone-explorer" },
      { t: "table", head: ["", "Obytná zóna", "Pěší zóna", "Sdílená zóna"], rowHeads: true, rows: [
        ["Nejvyšší rychlost", "20 km/h", "20 km/h", "20 km/h"],
        ["Chodci", "smějí po celé šířce, ale <b>musí umožnit jízdu vozidlům</b>", "smějí po celé šířce, ale <b>musí umožnit jízdu vozidlům</b>", "smějí po celé šířce (i cyklisté); vozidlu s právem přednostní jízdy musí uvolnit prostor"],
        ["Hry dětí", "<b>ano</b>", "ne", "ne"],
        ["Vjezd", "volný", "jen vozidla vyznačená ve spodní části značky", "volný"],
        ["Stání", "jen na parkovišti", "jen na parkovišti", "motorová vozidla jen na parkovišti, kola na místech k tomu určených"],
        ["Řidič", "zvýšená ohleduplnost k chodcům, které <b>nesmí ohrozit</b>; v případě nutnosti zastavit", "totéž", "všichni dbají zvýšené ohleduplnosti; <b>tramvaj má vždy přednost</b>"],
        ["Výjezd ze zóny", "dát přednost všem na komunikaci, na kterou vjíždíte", "dát přednost všem", "zákon zvlášť neupravuje – řiďte se značkami"]
      ] },
      { t: "signs", codes: ["IZ5a", "IZ5b", "IZ6a", "IZ6b", "IZ10a", "IZ10b"] },
      { t: "p", html: "Zóna je oblast od značky začátku po značku konce – <b>ne</b> „každé sídliště“ nebo „každý chodník“. Mimo zónu (za značkou konce) zónová pravidla neplatí." },
      { t: "callout", kind: "trap", html: "Tři nejčastější chytáky: (1) V pěší zóně je limit také <b>20 km/h</b>, ne 10. (2) Řidič nesmí chodce <b>ohrozit</b> – zákon neříká „ani omezit“. (3) Mimo parkoviště nesmíte <b>stát</b>, ale <b>zastavit</b> (vystoupit, vyložit náklad) smíte." },
      { t: "callout", kind: "trap", html: "Hry dětí na pozemní komunikaci jsou dovoleny <b>jen v obytné zóně</b> – ne v pěší zóně a nikde jinde. I děti hrající si v obytné zóně ale musí vozidlům umožnit jízdu." },
      { t: "h", text: "Další zóny a výjimky" },
      { t: "list", items: [
        "<b>Cyklistická zóna</b>: cyklisté smějí po celé šířce vozovky, ostatní vozidla smějí vjet, jen jsou-li vyznačena na značce, rychlost nejvýše 30 km/h, stání jen na parkovišti; cyklisté musí motorovým vozidlům umožnit jízdu.",
        "Vozidlo s <b>parkovacím průkazem pro osoby se zdravotním postižením</b> smí v jednotlivých případech, je-li to naléhavě nutné, vjet i do pěší zóny.",
        "Při vjíždění z obytné, pěší nebo cyklistické zóny na jinou komunikaci dáváte přednost všem vozidlům, jezdcům a chodcům na ní."
      ] },
      { t: "examples", codes: ["RP0605521", "RP0605523", "RP0605534"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.special-vehicles", {
    summary: "Vozidlům s modrým majákem musíte umožnit bezpečný a plynulý průjezd. Za tramvají nebo autobusem v zastávce bez ostrůvku zastavíte, za autobusem s dětmi čekáte, až odjede.",
    laws: ["§ 41 zákona 361/2000 Sb.", "§ 42 (oranžový maják)", "§ 13", "§ 15", "§ 25 odst. 6", "§ 49", "§ 44 odst. 2"],
    blocks: [
      { t: "facts", items: [
        { k: "Modrý maják", v: "vozidlo s právem přednostní jízdy (případně i se sirénou)" },
        { k: "Oranžový", v: "pracovní vozidla – svítí, jen když hrozí ohrožení bezpečnosti" },
        { k: "Za druhým", v: "stojí-li v zastávce víc vozidel MHD, zastavíte za druhým" },
        { k: "Autobus s dětmi", v: "zastavit a jet až po jeho odjezdu ze zastávky" }
      ] },
      { t: "h", text: "Vozidla s právem přednostní jízdy" },
      { t: "p", html: "Jsou to vozidla, která při plnění zvláštních úkolů užívají <b>zvláštní výstražné světlo modré</b> (u policie, hasičů a záchranky i <b>modré a červené</b>) barvy, případně doplněné sirénou. Jejich řidič musí být starší 21 let a za jízdy nesmí jíst, pít a kouřit." },
      { t: "list", items: [
        "Musíte jim (i vozidlům, která doprovázejí) <b>umožnit bezpečný a plynulý průjezd</b>, a je-li to nutné, <b>zastavit na takovém místě, kde nepřekážíte</b> – ne „okamžitě zastavit“ kdekoli.",
        "Do skupiny tvořené vozidly s právem přednostní jízdy a doprovázenými vozidly se <b>nesmíte zařazovat</b> (ani opatrně, ani ve dne).",
        "Svítí-li modrý maják na <b>stojícím</b> vozidle, musíte podle okolností <b>snížit rychlost a popřípadě i zastavit</b> – ne vždy a ne na krajnici.",
        "Chodec nesmí vstoupit na přechod ani do vozovky, když přijíždějí; kdo už na vozovce je, musí neprodleně uvolnit prostor.",
        "Při čerpání pohonných hmot mají přednost – přitom zvláštní výstražná znamení nepoužívají.",
        "Neoprávněně používat nebo napodobovat majáky a sirénu je zakázáno."
      ] },
      { t: "callout", kind: "trap", html: "Oranžový maják (popelářské vozy, údržba silnic, odtahovky) smí řidič užít <b>jen tehdy, mohla-li by být jeho jízdou nebo pracovní činností ohrožena bezpečnost provozu</b> – ne „jen za snížené viditelnosti“ a ne jako výstraha při brzdění. Ostatní mu musí umožnit jízdu nebo práci, podle okolností snížit rychlost, popř. zastavit." },

      { t: "h", text: "Hromadná doprava a tramvaj" },
      { t: "p", html: "<b>Vozidlo hromadné dopravy osob</b> je autobus, trolejbus nebo tramvaj (ne taxi a ne „každé vozidlo s 8 místy“)." },
      { t: "figure", svg: figTramStop, caption: "Zastávka v obci bez nástupního ostrůvku: zastavte za vozidlem MHD, a stojí-li jich tam víc, za druhým z nich. Jet smíte, až neohrozíte nastupující a vystupující." },
      { t: "list", items: [
        "Zastaví-li vozidlo MHD <b>v obci v zastávce bez nástupního ostrůvku</b> (nebo bez nástupiště na zvýšeném tramvajovém pásu), musíte zastavit za ním; je-li v zastávce víc vozidel, <b>za druhým z nich</b>. Pokračovat smíte, až <b>neohrozíte cestující</b> (nemusíte čekat na odjezd).",
        "To neplatí, zastaví-li autobus nebo trolejbus <b>u okraje vozovky</b> – ten objedete sníženou rychlostí a počítáte s chodci, kteří mohou vyjít zpoza autobusu.",
        "Za <b>autobusem označeným jako „autobus přepravující děti“</b>, který zastavil v označené zastávce, musíte zastavit a jet <b>až po jeho odjezdu</b>. Protijedoucí přizpůsobí jízdu možnému vběhnutí dětí.",
        "V obci musíte autobusu nebo trolejbusu <b>umožnit vyjetí ze zastávky</b> – snížit rychlost, popř. zastavit.",
        "Vystupují-li cestující mimo zastávku do vozovky, smí ostatní vozidla zastavovat <b>dopravce</b> (u taxi jeho řidič) – ne cestující.",
        "Podél tramvaje se jezdí <b>vpravo</b>; vlevo jen tam, kde to povoluje značka „Objíždění tramvaje“. Kdo nemůže nebo nechce projet vpravo, jede za tramvají v takové vzdálenosti, aby ostatní mohli projet.",
        "Na tramvajový pás v úrovni vozovky smíte podélně vjet jen při objíždění, předjíždění, odbočování, otáčení, vjíždění na komunikaci nebo ze zvláštních důvodů. <b>Oddělený</b> pás se přejíždí jen příčně na místě k tomu přizpůsobeném. Tramvaj přitom <b>nesmíte omezit</b>.",
        "Chodec musí dát tramvaji přednost; řidič tramvaje nemá povinnost zastavit před přechodem pro chodce."
      ] },
      { t: "callout", kind: "trap", html: "U autobusu s dětmi neplatí „objet se zvýšenou opatrností“ ani „objet, když dopravce dá znamení“. Správně: <b>zastavit a počkat na odjezd</b>." },
      { t: "examples", codes: ["RP0604257", "RP0604291", "RP0606170"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.obstacle", {
    summary: "Kdo překážku způsobil, musí ji hned odstranit, a když to nejde, označit a ohlásit policii. Nepojízdné auto označíte trojúhelníkem 50 m (na dálnici 100 m) za vozidlem. V tunelu vypnete motor i topení a oznámíte zastavení.",
    laws: ["§ 45 zákona 361/2000 Sb.", "§ 46 (tunel)", "§ 26 odst. 3", "§ 33 odst. 2", "§ 2 písm. ee)"],
    blocks: [
      { t: "facts", items: [
        { k: "≥ 50 m", v: "trojúhelník za vozidlem mimo obec; v obci může být i blíž" },
        { k: "≥ 100 m", v: "trojúhelník za vozidlem na dálnici" },
        { k: "Okraj vozovky", v: "kam trojúhelník patří – ne na střed, ne na střechu" },
        { k: "Tunel", v: "vypnout motor i nezávislé topení, oznámit, nekouřit" }
      ] },
      { t: "p", html: "<b>Překážka provozu</b> je vše, co by mohlo ohrozit bezpečnost nebo plynulost provozu – náklad, materiál, předměty, vozidlo ponechané na silnici nebo závada ve sjízdnosti." },
      { t: "list", items: [
        "Kdo překážku způsobil, musí ji <b>neprodleně odstranit</b>. Neudělá-li to, odstraní ji <b>vlastník pozemní komunikace na jeho náklady</b>.",
        "Nelze-li ji odstranit hned, musí ji původce <b>označit a ohlásit policii</b>.",
        "Označit se musí vždy tak, aby ji ostatní <b>včas a z dostatečné vzdálenosti zpozorovali</b> (červený praporek, zábrana, směrovací deska, vozidlo s majákem); za snížené viditelnosti doplnit žlutým výstražným světlem. Neplatí to jen pro dálnice nebo nepřehledná místa.",
        "Je-li překážkou vozidlo, o jeho odstranění rozhoduje <b>policista nebo strážník obecní policie</b>; odstraní se <b>na náklady provozovatele</b>."
      ] },
      { t: "h", text: "Nouzové stání a výstražný trojúhelník" },
      { t: "figure", svg: figTriangle, caption: "Výstražná světla zapnout hned, trojúhelník postavit na okraj vozovky tak, aby byl včas a zřetelně vidět." },
      { t: "list", items: [
        "Trojúhelník musíte použít po dobu <b>nouzového stání</b> (závada vozidla nebo nákladu, nehoda, náhlá nevolnost), pokud vozidlo tvoří překážku.",
        "Umístíte ho <b>na okraj vozovky</b> nejméně <b>50 m</b> za vozidlem, <b>na dálnici nejméně 100 m</b>. V obci může být vzdálenost kratší, vyžadují-li to okolnosti.",
        "Má-li vozidlo výstražné světelné zařízení, musí svítit <b>nejméně do doby, než trojúhelník umístíte</b>.",
        "Pohybujete-li se při nouzovém stání mimo vozidlo na komunikaci, musíte mít <b>reflexní vestu</b>.",
        "Stojící vozidlo za snížené viditelnosti mimo obec musí mít rozsvícena obrysová nebo parkovací světla aspoň na straně ke středu silnice."
      ] },

      { t: "h", text: "Porucha nebo nehoda v tunelu" },
      { t: "signs", codes: ["A21", "IZ3a"] },
      { t: "list", ordered: true, items: [
        "<b>Vypnout motor</b>, a topí-li se nezávislým topením, <b>vypnout i topení</b>.",
        "Učinit vhodná opatření, aby nebyla ohrožena bezpečnost; podle okolností <b>smíte zastavovat jiná vozidla</b>.",
        "<b>Oznámit</b> zastavení nebo stání vozidla <b>policii nebo osobě, která dohlíží na provoz tunelu</b> (tlačítko SOS v kabině).",
        "Řidič ani cestující <b>nesmějí kouřit ani zacházet s otevřeným ohněm</b> – vůbec, ani „při opravě“.",
        "<b>Přepravované osoby</b> musí vozidlo opustit a soustředit se na místech k tomu určených, popř. opustit tunel."
      ] },
      { t: "callout", kind: "trap", html: "Zákon řidiči v tunelu <b>neukládá</b> povinnost neprodleně opustit tunel, opravit závadu nebo auto odtlačit. Má vypnout motor a topení, zajistit bezpečnost, oznámit zastavení – a smí zastavovat jiná vozidla. Vozidlo se jako překážka označuje i v tunelu." },
      { t: "examples", codes: ["RP0606146", "RP0605289", "RP0606145"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.towing", {
    summary: "Při vlečení se jede nejvýše 60 km/h. Na laně jen vozidlo s funkčním řízením i brzdami (mezera 2,5–6 m), na tyči stačí funkční řízení (mezera 1–6 m).",
    laws: ["§ 34 zákona 361/2000 Sb.", "§ 36 odst. 3 (dálnice)"],
    blocks: [
      { t: "facts", items: [
        { k: "60 km/h", v: "nejvyšší rychlost při vlečení" },
        { k: "1–6 m", v: "mezera mezi vozidly na tyči" },
        { k: "2,5–6 m", v: "mezera mezi vozidly na laně" },
        { k: "30 × 30 cm", v: "červený praporek nebo štítek na laně" }
      ] },
      { t: "widget", name: "towing-check" },
      { t: "table", head: ["", "Lano", "Tyč"], rowHeads: true, rows: [
        ["Vlečené vozidlo musí mít", "bez závad <b>řízení i účinné brzdy</b>", "bez závad <b>řízení</b>; bez účinných brzd jen tehdy, není-li jeho okamžitá hmotnost vyšší než hmotnost vlečného vozidla"],
        ["Vzdálenost vozidel", "nejméně <b>2,5 m</b>, nejvýše 6 m", "nejméně <b>1 m</b>, nejvýše 6 m"],
        ["Označení spojnice", "červený praporek nebo štítek nejméně 300 × 300 mm", "příčné červené a bílé pruhy široké 75 mm"]
      ] },
      { t: "list", items: [
        "Vléci se smí <b>jen jedno</b> motorové vozidlo; motorové vozidlo s přívěsem vléci nelze (s návěsem ano). Za soupravou s přívěsem se jiné vozidlo vléci nesmí.",
        "<b>Motocykl bez postranního vozíku a moped</b> se nesmí vléci ani užít jako vlečné vozidlo. Motocykl s postranním vozíkem smí obojí.",
        "Autobus a vozidlo vlečené zvláštním zařízením (zvedací odtah) se vlečou <b>bez cestujících</b>.",
        "Řidiči se musí <b>předem dohodnout</b>, jak se budou za jízdy dorozumívat.",
        "Vlečné vozidlo: rozsvícená <b>obrysová a potkávací světla</b>. Vlečené vozidlo: zezadu viditelně označené <b>výstražným trojúhelníkem</b> (např. za zadním sklem).",
        "Za snížené viditelnosti svítí vlečené vozidlo obrysovými nebo potkávacími světly; při jejich poruše bílým světlem vpředu a červeným vzadu na straně ke středu vozovky.",
        "Na dálnici a SMV se smí vléci jen k odstranění vozidla, a to <b>k nejbližšímu výjezdu</b>."
      ] },
      { t: "callout", kind: "trap", html: "Číselné chytáky: „1 m až 5 m“, „1,5 m až 5 m“, „70 km/h“ nebo „90 km/h“ jsou špatně. Správně <b>tyč 1–6 m, lano 2,5–6 m, nejvýše 60 km/h</b>. Vozidlo s vadnými brzdami se vléci smí – ale jen na tyči a nesmí být těžší než vlečné." },
      { t: "examples", codes: ["RP0605497", "RP2303014", "RP0606279"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.transport", {
    summary: "Osob starších 12 let nesmí být víc než povolených míst, děti do 150 cm a 36 kg patří do autosedačky. Náklad přečnívající vpředu nebo vzadu o víc než 1 m (z boku o víc než 40 cm) se označuje praporkem, v noci světlem a odrazkou.",
    laws: ["§ 48 zákona 361/2000 Sb.", "§ 51", "§ 52", "§ 6 odst. 1", "§ 7", "§ 9"],
    blocks: [
      { t: "facts", items: [
        { k: "> 1 m", v: "přesah nákladu vpředu nebo vzadu, který se musí označit" },
        { k: "> 40 cm", v: "přesah z boku za vnější okraj obrysových světel" },
        { k: "12 let", v: "osoby starší se počítají do počtu povolených míst; mladší nesmí na motocykl" },
        { k: "15 let", v: "mladší osoby se nesmějí vozit ve zvláštním vozidle (traktor)" }
      ] },

      { t: "h", text: "Přeprava osob" },
      { t: "list", items: [
        "Počet přepravovaných osob <b>starších 12 let</b> nesmí překročit počet povolených míst (platí i pro kabinu nákladního auta).",
        "Ve <b>zvláštním motorovém vozidle</b> (např. traktoru) se nesmějí vozit osoby <b>mladší 15 let</b>.",
        "V ložném prostoru nákladního automobilu je přeprava osob zakázána (výjimky má jen např. hasičský sbor, armáda, policie).",
        "Na druhém sedadle <b>motocyklu</b> nesmí jet osoba <b>mladší 12 let</b>. Spolujezdec musí mít přilbu, nohama se dotýká <b>stupaček</b>, nesmí kouřit a nesmí sedět bokem. I na něj se vztahuje zákon o silničním provozu.",
        "Přepravovaná osoba je připoutaná, <b>neohrožuje bezpečnost a neomezuje řidiče</b> v ovládání vozidla, dbá jeho pokynů a nevyhazuje předměty."
      ] },
      { t: "h", text: "Děti v autě" },
      { t: "list", items: [
        "Dítě, které váží nejvýše <b>36 kg</b> a měří nejvýše <b>150 cm</b>, se vozí jen v dětské autosedačce odpovídající jeho hmotnosti a rozměrům. Věk nerozhoduje.",
        "Autosedačka smí být i na předním sedadle. Sedačka <b>čelem proti směru jízdy</b> ale nesmí být na sedadle s airbagem, který nebyl vypnut.",
        "Za umístění a upevnění autosedačky podle návodu výrobce odpovídá <b>vždy řidič</b>.",
        "Ve vozidle bez bezpečnostních pásů se nesmí vozit dítě mladší 3 let a na sedadle vedle řidiče dítě menší než 150 cm.",
        "Výjimka: jsou-li vzadu už dvě autosedačky a na třetí není místo, smí třetí dítě starší 3 let (menší než 150 cm) jet vzadu jen připoutané pásem."
      ] },

      { t: "h", text: "Přeprava nákladu" },
      { t: "widget", name: "load-overhang" },
      { t: "table", head: ["Přesah", "Za dne", "Za snížené viditelnosti"], rowHeads: true, rows: [
        ["Vpředu nebo vzadu do 1 m, z boku do 40 cm", "bez zvláštního označení", "bez zvláštního označení"],
        ["Vpředu nebo vzadu <b>více než 1 m</b>", "červený praporek nejméně <b>30 × 30 cm</b>", "vzadu <b>červené světlo + červená odrazka</b>, vpředu <b>bílé neoslňující světlo + bílá odrazka</b>"],
        ["Z boku <b>více než 40 cm</b> za vnější okraj obrysových světel", "červený praporek nejméně 30 × 30 cm (u zemědělských produktů nemusí)", "stejně jako vlevo: světla a odrazky"]
      ] },
      { t: "p", html: "Odrazky <b>nesmějí být trojúhelníkové</b> a smějí být nejvýše 1,5 m nad vozovkou. Předměty, které lze snadno přehlédnout (<b>jednotlivé tyče nebo roury</b>), nesmějí z boku vyčnívat vůbec." },
      { t: "list", items: [
        "Věci ve vozidle nesmějí omezovat ani ohrožovat řidiče či cestující a bránit výhledu.",
        "Náklad musí být umístěn a upevněn tak, aby byla zajištěna <b>stabilita a ovladatelnost</b> vozidla a aby neohrožoval provoz.",
        "<b>Nesmí se překročit</b> maximální přípustná hmotnost vozidla ani hmotnost na nápravu (žádná „tolerance 10 %“).",
        "Náklad ani plachta, řetězy či lana nesmějí zakrývat světla, odrazky, registrační značku, rozpoznávací značku státu ani vyznačení nejvyšší povolené rychlosti.",
        "<b>Sypké substráty</b> (písek) se zajistí proti odlétávání, např. plachtou.",
        "Nakládat a skládat na pozemní komunikaci smíte, <b>jen nelze-li to provést mimo ni</b>, a to co nejrychleji a bez ohrožení bezpečnosti.",
        "Při přepravě <b>živých zvířat</b> nesmí být ohrožena bezpečnost řidiče, cestujících, zvířat ani provozu. Zvíře v autě zabezpečte tak, aby neohrozilo řidiče a cestující. Zvláštní označení vozidla ani oranžový maják se nevyžaduje."
      ] },
      { t: "callout", kind: "trap", html: "U nočního označení je chyták ve tvaru odrazky: správně <b>jiná než trojúhelníková</b> odrazka (trojúhelníková odrazka patří jen na přípojná vozidla). Praporek je pro den, v noci světlo + odrazka." },
      { t: "examples", codes: ["RP0605268", "RP0605281", "RP0606253"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.accident", {
    summary: "Po nehodě vždy zastavit, zajistit místo a pomoci zraněným. Policii voláte při zranění, škodě nad 200 000 Kč na některém z vozidel, škodě na majetku třetí osoby, na silnici, zařízení nebo životním prostředí. Jinak sepíšete společný záznam.",
    laws: ["§ 47 zákona 361/2000 Sb.", "§ 79 odst. 1 písm. f)"],
    blocks: [
      { t: "facts", items: [
        { k: "200 000 Kč", v: "zřejmá škoda na některém z vozidel (vč. věcí v něm), od které se volá policie" },
        { k: "155 / 112", v: "záchranná služba / jednotné evropské číslo tísňového volání" },
        { k: "158", v: "Policie ČR" },
        { k: "Vždy", v: "zastavit – i při malém ťuknutí" }
      ] },
      { t: "p", html: "<b>Dopravní nehoda</b> je událost na pozemní komunikaci (havárie, srážka), při které dojde k usmrcení nebo zranění osoby nebo ke škodě na majetku <b>v přímé souvislosti s provozem vozidla v pohybu</b>." },
      { t: "widget", name: "accident-steps" },
      { t: "h", text: "Povinnosti řidiče, který měl účast na nehodě" },
      { t: "list", items: [
        "<b>Neprodleně zastavit</b> – vždy, bez ohledu na škodu.",
        "<b>Nepožít alkohol ani jinou návykovou látku</b> po nehodě, dokud by to bylo na újmu zjištění, zda jste pili před jízdou – a vždy až do příjezdu policisty, je-li nehodu nutné ohlásit.",
        "Učinit opatření, aby nevznikla další škoda osobám nebo věcem.",
        "Spolupracovat při zjišťování skutkového stavu."
      ] },
      { t: "h", text: "Povinnosti všech účastníků" },
      { t: "list", items: [
        "Zajistit bezpečnost v místě nehody a <b>označit místo</b> (výstražná světla, trojúhelník); vyžadují-li to okolnosti, <b>smějí zastavovat jiná vozidla</b>.",
        "Došlo-li ke zranění: poskytnout <b>první pomoc</b> podle svých schopností a přivolat záchrannou službu.",
        "<b>Umožnit obnovení provozu</b>, zejména vozidel hromadné dopravy osob.",
        "Prokázat si na požádání <b>totožnost</b> a sdělit <b>údaje o vozidle</b> (ne předkládat doklad o pojištění nebo osvědčení o vozidle).",
        "Nemusí-li se nehoda hlásit policii: sepsat a podepsat <b>společný záznam o dopravní nehodě</b> (místo, datum, čas, příčina, průběh, následky, údaje o účastnících a vozidlech, nákres nebo fotky). Lze ho vyplnit i elektronicky v aplikaci České kanceláře pojistitelů."
      ] },
      { t: "table", head: ["Policii musíte ohlásit, když…", "Poznámka"], rowHeads: true, rows: [
        ["došlo k <b>usmrcení nebo zranění</b> osoby", "volejte 155 / 112 i policii"],
        ["škoda zřejmě převyšuje <b>200 000 Kč</b> na kterémkoli ze zúčastněných vozidel (včetně přepravovaných věcí)", "ne 50 000 ani 100 000 Kč"],
        ["vznikla škoda na <b>majetku třetí osoby</b> (plot, dům, zaparkované vozidlo cizí osoby…)", "<b>bez ohledu na výši</b>; neplatí pro vozidla řidičů účastnících se nehody"],
        ["byla poškozena <b>pozemní komunikace</b> nebo její součást (svodidla, značka), <b>obecně prospěšné zařízení</b> nebo <b>životní prostředí</b> (únik oleje)", "neprodleně, bez ohledu na výši škody"],
        ["účastníci <b>nemohou sami bez nepřiměřeného úsilí obnovit plynulost provozu</b>", "např. nepojízdná auta blokují silnici"]
      ] },
      { t: "p", html: "Hlásí-li se nehoda policii, účastníci <b>nesmějí měnit situaci</b> (zejména přemisťovat vozidla), musí <b>zůstat na místě</b> do příchodu policisty (nebo se po přivolání pomoci neprodleně vrátit). Musí-li se situace změnit – kvůli vyproštění zraněného nebo obnovení provozu MHD – nejdřív <b>vyznačí polohu vozidel a stopy</b>." },
      { t: "callout", kind: "trap", html: "Chytáky: „zastavit jen při zranění“, „hlásit vždy“, „hlásit nad 50 000 Kč“, „ohlásit vlastníkovi silnice nebo inspekci životního prostředí“. Správně: zastavit <b>vždy</b>, poškození silnice, zařízení nebo životního prostředí hlásíte <b>Policii ČR</b>, limit pro škodu na vozidle je <b>200 000 Kč</b>." },
      { t: "examples", codes: ["RP2509003", "RP0901001", "RP2509005"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.pedestrians", {
    summary: "Chodec jde po chodníku, jinak po levé krajnici, a přechází na přechodu, je-li blíž než 50 m. Na přechodu nemá absolutní přednost – nesmí vstoupit těsně před auto. Řidič zase chodce na přechodu nesmí ohrozit ani omezit.",
    laws: ["§ 53–56 zákona 361/2000 Sb.", "§ 5 odst. 2 písm. f) a g)", "§ 2 písm. j)", "§ 60a"],
    blocks: [
      { t: "facts", items: [
        { k: "50 m", v: "je-li přechod (podchod, řízená křižovatka) blíž, chodec musí přejít tam" },
        { k: "Levá krajnice", v: "kudy jde chodec, když chybí chodník" },
        { k: "Pravá krajnice", v: "vede-li kolo, moped nebo jede na vozíku pro invalidy" },
        { k: "Reflexní prvky", v: "povinné mimo obec, za snížené viditelnosti, na neosvětleném místě" }
      ] },
      { t: "h", text: "Kdo je chodec" },
      { t: "p", html: "Chodcem je i osoba, která tlačí kočárek, sáňky, vozík pro invalidy nebo ruční vozík do šířky 600 mm, jede na <b>vozíku pro invalidy</b> (i motorovém), na <b>lyžích, kolečkových bruslích či kolečkových lyžích</b>, nebo <b>vede jízdní kolo, motocykl do 50 cm³ nebo psa</b>. Osoba, která vede psa, není „průvodce zvířat“ s jeho zvláštními povinnostmi." },
      { t: "h", text: "Kudy chodec chodí" },
      { t: "list", items: [
        "Především po <b>chodníku</b> nebo stezce pro chodce. Nese-li předmět, kterým by na chodníku ohrožoval ostatní, jde po pravé krajnici nebo pravém okraji vozovky.",
        "Kde chodník není nebo je neschůdný: po <b>levé krajnici</b>, a kde není ani ta, co nejblíže <b>levému okraji vozovky</b>. Nejvýše dva vedle sebe; za snížené viditelnosti, v hustém provozu a na nepřehledných místech jen za sebou.",
        "Osoba na vozíku pro invalidy smí na chodník (nesmí ohrozit chodce); nemůže-li ho užít, jede po <b>pravé</b> krajnici nebo pravém okraji vozovky. Totéž platí pro osobu, která <b>vede kolo nebo moped</b>.",
        "Mimo obec za snížené viditelnosti na neosvětleném místě musí mít chodec na krajnici nebo okraji vozovky <b>prvky z retroreflexního materiálu</b>. V obci povinné nejsou."
      ] },
      { t: "h", text: "Přecházení" },
      { t: "list", items: [
        "Je-li blíže než <b>50 m</b> přechod pro chodce, křižovatka s řízeným provozem, podchod nebo nadchod, musí chodec přecházet jen tam. Na přechodu se chodí vpravo.",
        "Mimo přechod se přechází <b>kolmo</b> k ose vozovky.",
        "Chodec se musí <b>přesvědčit</b>, že může přejít, a <b>nesmí vstoupit bezprostředně před blížící se vozidlo</b> ani donutit řidiče k náhlé změně směru či rychlosti – ani na přechodu. Zvednutá ruka mu žádnou přednost nedává.",
        "Na přechodu se bezdůvodně nezastavuje. Nesmí vstoupit, přijíždí-li vozidlo s právem přednostní jízdy nebo tramvaj.",
        "<b>Nevidomý</b> chodec ohlašuje úmysl přejít <b>mávnutím bílé hole ve směru přecházení</b>. Hůl s bílými a červenými pruhy nosí osoba <b>hluchoslepá</b>."
      ] },
      { t: "h", text: "Povinnosti řidiče vůči chodcům" },
      { t: "widget", name: "pedestrian-crossing" },
      { t: "list", items: [
        "Chodce, který <b>přechází po přechodu nebo zjevně hodlá přecházet</b>, nesmí řidič <b>ohrozit ani omezit</b> a v případě potřeby musí <b>zastavit před přechodem</b>. Na řidiče tramvaje se tato povinnost nevztahuje.",
        "Při odbočování nesmí ohrozit chodce přecházejícího komunikaci, na kterou odbočuje; chodce nesmí ohrozit ani při vjíždění na komunikaci, otáčení a couvání.",
        "Na přechodu pro chodce a bezprostředně před ním <b>se nepředjíždí</b>. Zastavilo-li před přechodem vozidlo v sousedním pruhu, zastavte také.",
        "Organizovaný útvar chodců vede osoba starší 15 let; za snížené viditelnosti je označen bílými světly vpředu a červenými vzadu (nebo reflexními doplňky). Vedoucí útvaru školní mládeže smí při přecházení zastavovat vozidla."
      ] },
      { t: "callout", kind: "trap", html: "„Chodec má na přechodu absolutní přednost“ – špatně. Chodec nesmí vstoupit těsně před auto. Řidič ale chodce na přechodu nesmí <b>ohrozit ani omezit</b> – ne jen „neohrozit“." },
      { t: "examples", codes: ["RP1108014", "RP0606254", "RP2202028"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.cyclists", {
    summary: "Cyklista, jezdec na koloběžce i jezdec na koni jsou řidiči. Do 18 let má cyklista povinnou přilbu a dítě do 10 let smí na silnici jen pod dohledem staršího 15 let. Řidič nesmí ohrozit cyklistu na přejezdu pro cyklisty a předjíždí ho s odstupem 1,5 m.",
    laws: ["§ 57–60 zákona 361/2000 Sb.", "§ 5 odst. 2 písm. h)", "§ 14", "§ 17", "§ 2 písm. d)"],
    blocks: [
      { t: "facts", items: [
        { k: "18 let", v: "do této věku má cyklista (i vezený) povinnou přilbu" },
        { k: "10 let", v: "do tohoto věku jen pod dohledem osoby starší 15 let (na silnici)" },
        { k: "1,5 m", v: "boční odstup při předjíždění cyklisty; při limitu do 30 km/h stačí 1 m" },
        { k: "15 let", v: "nejnižší věk jezdce na zvířeti, vozky i průvodce zvířat" }
      ] },
      { t: "h", text: "Kdo je řidič" },
      { t: "p", html: "Řidičem je ten, kdo řídí motorové nebo nemotorové vozidlo nebo tramvaj – tedy i <b>cyklista</b> a <b>vozka</b> – a také <b>jezdec na zvířeti</b>. <b>Koloběžka</b> se považuje za jízdní kolo, takže jezdec na koloběžce je řidič a nesmí přejíždět po přechodu pro chodce. Kdo kolo nebo moped <b>vede</b>, je chodec." },
      { t: "h", text: "Pravidla pro cyklisty" },
      { t: "list", items: [
        "Je-li zřízen jízdní pruh pro cyklisty, vyhrazený pruh nebo stezka pro cyklisty, musí ji cyklista použít.",
        "Jezdí se <b>při pravém okraji vozovky</b>, po pravé krajnici jen tehdy, neohrozí-li chodce. Cyklisté jedou <b>jednotlivě za sebou</b>.",
        "Pomalu jedoucí nebo stojící kolonu smí cyklista objet zprava, je-li dost místa – ne však vozidlo, které odbočuje vpravo a dává znamení.",
        "Nesmí jet bez držení řídítek, držet se jiného vozidla, vést psa ani druhé kolo; nohy má na šlapadlech.",
        "Osoba mladší <b>18 let</b> musí mít nasazenou a připevněnou <b>přilbu</b> (i když je vezena).",
        "Dítě mladší <b>10 let</b> smí na silnici, místní a veřejně přístupné účelové komunikaci jen pod dohledem osoby <b>starší 15 let</b>; neplatí na chodníku, cyklostezce a v obytné, pěší a sdílené zóně.",
        "Za snížené viditelnosti: vpředu <b>bílý světlomet</b>, vzadu <b>červená svítilna</b> (i přerušovaná). Na souvisle osvětlené vozovce stačí místo světlometu bílá přerušovaná svítilna.",
        "Na <b>přejezd pro cyklisty</b> smí cyklista vjet, jen když tím nedonutí řidiče k náhlé změně směru nebo rychlosti; na přejezdu se jezdí vpravo. Po <b>přechodu pro chodce</b> jet nesmí.",
        "Osoba starší 15 let smí na pomocném sedadle vézt dítě mladší 7 let; osoba starší 18 let nejvýše dvě děti mladší 10 let v dětském vozíku (vozík široký nejvýše 900 mm)."
      ] },
      { t: "h", text: "Řidič a cyklista" },
      { t: "list", items: [
        "Cyklistu přejíždějícího po <b>přejezdu pro cyklisty</b> řidič nesmí ohrozit (ani při odbočování).",
        "Při předjíždění cyklisty dodržte boční odstup nejméně <b>1,5 m</b>, v místě s nejvyšší dovolenou rychlostí do 30 km/h nejméně <b>1 m</b>. Aby ho dodržel, smí řidič při předjíždění cyklisty <b>přejet podélnou čáru souvislou</b>.",
        "Jede-li cyklista ve <b>vyhrazeném jízdním pruhu</b>, nejde o předjíždění – odstup 1,5 m neplatí, ale buďte zvlášť opatrní.",
        "Do vyhrazeného pruhu pro cyklisty smíte vjet jen např. při objíždění překážky a cyklistu v něm <b>nesmíte ohrozit ani omezit</b>. Přejíždí-li cyklista z vyhrazeného pruhu do vašeho, musíte mu to umožnit snížením rychlosti, popř. zastavením. Ve vyhrazeném pruhu pro cyklisty nezastavujte ani nestůjte.",
        "Do vymezeného prostoru pro cyklisty před semaforem se smějí řadit jen cyklisté."
      ] },
      { t: "h", text: "Mopedy, koloběžky, jezdci na zvířatech" },
      { t: "list", items: [
        "Řidič i spolujezdec na <b>mopedu</b> a motocyklu musí mít přilbu a řidič chránit zrak (brýle, štít). Moped nesmí vléci ani být vlečen a na dálnici nesmí.",
        "Elektrokoloběžku s nejvyšší konstrukční rychlostí 25 km/h lze řídit bez řidičského oprávnění.",
        "<b>Jezdec na zvířeti</b> má povinnosti a práva řidiče. Na silnici smí jen jezdec starší 15 let (starší 12 let pod dohledem osoby starší 15 let); jezdí se při pravém okraji, jednotlivě za sebou a jezdec smí vést jen jedno zvíře. Za snížené viditelnosti má vlevo bílé světlo vpředu a červené vzadu; od soumraku do svítání nesmí na silnice I. a II. třídy.",
        "<b>Průvodce vedených nebo hnaných zvířat</b> musí být starší 15 let, vede nejvýše dvě spřažená zvířata a smí při doprovodu zvířat zastavovat vozidla.",
        "Osoba na <b>osobním přepravníku</b> (např. segway) smí na chodník a do zón rychlostí chůze a smí přejet po přechodu pro chodce."
      ] },
      { t: "callout", kind: "trap", html: "„Pokud neohrozí cyklistu, smí do vyhrazeného pruhu vjet“ – nestačí. Správně: smí jen z důvodu jako objíždění překážky a cyklistu <b>nesmí ohrozit ani omezit</b>. A odstup 0,5 m od cyklisty nestačí nikdy." },
      { t: "examples", codes: ["RP2306023", "RP2202036", "RP2306025"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ======================================================================== */

  L.topic("rules.traffic-control", {
    summary: "Pokyny policisty mají přednost přede vším, přechodná úprava přednost před místní a místní před zákonem. Semafor má přednost před značkami o přednosti, svislé značky před vodorovnými.",
    laws: ["§ 61–64 zákona 361/2000 Sb.", "§ 75 (pokyny policisty)", "§ 76 (vztahy úprav)", "§ 79 (zastavování vozidel)"],
    blocks: [
      { t: "facts", items: [
        { k: "Obecná", v: "úprava provozu = pravidla stanovená zákonem" },
        { k: "Místní", v: "dopravní značky, světelné a akustické signály, dopravní zařízení" },
        { k: "Přechodná", v: "přenosné svislé, žluté vodorovné značky, semafory a zařízení (např. u stavby)" },
        { k: "Bokem", v: "policista stojí k vám bokem = „Volno“" }
      ] },
      { t: "h", text: "Co má přednost" },
      { t: "widget", name: "traffic-hierarchy" },
      { t: "list", ordered: true, items: [
        "<b>Pokyny</b> policisty a dalších oprávněných osob při řízení nebo usměrňování provozu – nadřazeny všemu.",
        "<b>Přechodná úprava</b> – nadřazena místní i obecné. <b>Přenosné svislé značky</b> (na červenobílém sloupku nebo na vozidle) jsou nadřazeny všem značkám; přechodné (žluté nebo oranžové) vodorovné značky stálým vodorovným.",
        "<b>Místní úprava</b> – nadřazena obecné (platí i za snížené viditelnosti). Uvnitř ní: <b>světelné signály mají přednost před svislými značkami upravujícími přednost</b> a <b>svislé stálé značky před vodorovnými</b>.",
        "<b>Obecná úprava</b> – zákon (např. pravidlo pravé ruky)."
      ] },
      { t: "callout", kind: "trap", html: "Chyták: „místní úprava je podřazená obecné“ nebo „neplatí za snížené viditelnosti“ – špatně. A když na křižovatce bliká žluté světlo „Pozor!“, nejde o křižovatku řízenou semaforem – platí značky." },
      { t: "h", text: "Řízení provozu policistou" },
      { t: "table", head: ["Postoj policisty", "Znamená"], rowHeads: true, rows: [
        ["Stojí k vám <b>čelem nebo zády</b>", "„Stůj!“ – zastavit před hranicí křižovatky"],
        ["Stojí k vám <b>bokem</b>", "„Volno“ – smíte jet a při dodržení pravidel odbočit"],
        ["<b>Vztyčená paže</b> (se směrovkou)", "„Pozor!“ – kdo měl stůj, připraví se k jízdě; kdo měl volno, zastaví (ledaže už nemůže bezpečně zastavit)"]
      ] },
      { t: "list", items: [
        "Zastavujete-li na pokyn policisty na křižovatce, zastavíte <b>před hranicí křižovatky</b>.",
        "Píšťalkou policista jen zdůrazňuje pokyn. Kývání paží nahoru a dolů = „Zpomalit jízdu!“.",
        "Stejné pokyny platí u vojenského policisty a vojenské pořádkové služby. Strážník obecní policie, celník a hasič smějí provoz <b>usměrňovat</b>, když je to nezbytné a policie to nezajišťuje. Pokyny strážníků obecní policie se musíte řídit.",
        "Podrobnosti o pokynech a semaforech najdete v tématech o světelných signálech a pokynech policisty."
      ] },
      { t: "h", text: "Kdo smí zastavovat vozidla" },
      { t: "list", items: [
        "<b>Policista ve stejnokroji</b>, vojenský policista, celník ve stejnokroji, inspektor silniční dopravy.",
        "<b>Strážník obecní policie jen ve stejnokroji</b> a jen v zákonem uvedených případech (např. před přechodem kvůli bezpečnosti chodců, při podezření z přestupku).",
        "Dále např. zaměstnanec dráhy u přejezdu, <b>účastník dopravní nehody</b>, <b>dopravce</b> při vystupování mimo zastávku, vedoucí útvaru školní mládeže, průvodce zvířat.",
        "Znamení k zastavení: <b>vztyčená paže nebo zastavovací terč</b>, za snížené viditelnosti <b>červené světlo v horním půlkruhu</b>; z jedoucího vozidla <b>kývání paže nahoru a dolů</b>, vysunutý terč nebo nápis „STOP“.",
        "Rychlost smí měřit <b>policie a obecní policie</b>. Aktivní antiradary, které ruší policejní měřiče, jsou zakázané.",
        "Na výzvu policisty musíte podrobit vozidlo kontrole hmotnosti nebo technického stavu a podrobit se zkoušce na alkohol."
      ] },
      { t: "examples", codes: ["RP0606185", "RP1006002", "RP0606177"] },
      { t: "examples", n: 3 }
    ]
  });
})();
