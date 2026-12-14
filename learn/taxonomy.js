/* Seznam témat sekce Učení. Je to SMLOUVA mezi soubory: id témat se tu nesmí měnit
 * bez úpravy tags.js a content/*.js. Pořadí v poli = pořadí na stránce.
 * scope = přesný řetězec okruhu z otázek (q.scope). */
(function (root) {
  "use strict";
  var S = {
    rules: "Znalost pravidel provozu na pozemních komunikacích",
    signs: "Znalost dopravních značek, světelných a akustických signálů",
    safe: "Znalost zásad bezpečné jízdy a ovládání vozidla",
    sit: "Schopnost řešení dopravních situací",
    veh: "Znalost předpisů o podmínkách provozu vozidel",
    law: "Znalost předpisů souvisejících s provozem",
    aid: "Znalost zdravotnické přípravy"
  };

  function t(scopeKey, id, title, blurb) { return { id: id, scope: S[scopeKey], scopeKey: scopeKey, title: title, blurb: blurb }; }

  var TOPICS = [
    // ---- Pravidla provozu (zákon 361/2000 Sb.) ----
    t("rules", "rules.terms", "Základní pojmy", "Vozidlo, řidič, krajnice, zastavení a stání a další definice z § 2."),
    t("rules", "rules.driver", "Povinnosti řidiče", "Alkohol a návykové látky, telefon, doklady, zákazy pro řidiče."),
    t("rules", "rules.motor-driver", "Řidič motorového vozidla", "Pásy, dětské autosedačky, světla za dne, přilba, povinnosti při jízdě."),
    t("rules", "rules.operator", "Provozovatel vozidla", "Komu smí provozovatel svěřit vozidlo a za co odpovídá."),
    t("rules", "rules.lanes", "Směr jízdy a jízdní pruhy", "Jízda vpravo, řazení, jízda v pruzích, zipování, průběžný pruh."),
    t("rules", "rules.overtaking", "Předjíždění, objíždění, vyhýbání", "Kdy a jak se smí předjíždět, kde je to zakázané, boční odstup."),
    t("rules", "rules.speed", "Rychlost a vzdálenost", "Nejvyšší dovolené rychlosti, bezpečná vzdálenost za vozidlem."),
    t("rules", "rules.turning", "Odbočování, otáčení a couvání", "Jak se řadit před odbočením, kde se nesmí otáčet a couvat."),
    t("rules", "rules.priority", "Přednost v jízdě a křižovatky", "Dát přednost, pravidlo pravé ruky, vjíždění na komunikaci, kruhový objezd."),
    t("rules", "rules.stopping", "Zastavení a stání", "Kde se smí a nesmí zastavit a stát, vzdálenosti od křižovatek a přechodů."),
    t("rules", "rules.railway", "Železniční přejezd", "Chování před přejezdem, výstražná světla a závory, rychlost 30 km/h."),
    t("rules", "rules.signals", "Znamení a osvětlení", "Směrová světla, výstražná znamení, potkávací a dálková světla, snížená viditelnost."),
    t("rules", "rules.motorway", "Dálnice a silnice pro motorová vozidla", "Kdo smí na dálnici, připojování, zákazy, nouzový pruh, záchranářská ulička."),
    t("rules", "rules.zones", "Obytná, pěší a sdílená zóna", "Co v zónách platí pro řidiče, chodce a stání."),
    t("rules", "rules.special-vehicles", "Vozidla s právem přednostní jízdy a hromadná doprava", "Majáky, autobus odbočující od zastávky, tramvaj, autobus s dětmi."),
    t("rules", "rules.obstacle", "Překážka provozu a tunel", "Porucha vozidla, výstražný trojúhelník, chování v tunelu."),
    t("rules", "rules.towing", "Vlečení motorových vozidel", "Tyč nebo lano, rychlost, označení, kdo smí vléci koho."),
    t("rules", "rules.transport", "Přeprava osob, nákladu a zvířat", "Kolik osob, děti, přesah nákladu a jeho označení, zvířata."),
    t("rules", "rules.accident", "Dopravní nehoda", "Kdy volat policii, povinnosti účastníků, záznam o nehodě."),
    t("rules", "rules.pedestrians", "Chodci", "Kde chodec jde, přechod pro chodce, osoba vedoucí kolo, reflexní prvky."),
    t("rules", "rules.cyclists", "Cyklisté, mopedy a jezdci", "Jízda na kole, přejezd pro cyklisty, přilba, jezdec na zvířeti."),
    t("rules", "rules.traffic-control", "Úprava provozu", "Obecná, místní a přechodná úprava, co má přednost, pokyny policisty."),

    // ---- Dopravní značky a signály (vyhláška 294/2015 Sb.) ----
    t("signs", "signs.warning", "Výstražné značky (A)", "Trojúhelníky, které varují před nebezpečím."),
    t("signs", "signs.priority", "Značky upravující přednost (P)", "Hlavní pozemní komunikace, Stůj, dej přednost, Dej přednost v jízdě."),
    t("signs", "signs.prohibitory", "Zákazové značky (B)", "Zákazy vjezdu, předjíždění, rychlosti, zastavení a stání."),
    t("signs", "signs.mandatory", "Příkazové značky (C)", "Přikázané směry, stezky, kruhový objezd, sněhové řetězy."),
    t("signs", "signs.information", "Informativní značky (IP, IJ, IS, IZ)", "Parkoviště, jednosměrky, slepé ulice, zóny, obec, dálnice."),
    t("signs", "signs.additional", "Dodatkové tabulky (E)", "Tabulky, které značku upřesňují nebo omezují."),
    t("signs", "signs.markings", "Vodorovné značení (V)", "Čáry, šipky, přechody, stopčáry, zákaz zastavení na čáře."),
    t("signs", "signs.lights", "Světelné signály (S)", "Semafor, signál pro odbočení, přerušované žluté, přejezd."),
    t("signs", "signs.police", "Pokyny policisty a další osob", "Postoj a paže policisty, zastavování vozidel, akustické signály."),
    t("signs", "signs.devices", "Dopravní zařízení (Z)", "Zábrany, směrovací desky, vodicí desky, světla na zábranách."),

    // ---- Bezpečná jízda ----
    t("safe", "safe.physics", "Fyzika jízdy: brzdění a přilnavost", "Brzdná dráha, reakční doba, smyk, aquaplaning, ABS."),
    t("safe", "safe.distance", "Odstup, rychlost a vidění", "Bezpečný odstup, zorné pole a jeho zužování s rychlostí."),
    t("safe", "safe.defensive", "Defenzivní jízda a předvídání", "Děti, chodci, zvěř, cyklisté, předvídání chyb ostatních."),
    t("safe", "safe.driver-state", "Stav řidiče", "Alkohol, únava, léky, rozptýlení telefonem a navigací."),
    t("safe", "safe.weather", "Počasí, noc a roční období", "Déšť, mlha, náledí, oslnění, jízda v noci."),
    t("safe", "safe.vehicle-control", "Ovládání a technika vozidla", "Brzdy, kontrolky, pneumatiky, hospodárná a ekologická jízda."),
    t("safe", "safe.motorcycle", "Jízda na motocyklu", "Zatáčky, pohled, výbava, mokrý povrch, viditelnost motorkáře."),
    t("safe", "safe.heavy", "Nákladní vozidla a autobusy", "Vzduchotlaké brzdy, náklad, mrtvé úhly, cestující."),

    // ---- Dopravní situace ----
    t("sit", "sit.intersection", "Pořadí vozidel v křižovatce", "Kdo jede první: hlavní silnice, pravá ruka, odbočování vlevo, tramvaj."),
    t("sit", "sit.overtaking", "Předjíždění a cyklisté v praxi", "Boční odstup od cyklisty, kdy předjíždění ohrožuje."),
    t("sit", "sit.railway-tram", "Přejezdy a tramvaje v praxi", "Rychlost před přejezdem, vjíždění na tramvajový pás."),
    t("sit", "sit.pedestrians", "Chodci a přechody v praxi", "Nevidomý chodec, děti, přechod bez semaforu."),
    t("sit", "sit.other", "Další situace", "Řazení do pruhů, zastavení, defenzivní volby v obrázcích a videích."),

    // ---- Podmínky provozu vozidel ----
    t("veh", "veh.inspection", "Technické prohlídky", "Lhůty STK, kontrolní nálepka, kdo vozidlo přistaví."),
    t("veh", "veh.registration", "Registrace a přestavba", "Registrační značka, přestavba vozidla, historická vozidla."),
    t("veh", "veh.equipment", "Výbava, světla a pneumatiky", "Povinná výbava, hloubka dezénu, světelná zařízení, paliva."),
    t("veh", "veh.combinations", "Přípojná vozidla a soupravy", "Hmotnosti, tažné zařízení, zrcátka, osobní lehká vozidla."),

    // ---- Související předpisy ----
    t("law", "law.license-groups", "Skupiny řidičského oprávnění", "Co smíte řídit s A, B, C, D a jejich podskupinami a přívěsy."),
    t("law", "law.license-docs", "Řidičský průkaz a zdravotní způsobilost", "Platnost a ztráta průkazu, změny údajů, registr řidičů, lékařské prohlídky."),
    t("law", "law.points", "Bodový systém a sankce", "Body za přestupky, zadržení průkazu, zákaz řízení."),
    t("law", "law.insurance", "Povinné ručení", "Pojištění odpovědnosti, kdo platí škodu, jízda bez pojištění."),
    t("law", "law.roads", "Pozemní komunikace a rozměry vozidel", "Druhy komunikací, sjízdnost, zpoplatnění, největší rozměry."),
    t("law", "law.professional", "Profesní řidiči", "Doba řízení a přestávky, karta řidiče, profesní způsobilost (C, D)."),

    // ---- Zdravotnická příprava ----
    t("aid", "aid.scene", "Na místě nehody", "Povinnost pomoci, bezpečnost, tísňové volání 155 a 112, třídění zraněných."),
    t("aid", "aid.cpr", "Resuscitace", "Kdy začít, kam a jak stlačovat, frekvence, dýchání z úst do úst."),
    t("aid", "aid.unconscious", "Bezvědomí a dýchací cesty", "Jak zjistit vědomí a dýchání, záklon hlavy, stabilizovaná poloha."),
    t("aid", "aid.injuries", "Krvácení a úrazy", "Tepenné krvácení, zlomeniny, páteř, šok, popáleniny, tekutiny.")
  ];

  var SCOPES = [
    { key: "rules", scope: S.rules, short: "Pravidla provozu", color: "#2550b8" },
    { key: "signs", scope: S.signs, short: "Dopravní značky", color: "#c8102e" },
    { key: "safe", scope: S.safe, short: "Bezpečná jízda", color: "#1c7246" },
    { key: "sit", scope: S.sit, short: "Dopravní situace", color: "#9a5b00" },
    { key: "veh", scope: S.veh, short: "Podmínky provozu vozidel", color: "#5b4bb7" },
    { key: "law", scope: S.law, short: "Související předpisy", color: "#0f6f80" },
    { key: "aid", scope: S.aid, short: "Zdravotnická příprava", color: "#b02a20" }
  ];

  root.LEARN_TAXONOMY = { topics: TOPICS, scopes: SCOPES, SCOPE: S };
  if (typeof module !== "undefined" && module.exports) module.exports = root.LEARN_TAXONOMY;
})(typeof window !== "undefined" ? window : globalThis);
