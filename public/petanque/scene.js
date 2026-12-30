// 🎬 Rendu de la pétanque. Ordre des images : (3) reflet planaire de la fontaine et reflets des boules → image HDR → (4) halo UnrealBloomPass → (5) rayons du soleil → (6) étalonnage ACES, vignette, grain.
// Les réglages à retoucher sont dans STYLE (l'image) et NIVEAUX (la qualité selon l'appareil).
import * as THREE from '../golf/vendor/three.js';
export const STYLE = {
  expo: 0.62,
  bloom: { force: 0.2, rayon: 0.6, seuil: 1.6, plafond: 2.4 },                                             // seuil élevé : seuls le soleil, l'eau et l'acier brillent
  rayons: { force: 0.34, seuil: 1.15, longueur: 0.55 },                                                    // rayons du soleil dans l'image
  image: { contraste: 1.12, saturation: 1.1, vignette: 0.3, grain: 0.022, ombres: [0.004, 0.006, 0.02], lumieres: [0.022, 0.01, -0.02] },    // ombres un peu bleues, lumières ocre
  reflet: { force: 0.95, distorsion: 0.03 },
};
const NIVEAUX = [
  { ratio: 1, msaa: 0, reflet: 192, ombre: 1024, part: 0.34, tex: 256, bloom: 0.4, rayons: 0 }, { ratio: 1.35, msaa: 0, reflet: 256, ombre: 1536, part: 0.55, tex: 256, bloom: 0.5, rayons: 0 },
  { ratio: 1.5, msaa: 2, reflet: 512, ombre: 2048, part: 1, tex: 512, bloom: 0.5, rayons: 14 }, { ratio: 1.6, msaa: 4, reflet: 768, ombre: 3072, part: 1, tex: 512, bloom: 0.5, rayons: 22 },
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); export const SOLEIL = V(0.5, 0.52, -0.72).normalize();
const PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', f3 = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
const F_FIN = (I, n) => `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float t, aspect, expo, flou, foyer, ray; uniform vec2 sol; uniform vec3 eclat;
  vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c = A * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(B * c, 0., 1.); }
  float ha(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
    if (flou > .01) { float k = flou * smoothstep(.1, .5, abs(vUv.y - foyer)); if (k > .02) { float a0 = ha(gl_FragCoord.xy) * 6.28, s = 1.; for (int i = 0; i < 18; i++) { float a = a0 + float(i) * 2.39996, r = sqrt((float(i) + .5) / 18.) * k * .018; vec3 q = min(texture2D(tDiffuse, vUv + vec2(cos(a) / aspect, sin(a)) * r).rgb, vec3(6.)); float w = 1. + max(q.r, q.g) * .35; c += q * w; s += w; } c /= s; } }      // profondeur de champ des gros plans
    if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.);
    ${n ? `if (ray > .01) { vec2 d = (sol - vUv) * ${(STYLE.rayons.longueur / n).toFixed(4)}; float j = ha(gl_FragCoord.xy + t); vec2 p = vUv + d * j; vec3 r = vec3(0.); float w = 1.; for (int i = 0; i < ${n}; i++) { vec3 q = texture2D(tDiffuse, p).rgb; r += min(max(q - ${STYLE.rayons.seuil.toFixed(2)}, 0.), vec3(1.4)) * w; w *= .94; p += d; } c += r * ${(STYLE.rayons.force / n).toFixed(4)} * ray * vec3(1.25, 1., .68); }` : ''}
    c += eclat; vec2 q = vUv - .5; c *= 1. - ${I.vignette.toFixed(3)} * smoothstep(.1, .62, dot(q, q) * 1.5); c = aces(c * expo / .6); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, ${I.saturation.toFixed(3)}), 0.); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), ${((I.contraste - 1) * 2.4).toFixed(3)});
    c += ${f3(I.ombres)} * (1. - l) * (1. - l) + ${f3(I.lumieres)} * l; c += (ha(gl_FragCoord.xy + t) - .5) * ${I.grain.toFixed(3)} * (1. - l * .6); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;
// ciel de Provence : bleu profond en haut, or près de l'horizon, quelques traînées de nuages, et trois rangs de collines dans la brume
const CIEL_F = `varying vec3 vD; uniform vec3 sol; uniform float t;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 5; i++){ s += a*n(p); p = mat2(.8,.6,-.6,.8)*p*2.03 + 17.; a *= .5; } return s; }
  void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, sol), 0.); vec3 c = mix(vec3(1.02, .8, .52), vec3(.42, .66, .98), smoothstep(0., .24, y)); c = mix(c, vec3(.13, .31, .72), smoothstep(.14, .85, y));
    c += vec3(1., .62, .28) * (pow(s, 5.) * .3 + pow(s, 40.) * .5) + vec3(1., .85, .6) * (pow(s, 400.) * 2.2 + smoothstep(.9993, .9996, s) * 14.);
    vec2 p = d.xz / (y + .16) * vec2(.55, 1.7) + t * vec2(.006, .002); float f = fbm(p * 1.4) * .65 + fbm(p * vec2(4., 1.2)) * .35, k = smoothstep(.5, .78, f) * smoothstep(.04, .22, y) * .62; c = mix(c, vec3(1.25, 1.06, .86) + vec3(1., .6, .25) * pow(s, 8.), k);
    float a = atan(d.z, d.x); for (int i = 0; i < 3; i++) { float q = float(i), hh = .118 - q * .034 + (fbm(vec2(a * (2.2 + q * 1.7) + q * 9., q)) - .5) * (.12 - q * .02) + (n(vec2(a * 40., q)) - .5) * .003; float m = smoothstep(hh + .002, hh - .002, d.y); vec3 cc = mix(vec3(.5, .56, .68), vec3(.26, .33, .22), q * .45); cc = mix(cc, vec3(1., .78, .5), .3 + .35 * pow(s, 3.) - q * .08); cc *= .86 + .2 * n(vec2(a * 60., d.y * 260.)); c = mix(c, cc, m); }
    gl_FragColor = vec4(c, 1.); }`;
const memoire = { get: (k) => { try { return JSON.parse(sessionStorage.getItem('gfx:' + k)); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem('gfx:' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
const mobile = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100;
const CHUNKS = ['fog_vertex', 'fog_pars_vertex', 'fog_fragment', 'fog_pars_fragment'], ORIGINE = Object.fromEntries(CHUNKS.map((c) => [c, THREE.ShaderChunk[c]]));

export function creerScene(canvas) {
  // EFFET 5 (air) — brume dorée de fin de journée : plus dense près du sol, et lumineuse du côté du soleil
  Object.assign(THREE.ShaderChunk, {
    fog_pars_vertex: '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogP;\n#endif', fog_vertex: '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogP = (inverse(viewMatrix) * mvPosition).xyz;\n#endif', fog_pars_fragment: '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogP; uniform float fogNear; uniform float fogFar;\n#endif',
    fog_fragment: `#ifdef USE_FOG\n { vec3 fd = normalize(vFogP - cameraPosition); float k = max(0., vFogDepth - fogNear) / (fogFar - fogNear), q = 1. - exp(-k * (.5 + 1.1 * exp(-max(0., vFogP.y) * .12))); float so = pow(max(0., dot(fd, ${f3(SOLEIL.toArray())})), 4.); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + so * vec3(1.5, 1., .5)), clamp(q, 0., 1.)); }\n#endif`,
  });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.03, 700), Q = {}; camera.layers.enable(1); scene.fog = new THREE.Fog(0xd9b98a, 12, 120);
  let niveau = -1, echelle = 1, L = 0, H = 0, nM = 0, T = 0, composer = null, bloom = null, fige = false;
  const UC = { sol: { value: SOLEIL }, t: { value: 0 } }, ciel = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 28), new THREE.ShaderMaterial({ uniforms: UC, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: CIEL_F })); ciel.frustumCulled = false; ciel.renderOrder = -10; scene.add(ciel);

  // ─── Lumières : le soleil bas et chaud, la voûte bleue, le sol qui renvoie de l'ocre ───
  const soleil = new THREE.DirectionalLight(0xffd3a0, 6.2), oc = soleil.shadow.camera, centre = V(); soleil.castShadow = true; Object.assign(oc, { left: -13, right: 13, top: 10, bottom: -10, near: 5, far: 75 }); soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.022; soleil.shadow.radius = 2.4; const viser = (x, z, l = 13) => { centre.set(x, 0, z); soleil.target.position.copy(centre); soleil.position.copy(SOLEIL).multiplyScalar(38).add(centre); if (oc.right !== l) { oc.left = -l; oc.right = l; oc.top = l * 0.78; oc.bottom = -l * 0.78; oc.updateProjectionMatrix(); } }; viser(0, -1);
  const voute = new THREE.HemisphereLight(0xc3cfe0, 0xd6a468, 1.65), retour = new THREE.DirectionalLight(0xffc58a, 1.0); retour.position.set(-6, 5, 9); scene.add(soleil, soleil.target, voute, retour);

  // ─── EFFET 3 : ce que reflètent les boules et le métal. Un vrai panorama à 360° de la place, photographié depuis le terrain. ───
  const pmrem = new THREE.PMREMGenerator(renderer), cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(0.05, 600, cubeRT); cube.layers?.enable?.(1); let env = null, envB = null;
  function environnement() { const s = new THREE.Scene(); s.add(ciel); env = pmrem.fromScene(s, 0.02, 0.1, 600); scene.add(ciel); scene.environment = env.texture; scene.environmentIntensity = 0.42; }
  function photographier(x, y, z, cacher = []) { for (const o of cacher) o.visible = false; cube.position.set(x, y, z); const f = scene.fog; cube.children.forEach((c) => c.layers.enable(1)); cube.update(renderer, scene); scene.fog = f; const n = pmrem.fromCubemap(cubeRT.texture); envB?.dispose(); envB = n; for (const o of cacher) o.visible = true; return n.texture; }
  // … et le miroir plan de l'eau : la scène est redessinée depuis une caméra placée sous la surface
  const miroir = new THREE.PerspectiveCamera(), matR = new THREE.Matrix4(), plan = new THREE.Plane(), coupe = new THREE.Vector4(), qv = new THREE.Vector4(), cible = V(), vue = V(), n = V(0, 1, 0), cw = V(), rm = new THREE.Matrix4(), bs = new THREE.Sphere(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), reflet = { rt: null, matrice: { value: matR }, tex: { value: null }, eau: null, h: 0 }; let nR = 0;
  function refleter() {
    if (!reflet.eau || !reflet.rt) return; const h = reflet.h; cw.setFromMatrixPosition(camera.matrixWorld); if (cw.y < h + 0.02) return; pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); bs.copy(reflet.eau.geometry.boundingSphere).applyMatrix4(reflet.eau.matrixWorld); if (!fr.intersectsSphere(bs) || (niveau < 2 && nR++ % 2)) return;       // l'eau n'est pas à l'image : rien à calculer
    rm.extractRotation(camera.matrixWorld); vue.copy(cw); vue.y = 2 * h - vue.y; cible.set(0, 0, -1).applyMatrix4(rm).add(cw); cible.y = 2 * h - cible.y; miroir.position.copy(vue); miroir.up.set(0, 1, 0).applyMatrix4(rm).reflect(n); miroir.lookAt(cible); miroir.near = camera.near; miroir.far = camera.far; miroir.updateMatrixWorld(); miroir.projectionMatrix.copy(camera.projectionMatrix);
    matR.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(miroir.projectionMatrix).multiply(miroir.matrixWorldInverse); plan.setFromNormalAndCoplanarPoint(n, V(0, h, 0)).applyMatrix4(miroir.matrixWorldInverse); coupe.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); const p = miroir.projectionMatrix.elements; qv.set((Math.sign(coupe.x) + p[8]) / p[0], (Math.sign(coupe.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); coupe.multiplyScalar(2 / coupe.dot(qv)); p[2] = coupe.x; p[6] = coupe.y; p[10] = coupe.z + 1 - 0.003; p[14] = coupe.w;
    reflet.eau.visible = false; const o = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(reflet.rt); renderer.clear(); renderer.render(scene, miroir); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = o; reflet.eau.visible = true;
  }

  // ─── EFFETS 4, 5 et 6 ───
  const UF = { tDiffuse: { value: null }, t: { value: 0 }, aspect: { value: 1 }, expo: { value: STYLE.expo }, flou: { value: 0 }, foyer: { value: 0.5 }, ray: { value: 0 }, sol: { value: new THREE.Vector2(0.5, 1.2) }, eclat: { value: new THREE.Color(0, 0, 0) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), plate = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; const matFin = (k) => { quad.material?.dispose?.(); quad.material = new THREE.ShaderMaterial({ uniforms: UF, vertexShader: PLEIN, fragmentShader: F_FIN(STYLE.image, k), depthTest: false, depthWrite: false }); };
  const etalonnage = { enabled: true, needsSwap: false, clear: false, renderToScreen: true, setSize() {}, dispose() {}, render(r, ecrit, lu) { UF.tDiffuse.value = lu.texture; r.setRenderTarget(this.renderToScreen ? null : ecrit); r.render(quad, plate); } };
  function monter() {
    composer?.dispose(); bloom?.dispose(); reflet.rt?.dispose(); const w = Math.max(2, Math.floor(L * renderer.getPixelRatio())), h = Math.max(2, Math.floor(H * renderer.getPixelRatio()));
    composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Math.min(renderer.capabilities.maxSamples || 0, Q.msaa) })); composer.setPixelRatio(1); composer.setSize(w, h); composer.addPass(new THREE.RenderPass(scene, camera));
    const b = STYLE.bloom; bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), b.force, b.rayon, b.seuil); const t0 = bloom.setSize.bind(bloom); bloom.setSize = (x, y) => t0(Math.max(8, Math.round(x * Q.bloom * 2)), Math.max(8, Math.round(y * Q.bloom * 2))); bloom.setSize(w, h); { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace(/gl_FragColor\s*=\s*([^;]+);/, `gl_FragColor = $1; gl_FragColor.rgb *= min(1., ${b.plafond.toFixed(2)} / max(1e-3, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))));`); m.needsUpdate = true; } composer.addPass(bloom); composer.addPass(etalonnage); matFin(Q.rayons);
    const rh = Q.reflet; reflet.rt = new THREE.WebGLRenderTarget(Math.round(rh * Math.min(2, Math.max(0.6, w / h))), rh, { type: THREE.HalfFloatType }); reflet.tex.value = reflet.rt.texture;
  }
  function taille(force) { if (!force && L && ++nM % 12) return; const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!force && l === L && h === H) return; L = l; H = h; renderer.setPixelRatio(Math.min(Q.ratio, Math.max(1, devicePixelRatio || 1)) * echelle); renderer.setSize(l, h, false); camera.aspect = l / h; UF.aspect.value = l / h; monter(); }
  function regler(k) { k = Math.max(0, Math.min(3, Math.round(k))); if (k === niveau) return; niveau = k; Object.assign(Q, NIVEAUX[k]); if (soleil.shadow.mapSize.x !== Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } if (L) taille(true); }
  // qualité automatique : la finesse de l'image baisse d'abord, puis le niveau d'effets
  let somme = 0, nb = 0, reference = 0, depart = null; function surveiller(dt) { if (fige || dt > 0.25) return; somme += dt; nb++; if (somme < 1.6) return; const m = somme / nb; somme = nb = 0; if (reference && m > reference * 0.9 && m < 1 / 26) { echelle = depart[1]; regler(depart[0]); taille(true); fige = true; return; } if (m > 1 / 45) { if (!depart) depart = [niveau, echelle]; if (echelle > 0.74) { reference = 0; echelle -= 0.13; taille(true); } else if (niveau > 0) { reference = m; echelle = 1; regler(niveau - 1); taille(true); } } else reference = 0; memoire.set('petanque', [niveau, Math.round(echelle * 100) / 100]); }
  const p3 = V(), API = {
    renderer, scene, camera, Q, soleil, voute, reflet, UF, viser, environnement, photographier, get niveau() { return niveau; }, get T() { return T; }, surveiller, avant: [],
    demarrer(force) { if (force != null) { fige = true; regler(force); return; } const m = memoire.get('petanque'); if (m) { echelle = m[1]; regler(m[0]); } else regler(mobile() ? 1 : 3); },
    dessiner(dt) {
      T += dt; taille(); UC.t.value = T; UF.t.value = Math.floor(T * 24) % 97; UF.eclat.value.multiplyScalar(Math.exp(-dt * 7)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      p3.copy(SOLEIL).multiplyScalar(300).add(camera.position).project(camera); const face = p3.z < 1, d = Math.hypot(p3.x, p3.y); UF.sol.value.set(p3.x * 0.5 + 0.5, p3.y * 0.5 + 0.5); UF.ray.value = face ? Math.max(0, 1 - Math.max(0, d - 0.9) / 1.5) : 0; renderer.info.reset(); refleter(); composer.render(dt);
    },
    prechauffer() {
      taille(true); const c = [], f = []; scene.traverse((o) => { if (!o.visible) { c.push(o); o.visible = true; } if (o.frustumCulled) { f.push(o); o.frustumCulled = false; } }); API.dessiner(0); for (const o of c) o.visible = false; for (const o of f) o.frustumCulled = true; if (fige || memoire.get('petanque')) return;
      const gl = renderer.getContext(), px = new Uint8Array(4), mesure = () => { API.dessiner(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 4; i++) { API.dessiner(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - a) / 4; }, ms = mesure(); if (ms > 22 && niveau > 0) regler(niveau - (ms > 42 && niveau > 1 ? 2 : 1));
    },
    detruire() { Object.assign(THREE.ShaderChunk, ORIGINE); composer?.dispose(); bloom?.dispose(); reflet.rt?.dispose(); env?.dispose(); envB?.dispose(); cubeRT.dispose(); pmrem.dispose(); quad.geometry.dispose(); quad.material?.dispose?.(); ciel.geometry.dispose(); ciel.material.dispose(); soleil.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  }; return API;
}
