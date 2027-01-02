// 🔦 Les projecteurs : douze têtes mobiles, leurs faisceaux dans la brume, leurs taches au sol et la poussière qu'ils éclairent.
import * as THREE from '../../golf/vendor/three.js';
import { hasard } from '../../duel/moteur/matieres.js';
export const NB = 12;
const TETES = []; for (const [z, y, l] of [[-4.6, 10.4, [-8.8, -6.2, -3.7, 3.7, 6.2, 8.8]], [3.2, 10.9, [-8.8, -5.6, -2, 2, 5.6, 8.8]]]) for (const x of l) TETES.push(new THREE.Vector3(x, y, z));
export { TETES };
const BRUIT = `float al(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float bruit(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(al(i), al(i + vec3(1,0,0)), f.x), mix(al(i + vec3(0,1,0)), al(i + vec3(1,1,0)), f.x), f.y), mix(mix(al(i + vec3(0,0,1)), al(i + vec3(1,0,1)), f.x), mix(al(i + vec3(0,1,1)), al(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const SORTIE = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function creerLumieres(U) {
  const G = new THREE.Group(), jeter = [], garder = (x) => { jeter.push(x); return x; }, pos = TETES.map((v) => v.clone()), dir = pos.map(() => new THREE.Vector3(0, -1, 0)), but = new THREE.Vector3(), col = pos.map(() => new THREE.Color(1, 1, 1)), force = pos.map(() => 0);
  Object.assign(U, { fPos: { value: pos }, fDir: { value: dir }, fCol: { value: pos.map(() => new THREE.Vector3()) }, taches: { value: pos.map(() => new THREE.Vector4()) } });

  // ─── Faisceaux : cônes dont le bord se fond, la lumière baisse avec la distance et la brume y défile ───
  const cone = garder(new THREE.CylinderGeometry(0.012, 0.095, 1, 28, 1, true).translate(0, -0.5, 0)), mF = garder(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { t: U.t, brume: U.brume },
    vertexShader: 'varying vec3 vC, vM, vN, vV; varying float vL; void main(){ vC = instanceColor; vL = -position.y; vec4 m = modelMatrix * instanceMatrix * vec4(position, 1.); vM = m.xyz; vec3 e = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)); vN = mat3(instanceMatrix) * (normal / e); vV = cameraPosition - m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
    fragmentShader: `varying vec3 vC, vM, vN, vV; varying float vL; uniform float t, brume; ${BRUIT}
      void main(){ float d = length(vV), bord = pow(abs(dot(normalize(vN), vV / d)), 2.6), loin = pow(max(0., 1. - vL), 1.25) * (1. + 3. * exp(-vL * 16.));
        float n = brume > .5 ? .38 + .95 * bruit(vM * vec3(.75, .5, .75) + vec3(t * .22, -t * .1, t * .13)) * (.55 + .7 * bruit(vM * 2.3 - vec3(t * .3, 0., t * .2))) : .85;
        float a = bord * loin * n * smoothstep(.0, .9, vM.y) * smoothstep(.4, 4., d); gl_FragColor = vec4(vC * a * .2, 1.); ${SORTIE} }` }));
  const cones = new THREE.InstancedMesh(cone, mF, NB); cones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NB * 3), 3); cones.frustumCulled = false; cones.renderOrder = 6; G.add(cones);

  // ─── Corps des projecteurs : lyre fixe, tête qui s'oriente, lentille allumée ───
  const mCorps = garder(new THREE.MeshStandardMaterial({ color: '#1b1d2b', roughness: 0.42, metalness: 0.75 })); mCorps.userData.matiere = 'metal';
  const tete = new THREE.InstancedMesh(garder(new THREE.CylinderGeometry(0.17, 0.25, 0.52, 20, 1).translate(0, -0.02, 0)), mCorps, NB), lyre = new THREE.InstancedMesh(garder(new THREE.TorusGeometry(0.34, 0.045, 8, 20, Math.PI)), mCorps, NB), base = new THREE.InstancedMesh(garder(new THREE.BoxGeometry(0.42, 0.16, 0.34)), mCorps, NB);
  const lentille = new THREE.InstancedMesh(garder(new THREE.CircleGeometry(0.2, 24).rotateX(Math.PI / 2).translate(0, -0.29, 0)), garder(new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 vC; varying vec2 vUv; void main(){ vC = instanceColor; vUv = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vC; varying vec2 vUv; void main(){ float r = length(vUv) * 2.; gl_FragColor = vec4(vC * (5. * smoothstep(1., .1, r) + .6) + .01, 1.); ${SORTIE} }` })), NB); lentille.instanceColor = cones.instanceColor;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e1 = new THREE.Vector3(1, 1, 1), BAS = new THREE.Vector3(0, -1, 0), s = new THREE.Vector3(); pos.forEach((v, i) => { lyre.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z)); base.setMatrixAt(i, m4.makeTranslation(v.x, v.y + 0.4, v.z)); }); for (const o of [tete, lyre, base, lentille]) { o.frustumCulled = false; G.add(o); }

  // ─── Poussière : chaque grain ne brille que dans un faisceau ───
  const R = hasard(41), N = 900, g = garder(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: N * 3 }, (_, i) => (i % 3 === 0 ? (R() - 0.5) * 22 : i % 3 === 1 ? R() * 9.5 : -6.5 + R() * 15)), 3)); g.setAttribute('graine', new THREE.Float32BufferAttribute(Array.from({ length: N }, () => R()), 1));
  const mP = garder(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.t, fPos: U.fPos, fDir: U.fDir, fCol: U.fCol, hauteur: U.hauteur },
    vertexShader: `attribute float graine; uniform float t, hauteur; uniform vec3 fPos[${NB}], fDir[${NB}], fCol[${NB}]; varying vec3 vC; void main(){ vec3 p = position; float a = graine * 40.; p += vec3(sin(t * .13 + a) * .8, sin(t * .1 + a * 1.7) * .5 - mod(t * .05 * (0.4 + graine), 1.), cos(t * .11 + a) * .8); p.y = mod(p.y, 9.5);
      vec3 c = vec3(0.); for (int i = 0; i < ${NB}; i++) { vec3 v = p - fPos[i]; float k = dot(v, fDir[i]), d = length(v - fDir[i] * k), r = .1 + k * .085; if (k > .3) c += fCol[i] * smoothstep(r, r * .2, d) * (1.1 - min(1., k / 15.)); }
      vC = c * (.4 + 1.3 * graine) * (.6 + .4 * sin(t * (1. + graine * 2.) + a)); vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(hauteur * (.0075 + .012 * graine * graine) / -m.z, 1., 9.) * step(.002, c.r + c.g + c.b); }`,
    fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., 0., r) * 1.5, 1.); ${SORTIE} }` })), poussiere = new THREE.Points(g, mP); poussiere.frustumCulled = false; poussiere.renderOrder = 7; G.add(poussiere);

  // ─── Conduite : chaque ambiance dit où visent les faisceaux ───
  const C = { mode: 'balaye', cibles: [], vitesse: 2.2, teintes: [new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1)], force: 0.6, net: 0, t: 0 }, vers = (x, y, z, i) => but.set(x, y, z).sub(pos[i]).normalize();
  const MODES = {
    balaye: (i, t) => vers(pos[i].x * 0.55 + Math.sin(t * 0.55 + i * 1.3) * 5.5, 0, (i < 6 ? 2.5 : 0.5) + Math.cos(t * 0.42 + i * 0.9) * 4, i),
    // pendant la lecture, les faisceaux encadrent l'écran sans jamais le traverser
    cadre: (i, t) => { const k = Math.sign(pos[i].x), l = Math.abs(pos[i].x); return vers(k * (9.4 + (8.8 - l) * 0.32 + Math.sin(t * 0.25 + i) * 0.5), 0, (i < 6 ? -4.5 : 1.5) + Math.sin(t * 0.2 + i * 2) * 0.8, i); },
    croise: (i, t) => vers(-pos[i].x * (0.75 + 0.2 * Math.sin(t * 0.5)), 0, i < 6 ? 3 : -1, i),
    eventail: (i, t) => vers(pos[i].x * (1.25 + 0.45 * Math.sin(t * 1.1)), 1.5 + 2 * Math.sin(t * 0.9 + i * 0.5), i < 6 ? 11 : -6, i),
    cible: (i, t) => { const c = C.cibles.length ? C.cibles[i % C.cibles.length] : null; return c ? vers(c.x + Math.sin(t * 2 + i) * 0.12, c.y, c.z + Math.cos(t * 1.7 + i) * 0.1, i) : MODES.balaye(i, t); },
    fete: (i, t) => vers(Math.sin(t * 1.9 + i * 0.7) * 9, 0.5 + 2.5 * Math.abs(Math.sin(t * 1.3 + i)), 4 + Math.cos(t * 1.6 + i * 1.1) * 7, i),
  };
  // net : il y a du texte à lire sur l'écran géant → les faisceaux qui passent devant s'effacent (leurs taches de lumière restent)
  const poids = (i) => (C.mode !== 'cadre' ? 1 : Math.abs(pos[i].x) > 8 ? 1 : 0.06);
  return {
    groupe: G, regler(o) { Object.assign(C, o); }, niveau(Q) { g.setDrawRange(0, Q.poussiere); poussiere.visible = Q.poussiere > 0; U.brume.value = Q.matiere > 0 ? 1 : 0; },
    maj(dt) {
      C.t += dt; const k = 1 - Math.exp(-dt * C.vitesse), F = MODES[C.mode] || MODES.balaye;
      for (let i = 0; i < NB; i++) {
        dir[i].lerp(F(i, C.t), k).normalize(); const c = C.teintes[i % C.teintes.length], f = C.force * poids(i) * (C.scintille ? 0.55 + 0.45 * Math.sin(C.t * 11 + i * 2.1) : 1); force[i] += (f - force[i]) * (1 - Math.exp(-dt * 5)); col[i].lerp(c, 1 - Math.exp(-dt * 4));
        const L = Math.min(19, pos[i].y / Math.max(0.12, -dir[i].y)) + 0.15; m4.compose(pos[i], q.setFromUnitVectors(BAS, dir[i]), s.set(L, L, L)); cones.setMatrixAt(i, m4); tete.setMatrixAt(i, m4.compose(pos[i], q, e1)); lentille.setMatrixAt(i, m4); const v = force[i] * (C.mode === 'cadre' ? 1 : 1 - 0.84 * C.net); cones.instanceColor.setXYZ(i, col[i].r * v, col[i].g * v, col[i].b * v);
        U.fCol.value[i].set(col[i].r, col[i].g, col[i].b).multiplyScalar(force[i]); const au = dir[i].y < -0.12 ? 1 : 0; U.taches.value[i].set(pos[i].x + dir[i].x * L, pos[i].z + dir[i].z * L, 0.35 + L * 0.095, au);
      }
      cones.instanceMatrix.needsUpdate = tete.instanceMatrix.needsUpdate = lentille.instanceMatrix.needsUpdate = cones.instanceColor.needsUpdate = true;
    },
    detruire() { jeter.forEach((x) => x.dispose()); },
  };
}
