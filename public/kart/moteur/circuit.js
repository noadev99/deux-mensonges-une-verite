// 🏎️ Le circuit en 3D : route, vibreurs, bas-côtés, murs, tunnels, ponts, tremplins, relief, eau.
import * as THREE from '../../golf/vendor/three.js';
import { std, sol, route, rayures, toile } from './matieres.js';
const FOND = { herbe: [0x9fd070, 0xffffff], sable: [0xffffff, 0xffe0ae], neige: [0xffffff, 0xe6f0ff], bois: [0xffffff, 0xffffff] };

const MATIERES = { asphalte: { matiere: 'asphalte', relief: 0.8, usure: 0.6 }, herbe: { matiere: 'herbe', relief: 0.9, usure: 0.6 }, sable: 'sable', neige: 'neige', terre: 'terre', glace: { matiere: 'neige', relief: 0.35 }, bois: 'bois' };
export function creerCircuit(P, temps) {
  const g = new THREE.Group(), aJeter = [], T = P.T, tex = (t) => { aJeter.push(t); return t; };
  const maille = (pos, idx, mat, { uv, col, ombre = true, porte = false } = {}) => {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    b.setIndex(idx); b.computeVertexNormals(); const m = new THREE.Mesh(b, mat); m.receiveShadow = ombre; m.castShadow = porte; g.add(m); return m;
  };
  const texSol = {}, unSol = (n) => (texSol[n] = texSol[n] || tex(sol(n)));
  // ─── Chaussée ───
  const RUGUEUX = { asphalte: 0.72, terre: 0.95, glace: 0.1, sable: 0.95 };
  for (const m of P.morceaux) {
    if (!m.idx.length) continue; let uv = [], mat;
    if (m.cle === 'route') { for (let i = 0; i < m.uv.length; i += 4) uv.push(0, m.uv[i + 1] / 17, 1, m.uv[i + 3] / 17); mat = std({ map: tex(route(m.sol)), roughness: RUGUEUX[m.sol], envMapIntensity: m.sol === 'glace' ? 1.6 : 0.6 }); mat.userData.matiere = MATIERES[m.sol] || MATIERES.herbe; }
    else if (m.cle === 'vibreur') { for (let i = 0; i < m.uv.length; i += 4) uv.push(0, m.uv[i + 1] / 5, 1, m.uv[i + 3] / 5); mat = std({ map: tex(rayures(...T.vibreurs)), roughness: 0.55 }); }
    else { for (let i = 0; i < m.pos.length; i += 3) uv.push(m.pos[i] / 7, m.pos[i + 2] / 7); mat = std({ map: unSol(m.sol), roughness: 0.95 }); mat.userData.matiere = MATIERES[m.sol] || MATIERES.herbe; if (m.cle === 'bas' && T.bas === 'herbe') mat.color.set(0xd5f0b8); }
    mat.side = THREE.DoubleSide; maille(m.pos, m.idx, mat, { uv });
  }
  // ─── Murs : un muret épais à bandes de couleur ───
  { const pos = [], idx = [], col = [], c = [new THREE.Color(T.murs[0]), new THREE.Color(T.murs[1])], ht = 0.95, ep = 0.5;
    for (const m of P.murs) {
      if (m.tunnel) continue; const dx = m.b[0] - m.a[0], dz = m.b[2] - m.a[2], l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * m.s * ep, oz = (dx / l) * m.s * ep, q = c[Math.floor(m.i / 2) % 2];
      const F = [[0, -0.6, 0, ht], [0, ht, 1, ht], [1, ht, 1, -1.6]]; for (const [k0, y0, k1, y1] of F) { const n = pos.length / 3, s = k0 !== k1 ? 1.15 : 1; for (const [e, k, y] of [[m.a, k0, y0], [m.b, k0, y0], [m.a, k1, y1], [m.b, k1, y1]]) { pos.push(e[0] + ox * k, e[1] + y, e[2] + oz * k); const o = y < 0 ? 0.55 : s; col.push(q.r * o, q.g * o, q.b * o); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
    maille(pos, idx, std({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }), { col, porte: true }); }
  // ─── Ponts et quais : les flancs de la route, et les piles ───
  { const pos = [], idx = [], port = T.eau != null, N = P.N, piles = [];
    for (let i = 0; i < N; i++) {
      const p = P.pts[i], q = P.en(i + 1); if (!port && !p.pont) continue; const b = port ? 1.5 : 1.3;
      for (const s of [-1, 1]) { const n = pos.length / 3, a = s * (p.demi + p.bord + 0.5), c = s * (q.demi + q.bord + 0.5); for (const [e, o] of [[p, a], [q, c]]) { const x = e.x + e.nx * o, z = e.z + e.nz * o; pos.push(x, e.y - 0.02, z, x, e.y - b, z, e.x, e.y - b, e.z); } idx.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5); }
      if (i % (port ? 7 : 8) === 0) piles.push(p);
    }
    if (pos.length) {
      maille(pos, idx, std({ color: port ? 0x9a6a3c : 0xc9ced9, side: THREE.DoubleSide }), { porte: true });
      const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.65, 1, 10), std({ color: port ? 0x7a5230 : 0xaeb6c6 }), piles.length * 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let n = 0;
      for (const p of piles) for (const s of [-1, 1]) { const o = s * (p.demi + p.bord - 0.6), x = p.x + p.nx * o, z = p.z + p.nz * o, bas = port ? T.fond : Math.min(p.y - 3, P.relief(x, z).y - 1); if (!port && P.pts.some((r) => !r.pont && Math.hypot(r.x - x, r.z - z) < r.demi + r.bord + 0.8)) continue; const h = p.y - 1.2 - bas; M.compose(new THREE.Vector3(x, bas + h / 2, z), Q, new THREE.Vector3(1, h, 1)); m.setMatrixAt(n++, M); }
      m.count = n; m.castShadow = true; g.add(m);
    } }
  // ─── Tunnels : une voûte éclairée sous une butte ───
  for (const [f0, f1] of P.D.tunnels || []) {
    const i0 = P.a(f0), n = P.a(f1) - i0, A = 14, arc = (e, h, ep) => { const pos = [], idx = [], uv = []; for (let i = 0; i <= n; i++) { const p = P.en(i0 + i), r = p.demi + p.bord + ep; for (let a = 0; a <= A; a++) { const t = (a / A) * Math.PI, c = Math.cos(t), s = Math.pow(Math.sin(t), 0.75), b = e ? 1 + 0.06 * Math.sin(i * 0.9 + a * 1.7) : 1; pos.push(p.x + p.nx * c * r * b, p.y - (a === 0 || a === A ? 1.5 : 0) + s * h * b, p.z + p.nz * c * r * b); uv.push(i / 3, a / 3); } } for (let i = 0; i < n; i++) for (let a = 0; a < A; a++) { const q = i * (A + 1) + a; idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } return { pos, idx, uv }; };
    const dedans = arc(false, 7.2, 0.1), dehors = arc(true, 11, 5);
    maille(dedans.pos, dedans.idx, Object.assign(std({ color: P.theme === 'neige' ? 0x8fb6e0 : 0x8b8796, side: THREE.DoubleSide, emissive: 0x2b2440, emissiveIntensity: 0.55 }), { userData: { matiere: 'roche' } }));
    maille(dehors.pos, dehors.idx, std({ map: unSol(T.bas === 'bois' ? 'herbe' : T.bas), side: THREE.DoubleSide, roughness: 0.95 }), { uv: dehors.uv, porte: true });
    // façades
    for (const [i, s] of [[0, -1], [n, 1]]) { const pos = [], idx = []; for (let a = 0; a <= A; a++) { const q = (i * (A + 1) + a) * 3, p = P.en(i0 + i); for (const o of [dedans.pos, dehors.pos]) pos.push(o[q] + p.tx * s * 0.25, o[q + 1], o[q + 2] + p.tz * s * 0.25); if (a < A) idx.push(a * 2, a * 2 + 1, a * 2 + 2, a * 2 + 1, a * 2 + 3, a * 2 + 2); } maille(pos, idx, std({ color: { desert: 0xc8794a, neige: 0xdfeaf8, port: 0xe8e2d4 }[P.theme] || 0xcbb79a, side: THREE.DoubleSide, flatShading: true }), { porte: true }); }
    // rampes de lumière au plafond et bandes réfléchissantes
    const lum = [], il = [], mur = [], im = []; for (let i = 1; i < n; i++) { const p = P.en(i0 + i), q = P.en(i0 + i + 1); if (i % 4 < 2) for (const o of [-2.6, 2.6]) { const k = lum.length / 3; for (const e of [p, q]) lum.push(e.x + e.nx * (o - 0.35), e.y + 6.55, e.z + e.nz * (o - 0.35), e.x + e.nx * (o + 0.35), e.y + 6.55, e.z + e.nz * (o + 0.35)); il.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } for (const s of [-1, 1]) { const k = mur.length / 3; for (const e of [p, q]) { const o = s * (e.demi + e.bord - 0.12); mur.push(e.x + e.nx * o, e.y + 0.75, e.z + e.nz * o, e.x + e.nx * o, e.y + 1.15, e.z + e.nz * o); } im.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    maille(lum, il, new THREE.MeshBasicMaterial({ color: 0xfff0c0, side: THREE.DoubleSide }), { ombre: false }); maille(mur, im, new THREE.MeshBasicMaterial({ color: 0xff8a2a, side: THREE.DoubleSide }), { ombre: false });
  }
  // ─── Tremplins ───
  const fleches = tex(toile(256, 256, (k, l) => { k.fillStyle = '#ff9a1f'; k.fillRect(0, 0, l, l); k.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { const y = 200 - i * 120; k.beginPath(); k.moveTo(40, y); k.lineTo(128, y - 70); k.lineTo(216, y); k.lineTo(216, y + 36); k.lineTo(128, y - 34); k.lineTo(40, y + 36); k.fill(); } k.lineWidth = 14; k.strokeStyle = '#1a0f2e'; k.strokeRect(0, 0, l, l); }));
  for (const t of P.tremplins) {
    const pos = [], uv = [], idx = []; for (let i = 0; i <= t.M; i++) { const q = i * 12; pos.push(...t.pos.slice(q, q + 6)); uv.push(0, i / t.M, 1, i / t.M); if (i < t.M) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    maille(t.pos.map((v, i) => (i % 3 === 1 ? v - 0.03 : v)), t.idx, std({ color: 0x3a2f5c, side: THREE.DoubleSide, flatShading: true }), { porte: true });
    maille(pos, idx, std({ map: fleches, side: THREE.DoubleSide, roughness: 0.5, emissive: 0xff7a00, emissiveIntensity: 0.12 }), { uv });
  }
  // ─── Plaques turbo : flèches qui défilent ───
  const texT = tex(toile(128, 128, (k, l) => { k.fillStyle = '#ffce2e'; k.fillRect(0, 0, l, l); k.fillStyle = '#ff5a1f'; k.beginPath(); k.moveTo(14, 96); k.lineTo(64, 40); k.lineTo(114, 96); k.lineTo(114, 124); k.lineTo(64, 68); k.lineTo(14, 124); k.fill(); })); texT.wrapS = texT.wrapT = THREE.RepeatWrapping; texT.repeat.set(1, 2);
  const matT = std({ map: texT, emissive: 0xffa51f, emissiveMap: texT, emissiveIntensity: 0.7, roughness: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  for (const t of P.turbos) { const pos = [], uv = [0, 0, 1, 0, 0, 1, 1, 1], c = Math.cos(t.cap), s = Math.sin(t.cap); for (const [av, co] of [[-3, -1.9], [-3, 1.9], [3, -1.9], [3, 1.9]]) pos.push(t.x + c * av - s * co, t.y + t.pente * av + 0.06, t.z + s * av + c * co); maille(pos, [0, 1, 2, 1, 3, 2], matT, { uv }); }
  // ─── Ligne de départ ───
  { const d = P.pts[0], tx = tex(toile(512, 64, (k) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { k.fillStyle = (i + j) % 2 ? '#15121f' : '#fff'; k.fillRect(i * 32, j * 32, 32, 32); } })), pos = []; for (const [a, o] of [[-1.1, -1], [-1.1, 1], [1.1, -1], [1.1, 1]]) pos.push(d.x + d.tx * a + d.nx * o * d.demi, d.y + d.pente * a + 0.035, d.z + d.tz * a + d.nz * o * d.demi); maille(pos, [0, 1, 2, 1, 3, 2], std({ map: tx, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), { uv: [0, 0, 1, 0, 0, 1, 1, 1] }); }
  // ─── Relief ou mer ───
  const { x0, x1, z0, z1 } = P.cadre;
  if (T.eau == null) {
    const pas = 5, nx = Math.ceil((x1 - x0) / pas), nz = Math.ceil((z1 - z0) / pas), pos = [], uv = [], col = [], idx = [], [c0, c1] = FOND[T.bas].map((c) => new THREE.Color(c)), c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * pas, z = z0 + j * pas, h = P.relief(x, z), k = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 2); pos.push(x, h.y, z); uv.push(x / 9, z / 9); c.copy(c0).lerp(c1, k * 0.7); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; idx.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
    maille(pos, idx, Object.assign(std({ map: unSol(T.bas), vertexColors: true, roughness: 0.97 }), { userData: { matiere: MATIERES[T.bas] || MATIERES.herbe } }), { uv, col });
    const plaine = new THREE.Mesh(new THREE.CircleGeometry(1400, 40), new THREE.MeshLambertMaterial({ color: { herbe: 0x6fa548, sable: 0xe0bb7a, neige: 0xe9f1fa }[T.bas] })); plaine.rotation.x = -Math.PI / 2; plaine.position.y = T.fond; g.add(plaine);
  } else {
    const m = new THREE.MeshPhysicalMaterial({ color: 0x1f93b8, roughness: 0.12, envMapIntensity: 1.5 });
    m.onBeforeCompile = (s) => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = (modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform float temps;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float e = sin(vM.x*.35+temps*.7+sin(vM.z*.22)*2.)*sin(vM.z*.4-temps*.6); diffuseColor.rgb += smoothstep(.82,1.,e)*.35; }')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 w = vM.xz*.55; float t = temps; vec2 d = vec2(cos(w.x*1.3+t*1.1+w.y*.7)+.6*cos(w.x*3.1-t*1.7+w.y*2.2), cos(w.y*1.5-t*.9+w.x*.5)+.6*cos(w.y*2.9+t*1.5-w.x*1.9)); float at = 1./(1.+length(vViewPosition)*.02); normal = normalize((viewMatrix*vec4(normalize(vec3(d.x*.09*at,1.,d.y*.09*at)),0.)).xyz); }'); };
    const mer = new THREE.Mesh(new THREE.CircleGeometry(1400, 48), m); mer.rotation.x = -Math.PI / 2; mer.position.y = T.eau; mer.receiveShadow = true; g.add(mer);
  }
  return { groupe: g, maj(t) { texT.offset.y = -(t * 1.6) % 1; }, detruire() { g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); }); aJeter.forEach((t) => t.dispose()); } };
}
