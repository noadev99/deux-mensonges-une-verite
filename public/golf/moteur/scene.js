// ⛳ Moteur : rendu, ciel, lumière, ombres, effets d'image et qualité automatique.
import * as THREE from '../vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';

const NIVEAUX = [{ herbe: 0, ombre: 1024 }, { herbe: 4000 }, { herbe: 8000, ombre: 2048 }, { herbe: 14000 }];
const STYLE = { ton: 'ACESFilmic', contraste: 1.05, saturation: 1.1, vignette: 0.24, halo: 0.35, seuil: 1.5, rayonAo: 0.7, rayons: 0.42, teinteH: [0.012, 0.006, -0.006], teinteO: [-0.004, 0.002, 0.012] };
export function creerScene(canvas) {
  let soleil;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 2500);
  const soleilDir = new THREE.Vector3(0.55, 0.62, 0.42).normalize();

  const R = creerRendu(canvas, { nom: 'golf', style: STYLE, niveaux: NIVEAUX, surNiveau(Q) { if (soleil) if (soleil.shadow.mapSize.x !== Q.ombre && Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } }, surTaille(l, h) { camera.aspect = l / h; camera.updateProjectionMatrix(); } }), { renderer, Q } = R; renderer.toneMappingExposure = 0.62;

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

  soleil = new THREE.DirectionalLight(0xffedcc, 2.7);
  soleil.castShadow = true;
  const oc = soleil.shadow.camera; oc.near = 1; oc.far = 260;
  soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.05;
  scene.add(soleil, soleil.target, new THREE.HemisphereLight(0xcfe8ff, 0x6f9a4a, 0.45));

  let image = 0, chaud = false; const habiller = () => habillerScene(scene, auto, Q.detail);
  return {
    THREE, renderer, scene, camera, soleilDir, Q,
    moteur: R, get niveau() { return R.niveau; }, regler: R.regler, surveiller: R.surveiller, demarrer: R.demarrer,
    // la zone d'ombre suit l'action : elle reste nette sans couvrir tout le parcours
    ombre(centre, rayon) {
      const t = (rayon * 2) / Q.ombre, x = Math.round(centre.x / t) * t, z = Math.round(centre.z / t) * t;
      soleil.target.position.set(x, centre.y, z);
      soleil.position.copy(soleil.target.position).addScaledVector(soleilDir, 130);
      if (oc.right !== rayon) { oc.left = oc.bottom = -rayon; oc.right = oc.top = rayon; oc.updateProjectionMatrix(); }
    },
    dessiner(t) { if (u.time) u.time.value = t; ciel.position.copy(camera.position); if (image++ % 45 === 0) habiller(); if (!chaud) { chaud = true; R.taille(); R.prechauffer(scene, camera); } R.rendre(scene, camera, 0.016, { soleil: soleilDir }); },
    detruire() { env.dispose(); pmrem.dispose(); oublierDetails(); R.detruire(); },
  };
}
