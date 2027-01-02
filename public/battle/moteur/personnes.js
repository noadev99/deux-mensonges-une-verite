// 🧍 Les personnes : candidats et public. Un seul objet dessiné pour tout le monde ; les gestes sont calculés par la carte graphique.
import * as THREE from '../../golf/vendor/three.js';
import { hasard } from '../../duel/moteur/matieres.js';
// zone : 0 peau · 1 habit · 2 cheveux · 3 pantalon · 4 noir · 5 blanc · 6 lèvres — membre : 0 corps · 1/2 bras · 3/4 avant-bras · 5 tête · 10+n coiffure n (tourne avec la tête)
function piece(g, zone, membre = 0) { const n = g.index ? g.toNonIndexed() : g, c = n.attributes.position.count, a = new Float32Array(c * 2); for (let i = 0; i < c; i++) { a[i * 2] = zone; a[i * 2 + 1] = membre; } n.setAttribute('zone', new THREE.BufferAttribute(a, 2)); for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'zone'].includes(k)) n.deleteAttribute(k); return n; }
const caps = (r, l, n) => new THREE.CapsuleGeometry(r, l, n > 8 ? 5 : 1, n), boule = (r, a, b) => new THREE.SphereGeometry(r, a, b);
export function geometriePersonne(fin) {
  const n = fin ? 14 : 5, h = fin ? 10 : 4, l = [], P = (g, z, m) => l.push(piece(g, z, m));
  for (const s of [-1, 1]) {
    P(caps(0.082, 0.62, n).translate(s * 0.095, 0.47, 0), 3); P(boule(0.085, n, h).scale(0.95, 0.62, 1.5).translate(s * 0.1, 0.05, 0.045), 4);
    const b = s > 0 ? 1 : 2; P(caps(0.058, 0.2, n).translate(s * 0.215, 1.215, 0), 1, b); P(caps(0.045, 0.19, n).translate(s * 0.215, 0.955, 0), 0, b + 2); P(boule(0.055, n, h).scale(0.8, 1.15, 0.65).translate(s * 0.215, 0.815, 0), 0, b + 2);
  }
  // buste : profil tourné puis aplati
  const prof = [[0, 0.78], [0.13, 0.79], [0.165, 0.86], [0.155, 0.98], [0.17, 1.12], [0.19, 1.25], [0.185, 1.33], [0.13, 1.395], [0.062, 1.425], [0, 1.43]].map(([x, y]) => new THREE.Vector2(x, y)); P(new THREE.LatheGeometry(prof, n + 4).scale(1.12, 1, 0.72), 1);
  P(new THREE.CylinderGeometry(0.05, 0.056, 0.12, n).translate(0, 1.45, 0), 0);
  P(boule(0.118, n + 4, h + 4).scale(0.92, 1.14, 0.98).translate(0, 1.6, 0), 0, 5); if (fin) { for (const s of [-1, 1]) { P(boule(0.024, 8, 6).scale(0.6, 1.2, 1).translate(s * 0.109, 1.6, 0.005), 0, 5); P(boule(0.0165, 8, 8).scale(1, 1.25, 0.6).translate(s * 0.041, 1.618, 0.106), 4, 5); P(boule(0.0055, 6, 5).translate(s * 0.041 + 0.006, 1.625, 0.117), 5, 5); P(new THREE.BoxGeometry(0.036, 0.0075, 0.01).rotateZ(-s * 0.12).translate(s * 0.042, 1.652, 0.107), 2, 5); } P(boule(0.016, 8, 6).scale(0.9, 1.2, 1).translate(0, 1.588, 0.118), 0, 5); P(new THREE.TorusGeometry(0.032, 0.0062, 6, 12, 2.3).rotateZ(Math.PI + 0.42).translate(0, 1.566, 0.108), 6, 5); } else for (const s of [-1, 1]) P(new THREE.OctahedronGeometry(0.019).translate(s * 0.042, 1.615, 0.104), 4, 5);
  // coiffures : courte, longue, bouclée, chignon, casquette
  const calotte = (k = 1.72, r = 0.126) => new THREE.SphereGeometry(r, n + 4, fin ? h + 2 : h, 0, Math.PI * 2, 0, k).scale(0.96, 1.13, 1.02).rotateX(-0.36).translate(0, 1.612, -0.008);
  P(calotte(1.6), 2, 10); P(calotte(1.78, 0.128), 2, 11); P(caps(0.1, 0.16, n).scale(1.08, 1, 0.55).translate(0, 1.5, -0.075), 2, 11);
  if (fin) for (let i = 0; i < 15; i++) { const a = i * 2.4, y = 1 - (i / 15) * 1.05, r = Math.sqrt(Math.max(0, 1 - y * y)); P(boule(0.052, 9, 7).translate(Math.cos(a) * r * 0.1, 1.625 + y * 0.105, Math.sin(a) * r * 0.1 - 0.022), 2, 12); }
  P(calotte(1.7), 2, 13); P(boule(0.055, n, h).translate(0, 1.735, -0.075), 2, 13);
  if (fin) { P(calotte(1.5, 0.13), 1, 14); P(new THREE.CylinderGeometry(0.105, 0.11, 0.016, n + 2, 1, false, -Math.PI / 2, Math.PI).translate(0, 1.652, 0.075), 1, 14); }
  return THREE.mergeGeometries(l);
}
// ce que fait chacun : vec4(joie, peine, applaudit, regarde l'écran) par groupe ; place : où se trouve le pupitre (les ascenseurs déplacent tout le monde d'un coup)
const V_PARS = `attribute vec2 zone; attribute vec4 iA; attribute vec3 iPeau, iHabit, iPoil; uniform float t; uniform vec4 humeur[7], place[7]; uniform float eclat[7]; varying vec3 vTeinte; varying float vZone, vEcl;
  mat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); } mat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); } mat3 rY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  void geste(inout vec3 p, inout vec3 n){
    int g = int(iA.z + .5); vec4 H = humeur[g]; float ph = iA.x * 6.2832, v = .85 + iA.x * .4, m = zone.y, tete = step(4.5, m), bras = step(.5, m) * step(m, 4.5), s = mod(m, 2.) > .5 ? 1. : -1.;
    float joie = H.x * smoothstep(0., .35, H.x + iA.x * .2), bat = sin(t * 7.2 * v + ph), respire = sin(t * 1.5 * v + ph);
    if (bras > .5) {
      float ecart = .13 + .02 * respire, avant = .08 + .05 * sin(t * .8 * v + ph * 2.), coude = .3; float leve = 2.45 + .3 * bat + (s > 0. ? .15 : -.1) * sin(ph * 3.);
      ecart = mix(ecart, leve, joie); coude = mix(coude, .25 + .25 * bat, joie); avant = mix(avant, .05, joie);
      float cl = sin(t * 11. * v + ph); avant = mix(avant, 1.05 + .08 * cl, H.z * (1. - joie)); coude = mix(coude, 1.15, H.z * (1. - joie)); ecart = mix(ecart, -.3 + .12 * cl, H.z * (1. - joie)); ecart = mix(ecart, .05, H.y); coude = mix(coude, .08, H.y);
      if (m > 2.5) { vec3 c = vec3(s * .215, 1.08, 0.); mat3 r = rX(-coude); p = r * (p - c) + c; n = r * n; }
      vec3 c = vec3(s * .195, 1.335, 0.); mat3 r = rZ(s * ecart) * rX(-avant); p = r * (p - c) + c; n = r * n;
    }
    if (tete > .5) { if (m > 9.5 && abs(m - 10. - floor(iA.y + .5)) > .5) { p = vec3(0., 1.6, 0.); } vec3 c = vec3(0., 1.47, 0.); mat3 r = rY(sin(t * .5 * v + ph) * .22 * (1. - H.y) + H.w * 2.2 * (iA.x > .5 ? 1. : -1.)) * rX(H.y * .5 - joie * .18 + .04 * respire); p = r * (p - c) + c; n = r * n; }
    { vec3 c = vec3(0., .8, 0.); mat3 r = rX(H.y * .13 * step(.8, p.y)) * rZ(sin(t * .7 * v + ph) * .02 + joie * .06 * bat); if (p.y > .75) { p = r * (p - c) + c; n = r * n; } }
    p *= iA.w; p.y += abs(sin(t * 5.2 * v + ph)) * .2 * joie + H.z * .015 * abs(bat);
  }
  vec3 poser(vec3 w){ vec4 P = place[int(iA.z + .5)]; w = rY(P.w) * w; return w + P.xyz; }`;
function equiper(m, U, { profondeur = false } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { t: U.t, humeur: U.humeur, place: U.place, eclat: U.eclat, contre: U.cA }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${V_PARS}`);
    if (profondeur) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 nn = vec3(0., 1., 0.); geste(transformed, nn);').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * modelMatrix * vec4(poser((instanceMatrix * vec4(transformed, 1.)).xyz), 1.); gl_Position = projectionMatrix * mvPosition;'); return; }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal), gP = vec3(position); geste(gP, objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = gP; vZone = zone.x; vTeinte = zone.x < .5 ? iPeau : zone.x < 1.5 ? iHabit : zone.x < 2.5 ? iPoil : zone.x < 3.5 ? vec3(.045, .05, .085) + iHabit * .05 : zone.x < 4.5 ? vec3(.012) : zone.x < 5.5 ? vec3(.95) : iPeau * vec3(.62, .3, .3); vEcl = eclat[int(iA.z + .5)];')
      .replace('#include <defaultnormal_vertex>', 'mat3 im = mat3(instanceMatrix); vec3 tn = rY(place[int(iA.z + .5)].w) * (im * objectNormal); vec3 transformedNormal = normalMatrix * tn;')
      .replace('#include <project_vertex>', 'vec4 mondeP = modelMatrix * vec4(poser((instanceMatrix * vec4(transformed, 1.)).xyz), 1.); vec4 mvPosition = viewMatrix * mondeP; gl_Position = projectionMatrix * mvPosition;').replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = mondeP;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTeinte; varying float vZone, vEcl; uniform vec3 contre;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vTeinte;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vZone < .5 ? .52 : vZone < 1.5 ? .82 : vZone < 2.5 ? .45 : vZone < 3.5 ? .9 : .25;')
      .replace('#include <opaque_fragment>', '{ float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); outgoingLight = outgoingLight * vEcl + contre * f * .55 * (.35 + vEcl * .65); }\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => `personne${profondeur ? 1 : 0}`; return m;
}
const PEAUX = ['#f2c6a4', '#e3ab83', '#c68a5f', '#8f5b3c', '#6d4330', '#f6d3b8', '#d99f76'], POILS = ['#1c1410', '#3c2417', '#6b3f22', '#a8703a', '#d9b06a', '#5b5563', '#2a1c22', '#8a2f1d'], HABITS = ['#e2506f', '#e8a33c', '#3fa7d8', '#5cba7d', '#8a6fe0', '#d8d2e8', '#d8703f', '#4a67d8', '#e0c04a', '#3a3654'];
// places : [{ x, y, z, ry, g (groupe 0…6), couleur?, taille? }]
export function creerFoule(U, places, { fin = false, ombre = false, graine = 5 } = {}) {
  const R = hasard(graine), g = geometriePersonne(fin), n = places.length, K = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), A = new Float32Array(n * 4), C = [0, 1, 2].map(() => new Float32Array(n * 3));
  const mat = equiper(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), U); mat.userData.matiere = { matiere: 'tissu', relief: 0.6, usure: 0.5 }; const o = new THREE.InstancedMesh(g, mat, n); let avant = -1;
  places.forEach((p, i) => { o.setMatrixAt(i, m4.compose(v.set(p.x, p.y || 0, p.z), q.setFromEuler(e.set(0, p.ry || 0, 0)), un)); let c; do c = fin ? Math.floor(R() * 5) : [0, 1, 3][Math.floor(R() * 3)]; while (fin && c === avant); avant = c; A.set([R(), c, p.g, p.taille ?? 0.94 + R() * 0.12], i * 4); K.set(PEAUX[Math.floor(R() * PEAUX.length)]).toArray(C[0], i * 3); K.set(p.couleur || HABITS[Math.floor(R() * HABITS.length)]); if (p.couleur) K.multiplyScalar(0.72 + R() * 0.25); else K.multiplyScalar(0.8); K.toArray(C[1], i * 3); K.set(POILS[Math.floor(R() * POILS.length)]).toArray(C[2], i * 3); });
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); ['iPeau', 'iHabit', 'iPoil'].forEach((k, i) => g.setAttribute(k, new THREE.InstancedBufferAttribute(C[i], 3))); if (fin) o.frustumCulled = false; else o.computeBoundingSphere(); if (ombre) { o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = equiper(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U, { profondeur: true }); }
  return { objet: o, total: n, detruire() { g.dispose(); mat.dispose(); o.customDepthMaterial?.dispose(); o.dispose(); } };
}
