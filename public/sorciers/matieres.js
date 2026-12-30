// 🏛️ EFFET 2 — Textures PBR fabriquées par le code : pierre, dallage, marbre, métal, tissu, bois, cristal magique.
// Chaque matière donne trois images calculées à partir d'un même relief : couleur, rugosité et normales. Rien à télécharger.
import * as THREE from '../golf/vendor/three.js';
import { borne, doux, hasard, melange } from '../duel/moteur/matieres.js';
// bruit de valeur qui se répète sans raccord
const TAB = (() => { const r = hasard(4242), t = new Float32Array(65536); for (let i = 0; i < t.length; i++) t[i] = r(); return t; })();
export const br = (x, y, p, g) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h), X = ((i % p) + p) % p, Yy = ((j % p) + p) % p, X1 = (X + 1) % p, Y1 = (Yy + 1) % p, q = (u, v) => TAB[(u * 157 + v * 3571 + g * 7919) & 65535]; return (q(X, Yy) * (1 - a) + q(X1, Yy) * a) * (1 - b) + (q(X, Y1) * (1 - a) + q(X1, Y1) * a) * b; };
export const fbm = (u, v, p, o, g = 0) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * br(u * p, v * p, p, g + i); t += a; a *= 0.5; p *= 2; } return s / t; };
// cellules (éclats de cristal, pavés irréguliers) : distance aux deux points les plus proches
export const cel = (u, v, p, g) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, id = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = (((i + a) % p) + p) % p, Yy = (((j + b) % p) + p) % p, k = (X * 131 + Yy * 719 + g * 97) & 32767, dx = i + a + 0.15 + 0.7 * TAB[k] - x, dy = j + b + 0.15 + 0.7 * TAB[k + 1] - y, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; id = TAB[k + 2]; } else if (d < d2) d2 = d; } return [d1, d2, id]; };

// f(u, v, o) remplit o : h relief 0…1, r g b couleur (linéaire 0…1), ru rugosité, m métal
export function fabriquer(n, relief, f) {
  const H = new Float32Array(n * n), C = new Uint8Array(n * n * 4), O = new Uint8Array(n * n * 4), N = new Uint8Array(n * n * 4), o = { h: 0, r: 0, g: 0, b: 0, ru: 0.5, m: 0 }, s = (v) => 255 * borne(v) ** (1 / 2.2);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { f(i / n, j / n, o); H[k] = o.h; const q = k * 4; C[q] = s(o.r); C[q + 1] = s(o.g); C[q + 2] = s(o.b); C[q + 3] = 255; O[q] = 255; O[q + 1] = 255 * borne(o.ru); O[q + 2] = 255 * borne(o.m); O[q + 3] = 255; }
  const e = relief * (n / 512) * 9; for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const x = (H[j * n + ((i + 1) % n)] - H[j * n + ((i + n - 1) % n)]) * e, y = (H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]) * e, l = 1 / Math.hypot(x, y, 1), q = k * 4; N[q] = 127.5 - x * l * 127; N[q + 1] = 127.5 - y * l * 127; N[q + 2] = 127.5 + l * 127; N[q + 3] = 255; }
  const t = (d, c) => { const x = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; if (c) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return x; };
  return { map: t(C, true), orm: t(O), normal: t(N) };
}
const RECETTES = {
  pierre: [1.5, (u, v, o) => { const a = fbm(u, v, 5, 6), b = fbm(u, v, 24, 3, 9), [d1, d2] = cel(u, v, 7, 3), fente = 1 - doux((d2 - d1) / 0.05), trou = doux((fbm(u, v, 40, 2, 20) - 0.66) / 0.1); o.h = a * 0.55 + b * 0.35 - fente * 0.16 * a - trou * 0.2; const c = 0.2 + a * 0.26 + b * 0.1 - fente * 0.06 - trou * 0.09, mousse = doux((fbm(u, v, 4, 4, 31) - 0.58) / 0.14) * 0.35; o.r = c * 1.02; o.g = c * (1 + mousse * 0.12); o.b = c * (1.1 - mousse * 0.4); o.ru = 0.72 + b * 0.25 - a * 0.08; }],
  dallage: [1.7, (u, v, o) => { const L = 6, y = v * L, r = Math.floor(y), dec = TAB[r * 13 + 5], x = (u + dec) * 4, c = Math.floor(x), fx = x - c, fy = y - r, bord = Math.min(fx * 1.5, (1 - fx) * 1.5, fy, 1 - fy) + (fbm(u, v, 32, 2, 4) - 0.5) * 0.05, joint = doux((bord - 0.012) / 0.05), id = TAB[(((c % 4) + 4) % 4) * 37 + r * 101], a = fbm(u, v, 8, 5, 2), b = fbm(u, v, 48, 2, 7); o.h = joint * (0.6 + id * 0.16) + a * 0.2 + b * 0.12; const k = (0.12 + a * 0.16 + id * 0.08 + b * 0.05) * (0.35 + 0.65 * joint); o.r = k; o.g = k * 1.0; o.b = k * 1.12; o.ru = 0.55 + (1 - joint) * 0.4 + b * 0.22 - a * 0.1; }],
  marbre: [0.18, (u, v, o) => { const w = fbm(u, v, 4, 5) * 1.6, a = fbm(u + w * 0.12, v - w * 0.1, 5, 6, 3), veine = (g, s, e) => 1 - doux(Math.abs(fbm(u + w * 0.1, v + w * 0.14, s, 5, g) - 0.5) / e), v1 = veine(12, 3, 0.022), v2 = veine(17, 7, 0.013) * 0.6, k = 0.03 + a * 0.05; o.r = k * 1.05 + v1 * 0.34 + v2 * 0.16; o.g = k * 0.95 + v1 * 0.24 + v2 * 0.13; o.b = k * 1.65 + v1 * 0.13 + v2 * 0.18; o.h = a * 0.3 - v1 * 0.25; o.ru = 0.13 + a * 0.13 + v1 * 0.14 + doux((fbm(u, v, 9, 5, 40) - 0.52) / 0.2) * 0.16; o.m = v1 * 0.5; }],
  metal: [0.8, (u, v, o) => { const [d1, , id] = cel(u, v, 14, 8), a = fbm(u, v, 6, 5, 1), ray = br(u * 256, v * 6, 256, 3), patine = doux((a - 0.52) / 0.18); o.h = (1 - d1) * 0.5 + id * 0.12 + ray * 0.05; const k = 0.78 - patine * 0.42 + ray * 0.08; o.r = o.g = o.b = k; o.ru = 0.22 + patine * 0.38 + ray * 0.12; o.m = 1; }],
  tissu: [1.1, (u, v, o) => { const n = 40, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5, dessus = (i + j) % 2, fil = dessus ? 1 - fy * fy * 3.4 : 1 - fx * fx * 3.4, tors = Math.sin((dessus ? x : y) * 25) * 0.08, a = fbm(u, v, 6, 4, 5), b = br(u * 200, v * 200, 200, 2); o.h = fil * 0.6 + tors + a * 0.35 + b * 0.16; const k = 0.5 + fil * 0.26 + a * 0.2 + b * 0.1; o.r = o.g = o.b = k; o.ru = 0.78 + b * 0.16 - fil * 0.06; }],
  bois: [1.0, (u, v, o) => { const w = fbm(u, v, 3, 4) * 0.5, f = Math.sin((u * 14 + w * 9) * 6.283), g = br(u * 90, v * 5, 90, 4), k = 0.18 + (f * 0.5 + 0.5) * 0.14 + g * 0.16; o.h = g * 0.6 + f * 0.2; o.r = k * 1.35; o.g = k * 0.82; o.b = k * 0.46; o.ru = 0.5 + g * 0.28; }],
  cristal: [2.2, (u, v, o) => { const [d1, d2, id] = cel(u, v, 6, 12), [e1, e2] = cel(u, v, 17, 5), ar = 1 - doux((d2 - d1) / 0.09), a = fbm(u, v, 10, 4, 6); o.h = id * 0.5 + (1 - d1) * 0.4 + ar * 0.2 + (e2 - e1) * 0.12; const k = 0.62 + id * 0.24 + ar * 0.2 + a * 0.1; o.r = k * 0.86; o.g = k * 0.96; o.b = k; o.ru = 0.06 + a * 0.18 + ar * 0.12; }],
};
let T = null, taille = 0;
export function textures(n = 512) { if (T && taille >= n) return T; oublier(); taille = n; T = Object.fromEntries(Object.entries(RECETTES).map(([k, [r, f]]) => [k, fabriquer(k === 'tissu' || k === 'bois' || k === 'metal' ? Math.min(256, n) : n, r, f)])); return T; }
export function oublier() { if (T) for (const t of Object.values(T)) for (const x of Object.values(t)) x.dispose(); T = null; taille = 0; }

// matière posée d'après la position dans le monde (selon la face la plus proche) : aucune image étirée, quels que soient la taille et l'angle de la pierre
export function minerale(nom, echelle, o = {}, relief = 1) {
  const t = textures()[nom], m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.tC = { value: t.map }; s.uniforms.tO = { value: t.orm }; s.uniforms.tN = { value: t.normal };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vMp, vMn;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 mm = modelMatrix;
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix;
      #endif
      vMp = (mm * vec4(position, 1.)).xyz; vMn = normalize(mat3(mm) * normal); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vMp, vMn; uniform sampler2D tC, tO, tN; vec2 uT; vec3 aT;
      void choisir(){ aT = abs(vMn); uT = (aT.y > aT.x && aT.y > aT.z ? vMp.xz : aT.x > aT.z ? vMp.zy : vMp.xy) * ${(1 / echelle).toFixed(4)}; }`)
      .replace('#include <map_fragment>', 'choisir(); diffuseColor.rgb *= texture2D(tC, uT).rgb * mix(.72, 1.18, texture2D(tC, uT * .17 + .3).g * 2.2);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(tO, uT).g;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness + texture2D(tO, uT).b * .6;')
      .replace('#include <normal_fragment_maps>', `{ vec3 q = texture2D(tN, uT).xyz * 2. - 1.; q.xy *= ${relief.toFixed(2)}; vec3 n0 = normalize(vMn), nw = aT.y > aT.x && aT.y > aT.z ? n0 + vec3(q.x, 0., q.y) : aT.x > aT.z ? n0 + vec3(0., q.y, q.x) : n0 + vec3(q.x, q.y, 0.); normal = normalize(mat3(viewMatrix) * nw) * (gl_FrontFacing ? 1. : -1.); }`);
  };
  m.customProgramCacheKey = () => `min-${nom}-${echelle}-${relief}`; return m;
}
export function habillee(nom, rep = 1, o = {}, relief = 1) { const t = textures()[nom], c = (x) => { if (rep === 1) return x; const y = x.clone(); y.repeat.set(rep, rep); y.needsUpdate = true; return y; }; return new THREE.MeshStandardMaterial({ map: c(t.map), normalMap: c(t.normal), roughnessMap: c(t.orm), metalnessMap: nom === 'metal' ? c(t.orm) : null, roughness: 1, normalScale: new THREE.Vector2(relief, relief), ...o }); }
export { borne, doux, hasard, melange };
