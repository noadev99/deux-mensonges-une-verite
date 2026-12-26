// 🏎️ Particules (fumée, étincelles, poussière, eau, confettis) et traces de pneus.
import * as THREE from '../../golf/vendor/three.js';
const MAX = 1400, TR = 900;
export function creerEffets(scene, taillePt) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), tai = new Float32Array(MAX), P = [], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('teinte', new THREE.BufferAttribute(col, 4)); geo.setAttribute('taille', new THREE.BufferAttribute(tai, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: taillePt }, vertexShader: 'attribute float taille; attribute vec4 teinte; varying vec4 c; uniform float h; void main(){ c = teinte; vec4 m = modelViewMatrix*vec4(position,1.); c.a *= smoothstep(1.,3.6,-m.z); gl_PointSize = min(taille*h/max(.4,-m.z), h*.5); gl_Position = projectionMatrix*m; }', fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor = vec4(c.rgb, c.a*smoothstep(.5,.18,d)); }' })); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const C = new THREE.Color();
  // traces de gomme : des petits rectangles sombres qui s'effacent
  const tp = new Float32Array(TR * 12), ta = new Float32Array(TR * 4), ti = []; for (let i = 0; i < TR; i++) { const q = i * 4; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('a', new THREE.BufferAttribute(ta, 1)); tg.setIndex(ti);
  const tm = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute float a; varying float v; void main(){ v = a; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(.05,.04,.08, v); }' })); tm.frustumCulled = false; scene.add(tm); let ni = 0;
  const un = (x, y, z, vx, vy, vz, vie, s, c, o = {}) => { if (P.length >= MAX) P.shift(); C.set(c); P.push({ x, y, z, vx, vy, vz, t: vie, t0: vie, s, r: C.r, v: C.g, b: C.b, g: o.g ?? 9, f: o.f ?? 1.5, gr: o.gr ?? 0, a: o.a ?? 1 }); };
  const al = (a) => (Math.random() - 0.5) * 2 * a, dans = (l) => l[Math.floor(Math.random() * l.length)];
  const jet = (p, n, couleurs, { v = 4, haut = 4, vie = 0.7, s = 0.16, ...o } = {}) => { for (let i = 0; i < n; i++) un(p.x + al(0.4), p.y + 0.1, p.z + al(0.4), al(v), haut * (0.3 + Math.random()), al(v), vie * (0.6 + Math.random() * 0.7), s * (0.6 + Math.random() * 0.8), dans(couleurs), o); };
  return {
    un, jet,
    fumee(x, y, z, vx, vz, c = '#f4f2f8', s = 0.5) { un(x + al(0.12), y, z + al(0.12), vx + al(0.6), 0.7 + Math.random() * 0.8, vz + al(0.6), 0.45 + Math.random() * 0.4, s, c, { g: -0.6, gr: 1.9, a: 0.5 }); },
    etincelle(x, y, z, vx, vz, c) { un(x, y, z, vx + al(3), 1 + Math.random() * 3.4, vz + al(3), 0.16 + Math.random() * 0.2, 0.13, c, { g: 12, f: 0.4 }); },
    trace(x, y, z, nx, nz, dx, dz, a = 0.34) { const o = ni * 12, w = 0.12; tp.set([x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w, x - nx * w + dx, y, z - nz * w + dz, x + nx * w + dx, y, z + nz * w + dz], o); ta.fill(a, ni * 4, ni * 4 + 4); ni = (ni + 1) % TR; tg.attributes.position.needsUpdate = true; },
    maj(dt) {
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t -= dt; if (p.t <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; } p.vy -= p.g * dt; const f = Math.exp(-p.f * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      for (let i = 0; i < P.length; i++) { const p = P[i], k = p.t / p.t0; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 4] = p.r; col[i * 4 + 1] = p.v; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, k * 1.8); tai[i] = p.s * (1 + p.gr * (1 - k)); }
      geo.setDrawRange(0, P.length); for (const n of ['position', 'teinte', 'taille']) geo.attributes[n].needsUpdate = true;
      for (let i = 0; i < ta.length; i++) if (ta[i] > 0) ta[i] = Math.max(0, ta[i] - dt * 0.05); tg.attributes.a.needsUpdate = true;
    },
    vider() { P.length = 0; ta.fill(0); }, detruire() { scene.remove(pts, tm); geo.dispose(); tg.dispose(); pts.material.dispose(); tm.material.dispose(); },
  };
}
