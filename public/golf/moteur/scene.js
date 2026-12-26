// ⛳ Moteur : rendu, ciel, lumière, ombres, effets d'image et qualité automatique.
import * as THREE from '../vendor/three.js';

// 0 = ordinateur modeste … 3 = confortable
const QUALITES = [
  { ratio: 0.75, ombre: 1024, herbe: 0, post: false },
  { ratio: 1, ombre: 1024, herbe: 3500, post: false },
  { ratio: 1.25, ombre: 2048, herbe: 8000, post: true },
  { ratio: 1.75, ombre: 2048, herbe: 14000, post: true },
];
export function creerScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.6;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 2500);
  const soleilDir = new THREE.Vector3(0.55, 0.62, 0.42).normalize();

  // ciel atmosphérique avec nuages ; il sert aussi d'éclairage ambiant (comme une image HDRI)
  const ciel = new THREE.Sky(); ciel.scale.setScalar(2000);
  const u = ciel.material.uniforms;
  u.rayleigh.value = 1.15; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8; u.sunPosition.value.copy(soleilDir);
  if (u.cloudCoverage) { u.cloudCoverage.value = 0.46; u.cloudDensity.value = 0.55; u.cloudElevation.value = 0.55; u.cloudSpeed.value = 0.00004; }
  const pmrem = new THREE.PMREMGenerator(renderer), sceneCiel = new THREE.Scene();
  if (u.showSunDisc) u.showSunDisc.value = 0;
  sceneCiel.add(ciel);
  const env = pmrem.fromScene(sceneCiel, 0, 1, 3000);
  scene.environment = env.texture; scene.environmentIntensity = 0.3;
  if (u.showSunDisc) u.showSunDisc.value = 1;
  scene.add(ciel);
  scene.fog = new THREE.Fog(0xa9cbe6, 180, 1300);

  const soleil = new THREE.DirectionalLight(0xffedcc, 2.7);
  soleil.castShadow = true;
  const oc = soleil.shadow.camera; oc.near = 1; oc.far = 260;
  soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.05;
  scene.add(soleil, soleil.target, new THREE.HemisphereLight(0xcfe8ff, 0x6f9a4a, 0.45));

  let composer = null, niveau = -1, L = 0, H = 0;
  const Q = { herbe: 0 };
  function regler(n) {
    n = Math.max(0, Math.min(3, n)); if (n === niveau) return;
    niveau = n; Object.assign(Q, QUALITES[n]);
    if (soleil.shadow.mapSize.x !== Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; }
    composer?.dispose(); composer = null;
    if (Q.post) {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.06, 0.35, 2.4));
      composer.addPass(new THREE.OutputPass());
      composer.addPass(new THREE.SMAAPass());
    }
    L = 0;
  }
  let nMesure = 0;   // la taille de l'écran change rarement : on ne la relit que toutes les 12 images
  function taille() {
    if (L && ++nMesure % 12) return;
    const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (l === L && h === H) return;
    L = l; H = h;
    renderer.setPixelRatio(Math.min(Q.ratio, Math.max(1, devicePixelRatio || 1) * (Q.ratio < 1 ? Q.ratio : 1)));
    renderer.setSize(l, h, false);
    composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(l, h);
    camera.aspect = l / h; camera.updateProjectionMatrix();
  }
  // si l'ordinateur peine pendant deux secondes, on allège l'image
  let somme = 0, nb = 0;
  function surveiller(dt) {
    if (dt > 0.25) return false;                       // onglet en pause : ne compte pas
    somme += dt; nb++;
    if (somme < 2) return false;
    const moyen = somme / nb; somme = 0; nb = 0;
    if (moyen > 1 / 40 && niveau > 0) { regler(niveau - 1); return true; }
    return false;
  }
  return {
    THREE, renderer, scene, camera, soleilDir, Q,
    get niveau() { return niveau; }, regler, surveiller,
    // la zone d'ombre suit l'action : elle reste nette sans couvrir tout le parcours
    ombre(centre, rayon) {
      const t = (rayon * 2) / Q.ombre, x = Math.round(centre.x / t) * t, z = Math.round(centre.z / t) * t;
      soleil.target.position.set(x, centre.y, z);
      soleil.position.copy(soleil.target.position).addScaledVector(soleilDir, 130);
      if (oc.right !== rayon) { oc.left = oc.bottom = -rayon; oc.right = oc.top = rayon; oc.updateProjectionMatrix(); }
    },
    dessiner(t) { taille(); if (u.time) u.time.value = t; ciel.position.copy(camera.position); if (composer) composer.render(); else renderer.render(scene, camera); },
    detruire() { composer?.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
