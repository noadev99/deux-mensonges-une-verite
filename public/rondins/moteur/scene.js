// 🪵 Scène des Rondins (et de la plage, du Funambule, du Démineur) : ciel et ambiances, soleil, ombres. L'image est dessinée par le moteur commun.
import * as THREE from '../../golf/vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';
import { VENT, oublierNature } from '../../moteur/nature.js';
export const AMBIANCES = {
  jour: { fond: 0x2f8ff0, soleil: [-0.45, 0.8, 0.42], couleur: 0xfff1d6, force: 2.7, haut: 0x2f7fe0, milieu: 0x7cc4ff, bas: 0xe3f6ff, halo: 0xfff4d0, nuage: 0xffffff, ombreN: 0x9fc3ee, nuages: 0.4, ciel: 0xd8ecff, sol: 0xb9c9a0, amb: 1.15, env: 0.35, brume: 0xbfe2ff, expo: 0.98, etoiles: 0 },
  couchant: { fond: 0xd9548a, soleil: [-0.7, 0.5, 0.45], couleur: 0xffc48a, force: 3.3, haut: 0x5b4bb0, milieu: 0xff8f8a, bas: 0xffd99a, halo: 0xffdc9a, nuage: 0xffe0cf, ombreN: 0xc9789f, nuages: 0.5, ciel: 0xffd2c4, sol: 0x9a6f8f, amb: 1.1, env: 0.35, brume: 0xffb79a, expo: 0.98, etoiles: 0.15 },
  bonbon: { fond: 0x9a7bf0, soleil: [0.4, 0.8, 0.45], couleur: 0xfff0f4, force: 2.9, haut: 0x5a8bf0, milieu: 0xc9a4ff, bas: 0xffd6ec, halo: 0xffffff, nuage: 0xfff1fa, ombreN: 0xd9a4dc, nuages: 0.45, ciel: 0xf4dcff, sol: 0xd9a8c4, amb: 1.2, env: 0.35, brume: 0xf3c9f0, expo: 0.96, etoiles: 0 },
  nuit: { fond: 0x1b2470, soleil: [0.35, 0.8, 0.45], couleur: 0xcfe0ff, force: 2.7, haut: 0x0b1240, milieu: 0x2a3b8f, bas: 0x7a6fd0, halo: 0xdfe8ff, nuage: 0x8f9be8, ombreN: 0x3a4090, nuages: 0.4, ciel: 0x8ea4ff, sol: 0x5a4a90, amb: 1.7, env: 0.5, brume: 0x5a5fc0, expo: 1.1, etoiles: 1 },
};
const CIEL_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }';
const CIEL_F = `varying vec3 vD; uniform vec3 haut, milieu, bas, fond, halo, nuage, dir; uniform float t, nuages, etoiles, disque;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a*n(p); p = p*2.03 + 17.; a *= .5; } return s; }
void main(){ vec3 d = normalize(vD); float y = d.y, s = max(dot(d, dir), 0.);
  vec3 c = mix(fond, bas, smoothstep(-.75, -.04, y)); c = mix(c, milieu, smoothstep(-.02, .22, y)); c = mix(c, haut, smoothstep(.1, .75, y));
  c += halo * (pow(s, 9.) * .22 + pow(s, 90.) * .5) + halo * smoothstep(.9988, .9992, s) * 4. * disque;
  if (etoiles > .01 && y > 0.) { vec2 q = d.xz / (y + .3) * 70.; float e = h(floor(q)); c += etoiles * step(.99, e) * smoothstep(.5, .1, length(fract(q) - .5)) * (.6 + .4 * sin(t * 2. + e * 900.)) * smoothstep(.02, .3, y); }
  if (y > .03) { vec2 p = d.xz / (abs(y) + .22) * vec2(1., 1.6); float f = fbm(p + t * vec2(.01, .003)); c = mix(c, nuage, smoothstep(1. - nuages, 1.2 - nuages * .5, f + .18) * smoothstep(.03, .25, y) * .75); }
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// style : étalonnage propre au jeu (voir moteur/rendu.js) · champ : demi-largeur couverte par les ombres
export function creerScene(canvas, { nom: jeu = 'rondins', style = {}, matiere = auto, champ = 11.5 } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.3, 1200), dir = new THREE.Vector3(0, 1, 0);
  const soleil = new THREE.DirectionalLight(0xffffff, 3), oc = soleil.shadow.camera; soleil.castShadow = true; oc.near = 5; oc.far = 70; oc.left = oc.bottom = -champ; oc.right = oc.top = champ; soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.03; soleil.shadow.radius = 3;
  const R = creerRendu(canvas, { nom: jeu, style, surNiveau(Q) { if (soleil.shadow.mapSize.x !== Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } }, surTaille(l, h) { camera.aspect = l / h; camera.updateProjectionMatrix(); } }), { renderer, Q } = R;
  const U = { t: { value: 0 }, nuages: { value: 0.4 }, etoiles: { value: 0 }, disque: { value: 1 }, dir: { value: dir } }; for (const k of ['haut', 'milieu', 'bas', 'fond', 'halo', 'nuage']) U[k] = { value: new THREE.Color() };
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(600, 40, 28), new THREE.ShaderMaterial({ uniforms: U, vertexShader: CIEL_V, fragmentShader: CIEL_F, side: THREE.BackSide, depthWrite: false })); ciel.frustumCulled = false; scene.add(ciel);
  const pmrem = new THREE.PMREMGenerator(renderer), aPart = new THREE.Scene(); let env = null, A = null, nom = '', image = 0;
  const amb = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(soleil, soleil.target, amb); scene.fog = new THREE.Fog(0xffffff, 60, 320);
  function ambiance(n) {
    if (n === nom || !AMBIANCES[n]) return A; nom = n; A = AMBIANCES[n]; dir.set(...A.soleil).normalize();
    for (const k of ['haut', 'milieu', 'bas', 'fond', 'halo', 'nuage']) U[k].value.set(A[k]); U.nuages.value = A.nuages; U.etoiles.value = A.etoiles;
    soleil.color.set(A.couleur); soleil.intensity = A.force; amb.color.set(A.ciel); amb.groundColor.set(A.sol); amb.intensity = A.amb; scene.fog.color.set(A.brume); renderer.toneMappingExposure = A.expo; soleil.position.copy(dir).multiplyScalar(32);
    U.disque.value = 0; aPart.add(ciel); env?.dispose(); env = pmrem.fromScene(aPart, 0, 0.1, 1200); scene.add(ciel); U.disque.value = 1; scene.environment = env.texture; scene.environmentIntensity = A.env; return A;
  }
  const habiller = () => habillerScene(scene, matiere, Q.detail);
  return {
    renderer, scene, camera, Q, dir, soleil, ambiance, habiller, moteur: R, regler: R.regler, taille: R.taille, surveiller: R.surveiller, get A() { return A; }, get niveau() { return R.niveau; }, get hauteur() { return R.hauteur; },
    // force : qualité demandée par l'adresse ; sinon l'appareil choisit
    demarrer(force) { R.demarrer(force); },
    // ce qui apparaît en cours de partie (un joueur qui arrive, une nouvelle arène) reçoit aussi sa matière
    dessiner(dt) { U.t.value += dt; VENT.value += dt; if (image++ % 45 === 0) habiller(); R.rendre(scene, camera, dt, { soleil: dir }); },
    prechauffer() { habiller(); R.prechauffer(scene, camera); },
    detruire() { env?.dispose(); pmrem.dispose(); scene.traverse((o) => { o.geometry?.dispose?.(); }); oublierDetails(); oublierNature(); R.detruire(); },
  };
}
