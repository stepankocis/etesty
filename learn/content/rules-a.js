/* learn/content/rules-a.js – vlastník: agent rules-a.
 * Pravidla provozu (zákon 361/2000 Sb.), první polovina: pojmy, řidič, provozovatel, pruhy,
 * předjíždění, rychlost, odbočování, přednost, zastavení a stání, železniční přejezd.
 * Zdroj pravdy: správné odpovědi v questions.json + text zákona. */
(function () {
  "use strict";
  var L = window.Learn;
  if (!L) return;

  /** Blok widgetu jen tehdy, když je widget zaregistrovaný (cizí widgety nemusí existovat). */
  function W(name, opts, title) {
    if (!L.widgets[name]) return null;
    var b = { t: "widget", name: name };
    if (opts) b.opts = opts;
    if (title) b.title = title;
    return b;
  }
  function topic(id, def) {
    def.blocks = def.blocks.filter(Boolean);
    L.topic(id, def);
  }

  /* ------------------------------------------------------------------ */
  topic("rules.terms", {
    summary: "Testy se často ptají na přesné znění definic z § 2 zákona. Rozdíly bývají v jediném slově – <b>zastavit</b> × <b>zastavit vozidlo</b>, <b>ohrozit</b> × <b>omezit</b>.",
    laws: ["§ 2 zákona 361/2000 Sb.", "§ 1 zákona 361/2000 Sb."],
    blocks: [
      W("terms-glossary"),
      { t: "h", text: "Vozidla a lidé" },
      { t: "table", head: ["Pojem", "Co to je"], rowHeads: true, rows: [
        ["Vozidlo", "Motorové vozidlo, nemotorové vozidlo <b>nebo tramvaj</b>."],
        ["Motorové vozidlo", "Nekolejové vozidlo poháněné vlastní pohonnou jednotkou <b>a trolejbus</b>. Tramvaj motorovým vozidlem není."],
        ["Nemotorové vozidlo", "<b>Přípojné vozidlo</b> a vozidlo pohybující se lidskou nebo zvířecí silou (jízdní kolo, ruční vozík, potahové vozidlo)."],
        ["Jízdní souprava", "Jedno nebo více motorových vozidel a jedno nebo více přípojných vozidel."],
        ["Řidič", "Kdo řídí motorové nebo nemotorové vozidlo <b>anebo tramvaj</b>. Řidičem je i cyklista, jezdec na koloběžce, jezdec na koni a vozka (řídí potahové vozidlo)."],
        ["Chodec", "Kdo jde pěšky – a také osoba na kolečkových bruslích, lyžích, kolečkových lyžích apod., kdo vede psa nebo vede motocykl do 50 cm³."],
        ["Účastník provozu", "Každý, kdo se přímým způsobem účastní provozu – i spolujezdec na motocyklu."],
        ["Vozidlo hromadné dopravy osob", "Autobus, trolejbus nebo tramvaj (ne taxi)."]
      ] },
      { t: "callout", kind: "trap", html: "Přípojné vozidlo (přívěs) je <b>nemotorové</b> vozidlo. Elektromobil je naopak vozidlo <b>motorové</b> – „motorové“ znamená vlastní pohonnou jednotku, ne spalovací motor." },
      { t: "h", text: "Části silnice" },
      { t: "list", items: [
        "<b>Krajnice</b> – část povrchu mezi okrajem přilehlého jízdního pruhu a hranou koruny pozemní komunikace; zpravidla má zpevněnou a nezpevněnou část.",
        "<b>Jízdní pruh</b> – část vozovky, která dovoluje jízdu vozidel v jednom jízdním proudu za sebou. Nemusí být vyznačený čarami a nemá předepsanou šířku.",
        "<b>Připojovací pruh</b> – přídatný pruh pro zařazování do průběžného pruhu. <b>Odbočovací pruh</b> slouží k vyjetí z průběžného pruhu před odbočením.",
        "<b>Průběžný pruh</b> – pruh, který pokračuje v původním směru (bez odbočení) křižovatkou nebo místem, kde se mění počet pruhů.",
        "<b>Tramvajový pás</b> – část pozemní komunikace určená především pro tramvaje; je součástí pozemní komunikace.",
        "<b>Křižovatka</b> – místo, kde se pozemní komunikace protínají nebo spojují. <b>Není jí</b> vyústění polní nebo lesní cesty ani jiné účelové komunikace.",
        "<b>Přechod pro chodce / přejezd pro cyklisty</b> – místo určené k přecházení / přejíždění, vyznačené příslušnou dopravní značkou.",
        "<b>Železniční přejezd</b> – místo, kde se pozemní komunikace <b>úrovňově</b> kříží se železnicí (nebo jinou dráhou na samostatném tělese), označené dopravní značkou."
      ] },
      { t: "h", text: "Území a druhy komunikací" },
      { t: "list", items: [
        "<b>Obec</b> – zastavěné území, jehož začátek a konec je na pozemní komunikaci označen dopravními značkami; na účelových komunikacích se značky neosazují.",
        "<b>Dálnice</b> a <b>silnice pro motorová vozidla</b> jsou komunikace označené příslušnou dopravní značkou – rozhoduje značka, ne počet pruhů.",
        "<b>Obytná zóna</b> a <b>pěší zóna</b> začínají a končí příslušnými značkami.",
        "Zákon platí na <b>dálnicích, silnicích, místních a účelových komunikacích</b>."
      ] },
      { t: "signs", codes: ["IZ4a", "IZ1a", "IZ2a", "IZ5a", "IZ6a"] },
      { t: "h", text: "Zastavit × zastavit vozidlo × stát" },
      { t: "table", head: ["Pojem", "Význam", "Příklad"], rowHeads: true, rows: [
        ["Zastavení vozidla", "Přerušení jízdy z důvodu <b>nezávislého na vůli řidiče</b>.", "Červená, kolona, dávání přednosti, porucha."],
        ["Zastavení", "Uvedení vozidla do klidu na dobu <b>nezbytně nutnou</b> k neprodlenému nastoupení či vystoupení osob nebo naložení či složení nákladu.", "Vysadíte spolujezdce."],
        ["Stání", "Uvedení vozidla do klidu <b>nad dobu</b> dovolenou pro zastavení.", "Odejdete nakoupit."]
      ] },
      { t: "callout", kind: "trap", html: "Žádná z definic neobsahuje minuty – odpovědi „nejvýše 3 / 5 / 10 minut“ jsou vždy špatně. A protože zákaz zastavení se týká <b>zastavení</b> (dobrovolného), smíte <b>zastavit vozidlo</b> třeba i na přechodu, když vás k tomu donutí provoz nebo potřeba výhledu do křižovatky." },
      { t: "h", text: "Ohrozit × omezit × dát přednost" },
      { t: "facts", items: [
        { k: "Nesmět ohrozit", v: "Jinému účastníku nesmí vzniknout <b>žádné nebezpečí</b>." },
        { k: "Nesmět omezit", v: "Jinému účastníku nesmí být <b>nijak překáženo</b>." },
        { k: "Dát přednost", v: "Nezahájit jízdu nebo jízdní úkon ani v nich nepokračovat, kdyby ten s předností musel <b>náhle</b> změnit směr nebo rychlost." }
      ] },
      { t: "p", html: "Omezit je mírnější než ohrozit: kdo „nesmí omezit“, nesmí ani ohrozit. Povinnost se týká všech účastníků, kterým ji zákon ukládá – nejen řidičů. <b>Kolona vozidel</b> je souvislý proud, u kterého nelze předjíždět každé vozidlo jednotlivě, protože rozestupy neumožňují bezpečné zařazení." },
      { t: "callout", kind: "tip", html: "Dát přednost neznamená vždy zastavit. Když stihnete projet tak, že ten s předností nemusí <b>náhle</b> brzdit ani uhýbat, povinnost jste splnili." },
      { t: "examples", codes: ["RP1401114", "RP1008040", "RP1108007"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.driver", {
    summary: "Řidič musí být schopen řídit: <b>žádný alkohol ani návykové látky</b>, telefon nesmí držet v ruce a musí se podrobit kontrole, když ho k ní vyzve policista.",
    laws: ["§ 4 a 5 zákona 361/2000 Sb.", "§ 6 odst. 7 zákona 361/2000 Sb.", "§ 7 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "0,0 ‰", v: "Řidič nesmí řídit ovlivněný alkoholem ani jinou návykovou látkou." },
        { k: "Během jízdy", v: "nesmí řidič požít alkohol ani užít návykovou látku." },
        { k: "Telefon", v: "nesmí za jízdy držet v ruce ani jiným způsobem." },
        { k: "Kouření", v: "zakázáno na motocyklu, mopedu a jízdním kole." }
      ] },
      { t: "h", text: "Alkohol a zdravotní stav" },
      { t: "list", items: [
        "Řidič se musí podrobit vyšetření, zda není ovlivněn alkoholem či jinou návykovou látkou, <b>na výzvu policisty nebo strážníka obecní policie</b>.",
        "Alkohol se odbourává pomalu a nic to neurychlí – snídaně, káva ani studená sprcha. Po večerní oslavě nejste ráno střízliví.",
        "Řídit nesmí ani ten, jehož schopnost k řízení je snížena <b>zdravotním stavem</b> (únava, nemoc, léky) – ani „jen k lékaři“."
      ] },
      W("alcohol-timeline"),
      { t: "callout", kind: "trap", html: "Zákaz pít se v zákoně vztahuje na <b>dobu jízdy</b>. Odpovědi „do 24 hodin“ nebo „hodinu po jízdě“ jsou chybné – ovšem řídit smíte jen tehdy, když už alkohol v těle nemáte." },
      { t: "h", text: "Co řidič za jízdy nesmí" },
      { t: "list", items: [
        "Držet v ruce nebo jiným způsobem telefon, vysílačku, mikrofon či jiné hovorové nebo záznamové zařízení. (Hands-free zákon nezakazuje, ale také zhoršuje pozornost.)",
        "Kouřit na motocyklu, mopedu a jízdním kole. Řidič osobního nebo nákladního auta kouřit smí, řidič autobusu ve vozidle nesmí.",
        "Obtěžovat ostatní hlukem, rozstřikováním kaluží nebo zbytečně běžícím motorem stojícího vozidla.",
        "Předat řízení osobě, která nemá potřebné řidičské oprávnění.",
        "Používat aktivní antiradary, neoprávněně užívat zvláštní výstražná světla a sirénu.",
        "Náhle snížit rychlost nebo náhle zastavit, pokud to nevyžaduje bezpečnost provozu."
      ] },
      { t: "h", text: "Další povinnosti" },
      { t: "list", items: [
        "Užívat jen vozidlo, které splňuje technické podmínky – i když majitel dovolí jinak.",
        "Mít u sebe řidičský průkaz a osvědčení o registraci vozidla (malý technický průkaz).",
        "Na výzvu <b>policisty</b> podrobit vozidlo kontrole hmotnosti nebo technického stavu (technické silniční kontrole).",
        "Dbát zvýšené opatrnosti vůči dětem, starým a nevidomým lidem a vůči <b>výcvikovým vozidlům autoškoly</b> – chybu žáka nelze vyloučit.",
        "Před jízdou očistit vozidlo od sněhu a námrazy tak, aby byl výhled <b>vpřed, vzad i do stran</b>.",
        "Než se vzdálí od vozidla tak, že nemůže okamžitě zasáhnout, zajistí ho, aby nemohlo ohrozit provoz ani ho nemohl použít nikdo jiný.",
        "Při čerpání paliva: zastavit motor, vypnout zapalování, nekouřit (ani spolujezdci); na čerpací stanici se nesmí opravovat ani seřizovat motor. Přednost při čerpání mají vozidla s právem přednostní jízdy – bez majáků."
      ] },
      { t: "callout", kind: "warn", label: "Kdo smí měřit a zastavovat", html: "Rychlost měří <b>policie a obecní policie</b>. Zastavovat vozidla smí policista ve stejnokroji, strážník obecní policie <b>jen ve stejnokroji</b> a také celník ve stejnokroji. Kontrolu technického stavu a hmotnosti nařizuje policista." },
      { t: "h", text: "Žadatel o řidičské oprávnění a řidič L17" },
      { t: "list", items: [
        "Žadatel o řidičské oprávnění smí řídit jen <b>pod dohledem učitele autoškoly</b>.",
        "Sedmnáctiletý řidič (L17) smí do 18 let řídit jen s <b>mentorem zapsaným v jeho evidenční kartě</b>, a to jen v České republice. Bez mentora mu hrozí pokuta a zákaz řízení.",
        "Mentor sedí <b>na sedadle vedle řidiče</b>, nesmí být pod vlivem alkoholu, na výzvu se musí podrobit vyšetření a prokázat totožnost.",
        "Mentor: řidičské oprávnění skupiny B nejméně <b>10 let</b>, posledních 5 let bez zákazu řízení, nemá zadržený průkaz, má <b>0 bodů</b> a souhlasí se zápisem. Zapsat lze nejvýše <b>4 mentory</b>."
      ] },
      { t: "examples", codes: ["RP0606125", "RP0606217", "RP2403030"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.motor-driver", {
    summary: "Řidič motorového vozidla musí být připoutaný, děti do <b>36 kg a 150 cm</b> vozí v dětské autosedačce a za jízdy svítí – ve dne stačí světla pro denní svícení.",
    laws: ["§ 6 zákona 361/2000 Sb.", "§ 7 odst. 1 zákona 361/2000 Sb.", "§ 32 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "Pás", v: "za jízdy, pokud je jím sedadlo povinně vybaveno – v obci i mimo ni" },
        { k: "36 kg / 150 cm", v: "dítě do této hmotnosti a výšky jen v dětské autosedačce" },
        { k: "12 let", v: "nejnižší věk spolujezdce na motocyklu" },
        { k: "15 let", v: "mladší osoby se nesmí vozit ve zvláštním motorovém vozidle (traktor)" }
      ] },
      { t: "h", text: "Bezpečnostní pásy" },
      { t: "p", html: "Řidič musí být <b>za jízdy</b> připoután, je-li sedadlo pásem povinně vybaveno. Výjimkou je <b>couvání</b>, zdravotní důvody doložené lékařem a některé složky (záchranáři, hasiči, policie) při plnění úkolů." },
      { t: "h", text: "Děti ve vozidle" },
      { t: "list", items: [
        "Dítě, jehož hmotnost nepřevyšuje <b>36 kg</b> a výška <b>150 cm</b>, musí sedět v dětském zádržném systému (vajíčko, autosedačka, podsedák) odpovídajícím jeho hmotnosti a výšce. Věk nerozhoduje.",
        "Na předním sedadle smí dítě v autosedačce sedět. Zády ke směru jízdy však nesmí být umístěno na sedadle s <b>airbagem, který není vypnutý</b>.",
        "Za správné umístění a upevnění autosedačky podle návodu odpovídá <b>vždy řidič</b>.",
        "Na sedadle bez bezpečnostního pásu se nesmí vozit dítě mladší 3 let a vedle řidiče ani dítě menší než 150 cm.",
        "Větší děti (nad 36 kg nebo 150 cm) se poutají pásem."
      ] },
      { t: "callout", kind: "trap", html: "„Do 12 let jen vzadu“ ani „do 12 let v autosedačce“ v zákoně není. Rozhoduje <b>hmotnost a výška</b> (36 kg / 150 cm), ne věk." },
      { t: "h", text: "Motocykl a moped" },
      { t: "list", items: [
        "Řidič i spolujezdec mají nasazenou a řádně připevněnou <b>ochrannou přilbu</b> schváleného typu; řidič chrání oči (brýle, štít).",
        "Na druhém sedadle motocyklu se nesmí vozit osoba <b>mladší 12 let</b>. Spolujezdec se musí <b>nohama dotýkat stupaček</b>.",
        "Na motocyklu a mopedu se nesmí kouřit.",
        "Nemá-li motocykl směrová světla, znamení o změně směru se dává <b>paží</b>, a to jen <b>před započetím</b> jízdního úkonu."
      ] },
      { t: "h", text: "Světla za jízdy" },
      { t: "list", items: [
        "Za nesnížené viditelnosti svítí motorové vozidlo <b>obrysovými a potkávacími světly</b>, nebo <b>světly pro denní svícení</b>, je-li jimi vybaveno.",
        "Denní svícení se používá <b>jen samostatně</b> (bez obrysových světel) a <b>jen za nesnížené viditelnosti</b>.",
        "Za snížené viditelnosti: obrysová a potkávací, případně dálková světla."
      ] },
      { t: "callout", kind: "tip", html: "Podrobnosti o světlech, výstražných znameních a mlhovkách najdete v tématu <b>Znamení a osvětlení</b>." },
      { t: "examples", codes: ["RP2205015", "RP0604314", "RP2303029"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.operator", {
    summary: "Provozovatel je ten, kdo je jako vlastník (nebo provozovatel) zapsán v registru vozidel. Nesmí provozovat technicky nezpůsobilé vozidlo a nesmí ho svěřit nevhodné osobě.",
    laws: ["§ 2 zákona 361/2000 Sb.", "§ 10 zákona 361/2000 Sb."],
    blocks: [
      { t: "p", html: "<b>Provozovatel vozidla</b> je osoba zapsaná v registru silničních vozidel jako vlastník, není-li jako provozovatel zapsán někdo jiný. Řidičem být nemusí – „každý držitel řidičského oprávnění“ provozovatelem není." },
      { t: "h", text: "Provozovatel nesmí" },
      { t: "list", items: [
        "Přikázat nebo dovolit užití vozidla, které <b>nesplňuje technické podmínky</b> (je technicky nezpůsobilé k provozu).",
        "Svěřit řízení osobě, která nemá potřebné <b>řidičské oprávnění</b> nebo jinak nesplňuje podmínky k řízení (například je pod vlivem alkoholu).",
        "Přikázat nebo svěřit samostatné řízení osobě, <b>o které nezná údaje potřebné k určení její totožnosti</b>."
      ] },
      { t: "list", items: [
        "Musí zajistit, aby při užití vozidla byly dodržovány povinnosti řidiče a pravidla provozu.",
        "Vozidlo nesmí barvou a označením připomínat vozidla policie, celní správy, záchranné služby či hasičů.",
        "Vozidlo, které je překážkou provozu nebo neoprávněně stojí na vyhrazeném parkovišti, může nechat odstranit <b>policista nebo strážník obecní policie</b> – na náklady provozovatele."
      ] },
      { t: "callout", kind: "trap", html: "Provozovateli <b>nevadí</b>, že řidič má jen cestovní pas (a platné řidičské oprávnění) nebo že nezná jeho věk – rozhodující je, zda zná údaje k určení <b>totožnosti</b>. Stejně tak nesmí provozovat technicky nezpůsobilé vozidlo, ale chybějící dálniční známka nebo zahraniční registrační značka do tohoto zákazu nepatří." },
      { t: "callout", kind: "law", html: "Když se nepodaří zjistit, kdo řídil (např. při překročení rychlosti zjištěném radarem), může za některé přestupky odpovídat přímo provozovatel (§ 125f)." },
      { t: "examples", codes: ["RP0606280", "RP1401031", "RP0605324"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.lanes", {
    summary: "Jezdí se <b>vpravo</b>, při pravém okraji vozovky. Mimo obec ve vícepruhu se jezdí v pravém pruhu, v obci smíte užít kterýkoli. Pruh měníte jen tak, abyste nikoho neohrozili ani neomezili.",
    laws: ["§ 11 až 14 zákona 361/2000 Sb.", "§ 20 zákona 361/2000 Sb."],
    blocks: [
      { t: "p", html: "Na pozemní komunikaci se jezdí <b>vpravo</b>, a pokud tomu nebrání zvláštní okolnosti, <b>při pravém okraji vozovky</b>. Žádná pevná vzdálenost od okraje předepsaná není." },
      { t: "h", text: "Vícepruhové silnice" },
      { t: "table", head: ["Situace", "Kde jezdit"], rowHeads: true, rows: [
        ["Mimo obec, 2+ pruhy v jednom směru", "V <b>pravém</b> pruhu. Ostatní pruhy jen k objíždění, předjíždění, otáčení a odbočování."],
        ["V obci, 2+ pruhy v jednom směru", "V <b>kterémkoli</b> pruhu. Jedou-li vozidla v jednom pruhu rychleji než v jiném, <b>nejde o předjíždění</b>."],
        ["3+ pruhy: nákladní nad 3,5 t, souprava delší 7 m, zvláštní vozidlo, motocykl do 45 km/h", "Jen <b>dva pruhy nejblíže pravému okraji</b>; ostatní jen k objíždění, otáčení a odbočování."]
      ] },
      { t: "h", text: "Přejíždění z pruhu do pruhu" },
      { t: "list", items: [
        "Smíte jen tehdy, když <b>neohrozíte ani neomezíte</b> řidiče v pruhu, do kterého přejíždíte, a vždy dáváte <b>znamení o změně směru</b>.",
        "Na silnici se třemi pruhy smíte z levého do středního přejet jen tehdy, když <b>neohrozíte</b> řidiče, který do středního přejíždí z pravého.",
        "Je-li zřízen <b>připojovací pruh</b>, musíte ho užít. Při zařazování do průběžného pruhu <b>nesmíte ohrozit</b> řidiče v průběžném pruhu – zastavovat ani dosahovat určité rychlosti nemusíte."
      ] },
      { t: "callout", kind: "trap", html: "Pozor na slovíčka: při změně pruhu platí <b>„neohrozit a neomezit“</b>, při zařazování z připojovacího pruhu jen <b>„neohrozit“</b>. Řidič v průběžném pruhu kvůli vám rychlost snižovat nemusí a vozidlo v připojovacím pruhu vpravo od vás nemá přednost zprava." },
      W("zipper-merge"),
      { t: "h", text: "Ostrůvky, tramvaj, střední pruh, krajnice" },
      { t: "list", items: [
        "Podél nástupního nebo ochranného ostrůvku se jezdí <b>vpravo</b>; vlevo jen tehdy, brání-li jízdě vpravo překážka nebo je to bezpečnější kvůli rozměrům vozidla či nákladu.",
        "Podél tramvaje se jezdí <b>vpravo</b>, pokud značka „Objíždění tramvaje“ nedovoluje jízdu vlevo. Kdo vpravo projet nechce nebo nemůže, jede za tramvají tak daleko, aby ostatní mohli projet.",
        "Na tramvajový pás v úrovni vozovky se podélně smí vjet jen při objíždění, předjíždění, odbočování, otáčení, vjíždění na komunikaci nebo za zvláštních okolností. Oddělený tramvajový pás se přejíždí jen příčně – tramvaj přitom nesmíte omezit.",
        "Do vyznačeného <b>středního pruhu</b> se vjíždí jen k objíždění, odbočování nebo vjíždění na pozemní komunikaci.",
        "Na <b>krajnici</b> smí řidič motorového vozidla vjet jen při zastavení a stání nebo když je to nutné k objíždění, vyhýbání, odbočování či otáčení – se zvýšenou opatrností.",
        "Do vyhrazeného jízdního pruhu (např. pro cyklisty) vjet smíte, je-li to nutné třeba k objíždění překážky – cyklistu v něm přitom nesmíte ohrozit ani omezit."
      ] },
      { t: "h", text: "Vyhýbání a objíždění" },
      { t: "list", items: [
        "Protijedoucí se vyhýbají <b>vpravo, včas a v dostatečné míře</b>. Žádný předepsaný boční odstup v metrech neexistuje.",
        "Je-li na straně jednoho z nich překážka nebo zúžení, <b>dává přednost ten, na jehož straně překážka je</b>.",
        "Je-li nutné couvat, couvá ten, <b>pro koho je to snazší nebo méně nebezpečné</b>.",
        "Kdo objíždí stojící vozidlo, překážku nebo chodce, dává <b>znamení o změně směru</b>, nesmí ohrozit ani omezit protijedoucí a nesmí ohrozit ostatní."
      ] },
      { t: "callout", kind: "tip", html: "Znamení dáváte i tehdy, když objíždíte zaparkovaná auta a do protisměru přes čáru nepřejedete – vybočujete ze směru jízdy." },
      { t: "examples", codes: ["RP0606114", "RP0606116", "RP0606222"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.overtaking", {
    summary: "Předjíždí se <b>vlevo</b>; vpravo jen vozidlo, které zjevně odbočuje vlevo. Nesmíte předjíždět bez rozhledu, na přechodu a těsně před ním, před železničním přejezdem a na nerozlišené křižovatce.",
    laws: ["§ 17 zákona 361/2000 Sb.", "§ 16 zákona 361/2000 Sb.", "§ 13 a 19 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "1,5 m", v: "nejmenší boční odstup při předjíždění cyklisty" },
        { k: "1 m", v: "stačí tam, kde je nejvyšší dovolená rychlost nejvýše 30 km/h" },
        { k: "vlevo", v: "vpravo jen vozidlo, které mění směr vlevo a o jeho směru není pochyb" }
      ] },
      W("overtaking-check"),
      { t: "h", text: "Jak předjíždět" },
      { t: "list", items: [
        "Při vybočení i při zařazování zpět dáváte <b>znamení o změně směru</b>.",
        "Při vybočení <b>nesmíte ohrozit</b> řidiče jedoucího za vámi; při zařazování před předjeté vozidlo ho <b>nesmíte ohrozit ani omezit</b>.",
        "Řidič předjížděného vozidla <b>nesmí zvyšovat rychlost</b> ani jinak bránit v předjíždění.",
        "V připojovacím nebo odbočovacím pruhu smíte vpravo předjet i vozidlo jedoucí v průběžném pruhu.",
        "Řidiče předjížděného vozidla smíte upozornit krátkým bliknutím dálkovými světly; zvukové znamení k tomu smíte dát <b>jen mimo obec</b>."
      ] },
      { t: "h", text: "Kdy se předjíždět nesmí" },
      { t: "list", items: [
        "Nemáte-li rozhled na vzdálenost <b>nutnou k bezpečnému předjetí</b> (žádný počet metrů zákon neuvádí) – typicky před nepřehlednou zatáčkou nebo vrcholem stoupání.",
        "Nemůžete-li se bezpečně zařadit před předjížděné vozidlo, nebo byste ohrozili protijedoucí.",
        "<b>Na přechodu pro chodce, na přejezdu pro cyklisty a bezprostředně před nimi</b> – ani když dáváte znamení.",
        "Dává-li řidič před vámi znamení o změně směru vlevo a předjetí vpravo není možné.",
        "<b>Na železničním přejezdu a v jeho těsné blízkosti.</b>",
        "<b>Na křižovatce a v těsné blízkosti před ní</b> – zákaz ale neplatí, když jedete po <b>hlavní pozemní komunikaci</b>, na <b>křižovatce s řízeným provozem</b>, když předjíždíte vpravo vozidlo odbočující vlevo a když předjíždíte jízdní kolo, moped nebo motocykl bez postranního vozíku."
      ] },
      { t: "callout", kind: "trap", html: "Zákaz u přechodu platí <b>na něm a před ním</b> – bezprostředně <b>za</b> přechodem předjíždět smíte. A na křižovatce s řízeným provozem (semafor) předjíždění zakázané <b>není</b>." },
      { t: "signs", codes: ["B21a", "B21b"] },
      { t: "h", text: "Cyklisté a podélná čára souvislá" },
      { t: "list", items: [
        "Při předjíždění cyklisty dodržte boční odstup <b>nejméně 1,5 m</b>, v místě s nejvyšší dovolenou rychlostí <b>do 30 km/h nejméně 1 m</b>.",
        "Aby šlo odstup dodržet, smíte při předjíždění cyklisty <b>přejet podélnou čáru souvislou</b> – pokud máte dostatečný výhled a nikoho neohrozíte.",
        "Míjení cyklisty, který jede <b>ve vyhrazeném jízdním pruhu</b>, není předjíždění – odstup 1,5 m tam předepsaný není, ale dbejte zvýšené opatrnosti."
      ] },
      W("cyclist-passing"),
      { t: "h", text: "Tramvaj, autobus, dlouhá vozidla" },
      { t: "list", items: [
        "Podél tramvaje se jezdí <b>vpravo</b>; vlevo jen tam, kde to dovoluje značka „Objíždění tramvaje“.",
        "Za tramvají stojící v zastávce bez ostrůvku zastavte; pokračovat smíte, až neohrozíte nastupující a vystupující.",
        "Autobus označený jako <b>přepravující děti</b>, který zastavil v zastávce, se neobjíždí – zastavíte za ním a pokračujete až po jeho odjezdu.",
        "Mimo obec musí nákladní vozidlo nad 3,5 t, souprava delší než 10 m a zvláštní vozidlo nechávat za vozidlem před sebou mezeru, do které se předjíždějící může bezpečně zařadit.",
        "Na dálnici nesmí řidič nákladního vozidla nad 3,5 t nebo soupravy delší než 7 m předjíždět, nemá-li k tomu dostatečnou rychlost a zdržoval by tak ostatní."
      ] },
      { t: "examples", codes: ["RP0606283", "RP1108020", "RP2306036"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.speed", {
    summary: "V obci <b>50</b>, mimo obec <b>90</b>, na silnici pro motorová vozidla <b>110</b> a na dálnici <b>130 km/h</b> (v obci obě 80). Vozidla nad 3,5 t (kromě autobusu) mimo obec 80. Vždy ale jen tak rychle, abyste zastavili na vzdálenost, na kterou vidíte.",
    laws: ["§ 18 zákona 361/2000 Sb.", "§ 19 zákona 361/2000 Sb.", "§ 28 odst. 3 a § 39 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "50", v: "km/h v obci" },
        { k: "90", v: "km/h mimo obec (do 3,5 t a autobus)" },
        { k: "110 / 130", v: "km/h silnice pro motorová vozidla / dálnice mimo obec" },
        { k: "80", v: "km/h dálnice a silnice pro mot. vozidla v obci; mimo obec vozidla nad 3,5 t (ne autobus)" },
        { k: "20", v: "km/h obytná a pěší zóna" },
        { k: "30 / 50", v: "km/h 50 m před železničním přejezdem a na něm (50, když bliká bílé světlo)" }
      ] },
      W("speed-limits"),
      { t: "h", text: "Nejvyšší dovolené rychlosti" },
      { t: "table", head: ["Vozidlo", "Obec", "Mimo obec", "Silnice pro mot. vozidla", "Dálnice"], rowHeads: true, rows: [
        ["Osobní auto, motocykl a jiná vozidla do 3,5 t", "50", "90", "110 (v obci 80)", "130 (v obci 80)"],
        ["Autobus", "50", "90", "110 (v obci 80)", "130 (v obci 80)"],
        ["Jiná motorová vozidla, např. nákladní nad 3,5 t", "50", "80", "80", "80"]
      ], caption: "Hodnoty v km/h podle § 18; místní úprava (značka) je může změnit." },
      { t: "list", items: [
        "Řidič nesmí překročit <b>nejvyšší povolenou (konstrukční) rychlost vozidla</b>, a jde-li o jízdní soupravu, nejvyšší povolenou rychlost <b>žádného z vozidel soupravy</b>.",
        "Se <b>sněhovými řetězy</b> nejvýše <b>50 km/h</b>.",
        "Při <b>vlečení</b> motorového vozidla nejvýše <b>60 km/h</b> (v obci platí i tak 50).",
        "V <b>obytné a pěší zóně</b> nejvýše <b>20 km/h</b>.",
        "<b>50 m před železničním přejezdem</b> a při jeho přejíždění nejvýše <b>30 km/h</b>; svítí-li přerušované bílé světlo, nejvýše <b>50 km/h</b>.",
        "Na dálnici smí jen vozidla, která na rovině dosáhnou aspoň 80 km/h – více v tématu Dálnice."
      ] },
      { t: "signs", codes: ["B20a", "B20b", "IZ4a", "IZ2a", "IZ1a"] },
      { t: "callout", kind: "trap", html: "Autobus má mimo obec i na dálnici <b>stejné limity jako osobní auto</b> (90 / 110 / 130). Na dálnici vedoucí obcí smí i osobní auto jen <b>80 km/h</b>. A nákladní auto nad 3,5 t má 80 km/h <b>i na dálnici</b>." },
      { t: "h", text: "Přiměřená rychlost" },
      { t: "list", items: [
        "Rychlost musíte přizpůsobit svým schopnostem, vlastnostem vozidla a nákladu, <b>předpokládanému stavebnímu a dopravně technickému stavu</b> komunikace, povětrnostním podmínkám a dalším okolnostem.",
        "Jet smíte jen takovou rychlostí, abyste <b>zastavili na vzdálenost, na kterou máte rozhled</b>.",
        "Náhle snížit rychlost nebo zastavit smíte jen tehdy, vyžaduje-li to bezpečnost provozu."
      ] },
      { t: "h", text: "Vzdálenost za vozidlem" },
      { t: "p", html: "Za vozidlem nechávejte <b>bezpečnou vzdálenost</b>, abyste zastavili i při jeho náhlém brzdění. Zákon ji v metrech nestanoví; v praxi se doporučují <b>alespoň 2 sekundy</b>." },
      W("following-distance"),
      W("stopping-distance"),
      { t: "examples", codes: ["RP1401113", "RP0606102", "RP0606133"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.turning", {
    summary: "Před odbočením vpravo se zařaďte <b>co nejblíže k pravému okraji</b>, před odbočením vlevo <b>co nejdále vlevo</b> v části vozovky pro váš směr. Otáčet se nesmíte na řízené křižovatce, na přechodu, na přejezdech a na nepřehledných místech.",
    laws: ["§ 21 zákona 361/2000 Sb.", "§ 24 zákona 361/2000 Sb.", "§ 30 zákona 361/2000 Sb."],
    blocks: [
      W("turn-positions"),
      { t: "h", text: "Odbočování" },
      { t: "list", items: [
        "Při odbočování na křižovatce i na místo mimo pozemní komunikaci dáváte <b>znamení o změně směru jízdy</b>.",
        "Řidič odbočující <b>nesmí ohrozit řidiče jedoucí za ním</b> a musí dbát zvýšené opatrnosti.",
        "Vpravo: co nejblíže k pravému okraji. Vlevo: <b>co nejdále vlevo v části vozovky určené pro váš směr</b> – s ohledem na rozměry vozidla a šířku vozovky. Na jednosměrce se k odbočení vlevo řadíte k levému okraji.",
        "Je-li zřízen odbočovací pruh, přejeďte do něj co nejdříve.",
        "Při odbočování vlevo dáváte přednost <b>protijedoucím vozidlům</b> a tramvajím (pokud nepokračujete po hlavní komunikaci, která se lomí), při odbočování vpravo i vlevo vozidlům ve vyhrazeném pruhu a cyklistům.",
        "Chodce přecházejícího komunikaci, na kterou odbočujete, nesmíte ohrozit."
      ] },
      { t: "callout", kind: "tip", html: "Odbočují-li vlevo dva protijedoucí řidiči, <b>vyhýbají se vlevo</b> – jejich vozidla se míjejí <b>pravými boky</b> (každý odbočí před tím druhým)." },
      { t: "h", text: "Znamení o změně směru" },
      { t: "list", items: [
        "Dáváte ho při odbočování, objíždění, předjíždění, přejíždění z pruhu do pruhu, při zajíždění k okraji a při rozjíždění od okraje.",
        "Kruhový objezd: při vjíždění a jízdě po něm <b>nedáváte</b> znamení (pokud nepřejíždíte z pruhu do pruhu); při vyjíždění dáváte znamení <b>vpravo</b>.",
        "Lomí-li se hlavní silnice a vy po ní pokračujete, dáváte znamení podle toho, kam se lomí; jedete-li rovně do vedlejší, znamení nedáváte."
      ] },
      { t: "h", text: "Otáčení a couvání" },
      { t: "table", head: ["Otáčet se a couvat nesmíte", "Poznámka"], rowHeads: true, rows: [
        ["Na nepřehledném nebo nebezpečném místě", "Nepřehledná zatáčka a její blízkost, před nepřehledným vrcholem stoupání, na něm a za ním."],
        ["Na křižovatce s řízeným provozem a v její těsné blízkosti", "Řízená = semafory nebo pokyny policisty. Na křižovatce upravené jen značkami se otáčet smíte."],
        ["Na přechodu pro chodce a na přejezdu pro cyklisty", "Ani v jejich těsné blízkosti."],
        ["Na železničním přejezdu a v jeho těsné blízkosti", "Ani když přejezdové zařízení funguje."],
        ["V tunelu a v jeho blízkosti", ""],
        ["Na jednosměrné komunikaci", "Couvat smíte, je-li to nezbytně nutné – třeba k zajetí do řady stojících vozidel nebo k vyjetí z ní."],
        ["Na dálnici a silnici pro motorová vozidla", "Zakázáno otáčení, couvání i vjíždění na střední dělicí pás (i tam, kde je přerušen)."]
      ] },
      { t: "list", items: [
        "Při otáčení a couvání <b>nesmíte ohrozit</b> ostatní účastníky (ani chodce); nemáte-li dostatečný rozhled, zajistěte bezpečnost <b>způsobilou a poučenou osobou</b>.",
        "Otočit se přes tramvajový pás v úrovni vozovky smíte, nezakazuje-li to značka nebo čára."
      ] },
      { t: "callout", kind: "trap", html: "Při couvání a odbočování zákon říká jen <b>„nesmí ohrozit“</b>, ne „ohrozit ani omezit“. A na jednosměrce couvat <b>smíte</b>, je-li to nezbytně nutné – šířka silnice ani troubení nerozhoduje." },
      { t: "examples", codes: ["RP0606137", "RP2407014", "RP0606047"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.priority", {
    summary: "Přednost určují v tomto pořadí: policista, semafor, svislé značky, a teprve když nic z toho není, <b>pravidlo pravé ruky</b>. Kdo vjíždí na silnici odjinud než z jiné silnice (z polní cesty, parkoviště, obytné zóny), dává přednost všem.",
    laws: ["§ 22 zákona 361/2000 Sb.", "§ 23 zákona 361/2000 Sb.", "§ 21 odst. 5 zákona 361/2000 Sb.", "§ 2 zákona 361/2000 Sb."],
    blocks: [
      { t: "p", html: "<b>Dát přednost v jízdě</b> znamená nezahájit jízdu nebo jízdní úkon ani v nich nepokračovat, kdyby řidič s předností musel <b>náhle</b> změnit směr nebo rychlost. Vždy zastavit nemusíte – kromě značky <b>Stůj, dej přednost v jízdě!</b>, kde zastavíte na místě s rozhledem do křižovatky." },
      { t: "h", text: "Co má přednost před čím" },
      { t: "list", ordered: true, items: [
        "Pokyny policisty (a dalších oprávněných osob).",
        "Světelné signály – jsou nadřazeny svislým značkám <b>upravujícím přednost</b> (ne všem značkám: třeba zákaz vjezdu platí dál).",
        "Svislé dopravní značky – jsou nadřazeny vodorovným.",
        "Vodorovné značky.",
        "Obecná pravidla zákona – např. pravidlo pravé ruky. Místní úprava (značky) je nadřazena obecné."
      ] },
      { t: "callout", kind: "tip", html: "Bliká-li na semaforu jen <b>přerušované žluté</b>, nejde o křižovatku řízenou světly – platí značky, a není-li žádná, pravidlo pravé ruky." },
      { t: "h", text: "Křižovatka" },
      { t: "list", items: [
        "Na vedlejší silnici (P4 Dej přednost, P6 Stůj) dáváte přednost <b>všem</b>, kdo se ke křižovatce blíží po hlavní – vozidlům, jezdcům na zvířatech, organizovanému útvaru chodců i průvodcům hnaných zvířat.",
        "Kde přednost upravena není, dáváte přednost vozidlům a jezdcům <b>přijíždějícím zprava</b> a také organizovanému útvaru chodců a průvodcům hnaných zvířat přicházejícím zprava.",
        "Při odbočování vlevo dáváte přednost protijedoucím (i na hlavní silnici, pokud protijedoucí jede také po hlavní).",
        "Do křižovatky nesmíte vjet, pokud byste v ní museli zastavit. Výjimkou je zastavení kvůli chodci na přechodu nebo kvůli dávání přednosti při odbočování vlevo – zastavení kvůli hustému provozu výjimkou není."
      ] },
      { t: "signs", codes: ["P2", "P1", "P4", "P6", "A3", "C1"] },
      W("intersection-trainer"),
      W("priority-sandbox"),
      { t: "h", text: "Vjíždění na pozemní komunikaci" },
      { t: "p", html: "Kdo vjíždí na pozemní komunikaci <b>z místa mimo ni</b> (parkoviště, dvůr, čerpací stanice) nebo z <b>účelové komunikace</b> (polní a lesní cesta), ze <b>stezky pro cyklisty</b> či z <b>obytné nebo pěší zóny</b>, musí dát přednost <b>všem</b> – vozidlům, jezdcům, organizovanému útvaru chodců i průvodcům zvířat – přijíždějícím zprava i zleva. Vyústění účelové komunikace není křižovatka, takže pravidlo pravé ruky tu neplatí." },
      { t: "callout", kind: "trap", html: "Vozidlo v <b>připojovacím pruhu</b> vpravo od vás nemá přednost zprava – zařazující se řidič vás nesmí ohrozit. A vjíždíte-li z polní cesty, dáváte přednost i vozidlům <b>zleva</b>." },
      { t: "h", text: "Kruhový objezd" },
      { t: "list", items: [
        "Přednost na kruhovém objezdu určují značky – obvykle <b>Kruhový objezd</b> spolu s <b>Dej přednost v jízdě!</b> na vjezdu, takže vozidla na objezdu mají přednost.",
        "Při vjíždění a jízdě po objezdu <b>nedáváte znamení</b> (kromě přejíždění mezi pruhy), při vyjíždění dáváte znamení <b>vpravo</b>."
      ] },
      { t: "h", text: "Chodci a tramvaje" },
      { t: "list", items: [
        "Chodce na přechodu nebo chodce, který zjevně hodlá přecházet, <b>nesmíte ohrozit ani omezit</b>; podle potřeby zastavíte před přechodem. Tato povinnost se netýká řidiče tramvaje.",
        "Na signál „Volno“ smíte odbočit vpravo, ale chodcům přecházejícím ve volném směru dáváte přednost."
      ] },
      { t: "examples", codes: ["RP0606110", "RP0606228", "RP0606457"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.stopping", {
    summary: "Zastavit a stát smíte <b>vpravo</b>, co nejblíže okraji, <b>v jedné řadě</b> a rovnoběžně s okrajem (na jednosměrce i vlevo). Zákon pak vyjmenovává místa, kde je to zakázáno – hlavně <b>5 m</b> před přechodem a od křižovatky a <b>15 m</b> od železničního přejezdu.",
    laws: ["§ 25 zákona 361/2000 Sb.", "§ 26 zákona 361/2000 Sb.", "§ 27 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "5 m", v: "před přechodem a přejezdem pro cyklisty; před i za hranicí křižovatky" },
        { k: "15 m", v: "před a za železničním přejezdem, podjezdem a tunelem" },
        { k: "30 m + 5 m", v: "před a za označníkem zastávky bez ostrůvku (není-li vyznačena čarami)" },
        { k: "3 m", v: "šířka volného jízdního pruhu, který musí zůstat" }
      ] },
      W("stopping-map"),
      { t: "h", text: "Jak zastavit a stát" },
      { t: "list", items: [
        "<b>Vpravo</b> ve směru jízdy co nejblíže k okraji; na <b>jednosměrné</b> komunikaci vpravo i vlevo.",
        "<b>V jedné řadě a rovnoběžně</b> s okrajem. V obci smí vozidlo do <b>3,5 t</b> stát i kolmo nebo šikmo a zastavit i ve druhé řadě, pokud tím neohrozí bezpečnost a plynulost provozu. Vozidlo nad 3,5 t jen v jedné řadě a rovnoběžně.",
        "Při <b>stání</b> musí zůstat volný alespoň jeden jízdní pruh široký <b>nejméně 3 m pro každý směr</b>, při <b>zastavení</b> nejméně 3 m pro oba směry.",
        "Při zajíždění k okraji i při rozjíždění od něj dáváte <b>znamení o změně směru</b>. Při rozjíždění nesmíte ostatní ohrozit.",
        "Dveře otevírat a nastupovat či vystupovat smíte, jen když tím nikoho neohrozíte."
      ] },
      { t: "h", text: "Kde nesmíte zastavit ani stát" },
      { t: "list", items: [
        "V nepřehledné zatáčce a v její blízkosti; před nepřehledným vrcholem stoupání, na něm a za ním.",
        "<b>Na přechodu pro chodce, na přejezdu pro cyklisty a méně než 5 m před nimi.</b>",
        "<b>Na křižovatce a méně než 5 m před její hranicí a 5 m za ní</b> – neplatí v obci na křižovatce tvaru T na protější straně vyúsťující komunikace.",
        "V připojovacím a odbočovacím pruhu.",
        "U zastávky autobusu, trolejbusu nebo tramvaje bez nástupního ostrůvku: ve vyznačeném úseku, jinak <b>30 m před označníkem a 5 m za ním</b> (kromě vozidel, pro která je zastávka určena).",
        "<b>Na železničním přejezdu, v podjezdu a v tunelu a méně než 15 m před nimi a za nimi.</b>",
        "Na mostě; na tramvajovém pásu; ve vyhrazeném jízdním pruhu a v pruhu pro cyklisty.",
        "Tam, kde by vozidlo zakrylo dopravní značku.",
        "Vedle souvislé čáry nebo ostrůvku, kdyby mezi vozidlem a čarou nezůstal volný pruh široký aspoň 3 m.",
        "<b>Před vjezdem</b> na pozemní komunikaci z polní nebo lesní cesty nebo z místa mimo komunikaci (např. z garáže).",
        "Na vyhrazeném parkovišti (kromě vozidel, pro která je vyhrazeno); na silniční vegetaci (tráva), není-li to povoleno místní úpravou.",
        "Chodník je pro chodce – stát na něm smíte jen tam, kde to dovoluje dopravní značka (parkoviště se stáním na chodníku)."
      ] },
      { t: "callout", kind: "warn", label: "Mimo obec a na rychlých silnicích", html: "Mimo obec na silnici I. třídy (a za snížené viditelnosti i na silnici II. a III. třídy) smíte zastavit a stát jen na místech označených jako parkoviště. Na <b>dálnici a silnici pro motorová vozidla</b> totéž – jen na parkovištích." },
      { t: "signs", codes: ["B28", "B29", "IP11a"] },
      { t: "callout", kind: "trap", html: "Zákazy se týkají <b>zastavení</b> (dobrovolného) a <b>stání</b>. <b>Zastavit vozidlo</b> kvůli provozu – v koloně, před semaforem, abyste viděli do křižovatky – smíte i na přechodu. V obytné a pěší zóně smíte <b>zastavit</b> kdekoli, ale <b>stát</b> jen na parkovišti." },
      { t: "p", html: "Držitel parkovacího průkazu pro osoby se zdravotním postižením smí v naléhavých případech nedodržet <b>zákaz stání</b> (ne zákaz zastavení), pokud neohrozí bezpečnost a plynulost provozu." },
      { t: "examples", codes: ["RP0606418", "RP0606465", "RP0606349"] },
      { t: "examples", n: 3 }
    ]
  });

  /* ------------------------------------------------------------------ */
  topic("rules.railway", {
    summary: "Před přejezdem buďte zvlášť opatrní. <b>50 m před ním a na něm nejvýše 30 km/h</b> (50 km/h při blikajícím bílém světle). Červená světla, zvuk a pohybující se závory znamenají: na přejezd nevjíždět.",
    laws: ["§ 28 zákona 361/2000 Sb.", "§ 29 zákona 361/2000 Sb.", "§ 17 odst. 5, § 24 a § 27 zákona 361/2000 Sb."],
    blocks: [
      { t: "facts", items: [
        { k: "30 km/h", v: "50 m před přejezdem a při jeho přejíždění" },
        { k: "50 km/h", v: "když svítí přerušované bílé světlo („přejezd volný“)" },
        { k: "15 m", v: "před a za přejezdem nesmíte zastavit ani stát" }
      ] },
      W("railway-crossing"),
      W("speed-limits", { vehicle: "car", road: "rail" }, "Rychlost u přejezdu"),
      { t: "h", text: "Jak se chovat před přejezdem" },
      { t: "list", items: [
        "Řidič si musí počínat <b>zvlášť opatrně</b> a přesvědčit se, zda může přejezd bezpečně přejet. Zastavovat vždy nemusí.",
        "Vozidla se před přejezdem řadí <b>za sebou v pořadí, v jakém přijela</b>.",
        "Přejezd nesmíte <b>zbytečně prodlužovat</b>.",
        "U značky <b>Stůj, dej přednost v jízdě!</b> zastavíte <b>na místě, odkud máte náležitý rozhled na trať</b> – ne na pevnou vzdálenost od značky.",
        "Když zastavíte před přejezdem za snížené viditelnosti, nesmíte svítit ani potkávacími světly, pokud byste oslnili protijedoucí."
      ] },
      { t: "h", text: "Na přejezd nesmíte vjet" },
      { t: "list", items: [
        "Svítí-li <b>dvě červená střídavě přerušovaná světla</b>.",
        "Zní-li <b>přerušovaný zvuk</b> houkačky nebo zvonku přejezdového zařízení.",
        "Sklápějí-li se, jsou-li sklopeny nebo zvedají-li se <b>závory</b>.",
        "Blíží-li se vlak (je vidět nebo slyšet, houká, píská).",
        "Dává-li pracovník dráhy znamení k zastavení (praporkem, za snížené viditelnosti červeným světlem).",
        "Nedovoluje-li situace <b>za přejezdem</b> bezpečně přejet a pokračovat v jízdě."
      ] },
      { t: "callout", kind: "trap", html: "Zvednuté závory ještě neznamenají „smíte jet“ – rozhoduje, zda nesvítí červená, nezní zvuk a nejede vlak. Bílé přerušované světlo dovoluje 50 km/h, ale opatrnost zůstává." },
      { t: "signs", codes: ["A32a", "A32b", "A31a", "P6"] },
      { t: "h", text: "Další zákazy u přejezdu" },
      { t: "list", items: [
        "Předjíždět nesmíte na přejezdu a v jeho těsné blízkosti.",
        "Otáčet se a couvat nesmíte na přejezdu a v jeho těsné blízkosti.",
        "Zastavit a stát nesmíte na přejezdu a méně než <b>15 m</b> před ním a za ním.",
        "Zastaví-li vozidlo na přejezdu, musí ho řidič z kolejí neprodleně odstranit, a když to nejde, varovat drážní vozidla."
      ] },
      { t: "examples", codes: ["RP0606122", "RP0606163", "RP0604332"] },
      { t: "examples", n: 3 }
    ]
  });
})();
