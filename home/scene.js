/* home/scene.js – 3D scéna úvodní stránky. Čisté WebGL2 bez knihoven, funguje z file://.
 *
 * Svět: 1 jednotka = 1 metr, x = vpravo, y = vpřed po silnici, z = nahoru. Silnice vede podél osy y, křižovatka je v y = CROSS.
 * Vozovka je mokrá: scéna se nejdřív vykreslí zrcadlově do malé textury a povrch silnice si z ní bere odlesky.
 * Den a noc jsou jedna scéna s parametrem `night` (0–1), takže se dá plynule přepnout motivem stránky.
 *
 *   HomeScene.create(canvas, function (scene) { … })   scene = null, když WebGL2 není k dispozici
 *   scene.resize(), scene.render(stav), scene.project([x, y, z]) → [px, py, před kamerou?], scene.dispose()
 *
 * Stav viz home/home.js. Podklady: home/car-data.js (modely aut), home/world-data.js (značky a stromy). */
(function (root) {
  "use strict";

  var CROSS = 240, LAMP_STEP = 30, LAMP_Y0 = 14, LAMP_X = 4.4, LAMP_H = 6.6;
  var NO_LAMP = [-16, 404]; // stály by v záběru před nadpisem (úvod) a před cedulí konce obce (na mobilu)
  var N_CARS = 3;
  var PLATES = { hatch: "L43 0050", suv: "5P7 3130", city: "3C2 5070" };

  /* ======================= Shadery ======================= */
  var COMMON = `
  precision highp float;
  uniform vec3 uEye; uniform float uNight, uMirror, uTime;
  uniform vec4 uCars[${N_CARS}];      // x, y, sin, cos směru jízdy
  uniform vec4 uCarFx[${N_CARS}];     // světla, brzda, zpátečka, viditelnost
  const float LS = ${LAMP_STEP.toFixed(1)}, L0 = ${LAMP_Y0.toFixed(1)}, LX = ${LAMP_X.toFixed(1)}, LH = ${LAMP_H.toFixed(1)}, CROSS = ${CROSS.toFixed(1)};
  const vec3 LAMP = vec3(1., .78, .52);

  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }

  /* Obloha: modrá hodina s dozníváním slunce před námi / jasné zamlžené ráno. */
  vec3 skyCol(vec3 d) {
    float h = max(d.z, 0.);
    float w = smoothstep(-.35, 1., d.y / max(length(d.xy), 1e-3));
    vec3 n = mix(vec3(.020, .070, .195), vec3(.004, .015, .058), smoothstep(.04, .75, h));
    n = mix(n, vec3(.040, .125, .28), exp(-h * 12.));
    n += vec3(.46, .17, .085) * w * w * w * exp(-h * 15.) + vec3(.10, .035, .075) * w * w * exp(-h * 5.);
    vec3 a = mix(vec3(.66, .78, .87), vec3(.16, .38, .70), smoothstep(-.02, .50, h));
    a += vec3(.34, .24, .10) * w * exp(-h * 7.);
    return mix(a, n, uNight);
  }
  /* Rozptýlené světlo shora: ve dne neutrální (zataženo), v noci modré. */
  vec3 ambUp() { return mix(vec3(.62, .68, .74), skyCol(vec3(0., .25, .97)), uNight); }
  vec3 fogCol(vec3 d) {
    float w = smoothstep(-.2, 1., d.y / max(length(d.xy), 1e-3));
    return mix(vec3(.64, .75, .83) + vec3(.22, .15, .05) * w, vec3(.030, .098, .225) + vec3(.13, .055, .040) * w * w * w, uNight);
  }
  float fogAmt(float dist) { float k = dist * mix(.0078, .0070, uNight); return (1. - exp(-k * k * 1.25 - k * .10)) / (1. + max(abs(uEye.z) - 8., 0.) * .06); }

  vec3 tone(vec3 c) {
    c *= mix(.98, 1.42, uNight);
    c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
    return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  }
  /* V zrcadlovém průchodu ukládáme lineární světlo, na obrazovku až po tónování. */
  vec3 finish(vec3 c) { return uMirror > .5 ? min(c, vec3(24.)) : tone(c); }

  /* Potkávací světla: vpravo svítí dál než vlevo, nad výškou světlometu jen rozptyl. */
  float beamAt(vec3 P) {
    float I = 0.;
    for (int k = 0; k < ${N_CARS}; k++) {
      if (uCarFx[k].x * uCarFx[k].w < .01) continue;
      vec2 q = P.xy - uCars[k].xy;
      vec2 l = vec2(q.x * uCars[k].w - q.y * uCars[k].z, q.x * uCars[k].z + q.y * uCars[k].w);
      float d = l.y - 2.02;
      if (d < 0.) continue;
      float s = 0.;
      for (float e = -1.; e < 2.; e += 2.) { float a = (l.x - e * .68) / (d + .35); s += exp(-a * a * 8.5) + .22 * exp(-a * a * 1.6); }
      float reach = mix(26., 54., smoothstep(-2.5, 3.5, l.x));
      float v = P.z < .62 ? 1. : mix(.16, 1., exp(-(P.z - .62) * 9. / (1. + d * .10)));
      I += uCarFx[k].x * .9 * s * v * smoothstep(-.1, 2.4, d) * exp(-d * d / (reach * reach)) / (1. + d * .085);
    }
    return I / (1. + I * .16);
  }
  /* Pouliční lampy: opakují se po LS metrech, stačí dvě nejbližší. */
  float lampAt(vec3 P) {
    float dy = mod(P.y - L0 + .5 * LS, LS) - .5 * LS, s = 0.;
    for (float k = -1.; k < 2.; k++) {
      vec3 v = vec3(P.x - LX, dy + k * LS, LH - P.z);
      float r2 = dot(v, v);
      s += LH * LH * max(v.z, 0.) / (r2 * sqrt(r2));
    }
    return s * uNight;
  }
  `;

  var SKY_VS = `#version 300 es
  in vec2 aP; out vec2 vN; void main() { vN = aP; gl_Position = vec4(aP, .99999, 1.); }`;
  var SKY_FS = `#version 300 es
  ${COMMON}
  in vec2 vN; out vec4 o; uniform vec3 uR, uU, uF; uniform vec4 uLens; // tan(x), tan(y), posun x, y
  float ridge(float a, float s) { return sin(a * 3.1 + s) * .5 + sin(a * 7.3 + s * 2.) * .27 + sin(a * 17. + s * 5.) * .10 + sin(a * 41. + s) * .035; }
  void main() {
    vec3 d = normalize(uF + uR * (vN.x - uLens.z) * uLens.x + uU * (vN.y - uLens.w) * uLens.y);
    vec3 c = skyCol(d);
    float a = atan(d.x, d.y), t = d.z / max(length(d.xy), 1e-3), px = fwidth(t) * 1.2;
    float far = .034 + .017 * ridge(a, 1.7), near = .017 + .011 * ridge(a * 1.6, 4.1);
    vec3 fc = fogCol(d);
    c = mix(c, mix(fc, mix(vec3(.30, .43, .50), vec3(.012, .036, .085), uNight), .62), smoothstep(px, -px, t - far));
    c = mix(c, mix(fc, mix(vec3(.20, .32, .32), vec3(.006, .020, .050), uNight), .76), smoothstep(px, -px, t - near));
    // světla vesnic na úbočí
    float cell = floor(a * 130.), h = hash(cell), q = (fract(a * 130.) - .5) / 130.;
    vec2 g = vec2(q - (h - .5) * .004, t - .003 - h * h * near * .8) / .0013;
    c += uNight * step(.70, h) * exp(-dot(g, g)) * mix(vec3(1.5, .80, .35), vec3(1.4, 1.2, 1.), hash(cell + 7.)) * hash(cell + 3.);
    c = mix(c, fc, smoothstep(.012, -.004, t));
    c += (hash(dot(gl_FragCoord.xy, vec2(.0123, .345)) + uTime) - .5) * .004;
    o = vec4(finish(c), 1.);
  }`;

  /* Vozovka, tráva a vše namalované na zemi (DECAL = nápisy a pásy). */
  var GROUND_VS = `#version 300 es
  ${COMMON}
  in vec2 aP; out vec3 vP; out vec2 vUV; uniform mat4 uVP; uniform vec4 uRect; // střed, polovina rozměru
  void main() { vP = vec3(uRect.xy + aP * uRect.zw, 0.); vUV = vec2(aP.x * .5 + .5, .5 - aP.y * .5); gl_Position = uVP * vec4(vP, 1.); }`;
  function groundFS(decal) {
    return `#version 300 es
    ${COMMON}
    in vec3 vP; in vec2 vUV; out vec4 o;
    uniform sampler2D uNoise, uRefl; uniform vec2 uRes; uniform vec2 uNoDash; uniform float uWet;
    ${decal ? "uniform sampler2D uTex; uniform vec4 uFill; uniform float uTexOn, uAlpha, uReveal;" : ""}
    float lineCov(float x, float hw) { float f = fwidth(x) + 1e-5; return clamp((hw + .5 * f - abs(x)) / f, 0., 1.) * min(1., 2. * hw / f); }
    float road(vec2 p) {
      float a = abs(p.x) - 3.9, b = abs(p.y - CROSS) - 3.9, r = 5.5;
      return (a < r && b < r && a > 0. && b > 0.) ? r - length(vec2(r - a, r - b)) : min(a, b);
    }
    void main() {
      vec2 p = vP.xy; vec3 V = uEye - vP; float dist = length(V); V /= dist;
      vec4 n1 = texture(uNoise, p * .37), n2 = texture(uNoise, p * .043), n3 = texture(uNoise, p * 1.9);
      float grain = n3.r * .6 + n1.g * .4;
      float d = road(p), f = fwidth(d) + 1e-4, asphalt = smoothstep(f, -f, d);
      vec3 alb = mix(vec3(.040, .042, .046), vec3(.092, .094, .098), grain) * (.80 + .4 * n2.r);
      float inCross = smoothstep(8.6, 9.2, abs(p.y - CROSS)), inCrossX = smoothstep(8.6, 9.2, abs(p.x));
      float wear = smoothstep(.16, .42, n3.g * .55 + n1.r * .5);
      float dash = lineCov(p.x, .065) * step(mod(p.y, 9.), 3.) * inCross * (1. - step(uNoDash.x, p.y) * step(p.y, uNoDash.y));
      dash = max(dash, lineCov(abs(p.x) - 3.55, .065) * inCross);
      dash = max(dash, lineCov(p.y - CROSS, .065) * step(mod(p.x, 9.), 3.) * inCrossX * step(abs(p.y - CROSS), 3.9));
      dash = max(dash, lineCov(abs(p.y - CROSS) - 3.55, .065) * inCrossX);
      dash *= wear * asphalt;
      ${decal ? `
        vec4 t = uTexOn > .5 ? texture(uTex, vUV) : vec4(1.);
        float cov = t.a * uAlpha * wear * step(vUV.y, 1.) * smoothstep(0., .01, uReveal - (1. - vUV.y));
        if (cov < .004) discard;
        vec3 paint = uFill.rgb; float retro = uFill.a;
      ` : `
        vec3 paint = vec3(.74); float retro = 1.;
        float cov = dash;
      `}
      // tráva a krajnice
      vec3 grass = mix(vec3(.030, .050, .017), vec3(.085, .125, .038), n1.r * .55 + n3.b * .45) * (.65 + .7 * n2.g);
      vec3 verge = vec3(.12, .115, .10) * (.55 + .9 * grain);
      grass = mix(verge, grass, smoothstep(.18, .75, d + (n1.b - .5) * .5));
      alb = mix(grass, alb, asphalt);

      float beam = beamAt(vP), lamp = lampAt(vP);
      // stín pod vozidly a červená záře za nimi
      float sh = 1.; vec3 tail = vec3(0.);
      for (int k = 0; k < ${N_CARS}; k++) {
        if (uCarFx[k].w < .01) continue;
        vec2 q = p - uCars[k].xy;
        vec2 l = vec2(q.x * uCars[k].w - q.y * uCars[k].z, q.x * uCars[k].z + q.y * uCars[k].w);
        vec2 b = abs(l) - vec2(.62, 1.75);
        float bd = length(max(b, 0.)) + min(max(b.x, b.y), 0.);
        sh *= 1. - uCarFx[k].w * .93 * (1. - smoothstep(-.12, mix(.85, .55, uNight), bd));
        for (float e = -1.; e < 2.; e += 2.) {
          vec2 g = l - vec2(e * .74, -2.35); g.y = min(g.y, 0.) * .55 + max(g.y, 0.) * 5.;
          float s = exp(-dot(g, g) * 1.1) + .16 * exp(-dot(g, g) * .10);
          tail += uCarFx[k].w * s * (vec3(1., .035, .02) * (uCarFx[k].x * .42 * uNight + uCarFx[k].y * 2.0 * mix(.35, 1., uNight)) + vec3(1., .95, .85) * uCarFx[k].z * .9);
        }
      }
      vec3 amb = ambUp() * mix(1.25, 1.35, uNight) + skyCol(vec3(0., 1., .06)) * .10;
      float pool = lamp * 1.9;
      vec3 light = amb * sh + LAMP * pool * mix(.25, 1., sh) + vec3(1., .93, .80) * beam * mix(.35, 2.3, uNight);
      vec3 c = alb * light + alb * tail * 5.;
      // barva na vozovce je retroreflexní: v kuželu světel se rozsvítí
      vec3 pc = paint * (light * mix(.92, .85, uNight) + tail) + paint * beam * retro * 1.9 * uNight;
      c = mix(c, pc, cov);

      // mokrý povrch
      float ct = clamp(V.z, 0., 1.), F = .025 + .975 * pow(1. - ct, 5.);
      float puddle = smoothstep(.42, .62, n2.b * .75 + n1.g * .25);
      float wet = asphalt * uWet * mix(.42, 1., puddle) * mix(1., .72, cov);
      if (wet > .01) {
        vec2 uv = gl_FragCoord.xy / uRes;
        float rough = mix(1., .22, puddle);
        vec2 j = (vec2(n3.r, n1.b) - .5) * mix(.020, .005, puddle) / (1. + dist * .03);
        float st = .055 * rough / (1. + dist * .035), lod = mix(.6, 2.4, rough);
        vec4 r = vec4(0.); float ws = 0.;
        for (int i = 0; i < 9; i++) {
          float k = (float(i) - 3.) / 5., w = exp(-k * k * 1.5);
          r += textureLod(uRefl, uv + j + vec2(0., -k * st), lod) * w; ws += w;
        }
        r /= ws;
        vec3 R = reflect(-V, normalize(vec3(j * 7., 1.)));
        vec3 s = skyCol(vec3(R.xy, abs(R.z))) * (1. - r.a) + r.rgb;
        c = c * (1. - F * wet) + s * F * wet * mix(1., sh, .45);
      }
      c = mix(c, fogCol(-V), fogAmt(dist));
      o = vec4(tone(c), ${decal ? "cov" : "1."});
    }`;
  }

  /* Auto: každý vrchol nese číslo materiálu (viz K v tools/webcar.py). Sklo a kryty světel se kreslí průhledně nakonec. */
  var CAR_VS = `#version 300 es
  ${COMMON}
  in vec4 aPos, aNA; // poloha + materiál, normála + zastínění
  uniform mat4 uVP, uM; uniform vec3 uLo; uniform float uStep;
  out vec3 vP, vN, vL; out float vA; flat out int vK;
  void main() {
    vL = uLo + aPos.xyz * uStep; vA = aNA.w; vK = int(aPos.w + .5);
    vec4 w = uM * vec4(vL, 1.); vP = w.xyz; vN = mat3(uM) * aNA.xyz; gl_Position = uVP * w;
  }`;
  var CAR_FS = `#version 300 es
  ${COMMON}
  in vec3 vP, vN, vL; in float vA; flat in int vK; out vec4 o;
  uniform vec3 uPaint; uniform vec4 uFx; uniform float uFlip;
  /* Okolí, které se zrcadlí v laku: obloha, pás stromů na obzoru, mokrá silnice a řada lamp nad ní. */
  vec3 env(vec3 r, float rough) {
    vec3 up = skyCol(normalize(vec3(r.xy, abs(r.z) + rough * .12)));
    vec3 gr = mix(vec3(.13, .14, .15), vec3(.010, .016, .028), uNight) + up * mix(.10, .16, uNight);
    float a = atan(r.x, r.y), top = .115 + .030 * sin(a * 5. + 1.) + .012 * sin(a * 11.), s = .045 + rough * .4;
    vec3 trees = mix(vec3(.085, .115, .10), vec3(.008, .018, .036), uNight) + fogCol(r) * .12;
    vec3 c = mix(trees, up, smoothstep(top - s, top + s, r.z));
    c = mix(gr, c, smoothstep(-.02 - rough * .3, .015 + rough * .3, r.z));
    if (r.z > .03) {
      vec2 h = vP.xy + r.xy * (LH - vP.z) / r.z;
      float dy = mod(h.y - L0 + .5 * LS, LS) - .5 * LS, w = .22 + rough * 2.6;
      vec2 b = abs(vec2(h.x - LX + .35, dy)) - vec2(.75, .28);
      float bd = length(max(b, 0.));
      c += LAMP * uNight * exp(-bd * bd / (w * w)) * 7.5 / (1. + rough * 14.);
      // měkké světlo nad vozovkou: dlouhý odlesk podél auta
      float soft = exp(-pow((h.x + 2.6) / 2.1, 2.)) * smoothstep(60., 6., abs(h.y - vP.y));
      c += mix(vec3(.55), vec3(.10, .17, .30), uNight) * soft;
    }
    return c;
  }
  void main() {
    vec3 N = normalize(vN), V = uEye - vP; float dist = length(V); V /= dist;
    bool inside = gl_FrontFacing != (uFlip > 0.);
    if (inside) N = -N;
    vec3 R = reflect(-V, N);
    float nv = clamp(dot(N, V), 0., 1.), ao = vA;

    vec3 alb = uPaint, on = vec3(0.); float spec = 1., rough = .03, f0 = .045, alpha = 1.;
    if (vK == 1) { alb = vec3(.004, .006, .008); f0 = .06; alpha = vL.y < -.22 ? .80 : .58; }
    else if (vK == 2) { alb = vec3(.008); f0 = .05; rough = .05; }
    else if (vK == 3) { alb = vec3(.013); spec = .35; rough = .55; }
    else if (vK == 4) { alb = vec3(.12); f0 = .62; rough = .08; }
    else if (vK == 5) { alb = vec3(.006); f0 = .045; spec = .55; alpha = .06; }
    else if (vK == 6) { alb = vec3(.030, .032, .036); f0 = .08; rough = .25; spec = .7; }
    else if (vK == 7) { alb = vec3(.55, .57, .60); on = vec3(1., .96, .90) * uFx.x * mix(1.7, 5.5, uNight); }
    else if (vK == 8) { alb = vec3(.32, .008, .008); on = vec3(1., .030, .018) * (uFx.x * mix(.55, 1.9, uNight) + uFx.y * 6.); }
    else if (vK == 9) { alb = vec3(.13, .004, .005); f0 = .06; on = vec3(1., .030, .018) * (.012 + uFx.x * .05 * uNight + uFx.y * .30); }
    else if (vK == 10) { alb = vec3(.42, .17, .06); }
    else if (vK == 11) { alb = vec3(.50, .51, .53); on = vec3(1., .97, .9) * uFx.z * 5.; }
    else if (vK == 12) { alb = vec3(.030, .032, .036); spec = .15; rough = .7; ao = max(ao, .12); }
    else if (vK == 13) { // mřížka: vodorovné lamely
      float q = vL.z / .0235, f = fwidth(q), t = abs(fract(q) - .5) * 2.;
      float bar = mix(smoothstep(.42 - f * 2., .42 + f * 2., t), .45, smoothstep(.35, .9, f));
      alb = vec3(.004); spec = .9 * bar; rough = .22;
      ao *= .35 + .65 * bar; f0 = .07;
    }
    else if (vK == 14) { alb = vec3(.014); spec = .22; rough = .55; }
    else if (vK == 15) { alb = vec3(.30, .31, .33); f0 = .52; rough = .16; }
    else if (vK == 16) { alb = vec3(.020, .021, .023); f0 = .06; rough = .20; spec = .8; }
    else if (vK == 17) { // spára užší než obrazový bod by se rozpadla na tečky, proto s dálkou splývá s lakem
      float line = clamp(.0062 / length(fwidth(vL)), 0., 1.);
      alb = mix(uPaint, vec3(.010), line); spec = 1. - line; ao *= 1. - .5 * line;
    }
    if (inside && vK != 1 && vK != 5) { alb = vec3(.014); spec = 0.; ao = .5; on = vec3(0.); } // vnitřní strana plechů

    // rozptýlené světlo: obloha shora, odraz od silnice zdola, lampy a vlastní světlomety odražené od země
    float up = N.z * .5 + .5;
    vec3 dif = mix(mix(vec3(.20, .21, .22), vec3(.012, .020, .036), uNight), ambUp() * mix(1.15, 1.6, uNight), up * up);
    dif += skyCol(normalize(vec3(N.xy, .10))) * .22;
    float dy = mod(vP.y - L0 + .5 * LS, LS) - .5 * LS;
    vec3 ld = normalize(vec3(LX - vP.x, -dy, LH - vP.z));
    dif += LAMP * lampAt(vP) * max(dot(N, ld), 0.) * 1.25;
    dif += vec3(1., .93, .8) * beamAt(vP) * max(.25 - .75 * N.y, 0.) * .6;
    vec3 c = alb * dif * ao;

    float F = f0 + (1. - f0) * pow(1. - nv, 5.);
    float occ = clamp(pow(nv + ao, 2.) - 1. + ao, 0., 1.);
    vec3 refl = env(R, rough) * F * spec * mix(1., 1.35, uNight);
    if (vK == 1 || vK == 5) {
      if (uMirror > .5) { o = vec4(finish(mix(alb * dif + refl, fogCol(-V), fogAmt(dist))), 1.); return; }
      float fog = fogAmt(dist); alpha = max(alpha, F);
      o = vec4(finish(alb * dif + refl) * (1. - fog) + tone(fogCol(-V)) * fog * alpha, alpha);
      return;
    }
    c += refl * occ + on;
    c = mix(c, fogCol(-V), fogAmt(dist));
    o = vec4(finish(c), 1.);
  }`;

  /* Střešní „L“: prosvětlená krabička. */
  var L_VS = `#version 300 es
  ${COMMON}
  in vec3 aPos, aNor; uniform mat4 uVP, uM; uniform vec3 uBox; out vec3 vP, vN, vL, vLN;
  void main() { vL = aPos; vLN = aNor; vec4 w = uM * vec4(aPos, 1.); vP = w.xyz; vN = mat3(uM) * aNor; gl_Position = uVP * w; }`;
  var L_FS = `#version 300 es
  ${COMMON}
  in vec3 vP, vN, vL, vLN; out vec4 o; uniform sampler2D uTex; uniform vec3 uBox; uniform float uGlow;
  void main() {
    vec3 N = normalize(vN), V = uEye - vP; float dist = length(V); V /= dist;
    vec3 L = normalize(vLN); float face = smoothstep(.7, .9, abs(L.y));
    vec2 uv = vec2((L.y > 0. ? -vL.x : vL.x) / uBox.x + .5, .5 - vL.z / uBox.z);
    vec3 t = pow(texture(uTex, uv).rgb, vec3(2.2)), rim = vec3(.62, .64, .66);
    vec3 alb = mix(rim, t, face);
    vec3 dif = skyCol(normalize(vec3(N.xy, abs(N.z) + .4))) * mix(.9, 1.2, uNight) * (.55 + .45 * N.z) + LAMP * lampAt(vP) * .5 * max(N.z + .3, 0.);
    vec3 c = alb * dif;
    vec2 q = abs(uv - .5) * 2.; float hot = 1. - .35 * dot(q, q) * .5;
    c += face * t * uGlow * mix(.55, 1.05, uNight) * hot * (1. + 1.2 * step(.6, t.r)) + (1. - face) * vec3(.03, .10, .30) * uGlow * uNight;
    float F = .04 + .96 * pow(1. - clamp(dot(N, V), 0., 1.), 5.);
    vec3 R = reflect(-V, N); c += skyCol(vec3(R.xy, abs(R.z))) * F * .8;
    c = mix(c, fogCol(-V), fogAmt(dist)); o = vec4(finish(c), 1.);
  }`;

  /* Sloupky, lampy, patníky: jednoduchá síť s barvou ve vrcholech. */
  var PROP_VS = `#version 300 es
  ${COMMON}
  in vec3 aPos, aNor; in vec4 aCol; uniform mat4 uVP; out vec3 vP, vN; out vec4 vC;
  void main() { vP = aPos; vN = aNor; vC = aCol; gl_Position = uVP * vec4(aPos, 1.); }`;
  var PROP_FS = `#version 300 es
  ${COMMON}
  in vec3 vP, vN; in vec4 vC; out vec4 o;
  void main() {
    vec3 N = normalize(vN), V = uEye - vP; float dist = length(V); V /= dist;
    vec3 alb = vC.rgb * vC.rgb;
    float bm = beamAt(vP);
    vec3 c = alb * (skyCol(normalize(vec3(N.xy, abs(N.z) + .3))) * (.6 + .4 * N.z) + LAMP * lampAt(vP) * .35 + vec3(1., .94, .84) * bm * max(-N.y, .1) * 1.4);
    // a = 0 svítící hlava lampy, a = .5 odrazka
    if (vC.a < .25) c += LAMP * uNight * 9. * step(.5, -N.z);
    else if (vC.a < .75) c += alb * bm * 16.;
    c = mix(c, fogCol(-V), fogAmt(dist)); o = vec4(finish(c), 1.);
  }`;

  /* Značky a stromy. */
  var CARD_VS = `#version 300 es
  ${COMMON}
  in vec2 aP; in vec4 aI, aJ; uniform mat4 uVP; uniform vec3 uCR; uniform float uFlat; out vec3 vP; out vec2 vUV; out float vS;
  void main() { // aI: x, y, z středu paty, poloviční šířka; aJ: výška, natočení (značka), druh, odstín
    vUV = vec2(aP.x * .5 + .5, .5 - aP.y * .5); vS = aJ.w;
    vec3 p = aI.xyz;
    if (uFlat > .5) { float s = sin(aJ.w * 40.), k = cos(aJ.w * 40.); p += vec3(mat2(k, s, -s, k) * aP * aI.w, aJ.x * .55); }
    else { vec3 r = aJ.z > .5 ? vec3(cos(aJ.y), sin(aJ.y), 0.) : normalize(vec3(uCR.xy, 0.)); p += r * aP.x * aI.w + vec3(0., 0., (aP.y * .5 + .5) * aJ.x); }
    vP = p; gl_Position = uVP * vec4(p, 1.);
  }`;
  var CARD_FS = `#version 300 es
  ${COMMON}
  in vec3 vP; in vec2 vUV; in float vS; out vec4 o; uniform sampler2D uTex; uniform float uSign, uAlpha, uGain;
  void main() {
    vec4 t = texture(uTex, vUV);
    float a = t.a; if (uSign < .5) { a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.); }
    a *= uAlpha; if (a < .02) discard;
    vec3 V = uEye - vP; float dist = length(V); V /= dist;
    vec3 alb = pow(t.rgb / max(t.a, .01), vec3(2.2));
    float bm = beamAt(vP); vec3 c;
    if (uSign > .5) {
      bool back = !gl_FrontFacing;
      vec3 q = back ? vec3(.10, .105, .11) : alb;
      c = q * (ambUp() * mix(1.15, 1.0, uNight) + skyCol(vec3(0., -1., .1)) * .3 + LAMP * lampAt(vP) * .10);
      if (!back) c += alb * vec3(1., .97, .92) * (bm * 7. * mix(.25, 1., uNight) + uGain * mix(.0, .62, uNight));
    } else {
      float h = 1. - vUV.y;
      alb *= mix(vec3(.80, 1., .62), vec3(1.05, .95, .55), vS) * .82;
      c = alb * (ambUp() * mix(1.0, 1.1, uNight) * (.35 + .75 * h) + LAMP * lampAt(vP) * .85 + vec3(1., .93, .8) * bm * 2.2);
    }
    c = mix(c, fogCol(-V), fogAmt(dist)); o = vec4(finish(c), a);
  }`;

  /* Záře světel (sčítá se). */
  var GLOW_VS = `#version 300 es
  ${COMMON}
  in vec2 aP; uniform mat4 uVP; uniform vec3 uCR, uCU, uPos; uniform float uSizeM; out vec2 vQ;
  void main() { vQ = aP; vec3 t = normalize(uEye - uPos) * .12; gl_Position = uVP * vec4(uPos + t + (uCR * aP.x + uCU * aP.y) * uSizeM, 1.); }`;
  var GLOW_FS = `#version 300 es
  ${COMMON}
  in vec2 vQ; out vec4 o; uniform vec3 uCol; uniform float uCore;
  void main() {
    float r = length(vQ); if (r > 1.) discard;
    float e = (1. - r) * (1. - r);
    float g = e * e * .55 + uCore * exp(-r * r * 60.) + .12 * e;
    o = vec4(uCol * g, 0.);
  }`;

  /* ======================= Pomocná matematika ======================= */
  function mul(a, b) { // a · b, po sloupcích
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function move(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
  function scl(k) { return new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]); }
  function bytes(b64) { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  /* ======================= Geometrie světa ======================= */
  function Mesh() { this.v = []; this.i = []; }
  Mesh.prototype.box = function (cx, cy, cz, sx, sy, sz, col, a, ry) {
    var F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], self = this, c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    function rot(p) { return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
    F.forEach(function (n) {
      var u = n[0] ? [0, 1, 0] : [1, 0, 0], w = n[2] ? [0, 1, 0] : [0, 0, 1], o = self.v.length / 10;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (k) {
        var p = rot([(n[0] + u[0] * k[0] + w[0] * k[1]) * sx / 2, (n[1] + u[1] * k[0] + w[1] * k[1]) * sy / 2, (n[2] + u[2] * k[0] + w[2] * k[1]) * sz / 2]), m = rot(n);
        self.v.push(cx + p[0], cy + p[1], cz + p[2], m[0], m[1], m[2], col[0], col[1], col[2], a == null ? 1 : a);
      });
      self.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    return this;
  };
  Mesh.prototype.tube = function (x, y, z0, z1, r, col, n) {
    var o = this.v.length / 10; n = n || 8;
    for (var i = 0; i <= n; i++) {
      var a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.v.push(x + c * r, y + s * r, z0, c, s, 0, col[0], col[1], col[2], 1, x + c * r, y + s * r, z1, c, s, 0, col[0], col[1], col[2], 1);
      if (i < n) this.i.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3);
    }
    return this;
  };

  /* Značky podél cesty: kód, poloha, výška středu, šířka (m). Obec Nanečisto začíná i končí. */
  var SIGNS = [
    { code: "town", x: 5.35, y: 27, z: 1.45, w: 2.3, h: .72 },
    { code: "A14", x: 5.0, y: 126, z: 2.0, w: 1.15, h: 1.15 },
    { code: "B21a", x: 5.0, y: 144, z: 2.0, w: 1.1, h: 1.1 },
    { code: "B20a", x: 5.0, y: 162, z: 2.0, w: 1.1, h: 1.1 },
    { code: "A3", x: 5.0, y: 196, z: 2.0, w: 1.25, h: 1.25 },
    { code: "A12b", x: 5.0, y: 296, z: 2.0, w: 1.15, h: 1.15 },
    { code: "townEnd", x: 5.35, y: 426, z: 1.45, w: 2.3, h: .72 }
  ];

  function buildProps() {
    var m = new Mesh(), pole = [.62, .64, .67], y;
    for (y = LAMP_Y0 - LAMP_STEP * 6; y < 640; y += LAMP_STEP) {
      if (NO_LAMP.indexOf(y) >= 0) continue;
      m.tube(5.9, y, 0, LAMP_H + .05, .065, [.34, .37, .41], 8);
      m.box(5.2, y, LAMP_H + .08, 1.5, .06, .06, [.34, .37, .41]);
      m.box(LAMP_X + .1, y, LAMP_H + .05, .75, .26, .09, [.40, .43, .47], 0);
    }
    SIGNS.forEach(function (s) {
      if (s.w > 2) { m.tube(s.x - .85, s.y + .06, 0, s.z + .3, .035, pole); m.tube(s.x + .85, s.y + .06, 0, s.z + .3, .035, pole); }
      else m.tube(s.x, s.y + .06, 0, s.z + .45, .035, pole);
    });
    // směrové sloupky: vpravo dvě odrazky, vlevo jedna; pás je šikmý jen naznačeně
    for (y = -168; y < 640; y += 24) {
      if (Math.abs(y - CROSS) < 14 || Math.abs(y) < 12) continue;
      [-4.75, 4.75].forEach(function (x) {
        m.box(x, y, .44, .13, .10, .88, [.93, .94, .95]).box(x, y, .74, .135, .105, .17, [.10, .11, .12]);
        m.box(x, y - .055, .74, .05, .01, .11, x > 0 ? [1, .52, .10] : [1, 1, 1], .5);
      });
    }
    return m;
  }

  /* Zaoblená krabička pro „L“ (střed v počátku, čela kolmo na y). */
  var LBOX = [.50, .13, .44];
  function buildL() {
    var pts = [], r = .055, hx = LBOX[0] / 2, hz = LBOX[2] / 2, hy = LBOX[1] / 2, e = .012, v = [], idx = [];
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(function (q) {
      for (var i = 0; i <= 6; i++) { var a = (q[2] + i / 6) * Math.PI / 2; pts.push([q[0] * (hx - r) + Math.cos(a) * r, q[1] * (hz - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
    });
    var n = pts.length;
    function face(y, ny) {
      var o = v.length / 6; v.push(0, y, 0, 0, ny, 0);
      pts.forEach(function (p) { v.push(p[0] - p[2] * e, y, p[1] - p[3] * e, 0, ny, 0); });
      for (var i = 0; i < n; i++) idx.push(o, o + 1 + i, o + 1 + (i + 1) % n);
    }
    function band(y0, y1, ny0, ny1, i0, i1) {
      var o = v.length / 6;
      pts.forEach(function (p) {
        v.push(p[0] - p[2] * i0, y0, p[1] - p[3] * i0, p[2], ny0, p[3], p[0] - p[2] * i1, y1, p[1] - p[3] * i1, p[2], ny1, p[3]);
      });
      for (var i = 0; i < n; i++) { var a = o + i * 2, b = o + ((i + 1) % n) * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    face(hy, 1); face(-hy, -1);
    band(-hy, -hy + e, -.7, 0, e, 0); band(-hy + e, hy - e, 0, 0, 0, 0); band(hy - e, hy, 0, .7, 0, e);
    return { v: v, i: idx };
  }

  /* Alej podél silnice a řidší stromy dál; v křižovatce mezera. */
  function buildTrees() {
    var r = rnd(4242), out = [[], [], []];
    function put(x, y, h) { out[Math.floor(r() * 2.6)].push([x, y, h, r()]); }
    for (var y = -170; y < 640; y += 15) {
      [-1, 1].forEach(function (s) {
        var yy = y + (r() - .5) * 5, near = Math.abs(yy - CROSS) < 17;
        if (!near && !(s > 0 && yy > -6 && yy < 34) && !(s < 0 && (Math.abs(yy) < 16 || yy > 276 && yy < 330)) && r() > .14) put(s * (8.6 + r() * 1.6), yy, 6.6 + r() * 3.2);
        if (r() > .35 && !(s < 0 && y > 268 && y < 316)) put(s * (19 + r() * 20), y + r() * 14 + (near ? 26 : 0), 8 + r() * 5);
        if (r() > .3) put(s * (44 + r() * 46), y + r() * 15, 9 + r() * 6);
      });
    }
    return out;
  }

  /* ======================= Vlastní scéna ======================= */
  function create(canvas, done) {
    var gl = null;
    try { gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: !!root.HOME_SCENE_CAPTURE }); } catch (e) { /* zůstane null */ }
    if (!gl || !root.HOME_CAR || !root.HOME_WORLD) { done(null); return; }
    var lost = false, disposed = false;
    canvas.addEventListener("webglcontextlost", function (ev) { ev.preventDefault(); lost = true; });

    var hdr = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (hdr) gl.getExtension("OES_texture_float_linear");

    /* ---------- programy ---------- */
    function program(vs, fs, attrs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
        var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); p["s" + s[0]] = o;
      });
      attrs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error("Shader: " + gl.getShaderInfoLog(p["s" + gl.VERTEX_SHADER]) + gl.getShaderInfoLog(p["s" + gl.FRAGMENT_SHADER]) + gl.getProgramInfoLog(p));
      }
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[nm] = gl.getUniformLocation(p, nm); }
      return { p: p, u: u };
    }
    var P;
    try {
      P = {
        sky: program(SKY_VS, SKY_FS, ["aP"]), ground: program(GROUND_VS, groundFS(false), ["aP"]), decal: program(GROUND_VS, groundFS(true), ["aP"]),
        car: program(CAR_VS, CAR_FS, ["aPos", "aNA"]), ell: program(L_VS, L_FS, ["aPos", "aNor"]), prop: program(PROP_VS, PROP_FS, ["aPos", "aNor", "aCol"]),
        card: program(CARD_VS, CARD_FS, ["aP", "aI", "aJ"]), glow: program(GLOW_VS, GLOW_FS, ["aP"])
      };
    } catch (e) { if (root.console) console.error(e); done(null); return; }

    /* ---------- geometrie ---------- */
    function buf(data, target) { var b = gl.createBuffer(); gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
    function attr(i, n, type, norm, stride, off, div) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); if (div) gl.vertexAttribDivisor(i, div); }
    function vao(fn) { var a = gl.createVertexArray(); gl.bindVertexArray(a); fn(); gl.bindVertexArray(null); return a; }
    var quadBuf = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    var quad = vao(function () { gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); attr(0, 2, gl.FLOAT, false, 0, 0); });
    /* Model auta: rozdíly mezi sousedními vrcholy → polohy; indexy = jak dávno byl vrchol naposled nový (viz pack v tools/webcar.py). */
    function packed(d) {
      var n = d.n, p = bytes(d.p), q = bytes(d.q), ao = bytes(d.a), kind = bytes(d.c), ix = bytes(d.i), m = ix.length / 2;
      var out = new ArrayBuffer(n * 12), U = new Uint16Array(out), B = new Int8Array(out), I = new Uint16Array(m), i, k, acc;
      for (k = 0; k < 3; k++) for (i = acc = 0; i < n; i++) {
        var z = p[k * n + i] | p[(k + 3) * n + i] << 8; acc += z & 1 ? -(z + 1 >> 1) : z >> 1; U[i * 6 + k] = acc;
      }
      for (k = 0; k < 3; k++) for (i = acc = 0; i < n; i++) { acc = (acc + q[k * n + i]) << 24 >> 24; B[i * 12 + 8 + k] = acc; }
      for (i = acc = 0; i < n; i++) { acc = (acc + ao[i]) & 255; B[i * 12 + 11] = acc; U[i * 6 + 3] = kind[i]; }
      for (i = acc = 0; i < m; i++) { var v = acc - (ix[i] | ix[m + i] << 8); I[i] = v; if (v === acc) acc++; }
      return { a: vao(function () {
        buf(out); attr(0, 4, gl.UNSIGNED_SHORT, false, 12, 0); attr(1, 4, gl.BYTE, true, 12, 8);
        buf(I, gl.ELEMENT_ARRAY_BUFFER);
      }), lo: d.lo, step: d.step, count: d.count };
    }
    var CARS = {};
    Object.keys(root.HOME_CAR).forEach(function (k) { var c = root.HOME_CAR[k]; CARS[k] = { body: packed(c.body), wheel: packed(c.wheel), at: c.meta }; });
    function model(c) { return CARS[c.model] || CARS.hatch; }
    function plain(m, layout) {
      var stride = layout.reduce(function (s, k) { return s + k; }, 0) * 4;
      return { n: m.i.length, a: vao(function () {
        buf(new Float32Array(m.v)); var o = 0;
        layout.forEach(function (k, i) { attr(i, k, gl.FLOAT, false, stride, o); o += k * 4; });
        buf(new Uint16Array(m.i), gl.ELEMENT_ARRAY_BUFFER);
      }) };
    }
    var props = plain(buildProps(), [3, 3, 4]), ell = plain(buildL(), [3, 3]);
    function cards(list) { // [x, y, z, půlšířka, výška, natočení, druh, odstín]
      var d = new Float32Array(list.reduce(function (a, b) { return a.concat(b); }, []));
      return { n: list.length, a: vao(function () {
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); attr(0, 2, gl.FLOAT, false, 0, 0);
        buf(d); attr(1, 4, gl.FLOAT, false, 32, 0, 1); attr(2, 4, gl.FLOAT, false, 32, 16, 1);
      }) };
    }
    var W = root.HOME_WORLD, treeSets = buildTrees();
    var trees = treeSets.map(function (set, k) {
      var T = W.treeSide[k];
      return cards(set.map(function (t) { return [t[0], t[1], 0, T.w * t[2] / 2, T.h * t[2], 0, 0, t[3]]; }));
    });
    var treesTop = treeSets.map(function (set) { return cards(set.map(function (t) { return [t[0], t[1], 0, t[2] * .62, t[2], 0, 0, t[3]]; })); });
    var signVao = {};
    SIGNS.forEach(function (s) { signVao[s.code] = cards([[s.x, s.y, s.z - s.h / 2, s.w / 2, s.h, 0, 1, 0]]); });

    /* ---------- textury ---------- */
    function tex(src, o) {
      o = o || {};
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre);
      if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.w, src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    function noiseTex() { // čtyři nezávislé vrstvy opakovatelného šumu
      var N = 256, d = new Uint8Array(N * N * 4), r = rnd(77);
      for (var ch = 0; ch < 4; ch++) {
        var acc = new Float32Array(N * N), lo = 1e9, hi = -1e9, i;
        [[8, 1], [16, .6], [32, .45], [64, .4], [128, .4]].forEach(function (oc) {
          var n = oc[0], g = new Float32Array(n * n), s = N / n;
          for (i = 0; i < g.length; i++) g[i] = r();
          for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
            var fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
            u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
            var a = g[y0 * n + x0], b = g[y0 * n + (x0 + 1) % n], c = g[((y0 + 1) % n) * n + x0], e = g[((y0 + 1) % n) * n + (x0 + 1) % n];
            acc[y * N + x] += oc[1] * ((a + (b - a) * u) * (1 - v) + (c + (e - c) * u) * v);
          }
        });
        for (i = 0; i < acc.length; i++) { lo = Math.min(lo, acc[i]); hi = Math.max(hi, acc[i]); }
        for (i = 0; i < acc.length; i++) d[i * 4 + ch] = Math.round((acc[i] - lo) / (hi - lo) * 255);
      }
      return tex({ data: d, w: N, h: N }, { repeat: true });
    }
    function paper(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
    function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    /** Text roztažený do obdélníku, jak se maluje na vozovku. lines: [{t, f (podíl výšky)}] */
    function roadText(lines, pxw, pxh) {
      return paper(pxw, pxh, function (c, w, h) {
        c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; c.textAlign = "center";
        var y = 0;
        lines.forEach(function (l) {
          var hh = l.f * h; c.save();
          c.font = "400 200px 'Special Gothic Condensed One', 'Arial Narrow', sans-serif";
          var m = c.measureText(l.t), asc = m.actualBoundingBoxAscent, tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
          var ky = (hh * (l.pad == null ? .86 : l.pad)) / asc, kx = Math.min((l.w || 1) * w / tw, ky * .9);
          c.translate(w / 2, y + hh * .95); c.scale(kx, ky); c.fillText(l.t, 0, 0); c.restore();
          y += hh;
        });
      });
    }
    function townSign(end) {
      return paper(1024, 320, function (c, w, h) {
        rr(c, 4, 4, w - 8, h - 8, 34); c.fillStyle = "#fff"; c.fill();
        rr(c, 20, 20, w - 40, h - 40, 24); c.lineWidth = 11; c.strokeStyle = "#14171c"; c.stroke();
        c.fillStyle = "#14171c"; c.textAlign = "center"; c.textBaseline = "alphabetic";
        c.font = "700 178px 'Special Gothic', Arial, sans-serif"; c.fillText("Nanečisto", w / 2, 224, w - 150);
        if (end) { rr(c, 26, 26, w - 52, h - 52, 20); c.clip(); c.lineWidth = 25; c.strokeStyle = "#d3221c"; c.beginPath(); c.moveTo(20, h - 24); c.lineTo(w - 20, 24); c.stroke(); }
      });
    }
    function lSign() {
      return paper(512, 450, function (c, w, h) {
        c.fillStyle = "#0b4ea8"; c.fillRect(0, 0, w, h);
        c.strokeStyle = "#fff"; c.lineWidth = 15; rr(c, 30, 28, w - 60, h - 56, 34); c.stroke();
        c.fillStyle = "#fff"; c.fillRect(178, 92, 66, 266); c.fillRect(178, 296, 176, 62);
      });
    }
    function plate(text) {
      return paper(512, 112, function (c, w, h) {
        c.fillStyle = "#f3f4f2"; c.fillRect(0, 0, w, h); c.fillStyle = "#0b4ea8"; c.fillRect(0, 0, 44, h);
        c.strokeStyle = "#1a1c20"; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
        c.fillStyle = "#fff"; c.font = "700 26px 'Special Gothic', Arial, sans-serif"; c.textAlign = "center"; c.fillText("CZ", 23, 96);
        c.fillStyle = "#15171b"; c.font = "400 100px 'Special Gothic Condensed One', 'Arial Narrow', sans-serif"; c.fillText(text, 280, 93);
      });
    }
    function ballTex() {
      return paper(128, 128, function (c) {
        var g = c.createRadialGradient(46, 40, 6, 64, 64, 62);
        c.beginPath(); c.arc(64, 64, 61, 0, 7); c.clip();
        c.fillStyle = "#f4f2ea"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#d3221c";
        [0, 2.1, 4.2].forEach(function (a) { c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 70, a, a + 1.05); c.closePath(); c.fill(); });
        g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(.5, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      });
    }

    function loadImg(src) {
      return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { bad(new Error("obrázek scény")); }; im.src = src; });
    }
    function svgImg(svg) { return loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)); }
    function onPaper(im, w, h) { return paper(w, h, function (c) { c.drawImage(im, 0, 0, w, h); }); }

    var T = {};
    var fonts = document.fonts ? Promise.all(["400 100px 'Special Gothic Condensed One'", "700 100px 'Special Gothic'"].map(function (f) { return document.fonts.load(f, "Nanečisto 25").catch(function () {}); })) : Promise.resolve();
    var decalCache = {};
    Promise.all([fonts].concat(Object.keys(W.signs).map(function (k) { return svgImg(W.signs[k]); }), W.treeSide.map(function (t) { return loadImg(t.i); }), W.treeTop.map(loadImg))).then(function (r) {
      if (disposed || lost) return;
      var i = 1;
      T.noise = noiseTex();
      Object.keys(W.signs).forEach(function (k) { T[k] = tex(onPaper(r[i++], 512, 512), { pre: true }); });
      T.side = W.treeSide.map(function () { var im = r[i++]; return tex(onPaper(im, 256, 256), { pre: true }); });
      T.top = W.treeTop.map(function () { var im = r[i++]; return tex(onPaper(im, 256, 256), { pre: true }); });
      T.town = tex(townSign(false), { pre: true }); T.townEnd = tex(townSign(true), { pre: true });
      T.L = tex(lSign()); T.ball = tex(ballTex(), { pre: true });
      T.plates = {}; Object.keys(CARS).forEach(function (k) { T.plates[k] = tex(plate(PLATES[k] || PLATES.hatch), { pre: true }); });
      api.ready = true; done(api);
    }).catch(function (e) { if (root.console) console.error(e); done(null); });

    /* ---------- odrazová textura ---------- */
    var refl = { fb: gl.createFramebuffer(), t: gl.createTexture(), d: gl.createRenderbuffer(), w: 0, h: 0 };
    function sizeRefl(w, h) {
      if (w === refl.w && h === refl.h) return;
      refl.w = w; refl.h = h;
      gl.bindTexture(gl.TEXTURE_2D, refl.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, refl.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, refl.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, refl.t, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, refl.d);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    var quality = 1, cssW = 1, cssH = 1;
    function resize() {
      cssW = canvas.clientWidth || 1; cssH = canvas.clientHeight || 1;
      var k = Math.min(root.devicePixelRatio || 1, 2) * quality;
      k = Math.min(k, Math.sqrt(3.2e6 / (cssW * cssH))); // strop pro velké monitory
      var w = Math.max(2, Math.round(cssW * k)), h = Math.max(2, Math.round(cssH * k));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      sizeRefl(Math.max(2, Math.round(w * .5)), Math.max(2, Math.round(h * .5)));
    }

    /* ---------- kamera ----------
     * az = 0 za autem, 90 vpravo, ±180 zepředu; el = výška nad obzorem (90 = shora). w × h = kolik metrů kolem cíle se musí vejít.
     * sx, sy = posun cíle na obrazovce (−1 až 1), aby vedle něj zbylo místo na text. */
    var view = {};
    function setCamera(c) {
      var az = c.az * Math.PI / 180, el = c.el * Math.PI / 180, asp = canvas.width / canvas.height;
      var ty = Math.tan((c.fov || 34) * Math.PI / 360), tx = ty * asp;
      var dist = Math.max(c.w / 2 / tx, c.h / 2 / ty);
      var o = [Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)];
      var r = [Math.cos(az), Math.sin(az), 0], f = [-o[0], -o[1], -o[2]];
      var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      if (c.roll) { var cr = Math.cos(c.roll), sr = Math.sin(c.roll), r2 = r.map(function (v, i) { return v * cr + u[i] * sr; }); u = u.map(function (v, i) { return v * cr - r[i] * sr; }); r = r2; }
      var e = [c.t[0] + o[0] * dist, c.t[1] + o[1] * dist, Math.max(c.t[2] + o[2] * dist, .16)];
      var V = new Float32Array([r[0], u[0], o[0], 0, r[1], u[1], o[1], 0, r[2], u[2], o[2], 0,
        -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), -(o[0] * e[0] + o[1] * e[1] + o[2] * e[2]), 1]);
      var n = Math.max(.08, Math.min(1, dist * .05)), fa = 900;
      var Pm = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -c.sx, -c.sy, -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0]);
      view = { e: e, r: r, u: u, f: f, VP: mul(Pm, V), MVP: mul(Pm, mul(V, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]))), lens: [tx, ty, c.sx, c.sy], el: c.el };
    }

    /* ---------- kreslení ---------- */
    var S = null, mirror = false, carsU = new Float32Array(N_CARS * 4), fxU = new Float32Array(N_CARS * 4);
    function use(pr) {
      gl.useProgram(pr.p); var u = pr.u, e = view.e;
      if (u.uEye) gl.uniform3f(u.uEye, e[0], e[1], mirror ? -e[2] : e[2]);
      if (u.uNight) gl.uniform1f(u.uNight, S.night);
      if (u.uMirror) gl.uniform1f(u.uMirror, mirror ? 1 : 0);
      if (u.uTime) gl.uniform1f(u.uTime, S.time % 10);
      if (u.uCars) gl.uniform4fv(u.uCars, carsU);
      if (u.uCarFx) gl.uniform4fv(u.uCarFx, fxU);
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, mirror ? view.MVP : view.VP);
      return u;
    }
    function bind(unit, t, loc) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }

    function carMatrix(c) {
      var m = mul(move(c.x, c.y, 0), rotZ(-(c.h || 0)));
      if (c.pitch || c.roll) m = mul(m, mul(move(0, 0, .35), mul(mul(rotX(c.pitch || 0), rotY(c.roll || 0)), move(0, 0, -.35))));
      return m;
    }
    var FLIP = scl(1); FLIP[0] = -1; // levá polovina auta je zrcadlo pravé
    /** part 0 = všechno neprůhledné, 1 = sklo a kryty světel. */
    function drawCar(c, part) {
      var u = use(P.car), M = model(c), m = carMatrix(c), g = M.body, n = g.count, ax = M.at.axle;
      function piece(mat, flip, from, cnt) {
        if (!cnt) return;
        gl.uniformMatrix4fv(u.uM, false, mat); gl.uniform1f(u.uFlip, flip === mirror ? 1 : -1);
        gl.drawElements(gl.TRIANGLES, cnt, gl.UNSIGNED_SHORT, from * 2);
      }
      function mesh(g) { gl.uniform3fv(u.uLo, g.lo); gl.uniform1f(u.uStep, g.step); gl.bindVertexArray(g.a); }
      gl.uniform3fv(u.uPaint, c.paint); gl.uniform4f(u.uFx, c.lights || 0, c.brake || 0, c.reverse || 0, 0);
      mesh(g);
      var left = mul(m, FLIP);
      piece(m, false, part ? n[0] : 0, n[part]); piece(left, true, part ? n[0] : 0, n[part]);
      if (part) return;
      piece(m, false, n[0] + n[1], n[2]);
      mesh(M.wheel);
      var flat = mul(move(c.x, c.y, 0), rotZ(-(c.h || 0)));
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (k) {
        var w = mul(flat, move(k[0] * ax[0], k[1] * ax[1], ax[2]));
        if (k[1] > 0 && c.steer) w = mul(w, rotZ(-c.steer));
        if (k[0] < 0) w = mul(w, rotZ(Math.PI));
        piece(mul(w, rotX((k[0] < 0 ? 1 : -1) * (c.spin || 0))), false, 0, M.wheel.count[0]);
      });
    }
    function plateCard(c, front) {
      if (mirror) return;
      var u = use(P.card), m = carMatrix(c), at = model(c).at[front ? "plateF" : "plateR"], y = at[0] + (front ? .012 : -.012), z = at[1] - .054;
      var a = [m[4] * y + m[12] + m[8] * z, m[5] * y + m[13] + m[9] * z, m[6] * y + m[14] + m[10] * z], h = Math.atan2(m[1], m[0]) + (front ? Math.PI : 0);
      gl.vertexAttrib4f(1, a[0], a[1], a[2], .262); gl.vertexAttrib4f(2, .108, h, 1, 0);
      gl.uniform3fv(u.uCR, view.r); gl.uniform1f(u.uFlat, 0); gl.uniform1f(u.uSign, 1); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uGain, .10);
      bind(0, T.plates[c.model] || T.plates.hatch, u.uTex); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function drawL(c) {
      var L = S.L; if (!L || L.off) return;
      var m = L.m ? L.m : mul(carMatrix(c), move(0, -.12, model(c).at.roof[0] + LBOX[2] / 2));
      var u = use(P.ell); gl.uniformMatrix4fv(u.uM, false, m); gl.uniform3fv(u.uBox, LBOX); gl.uniform1f(u.uGlow, L.glow);
      bind(0, T.L, u.uTex); gl.bindVertexArray(ell.a); gl.drawElements(gl.TRIANGLES, ell.n, gl.UNSIGNED_SHORT, 0);
      S.Lm = m;
    }
    function drawProps() { use(P.prop); gl.bindVertexArray(props.a); gl.drawElements(gl.TRIANGLES, props.n, gl.UNSIGNED_SHORT, 0); }

    function drawCards() {
      var u = use(P.card), top = Math.max(0, Math.min(1, (view.el - 48) / 22));
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform3fv(u.uCR, view.r); gl.uniform1f(u.uSign, 0); gl.uniform1f(u.uGain, 0);
      [[trees, T.side, 1 - top, 0], [treesTop, T.top, mirror ? 0 : top, 1]].forEach(function (set) {
        if (set[2] < .02) return;
        gl.uniform1f(u.uFlat, set[3]); gl.uniform1f(u.uAlpha, set[2]);
        set[0].forEach(function (t, k) { if (!t.n) return; bind(0, set[1][k], u.uTex); gl.bindVertexArray(t.a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.n); });
      });
      gl.uniform1f(u.uFlat, 0); gl.uniform1f(u.uSign, 1); gl.uniform1f(u.uAlpha, 1);
      SIGNS.forEach(function (s) {
        if (Math.abs(s.y - view.e[1]) > 260) return;
        gl.uniform1f(u.uGain, (S.signGain && S.signGain[s.code]) || 0);
        bind(0, T[s.code], u.uTex); gl.bindVertexArray(signVao[s.code].a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      });
      if (S.ball) {
        gl.uniform1f(u.uSign, 0); gl.uniform1f(u.uGain, 0); gl.bindVertexArray(quad);
        gl.vertexAttrib4f(1, S.ball[0], S.ball[1], S.ball[2] || 0, .33); gl.vertexAttrib4f(2, .66, 0, 0, .5);
        bind(0, T.ball, u.uTex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
    }

    function glow(u, pos, size, col, k, core) {
      if (k < .004) return;
      gl.uniform3fv(u.uPos, pos); gl.uniform1f(u.uSizeM, size); gl.uniform3f(u.uCol, col[0] * k, col[1] * k, col[2] * k); gl.uniform1f(u.uCore, core == null ? 1 : core);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function drawGlows() {
      var u = use(P.glow), e = view.e, nf = .18 + .82 * S.night;
      gl.uniform3fv(u.uCR, view.r); gl.uniform3f(u.uCU, view.u[0], view.u[1], mirror ? -view.u[2] : view.u[2]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(quad);
      S.cars.forEach(function (c) {
        if (c.vis === 0) return;
        var H = model(c).at.head, R = model(c).at.tail, s = Math.sin(c.h || 0), k = Math.cos(c.h || 0), dx = e[0] - c.x, dy = e[1] - c.y, d = Math.hypot(dx, dy, e[2] - .7) || 1;
        var front = (dx * s + dy * k) / d;
        function at(x, y, z) { return [c.x + x * k + y * s, c.y - x * s + y * k, z]; }
        [-1, 1].forEach(function (g) {
          if (front > 0 && c.lights) { var a = Math.pow(front, 2.2); glow(u, at(g * H[0], H[1], H[2]), .35 + 1.0 * a, [1, .93, .80], c.lights * a * .62 * nf, 1.1); glow(u, at(g * H[0], H[1], H[2]), 3.4 * a, [.72, .82, 1], c.lights * a * .13 * S.night, 0); }
          if (front < 0) {
            var b = Math.pow(-front, 1.1), t = (c.lights || 0) * .20 * S.night + (c.brake || 0) * .75;
            glow(u, at(g * R[0], R[1], R[2]), .42 + .75 * (c.brake || 0), [1, .06, .035], t * b * nf, .35);
            if (c.reverse) glow(u, at(g * R[0] * .8, R[1] - .02, R[2] - .03), .45, [1, .95, .88], c.reverse * b * .7 * nf, .8);
          }
        });
      });
      if (S.Lm && S.L && !S.L.off) glow(u, [S.Lm[12], S.Lm[13], S.Lm[14]], .95 * (S.L.k || 1), [.16, .42, 1], S.L.glow * .30 * S.night, 0);
      // nejbližší lampy
      var y0 = Math.round((e[1] - LAMP_Y0) / LAMP_STEP) * LAMP_STEP + LAMP_Y0;
      if (view.el < 60) for (var i = -3; i <= 9; i++) {
        var y = y0 + i * LAMP_STEP * (view.f[1] >= 0 ? 1 : -1), far = 1 / (1 + Math.abs(y - e[1]) * .012);
        if (NO_LAMP.indexOf(y) < 0) glow(u, [LAMP_X, y, LAMP_H], 1.25, [1, .66, .34], .55 * S.night * far, .8);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    function objects() {
      S.Lm = null;
      S.cars.forEach(function (c, i) {
        if (c.vis === 0) return;
        drawCar(c, 0);
        plateCard(c, true); plateCard(c, false);
        if (i === 0) drawL(c);
      });
      drawProps(); drawCards();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      S.cars.forEach(function (c) { if (c.vis !== 0) drawCar(c, 1); });
      gl.disable(gl.BLEND);
    }

    /** Textura nápisu na vozovce; vytvoří se při prvním použití. */
    function decalTex(d) {
      if (!d.lines) return null;
      if (!decalCache[d.id]) {
        var pxw = 768, pxh = Math.min(2048, Math.round(pxw * d.h / d.w * .8));
        decalCache[d.id] = tex(roadText(d.lines, pxw, pxh));
      }
      return decalCache[d.id];
    }
    function groundUniforms(u) {
      bind(0, T.noise, u.uNoise); bind(1, refl.t, u.uRefl);
      gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uNoDash, S.noDash[0], S.noDash[1]); gl.uniform1f(u.uWet, S.wet);
    }

    function render(state) {
      if (!api.ready || lost) return;
      S = state; setCamera(S.cam);
      for (var i = 0; i < N_CARS; i++) {
        var c = S.cars[i], o = i * 4;
        if (c && c.vis !== 0) { carsU.set([c.x, c.y, Math.sin(c.h || 0), Math.cos(c.h || 0)], o); fxU.set([(c.lights || 0) * (.12 + .88 * S.night), c.brake || 0, c.reverse || 0, 1], o); }
        else fxU.set([0, 0, 0, 0], o);
      }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);

      // 1) zrcadlový průchod
      mirror = true;
      gl.bindFramebuffer(gl.FRAMEBUFFER, refl.fb); gl.viewport(0, 0, refl.w, refl.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      objects(); drawGlows();
      gl.bindTexture(gl.TEXTURE_2D, refl.t); gl.generateMipmap(gl.TEXTURE_2D);

      // 2) hlavní obraz
      mirror = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
      var u = use(P.ground); groundUniforms(u);
      gl.uniform4f(u.uRect, view.e[0], view.e[1], 700, 700); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (S.decals && S.decals.length) {
        u = use(P.decal); groundUniforms(u); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
        S.decals.forEach(function (d) {
          if (d.a < .01 || Math.abs(d.y - view.e[1]) > 220) return;
          var t = decalTex(d);
          gl.uniform4f(u.uRect, d.x, d.y, d.w / 2, d.h / 2); gl.uniform4f(u.uFill, d.c[0], d.c[1], d.c[2], d.retro == null ? 1 : d.retro);
          gl.uniform1f(u.uAlpha, d.a); gl.uniform1f(u.uReveal, d.reveal == null ? 2 : d.reveal); gl.uniform1f(u.uTexOn, t ? 1 : 0);
          bind(2, t || T.noise, u.uTex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      u = use(P.sky); gl.uniform3fv(u.uR, view.r); gl.uniform3fv(u.uU, view.u); gl.uniform3fv(u.uF, view.f); gl.uniform4fv(u.uLens, view.lens);
      gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      objects(); drawGlows();
      gl.bindVertexArray(null);
    }

    function project(p) {
      var m = view.VP; if (!m) return [0, 0, false];
      var x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      return [(x / w * .5 + .5) * cssW, (.5 - y / w * .5) * cssH, w > 0];
    }

    var api = {
      ready: false, resize: resize, render: render, project: project,
      setQuality: function (q) { quality = q; resize(); },
      isLost: function () { return lost; },
      dispose: function () {
        disposed = true; api.ready = false;
        var x = gl.getExtension("WEBGL_lose_context"); if (x && !lost) x.loseContext();
      }
    };
    resize();
  }

  root.HomeScene = { create: create, SIGNS: SIGNS, CROSS: CROSS };
})(window);
