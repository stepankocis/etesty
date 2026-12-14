# Pokrytí otázek tématy

Generováno `tools/tag_questions.py` – needitovat ručně.

- otázek: 1135, otagováno: 1135
- ručně určeno (`tools/tag_overrides.json`): 340, podle pravidel: 795
- s druhým tématem: 360 (z toho z jiného okruhu: 242)

Sloupce: *prim.* = otázky, kde je téma první (procvičení v rámci okruhu); *druhé* = otázky, kde je téma druhé (často z jiného okruhu); *body* = součet bodů primárních otázek; *% okruhu* = podíl primárních otázek na okruhu.

## Souhrn okruhů

| Okruh | Otázek | Bodů | Témat | Min / max otázek na téma |
|---|---:|---:|---:|---|
| rules | 444 | 888 | 22 | 4 / 45 |
| signs | 222 | 222 | 10 | 1 / 72 |
| safe | 156 | 312 | 8 | 7 / 34 |
| sit | 154 | 616 | 5 | 11 / 65 |
| veh | 45 | 45 | 4 | 4 / 16 |
| law | 79 | 158 | 6 | 2 / 26 |
| aid | 35 | 35 | 4 | 6 / 12 |

## rules – Znalost pravidel provozu na pozemních komunikacích

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `rules.terms` | Základní pojmy | 45 | 43 | 90 | 10.1 % |
| `rules.driver` | Povinnosti řidiče | 38 | 1 | 76 | 8.6 % |
| `rules.motor-driver` | Řidič motorového vozidla | 10 | 3 | 20 | 2.3 % |
| `rules.operator` | Provozovatel vozidla | 4 | 1 | 8 | 0.9 % |
| `rules.lanes` | Směr jízdy a jízdní pruhy | 27 | 5 | 54 | 6.1 % |
| `rules.overtaking` | Předjíždění, objíždění, vyhýbání | 27 | 15 | 54 | 6.1 % |
| `rules.speed` | Rychlost a vzdálenost | 15 | 14 | 30 | 3.4 % |
| `rules.turning` | Odbočování, otáčení a couvání | 13 | 10 | 26 | 2.9 % |
| `rules.priority` | Přednost v jízdě a křižovatky | 25 | 78 | 50 | 5.6 % |
| `rules.stopping` | Zastavení a stání | 28 | 16 | 56 | 6.3 % |
| `rules.railway` | Železniční přejezd | 14 | 14 | 28 | 3.2 % |
| `rules.signals` | Znamení a osvětlení | 21 | 7 | 42 | 4.7 % |
| `rules.motorway` | Dálnice a silnice pro motorová vozidla | 18 | 6 | 36 | 4.1 % |
| `rules.zones` | Obytná, pěší a sdílená zóna | 18 | 8 | 36 | 4.1 % |
| `rules.special-vehicles` | Vozidla s právem přednostní jízdy a hromadná doprava | 21 | 12 | 42 | 4.7 % |
| `rules.obstacle` | Překážka provozu a tunel | 16 | 2 | 32 | 3.6 % |
| `rules.towing` | Vlečení motorových vozidel | 7 | 3 | 14 | 1.6 % |
| `rules.transport` | Přeprava osob, nákladu a zvířat | 28 | 4 | 56 | 6.3 % |
| `rules.accident` | Dopravní nehoda | 14 | 1 | 28 | 3.2 % |
| `rules.pedestrians` | Chodci | 25 | 29 | 50 | 5.6 % |
| `rules.cyclists` | Cyklisté, mopedy a jezdci | 8 | 21 | 16 | 1.8 % |
| `rules.traffic-control` | Úprava provozu | 22 | 0 | 44 | 5.0 % |

## signs – Znalost dopravních značek, světelných a akustických signálů

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `signs.warning` | Výstražné značky (A) | 72 | 0 | 72 | 32.4 % |
| `signs.priority` | Značky upravující přednost (P) | 25 | 0 | 25 | 11.3 % |
| `signs.prohibitory` | Zákazové značky (B) | 61 | 5 | 61 | 27.5 % |
| `signs.mandatory` | Příkazové značky (C) | 8 | 2 | 8 | 3.6 % |
| `signs.information` | Informativní značky (IP, IJ, IS, IZ) | 27 | 0 | 27 | 12.2 % |
| `signs.additional` | Dodatkové tabulky (E) | 7 | 0 | 7 | 3.2 % |
| `signs.markings` | Vodorovné značení (V) | 11 | 0 | 11 | 5.0 % |
| `signs.lights` ⚠ | Světelné signály (S) | 1 | 19 | 1 | 0.5 % |
| `signs.police` ⚠ | Pokyny policisty a další osob | 1 | 11 | 1 | 0.5 % |
| `signs.devices` | Dopravní zařízení (Z) | 9 | 1 | 9 | 4.1 % |

## safe – Znalost zásad bezpečné jízdy a ovládání vozidla

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `safe.physics` | Fyzika jízdy: brzdění a přilnavost | 19 | 1 | 38 | 12.2 % |
| `safe.distance` | Odstup, rychlost a vidění | 12 | 3 | 24 | 7.7 % |
| `safe.defensive` | Defenzivní jízda a předvídání | 24 | 1 | 48 | 15.4 % |
| `safe.driver-state` | Stav řidiče | 12 | 0 | 24 | 7.7 % |
| `safe.weather` | Počasí, noc a roční období | 7 | 6 | 14 | 4.5 % |
| `safe.vehicle-control` | Ovládání a technika vozidla | 27 | 0 | 54 | 17.3 % |
| `safe.motorcycle` | Jízda na motocyklu | 34 | 0 | 68 | 21.8 % |
| `safe.heavy` | Nákladní vozidla a autobusy | 21 | 2 | 42 | 13.5 % |

## sit – Schopnost řešení dopravních situací

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `sit.intersection` | Pořadí vozidel v křižovatce | 65 | 0 | 260 | 42.2 % |
| `sit.overtaking` | Předjíždění a cyklisté v praxi | 23 | 0 | 92 | 14.9 % |
| `sit.railway-tram` | Přejezdy a tramvaje v praxi | 11 | 0 | 44 | 7.1 % |
| `sit.pedestrians` | Chodci a přechody v praxi | 24 | 0 | 96 | 15.6 % |
| `sit.other` | Další situace | 31 | 0 | 124 | 20.1 % |

## veh – Znalost předpisů o podmínkách provozu vozidel

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `veh.inspection` | Technické prohlídky | 14 | 0 | 14 | 31.1 % |
| `veh.registration` | Registrace a přestavba | 11 | 1 | 11 | 24.4 % |
| `veh.equipment` | Výbava, světla a pneumatiky | 16 | 1 | 16 | 35.6 % |
| `veh.combinations` | Přípojná vozidla a soupravy | 4 | 3 | 4 | 8.9 % |

## law – Znalost předpisů souvisejících s provozem

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `law.license-groups` | Skupiny řidičského oprávnění | 26 | 2 | 52 | 32.9 % |
| `law.license-docs` | Řidičský průkaz a zdravotní způsobilost | 24 | 2 | 48 | 30.4 % |
| `law.points` | Bodový systém a sankce | 11 | 0 | 22 | 13.9 % |
| `law.insurance` | Povinné ručení | 7 | 0 | 14 | 8.9 % |
| `law.roads` | Pozemní komunikace a rozměry vozidel | 9 | 3 | 18 | 11.4 % |
| `law.professional` ⚠ | Profesní řidiči | 2 | 2 | 4 | 2.5 % |

## aid – Znalost zdravotnické přípravy

| Téma | Název | prim. | druhé | body | % okruhu |
|---|---|---:|---:|---:|---:|
| `aid.scene` | Na místě nehody | 6 | 0 | 6 | 17.1 % |
| `aid.cpr` | Resuscitace | 12 | 0 | 12 | 34.3 % |
| `aid.unconscious` | Bezvědomí a dýchací cesty | 7 | 2 | 7 | 20.0 % |
| `aid.injuries` | Krvácení a úrazy | 10 | 0 | 10 | 28.6 % |

## Fallback (žádné pravidlo nezabralo, bez override)

- `RP0606476` → `veh.equipment` – Výrobce motorů, systémů a zařízení k pohonu vozidel:
- `RP0606075` → `veh.equipment` – Zjistíme-li závady na brzdovém systému, které zjevně znemožňují účinně zastavit vozidlo a tím ohrožu
- `RP0606084` → `veh.equipment` – K pohonu motorů vozidel se smí používat:
- `RP0606392` → `safe.defensive` – Řidič vozidla jedoucího před vámi zřejmě zapomněl vypnout znamení o změně směru jízdy vlevo. Jak se 
- `RP0606364` → `veh.equipment` – Jiná než předepsaná nebo povolená světelná zařízení:
- `RP0606371` → `veh.equipment` – Na vozidle mohou být použita jen taková světelná zařízení:
- `RP0606375` → `veh.equipment` – Dodatečná montáž předních mlhových světel na vozidlo je možná:
- `RP1401130` → `signs.information` – Na tomto místě může zastavit a stát:
- `RP2110008` → `signs.information` – Do oblasti za těmito dopravními značkami:
- `RP2110012` → `signs.information` – Smí řidič motorového vozidla, který není držitelem platného parkovacího oprávnění pro danou oblast, 
- `RP2202003` → `sit.other` – Jako řidič vozidla z výhledu:
- `RP2403045` → `sit.other` – Jako řidič vozidla z výhledu:

## Nejednoznačná pravidla (bez override; zkontrolováno ručně)

- `RP0606458` → `sit.intersection`, `rules.priority` – Jste řidičem vozidla z výhledu. Ve vyobrazené dopravní situaci: (nejednoznačné: sit.intersection=14, sit.pedestrians=12, sit.other=3)
- `RP0604245` → `aid.injuries` – Zraněný si po dopravní nehodě stěžuje na bolesti břicha a pocit žízně: (nejednoznačné: aid.injuries=15, aid.scene=12, aid.cpr=0)
- `RP0604323` → `rules.stopping` – Na silniční vegetaci, pokud to není povoleno místní úpravou na pozemní komunikaci: (nejednoznačné: rules.stopping=18, rules.traffic-control=18, rules.driver=2)
- `RP1401071` → `signs.prohibitory` – Tato dopravní značka: (nejednoznačné: signs.prohibitory=18, signs.police=15, signs.warning=0)
- `RP0605359` → `rules.terms` – Místo, v němž se pozemní komunikace protínají nebo spojují, nejde-li o vyústění účelové po (nejednoznačné: rules.terms=6, rules.priority=6, rules.driver=0)
- `RP0605288` → `rules.stopping` – Řidič nesmí zastavit a stát: (nejednoznačné: rules.stopping=18, rules.lanes=15, rules.turning=12)
- `RP0605367` → `law.points` – Policista smí řidiči na místě zadržet řidičský průkaz: (nejednoznačné: law.points=15, law.license-docs=12, law.license-groups=0)
- `RP0605439` → `safe.physics` – Brzdná dráha jízdní soupravy složené z motorového vozidla a brzděného přívěsu je v porovná (nejednoznačné: safe.physics=18, safe.heavy=15, safe.distance=0)
- `RP0605440` → `safe.physics` – Brzdná dráha jízdní soupravy s brzděným přívěsem je v porovnání s brzdnou drahou soupravy  (nejednoznačné: safe.physics=18, safe.heavy=15, safe.distance=0)
- `RP1401099` → `veh.inspection` – Provozovatel motocyklu přistaví tento motocykl k technické prohlídce nejpozději: (nejednoznačné: veh.inspection=18, veh.registration=15, veh.equipment=0)
- `RP0605536` → `safe.motorcycle` – Při dvojnásobném zvýšení rychlosti působí na řidiče i motocykl v zatáčce: (nejednoznačné: safe.motorcycle=18, safe.physics=15, safe.distance=3)
- `RP0606110` → `rules.priority` – Na křižovatce, kde není dopravními značkami rozlišena přednost v jízdě, řidič musí dát pře (nejednoznačné: rules.priority=18, rules.pedestrians=15, rules.cyclists=9)
- `RP0606133` → `rules.speed` – Řidič smí jet jen takovou rychlostí: (nejednoznačné: rules.speed=6, rules.stopping=6, rules.priority=4)
- `RP0606139` → `rules.turning` – Při couvání řidič nesmí: (nejednoznačné: rules.turning=15, rules.driver=13, rules.terms=0)
- `RP0606143` → `rules.stopping` – Řidič, který se hodlá vzdálit od vozidla tak, že nemůže v případě potřeby okamžitě zasáhno (nejednoznačné: rules.stopping=7, rules.signals=7, rules.lanes=3)
- `RP0606189` → `rules.zones` – V obytné a pěší zóně je stání dovoleno: (nejednoznačné: rules.zones=30, rules.stopping=26, rules.pedestrians=3)
- `RP0606191` → `rules.special-vehicles` – Vyžadují-li provozní nebo jiné závažné důvody, aby osoby při nastupování do autobusu, trol (nejednoznačné: rules.special-vehicles=9, rules.stopping=8, rules.transport=2)
- `RP1401166` → `signs.prohibitory` – Tato značka: (nejednoznačné: signs.prohibitory=18, signs.police=15, signs.warning=0)
- `RP0606206` → `rules.speed` – Řidič nesmí snížit náhle rychlost jízdy nebo náhle zastavit: (nejednoznačné: rules.speed=6, rules.stopping=6, rules.driver=3)
- `RP0606274` → `safe.physics` – Přilnavost pneumatik snižuje: (nejednoznačné: safe.physics=15, safe.vehicle-control=12, safe.weather=8)
- `RP0606297` → `veh.inspection` – Provozovatel osobního automobilu, který nebyl dříve registrován v zahraničí, přistaví tent (nejednoznačné: veh.inspection=36, veh.registration=30, veh.equipment=0)
- `RP0606327` → `safe.physics` – Při začínajícím drobném dešti se snížení přilnavosti pneumatik nejvýrazněji projeví na voz (nejednoznačné: safe.physics=15, safe.weather=12, safe.vehicle-control=12)
- `RP0606383` → `rules.signals` – Dávat zvukové výstražné znamení k upozornění řidiče předjížděného vozidla: (nejednoznačné: rules.signals=21, rules.overtaking=18, rules.speed=2)
- `RP0606386` → `safe.driver-state` – Častou příčinou těžkých nehod na dálnici je: (nejednoznačné: safe.driver-state=10, safe.weather=8, safe.physics=0)
- `RP0606368` → `veh.combinations` – Pokud přípojné vozidlo svými rozměry po připojení k tažnému vozidlu znemožní řidiči řádný  (nejednoznačné: veh.combinations=24, veh.equipment=20, veh.inspection=0)
- `RP0606379` → `veh.inspection` – Kontrolní nálepka osvědčující technickou způsobilost vozidla se umísťuje: (nejednoznačné: veh.inspection=18, veh.registration=15, veh.equipment=0)
- `RP1401126` → `signs.warning` – Tato značka označuje: (nejednoznačné: signs.warning=6, signs.information=6, signs.priority=0)
- `RP1601015` → `signs.priority` – Tato dopravní značka upravuje: (nejednoznačné: signs.priority=11, signs.markings=9, signs.warning=0)
- `RP2110009` → `rules.cyclists` – Řidič vozidla z výhledu při objíždění označené překážky v provozu: (nejednoznačné: rules.cyclists=18, rules.obstacle=15, rules.overtaking=12)
- `RP2110015` → `signs.priority` – Tato dopravní značka: (nejednoznačné: signs.priority=16, signs.mandatory=16, signs.prohibitory=4)
- `RP2110033` → `signs.information` – Co znázorňuje tato informativní směrová značka? (nejednoznačné: signs.information=21, signs.additional=18, signs.warning=0)
- `RP2202021` → `sit.intersection`, `rules.priority` – Řidič vozidla z výhledu hodlá odbočit vlevo. V jakém pořadí projedou vozidla touto křižova (nejednoznačné: sit.intersection=24, sit.railway-tram=21, sit.other=3)
- `RP2210026` → `safe.distance` – Za snížené viditelnosti, deště a zhoršených klimatických podmínek je bezpečný odstup za vp (nejednoznačné: safe.distance=18, safe.weather=16, safe.physics=0)
- `RP2303011` → `rules.signals` – Smí řidič při zastavení vozidla před železničním přejezdem za snížené viditelnosti užít po (nejednoznačné: rules.signals=30, rules.railway=24, rules.stopping=6)
- `RP2303025` → `rules.motor-driver` – Řidič nákladního automobilu při běžném provozu (pokud tomu nebrání lékařským potvrzením do (nejednoznačné: rules.motor-driver=18, rules.transport=15, rules.turning=10)
- `RP2306025` → `rules.overtaking` – V místě s nejvyšší dovolenou rychlostí nepřevyšující 30 km.h-1 je předepsaný bezpečný bočn (nejednoznačné: rules.overtaking=30, rules.speed=24, rules.cyclists=18)
- `RP2306033` → `rules.overtaking` – Řidič vozidla z výhledu ve vyobrazené dopravní situaci: (nejednoznačné: rules.overtaking=18, rules.pedestrians=16, rules.cyclists=6)
- `RP2306045` → `safe.defensive` – Jak může řidič snížit riziko střetu s projíždějícím cyklistou při vystupovaní z vozidla? (nejednoznačné: safe.defensive=12, safe.distance=10, safe.weather=4)
- `RP2403001` → `safe.defensive` – Co se rozumí pod pojmem "defenzivní jízda"? (nejednoznačné: safe.defensive=15, safe.weather=12, safe.physics=0)
- `RP2407014` → `rules.turning` – Řidič se nesmí otáčet: (nejednoznačné: rules.turning=15, rules.traffic-control=14, rules.terms=0)
- `RP1102015` → `aid.injuries` – Jak budete postupovat u poraněného, který má po pádu z motocyklu zlomenou dolní končetinu  (nejednoznačné: aid.injuries=30, aid.unconscious=25, aid.scene=0)
- `RP2509022` → `sit.overtaking`, `rules.overtaking` – Ve vyobrazené dopravní situaci: (nejednoznačné: sit.overtaking=18, sit.pedestrians=18, sit.other=1)
- `RP2509025` → `sit.overtaking`, `rules.overtaking` – Ve vyobrazené dopravní situaci: (nejednoznačné: sit.overtaking=18, sit.pedestrians=18, sit.other=3)
- `RP2509026` → `sit.overtaking`, `rules.overtaking` – Ve vyobrazené dopravní situaci: (nejednoznačné: sit.overtaking=18, sit.pedestrians=18, sit.other=1)
