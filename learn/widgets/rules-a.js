/* learn/widgets/rules-a.js – vlastník: agent rules-a.
 * Widgety: terms-glossary, speed-limits, overtaking-check, stopping-map, zipper-merge, turn-positions.
 * Při načtení se nesahá na DOM – vše až v mount(). CSS třídy mají prefix .ra- (learn/css/rules-a.css). */
(function () {
  "use strict";
  var L = window.Learn;
  if (!L) return;
  var h = L.h, s = L.s;

  /* ================================================================== */
  /* Pomocníci                                                            */
  /* ================================================================== */
  function G() { return window.Gfx; }
  function reduceMotion() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function uid(p) { return (p || "ra") + Math.random().toString(36).slice(2, 8); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function button(text, cls, onclick, attrs) {
    var a = { type: "button", class: cls || "btn small", onclick: onclick };
    for (var k in attrs || {}) a[k] = attrs[k];
    var b = h("button", a);
    if (typeof text === "string") b.textContent = text; else L.append(b, text);
    return b;
  }

  /** Skupina přepínacích čipů. items: [{v, label}] */
  function chipGroup(items, value, onChange, label) {
    var wrap = h("div", { class: "w-chips", role: "group", "aria-label": label || null });
    var btns = {};
    items.forEach(function (it) {
      var b = button(it.label, "w-chip", function () { set(it.v); onChange(it.v); }, { "aria-pressed": it.v === value ? "true" : "false" });
      btns[it.v] = b;
      wrap.appendChild(b);
    });
    function set(v) { value = v; for (var k in btns) btns[k].setAttribute("aria-pressed", k === String(v) ? "true" : "false"); }
    return { el: wrap, set: set, get: function () { return value; } };
  }

  function svgRoot(vb, label, cls) {
    return s("svg", { viewBox: vb, class: "g-svg " + (cls || ""), role: "img", "aria-label": label || null, preserveAspectRatio: "xMidYMid meet" });
  }
  function grp(attrs) { var e = s("g", attrs); for (var i = 1; i < arguments.length; i++) L.append(e, arguments[i]); return e; }

  /** Šrafovací vzor do <defs>; vrací url(#id). kind: bad | good */
  function hatch(svg, kind) {
    var id = uid("ra-h");
    var col = kind === "good" ? "var(--good)" : "var(--bad)";
    var defs = svg.querySelector("defs") || svg.insertBefore(s("defs"), svg.firstChild);
    defs.appendChild(s("pattern", { id: id, width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" },
      s("rect", { width: 8, height: 8, style: "fill:" + col, opacity: 0.16 }),
      s("line", { x1: 0, y1: 0, x2: 0, y2: 8, style: "stroke:" + col, "stroke-width": 3, opacity: 0.55 })));
    return "url(#" + id + ")";
  }

  /* ---- Vlastní mini značky pro scény shora (nezávislé na knihovně značek) ---- */
  function miniP2(x, y, r) { // hlavní pozemní komunikace – žlutý kosočtverec
    r = r || 9;
    return grp({ class: "ra-msign", transform: "translate(" + x + " " + y + ")" },
      s("rect", { x: -r, y: -r, width: 2 * r, height: 2 * r, transform: "rotate(45)", fill: "#fff", stroke: "#1b2230", "stroke-width": 1 }),
      s("rect", { x: -r * 0.62, y: -r * 0.62, width: r * 1.24, height: r * 1.24, transform: "rotate(45)", fill: "#f4c20d" }));
  }
  function miniP4(x, y, r) { // dej přednost v jízdě – obrácený trojúhelník
    r = r || 10;
    return grp({ class: "ra-msign", transform: "translate(" + x + " " + y + ")" },
      s("path", { d: "M" + (-r) + " " + (-r * 0.6) + " L" + r + " " + (-r * 0.6) + " L0 " + r + " Z", fill: "#fff", stroke: "#d0201b", "stroke-width": r * 0.28, "stroke-linejoin": "round" }));
  }
  function miniA32(x, y, r) { // výstražný kříž
    r = r || 10;
    function bar(rot) {
      return grp({ transform: "rotate(" + rot + ")" },
        s("rect", { x: -r, y: -r * 0.22, width: 2 * r, height: r * 0.44, rx: 1, fill: "#fff", stroke: "#d0201b", "stroke-width": 1.4 }));
    }
    return grp({ class: "ra-msign", transform: "translate(" + x + " " + y + ")" }, bar(35), bar(-35));
  }
  function miniLight(x, y, state) { // semafor shora/zepředu, state: r|g
    return grp({ class: "ra-msign", transform: "translate(" + x + " " + y + ")" },
      s("ellipse", { cx: 3, cy: 6, rx: 11, ry: 14, fill: "url(#g-soft)" }), s("rect", { x: -6.2, y: -14.6, width: 12.4, height: 29.2, rx: 3.8, fill: "#15171b", stroke: "#f2f2f2", "stroke-width": .9 }), s("rect", { x: -4.8, y: -13, width: 9.6, height: 26, rx: 2.6, fill: "url(#g-housing) #2a2e35" }),
      [["red", -8, state === "r"], ["yellow", 0, false], ["green", 8, state === "g"]].map(function (q) {
        return [s("circle", { cx: 0, cy: q[1], r: 3.7, fill: "#07080a" }), q[2] ? G().glow(0, q[1], 9, q[0]) : null, s("circle", { cx: 0, cy: q[1], r: 3.1, fill: "url(#g-lens-" + q[0] + (q[2] ? "" : "-off") + ")" })];
      }));
  }
  function miniBusStop(x, y) { // označník zastávky
    return grp({ class: "ra-msign", transform: "translate(" + x + " " + y + ")" },
      s("line", { x1: 0, y1: 0, x2: 0, y2: 12, stroke: "#8a919c", "stroke-width": 2 }),
      s("rect", { x: -9, y: -12, width: 18, height: 13, rx: 2, fill: "#fff", stroke: "#1b2230", "stroke-width": 1.2 }),
      s("text", { x: 0, y: -2.6, "text-anchor": "middle", "font-size": 7, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: "BUS" }));
  }
  function label(x, y, text, cls) {
    return s("text", { x: x, y: y, class: "ra-svg-label " + (cls || ""), "text-anchor": "middle", text: text });
  }
  function dimension(x1, x2, y, text) { // kótovací čára s popiskem
    return grp({ class: "ra-dim" },
      s("line", { x1: x1, y1: y, x2: x2, y2: y }),
      s("line", { x1: x1, y1: y - 4, x2: x1, y2: y + 4 }),
      s("line", { x1: x2, y1: y - 4, x2: x2, y2: y + 4 }),
      s("text", { x: (x1 + x2) / 2, y: y - 5, "text-anchor": "middle", text: text }));
  }

  /* ================================================================== */
  /* 1) terms-glossary                                                    */
  /* ================================================================== */
  var TERM_CATS = [
    { v: "all", label: "Vše" },
    { v: "veh", label: "Vozidla a lidé" },
    { v: "road", label: "Silnice" },
    { v: "stop", label: "Jízda a stání" },
    { v: "duty", label: "Povinnosti" }
  ];
  var TERMS = [
    { t: "Vozidlo", c: "veh", ill: "vehicles", d: "Motorové vozidlo, nemotorové vozidlo nebo tramvaj.", trap: "Tramvaj je také vozidlo." },
    { t: "Motorové vozidlo", c: "veh", ill: "motor", d: "Nekolejové vozidlo poháněné vlastní pohonnou jednotkou a trolejbus.", trap: "Tramvaj není motorové vozidlo; elektromobil ano." },
    { t: "Nemotorové vozidlo", c: "veh", ill: "nonmotor", d: "Přípojné vozidlo a vozidlo pohybující se lidskou nebo zvířecí silou – jízdní kolo, ruční vozík, potahové vozidlo.", trap: "Přívěs (přípojné vozidlo) je nemotorové vozidlo." },
    { t: "Jízdní souprava", c: "veh", ill: "combo", d: "Souprava z jednoho nebo více motorových vozidel a jednoho nebo více přípojných vozidel.", trap: "Počet vozidel v soupravě není omezen na jedno + jedno." },
    { t: "Řidič", c: "veh", ill: "driver", d: "Ten, kdo řídí motorové nebo nemotorové vozidlo anebo tramvaj.", trap: "Řidičem je i cyklista, jezdec na koloběžce, jezdec na koni i vozka." },
    { t: "Vozka", c: "veh", ill: "cart", d: "Řidič, který řídí potahové vozidlo.", trap: "Vozka je řidič se všemi povinnostmi." },
    { t: "Chodec", c: "veh", ill: "ped", d: "Kdo jde pěšky; chodcem je i osoba na kolečkových bruslích či lyžích, kdo vede psa nebo vede motocykl do 50 cm³.", trap: "Osoba vedoucí psa je chodec, ne průvodce zvířat." },
    { t: "Účastník provozu", c: "veh", ill: "people", d: "Každý, kdo se přímým způsobem účastní provozu na pozemních komunikacích.", trap: "Patří sem i děti a spolujezdec na motocyklu." },
    { t: "Provozovatel vozidla", c: "veh", ill: "operator", d: "Osoba zapsaná v registru silničních vozidel jako vlastník, není-li jako provozovatel zapsán někdo jiný.", trap: "Nestačí mít řidičské oprávnění." },
    { t: "Vozidlo hromadné dopravy osob", c: "veh", ill: "bus", d: "Autobus, trolejbus nebo tramvaj.", trap: "Taxi ani „vozidlo s 8 místy“ to není." },

    { t: "Krajnice", c: "road", ill: "shoulder", d: "Část povrchu pozemní komunikace mezi okrajem přilehlého jízdního pruhu a hranou koruny komunikace; zpravidla má zpevněnou a nezpevněnou část.", trap: "Není to „vždy zpevněná“ ani „vždy nezpevněná“ část." },
    { t: "Jízdní pruh", c: "road", ill: "lane", d: "Část vozovky dovolující jízdu vozidel v jednom jízdním proudu za sebou.", trap: "Nemusí být vyznačen čarou a nemá předepsanou šířku." },
    { t: "Připojovací pruh", c: "road", ill: "merge", d: "Přídatný jízdní pruh určený pro zařazování vozidel do jízdního proudu průběžného pruhu.", trap: "Neslouží k předjíždění, otáčení ani stání." },
    { t: "Odbočovací pruh", c: "road", ill: "exit", d: "Jízdní pruh určený k vyjetí z průběžného pruhu před odbočením.", trap: "Zastavit a stát se v něm nesmí." },
    { t: "Průběžný pruh", c: "road", ill: "through", d: "Jízdní pruh probíhající v původním směru (bez odbočení) křižovatkou nebo místem, kde se mění počet pruhů.", trap: "Nesouvisí se značkou „Okruh“ ani s obcí." },
    { t: "Tramvajový pás", c: "road", ill: "tram", d: "Část pozemní komunikace určená především pro provoz tramvají.", trap: "Je součástí pozemní komunikace a nemusí být zvýšený." },
    { t: "Křižovatka", c: "road", ill: "junction", d: "Místo, kde se pozemní komunikace protínají nebo spojují. Vyústění polní, lesní nebo jiné účelové komunikace křižovatkou není.", trap: "Kruhový objezd křižovatkou je; vyústění polní cesty ne." },
    { t: "Přechod pro chodce", c: "road", ill: "zebra", d: "Místo na pozemní komunikaci určené pro přecházení chodců, vyznačené příslušnou dopravní značkou.", trap: "Nemusí být řízen semaforem." },
    { t: "Železniční přejezd", c: "road", ill: "rail", d: "Místo, kde se pozemní komunikace úrovňově kříží se železnicí (nebo jinou dráhou na samostatném tělese), označené dopravní značkou.", trap: "Úrovňově – ne mimoúrovňově; závory mít nemusí." },
    { t: "Obec", c: "road", ill: "town", d: "Zastavěné území, jehož začátek a konec je na pozemní komunikaci označen dopravními značkami; na účelových komunikacích se značky neosazují.", trap: "Nerozhoduje počet obyvatel ani rychlostní značka." },
    { t: "Dálnice / silnice pro motorová vozidla", c: "road", ill: "motorway", d: "Pozemní komunikace označená dopravní značkou „Dálnice“, resp. „Silnice pro motorová vozidla“.", trap: "Rozhoduje značka, ne počet pruhů nebo třída silnice." },

    { t: "Zastavení vozidla", c: "stop", ill: "redlight", d: "Přerušení jízdy z důvodu nezávislého na vůli řidiče (semafor, kolona, dávání přednosti, porucha).", trap: "Neplést se „zastavením“ – to je dobrovolné." },
    { t: "Zastavení", c: "stop", ill: "dropoff", d: "Uvedení vozidla do klidu na dobu nezbytně nutnou k neprodlenému nastoupení či vystoupení osob nebo naložení či složení nákladu.", trap: "Žádný limit 3, 5 ani 10 minut neexistuje." },
    { t: "Stání", c: "stop", ill: "parking", d: "Uvedení vozidla do klidu nad dobu dovolenou pro zastavení.", trap: "Není to „nad 10 minut“ ani „na parkovišti“." },
    { t: "Kolona vozidel", c: "stop", ill: "queue", d: "Souvislý proud více vozidel, u kterého nelze předjíždět každé vozidlo jednotlivě, protože rozestupy neumožňují bezpečné zařazení.", trap: "Patří do ní i motocykly." },

    { t: "Dát přednost v jízdě", c: "duty", ill: "yield", d: "Nezahájit jízdu nebo jízdní úkon ani v nich nepokračovat, kdyby řidič s předností musel náhle změnit směr nebo rychlost jízdy.", trap: "Neznamená vždy zastavit." },
    { t: "Nesmět ohrozit", c: "duty", ill: "endanger", d: "Počínat si tak, aby jinému účastníku provozu nevzniklo žádné nebezpečí.", trap: "Mírné přibrzdění druhého ještě ohrožení není." },
    { t: "Nesmět omezit", c: "duty", ill: "hinder", d: "Počínat si tak, aby jinému účastníku provozu nebylo nijak překáženo.", trap: "Přísnější než „neohrozit“ – ani nepřinutit zpomalit." },
    { t: "Doklad totožnosti", c: "duty", ill: "id", d: "Doklad, kterým občan ČR nebo cizinec prokazuje svoji totožnost podle zvláštního předpisu.", trap: "Není to jen občanský průkaz ani „cokoli s fotkou“." }
  ];

  /* Ilustrace 120×72. */
  function paper(x, y, w, hh, fill, edge) { // kartička dokladu se stínem
    return grp(null, s("rect", { x: x + .6, y: y + 2, width: w, height: hh, rx: 4, fill: "#05080d", opacity: .22 }), s("rect", { x: x, y: y, width: w, height: hh, rx: 4, fill: fill, stroke: edge, "stroke-width": .8 }));
  }
  function lines(list, col) { // řádky „textu" [x, y, délka]
    return s("path", { d: list.map(function (q) { return "M" + q[0] + " " + q[1] + "h" + q[2]; }).join(" "), stroke: col, "stroke-width": 1.8, "stroke-linecap": "round", fill: "none", opacity: .7 });
  }
  function clock(x, y, r) {
    var d = "";
    for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6, k = i % 3 ? .82 : .72; d += "M" + (Math.sin(a) * r * k).toFixed(2) + " " + (-Math.cos(a) * r * k).toFixed(2) + "L" + (Math.sin(a) * r * .9).toFixed(2) + " " + (-Math.cos(a) * r * .9).toFixed(2); }
    return grp({ transform: "translate(" + x + " " + y + ")" }, s("ellipse", { cx: 1.5, cy: 2.5, rx: r * 1.3, ry: r * 1.3, fill: "url(#g-soft)" }), s("circle", { r: r, fill: "#fbfbf8", stroke: "#2b2f36", "stroke-width": 1.8 }),
      s("path", { d: "M0 0 V" + (-r * .74) + " A" + r * .74 + " " + r * .74 + " 0 0 1 " + (r * .74) + " 0 Z", fill: "#2f6fe0", opacity: .22 }), s("path", { d: d, stroke: "#2b2f36", "stroke-width": .8, fill: "none" }),
      s("path", { d: "M0 0 V" + (-r * .74), stroke: "#1c1f24", "stroke-width": 1.4, "stroke-linecap": "round" }), s("path", { d: "M0 0 H" + r * .5, stroke: "#1c1f24", "stroke-width": 1.9, "stroke-linecap": "round" }), s("circle", { r: 1.2, fill: "#c62828" }));
  }
  var ILL = {
    vehicles: function (g) { g.car({ x: 23, y: 36, angle: 90, color: G().COLORS.blue, scale: .85 }); g.bike({ x: 60, y: 36, angle: 90, scale: 1.5 }); g.tram({ x: 97, y: 36, angle: 90, scale: .28 }); },
    motor: function (g, el) { g.car({ x: 32, y: 36, angle: 90, color: G().COLORS.green, scale: .95 }); g.tram({ x: 88, y: 36, angle: 90, scale: .3 }); el.appendChild(s("line", { x1: 70, y1: 22, x2: 106, y2: 50, class: "ra-ill-x" })); },
    nonmotor: function (g, el) { L.append(el, [G().sideVehicle("bike", { x: 27, y: 57, scale: 23, color: G().COLORS.green }), G().sideVehicle("trailer", { x: 78, y: 57, scale: 17 })]); },
    combo: function (g, el) { L.append(el, [G().sideVehicle("trailer", { x: 20.5, y: 48, scale: 15 }), G().sideVehicle("car", { x: 84, y: 48, scale: 15, color: G().COLORS.blue })]); },
    driver: function (g, el) { L.append(el, [grp({ transform: "translate(60 36)" }, s("ellipse", { cx: 3, cy: 4, rx: 32, ry: 31, fill: "url(#g-soft)" }), // volant s airbagem
        s("path", { d: "M-24 -3 Q-14 -7 -8 -6 H8 Q14 -7 24 -3 L23 6 Q14 5 9 9 L4 24 H-4 L-9 9 Q-14 5 -23 6 Z", fill: "#2b2f36" }), s("path", { d: "M-22 -2 Q-13 -5.6 -8 -5 H8 Q13 -5.6 22 -2", stroke: "#7c838d", "stroke-width": 1.2, fill: "none" }), s("path", { d: "M-3 12 L-2 23 H2 L3 12 Z", fill: "#b9c0c8" }),
        s("circle", { r: 25.5, fill: "none", stroke: "#0e1013", "stroke-width": 6.4 }), s("circle", { r: 25.5, fill: "none", stroke: "#33383f", "stroke-width": 4.6 }), s("path", { d: "M-20.5 -15.5 A25.7 25.7 0 0 1 20.5 -15.5", stroke: "#8c939d", "stroke-width": 1.3, fill: "none", "stroke-linecap": "round", opacity: .8 }),
        s("path", { d: "M-9 -5.5 Q0 -9 9 -5.5 Q12 2 7 8.5 Q0 11.5 -7 8.5 Q-12 2 -9 -5.5 Z", fill: "#1c1f24", stroke: "#4a515b", "stroke-width": .8 }), s("circle", { cy: 1, r: 3, fill: "none", stroke: "#c3c9d0", "stroke-width": 1 }), s("path", { d: "M-1.6 1 h3.2", stroke: "#c3c9d0", "stroke-width": .9 }))]); },
    cart: function (g, el) { el.appendChild(G().sideVehicle("cart", { x: 60, y: 64, scale: 20 })); },
    ped: function (g, el) { g.pedestrian({ x: 44, y: 48, angle: 90, scale: 1.9 }); el.appendChild(s("path", { d: "M50 38 Q62 40 76 45", class: "ra-ill-leash" })); el.appendChild(G().dog({ x: 78, y: 50, angle: 90, scale: 1.5 })); },
    people: function (g) { g.pedestrian({ x: 20, y: 46, angle: 90, scale: 1.7 }); g.bike({ x: 52, y: 36, angle: 90, scale: 2 }); g.car({ x: 90, y: 36, angle: 90, color: G().COLORS.red, scale: .9 }); },
    operator: function (g, el) { L.append(el, [paper(24, 11, 72, 50, "#e4f0e2", "#7fa883"), s("rect", { x: 24, y: 11, width: 72, height: 9, rx: 3, fill: "#5f9468" }), s("text", { x: 29, y: 17.8, class: "ra-ill-doct", fill: "#ffffff", text: "REGISTRACE VOZIDLA" }), lines([[30, 27, 26], [30, 33, 34], [30, 39, 20], [30, 45, 30], [30, 51, 24]], "#6f8b72"), G().sideVehicle("car", { x: 79, y: 54, scale: 5.6, color: G().COLORS.me })]); },
    bus: function (g, el) { el.appendChild(G().sideVehicle("bus", { x: 60, y: 52, scale: 9.6, color: G().COLORS.yellow })); },
    shoulder: function (g, el) { el.appendChild(s("rect", { x: 0, y: 0, width: 120, height: 72, class: "g-grass" })); el.appendChild(s("rect", { x: 0, y: 8, width: 120, height: 46, class: "g-asphalt" })); el.appendChild(s("rect", { x: 0, y: 54, width: 120, height: 12, class: "ra-ill-hl" })); el.appendChild(s("line", { x1: 0, y1: 54, x2: 120, y2: 54, class: "g-line" })); el.appendChild(s("line", { x1: 0, y1: 31, x2: 120, y2: 31, class: "g-line", "stroke-dasharray": "10 8" })); },
    lane: function (g, el) { el.appendChild(s("rect", { x: 0, y: 8, width: 120, height: 56, class: "g-asphalt" })); el.appendChild(s("rect", { x: 0, y: 36, width: 120, height: 28, class: "ra-ill-hl" })); el.appendChild(s("line", { x1: 0, y1: 36, x2: 120, y2: 36, class: "g-line", "stroke-dasharray": "10 8" })); g.car({ x: 60, y: 50, angle: 90, color: G().COLORS.me, scale: .55 }); },
    merge: function (g, el) { el.appendChild(s("rect", { x: 0, y: 10, width: 120, height: 30, class: "g-asphalt" })); el.appendChild(s("path", { d: "M0 40 H80 L112 40 L80 56 H0 Z", class: "g-asphalt" })); el.appendChild(s("path", { d: "M0 41 H80 L108 41 L80 55 H0 Z", class: "ra-ill-hl" })); el.appendChild(s("line", { x1: 0, y1: 40, x2: 84, y2: 40, class: "g-line", "stroke-dasharray": "4 4" })); g.car({ x: 40, y: 48, angle: 90, color: G().COLORS.me, scale: .5 }); },
    exit: function (g, el) { el.appendChild(s("rect", { x: 0, y: 10, width: 120, height: 30, class: "g-asphalt" })); el.appendChild(s("path", { d: "M8 40 L40 40 H120 V56 H40 Z", class: "g-asphalt" })); el.appendChild(s("path", { d: "M12 41 L40 41 H120 V55 H40 Z", class: "ra-ill-hl" })); el.appendChild(s("line", { x1: 36, y1: 40, x2: 120, y2: 40, class: "g-line", "stroke-dasharray": "4 4" })); g.car({ x: 84, y: 48, angle: 90, color: G().COLORS.me, scale: .5 }); },
    through: function (g, el) { el.appendChild(s("rect", { x: 0, y: 14, width: 120, height: 44, class: "g-asphalt" })); el.appendChild(s("rect", { x: 50, y: 0, width: 26, height: 72, class: "g-asphalt" })); el.appendChild(s("rect", { x: 0, y: 36, width: 120, height: 22, class: "ra-ill-hl" })); el.appendChild(G().route("M6 47 H112", { color: "var(--accent)", width: 2.4 })); },
    tram: function (g, el) { el.appendChild(s("rect", { x: 0, y: 8, width: 120, height: 56, class: "g-asphalt" })); el.appendChild(s("rect", { x: 0, y: 26, width: 120, height: 20, class: "ra-ill-hl" })); [30, 42].forEach(function (y) { el.appendChild(s("line", { x1: 0, y1: y, x2: 120, y2: y, class: "ra-rail" })); }); g.tram({ x: 74, y: 36, angle: 90, scale: .5 }); },
    junction: function (g, el) { el.appendChild(s("rect", { x: 0, y: 0, width: 120, height: 72, class: "g-grass" })); el.appendChild(s("rect", { x: 0, y: 22, width: 120, height: 28, class: "g-asphalt" })); el.appendChild(s("rect", { x: 46, y: 0, width: 28, height: 72, class: "g-asphalt" })); el.appendChild(s("rect", { x: 46, y: 22, width: 28, height: 28, class: "ra-ill-hl" })); },
    zebra: function (g, el) { el.appendChild(s("rect", { x: 0, y: 12, width: 120, height: 48, class: "g-asphalt" })); for (var i = 0; i < 5; i++) el.appendChild(s("rect", { x: 48, y: 15 + i * 9.4, width: 24, height: 5, class: "ra-zebra" })); g.pedestrian({ x: 60, y: 40, angle: 180, scale: 1.3 }); },
    rail: function (g, el) { el.appendChild(s("rect", { x: 0, y: 18, width: 120, height: 36, class: "g-asphalt" })); el.appendChild(G().track({ x: 60, y1: 0, y2: 72, gauge: 13, road: [18, 54] })); el.appendChild(miniA32(28, 9, 7)); },
    town: function (g, el) { signArt(el, "IZ4a", 60, 36, 66); },
    motorway: function (g, el) { signArt(el, "IZ1a", 34, 36, 48); signArt(el, "IZ2a", 86, 36, 48); },
    redlight: function (g, el) { el.appendChild(s("rect", { x: 0, y: 26, width: 120, height: 32, class: "g-asphalt" })); el.appendChild(s("line", { x1: 86, y1: 26, x2: 86, y2: 58, class: "g-line g-stopline" })); el.appendChild(miniLight(100, 14, "r")); g.car({ x: 60, y: 42, angle: 90, color: G().COLORS.me, scale: .6 }); },
    dropoff: function (g, el) { el.appendChild(s("rect", { x: 0, y: 10, width: 120, height: 40, class: "g-asphalt" })); el.appendChild(s("rect", { x: 0, y: 50, width: 120, height: 14, class: "g-walk" })); g.car({ x: 56, y: 40, angle: 90, color: G().COLORS.me, scale: .6 }); g.pedestrian({ x: 82, y: 58, angle: 180, scale: 1.1 }); el.appendChild(clock(96, 24, 11)); },
    parking: function (g, el) { el.appendChild(s("rect", { x: 0, y: 10, width: 120, height: 40, class: "g-asphalt" })); el.appendChild(s("rect", { x: 0, y: 50, width: 120, height: 14, class: "g-walk" })); g.car({ x: 50, y: 40, angle: 90, color: G().COLORS.blue, scale: .6 }); el.appendChild(s("rect", { x: 86, y: 18, width: 22, height: 22, rx: 4, fill: "#2550b8" })); el.appendChild(s("text", { x: 97, y: 35, "text-anchor": "middle", "font-size": 16, "font-weight": 800, fill: "#fff", "font-family": "system-ui, sans-serif", text: "P" })); },
    queue: function (g, el) { el.appendChild(s("rect", { x: 0, y: 22, width: 120, height: 30, class: "g-asphalt" })); [18, 44, 70, 96].forEach(function (x, i) { g.car({ x: x, y: 37, angle: 90, color: [G().COLORS.blue, G().COLORS.red, G().COLORS.grey, G().COLORS.green][i], scale: .52 }); }); },
    yield: function (g, el) { el.appendChild(s("rect", { x: 0, y: 14, width: 120, height: 26, class: "g-asphalt" })); el.appendChild(s("rect", { x: 48, y: 40, width: 26, height: 32, class: "g-asphalt" })); g.car({ x: 30, y: 33, angle: 90, color: G().COLORS.blue, scale: .55 }); g.car({ x: 67, y: 60, angle: 0, color: G().COLORS.me, scale: .55 }); el.appendChild(miniP4(88, 56, 8)); },
    endanger: function (g, el) { el.appendChild(s("rect", { x: 0, y: 14, width: 120, height: 44, class: "g-asphalt" })); g.car({ x: 40, y: 44, angle: 90, color: G().COLORS.me, scale: .6 }); g.pedestrian({ x: 78, y: 47, angle: 0, scale: 1.4 }); el.appendChild(s("path", { d: "M92 20 l4 9 9 -2 -6 7 6 7 -9 -2 -4 9 -2 -9 -9 2 6 -7 -6 -7 9 2 z", class: "ra-ill-burst" })); },
    hinder: function (g, el) { el.appendChild(s("rect", { x: 0, y: 14, width: 120, height: 44, class: "g-asphalt" })); g.car({ x: 32, y: 44, angle: 90, color: G().COLORS.blue, scale: .6 }); g.car({ x: 78, y: 44, angle: 90, color: G().COLORS.me, scale: .6 }); L.append(el, [G().glow(19.5, 40, 6, "red"), G().glow(19.5, 48, 6, "red"), s("path", { d: "M2 39.6 H17 M2 48.4 H17", stroke: "#0d0f12", "stroke-width": 2.6, opacity: .55, fill: "none" })]); },
    id: function (g, el) {
      L.append(el, [paper(21, 12, 78, 49, "#e3ebf6", "#8ba0c0"), s("path", { d: "M21 44 Q40 30 58 42 T99 34 V57 Q99 61 95 61 H25 Q21 61 21 57 Z", fill: "#c9d8ee", opacity: .75 }), s("text", { x: 27, y: 20.4, class: "ra-ill-doct", fill: "#28487c", text: "OBČANSKÝ PRŮKAZ" }),
        s("rect", { x: 27, y: 24, width: 23, height: 29, rx: 1.5, fill: "#f4f6f9", stroke: "#9fb0c9", "stroke-width": .6 }), s("path", { d: "M29 53 Q29.6 44.6 38.5 44.6 Q47.4 44.6 48 53 Z", fill: "#3a5f9c" }), s("path", { d: "M35.8 40 h5.4 v5 q-2.7 2.6 -5.4 0 Z", fill: "#d59f7c" }), s("ellipse", { cx: 38.5, cy: 35.6, rx: 5, ry: 6.2, fill: "#e8b692" }), s("path", { d: "M33.2 35.4 Q32.4 28.2 38.5 28.2 Q44.6 28.2 43.8 35.4 Q42.8 31.8 38.5 31.8 Q34.2 31.8 33.2 35.4 Z", fill: "#4a3323" }),
        lines([[55, 28, 30], [55, 34, 22], [55, 40, 34], [55, 46, 18]], "#5b6f92"), s("rect", { x: 86, y: 45, width: 8.5, height: 7, rx: 1.4, fill: "#d9b45a", stroke: "#a07e2c", "stroke-width": .5 }), s("path", { d: "M86 48.5 h8.5 M90.2 45 v7", stroke: "#a07e2c", "stroke-width": .5 })]);
    }
  };

  /** Skutečná značka z knihovny, vystředěná na (x, y). */
  function signArt(el, code, x, y, size) {
    var art = L.drawSign(code, size);
    art.setAttribute("x", x - size / 2); art.setAttribute("y", y - size / 2);
    art.setAttribute("width", size); art.setAttribute("height", size);
    el.appendChild(art);
  }
  var ILL_GRASS = { lane: 1, merge: 1, exit: 1, through: 1, tram: 1, zebra: 1, rail: 1, redlight: 1, dropoff: 1, parking: 1, queue: 1, yield: 1, endanger: 1, hinder: 1 };

  function drawIll(key) {
    var el = svgRoot("0 0 120 72", null, "ra-ill");
    el.setAttribute("aria-hidden", "true");
    if (ILL_GRASS[key]) el.appendChild(s("rect", { x: 0, y: 0, width: 120, height: 72, class: "g-grass" }));
    var gfx = G(), fn = ILL[key];
    if (!fn || !gfx) return el;
    var wrapper = {
      car: function (o) { el.appendChild(gfx.car(o)); }, bike: function (o) { el.appendChild(gfx.bike(o)); },
      tram: function (o) { el.appendChild(gfx.tram(o)); }, bus: function (o) { el.appendChild(gfx.bus(o)); },
      pedestrian: function (o) { el.appendChild(gfx.pedestrian(o)); }
    };
    try { fn(wrapper, el); } catch (e) { console.error("rules-a ill", key, e); }
    return el;
  }

  L.widget("terms-glossary", {
    title: "Slovníček pojmů",
    mount: function (el) {
      var mode = "cards", cat = "all", query = "";
      var top = h("div", { class: "ra-gl-top" });
      var search = h("input", { type: "search", class: "ra-gl-search", placeholder: "Hledat pojem…", "aria-label": "Hledat pojem" });
      var modeChips = chipGroup([{ v: "cards", label: "Kartičky" }, { v: "quiz", label: "Kvíz" }], mode, function (v) { mode = v; render(); }, "Režim");
      var catChips = chipGroup(TERM_CATS, cat, function (v) { cat = v; render(); }, "Kategorie");
      top.appendChild(h("div", { class: "ra-gl-row" }, search, modeChips.el));
      top.appendChild(catChips.el);
      var body = h("div", { class: "ra-gl-body" });
      el.appendChild(top);
      el.appendChild(body);
      search.addEventListener("input", function () { query = norm(search.value); if (mode !== "cards") { mode = "cards"; modeChips.set("cards"); } render(); });

      function list() {
        return TERMS.filter(function (x) {
          if (cat !== "all" && x.c !== cat) return false;
          if (query && norm(x.t + " " + x.d + " " + (x.trap || "")).indexOf(query) === -1) return false;
          return true;
        });
      }

      function renderCards() {
        var items = list();
        var grid = h("div", { class: "ra-gl-grid" });
        if (!items.length) { body.appendChild(h("p", { class: "w-note", text: "Nic nenalezeno." })); return; }
        body.appendChild(h("p", { class: "w-note", text: "Klepněte na kartičku – otočí se a ukáže definici." }));
        items.forEach(function (x) {
          var card = button(null, "ra-card", null, { "aria-pressed": "false", "aria-label": x.t + " – zobrazit definici" });
          var front = h("span", { class: "ra-card-front" }, drawIll(x.ill), h("b", { text: x.t }));
          var back = h("span", { class: "ra-card-back" }, h("b", { text: x.t }), h("span", { class: "ra-card-def", text: x.d }),
            x.trap ? h("span", { class: "ra-card-trap" }, h("i", { text: "Pozor: " }), x.trap) : null);
          card.appendChild(front); card.appendChild(back);
          card.addEventListener("click", function () {
            var on = card.getAttribute("aria-pressed") !== "true";
            card.setAttribute("aria-pressed", on ? "true" : "false");
            card.classList.add("ra-turned"); // od prvního otočení animovat i návrat na líc
            card.setAttribute("aria-label", x.t + (on ? " – skrýt definici" : " – zobrazit definici"));
          });
          grid.appendChild(card);
        });
        body.appendChild(grid);
      }

      var quiz = null;
      function newQuiz() {
        var pool = cat === "all" ? TERMS : TERMS.filter(function (x) { return x.c === cat; });
        quiz = { order: shuffle(pool).slice(0, Math.min(8, pool.length)), i: 0, score: 0, pool: pool };
      }
      function renderQuiz() {
        if (!quiz) newQuiz();
        var wrap = h("div", { class: "ra-quiz" });
        if (quiz.i >= quiz.order.length) {
          wrap.appendChild(h("div", { class: "w-result " + (quiz.score >= quiz.order.length * 0.75 ? "good" : "bad"), "aria-live": "polite",
            text: "Hotovo: " + quiz.score + " z " + quiz.order.length + " správně." }));
          wrap.appendChild(h("div", { class: "ra-actions" }, button("Znovu", "btn small primary", function () { newQuiz(); render(); })));
          body.appendChild(wrap);
          return;
        }
        var q = quiz.order[quiz.i];
        var others = shuffle((quiz.pool.length >= 4 ? quiz.pool : TERMS).filter(function (x) { return x !== q; })).slice(0, 3);
        var opts = shuffle([q].concat(others));
        wrap.appendChild(h("div", { class: "ra-quiz-head" },
          h("span", { class: "ra-pill", text: "Otázka " + (quiz.i + 1) + " / " + quiz.order.length }),
          h("span", { class: "ra-pill", text: "Správně: " + quiz.score })));
        wrap.appendChild(h("p", { class: "ra-quiz-q" }, h("span", { class: "muted", text: "Který pojem odpovídá definici?" }), h("br"), "„" + q.d + "“"));
        var res = h("div", { "aria-live": "polite" });
        var grid = h("div", { class: "ra-quiz-opts" });
        var answered = false;
        opts.forEach(function (o) {
          var b = button(o.t, "ra-opt", function () {
            if (answered) return;
            answered = true;
            var ok = o === q;
            if (ok) quiz.score++;
            Array.prototype.forEach.call(grid.children, function (c) { c.disabled = true; });
            b.classList.add(ok ? "is-good" : "is-bad");
            if (!ok) Array.prototype.forEach.call(grid.children, function (c) { if (c.textContent === q.t) c.classList.add("is-good"); });
            res.appendChild(h("div", { class: "w-result " + (ok ? "good" : "bad"), text: (ok ? "Správně. " : "Ne – správně je „" + q.t + "“. ") + (q.trap ? "Pozor: " + q.trap : "") }));
            res.appendChild(h("div", { class: "ra-actions" }, button(quiz.i + 1 < quiz.order.length ? "Další otázka" : "Výsledek", "btn small primary", function () { quiz.i++; render(); })));
          });
          grid.appendChild(b);
        });
        wrap.appendChild(grid);
        wrap.appendChild(res);
        body.appendChild(wrap);
      }

      function render() {
        L.clear(body);
        if (mode === "cards") { quiz = null; renderCards(); }
        else renderQuiz();
      }
      catChips.el.addEventListener("click", function () { if (mode === "quiz") { newQuiz(); render(); } });
      render();
    }
  });

  /* ================================================================== */
  /* 2) speed-limits                                                      */
  /* ================================================================== */
  var SL_VEH = [
    { v: "car", label: "Osobní auto do 3,5 t" },
    { v: "moto", label: "Motocykl" },
    { v: "bus", label: "Autobus" },
    { v: "truck", label: "Nákladní nad 3,5 t" }
  ];
  var SL_ROAD = [
    { v: "town", label: "Obec" },
    { v: "rural", label: "Mimo obec" },
    { v: "smv", label: "Silnice pro mot. vozidla" },
    { v: "dal", label: "Dálnice" },
    { v: "fastTown", label: "Dálnice / SMV v obci" },
    { v: "zone", label: "Obytná / pěší zóna" },
    { v: "rail", label: "50 m před přejezdem" }
  ];
  var SL_BASE = {
    car: { town: 50, rural: 90, smv: 110, dal: 130, fastTown: 80, zone: 20, rail: 30 },
    truck: { town: 50, rural: 80, smv: 80, dal: 80, fastTown: 80, zone: 20, rail: 30 }
  };
  SL_BASE.moto = SL_BASE.car; SL_BASE.bus = SL_BASE.car;
  var SL_WHY = {
    town: "V obci nejvýše 50 km/h (§ 18 odst. 4).",
    rural: { car: "Mimo obec vozidlo do 3,5 t a autobus nejvýše 90 km/h (§ 18 odst. 3).", truck: "Mimo obec jiné motorové vozidlo (např. nákladní nad 3,5 t) nejvýše 80 km/h (§ 18 odst. 3)." },
    smv: { car: "Na silnici pro motorová vozidla mimo obec nejvýše 110 km/h (§ 18 odst. 3).", truck: "Vozidlo nad 3,5 t (kromě autobusu) má mimo obec 80 km/h – i na silnici pro motorová vozidla (§ 18 odst. 3)." },
    dal: { car: "Na dálnici mimo obec nejvýše 130 km/h – platí i pro autobus (§ 18 odst. 3).", truck: "Vozidlo nad 3,5 t (kromě autobusu) má mimo obec 80 km/h – i na dálnici (§ 18 odst. 3)." },
    fastTown: "Na dálnici a silnici pro motorová vozidla v obci nejvýše 80 km/h (§ 18 odst. 4).",
    zone: "V obytné a pěší zóně nejvýše 20 km/h (§ 39).",
    rail: "50 m před železničním přejezdem a při jeho přejíždění nejvýše 30 km/h (§ 28 odst. 3)."
  };

  function speedFor(st) {
    var base = SL_BASE[st.vehicle][st.road];
    var why = SL_WHY[st.road];
    if (typeof why === "object") why = why[st.vehicle === "truck" ? "truck" : "car"];
    var notes = [], v = base;
    if (st.road === "rail" && st.white) { v = 50; why = "Svítí přerušované bílé světlo přejezdového zařízení: 50 m před přejezdem a na něm nejvýše 50 km/h (§ 28 odst. 3)."; }
    if (st.chains && v > 50) { v = 50; notes.push("Se sněhovými řetězy nejvýše 50 km/h (§ 18 odst. 8)."); }
    else if (st.chains) notes.push("Se sněhovými řetězy nejvýše 50 km/h – tady je limit stejně nižší.");
    if (st.tow && v > 60) { v = 60; notes.push("Při vlečení motorového vozidla nejvýše 60 km/h."); }
    else if (st.tow) notes.push("Při vlečení nejvýše 60 km/h – tady je limit stejně nižší.");
    if (st.tow && (st.road === "dal" || st.road === "smv" || st.road === "fastTown")) notes.push("Na dálnici a silnici pro motorová vozidla se smí vléci jen k nejbližšímu výjezdu.");
    if (st.trailer) notes.push("S přívěsem nesmíte překročit nejvyšší povolenou rychlost žádného vozidla soupravy – přívěs ji mívá nižší než auto.");
    if (st.road === "zone") notes.push("V zóně nesmíte ohrozit chodce; v případě nutnosti musíte zastavit.");
    if (st.road === "dal" || st.road === "smv") notes.push("Na dálnici a silnici pro motorová vozidla smí jen vozidla, která na rovině dosáhnou aspoň 80 km/h.");
    if (["town", "rural", "smv", "dal", "fastTown"].indexOf(st.road) !== -1) notes.push("Značka „Nejvyšší dovolená rychlost“ může limit změnit. A vždy jen tak rychle, abyste zastavili na vzdálenost, na kterou máte rozhled (§ 18 odst. 1).");
    return { v: v, why: why, notes: notes };
  }

  function gauge() {
    var MAX = 140, A0 = 150, SWEEP = 240, cx = 120, cy = 120, R = 96;
    function pt(val, r) { var a = (A0 + SWEEP * val / MAX) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
    function arc(v1, v2, r) { var p1 = pt(v1, r), p2 = pt(v2, r); var large = (v2 - v1) / MAX * SWEEP > 180 ? 1 : 0; return "M" + p1[0] + " " + p1[1] + " A" + r + " " + r + " 0 " + large + " 1 " + p2[0] + " " + p2[1]; }
    var svg = svgRoot("3 3 234 234", "Tachometr", "ra-gauge"), id = uid("ra-g");
    function radial(k, stops, o) { return s("radialGradient", Object.assign({ id: id + k }, o || {}), stops.map(function (q) { return s("stop", { offset: q[0], "stop-color": q[1] }); })); }
    svg.appendChild(s("defs", null,
      s("linearGradient", { id: id + "b", x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": "#f4f6f8" }), s("stop", { offset: .3, "stop-color": "#8d949d" }), s("stop", { offset: .55, "stop-color": "#dfe3e8" }), s("stop", { offset: 1, "stop-color": "#5a616b" })),
      radial("d", [[0, "#2b313b"], [.7, "#161a21"], [1, "#0b0e13"]]), radial("h", [[0, "#6b727c"], [.5, "#2b3038"], [1, "#0d1015"]], { cx: .36, cy: .32 }),
      s("linearGradient", { id: id + "n", x1: 0, y1: 0, x2: 1, y2: 0 }, s("stop", { offset: 0, "stop-color": "#ff7a5c" }), s("stop", { offset: .5, "stop-color": "#f23a22" }), s("stop", { offset: 1, "stop-color": "#a81a0c" })),
      s("linearGradient", { id: id + "g", x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": .2 }), s("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }))));
    L.append(svg, [s("circle", { cx: cx, cy: cy, r: 116, fill: "url(#" + id + "b)" }), s("circle", { cx: cx, cy: cy, r: 109, fill: "#05070a" }), s("circle", { cx: cx, cy: cy, r: 107, fill: "url(#" + id + "d)" })]);
    svg.appendChild(s("path", { d: arc(0, MAX, R), class: "ra-g-track" }));
    var fill = s("path", { d: arc(0, 0.01, R), class: "ra-g-fill" });
    svg.appendChild(fill);
    for (var v = 0; v <= MAX; v += 5) {
      var big = v % 20 === 0, a = pt(v, R - 7), b = pt(v, R - (big ? 20 : v % 10 === 0 ? 15 : 11));
      svg.appendChild(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "ra-g-tick" + (big ? " big" : "") }));
      if (big) { var t = pt(v, R - 34); svg.appendChild(s("text", { x: t[0], y: t[1] + 5, "text-anchor": "middle", class: "ra-g-num", text: String(v) })); }
    }
    var needle = grp({ class: "ra-g-needle", transform: "rotate(0 " + cx + " " + cy + ")" },
      s("path", { d: "M" + (cx - 3.6) + " " + (cy + 16) + " L" + (cx - 1.1) + " " + (cy - R + 12) + " Q" + cx + " " + (cy - R + 9) + " " + (cx + 1.1) + " " + (cy - R + 12) + " L" + (cx + 3.6) + " " + (cy + 16) + " Z", fill: "url(#" + id + "n)" }));
    var val = s("text", { x: cx, y: cy + 56, "text-anchor": "middle", class: "ra-g-val", text: "" });
    L.append(svg, [val, s("text", { x: cx, y: cy + 74, "text-anchor": "middle", class: "ra-g-unit", text: "km/h" }), needle,
      s("circle", { cx: cx, cy: cy, r: 13, fill: "url(#" + id + "h)", stroke: "#05070a", "stroke-width": 1 }),
      s("path", { d: "M" + (cx - 92) + " " + (cy - 30) + " A97 97 0 0 1 " + (cx + 92) + " " + (cy - 30) + " Q" + cx + " " + (cy - 66) + " " + (cx - 92) + " " + (cy - 30) + " Z", fill: "url(#" + id + "g)", opacity: .55 })]);
    var cur = 0;
    function set(v) {
      var from = cur, to = v, t0 = null, dur = reduceMotion() ? 0 : 450;
      function frame(t) {
        if (t0 == null) t0 = t;
        var k = dur ? Math.min(1, (t - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3), x = from + (to - from) * e;
        needle.setAttribute("transform", "rotate(" + (SWEEP * x / MAX - 120) + " " + cx + " " + cy + ")");
        fill.setAttribute("d", arc(0, Math.max(0.01, x), R));
        val.textContent = String(Math.round(x));
        if (k < 1) requestAnimationFrame(frame); else cur = to;
      }
      requestAnimationFrame(frame);
    }
    return { el: svg, set: set };
  }

  function speedDisc(v) {
    var svg = svgRoot("0 0 100 100", "Nejvyšší dovolená rychlost " + v + " km/h", "ra-disc");
    svg.appendChild(s("circle", { cx: 50, cy: 50, r: 47, fill: "#fff", stroke: "#1b2230", "stroke-width": 1, opacity: 0.9 }));
    svg.appendChild(s("circle", { cx: 50, cy: 50, r: 40, fill: "#fff", stroke: "#d0201b", "stroke-width": 11 }));
    svg.appendChild(s("text", { x: 50, y: 50 + (v >= 100 ? 11 : 13), "text-anchor": "middle", "font-size": v >= 100 ? 31 : 37, "font-weight": 800, fill: "#1b2230", "font-family": "system-ui, sans-serif", text: String(v) }));
    return svg;
  }

  L.widget("speed-limits", {
    title: "Nejvyšší dovolená rychlost",
    mount: function (el, ctx, opts) {
      var st = { vehicle: opts.vehicle || "car", road: opts.road || "town", trailer: false, chains: false, tow: false, white: false };
      var vehChips = chipGroup(SL_VEH, st.vehicle, function (v) { st.vehicle = v; update(); }, "Vozidlo");
      var roadChips = chipGroup(SL_ROAD, st.road, function (v) { st.road = v; update(); }, "Kde jedete");
      function toggle(key, text) {
        var b = button(text, "w-chip ra-toggle", function () { st[key] = !st[key]; b.setAttribute("aria-pressed", st[key] ? "true" : "false"); update(); }, { "aria-pressed": "false" });
        return b;
      }
      var whiteBtn = toggle("white", "Bliká bílé světlo");
      var mods = h("div", { class: "w-chips" }, toggle("trailer", "S přívěsem"), toggle("chains", "Sněhové řetězy"), toggle("tow", "Vlečení"), whiteBtn);
      el.appendChild(h("div", { class: "ra-sl-controls" },
        h("div", { class: "ra-field" }, h("span", { class: "ra-field-lab", text: "Vozidlo" }), vehChips.el),
        h("div", { class: "ra-field" }, h("span", { class: "ra-field-lab", text: "Kde jedete" }), roadChips.el),
        h("div", { class: "ra-field" }, h("span", { class: "ra-field-lab", text: "Okolnosti" }), mods)));
      var g = gauge();
      var discBox = h("div", { class: "ra-sl-disc" });
      var why = h("p", { class: "ra-sl-why" });
      var notes = h("ul", { class: "ra-sl-notes" });
      var out = h("div", { class: "ra-sl-out", "aria-live": "polite" },
        h("div", { class: "ra-sl-visual" }, h("div", { class: "ra-sl-gauge" }, g.el), discBox),
        h("div", { class: "ra-sl-text" }, why, notes));
      el.appendChild(out);

      // Matice všech limitů
      var det = h("details", { class: "ra-sl-matrix" }, h("summary", { text: "Tabulka všech limitů" }));
      var tbl = h("table", { class: "lb-table ra-sl-table" });
      var thr = h("tr", null, h("th", { text: "" }));
      SL_ROAD.forEach(function (r) { thr.appendChild(h("th", { scope: "col", text: r.label })); });
      tbl.appendChild(h("thead", null, thr));
      var tb = h("tbody"), cells = [];
      SL_VEH.forEach(function (vh) {
        var tr = h("tr", null, h("th", { scope: "row", text: vh.label }));
        SL_ROAD.forEach(function (r) {
          var b = button(String(SL_BASE[vh.v][r.v]), "ra-cell", function () { st.vehicle = vh.v; st.road = r.v; vehChips.set(vh.v); roadChips.set(r.v); update(); }, { "aria-label": vh.label + ", " + r.label + ": " + SL_BASE[vh.v][r.v] + " km/h" });
          cells.push({ v: vh.v, r: r.v, b: b });
          tr.appendChild(h("td", null, b));
        });
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      det.appendChild(h("div", { class: "lb-table-wrap" }, tbl));
      det.appendChild(h("p", { class: "w-note", text: "Hodnoty v km/h bez dalších okolností. U přejezdu platí 30 km/h, při blikajícím bílém světle 50 km/h." }));
      el.appendChild(det);

      function update() {
        whiteBtn.hidden = st.road !== "rail";
        var r = speedFor(st);
        g.set(r.v);
        L.clear(discBox); discBox.appendChild(speedDisc(r.v));
        why.textContent = r.why;
        L.clear(notes);
        r.notes.forEach(function (n) { notes.appendChild(h("li", { text: n })); });
        cells.forEach(function (c) { c.b.classList.toggle("is-on", c.v === st.vehicle && c.r === st.road); });
      }
      update();
    }
  });

  /* ================================================================== */
  /* 3) overtaking-check                                                  */
  /* ================================================================== */
  // Scéna 400×200: vodorovná silnice y 60–140, náš směr vpravo (dolní pruh y 100–140), střed y=100.
  var OV_PASS = "M70 120 C 112 120, 122 82, 164 82 L 248 82 C 288 82, 300 120, 340 120 L 372 120";
  function ovBase(svg, o) {
    o = o || {};
    svg.appendChild(s("rect", { x: 0, y: 0, width: 400, height: 200, class: "g-grass" }));
    svg.appendChild(s("rect", { x: 0, y: 57, width: 400, height: 86, class: "ra-verge" }));
    svg.appendChild(s("rect", { x: 0, y: 60, width: 400, height: 80, class: "g-asphalt" }));
    [73, 88, 112, 127].forEach(function (y) { svg.appendChild(s("path", { d: "M0 " + y + " H400", class: "g-wear" })); });
    if (!o.bare) [[24, 40, 13], [118, 34, 10], [372, 36, 14], [150, 168, 12], [44, 166, 10], [392, 168, 12]].forEach(function (t) { svg.appendChild(G().tree({ x: t[0], y: t[1], r: t[2] })); });
    svg.appendChild(s("line", { x1: 0, y1: 63, x2: 400, y2: 63, class: "g-line ra-edge" }));
    svg.appendChild(s("line", { x1: 0, y1: 137, x2: 400, y2: 137, class: "g-line ra-edge" }));
    if (o.center !== false) {
      var segs = o.centerSegs || [[0, 400]];
      segs.forEach(function (sg) {
        svg.appendChild(s("line", { x1: sg[0], y1: 100, x2: sg[1], y2: 100, class: "g-line", "stroke-dasharray": o.solid ? null : "14 10" }));
      });
    }
  }
  function ovJunction(svg, x, w) { // vedlejší ramena nahoru a dolů
    svg.appendChild(s("rect", { x: x, y: 0, width: w, height: 60, class: "g-asphalt" }));
    svg.appendChild(s("rect", { x: x, y: 140, width: w, height: 60, class: "g-asphalt" }));
    svg.appendChild(s("line", { x1: x + w / 2, y1: 0, x2: x + w / 2, y2: 54, class: "g-line", "stroke-dasharray": "10 8" }));
    svg.appendChild(s("line", { x1: x + w / 2, y1: 146, x2: x + w / 2, y2: 200, class: "g-line", "stroke-dasharray": "10 8" }));
  }
  function ovZebra(svg, x) { for (var i = 0; i < 8; i++) svg.appendChild(s("rect", { x: x, y: 64 + i * 9.4, width: 26, height: 5, class: "ra-zebra" })); }

  var OV_SCENES = [
    { title: "Před přechodem pro chodce", ok: false,
      why: "Na přechodu pro chodce, na přejezdu pro cyklisty a bezprostředně před nimi se předjíždět nesmí – ani se znamením o změně směru.", law: "§ 17 odst. 5 písm. d)",
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 236], [272, 400]] }); ovZebra(svg, 240); g(G().pedestrian({ x: 253, y: 143, angle: 0, scale: 1.1, stand: true })); return [s("rect", { x: 180, y: 100, width: 92, height: 40, class: "ra-zone-bad" })]; } },
    { title: "Hned za přechodem", ok: true,
      why: "Zákaz platí jen na přechodu a bezprostředně před ním. Za přechodem předjíždět smíte, máte-li rozhled a nikoho neohrozíte.", law: "§ 17 odst. 5 písm. d)",
      cars: { me: 110, ahead: 190 },
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 26], [62, 400]] }); ovZebra(svg, 30); return []; } },
    { title: "Před železničním přejezdem", ok: false,
      why: "Na železničním přejezdu a v jeho těsné blízkosti se předjíždět nesmí.", law: "§ 17 odst. 5 písm. g)",
      draw: function (svg, g) { ovBase(svg); svg.appendChild(G().track({ x: 276, y1: 0, y2: 200, gauge: 15, road: [60, 140] })); svg.appendChild(miniA32(246, 158, 10)); return [s("rect", { x: 200, y: 100, width: 100, height: 40, class: "ra-zone-bad" })]; } },
    { title: "Křižovatka – jedu po hlavní", ok: true,
      why: "Na křižovatce a těsně před ní se předjíždět nesmí – kromě jízdy po hlavní pozemní komunikaci.", law: "§ 17 odst. 5 písm. f)",
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 262], [338, 400]] }); ovJunction(svg, 262, 76); svg.appendChild(miniP2(240, 158, 9)); svg.appendChild(miniP4(250, 40, 9)); svg.appendChild(miniP4(352, 160, 9)); return []; } },
    { title: "Křižovatka bez značek", ok: false,
      why: "Na neřízené křižovatce, kde nejedete po hlavní, se na křižovatce a v její těsné blízkosti předjíždět nesmí.", law: "§ 17 odst. 5 písm. f)",
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 262], [338, 400]] }); ovJunction(svg, 262, 76); return [s("rect", { x: 200, y: 100, width: 138, height: 40, class: "ra-zone-bad" })]; } },
    { title: "Křižovatka se semafory", ok: true,
      why: "Na křižovatce s řízeným provozem zákaz předjíždění neplatí (pokud máte volno, rozhled a nikoho neohrozíte).", law: "§ 17 odst. 5 písm. f) bod 4",
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 262], [338, 400]] }); ovJunction(svg, 262, 76); svg.appendChild(miniLight(250, 160, "g")); svg.appendChild(miniLight(350, 40, "g")); return []; } },
    { title: "Cyklista před křižovatkou bez značek", ok: true,
      why: "Zákaz předjíždění na křižovatce neplatí pro předjíždění jízdního kola, mopedu a motocyklu bez postranního vozíku. Boční odstup 1,5 m.", law: "§ 17 odst. 5 písm. f) bod 2, § 17 odst. 6",
      ahead: "bike",
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 262], [338, 400]] }); ovJunction(svg, 262, 76); return []; } },
    { title: "Vozidlo vpředu odbočuje vlevo", ok: true,
      why: "Vozidlo, které mění směr jízdy vlevo a o jeho dalším směru není pochyb, se předjíždí vpravo.", law: "§ 17 odst. 1",
      ahead: "left", path: "M70 122 C 110 122, 120 128, 160 128 L 330 128",
      draw: function (svg, g) { ovBase(svg, { centerSegs: [[0, 262], [338, 400]] }); ovJunction(svg, 262, 76); return []; } },
    { title: "Podélná čára souvislá, pomalé auto", ok: false,
      why: "Podélnou čáru souvislou nesmíte přejet ani ji nákladem přesahovat – výjimkou je mimo jiné předjíždění cyklisty.", law: "vyhláška 294/2015 Sb. (V 1a)",
      draw: function (svg, g) { ovBase(svg, { solid: true }); return [s("line", { x1: 0, y1: 100, x2: 400, y2: 100, class: "ra-zone-line" })]; } },
    { title: "Podélná čára souvislá, cyklista", ok: true,
      why: "Při předjíždění cyklisty smíte přejet podélnou čáru souvislou, abyste dodrželi boční odstup aspoň 1,5 m (do 30 km/h aspoň 1 m) – máte-li rozhled a nikoho neohrozíte.", law: "§ 17 odst. 6, vyhláška 294/2015 Sb.",
      ahead: "bike",
      draw: function (svg, g) { ovBase(svg, { solid: true }); return []; } },
    { title: "Nepřehledná zatáčka", ok: false,
      why: "Nemáte rozhled na vzdálenost nutnou k bezpečnému předjetí – předjíždět se nesmí. Žádný pevný počet metrů zákon neuvádí.", law: "§ 17 odst. 5 písm. a)",
      draw: function (svg, g) {
        svg.appendChild(s("rect", { x: 0, y: 0, width: 400, height: 200, class: "g-grass" }));
        svg.appendChild(s("path", { d: "M-10 120 L 230 120 Q 320 120 345 30 L 360 -20", class: "ra-road-stroke" }));
        svg.appendChild(s("path", { d: "M-10 100 L 230 100 Q 300 100 324 24 L 336 -20", class: "g-line", "stroke-dasharray": "14 10" }));
        [[300, 150, 24], [336, 132, 20], [362, 168, 26], [378, 110, 18], [270, 168, 18]].forEach(function (t) { svg.appendChild(G().tree({ x: t[0], y: t[1], r: t[2] })); });
        return [s("path", { d: "M 180 140 L 250 140 Q 340 140 366 40 L 340 32 Q 318 100 240 100 L 180 100 Z", class: "ra-zone-bad" })];
      } },
    { title: "Protijedoucí vozidlo", ok: false,
      why: "Předjíždět nesmíte, pokud byste ohrozili protijedoucí nebo se nemohli bezpečně zařadit zpět.", law: "§ 17 odst. 5 písm. b) a c)",
      draw: function (svg, g) { ovBase(svg); g(G().car({ x: 250, y: 80, angle: -90, color: G().COLORS.red })); return [s("rect", { x: 140, y: 62, width: 170, height: 38, class: "ra-zone-bad" })]; } },
    { title: "Tramvaj uprostřed silnice", ok: true,
      why: "Podél tramvaje se jezdí vpravo (vlevo jen tam, kde to dovoluje značka „Objíždění tramvaje“).", law: "§ 13 odst. 1, § 19 odst. 3",
      ahead: "tram", path: "M40 122 L 360 124",
      draw: function (svg, g) { ovBase(svg, { center: false }); [93, 107].forEach(function (y) { svg.appendChild(s("line", { x1: 0, y1: y, x2: 400, y2: y, class: "ra-rail" })); }); return []; } }
  ];

  L.widget("overtaking-check", {
    title: "Smí předjíždět?",
    mount: function (el) {
      var i = 0, score = 0, answered = {};
      var head = h("div", { class: "ra-ov-head" });
      var stage = h("div", { class: "w-stage ra-ov-stage" });
      var q = h("p", { class: "ra-ov-q" });
      var actions = h("div", { class: "ra-actions" });
      var res = h("div", { "aria-live": "polite" });
      var nav = h("div", { class: "ra-ov-nav" });
      el.appendChild(head); el.appendChild(stage); el.appendChild(q); el.appendChild(actions); el.appendChild(res); el.appendChild(nav);

      function draw(sc, showZone) {
        L.clear(stage);
        var svg = svgRoot("0 22 400 156", "Situace: " + sc.title);
        function add(x) { svg.appendChild(x); return x; }
        var zones = sc.draw(svg, add) || [];
        var cars = sc.cars || { me: 70, ahead: 150 };
        var aheadEl;
        if (sc.ahead === "bike") aheadEl = G().bike({ x: cars.ahead, y: 129, angle: 90, scale: 1.3 });
        else if (sc.ahead === "tram") aheadEl = G().tram({ x: 200, y: 100, angle: 90 });
        else if (sc.ahead === "left") aheadEl = G().car({ x: cars.ahead, y: 108, angle: 90, color: G().COLORS.blue, blink: "left" });
        else aheadEl = G().truck({ x: cars.ahead + 14, y: 120, angle: 90 });
        svg.appendChild(aheadEl);
        var me = G().car({ x: sc.ahead === "tram" ? 40 : cars.me, y: sc.ahead === "tram" ? 122 : 120, angle: 90, color: G().COLORS.me });
        svg.appendChild(me);
        if (showZone) {
          var hz = hatch(svg, "bad");
          zones.forEach(function (z) { if (z.getAttribute("class") === "ra-zone-bad") z.setAttribute("fill", hz); svg.insertBefore(z, aheadEl); });
        }
        stage.appendChild(svg);
        return { svg: svg, me: me, ahead: aheadEl };
      }
      /** Povolené předjetí: pomalejší vozidlo se mezitím kousek posune; odbočující auto počká a pak odbočí. */
      function animate(sc, d) {
        var g = G(), x0 = (sc.cars || { ahead: 150 }).ahead;
        g.drive(d.me, sc.path || OV_PASS, 2600, { from: 60, speed: 150, lateral: 220 }).then(function (ok) {
          if (ok && sc.ahead === "left") g.drive(d.ahead, "M" + x0 + " 108 H262 Q319 108 319 62 V-40", 2400, { stop: false });
        });
        if (sc.ahead === "left") { d.ahead.classList.add("g-braking"); return; }
        var y = sc.ahead === "bike" ? 129 : sc.ahead === "tram" ? 100 : 120, x = sc.ahead === "tram" ? 200 : sc.ahead === "bike" ? x0 : x0 + 14;
        if (!reduceMotion()) g.tween(d.ahead, 2600, function (k) { g.pose(d.ahead, x + 34 * k, y, 90, sc.ahead === "bike" ? 1.3 : 1); if (d.ahead.__ride) d.ahead.__ride(34 * k); });
      }

      function render() {
        var sc = OV_SCENES[i];
        L.clear(head); L.clear(actions); L.clear(res); L.clear(nav);
        head.appendChild(h("span", { class: "ra-pill", text: "Situace " + (i + 1) + " / " + OV_SCENES.length }));
        head.appendChild(h("span", { class: "ra-pill", text: "Správně: " + score }));
        var d = draw(sc, false);
        q.innerHTML = "";
        q.appendChild(h("b", { text: sc.title + ": " }));
        q.appendChild(document.createTextNode("smí řidič oranžového vozidla předjet (projet vedle) vozidlo před sebou?"));
        function answer(yes) {
          if (answered[i] != null) return;
          var good = yes === sc.ok;
          answered[i] = good;
          if (good) score++;
          var dd = draw(sc, !sc.ok);
          L.clear(actions);
          res.appendChild(h("div", { class: "w-result " + (good ? "good" : "bad") },
            h("span", { text: (good ? "Správně – " : "Chyba – ") + (sc.ok ? "předjíždět smí. " : "předjíždět nesmí. ") }),
            h("span", { class: "ra-why", text: sc.why }), " ", h("span", { class: "ra-law", text: sc.law })));
          if (sc.ok) animate(sc, dd);
          head.lastChild.textContent = "Správně: " + score;
          renderNav();
        }
        if (answered[i] == null) {
          actions.appendChild(button("Smí", "btn small ra-yes", function () { answer(true); }));
          actions.appendChild(button("Nesmí", "btn small ra-no", function () { answer(false); }));
        } else {
          draw(sc, !sc.ok);
          res.appendChild(h("div", { class: "w-result " + (answered[i] ? "good" : "bad") }, h("span", { text: (sc.ok ? "Smí. " : "Nesmí. ") }), h("span", { class: "ra-why", text: sc.why }), " ", h("span", { class: "ra-law", text: sc.law })));
        }
        renderNav();
        void d;
      }
      function renderNav() {
        L.clear(nav);
        nav.appendChild(button("← Předchozí", "btn small", function () { i = (i - 1 + OV_SCENES.length) % OV_SCENES.length; render(); }, { disabled: i === 0 ? true : null }));
        var dots = h("div", { class: "ra-dots", "aria-hidden": "true" });
        OV_SCENES.forEach(function (x, k) { dots.appendChild(h("span", { class: "ra-dot" + (k === i ? " is-cur" : "") + (answered[k] === true ? " is-good" : answered[k] === false ? " is-bad" : "") })); });
        nav.appendChild(dots);
        if (i < OV_SCENES.length - 1) nav.appendChild(button("Další →", "btn small primary", function () { i++; render(); }));
        else nav.appendChild(button("Začít znovu", "btn small", function () { i = 0; score = 0; answered = {}; render(); }));
      }
      render();
    }
  });

  /* ================================================================== */
  /* 4) stopping-map                                                      */
  /* ================================================================== */
  // Scéna A: ulice v obci, 1 m = 10 jednotek. Hlavní ulice y 130–200 (střed 165), náš směr vpravo = dolní pruh.
  function smSceneA(svg, add) {
    add(s("rect", { x: 0, y: 0, width: 720, height: 400, class: "g-grass" }));
    // domy sever
    add(G().house({ x: -8, y: 14, w: 298, h: 74, flat: true }));
    add(G().house({ x: 350, y: 14, w: 190, h: 74 }));
    [[580, 50, 24], [630, 34, 18], [690, 56, 26]].forEach(function (t) { add(G().tree({ x: t[0], y: t[1], r: t[2] })); });
    add(G().house({ x: 299, y: 46, w: 42, h: 44, flat: true }));
    add(s("path", { d: "M303 90 h34 M303 92.5 h34", class: "ra-garage-door" }));
    add(label(320, 40, "garáž", "ra-svg-small"));
    // chodník sever + zelený pás
    add(s("rect", { x: 0, y: 96, width: 720, height: 22, class: "g-walk" }));
    add(s("rect", { x: 300, y: 96, width: 40, height: 34, class: "ra-drive" }));
    add(s("rect", { x: 560, y: 112, width: 160, height: 18, class: "g-grass" }));
    add(s("rect", { x: 560, y: 111, width: 160, height: 1.4, class: "g-curb" }));
    add(s("rect", { x: 0, y: 118, width: 560, height: 12, class: "g-walk" }));
    // jih
    add(s("rect", { x: 0, y: 200, width: 720, height: 22, class: "g-walk" }));
    add(G().house({ x: 12, y: 246, w: 160, h: 104 }));
    add(G().house({ x: 208, y: 246, w: 188, h: 120, flat: true }));
    add(G().house({ x: 530, y: 246, w: 120, h: 84 }));
    [[688, 262, 20], [676, 330, 26], [560, 364, 18], [40, 376, 18], [186, 380, 16]].forEach(function (t) { add(G().tree({ x: t[0], y: t[1], r: t[2] })); });
    add(s("rect", { x: 420, y: 200, width: 90, height: 200, class: "g-walk" }));
    // vozovky
    add(s("path", { d: "M0 128.4 H720 V201.6 H501.6 V400 H428.4 V201.6 H0 Z", class: "g-curb" }));
    add(s("path", { d: "M0 129.6 H720 V200.4 H500.4 V400 H429.6 V200.4 H0 Z", class: "g-gutterline" }));
    add(s("rect", { x: 0, y: 130, width: 720, height: 70, class: "g-asphalt" }));
    add(s("rect", { x: 430, y: 196, width: 70, height: 204, class: "g-asphalt" }));
    [140, 155, 175, 190].forEach(function (y) { add(s("path", { d: "M0 " + y + " H720", class: "g-wear" })); });
    add(s("line", { x1: 0, y1: 165, x2: 146, y2: 165, class: "g-line", "stroke-dasharray": "14 10" }));
    add(s("line", { x1: 184, y1: 165, x2: 720, y2: 165, class: "g-line", "stroke-dasharray": "14 10" }));
    add(s("line", { x1: 465, y1: 210, x2: 465, y2: 400, class: "g-line", "stroke-dasharray": "14 10" }));
    for (var i = 0; i < 7; i++) add(s("rect", { x: 150, y: 133 + i * 9.6, width: 30, height: 5, class: "ra-zebra" }));
    add(label(465, 392, "vedlejší ulice", "ra-svg-small"));
    // zaparkovaná auta
    add(G().car({ x: 640, y: 189, angle: 90, color: G().COLORS.grey }));
    add(G().car({ x: 40, y: 141, angle: -90, color: G().COLORS.teal }));
  }
  var SM_A = [
    { n: 1, label: "Na přechodu", x: 165, y: 189, a: 90, v: "no", title: "Na přechodu pro chodce", why: "Na přechodu pro chodce ani méně než 5 m před ním se nesmí zastavit ani stát.", law: "§ 27 odst. 1 písm. c)", zone: [150, 165, 30, 35] },
    { n: 2, label: "3 m před přechodem", x: 99, y: 189, a: 90, v: "no", title: "3 m před přechodem", why: "Méně než 5 m před přechodem pro chodce (a přejezdem pro cyklisty) je zastavení i stání zakázáno.", law: "§ 27 odst. 1 písm. c)", zone: [100, 165, 50, 35], dim: [100, 150, 228, "5 m"] },
    { n: 3, label: "Hned za přechodem", x: 206, y: 189, a: 90, v: "yes", title: "Hned za přechodem", why: "Zákon zakazuje jen místo na přechodu a 5 m před ním. Za přechodem smíte zastavit i stát (pokud tu nebrání jiný zákaz).", law: "§ 25, § 27 odst. 1 písm. c)", good: [180, 165, 50, 35] },
    { n: 4, label: "Těsně před křižovatkou", x: 401, y: 189, a: 90, v: "no", title: "Méně než 5 m před křižovatkou", why: "Na křižovatce a méně než 5 m před její hranicí a 5 m za ní se nesmí zastavit ani stát.", law: "§ 27 odst. 1 písm. d)", zone: [380, 165, 50, 35], dim: [380, 430, 228, "5 m"] },
    { n: 5, label: "Těsně za křižovatkou", x: 523, y: 189, a: 90, v: "no", title: "Méně než 5 m za křižovatkou", why: "Zákaz platí i 5 m za hranicí křižovatky.", law: "§ 27 odst. 1 písm. d)", zone: [500, 165, 50, 35], dim: [500, 550, 228, "5 m"] },
    { n: 6, label: "Naproti vyústění „T“", x: 465, y: 141, a: -90, v: "yes", title: "Protější strana křižovatky tvaru T", why: "V obci se zákaz u křižovatky nevztahuje na protější stranu vyúsťující komunikace u křižovatky tvaru T.", law: "§ 27 odst. 1 písm. d)", good: [430, 130, 70, 35] },
    { n: 7, label: "Před vjezdem do garáže", x: 320, y: 141, a: -90, v: "no", title: "Před vjezdem", why: "Nesmí se zastavit ani stát před vjezdem na pozemní komunikaci z místa ležícího mimo ni (garáž, dvůr).", law: "§ 27 odst. 1 písm. n)", zone: [300, 130, 40, 35] },
    { n: 8, label: "Vlevo na obousměrné", x: 240, y: 141, a: 90, v: "no", title: "Vlevo ve směru jízdy", why: "Zastavit a stát se smí vpravo ve směru jízdy, co nejblíže k okraji. Vlevo jen na jednosměrné komunikaci.", law: "§ 25 odst. 1 písm. a)", zone: [210, 130, 60, 35] },
    { n: 9, label: "Ve druhé řadě", x: 640, y: 166, a: 90, v: "stop", title: "Ve druhé řadě", why: "V obci smí vozidlo do 3,5 t zastavit ve druhé řadě, zůstane-li volný jízdní pruh aspoň 3 m pro oba směry (tady 3,5 m). Stát tu nesmí – při stání musí zůstat 3 m pro každý směr.", law: "§ 25 odst. 1 písm. b), odst. 3" },
    { n: 10, label: "Na chodníku", x: 270, y: 211, a: 90, v: "no", title: "Na chodníku", why: "Chodník patří chodcům. Stát na něm smíte jen tam, kde to dovoluje dopravní značka (parkoviště se stáním na chodníku).", law: "§ 53 odst. 2", zone: [240, 200, 60, 22] },
    { n: 11, label: "Na trávníku", x: 620, y: 124, a: -90, v: "no", title: "Na silniční vegetaci", why: "Na silniční vegetaci (trávník, zelený pás) se nesmí zastavit ani stát, pokud to nepovoluje místní úprava.", law: "§ 27 odst. 1 písm. r)", zone: [590, 112, 60, 18] },
    { n: 12, label: "U pravého okraje", x: 300, y: 189, a: 90, v: "yes", title: "Vpravo u okraje, mimo zákazy", why: "Vpravo, co nejblíže okraji, v jedné řadě a rovnoběžně – a v dosahu není žádné zakázané místo. Zastavit i stát smíte.", law: "§ 25 odst. 1", good: [270, 165, 60, 35] }
  ];
  // Scéna B: okraj obce, 1 m = 5 jednotek. Silnice y 120–155 (střed 137,5), náš pruh dolní.
  function smSceneB(svg, add) {
    add(s("rect", { x: 0, y: 0, width: 720, height: 280, class: "g-grass" }));
    add(s("rect", { x: 488, y: 0, width: 74, height: 280, class: "ra-bank" }));
    add(s("rect", { x: 495, y: 0, width: 60, height: 280, class: "ra-water" }));
    [[503, 20, 13], [532, 44, 15], [512, 78, 11], [538, 96, 10], [505, 178, 14], [530, 204, 16], [510, 232, 12], [540, 256, 10], [520, 8, 12]].forEach(function (w) { add(s("path", { d: "M" + w[0] + " " + w[1] + " q" + w[2] / 4 + " -2.4 " + w[2] / 2 + " 0 t" + w[2] / 2 + " 0", class: "ra-ripple" })); });
    add(s("rect", { x: 486, y: 157, width: 80, height: 8, fill: "url(#g-soft)" })); // stín mostu na hladině
    add(s("rect", { x: 0, y: 155, width: 250, height: 9, class: "g-walk" }));
    add(s("path", { d: "M-10 137.5 L 590 137.5 Q 650 137.5 672 70 L 690 -10", class: "ra-road-stroke ra-road-b" }));
    add(s("line", { x1: 0, y1: 137.5, x2: 590, y2: 137.5, class: "g-line ra-thin", "stroke-dasharray": "8 6" }));
    add(s("path", { d: "M590 137.5 Q 650 137.5 672 70 L 690 -10", class: "g-line ra-thin", "stroke-dasharray": "8 6" }));
    add(G().track({ x: 339, y1: 0, y2: 280, gauge: 9, road: [120, 155] }));
    [114, 161].forEach(function (y) { add(s("line", { x1: 478, y1: y, x2: 572, y2: y, class: "ra-railing" })); });
    add(miniBusStop(150, 168));
    add(miniA32(318, 172, 8));
    [[640, 190, 22], [700, 170, 26], [690, 230, 22], [620, 236, 18], [60, 60, 20], [110, 40, 15], [420, 60, 18], [210, 236, 17], [420, 226, 20]].forEach(function (t) { add(G().tree({ x: t[0], y: t[1], r: t[2] })); });
    add(label(150, 196, "zastávka", "ra-svg-small"));
    add(label(339, 270, "trať", "ra-svg-small"));
    add(label(525, 270, "potok, most", "ra-svg-small"));
  }
  var SM_B = [
    { n: 1, label: "20 m před zastávkou", x: 50, y: 147, a: 90, sc: .5, v: "no", title: "20 m před označníkem zastávky", why: "U zastávky autobusu bez nástupního ostrůvku se nesmí zastavit ani stát ve vyznačeném úseku, a není-li vyznačen, 30 m před označníkem a 5 m za ním (kromě autobusů, pro které je zastávka určena).", law: "§ 27 odst. 1 písm. f)", zone: [0, 137.5, 175, 17.5], dim: [0, 150, 106, "30 m"], dim2: [150, 175, 106, "5 m"] },
    { n: 2, label: "10 m za zastávkou", x: 210, y: 147, a: 90, sc: .5, v: "yes", title: "10 m za označníkem", why: "Zákaz u zastávky končí 5 m za označníkem. Tady už smíte zastavit i stát.", law: "§ 27 odst. 1 písm. f)", good: [180, 137.5, 60, 17.5] },
    { n: 3, label: "10 m před přejezdem", x: 279, y: 147, a: 90, sc: .5, v: "no", title: "10 m před železničním přejezdem", why: "Na železničním přejezdu, v podjezdu a v tunelu a méně než 15 m před nimi a za nimi je zastavení i stání zakázáno.", law: "§ 27 odst. 1 písm. g)", zone: [254, 137.5, 75, 17.5], zone2: [349, 120, 75, 35], dim: [254, 329, 106, "15 m"], dim2: [349, 424, 106, "15 m"] },
    { n: 4, label: "20 m za přejezdem", x: 448, y: 147, a: 90, sc: .5, v: "yes", title: "20 m za přejezdem", why: "Za hranicí 15 m už zákaz u přejezdu neplatí a most začíná až dál.", law: "§ 27 odst. 1 písm. g)", good: [430, 137.5, 40, 17.5] },
    { n: 5, label: "Na mostě", x: 525, y: 147, a: 90, sc: .5, v: "no", title: "Na mostě", why: "Na mostě se zastavit ani stát nesmí.", law: "§ 27 odst. 1 písm. l)", zone: [478, 120, 94, 35] },
    { n: 6, label: "V nepřehledné zatáčce", x: 640, y: 120, a: 40, sc: .5, v: "no", title: "V nepřehledné zatáčce", why: "V nepřehledné zatáčce a v její blízkosti se zastavit ani stát nesmí (stejně tak před nepřehledným vrcholem stoupání, na něm a za ním).", law: "§ 27 odst. 1 písm. a), b)", zonePath: "M590 120 Q 632 120 652 66 L 668 -10 L 712 -10 L 692 74 Q 666 155 590 155 Z" }
  ];
  var SM_SCENES = [
    { id: "a", label: "Ulice v obci", w: 720, h: 400, draw: smSceneA, spots: SM_A },
    { id: "b", label: "Zastávka, přejezd, most", w: 720, h: 280, draw: smSceneB, spots: SM_B }
  ];
  var SM_VERDICT = { no: "Nesmíte zastavit ani stát", yes: "Smíte zastavit i stát", stop: "Zastavit ano, stát ne" };

  L.widget("stopping-map", {
    title: "Kde smím zastavit a stát?",
    mount: function (el) {
      var scene = SM_SCENES[0], sel = null;
      var tabs = chipGroup(SM_SCENES.map(function (x) { return { v: x.id, label: x.label }; }), scene.id, function (v) { scene = SM_SCENES.filter(function (x) { return x.id === v; })[0]; sel = null; render(); }, "Scéna");
      var stage = h("div", { class: "w-stage ra-sm-stage" });
      var list = h("div", { class: "ra-sm-list", role: "group", "aria-label": "Místa na mapě" });
      var panel = h("div", { class: "ra-sm-panel", "aria-live": "polite" });
      el.appendChild(tabs.el);
      el.appendChild(h("p", { class: "w-note", text: "Vyberte číslo na mapě nebo v seznamu. Oranžové auto ukáže, kam chcete zastavit." }));
      el.appendChild(stage); el.appendChild(list); el.appendChild(panel);

      function render() {
        L.clear(stage); L.clear(list); L.clear(panel);
        var svg = svgRoot("0 0 " + scene.w + " " + scene.h, "Mapa: " + scene.label);
        function add(x) { svg.appendChild(x); return x; }
        scene.draw(svg, add);
        var hb = hatch(svg, "bad"), hg = hatch(svg, "good");
        var spot = sel != null ? scene.spots[sel] : null;
        if (spot) {
          function zr(z, fill) { add(s("rect", { x: z[0], y: z[1], width: z[2], height: z[3], fill: fill, class: "ra-zone" })); }
          if (spot.zone) zr(spot.zone, hb);
          if (spot.zone2) zr(spot.zone2, hb);
          if (spot.zonePath) add(s("path", { d: spot.zonePath, fill: hb, class: "ra-zone" }));
          if (spot.good) zr(spot.good, hg);
          if (spot.dim) add(dimension(spot.dim[0], spot.dim[1], spot.dim[2], spot.dim[3]));
          if (spot.dim2) add(dimension(spot.dim2[0], spot.dim2[1], spot.dim2[2], spot.dim2[3]));
          add(G().car({ x: spot.x, y: spot.y, angle: spot.a, color: G().COLORS.me, scale: spot.sc || 1, cls: "ra-ghost" }));
        }
        scene.spots.forEach(function (sp, k) {
          var r = scene.id === "b" ? 11 : 13;
          var py = sp.y - (scene.id === "b" ? 26 : 34);
          var pin = grp({ class: "ra-pin is-" + sp.v + (k === sel ? " is-sel" : ""), tabindex: "0", role: "button", "aria-label": sp.n + ": " + sp.label, transform: "translate(" + sp.x + " " + py + ")" },
            s("path", { d: "M0 " + (r + 8) + " L" + (-r * 0.55) + " " + (r * 0.55) + " A" + r + " " + r + " 0 1 1 " + (r * 0.55) + " " + (r * 0.55) + " Z", class: "ra-pin-bg" }),
            s("text", { x: 0, y: 4.5, "text-anchor": "middle", class: "ra-pin-n", text: String(sp.n) }));
          pin.addEventListener("click", function () { choose(k); });
          pin.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(k); } });
          add(pin);
          list.appendChild(button([h("b", { text: String(sp.n) }), " " + sp.label], "ra-sm-item" + (k === sel ? " is-sel is-" + sp.v : ""), function () { choose(k); }, { "aria-pressed": k === sel ? "true" : "false" }));
        });
        stage.appendChild(svg);
        if (spot) {
          panel.appendChild(h("div", { class: "ra-sm-res is-" + spot.v },
            h("div", { class: "ra-sm-verdict" }, h("span", { class: "ra-sm-icon", "aria-hidden": "true", text: spot.v === "yes" ? "✓" : spot.v === "no" ? "✕" : "!" }), h("b", { text: SM_VERDICT[spot.v] }), h("span", { class: "muted", text: " · " + spot.title })),
            h("p", { text: spot.why }),
            h("span", { class: "ra-law", text: spot.law })));
        } else {
          panel.appendChild(h("p", { class: "ra-sm-hint", text: "Tip: nejdřív si tipněte, jestli se tu smí zastavit – a pak klikněte." }));
        }
      }
      function choose(k) { sel = k; render(); var p = stage.querySelector(".ra-pin.is-sel"); if (p && p.focus) try { p.focus({ preventScroll: true }); } catch (e) { /* starší prohlížeče */ } }
      render();
    }
  });

  /* ================================================================== */
  /* 5) zipper-merge                                                      */
  /* ================================================================== */
  L.widget("zipper-merge", {
    title: "Zipování (střídavé zařazování)",
    mount: function (el) {
      var W = 720, H = 190, XM = 470, D = 58, V = 0.055; // XM = místo, kde pruh končí; D = rozestup v průběžném pruhu
      var YL = 78, YR = 118; // průběžný (levý) a končící (pravý) pruh
      var N = 12, X_LAST0 = XM + 120 - (N - 1) * D;                // poloha posledního auta v čase 0
      var T_START = Math.max(0, (30 - X_LAST0) / V);                  // všech 12 aut je vidět
      var T_MAX = (XM + 10 - X_LAST0) / V + 1500;                     // poslední auto se zařadilo + 1,5 s
      var svg = svgRoot("0 0 " + W + " " + H, "Animace zipování: auta z obou pruhů se střídají po jednom v místě, kde pravý pruh končí");
      svg.appendChild(s("rect", { x: 0, y: 0, width: W, height: H, class: "g-grass" }));
      [[30, 26, 17], [150, 20, 13], [330, 28, 18], [560, 22, 15], [690, 30, 17], [120, 168, 14], [300, 172, 12], [600, 150, 20], [668, 170, 15]].forEach(function (q) { svg.appendChild(G().tree({ x: q[0], y: q[1], r: q[2] })); });
      svg.appendChild(s("path", { d: "M0 55 H" + W + " V101 H" + (XM + 61) + " L" + (XM + 1) + " 141 H0 Z", class: "ra-verge" }));
      svg.appendChild(s("path", { d: "M0 58 H" + W + " V98 H" + (XM + 60) + " L" + XM + " 138 H0 Z", class: "g-asphalt" }));
      [70, 86].forEach(function (y) { svg.appendChild(s("path", { d: "M0 " + y + " H" + W, class: "g-wear" })); });
      [110, 126].forEach(function (y) { svg.appendChild(s("path", { d: "M0 " + y + " H" + (XM - 10), class: "g-wear" })); });
      svg.appendChild(s("line", { x1: 0, y1: 61, x2: W, y2: 61, class: "g-line ra-edge" }));
      svg.appendChild(s("path", { d: "M0 135 H" + XM + " L" + (XM + 56) + " 99 H" + W, class: "g-line ra-edge", fill: "none" }));
      svg.appendChild(s("line", { x1: 0, y1: 98, x2: XM - 40, y2: 98, class: "g-line", "stroke-dasharray": "14 10" }));
      // šipky „konec pruhu“ na vozovce
      [XM - 190, XM - 110].forEach(function (x) { svg.appendChild(s("path", { d: "M" + x + " 126 H" + (x + 22) + " L" + (x + 36) + " 110 m-9 1 l9 -1 l-1 9", class: "ra-arrow" })); });
      svg.appendChild(label(XM + 20, 166, "pruh končí", "ra-svg-small"));
      svg.appendChild(s("line", { x1: XM, y1: 140, x2: XM, y2: 152, class: "ra-dim-line" }));
      var cars = [];
      var palette = [G().COLORS.blue, G().COLORS.me, G().COLORS.green, G().COLORS.red, G().COLORS.grey, G().COLORS.teal, G().COLORS.purple, G().COLORS.yellow];
      for (var k = 0; k < N; k++) {
        var left = k % 2 === 0;
        var c = G().car({ x: 0, y: 0, angle: 90, color: palette[k % palette.length], label: String(k + 1), blink: left ? null : "left" });
        svg.appendChild(c);
        cars.push({ el: c, k: k, left: left, blink: c.querySelector(".g-blink") });
      }
      var t = 0, playing = false, raf = null, preview = true; // preview = úvodní statický záběr uprostřed děje
      function pos(car, time) {
        var x = XM + 120 - car.k * D + V * time - 0; // pořadí v průběžném pruhu = k
        var y = car.left ? YL : YR, ang = 90;
        if (!car.left) {
          var a = XM - 84, b = XM + 12; // úsek přejetí
          if (x > a) { var u = Math.min(1, (x - a) / (b - a)); var e = u * u * (3 - 2 * u); y = YR + (YL - YR) * e; ang = 90 - Math.atan2((YR - YL) * 6 * u * (1 - u), b - a) * 180 / Math.PI; }
        }
        return { x: x, y: y, a: ang };
      }
      var slider = h("input", { type: "range", min: Math.round(T_START), max: Math.round(T_MAX), step: 1, value: 0, "aria-label": "Čas animace" });
      function paint() {
        cars.forEach(function (c) {
          var p = pos(c, t);
          G().pose(c.el, p.x, p.y, p.a);
          if (c.blink) c.blink.style.display = p.x > XM - 230 && p.x < XM + 8 ? "" : "none"; // blinkr až těsně před zařazením
          c.el.style.display = p.x < -30 || p.x > W + 30 ? "none" : "";
        });
        slider.value = String(Math.round(t));
      }
      var playBtn = button("▶ Přehrát", "btn small primary", function () { playing ? stop() : play(); });
      function play() {
        if (preview || t >= T_MAX - 1) t = T_START; // přehrát vždy celé od začátku
        preview = false;
        playing = true; playBtn.textContent = "❚❚ Pauza";
        var last = null;
        function frame(now) {
          if (!playing) return;
          if (last != null) t = Math.min(T_MAX, t + (now - last));
          last = now; paint();
          if (t >= T_MAX) { stop(); t = T_START; paint(); return; } // konec: zpět na začátek
          raf = requestAnimationFrame(frame);
        }
        raf = requestAnimationFrame(frame);
      }
      function stop() { playing = false; playBtn.textContent = "▶ Přehrát"; if (raf) cancelAnimationFrame(raf); }
      slider.addEventListener("input", function () { stop(); preview = false; t = +slider.value; paint(); });
      t = (XM - 40) / V * 0.62; paint();
      el.appendChild(h("div", { class: "w-stage" }, svg));
      el.appendChild(h("div", { class: "ra-zip-ctl" }, playBtn, h("label", { class: "w-slider" }, h("span", { text: "Posun v čase" }), slider)));
      el.appendChild(h("p", { class: "w-note", html: "Čísla ukazují pořadí, v jakém auta projedou zúžením: <b>1 z průběžného, 1 z končícího pruhu, 1 z průběžného…</b> Auta v končícím pruhu jedou až k místu, kde pruh končí, a teprve tam se zařadí." }));
      el.addEventListener("remove", stop);
    }
  });

  /* ================================================================== */
  /* 6) turn-positions                                                    */
  /* ================================================================== */
  // Křižovatka 400×400 (Gfx.crossroad), střed 200,200; vozovka 80 (pruhy po 40). Přijíždíme zespodu (sever = nahoru).
  var TP_LEFT = "M212 400 L212 258 Q212 236 196 218 L176 196 Q162 176 140 175 L-20 175";
  var TP_SCEN = [
    { id: "right", label: "Vpravo – obousměrná", ask: "Chcete odbočit vpravo. Kam se zařadíte?",
      pos: [{ x: 238, t: "Co nejblíže k pravému okraji" }, { x: 224, t: "Doprostřed svého pruhu" }, { x: 208, t: "K ose silnice" }], ok: 0,
      why: "Před odbočením vpravo se zařadíte co nejblíže k pravému okraji vozovky a dáváte znamení vpravo.", law: "§ 21 odst. 3",
      path: "M238 400 L238 270 Q238 225 283 225 L420 225", blink: "right" },
    { id: "left", label: "Vlevo – obousměrná", ask: "Chcete odbočit vlevo. Kam se zařadíte?",
      pos: [{ x: 238, t: "K pravému okraji" }, { x: 212, t: "Co nejdále vlevo ve svém pruhu (k ose)" }, { x: 192, t: "Přes osu do protisměru" }], ok: 1,
      why: "Před odbočením vlevo se zařadíte co nejdále vlevo v části vozovky určené pro váš směr – do protisměru ale nevjíždíte. Dáte přednost protijedoucím.", law: "§ 21 odst. 3 a 5",
      path: TP_LEFT, blink: "left" },
    { id: "oneway", label: "Vlevo – jednosměrná", ask: "Jednosměrná ulice, chcete odbočit vlevo. Kam se zařadíte?", oneway: true,
      pos: [{ x: 238, t: "K pravému okraji" }, { x: 200, t: "Doprostřed vozovky" }, { x: 162, t: "K levému okraji" }], ok: 2,
      why: "Na jednosměrce je celá vozovka určena pro váš směr, proto se před odbočením vlevo zařadíte co nejblíže k levému okraji.", law: "§ 21 odst. 3",
      path: "M162 400 L162 225 Q162 175 112 175 L-20 175", blink: "left" },
    { id: "both", label: "Vlevo – oba protijedoucí", ask: "Protijedoucí auto také odbočuje vlevo. Jak se minete?", both: true,
      pos: [{ x: 212, t: "Pravými boky – každý odbočí před tím druhým", path: TP_LEFT }, { x: 212, t: "Levými boky – objedu střed křižovatky za ním", path: "M212 400 L212 190 Q212 150 172 155 L120 170 L-20 175" }], ok: 0,
      why: "Odbočují-li vlevo řidiči protijedoucích vozidel, vyhýbají se vlevo – vozidla se míjejí pravými boky.", law: "§ 21",
      path: TP_LEFT, other: "M188 0 L188 142 Q188 164 204 182 L224 204 Q238 224 260 225 L420 225", blink: "left" }
  ];
  var TP_UTURN = [
    { q: "Otočit se na křižovatce řízené semafory", ok: false, why: "Na křižovatce s řízeným provozem a v její těsné blízkosti se otáčet ani couvat nesmí (§ 24 odst. 4)." },
    { q: "Otočit se na křižovatce upravené jen značkami", ok: true, why: "Zákaz se týká jen křižovatek s řízeným provozem. Pozor na zákaz otáčení značkou." },
    { q: "Otočit se na přechodu pro chodce", ok: false, why: "Na přechodu pro chodce, na přejezdu pro cyklisty a v jejich těsné blízkosti se otáčet ani couvat nesmí." },
    { q: "Otočit se před nepřehledným vrcholem stoupání", ok: false, why: "Na nepřehledném nebo nebezpečném místě (zatáčka, vrchol stoupání) se otáčet ani couvat nesmí." },
    { q: "Couvnout na jednosměrce do řady stojících aut", ok: true, why: "Na jednosměrce se couvat smí, je-li to nezbytně nutné – například k zajetí do řady stojících vozidel nebo k vyjetí z ní." },
    { q: "Otočit se v tunelu", ok: false, why: "V tunelu a v jeho blízkosti se otáčet ani couvat nesmí." },
    { q: "Otočit se těsně u železničního přejezdu (zařízení funguje)", ok: false, why: "Na železničním přejezdu a v jeho těsné blízkosti se otáčet ani couvat nesmí – bez ohledu na zabezpečovací zařízení." },
    { q: "Otočit se na dálnici v místě přerušení středního pásu", ok: false, why: "Na dálnici a silnici pro motorová vozidla je zakázáno otáčení, couvání i vjíždění na střední dělicí pás – i tam, kde je přerušen." },
    { q: "Otočit se přes tramvajový pás v úrovni vozovky (bez zákazu)", ok: true, why: "Na tramvajový pás se smí vjet i při otáčení; nesmí to zakazovat značka ani čára a tramvaj nesmíte omezit." }
  ];

  L.widget("turn-positions", {
    title: "Kam se zařadit před odbočením",
    mount: function (el) {
      var sc = TP_SCEN[0], picked = null;
      var tabs = chipGroup(TP_SCEN.map(function (x) { return { v: x.id, label: x.label }; }), sc.id, function (v) { sc = TP_SCEN.filter(function (x) { return x.id === v; })[0]; picked = null; render(); }, "Situace");
      var ask = h("p", { class: "ra-tp-ask" });
      var stage = h("div", { class: "w-stage ra-tp-stage" });
      var opts = h("div", { class: "ra-tp-opts" });
      var res = h("div", { "aria-live": "polite" });
      el.appendChild(tabs.el); el.appendChild(ask);
      el.appendChild(h("div", { class: "ra-tp-grid" }, stage, h("div", null, opts, res)));

      function scene() {
        var svg = svgRoot("40 40 320 360", "Křižovatka shora: " + sc.label);
        var cr = G().crossroad({ size: 400, road: 100, noCenter: !!sc.oneway, inset: 40 });
        svg.appendChild(cr);
        if (sc.oneway) {
          [[200, 0, 200, 145], [0, 200, 145, 200], [255, 200, 400, 200]].forEach(function (l) { svg.appendChild(s("line", { x1: l[0], y1: l[1], x2: l[2], y2: l[3], class: "g-line", "stroke-dasharray": "14 10" })); });
          [300, 360].forEach(function (y) { svg.appendChild(s("path", { d: "M200 " + y + " v-26 m-7 9 l7 -9 l7 9", class: "ra-arrow" })); });
          svg.appendChild(label(200, 395, "jednosměrná", "ra-svg-small ra-on-road"));
        }
        return svg;
      }

      function render() {
        L.clear(stage); L.clear(opts); L.clear(res);
        ask.textContent = sc.ask;
        var svg = scene();
        stage.appendChild(svg);
        var meCar = null;
        if (picked == null) {
          sc.pos.forEach(function (p, k) {
            if (sc.both) return;
            var lt = String.fromCharCode(65 + k);
            svg.appendChild(s("line", { x1: p.x, y1: 262, x2: p.x, y2: 318, class: "ra-tp-track" }));
            var ghost = grp({ class: "ra-choice", tabindex: "0", role: "button", "aria-label": lt + ": " + p.t, transform: "translate(" + p.x + " 330)" },
              s("circle", { r: 9.5, class: "ra-tp-mark" }), s("text", { y: 4, "text-anchor": "middle", class: "ra-tp-mark-t", text: lt }));
            ghost.addEventListener("click", function () { pick(k); });
            ghost.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(k); } });
            svg.appendChild(ghost);
          });
          if (sc.both) {
            svg.appendChild(G().car({ x: 212, y: 290, angle: 0, color: G().COLORS.me, blink: "left" }));
            svg.appendChild(G().car({ x: 188, y: 110, angle: 180, color: G().COLORS.blue, blink: "left" }));
            sc.pos.forEach(function (p, k) { svg.insertBefore(G().route(p.path.replace(/^M212 400/, "M212 300"), { color: k ? "var(--g-ink)" : "var(--accent)", dashed: true, width: 2.5, opacity: .75 }), svg.lastChild.previousSibling); });
          }
        } else {
          var good = picked === sc.ok;
          var okPos = sc.pos[sc.ok];
          if (!good && !sc.both) svg.appendChild(G().car({ x: sc.pos[picked].x, y: 330, angle: 0, color: G().COLORS.grey, cls: "ra-wrong" }));
          svg.appendChild(G().route(sc.path, { color: "var(--good)", width: 3, dashed: true, opacity: .8 }));
          meCar = G().car({ x: okPos.x, y: 330, angle: 0, color: G().COLORS.me, blink: sc.blink });
          svg.appendChild(meCar);
          var other = null;
          if (sc.other) { svg.appendChild(G().route(sc.other, { color: "var(--accent)", width: 3, dashed: true, opacity: .7 })); other = G().car({ x: 188, y: 70, angle: 180, color: G().COLORS.blue, blink: "left" }); svg.appendChild(other); }
          if (G().animateAlong) {
            var inView = function (d) { return d.replace("L-20 ", "L72 ").replace("L420 ", "L328 "); }; // auto dojede jen k okraji výřezu
            G().drive(meCar, inView(sc.path), 3000);
            if (other) G().drive(other, inView(sc.other), 3000);
          }
          res.appendChild(h("div", { class: "w-result " + (good ? "good" : "bad") },
            h("span", { text: good ? "Správně. " : "Ne – správně je „" + okPos.t + "“. " }), h("span", { class: "ra-why", text: sc.why }), " ", h("span", { class: "ra-law", text: sc.law })));
          res.appendChild(h("div", { class: "ra-actions" }, button("Zkusit znovu", "btn small", function () { picked = null; render(); }),
            button("Přehrát jízdu", "btn small", function () { render(); })));
        }
        sc.pos.forEach(function (p, k) {
          var b = button([h("b", { text: String.fromCharCode(65 + k) }), " " + p.t], "ra-opt ra-tp-opt" + (picked != null && k === sc.ok ? " is-good" : picked === k && k !== sc.ok ? " is-bad" : ""), function () { pick(k); }, { disabled: picked != null ? true : null });
          opts.appendChild(b);
        });
      }
      function pick(k) { picked = k; render(); }
      render();

      // Otáčení a couvání – rychlá kontrola
      el.appendChild(h("h4", { class: "ra-sub", text: "Smí se tu otáčet nebo couvat?" }));
      var ul = h("div", { class: "ra-ut" });
      TP_UTURN.forEach(function (it) {
        var row = h("div", { class: "ra-ut-row" });
        var fb = h("div", { class: "ra-ut-fb", "aria-live": "polite" });
        var bY = button("Smí", "ra-mini", null), bN = button("Nesmí", "ra-mini", null);
        function ans(yes) {
          var good = yes === it.ok;
          bY.disabled = bN.disabled = true;
          (yes ? bY : bN).classList.add(good ? "is-good" : "is-bad");
          if (!good) (it.ok ? bY : bN).classList.add("is-good");
          row.classList.add(good ? "was-good" : "was-bad");
          fb.textContent = (it.ok ? "Smí. " : "Nesmí. ") + it.why;
        }
        bY.addEventListener("click", function () { ans(true); });
        bN.addEventListener("click", function () { ans(false); });
        row.appendChild(h("span", { class: "ra-ut-q", text: it.q }));
        row.appendChild(h("span", { class: "ra-ut-btns" }, bY, bN));
        row.appendChild(fb);
        ul.appendChild(row);
      });
      el.appendChild(ul);
    }
  });
})();
