// 🤠 Moteur : rendu, ciel et ambiances, soleil, ombres, effets d'image, qualité automatique.
import * as THREE from '../../golf/vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';
const NIVEAUX = [{ poudre: 0.4, ombre: 1024 }, { poudre: 0.7 }, { poudre: 1, ombre: 2048 }, { poudre: 1, ombre: 4096 }];
const STYLE = { ton: 'ACESFilmic', contraste: 1.07, saturation: 1.04, vignette: 0.34, grain: 0.022, halo: 0.55, seuil: 1.2, rayonAo: 0.5, rayons: 0.5, teinteH: [0.02, 0.008, -0.014], teinteO: [-0.002, 0.004, 0.02] };
export const AMBIANCES = {
  couchant: { soleil: [-0.86, 0.3, 0.36], couleur: 0xffb878, force: 4.2, haut: 0x33457f, milieu: 0xd9806a, bas: 0xffc07a, halo: 0xffd08a, nuage: 0xff9d78, nuages: 0.5, ciel: 0x8b9ce0, sol: 0x9a6a55, amb: 1.15, env: 0.5, brume: 0xe39a6c, de: 35, a: 420, lampes: 0.32, expo: 0.86, etoiles: 0.1, poussiere: 0xffc995 },
  midi: { soleil: [0.35, 0.82, 0.46], couleur: 0xfff0d4, force: 4.2, haut: 0x2b6fb8, milieu: 0x86bfe6, bas: 0xf2dfba, halo: 0xfff6dc, nuage: 0xffffff, nuages: 0.3, ciel: 0xc8e2ff, sol: 0xcf9d68, amb: 0.85, env: 0.5, brume: 0xecd5ac, de: 60, a: 560, lampes: 0, expo: 0.82, etoiles: 0, poussiere: 0xfff0d0 },
  orage: { soleil: [0.5, 0.62, 0.5], couleur: 0x9fbcff, force: 2.1, haut: 0x070b1c, milieu: 0x18213f, bas: 0x35405f, halo: 0xc9d8ff, nuage: 0x3d4a70, nuages: 0.72, ciel: 0x54669f, sol: 0x3a2c2c, amb: 0.95, env: 0.6, brume: 0x232c49, de: 24, a: 300, lampes: 1, expo: 1.12, etoiles: 1, poussiere: 0x9db0e0 },
};
export const CIEL_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }';
export const CIEL_F = `varying vec3 vD; uniform vec3 haut, milieu, bas, halo, nuage, dir; uniform float t, nuages, etoiles, eclair, disque;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 5; i++){ s += a*n(p); p = p*2.03 + 17.; a *= .5; } return s; }
void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); float s = max(dot(d, dir), 0.);
  vec3 c = mix(bas, milieu, smoothstep(0., .2, y)); c = mix(c, haut, smoothstep(.1, .62, y));
  c += halo * (pow(s, 7.) * .3 + pow(s, 70.) * .55) * (1. - nuages * .4);
  c += halo * smoothstep(.99935, .9996, s) * 5. * disque;
  if (etoiles > .01) { vec2 q = d.xz / (y + .3) * 90.; float e = h(floor(q)); c += etoiles * step(.992, e) * smoothstep(.5, .1, length(fract(q) - .5)) * (.5 + .5 * sin(t * 2. + e * 900.)) * smoothstep(.1, .4, y); }
  vec2 p = d.xz / (y + .16) * vec2(.8, 1.7); float f = fbm(p + t * vec2(.012, .004)), g = fbm(p * 1.4 + dir.xz * .35 + t * vec2(.012, .004));
  float m = smoothstep(1. - nuages, 1.25 - nuages * .55, f + .18) * smoothstep(.015, .2, y);
  vec3 cn = mix(nuage, halo, clamp((f - g) * 2.2 + pow(s, 5.) * .5, 0., 1.)); cn += eclair * vec3(.7, .8, 1.) * smoothstep(.4, .8, f) * 2.;
  c = mix(c, cn, m * .85) + eclair * vec3(.1, .13, .22);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function creerScene(canvas) {
  let soleil;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.08, 2000), camera2 = camera.clone(), vues = [{ camera, x: 0, y: 0, l: 0.5, h: 1 }, { camera: camera2, x: 0.5, y: 0, l: 0.5, h: 1 }], dir = new THREE.Vector3(0, 1, 0);
  const R = creerRendu(canvas, { nom: 'duel', style: STYLE, niveaux: NIVEAUX, surNiveau(Q) { if (soleil) if (soleil.shadow.mapSize.x !== Q.ombre && Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } }, surTaille(l, h) { camera.aspect = l / h; } }), { renderer, Q } = R;
  const U = { haut: { value: new THREE.Color() }, milieu: { value: new THREE.Color() }, bas: { value: new THREE.Color() }, halo: { value: new THREE.Color() }, nuage: { value: new THREE.Color() }, dir: { value: dir }, t: { value: 0 }, nuages: { value: 0.5 }, etoiles: { value: 0 }, eclair: { value: 0 }, disque: { value: 1 } };
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ uniforms: U, vertexShader: CIEL_V, fragmentShader: CIEL_F, side: THREE.BackSide, depthWrite: false })); ciel.frustumCulled = false; scene.add(ciel);
  const pmrem = new THREE.PMREMGenerator(renderer), aPart = new THREE.Scene(); let env = null, A = null, nom = '';
  soleil = new THREE.DirectionalLight(0xffffff, 3); const oc = soleil.shadow.camera; soleil.castShadow = true; oc.near = 1; oc.far = 130; soleil.shadow.bias = -0.0003; soleil.shadow.normalBias = 0.025; soleil.shadow.radius = 2;
  const amb = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(soleil, soleil.target, amb); scene.fog = new THREE.Fog(0xffffff, 40, 400);
  let flash = 0, prochain = 5, calme = false, image = 0; const habiller = () => habillerScene(scene, auto, Q.detail);
  function ambiance(n) {
    if (n === nom || !AMBIANCES[n]) return A; nom = n; A = AMBIANCES[n]; dir.set(...A.soleil).normalize();
    for (const k of ['haut', 'milieu', 'bas', 'halo', 'nuage']) U[k].value.set(A[k]); U.nuages.value = A.nuages; U.etoiles.value = A.etoiles;
    soleil.color.set(A.couleur); soleil.intensity = A.force; amb.color.set(A.ciel); amb.groundColor.set(A.sol); amb.intensity = A.amb; scene.fog.color.set(A.brume); scene.fog.near = A.de; scene.fog.far = A.a; renderer.toneMappingExposure = A.expo;
    U.disque.value = 0; aPart.add(ciel); env?.dispose(); env = pmrem.fromScene(aPart, 0, 0.1, 2000); scene.add(ciel); U.disque.value = 1; scene.environment = env.texture; scene.environmentIntensity = A.env; return A;
  }
  return {
    renderer, scene, camera, camera2, Q, dir, ambiance, moteur: R, regler: R.regler, demarrer: R.demarrer, surveiller: R.surveiller, get A() { return A; }, get niveau() { return R.niveau; },
    foudre() { flash = 1; }, set calme(v) { calme = v; if (v) prochain = Math.max(prochain, 3); },
    // deux : écran partagé, camera à gauche et camera2 à droite
    cadre(deux) { R.taille(); const a = R.L / R.H || 16 / 9; camera.aspect = camera2.aspect = deux ? a / 2 : a; return a; },
    dessiner(dt, centre, rayon, tonnerre, deux = false) {
      U.t.value += dt; if (image++ % 45 === 0) habiller();
      if (nom === 'orage' || flash > 0) { if (nom === 'orage' && !calme) prochain -= dt; if (prochain < 0) { prochain = 5 + Math.random() * 9; flash = 1; tonnerre?.(); } flash = Math.max(0, flash - dt * 2.6); const f = flash > 0 ? flash * (0.55 + 0.45 * Math.sin(flash * 40)) : 0; U.eclair.value = f; amb.intensity = A.amb + f * 3; } else if (U.eclair.value) { U.eclair.value = 0; amb.intensity = A.amb; }
      const p = (rayon * 2) / Q.ombre, x = Math.round(centre.x / p) * p, z = Math.round(centre.z / p) * p; soleil.target.position.set(x, 0, z); soleil.position.set(x, 0, z).addScaledVector(dir, 60); soleil.target.updateMatrixWorld();
      if (oc.right !== rayon) { oc.left = oc.bottom = -rayon; oc.right = oc.top = rayon; oc.updateProjectionMatrix(); }
      camera.updateProjectionMatrix(); camera2.updateProjectionMatrix(); if (deux) R.rendre(scene, vues, dt, { ombreCommune: true }); else R.rendre(scene, camera, dt, { soleil: dir });
    },
    // Pendant le chargement : tout est dessiné une fois, même ce qui est caché (fumée, flamme, balles), avec et sans effets d'image.
    // Sinon la carte graphique prépare ces éléments au premier coup de feu, ou à la baisse de qualité, et l'image se fige.
    prechauffer() { habiller(); R.taille(); camera.updateProjectionMatrix(); R.prechauffer(scene, camera); },
    detruire() { env?.dispose(); pmrem.dispose(); oublierDetails(); R.detruire(); },
  };
}
