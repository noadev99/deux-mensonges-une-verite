// 🏷️ Moteur du plateau : rendu, régie lumière, reflet du sol, qualité automatique.
import * as THREE from '../../golf/vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';
// reflet : taille de l'image miroir du sol (0 = seul le grand écran s'y reflète, presque gratuit)
const NIVEAUX = [{ reflet: 0, public: 0.5, confettis: 160, ombre: 0 }, { reflet: 0, public: 0.75, confettis: 260 }, { reflet: 0.35, public: 1, confettis: 420 }, { reflet: 0.5, public: 1, confettis: 520 }];
const STYLE = { ton: 'Neutral', contraste: 1.08, saturation: 1.06, vignette: 0.3, halo: 0.42, seuil: 1.15, rayonAo: 0.4, teinteO: [0.004, 0, 0.018] };
// Régie : un réglage de lumière par moment de l'émission. led : force du décor lumineux · pour : poursuite sur un candidat
const REGIES = {
  noir: { face: 0.05, amb: 0.12, contre: 0.5, led: 0.25, pour: 0, a: 0x5a4dff, b: 0xff4fa0, fais: 0.4 },
  plateau: { face: 1, amb: 1, contre: 1, led: 1, pour: 0, a: 0x3fd8ff, b: 0xff5fa8, fais: 1 },
  reflexion: { face: 0.82, amb: 0.85, contre: 1.1, led: 0.85, pour: 0, a: 0x3f8dff, b: 0x9a5bff, fais: 0.8 },
  verrou: { face: 0.55, amb: 0.55, contre: 1.2, led: 0.6, pour: 0, a: 0x3f6dff, b: 0x7a4bff, fais: 0.9 },
  suspense: { face: 0.24, amb: 0.3, contre: 1.5, led: 0.3, pour: 0, a: 0x4048ff, b: 0xff2f5e, fais: 1.5 },
  revele: { face: 1.2, amb: 1.1, contre: 1.4, led: 1.4, pour: 0, a: 0xffd45c, b: 0xff8a3c, fais: 1.7 },
  gagnant: { face: 0.6, amb: 0.65, contre: 1.2, led: 1.2, pour: 1, a: 0xffc23d, b: 0xff5fa8, fais: 1.5 },
};
export function creerScene(canvas) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 120); scene.background = new THREE.Color(0x07041a); scene.fog = new THREE.Fog(0x0d0730, 26, 70); let face, miroir, API;
  const M = creerRendu(canvas, { nom: 'prix', style: STYLE, niveaux: NIVEAUX, fond: 0x07041a, surNiveau(Q) {
    face.castShadow = Q.ombre > 0; if (Q.ombre && face.shadow.mapSize.x !== Q.ombre) { face.shadow.mapSize.set(Q.ombre, Q.ombre); face.shadow.map?.dispose(); face.shadow.map = null; }
    if (!Q.reflet) { miroir.rt?.dispose(); miroir.rt = null; miroir.force.value = 0; } else { if (!miroir.rt) miroir.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); miroir.tex.value = miroir.rt.texture; miroir.force.value = 1; } API.surNiveau?.(Q);
  }, surTaille(l, h, r) { camera.aspect = l / h; camera.updateProjectionMatrix(); if (miroir.rt) miroir.rt.setSize(Math.max(8, Math.round(l * r * Q.reflet)), Math.max(8, Math.round(h * r * Q.reflet))); } }), { renderer, Q } = M;
  // lumières : face (ombres), ambiance, deux contre-jours colorés, poursuite
  face = new THREE.DirectionalLight(0xfff1dd, 2.6); const oc = face.shadow.camera; face.position.set(3.5, 11, 11); face.target.position.set(0, 0.6, -0.5); Object.assign(oc, { left: -9.5, right: 9.5, top: 7, bottom: -6, near: 3, far: 28 }); face.shadow.bias = -0.0006; face.shadow.normalBias = 0.03; face.shadow.radius = 3;
  const amb = new THREE.HemisphereLight(0xcfd4ff, 0x3a2360, 1.15), cA = new THREE.DirectionalLight(0x3fd8ff, 1.5), cB = new THREE.DirectionalLight(0xff5fa8, 1.5), pour = new THREE.SpotLight(0xfff0cc, 0, 30, 0.13, 0.55, 0);
  cA.position.set(-9, 6, -7); cB.position.set(9, 6, -7); pour.position.set(1.5, 9.5, 9); scene.add(face, face.target, amb, cA, cB, pour, pour.target);
  // reflets des matières : un petit studio fait de panneaux lumineux
  const pmrem = new THREE.PMREMGenerator(renderer), st = new THREE.Scene(), pan = (c, f, x, y, z, l, h, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f) })); m.position.set(x, y, z); st.add(m); };
  pan(0x140a38, 1, 0, 0, 0, 0.01, 0.01, 0.01); st.background = new THREE.Color(0x120a30); pan(0xffffff, 7, 0, 7, 5, 7, 0.3, 2); pan(0xffffff, 5, -5, 6, 1, 1.4, 0.3, 5); pan(0xffffff, 5, 5, 6, 1, 1.4, 0.3, 5); pan(0x6fd8ff, 3, -8, 2, 0, 0.3, 5, 5); pan(0xff6fb0, 3, 8, 2, 0, 0.3, 5, 5); pan(0xffb84d, 2.2, 0, 3, -8, 9, 4, 0.3);
  const env = pmrem.fromScene(st, 0.03); scene.environment = env.texture; scene.environmentIntensity = 0.6; st.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });

  const U = { t: { value: 0 }, led: { value: 0.2 }, fais: { value: 0.4 }, cA: { value: new THREE.Color(0x5a4dff) }, cB: { value: new THREE.Color(0xff4fa0) }, agite: { value: 0 } };   // partagé avec le décor
  const R = { ...REGIES.noir, cA: new THREE.Color(REGIES.noir.a), cB: new THREE.Color(REGIES.noir.b) }; let but = REGIES.noir, vite = 2, eclat = 0; const c1 = new THREE.Color();
  let image = 0; const habiller = () => habillerScene(scene, auto, Q.detail);
  // miroir du sol
  miroir = { rt: null, cam: new THREE.PerspectiveCamera(), mat: new THREE.Matrix4(), sol: null, tex: { value: null }, force: { value: 0 }, m: { value: null } }; miroir.m.value = miroir.mat;
  const p = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(), BIAIS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function reflet() {
    const S = miroir.sol, c = miroir.cam; if (!S || !miroir.rt) return; camera.updateMatrixWorld();
    p.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(d); up.set(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    miroir.mat.copy(BIAIS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const v = S.map((o) => o.visible), ombre = renderer.shadowMap.autoUpdate; for (const o of S) o.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(miroir.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = ombre; S.forEach((o, i) => { o.visible = v[i]; });
  }
  API = {
    renderer, scene, camera, Q, U, miroir, moteur: M, regler: M.regler, demarrer: M.demarrer, surveiller: M.surveiller, pour, surNiveau: null, get niveau() { return M.niveau; }, fixe: M.fixe,
    regie(nom, vitesse = 2.4) { but = REGIES[nom]; vite = vitesse; }, get regieNom() { return Object.keys(REGIES).find((k) => REGIES[k] === but); },
    eclair(f = 1) { eclat = Math.max(eclat, f); }, viser(x, y, z) { pour.target.position.set(x, y, z); pour.position.set(x * 0.6 + 1.5, 9.5, z + 9); },
    dessiner(dt) {
      M.taille(); if (image++ % 45 === 0) habiller(); U.t.value += dt; const k = 1 - Math.exp(-dt * vite); for (const q of ['face', 'amb', 'contre', 'led', 'pour', 'fais']) R[q] += (but[q] - R[q]) * k; R.cA.lerp(c1.set(but.a), k); R.cB.lerp(c1.set(but.b), k); eclat *= Math.exp(-dt * 4);
      face.intensity = 2.5 * R.face + eclat * 1.6; amb.intensity = 1.1 * R.amb + eclat * 0.8; cA.intensity = cB.intensity = 1.7 * R.contre; cA.color.copy(R.cA); cB.color.copy(R.cB); pour.intensity = 1.7 * R.pour; scene.environmentIntensity = 0.12 + 0.5 * R.amb; U.led.value = R.led + eclat; U.fais.value = R.fais + eclat; U.cA.value.copy(R.cA); U.cB.value.copy(R.cB);
      if (Q.reflet) reflet(); M.rendre(scene, camera, dt);
    },
    // pendant le chargement : tout est dessiné une fois, même ce qui est caché, pour que rien ne se fige en pleine émission
    prechauffer() { habiller(); M.taille(); M.prechauffer(scene, camera, () => { if (Q.reflet) reflet(); }); },
    detruire() { env.dispose(); pmrem.dispose(); miroir.rt?.dispose(); oublierDetails(); scene.traverse((o) => { o.geometry?.dispose?.(); }); M.detruire(); },
  };
  return API;
}
