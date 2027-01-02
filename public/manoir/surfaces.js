// 🧱 Les surfaces de la maison : couleur, relief, éclat et profondeur sont d'abord dessinés sans lumière, puis chaque lumière ne travaille que sur la zone qu'elle touche.
// Huit lampes, cinq bougies et la lune par les fenêtres coûtent ainsi presque le même prix qu'une seule. Si l'œil et la maison sont immobiles, les surfaces sont gardées telles quelles.
import * as THREE from '../golf/vendor/three.js';
import { U, GLSL, LAMPES, BOUGIES, FEUX, PORTEE, DEMI, pasDOmbre } from './lumieres.js';
const PLEIN = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
const LIRE = `uniform sampler2D g0, g1, g2, prof; uniform mat4 invVP; uniform vec3 oeil; uniform vec2 dims; const float PI_ = 3.14159265;
  vec3 mP, mN, mV, mC, mF; float mR, mM; vec4 mS;
  bool lire(){ ivec2 p = ivec2(gl_FragCoord.xy); float z = texelFetch(prof, p, 0).r; if (z >= 1.) return false; vec4 q = invVP * vec4(gl_FragCoord.xy / dims * 2. - 1., z * 2. - 1., 1.); mP = q.xyz / q.w; vec4 a = texelFetch(g0, p, 0), b = texelFetch(g1, p, 0); mN = normalize(b.xyz); mM = b.w; mR = a.a; mC = a.rgb * a.rgb * 2.; mF = mix(vec3(.04), mC, mM); mV = normalize(oeil - mP); return true; }
  vec3 eclat(vec3 l, vec3 c){ float nl = max(0., dot(mN, l)); if (nl <= 0.) return vec3(0.); vec3 h = normalize(l + mV); float a = mR * mR, a2 = a * a, nv = max(0., dot(mN, mV)), nh = max(0., dot(mN, h)), vh = max(0., dot(mV, h)), d = nh * nh * (a2 - 1.) + 1.; float V = .5 / max(nl * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * nl * nl), 1e-6); vec3 F = mF + (1. - mF) * exp2((-5.55473 * vh - 6.98316) * vh); return c * nl * (mC * (1. - mM) / PI_ + F * V * a2 / (PI_ * d * d)); }`;
// lumières de fond (lune aux fenêtres, pénombre bleue, contre-jour du verdict), lueurs propres et reflets ; la profondeur est recopiée pour que les personnages passent derrière les meubles
const F_FOND = `${LIRE} ${GLSL} uniform vec3 cLune, cFace, dFace, cCiel, cSol, vide; uniform sampler2D uRef, uMir; uniform mat4 uRefM, uMirM; uniform float uRefOn, uMirOn;
  void main(){ gl_FragDepth = 1.; if (!lire()) { gl_FragColor = vec4(vide, 1.); return; } ivec2 p = ivec2(gl_FragCoord.xy); gl_FragDepth = texelFetch(prof, p, 0).r; mS = texelFetch(g2, p, 0);
    float lu = mnLune(mP + mN * .02); vec3 c = eclat(dFace, cFace) + mC * (1. - mM * .75) * mix(cSol, cCiel, .5 * mN.y + .5) * mS.b / PI_; if (lu > .002) for (int i = 0; i < 4; i++) if (uW[i].w > .01) { vec3 N = vec3(uN[i].x, 0., uN[i].z), d = normalize(vec3(0., .58, 0.) - N * .8 - vec3(N.z, 0., -N.x) * .3); c += eclat(d, cLune * mnFenetre(i, mP + mN * .02) * uLune); }
    for (int i = 0; i < 4; i++) if (uW[i].w > .01) { vec3 w = uW[i].xyz - mP; float r2 = dot(w, w); c += mC * cLune * uN[i].y * uLune * .035 * max(0., dot(mN, normalize(w)) * .7 + .3) / (1. + r2 * .55); }
    bool mir = mS.a > .5; float on = mir ? uMirOn : uRefOn * mS.g; if (on > .01) { vec4 r = (mir ? uMirM : uRefM) * vec4(mP, 1.); vec2 u = r.xy / r.w, w = mir ? vec2(0.) : mN.xz * .02; vec3 s = vec3(0.); float fl = mir ? .0012 : .002 + mR * .012; for (int i = 0; i < 5; i++) { float an = float(i) * 2.4; vec2 z = u + w + vec2(cos(an), sin(an)) * fl * sqrt(float(i)); s += mir ? min(texture2D(uMir, z).rgb, vec3(1.3)) : min(texture2D(uRef, z).rgb, vec3(3.)); } s /= 5.; float fr = mir ? .82 : .2 + .6 * pow(1. - max(0., dot(mV, mN)), 3.); c = mir ? mix(min(c, vec3(1.)) * .12, s * vec3(.86, .93, 1.), fr) : c + s * fr * on * (1. - mR * .8) * 1.5; }
    gl_FragColor = vec4(c + mC * mS.r, 1.); }`;
// un miroir ne s'éclaire pas, il renvoie l'image : les lampes et les flammes n'y ajoutent rien
const MIROIR = 'if (texelFetch(g2, ivec2(gl_FragCoord.xy), 0).a > .5) discard;';
const F_LAMPE = `${LIRE} ${GLSL} flat varying int vI; void main(){ if (!lire()) discard; ${MIROIR} float f = mnEclaire(vI, mP); if (f < .002) discard; vec3 v = uL[vI].xyz - mP; float d = length(v); gl_FragColor = vec4(eclat(v / d, mnTeinte(vI) * f * 9.5 / (1.25 + d * .16)), 1.); }`;
// boules de lumière : le peu de clarté qui revient sur la personne à la lampe, les bougies, les feux
const F_BOULE = `${LIRE} ${GLSL} flat varying int vI; void main(){ if (!lire()) discard; ${MIROIR} vec3 cd = mC, s;
    if (vI < ${LAMPES}) { vec3 w = mP - uL[vI].xyz; float r = dot(w, w); if (r > 2.6) discard; s = cd * vec3(1., .85, .62) * uL[vI].w * .22 * (1. - r / 2.6); }
    else if (vI < ${LAMPES + BOUGIES}) { int i = vI - ${LAMPES}; float f = mnBougie(i, mP); if (f < .002) discard; s = eclat(normalize(uB[i].xyz + vec3(0., .25, 0.) - mP), vec3(1., .5, .17) * f) + cd * vec3(1., .46, .15) * f * .09; }
    else { int i = vI - ${LAMPES + BOUGIES}; float f = mnFeu(i, mP); if (f < .002) discard; s = eclat(normalize(uF[i].xyz - mP), uCF[i] * f); }
    gl_FragColor = vec4(s, 1.); }`;

export function creerSurfaces({ renderer, scene, lune, voute, face, fond }) {
  const UG = { g0: { value: null }, g1: { value: null }, g2: { value: null }, prof: { value: null }, invVP: { value: new THREE.Matrix4() }, oeil: { value: new THREE.Vector3() }, dims: { value: new THREE.Vector2() } }, UA = { ...U, ...UG, uRef: U.uRef, uRefM: U.uRefM, uRefOn: U.uRefOn, uMir: U.uMir, uMirM: U.uMirM, uMirOn: U.uMirOn, vide: { value: fond }, cLune: { value: new THREE.Color() }, cFace: { value: new THREE.Color() }, dFace: { value: new THREE.Vector3() }, cCiel: { value: new THREE.Color() }, cSol: { value: new THREE.Color() } };
  const plate = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: UA, vertexShader: PLEIN, fragmentShader: F_FOND, depthFunc: THREE.AlwaysDepth })); quad.frustumCulled = false;
  const ajout = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.BackSide }, copies = (g, n) => { const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', g.attributes.position); if (g.index) o.setIndex(g.index); o.instanceCount = n; return o; };
  const coin = (() => { const l = PORTEE + 1, n = 12, g = new THREE.ConeGeometry((l * Math.tan(DEMI * 1.22)) / Math.cos(Math.PI / n), l, n, 1); g.translate(0, -l / 2, 0); g.rotateZ(Math.PI / 2); return g; })();   // pointe à la lampe, ouverte vers +x
  const UL = { ...U, ...UG }, V_U = `uniform vec4 uL[${LAMPES}]; uniform vec3 uD[${LAMPES}]; uniform vec4 uB[${BOUGIES}]; uniform vec4 uF[${FEUX}]; flat varying int vI;`, lampes = new THREE.Mesh(copies(coin, LAMPES), new THREE.ShaderMaterial({ ...ajout, uniforms: UL, fragmentShader: F_LAMPE, vertexShader: `${V_U} void main(){ vI = gl_InstanceID; vec4 l = uL[vI]; vec3 a = uD[vI], b = normalize(cross(abs(a.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), a)), k = cross(a, b), p = l.xyz + a * (position.x - .04) + b * position.y + k * position.z; gl_Position = l.w < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }` }));
  const boules = new THREE.Mesh(copies(new THREE.IcosahedronGeometry(1, 2), LAMPES + BOUGIES + FEUX), new THREE.ShaderMaterial({ ...ajout, uniforms: UL, fragmentShader: F_BOULE, vertexShader: `${V_U} void main(){ vI = gl_InstanceID; vec4 l = vI < ${LAMPES} ? uL[vI] : vI < ${LAMPES + BOUGIES} ? uB[vI - ${LAMPES}] : uF[vI - ${LAMPES + BOUGIES}]; gl_Position = l.w < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(l.xyz + position * (vI < ${LAMPES} ? 1.75 : 6.2), 1.); }` }));
  const eclairs = new THREE.Scene(); lampes.frustumCulled = boules.frustumCulled = false; eclairs.add(lampes, boules);
  const sceneM = new THREE.Scene(), creux = new THREE.MeshBasicMaterial({ colorWrite: false }), vp = new THREE.Matrix4(), ligne = new THREE.Vector3(); let maison = null, refaits = 0, carte = null; creux.side = THREE.DoubleSide;
  // carte d'ombres de la lampe que l'on tient : la maison et les personnes vues depuis la lampe (couche 1 : ce qui porte une ombre)
  const oeilL = new THREE.PerspectiveCamera((DEMI * 2.5 * 180) / Math.PI, 1, 0.12, PORTEE + 1.5), moitie = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function ombrer(i, n) {
    if (!n || i < 0 || U.uL.value[i].w < 0.02) { U.uOI.value = -1; U.uOT.value = pasDOmbre; return; }
    if (carte?.width !== n) { carte?.depthTexture.dispose(); carte?.dispose(); const t = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; carte = new THREE.WebGLRenderTarget(n, n, { depthTexture: t }); }
    const l = U.uL.value[i], d = U.uD.value[i]; oeilL.position.set(l.x, l.y, l.z); oeilL.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); oeilL.lookAt(l.x + d.x, l.y + d.y, l.z + d.z); oeilL.updateMatrixWorld(); U.uOT.value = pasDOmbre;
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(carte); renderer.clear(); oeilL.layers.set(0); sceneM.overrideMaterial = creux; renderer.render(sceneM, oeilL); sceneM.overrideMaterial = null; oeilL.layers.set(1); scene.overrideMaterial = creux; renderer.render(scene, oeilL); scene.overrideMaterial = null; renderer.setRenderTarget(null); renderer.autoClear = auto;
    U.uOM.value.copy(moitie).multiply(oeilL.projectionMatrix).multiply(oeilL.matrixWorldInverse); U.uOT.value = carte.depthTexture; U.uOI.value = i;
  }
  return {
    get refaits() { return refaits; }, ombrer, poser(m) { maison = m; sceneM.add(m.racine); },
    // un point de vue : la caméra, un miroir ou le sol
    vue(w, h) { const rt = new THREE.WebGLRenderTarget(w, h, { count: 3, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) }); rt.textures[1].type = THREE.HalfFloatType; return { rt, cle: new Float64Array(34), detruire() { rt.depthTexture.dispose(); rt.dispose(); } }; },
    // l'image de la maison éclairée dans « cible » (avec sa profondeur), prête à recevoir le reste de la scène
    peindre(v, camera, cible) {
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const c = v.cle; let sale = c[32] !== maison.version; for (let i = 0; i < 16; i++) if (c[i] !== vp.elements[i]) { sale = true; break; } const auto = renderer.autoClear; renderer.autoClear = false; renderer.setClearColor(0, 0);
      if (sale) { for (let i = 0; i < 16; i++) c[i] = vp.elements[i]; c[32] = maison.version; refaits++; renderer.setRenderTarget(v.rt); renderer.clear(); renderer.render(sceneM, camera); }
      UG.g0.value = v.rt.textures[0]; UG.g1.value = v.rt.textures[1]; UG.g2.value = v.rt.textures[2]; UG.prof.value = v.rt.depthTexture; UG.invVP.value.copy(vp).invert(); UG.oeil.value.setFromMatrixPosition(camera.matrixWorld); UG.dims.value.set(v.rt.width, v.rt.height);
      const vers = (l, d) => d.copy(l.position).sub(ligne.copy(l.target.position)).normalize(); UA.cLune.value.copy(lune.color).multiplyScalar(lune.intensity); UA.cFace.value.copy(face.color).multiplyScalar(face.intensity); vers(face, UA.dFace.value); UA.cCiel.value.copy(voute.color).multiplyScalar(voute.intensity); UA.cSol.value.copy(voute.groundColor).multiplyScalar(voute.intensity);
      renderer.setRenderTarget(cible); renderer.clear(); renderer.render(quad, plate); renderer.render(eclairs, camera); renderer.render(scene, camera); renderer.autoClear = auto;
    },
    detruire() { for (const o of [quad, lampes, boules]) { o.geometry.dispose(); o.material.dispose(); } coin.dispose(); creux.dispose(); carte?.depthTexture.dispose(); carte?.dispose(); U.uOT.value = pasDOmbre; U.uOI.value = -1; },
  };
}
