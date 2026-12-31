// 🔦 Toutes les lumières mobiles du manoir en une seule boucle, ajoutée aux matières de Three.js : huit lampes, cinq bougies, la cheminée, le spectre.
// Les murs arrêtent vraiment la lumière : pour chaque source, la distance au premier mur dans chaque direction est rangée dans une petite image (OMBRE).
// EFFET 5 : la même fonction dit à la poussière, aux cônes et au spectre s'ils sont éclairés. Le spectre n'apparaît donc que là où un faisceau le touche.
import * as THREE from '../golf/vendor/three.js';
import './plan.js';
const M = globalThis.MANOIR_PLAN, PI = Math.PI;
export const LAMPES = 8, BOUGIES = 5, FEUX = 3, LARGE = 128, OUVERT = 0.52, PORTEE = 7.2, DEMI = 0.36; const LIGNES = LAMPES + BOUGIES + FEUX;
const V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)), donnees = new Float32Array(LARGE * LIGNES * 2).fill(99), OMBRE = new THREE.DataTexture(donnees, LARGE, LIGNES, THREE.RGFormat, THREE.FloatType); OMBRE.minFilter = OMBRE.magFilter = THREE.NearestFilter; OMBRE.needsUpdate = true;
// uL : x, y, z, force · uD : direction (x, z) · uB et uF : x, y, z, force · uS : spectre
export const U = { uL: { value: V4(LAMPES) }, uD: { value: Array.from({ length: LAMPES }, () => new THREE.Vector2(1, 0)) }, uB: { value: V4(BOUGIES) }, uF: { value: V4(FEUX) }, uCF: { value: Array.from({ length: FEUX }, () => new THREE.Color(1, 0.5, 0.2)) }, uOmbre: { value: OMBRE }, uT: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 }, uMirOn: { value: 0 } };
export const GLSL = `
  uniform vec4 uL[${LAMPES}]; uniform vec2 uD[${LAMPES}]; uniform vec4 uB[${BOUGIES}]; uniform vec4 uF[${FEUX}]; uniform vec3 uCF[${FEUX}]; uniform highp sampler2D uOmbre; uniform float uT;
  float mnOmb(int i, float u, float d){ float x = u * ${LARGE}. - .5; float s = 0.; for (int k = 0; k < 3; k++) { vec2 q = texelFetch(uOmbre, ivec2(clamp(int(floor(x + float(k) * .75 - .25)), 0, ${LARGE - 1}), i), 0).rg; s += (1. - smoothstep(q.r + .02, q.r + .2, d)) * (1. - .72 * smoothstep(q.g, q.g + .3, d) * (1. - smoothstep(q.g + 1.2, q.g + 3.2, d))); } return s / 3.; }
  // lampe i sur le point p : 0 dans le noir
  float mnLampe(int i, vec3 p){ vec4 l = uL[i]; if (l.w < .004) return 0.; vec2 v = p.xz - l.xz; float d = length(v); if (d > ${(PORTEE + 0.9).toFixed(2)}) return 0.; vec2 a = uD[i]; float e = atan(a.x * v.y - a.y * v.x, dot(a, v)); if (abs(e) > ${OUVERT}) return 0.;
    float bord = 1. - smoothstep(${(DEMI * 0.62).toFixed(3)}, ${(DEMI * 1.16).toFixed(3)}, abs(e)), haut = 1. - smoothstep(.62, 1.15, abs(atan(p.y - l.y, max(d, .001)))), por = max(0., 1. - pow(d / ${(PORTEE + 0.4).toFixed(2)}, 2.4)); float f = bord * haut * por; if (f < .002) return 0.;
    return l.w * f * smoothstep(.12, .5, d) * mnOmb(i, e / ${(OUVERT * 2).toFixed(3)} + .5, d) * (1. + .25 * exp(-e * e * 60.)); }
  float mnBougie(int i, vec3 p){ vec4 l = uB[i]; if (l.w < .004) return 0.; vec2 v = p.xz - l.xz; float d = length(v); if (d > 5.6) return 0.; float r = distance(p, l.xyz); return l.w * pow(max(0., 1. - r / 5.8), 2.) / (.35 + r * r * .55) * mnOmb(${LAMPES} + i, atan(v.y, v.x) / 6.2831853 + .5, d); }
  float mnFeu(int i, vec3 p){ vec4 l = uF[i]; if (l.w < .004) return 0.; vec2 v = p.xz - l.xz; float d = length(v); if (d > 5.6) return 0.; float r = distance(p, l.xyz); return l.w * pow(max(0., 1. - r / 5.8), 2.) / (.35 + r * r * .6) * mnOmb(${LAMPES + BOUGIES} + i, atan(v.y, v.x) / 6.2831853 + .5, d); }
  float mnFaisceaux(vec3 p){ float s = 0.; for (int i = 0; i < ${LAMPES}; i++) s += mnLampe(i, p); return s; }`;
const DIRECT = `
  { vec3 mnP = transpose(mat3(viewMatrix)) * (-vViewPosition) + cameraPosition;
    for (int i = 0; i < ${LAMPES}; i++) { float f = mnLampe(i, mnP); if (f > .002) { vec3 v = uL[i].xyz - mnP; float d = length(v); directLight.direction = normalize(mat3(viewMatrix) * v); directLight.color = vec3(1., .87, .66) * f * 8.6 / (1.25 + d * .16); directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
      // un peu de lumière revient sur la personne qui tient la lampe
      vec3 w = mnP - uL[i].xyz; float r = dot(w, w); if (uL[i].w > .004 && r < 2.6) reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1., .85, .62) * uL[i].w * .22 * (1. - r / 2.6); }
    for (int i = 0; i < ${BOUGIES}; i++) { float f = mnBougie(i, mnP); if (f > .002) { directLight.direction = normalize(mat3(viewMatrix) * (uB[i].xyz + vec3(0., .25, 0.) - mnP)); directLight.color = vec3(1., .5, .17) * f; directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1., .46, .15) * f * .09; } }
    for (int i = 0; i < ${FEUX}; i++) { float f = mnFeu(i, mnP); if (f > .002) { directLight.direction = normalize(mat3(viewMatrix) * (uF[i].xyz - mnP)); directLight.color = uCF[i] * f; directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } } }`;
// ajoute les lumières du manoir à une matière de Three.js · plus : autres changements, faits avant la compilation
export function eclairer(m, plus) {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`).replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${DIRECT}`); plus?.(s); }; const k = plus ? plus.toString().length + (plus.cle || '') : ''; m.customProgramCacheKey = () => `mn-${k}`; return m;
}

// ─── Rayons ─── distance au premier mur (R) et au premier obstacle haut : armoire, colonne, autre personnage (G)
const HAUTS = M.OBSTACLES.filter((o) => o.h > 1.25), aTx = new Float32Array(LARGE);
function rayons(ligne, x, z, a0, a1, max, clos, ronds, soi) {
  const pres = (l, d) => l.filter((s) => Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1)) < d), murs = [...pres(M.MURS, max), ...pres(clos, max)], hauts = pres(HAUTS, max * 0.8), gens = ronds.filter((r, i) => i !== soi && r && Math.hypot(r.x - x, r.z - z) < 5 && Math.hypot(r.x - x, r.z - z) > 0.35);
  for (let i = 0; i < LARGE; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / LARGE, dx = Math.cos(a), dz = Math.sin(a), ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9); let d = 99, g = 99;
    for (const s of murs) { const t = M.touche(s, x, z, ix, iz); if (t < d) d = t; } for (const s of hauts) { const t = M.touche(s, x, z, ix, iz); if (t < g && t > 0.02) g = t + Math.min(s.x1 - s.x0, s.z1 - s.z0) * 0.8; }
    for (const r of gens) { const px = r.x - x, pz = r.z - z, b = px * dx + pz * dz, c = px * px + pz * pz - b * b; if (b > 0 && c < 0.05 && b + 0.2 < g) g = b + 0.2; }
    const k = (ligne * LARGE + i) * 2; donnees[k] = d; donnees[k + 1] = g;
  }
}
const cles = {};
export const lumiere = {
  lampe(i, x, y, z, a, force, clos, gens) { U.uL.value[i].set(x, y, z, force); U.uD.value[i].set(Math.cos(a), Math.sin(a)); if (force > 0.004) { rayons(i, x, z, a - OUVERT, a + OUVERT, PORTEE + 1, clos, gens, i); OMBRE.needsUpdate = true; } },
  point(genre, i, x, y, z, force, clos) { const u = genre === 'B' ? U.uB : U.uF; u.value[i].set(x, y, z, force); const c = `${genre}${i}`, k = `${x.toFixed(1)},${z.toFixed(1)},${clos.length}`; if (force > 0.004 && cles[c] !== k) { cles[c] = k; rayons(LAMPES + (genre === 'B' ? 0 : BOUGIES) + i, x, z, -PI, PI, 5.8, clos, [], -1); OMBRE.needsUpdate = true; } },
  eteindre() { for (const l of [U.uL, U.uB, U.uF]) for (const v of l.value) v.w = 0; for (const k in cles) delete cles[k]; },
};
