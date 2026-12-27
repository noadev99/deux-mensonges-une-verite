// 🪵 Effets : poussière, étoiles, copeaux, « pof » de bande dessinée, onde de choc, confettis.
import { THREE, textures } from './matieres.js';
const VS = 'attribute float taille; attribute vec4 teinte; varying vec4 vC; uniform float haut; void main(){ vC = teinte; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = taille * haut / max(.1, -p.z); }';
const FS = 'varying vec4 vC; uniform sampler2D img; void main(){ vec4 t = texture2D(img, gl_PointCoord); if (t.a * vC.a < .01) discard; gl_FragColor = vec4(vC.rgb, t.a * vC.a);\n#include <colorspace_fragment>\n}';
function nuee(parent, img, N) {
  const pos = new Float32Array(N * 3), tai = new Float32Array(N), col = new Float32Array(N * 4), g = new THREE.BufferGeometry(), l = Array.from({ length: N }, () => ({ vie: 0 })); let suiv = 0;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('taille', new THREE.BufferAttribute(tai, 1)); g.setAttribute('teinte', new THREE.BufferAttribute(col, 4));
  const U = { img: { value: img }, haut: { value: 800 } }, p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false })); p.frustumCulled = false; p.renderOrder = 5; parent.add(p); const C = new THREE.Color();
  return {
    U, mettre(x, y, z, vx, vy, vz, vie, t0, t1, coul, al, gr, fr = 1.5) { const q = l[suiv]; suiv = (suiv + 1) % N; C.set(coul); Object.assign(q, { x, y, z, vx, vy, vz, vie, dur: vie, t0, t1, r: C.r, g: C.g, b: C.b, al, gr, fr }); },
    maj(dt) { for (let i = 0; i < N; i++) { const q = l[i]; if (q.vie <= 0) { tai[i] = 0; col[i * 4 + 3] = 0; continue; } q.vie -= dt; const f = Math.exp(-q.fr * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = 1 - Math.max(0, q.vie) / q.dur; pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; tai[i] = q.t0 + (q.t1 - q.t0) * k; col[i * 4] = q.r; col[i * 4 + 1] = q.g; col[i * 4 + 2] = q.b; col[i * 4 + 3] = q.al * Math.min(1, (1 - k) * 2.2); } for (const a of Object.values(g.attributes)) a.needsUpdate = true; },
    detruire() { g.dispose(); p.material.dispose(); },
  };
}
const h = (a = 1) => (Math.random() - 0.5) * 2 * a;
export function creerEffets(plateau, { fumee = 260, etoiles = 120 } = {}) {
  const T = textures(), fum = nuee(plateau, T.rond, fumee), eto = nuee(plateau, T.star, etoiles), CONF = ['#ff6fa3', '#ffc23d', '#2fd3a7', '#4fc3ff', '#8f7bff', '#ffffff']; let sec = 0, q = 1;
  const N = 90, cop = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), N), cs = Array.from({ length: N }, () => ({ vie: 0 })), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); let ci = 0; cop.frustumCulled = false; cop.castShadow = false; for (let i = 0; i < N; i++) cop.setColorAt(i, C.set('#c98a52')); plateau.add(cop);
  const morceau = (x, y, z, vx, vy, vz, c, s = 1, vie = 1.4, g = 16) => { const o = cs[ci]; cop.setColorAt(ci, C.set(c)); cop.instanceColor.needsUpdate = true; ci = (ci + 1) % N; Object.assign(o, { x, y, z, vx, vy, vz, s, vie, g, a: Math.random() * 6, w: h(12) }); };
  const pofs = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.pof, transparent: true, depthTest: false })); s.visible = false; s.renderOrder = 8; plateau.add(s); return { s, t: 9 }; }); const ondes = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 3; plateau.add(m); return { m, t: 9, g: 1 }; });
  const libre = (l) => l.reduce((a, b) => (b.t > a.t ? b : a));
  const F = {
    get q() { return q; }, set q(v) { q = v; }, secousse(v) { sec = Math.min(0.3, sec + v); }, get sec() { return sec; },
    poussiere(x, y, z, vx, vy, vz, t = 0.5) { if (Math.random() > q) return; fum.mettre(x + h(0.1), y, z + h(0.1), vx + h(0.6), vy * (0.5 + Math.random() * 0.6), vz + h(0.6), 0.45 + Math.random() * 0.35, t * 0.5, t * 1.5, '#fff3df', 0.55, 0.4, 3); },
    // sable projeté par les pieds (plage), et bouquet de feu d'artifice
    sable(x, y, z, vx, vy, vz, t = 0.16) { if (Math.random() > q) return; const g = Math.random(); fum.mettre(x + h(0.08), y, z + h(0.08), vx + h(0.7), vy * (0.5 + Math.random() * 0.8), vz + h(0.7), 0.5 + Math.random() * 0.25, t * (0.5 + g), t * (0.8 + g), g < 0.5 ? '#f6dca4' : g < 0.8 ? '#e3b978' : '#fff0c8', 0.95, 11, 0.8); },
    bouquet(x, y, z, c) { const n = Math.round(46 * (0.5 + q / 2)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.acos(h()), f = 6 + Math.random() * 2.5; eto.mettre(x, y, z, Math.sin(b) * Math.cos(a) * f, Math.cos(b) * f, Math.sin(b) * Math.sin(a) * f, 1.1 + Math.random() * 0.6, 0.75, 0.15, i % 4 ? c : '#ffffff', 1, 3.2, 1.5); } },
    flamme(x, y, z, vx, vy, vz) { if (Math.random() > q) return; fum.mettre(x, y, z, vx + h(0.4), vy, vz + h(0.4), 0.35, 0.5, 0.1, Math.random() < 0.5 ? '#ff7a2f' : '#ffd24d', 0.85, -2, 2); },
    onde(x, z, g = 1.2, c = 0xffffff) { const o = libre(ondes); o.t = 0; o.g = g; o.m.material.color.set(c); o.m.position.set(x, 0.05, z); o.m.visible = true; },
    decoller(x, z) { F.onde(x, z, 0.8); for (let i = 0; i < 5; i++) F.poussiere(x + h(0.2), 0.1, z + h(0.2), h(1.4), 0.6, h(1.4), 0.38); },
    recevoir(x, z, f = 1) { F.onde(x, z, 0.8 + f * 0.5); for (let i = 0; i < 6 + f * 4; i++) { const a = Math.random() * 6.28; F.poussiere(x, 0.1, z, Math.cos(a) * 2.4, 0.7, Math.sin(a) * 2.4, 0.45); } },
    choc(x, y, z, vx, vz, c) {
      const p = libre(pofs); p.t = 0; p.s.position.set(x, y + 0.2, z); p.s.material.rotation = h(0.5); p.s.visible = true; F.secousse(0.22);
      for (let i = 0; i < 12; i++) eto.mettre(x, y, z, vx * 0.35 + h(4.5), 2 + Math.random() * 4, vz * 0.35 + h(4.5), 0.75 + Math.random() * 0.4, 0.42, 0.12, i % 3 ? '#ffe04d' : c, 1, 9, 1);
      for (let i = 0; i < 12; i++) morceau(x, y, z, vx * 0.4 + h(4), 2 + Math.random() * 5, vz * 0.4 + h(4), i % 2 ? '#c98a52' : '#8f5a32', 0.8 + Math.random() * 0.9);
      for (let i = 0; i < 9; i++) fum.mettre(x, y, z, vx * 0.2 + h(2.5), 1 + h(1), vz * 0.2 + h(2.5), 0.55, 0.5, 1.4, '#ffffff', 0.7, 0, 3);
    },
    // étincelles électriques, et voile de poussière qui flotte (cave du Démineur)
    etincelles(x, y, z, n = 14, f = 1, c = '#ffe27a') { for (let i = 0; i < n; i++) fum.mettre(x, y, z, h(2.4) * f, 0.8 + Math.random() * 2.4 * f, h(2.4) * f, 0.22 + Math.random() * 0.4, 0.1, 0.03, i % 3 ? c : '#ffffff', 1, 9, 0.6); },
    brume(x, y, z, c = '#cfc6e8', al = 0.07) { fum.mettre(x, y, z, h(0.12), 0.05, h(0.12), 6, 1.6, 3.4, c, al, 0, 0.1); },
    // explosion d'un boulet : éclair, flammes, fumée, éclats (g : taille)
    boum(x, y, z, c, g = 1) {
      const n = Math.round((7 + g * 5) * (0.5 + q / 2)); for (let i = 0; i < n; i++) { fum.mettre(x + h(0.15), y + 0.1, z + h(0.15), h(3.4) * g, 1.2 + Math.random() * 2.6 * g, h(3.4) * g, 0.3 + Math.random() * 0.2, 0.7 * g, 0.2, i % 2 ? '#ff8a2f' : '#ffe04d', 0.95, -1, 3); if (i % 2) fum.mettre(x + h(0.2), y + 0.2, z + h(0.2), h(1.8) * g, 1.4 + Math.random(), h(1.8) * g, 0.7 + Math.random() * 0.4, 0.5 * g, 1.7 * g, i % 4 > 1 ? '#6a5f7e' : '#efe6f5', 0.6, -0.6, 2.4); eto.mettre(x, y + 0.1, z, h(5) * g, 2 + Math.random() * 3.5, h(5) * g, 0.5 + Math.random() * 0.3, 0.34, 0.08, i % 3 ? c : '#ffffff', 1, 9, 1); }
      fum.mettre(x, y + 0.2, z, 0, 0, 0, 0.12, 1.4 * g, 2.6 * g, '#fff8e0', 0.9, 0, 1); if (g > 1.3) { const p = libre(pofs); p.t = 0; p.s.position.set(x, y + 0.5, z); p.s.material.rotation = h(0.5); p.s.visible = true; }
    },
    ruban(x, y, z, vx, vz, c = '#ffffff', t = 0.5) { fum.mettre(x, y, z, vx + h(0.5), h(0.3), vz + h(0.5), 0.55, t * 0.6, t * 1.5, c, 0.5, 0, 1); },
    bousculade(x, z) { for (let i = 0; i < 4; i++) eto.mettre(x, 0.9, z, h(2.6), 1.6 + Math.random() * 1.5, h(2.6), 0.45, 0.28, 0.08, '#ffffff', 1, 6, 1); },
    trainee(x, y, z, c) { fum.mettre(x + h(0.15), y + h(0.15), z + h(0.15), h(0.3), h(0.3), h(0.3), 0.6, 0.5, 0.15, c, 0.55, 0, 1); },
    disparait(x, y, z, c) { for (let i = 0; i < 16; i++) fum.mettre(x + h(1), y, z + h(1), h(5), 3 + Math.random() * 6, h(5), 0.9, 1.2, 3.2, i % 3 ? '#ffffff' : c, 0.85, 3, 2); },
    confettis(x, y, z) { for (let i = 0; i < 34; i++) morceau(x + h(2.4), y + 2.4 + Math.random() * 1.6, z + h(1.6), h(2), 1 + Math.random() * 3, h(2), CONF[i % 6], 0.75, 2.6, 3.4); },
    maj(dt, haut) {
      sec = Math.max(0, sec - dt * 0.7 - sec * dt * 5); fum.U.haut.value = eto.U.haut.value = haut * 1.6; fum.maj(dt); eto.maj(dt);
      for (let i = 0; i < N; i++) { const o = cs[i]; if (o.vie <= 0) { M.makeScale(0, 0, 0); cop.setMatrixAt(i, M); continue; } o.vie -= dt; o.vy -= o.g * dt; if (o.g < 5) { o.vy *= 1 - dt * 1.6; o.vx += Math.sin(o.a) * dt * 2; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.w * dt; const s = o.s * Math.min(1, o.vie * 3); cop.setMatrixAt(i, M.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.a, o.a * 0.7, 0)), S.set(s, s, s))); } cop.instanceMatrix.needsUpdate = true;
      for (const p of pofs) { p.t += dt; if (p.t > 0.42) { p.s.visible = false; continue; } const k = p.t / 0.42; p.s.scale.setScalar(2.4 * Math.min(1, k * 5) * (1 + k * 0.25)); p.s.material.opacity = Math.min(1, (1 - k) * 3); }
      for (const o of ondes) { o.t += dt; if (o.t > 0.4) { o.m.visible = false; continue; } const k = o.t / 0.4; o.m.scale.setScalar(o.g * (0.25 + 0.9 * Math.sqrt(k))); o.m.material.opacity = (1 - k) * 0.6; }
    },
    detruire() { fum.detruire(); eto.detruire(); cop.dispose(); cop.material.dispose(); for (const p of pofs) p.s.material.dispose(); for (const o of ondes) o.m.material.dispose(); },
  };
  return F;
}
