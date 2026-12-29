// 🎬 Lumière, ciel, brume et image du braquage. Quatre temps : couchant, tempête de sable, orage, nuit ; on passe de l'un à l'autre en fondu.
import * as THREE from '../golf/vendor/three.js';
import { creerRendu } from '../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../moteur/matieres.js';
import { CIEL_V, CIEL_F } from '../duel/moteur/scene.js';
const NIVEAUX = [{ poudre: 0.35, ombre: 1024 }, { poudre: 0.6, ombre: 1536 }, { poudre: 0.9, ombre: 2048 }, { poudre: 1, ombre: 4096, ratio: 1.4 }];
const STYLE = { ton: 'ACESFilmic', contraste: 1.09, saturation: 0.97, vignette: 0.42, grain: 0.026, halo: 0.6, seuil: 1.15, rayonAo: 0.55, rayons: 0.55, teinteH: [0.022, 0.008, -0.016], teinteO: [-0.004, 0.004, 0.022] };
export const TEMPS = {
  couchant: { soleil: [0.62, 0.24, -0.56], couleur: 0xffbd88, force: 5.0, haut: 0x2f4680, milieu: 0xcf8470, bas: 0xffc083, halo: 0xffcb80, nuage: 0xff9068, nuages: 0.52, ciel: 0xa9a6d8, sol: 0xb8764e, amb: 1.25, env: 0.75, brume: 0xdba27a, de: 45, a: 620, expo: 0.92, etoiles: 0.05, bain: 0xffc9a0, appoint: 1.5 },
  sable: { soleil: [0.5, 0.4, -0.5], couleur: 0xffa75a, force: 2.4, haut: 0x9a6a3e, milieu: 0xc98a4e, bas: 0xdca05c, halo: 0xffc57a, nuage: 0xc08048, nuages: 0.8, ciel: 0xd8a878, sol: 0xa86c3e, amb: 1.5, env: 0.6, brume: 0xc98a50, de: 8, a: 135, expo: 0.92, etoiles: 0, bain: 0xffc48a, appoint: 1.2 },
  orage: { soleil: [0.4, 0.55, -0.45], couleur: 0xa8bdf0, force: 2.0, haut: 0x10162c, milieu: 0x2c3654, bas: 0x5a5a6c, halo: 0xb8c4e8, nuage: 0x47506e, nuages: 0.85, ciel: 0x7382b0, sol: 0x4c3c3a, amb: 1.35, env: 0.7, brume: 0x46485a, de: 22, a: 330, expo: 1.08, etoiles: 0, bain: 0xaebdf0, appoint: 1.1 },
  nuit: { soleil: [0.45, 0.5, -0.5], couleur: 0x9db8ff, force: 1.9, haut: 0x050a1e, milieu: 0x14224c, bas: 0x4a3f64, halo: 0xdfe8ff, nuage: 0x2c3763, nuages: 0.35, ciel: 0x5a74b8, sol: 0x33303c, amb: 0.95, env: 0.6, brume: 0x1c2446, de: 30, a: 420, expo: 1.15, etoiles: 1, bain: 0x9ab4ff, appoint: 1.0 },
};
// Brume épaisse près du sol, qui s'illumine en regardant vers le soleil
const FOG = THREE.ShaderChunk.fog_fragment, FOGV = THREE.ShaderChunk.fog_vertex, FOGPV = THREE.ShaderChunk.fog_pars_vertex, FOGPF = THREE.ShaderChunk.fog_pars_fragment;
const f = (a) => a.map((v) => v.toFixed(4)).join(',');
export function creerScene(canvas) {
  // la direction du soleil change peu d'un temps à l'autre : la brume garde celle du couchant
  const s0 = new THREE.Vector3(...TEMPS.couchant.soleil).normalize();
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogP;\n#endif'; THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogP = (inverse(viewMatrix) * mvPosition).xyz;\n#endif'; THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogP; uniform float fogNear; uniform float fogFar;\n#endif';
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG\n { vec3 fd = normalize(vFogP - cameraPosition); float k = max(0., vFogDepth - fogNear) / (fogFar - fogNear); float bas = exp(-max(0., vFogP.y + 1.) * .045); float q = 1. - exp(-k * (1.1 + 2.6 * bas)); float so = pow(max(0., dot(fd, vec3(${f(s0.toArray())}))), 6.); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + so * 1.5), clamp(q, 0., 1.)); }\n#endif`;
  let soleil; const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.2, 2400), dir = new THREE.Vector3(...TEMPS.couchant.soleil).normalize();
  const R = creerRendu(canvas, { nom: 'braquage', style: STYLE, niveaux: NIVEAUX, surNiveau(Q) { if (soleil && soleil.shadow.mapSize.x !== Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } }, surTaille(l, h) { camera.aspect = l / h; } }), { renderer, Q } = R;
  const U = { haut: { value: new THREE.Color() }, milieu: { value: new THREE.Color() }, bas: { value: new THREE.Color() }, halo: { value: new THREE.Color() }, nuage: { value: new THREE.Color() }, dir: { value: dir }, t: { value: 0 }, nuages: { value: 0.5 }, etoiles: { value: 0 }, eclair: { value: 0 }, disque: { value: 1 } };
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), new THREE.ShaderMaterial({ uniforms: U, vertexShader: CIEL_V, fragmentShader: CIEL_F, side: THREE.BackSide, depthWrite: false })); ciel.frustumCulled = false; ciel.renderOrder = -10; scene.add(ciel);
  const pmrem = new THREE.PMREMGenerator(renderer), aPart = new THREE.Scene(); let env = null;
  soleil = new THREE.DirectionalLight(0xffffff, 3); const oc = soleil.shadow.camera; soleil.castShadow = true; oc.near = 1; oc.far = 150; soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.035; soleil.shadow.radius = 2.5;
  // lumière d'appoint côté caméra : sans elle, un train à contre-jour serait tout noir
  const appoint = new THREE.DirectionalLight(0xffffff, 1); appoint.position.set(-10, 14, 30); const amb = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(soleil, soleil.target, appoint, amb); scene.fog = new THREE.Fog(0xffffff, 40, 400);
  // deux lampes chaudes qui se posent dans les wagons où l'on se trouve
  const lampes = [0, 1].map(() => { const l = new THREE.PointLight(0xffb060, 0, 13, 1.6); l.position.set(0, -50, 0); scene.add(l); return l; });
  let nom = '', cible = null, k = 1, flash = 0, image = 0, sombre = 0, tEnv = 0; const A = {}, D = {}, C = new THREE.Color(), NUM = ['force', 'nuages', 'amb', 'env', 'de', 'a', 'expo', 'etoiles', 'appoint'], COU = ['couleur', 'haut', 'milieu', 'bas', 'halo', 'nuage', 'ciel', 'sol', 'brume', 'bain'];
  const lire = (T, o) => { for (const n of NUM) o[n] = T[n]; for (const n of COU) o[n] = new THREE.Color(T[n]); o.soleil = new THREE.Vector3(...T.soleil).normalize(); };
  function environnement() { U.disque.value = 0; aPart.add(ciel); const e = pmrem.fromScene(aPart, 0, 0.1, 3000); scene.add(ciel); U.disque.value = 1; env?.dispose(); env = e; scene.environment = e.texture; }
  function appliquer() {
    for (const n of ['haut', 'milieu', 'bas', 'halo', 'nuage']) U[n].value.copy(A[n]); U.nuages.value = A.nuages; U.etoiles.value = A.etoiles; dir.copy(A.soleil).normalize(); const j = 1 - sombre * 0.8;
    soleil.color.copy(A.couleur); soleil.intensity = A.force * j; amb.color.copy(A.ciel); amb.groundColor.copy(A.sol); amb.intensity = A.amb * (0.22 + 0.78 * j) + flash * 2.6; appoint.color.copy(A.bain); appoint.intensity = A.appoint * (0.3 + 0.7 * j); scene.environmentIntensity = A.env * (0.2 + 0.8 * j); scene.fog.color.copy(A.brume).multiplyScalar(0.25 + 0.75 * j); scene.fog.near = A.de; scene.fog.far = A.a; renderer.toneMappingExposure = A.expo; U.eclair.value = flash;
  }
  function temps(n, vite) { if (n === nom || !TEMPS[n]) return; nom = n; cible = {}; lire(TEMPS[n], cible); if (vite || !A.couleur) { lire(TEMPS[n], A); k = 1; appliquer(); environnement(); } else { lire(TEMPS[n], D); for (const q of NUM) D[q] = A[q]; for (const q of COU) D[q] = A[q].clone(); D.soleil = A.soleil.clone(); k = 0; } }
  const habiller = () => habillerScene(scene, auto, Q.detail);
  return {
    renderer, scene, camera, Q, dir, temps, lampes, moteur: R, demarrer: R.demarrer, surveiller: R.surveiller, get nom() { return nom; }, get A() { return A; }, foudre() { flash = 1; }, get flash() { return flash; }, tunnel(v) { sombre = v; },
    dessiner(dt, centre, rayon) {
      U.t.value += dt; if (image++ % 45 === 0) habiller(); flash = Math.max(0, flash - dt * 2.4);
      if (k < 1) { k = Math.min(1, k + dt / 4); const e = k * k * (3 - 2 * k); for (const q of NUM) A[q] = D[q] + (cible[q] - D[q]) * e; for (const q of COU) A[q].lerpColors(D[q], cible[q], e); A.soleil.lerpVectors(D.soleil, cible.soleil, e); tEnv += dt; if (tEnv > 1.3 || k === 1) { tEnv = 0; appliquer(); environnement(); } }
      appliquer(); const p = (rayon * 2) / Q.ombre, x = Math.round(centre.x / p) * p, z = Math.round(centre.z / p) * p; soleil.target.position.set(x, 1, z); soleil.position.set(x, 1, z).addScaledVector(dir, 80); soleil.target.updateMatrixWorld(); if (oc.right !== rayon) { oc.left = -rayon; oc.right = rayon; oc.top = rayon * 0.62; oc.bottom = -rayon * 0.62; oc.updateProjectionMatrix(); }
      camera.updateProjectionMatrix(); R.rendre(scene, camera, dt, { soleil: sombre > 0.4 ? null : dir });
    },
    prechauffer() { habiller(); R.taille(); camera.updateProjectionMatrix(); R.prechauffer(scene, camera); },
    detruire() { THREE.ShaderChunk.fog_fragment = FOG; THREE.ShaderChunk.fog_vertex = FOGV; THREE.ShaderChunk.fog_pars_vertex = FOGPV; THREE.ShaderChunk.fog_pars_fragment = FOGPF; env?.dispose(); pmrem.dispose(); oublierDetails(); R.detruire(); void C; },
  };
}
