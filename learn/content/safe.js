/* learn/content/safe.js – vlastník: agent safe. Okruh „Znalost zásad bezpečné jízdy a ovládání vozidla“.
 * Registrace přes Learn.topic(id, {summary, laws, blocks}). Při načtení se nesahá na DOM. */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  /* ---------- vlastní obrázky (vykreslí se až při zobrazení) ---------- */

  /** Motocykl v pravotočivé zatáčce: vjezd v levé části pruhu → vrchol vpravo → výjezd. */
  function figMotoLine() {
    var s = L.s, G = root.Gfx;
    var svg = s("svg", { viewBox: "-90 0 580 300", class: "g-svg sf-fig", role: "img", "aria-label": "Stopa motocyklu v pravotočivé zatáčce: vjezd v levé části vlastního pruhu, vrchol u pravého okraje, výjezd" });
    svg.appendChild(s("rect", { x: -90, y: 0, width: 580, height: 300, class: "g-grass" }));
    [[-52, 44, 24, 0], [30, 96, 17, 1], [-30, 170, 20, 2], [70, 160, 12, 0], [-60, 268, 18, 1], [96, 22, 14, 2], [330, 214, 26, 0], [420, 262, 20, 2], [462, 176, 15, 1], [284, 276, 13, 1]].forEach(function (t) { svg.appendChild(G.tree({ x: t[0], y: t[1], r: t[2], kind: t[3] })); });
    // silnice: zdola nahoru a pak doprava (střed oblouku 330,190, osa r = 150)
    var axis = "M180 310 L180 190 A150 150 0 0 1 330 40 L500 40";
    svg.appendChild(s("path", { d: axis, fill: "none", class: "sf-curve-edge", "stroke-width": 103 }));
    svg.appendChild(s("path", { d: axis, fill: "none", class: "sf-curve-road", "stroke-width": 96 }));
    [[-12, "M192 310 V190 A138 138 0 0 1 330 52 H500"], [0, "M216 310 V190 A114 114 0 0 1 330 76 H500"], [0, "M168 310 V190 A162 162 0 0 1 330 28 H500"], [0, "M144 310 V190 A186 186 0 0 1 330 4 H500"]].forEach(function (q) { svg.appendChild(s("path", { d: q[1], class: "g-wear", "stroke-width": 9 })); });
    svg.appendChild(s("path", { d: axis, fill: "none", class: "g-line", "stroke-width": 3 }));   // souvislá čára
    // stopa ve vlastním (pravém) pruhu: pruh = x 180–228 dole, r 102–150 v oblouku
    var line = "M220 300 C220 262 194 240 194 200 C194 160 215 125 252 112 C285 98 300 60 340 56 L490 56";
    svg.appendChild(s("path", { d: line, fill: "none", stroke: "#e8742a", "stroke-width": 4, "stroke-linecap": "round", "stroke-dasharray": "9 7" }));
    svg.appendChild(G.moto({ x: 220, y: 272, scale: 1.6, color: "#e8742a" }));
    function lbl(x, y, t, anchor) { svg.appendChild(s("text", { x: x, y: y, class: "sf-t sf-t-onroad", "text-anchor": anchor || "start", text: t })); }
    svg.appendChild(s("circle", { cx: 194, cy: 200, r: 6, fill: "#fff", stroke: "#e8742a", "stroke-width": 3 }));
    lbl(-6, 236, "1 vjezd vlevo v pruhu");
    svg.appendChild(s("circle", { cx: 252, cy: 112, r: 6, fill: "#fff", stroke: "#e8742a", "stroke-width": 3 }));
    lbl(264, 142, "2 vrchol vpravo");
    lbl(476, 112, "3 výjezd", "end");
    lbl(-76, 26, "plynule, pod mírným plynem");
    return svg;
  }

  /** Výměna pravého předního kola: dva klíny u levého zadního kola. */
  function figChocks() {
    var s = L.s, G = root.Gfx;
    var svg = G.svg(580, 236, { x: -90, cls: "sf-fig", label: "Auto shora: zvednuté pravé přední kolo, levé zadní kolo zajištěné klínem před i za kolem" });
    svg.appendChild(s("rect", { x: -90, y: 0, width: 580, height: 236, class: "g-asphalt" }));
    var cx = 200, cy = 122, k = 3.8;
    // auto míří doprava (angle 90): přední kola vpravo
    function wheel(dx, dy) { // pneumatika vyčnívající zpod blatníku, s dezénem
      var x = cx + dx * k, y = cy + dy * k, d = "";
      for (var i = -13; i <= 13; i += 3.2) d += "M" + (x + i) + " " + (y - 6.4) + " v12.8 ";
      L.append(svg, [s("rect", { x: x - 15, y: y - 7, width: 30, height: 14, rx: 3.6, class: "sf-wheel" }), s("path", { d: d, stroke: "#555b64", "stroke-width": .8, opacity: .8 })]);
    }
    wheel(13, -10.2); wheel(-13, -10.2); wheel(-13, 10.2);
    svg.appendChild(G.car({ x: cx, y: cy, angle: 90, scale: k, color: "#2f6fd4" }));
    // sejmuté kolo leží vedle vozu, na jeho místě je obrys
    var sx = cx + 13 * k, sy = cy + 11 * k;
    svg.appendChild(s("rect", { x: sx - 15, y: sy - 9, width: 30, height: 14, rx: 4, class: "sf-wheel-up" }));
    var disc = G.g({ transform: "translate(" + (sx + 66) + " " + (sy + 6) + ")" }, s("ellipse", { cx: 4, cy: 5, rx: 25, ry: 24, fill: "url(#g-soft)" }), s("circle", { r: 21, fill: "#1b1d21" }), s("circle", { r: 18.6, fill: "none", stroke: "#3a3f47", "stroke-width": 1 }), s("circle", { r: 13.6, fill: "#aeb5bd" }), s("circle", { r: 13.6, fill: "url(#g-ball)" }));
    for (var a = 0; a < 5; a++) disc.appendChild(s("path", { d: "M-1.9 -4.4 L-3.4 -11.6 H3.4 L1.9 -4.4 Z", fill: "#33383f", transform: "rotate(" + (a * 72 + 36) + ")" }));
    L.append(disc, [s("circle", { r: 3.4, fill: "#6d747d" })]);
    svg.appendChild(disc);
    // klíny u levého zadního kola (vlevo = horní strana, protože auto míří doprava)
    var wx = cx - 13 * k, wy = cy - 11 * k;
    function chock(x, dir) {
      L.append(svg, [s("path", { d: "M" + (x + 2) + " " + (wy - 8) + " h" + dir * 21 + " v14 h" + -dir * 21 + " z", fill: "#000", opacity: .35 }), s("path", { d: "M" + x + " " + (wy - 10) + " h" + dir * 20 + " v14 h" + -dir * 20 + " z", class: "sf-chock" }), // klín shora: vyšší hrana je u kola
        s("path", { d: "M" + x + " " + (wy - 10) + " h" + dir * 6 + " v14 h" + -dir * 6 + " z", fill: "#fff", opacity: .4 }), s("path", { d: "M" + (x + dir * 10) + " " + (wy - 10) + " v14 M" + (x + dir * 14) + " " + (wy - 10) + " v14", stroke: "#7a5a00", "stroke-width": 1, opacity: .6 })]);
    }
    chock(wx + 17, 1); chock(wx - 17, -1);
    function lbl(x, y, t, a, cls) { svg.appendChild(s("text", { x: x, y: y, class: "sf-t sf-t-onroad " + (cls || ""), "text-anchor": a || "middle", text: t })); }
    lbl(wx, wy - 22, "2 klíny: před a za kolem (vlevo vzadu)");
    lbl(cx + 13 * k, cy + 11 * k + 34, "měněné kolo (vpravo vpředu)");
    lbl(476, 126, "jízda →", "end", "sf-t-small");
    return svg;
  }

  var T = function (id, def) { L.topic(id, def); };
  var W = function (name, opts) { return { t: "widget", name: name, opts: opts || {} }; };

  /* =====================================================================
   * Fyzika jízdy
   * ===================================================================== */
  T("safe.physics", {
    summary: "Brzdná dráha roste s <b>druhou mocninou rychlosti</b>: dvojnásobná rychlost = asi <b>čtyřnásobná brzdná dráha</b>. Přilnavost pneumatik dělá z vozovky buď jistotu, nebo kluziště.",
    laws: ["§ 18 zákona 361/2000 Sb. (rychlost přizpůsobit stavu vozovky)"],
    blocks: [
      { t: "facts", items: [
        { k: "4×", v: "delší brzdná dráha při dvojnásobné rychlosti (50 → 100 km/h)" },
        { k: "reakce", v: "dráhu ujetou během reakce nikdo nezkrátí – roste s rychlostí 1 : 1" },
        { k: "ABS", v: "zachová <b>řiditelnost</b> při prudkém brzdění" },
        { k: "ESC", v: "stabilizuje vozidlo při <b>začínajícím smyku</b>" }
      ] },
      { t: "p", html: "<b>Dráha pro zastavení</b> = <b>reakční dráha</b> (auto jede plnou rychlostí, než řidič sešlápne brzdu) + <b>brzdná dráha</b>. Reakční dráha roste s rychlostí lineárně, brzdná s její druhou mocninou. Brzdnou dráhu dál prodlužuje <b>prodleva brzd</b> (doba, než brzdy začnou naplno účinkovat), mokrá nebo kluzká vozovka a těžší vozidlo či souprava." },
      W("stopping-distance"),
      { t: "callout", kind: "trap", html: "Na otázku „rychlost z 50 na 100 km/h → brzdná dráha?“ je správně <b>přibližně čtyřnásobek</b>, ne dvojnásobek ani trojnásobek. Stejný vztah platí pro <b>odstředivou sílu</b> v zatáčce." },
      { t: "h", text: "Přilnavost (adheze)" },
      { t: "p", html: "Přilnavost mezi pneumatikou a vozovkou závisí na <b>huštění pneumatiky, hloubce dezénu i druhu povrchu</b> – na všech třech. Snižuje ji déšť a hlavně <b>vysoká vrstva vody</b>, sníh, náledí, listí, olej. Hmotnost nákladu sama přilnavost „nezlepší“." },
      { t: "list", items: [
        "Při <b>začínajícím drobném dešti</b> klouže nejvíc <b>dlažba</b> (na povrchu se smíchá voda s prachem a nečistotami).",
        "Za deště hrozí ztráta přilnavosti hlavně ve <b>vyjetých kolejích</b> – drží se v nich voda.",
        "<b>Aquaplaning</b> vzniká při <b>rychlé jízdě po vozovce s větší vrstvou vody</b>: pneumatika nestačí vodu vytlačit a „vyplave“. Řízení náhle zlehčí. Nebrzděte prudce, uberte plyn a držte směr.",
        "Silný déšť je důvod zpomalit <b>vždy</b> – i s dobrými pneumatikami a i s ABS."
      ] },
      { t: "h", text: "ABS – co umí a co ne" },
      { t: "table", head: ["Tvrzení", "Platí?"], rowHeads: true, rows: [
        ["ABS zajišťuje ovladatelnost (řiditelnost) vozidla při brzdění", "<b>Ano</b>"],
        ["ABS vždy zkracuje brzdnou dráhu", "Ne – na sypkém sněhu či štěrku může být dráha i delší"],
        ["ABS brzdnou dráhu vůbec nemění", "Ne – na většině povrchů ji zkrátí"],
        ["Bez ABS při prudkém brzdění na náledí", "Kola se <b>zablokují</b> a vozidlo je <b>neřiditelné</b>"]
      ] },
      { t: "callout", kind: "tip", html: "<b>Nouzové brzdění s ABS:</b> brzdový pedál <b>prudce a silně sešlápnout</b> a zároveň sešlápnout <b>spojku až k podlaze</b> – a držet. Nepumpovat (přerušované brzdění je technika pro auta bez ABS), nepodřazovat. Pedál pod nohou drnčí – to je ABS v práci." },
      { t: "h", text: "Smyk" },
      { t: "p", html: "Ke smyku v zatáčce vede hlavně <b>nepřiměřená rychlost</b>, ale také <b>nízký tlak v pneumatikách</b>, <b>velké rozdíly v huštění</b> jednotlivých kol a <b>vadné tlumiče</b>. Malá hmotnost vozidla ani „nedostatečná rychlost“ příčinou nejsou." },
      W("skid-recovery"),
      { t: "callout", kind: "trap", html: "<b>Přetáčivý smyk</b> (auto s pohonem zadních kol, manuál): <b>sešlápnout spojku</b> a natočit volant <b>ve směru, kam se pohybuje záď</b>. Ne brzdit, ne přidávat plyn." },
      { t: "list", items: [
        "<b>ESC (ESP)</b> pomáhá stabilizovat vozidlo při začínajícím smyku. Neudržuje auto v pruhu a nezvyšuje brzdný účinek.",
        "<b>Pohon všech kol</b> zlepšuje jízdní vlastnosti hlavně za <b>zhoršených adhezních podmínek</b> – neznamená kratší brzdnou dráhu ani nižší spotřebu."
      ] },
      { t: "examples", codes: ["RP0606164", "RP2210028", "RP1104008"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Odstup, rychlost a vidění
   * ===================================================================== */
  T("safe.distance", {
    summary: "Za vozidlem držte <b>alespoň 2 sekundy</b>, za deště a snížené viditelnosti <b>alespoň o 1 sekundu víc</b>. S rychlostí se vám <b>zužuje zorné pole</b>.",
    laws: ["§ 19 odst. 1 zákona 361/2000 Sb. (bezpečná vzdálenost)", "§ 18 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "2 s", v: "minimální bezpečný časový odstup za běžných podmínek" },
        { k: "+1 s", v: "za deště, mlhy, tmy, na sněhu" },
        { k: "čas, ne metry", v: "pevnou vzdálenost v metrech zákon nestanoví" },
        { k: "2 šipky", v: "na dálnici má být mezi vámi a autem vpředu vidět alespoň dvě" }
      ] },
      { t: "p", html: "Zákon říká, že řidič musí za vozidlem před sebou držet <b>takovou vzdálenost, aby se mohl vyhnout srážce</b>, kdyby vozidlo vpředu náhle zpomalilo nebo zastavilo. Kolik metrů to je, záleží na <b>rychlosti, technickém stavu a konstrukci vozidla, počasí a přilnavosti a na reakční době řidiče</b>. Proto se odstup měří <b>časem</b>: při vyšší rychlosti je pak automaticky delší." },
      W("following-distance"),
      { t: "callout", kind: "trap", html: "Odpovědi typu „vždy minimálně 20 m (u nákladních 30 m)“ nebo „vzdálenost mezi patníky“ jsou <b>špatně</b>. Správně: časový rozestup <b>dvou sekund</b> měřený podle pevného bodu u silnice – ne 0,75 s ani 5 s." },
      { t: "list", items: [
        "<b>Nedodržení bezpečné vzdálenosti</b> patří v ČR k <b>nejčastějším příčinám nehod</b> – i na dálnici.",
        "Na dálnici bývá na vozovce značka <b>Bezpečný odstup</b> (šipky). Za běžných podmínek byste mezi sebou a autem vpředu měli vidět <b>alespoň dvě šipky</b>.",
        "Když vám nákladní auto za deště špiní čelní sklo, <b>zvětšete odstup</b> – nepředjíždějte hned a nejeďte těsně za ním.",
        "Časový odstup 2 s při 72 km/h (20 m/s) znamená <b>40 m</b>. Kamion v testové otázce jede mnohem blíž – bezpečnou vzdálenost nedodržel."
      ] },
      { t: "h", text: "Zorné pole a rychlost" },
      { t: "p", html: "Čím rychleji jedete, tím víc se díváte do dálky a tím <b>užší je pole, které skutečně vnímáte</b> (tunelové vidění). Dítě na chodníku nebo zvíře u krajnice pak zachytíte pozdě nebo vůbec." },
      W("vision-field"),
      { t: "callout", kind: "trap", html: "Při zvyšování rychlosti se zorné pole <b>zužuje</b> – nerozšiřuje se ani nezůstává stejné." },
      { t: "p", html: "Výhled omezuje i konstrukce vozidla – hlavně <b>sloupek mezi čelním a bočním oknem</b>. Může za ním zmizet chodec, cyklista i motorka. Řidič má zohlednit prostor omezeného výhledu a <b>vyhlédnout za sloupek</b> (pohnout hlavou), hlavně v křižovatkách a na kruhových objezdech." },
      { t: "examples", codes: ["RP0605437", "RP2210026", "RP2210019"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Defenzivní jízda
   * ===================================================================== */
  T("safe.defensive", {
    summary: "Defenzivní jízda = <b>počítat s chybami ostatních</b>, jezdit ohleduplně a ukázněně a předvídat. Ne trvat na svém právu.",
    laws: ["§ 4 zákona 361/2000 Sb. (ohleduplnost, děti, zvířata)", "§ 5 zákona 361/2000 Sb."],
    blocks: [
      { t: "p", html: "Při <b>defenzivní jízdě</b> splýváte s provozem, chováte se k ostatním <b>ohleduplně a ukázněně</b> a <b>předvídáte jejich možné chyby</b>. Nejde o to být všude co nejrychleji, ani soutěžit s ostatními, ani „trvat na svém právu“, a také ne zastavovat na každé křižovatce." },
      { t: "h", text: "Děti a míč" },
      { t: "list", items: [
        "Děti na chodníku (skupina, hrající si děti): <b>buďte připraveni brzdit a podle okolností snižte rychlost</b>. Netroubit – zvuk je může vyděsit.",
        "<b>Kutálející se míč</b> v obci nebo zpoza zaparkovaných aut: <b>okamžitě zpomalit, případně zastavit</b> – za míčem může vběhnout dítě. V <b>obytné zóně</b>: <b>okamžitě začít brzdit</b>.",
        "Odpověď „děti vědí, že mají počkat“ je vždy špatně."
      ] },
      W("stopping-distance", { speed: 50, distance: 20 }),
      { t: "p", html: "Zkuste v nástroji výše snížit rychlost na 40 a 30 km/h: o pár km/h nižší rychlost rozhoduje, jestli zastavíte, nebo do dítěte narazíte." },
      { t: "h", text: "Zvířata, cyklisté, autoškola" },
      { t: "list", items: [
        "U <b>pastviny s dobytkem</b> počítejte s vběhnutím zvířete do vozovky.",
        "<b>Jezdec na koni</b>: před předjížděním počítejte s <b>úlekem zvířete</b> a jeho vběhnutím do vaší dráhy. Netroubit, neblikat.",
        "<b>Cyklista</b> může náhle zakolísat – boční odstup 50 cm nestačí. Při předjíždění cyklisty smíte <b>přejet podélnou čáru souvislou</b>, abyste odstup dodrželi.",
        "Vzduchový vír při předjíždění ohrožuje stabilitu předjížděných vozidel, <b>zejména jednostopých</b>.",
        "Za <b>pomalým vozidlem autoškoly</b> jeďte klidně a trpělivě, předjeďte ho na vhodném místě. Auto autoškoly může doprovázet <b>žáky na motocyklech</b> – mezi motocykly s označením „L“ se při předjíždění <b>nezařazujte</b>."
      ] },
      { t: "h", text: "Signály a „zapomenutý“ blinkr" },
      { t: "list", items: [
        "Vozidlo před vámi má zřejmě zapomenutý blinkr vlevo → <b>nepředjíždějte ho</b>. Neupozorňujte ho troubením ani blikáním.",
        "Řidič před vámi dává <b>výstražné světelné znamení</b> (výstražná světla) → <b>snižte rychlost</b> a dejte výstražné znamení také (varujete ty za sebou).",
        "<b>Zvukové znamení</b> používejte jen v případech, které stanoví zákon – ne kdykoliv uznáte za vhodné."
      ] },
      { t: "h", text: "Autobus, chodci, dveře" },
      { t: "list", items: [
        "Autobus zastavuje v zastávce u pravého okraje: <b>objeďte ho zleva sníženou rychlostí</b> a počítejte s chodci, kteří mohou vběhnout do vozovky.",
        "Chodec mává <b>bílou slepeckou holí</b> ve směru přecházení: <b>snižte rychlost, případně zastavte</b> a nechte ho bezpečně přejít.",
        "Při vystupování použijte <b>holandský manévr</b>: dveře otevřete <b>pravou (vzdálenější) rukou</b>. Natočíte se, zkontrolujete zrcátko a ohlédnete se přes levé rameno, než dveře otevřete úplně."
      ] },
      { t: "callout", kind: "trap", html: "Na dálnici je častou příčinou těžkých nehod při předjíždění <b>nedostatečné sledování provozu za vozidlem</b> (zrcátka, mrtvý úhel). Pomalá jízda nebo jízda v pravém pruhu příčinou nejsou." },
      { t: "examples", codes: ["RP0606426", "RP0605410", "RP0606392"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Stav řidiče
   * ===================================================================== */
  T("safe.driver-state", {
    summary: "Řídit smíte jen <b>bez alkoholu</b>, odpočatí a <b>plně soustředění</b>. Telefon (i handsfree), navigace, jídlo nebo líčení prodlužují reakční dobu.",
    laws: ["§ 5 zákona 361/2000 Sb. (věnovat se plně řízení, alkohol)", "§ 7 zákona 361/2000 Sb. (telefon)"],
    blocks: [
      { t: "facts", items: [
        { k: "0,0 ‰", v: "řidič nesmí mít v krvi žádný alkohol" },
        { k: "i malé", v: "množství (půl litru desítky) snižuje schopnost řídit" },
        { k: "čas", v: "jediné, co alkohol odbourá – káva ani sprcha ne" },
        { k: "mikrospánek", v: "častá příčina těžkých nehod na dálnici" }
      ] },
      { t: "h", text: "Alkohol" },
      { t: "p", html: "I <b>malé množství alkoholu</b> zhoršuje odhad vzdálenosti, reakce a sebekritiku. Černá káva, jídlo, studená sprcha ani spánek odbourávání neurychlí. Po večírku můžete mít alkohol v krvi <b>ještě ráno i dopoledne</b>." },
      W("alcohol-timeline"),
      { t: "callout", kind: "trap", html: "Šest piv a pět panáků od 20 do 24 hodin – smíte ráno v 5:00 po vydatné snídani a studené sprše řídit? <b>Ne.</b> Za pár hodin se takové množství alkoholu z krve nedostane." },
      { t: "h", text: "Únava" },
      { t: "p", html: "Únava z nedostatečného odpočinku vede k <b>mikrospánku</b> – na dálnici při 130 km/h ujedete za 2 s se zavřenýma očima přes 70 m. Při prvních příznacích (zívání, těžká víčka, „ztracené“ kilometry) zastavte a odpočiňte si. Otevřené okno ani hlasitá hudba únavu neodstraní." },
      { t: "h", text: "Rozptýlení prodlužuje reakční dobu" },
      { t: "p", html: "Všechny tyto činnosti v testu <b>ovlivňují reakční dobu</b> – správná odpověď je vždy „Ano, řidič se musí plně věnovat řízení vozidla a sledovat situaci v provozu“:" },
      { t: "list", items: [
        "telefonování – <b>i přes handsfree</b> (myšlenky jsou u hovoru),",
        "ovládání <b>navigace</b>, připojování <b>nabíječky</b> k telefonu, <b>čtení z mapy</b> (nesmí se ani při nízké rychlosti),",
        "<b>jídlo</b> a pití za jízdy, <b>líčení</b> a úprava zevnějšku,",
        "<b>nevhodná obuv</b> (pantofle, podpatky) – omezuje hlavně při krizovém brzdění,",
        "<b>nezajištěné zvíře</b> ve voze – řidič ho musí zabezpečit tak, aby neohrozilo jeho ani spolujezdce (velikost ani výcvik zvířete na tom nic nemění)."
      ] },
      { t: "callout", kind: "tip", html: "<b>Neznámé auto</b> (půjčené, nové): buďte opatrní. Nevíte, jak reaguje při brzdění, ovladače i rozměry mohou být nezvyklé." },
      { t: "p", html: "Řídit nesmí ani ten, komu <b>nemoc nebo léky</b> snižují schopnost řídit – čtěte příbalové letáky." },
      { t: "examples", codes: ["RP0605402", "RP2210018", "RP2210025"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Počasí, noc
   * ===================================================================== */
  T("safe.weather", {
    summary: "Za deště, sněhu a v noci se prodlužuje dráha pro zastavení a zkracuje dohled. Jezděte tak, abyste <b>zastavili na vzdálenost, na kterou vidíte</b>.",
    laws: ["§ 18 zákona 361/2000 Sb.", "§ 19 zákona 361/2000 Sb."],
    blocks: [
      { t: "h", text: "Déšť, sníh, náledí" },
      { t: "list", items: [
        "<b>Silný déšť</b>: snižte rychlost – hrozí ztráta přilnavosti a prodlužuje se brzdná dráha. Odstup <b>alespoň o 1 s delší</b> než obvykle.",
        "Na začátku deště klouže nejvíc <b>dlažba</b>, ve vyjetých kolejích stojí voda (aquaplaning).",
        "<b>Sníh, náledí, rozbředlý sníh</b>: jízda se <b>zvýšenou opatrností přizpůsobená stavu vozovky</b>. Nebrzdit parkovací brzdou, auto „nezatěžovat“ kvůli přilnavosti.",
        "<b>Mosty</b> a místa v lese namrzají dřív než okolní silnice."
      ] },
      { t: "h", text: "Boční vítr" },
      { t: "p", html: "Silný boční vítr čekejte hlavně <b>na mostech</b> a <b>v otevřeném terénu</b> (ne v podjezdech, lesních úsecích nebo mezi protihlukovými stěnami – tam vítr naopak náhle „vypadne“ a při výjezdu udeří). Řidič nákladního auta nebo autobusu musí předvídat náhlý poryv <b>i tam, kde ho značka ani větrný rukáv neupozorní</b>." },
      { t: "h", text: "Noc a oslnění" },
      { t: "p", html: "Potkávací světla svítí jen na omezenou vzdálenost. Chodec v tmavém oblečení se ze tmy vynoří až velmi blízko – reflexní prvky ho ukážou mnohem dřív. Chodci v obci reflexní prvky mít nemusí, počítejte s nimi." },
      W("night-visibility"),
      { t: "list", items: [
        "Při míjení osvětlených vozidel <b>sledujte jejich jízdu, ale nedívejte se do světel</b> – oslnění způsobí krátkodobý výpadek ostrého vidění. Pohled veďte k pravému okraji vozovky.",
        "V dálkových světlech se náhle objeví <b>lesní zvěř</b>: <b>okamžitě ztlumte na potkávací a snižte rychlost</b>. Oslněné zvíře v dálkových světlech „zamrzne“ nebo vběhne do cesty. Světla nevypínejte."
      ] },
      { t: "callout", kind: "trap", html: "„Vypnu světla a pojedu pomalu“ nebo „pokračuji s dálkovými“ – obojí je při zvěři na silnici špatně." },
      { t: "examples", codes: ["RP0808014", "RP0606323", "RP0605416"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Ovládání a technika vozidla
   * ===================================================================== */
  T("safe.vehicle-control", {
    summary: "Aktivní bezpečnost brání nehodě, pasivní zmírňuje její následky. Znejte kontrolky, správný tlak v pneumatikách a pravidla pro pásy a airbagy.",
    laws: ["§ 6 zákona 361/2000 Sb. (bezpečnostní pásy, dětské zádržné systémy)"],
    blocks: [
      { t: "h", text: "Aktivní a pasivní bezpečnost" },
      { t: "table", head: ["", "Co znamená", "Příklady"], rowHeads: true, rows: [
        ["Aktivní", "vlastnosti vozidla, které <b>minimalizují příčiny vzniku nehody</b>", "dobrý výhled z vozidla, účinné brzdy, ABS, ESC, aerodynamická stabilita, světla, asistenční systémy"],
        ["Pasivní", "vlastnosti vozidla, které <b>minimalizují škody v průběhu nehody</b>", "zádržné systémy (pásy, airbagy, autosedačky), deformovatelná příď, opěrky hlavy"]
      ] },
      { t: "list", items: [
        "<b>Airbag</b> plní svou funkci <b>jen s řádně zapnutým bezpečnostním pásem</b>. Pás nenahrazuje a nezávisí na ABS.",
        "<b>Těhotné ženy musí používat bezpečnostní pás</b> (spodní část vést pod bříškem přes pánev).",
        "Dítě v autosedačce <b>proti směru jízdy</b> (vajíčko) na předním sedadle → čelní airbag spolujezdce <b>bezpodmínečně vypnout</b>. U sedačky po směru jízdy se airbag nevypíná, sedadlo se posune dozadu.",
        "U autosedačky rozhoduje hlavně <b>výška dítěte</b> – pás nesmí vést přes krk.",
        "<b>Front assist</b> radarem či kamerou hlídá vzdálenost k překážce, nejdřív řidiče varuje zvukem a světlem, v nouzi sám zabrzdí."
      ] },
      { t: "h", text: "Kontrolky" },
      W("dashboard-lights"),
      { t: "list", items: [
        "Kontrolka <b>směrových světel bliká výrazně rychleji</b> než obvykle → nejspíš <b>nesvítí některá žárovka</b> blinkru.",
        "Zvláštní výstražné světlo <b>oranžové barvy</b> (maják) smí řidič použít, jen když by jeho jízdou nebo pracovní činností mohla být ohrožena bezpečnost provozu."
      ] },
      { t: "h", text: "Pneumatiky, spotřeba, tempomat" },
      { t: "list", items: [
        "Tlak v pneumatikách měřte <b>na studených pneumatikách</b> (nezahřátých jízdou).",
        "Spotřebu snížíte hlavně <b>dodržováním tlaku předepsaného výrobcem</b> – ne dražším palivem, ani tím, že nebudete řadit nejvyšší rychlostní stupeň.",
        "<b>Tempomat</b> má smysl, když provoz umožňuje jet <b>stejnoměrnou rychlostí</b>.",
        "Náklad na <b>střešním nosiči</b> zhoršuje jízdní vlastnosti (vyšší těžiště, větší odpor vzduchu). V zatáčce na něj působí odstředivá síla – nedostatečně upevněný se posune nebo spadne."
      ] },
      { t: "h", text: "Krajnice, výměna kola, souprava" },
      { t: "list", items: [
        "Než vjedete na <b>krajnici</b>, přesvědčte se, že je dostatečně pevná. Nezpevněná část se může utrhnout a vozidlo se může převrátit.",
        "Při výměně <b>pravého předního kola</b> zajistěte <b>levé zadní kolo dvěma klíny</b> – jedním před kolem a jedním za kolem (úhlopříčně, kolo, které zůstává na zemi).",
        "Brzdná dráha <b>soupravy s brzděným přívěsem</b> je delší než samotného auta – ale <b>kratší</b> než soupravy s nebrzděným přívěsem stejné hmotnosti.",
        "Při zapojování soupravy nejdřív <b>závěsné zařízení</b>, potom <b>elektrickou zásuvku</b>. Přípojné vozidlo je přívěs i návěs."
      ] },
      { t: "figure", svg: figChocks, caption: "Výměna pravého předního kola: klíny před a za levým zadním kolem." },
      { t: "examples", codes: ["RP2210038", "RP2303032", "RP0605392"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Motocykl
   * ===================================================================== */
  T("safe.motorcycle", {
    summary: "Na motocyklu rozhoduje pohled, plynulost a výstroj: <b>dívat se tam, kam chcete jet</b>, zatáčky projíždět pod mírným plynem a vždy s přilbou.",
    laws: ["§ 6 a § 9 zákona 361/2000 Sb. (přilba, ochrana zraku, spolujezdec)", "§ 34 zákona 361/2000 Sb. (vlečení)"],
    blocks: [
      { t: "facts", items: [
        { k: "12 let", v: "mladšího spolujezdce motocykl vozit nesmí" },
        { k: "stupačky", v: "spolujezdec na ně musí dosáhnout nohama" },
        { k: "přilba", v: "nasazená a připevněná, schváleného typu" },
        { k: "4×", v: "odstředivá síla při dvojnásobné rychlosti" }
      ] },
      { t: "h", text: "Pohled a zatáčky" },
      { t: "list", items: [
        "Při <b>vyhýbání se překážce</b> se díváte <b>dopředu, kam chcete jet</b> – ne na překážku. Při <b>otáčení</b> se díváte <b>do směru, kam se otáčíte</b>.",
        "Zatáčku projíždějte <b>pod mírným, rovnoměrným plynem</b> – tak, aby nebylo nutné v zatáčce přidávat ani brzdit. Ne s vymáčknutou spojkou, ne s přibrzďováním předního kola.",
        "V zatáčce zůstávají <b>obě nohy na stupačkách</b>.",
        "<b>Pravotočivá zatáčka</b>: najíždějte do <b>levé části svého pruhu</b> – větší poloměr a dřív vidíte do zatáčky.",
        "<b>Levotočivá zatáčka</b>: tělem <b>nepřesahujte podélnou čáru souvislou</b> (ani do protisměru).",
        "Čím vyšší rychlost, tím víc musí být motocykl v zatáčce <b>naklopen</b>."
      ] },
      { t: "figure", svg: figMotoLine, caption: "Pravotočivá zatáčka: vjezd v levé části vlastního pruhu (souvislou čáru nepřekročit), vrchol u pravého okraje, plynulý výjezd." },
      { t: "h", text: "Brzdění a smyk" },
      { t: "list", items: [
        "Musíte-li brzdit v nájezdu do zatáčky: <b>přední i zadní brzdou, postupně a výrazně menší silou</b> než při jízdě rovně.",
        "Smyku předního kola předejdete <b>odbrzděním předního kola ještě před naklopením</b>.",
        "Před zastavením <b>nejdřív dobrzdit</b>, teprve pak položit nohu na zem.",
        "Ke smyku v zatáčce vedou <b>vadné tlumiče</b>, k pádu <b>olej na vozovce</b> a <b>vodorovné dopravní značení</b>."
      ] },
      { t: "callout", kind: "warn", html: "<b>Za mokra</b> je vodorovné značení (přechody, čáry) <b>výrazně kluzké</b> – žádné prudké zrychlení, brzdění, náklon ani změna směru. <b>Mokrá dlažba</b> = vyšší riziko smyku, pádu a blokování kol. Když začne pršet, čekejte <b>kluzkou vrstvu</b> na vozovce. Velkou kaluží projeďte <b>výrazně pomaleji s nohama na stupačkách</b>. V <b>horkém dni</b> může být asfalt rozměklý." },
      { t: "h", text: "Výstroj a bezpečnost" },
      { t: "table", head: ["", "Motocykl"], rowHeads: true, rows: [
        ["Pasivní bezpečnost", "přilba, ochranná bunda, rukavice, ochranné kalhoty, pevná kotníková obuv"],
        ["Aktivní bezpečnost", "kvalitní pneumatiky s dostatečným dezénem, asistenční systémy, čistá světla a zrcátka"]
      ] },
      { t: "list", items: [
        "Povinná je <b>přilba</b> schváleného typu a <b>ochrana zraku</b> (brýle nebo štít), pokud tím není snížena bezpečnost jízdy.",
        "Ochranný oděv (rukavice, boty, bunda) zákon nepřikazuje, ale <b>výrazně snižuje zdravotní následky nehody</b> – na každé silnici, nejen na dálnici."
      ] },
      { t: "callout", kind: "trap", html: "<b>Vlečení:</b> motocykl <b>bez postranního vozíku</b> ani <b>moped</b> se nesmí vléci ani užít jako vlečné vozidlo. Motocykl <b>s postranním vozíkem</b> smí obojí." },
      { t: "examples", codes: ["RP2306039", "RP2306005", "RP0606234"] },
      { t: "examples", n: 3 }
    ]
  });

  /* =====================================================================
   * Nákladní vozidla a autobusy
   * ===================================================================== */
  T("safe.heavy", {
    summary: "Velká vozidla mají <b>rozsáhlé mrtvé úhly</b>, delší brzdnou dráhu a jsou citlivá na náklad a vítr. Řidič odpovídá za náklad i za cestující.",
    laws: ["§ 52 zákona 361/2000 Sb. (náklad)", "zákon 111/1994 Sb. o silniční dopravě", "nařízení (ES) č. 561/2006 (doba řízení)"],
    blocks: [
      { t: "h", text: "Mrtvé úhly" },
      { t: "p", html: "Řidič kamionu nebo autobusu sedí vysoko a vlevo. <b>Vpravo vedle kabiny, těsně před ní a za vozidlem</b> nevidí ani se zrcátky. Při odbočování vpravo je v ohrožení cyklista, který stojí vedle kabiny." },
      W("blind-spots"),
      { t: "h", text: "Vzduchotlaké brzdy a souprava" },
      { t: "list", items: [
        "U <b>parkovací brzdy s pružinovým válcem</b> brzdí pružina, <b>odbrzdění zajišťuje tlakový vzduch</b> v brzdovém válci. Když vzduch unikne, vozidlo se zabrzdí.",
        "Brzdná dráha soupravy s brzděným přívěsem je delší než samotného vozidla, ale kratší než s nebrzděným přívěsem stejné hmotnosti.",
        "Zapojování: nejdřív <b>závěsné zařízení</b>, pak elektrické spojovací zařízení.",
        "Výměna pravého předního kola: <b>levé zadní kolo dvěma klíny</b> (před a za kolem)."
      ] },
      { t: "h", text: "Náklad" },
      { t: "list", items: [
        "<b>Přetížené vozidlo</b> se může stát neovladatelným – zkušenost na tom nic nezmění. Přetížení předejdete <b>kontrolním vážením</b> (ne „pohledem na pneumatiky“).",
        "Sypký náklad nakládejte <b>rovnoměrně</b> po celé ložné ploše. Nerovnoměrný náklad <b>překročí dovolené zatížení náprav</b>.",
        "Při převozu sypkého materiálu dbejte na <b>odlétávající částice</b>.",
        "V zatáčce působí na náklad <b>odstředivá síla</b> – nedostatečně upevněný se posune nebo vysype.",
        "Vozidlo s vysokou plachtou je nejcitlivější na boční vítr, když je <b>prázdné</b>.",
        "<b>Nebezpečný náklad (ADR)</b>: vozidlo musí mít <b>oranžové výstražné tabulky</b>. Protiprávní je převážet zboží, které k přepravě není povoleno."
      ] },
      { t: "h", text: "Řidič autobusu a cestující" },
      { t: "list", items: [
        "Řidič volí způsob a rychlost jízdy tak, aby <b>neohrozil bezpečnost a pohodlí cestujících</b> (plynule, bez prudkého brzdění).",
        "Cestující musí <b>dbát pokynů a příkazů řidiče</b>.",
        "Kvůli nevidomým zastavte u <b>signálního pásu z reliéfní dlažby</b> – podle něj poznají místo nástupu.",
        "V obci s omezeným výhledem jeďte jen takovou rychlostí, abyste <b>bezpečně zastavili</b>."
      ] },
      { t: "callout", kind: "law", html: "<b>Bezpečnostní přestávku</b> musí řidič nákladního vozidla (např. 16 t) zařadit nejpozději <b>po 4,5 hodinách</b> nepřetržitého řízení." },
      { t: "table", head: ["Pojem", "Význam"], rowHeads: true, rows: [
        ["Silniční doprava pro cizí potřeby", "mezi dopravcem a zákazníkem vzniká <b>závazkový vztah</b>, jehož předmětem je přeprava osob, věcí nebo zvířat"],
        ["Silniční linková osobní doprava", "<b>pravidelná</b> přeprava na určené trase s nástupem a výstupem na <b>předem určených zastávkách</b>"],
        ["Mezinárodní silniční doprava", "výchozí a cílové místo leží ve <b>dvou různých státech</b>, nebo část jízdy vede přes jiný stát"]
      ] },
      { t: "examples", codes: ["RP0810008", "RP0605561", "RP0606218"] },
      { t: "examples", n: 3 }
    ]
  });
})(typeof window !== "undefined" ? window : globalThis);
