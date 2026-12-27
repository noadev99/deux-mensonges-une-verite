// 🏎️ Moteur : rendu, ciel, soleil, ombres, écran partagé et qualité automatique.
import * as THREE from '../../golf/vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';

const NIVEAUX = [{ nature: 0.35, ombre: 0, ratio: 0.85 }, { nature: 0.6, ratio: 1.25 }, { nature: 0.85, ratio: 1.25, ombre: 1024 }, { nature: 1, ratio: 1.5 }];
const STYLE = { ton: 'Neutral', contraste: 1.08, saturation: 1.08, vignette: 0.16, halo: 0.3, seuil: 1.25, rayonAo: 0.7, ao: 0.9, teinteO: [0, 0.002, 0.012] };
const CIELS = {
  campagne: { soleil: [0.5, 0.72, 0.35], couleur: 0xfff0d2, force: 2.9, brume: 0xa6cdea, de: 260, a: 1150, ciel: 0xbfe2ff, sol: 0x6f9a4a, ray: 1.1 },
  desert: { soleil: [-0.6, 0.5, 0.3], couleur: 0xffdba6, force: 3.1, brume: 0xe8bf88, de: 230, a: 1050, ciel: 0xffe9c9, sol: 0xc99a5a, ray: 1.7 },
  port: { soleil: [0.35, 0.6, -0.6], couleur: 0xfff3dd, force: 2.9, brume: 0xa9d8ee, de: 280, a: 1200, ciel: 0xcdeeff, sol: 0x4f9dbb, ray: 0.9 },
  neige: { soleil: [-0.45, 0.5, -0.45], couleur: 0xffe9d6, force: 2.35, brume: 0xc2d6ee, de: 180, a: 900, ciel: 0xd6e8ff, sol: 0xb9c9e0, ray: 0.8 },
};
export function creerScene(canvas) {
  let soleil;
  const R = creerRendu(canvas, { nom: 'kart', style: STYLE, niveaux: NIVEAUX, surNiveau(Q) { if (!soleil) return; soleil.castShadow = !!Q.ombre; if (soleil.shadow.mapSize.x !== Q.ombre && Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } } }), { renderer, Q } = R; renderer.toneMappingExposure = 0.62; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), dir = new THREE.Vector3(0.5, 0.7, 0.4).normalize();
  const ciel = new THREE.Sky(); ciel.scale.setScalar(1800); const u = ciel.material.uniforms;
  u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
  if (u.cloudCoverage) { u.cloudCoverage.value = 0.44; u.cloudDensity.value = 0.6; u.cloudElevation.value = 0.5; u.cloudSpeed.value = 0.00006; }
  const pmrem = new THREE.PMREMGenerator(renderer), aPart = new THREE.Scene(); let env = null;
  soleil = new THREE.DirectionalLight(0xffffff, 3); const oc = soleil.shadow.camera; soleil.castShadow = true; oc.near = 1; oc.far = 260; soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.06;
  const ambiance = new THREE.HemisphereLight(0xffffff, 0x888888, 0.55); scene.add(ciel, soleil, soleil.target, ambiance);
  function theme(nom) {
    const C = CIELS[nom] || CIELS.campagne; dir.set(...C.soleil).normalize(); u.sunPosition.value.copy(dir); u.rayleigh.value = C.ray;
    soleil.color.set(C.couleur); soleil.intensity = C.force; ambiance.color.set(C.ciel); ambiance.groundColor.set(C.sol); scene.fog = new THREE.Fog(C.brume, C.de, C.a);
    if (u.showSunDisc) u.showSunDisc.value = 0; aPart.add(ciel); env?.dispose(); env = pmrem.fromScene(aPart, 0, 1, 3000); scene.add(ciel); if (u.showSunDisc) u.showSunDisc.value = 1;
    scene.environment = env.texture; scene.environmentIntensity = 0.26;
  }
  const taillePt = { value: 600 }; let image = 0, chaud = false; const habiller = () => habillerScene(scene, auto, Q.detail);
  function ombrer(c, r) {
    const t = (r * 2) / Q.ombre, x = Math.round(c.x / t) * t, z = Math.round(c.z / t) * t; soleil.target.position.set(x, c.y, z); soleil.position.copy(soleil.target.position).addScaledVector(dir, 120); soleil.target.updateMatrixWorld();
    if (oc.right !== r) { oc.left = oc.bottom = -r; oc.right = oc.top = r; oc.updateProjectionMatrix(); }
  }
  return {
    renderer, scene, Q, dir, taillePt, theme, moteur: R, regler: R.regler, demarrer: R.demarrer, surveiller: R.surveiller, get niveau() { return R.niveau; },
    // vues : [{ camera, x, y, l, h (0…1), centre, avant() }]
    dessiner(vues, t) {
      if (u.time) u.time.value = t; const grand = vues.length < 3 ? 46 : 32; if (image++ % 45 === 0) habiller();
      if (!chaud) { chaud = true; if (Q.ombre) { ombrer(vues[0].centre, grand); renderer.shadowMap.needsUpdate = true; } R.prechauffer(scene, vues[0].camera); }
      R.rendre(scene, vues, 0.016, { avant(v, a, haut) { if (v.camera.aspect !== a) v.camera.aspect = a; v.camera.updateProjectionMatrix(); taillePt.value = haut * 0.9; v.avant?.(); ciel.position.copy(v.camera.position); if (Q.ombre) { ombrer(v.centre, grand); renderer.shadowMap.needsUpdate = true; } } });
    },
    detruire() { env?.dispose(); pmrem.dispose(); oublierDetails(); R.detruire(); },
  };
}
