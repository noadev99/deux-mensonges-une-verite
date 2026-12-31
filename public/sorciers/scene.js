// 🎬 Rendu du duel des sorciers, dans l'ordre demandé :
//   (3) reflets planaires du sol  →  image HDR  →  (4) halo UnrealBloomPass  →  (6) étalonnage ACES, vignette, grain et ondes de choc
// Le ciel, la lune, la brume et la qualité automatique sont ici aussi. Les réglages à retoucher sont dans STYLE et NIVEAUX.
import * as THREE from '../golf/vendor/three.js';
export const STYLE = {
  expo: 0.74,
  bloom: { force: 0.34, rayon: 0.55, seuil: 1.05, plafond: 2.2 },                           // seuil 1,0 : seuls les sorts, flammes, runes et vitraux brillent
  image: { contraste: 1.13, saturation: 1.06, vignette: 0.46, grain: 0.03, ombres: [0.008, 0.002, 0.034], lumieres: [0.03, 0.013, -0.018] },     // ombres vers le bleu-violet, lumières vers l'or
  reflet: { force: 0.85, distorsion: 0.018 },
};
const NIVEAUX = [
  { ratio: 1, msaa: 0, reflet: 256, ombre: 1024, part: 0.4, tex: 256, bloom: 0.4 }, { ratio: 1.35, msaa: 0, reflet: 384, ombre: 1024, part: 0.6, tex: 256, bloom: 0.5 },
  { ratio: 1.5, msaa: 2, reflet: 640, ombre: 2048, part: 1, tex: 512, bloom: 0.5 }, { ratio: 1.6, msaa: 4, reflet: 1024, ombre: 2048, part: 1, tex: 512, bloom: 0.5 },
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LUNE = V(-0.4, 0.285, -0.89).normalize(), CLAIR = V(-0.46, 0.62, -0.64).normalize();       // la lune dans le ciel ; sa lumière, un peu plus haute pour des ombres lisibles
const PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const f3 = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
const F_FIN = (I) => `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec4 onde[4]; uniform float t, aspect, expo, froid, aberr; uniform vec3 eclat;
  vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c = A * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(B * c, 0., 1.); }
  void main(){ vec2 u = vUv; float lu = 0.;
    for (int i = 0; i < 4; i++) { vec4 o = onde[i]; if (o.w <= 0.) continue; vec2 d = (vUv - o.xy) * vec2(aspect, 1.); float r = length(d), k = (r - o.z) / (.028 + o.z * .16), a = exp(-k * k) * o.w; u -= d / max(r, 1e-3) * a * .05 / vec2(aspect, 1.); lu += a; }      // distorsion des ondes de choc
    vec2 e = (vUv - .5) * (aberr + lu * .5) * .012; vec3 c = vec3(texture2D(tDiffuse, u + e).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u - e).b); if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.);
    c *= 1. + lu * .35; c += eclat; vec2 q = vUv - .5; c *= 1. - ${I.vignette.toFixed(3)} * smoothstep(.1, .62, dot(q, q) * 1.5); { float m = max(c.r, max(c.g, c.b)); if (m > 1.1) c *= (1.1 + (m - 1.1) / (1. + (m - 1.1) * .42)) / m; } c = aces(c * expo / .6);
    float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, ${I.saturation.toFixed(3)} - froid * .55), 0.); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), ${((I.contraste - 1) * 2.4).toFixed(3)});
    c += ${f3(I.ombres)} * (1. - l) * (1. - l) + ${f3(I.lumieres)} * l; c += (fract(sin(dot(gl_FragCoord.xy + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * ${I.grain.toFixed(3)} * (1. - l * .6); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;
const CIEL_F = `varying vec3 vD; uniform vec3 lune; uniform float t, eclair; uniform vec3 colEclair;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 5; i++){ s += a*n(p); p = mat2(.8,.6,-.6,.8)*p*2.03 + 17.; a *= .5; } return s; }
  void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, lune), 0.);
    vec3 c = mix(vec3(.045, .034, .1), vec3(.02, .028, .085), smoothstep(0., .35, y)); c = mix(c, vec3(.006, .009, .035), smoothstep(.3, .9, y)); c += vec3(.07, .035, .1) * exp(-y * 9.) ;
    vec2 q = d.xz / (y + .35) * 70.; float e = h(floor(q)); c += vec3(.8, .85, 1.) * step(.985, e) * smoothstep(.42, .05, length(fract(q) - .5)) * (.6 + .4 * sin(t * 1.7 + e * 900.)) * smoothstep(.06, .3, y) * (.4 + 2. * fract(e * 77.));
    // la lune : disque, mers, halo
    float disque = smoothstep(.99845, .99865, s); vec3 r = normalize(cross(lune, vec3(0,1,0))), b = cross(r, lune); vec2 m = vec2(dot(d, r), dot(d, b)) * 34.; float mer = fbm(m * 1.3 + 4.); c = mix(c, vec3(1.9, 1.95, 2.15) * (.62 + .55 * smoothstep(.3, .7, mer)) * sqrt(max(0.05, 1. - dot(m, m) * .3)), disque);
    c += vec3(.42, .48, .85) * (pow(s, 12.) * .13 + pow(s, 90.) * .3 + pow(s, 900.) * .5);
    vec2 p = d.xz / (y + .14) * vec2(.75, 1.5); float f1 = fbm(p + t * vec2(.014, .004)), f2 = fbm(p * 1.3 + lune.xz * .35 + t * vec2(.014, .004)), k = smoothstep(.42, .82, f1 + .06) * smoothstep(.02, .16, y);
    vec3 cn = mix(vec3(.018, .02, .05), vec3(.34, .36, .6), clamp((f1 - f2) * 1.8 + pow(s, 6.) * .75, 0., 1.)); c = mix(c, cn, k * .88); c += colEclair * eclair * (.12 + .9 * k * smoothstep(.4, .8, f1));
    gl_FragColor = vec4(c, 1.); }`;
const memoire = { get: (k) => { try { return JSON.parse(sessionStorage.getItem('gfx:' + k)); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem('gfx:' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
const mobile = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100;
const CHUNKS = ['fog_vertex', 'fog_pars_vertex', 'fog_fragment', 'fog_pars_fragment'], ORIGINE = Object.fromEntries(CHUNKS.map((c) => [c, THREE.ShaderChunk[c]]));

export function creerScene(canvas) {
  // brume magique : plus dense près du sol, bleutée, et qui s'illumine du côté de la lune
  Object.assign(THREE.ShaderChunk, {
    fog_pars_vertex: '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogP;\n#endif', fog_vertex: '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogP = (inverse(viewMatrix) * mvPosition).xyz;\n#endif', fog_pars_fragment: '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogP; uniform float fogNear; uniform float fogFar;\n#endif',
    fog_fragment: `#ifdef USE_FOG\n { vec3 fd = normalize(vFogP - cameraPosition); float k = max(0., vFogDepth - fogNear) / (fogFar - fogNear), q = 1. - exp(-k * (.55 + 2.2 * exp(-max(0., vFogP.y) * .22))); float so = pow(max(0., dot(fd, ${f3(LUNE.toArray())})), 5.); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1. + so * 2.2), clamp(q, 0., 1.)); }\n#endif`,
  });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 600), Q = {}; camera.layers.enable(1); const camera2 = camera.clone();   // la seconde sert à l'écran partagé
  scene.fog = new THREE.Fog(0x15142f, 10, 105);
  let niveau = -1, echelle = 1, L = 0, H = 0, nM = 0, T = 0, chaines = {}, fige = false;
  const UC = { lune: { value: LUNE }, t: { value: 0 }, eclair: { value: 0 }, colEclair: { value: new THREE.Color(0.6, 0.6, 1) } }, ciel = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), new THREE.ShaderMaterial({ uniforms: UC, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: CIEL_F })); ciel.frustumCulled = false; ciel.renderOrder = -10; scene.add(ciel);

  // ─── Lumières : la lune à contre-jour (ombres vers la caméra), un appoint chaud côté public, la voûte bleu nuit ───
  const lune = new THREE.DirectionalLight(0xa9bcff, 3.6), oc = lune.shadow.camera; lune.position.copy(CLAIR).multiplyScalar(30).add(V(4, 3, 0)); lune.castShadow = true; Object.assign(oc, { left: -9, right: 9, top: 8, bottom: -8, near: 5, far: 60 }); lune.shadow.bias = -0.0005; lune.shadow.normalBias = 0.03; lune.shadow.radius = 3;
  const appoint = new THREE.DirectionalLight(0xffc48a, 1.05); appoint.position.set(3, 6, 12); const appoint2 = new THREE.DirectionalLight(0x8a7bff, 0.55); appoint2.position.set(-9, 4, 6); const voute = new THREE.HemisphereLight(0x4a58b0, 0x1c1428, 0.62); scene.add(lune, lune.target, appoint, appoint2, voute);
  const pmrem = new THREE.PMREMGenerator(renderer), aPart = new THREE.Scene(); let env = null;
  function environnement() { const s = new THREE.Mesh(new THREE.SphereGeometry(30, 16, 8), new THREE.MeshBasicMaterial({ color: 0x000000 })), l = (x, y, z, c, k, t) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(t, t * 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); aPart.add(m); return m; }; void s; const a = [l(0, 5, -14, 0xffa858, 5, 7), l(-12, 6, -5, 0x7f8cff, 4, 6), l(12, 3, 4, 0xffb468, 3, 4), l(-10, 2, 9, 0xff9a50, 2.4, 4), l(3, 12, 6, 0x6f7de0, 1.6, 8)]; aPart.add(ciel); env = pmrem.fromScene(aPart, 0.03, 0.1, 600); scene.add(ciel); scene.environment = env.texture; scene.environmentIntensity = 0.5; for (const m of a) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } }

  // ─── EFFET 3 : reflet planaire. La scène est redessinée depuis une caméra placée sous le sol, en miroir, avec un plan de coupe au ras du marbre. ───
  const miroir = new THREE.PerspectiveCamera(), matR = new THREE.Matrix4(), plan = new THREE.Plane(), coupe = new THREE.Vector4(), qv = new THREE.Vector4(), cible = V(), vue = V(), n = V(0, 1, 0), cw = V(), rm = new THREE.Matrix4(), reflet = { rt: null, matrice: { value: matR }, tex: { value: null }, sol: null, actif: true };
  function refleter(camera) {
    if (!reflet.sol || !reflet.rt || !reflet.actif) return; cw.setFromMatrixPosition(camera.matrixWorld); if (cw.y < 0.02) return; rm.extractRotation(camera.matrixWorld); vue.copy(cw); vue.y = -vue.y; cible.set(0, 0, -1).applyMatrix4(rm).add(cw); cible.y = -cible.y;
    miroir.position.copy(vue); miroir.up.set(0, 1, 0).applyMatrix4(rm).reflect(n); miroir.lookAt(cible); miroir.near = camera.near; miroir.far = camera.far; miroir.updateMatrixWorld(); miroir.projectionMatrix.copy(camera.projectionMatrix);
    matR.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(miroir.projectionMatrix).multiply(miroir.matrixWorldInverse);
    plan.setFromNormalAndCoplanarPoint(n, V(0, 0.0, 0)).applyMatrix4(miroir.matrixWorldInverse); coupe.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); const p = miroir.projectionMatrix.elements; qv.set((Math.sign(coupe.x) + p[8]) / p[0], (Math.sign(coupe.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); coupe.multiplyScalar(2 / coupe.dot(qv)); p[2] = coupe.x; p[6] = coupe.y; p[10] = coupe.z + 1 - 0.003; p[14] = coupe.w;
    reflet.sol.visible = false; const o = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(reflet.rt); renderer.clear(); renderer.render(scene, miroir); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = o; reflet.sol.visible = true;
  }

  // ─── EFFETS 4 et 6 : halo UnrealBloomPass sur l'image HDR, puis étalonnage ───
  const UF = { tDiffuse: { value: null }, onde: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, t: { value: 0 }, aspect: { value: 1 }, expo: { value: STYLE.expo }, froid: { value: 0 }, aberr: { value: 0.12 }, eclat: { value: new THREE.Color(0, 0, 0) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: UF, vertexShader: PLEIN, fragmentShader: F_FIN(STYLE.image), depthTest: false, depthWrite: false })), plate = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const etalonnage = { enabled: true, needsSwap: false, clear: false, renderToScreen: true, setSize() {}, dispose() {}, render(r, ecrit, lu) { UF.tDiffuse.value = lu.texture; r.setRenderTarget(this.renderToScreen ? null : ecrit); r.render(quad, plate); } };
  const fermer = () => { for (const c of Object.values(chaines)) { c.composer.dispose(); c.bloom.dispose(); } chaines = {}; };
  // une chaîne d'images pour l'écran entier, une autre pour une moitié : en écran partagé, rien ne déborde chez le voisin
  function chaine(deux) {
    const nom = deux ? 'moitie' : 'plein'; if (chaines[nom]) return chaines[nom]; const w = Math.max(2, Math.floor((L * renderer.getPixelRatio()) / (deux ? 2 : 1))), h = Math.max(2, Math.floor(H * renderer.getPixelRatio()));
    const composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Math.min(renderer.capabilities.maxSamples || 0, Q.msaa) })); composer.setPixelRatio(1); composer.setSize(w, h);
    const rendu = new THREE.RenderPass(scene, camera); composer.addPass(rendu); const b = STYLE.bloom, bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), b.force, b.rayon, b.seuil); const t0 = bloom.setSize.bind(bloom); bloom.setSize = (x, y) => t0(Math.max(8, Math.round(x * Q.bloom * 2)), Math.max(8, Math.round(y * Q.bloom * 2))); bloom.setSize(w, h); { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace(/gl_FragColor\s*=\s*([^;]+);/, `gl_FragColor = $1; gl_FragColor.rgb *= min(1., ${b.plafond.toFixed(2)} / max(1e-3, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))));`); m.needsUpdate = true; } composer.addPass(bloom); composer.addPass(etalonnage); return (chaines[nom] = { composer, bloom, rendu });
  }
  function monter() {
    fermer(); reflet.rt?.dispose(); const w = L, h = H; chaine(false); const rh = Q.reflet; reflet.rt = new THREE.WebGLRenderTarget(Math.round(rh * Math.min(2, Math.max(0.6, w / h))), rh, { type: THREE.HalfFloatType }); reflet.rt.texture.generateMipmaps = true; reflet.rt.texture.minFilter = THREE.LinearMipmapLinearFilter; reflet.tex.value = reflet.rt.texture;
  }
  function taille(force) { if (!force && L && ++nM % 12) return; const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!force && l === L && h === H) return; L = l; H = h; renderer.setPixelRatio(Math.min(Q.ratio, Math.max(1, devicePixelRatio || 1)) * echelle); renderer.setSize(l, h, false); camera.aspect = l / h; monter(); }
  function regler(k) { k = Math.max(0, Math.min(3, Math.round(k))); if (k === niveau) return; niveau = k; Object.assign(Q, NIVEAUX[k]); if (lune.shadow.mapSize.x !== Q.ombre) { lune.shadow.mapSize.set(Q.ombre, Q.ombre); lune.shadow.map?.dispose(); lune.shadow.map = null; } if (L) taille(true); }

  // qualité automatique : la finesse de l'image baisse d'abord, puis le niveau d'effets
  let somme = 0, nb = 0, reference = 0, depart = null; function surveiller(dt) { if (fige || dt > 0.25) return; somme += dt; nb++; if (somme < 1.6) return; const m = somme / nb; somme = nb = 0; if (reference && m > reference * 0.9 && m < 1 / 26) { echelle = depart[1]; regler(depart[0]); taille(true); fige = true; return; } if (m > 1 / 45) { if (!depart) depart = [niveau, echelle]; if (echelle > 0.74) { reference = 0; echelle -= 0.13; taille(true); } else if (niveau > 0) { reference = m; echelle = 1; regler(niveau - 1); taille(true); } } else reference = 0; memoire.set('sorciers', [niveau, Math.round(echelle * 100) / 100]); }
  const ondes = []; const p3 = V();
  function vue1(dt, camera, deux) {
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); UF.aspect.value = camera.aspect; for (let i = 0; i < 4; i++) { const o = ondes[i], u = UF.onde.value[i]; if (!o) { u.w = 0; continue; } p3.copy(o.p).project(camera); u.set(p3.x * 0.5 + 0.5, p3.y * 0.5 + 0.5, o.r, p3.z < 1 ? o.f : 0); }
    refleter(camera); const C = chaine(deux); C.rendu.camera = camera; C.composer.render(dt);
  }
  const API = {
    renderer, scene, camera, camera2, Q, lune, appoint, voute, reflet, UF, ciel: UC, get niveau() { return niveau; }, get T() { return T; }, surveiller,
    demarrer(force) { if (force != null) { fige = true; regler(force); return; } const m = memoire.get('sorciers'); if (m) { echelle = m[1]; regler(m[0]); } else regler(mobile() ? 1 : 3); }, environnement,
    // onde de choc : anneau de distorsion à l'écran, à partir d'un point du monde
    onde(p, force = 1, vitesse = 0.9) { if (ondes.length > 3) ondes.shift(); ondes.push({ p: p.clone(), r: 0.01, f: force, v: vitesse }); },
    eclat(c, k) { UF.eclat.value.set(c).multiplyScalar(k); }, foudre(k, c) { UC.eclair.value = Math.max(UC.eclair.value, k); if (c) UC.colEclair.value.set(c); },
    // deux : écran partagé, camera à gauche et camera2 à droite
    cadre(deux) { const a = L / H || canvas.clientWidth / canvas.clientHeight || 16 / 9; camera.aspect = camera2.aspect = deux ? a / 2 : a; return a; },
    dessiner(dt, deux = false) {
      T += dt; taille(); UC.t.value = T; UC.eclair.value *= Math.exp(-dt * 5); UF.t.value = Math.floor(T * 24) % 97; UF.eclat.value.multiplyScalar(Math.exp(-dt * 9)); API.cadre(deux);
      for (const o of ondes) { o.r += dt * o.v; o.f *= Math.exp(-dt * 3.2); } while (ondes.length && ondes[0].f < 0.02) ondes.shift();
      renderer.info.reset(); if (!deux) return vue1(dt, camera, false); const m = Math.round(L / 2), ombres = renderer.shadowMap.autoUpdate; renderer.setScissorTest(true);
      [camera, camera2].forEach((c, i) => { const x = i ? m : 0, l = i ? L - m : m; renderer.setViewport(x, 0, l, H); renderer.setScissor(x, 0, l, H); if (i) renderer.shadowMap.autoUpdate = false; vue1(dt, c, true); }); renderer.shadowMap.autoUpdate = ombres; renderer.setScissorTest(false); renderer.setViewport(0, 0, L, H);
    },
    // tout est dessiné une fois pendant le chargement, même ce qui est caché : aucun à-coup au premier sort. Puis l'appareil est chronométré.
    prechauffer() {
      taille(true); const c = [], f = []; scene.traverse((o) => { if (!o.visible) { c.push(o); o.visible = true; } if (o.frustumCulled) { f.push(o); o.frustumCulled = false; } }); API.dessiner(0); for (const o of c) o.visible = false; for (const o of f) o.frustumCulled = true; if (fige || memoire.get('sorciers')) return;
      const gl = renderer.getContext(), px = new Uint8Array(4), mesure = () => { API.dessiner(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 4; i++) { API.dessiner(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - a) / 4; }, ms = mesure(); if (ms > 22 && niveau > 0) regler(niveau - (ms > 42 && niveau > 1 ? 2 : 1));
    },
    detruire() { Object.assign(THREE.ShaderChunk, ORIGINE); fermer(); reflet.rt?.dispose(); env?.dispose(); pmrem.dispose(); quad.geometry.dispose(); quad.material.dispose(); ciel.geometry.dispose(); ciel.material.dispose(); lune.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  }; return API;
}
