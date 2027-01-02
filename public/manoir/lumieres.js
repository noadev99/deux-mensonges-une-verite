// 🔦 Toutes les lumières mobiles du manoir en une seule boucle, ajoutée aux matières de Three.js : huit lampes, cinq bougies, la cheminée, le spectre.
// Le faisceau est un vrai cône, dirigé comme le regard, vers le haut et vers le bas aussi. Les murs l'arrêtent : pour chaque source, la distance au premier mur dans chaque
// direction est rangée dans une petite image (OMBRE). La lampe que l'on tient a en plus une vraie carte d'ombres (uOM) : chaises, lits et personnes projettent leur silhouette.
// La lune entre par les fenêtres : chaque carreau dessine sa tache de lumière sur le sol et les meubles (mnLune).
// EFFET 5 : la même fonction dit à la poussière, aux cônes et au spectre s'ils sont éclairés. Le spectre n'apparaît donc que là où un faisceau le touche.
import * as THREE from '../golf/vendor/three.js';
import './plan.js';
const M = globalThis.MANOIR_PLAN, PI = Math.PI;
export const LAMPES = 8, BOUGIES = 5, FEUX = 3, LARGE = 128, OUVERT = 1.25, PORTEE = 7.2, DEMI = 0.36, LUNES = 4; const LIGNES = LAMPES + BOUGIES + FEUX;
const V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)), donnees = new Float32Array(LARGE * LIGNES * 2).fill(99), OMBRE = new THREE.DataTexture(donnees, LARGE, LIGNES, THREE.RGFormat, THREE.FloatType); OMBRE.minFilter = OMBRE.magFilter = THREE.NearestFilter; OMBRE.needsUpdate = true;
const creuse = new THREE.DepthTexture(1, 1); creuse.compareFunction = THREE.LessEqualCompare; creuse.needsUpdate = true; export const pasDOmbre = creuse;
// uL : x, y, z, force · uD : direction (x, y, z) · uP : pile restante · uOI : lampe qui a sa carte d'ombres (−1 : aucune) · uMa : la lampe que l'on tient soi-même (−1 : aucune) · uW, uN : fenêtres · uB et uF : x, y, z, force · uS : spectre
export const U = { uL: { value: V4(LAMPES) }, uD: { value: Array.from({ length: LAMPES }, () => new THREE.Vector3(1, 0, 0)) }, uP: { value: new Float32Array(LAMPES).fill(1) }, uOI: { value: -1 }, uMa: { value: -1 }, uOT: { value: creuse }, uOM: { value: new THREE.Matrix4() }, uW: { value: V4(LUNES) }, uN: { value: V4(LUNES) }, uLune: { value: 1 }, uB: { value: V4(BOUGIES) }, uF: { value: V4(FEUX) }, uCF: { value: Array.from({ length: FEUX }, () => new THREE.Color(1, 0.5, 0.2)) }, uOmbre: { value: OMBRE }, uT: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 }, uMirOn: { value: 0 } };
export const GLSL = `
  uniform vec4 uL[${LAMPES}]; uniform vec3 uD[${LAMPES}]; uniform float uP[${LAMPES}]; uniform int uOI; uniform int uMa; uniform highp sampler2DShadow uOT; uniform mat4 uOM; uniform vec4 uW[${LUNES}]; uniform vec4 uN[${LUNES}]; uniform float uLune; uniform vec4 uB[${BOUGIES}]; uniform vec4 uF[${FEUX}]; uniform vec3 uCF[${FEUX}]; uniform highp sampler2D uOmbre; uniform float uT;
  float mnOmb(int i, float u, float d){ float x = u * ${LARGE}. - .5; float s = 0.; for (int k = 0; k < 3; k++) { vec2 q = texelFetch(uOmbre, ivec2(clamp(int(floor(x + float(k) * .75 - .25)), 0, ${LARGE - 1}), i), 0).rg; s += (1. - smoothstep(q.r + .02, q.r + .2, d)) * (1. - .72 * smoothstep(q.g, q.g + .3, d) * (1. - smoothstep(q.g + 1.2, q.g + 3.2, d))); } return s / 3.; }
  float mnCarte(vec3 p){ vec4 q = uOM * vec4(p, 1.); if (q.w < .05) return 1.; vec3 u = q.xyz / q.w; if (u.x < .002 || u.y < .002 || u.x > .998 || u.y > .998) return 1.; u.z -= .0011; vec2 e = 1.1 / vec2(textureSize(uOT, 0)); return .25 * (texture(uOT, vec3(u.xy + e * vec2(-.6, -.25), u.z)) + texture(uOT, vec3(u.xy + e * vec2(.25, -.6), u.z)) + texture(uOT, vec3(u.xy + e * vec2(.6, .25), u.z)) + texture(uOT, vec3(u.xy + e * vec2(-.25, .6), u.z))); }
  // lampe i sur le point p : 0 dans le noir. Centre vif, couronne plus douce, bord net ; la portée raccourcit quand la pile faiblit
  // pres, bout : ce qu'il reste de lumière tout près de la lampe, et à partir de quelle distance
  float mnCone(int i, vec3 p, float pres, float bout){ vec4 l = uL[i]; if (l.w < .004) return 0.; vec3 v = p - l.xyz; float d = length(v), R = ${PORTEE.toFixed(2)} * (.62 + .38 * min(1., uP[i] / .3)) + .9; if (d > R) return 0.; vec3 a = uD[i]; float c = dot(v, a) / max(d, .001); if (c < ${Math.cos(DEMI * 1.2).toFixed(4)}) return 0.; float e = acos(min(c, 1.));
    float bord = 1. - smoothstep(${(DEMI * 0.8).toFixed(3)}, ${(DEMI * 1.18).toFixed(3)}, e), por = max(0., 1. - pow(d / R, 2.2)), f = bord * por; if (f < .002) return 0.; float o = i == uOI ? mnCarte(p) : mnOmb(i, atan(a.x * v.z - a.z * v.x, a.x * v.x + a.z * v.z) / ${(OUVERT * 2).toFixed(3)} + .5, length(v.xz));
    return l.w * f * smoothstep(bout * .22, bout, d) * mix(pres, 1., smoothstep(.3, 3.2, d)) * o * (.62 + .75 * exp(-e * e * 42.) + .16 * smoothstep(.045, .0, abs(e - ${(DEMI * 0.72).toFixed(3)}))); }
  float mnLampe(int i, vec3 p){ return mnCone(i, p, .3, .45); }
  // sur les choses, la lampe que l'on tient éclaire aussi franchement à bout de bras qu'à deux mètres : contre une porte ou un tiroir, on voit ce que l'on fait
  float mnEclaire(int i, vec3 p){ return i == uMa ? mnCone(i, p, .62, .16) : mnLampe(i, p); }
  vec3 mnTeinte(int i){ return mix(vec3(1., .58, .27), vec3(1., .88, .7), smoothstep(.0, .45, uP[i])); }
  // lune par la fenêtre i : le point est éclairé si, en remontant vers la lune, on traverse un carreau
  float mnFenetre(int i, vec3 p){ vec4 w = uW[i], n = uN[i]; if (w.w < .01) return 0.; vec3 N = vec3(n.x, 0., n.z), t = vec3(n.z, 0., -n.x), m = normalize(N * .8 - vec3(0., .58, 0.) + t * .3); float s = dot(p - w.xyz, N) / dot(m, N); if (s < .02 || s > 7.) return 0.; vec3 q = p - m * s - w.xyz; float u = dot(q, t), v = q.y, f = .012 + s * .016, a = smoothstep(w.w + f, w.w - f, abs(u)) * smoothstep(n.w + f, n.w - f, abs(v)); if (a < .01) return 0.; a *= smoothstep(.03 - f * .5, .03 + f, abs(u)) * smoothstep(.03 - f * .5, .03 + f, abs(abs(v) - n.w * .33)); return a * n.y * exp(-s * .16); }
  float mnLune(vec3 p){ float s = 0.; for (int i = 0; i < ${LUNES}; i++) s += mnFenetre(i, p); return s * uLune; }
  float mnBougie(int i, vec3 p){ vec4 l = uB[i]; if (l.w < .004) return 0.; vec2 v = p.xz - l.xz; float d = length(v); if (d > 5.6) return 0.; float r = distance(p, l.xyz); return l.w * pow(max(0., 1. - r / 5.8), 2.) / (.35 + r * r * .55) * mnOmb(${LAMPES} + i, atan(v.y, v.x) / 6.2831853 + .5, d); }
  float mnFeu(int i, vec3 p){ vec4 l = uF[i]; if (l.w < .004) return 0.; vec2 v = p.xz - l.xz; float d = length(v); if (d > 5.6) return 0.; float r = distance(p, l.xyz); return l.w * pow(max(0., 1. - r / 5.8), 2.) / (.35 + r * r * .6) * mnOmb(${LAMPES + BOUGIES} + i, atan(v.y, v.x) / 6.2831853 + .5, d); }
  float mnFaisceaux(vec3 p){ float s = 0.; for (int i = 0; i < ${LAMPES}; i++) s += mnLampe(i, p); return s; }`;
const DIRECT = `
  { vec3 mnP = transpose(mat3(viewMatrix)) * (-vViewPosition) + cameraPosition;
    for (int i = 0; i < ${LAMPES}; i++) { float f = mnEclaire(i, mnP); if (f > .002) { vec3 v = uL[i].xyz - mnP; float d = length(v); directLight.direction = normalize(mat3(viewMatrix) * v); directLight.color = mnTeinte(i) * f * 9.5 / (1.25 + d * .16); directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
      // un peu de lumière revient sur la personne qui tient la lampe
      vec3 w = mnP - uL[i].xyz; float r = dot(w, w); if (uL[i].w > .004 && r < 2.6) reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1., .85, .62) * uL[i].w * .22 * (1. - r / 2.6); }
    { float f = mnLune(mnP); if (f > .002) reflectedLight.indirectDiffuse += material.diffuseColor * vec3(.34, .5, .95) * f * .8; }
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
  // a : direction · v : hauteur du faisceau (radians) · pile : 0 à 1
  // à huit, le mannequin de l'entraînement est une neuvième personne : lui n'a pas de lampe
  lampe(i, x, y, z, a, v, force, pile, clos, gens) { if (i >= LAMPES) return; U.uL.value[i].set(x, y, z, force); U.uD.value[i].set(Math.cos(a) * Math.cos(v), Math.sin(v), Math.sin(a) * Math.cos(v)); U.uP.value[i] = pile; if (force > 0.004) { rayons(i, x, z, a - OUVERT, a + OUVERT, PORTEE + 1, clos, gens, i); OMBRE.needsUpdate = true; } },
  // distance de la lampe i à ce qui se dresse juste devant elle : mur, porte fermée, armoire, personne
  devant(i) { let d = 99; for (let j = -5; j <= 5; j++) { const k = (i * LARGE + LARGE / 2 + j) * 2; d = Math.min(d, donnees[k], donnees[k + 1]); } return d; },
  point(genre, i, x, y, z, force, clos) { const u = genre === 'B' ? U.uB : U.uF; u.value[i].set(x, y, z, force); const c = `${genre}${i}`, k = `${x.toFixed(1)},${z.toFixed(1)},${clos.length}`; if (force > 0.004 && cles[c] !== k) { cles[c] = k; rayons(LAMPES + (genre === 'B' ? 0 : BOUGIES) + i, x, z, -PI, PI, 5.8, clos, [], -1); OMBRE.needsUpdate = true; } },
  // les fenêtres les plus proches de l'œil, parmi les pièces visibles
  lune(fenetres, vues, x, z) { const l = fenetres.filter((w) => vues.has(w.p)).map((w) => [Math.hypot(w.x - x, w.z - z), w]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < LUNES; i++) { const w = l[i]?.[1], f = w ? Math.min(1, Math.max(0, 11 - l[i][0]) / 2) * (w.p === 'cave' ? 0.7 : 1) : 0; if (f > 0.01) { U.uW.value[i].set(w.x, w.y, w.z, w.l / 2); U.uN.value[i].set(w.nx, f, w.nz, w.h / 2); } else U.uW.value[i].w = 0; } },
  eteindre() { for (const v of U.uW.value) v.w = 0; for (const l of [U.uL, U.uB, U.uF]) for (const v of l.value) v.w = 0; for (const k in cles) delete cles[k]; },
};
