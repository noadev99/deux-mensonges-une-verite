// 🎥 Le rendu du plateau : reflet plan du sol, halo (UnrealBloomPass à seuil réglé), étalonnage de cinéma et qualité automatique.
import * as THREE from '../../golf/vendor/three.js';

// 0 : image directe, pour un ordinateur ancien · 3 : tous les effets. reflet, halo : taille de ces images par rapport à l'écran.
export const NIVEAUX = [
  { ratio: 1, effets: false, halo: 0, msaa: 0, ombre: 0, reflet: 0, matiere: 0, foule: 0.4, poussiere: 0, confettis: 260 },
  { ratio: 1.25, effets: false, halo: 0, msaa: 0, ombre: 1024, reflet: 0.3, matiere: 1, foule: 0.7, poussiere: 260, confettis: 420 },
  { ratio: 1.25, effets: true, halo: 0.5, msaa: 2, ombre: 1024, reflet: 0.4, matiere: 1, foule: 1, poussiere: 520, confettis: 900 },
  { ratio: 1.6, effets: true, halo: 0.5, msaa: 4, ombre: 2048, reflet: 0.5, matiere: 2, foule: 1, poussiere: 900, confettis: 1500 },
];

// ─── Étalonnage : ACES, contraste, teinte des ombres et des lumières, vignette légère, grain fin ───
const PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FIN = `varying vec2 vUv; uniform sampler2D image; uniform vec2 taille; uniform float expo, contraste, satur, vignette, grain, t, voile; uniform vec3 froid, chaud;
  vec3 aces(vec3 c){ c *= expo / .6; c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
  float alea(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec2 q = vUv - .5; float r2 = dot(q, q); vec2 d = q * r2 * .0045;                       // très légère frange de couleur dans les coins, comme un vrai objectif
    vec3 c = vec3(texture2D(image, vUv + d).r, texture2D(image, vUv).g, texture2D(image, vUv - d).b); if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.);
    c = pow(aces(max(c, 0.)), vec3(1. / 2.2)); float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, satur); c = mix(c, c * c * (3. - 2. * c), contraste); c += froid * (1. - l) * (1. - l) + chaud * l * l;
    c *= 1. - vignette * smoothstep(.1, .62, r2 * 1.35); c *= 1. - voile;
    c += (alea(gl_FragCoord.xy + t * 61.7) + alea(gl_FragCoord.xy * 1.37 - t * 17.3) - 1.) * grain * (1. - .6 * l);
    gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;
function passeFinale() {
  const m = new THREE.ShaderMaterial({ vertexShader: PLEIN, fragmentShader: FIN, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { image: { value: null }, taille: { value: new THREE.Vector2(1, 1) }, expo: { value: 1 }, contraste: { value: 0.16 }, satur: { value: 1.12 }, vignette: { value: 0.34 }, grain: { value: 0.022 }, t: { value: 0 }, voile: { value: 0 }, froid: { value: new THREE.Vector3(0.004, 0.0, 0.022) }, chaud: { value: new THREE.Vector3(0.016, 0.008, -0.006) } } });
  const carre = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), plate = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); carre.frustumCulled = false;
  return { enabled: true, needsSwap: false, clear: false, renderToScreen: true, u: m.uniforms, setSize(x, y) { m.uniforms.taille.value.set(x, y); }, dispose() { m.dispose(); carre.geometry.dispose(); }, render(r, ecrit, lu) { m.uniforms.image.value = lu.texture; r.setRenderTarget(this.renderToScreen ? null : ecrit); r.render(carre, plate); } };
}

const memoire = { lire: () => { try { return JSON.parse(sessionStorage.getItem('gfx:battle')); } catch { return null; } }, ecrire: (v) => { try { sessionStorage.setItem('gfx:battle', JSON.stringify(v)); } catch { /* navigation privée */ } } };

export function creerRendu(canvas, scene, camera, { surNiveau, surTaille } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const flottant = !!renderer.extensions.get('EXT_color_buffer_float') || !!renderer.extensions.get('EXT_color_buffer_half_float'), plafond = renderer.capabilities.maxSamples || 0, Q = {};
  let niveau = -1, L = 0, H = 0, mesure = 0, echelle = 1, t = 0, compo = null, halo = null, fin = null;

  // ─── Reflet plan : la scène vue dans le miroir du sol. Le plan de coupe cache ce qui est sous le plateau (les colonnes des ascenseurs). ───
  const miroir = { rt: null, sol: [], tex: { value: null }, force: { value: 0 }, m: { value: new THREE.Matrix4() }, flou: { value: 1 } }, cam = new THREE.PerspectiveCamera(), p = new THREE.Vector3(), d = new THREE.Vector3(), haut = new THREE.Vector3(), plan = new THREE.Plane(), coupe = new THREE.Vector4(), q = new THREE.Vector4(), ORIGINE = new THREE.Vector3(0, -0.01, 0), Y = new THREE.Vector3(0, 1, 0);
  const BIAIS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function reflet() {
    camera.updateMatrixWorld(); p.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(d); haut.copy(Y).applyQuaternion(camera.quaternion); cam.position.set(p.x, -p.y, p.z); cam.up.set(haut.x, -haut.y, haut.z); cam.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    miroir.m.value.copy(BIAIS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    plan.setFromNormalAndCoplanarPoint(Y, ORIGINE).applyMatrix4(cam.matrixWorldInverse); coupe.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); const e = cam.projectionMatrix.elements;
    q.set((Math.sign(coupe.x) + e[8]) / e[0], (Math.sign(coupe.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); coupe.multiplyScalar(2 / coupe.dot(q)); e[2] = coupe.x; e[6] = coupe.y; e[10] = coupe.z + 1; e[14] = coupe.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const vus = miroir.sol.map((o) => o.visible), ombre = renderer.shadowMap.autoUpdate; for (const o of miroir.sol) o.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(miroir.rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = ombre; miroir.sol.forEach((o, i) => { o.visible = vus[i]; });
  }

  // ─── Chaîne d'images : scène → halo → étalonnage ───
  function demonter() { compo?.dispose?.(); compo?.renderTarget1?.dispose(); compo?.renderTarget2?.dispose(); halo?.dispose(); fin?.dispose(); compo = halo = fin = null; }
  function monter() {
    demonter(); if (!Q.effets) return; const cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Math.min(plafond, Q.msaa) });
    compo = new THREE.EffectComposer(renderer, cible); compo.setPixelRatio(1); compo.addPass(new THREE.RenderPass(scene, camera));
    halo = new THREE.UnrealBloomPass(new THREE.Vector2(256, 144), 0.5, 0.62, 1.25); halo.highPassUniforms.smoothWidth.value = 0.35; const taille0 = halo.setSize.bind(halo); halo.setSize = (x, y) => taille0(Math.max(64, Math.round(x * Q.halo)), Math.max(36, Math.round(y * Q.halo))); compo.addPass(halo); fin = passeFinale(); compo.addPass(fin);
  }
  function regler(n) {
    n = Math.max(0, Math.min(3, Math.round(n))); if (n === niveau) return; niveau = n; Object.assign(Q, NIVEAUX[n]); if (!flottant) Q.effets = false; monter();
    if (!Q.reflet) { miroir.rt?.dispose(); miroir.rt = null; miroir.force.value = 0; } else { miroir.rt ||= new THREE.WebGLRenderTarget(8, 8, { type: flottant ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); miroir.tex.value = miroir.rt.texture; miroir.force.value = 1; }
    L = 0; surNiveau?.(Q, n);
  }
  function taille() {
    if (L && ++mesure % 15) return false; const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (l === L && h === H) return false; L = l; H = h;
    // au-delà de 2 200 points de large, l'œil ne voit plus la différence à la distance d'une télé
    const r = Math.min(Q.ratio, Math.max(1, devicePixelRatio || 1), Math.max(0.7, 2200 / l)) * echelle; renderer.setPixelRatio(r); renderer.setSize(l, h, false); const x = Math.max(8, Math.floor(l * r)), y = Math.max(8, Math.floor(h * r)); compo?.setSize(x, y); miroir.rt?.setSize(Math.max(8, Math.round(x * Q.reflet)), Math.max(8, Math.round(y * Q.reflet)));
    surTaille?.(l, h, y); return true;
  }
  const R = { halo: 0.5, seuil: 1.25, voile: 0, expo: 1 };                                 // réglages animés par la régie
  function rendre(dt) {
    taille(); t = (t + dt) % 50; renderer.info.autoReset = false; renderer.info.reset(); if (miroir.rt) reflet();
    if (!compo) { renderer.toneMappingExposure = R.expo * (1 - R.voile); renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    halo.strength = R.halo; halo.threshold = R.seuil; fin.u.t.value = Math.floor(t * 24) / 24; fin.u.voile.value = R.voile; fin.u.expo.value = R.expo; compo.render(dt);
  }

  // ─── Qualité automatique : d'abord la finesse de l'image, puis le niveau d'effets ───
  let somme = 0, nb = 0, reference = 0, depart = null, fige = false, calme = 0;
  function surveiller(dt) {
    if (fige || dt > 0.25) return; somme += dt; nb++; if (somme < 1.5) return; const m = somme / nb; somme = nb = 0;
    if (reference && m > reference * 0.9 && m < 1 / 26) { echelle = depart[1]; regler(depart[0]); L = 0; fige = true; return; }      // toujours 30 images pile : c'est l'appareil qui plafonne
    if (m > 1 / 46) { calme = 0; depart ||= [niveau, echelle]; if (echelle > 0.72) { reference = 0; echelle = Math.max(0.7, echelle - 0.15); L = 0; } else if (niveau > 0) { reference = m; echelle = 1; regler(niveau - 1); } }
    else { reference = 0; if (echelle < 1 && m < 1 / 57 && ++calme > 8) { calme = 0; echelle = Math.min(1, echelle + 0.1); L = 0; } }
    memoire.ecrire([niveau, Math.round(echelle * 100) / 100]);
  }
  return {
    renderer, Q, R, miroir, regler, taille, rendre, surveiller, get niveau() { return niveau; }, get echelle() { return echelle; }, get L() { return L; }, get H() { return H; },
    demarrer(force) { if (force != null) { fige = true; regler(force); return; } const m = memoire.lire(); if (m) { echelle = m[1]; regler(m[0]); } else regler(3); },
    // Pendant le chargement : tout est dessiné une fois, même ce qui est caché, puis l'ordinateur est chronométré.
    prechauffer() {
      const caches = [], coupes = []; scene.traverse((o) => { if (!o.visible) { caches.push(o); o.visible = true; } if (o.frustumCulled) { coupes.push(o); o.frustumCulled = false; } }); taille(); rendre(0); for (const o of caches) o.visible = false; for (const o of coupes) o.frustumCulled = true;
      if (fige || memoire.lire()) return; const gl = renderer.getContext(), px = new Uint8Array(4), chrono = () => { rendre(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 4; i++) { rendre(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - a) / 4; };
      let ms = chrono(); for (let i = 0; i < 3 && ms > 15 && niveau > 0; i++) { regler(niveau - (ms > 40 && niveau > 1 ? 2 : 1)); taille(); ms = chrono(); } this.mesure = Math.round(ms * 10) / 10;
    },
    detruire() { demonter(); miroir.rt?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
