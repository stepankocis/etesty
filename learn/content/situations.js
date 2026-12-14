/* learn/content/situations.js – témata okruhu „Schopnost řešení dopravních situací“ (agent intersection).
 * Za každou otázku tohoto okruhu jsou 4 body. Vše ověřeno proti správným odpovědím v questions.json (kódy v textu). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  /** Cizí widget vložíme jen tehdy, když už je zaregistrovaný (jinak blok vynecháme). */
  function opt(name, extra) {
    if (!L.widgets[name]) return null;
    var b = { t: "widget", name: name };
    if (extra) for (var k in extra) b[k] = extra[k];
    return b;
  }
  function blocks(list) { return list.filter(Boolean); }

  /* ------------------------------------------------------------------ */
  L.topic("sit.intersection", {
    summary: "Obrázkové otázky „v jakém pořadí projedou vozidla“ mají vždy stejné řešení: <b>maják → hlavní silnice → pravá ruka → kdo odbočuje vlevo, čeká</b>. Kdo se s nikým nekříží, jede současně.",
    laws: ["§ 21 zákona 361/2000 Sb. (odbočování)", "§ 22 zákona 361/2000 Sb. (křižovatka)", "§ 41 zákona 361/2000 Sb. (přednostní jízda)", "vyhláška 294/2015 Sb. (P2, P4, P6, tvar křižovatky)"],
    blocks: blocks([
      { t: "facts", items: [
        { k: "1. maják", v: "vozidlo s modrým majákem a sirénou pustíš vždy první" },
        { k: "2. hlavní", v: "vozidla na hlavní silnici mají přednost před vedlejší" },
        { k: "3. zprava", v: "mezi rovnocennými: dávám přednost vozidlu zprava" },
        { k: "4. vlevo čeká", v: "kdo odbočuje vlevo, pustí protijedoucí (rovně i vpravo)" }
      ] },
      { t: "h", text: "Postup krok za krokem" },
      { t: "list", ordered: true, items: [
        "Najdi <b>vozidlo z výhledu</b> (to jsi ty) a prohlédni si <b>značky u všech ramen</b>: „Hlavní pozemní komunikace“ (P2), „Dej přednost v jízdě!“ (P4), „Stůj, dej přednost v jízdě!“ (P6) a dodatkovou tabulku s <b>tvarem křižovatky</b> (silná čára = hlavní silnice). Semafor, který nesvítí nebo bliká žlutě, jako by nebyl – platí značky.",
        "<b>Směr jízdy</b> poznáš podle blinkrů. Pozor na zrcadlení: u protijedoucího auta, které míří k tobě, bliká levý blinkr <b>na pravé straně obrázku</b>. Bez blinkru jede rovně (nebo pokračuje po hlavní).",
        "Vozidlo s právem přednostní jízdy (modrý maják + siréna) pusť první – všichni ostatní čekají (RP0808008).",
        "Nejdřív projedou vozidla na <b>hlavní silnici</b>. Mezi sebou: kdo odbočuje vlevo, pouští protijedoucího. Na <b>lomené</b> hlavní silnici mezi sebou platí <b>pravá ruka</b> (RP0605519, RP0605541).",
        "Potom vozidla z <b>vedlejších</b> silnic – mezi sebou opět pravá ruka a „vlevo čeká“.",
        "Kdo nemusí nikomu z čekajících dávat přednost, jede. Vozidla, jejichž cesty se nekříží (typicky <b>protijedoucí rovně</b>, nebo jeden rovně a protijedoucí vpravo), jedou <b>současně</b> – i když je jeden na hlavní a druhý na vedlejší (RP0605455, RP0605520, RP0605543).",
        "Na konci si odpověď ověř: každý, kdo jede dřív než ty, ti musí přijíždět zprava, z hlavní silnice, nebo jet proti tobě, když odbočuješ vlevo."
      ] },
      { t: "widget", name: "intersection-trainer" },
      { t: "h", text: "Hlavní silnice rovně a lomená" },
      { t: "p", html: "Když hlavní silnice <b>zatáčí</b> (tabulka s tvarem křižovatky ukazuje lomenou silnou čáru), vozidla na hlavní silnici mezi sebou neřeší „kdo odbočuje“, ale <b>kdo má koho zprava</b>. Řidič, který po lomené hlavní pokračuje, dává <b>znamení o změně směru</b> (RP2110017). Stejně se mezi sebou řídí i vozidla na vedlejších ramenech." },
      { t: "signs", codes: ["P2", "P4", "P6"] },
      { t: "widget", name: "priority-sandbox" },
      { t: "callout", kind: "trap", html: "Na hlavní silnici máš přednost před vedlejší, ale <b>ne před protijedoucím na hlavní</b>, když odbočuješ vlevo (RP0605018, RP2110030 – tramvaj jedoucí v protisměru projede před tebou)." },
      { t: "callout", kind: "trap", html: "Pořadí <b>příjezdu</b> ani rychlost nehrají roli – rozhodují jen pravidla (RP0605062, RP0606311)." },
      { t: "callout", kind: "trap", html: "<b>Tramvaj</b> nemá na křižovatce automaticky přednost. Bez značek pro ni platí pravá ruka jako pro auto a tramvaj odbočující vlevo pouští protijedoucí auto (RP2202018). Odbočuješ-li ale vlevo přes koleje, dáváš přednost tramvaji jedoucí v obou směrech (RP2110023)." },
      { t: "callout", kind: "tip", html: "Přijedou-li na křižovatku bez značek vozidla <b>ze všech čtyř stran</b>, každý má někoho zprava – vznikne zablokování a řidiči se musí dohodnout. V pískovišti výše si to můžeš vyzkoušet." },
      { t: "callout", kind: "warn", html: "Do křižovatky nevjíždíš, pokud bys v ní musel zastavit. Výjimka: když v ní zastavíš, protože dáváš přednost při odbočování vlevo nebo pouštíš chodce na přechodu (RP0606113)." },
      { t: "examples", codes: ["RP0605519", "RP0605135", "RP0605454"] },
      { t: "examples", n: 3 }
    ])
  });

  /* ------------------------------------------------------------------ */
  L.topic("sit.overtaking", {
    summary: "Cyklistu předjížděj s bočním odstupem <b>nejméně 1,5 m</b> (kde je nejvyšší dovolená rychlost do 30 km/h <b>nejméně 1 m</b>). Kvůli tomu smíš přejet i souvislou čáru – ale jen s rozhledem a nikdy na přechodu.",
    laws: ["§ 17 zákona 361/2000 Sb. (předjíždění)", "vyhláška 294/2015 Sb. (V1a – podélná čára souvislá)"],
    blocks: blocks([
      { t: "facts", items: [
        { k: "1,5 m", v: "nejmenší boční odstup při předjíždění cyklisty (RP2509007)" },
        { k: "1 m", v: "kde je nejvyšší dovolená rychlost nejvýše 30 km/h (RP2306025)" },
        { k: "souvislá", v: "při předjíždění cyklisty ji přejet smíš (RP2306030)" },
        { k: "přechod", v: "na něm a těsně před ním nepředjíždíš (RP2306033)" }
      ] },
      { t: "widget", name: "cyclist-passing" },
      { t: "h", text: "Jak vyhodnotit obrázek s předjížděním" },
      { t: "list", ordered: true, items: [
        "Je to vůbec předjíždění? Cyklista ve <b>vyhrazeném jízdním pruhu</b> pro cyklisty předjížděn není – zákonný odstup 1,5 m / 1 m se nevyžaduje, jen zvýšená opatrnost (RP2306010, RP2403003, RP2306031).",
        "Mám <b>rozhled</b> na celou vzdálenost potřebnou k předjetí? Bez něj předjíždět nesmíš – ani cyklistu (RP1006015).",
        "Nejsem na <b>přechodu pro chodce, přejezdu pro cyklisty</b> nebo bezprostředně před nimi (RP1108020)? Na křižovatce se nepředjíždí, kromě jízdy po hlavní silnici (RP0606283).",
        "Udržím <b>boční odstup</b> 1,5 m (1 m v „třicítce“)? Pokud se kvůli tomu dostanu přes souvislou čáru, je to v pořádku (RP2306009, RP2306036).",
        "Dávám <b>znamení o změně směru</b> při vyjetí i zařazení zpět (RP2509024)."
      ] },
      opt("overtaking-check"),
      { t: "callout", kind: "trap", html: "Odstup <b>kolem 50 cm nestačí</b> nikdy – cyklista může zakolísat nebo vybočit (RP0606322). Chytáky v odpovědích nabízejí i „2 m“ – zákonné minimum je 1,5 m." },
      { t: "callout", kind: "trap", html: "Odpověď „nesmí předjet, protože by musel přejet souvislou čáru“ je u cyklisty <b>špatně</b>. Vodorovná značka podélná čára souvislá se smí přejet právě při předjíždění cyklisty (RP2205007)." },
      { t: "callout", kind: "tip", html: "Předvídej: protijedoucí předjíždějící auto je obvykle větší riziko než cyklisté vpředu (RP2509028). Při objíždění zaparkovaných aut počítej s otevřenými dveřmi a dej blinkr (RP2202027, RP2509027)." },
      { t: "examples", codes: ["RP2306025", "RP2509007", "RP2306030"] },
      { t: "examples", n: 3 }
    ])
  });

  /* ------------------------------------------------------------------ */
  L.topic("sit.railway-tram", {
    summary: "Před železničním přejezdem jezdi <b>nejvýše 30 km/h</b> (50 m před ním i na něm); <b>50 km/h</b> jen při přerušovaném bílém světle. Tramvaj nesmíš při vjíždění na tramvajový pás omezit.",
    laws: ["§ 28 a § 29 zákona 361/2000 Sb. (železniční přejezd)", "§ 21 zákona 361/2000 Sb. (odbočování)", "§ 13 a § 15 zákona 361/2000 Sb. (tramvajový pás, jízda podél tramvaje)"],
    blocks: blocks([
      { t: "facts", items: [
        { k: "30 km/h", v: "50 m před přejezdem a na něm, když nesvítí bílé světlo (RP0606243)" },
        { k: "50 km/h", v: "při přerušovaném bílém světle zabezpečovacího zařízení (RP0605515)" },
        { k: "STOP", v: "před přejezdem se značkou P6 vždy zastav (RP2403044)" },
        { k: "vpravo", v: "podél tramvaje se jezdí vpravo, vlevo jen se značkou „Objíždění tramvaje“" }
      ] },
      { t: "h", text: "Železniční přejezd v obrázku" },
      { t: "list", ordered: true, items: [
        "Svítí <b>přerušované bílé</b> světlo? Smíš jet až 50 km/h (RP0605514). Nesvítí-li nebo přejezd není zabezpečen, nejvýše 30 km/h – 35 km/h už je přestupek (RP0606240).",
        "Svítí <b>červená</b> světla nebo se spouštějí závory? Na přejezd nevjíždíš (RP0604208).",
        "Je u přejezdu <b>„Stůj, dej přednost v jízdě!“</b>? Zastavit musíš vždy, i když vlak nevidíš (RP2407003).",
        "Za přejezdem musí být pro tvé vozidlo místo – na přejezdu se nezastavuje."
      ] },
      opt("railway-crossing"),
      { t: "h", text: "Tramvaj na křižovatce a na pásu" },
      { t: "list", items: [
        "Odbočuješ-li vlevo přes koleje, pustíš tramvaj jedoucí <b>v obou směrech</b> – protijedoucí i tu, která jede za tebou (RP2110023, RP2110030, RP2202021).",
        "Tramvaj odbočující vlevo naopak dává přednost tobě, když jedeš rovně proti ní (RP2202018). Tramvaj na vedlejší silnici dává přednost vozidlům na hlavní (RP1011001).",
        "Na tramvajový pás smíš vjet, ale <b>tramvaj nesmíš omezit</b> (RP0604231). Oddělený tramvajový pás přejíždíš jen příčně a také bez omezení tramvaje (RP0606305).",
        "Přes tramvajový pás se smíš i <b>otočit</b>, pokud to značky nezakazují (RP2202019) – ale nikdy ne na přechodu pro chodce (RP2407007).",
        "Tramvaj stojící v zastávce bez ostrůvku: <b>zastav</b> a pokračuj, až cestující neohrozíš (RP0606099).",
        "Podél tramvaje se jezdí vpravo; objíždět ji vlevo smíš jen se značkou „Objíždění tramvaje“ (RP2210006)."
      ] },
      { t: "callout", kind: "trap", html: "Chodec <b>nesmí</b> vstoupit na přechod před přijíždějící tramvaj (RP2407023) a řidič tramvaje nemá povinnost zastavit před přechodem jako auto (RP1108015)." },
      { t: "callout", kind: "trap", html: "U přejezdu mimo obec se v otázkách liší rychlost podle toho, zda <b>svítí bílé světlo</b> (50 km/h) nebo ne (30 km/h) – dívej se na výstražník (RP0606239 vs. RP0606241)." },
      { t: "examples", codes: ["RP0606243", "RP2110023", "RP0604231"] },
      { t: "examples", n: 3 }
    ])
  });

  /* ------------------------------------------------------------------ */
  L.topic("sit.pedestrians", {
    summary: "Chodci, který <b>zjevně hodlá přejít</b> po přechodu, musíš umožnit nerušené a bezpečné přejití. Zastavilo-li před přechodem vozidlo vedle tebe, zastav také. U dětí, nevidomých a autobusů v zastávce předvídej.",
    laws: ["§ 5 zákona 361/2000 Sb. (povinnosti řidiče)", "§ 54 zákona 361/2000 Sb. (chodec na přechodu)", "§ 17 zákona 361/2000 Sb. (zákaz předjíždění u přechodu)"],
    blocks: blocks([
      { t: "facts", items: [
        { k: "zastav", v: "když chodec zjevně hodlá přejít po přechodu (RP2306001)" },
        { k: "vedle stojí", v: "zastavilo-li vozidlo v sousedním pruhu, zastav i ty (RP2509010)" },
        { k: "bílá hůl", v: "nevidomý mává holí ve směru přecházení (RP2306002)" },
        { k: "nepředjíždět", v: "na přechodu a bezprostředně před ním (RP2509025)" }
      ] },
      { t: "h", text: "Na co se dívat v obrázku" },
      { t: "list", ordered: true, items: [
        "Je u přechodu chodec, který <b>zjevně chce přejít</b> (stojí na kraji, vykročil, nevidomý mává holí)? Musíš zpomalit, případně zastavit.",
        "Stojí v sousedním pruhu vozidlo před přechodem? Neobjížděj ho – může zakrývat chodce. <b>Musíš zastavit</b> také (RP2407004).",
        "Odbočuješ na zelenou? Chodci jdoucí ve volném směru po přechodu mají přednost (RP0606458, RP0606358).",
        "Autobus v zastávce: počítej s chodci, kteří vyběhnou zpoza něj (RP2205005, RP2509029).",
        "Děti u silnice: zpomal a buď připraven brzdit (RP0605422). Nevidomého chodce sleduj i na chodníku (RP2306003)."
      ] },
      { t: "callout", kind: "trap", html: "Chodec <b>nemá absolutní přednost</b>. Před vstupem na přechod se musí přesvědčit, že může přejít, a nesmí vstoupit těsně před jedoucí vozidlo (RP2210008, RP2306006, RP2403043). Ty ho ale přesto nesmíš ohrozit." },
      { t: "callout", kind: "trap", html: "Cyklista po přechodu <b>nejede</b> – po přechodu pro chodce se kolo vede (RP2509023). Cyklista starší 10 let nesmí jet po chodníku (RP2407002)." },
      { t: "callout", kind: "tip", html: "V obci chodci nemusí mít reflexní prvky – v šeru je vidíš pozdě, přizpůsob rychlost (RP2202001)." },
      opt("vision-field"),
      { t: "examples", codes: ["RP2306001", "RP2509010", "RP2306002"] },
      { t: "examples", n: 3 }
    ])
  });

  /* ------------------------------------------------------------------ */
  L.topic("sit.other", {
    summary: "Ostatní obrázky a videa testují <b>předvídání</b>: kruhový objezd, řazení do pruhů, záchranářská ulička, zaparkovaná auta a počasí. Správná odpověď bývá ta nejopatrnější, která zároveň nikoho zbytečně neblokuje.",
    laws: ["§ 4 a § 5 zákona 361/2000 Sb. (předvídavost)", "§ 22 zákona 361/2000 Sb. (kruhový objezd)", "§ 12 a § 41 zákona 361/2000 Sb. (pruhy, záchranářská ulička)"],
    blocks: blocks([
      { t: "h", text: "Kruhový objezd" },
      { t: "list", items: [
        "Je-li u vjezdu značka <b>„Dej přednost v jízdě!“</b>, vjíždějící pouští vozidla na objezdu (RP2403042).",
        "<b>Bez této značky</b> platí pravá ruka – vozidlo, které na objezd vjíždí, přijíždí zprava a má přednost před vozidlem na objezdu (RP2202033, RP2202034, RP2303004)."
      ] },
      { t: "h", text: "Řazení a chyby v jízdních pruzích" },
      { t: "list", items: [
        "Zařadíš-li se do špatného odbočovacího pruhu, jeď podle něj a udělej si zajížďku – necouvej a nepřejížděj (RP0808005, RP0808007).",
        "Vznikne-li kolona, utvoř ihned <b>uličku pro vozidla s právem přednostní jízdy</b> – nečekej, až přijedou (RP2205001, RP1401159).",
        "Vozidlo s majákem a sirénou má přednost i na křižovatce – nevjížděj do ní (RP0808008)."
      ] },
      opt("rescue-lane"),
      opt("zipper-merge"),
      { t: "h", text: "Předvídání v obci i mimo ni" },
      { t: "list", items: [
        "U zaparkovaných aut počítej s otevřením dveří a s vyjíždějícím vozidlem (RP2509027, RP2407001).",
        "Červené směrové sloupky upozorňují na výjezdy zemědělské techniky (RP2210004).",
        "Ve zhoršeném počasí počítej s překážkami a chybami ostatních (RP2210002), prodluž odstup aspoň o 1 sekundu (RP2210026).",
        "Z obytné zóny vyjíždíš s přednostním právem všech ostatních – dáváš přednost všem (RP2210003)."
      ] },
      { t: "callout", kind: "trap", html: "Nákladní vozidlo smí při odbočování vpravo kvůli svým rozměrům vybočit vlevo – to není přestupek (RP2210010). Počítej s tím a nevjížděj mu do cesty." },
      { t: "callout", kind: "tip", html: "U otázek „jaké riziko je nejzávažnější“ hledej účastníka, který se pohybuje proti pravidlům nebo nečekaně – koloběžka na přechodu, protijedoucí předjíždějící auto (RP2306011, RP2509028)." },
      { t: "examples", codes: ["RP2403042", "RP0808005", "RP2205001"] },
      { t: "examples", n: 3 }
    ])
  });
})(typeof window !== "undefined" ? window : globalThis);
