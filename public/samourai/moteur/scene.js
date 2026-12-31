// ⚔️ Rendu du jardin : ciel, soleil bas, brume au ras du sol, sol mouillé qui reflète la scène.
// ACES, contraste, vignettage, grain, halo et rayons de soleil viennent du moteur commun (public/moteur/rendu.js), réglés par STYLE ci-dessous.
import * as THREE from '../../golf/vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';

// ─── Réglages d'intensité ───
export const STYLE = {
  ton: 'ACESFilmic', contraste: 1.12, saturation: 1.0, vignette: 0.42, grain: 0.028,   // étalonnage
  halo: 0.62, seuil: 1.15,                                                              // bloom des lanternes et des étincelles
  rayons: 0.62,                                                                         // rayons de soleil
  rayonAo: 0.45, ao: 1, teinteH: [0.028, 0.006, -0.02], teinteO: [0.004, -0.002, 0.012],
};
export const REFLET = 0.92;                                                             // force des reflets du sol mouillé (0 = sec)
export const BRUME = 0.5;                                                               // brouillard au ras du sol
const NIVEAUX = [{ reflet: 0, petales: 0.35, ombre: 1024, detail: 1 }, { reflet: 0.34, petales: 0.55 }, { reflet: 0.45, petales: 0.8, ombre: 2048 }, { reflet: 0.6, petales: 1, ombre: 4096 }];

export const AMBIANCES = {
  couchant: { soleil: [0.9, 0.2, -0.36], couleur: 0xffa868, force: 5.0, haut: 0x2c2f5e, milieu: 0xc4573f, bas: 0xffa552, halo: 0xffc27a, nuage: 0xff7d55, nuages: 0.52, ciel: 0x8f9cc8, sol: 0x6b4a3a, amb: 1.0, env: 0.55, brume: 0xd08a62, de: 34, a: 420, lampes: 0.75, expo: 0.92, etoiles: 0.05, basse: 1 },
  crepuscule: { soleil: [0.88, 0.34, -0.42], couleur: 0xa9b0e0, force: 1.7, haut: 0x0c1030, milieu: 0x3a3558, bas: 0xc9684a, halo: 0xffa27a, nuage: 0x7a4a5a, nuages: 0.5, ciel: 0x5b6a9c, sol: 0x4a3230, amb: 1.05, env: 0.65, brume: 0x5a4a5e, de: 26, a: 330, lampes: 1.5, expo: 1.12, etoiles: 0.9, basse: 1.1 },
  aube: { soleil: [0.86, 0.3, -0.48], couleur: 0xffc98a, force: 4.0, haut: 0x5d7fa8, milieu: 0xe0a98c, bas: 0xffdca6, halo: 0xffe6bd, nuage: 0xffc7a3, nuages: 0.42, ciel: 0xb9c3dc, sol: 0x80604e, amb: 1.05, env: 0.6, brume: 0xe3bf9f, de: 12, a: 190, lampes: 0.5, expo: 0.86, etoiles: 0, basse: 1.9 },
};
const CIEL_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }';
const CIEL_F = `varying vec3 vD; uniform vec3 haut, milieu, bas, halo, nuage, dir; uniform float t, nuages, etoiles, disque;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 6; i++){ s += a*n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.; a *= .5; } return s; }
void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); float s = max(dot(d, dir), 0.);
  float q = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(dir.xz));
  vec3 b = mix(mix(bas, milieu, .55), bas, q * q); vec3 c = mix(b, milieu, smoothstep(0., .22, y)); c = mix(c, haut, smoothstep(.12, .7, y + (1. - q) * .12));
  c += halo * (pow(s, 5.) * .32 + pow(s, 60.) * .7);
  c += halo * smoothstep(.9989, .99935, s) * 7. * disque;
  if (etoiles > .01) { vec2 k = d.xz / (y + .3) * 90.; float e = h(floor(k)); c += etoiles * step(.992, e) * smoothstep(.5, .1, length(fract(k) - .5)) * (.5 + .5 * sin(t * 2. + e * 900.)) * smoothstep(.15, .5, y); }
  vec2 p = d.xz / (y + .12) * vec2(.55, 1.5) + t * vec2(.006, .002); float f = fbm(p + fbm(p * .7) * .8), g = fbm(p * 1.3 + dir.xz * .3 + 4.);
  float m = smoothstep(1. - nuages, 1.2 - nuages * .5, f + .2) * smoothstep(.02, .16, y) * smoothstep(.95, .5, y);
  vec3 cn = mix(nuage * .55, nuage, clamp(f * 1.6 - .4, 0., 1.)); cn += halo * pow(s, 4.) * clamp((f - g) * 2. + .5, 0., 1.) * 1.1;
  c = mix(c, cn, m * .82); gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Brume : le brouillard de Three.js gagne une couche basse, plus dense au ras du sol. Remis comme avant à la fermeture.
const K = THREE.ShaderChunk, AVANT = { v: K.fog_vertex, pv: K.fog_pars_vertex, f: K.fog_fragment, pf: K.fog_pars_fragment };
function brumer() {
  K.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogW;\n#endif';
  K.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogW = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;\n#endif';
  K.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW;\n#ifdef FOG_EXP2\n uniform float fogDensity;\n#else\n uniform float fogNear; uniform float fogFar;\n#endif\n#endif';
  K.fog_fragment = `#ifdef USE_FOG
    { float d = smoothstep(fogNear, fogFar, vFogDepth); vec2 w = vFogW.xz; float n = .62 + .38 * sin(w.x * .31 + sin(w.y * .23) * 2.) * sin(w.y * .37 + sin(w.x * .17) * 2.);
      float b = exp(-max(vFogW.y, 0.) * 1.15) * (1. - exp(-max(vFogDepth - 1.5, 0.) * ${(0.075 * 1).toFixed(4)})) * n * ${BRUME.toFixed(3)} * clamp(40. / fogNear, .8, 2.2);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(1. - (1. - d) * (1. - b), 0., 1.)); }
  #endif`;
}
const debrumer = () => { K.fog_vertex = AVANT.v; K.fog_pars_vertex = AVANT.pv; K.fog_fragment = AVANT.f; K.fog_pars_fragment = AVANT.pf; };

export const SANS_REFLET = 3;   // calque des objets que le sol ne reflète pas (herbe, pétales au sol, brume)

export function creerScene(canvas) {
  brumer();
  let soleil, cible = null; const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 1500), dir = new THREE.Vector3(1, 0.3, 0).normalize(); camera.layers.enable(SANS_REFLET); const camera2 = camera.clone();   // la seconde caméra sert à l'écran partagé
  const refl = { tReflet: { value: null }, mReflet: { value: new THREE.Matrix4() }, fReflet: { value: 0 }, dir: { value: dir }, tVent: { value: 0 } };
  const R = creerRendu(canvas, { nom: 'samourai', style: STYLE, niveaux: NIVEAUX, surTaille(l, h) { camera.aspect = l / h; preparer(); },
    surNiveau(Q) { preparer(); if (soleil && Q.ombre && soleil.shadow.mapSize.x !== Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } } }), { renderer, Q } = R;
  const U = { haut: { value: new THREE.Color() }, milieu: { value: new THREE.Color() }, bas: { value: new THREE.Color() }, halo: { value: new THREE.Color() }, nuage: { value: new THREE.Color() }, dir: { value: dir }, t: { value: 0 }, nuages: { value: 0.5 }, etoiles: { value: 0 }, disque: { value: 1 } };
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ uniforms: U, vertexShader: CIEL_V, fragmentShader: CIEL_F, side: THREE.BackSide, depthWrite: false })); ciel.frustumCulled = false; scene.add(ciel);
  const pmrem = new THREE.PMREMGenerator(renderer), aPart = new THREE.Scene(); let env = null, A = null, nom = '', image = 0;
  soleil = new THREE.DirectionalLight(0xffffff, 3); const oc = soleil.shadow.camera; soleil.castShadow = true; oc.near = 1; oc.far = 90; soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.02; soleil.shadow.radius = 2.4;
  const amb = new THREE.HemisphereLight(0xffffff, 0x888888, 1), contre = new THREE.DirectionalLight(0xffffff, 0); scene.add(soleil, soleil.target, amb, contre); scene.fog = new THREE.Fog(0xffffff, 40, 400);
  if (Q.ombre) soleil.shadow.mapSize.set(Q.ombre, Q.ombre);
  const habiller = () => habillerScene(scene, auto, Q.detail);

  // ─── Reflets planaires : la scène est dessinée une seconde fois, vue de sous le sol, puis lue par la matière de la pierre ───
  function preparer() { cible?.dispose(); cible = null; const k = Q?.reflet; if (!k || !R) { refl.fReflet.value = 0; return; } cible = new THREE.WebGLRenderTarget(Math.max(2, Math.round(R.L * renderer.getPixelRatio() * k) || 640), Math.max(2, Math.round(R.H * renderer.getPixelRatio() * k) || 360), { type: THREE.HalfFloatType }); refl.tReflet.value = cible.texture; refl.fReflet.value = REFLET; }
  const mir = new THREE.PerspectiveCamera(), vue = new THREE.Vector3(), haut = new THREE.Vector3(), caches = [];
  function miroir(camera) {
    if (!cible && Q.reflet) preparer(); if (!cible) return; camera.updateMatrixWorld(); camera.getWorldDirection(vue); haut.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mir.position.set(camera.position.x, -camera.position.y, camera.position.z); mir.up.set(haut.x, -haut.y, haut.z).negate(); vue.set(vue.x, -vue.y, vue.z).add(mir.position); mir.lookAt(vue);
    mir.projectionMatrix.copy(camera.projectionMatrix); mir.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mir.updateMatrixWorld(); mir.matrixWorldInverse.copy(mir.matrixWorld).invert();
    refl.mReflet.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
    const o = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = image > 1 ? false : o; for (const s of API.sols) if (s.visible) { s.visible = false; caches.push(s); } renderer.setRenderTarget(cible); renderer.clear(); renderer.render(scene, mir); renderer.setRenderTarget(null); for (const s of caches) s.visible = true; caches.length = 0; renderer.shadowMap.autoUpdate = o;
  }

  function ambiance(n) {
    if (n === nom || !AMBIANCES[n]) return A; nom = n; A = AMBIANCES[n]; dir.set(...A.soleil).normalize();
    for (const k of ['haut', 'milieu', 'bas', 'halo', 'nuage']) U[k].value.set(A[k]); U.nuages.value = A.nuages; U.etoiles.value = A.etoiles;
    soleil.color.set(A.couleur); soleil.intensity = A.force; amb.color.set(A.ciel); amb.groundColor.set(A.sol); amb.intensity = A.amb; contre.color.set(A.ciel); contre.intensity = 0.55; contre.position.set(-dir.x, 0.8, 0.9); scene.fog.color.set(A.brume); scene.fog.near = A.de; scene.fog.far = A.a; renderer.toneMappingExposure = A.expo;
    U.disque.value = 0; aPart.add(ciel); env?.dispose(); env = pmrem.fromScene(aPart, 0, 0.1, 2000); scene.add(ciel); U.disque.value = 1; scene.environment = env.texture; scene.environmentIntensity = A.env; return A;
  }
  const vues = [{ x: 0, y: 0, l: 0.5, h: 1 }, { x: 0.5, y: 0, l: 0.5, h: 1 }];
  const API = {
    renderer, scene, camera, camera2, Q, dir, refl, ambiance, sols: [], moteur: R, regler: R.regler, demarrer: R.demarrer, surveiller: R.surveiller, get A() { return A; }, get niveau() { return R.niveau; },
    // deux : écran partagé, camera à gauche et camera2 à droite
    cadre(deux) { R.taille(); const a = R.L / R.H || 16 / 9; camera.aspect = camera2.aspect = deux ? a / 2 : a; return a; },
    dessiner(dt, centre, rayon, deux = false) {
      U.t.value += dt; refl.tVent.value += dt; if (image++ % 45 === 0) habiller();
      const p = (rayon * 2) / (Q.ombre || 1024), x = Math.round(centre.x / p) * p, z = Math.round(centre.z / p) * p; soleil.target.position.set(x, 0, z); soleil.position.set(x, 0, z).addScaledVector(dir, 45); soleil.target.updateMatrixWorld();
      if (oc.right !== rayon) { oc.left = oc.bottom = -rayon; oc.right = oc.top = rayon; oc.updateProjectionMatrix(); }
      API.cadre(deux); camera.updateProjectionMatrix(); if (!deux) { miroir(camera); R.rendre(scene, camera, dt, { soleil: dir }); return; }
      camera2.updateProjectionMatrix(); vues[0].camera = camera; vues[1].camera = camera2; R.rendre(scene, vues, dt, { avant: (v) => miroir(v.camera), ombreCommune: true });
    },
    prechauffer() { habiller(); R.taille(); camera.updateProjectionMatrix(); miroir(camera); R.prechauffer(scene, camera, () => miroir(camera)); },
    detruire() { cible?.dispose(); env?.dispose(); pmrem.dispose(); oublierDetails(); R.detruire(); debrumer(); },
  };
  return API;
}
