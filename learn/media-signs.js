/* learn/media-signs.js – co je na obrázcích otázek, slovy. Používá ho export pro AI (export.js),
 * protože textový model obrázek nevidí. Popsané jsou jen obrázky, kde jde hlavně o značku nebo symbol;
 * dopravní situace a videa popis nemají a export je tak i označí.
 *   signs  – na obrázku je jen značka (značky)
 *   photos – fotografie z provozu, na které tyto značky jsou
 *   text   – vlastní popis
 * Zápis značky: kód z learn/signs-data.js, za mezerou případně údaj na značce („B20a 30 km/h“). */
(function (root) {
  "use strict";
  var L = root.Learn;
  if (!L) return;

  L.media = {
    signs: {
      // Obrázkové odpovědi
      "A_W_1408_27623.avif": ["P3"], "A_W_1408_27624.avif": ["P7"], "A_W_1408_27625.avif": ["IP1"],
      "A_W_1427_26391.avif": ["P1"], "A_W_1427_26392.avif": ["A3"],
      "A_W_1441_19916.avif": ["IP1"], "A_W_1441_19917.avif": ["P6"],
      "A_W_1991_26399.avif": ["C6a 30 km/h"], "A_W_1991_26400.avif": ["IP5 30 km/h"], "A_W_1991_26401.avif": ["B20a 30 km/h"],
      "A_W_2081_19816.avif": ["A18"], "A_W_2081_19817.avif": ["P1"], "A_W_2081_19818.avif": ["A15"],
      "A_W_2083_26121.avif": ["P1"], "A_W_2083_26122.avif": ["P2"],
      "A_W_2209_22372.avif": ["E8d"], "A_W_2209_22373.avif": ["E2c"], "A_W_2209_22374.avif": ["E7b"],
      "A_W_2215_22261.avif": ["P1"], "A_W_2215_22262.avif": ["A3"], "A_W_2215_22263.avif": ["P3"],
      "A_W_2228_22210.avif": ["C6a 30 km/h"], "A_W_2228_22211.avif": ["IP5 30 km/h"], "A_W_2228_22212.avif": ["B20a 30 km/h"],
      "A_W_2566_25353.avif": ["A10"], "A_W_2566_25354.avif": ["A20"],
      "A_W_3030_29447.avif": ["C6b 30 km/h"], "A_W_3030_29448.avif": ["B20b 30 km/h"], "A_W_5295_3429084.avif": ["B20a 30 km/h"],
      "A_W_5372_3429313.avif": ["Z11e", "Z11f"], "A_W_5372_3429314.avif": ["Z11a", "Z11b"], "A_W_5372_3429315.avif": ["Z11c", "Z11d"],
      // Výstražné
      "Q_W_1993.avif": ["A1a"], "Q_W_2331.avif": ["A1a"], "Q_W_2099.avif": ["A1b"], "Q_W_2322.avif": ["A1b"],
      "Q_W_1996.avif": ["A2a"], "Q_W_2487.avif": ["A2a"], "Q_W_1997.avif": ["A2b"], "Q_W_269.avif": ["A2b"],
      "Q_W_1998.avif": ["A3"], "Q_W_2195.avif": ["A4"], "Q_W_2339.avif": ["A4"],
      "Q_W_2000.avif": ["A5a 12 %"], "Q_W_2200.avif": ["A5b 12 %"], "Q_W_2002.avif": ["A6a"], "Q_W_2197.avif": ["A6b"],
      "Q_W_2199.avif": ["A7a"], "Q_W_2005.avif": ["A7b"], "Q_W_2179.avif": ["A7b"], "Q_W_2006.avif": ["A8"], "Q_W_2333.avif": ["A8"],
      "Q_W_2007.avif": ["A9"], "Q_W_2008.avif": ["A10"], "Q_W_2009.avif": ["A11"], "Q_W_2010.avif": ["A12b"],
      "Q_W_2011.avif": ["A13"], "Q_W_2012.avif": ["A14"], "Q_W_2013.avif": ["A15"], "Q_W_2014.avif": ["A16"],
      "Q_W_2015.avif": ["A17"], "Q_W_2945.avif": ["A18"], "Q_W_2017.avif": ["A19"], "Q_W_2018.avif": ["A20"],
      "Q_W_2019.avif": ["A22"], "Q_W_2020.avif": ["A23"], "Q_W_2021.avif": ["A24"], "Q_W_1863.avif": ["A25"],
      "Q_W_2023.avif": ["A26"], "Q_W_3021.avif": ["A27"], "Q_W_1866.avif": ["A28"], "Q_W_1867.avif": ["A30"],
      "Q_W_1868.avif": ["A31b"], "Q_W_1870.avif": ["A32a"], "Q_W_5469.avif": ["A33"], "Q_W_5468.avif": ["A34"],
      // Přednost
      "Q_W_1446.avif": ["P2"], "Q_W_2664.avif": ["P6"], "Q_W_5293.avif": ["P7"], "Q_W_5689.avif": ["P8"],
      // Zákazové
      "Q_W_2340.avif": ["B1"], "Q_W_2995.avif": ["B2"], "Q_W_2999.avif": ["B3"], "Q_W_5693.avif": ["B3"],
      "Q_W_2031.avif": ["B5"], "Q_W_2033.avif": ["B7"], "Q_W_2034.avif": ["B8"], "Q_W_2035.avif": ["B9"], "Q_W_2574.avif": ["B10"],
      "Q_W_2037.avif": ["B11"], "Q_W_2039.avif": ["B12"], "Q_W_2040.avif": ["B13 6 t"], "Q_W_3208.avif": ["B14 2 t"],
      "Q_W_2042.avif": ["B15 2,5 m"], "Q_W_2043.avif": ["B16 3,5 m"], "Q_W_2998.avif": ["B17 10 m"], "Q_W_3206.avif": ["B17 10 m"],
      "Q_W_2190.avif": ["B18"], "Q_W_2988.avif": ["B18"], "Q_W_5416.avif": ["B20a 80 km/h"], "Q_W_5674.avif": ["B20a 80 km/h"],
      "Q_W_3000.avif": ["B21a"], "Q_W_2048.avif": ["B22b"], "Q_W_2049.avif": ["B23a"], "Q_W_2986.avif": ["B23b"],
      "Q_W_2051.avif": ["B24a"], "Q_W_2052.avif": ["B24b"], "Q_W_2054.avif": ["B25"], "Q_W_2989.avif": ["B26"], "Q_W_2953.avif": ["B27"],
      "Q_W_2057.avif": ["B28"], "Q_W_2058.avif": ["B29"], "Q_W_2059.avif": ["B30"], "Q_W_2060.avif": ["B31"],
      "Q_W_2061.avif": ["B32 nápis SMOG"], "Q_W_3022.avif": ["B33"], "Q_W_5618.avif": ["B1", "E3a 1500 m"],
      // Příkazové, informativní, vodorovné, zařízení
      "Q_W_2328.avif": ["C2b"], "Q_W_1803.avif": ["C5a"], "Q_W_5403.avif": ["C15a"],
      "Q_W_5375.avif": ["IP13b"], "Q_W_5636.avif": ["IP13f"], "Q_W_5637.avif": ["IP32"], "Q_W_5638.avif": ["IJ15"],
      "Q_W_5417.avif": ["IZ2a"], "Q_W_5677.avif": ["IZ2a"], "Q_W_5632.avif": ["IZ10a"], "Q_W_5634.avif": ["IZ10b"],
      "Q_W_5447.avif": ["V1a"], "Q_W_5388.avif": ["V19"], "Q_W_5401.avif": ["V20"],
      "Q_W_3151.avif": ["Z11c"], "Q_W_2760.avif": ["Z11d"], "Q_W_5406.avif": ["Z11g"], "Q_W_5666.avif": ["Z11g"]
    },

    photos: {
      "Q_W_1604.avif": ["A6a"], "Q_W_1957.avif": ["A3", "C2a"], "Q_W_5384.avif": ["P7"], "Q_W_5387.avif": ["IZ2a"],
      "Q_W_5389.avif": ["V19", "P2"], "Q_W_5681.avif": ["V19", "P2"], "Q_W_5390.avif": ["V14"], "Q_W_5400.avif": ["IP4b", "E12a"],
      "Q_W_5415.avif": ["V12b"], "Q_W_5426.avif": ["P2", "IP6", "IP7"], "Q_W_5432.avif": ["A5b"], "Q_W_5433.avif": ["A19"],
      "Q_W_5434.avif": ["V1b"], "Q_W_5435.avif": ["V1a"], "Q_W_5451.avif": ["B26"], "Q_W_5452.avif": ["B32 nápis „Průjezd zakázán“"],
      "Q_W_5453.avif": ["A3"], "Q_W_5461.avif": ["A5a"], "Q_W_5462.avif": ["B20a 20 km/h", "B13 22 t", "P7"],
      "Q_W_5466.avif": ["A29", "A31a"], "Q_W_5467.avif": ["Z3 šipky doprava"], "Q_W_5527.avif": ["Z3 šipky doleva"],
      "Q_W_5472.avif": ["A7b", "IP5 20 km/h"], "Q_W_5496.avif": ["IP13e"], "Q_W_5534.avif": ["B19"],
      "Q_W_5546.avif": ["B13 12 t", "B17 8 m", "B15 3,5 m"], "Q_W_5548.avif": ["B4 3,5 t", "A12b"], "Q_W_5676.avif": ["P7"]
    },

    text: {
      "A_W_2084_25440.avif": "modrá kulatá značka se symbolem nákladního auta, přeškrtnutá červeným pruhem (konec příkazu)",
      "A_W_5619_3430037.avif": "zelený sdělovač obrysových světel",
      "A_W_5619_3430038.avif": "zelený sdělovač potkávacích světel",
      "A_W_5619_3430039.avif": "modrý sdělovač dálkových světel",
      "A_W_5620_3430040.avif": "zelený sdělovač potkávacích světel",
      "A_W_5620_3430041.avif": "zelený sdělovač předních mlhových světel",
      "A_W_5621_3430043.avif": "modrý sdělovač dálkových světel",
      "A_W_5621_3430045.avif": "oranžový sdělovač zadních mlhových světel",
      "A_W_5623_3430049.avif": "oranžový sdělovač zadních mlhových světel",
      "A_W_5623_3430050.avif": "zelený sdělovač předních mlhových světel",
      "A_W_5623_3430051.avif": "oranžový sdělovač poruchy osvětlení (žárovka s vykřičníkem)",
      "A_W_5624_3430052.avif": "červený sdělovač závady brzdového systému (vykřičník v kruhu se dvěma oblouky)",
      "A_W_5624_3430053.avif": "červený sdělovač s vykřičníkem v ozubeném kole (převodovka)",
      "A_W_5624_3430054.avif": "červený sdělovač opotřebení brzdového obložení (kruh s čárkovanými oblouky)",
      "Q_W_5376.avif": "zelený kruh s bílo-červeným trojúhelníkem a písmenem Z (označení začínajícího řidiče)",
      "Q_W_5402.avif": "žlutá tabulka s číslem 6 a symbolem jízdního kola",
      "Q_W_5410.avif": "trojúhelník s červeným okrajem hrotem DOLŮ a symbolem větrného rukávu (skutečná značka A 16 Boční vítr má hrot nahoru)",
      "Q_W_5530.avif": "modrá informativní tabule: v přímém směru značka B 13 s údajem 6 t, odbočka vpravo na Brno",
      "Q_W_5599.avif": "parkovací průkaz pro osoby se zdravotním postižením",
      "Q_W_5600.avif": "parkovací průkaz pro osoby se zdravotním postižením"
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
