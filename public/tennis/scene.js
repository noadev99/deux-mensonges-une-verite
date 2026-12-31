// 🎬 Rendu du tennis. Ordre des images : (3) reflet plan du court humide → image HDR → (4) halo UnrealBloomPass → (5) rayons du soleil → (6) étalonnage ACES, contraste filmique, vignette, grain.
// Une ambiance par court : lumière, ciel et étalonnage sont dans AMBIANCES ; la qualité selon l'appareil est dans NIVEAUX.
import * as THREE from '../golf/vendor/three.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// soleil : direction · lum : couleur et force · voute : ciel, sol, force · haut / bas : couleurs du ciel · humide : reflet du court · image : étalonnage
export const AMBIANCES = {
  terre: { soleil: V(-0.62, 0.62, 0.42), lum: [0xffd9ae, 5.6], voute: [0xbfd0e8, 0xc8794c, 1.5], retour: [0xffb888, 0.7], haut: [0.1, 0.28, 0.7], milieu: [0.4, 0.62, 0.95], bas: [1.0, 0.82, 0.6], nuages: 0.5, brume: [0xd8b89a, 40, 330], expo: 0.6, humide: 0.1, bloom: { force: 0.16, rayon: 0.6, seuil: 1.7, plafond: 2.2 }, rayons: 0.3, image: { contraste: 1.13, saturation: 1.1, vignette: 0.3, grain: 0.02, ombres: [0.004, 0.006, 0.02], lumieres: [0.024, 0.008, -0.018] } },
  gazon: { soleil: V(0.55, 0.7, 0.36), lum: [0xfff0d6, 4.9], voute: [0xcfdcf0, 0x6f8a4c, 1.75], retour: [0xe6ecff, 0.7], haut: [0.16, 0.34, 0.72], milieu: [0.5, 0.68, 0.94], bas: [0.94, 0.95, 0.96], nuages: 0.86, brume: [0xc9d4dc, 40, 300], expo: 0.6, humide: 0.12, bloom: { force: 0.14, rayon: 0.55, seuil: 1.75, plafond: 2 }, rayons: 0.22, image: { contraste: 1.1, saturation: 1.05, vignette: 0.28, grain: 0.02, ombres: [0.0, 0.012, 0.014], lumieres: [0.014, 0.012, -0.012] } },
  dur: { soleil: V(-0.5, 0.78, -0.3), lum: [0xfff2dc, 5.9], voute: [0xb4d2ff, 0x4a6a9a, 1.5], retour: [0xcfe0ff, 0.6], haut: [0.05, 0.2, 0.66], milieu: [0.28, 0.54, 0.96], bas: [0.82, 0.9, 1.0], nuages: 0.34, brume: [0xb7cbe4, 50, 380], expo: 0.58, humide: 0.11, bloom: { force: 0.16, rayon: 0.55, seuil: 1.7, plafond: 2.2 }, rayons: 0.24, image: { contraste: 1.16, saturation: 1.14, vignette: 0.28, grain: 0.018, ombres: [0.0, 0.006, 0.026], lumieres: [0.016, 0.01, -0.006] } },
  nuit: { soleil: V(-0.36, 0.86, 0.34), lum: [0xeef4ff, 4.2], voute: [0x7d92c4, 0x26406e, 0.75], retour: [0xdfe8ff, 1.5], haut: [0.004, 0.007, 0.024], milieu: [0.012, 0.02, 0.055], bas: [0.07, 0.07, 0.11], nuages: 0.25, brume: [0x141c34, 30, 260], expo: 0.72, humide: 0.42, nuit: true, bloom: { force: 0.42, rayon: 0.72, seuil: 1.35, plafond: 3.2 }, rayons: 0, image: { contraste: 1.18, saturation: 1.12, vignette: 0.4, grain: 0.028, ombres: [0.0, 0.006, 0.03], lumieres: [0.01, 0.01, 0.004] } },
}; for (const a of Object.values(AMBIANCES)) a.soleil.normalize();
const NIVEAUX = [
  { ratio: 1, msaa: 0, reflet: 192, ombre: 1024, part: 0.34, tex: 256, bloom: 0.4, rayons: 0 }, { ratio: 1.35, msaa: 0, reflet: 256, ombre: 1536, part: 0.55, tex: 256, bloom: 0.5, rayons: 0 },
  { ratio: 1.5, msaa: 2, reflet: 512, ombre: 2048, part: 1, tex: 512, bloom: 0.5, rayons: 14 }, { ratio: 1.6, msaa: 4, reflet: 768, ombre: 3072, part: 1, tex: 512, bloom: 0.5, rayons: 22 },
];
const PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', f3 = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
const RAYONS = { seuil: 1.15, longueur: 0.5 }, F_FIN = (I, n, fr) => `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float t, aspect, expo, flou, foyer, ray; uniform vec2 sol; uniform vec3 eclat;
  vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c = A * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(B * c, 0., 1.); }
  float ha(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
    if (flou > .01) { float k = flou * smoothstep(.1, .5, abs(vUv.y - foyer)); if (k > .02) { float a0 = ha(gl_FragCoord.xy) * 6.28, s = 1.; for (int i = 0; i < 18; i++) { float a = a0 + float(i) * 2.39996, r = sqrt((float(i) + .5) / 18.) * k * .018; vec3 q = min(texture2D(tDiffuse, vUv + vec2(cos(a) / aspect, sin(a)) * r).rgb, vec3(6.)); float w = 1. + max(q.r, q.g) * .35; c += q * w; s += w; } c /= s; } }      // profondeur de champ des gros plans
    if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.);
    ${n ? `if (ray > .01) { vec2 d = (sol - vUv) * ${(RAYONS.longueur / n).toFixed(4)}; float j = ha(gl_FragCoord.xy + t); vec2 p = vUv + d * j; vec3 r = vec3(0.); float w = 1.; for (int i = 0; i < ${n}; i++) { vec3 q = texture2D(tDiffuse, p).rgb; r += min(max(q - ${RAYONS.seuil.toFixed(2)}, 0.), vec3(1.4)) * w; w *= .94; p += d; } c += r * ${(fr / n).toFixed(4)} * ray * vec3(1.25, 1., .68); }` : ''}
    c += eclat; vec2 q = vUv - .5; c *= 1. - ${I.vignette.toFixed(3)} * smoothstep(.1, .62, dot(q, q) * 1.5); c = aces(c * expo / .6); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, ${I.saturation.toFixed(3)}), 0.); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), ${((I.contraste - 1) * 2.4).toFixed(3)});
    c += ${f3(I.ombres)} * (1. - l) * (1. - l) + ${f3(I.lumieres)} * l; c += (ha(gl_FragCoord.xy + t) - .5) * ${I.grain.toFixed(3)} * (1. - l * .6); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;
// ciel : dégradé, soleil, nuages ; à l'horizon, des arbres ou une ville dans la brume ; la nuit, des étoiles et la lueur de la ville
const CIEL_F = (A) => `varying vec3 vD; uniform vec3 sol; uniform float t;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 6; i++){ s += a*n(p); p = mat2(.8,.6,-.6,.8)*p*2.03 + 17.; a *= .5; } return s; }
  void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, sol), 0.); vec3 c = mix(${f3(A.bas)}, ${f3(A.milieu)}, smoothstep(0., .26, y)); c = mix(c, ${f3(A.haut)}, smoothstep(.16, .9, y));
    ${A.nuit ? 'vec2 e = d.xz / (y + .3) * 90.; float et = h(floor(e)); c += vec3(.9, .95, 1.1) * step(.994, et) * smoothstep(.45, .0, length(fract(e) - .5)) * (.4 + .6 * h(floor(e) + 3.)) * smoothstep(.2, .5, y) * 1.4;' : 'c += vec3(1., .72, .4) * (pow(s, 5.) * .22 + pow(s, 40.) * .4) + vec3(1., .9, .72) * (pow(s, 400.) * 2. + smoothstep(.9993, .9996, s) * 14.);'}
    vec2 p = d.xz / (y + .2) * vec2(.8, 1.1) + t * vec2(.006, .003); float f = fbm(p * 1.5), g = fbm(p * 1.5 + ${A.nuit ? 'vec2(.1)' : 'sol.xz * .16'}), k = smoothstep(${(0.72 - A.nuages * 0.3).toFixed(3)}, ${(0.92 - A.nuages * 0.22).toFixed(3)}, f) * smoothstep(.03, .2, y); vec3 nu = ${A.nuit ? 'vec3(.05, .055, .085)' : 'mix(vec3(.72, .76, .86), vec3(1.32, 1.26, 1.18), clamp(.6 + (f - g) * 5., 0., 1.)) + vec3(1., .7, .4) * pow(s, 8.) * .6'}; c = mix(c, nu, k * .85);
    gl_FragColor = vec4(c, 1.); }`;
const memoire = { get: (k) => { try { return JSON.parse(sessionStorage.getItem('gfx:' + k)); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem('gfx:' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
const mobile = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100;
const CHUNKS = ['fog_vertex', 'fog_pars_vertex', 'fog_fragment', 'fog_pars_fragment'], ORIGINE = Object.fromEntries(CHUNKS.map((c) => [c, THREE.ShaderChunk[c]]));

export function creerScene(canvas, surface = 'terre') {
  const A = AMBIANCES[surface] || AMBIANCES.dur, SOLEIL = A.soleil, STYLE = { bloom: A.bloom, image: A.image };
  // EFFET 5 (air) — brume légère du stade : plus dense près du sol, et lumineuse du côté du soleil
  Object.assign(THREE.ShaderChunk, {
    fog_pars_vertex: '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogP;\n#endif', fog_vertex: '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogP = (inverse(viewMatrix) * mvPosition).xyz;\n#endif', fog_pars_fragment: '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogP; uniform float fogNear; uniform float fogFar;\n#endif',
    fog_fragment: `#ifdef USE_FOG\n { vec3 fd = normalize(vFogP - cameraPosition); float k = max(0., vFogDepth - fogNear) / (fogFar - fogNear), q = 1. - exp(-k * (.5 + 1.1 * exp(-max(0., vFogP.y) * .12))); float so = pow(max(0., dot(fd, ${f3(SOLEIL.toArray())})), 4.); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + so * vec3(${A.nuit ? '0.' : '1.1, .8, .5'})), clamp(q, 0., 1.)); }\n#endif`,
  });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.08, 900), Q = {}; camera.layers.enable(1); const camera2 = camera.clone(); scene.fog = new THREE.Fog(...A.brume);
  let niveau = -1, echelle = 1, L = 0, H = 0, nM = 0, T = 0, chaines = {}, fige = false;
  const UC = { sol: { value: SOLEIL }, t: { value: 0 } }, ciel = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 28), new THREE.ShaderMaterial({ uniforms: UC, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: CIEL_F(A) })); ciel.frustumCulled = false; ciel.renderOrder = -10; scene.add(ciel);

  // ─── Lumières : le soleil bas et chaud, la voûte bleue, le sol qui renvoie de l'ocre ───
  const soleil = new THREE.DirectionalLight(...A.lum), oc = soleil.shadow.camera, centre = V(); soleil.castShadow = true; Object.assign(oc, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 90 }); soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.022; soleil.shadow.radius = 2.4; const viser = (x, z, l = 17) => { centre.set(x, 0, z); soleil.target.position.copy(centre); soleil.position.copy(SOLEIL).multiplyScalar(45).add(centre); if (oc.right !== l) { oc.left = -l; oc.right = l; oc.top = l; oc.bottom = -l; oc.updateProjectionMatrix(); } }; viser(0, 0);
  const voute = new THREE.HemisphereLight(...A.voute), retour = new THREE.DirectionalLight(...A.retour); retour.position.set(-SOLEIL.x * 12, 9, -SOLEIL.z * 12); scene.add(soleil, soleil.target, voute, retour);

  // ─── EFFET 3 : ce que reflètent le métal et les vitres : un panorama à 360° du stade, photographié depuis le court. ───
  const pmrem = new THREE.PMREMGenerator(renderer), cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(0.05, 600, cubeRT); cube.layers?.enable?.(1); let env = null, envB = null;
  function environnement() { const s = new THREE.Scene(); s.add(ciel); env = pmrem.fromScene(s, 0.02, 0.1, 600); scene.add(ciel); scene.environment = env.texture; scene.environmentIntensity = A.nuit ? 0.6 : 0.4; }
  function photographier(x, y, z, cacher = []) { for (const o of cacher) o.visible = false; cube.position.set(x, y, z); const f = scene.fog; cube.children.forEach((c) => c.layers.enable(1)); cube.update(renderer, scene); scene.fog = f; const n = pmrem.fromCubemap(cubeRT.texture); envB?.dispose(); envB = n; for (const o of cacher) o.visible = true; return n.texture; }
  // … et le miroir plan du court humide : la scène est redessinée depuis une caméra placée sous le sol (le public, sur le calque 1, n'y est pas : il serait flou)
  const miroir = new THREE.PerspectiveCamera(), matR = new THREE.Matrix4(), plan = new THREE.Plane(), coupe = new THREE.Vector4(), qv = new THREE.Vector4(), cible = V(), vue = V(), n = V(0, 1, 0), cw = V(), rm = new THREE.Matrix4(), bs = new THREE.Sphere(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), reflet = { rt: null, matrice: { value: matR }, tex: { value: null }, eau: null, h: 0 }; let nR = 0;
  function refleter(camera, deux) {
    if (!reflet.eau || !reflet.rt) return; const h = reflet.h; cw.setFromMatrixPosition(camera.matrixWorld); if (cw.y < h + 0.02) return; pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); bs.copy(reflet.eau.geometry.boundingSphere).applyMatrix4(reflet.eau.matrixWorld); if (!fr.intersectsSphere(bs) || (!deux && niveau < 2 && nR++ % 2)) return;       // le court n'est pas à l'image : rien à calculer
    rm.extractRotation(camera.matrixWorld); vue.copy(cw); vue.y = 2 * h - vue.y; cible.set(0, 0, -1).applyMatrix4(rm).add(cw); cible.y = 2 * h - cible.y; miroir.position.copy(vue); miroir.up.set(0, 1, 0).applyMatrix4(rm).reflect(n); miroir.lookAt(cible); miroir.near = camera.near; miroir.far = 160; miroir.updateMatrixWorld(); miroir.projectionMatrix.copy(camera.projectionMatrix);
    matR.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(miroir.projectionMatrix).multiply(miroir.matrixWorldInverse); plan.setFromNormalAndCoplanarPoint(n, V(0, h, 0)).applyMatrix4(miroir.matrixWorldInverse); coupe.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); const p = miroir.projectionMatrix.elements; qv.set((Math.sign(coupe.x) + p[8]) / p[0], (Math.sign(coupe.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); coupe.multiplyScalar(2 / coupe.dot(qv)); p[2] = coupe.x; p[6] = coupe.y; p[10] = coupe.z + 1 - 0.003; p[14] = coupe.w;
    reflet.eau.visible = false; const o = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(reflet.rt); renderer.clear(); renderer.render(scene, miroir); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = o; reflet.eau.visible = true;
  }

  // ─── EFFETS 4, 5 et 6 ───
  const UF = { tDiffuse: { value: null }, t: { value: 0 }, aspect: { value: 1 }, expo: { value: A.expo }, flou: { value: 0 }, foyer: { value: 0.5 }, ray: { value: 0 }, sol: { value: new THREE.Vector2(0.5, 1.2) }, eclat: { value: new THREE.Color(0, 0, 0) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), plate = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; const matFin = (k) => { quad.material?.dispose?.(); quad.material = new THREE.ShaderMaterial({ uniforms: UF, vertexShader: PLEIN, fragmentShader: F_FIN(STYLE.image, A.nuit ? 0 : k, A.rayons), depthTest: false, depthWrite: false }); };
  const etalonnage = { enabled: true, needsSwap: false, clear: false, renderToScreen: true, setSize() {}, dispose() {}, render(r, ecrit, lu) { UF.tDiffuse.value = lu.texture; r.setRenderTarget(this.renderToScreen ? null : ecrit); r.render(quad, plate); } };
  const fermer = () => { for (const c of Object.values(chaines)) { c.composer.dispose(); c.bloom.dispose(); } chaines = {}; };
  // une chaîne d'images pour l'écran entier, une autre pour une moitié : en écran partagé, rien ne déborde chez le voisin
  function chaine(deux) {
    const nom = deux ? 'moitie' : 'plein'; if (chaines[nom]) return chaines[nom]; const w = Math.max(2, Math.floor((L * renderer.getPixelRatio()) / (deux ? 2 : 1))), h = Math.max(2, Math.floor(H * renderer.getPixelRatio()));
    const composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Math.min(renderer.capabilities.maxSamples || 0, Q.msaa) })); composer.setPixelRatio(1); composer.setSize(w, h); const rendu = new THREE.RenderPass(scene, camera); composer.addPass(rendu);
    const b = STYLE.bloom, bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), b.force, b.rayon, b.seuil); const t0 = bloom.setSize.bind(bloom); bloom.setSize = (x, y) => t0(Math.max(8, Math.round(x * Q.bloom * 2)), Math.max(8, Math.round(y * Q.bloom * 2))); bloom.setSize(w, h); { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace(/gl_FragColor\s*=\s*([^;]+);/, `gl_FragColor = $1; gl_FragColor.rgb *= min(1., ${b.plafond.toFixed(2)} / max(1e-3, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))));`); m.needsUpdate = true; } composer.addPass(bloom); composer.addPass(etalonnage); return (chaines[nom] = { composer, bloom, rendu });
  }
  function monter() {
    fermer(); reflet.rt?.dispose(); matFin(Q.rayons); const w = L, h = H; chaine(false);
    const rh = Q.reflet; reflet.rt = new THREE.WebGLRenderTarget(Math.round(rh * Math.min(2, Math.max(0.6, w / h))), rh, { type: THREE.HalfFloatType }); reflet.tex.value = reflet.rt.texture;
  }
  function taille(force) { if (!force && L && ++nM % 12) return; const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!force && l === L && h === H) return; L = l; H = h; renderer.setPixelRatio(Math.min(Q.ratio, Math.max(1, devicePixelRatio || 1)) * echelle); renderer.setSize(l, h, false); camera.aspect = l / h; UF.aspect.value = l / h; monter(); }
  function regler(k) { k = Math.max(0, Math.min(3, Math.round(k))); if (k === niveau) return; niveau = k; Object.assign(Q, NIVEAUX[k]); if (soleil.shadow.mapSize.x !== Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } if (L) taille(true); }
  // qualité automatique : la finesse de l'image baisse d'abord, puis le niveau d'effets
  let somme = 0, nb = 0, reference = 0, depart = null; function surveiller(dt) { if (fige || dt > 0.25) return; somme += dt; nb++; if (somme < 1.6) return; const m = somme / nb; somme = nb = 0; if (reference && m > reference * 0.9 && m < 1 / 26) { echelle = depart[1]; regler(depart[0]); taille(true); fige = true; return; } if (m > 1 / 45) { if (!depart) depart = [niveau, echelle]; if (echelle > 0.74) { reference = 0; echelle -= 0.13; taille(true); } else if (niveau > 0) { reference = m; echelle = 1; regler(niveau - 1); taille(true); } } else reference = 0; memoire.set('tennis', [niveau, Math.round(echelle * 100) / 100]); }
  const p3 = V(); function vue1(dt, camera, deux) {
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); UF.aspect.value = camera.aspect;
    p3.copy(SOLEIL).multiplyScalar(300).add(camera.position).project(camera); const face = p3.z < 1, d = Math.hypot(p3.x, p3.y); UF.sol.value.set(p3.x * 0.5 + 0.5, p3.y * 0.5 + 0.5); UF.ray.value = face ? Math.max(0, 1 - Math.max(0, d - 0.9) / 1.5) : 0; refleter(camera, deux); const C = chaine(deux); C.rendu.camera = camera; C.composer.render(dt);
  }
  const API = {
    A, renderer, scene, camera, camera2, Q, soleil, voute, reflet, UF, viser, environnement, photographier, get niveau() { return niveau; }, get T() { return T; }, surveiller, avant: [],
    demarrer(force) { if (force != null) { fige = true; regler(force); return; } const m = memoire.get('tennis'); if (m) { echelle = m[1]; regler(m[0]); } else regler(mobile() ? 1 : 3); },
    // deux : écran partagé (camera à gauche, camera2 à droite) ; orienter(c) replace ce qui doit faire face à la caméra c
    cadre(deux) { const a = L / H || canvas.clientWidth / canvas.clientHeight || 16 / 9; camera.aspect = camera2.aspect = deux ? a / 2 : a; return a; },
    dessiner(dt, deux = false, orienter = null) {
      T += dt; taille(); UC.t.value = T; UF.t.value = Math.floor(T * 24) % 97; UF.eclat.value.multiplyScalar(Math.exp(-dt * 7)); API.cadre(deux); renderer.info.reset(); if (!deux) return vue1(dt, camera, false); const m = Math.round(L / 2), o = renderer.shadowMap.autoUpdate; renderer.setScissorTest(true);
      [camera, camera2].forEach((c, i) => { renderer.setViewport(i ? m : 0, 0, i ? L - m : m, H); renderer.setScissor(i ? m : 0, 0, i ? L - m : m, H); orienter?.(c); if (i) renderer.shadowMap.autoUpdate = false; vue1(dt, c, true); }); renderer.shadowMap.autoUpdate = o; renderer.setScissorTest(false); renderer.setViewport(0, 0, L, H);
    },
    prechauffer() {
      taille(true); const c = [], f = []; scene.traverse((o) => { if (!o.visible) { c.push(o); o.visible = true; } if (o.frustumCulled) { f.push(o); o.frustumCulled = false; } }); API.dessiner(0); for (const o of c) o.visible = false; for (const o of f) o.frustumCulled = true; if (fige || memoire.get('tennis')) return;
      const gl = renderer.getContext(), px = new Uint8Array(4), mesure = () => { API.dessiner(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 4; i++) { API.dessiner(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - a) / 4; }, ms = mesure(); if (ms > 22 && niveau > 0) regler(niveau - (ms > 42 && niveau > 1 ? 2 : 1));
    },
    detruire() { Object.assign(THREE.ShaderChunk, ORIGINE); fermer(); reflet.rt?.dispose(); env?.dispose(); envB?.dispose(); cubeRT.dispose(); pmrem.dispose(); quad.geometry.dispose(); quad.material?.dispose?.(); ciel.geometry.dispose(); ciel.material.dispose(); soleil.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  }; return API;
}
