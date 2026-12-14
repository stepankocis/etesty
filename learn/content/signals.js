/* learn/content/signals.js – vlastník: agent signals.
 * Témata: signs.markings, signs.lights, signs.police, signs.devices.
 * Ověřeno proti správným odpovědím v questions.json (kódy otázek v komentářích). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  /* ------------------------------------------------------------------ */
  L.topic("signs.markings", {
    summary: "Čáry a symboly na vozovce řadí provoz do pruhů a říkají, kde smíte přejet, zastavit a stát. <b>Bílé</b> značení je stálé; <b>žlutá nebo oranžová</b> vyznačuje přechodnou úpravu (při opravách) a má přednost před bílým. Žluté čáry u okraje trvale znamenají zákaz zastavení nebo stání.",
    laws: ["příloha č. 8 vyhlášky 294/2015 Sb.", "§ 62 a § 64 zákona 361/2000 Sb.", "§ 76 zákona 361/2000 Sb.", "§ 25 a § 27 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "bílá", v: "stálé vodorovné značení" },
        { k: "žlutá / oranžová", v: "přechodná úprava (např. při opravách); trvale žluté jsou zákazy stání/zastavení a zastávky" },
        { k: "2 šipky", v: "minimální bezpečný odstup na značce „Bezpečný odstup“" },
        { k: "5 m", v: "před přechodem a přejezdem pro cyklisty nezastavujte" },
        { k: "3 m", v: "volný jízdní pruh, který musí zůstat při stání pro každý směr" }
      ] },
      { t: "widget", name: "road-markings" },
      { t: "h", text: "Podélné čáry" },
      { t: "list", items: [
        "<b>Přerušovaná</b> (V 2a) – smí se přejíždět. Hustší přerušovaná (V 2b) upozorňuje, že se blíží souvislá čára nebo nebezpečné místo.",
        "<b>Souvislá</b> (V 1a) – nepřejíždět a nepřesahovat ani nákladem. Výjimky: objíždění, odbočení na místo <b>mimo pozemní komunikaci</b> (garáž, dvůr, pole) nebo vjetí z něj a <b>předjíždění cyklisty</b>.",
        "<b>Souvislá + přerušovaná</b> (V 3) – platí ta čára, která je <b>blíž k vašemu pruhu</b>.",
        "<b>Vodicí čára</b> (V 4) vyznačuje okraj vozovky."
      ] },
      { t: "callout", kind: "trap", html: "Cyklistu smíte předjet i přes podélnou čáru souvislou – právě proto, abyste dodrželi předepsaný boční odstup (RP2306030, RP2306009). Přes souvislou čáru smíte odbočit do garáže u rodinného domu, ale <b>ne na parkoviště obchodního domu</b> – příjezd k němu je pozemní komunikace (RP2202032, RP2202031)." },
      { t: "h", text: "Čáry u obrubníku: zastavit, nebo stát?" },
      { t: "table", head: ["Značení", "Zastavit", "Stát"], rowHeads: true, rows: [
        ["Žlutá souvislá čára (V 12c)", "ne", "ne"],
        ["Žlutá přerušovaná čára (V 12d)", "ano (jen neprodleně vystoupit, naložit…)", "ne"],
        ["Žlutá klikatá čára (V 12a)", "ano", "ne"],
        ["Zastávka autobusu (V 11a)", "ne (kromě vozidel linky; s nápisem TAXI taxi)", "ne"],
        ["Žluté zkřížené čáry (V 12b)", "ne – a nevjíždějte, pokud plochu nemůžete hned opustit", "ne"],
        ["Šikmé rovnoběžné čáry (V 13)", "ne – kromě objíždění a příjezdu/odjezdu mimo komunikaci", "ne"],
        ["Vyhrazené parkoviště pro ZTP (V 10f)", "jen vozidlo s průkazem, které takovou osobu přepravuje", "totéž"]
      ] },
      { t: "callout", kind: "tip", html: "<b>Zastavit</b> = uvést vozidlo do klidu jen na dobu nutnou k neprodlenému nastoupení či vystoupení osob nebo naložení či složení nákladu. <b>Stát</b> = déle." },
      { t: "h", text: "Příčné čáry, přechody a přejezdy" },
      { t: "list", items: [
        "<b>Příčná čára souvislá</b> (V 5) – hranice křižovatky a místo, kde se zastavuje (např. na červenou).",
        "<b>Čára s nápisem STOP</b> (V 6b) – zde musíte zastavit (patří ke značce „Stůj, dej přednost v jízdě!“). Bez čáry zastavíte tam, odkud máte náležitý rozhled.",
        "<b>Přechod pro chodce</b> (V 7a) – chodce nesmíte ohrozit ani omezit, na přechodu a bezprostředně před ním nepředjíždějte. Symbol trojúhelníku s chodcem na vozovce předem upozorňuje na přechod.",
        "<b>Místo pro přecházení</b> (V 7b) – chodci tu přednost nemají, ale nesmíte je ohrozit.",
        "<b>Přejezd pro cyklisty</b> (V 8a–c) – cyklistu na přejezdu nesmíte ohrozit; nepředjíždějte na něm a těsně před ním.",
        "<b>Bílá klikatá čára</b> (V 12e) – předem upozorňuje na místo vyžadující zvýšenou opatrnost."
      ] },
      { t: "callout", kind: "trap", html: "Bílá klikatá čára neurčuje povinný odstup od kraje vozovky a neukládá povinnost pouštět chodce přes vozovku – jen žádá <b>zvýšenou opatrnost</b> (RP2306007, RP2509011)." },
      { t: "h", text: "Šipky a cyklisté" },
      { t: "list", items: [
        "<b>Směrové šipky</b> (V 9a) – z pruhu smíte jet jen ve směru šipek. Kdo je v pruhu „rovně“, nesmí odbočit vpravo ani s blinkrem (RP0808007).",
        "<b>Předběžné šipky</b> (V 9b, V 9c) – blíží se souvislá čára nebo konec pruhu: včas se zařaďte.",
        "<b>Bezpečný odstup</b> (V 16) – mezi vámi a vozidlem vpředu mají být vidět <b>aspoň dvě šipky</b> (RP2403040).",
        "<b>Jízdní pruh pro cyklisty</b> (V 14) – nesmíte v něm zastavit ani stát; při odbočování cyklistu nesmíte ohrozit ani omezit.",
        "<b>Prostor pro cyklisty</b> (V 19) před stop čárou je <b>jen pro cyklisty</b> – motocyklista se tam řadit nesmí (RP2407025).",
        "<b>Piktogramový koridor</b> (V 20) upozorňuje na zvýšený provoz cyklistů; není to vyhrazený pruh ani přejezd."
      ] },
      { t: "h", text: "Co platí víc" },
      { t: "list", items: [
        "Svislé stálé značky jsou nadřazeny vodorovným; přechodné (žluté) vodorovné značky jsou nadřazeny stálým.",
        "Přechod, přejezd pro cyklisty, zastávka, zákaz stání, zákaz zastavení a šikmé čáry platí v místě užití i tehdy, když svislá značka „Parkoviště“ nebo parkovací zóna stání jinak dovoluje.",
        "Pokyny policisty mají přednost před vším značením."
      ] },
      { t: "callout", kind: "warn", html: "Za mokra je vodorovné značení (přechody, čáry) <b>kluzké</b> – na motocyklu na něm nebrzděte prudce, nezrychlujte a nenaklánějte se (RP0606233)." },
      { t: "h", text: "Přehled vodorovných značek" },
      { t: "signs", codes: ["V1a", "V1b", "V2a", "V2b", "V2c", "V3", "V4", "V5", "V6a", "V6b", "V7a", "V7b", "V8a", "V8b", "V8c", "V9a", "V9b", "V9c", "V10a", "V10b", "V10c", "V10d", "V10e", "V10f", "V10g", "V11a", "V11b", "V12a", "V12b", "V12c", "V12d", "V12e", "V13", "V14", "V15", "V16", "V17", "V18", "V19", "V20"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  L.topic("signs.lights", {
    summary: "Světelné signály mají přednost před svislými značkami upravujícími přednost. Zelená vás pustí, ale <b>nedává přednost</b> před chodci ani protijedoucími; přerušovaná žlutá znamená, že semafor provoz neřídí.",
    laws: ["§ 70–74 zákona 361/2000 Sb.", "§ 76 odst. 6 zákona 361/2000 Sb.", "§ 28 a § 29 zákona 361/2000 Sb.", "příloha č. 9 vyhlášky 294/2015 Sb."],
    blocks: [
      { t: "widget", name: "traffic-light" },
      { t: "table", head: ["Signál", "Co znamená pro řidiče"], rowHeads: true, rows: [
        ["Červená „Stůj!“", "Zastavit před příčnou čárou souvislou, není-li, před semaforem."],
        ["Červená + žlutá „Pozor!“", "<b>Připravit se k jízdě</b> – ještě nejet."],
        ["Zelená „Volno“", "Jet. Při odbočování dát přednost chodcům na přechodu a cyklistům na přejezdu; vlevo i protijedoucím."],
        ["Žlutá „Pozor!“", "Zastavit před čárou; kdo je tak blízko, že by bezpečně nezastavil, pokračuje."],
        ["Přerušovaná žlutá", "Nejde o křižovatku řízenou světly – zvýšená opatrnost, platí značky (jinak pravidlo pravé ruky)."],
        ["Zelená šipka (směrový signál)", "Jet jen ve směru šipky."],
        ["Žlutý chodec / cyklista vedle šipky", "Váš směr křižuje přecházející chodce (cyklisty) – dejte jim přednost."],
        ["Doplňková zelená šipka + červená", "Smíte jet ve směru šipky, ale dáváte přednost vozidlům, jezdcům a chodcům ve volném směru."],
        ["Dvě střídavě blikající červená", "Zastavit před signalizačním zařízením (výjezd hasičů, přejezd…)."]
      ] },
      { t: "callout", kind: "trap", html: "Typické chytáky: červená se žlutou <b>není</b> signál k jízdě, jen „připravit se“ (RP0606175). Na zelenou smíte odbočit vpravo i vlevo, ale chodci přecházející ve volném směru mají přednost (RP0606358, RP0606458). Doplňková šipka vás o přednosti neinformuje – přednost dáváte vy (RP2110010)." },
      { t: "callout", kind: "law", html: "Světelné signály jsou nadřazeny <b>svislým značkám upravujícím přednost</b> – ne všem značkám (RP0606186, RP0606173). Když svítí zelená, značka „Stůj, dej přednost v jízdě!“ u semaforu neplatí (RP2110024). Když semafor bliká žlutě nebo nesvítí, platí značky (RP2407034)." },
      { t: "list", items: [
        "Na křižovatce řízené světelnými signály (nebo policistou) se <b>nesmíte otáčet</b> (RP2407014).",
        "Kyvadlový provoz u prací na silnici: na červenou zastavte tak daleko od semaforu, aby protijedoucí mohli projet, a čekejte na zelenou (RP0808009).",
        "Červený kříž nad pruhem = do pruhu nevjíždět; zelená šipka dolů = pruh smíte užít."
      ] },
      { t: "h", text: "Výstražník na železničním přejezdu" },
      { t: "p", html: "Dvě <b>červená střídavě blikající světla</b> nebo přerušovaný zvuk zvonku či houkačky znamenají: na přejezd nevjíždět. <b>Bílé přerušované světlo</b> znamená, že zařízení výstrahu nedává – smíte jet nejvýše 50 km/h. Nesvítí-li nic, platí 30 km/h." },
      { t: "widget", name: "railway-crossing" },
      { t: "list", items: [
        "Nevjíždějte, když se závory sklápějí, jsou dole nebo <b>se zvedají</b>, když je vidět či slyšet vlak, když zaměstnanec dráhy krouží červeným nebo žlutým praporkem a když za přejezdem není místo (RP2205030).",
        "Při výstraze zastavte <b>před výstražníkem</b>. U značky „Stůj, dej přednost v jízdě!“ zastavte tam, odkud máte <b>náležitý rozhled na trať</b> (RP0604332) – i když vlak právě projel (RP2403044).",
        "Před přejezdem se řaďte za sebou v pořadí příjezdu; přejíždějte plynule a dobu přejíždění zbytečně neprodlužujte.",
        "Při čekání před přejezdem za snížené viditelnosti nesviťte potkávacími světly, pokud byste oslnili protijedoucí (RP0606142)."
      ] },
      { t: "signs", codes: ["A32a", "A32b", "P6", "A10"] },
      { t: "h", text: "Přehled světelných signálů" },
      { t: "signs", codes: ["S1a", "S1b", "S1c", "S2c", "S4a", "S5", "S7", "S8a", "S8b", "S9a", "S9b", "S13", "S14a", "S14b"] },
      { t: "examples", codes: ["RP0606175", "RP0604205", "RP2110010"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  L.topic("signs.police", {
    summary: "Policista řídí provoz postojem a pažemi: stojí-li k vám <b>čelem nebo zády</b>, stůjte; stojí-li <b>bokem</b>, jeďte. Vztyčená paže znamená „Pozor!“. Jeho pokyny mají přednost před semafory i značkami.",
    laws: ["§ 75 zákona 361/2000 Sb.", "§ 76 odst. 5 zákona 361/2000 Sb.", "§ 79 zákona 361/2000 Sb.", "příloha č. 14 vyhlášky 294/2015 Sb."],
    blocks: [
      { t: "widget", name: "police-officer" },
      { t: "table", head: ["Pokyn", "Čelem / zády", "Bokem"], rowHeads: true, rows: [
        ["Postoj, upažené paže", "„Stůj!“ – zastavit před hranicí křižovatky", "„Volno!“ – jet (při odbočování platí obecná pravidla)"],
        ["Vztyčená paže „Pozor!“", "Dosud jste stáli → připravit se k jízdě", "Dosud jste jeli → zastavit, jde-li to bezpečně"]
      ] },
      { t: "p", html: "<b>Pravá paže předpažená, levá upažená:</b> „Stůj!“ pro řidiče zezadu a z pravého boku policisty, „Volno!“ pro řidiče z jeho levého boku. Řidič přijíždějící z čela smí jen odbočit vpravo. Chodci smějí přecházet jen za zády policisty." },
      { t: "callout", kind: "trap", html: "Pokračovat smějí vozidla, ke kterým policista stojí <b>bokem</b> – ne čelem ani zády (RP1006002). Zastavujete <b>před hranicí křižovatky</b>, ne „tam, kde je dobrý výhled“ (RP0605500)." },
      { t: "h", text: "Kdo smí řídit provoz" },
      { t: "list", items: [
        "policista, vojenský policista (RP0606069), strážník obecní policie (RP0606081), celník a při mimořádné události i hasič – všichni stejnými pokyny;",
        "pokyny podle § 75 jsou nadřazeny světelným signálům, dopravním značkám i obecným pravidlům;",
        "další pokyny: „Zrychlit jízdu!“ (kývání paže vodorovně přes tělo), „Zpomalit jízdu!“ (kývání paže nahoru a dolů); píšťalkou se jen upozorňuje."
      ] },
      { t: "h", text: "Zastavování vozidel" },
      { t: "list", items: [
        "Policista ve stejnokroji stojící u silnice: <b>vztyčená paže</b> nebo <b>zastavovací terč</b>, za snížené viditelnosti <b>červené světlo, kterým pohybuje v horním půlkruhu</b> (RP0606177).",
        "Z jedoucího vozidla: <b>kývání paží nahoru a dolů</b>, vysunutý terč nebo rozsvícený nápis <b>„STOP“</b> (RP0606178).",
        "Zastavovat vozidla smí jen ten, komu to dovoluje zákon (RP0606198). Podle okolností i řidič porouchaného vozidla v tunelu (RP0606146), dopravce či řidič taxi, když cestující musí vystoupit do vozovky mimo zastávku.",
        "Na železničním přejezdu dává znamení k zastavení zaměstnanec dráhy kroužením červeným nebo žlutým praporkem, za snížené viditelnosti kroužením červeným světlem."
      ] },
      { t: "callout", kind: "tip", html: "Pozor na záměnu: <b>kývání paží nahoru a dolů z jedoucího policejního vozidla</b> = zastavte. Policista stojící na křižovatce tímto pohybem žádá „Zpomalit jízdu!“." },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  L.topic("signs.devices", {
    summary: "Dopravní zařízení (kužely, zábrany, směrovací desky, směrové sloupky…) usměrňují provoz hlavně u prací na silnici a v nebezpečných místech. Barva směrového sloupku něco znamená: <b>bílá</b> okraj silnice, <b>červená</b> výjezd polní cesty, <b>modrá</b> námraza.",
    laws: ["příloha č. 10 vyhlášky 294/2015 Sb.", "§ 76 zákona 361/2000 Sb."],
    blocks: [
      { t: "widget", name: "device-explorer" },
      { t: "h", text: "Směrové sloupky" },
      { t: "table", head: ["Sloupek", "Význam"], rowHeads: true, rows: [
        ["Bílý (Z 11a, Z 11b)", "okraj pozemní komunikace; pravý má oranžové odrazky, levý bílou"],
        ["Červený (Z 11c, Z 11d, kulatý Z 11g)", "vyústění účelové komunikace (polní, lesní cesty) – pozor na vyjíždějící zemědělskou techniku"],
        ["Modrý (Z 11e, Z 11f)", "úsek se zvýšeným nebezpečím námrazy"]
      ] },
      { t: "callout", kind: "trap", html: "Kdo vyjíždí z cesty označené <b>červenými sloupky</b>, dává přednost <b>všem</b> vozidlům na silnici, na kterou vjíždí – ne jen zprava (RP2407012). Sloupky neoznačují místo častých nehod ani nezpevněnou krajnici (RP0606387, RP2202004)." },
      { t: "h", text: "Usměrnění a uzavírky" },
      { t: "list", items: [
        "<b>Dopravní kužely</b> (Z 1) v řadě nahrazují podélnou čáru souvislou – nepřejíždějte mezi nimi.",
        "<b>Zábrana pro označení uzavírky</b> (Z 2) – dál se nejede (úplná uzavírka nebo ohrazené pracoviště).",
        "<b>Vodicí tabule</b> (Z 3) a řada <b>směrovacích desek se šipkou</b> (Z 4d doleva, Z 4e doprava) – nebezpečná zatáčka podle směru šipek, výrazně zpomalte (RP2303005, RP2205027).",
        "<b>Směrovací desky se šikmými pruhy</b> (Z 4a, Z 4b) – objíždějte ve směru, kam se pruhy svažují; středová deska (Z 4c) se objíždí z obou stran.",
        "<b>Žluté a černé pruhy</b> (Z 9) – trvalá překážka; <b>krátký příčný práh</b> (Z 12) – zpomalovací práh.",
        "<b>Přenosné svislé značky</b> jsou nadřazeny všem dopravním značkám; přechodné (žluté) vodorovné značení má přednost před stálým."
      ] },
      { t: "examples", n: 3 }
    ]
  });
})(typeof window !== "undefined" ? window : globalThis);
