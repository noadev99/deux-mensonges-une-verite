// 💡 Toutes les lumières du musée. Fixes : les projecteurs au-dessus des œuvres (calculés une seule fois, avec de vraies ombres). Mobiles : lampes des voleurs, faisceaux des caméras, lasers, gyrophares, diamant, sortie.
// Les ombres du mobilier sont lues dans une carte des hauteurs vue de dessus ; les murs arrêtent la lumière grâce à des rayons calculés pour chaque lampe.
import * as THREE from '../golf/vendor/three.js';
import './plan.js';
const M = globalThis.CASSE_PLAN, PI = Math.PI;
export const LAMPES = 9, BOULES = 20, RAYONS = 48, LARGE = 128;      // lampes 0 à 6 : voleurs · 7 et 8 : caméras
const V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)), donnees = new Float32Array(LARGE * LAMPES * 2).fill(99), OMBRE = new THREE.DataTexture(donnees, LARGE, LAMPES, THREE.RGFormat, THREE.FloatType); OMBRE.minFilter = OMBRE.magFilter = THREE.NearestFilter; OMBRE.needsUpdate = true;

// ─── Carte des hauteurs ─── un point tous les 5 cm
const HX = 620, HZ = 384, HX0 = -15.5, HZ0 = -10, HAUTMAX = 3.2, bas = new Set(['banquette', 'fauteuil']), ronds = new Set(['colonne', 'plante', 'vase', 'buste', 'statue']);
const HAUTEURS = (() => { const d = new Uint8Array(HX * HZ), poser = (s, h, rond) => { const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, r = Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2; for (let j = Math.max(0, Math.floor((s.z0 - HZ0) / 0.05)); j < Math.min(HZ, Math.ceil((s.z1 - HZ0) / 0.05)); j++) for (let i = Math.max(0, Math.floor((s.x0 - HX0) / 0.05)); i < Math.min(HX, Math.ceil((s.x1 - HX0) / 0.05)); i++) { if (rond && Math.hypot(HX0 + (i + 0.5) * 0.05 - cx, HZ0 + (j + 0.5) * 0.05 - cz) > r) continue; const k = j * HX + i; d[k] = Math.max(d[k], Math.min(255, (h / HAUTMAX) * 255)); } };
  for (const o of M.OBSTACLES) poser(o, o.t === 'vitrine' || o.t === 'ecrin' ? 0.86 : o.h, ronds.has(o.t)); for (const s of M.MURS) poser(s, HAUTMAX); const t = new THREE.DataTexture(d, HX, HZ, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();

// ─── Projecteurs fixes ─── x, y, z → pied visé ; demi-angle ; couleur ; force ; salle (la lumière ne traverse pas ses murs)
const OR = [1, 0.74, 0.42], CHAUD = [1, 0.82, 0.58], FROID = [0.55, 0.74, 1], VERT = [0.4, 1, 0.75]; export const PROJECTEURS = [];
const proj = (p, x, z, demi, c, f, dx = 0, dz = 0.55, y = 4.1) => PROJECTEURS.push({ p, x: x + dx, y, z: z + dz, cx: x, cz: z, demi, c, f });
{ for (const m of M.MEUBLES) { const p = M.piece(m.x, m.z).id;
    if (m.t === 'statue') { proj(p, m.x, m.z, 0.5, OR, 2.5, 0.5, 1.4, 5.6); proj(p, m.x, m.z, 0.36, FROID, 1.1, -1.8, -0.8, 5.2); } else if (m.t === 'socle') proj(p, m.x, m.z, 0.3, CHAUD, 1.75, 0.35, 0.75, 4.6); else if (m.t === 'cimaise') { const o = m.o === 1; for (const k of m.l > m.p ? [-0.27, 0.27] : [-0.27, 0.27]) proj(p, m.x + (o ? 0.05 : k * m.l), m.z + (o ? k * m.p : 0.05), 0.3, OR, 1.45, o ? 1.1 : 0, o ? 0.1 : 1.1, 3.6); }
    else if (m.t === 'vitrine') proj(p, m.x, m.z, 0.24, m.v === 2 ? FROID : CHAUD, 1.7, 0.1, 0.35, 3.7); else if (m.t === 'sarcophage') proj(p, m.x, m.z, 0.42, OR, 1.6, 0.5, 0.6, 4.2); else if (m.t === 'vase' || m.t === 'buste') proj(p, m.x, m.z, 0.22, CHAUD, 1.25, 0.2, 0.5, 3.8); else if (m.t === 'guichet') proj(p, m.x, m.z, 0.32, CHAUD, 0.8, 0.3, 0.3, 3.6); }
  proj('diamant', 0, -7.4, 0.34, [0.8, 0.9, 1], 3.1, 0, 0.7, 5.4); for (const s of [-1, 1]) proj('diamant', s * 2.6, -9.2, 0.3, OR, 1, 0, 0.8, 4.2);
  for (const x of [-12.2, -6.9, 0, 6.9, 12.4]) proj('nord', x, -3.4, 0.5, FROID, 0.62, 0, 0, 3.4); for (const x of [-9.6, -3.4, 3.4, 9.6]) proj('sud', x, 5.4, 0.5, FROID, 0.6, 0, 0, 3.4); proj('entree', 0, 7.6, 0.6, CHAUD, 0.7, 0, 0.3, 3.6); proj('securite', -12.5, -8.6, 0.55, VERT, 0.9, 0, 0.7, 3.4); proj('reserve', 12.7, -7.2, 0.62, CHAUD, 0.55, 0, 0, 3.4); proj('quai', -13, 7.6, 0.6, FROID, 0.6, 0, 0, 3.4); proj('secours', 13, 7.6, 0.6, VERT, 0.6, 0, 0, 3.4); }
export const FIXES = PROJECTEURS.length;
const dirDe = (q) => new THREE.Vector3(q.cx - q.x, -q.y, q.cz - q.z).normalize(), bornes = (id) => { const p = M.PIECE[id]; return new THREE.Vector4(p.x0, p.x1, p.z0, p.z1); };
// éclairage fixe vu de dessus, à hauteur d'homme : les personnages passent vraiment de l'ombre à la lumière
const CX = 124, CZ = 77, CARTE = (() => { const d = new Uint8Array(CX * CZ * 4); for (let j = 0; j < CZ; j++) for (let i = 0; i < CX; i++) { const x = HX0 + ((i + 0.5) * 31) / CX, z = HZ0 + ((j + 0.5) * 19.2) / CZ, s = [0, 0, 0]; for (const q of PROJECTEURS) { const b = M.PIECE[q.p]; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const vx = x - q.x, vy = 1.2 - q.y, vz = z - q.z, r = Math.hypot(vx, vy, vz), a = dirDe(q), c = (vx * a.x + vy * a.y + vz * a.z) / r, e = Math.cos(q.demi * 1.25), g = Math.cos(q.demi * 0.55), u = Math.max(0, Math.min(1, (c - e) / (g - e))), f = u * u * (3 - 2 * u) * q.f * 9 / (1 + r * r * 0.55); for (let k = 0; k < 3; k++) s[k] += q.c[k] * f; } for (let k = 0; k < 3; k++) d[(j * CX + i) * 4 + k] = Math.min(255, Math.sqrt(s[k] / 8) * 255); d[(j * CX + i) * 4 + 3] = 255; } const t = new THREE.DataTexture(d, CX, CZ); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();

// uL : x, y, z, force · uD : direction, portée · uA : cos intérieur, cos extérieur, demi-angle à plat, cap · uC : couleur · uB : boules (x, y, z, force), uCB : couleur et rayon, uBB : murs · uZa, uZb : lasers (w : allumé)
export const U = { uL: { value: V4(LAMPES) }, uD: { value: V4(LAMPES) }, uA: { value: V4(LAMPES) }, uC: { value: Array.from({ length: LAMPES }, () => new THREE.Color(1, 0.86, 0.66)) }, uB: { value: V4(BOULES) }, uCB: { value: V4(BOULES) }, uBB: { value: V4(BOULES) }, uZa: { value: V4(RAYONS) }, uZb: { value: V4(RAYONS) }, uRouge: { value: new THREE.Color(1, 0.035, 0.02) }, uOmbre: { value: OMBRE }, uHaut: { value: HAUTEURS }, uCarte: { value: CARTE }, uFixe: { value: 1 }, uAlarme: { value: 0 }, uT: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 }, uMirOn: { value: 0 } };
export const UFIXES = { fL: { value: PROJECTEURS.map((q) => new THREE.Vector4(q.x, q.y, q.z, q.f)) }, fD: { value: PROJECTEURS.map((q) => { const d = dirDe(q); return new THREE.Vector4(d.x, d.y, d.z, 0); }) }, fA: { value: PROJECTEURS.map((q) => new THREE.Vector4(Math.cos(q.demi * 0.55), Math.cos(q.demi * 1.25), Math.tan(q.demi * 1.3), 1)) }, fC: { value: PROJECTEURS.map((q) => new THREE.Color(...q.c)) }, fB: { value: PROJECTEURS.map((q) => bornes(q.p)) } };
// lumière d'une salle : normale (1), pleins feux (2,6), presque éteinte (0,25). Renvoie vrai si quelque chose a changé.
const eclat = {}; export function regler(piece, v) { if (eclat[piece] === v || (eclat[piece] == null && v === 1)) return false; eclat[piece] = v; PROJECTEURS.forEach((q, i) => { if (q.p === piece) UFIXES.fL.value[i].w = q.f * v; }); return true; }

export const GLSL = `
  uniform vec4 uL[${LAMPES}], uD[${LAMPES}], uA[${LAMPES}]; uniform vec3 uC[${LAMPES}]; uniform vec4 uB[${BOULES}], uCB[${BOULES}], uBB[${BOULES}]; uniform vec4 uZa[${RAYONS}], uZb[${RAYONS}]; uniform vec3 uRouge; uniform highp sampler2D uOmbre; uniform sampler2D uHaut, uCarte; uniform float uT, uFixe, uAlarme;
  float csHaut(vec2 p){ return texture2D(uHaut, (p - vec2(${HX0.toFixed(1)}, ${HZ0.toFixed(1)})) / vec2(31., 19.2)).r * ${HAUTMAX}; }
  // ombre du mobilier entre p et la lumière l : on remonte le rayon tant qu'il est plus bas que les objets
  float csVoile(vec3 p, vec3 l, int n, float j){ float h = l.y - p.y; if (h < .05) return 1.; float m = min(.94, (3. - p.y) / h), o = 1.; for (int k = 0; k < n; k++) { float s = m * (float(k) + j) / float(n) + .008; vec3 q = mix(p, l, s); o = min(o, 1. - smoothstep(.01, .05 + s * .5, csHaut(q.xz) - q.y)); if (o < .02) return 0.; } return o; }
  float csOmb(int i, float u, float d){ float x = u * ${LARGE}. - .5, s = 0.; for (int k = 0; k < 3; k++) { vec2 q = texelFetch(uOmbre, ivec2(clamp(int(floor(x + float(k) * .75 - .25)), 0, ${LARGE - 1}), i), 0).rg; s += (1. - smoothstep(q.r + .02, q.r + .2, d)) * (1. - .7 * smoothstep(q.g, q.g + .3, d)); } return s / 3.; }
  // lampe i sur le point p : 0 dans le noir
  float csLampe(int i, vec3 p){ vec4 l = uL[i], a = uD[i], g = uA[i]; if (l.w < .004) return 0.; vec3 v = p - l.xyz; float r = length(v); if (r > a.w) return 0.; float c = dot(v, a.xyz) / max(r, .001), b = smoothstep(g.y, g.x, c); if (b < .002) return 0.; float e = atan(v.z, v.x) - g.w; e -= 6.2831853 * floor((e + 3.14159265) / 6.2831853); return l.w * b * (1. - pow(r / a.w, 3.)) * csOmb(i, e / (2. * g.z) + .5, length(v.xz)); }
  float csBoule(int i, vec3 p){ vec4 l = uB[i], m = uBB[i]; if (l.w < .004 || p.x < m.x || p.x > m.y || p.z < m.z || p.z > m.w) return 0.; float r = distance(p, l.xyz) / uCB[i].w; return r > 1. ? 0. : l.w * (1. - r * r) * (1. - r * r) / (.25 + r * r * 4.); }
  // un laser éclaire ce qui l'entoure, sur toute sa longueur
  float csLaser(int i, vec3 p, out vec3 v){ vec4 a = uZa[i]; v = vec3(0., 1., 0.); if (a.w < .02) return 0.; vec3 b = uZb[i].xyz - a.xyz; v = a.xyz + b * clamp(dot(p - a.xyz, b) / dot(b, b), 0., 1.) - p; float r = dot(v, v); return r > .8 ? 0. : a.w * pow(1. - r / .8, 2.) / (.05 + r * 5.); }`;
const DIRECT = `
  { vec3 mnP = transpose(mat3(viewMatrix)) * (-vViewPosition) + cameraPosition; directLight.visible = true;
    vec3 fx = texture2D(uCarte, (mnP.xz - vec2(${HX0.toFixed(1)}, ${HZ0.toFixed(1)})) / vec2(31., 19.2)).rgb; fx *= fx * 8. * uFixe; directLight.direction = normalize(mat3(viewMatrix) * vec3(.18, 1., .42)); directLight.color = fx * smoothstep(-.6, 1.2, mnP.y); RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); reflectedLight.indirectDiffuse += material.diffuseColor * fx * .1;
    for (int i = 0; i < ${LAMPES}; i++) { float f = csLampe(i, mnP); if (f > .002) { vec3 v = uL[i].xyz - mnP; float d = length(v); directLight.direction = normalize(mat3(viewMatrix) * v); directLight.color = uC[i] * f * 7. / (1. + d * .2); RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
    for (int i = 0; i < ${BOULES}; i++) { float f = csBoule(i, mnP); if (f > .002) { directLight.direction = normalize(mat3(viewMatrix) * (uB[i].xyz - mnP)); directLight.color = uCB[i].rgb * f; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); reflectedLight.indirectDiffuse += material.diffuseColor * uCB[i].rgb * f * .08; } }
    vec3 lv, ls = vec3(0.); for (int i = 0; i < ${RAYONS}; i++) { if (uZa[i].w < .02) continue; float f = csLaser(i, mnP, lv); if (f > .002) ls += uRouge * f * (.35 + .65 * max(0., dot(normalize(mat3(viewMatrix) * lv), geometryNormal))); } reflectedLight.directDiffuse += material.diffuseColor * ls * .5; }`;
// ajoute les lumières du musée à une matière de Three.js
export function eclairer(m, plus) {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`).replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${DIRECT}`); plus?.(s); }; const k = plus ? plus.toString().length + (plus.cle || '') : ''; m.customProgramCacheKey = () => `cs-${k}`; return m;
}

// ─── Rayons ─── distance au premier mur (R) et au premier meuble haut (G), pour les lampes tenues à la main
const HAUTS = M.OBSTACLES.filter((o) => o.h > 1.3 && !['vitrine', 'ecrin'].includes(o.t));
function rayons(ligne, x, z, a0, a1, max, clos, meubles) {
  const pres = (l, d) => l.filter((s) => Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1)) < d), murs = [...pres(M.MURS, max), ...pres(clos, max)], hauts = meubles ? pres(HAUTS, max) : [];
  for (let i = 0; i < LARGE; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / LARGE, dx = Math.cos(a), dz = Math.sin(a), ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9); let d = 99, g = 99; for (const s of murs) { const t = M.touche(s, x, z, ix, iz); if (t < d) d = t; } for (const s of hauts) { const t = M.touche(s, x, z, ix, iz); if (t < g && t > 0.02) g = t + 0.1; } const k = (ligne * LARGE + i) * 2; donnees[k] = d; donnees[k + 1] = g; }
}
const cles = [];
export const lumiere = {
  // cap : direction à plat · inc : inclinaison vers le bas · demi : demi-angle du cône
  lampe(i, x, y, z, cap, inc, demi, portee, force, clos) {
    U.uL.value[i].set(x, y, z, force); if (force <= 0.004) return; const c = Math.cos(inc), plat = Math.min(PI, demi * 1.35 / Math.max(0.35, Math.cos(inc))); U.uD.value[i].set(Math.cos(cap) * c, -Math.sin(inc), Math.sin(cap) * c, portee); U.uA.value[i].set(Math.cos(demi * 0.6), Math.cos(demi * 1.12), plat, Math.atan2(Math.sin(cap), Math.cos(cap)));
    const k = `${x.toFixed(2)},${z.toFixed(2)},${cap.toFixed(3)},${demi.toFixed(2)},${clos.length}`; if (cles[i] === k) return; cles[i] = k; rayons(i, x, z, cap - plat, cap + plat, portee + 1, clos, i < 7); OMBRE.needsUpdate = true;
  },
  boule(i, x, y, z, force, c, rayon, piece) { U.uB.value[i].set(x, y, z, force); U.uCB.value[i].set(c[0], c[1], c[2], rayon); const p = piece && M.PIECE[piece]; U.uBB.value[i].set(...(p ? [p.x0, p.x1, p.z0, p.z1] : [-99, 99, -99, 99])); },
  laser(i, a, b, force) { U.uZa.value[i].set(a[0], a[1], a[2], force); U.uZb.value[i].set(b[0], b[1], b[2], 0); },
  eteindre() { for (const l of [U.uL, U.uB, U.uZa]) for (const v of l.value) v.w = 0; cles.length = 0; U.uFixe.value = 1; U.uAlarme.value = 0; for (const p of M.PIECES) regler(p.id, 1); },
};
