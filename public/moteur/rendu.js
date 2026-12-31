// 🎬 Moteur graphique commun : rendu, étalonnage, ombres de contact, halo, rayons de soleil et qualité automatique.
// Chaque jeu garde sa scène, ses lumières et son style ; il confie ici le dessin de l'image. Voir README.md.
import * as THREE from '../golf/vendor/three.js';

// 0 = PERFORMANCE · 1 = ÉLEVÉ · 2 = ÉLEVÉ avec effets d'image · 3 = ULTRA. Un jeu peut ajouter ou remplacer des réglages.
export const NIVEAUX = [
  { nom: 'performance', ratio: 1, ombre: 512, effets: false, ao: 0, msaa: 0, rayons: false, detail: 0, part: 0.4 },
  { nom: 'élevé', ratio: 1.5, ombre: 1024, effets: false, ao: 0, msaa: 0, rayons: false, detail: 1, part: 0.7 },
  { nom: 'élevé', ratio: 1.5, ombre: 1024, effets: true, ao: 0, msaa: 2, rayons: false, detail: 1, part: 1 },
  { nom: 'ultra', ratio: 1.6, ombre: 2048, effets: true, ao: 10, msaa: 4, rayons: true, detail: 2, part: 1 },
];
// Étalonnage par défaut ; chaque univers le nuance. teinteO / teinteH : couleur ajoutée dans les ombres / les lumières.
const STYLE = { ton: 'Neutral', contraste: 1.06, saturation: 1.05, teinteO: [0, 0, 0], teinteH: [0, 0, 0], vignette: 0.22, grain: 0.012, halo: 0.5, seuil: 1.05, ao: 1, rayonAo: 0.55, rayons: 0 };

// L'étalonnage est placé dans la fonction de tons de Three.js : il s'applique donc aussi sur les téléphones, sans passe d'image en plus.
const TONS = THREE.ShaderChunk.tonemapping_pars_fragment, f3 = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
function etalonner(S) {
  THREE.ShaderChunk.tonemapping_pars_fragment = TONS.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = clamp(${S.ton}ToneMapping(color), 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722));
    c = max(mix(vec3(l), c, ${S.saturation.toFixed(3)}), 0.); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), ${((S.contraste - 1) * 2.4).toFixed(3)});
    c += ${f3(S.teinteO)} * (1. - l) * (1. - l) + ${f3(S.teinteH)} * l; return pow(clamp(c, 0., 1.), vec3(2.2)); }`);
}

const PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const passe = (frag, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: PLEIN, fragmentShader: `varying vec2 vUv;\n${frag}`, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...o });
const PROF = `uniform sampler2D prof; uniform vec2 plan; float lin(vec2 u){ float d = texture2D(prof, u).r; return plan.x * plan.y / (plan.y - d * (plan.y - plan.x)); }`;
const F_AO = `${PROF} uniform vec4 rect; uniform vec2 proj, pas; uniform float rayon, force;
  vec3 pos(vec2 u){ u = (floor(u / pas) + .5) * pas; float z = lin(u); return vec3(((u - rect.xy) / rect.zw * 2. - 1.) * proj * z, -z); }
  void main(){ vec2 u = rect.xy + vUv * rect.zw - pas * .25; vec3 p = pos(u); if (-p.z > plan.y * .6 || -p.z > 160.) { gl_FragColor = vec4(1.); return; }
    vec3 a = pos(u + vec2(pas.x, 0.)) - p, b = p - pos(u - vec2(pas.x, 0.)), c = pos(u + vec2(0., pas.y)) - p, d = p - pos(u - vec2(0., pas.y));
    vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
    float bruit = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) * 6.2832, R = rayon * (1. + -p.z * .03), s = 0.; vec2 e = min(R / (proj * -p.z) * .5, vec2(.09)) * rect.zw;
    for (int i = 0; i < N; i++) { float k = (float(i) + .5) / float(N), t = bruit + float(i) * 2.39996; vec2 q = clamp(u + vec2(cos(t), sin(t)) * e * sqrt(k), rect.xy + pas, rect.xy + rect.zw - pas); vec3 v = pos(q) - p; float d2 = dot(v, v); s += max(0., dot(v, n) - .02 - .0025 * -p.z) / (d2 + .03 * R * R) * max(0., 1. - d2 / (R * R)); }
    gl_FragColor = vec4(vec3(clamp(1. - force * s * R * 1.5 / float(N), 0., 1.)), 1.); }`;
const F_FLOU = `${PROF} uniform sampler2D tex; uniform vec2 pas; void main(){ float z = lin(vUv), s = 0., w = 0.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 u = vUv + (vec2(float(x), float(y)) + .5) * pas; float k = max(.001, 1. - abs(lin(u) - z) / (.02 * z + .05)); s += texture2D(tex, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.); }`;
const F_BAS = `uniform sampler2D tex; uniform vec2 pas; uniform float seuil; vec3 p(vec2 o){ vec3 c = texture2D(tex, vUv + o * pas).rgb; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.); c = clamp(c, 0., 24.); if (seuil > 0.) { float m = max(c.r, max(c.g, c.b)), q = clamp(m - seuil + .25, 0., .5); c *= max(q * q * 2., m - seuil) / max(m, 1e-4); c /= 1. + max(c.r, max(c.g, c.b)) * .25; } return c; }
  void main(){ gl_FragColor = vec4((p(vec2(0.)) * 4. + p(vec2(-1.)) + p(vec2(1.)) + p(vec2(1., -1.)) + p(vec2(-1., 1.))) / 8., 1.); }`;
const F_HAUT = `uniform sampler2D tex; uniform vec2 pas; uniform float force; vec3 p(float x, float y){ return texture2D(tex, vUv + vec2(x, y) * pas).rgb; }
  void main(){ gl_FragColor = vec4((p(-1., -1.) + p(1., -1.) + p(-1., 1.) + p(1., 1.) + 2. * (p(-1., 0.) + p(1., 0.) + p(0., -1.) + p(0., 1.)) + 4. * p(0., 0.)) / 16. * force, 1.); }`;
const F_RAYONS = `uniform sampler2D tex, prof; uniform vec2 centre; uniform float force; void main(){ vec2 d = (centre - vUv) / 26., u = vUv + d * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .0058)))); vec3 s = vec3(0.); float w = 1.; for (int i = 0; i < 26; i++) { if (texture2D(prof, u).r > .99999) s += min(texture2D(tex, u).rgb, vec3(3.)) * w * smoothstep(.75, .0, length((u - centre) * vec2(1.4, 1.))); w *= .955; u += d; } gl_FragColor = vec4(s / 26. * force, 1.); }`;
const F_FIN = `uniform sampler2D tex, tAo, tHalo, tRay; uniform float ao, halo, ray, vignette, grain, t;
  void main(){ vec3 c = texture2D(tex, vUv).rgb; if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.); float l = dot(c, vec3(.3, .6, .1)); if (ao > 0.) c *= mix(mix(vec3(.10, .07, .16), vec3(1.), texture2D(tAo, vUv).r), vec3(1.), max(1. - ao, smoothstep(1.2, 3., l)));
    if (halo > 0.) c += texture2D(tHalo, vUv).rgb * halo; if (ray > 0.) c += texture2D(tRay, vUv).rgb; vec2 q = vUv - .5; c *= 1. - vignette * smoothstep(.12, .62, dot(q, q) * 1.5);
    gl_FragColor = vec4(max(c, 0.), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * grain; }`;

// La puissance trouvée est gardée d'une partie à l'autre : l'appareil n'est mesuré qu'une fois par visite.
const memoire = { get: (k) => { try { return JSON.parse(sessionStorage.getItem('gfx:' + k)); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem('gfx:' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
export const mobile = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100;

export function creerRendu(canvas, { style = {}, niveaux = [], surNiveau, surTaille, nom = 'jeu', fond } = {}) {
  const S = { ...STYLE, ...style }; etalonner(S);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; if (fond != null) renderer.setClearColor(fond);
  const plafond = renderer.capabilities.maxSamples || 0, flottant = !!renderer.extensions.get('EXT_color_buffer_float') || !!renderer.extensions.get('EXT_color_buffer_half_float');
  const Q = {}; let niveau = -1, L = 0, H = 0, nMesure = 0, echelle = 1, t = 0;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), plate = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const jouer = (m, cible) => { quad.material = m; renderer.setRenderTarget(cible); renderer.render(quad, plate); };

  // Une chaîne d'images par taille de vue : en écran partagé, chaque vue est traitée comme une image complète (rien ne déborde chez le voisin).
  const chaines = new Map();
  function fermer() { for (const c of chaines.values()) { for (const x of c.cibles) x.dispose(); c.scene.depthTexture?.dispose(); for (const m of Object.values(c.m)) m.dispose(); } chaines.clear(); }
  function chaine(x, y) { const k = `${x}x${y}`; let C = chaines.get(k); if (C) return C; if (chaines.size > 6) fermer(); C = ouvrir(); C.scene.setSize(x, y); C.bas.forEach((b, i) => b.setSize(Math.max(2, x >> (i + 1)), Math.max(2, y >> (i + 1)))); C.ao?.forEach((a) => a.setSize(Math.max(2, x >> 1), Math.max(2, y >> 1))); C.ray?.setSize(Math.max(2, x >> 2), Math.max(2, y >> 2)); chaines.set(k, C); return C; }
  function ouvrir() {
    const c = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), scene = c({ depthBuffer: true, samples: Math.min(plafond, Q.msaa) }), bas = [0, 1, 2, 3, 4].map(() => c());
    if (Q.ao || (Q.rayons && S.rayons)) { scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); }
    const ao = Q.ao ? [0, 1].map(() => c({ type: THREE.UnsignedByteType })) : null, ray = Q.rayons && S.rayons ? c() : null, v2 = () => new THREE.Vector2();
    return { scene, bas, ao, ray, cibles: [scene, ...bas, ...(ao || []), ...(ray ? [ray] : [])], m: {
      bas: passe(F_BAS, { tex: null, pas: v2(), seuil: 0 }), haut: passe(F_HAUT, { tex: null, pas: v2(), force: 1 }, { blending: THREE.AdditiveBlending, transparent: true }),
      fin: passe(F_FIN, { tex: scene.texture, tAo: ao?.[1].texture, tHalo: bas[0].texture, tRay: ray?.texture, ao: ao ? S.ao : 0, halo: S.halo, ray: 0, vignette: S.vignette, grain: S.grain, t: 0 }, { toneMapped: true }),
      ...(ao ? { ao: passe(F_AO, { prof: scene.depthTexture, plan: v2(), rect: new THREE.Vector4(0, 0, 1, 1), proj: v2(), pas: v2(), rayon: S.rayonAo, force: 1 }, { defines: { N: Q.ao } }), flou: passe(F_FLOU, { prof: scene.depthTexture, tex: ao[0].texture, plan: v2(), pas: v2() }) } : {}), ...(ray ? { ray: passe(F_RAYONS, { tex: scene.texture, prof: scene.depthTexture, centre: v2(), force: 0 }) } : {}) } };
  }
  function regler(n) {
    n = Math.max(0, Math.min(3, Math.round(n))); if (n === niveau) return; niveau = n; Object.assign(Q, NIVEAUX[n], niveaux[n]); if (!flottant) Q.effets = false;
    fermer(); L = 0; surNiveau?.(Q, n);
  }
  function taille() {                                      // la taille de l'écran change rarement : on ne la relit que toutes les 12 images
    if (L && ++nMesure % 12) return false; const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (l === L && h === H) return false; L = l; H = h;
    renderer.setPixelRatio((Q.ratio < 1 ? Q.ratio : Math.min(Q.ratio, Math.max(1, devicePixelRatio || 1))) * echelle); renderer.setSize(l, h, false); const r = renderer.getPixelRatio(); fermer();
    surTaille?.(l, h, r); return true;
  }
  const soleilEcran = new THREE.Vector3();
  // vues : [{ camera, x, y, l, h }] entre 0 et 1 (écran partagé), ou une seule caméra. soleil : direction du soleil, pour les rayons.
  // ombreCommune : les ombres sont calculées une seule fois pour toutes les vues (à utiliser si « avant » ne déplace pas la lumière)
  function rendre(scene, vues, dt = 0.016, { soleil = null, avant = null, ombreCommune = false } = {}) {
    taille(); t = (t + dt) % 100; const seule = !Array.isArray(vues), l = seule ? [{ camera: vues, x: 0, y: 0, l: 1, h: 1 }] : vues, r = renderer.getPixelRatio();
    renderer.info.autoReset = false; renderer.info.reset(); const ombres = renderer.shadowMap.autoUpdate;
    for (const v of l) {
      if (ombreCommune && v !== l[0]) renderer.shadowMap.autoUpdate = false;
      const x = Math.round(v.x * L), w = Math.round((v.x + v.l) * L) - x, h = Math.round(v.h * H), y = H - Math.round(v.y * H) - h, ecran = () => { renderer.setScissorTest(!seule); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); };
      avant?.(v, w / h, h * r); renderer.setRenderTarget(null); ecran(); if (!Q.effets) { renderer.render(scene, v.camera); continue; }
      const C = chaine(Math.max(2, Math.floor(w * r)), Math.max(2, Math.floor(h * r))); renderer.setRenderTarget(C.scene); renderer.render(scene, v.camera); const ombre = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; effets(C, v.camera, seule ? soleil : null); jouer(C.m.fin, null); renderer.shadowMap.autoUpdate = ombre;
    }
    renderer.setScissorTest(false); renderer.shadowMap.autoUpdate = ombres;
  }
  function effets(C, c, soleil) {
    const m = C.m, W = C.scene.width, HH = C.scene.height;
    if (C.ao) { const u = m.ao.uniforms, a = C.ao[0], k = Math.tan((c.fov * Math.PI) / 360) / (c.zoom || 1); u.pas.value.set(1 / W, 1 / HH); u.plan.value.set(c.near, c.far); u.proj.value.set(k * c.aspect, k); jouer(m.ao, a); m.flou.uniforms.plan.value.set(c.near, c.far); m.flou.uniforms.pas.value.set(1 / a.width, 1 / a.height); jouer(m.flou, C.ao[1]); }
    if (S.halo > 0) { let src = C.scene; C.bas.forEach((b, i) => { const u = m.bas.uniforms; u.tex.value = src.texture; u.pas.value.set(1 / src.width, 1 / src.height); u.seuil.value = i ? 0 : S.seuil / renderer.toneMappingExposure; jouer(m.bas, b); src = b; }); renderer.autoClear = false; for (let i = 4; i > 0; i--) { const u = m.haut.uniforms; u.tex.value = C.bas[i].texture; u.pas.value.set(1 / C.bas[i].width, 1 / C.bas[i].height); u.force.value = 0.85; jouer(m.haut, C.bas[i - 1]); } renderer.autoClear = true; }
    m.fin.uniforms.ray.value = 0; if (C.ray && soleil) { soleilEcran.copy(soleil).multiplyScalar(500).add(c.position).project(c); const d = Math.max(Math.abs(soleilEcran.x), Math.abs(soleilEcran.y)), k = soleilEcran.z < 1 ? Math.max(0, Math.min(1, (1.7 - d) / 0.8)) : 0; if (k > 0) { m.ray.uniforms.centre.value.set(soleilEcran.x / 2 + 0.5, soleilEcran.y / 2 + 0.5); m.ray.uniforms.force.value = k * S.rayons; jouer(m.ray, C.ray); m.fin.uniforms.ray.value = 1; } }
    m.fin.uniforms.t.value = Math.floor(t * 24);
  }

  // ─── Qualité automatique : d'abord la finesse de l'image, puis le niveau d'effets. Remonte si l'allègement n'apporte rien (appareil bloqué à 30 images par seconde). ───
  let somme = 0, nb = 0, reference = 0, depart = null, fige = false, calme = 0;
  function surveiller(dt) {
    if (fige || dt > 0.25) return; somme += dt; nb++; if (somme < 1.5) return; const m = somme / nb; somme = nb = 0;
    if (reference && m > reference * 0.9 && m < 1 / 26) { echelle = depart[1]; regler(depart[0]); L = 0; fige = true; return; }      // toujours 30 images pile : c'est l'appareil qui plafonne
    if (m > 1 / 46) { calme = 0; if (!depart) depart = [niveau, echelle]; if (echelle > 0.72) { reference = 0; echelle = Math.max(0.7, echelle - 0.15); L = 0; } else if (niveau > 0) { reference = m; echelle = 1; regler(niveau - 1); } }
    else { reference = 0; if (echelle < 1 && m < 1 / 57 && ++calme > 8) { calme = 0; echelle = Math.min(1, echelle + 0.1); L = 0; } }
    memoire.set(nom, [niveau, Math.round(echelle * 100) / 100]);
  }
  return {
    renderer, Q, S, regler, taille, rendre, surveiller, get niveau() { return niveau; }, get L() { return L; }, get H() { return H; }, get hauteur() { return H * renderer.getPixelRatio(); }, fixe() { fige = true; },
    // Choisit le niveau de départ. force : demandé par l'adresse (?qualite=N). Sinon : dernier résultat connu, ou le niveau conseillé.
    demarrer(force, conseil) { if (force != null) { fige = true; regler(force); return; } const m = memoire.get(nom); if (m) { echelle = m[1]; regler(Math.min(m[0], 3)); } else regler(conseil ?? (mobile() ? 1 : 3)); },
    // Pendant le chargement : tout est dessiné une fois, même ce qui est caché, avec et sans effets. Puis l'appareil est chronométré :
    // un téléphone rapide gagne les effets d'image, un appareil lent est allégé avant même le début de la partie.
    prechauffer(scene, camera, plus) {
      taille(); const caches = [], coupes = []; scene.traverse((o) => { if (!o.visible) { caches.push(o); o.visible = true; } if (o.frustumCulled) { coupes.push(o); o.frustumCulled = false; } });
      const direct = () => { renderer.setRenderTarget(null); renderer.render(scene, camera); }; plus?.(); direct(); if (Q.effets) rendre(scene, camera, 0); for (const o of caches) o.visible = false; for (const o of coupes) o.frustumCulled = true;
      if (fige || memoire.get(nom)) return; const gl = renderer.getContext(), px = new Uint8Array(4), attendre = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), mesure = () => { rendre(scene, camera, 0.016); attendre(); const a = performance.now(); for (let i = 0; i < 4; i++) { rendre(scene, camera, 0.016); attendre(); } return (performance.now() - a) / 4; };
      let ms = mesure(); if (mobile() && niveau === 1 && ms < 4.5) { regler(2); taille(); scene.traverse((o) => { if (o.visible === false) caches.push(o); }); ms = mesure(); if (ms > 7.5) regler(1); } else if (ms > 24 && niveau > 0) regler(niveau - (ms > 45 && niveau > 1 ? 2 : 1)); this.mesure = Math.round(ms * 10) / 10; taille();
    },
    detruire() { fermer(); quad.geometry.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
