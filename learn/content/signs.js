/* learn/content/signs.js – vlastník: agent signs. Výklad svislých dopravních značek. */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  L.topic("signs.warning", {
    summary: "Trojúhelník s červeným okrajem jen <b>varuje</b> – nic nezakazuje ani nepřikazuje. V testu rozhoduje přesný symbol a formulace u něj.",
    laws: ["vyhláška 294/2015 Sb.", "§ 4 a § 18 zákona 361/2000 Sb."],
    blocks: [
      { t: "widget", name: "sign-shapes" },
      { t: "h", text: "Zatáčky, sklon a stav vozovky" },
      { t: "signs", codes: ["A1a", "A1b", "A2a", "A2b", "A5a", "A5b", "A6a", "A6b", "A7a", "A7b", "A8", "A24"] },
      { t: "list", items: [
        "U dvojité zatáčky rozhoduje směr <b>první</b> zatáčky – symbol čtěte zdola nahoru.",
        "<b>A 5a / A 5b</b> udávají <b>skutečný nejvyšší podélný sklon</b> vozovky v procentech.",
        "<b>A 8</b> Nebezpečí smyku: hrozí <b>i za neztížených povětrnostních podmínek</b>.",
        "<b>A 7a</b> (dva hrboly) = nerovnost vozovky, <b>A 7b</b> (jeden hrb) = zpomalovací práh. Samotný práh na místě značí modrá IP 2."
      ] },
      { t: "h", text: "Lidé, zvířata a jiná nebezpečí" },
      { t: "signs", codes: ["A4", "A9", "A10", "A11", "A12b", "A13", "A14", "A15", "A16", "A17", "A18", "A19", "A22", "A23", "A27", "A28"] },
      { t: "callout", kind: "trap", html: "<b>A 10</b> nestojí před každým semaforem – jen tam, kde by ho řidič nečekal nebo ho včas neviděl. <b>A 19</b> není stezka pro cyklisty. <b>A 27</b> označuje místo nehody, ne „úsek častých nehod“. <b>A 25</b> upozorňuje, že tramvaj křižuje váš směr; sama přednost neupravuje." },
      { t: "callout", kind: "trap", html: "Výstražné symboly patří do trojúhelníku <b>hrotem nahoru</b>. Obrácený trojúhelník se symbolem větrného rukávu v testu má správnou odpověď „značka <b>neexistuje</b>“." },
      { t: "h", text: "Železniční přejezd" },
      { t: "signs", codes: ["A29", "A30", "A31a", "A31b", "A31c", "A32a", "A32b"] },
      { t: "facts", items: [
        { k: "240 m", v: "návěstní deska se třemi pruhy" },
        { k: "160 m", v: "se dvěma pruhy" },
        { k: "80 m", v: "s jedním pruhem" }
      ] },
      { t: "p", html: "<b>Plot</b> = přejezd se závorami, <b>lokomotiva</b> = bez závor. Musíte-li před přejezdem zastavit, zastavíte <b>před výstražným křížem</b>." },
      { t: "widget", name: "sign-quiz", opts: { cats: ["A"] } },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("signs.priority", {
    summary: "Značky P určují, kdo má na křižovatce nebo v úzkém místě přednost. <b>P 4</b> a <b>P 6</b> platí jen pro <b>nejbližší křižovatku</b>.",
    laws: ["vyhláška 294/2015 Sb.", "§ 22 a § 76 zákona 361/2000 Sb."],
    blocks: [
      { t: "signs", codes: ["P1", "P2", "P3", "P4", "P6", "P7", "P8"] },
      { t: "table", head: ["Značka", "Co pro vás znamená"], rowHeads: true, rows: [
        ["P 1", "Jste na hlavní, vedlejší vám dává přednost."],
        ["P 2 / P 3", "Hlavní pozemní komunikace / její konec."],
        ["P 4", "Dáte přednost na nejbližší křižovatce."],
        ["P 6 STOP", "Vždy zastavíte (na čáře, jinak tam, odkud máte rozhled) a dáte přednost."],
        ["P 7 (kulatá)", "Dáte přednost protijedoucím."],
        ["P 8 (čtverec)", "Máte přednost před protijedoucími – ti smějí vjet, jen když se s vámi mohou bezpečně vyhnout."]
      ] },
      { t: "h", text: "Tvar křižovatky na tabulce" },
      { t: "signs", codes: ["E2b"] },
      { t: "p", html: "Tlustá čára ukazuje, kudy vede hlavní silnice. Stáčí-li se a vy ji sledujete, <b>odbočujete</b> – dejte to najevo směrovkou." },
      { t: "callout", kind: "trap", html: "Jsou-li u značky v provozu <b>světelné signály</b>, řídíte se jimi – mají před značkou přednost. <b>A 3</b> (křížek v trojúhelníku) přednost neupravuje: platí pravidlo pravé ruky. Přednost neupravují ani <b>IP 1</b> Okruh a <b>A 4</b>." },
      { t: "widget", name: "sign-pairs", opts: { cats: ["P"] } },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("signs.prohibitory", {
    summary: "Bílý kruh s červeným okrajem <b>zakazuje nebo omezuje</b>. Hlídejte, pro koho zákaz platí, co se měří (okamžitá × největší povolená hodnota) a kde končí.",
    laws: ["vyhláška 294/2015 Sb.", "§ 18, § 25 a § 27 zákona 361/2000 Sb."],
    blocks: [
      { t: "h", text: "Zákazy vjezdu" },
      { t: "signs", codes: ["B1", "B2", "B3", "B4", "B5", "B7", "B8", "B11", "B12", "B32", "B33"] },
      { t: "list", items: [
        "<b>B 3</b> (jen auto): motocykl bez postranního vozíku vjet smí. <b>B 11</b> (auto a motocykl): nesmí žádné motorové vozidlo.",
        "<b>B 8</b> zakazuje jízdu na kole – vést ho smíte.",
        "<b>B 32</b> „Průjezd zakázán“: dovnitř smíte, máte-li v úseku cíl (např. zaparkovat), ne si zkrátit cestu nebo objet kolonu."
      ] },
      { t: "h", text: "Hmotnost a rozměry" },
      { t: "signs", codes: ["B13", "B14", "B15", "B16", "B17"] },
      { t: "table", head: ["Značka", "Co se posuzuje"], rowHeads: true, rows: [
        ["B 4 s údajem hmotnosti", "<b>Největší povolená</b> hmotnost; u soupravy součet. 3 300 + 2 000 kg nesmí pod „3,5 t“."],
        ["B 13 / B 14", "<b>Okamžitá</b> hmotnost vozidla či soupravy / připadající na nápravu."],
        ["B 15", "Okamžitá šířka <b>včetně nákladu a zpětných zrcátek</b>."],
        ["B 16", "Okamžitá výška včetně nákladu."],
        ["B 17", "Okamžitá délka včetně nákladu; u soupravy celá. 5 m + 6 m je přes „8 m“."]
      ] },
      { t: "h", text: "Rychlost, předjíždění, odbočování" },
      { t: "signs", codes: ["B20a", "B20b", "B21a", "B21b", "B22a", "B23a", "B24a", "B24b", "B25", "B26", "B27"] },
      { t: "list", items: [
        "<b>B 21a</b> zakazuje předjíždět vlevo motorové vozidlo (kromě motocyklu bez vozíku). <b>B 22a</b> platí jen pro nákladní automobily nad 3 500 kg.",
        "Přenosná <b>B 20a</b> na vozidle pohyblivého pracoviště platí <b>100 m</b> za (posledním) vozidlem.",
        "<b>B 26</b> ukončí zákazy pro <b>jedoucí</b> vozidla (rychlost, předjíždění) – zákaz zastavení ani stání ne."
      ] },
      { t: "h", text: "Zastavení a stání" },
      { t: "signs", codes: ["B28", "B29", "E8a", "E8c"] },
      { t: "p", html: "<b>Křížek (B 28)</b>: nesmíte zastavit ani stát. <b>Jedna čára (B 29)</b>: nesmíte stát, krátce zastavit k nastoupení, vystoupení, naložení nebo složení smíte. Je-li pod B 28 tabulka <b>Konec úseku</b>, zakázáno je <b>před</b> značkou a za ní už zastavit smíte." },
      { t: "h", text: "Kde zákaz končí" },
      { t: "widget", name: "sign-validity" },
      { t: "callout", kind: "trap", html: "<b>B 20a</b> končí na nejbližší křižovatce (nebo značkou) – vyústění <b>polní či lesní cesty ji neukončuje</b>. Zónové značky (IZ) naopak platí přes křižovatky až ke konci zóny." },
      { t: "widget", name: "sign-pairs", opts: { cats: ["B"] } },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("signs.mandatory", {
    summary: "Modrý kruh <b>přikazuje</b>: směr jízdy, stezku, nejnižší rychlost nebo výbavu. Konec příkazu je přeškrtnutý červeně.",
    laws: ["vyhláška 294/2015 Sb."],
    blocks: [
      { t: "h", text: "Směr a objíždění" },
      { t: "signs", codes: ["C1", "C2a", "C2b", "C2c", "C2d", "C2e", "C2f", "C3a", "C4a", "C4c"] },
      { t: "list", items: [
        "<b>C 2</b> platí na nejbližší křižovatce, <b>C 3</b> už v místě značky, <b>C 4</b> ukazuje, z které strany objet překážku.",
        "<b>C 1</b> sama přednost neupravuje. Spolu s <b>P 4</b> dáváte vozidlům na kruhovém objezdu přednost; zastavit musíte jen tehdy, když ji musíte dát."
      ] },
      { t: "h", text: "Stezky" },
      { t: "signs", codes: ["C7a", "C8a", "C9a", "C10a", "C11a"] },
      { t: "h", text: "Rychlost a zimní provoz" },
      { t: "signs", codes: ["C6a", "C6b", "C5a", "C15a"] },
      { t: "facts", items: [
        { k: "≥ 30", v: "modrý kruh: nejnižší rychlost, pokud to provoz dovolí" },
        { k: "2", v: "nejméně dvě hnací kola se sněhovými řetězy (C 5a)" },
        { k: "4 mm", v: "dezén zimních pneu vozidla do 3,5 t pod C 15a" }
      ] },
      { t: "callout", kind: "trap", html: "<b>C 15a</b> platí <b>bez ohledu na datum a počasí</b>, ne jen od 1. listopadu do 31. března. <b>C 5a</b> je příkaz, ne doporučení." },
      { t: "widget", name: "sign-quiz", opts: { cats: ["C"] } },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("signs.information", {
    summary: "Modré čtverce a obdélníky <b>informují</b>. Zónové značky (IZ) ale mění pravidla pro celé území až do značky konce.",
    laws: ["vyhláška 294/2015 Sb.", "§ 39 až § 39b zákona 361/2000 Sb."],
    blocks: [
      { t: "h", text: "Zónové značky" },
      { t: "signs", codes: ["IZ1a", "IZ2a", "IZ3a", "IZ4a", "IZ5a", "IZ6a", "IZ8a", "IZ10a"] },
      { t: "table", head: ["Kde", "Nejvýše", "Pamatujte"], rowHeads: true, rows: [
        ["Obec (IZ 4a)", "50 km/h", "Pokud jiná značka nestanoví jinak."],
        ["Silnice pro motorová vozidla v obci (IZ 2a)", "80 km/h", "Mimo obec 110 km/h (auto do 3,5 t)."],
        ["Dálnice (IZ 1a)", "130 km/h", "Vozidlo do 3,5 t a autobus."],
        ["Obytná a pěší zóna", "20 km/h", "Stát jen na parkovišti (zastavit smíte), chodci po celé šířce."]
      ] },
      { t: "p", html: "Zóna platí <b>až ke značce konce</b>, ne jen do nejbližší křižovatky. Za koncem sdílené zóny už její pravidla neplatí." },
      { t: "h", text: "Provoz a parkování" },
      { t: "signs", codes: ["IP1", "IP2", "IP4a", "IP4b", "IP5", "IP6", "IP7", "IP10a", "IP11a", "IP12", "IP13b", "IP13d", "IP13e", "IP13f", "IP32"] },
      { t: "list", items: [
        "<b>P + R</b> = dál hromadnou dopravou, <b>K + R</b> = jen vystoupit a nastoupit, <b>P + D</b> = dál spolujízdou.",
        "<b>IP 5</b> (modrý čtverec s číslem) rychlost jen doporučuje.",
        "V jednosměrce (<b>IP 4a</b>) se couvá, jen je-li to nezbytné.",
        "<b>IP 12</b> s tabulkou „PO–PÁ, s parkovacím oprávněním“: mimo uvedenou dobu (třeba v sobotu) tu smíte bezplatně parkovat i bez oprávnění."
      ] },
      { t: "h", text: "Katalog informativních značek" },
      { t: "widget", name: "sign-explorer", opts: { cats: ["IP", "IZ", "IS", "IJ"] } },
      { t: "examples", n: 3 }
    ]
  });

  L.topic("signs.additional", {
    summary: "Dodatková tabulka <b>upřesňuje nebo omezuje</b> značku, pod kterou je. Sama o sobě nic neznamená.",
    laws: ["vyhláška 294/2015 Sb."],
    blocks: [
      { t: "signs", codes: ["E2b", "E3a", "E4", "E7b", "E8a", "E8b", "E8c", "E8d", "E9", "E12a", "E13", "E14"] },
      { t: "table", head: ["Tabulka", "Říká"], rowHeads: true, rows: [
        ["E 3a „150 m“", "Za jakou vzdálenost značka začne platit (u výstrahy, kde je nebezpečí)."],
        ["E 4", "Jak dlouhý je úsek, kde značka platí."],
        ["E 7b (šipka)", "Směr k místu, ke kterému se značka vztahuje."],
        ["E 8a / 8b / 8c", "Začátek / průběh / konec úseku."],
        ["E 8d (šipka a délka)", "Úsek platnosti."],
        ["E 12a", "V jednosměrce jedou cyklisté v protisměru – nesmíte je ohrozit."],
        ["E 13", "Text či symbol: doba, komu platí, výjimka."]
      ] },
      { t: "callout", kind: "trap", html: "Zákaz vjezdu s tabulkou „1500 m“ znamená, že zákaz <b>následuje za 1500 m</b> – ne že úsek je 1500 m dlouhý." },
      { t: "widget", name: "sign-explorer", opts: { cats: ["E"] } },
      { t: "examples", n: 3 }
    ]
  });
})(typeof window !== "undefined" ? window : globalThis);
