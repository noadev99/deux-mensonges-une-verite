// 🧱 EFFET 2 — Textures PBR fabriquées par le code : terre battue, gazon, résine, béton, métal, tissu, plastique des sièges, cordage.
// Chaque matière donne trois images issues du même relief : couleur, rugosité et normales. Pour retoucher une matière : sa ligne dans RECETTES.
import * as THREE from '../golf/vendor/three.js';
import { borne, doux } from '../duel/moteur/matieres.js';
import { br, cel, fabriquer, fbm } from '../sorciers/matieres.js';
export { borne, doux }; export { hasard, melange } from '../duel/moteur/matieres.js';
const mel = (a, b, k) => a + (b - a) * k;
const RECETTES = {
  // brique pilée : poudre fine, petits grains, traînées de balai
  terre: [0.9, (u, v, o) => { const a = fbm(u, v, 5, 6), g = fbm(u, v, 90, 2, 4), t = br(u * 160, v * 10, 160, 6), [d1, , id] = cel(u, v, 70, 9), gr = id > 0.62 ? doux((0.34 - d1) / 0.1) : 0; o.h = a * 0.3 + g * 0.3 + gr * 0.5 + t * 0.14; const k = 0.82 + (a - 0.5) * 0.36 + (g - 0.5) * 0.24 + gr * 0.16 - t * 0.1; o.r = 0.43 * k; o.g = (0.135 + gr * 0.03) * k; o.b = 0.062 * k; o.ru = 0.86 + g * 0.14; }],
  // brins courts, couchés dans un sens
  gazon: [2.0, (u, v, o) => { const w = (fbm(u, v, 8, 3, 2) - 0.5) * 0.06, b1 = br((u + w) * 150, v * 36, 150, 3), b2 = br((u - w) * 190 + 7, v * 48, 190, 8), a = fbm(u, v, 6, 5), h = Math.max(b1, b2 * 0.9), s = doux((fbm(u, v, 20, 3, 12) - 0.62) / 0.12); o.h = h * 0.9 + a * 0.2; const k = 0.45 + h * 0.75 + (a - 0.5) * 0.3; o.r = mel(0.095, 0.2, s * 0.45) * k; o.g = mel(0.215, 0.24, s * 0.45) * k; o.b = mel(0.035, 0.07, s * 0.4) * k; o.ru = 0.7 + (1 - h) * 0.28; }],
  // résine acrylique : grain serré, à teinter
  dur: [0.55, (u, v, o) => { const g = fbm(u, v, 110, 2, 3), a = fbm(u, v, 5, 5), [d1] = cel(u, v, 90, 5); o.h = (1 - d1) * 0.6 + g * 0.4; const k = 0.8 + (a - 0.5) * 0.07 + (g - 0.5) * 0.2; o.r = o.g = o.b = k; o.ru = 0.6 + g * 0.24; }],
  beton: [0.9, (u, v, o) => { const a = fbm(u, v, 5, 6), g = fbm(u, v, 60, 2, 9), tr = doux((fbm(u, v, 34, 2, 20) - 0.7) / 0.08), c = doux((fbm(u * 1, v, 4, 5, 33) - 0.55) / 0.2) * 0.2; o.h = a * 0.4 + g * 0.3 - tr * 0.4; const k = 0.5 + a * 0.16 + (g - 0.5) * 0.12 - tr * 0.14 - c * 0.5; o.r = k; o.g = k * 0.985; o.b = k * 0.95; o.ru = 0.8 + g * 0.18; }],
  metal: [0.4, (u, v, o) => { const r = br(u * 4, v * 256, 256, 3), a = fbm(u, v, 5, 5, 2), sale = doux((a - 0.56) / 0.2); o.h = 0.5 + r * 0.08; const k = 0.74 + r * 0.08 - sale * 0.14; o.r = k; o.g = k; o.b = k * 1.02; o.ru = 0.24 + r * 0.14 + sale * 0.24; o.m = 1; }],
  tissu: [0.8, (u, v, o) => { const n = 56, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5, d = (i + j) % 2, f = d ? 1 - fy * fy * 3.2 : 1 - fx * fx * 3.2, a = fbm(u, v, 5, 4, 5); o.h = f * 0.45 + a * 0.5; const k = 0.76 + f * 0.12 + a * 0.12; o.r = o.g = o.b = k; o.ru = 0.8 + f * 0.1; }],
  plastique: [0.5, (u, v, o) => { const a = fbm(u, v, 5, 5), g = fbm(u, v, 80, 2, 3), r = br(u * 200, v * 9, 200, 5); o.h = g * 0.4 + r * 0.1; const k = 0.78 + (a - 0.5) * 0.2 - doux((a - 0.6) / 0.14) * 0.1; o.r = o.g = o.b = k; o.ru = 0.36 + g * 0.2 + r * 0.12; }],
  bois: [0.8, (u, v, o) => { const w = fbm(u, v, 3, 4) * 0.5, f = Math.sin((u * 12 + w * 8) * 6.283), g = br(u * 110, v * 5, 110, 4); o.h = g * 0.7 + f * 0.15; const k = 0.62 + f * 0.07 + (g - 0.5) * 0.36; o.r = k * 0.72; o.g = k * 0.46; o.b = k * 0.26; o.ru = 0.55 + g * 0.3; }],
  feuille: [1.6, (u, v, o) => { const [d1, d2, id] = cel(u, v, 26, 4), a = fbm(u, v, 6, 4); o.h = (1 - d1) * 0.7 + id * 0.4; const k = (0.4 + id * 0.7) * (0.55 + 0.45 * doux((d2 - d1) / 0.2)) * (0.7 + a * 0.5); o.r = 0.11 * k; o.g = 0.2 * k; o.b = 0.05 * k; o.ru = 0.7 + id * 0.2; }],
};
const PETIT = { metal: 1, tissu: 1, plastique: 1, bois: 1, feuille: 1, beton: 1 }; let T = {}, taille = 0;
export function texture(nom, n = taille || 512) { if (n !== taille) { oublier(); taille = n; } const [r, f] = RECETTES[nom]; return (T[nom] = T[nom] || fabriquer(PETIT[nom] ? Math.min(256, n) : n, r, f)); }
export function oublier() { for (const t of Object.values(T)) for (const x of Object.values(t)) x.dispose(); T = {}; taille = 0; }

// Matière posée d'après la position dans le monde (selon la face) : aucune image étirée, instances comprises.
export function solide(nom, echelle, o = {}, relief = 1) {
  const t = texture(nom), m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: nom === 'metal' ? 1 : 0, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tC: { value: t.map }, tO: { value: t.orm }, tN: { value: t.normal } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vMp, vMn;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 mm = modelMatrix;
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix;
      #endif
      vMp = (mm * vec4(position, 1.)).xyz; vMn = normalize(mat3(mm) * normal); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vMp, vMn; uniform sampler2D tC, tO, tN; vec2 uT; vec3 aT;`)
      .replace('#include <map_fragment>', `aT = abs(vMn); uT = (aT.y > aT.x && aT.y > aT.z ? vMp.xz : aT.x > aT.z ? vMp.zy : vMp.xy) * ${(1 / echelle).toFixed(4)}; diffuseColor.rgb *= texture2D(tC, uT).rgb * mix(.86, 1.14, texture2D(tC, uT * .13 + .3).g);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(tO, uT).g;')
      .replace('#include <normal_fragment_maps>', `{ vec3 q = texture2D(tN, uT).xyz * 2. - 1.; q.xy *= ${relief.toFixed(2)}; vec3 n0 = normalize(vMn), nw = aT.y > aT.x && aT.y > aT.z ? n0 + vec3(q.x, 0., q.y) : aT.x > aT.z ? n0 + vec3(0., q.y, q.x) : n0 + vec3(q.x, q.y, 0.); normal = normalize(mat3(viewMatrix) * nw) * (gl_FrontFacing ? 1. : -1.); }`);
  };
  m.customProgramCacheKey = () => `te-${nom}-${echelle}-${relief}`; return m;
}

// ═══ Le court ═══ un seul plan : surface, zones, lignes calculées au millimètre, usure, reflet du sol humide
const TEINTES = { terre: { in: [1, 1, 1], ex: [0.94, 0.9, 0.88], ligne: [0.86, 0.82, 0.76] }, gazon: { in: [1, 1, 1], ex: [0.86, 0.92, 0.84], ligne: [0.9, 0.91, 0.86] }, dur: { in: [0.026, 0.078, 0.21], ex: [0.05, 0.13, 0.085], ligne: [0.88, 0.88, 0.88] }, nuit: { in: [0.026, 0.085, 0.235], ex: [0.035, 0.045, 0.085], ligne: [0.9, 0.92, 0.96] } };
export function sol(surface, reflet, humide, dirSoleil) {
  const nom = surface === 'nuit' ? 'dur' : surface, t = texture(nom), C = TEINTES[surface], v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`, terre = surface === 'terre', gazon = surface === 'gazon', m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), U = { tC: { value: t.map }, tO: { value: t.orm }, tN: { value: t.normal }, tR: reflet.tex, mR: reflet.matrice, mouille: { value: humide }, usure: { value: 0 }, soleil: { value: dirSoleil } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vMp; varying vec4 vR; uniform mat4 mR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vMp = (modelMatrix * vec4(position, 1.)).xyz; vR = mR * vec4(vMp, 1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMp; varying vec4 vR; uniform sampler2D tC, tO, tN, tR; uniform float mouille, usure; uniform vec3 soleil; float kL, kU, kP; vec3 qN;
      float ha(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float no(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ha(i), ha(i+vec2(1,0)), f.x), mix(ha(i+vec2(0,1)), ha(i+vec2(1,1)), f.x), f.y); } float fb(vec2 p){ return no(p) * .5 + no(p * 2.1 + 5.) * .3 + no(p * 4.3 + 9.) * .2; }
      float trait(float d, float w, float a){ return (1. - smoothstep(w - a, w + a, abs(d))) * min(1., w / max(a, 1e-4) + .15); }
      float lignes(vec2 p, vec2 aa){ vec2 q = abs(p); float l = 0.; float ax = aa.x, az = aa.y;
        if (q.y < 11.885) l = max(l, max(trait(q.x - 4.09, .025, ax), trait(q.x - 5.46, .025, ax))); if (q.x < 5.485) l = max(l, trait(q.y - 11.835, .05, az));
        if (q.x < 4.115) l = max(l, trait(q.y - 6.375, .025, az)); if (q.y < 6.4) l = max(l, trait(q.x, .025, ax)); if (q.y > 11.68 && q.y < 11.885) l = max(l, trait(q.x, .025, ax)); return l; }`)
      .replace('#include <map_fragment>', `{ vec2 p = vMp.xz, aa = max(fwidth(p) * .7, vec2(.002)); float loin = smoothstep(9., 34., length(vMp - cameraPosition));
        vec2 u1 = p * ${terre ? '.5' : gazon ? '.62' : '.7'}, u2 = p.yx * .171 + .37; vec3 c = texture2D(tC, u1).rgb; c = mix(c, texture2D(tC, u2).rgb, .3 + loin * .3); qN = texture2D(tN, u1).xyz * 2. - 1.; qN.xy *= ${terre ? '.8' : gazon ? '1.' : '.55'} * (1. - loin * .8);
        vec2 q = abs(p); float ins = 1. - smoothstep(0., .02 + aa.x, max(q.x - ${terre || gazon ? '9.' : '6.6'}, q.y - ${terre || gazon ? '17.' : '15.2'})), g = fb(p * .5), fond = exp(-pow((q.y - 12.3) / 1.5, 2.)) * exp(-pow(q.x / 3.4, 2.)), milieu = exp(-pow((q.y - 6.6) / 1.1, 2.)) * exp(-pow(q.x / 2.6, 2.)); c *= mix(${v3(C.ex)}, ${v3(C.in)}, ins); kP = smoothstep(.52, .78, fb(p * .23 + 3.));
        ${gazon ? `float b = sin(p.y * 3.14159 / 1.9) , bl = smoothstep(-.12 - aa.y, .12 + aa.y, b); c *= mix(.82, 1.16, bl) * vec3(1., 1., .96); kU = clamp((fond * 1.15 + milieu * .3) * (.45 + usure * .5) * (.55 + g * .9), 0., 1.) * smoothstep(.25, .6, fb(p * 2.6) + fond * .35); c = mix(c, vec3(.36, .27, .14) * (.75 + .5 * no(p * 21.)), kU * .8);`
      : terre ? `float r = length(p - vec2(0., sign(p.y) * 40.)), arc = no(vec2(r * 26., atan(p.x, p.y) * 7.)); c *= .93 + .13 * arc; kU = clamp(fond * (.5 + usure * .5), 0., 1.); float tr = 0.; for (int i = 0; i < 9; i++) { float f = float(i); vec2 o = vec2((ha(vec2(f, 1.)) - .5) * 9., (11.6 + ha(vec2(f, 2.)) * 2.2) * (p.y < 0. ? -1. : 1.)), d = p - o; float a = (ha(vec2(f, 3.)) - .5) * 1.4; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; tr = max(tr, (1. - smoothstep(.0, .1, abs(d.y) - .02 * no(d * 9.))) * smoothstep(.9, .2, abs(d.x))); } c = mix(c, c * vec3(.7, .62, .6), tr * .5); c = mix(c, c * vec3(.86, .8, .78), kU * g); c = mix(c, vec3(.5, .2, .105), .1 * loin);`
      : `kU = clamp(fond * .5 + milieu * .2, 0., 1.) * (.5 + usure * .5); c = mix(c, c * 1.12 + .004, kU * smoothstep(.35, .75, fb(p * 1.7)));`}
        if (soleil.z * p.y < 0. && abs(soleil.z) > .02) { float k = -p.y / soleil.z, hy = soleil.y * k, hx = p.x + soleil.x * k, hf = .914 + .156 * clamp(abs(hx) / 5.029, 0., 1.); if (abs(hx) < 6.4) c *= 1. - .3 * smoothstep(hf + .03, hf, hy) - .4 * smoothstep(hf + .03, hf, hy) * smoothstep(hf - .09, hf - .05, hy); }
        kL = lignes(p, aa) * ${terre ? '(1. - .5 * smoothstep(.45, .8, fb(p * 3.1)) - kU * .25)' : gazon ? '(1. - kU * .75) * (.8 + .2 * no(p * 60.))' : '1.'}; c = mix(c, ${v3(C.ligne)} * (.9 + .1 * no(p * 40.)), kL * .96); diffuseColor.rgb *= c; }`)
      .replace('#include <roughnessmap_fragment>', `float hum = mouille * (.45 + .75 * kP) * (1. - kL * .3), roughnessFactor = mix(texture2D(tO, vMp.xz * .6).g, .28, clamp(hum * 1.3, 0., .8)); diffuseColor.rgb *= 1. - hum * .22;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * normalize(vec3(qN.x, 1.6 + mouille * 3., qN.y)));')
      // EFFET 3 — le court légèrement humide renvoie le stade, les joueurs et les projecteurs
      .replace('#include <opaque_fragment>', `{ vec3 v = normalize(cameraPosition - vMp); float fr = .04 + .96 * pow(1. - max(v.y, 0.), 4.); vec2 uv = vR.xy / vR.w + qN.xy * .012; vec3 r = (texture2D(tR, uv).rgb * 2. + texture2D(tR, uv + vec2(.0025, .006)).rgb + texture2D(tR, uv + vec2(-.0025, -.006)).rgb + texture2D(tR, uv + vec2(0., .013)).rgb) / 5.; outgoingLight += min(r, vec3(3.)) * hum * (fr * 1.1 + .03); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `te-sol-${surface}`; m.userData.U = U; return m;
}
