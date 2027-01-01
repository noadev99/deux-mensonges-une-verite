// 🧱 EFFET 2 — Textures PBR fabriquées par le code : gravier, terre, crépi, pierre de taille, bois, écorce de platane, tuile, tissu, acier des boules.
// Chaque matière donne trois images issues du même relief : couleur, rugosité et normales. Pour retoucher une matière : sa ligne dans RECETTES.
import * as THREE from '../golf/vendor/three.js';
import { borne, doux } from '../duel/moteur/matieres.js';
import { br, cel, fabriquer, fbm } from '../sorciers/matieres.js';
export { borne, br, cel, doux, fbm }; export { hasard, melange } from '../duel/moteur/matieres.js';
const mel = (a, b, k) => a + (b - a) * k;
const RECETTES = {
  // terre compactée claire, semée de petits cailloux de trois tailles
  gravier: [1.5, (u, v, o) => { const a = fbm(u, v, 4, 5), f = fbm(u, v, 60, 2, 8); let h = a * 0.25 + f * 0.12, k = 0.42 + a * 0.13 + (f - 0.5) * 0.12, r = 1.06, b = 0.72; for (const [n, g, s] of [[26, 3, 0.36], [48, 11, 0.4], [90, 17, 0.42]]) { const [d1, , id] = cel(u, v, n, g), t = s * (0.35 + id * 0.75), c = doux((t - d1) / 0.13); if (id > 0.28 && c > 0) { h = mel(h, 0.32 + (26 / n) * 0.6 * Math.sqrt(Math.max(0, 1 - (d1 / t) ** 2)), c); const q = 0.32 + id * 0.42; k = mel(k, q, c * 0.85); r = mel(r, 1 + (id - 0.5) * 0.14, c); b = mel(b, 0.8 + (id * 7 % 1) * 0.16, c); } else if (d1 < t + 0.16) k *= 0.88; } o.h = h; o.r = k * r; o.g = k * 0.9; o.b = k * b; o.ru = 0.82 + f * 0.16; }],
  terre: [1.1, (u, v, o) => { const a = fbm(u, v, 5, 6), f = fbm(u, v, 70, 2, 4), [d1, d2] = cel(u, v, 9, 5), fente = (1 - doux((d2 - d1) / 0.035)) * doux((a - 0.5) / 0.1); o.h = a * 0.5 + f * 0.3 - fente * 0.2; const k = 0.33 + a * 0.2 + (f - 0.5) * 0.14 - fente * 0.1; o.r = k * 1.1; o.g = k * 0.88; o.b = k * 0.63; o.ru = 0.9 + f * 0.1; }],
  crepi: [0.85, (u, v, o) => { const a = fbm(u, v, 4, 6), g = fbm(u, v, 46, 3, 6), t = fbm(u, v, 3, 4, 22), ecaille = doux((t - 0.66) / 0.03); o.h = g * 0.62 + a * 0.25 - ecaille * 0.3; const coul = 1 - doux((fbm(u, v * 0.25, 9, 3, 30) - 0.45) / 0.3) * 0.16, k = (0.66 + a * 0.26 + (g - 0.5) * 0.16) * coul; o.r = mel(k, 0.52, ecaille); o.g = mel(k * 0.985, 0.47, ecaille); o.b = mel(k * 0.95, 0.4, ecaille); o.ru = 0.86 + g * 0.13; }],
  // moellons irréguliers et joints de chaux
  pierre: [1.7, (u, v, o) => { const L = 7, y = v * L + (fbm(u, v, 4, 2, 3) - 0.5) * 0.5, r = Math.floor(y), id0 = br(((r % L) + L) % L, 3, L, 9), n = 4 + Math.round(id0 * 2), x = u * n + id0 * 5, c = Math.floor(x), fx = x - c, fy = y - r, id = br((((c % n) + n) % n) + r * 3.7, r, 97, 12), bord = Math.min(fx / 1.1, (1 - fx) / 1.1, fy * 0.8, (1 - fy) * 0.8) + (fbm(u, v, 26, 2, 5) - 0.5) * 0.09, j = doux((bord - 0.03) / 0.07), a = fbm(u, v, 9, 5, 2), g = fbm(u, v, 52, 2, 7); o.h = j * (0.55 + id * 0.25) + a * 0.25 + g * 0.12; const k = mel(0.62 + g * 0.1, 0.4 + id * 0.24 + a * 0.18 + (g - 0.5) * 0.12, j); o.r = k * 1.04; o.g = k * (0.93 - id * 0.03); o.b = k * mel(0.8, 0.7 + id * 0.12, j); o.ru = 0.78 + g * 0.2; }],
  // pierre calcaire lisse (fontaine, encadrements, bordures)
  calcaire: [1.0, (u, v, o) => { const a = fbm(u, v, 5, 6), g = fbm(u, v, 40, 3, 9), trou = doux((fbm(u, v, 30, 2, 20) - 0.68) / 0.08); o.h = a * 0.5 + g * 0.3 - trou * 0.35; const noir = doux((fbm(u, v, 4, 5, 33) - 0.55) / 0.2) * 0.22, k = 0.62 + a * 0.2 + (g - 0.5) * 0.1 - trou * 0.2 - noir; o.r = k * 1.02; o.g = k * 0.95; o.b = k * 0.82; o.ru = 0.68 + g * 0.25; }],
  bois: [0.9, (u, v, o) => { const w = fbm(u, v, 3, 4) * 0.5, f = Math.sin((u * 12 + w * 8) * 6.283), g = br(u * 110, v * 5, 110, 4); o.h = g * 0.7 + f * 0.15; const k = 0.62 + f * 0.07 + (g - 0.5) * 0.36; o.r = o.g = o.b = k; o.ru = 0.55 + g * 0.3; }],
  // le platane : plaques qui se détachent, vert-gris, crème et ocre
  ecorce: [1.1, (u, v, o) => { const w = fbm(u, v, 4, 3) * 0.12, [d1, d2, id] = cel(u + w, v + w * 0.6, 6, 4), [e1, e2, ie] = cel(u - w, v, 13, 9), g = fbm(u, v, 50, 2, 6), bord = doux((d2 - d1) / 0.06) * doux((e2 - e1) / 0.05); void e1; const p = id * 0.62 + ie * 0.38; o.h = p * 0.6 + g * 0.2 + bord * 0.08; const C = p < 0.36 ? [0.36, 0.33, 0.24] : p < 0.54 ? [0.5, 0.47, 0.34] : p < 0.74 ? [0.66, 0.61, 0.46] : [0.4, 0.4, 0.29], k = (0.82 + (g - 0.5) * 0.35) * (0.72 + 0.28 * bord); o.r = C[0] * k; o.g = C[1] * k; o.b = C[2] * k; o.ru = 0.78 + g * 0.2; }],
  tuile: [0.8, (u, v, o) => { const a = fbm(u, v, 6, 5), g = fbm(u, v, 44, 2, 3), l = doux((fbm(u, v, 9, 3, 18) - 0.6) / 0.1); o.h = a * 0.4 + g * 0.3 + l * 0.2; const k = 0.62 + a * 0.3 + (g - 0.5) * 0.2; o.r = mel(k, 0.55, l * 0.6); o.g = mel(k * 0.98, 0.54, l * 0.6); o.b = mel(k * 0.95, 0.42, l * 0.6); o.ru = 0.85 + g * 0.14; }],
  tissu: [0.9, (u, v, o) => { const n = 48, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5, d = (i + j) % 2, fil = d ? 1 - fy * fy * 3.2 : 1 - fx * fx * 3.2, a = fbm(u, v, 5, 4, 5), b = br(u * 200, v * 200, 200, 2); o.h = fil * 0.45 + a * 0.6 + b * 0.12; const k = 0.74 + fil * 0.12 + a * 0.12 + (b - 0.5) * 0.08; o.r = o.g = o.b = k; o.ru = 0.82 + b * 0.14; }],
  // acier : fines rayures, petits coups, voile de poussière
  acier: [0.5, (u, v, o) => { const a = fbm(u, v, 6, 5, 1), r1 = br(u * 256, v * 7, 256, 3), r2 = br(u * 9 + v * 9, v * 256, 256, 5), [d1, , id] = cel(u, v, 22, 8), coup = id > 0.62 ? doux((0.3 - d1) / 0.12) : 0, sale = doux((fbm(u, v, 5, 5, 14) - 0.5) / 0.22); o.h = 0.5 - coup * 0.5 + (r1 + r2) * 0.05; const k = 0.8 - sale * 0.12 - coup * 0.08; o.r = k; o.g = k * 0.985; o.b = k * 0.96; o.ru = 0.2 + sale * 0.24 + (r1 * r2) * 0.22 + coup * 0.1 + a * 0.05; o.m = 1 - sale * 0.12; }],
};
let T = null, taille = 0;
// chaque matière est fabriquée la première fois qu'on la demande : un personnage n'attend pas le gravier ni les tuiles
const PETIT = { tissu: 1, bois: 1, acier: 1, tuile: 1 };
export function textures(n = 512) { if (T && taille >= n) return T; oublier(); taille = n; const faites = {}; T = {}; for (const [k, [r, f]] of Object.entries(RECETTES)) Object.defineProperty(T, k, { enumerable: true, get: () => faites[k] || (faites[k] = fabriquer(PETIT[k] ? Math.min(256, n) : k === 'gravier' ? n * 2 : n, r, f)) }); Object.defineProperty(T, 'faites', { value: faites }); return T; }
export function oublier() { if (T) for (const t of Object.values(T.faites)) for (const x of Object.values(t)) x.dispose(); T = null; taille = 0; }

// Matière posée d'après la position dans le monde (selon la face) : aucune image étirée. deuxieme : mélange avec une autre matière par taches (terre et gravier).
export function minerale(nom, echelle, o = {}, { relief = 1, deuxieme = null, local = false, plus = '', debut = '', unif = {} } = {}) {
  const t = textures()[nom], t2 = deuxieme && textures()[deuxieme], m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tC: { value: t.map }, tO: { value: t.orm }, tN: { value: t.normal } }, t2 ? { tC2: { value: t2.map }, tN2: { value: t2.normal } } : {}, unif);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vMp, vMn, vQ, vQn;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 mm = modelMatrix;
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix;
      #endif
      vMp = (mm * vec4(position, 1.)).xyz; vMn = normalize(mat3(mm) * normal); vQ = ${local ? 'position * vec3(length(mm[0].xyz), length(mm[1].xyz), length(mm[2].xyz)) + mm[3].xyz * 1.7' : 'vMp'}; vQn = ${local ? 'normal' : 'vMn'}; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vMp, vMn, vQ, vQn; uniform sampler2D tC, tO, tN; vec2 uT; vec3 aT; float kM; ${t2 ? 'uniform sampler2D tC2, tN2;' : ''} ${debut}
      void choisir(){ aT = abs(vQn); uT = (aT.y > aT.x && aT.y > aT.z ? vQ.xz : aT.x > aT.z ? vQ.zy : vQ.xy) * ${(1 / echelle).toFixed(4)}; kM = 0.; }`)
      .replace('#include <map_fragment>', `choisir(); { vec3 c1 = mix(texture2D(tC, uT).rgb, texture2D(tC, uT.yx * .43 + .37).rgb, .3); ${t2 ? 'vec3 c2 = texture2D(tC2, uT * .8).rgb; kM = smoothstep(.42, .6, texture2D(tC2, uT * .09 + .2).g * 1.9); c1 = mix(c1, c2, kM * .75);' : ''} diffuseColor.rgb *= c1 * mix(.8, 1.16, texture2D(tC, uT * .13 + .3).g * 1.5); ${plus} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(tO, uT).g;')
      .replace('#include <normal_fragment_maps>', `{ vec3 q = texture2D(tN, uT).xyz * 2. - 1.; ${t2 ? 'q = mix(q, texture2D(tN2, uT * .8).xyz * 2. - 1., kM * .75);' : ''} q.xy *= ${relief.toFixed(2)}; vec3 n0 = normalize(vMn); ${local ? 'vec3 t0 = normalize(abs(n0.y) > .9 ? vec3(1., 0., 0.) : cross(vec3(0., 1., 0.), n0)), b0 = cross(n0, t0), nw = n0 + t0 * q.x + b0 * q.y;' : 'vec3 nw = aT.y > aT.x && aT.y > aT.z ? n0 + vec3(q.x, 0., q.y) : aT.x > aT.z ? n0 + vec3(0., q.y, q.x) : n0 + vec3(q.x, q.y, 0.);'} normal = normalize(mat3(viewMatrix) * nw) * (gl_FrontFacing ? 1. : -1.); }`);
  };
  m.customProgramCacheKey = () => `pe-${nom}-${echelle}-${relief}-${deuxieme}-${local}-${plus.length}-${debut.length}`; return m;
}
export function habillee(nom, rep = 1, o = {}, relief = 1) { const t = textures()[nom], c = (x) => { if (rep === 1) return x; const y = x.clone(); y.repeat.set(rep, rep); y.needsUpdate = true; return y; }; return new THREE.MeshStandardMaterial({ map: c(t.map), normalMap: c(t.normal), roughnessMap: c(t.orm), metalnessMap: nom === 'acier' ? c(t.orm) : null, metalness: nom === 'acier' ? 1 : 0, roughness: 1, normalScale: new THREE.Vector2(relief, relief), ...o }); }
