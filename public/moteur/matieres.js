// 🧱 Matières communes : relief, brillance et usure générés par le code, ajoutés à n'importe quel matériau « standard » de Three.js.
// Une seule image par matière (relief en rouge et vert, brillance en bleu, usure en transparence), partagée par tous les objets.
// Elle est posée selon la position dans l'objet, donc aucun dépliage n'est nécessaire et l'échelle est toujours juste.
import * as THREE from '../golf/vendor/three.js';

// bruit qui se répète sans couture
function reseau(n, g) { const v = new Float32Array(n * n); let s = g * 7919 + 13; for (let i = 0; i < v.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; v[i] = s / 4294967296; } return v; }
function bruit(l, fx, fy, g, oct = 4, gain = 0.5) {
  const r = new Float32Array(l * l); let a = 1, tot = 0;
  for (let o = 0; o < oct; o++, fx *= 2, fy *= 2, a *= gain) { const n = Math.max(fx, fy), R = reseau(n, g + o * 31); tot += a; for (let y = 0; y < l; y++) { const v = (y / l) * fy, j = Math.floor(v), q = v - j, w = q * q * (3 - 2 * q), j0 = (j % fy) * n, j1 = ((j + 1) % fy) * n; for (let x = 0; x < l; x++) { const u = (x / l) * fx, i = Math.floor(u), p = u - i, k = p * p * (3 - 2 * p), i0 = i % fx, i1 = (i + 1) % fx, h = R[j0 + i0] + (R[j0 + i1] - R[j0 + i0]) * k, b = R[j1 + i0] + (R[j1 + i1] - R[j1 + i0]) * k; r[y * l + x] += (h + (b - h) * w) * a; } } }
  for (let i = 0; i < r.length; i++) r[i] /= tot; return r;
}
const cran = (v, a, b) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
// cailloux, cellules : distance au point le plus proche
function cellules(l, n, g) { const X = reseau(n, g), Y = reseau(n, g + 5), r = new Float32Array(l * l); for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) { const u = (x / l) * n, v = (y / l) * n, i = Math.floor(u), j = Math.floor(v); let m = 9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = ((j + b + n) % n) * n + ((i + a + n) % n), dx = i + a + X[k] - u, dy = j + b + Y[k] - v, d = dx * dx + dy * dy; if (d < m) m = d; } r[y * l + x] = Math.sqrt(m); } return r; }
// chaque recette rend [hauteur, brillance 0…1 (0,5 = neutre), teinte 0…1 (0,5 = neutre)] ; m : taille du motif en mètres ; relief, rugo, usure : forces
const RECETTES = {
  plastique: { m: 0.5, relief: 0.35, rugo: 0.25, usure: 0.05, f: (l) => { const a = bruit(l, 48, 48, 3, 2), b = bruit(l, 4, 4, 8, 4); return (i) => [a[i] * 0.3, b[i], b[i]]; } },
  metal: { m: 1, relief: 0.55, rugo: 0.6, usure: 0.22, f: (l) => { const a = bruit(l, 4, 128, 5, 3), b = bruit(l, 5, 5, 12, 5), c = bruit(l, 64, 6, 21, 2); return (i) => { const r = cran(b[i], 0.58, 0.7), s = cran(c[i], 0.74, 0.8); return [a[i] * 0.25 - s * 0.3 - r * 0.1, 0.35 + a[i] * 0.3 + r * 0.45, 0.6 - r * 0.45 + s * 0.2]; }; } },
  beton: { m: 2.6, relief: 1.1, rugo: 0.4, usure: 0.42, f: (l) => { const a = bruit(l, 6, 6, 2, 6, 0.55), b = cellules(l, 22, 9), c = bruit(l, 3, 3, 40, 4); return (i) => { const p = cran(b[i], 0.24, 0.1) * cran(c[i], 0.45, 0.6); return [a[i] - p * 0.7, 0.45 + a[i] * 0.3 - cran(c[i], 0.6, 0.72) * 0.35, 0.2 + a[i] * 0.4 + c[i] * 0.3 - p * 0.25]; }; } },
  bois: { m: 1.4, relief: 0.8, rugo: 0.35, usure: 0.32, f: (l) => { const a = bruit(l, 3, 72, 4, 4, 0.6), b = bruit(l, 2, 14, 17, 4); return (i) => { const v = 0.5 + 0.5 * Math.sin(b[i] * 40); return [a[i] * 0.8 + v * 0.15, 0.4 + a[i] * 0.3, 0.3 + a[i] * 0.25 + v * 0.18]; }; } },
  tissu: { m: 0.22, relief: 0.7, rugo: 0.1, usure: 0.16, f: (l) => { const b = bruit(l, 4, 4, 6, 4); return (i) => { const x = i % l, y = Math.floor(i / l), u = Math.sin((x / l) * 201.06), v = Math.sin((y / l) * 201.06); return [(Math.floor((x / l) * 32) + Math.floor((y / l) * 32)) % 2 ? Math.abs(u) * 0.5 : Math.abs(v) * 0.5, 0.65, 0.3 + b[i] * 0.4]; }; } },
  herbe: { m: 3.2, relief: 1.5, rugo: 0.3, usure: 0.55, f: (l) => { const a = bruit(l, 70, 30, 7, 3, 0.6), b = bruit(l, 4, 4, 15, 5), c = bruit(l, 26, 60, 27, 2); return (i) => { const h = Math.max(a[i], c[i] * 0.96); return [h, 0.5 + a[i] * 0.2, h * 0.75 + b[i] * 0.55 - 0.2]; }; } },
  roche: { m: 3, relief: 1.7, rugo: 0.35, usure: 0.45, f: (l) => { const a = bruit(l, 5, 7, 3, 7, 0.56), b = cellules(l, 7, 4), c = bruit(l, 3, 16, 33, 4); return (i) => [a[i] * 0.9 + b[i] * 0.5 + Math.abs(c[i] - 0.5) * 0.5, 0.45 + a[i] * 0.2, a[i] * 0.55 + b[i] * 0.28 + 0.08]; } },
  terre: { m: 3, relief: 1.3, rugo: 0.3, usure: 0.36, f: (l) => { const a = bruit(l, 6, 6, 13, 6, 0.58), b = cellules(l, 30, 6), c = cellules(l, 11, 16); return (i) => { const p = cran(b[i], 0.3, 0.12), q = cran(c[i], 0.2, 0.1); return [a[i] + p * 0.18 + q * 0.4, 0.6 - q * 0.2, a[i] * 0.85 + p * 0.12 + q * 0.1]; }; } },
  sable: { m: 2.4, relief: 1, rugo: 0.25, usure: 0.2, f: (l) => { const a = bruit(l, 3, 3, 13, 4), b = bruit(l, 110, 110, 6, 2); return (i) => { const y = Math.floor(i / l) / l, v = 0.5 + 0.5 * Math.sin(y * 62.83 + a[i] * 11); return [v * 0.4 + b[i] * 0.3 + a[i] * 0.3, 0.55, a[i] * 0.3 + b[i] * 0.35 + v * 0.18 + 0.05]; }; } },
  asphalte: { m: 1.6, relief: 1.2, rugo: 0.55, usure: 0.36, f: (l) => { const a = cellules(l, 64, 2), b = bruit(l, 4, 4, 11, 5), c = bruit(l, 90, 90, 3, 2); return (i) => [0.7 - a[i] * 0.6 + c[i] * 0.2, 0.55 - cran(b[i], 0.55, 0.72) * 0.35, 0.25 + b[i] * 0.4 + c[i] * 0.15]; } },
  feuille: { m: 0.9, relief: 2, rugo: 0.3, usure: 0.75, f: (l) => { const a = cellules(l, 26, 8), b = cellules(l, 15, 3), c = bruit(l, 5, 5, 4, 4); return (i) => { const h = Math.max(1 - a[i] * 1.25, 0.9 - b[i] * 1.2); return [h, 0.55 - h * 0.25, 0.12 + h * 0.6 + (c[i] - 0.5) * 0.5]; }; } },
  neige: { m: 3.6, relief: 0.9, rugo: 0.4, usure: 0.12, f: (l) => { const a = bruit(l, 4, 4, 19, 5), b = bruit(l, 120, 120, 6, 1); return (i) => [a[i] + b[i] * 0.12, 0.5 - cran(b[i], 0.85, 0.95) * 0.5, a[i]]; } },
  ecorce: { m: 1.6, relief: 2, rugo: 0.2, usure: 0.5, f: (l) => { const a = bruit(l, 26, 5, 5, 5, 0.55), b = bruit(l, 6, 3, 9, 4); return (i) => { const v = Math.abs(Math.sin(a[i] * 9 + b[i] * 3)); return [v, 0.6, 0.15 + v * 0.45 + b[i] * 0.2]; }; } },
};
const cache = new Map();
export function detail(nom, l = 512) {
  const cle = nom + l; if (cache.has(cle)) return cache.get(cle); const f = RECETTES[nom].f(l), h = new Float32Array(l * l), px = new Uint8Array(l * l * 4), k = (l / 512) * 1.6 * 255;
  for (let i = 0; i < h.length; i++) { const [a, b, c] = f(i); h[i] = a; px[i * 4 + 2] = Math.max(0, Math.min(255, b * 255)); px[i * 4 + 3] = Math.max(0, Math.min(255, c * 255)); }
  for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) { const i = y * l + x, dx = h[y * l + ((x + 1) % l)] - h[y * l + ((x + l - 1) % l)], dy = h[((y + 1) % l) * l + x] - h[((y + l - 1) % l) * l + x]; px[i * 4] = Math.max(0, Math.min(255, 128 + dx * k)); px[i * 4 + 1] = Math.max(0, Math.min(255, 128 + dy * k)); }
  const t = new THREE.DataTexture(px, l, l, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; cache.set(cle, t); return t;
}
export function oublierDetails() { for (const t of cache.values()) t.dispose(); cache.clear(); }

const V_PARS = 'varying vec3 vDp, vDn;\n#include <common>', V_POS = `#include <begin_vertex>
  { vec3 e = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vec3 o = vec3(0.);
  #ifdef USE_INSTANCING
    e *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); o = instanceMatrix[3].xyz * .37;
  #endif
  vDp = position * e + o; vDn = normal; }`;
const F_PARS = (multi) => `varying vec3 vDp, vDn; uniform sampler2D dTex; uniform vec4 dF; uniform float dM; uniform vec4 dLis;
#ifndef USE_NORMALMAP_OBJECTSPACE
uniform mat3 normalMatrix;
#endif
vec4 dVal; vec3 dRel;
void dLire(){ vec3 p = vDp / dM, w = abs(normalize(vDn)); ${multi ? `w = pow(w, vec3(6.)); w /= w.x + w.y + w.z; vec4 a = texture2D(dTex, p.zy), b = texture2D(dTex, p.xz), c = texture2D(dTex, p.xy); vec3 q = vec3(0.);
  dVal = a * w.x + b * w.y + c * w.z; a.xy -= .5; b.xy -= .5; c.xy -= .5; dRel = vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.xy, 0.) * w.z; }`
  : `vec3 dx = dFdx(p), dy = dFdy(p); if (w.x > w.y && w.x > w.z) { dVal = textureGrad(dTex, p.zy, dx.zy, dy.zy); dRel = vec3(0., dVal.y - .5, dVal.x - .5); } else if (w.y > w.z) { dVal = textureGrad(dTex, p.xz, dx.xz, dy.xz); dRel = vec3(dVal.x - .5, 0., dVal.y - .5); } else { dVal = textureGrad(dTex, p.xy, dx.xy, dy.xy); dRel = vec3(dVal.xy - .5, 0.); } }`}
#include <common>`;
// Ajoute une matière à un matériau standard. o : { matiere, echelle, relief, rugo, usure, lisere: [r, v, b, force] } — le liseré détache un personnage du décor.
export function habiller(mat, o, niveau = 2) {
  if (!mat || mat.userData.habille || !(mat.isMeshStandardMaterial) || niveau <= 0) return mat; const R = RECETTES[o.matiere] || RECETTES.plastique; mat.userData.habille = true;
  const U = { dTex: { value: detail(o.matiere in RECETTES ? o.matiere : 'plastique', niveau > 1 ? 512 : 256) }, dM: { value: R.m * (o.echelle ?? 1) }, dF: { value: new THREE.Vector4(R.relief * (o.relief ?? 1), R.rugo * (o.rugo ?? 1), R.usure * (o.usure ?? 1), 0) }, dLis: { value: new THREE.Vector4(...(o.lisere || [0, 0, 0, 0])) } }, avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey(), multi = niveau > 1; mat.userData.detail = U;
  mat.onBeforeCompile = (s, r) => {
    avant?.call(mat, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', V_PARS).replace('#include <begin_vertex>', V_POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', F_PARS(multi)).replace('#include <color_fragment>', '#include <color_fragment>\n dLire(); diffuseColor.rgb *= 1. + (dVal.a - .5) * 2. * dF.z;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (dVal.b - .5) * dF.y, .05, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal - normalize(normalMatrix * vec3(1., 0., 0.)) * dRel.x * dF.x - normalize(normalMatrix * vec3(0., 1., 0.)) * dRel.y * dF.x - normalize(normalMatrix * vec3(0., 0., 1.)) * dRel.z * dF.x);')
      .replace('#include <opaque_fragment>', 'if (dLis.w > 0.) { float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += dLis.rgb * dLis.w * f * (.35 + .65 * clamp(normal.y * .5 + .5, 0., 1.)); }\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => `detail${multi ? 2 : 1}|${cle}`; mat.needsUpdate = true; return mat;
}
// Parcourt une scène et habille tout ce qui ne l'est pas. regle(mat, objet) → options, un nom de matière, ou null pour laisser tel quel.
export function habillerScene(scene, regle, niveau) {
  if (niveau <= 0) return 0; const vus = new Set(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) { if (vus.has(m) || !m.isMeshStandardMaterial) continue; vus.add(m); if (m.userData.matiere === null) continue; const r = m.userData.matiere ?? regle(m, o); if (r) habiller(m, typeof r === 'string' ? { matiere: r } : r, niveau); } }); return vus.size;
}
// règle courante : métal si c'est du métal, sinon plastique très fin
export const auto = (m) => (m.normalMap || m.bumpMap || m.transparent ? null : m.metalness > 0.3 ? 'metal' : { matiere: 'plastique' });
