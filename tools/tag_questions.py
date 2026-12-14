#!/usr/bin/env python3
"""Přiřadí každé otázce 1–2 témata sekce Učení a vygeneruje learn/tags.js + learn/coverage.md.

Použití:  python3 tools/tag_questions.py [questions.json]

Postup:
  1. Načte otázky a id témat z learn/taxonomy.js (regexem, bez Node).
  2. Pro každou otázku spočítá skóre témat jejího okruhu podle klíčových slov
     (text otázky ×3, správná odpověď ×2, ostatní odpovědi ×1; bez diakritiky).
     Nejvyšší skóre = primární téma (vždy z okruhu otázky).
  3. Volitelné druhé téma (i z jiného okruhu) jen podle explicitní tabulky CROSS.
  4. tools/tag_overrides.json ({"kód otázky": ["téma", ...]}) má přednost před pravidly.
  5. Kontroly: každá otázka otagovaná, primární téma z vlastního okruhu, známá id.
     Při chybě skončí nenulovým kódem.

Jen standardní knihovna, deterministický výstup.
"""
import json
import os
import re
import sys
import unicodedata
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAXONOMY = os.path.join(ROOT, "learn", "taxonomy.js")
OVERRIDES = os.path.join(ROOT, "tools", "tag_overrides.json")
OUT_JS = os.path.join(ROOT, "learn", "tags.js")
OUT_MD = os.path.join(ROOT, "learn", "coverage.md")


def norm(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s.lower()).strip()


# ---------------------------------------------------------------------------
# Pravidla: téma -> [(regex na normalizovaném textu, váha)]
# ---------------------------------------------------------------------------
R = {
    # ---- Pravidla provozu ----
    "rules.terms": [
        (r"\bje:?$|\bse rozumi\b|\brozumi se\b|\bpodle zakona\b.*\bje\b", 1),
        (r"nemotorov\w* vozidl|motorov\w* vozidlo je|^(jizdni souprava|vozovka|krajnice|jizdni pas|jizdni pruh|pozemni komunikace|chodnik|krizovatka|obec|zastaveni|stani|organizovan\w* skupin|ucastnik\w*)", 3),
        (r"\bdefinic|\bpojem\b|pojmem", 3),
        (r"krajnic", 2),
        (r"neprehledn\w* (zatack|krizovat|misto)|snizen\w* viditelnost\w* (se )?rozumi", 2),
    ],
    "rules.driver": [
        (r"alkohol|navykov|dechov\w* zkous|odberu krve|lekarsk\w* vysetren", 4),
        (r"telefon|hovorov|zobrazovac\w* zarizeni|tablet", 4),
        (r"\bdoklad|ridicsk\w* prukaz|osvedceni o registraci|zelen\w* kart|pojisten", 2),
        (r"\bunav|zdravotn\w* zpusobil|\bleky\b|\bleku\b", 2),
        (r"\bridic je povinen|\bridic nesmi|\bridic smi\b|\bridici je zakazano", 1),
        (r"\bohrozit\b|ohleduplnost", 1),
        (r"kour|cerpac\w* stanic|pred cerpanim|mentor|sedmnactilet|\bl17\b|autoskol|vysilack|mikrofon|antiradar|zadatel o ridic", 8),
    ],
    "rules.motor-driver": [
        (r"bezpecnostn\w* pas|zadrzovac\w* system|zadrzn\w* system|autosedac|detsk\w* sedac|vajicko", 6),
        (r"\bprilb|ochrann\w* bryl|ochrann\w* prilb", 4),
        (r"za dne|denni\w* sviceni|svitilny pro denni", 3),
        (r"\bridic motorov\w* vozidla\b", 1),
    ],
    "rules.operator": [
        (r"provozovatel", 6),
    ],
    "rules.lanes": [
        (r"jizdni\w* pruh|\bpruh\w*\b", 2),
        (r"zarad|\bradit\b|\bradi se|\brazeni", 3),
        (r"stridav\w*|zipov|pripojovac|odbocovac\w* pruh|prubezn\w* pruh|souvisl\w* proud|vyhrazen\w* pruh", 3),
        (r"jezdit vpravo|jet vpravo|vpravo u okraje|pri pravem okraji|co nejbliz\w* k pravemu|po pravem okraji|vlevo od|vyjizdet z rady|v obou smerech", 2),
        (r"jednosmern", 1),
    ],
    "rules.overtaking": [
        (r"predjizd|predjet|predjel|predjizden", 6),
        (r"objizd|objet\b|vyhyban|vyhnout|vyhne|bocni\w* odstup|bocni vzdalenost", 4),
    ],
    "rules.speed": [
        (r"\d+ ?km ?/ ?h|km\.h|km/hod", 2),
        (r"rychlost", 2),
        (r"bezpecn\w* vzdalenost|vzdalenost za vozidl|odstup", 3),
        (r"nejvyssi dovolen\w* rychlost|v obci|mimo obec", 1),
    ],
    "rules.turning": [
        (r"odbocov|odbocit|odboci\b|odbocuj|odbocen", 4),
        (r"otac|otocit|otoceni", 5),
        (r"couv", 5),
    ],
    "rules.priority": [
        (r"prednost", 4),
        (r"zprava|zleva|pravidl\w* prave ruky", 2),
        (r"kruhov\w* objezd", 3),
        (r"vjizd\w* na pozemni komunikac|vyjizd\w* (z|na)|z mista lezici\w* mimo|z ucelove|z obytne|z chodniku|z parkovist|z cerpaci", 3),
        (r"hlavni pozemni komunikac|vedlejsi pozemni komunikac|krizovatk", 2),
        (r"neomezit|neohrozit|omezit ani ohrozit", 1),
    ],
    "rules.stopping": [
        (r"\bstani\b|\bstat\b|\bstoji\b|parkov|zaparkov", 4),
        (r"zastaveni|zastavit a stat|zastavit|zastavuj", 2),
        (r"\b(5|15|20|30|3) m\b|prechod\w* pro chodce.*\bm\b", 1),
        (r"nastupovan|vystupovan|naklad\w* nebo vyklad|nastoupeni nebo vystoupeni", 2),
        (r"zajistit vozidlo|zajisteni vozidla|parkovaci brzd|opustit vozidlo|vystupovat z vozidla|otevirat dvere", 3),
    ],
    "rules.railway": [
        (r"zeleznicn\w* prejezd|prejezd(?!\w* pro cyklist)", 8),
        (r"zavor|kolejov\w* vozid|vlak", 4),
    ],
    "rules.signals": [
        (r"smerov\w* svetl|smerovk|smerov\w* znamen|zmenu smeru jizdy", 5),
        (r"vystrazn\w* (zvukov|svetel)|zvukov\w* (vystrazn\w* )?znamen|svetel\w* (vystrazn\w* )?znamen|houkac|zvukov\w* signal", 5),
        (r"potkavac|dalkov|mlhov|obrysov|parkovac\w* svetl|svitil|osvetl|svitit|rozsvic|oslnen|oslnit", 4),
        (r"snizen\w* viditelnost|\bznameni\b", 2),
        (r"vystrazn\w* svetl", 3),
    ],
    "rules.motorway": [
        (r"dalnic|silnic\w* pro motorov|nouzov\w* (pruh|odstavn)|zachranarsk\w* ulick|odpocivk", 6),
        (r"pripojovac\w* pruh|odbocovac\w* pruh|stredni\w* deliciho|delici\w* pas", 2),
    ],
    "rules.zones": [
        (r"obytn\w* zon|pesi\w* zon|sdilen\w* zon", 8),
        (r"\bzon[aeuy]\b|\bzone\b", 2),
    ],
    "rules.special-vehicles": [
        (r"prav\w* prednostn\w* jizdy|zvlastn\w* vystrazn|majak|modr\w* svetl|modr\w* (prerusovan|vystrazn)|oranzov\w* (svetl|vystrazn)", 7),
        (r"hromadn\w* doprav|linkov|zastavk|tramvaj|trolejbus|autobus\w* .*odjizd|prepravujici\w* deti|preprave\w* deti|skolni", 3),
    ],
    "rules.obstacle": [
        (r"prekazk|porucha|poruch|nepojizdn|trojuhelnik|odstranit vozidlo|odtahov", 5),
        (r"tunel", 6),
        (r"vystrazn\w* svetl", 1),
    ],
    "rules.towing": [
        (r"vlec(?!n\w* (souprava|vozidl))|vlecen|tazen\w* vozidl|tazne\w* (tyc|lano)|\btyc\b|\blano\b|vlecne lano|vlecna tyc", 7),
    ],
    "rules.transport": [
        (r"preprav", 3),
        (r"naklad|presah|lozn\w* plo", 3),
        (r"precniv|vycniv", 6),
        (r"zvir", 1),
        (r"\bosob\b.*vozid|pocet osob|vice osob|sedadl|cestujic|spolujezd|deti mladsi|dite mladsi|\bdite\b|\bdeti\b", 2),
    ],
    "rules.accident": [
        (r"dopravn\w* nehod|nehod", 7),
        (r"\bskod|zraneni|usmrcen|policii", 2),
    ],
    "rules.pedestrians": [
        (r"chodc|chodec|chodci", 5),
        (r"prechod\w* pro chodce|chodnik|nevidom|vedouc\w* (jizdni )?kolo|reflexn|chuze|jdouc", 3),
        (r"\bdeti\b|\bdite\b", 1),
    ],
    "rules.cyclists": [
        (r"cyklist|jizdn\w* kol|na kole|kolem\b|moped|kolobezk|osobn\w* technick|segway", 6),
        (r"jezd\w* na zvir|potahov|hnan|vedeni zvir|zvirat", 3),
        (r"prejezd\w* pro cyklist|stezk", 3),
    ],
    "rules.traffic-control": [
        (r"uprav\w* provozu|mistni uprav|prechodn\w* uprav|obecn\w* uprav", 6),
        (r"policist|pokyn|oprav\w* osob|usmernov|rizeni provozu", 4),
        (r"svetel\w* signal|semafor|dopravn\w* znack|dopravn\w* zarizen|stuj|volno", 2),
    ],

    # ---- Dopravní značky a signály ----
    "signs.warning": [
        (r"vystrazn\w* (dopravn\w* )?znack|vystraznych znacek|upozornuj|upozorneni|upozornovan", 3),
        (r"zatack|smerov\w* oblouk|klesan|stoupan|zuzuj|nerovnost|smyk|ztrat|naledi|mlh|kour|stad|zver|zvirat|kamen|padaj|vitr|poryv|letadl|kolona|nehod|sterk|nabrez|most|deti|prace na pozemni", 2),
    ],
    "signs.priority": [
        (r"hlavni pozemni komunikac|vedlejsi pozemni komunikac|dej prednost|stuj, dej prednost|\bstuj\b|upravuj\w* prednost|prednost v jizde (protijedouc|pred protijedouc)|prednost pred protijedouc", 5),
        (r"prednost", 2),
        (r"krizovat", 1),
    ],
    "signs.prohibitory": [
        (r"zakazuj|\bzakaz\b|zakaz\w* (vjezd|vstup|predjizd|stani|zastav|odboc|otac)|ukoncuj\w* platnost|konec .*zakaz|jiny zakaz", 4),
        (r"nejvyssi dovolen\w* rychlost|rychlost\w* nejvyse|nesmi\w* (jet|vjet|zastavit|stat|odbocit)|nesmite", 2),
        (r"\b\d+ ?km ?/ ?h", 1),
        (r"okamzit\w* (hmotnost|sirk|vysk|delk)", 4),
    ],
    "signs.mandatory": [
        (r"prikazuj|prikazan\w* (smer|jizd|objizd)|snehov\w* retez|nejnizsi dovolen\w* rychlost|stezk\w* pro|musi\w* odbocit|musite odbocit", 5),
    ],
    "signs.information": [
        (r"\boznacuj|\binformuj|informativn", 2),
        (r"parkovist|jednosmern|obytn\w* zon|pesi\w* zon|sdilen\w* zon|zonov|\bzon[aeyu]\b|\bobce?\b|\bobci\b|dalnic|slep\w* pozemn|tunel|zastavk|smerov\w* tabulk|cyklistick\w* tras|zachytn|servisn\w* mist|placen|parkovac\w* kotouc|nemocnic|cerpaci", 3),
    ],
    "signs.additional": [
        (r"dodatkov|\btabulk", 6),
    ],
    "signs.markings": [
        (r"vodorovn", 6),
        (r"\bcar[auy]?\b|cary|sipk|piktogram|klikat|zlut\w* zkrizen|prostor\w* (urcen\w* )?pro cyklist|prechod\w* pro chodce|na vozovce tento symbol|stopcar", 3),
    ],
    "signs.lights": [
        (r"svetel\w* signal|semafor|signaliz|svetel\w* signalizacn|prerusovan\w* (zlut|cerven|bil)|cerven\w* svetl|zelen\w* (svetl|sipk)|oranzov|\bvolno\b|signal\w* \S*stuj|\bsignal", 5),
    ],
    "signs.police": [
        (r"policist|\bpaz|postoj|zastavovan\w* vozid|zvednut|osob\w* oprav|pokyn|akustick|zvukov\w* (signal|znameni)|houkac|terc", 5),
    ],
    "signs.devices": [
        (r"smerov\w* sloup|sloupk|zabran|smerovac\w* desk|vodic\w* desk|kuzel|dopravn\w* zarizen|zrcadl|retardér|zpomalovac|svodidl", 6),
        (r"nevidom|\bhul\b|zvlastn\w* oznacen|oznaceni osob|ridic\w* zacatecnik|mene zkusen", 3),
    ],

    # ---- Bezpečná jízda ----
    "safe.physics": [
        (r"brzdn\w* drah|zastavn\w* drah|reakcn\w* (doba|draha|dobu)|smyk|aquaplan|aquaplan|prilnavost|adheze|\babs\b|\besp\b|odstrediv|setrvac|zablokova|kinetick|dostredn|prilnavost", 5),
        (r"brzd|tren|hmotnost\w* vozidla", 1),
    ],
    "safe.distance": [
        (r"odstup|zorn\w* (pole|uhel)|periferni|rozhled|vzdalenost|vidit|vyhled|mrtv\w* (uhel|bod)|zpetn\w* zrcat", 3),
        (r"rychlost", 1),
    ],
    "safe.defensive": [
        (r"\bdite\b|\bdeti\b|chodc|chodec|zver|zvir|cyklist|predvid|ohleduplnost|defenzivn|senior|starsi|starych|mladi|predpoklad|neocekavan|chyb\w* ostatnich", 3),
        (r"zvysen\w* opatrnost|opatrn", 1),
    ],
    "safe.driver-state": [
        (r"alkohol|unav|\bleky\b|\bleku\b|\blek\b|drog|navykov|mikrospan|telefon|rozptyl|psychick|stres|agresiv|emoc|nemoc|kofein|soustreden|pozornost|ospal|spanek|jidl|navigac|hudb|vztek|sebe(vedom|duver)|nachlaz|zdravotn", 5),
    ],
    "safe.weather": [
        (r"mlh|\bdest|desti|destiv|snih|snehov|naled|nasled|zim[aeuy]?\b|v zime|\bnoc|\bnocni|\btma|\btme|za tmy|soumrak|oslne|oslnen|\bvitr|vetr|mokr|kluzk|leto|letni|horko|kalu|blat|listi|nameraz|namraz|teplot|slunc|zimni", 4),
    ],
    "safe.vehicle-control": [
        (r"pneumatik|dezen|kontrolk|palivo|spotreb|ekologick|hospodar|brzdov\w* kapalin|olej|chladic|akumulator|baterie|\bradit\b|razeni|prevodov|rychlostn\w* stup|spojk|volant|katalyzat|hybrid|elektromobil|startovan|nahustit|tlak\w* (v )?pneu|motorov\w* brzd|otack|posilovac|zavazadl|stresni nosic|nastaveni sedadl|oprerk|svetlomet|stierac|klimatizac|start-stop|ovladan", 4),
    ],
    "safe.motorcycle": [
        (r"motocykl|motorkar|jednostop|nakl[ao]n|protismyk|kombinez|chranic|vizir|spolujezdc", 6),
    ],
    "safe.heavy": [
        (r"nakladn\w* (automobil|vozid)|autobus|souprav|prives|naves|vzduchotlak|retarder|odlehcovac|tahac|kamion|cestujic", 5),
        (r"naklad", 2),
    ],

    # ---- Dopravní situace ----
    "sit.intersection": [
        (r"projede|projizd|poradi|pořadí|v jakem poradi|jako prvni|jako druh|jako posledn|posledni|prvni", 3),
        (r"prednost", 4),
        (r"krizovat|kruhov\w* objezd", 2),
    ],
    "sit.overtaking": [
        (r"predjizd|predjet|predjel|objizd|objet\b|bocni\w* odstup|vyhnout|vyhyb", 6),
        (r"cyklist", 3),
    ],
    "sit.railway-tram": [
        (r"zeleznicn\w* prejezd|prejezd(?!\w* pro cyklist)|zavor|tramvaj|kolejov|vlak", 7),
    ],
    "sit.pedestrians": [
        (r"chodc|chodec|chodci|prechod\w* pro chodce|nevidom|\bdite\b|\bdeti\b|skolak", 6),
    ],
    "sit.other": [
        (r"jizdni\w* pruh|zarad|zastav|stat\b|stani|parkov|couv|otac|rychlost|odboc|dalnic|tunel|nehod|zachranarsk|houkac|majak|autobus", 1),
    ],

    # ---- Podmínky provozu vozidel ----
    "veh.inspection": [
        (r"technick\w* prohlidk|stanic\w* technick|\bstk\b|kontroln\w* nalepk|evidencn\w* kontrol|mereni emis|emisi|lhut", 6),
        (r"technick\w* kontrol|silnicn\w* kontrol", 3),
    ],
    "veh.registration": [
        (r"registr|registracn\w* znack|tabulk\w* s registracni|prestav|histori|technick\w* prukaz|osvedceni o registraci|vyrazen|zanik|zmen\w* vlastnik|vlastnik|dovoz|schvalen\w* technick|exportn|zvlastn\w* registracn", 5),
    ],
    "veh.equipment": [
        (r"vybav|lekarnick|pneumatik|dezen|svetl|zarovk|reflexn|trojuhelnik|palivo|\blpg\b|\bcng\b|zrcatk|zabezpecovac|zvukov\w* vystrazn|stierac|ostrikovac|pojistk|tlumic|vyfuk|hluk|ochrann\w* prilb|zimni|retez", 4),
    ],
    "veh.combinations": [
        (r"prives|naves|souprav|tazn\w* zarizen|osobn\w* lehk|privesn|pripojn", 6),
        (r"hmotnost", 2),
    ],

    # ---- Související předpisy ----
    "law.license-groups": [
        (r"skupin|podskupin|ridicsk\w* opravnen|opravnen\w* (k rizeni|skupiny)|\b(am|a1|a2|b1|be|c1|c1e|ce|d1|d1e|de|t)\b|ctyrkolk|trikolk", 5),
        (r"\bvek|let\b|ridit (motorov|vozidl)", 1),
    ],
    "law.license-docs": [
        (r"ridicsk\w* prukaz|platnost|zdravotn\w* zpusobil|lekarsk|posudek|registr ridicu|ztrat|odcizen|vymen|zkusebn\w* dob|prohlidk|mezinarodn\w* ridic|poskozen|zmen\w* udaj|vratit|odevzdat|obecni\w* urad|obecn\w* urad", 4),
    ],
    "law.points": [
        (r"\bbod|zadrz|zakaz\w* cinnost|pokut|prestup|sankc|blokov|vraceni ridicskeho|odebr|nejvyssi\w* pocet", 5),
    ],
    "law.insurance": [
        (r"pojist|ruceni|kancelar pojistitel|zelen\w* kart|odpovednost\w* za skod|\bskod|odskodn|garancn", 6),
    ],
    "law.roads": [
        (r"pozemn\w* komunikac\w* (se )?del|dalnic|\bsilnic|mistn\w* komunikac|ucelov\w* komunikac|sjizdnost|zpoplatn|dalnicn\w* znamk|elektronick\w* (dalnic|myt)|myt[ao]?\b|rozmer|nejvets\w* (povolen\w* )?(sirk|vysk|delk)|sirk|vysk|delk|spravc|uzavirk|objizdk|zimni udrzb|znecist", 4),
    ],
    "law.professional": [
        (r"doba rizeni|dobu rizeni|prestavk|tachograf|kart\w* ridice|profesn\w* zpusobil|odpocin|bezpecnostn\w* prestavk|skoleni|dopravn\w* psycholog|zakonik prace|pracovn\w* dob|dopravce", 6),
    ],

    # ---- Zdravotnická příprava ----
    "aid.scene": [
        (r"\b155\b|\b112\b|tisnov|operator|povinnost\w* .*pomoc|neposkytnut|bezpecnost|zachranar|tridit|tride|prvn\w* pomoc|reflexn\w* vest|nehod|zajistit misto|zachrann|lekarnick|vyprostit|vyprosteni|vytahn", 4),
    ],
    "aid.cpr": [
        (r"resuscitac|stlacov|stlacen|masaz srdce|hrudn\w* kost|hrudnik|dychani z ust|vdech|frekvenc|defibrilat|\baed\b|30 ?: ?2|neprim\w* masaz|zastav\w* (obehu|srdce)|srdecn\w* zastav", 6),
    ],
    "aid.unconscious": [
        (r"bezvedom|vedomi|zaklon|dychac\w* cest|stabilizovan|zotavovac|\bdycha|dychani|sejmout prilb|snimat prilb|prilb|oslov|zatres", 5),
    ],
    "aid.injuries": [
        (r"krvacen|zlomen|pater|\bsok|popalen|tlakov\w* obvaz|skrtidl|zaskrc|tekutin|\brana|ranu|cizi teles|chlad|zaver|omrz|epilept|kreci|cukrovk|infarkt|bolest|naraz hlavy|poraneni|mozk|oko|zvraceni", 5),
    ],
}

# Fallback téma, když žádné pravidlo nezabere.
FALLBACK = {
    "rules": "rules.terms",
    "signs": "signs.information",
    "safe": "safe.defensive",
    "sit": "sit.other",
    "veh": "veh.equipment",
    "law": "law.license-docs",
    "aid": "aid.scene",
}

# Značky: první sloveso správné odpovědi o kategorii napoví nejvíc.
SIGN_VERB = [
    (r"^\W*(upozornuje|upozornuji)\b", "signs.warning", 6),
    (r"^\W*(zakazuje|ukoncuje platnost|zakaz\b)", "signs.prohibitory", 6),
    (r"^\W*(prikazuje|prikazany smer)", "signs.mandatory", 6),
    (r"^\W*(oznacuje|informuje|vyznacuje)", "signs.information", 2),
]

# Druhé téma (i z jiného okruhu): (primární, druhé, regex na text otázky + správnou odpověď)
CROSS = [
    ("sit.intersection", "rules.priority", r"prednost|projede|projizd|poradi|krizovat"),
    ("sit.railway-tram", "rules.railway", r"zeleznicn\w* prejezd|prejezd(?!\w* pro cyklist)|zavor"),
    ("sit.pedestrians", "rules.pedestrians", r"chodc|chodec|prechod\w* pro chodce|nevidom"),
    ("sit.overtaking", "rules.overtaking", r"predjizd|predjet|predjel|objizd|bocni\w* odstup"),
    ("signs.prohibitory", "rules.speed", r"nejvyssi dovolen\w* rychlost|\d+ ?km ?/ ?h|rychlost"),
    ("signs.prohibitory", "rules.stopping", r"zastaven|\bstani\b|\bstat\b"),
    ("signs.information", "rules.zones", r"obytn\w* zon|pesi\w* zon|sdilen\w* zon"),
    ("signs.information", "rules.stopping", r"parkovist"),
    ("signs.warning", "rules.railway", r"zeleznicn\w* prejezd"),
    ("signs.lights", "rules.railway", r"zeleznicn\w* prejezd|prejezd(?!\w* pro cyklist)"),
    ("safe.driver-state", "rules.driver", r"alkohol|navykov|drog"),
    ("rules.traffic-control", "signs.police", r"policist|pokyn\w* (osoby|policist)"),
]

# Definice pojmů (§ 2) v okruhu pravidel: rules.terms; pokud pojem jasně patří k jinému
# tématu (podle textu otázky), je to téma první a rules.terms druhé.
DEFINITION = r'^"[^"]+"\s*(je)?\s*:?\s*$|^"[^"]+" (je|znamena)\b|se rozumi|rozumi se|^(?!(tento|tato|toto|tyto|ten) )[a-z ]+ znamena( povinnost)?:?$|^[a-z ]+ je:?$'
DEF_SECOND_MIN = 6

AMBIG_RATIO = 0.8  # druhé nejlepší skóre >= 80 % nejlepšího -> do seznamu nejednoznačných


def parse_taxonomy(path):
    src = open(path, encoding="utf-8").read()
    smap = dict(re.findall(r'^\s*(\w+):\s*"([^"]+)"\s*,?\s*$', src.split("function t(")[0], re.M))
    topics = []
    for key, tid, title in re.findall(r't\("(\w+)",\s*"([\w.-]+)",\s*"([^"]*)"', src):
        topics.append({"id": tid, "key": key, "scope": smap[key], "title": title})
    return smap, topics


def answers(q):
    ok, other = "", []
    for a in q["questionAnswers"]:
        txt = (a.get("multilingualAnswerTexts") or {}).get("cs") or ""
        if a["answerId"] == q["correctAnswerId"]:
            ok = txt
        else:
            other.append(txt)
    return ok, other


def score_topics(q, cand, compiled):
    qt = norm(q["questionText"])
    ok, other = answers(q)
    okn, othn = norm(ok), norm(" | ".join(other))
    scores = OrderedDict()
    for tid in cand:
        s = 0
        for rx, w in compiled.get(tid, []):
            s += w * (3 * bool(rx.search(qt)) + 2 * bool(rx.search(okn)) + 1 * bool(rx.search(othn)))
        scores[tid] = s
    return scores, qt, okn


def main():
    qpath = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "questions.json")
    questions = sorted(json.load(open(qpath, encoding="utf-8")), key=lambda q: q["id"])
    smap, topics = parse_taxonomy(TAXONOMY)
    tby = {t["id"]: t for t in topics}
    scope_key = {v: k for k, v in smap.items()}
    errors = []

    for tid in list(R) + list(FALLBACK.values()):
        if tid not in tby:
            errors.append("pravidlo pro neznámé téma %s" % tid)
    compiled = {tid: [(re.compile(p), w) for p, w in pats] for tid, pats in R.items()}
    sign_verb = [(re.compile(p), t, w) for p, t, w in SIGN_VERB]
    cross = [(a, b, re.compile(p)) for a, b, p in CROSS]
    global DEF_RX
    DEF_RX = re.compile(DEFINITION)

    overrides = {}
    if os.path.exists(OVERRIDES):
        raw = json.load(open(OVERRIDES, encoding="utf-8"))
        overrides = {k: v for k, v in raw.items() if not k.startswith("_")}
    codes = {q["questionCode"] for q in questions}
    for code, ids in overrides.items():
        if code not in codes:
            errors.append("override pro neexistující otázku %s" % code)
        for tid in ids:
            if tid not in tby:
                errors.append("override %s: neznámé téma %s" % (code, tid))

    tags = OrderedDict()
    ambiguous, fallback, rule_based = [], [], 0
    for q in questions:
        key = scope_key.get(q["_scope"])
        if key is None:
            errors.append("otázka %s: neznámý okruh %r" % (q["questionCode"], q["_scope"]))
            continue
        cand = [t["id"] for t in topics if t["key"] == key]
        scores, qt, okn = score_topics(q, cand, compiled)
        if key == "signs":
            for rx, tid, w in sign_verb:
                if rx.search(okn):
                    scores[tid] += w
        ranked = sorted(cand, key=lambda t: (-scores[t], cand.index(t)))
        best = ranked[0]
        note = None
        if scores[best] <= 0:
            best = FALLBACK[key]
            note = "fallback"
        elif scores[ranked[1]] >= AMBIG_RATIO * scores[best]:
            note = "nejednoznačné: " + ", ".join("%s=%d" % (t, scores[t]) for t in ranked[:3])
        ids = [best]
        if key == "rules" and DEF_RX.search(qt):
            # druhé téma jen podle textu otázky (pojmu), ne podle odpovědí
            qs_ = OrderedDict((t, sum(w * 3 for rx, w in compiled.get(t, []) if rx.search(qt))) for t in cand if t != "rules.terms")
            other = sorted(qs_, key=lambda t: (-qs_[t], cand.index(t)))
            # pojem patřící k jinému tématu (např. „Dálnice“) -> to téma první, pojmy druhé
            ids = [other[0], "rules.terms"] if qs_[other[0]] >= DEF_SECOND_MIN else ["rules.terms"]
            note = None
        text = qt + " " + okn
        for a, b, rx in cross:
            if a == ids[0] and len(ids) < 2 and rx.search(text):
                ids.append(b)
        if q["questionCode"] in overrides:
            ids = list(overrides[q["questionCode"]])
        else:
            rule_based += 1
            if note == "fallback":
                fallback.append(q)
            elif note:
                ambiguous.append((q, note))
        tags[q["id"]] = ids

    # Kontroly
    for q in questions:
        ids = tags.get(q["id"]) or []
        if not ids:
            errors.append("otázka %s je bez tématu" % q["questionCode"])
            continue
        if len(ids) > 2:
            errors.append("otázka %s má víc než 2 témata" % q["questionCode"])
        if len(set(ids)) != len(ids):
            errors.append("otázka %s má duplicitní téma" % q["questionCode"])
        p = tby.get(ids[0])
        if p and p["scope"] != q["_scope"]:
            errors.append("otázka %s: primární téma %s není z okruhu otázky" % (q["questionCode"], ids[0]))

    # learn/tags.js
    body = ",".join('%d:%s' % (qid, json.dumps(ids, ensure_ascii=False, separators=(",", ":"))) for qid, ids in tags.items())
    js = ("/* GENEROVÁNO tools/tag_questions.py – needitovat ručně. */\n"
          "(function(){ var T = {" + body + "}; if (window.Learn) window.Learn.tags = T; })();\n")
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write(js)

    # learn/coverage.md
    qby = {q["id"]: q for q in questions}
    lines = ["# Pokrytí otázek tématy", "",
             "Generováno `tools/tag_questions.py` – needitovat ručně.", "",
             "- otázek: %d, otagováno: %d" % (len(questions), sum(1 for v in tags.values() if v)),
             "- ručně určeno (`tools/tag_overrides.json`): %d, podle pravidel: %d" % (len(overrides), rule_based),
             "- s druhým tématem: %d (z toho z jiného okruhu: %d)" % (
                 sum(1 for v in tags.values() if len(v) > 1),
                 sum(1 for qid, v in tags.items() if len(v) > 1 and tby[v[1]]["scope"] != qby[qid]["_scope"])),
             "",
             "Sloupce: *prim.* = otázky, kde je téma první (procvičení v rámci okruhu); "
             "*druhé* = otázky, kde je téma druhé (často z jiného okruhu); *body* = součet bodů primárních otázek; "
             "*% okruhu* = podíl primárních otázek na okruhu.", ""]
    lines += ["## Souhrn okruhů", "", "| Okruh | Otázek | Bodů | Témat | Min / max otázek na téma |", "|---|---:|---:|---:|---|"]
    prim = {t["id"]: [] for t in topics}
    sec = {t["id"]: [] for t in topics}
    for qid, ids in tags.items():
        prim[ids[0]].append(qby[qid])
        for tid in ids[1:]:
            sec[tid].append(qby[qid])
    for key, scope in smap.items():
        qs = [q for q in questions if q["_scope"] == scope]
        ts = [t for t in topics if t["key"] == key]
        cnt = [len(prim[t["id"]]) for t in ts]
        lines.append("| %s | %d | %d | %d | %d / %d |" % (key, len(qs), sum(q["pointsCount"] for q in qs), len(ts), min(cnt), max(cnt)))
    for key, scope in smap.items():
        n = sum(1 for q in questions if q["_scope"] == scope)
        lines += ["", "## %s – %s" % (key, scope), "", "| Téma | Název | prim. | druhé | body | % okruhu |", "|---|---|---:|---:|---:|---:|"]
        for t in topics:
            if t["key"] != key:
                continue
            p = prim[t["id"]]
            flag = " ⚠" if len(p) == 0 or len(p) > 80 or len(p) < 4 else ""
            lines.append("| `%s`%s | %s | %d | %d | %d | %.1f %% |" % (
                t["id"], flag, t["title"], len(p), len(sec[t["id"]]), sum(q["pointsCount"] for q in p), 100.0 * len(p) / n if n else 0))
    lines += ["", "## Fallback (žádné pravidlo nezabralo, bez override)", ""]
    lines += ["- `%s` → `%s` – %s" % (q["questionCode"], tags[q["id"]][0], q["questionText"].strip()[:100]) for q in fallback] or ["- žádné"]
    lines += ["", "## Nejednoznačná pravidla (bez override; zkontrolováno ručně)", ""]
    lines += ["- `%s` → %s – %s (%s)" % (q["questionCode"], ", ".join("`%s`" % t for t in tags[q["id"]]), q["questionText"].strip()[:90], note)
              for q, note in ambiguous] or ["- žádné"]
    lines.append("")
    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print("otázek %d, otagováno %d, override %d, fallback %d, nejednoznačných %d" % (
        len(questions), sum(1 for v in tags.values() if v), len(overrides), len(fallback), len(ambiguous)))
    for e in errors:
        print("CHYBA", e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
