/* learn/content/misc.js – vlastník: agent misc.
 * Témata: veh.* (podmínky provozu vozidel), law.* (související předpisy), aid.* (zdravotnická příprava).
 * Zdroj pravdy: správné odpovědi v questions.json; čísla ověřena ve znění zákonů 361/2000 Sb., 56/2001 Sb.
 * a 30/2024 Sb. (stav 2024/2025). Štítek <span class="mi-grp">C, D</span> = fakt jen pro některé skupiny. */
(function () {
  "use strict";
  var L = window.Learn;
  if (!L) return;
  function grp(t) { return '<span class="mi-grp" title="Týká se skupin ' + t + '">' + t + "</span>"; }
  function art(name, o) { return function (ctx) { return window.MiscArt && window.MiscArt[name] ? window.MiscArt[name](o || {}) : null; }; }

  /* ===================== PODMÍNKY PROVOZU VOZIDEL ===================== */

  L.topic("veh.inspection", {
    summary: "Pravidelná technická prohlídka (STK) má pevné lhůty podle druhu vozidla. První se počítá od <b>prvního zaregistrování</b>, každá další od <b>dne provedení</b> té předchozí. Termín ukazuje kontrolní nálepka na zadní tabulce.",
    laws: ["§ 40 zákona 56/2001 Sb.", "§ 47–52 zákona 56/2001 Sb.", "vyhláška 211/2018 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "4 + 2 roky", v: "osobní automobil: první STK do 4 let od registrace, pak každé 2 roky" },
        { k: "6 + 4 roky", v: "motocykl a nebrzděný přívěs do 750 kg" },
        { k: "1 + 1 rok", v: "nákladní nad 3,5 t, autobusy, taxi, vozidla s majákem, půjčovny" },
        { k: "30 dní", v: "jak dlouho smí jezdit vozidlo s <b>vážnou</b> závadou" }
      ] },
      { t: "p", html: "Lhůta se počítá <b>ode dne prvního zaregistrování</b> vozidla a potom vždy <b>ode dne provedení</b> předchozí pravidelné prohlídky. Když jedete na STK o pár měsíců dřív, další termín se posune dopředu. Neplatí tedy, že by se termíny počítaly od výroby nebo prodeje vozidla." },
      { t: "widget", name: "inspection-timeline" },
      { t: "h", text: "Co znamená výsledek prohlídky" },
      { t: "table", head: ["Zjištění", "Vozidlo je…", "Co dál"], rowHeads: true, rows: [
        ["Bez závad nebo jen <b>lehké</b> závady", "technicky způsobilé", "lehké závady musí provozovatel odstranit"],
        ["<b>Vážná</b> závada", "způsobilé jen <b>30 dnů</b> od zápisu výsledku prohlídky", "do 30 dnů přistavit k opakované prohlídce s odstraněnou závadou"],
        ["<b>Nebezpečná</b> závada", "technicky <b>nezpůsobilé</b>, nesmí se v provozu používat", "STK odstraní nálepku, vozidlo se odtáhne, opraví a přistaví znovu"]
      ] },
      { t: "callout", kind: "trap", html: "Technicky nezpůsobilé je vozidlo, které pro závady <b>bezprostředně ohrožuje bezpečnost</b> provozu. Nemá to nic společného s tím, kolik měsíců zbývá do další STK, ani se spotřebou paliva. A „technicky způsobilé“ neznamená „bez jediné závady“: <b>lehké závady</b> způsobilost nevylučují." },
      { t: "h", text: "Kontrolní nálepka" },
      { t: "list", items: [
        "Nálepku lepí STK na <b>zadní</b> tabulku registrační značky.",
        "Proděravěním se na ní vyznačí <b>rok a měsíc</b>, do kterého platí osvědčení o technické způsobilosti (den se nevyznačuje).",
        "Technická prohlídka je <b>kontrola technického stavu</b>, činnosti ústrojí a zařízení vozidla ve stanici STK. Není to „kontrola vylepení nálepky“."
      ] },
      { t: "figure", svg: art("stickerFigure"), caption: "Vlastní nákres kontrolní nálepky: proražený otvor vnějšího kruhu = měsíc, ve vnitřním kruhu = rok. Tato nálepka platí do <b>ledna 2025</b>." },
      { t: "callout", kind: "tip", html: "V testové otázce s fotografií nálepky je proražený rok, který je už v minulosti. Nálepka proto neplatí – správná odpověď je <b>„Ne“</b>. Vždy porovnejte proražený rok a měsíc s dnešním datem; samotná barva nebo vzhled nálepky nic neznamená." },
      { t: "h", text: "Kdo, co a jak" },
      { t: "list", items: [
        "K pravidelné prohlídce může vozidlo přistavit <b>kdokoli, komu je vozidlo svěřeno</b>, nemusí to být vlastník ani provozovatel.",
        "STK smí při prohlídce <b>jednoduše seřídit světlomety</b>. Brzdy, řízení, nápravy ani řídicí funkce motoru neseřizuje.",
        "Mají-li brzdy závady, které zjevně znemožňují účinně zastavit, vozidlo <b>nesmí do provozu</b>, smí však být <b>vlečeno na tyči</b>. „Opatrně dojet do servisu“ není dovoleno.",
        "Na výzvu policisty musí řidič podrobit vozidlo <b>technické silniční kontrole</b>. Najde-li se vážná nebo nebezpečná závada, náklady kontroly platí <b>řidič</b>."
      ] },
      { t: "examples", codes: ["RP2210013", "RP0606076", "RP0605452"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("veh.registration", {
    summary: "Každé registrované vozidlo, i nový přívěs za osobní auto, má svou registrační značku. Tabulka musí být na místě určeném výrobcem, čitelná a nezakrytá. Přestavba vozidla a historická vozidla mají svá pravidla.",
    laws: ["zákon 56/2001 Sb.", "vyhláška 343/2014 Sb.", "vyhláška 341/2014 Sb."],
    blocks: [
      { t: "h", text: "Tabulka registrační značky" },
      { t: "list", items: [
        "Vlastník nebo provozovatel ji umístí <b>do místa určeného konstrukcí vozidla</b>, nikoli „kamkoli na příď nebo záď“.",
        "Upevní ji tak, aby se <b>při běžném provozu neztratila</b>. Zákon nepožaduje, aby vydržela i vážnou nehodu, ani nepředepisuje šrouby či nýty.",
        "Na tabulce ani <b>v její těsné blízkosti</b> nesmí být nápisy nebo obrázky, které by zhoršily čitelnost nebo rozlišitelnost značky.",
        "Zakrytá zadní značka (nosičem kol, nákladem, špínou) je protiprávní, a to i za dobré viditelnosti."
      ] },
      { t: "figure", svg: art("plateFigure"), caption: "Zadní tabulka musí zůstat celá viditelná a čitelná. Nálepku STK na ni lepí stanice technické kontroly." },
      { t: "h", text: "Přípojná vozidla (B, C, D)" },
      { t: "list", items: [
        "Nová přípojná vozidla za osobní automobil <b>podléhají registraci</b>.",
        "Po registraci mají <b>vlastní přidělenou registrační značku</b>, ne stejnou jako tažné vozidlo."
      ] },
      { t: "h", text: "Přestavba vozidla" },
      { t: "p", html: "Přestavba je <b>změna nebo úprava podstatných částí mechanismu nebo konstrukce</b> provozovaného vozidla. Oprava náhradními díly, výměna dílu za náhradní díl ani doplnění schválené výbavy přestavbou nejsou." },
      { t: "h", text: "Historické vozidlo" },
      { t: "list", items: [
        "Je to vozidlo <b>zapsané v registru historických a sportovních vozidel</b>, kterému byl vydán <b>průkaz historického vozidla</b>.",
        "Nesmí se používat k <b>podnikání ani k běžnému dennímu užívání</b>. Jinak na silnici smí, povolení policie nepotřebuje."
      ] },
      { t: "callout", kind: "trap", html: "Stáří samo nerozhoduje: ne každé vozidlo starší 15 nebo 20 let je historické. Rozhoduje zápis v registru a průkaz historického vozidla." },
      { t: "h", text: "Elektrokoloběžka (A, B)" },
      { t: "p", html: "Bez řidičského oprávnění smíte řídit elektrokoloběžku s konstrukční rychlostí nejvýše <b>25 km/h</b>." },
      { t: "examples", codes: ["RP0606406", "RP0606244", "RP0812005"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("veh.equipment", {
    summary: "Dezén musí mít aspoň <b>1,6 mm</b> (moped 1,0 mm). V zimních podmínkách se vyžadují zimní pneumatiky s 4 mm (nad 3,5 t 6 mm). Na vozidle smí svítit jen předepsaná a povolená světla a do nádrže patří jen palivo předepsané výrobcem.",
    laws: ["vyhláška 341/2014 Sb.", "§ 40a zákona 361/2000 Sb.", "zákon 56/2001 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "1,6 mm", v: "nejmenší hloubka hlavních drážek dezénu (všechna vozidla kromě mopedů)" },
        { k: "1,0 mm", v: "mopedy" },
        { k: "4 mm", v: "zimní pneumatiky, vozidla do 3,5 t, na všech kolech" },
        { k: "6 mm", v: "zimní pneumatiky nad 3,5 t, na hnacích nápravách" }
      ] },
      { t: "widget", name: "tyre-tread" },
      { t: "h", text: "Kdy je potřeba zimní výbava" },
      { t: "list", items: [
        "Od <b>1. listopadu do 31. března</b>, když je na silnici souvislá vrstva sněhu, led nebo námraza, nebo když se to dá podle počasí během jízdy čekat. Platí pro auta, autobusy a nákladní vozidla (kategorie M a N).",
        "Za značkou <b>Zimní výbava</b> (C15a) platí stejné podmínky <b>bez ohledu na datum</b> i na aktuální nebo předpokládané počasí.",
        "Neplatí to pro náhradní kolo použité k nouzovému dojetí."
      ] },
      { t: "callout", kind: "trap", html: "Za značkou Zimní výbava není správně odpověď „4 mm jen od 1. 11. do 31. 3.“. Značka platí <b>bez ohledu na datum</b>. A pro letní pneumatiky neexistuje zvláštní hodnota pro nákladní vozidla (např. 2 mm): hranice je <b>1,6 mm</b> pro všechna vozidla kromě mopedů." },
      { t: "h", text: "Pneumatiky a kola" },
      { t: "list", items: [
        "Na téže nápravě musí být <b>shodné pneumatiky</b>, tedy stejného rozměru, konstrukce, druhu dezénu a značky.",
        "Pneumatiky s <b>protiskluzovými hroty</b> jsou zakázány všem vozidlům kromě vozidel záchranné služby, a to i v zimě a na horách.",
        grp("B, C, D") + " Náhradní kolo (kromě kola pro nouzové dojetí) musí být nahuštěno aspoň na <b>nejvyšší</b> tlak předepsaný pro pneumatiky vozidla.",
        grp("B, C, D") + " Má-li auto <b>indikaci defektu a sadu pro opravu</b> pneumatiky bez demontáže, náhradní kolo mít nemusí."
      ] },
      { t: "h", text: "Světla" },
      { t: "list", items: [
        "Na vozidle smějí být jen světla <b>předepsaná a povolená</b> pro jeho kategorii. Jiná se použít nesmějí, a to ani „když nikoho neobtěžují“ nebo kvůli tuningu.",
        "Měnit barvu světla je <b>zakázáno</b>, ať už jinou žárovkou, nebo přestříkáním.",
        "Přední mlhovky lze dodatečně namontovat, jen pokud montáž splňuje <b>mezinárodní technický předpis</b>.",
        grp("C") + " Zvláštní výstražné světlo <b>oranžové</b> barvy se smí užít, jen když by jízda nebo pracovní činnost vozidla mohla ohrozit bezpečnost provozu."
      ] },
      { t: "h", text: "Výbava a paliva" },
      { t: "list", items: [
        grp("A, B, C, D") + " Povinnou výbavu musíte mít ve vozidle <b>při každé jízdě</b>, nejen při cestě na STK.",
        "Jako palivo se smí používat jen pohonné hmoty <b>předepsané výrobcem</b> motoru. Výrobce je <b>předepisuje</b>, ne jen doporučuje. Nižší oktanové číslo ani nekvalitní palivo nejsou dovoleny.",
        grp("C, D") + " Nádoby na záložní palivo musí být provedeny tak, aby palivo <b>nevytékalo v žádné poloze</b>."
      ] },
      { t: "examples", codes: ["RP0606395", "RP0606394", "RP0606393"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("veh.combinations", {
    summary: "U soupravy vždy rozhodují hmotnosti z technického průkazu tažného vozidla. Okamžitá hmotnost soupravy ani přívěsu je nesmí překročit. Když přívěs zakrývá výhled, je potřeba doplňková zrcátka.",
    laws: ["vyhláška 341/2014 Sb.", "vyhláška 209/2018 Sb.", "§ 80a zákona 361/2000 Sb."],
    blocks: [
      { t: "figure", svg: art("massFigure"), caption: "Tři různé hmotnosti. Pro skupiny řidičského oprávnění se počítá <b>největší povolená</b> hmotnost, při jízdě nesmí okamžitá hmotnost přesáhnout limity z technického průkazu." },
      { t: "h", text: "Spojování vozidel (B, C, D)" },
      { t: "list", items: [
        "Okamžitá hmotnost jízdní soupravy <b>nesmí být větší</b> než největší povolená hmotnost soupravy stanovená při schválení tažného vozidla.",
        "U <b>nebrzděného přívěsu do 750 kg</b> nesmí okamžitá hmotnost přívěsu překročit hodnotu pro nebrzděné přívěsy, kterou uvádí technický průkaz a osvědčení o registraci <b>konkrétního tažného vozidla</b>. Žádná zvláštní značka „Jiné nebezpečí“ se na přívěs nedává.",
        "Když přívěs znemožní řádný výhled vnějšími zrcátky, musí mít tažné vozidlo <b>doplňková zpětná zrcátka</b> s větším vyložením nebo jiné zařízení, které výhled zajistí.",
        "Tažné zařízení s <b>odnímatelnou koulí</b> (bez nářadí): kouli sundejte vždy, když ji <b>nevyužíváte</b> k připojení přívěsu nebo jiného zařízení."
      ] },
      { t: "callout", kind: "trap", html: "Pro skupinu řidičského oprávnění se <b>nesčítají provozní ani okamžité hmotnosti</b>. Rozhoduje <b>největší povolená hmotnost</b> obou vozidel podle technického průkazu, i když je přívěs zrovna prázdný." },
      { t: "widget", name: "license-groups", opts: { preset: "carHeavy" } },
      { t: "h", text: "Přívěs a STK" },
      { t: "p", html: "Nebrzděný přívěs do 750 kg jede na první STK do <b>6 let</b> od registrace a pak každé <b>4 roky</b>. Větší přívěsy za osobní auto (do 3,5 t) mají stejné lhůty jako osobní auto: 4 roky a pak každé 2 roky." },
      { t: "h", text: "Autobusy (D)" },
      { t: "p", html: "Do největší povolené délky autobusu se <b>započítává</b> i odnímatelná výbava, například schránka na lyže." },
      { t: "examples", codes: ["RP0606367", "RP0606474", "RP0606368"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ===================== SOUVISEJÍCÍ PŘEDPISY ===================== */

  L.topic("law.license-groups", {
    summary: "Skupina řidičského oprávnění se určuje podle <b>největší povolené hmotnosti</b>, <b>počtu míst</b> a podle přívěsu. B: do 3 500 kg a 8 míst kromě řidiče. C: nad 3 500 kg. D: víc než 8 míst kromě řidiče. Přívěs nad 750 kg obvykle znamená „+E“.",
    laws: ["§ 80a zákona 361/2000 Sb.", "§ 81 zákona 361/2000 Sb.", "§ 83 zákona 361/2000 Sb.", "§ 91 zákona 361/2000 Sb."],
    blocks: [
      { t: "widget", name: "license-groups" },
      { t: "h", text: "Přehled skupin" },
      { t: "table", head: ["Skupina", "Co opravňuje řídit", "Věk"], rowHeads: true, rows: [
        ["AM", "mopedy (konstrukční rychlost 25–45 km/h), lehké čtyřkolky do 45 km/h", "15"],
        ["A1", "motocykly do 125 cm³, do 11 kW a do 0,1 kW/kg; tříkolky do 15 kW", "16"],
        ["A2", "motocykly do <b>35 kW</b> a do 0,2 kW/kg (ne upravené z motocyklu s víc než dvojnásobným výkonem)", "18"],
        ["A", "všechny motocykly; tříkolky nad 15 kW", "24 (20 po 2 letech s A2)"],
        ["B", "do <b>3 500 kg</b> a nejvýše <b>8 míst kromě řidiče</b>; přívěs do 750 kg, nebo těžší, je-li souprava do 3 500 kg", "18 (17 s mentorem)"],
        ["B + kód 96", "„rozšířený rozsah“ B: přívěs nad 750 kg, souprava do <b>4 250 kg</b>", "18"],
        ["B+E", "vozidlo skupiny B + přívěs do 3 500 kg", "18"],
        ["C1", "3 500–7 500 kg, nejvýše 8 míst kromě řidiče; přívěs do 750 kg", "18"],
        ["C1+E", "C1 + přívěs nad 750 kg, nebo B + přívěs nad 3 500 kg; souprava do 12 000 kg", "18"],
        ["C", "nad 3 500 kg, nejvýše 8 míst kromě řidiče; přívěs do 750 kg", "21"],
        ["C+E", "C + přívěs nad 750 kg", "21"],
        ["D1", "nejvýše 16 míst kromě řidiče a délka do 8 m; přívěs do 750 kg", "21"],
        ["D", "víc než 8 míst kromě řidiče (také trolejbus); přívěs do 750 kg", "24"],
        ["D1+E, D+E", "D1 nebo D + přívěs nad 750 kg", "21 / 24"],
        ["T", "traktory a samojízdné pracovní stroje (s přívěsem)", "17"]
      ] },
      { t: "p", html: "Základní věk podle § 83. Profesní řidiči mohou za zákonných podmínek získat C už v 18 a D v 21 nebo 23 letech." },
      { t: "h", text: "Co v sobě skupiny zahrnují" },
      { t: "list", items: [
        "Každá skupina kromě T opravňuje i k řízení vozidel skupiny <b>AM</b>.",
        "A2 zahrnuje A1. A zahrnuje A1 a A2. C zahrnuje C1 a T. D zahrnuje D1.",
        "C+E zahrnuje B+E a C1+E. D+E zahrnuje B+E a D1+E.",
        "C, C1, D, D1 i B+E lze udělit jen držiteli skupiny <b>B</b>. Trolejbus smí řídit jen držitel skupiny <b>D</b>.",
        "B opravňuje také k řízení motocyklů skupiny A1 <b>s automatickou převodovkou</b> (§ 81 odst. 1). S běžným motocyklem s manuální převodovkou vám B nestačí."
      ] },
      { t: "callout", kind: "trap", html: "<b>Místa se počítají včetně řidiče, ale limit je „kromě řidiče“.</b> Vozidlo s 9 místy včetně řidiče (8 + řidič) a hmotností 3 350 kg je skupina B. Vozidlo s 10 místy už B ani C nestačí, potřebujete D1 nebo D, i kdybyste vezli jen pět lidí." },
      { t: "callout", kind: "trap", html: "Auto 2 500 kg + přívěs 1 800 kg = souprava 4 300 kg. To je víc než 4 250 kg, takže kód 96 nestačí a potřebujete <b>B+E</b>. Auto 2 050 kg + přívěs 1 650 kg = 3 700 kg: se samotným B <b>nesmíte</b>, i kdyby provozní hmotnosti dávaly méně." },
      { t: "callout", kind: "tip", html: "K <b>C</b> i <b>D</b> smíte připojit přívěs <b>nejvýše 750 kg</b>. Autobus s přívěsem na kola o hmotnosti 900 kg už vyžaduje <b>D+E</b>, nákladní auto s přívěsem 1 000 kg vyžaduje C+E (případně C1+E)." },
      { t: "examples", codes: ["RP2303018", "RP2310001", "RP0606320"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("law.license-docs", {
    summary: "Řidičský průkaz vydává a eviduje <b>obecní úřad obce s rozšířenou působností</b> (ORP). Tam hlaste změny údajů do 5 pracovních dnů a ztrátu, odcizení, poškození nebo zničení průkazu neprodleně. Průkaz platí 10 let, se skupinami C a D 5 let.",
    laws: ["§ 110 zákona 361/2000 Sb.", "§ 113–118b zákona 361/2000 Sb.", "§ 87 zákona 361/2000 Sb.", "§ 83a zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "5 prac. dnů", v: "nahlásit změnu údajů v průkazu (např. příjmení) na ORP" },
        { k: "neprodleně", v: "ohlásit ztrátu, odcizení, poškození nebo zničení průkazu na ORP" },
        { k: "10 let", v: "platnost řidičského průkazu (5 let, pokud obsahuje C1, C, D1, D a jejich +E)" },
        { k: "max. 1", v: "platný řidičský průkaz" }
      ] },
      { t: "callout", kind: "trap", html: "Úřad je vždy <b>obecní úřad obce s rozšířenou působností</b>, ne dopravní ani obecní policie. Lhůta pro změnu údajů je <b>5 pracovních dnů</b>, ne 15 ani 20." },
      { t: "h", text: "Kdy je řidičský průkaz neplatný" },
      { t: "list", items: [
        "uplynula doba jeho platnosti,",
        "je poškozený tak, že <b>záznamy jsou nečitelné</b> (pouhé odření nebo prohnutí nevadí),",
        "jsou v něm <b>neoprávněné zápisy, změny, opravy nebo úpravy</b>. Do průkazu nesmíte nic zapisovat ani opravovat."
      ] },
      { t: "p", html: "Neplatný <b>není</b> průkaz jen proto, že byl zadržen, že k němu byl vydán mezinárodní průkaz nebo že je držitel ve výkonu trestu. Průkaz se nesmí brát jako <b>zástava</b> ani odebírat při vstupu do objektu." },
      { t: "h", text: "Mezinárodní řidičský průkaz a registr řidičů" },
      { t: "list", items: [
        "Mezinárodní řidičský průkaz vydá ORP <b>na žádost</b> držitele, ne automaticky s řidičským průkazem.",
        "Mezinárodní průkaz vydaný ČR <b>neopravňuje k řízení v ČR</b>, ani když jste ztratili svůj průkaz. Ani do něj nesmíte nic zapisovat.",
        "Registr řidičů vedou <b>obecní úřady obcí s rozšířenou působností</b>. Údaje z něj dostanete jen o sobě, ne o jiných lidech."
      ] },
      { t: "h", text: "Policie a průkaz" },
      { t: "list", items: [
        "Policista smí zadržet průkaz <b>jen v případech daných zákonem</b>, např. při podezření z jízdy pod vlivem alkoholu nebo drog, odmítnutí vyšetření, jízdy bez oprávnění, překročení rychlosti o 40 km/h v obci nebo 50 km/h mimo obec, nebo po nehodě s usmrcením či těžkou újmou na zdraví.",
        "Po dobu zadržení průkazu <b>nesmíte řídit</b> motorové vozidlo, ani s mezinárodním průkazem.",
        "Kauci od řidiče, který by se mohl vyhýbat řízení o přestupku, smí vybrat jen <b>policista</b>.",
        "Botičkou nebo odtahem smí policista zabránit v jízdě např. při <b>důvodném podezření z odcizení</b>, u vozidla, které <b>bezprostředně ohrožuje</b> ostatní kvůli technickému stavu, nebo po nepovoleném závodu na silnici."
      ] },
      { t: "h", text: "Zdravotní způsobilost" },
      { t: "list", items: [
        "Podmínky pro udělení oprávnění musíte splňovat <b>po celou dobu</b>, kdy ho držíte, ne jen při zkoušce.",
        "Kdo se v rozporu se zákonem nepodrobil pravidelné lékařské prohlídce a nemá platný posudek, je <b>zdravotně nezpůsobilý</b>. Žádná tolerance „do 6 měsíců“ neexistuje.",
        "Nezpůsobilý je např. ten, kdo má podle posudku poruchy chování ze <b>závislosti na alkoholu</b> nebo jiných psychoaktivních látkách. Pracovní neschopnost ani zdravotní postižení samy o sobě nezpůsobilost neznamenají.",
        "Pravidelné prohlídky: každý řidič od <b>70 let</b> nejméně jednou za 2 roky. " + grp("C, D") + " Profesní řidiči a řidiči nákladních vozidel a autobusů do 50 let každé 2 roky, po 50 letech každoročně."
      ] },
      { t: "callout", kind: "law", html: "Řízení s mentorem (L17) " + grp("B") + ": skupinu B lze udělit už v 17 letech. Do 18 let smí takový řidič jezdit jen s <b>mentorem</b> zapsaným v registru řidičů. Mentor má B déle než 10 let, posledních 5 let nepozbyl oprávnění a nemá zadržený průkaz ani žádné body." },
      { t: "examples", codes: ["RP0606039", "RP0605373", "RP0606015"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("law.points", {
    summary: "Za vybrané přestupky se zapisují body (2, 4 nebo 6). Při <b>12 bodech</b> pozbýváte řidičské oprávnění. O jeho vrácení můžete požádat nejdříve <b>po 1 roce</b>, po přezkoušení a s posudkem včetně dopravně psychologického vyšetření.",
    laws: ["§ 123a–123f zákona 361/2000 Sb.", "příloha zákona 361/2000 Sb.", "§ 87a zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "12 bodů", v: "pozbytí řidičského oprávnění" },
        { k: "1 rok", v: "nejdříve pak lze žádat o vrácení (od pozbytí oprávnění)" },
        { k: "−4 body", v: "po 12 měsících bez dalšího bodovaného přestupku" },
        { k: "−4 body", v: "za školení bezpečné jízdy (nejvýše 1× za rok)" }
      ] },
      { t: "widget", name: "points-meter" },
      { t: "h", text: "Co se stane při 12 bodech" },
      { t: "list", ordered: true, items: [
        "Úřad (ORP) vám to oznámí a vyzve vás k odevzdání průkazu do <b>5 pracovních dnů</b> od doručení oznámení. Uplynutím této lhůty oprávnění pozbýváte.",
        "O vrácení můžete požádat nejdříve <b>1 rok ode dne pozbytí</b> řidičského oprávnění. Pokud vám byl zároveň uložen delší zákaz řízení, až po jeho vykonání.",
        "K žádosti musíte doložit úspěšné <b>přezkoušení z odborné způsobilosti</b> a <b>posudek o zdravotní způsobilosti</b>, včetně <b>dopravně psychologického vyšetření</b>."
      ] },
      { t: "callout", kind: "trap", html: "Ne „půl roku“ a ne „od právní moci zákazu činnosti“. Ani výpis z karty řidiče nebo nová výuka v autoškole nestačí. Potřebujete <b>přezkoušení + zdravotní posudek + dopravně psychologické vyšetření</b>." },
      { t: "h", text: "Jak body mizí" },
      { t: "list", items: [
        "<b>12 měsíců</b> bez pravomocného trestu za bodovaný přestupek: odečtou se 4 body.",
        "<b>24 měsíců</b>: odečtou se další 4 body.",
        "<b>36 měsíců</b>: odečtou se všechny zbývající body.",
        "Během zákazu řízení tato doba neběží.",
        "Školení bezpečné jízdy: −4 body nejvýše jednou za kalendářní rok, a jen když nemáte víc než 10 bodů za přestupky ohodnocené méně než 6 body.",
        "Více přestupků projednaných ve <b>společném řízení</b>: zapíšou se jen body za ten nejzávažnější."
      ] },
      { t: "h", text: "Příklady bodovaných přestupků" },
      { t: "table", head: ["Body", "Přestupek (příklady z přílohy zákona)"], rowHeads: true, rows: [
        ["6", "alkohol nad 0,3 ‰ nebo drogy; odmítnutí vyšetření; nehoda s usmrcením nebo těžkou újmou; předjíždění, kde je zakázáno; vjetí na přejezd, kde je zakázáno; rychlost +40 v obci / +50 mimo obec; ohrožení chodce na přechodu"],
        ["4", "nedání přednosti v jízdě; telefon v ruce za jízdy; nepřipoutání nebo jízda bez přilby; dítě bez autosedačky; rychlost +20 v obci / +30 mimo obec; omezení chodce na přechodu; ujetí od nehody; jízda bez řidičského oprávnění"],
        ["2", "rychlost +10 km/h; nezastavení před přechodem, kde je to povinné; stání na vyhrazeném místě pro osoby se zdravotním postižením; řízení bez profesní způsobilosti"]
      ] },
      { t: "examples", codes: ["RP1108026", "RP1108028"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("law.insurance", {
    summary: "Pojištění odpovědnosti z provozu vozidla (povinné ručení) kryje škodu, kterou provozem vozidla způsobí <b>kdokoli</b>, kdo za ni odpovídá. Kdo vozidlo nepojistí, platí České kanceláři pojistitelů příspěvek za každý den. Poškozený nepojištěným vozidlem se obrací na ČKP.",
    laws: ["zákon 30/2024 Sb. (dříve 168/1999 Sb.)", "§ 2927 zákona 89/2012 Sb."],
    blocks: [
      { t: "figure", svg: art("insuranceFigure"), caption: "Kdo poškozenému zaplatí: běžně pojišťovna vozidla, které škodu způsobilo; u nepojištěného vozidla Česká kancelář pojistitelů (garanční fond)." },
      { t: "list", items: [
        "Pojištění se vztahuje na <b>každou osobu</b>, která odpovídá za škodu způsobenou provozem vozidla uvedeného ve smlouvě, tedy i na řidiče, kterému jste auto půjčili. Nejde jen o vlastníka, provozovatele nebo jejich rodinu.",
        "Provozovatel odpovídá za škodu vyvolanou <b>zvláštní povahou provozu</b> vozidla, nejen za škodu z porušení povinností.",
        "Když povinnost pojistit vozidlo nesplníte, platí vlastník nebo provozovatel České kanceláři pojistitelů <b>příspěvek do garančního fondu za každý den</b> bez pojištění, i když se nic nestalo. Pojištění se neuzavírá zpětně.",
        "Způsobí-li škodu <b>nepojištěné</b> vozidlo, uplatní poškozený nárok u <b>České kanceláře pojistitelů</b>. Ta pak peníze vymáhá po viníkovi."
      ] },
      { t: "callout", kind: "trap", html: "<b>Zelená karta</b> je mezinárodní osvědčení, že k vozidlu bylo uzavřeno pojištění odpovědnosti. Nepotvrzuje zaplacení dálničního ani ekologického poplatku a není to doklad o měření emisí." },
      { t: "examples", codes: ["RP2210031", "RP2210032", "RP1105001"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("law.roads", {
    summary: "Silnice je „sjízdná“, když umožňuje bezpečný pohyb vozidel <b>přizpůsobený jejímu stavebnímu a dopravně technickému stavu a povětrnostním situacím</b>. Za předvídatelné podmínky (sníh, provoz) odpovídá řidič. Rozměry vozidla se měří včetně nákladu.",
    laws: ["§ 2 a § 26–27 zákona 13/1997 Sb.", "zákon 361/2000 Sb.", "vyhláška 209/2018 Sb."],
    blocks: [
      { t: "h", text: "Druhy pozemních komunikací" },
      { t: "list", items: [
        "<b>dálnice</b> pro rychlou dálkovou dopravu motorovými vozidly,",
        "<b>silnice</b> I., II. a III. třídy,",
        "<b>místní komunikace</b> (ulice v obci),",
        "<b>účelové komunikace</b> (např. polní a lesní cesty, příjezdy k objektům)."
      ] },
      { t: "h", text: "Sjízdnost a závada ve sjízdnosti" },
      { t: "p", html: "Dálnice, silnice i místní komunikace jsou <b>sjízdné</b>, když umožňují bezpečný pohyb vozidel <b>přizpůsobený stavebnímu a dopravně technickému stavu komunikace a povětrnostním situacím a jejich důsledkům</b>. Rychlost a styl jízdy tedy přizpůsobuje řidič. Sjízdnost neznamená, že správce zaručí suchou a čistou vozovku." },
      { t: "p", html: "<b>Závada ve sjízdnosti</b> je taková změna, kterou řidič <b>nemůže předvídat</b>, ani když jede přizpůsobeně stavu komunikace a počasí. Například nečekaná díra nebo vylitý olej za horizontem." },
      { t: "callout", kind: "trap", html: "Uježděný sníh, hustý provoz nebo mlha <b>nejsou</b> závadou ve sjízdnosti. Tyto podmínky řidič předvídat může a musí. Stejně tak „dopravní zpravodajství o tom nemluvilo“ není argument." },
      { t: "h", text: "Sportovní akce" },
      { t: "p", html: "Zákaz účasti na sportovních a podobných akcích, které by mohly ohrozit bezpečnost provozu, platí na <b>dálnici, silnici i místní komunikaci</b>, a to celoročně. Výjimkou jsou akce povolené jako zvláštní užívání komunikace. Při podezření z nepovoleného závodu smí policista zabránit v jízdě <b>technickým prostředkem (botičkou) nebo odtahem</b>." },
      { t: "h", text: "Rozměry a hmotnosti (C, D, +E)" },
      { t: "list", items: [
        "Největší povolené rozměry vozidel a souprav se vztahují k vozidlům <b>včetně nákladu</b>.",
        grp("D") + " Do délky autobusu se počítá i odnímatelná výbava (např. schránka na lyže)."
      ] },
      { t: "examples", codes: ["RP1401135", "RP2403007", "RP1108030"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("law.professional", {
    summary: "Řidiči nákladních aut a autobusů zaznamenávají práci do tachografu pomocí <b>karty řidiče</b> a musí dodržovat dobu řízení a přestávky: nejvýše <b>4,5 hodiny</b> řízení a pak <b>45 minut</b> přestávka.",
    laws: ["nařízení (ES) 561/2006", "nařízení (EU) 165/2014", "§ 110a zákona 361/2000 Sb.", "zákon 247/2000 Sb.", "§ 87–87a zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "4,5 h", v: "nejdéle nepřetržitého řízení, pak přestávka" },
        { k: "45 min", v: "přestávka (lze rozdělit na 15 + 30 minut)" },
        { k: "9 h", v: "denní doba řízení (2× týdně až 10 h)" },
        { k: "56 / 90 h", v: "nejvíc za týden / za dva po sobě jdoucí týdny" }
      ] },
      { t: "figure", svg: art("driveTimeFigure"), caption: "Po 4,5 hodiny řízení musí následovat 45 minut přestávky. Přestávku lze rozdělit: nejdřív aspoň 15 minut, pak aspoň 30 minut." },
      { t: "list", items: [
        "Denní odpočinek je běžně aspoň <b>11 hodin</b> (zkrácený aspoň 9 hodin, nejvýše 3× mezi dvěma týdenními odpočinky).",
        "Pravidla platí hlavně pro nákladní vozidla nad 3,5 t (včetně přívěsu) a pro autobusy. Výjimky stanoví nařízení."
      ] },
      { t: "h", text: "Karta řidiče (C, D)" },
      { t: "list", items: [
        "O vydání karty řidiče (pro záznam doby řízení, přestávek a odpočinku) požádáte na <b>kterémkoli obecním úřadu obce s rozšířenou působností</b>, ne u zaměstnavatele ani na ministerstvu. Úřad ji vydá do 15 pracovních dnů.",
        "O <b>obnovu</b> požádejte u kteréhokoli takového úřadu nejpozději <b>15 pracovních dnů</b> před koncem platnosti karty.",
        "Kdo použije kartu vydanou <b>jiné osobě</b> nebo kartu nahlášenou jako ztracenou či odcizenou, spáchá přinejmenším přestupek. Hrozí <b>pokuta i zákaz činnosti řidiče velkého vozidla</b>."
      ] },
      { t: "h", text: "Doklady a zdraví profesních řidičů (C, D)" },
      { t: "list", items: [
        "Řidičský průkaz se skupinou C1, C, D1, D (i +E) platí <b>5 let</b>.",
        "Pravidelné lékařské prohlídky: do 50 let každé 2 roky, potom každoročně.",
        "Dopravně psychologické vyšetření (např. nákladní nad 7,5 t, autobusy): před zahájením činnosti, pak v 50 letech a dále každých 5 let.",
        "Kdo řídí bez <b>profesní způsobilosti</b>, dostane 2 body."
      ] },
      { t: "examples", codes: ["RP2403016", "RP2403017", "RP2403006"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ===================== ZDRAVOTNICKÁ PŘÍPRAVA ===================== */

  L.topic("aid.scene", {
    summary: "První pomoc musí poskytnout <b>každý</b>, kdo to může udělat bez nebezpečí pro sebe nebo jiné. Postup: vlastní bezpečí → zastavit masivní krvácení → vědomí → dýchání → volat <b>155</b> → resuscitace nebo péče o bezvědomí.",
    laws: ["§ 150–151 zákona 40/2009 Sb. (trestní zákoník)", "doporučení ERC 2021"],
    blocks: [
      { t: "facts", items: [
        { k: "155", v: "zdravotnická záchranná služba, volejte <b>jako první</b>" },
        { k: "112", v: "jednotné evropské číslo tísňového volání" },
        { k: "150 / 158", v: "hasiči / policie" },
        { k: "5 min", v: "bez dýchání a oběhu vznikají nevratné změny mozku" }
      ] },
      { t: "widget", name: "first-aid-flow" },
      { t: "h", text: "Povinnost pomoci" },
      { t: "list", items: [
        "Pomoc poskytuje <b>každý</b>, kdo to může udělat bez nebezpečí pro sebe nebo jiného. Nerozhoduje věk ani zdravotnické školení.",
        "Kdo pomoc neposkytne, riskuje <b>trestní stíhání</b>, a to včetně nepodmíněného trestu odnětí svobody. Přísněji se trestá řidič, který byl účastníkem nehody."
      ] },
      { t: "h", text: "Více zraněných" },
      { t: "p", html: "Jeden zraněný je v bezvědomí, druhý při vědomí silně krvácí. Nejdřív <b>zastavte masivní krvácení</b>, které zabíjí během minut. Potom zjistěte stav člověka v bezvědomí, <b>zavolejte 155</b> a zajistěte místo nehody. Nečekejte pasivně na sanitku." },
      { t: "callout", kind: "trap", html: "Zraněnému <b>nedávejte pít ani jíst</b>, ani když o to naléhavě žádá nebo si stěžuje na žízeň a bolest břicha. Může potřebovat operaci a mohl by mít vnitřní poranění." },
      { t: "examples", codes: ["RP1102024", "RP1102006", "RP0605237"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("aid.cpr", {
    summary: "Kdo je v bezvědomí a nedýchá, potřebuje okamžitě srdeční masáž: <b>30 stlačení : 2 vdechy</b>, frekvence asi <b>100 za minutu</b> (100–120), hloubka asi na šířku dvou palců. A hlavně <b>nepřerušovat</b>.",
    laws: ["doporučení ERC 2021", "Český červený kříž"],
    blocks: [
      { t: "facts", items: [
        { k: "30 : 2", v: "stlačení : vdechy" },
        { k: "≈ 100/min", v: "frekvence stlačení (ERC: 100–120/min)" },
        { k: "≈ 5 cm", v: "hloubka u dospělého, na šířku dvou palců (test: 4–5 cm)" },
        { k: "6–8/min", v: "vdechy z plic do plic, normálním objemem" }
      ] },
      { t: "widget", name: "cpr-trainer" },
      { t: "h", text: "Kdy a jak začít" },
      { t: "list", items: [
        "Masáž zahajte, když je člověk v <b>hlubokém bezvědomí a nedýchá</b> (nebo nedýchá normálně). Nehmatejte puls, laik ho spolehlivě nezjistí a jen ztrácí čas.",
        "Ruce dejte doprostřed hrudníku (na dolní polovinu hrudní kosti), paže propnuté, tlačte kolmo dolů a nechte hrudník vždy zcela vrátit.",
        "Rozhoduje <b>hloubka i frekvence</b> zároveň.",
        "Pokud zraněného nelze rychle vyprostit, masírujte i v <b>nevýhodné poloze</b>, třeba vsedě zaklíněného ve voze. Na pevnou podložku ho přesuňte, jen když to jde rychle.",
        "Když se vám opakovaně nedaří uvolnit dýchací cesty, po <b>3–4 pokusech</b> přestaňte a zahajte srdeční masáž.",
        "Při umělém dýchání vdechujte <b>normálně</b>, bez extrémního nádechu, asi po dobu 1 sekundy.",
        "Je-li po ruce automatizovaný externí defibrilátor (AED), zapněte ho a řiďte se jeho hlasovými pokyny."
      ] },
      { t: "callout", kind: "warn", html: "Nejdůležitější je resuscitaci <b>nepřerušovat</b> až do příjezdu záchranné služby, obnovení dýchání nebo vlastního vyčerpání. Přesný poměr 30 : 2 ani opakované kontroly pulsu nejsou důležitější. Když vdechy dělat nemůžete nebo nechcete, stlačujte bez přestávek." },
      { t: "callout", kind: "law", label: "Poznámka k hloubce", html: "Testové otázky uvádějí „asi 4–5 cm, tj. na šířku dvou palců“. Aktuální doporučení ERC pro dospělé uvádí <b>5–6 cm</b>. V testu volte 4–5 cm, ve skutečnosti tlačte raději razantně: asi 5 cm a víc, ne mělce." },
      { t: "callout", kind: "tip", html: "Motorkář v bezvědomí, který nedýchá: přilbu je potřeba sundat. Nejlépe <b>ve dvou</b>: jeden pevně drží hlavu, druhý přilbu opatrně sejme." },
      { t: "examples", codes: ["RP0904008", "RP1102014", "RP1102023"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("aid.unconscious", {
    summary: "Vědomí zjistíte oslovením a bolestivým podnětem (štípnutím do ušního lalůčku). Dýchací cesty uvolníte <b>mírným záklonem hlavy a předsunutím dolní čelisti</b>. Dýchání ověříte tak, že se skloníte k ústům: dech <b>slyšíte a cítíte</b> na tváři.",
    laws: ["doporučení ERC 2021", "Český červený kříž"],
    blocks: [
      { t: "h", text: "Tři kroky" },
      { t: "list", ordered: true, items: [
        "<b>Vědomí:</b> hlasitě oslovte, pak zkuste bolestivý podnět, třeba štípnutí do ušního lalůčku. Ostrý předmět ani posazování nepoužívejte.",
        "<b>Dýchací cesty:</b> mírně zakloňte hlavu a předsuňte dolní čelist vzhůru. Je-li třeba, vyčistěte ústa od zvratků, krve nebo cizích těles. Hlavu nepředklánějte a za jazyk netahejte.",
        "<b>Dýchání:</b> skloňte se k ústům a nosu. Dech musíte <b>slyšet a cítit</b> na své tváři (ERC: dívejte se, poslouchejte a cíťte nejdéle 10 s). Růžová barva kůže ani chybějící modrání nic spolehlivě nedokazují."
      ] },
      { t: "figure", svg: art("airwayFigure"), caption: "U člověka v bezvědomí ochabnou svaly a kořen jazyka zapadne do hrdla. Záklon hlavy a předsunutí dolní čelisti jazyk zvednou a vzduch projde do průdušnice. (Řez podle volného díla z Wikimedia Commons.)" },
      { t: "h", text: "Bezvědomí, ale dýchá" },
      { t: "p", html: "Udržujte <b>volné dýchací cesty</b> (záklon hlavy, předsunutí čelisti), zavolejte 155 a zraněného <b>nepřetržitě sledujte</b>. Když přestane dýchat, ihned zahajte resuscitaci. Pouhé zavolání sanitky nestačí a masáž u dýchajícího člověka se nedělá." },
      { t: "p", html: "Když začne <b>zvracet</b>, otočte mu hlavu na stranu a vyčistěte ústa. Hrozí, že zvratky vdechne. Když musíte odejít nebo nemůžete udržovat dýchací cesty rukama, uložte ho do <b>zotavovací (stabilizované) polohy</b>. U podezření na poranění páteře s ním hýbejte jen tolik, kolik je nutné k zajištění dýchání." },
      { t: "widget", name: "recovery-position" },
      { t: "h", text: "Další situace" },
      { t: "list", items: [
        "<b>Kolaps</b>: postižený upadá a ztrácí vědomí. <b>Zvedněte mu nohy</b> a zajistěte volné dýchací cesty. Resuscitace hned na začátku ani posazování správně nejsou.",
        "<b>Úraz hlavy</b>: i u drobného krvácení nejvíc hrozí <b>následné bezvědomí</b> při poranění mozku. Zraněného sledujte."
      ] },
      { t: "examples", codes: ["RP1102020", "RP1102021", "RP1102016"] },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("aid.injuries", {
    summary: "Masivní krvácení zastavte <b>okamžitě tlakem</b> (prsty, dlaní, složeným oblečením) a nečekejte na lékárničku. Cizí těleso nechte v ráně. Při podezření na poranění páteře hýbejte zraněným co nejméně. A nikdy nedávejte pít.",
    laws: ["doporučení ERC 2021 (první pomoc)", "Český červený kříž"],
    blocks: [
      { t: "h", text: "Masivní krvácení" },
      { t: "figure", svg: art("bleedFigure"), caption: "Přímý tlak na ránu: prsty, dlaní nebo složeným kusem oděvu. Hned, ještě než přinesete lékárničku." },
      { t: "list", items: [
        "<b>Okamžitě</b> krvácející místo stlačte prsty, dlaní nebo složeným kusem oděvu. Platí to i pro silné krvácení z <b>krku</b>.",
        "Nevracejte se k autu hledat obvazy, ztrácíte drahocenný čas. Obvaz přiložíte, až krvácení zvládnete.",
        "Masivní krvácení má přednost i před kontrolou dýchání druhého zraněného."
      ] },
      { t: "callout", kind: "trap", html: "Silně krvácející člověk při vědomí nepotřebuje umělé dýchání ani masáž. Potřebuje <b>tlak na ránu hned</b>." },
      { t: "h", text: "Cizí těleso v ráně" },
      { t: "p", html: "Zabodnuté těleso <b>ponechte v ráně</b>, protože může ucpávat cévu. Ošetřete krvácení kolem něj, těleso zafixujte, zajistěte životní funkce a zraněného sledujte." },
      { t: "h", text: "Páteř a zlomeniny" },
      { t: "list", items: [
        "Silná bolest zad, <b>brnění nebo necitlivost dolních končetin</b> ukazují na poranění <b>páteře</b>. Změna citlivosti značí i poranění míchy.",
        "Při podezření na poranění páteře <b>manipulujte co nejméně</b>, jen pokud je to nutné k zajištění životních funkcí (dýchání, resuscitace, zvracení). Úplná nehybnost za každou cenu ani volné hýbání nejsou správně.",
        "Zlomenina dolní končetiny u člověka při vědomí: <b>zavolejte pomoc</b>, případně zlomeninu stabilizujte (nejdřív volat, pak dlahovat) a do příjezdu záchranky sledujte vědomí a dýchání."
      ] },
      { t: "h", text: "Další zásady" },
      { t: "list", items: [
        "Zraněnému po nehodě <b>nedávejte pít ani jíst</b>, ani při žízni nebo bolesti břicha.",
        "Při <b>úrazu hlavy</b> nejvíc hrozí následné bezvědomí, ne viditelné krvácení ani zlomenina lebky.",
        "Chraňte zraněného před chladem (izotermická fólie z lékárničky) a uklidňujte ho.",
        "Přilbu motorkáře v bezvědomí, který nedýchá, sundávejte ve dvou."
      ] },
      { t: "examples", codes: ["RP1102019", "RP1102025", "RP1102027"] },
      { t: "examples", n: 3 }
    ]
  });
})();
