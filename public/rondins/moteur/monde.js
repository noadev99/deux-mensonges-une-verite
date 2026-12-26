// 🪵 Le monde : plateforme en dalles (dont les bords tombent), mer de nuages, îles volantes, montgolfières.
import '../physique.js';
import { THREE, textures, hasard } from './matieres.js';
import { creerLot, boite, cylindre, pose } from '../../duel/moteur/matieres.js';
const { ARENES, borne } = globalThis.RONDINS;
const STYLES = {
  essai: { tex: 'bois', c: ['#ffd9a0', '#f7c27c'], bords: ['#5cc8ff', '#ff9f6b'], dessous: '#8a5a34', roche: '#9c6b46' },
  radeau: { tex: 'bois', c: ['#ffd9a0', '#f7c27c'], bords: ['#ffb84d', '#ff7f6b'], dessous: '#8a5a34', roche: '#9c6b46' },
  pierre: { tex: 'pierre', c: ['#f3e6d8', '#dfcbbd'], bords: ['#f6b26b', '#e8788a'], dessous: '#8d7f92', roche: '#7d6f86' },
  bascule: { tex: 'bois', c: ['#ffe3f1', '#ffc4e0'], bords: ['#b79cff', '#ff8fc2'], dessous: '#9a6fb8', roche: '#8f6db0' },
  carrousel: { tex: 'bois', c: ['#fff0c9', '#ffd98a'], bords: ['#7ed9b0', '#4fb8e8'], dessous: '#a8673a', roche: '#8f6a4a' },
  finale: { tex: 'glace', c: ['#d9f1ff', '#b5dcff'], bords: ['#9db4ff', '#c79bff'], dessous: '#5a7fc4', roche: '#5b64a8' },
};
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler(), C = new THREE.Color(), UN = new THREE.Vector3(1, 1, 1);
const biseau = { depth: 0.36, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 };
function poseUV(g, m) { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / m; u[i * 2 + 1] = p.getZ(i) / m; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }
const aPlat = (forme) => poseUV(new THREE.ExtrudeGeometry(forme, biseau).rotateX(-Math.PI / 2).translate(0, -0.42, 0), 1.3);
export function creerMonde(scene) {
  const T = textures(), monde = new THREE.Group(), plateau = new THREE.Group(); scene.add(monde, plateau); let P = null, t0 = 0, A = null, image = 0;
  // ─── Nuages : des paquets de boules, tout autour et en dessous ───
  const R = hasard(77), nuMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.12 }), paquets = [], boules = [];
  for (let i = 0; i < 46; i++) { const loin = i > 13, a = R() * 6.283, d = loin ? 34 + R() * 95 : 12 + R() * 16, y = loin ? -30 + R() * 17 : -17 - R() * 8, q = { x: Math.cos(a) * d, y, z: Math.sin(a) * d - 6, v: 0.25 + R() * 0.5, d }; paquets.push(q); const n = 5 + Math.floor(R() * 4), g = loin ? 5.5 + R() * 5 : 3 + R() * 2; for (let j = 0; j < n; j++) boules.push({ q, x: (j - n / 2) * g * 0.62, y: -Math.abs(j - n / 2) * g * 0.16 + R() * g * 0.2, z: (R() - 0.5) * g, r: g * (0.85 - Math.abs(j - n / 2) * 0.13) * (0.8 + R() * 0.4) }); }
  const nuages = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), nuMat, boules.length); nuages.frustumCulled = false; monde.add(nuages);
  // ─── Îles volantes ───
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }), iles = [];
  function ile(x, y, z, r, k) {
    const g = new THREE.Group(), l = creerLot(), H = hasard(k); const roc = new THREE.ConeGeometry(r, r * 1.7, 11, 4).rotateX(Math.PI).translate(0, -r * 0.87, 0), p = roc.attributes.position; for (let i = 0; i < p.count; i++) { const q = 1 + Math.sin(p.getX(i) * 3 + p.getY(i) * 5 + k) * 0.1; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); }
    l.mettre(mat, roc.toNonIndexed(), (c, a, b) => c.set(b > -r * 0.35 ? '#b98a62' : b > -r * 0.9 ? '#a27350' : '#8a5f45')); l.mettre(mat, cylindre(r * 1.06, r * 0.96, r * 0.22, 0, r * 0.05, 0, 0, 0, 0, 13), '#7ed36a'); l.mettre(mat, cylindre(r * 0.97, r * 1.04, r * 0.08, 0, r * 0.18, 0, 0, 0, 0, 13), '#9be57c');
    for (let i = 0; i < 6; i++) { const a = H() * 6.28, d = r * (0.3 + H() * 0.5), X = Math.cos(a) * d, Z = Math.sin(a) * d, h = r * (0.3 + H() * 0.25); l.mettre(mat, cylindre(h * 0.1, h * 0.14, h, X, r * 0.2 + h / 2, Z, 0, 0, 0, 6), '#8a5a3a'); if (i % 2) for (const [q, w] of [[0.55, 1], [0.95, 0.75], [1.3, 0.48]]) l.mettre(mat, pose(new THREE.ConeGeometry(h * 0.5 * w, h * 0.55, 8), X, r * 0.2 + h * (0.5 + q * 0.6), Z), ['#3fae6a', '#4fc07a', '#68d08c'][Math.round(q) % 3]); else l.mettre(mat, pose(new THREE.IcosahedronGeometry(h * 0.55, 1), X, r * 0.2 + h * 1.2, Z), ['#ff9fc0', '#ffc861', '#6fd07a'][k % 3]); }
    if (k % 2) { const h = r * 0.5; l.mettre(mat, boite(h, h * 0.8, h, 0, r * 0.2 + h * 0.4, 0), '#fff1dc'); l.mettre(mat, pose(new THREE.ConeGeometry(h * 0.9, h * 0.7, 4), 0, r * 0.2 + h * 1.15, 0, 0, Math.PI / 4), '#ff6f61'); l.mettre(mat, boite(h * 0.25, h * 0.45, 0.05, 0, r * 0.2 + h * 0.22, h * 0.52), '#7a4a2e'); }
    l.fondre(g, { ombre: false }); g.position.set(x, y, z); monde.add(g); iles.push({ g, y, k }); return g;
  }
  ile(-17, -10, -12, 4.6, 1); ile(18, -11, -14, 5, 2); ile(-27, -13, -27, 6.5, 3); ile(4, -15, -33, 6, 4); ile(30, -12, -30, 7, 5); ile(-19, -16, 5, 4, 6); ile(20, -17, 4, 4.4, 7); ile(-44, 1, -70, 9, 8); ile(38, 4, -80, 9, 9);
  // ─── Montgolfières ───
  const ballons = []; const fuseau = (c1, c2) => { const g = new THREE.SphereGeometry(1, 24, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const k = 1 + p.getY(i) * 0.55; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, p.getY(i) * 1.25); } g.computeVertexNormals(); const l = creerLot(); l.mettre(lisse, g, (c, x, y, z) => c.set(Math.floor(((Math.atan2(z, x) / 6.2832 + 1) * 8 + 0.001) % 2) ? c1 : c2)); l.mettre(lisse, cylindre(0.28, 0.22, 0.3, 0, -1.95, 0), '#a8673a'); for (const [x, z] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]]) l.mettre(lisse, cylindre(0.012, 0.012, 0.7, x, -1.5, z, 0, 0, 0, 4), '#5a3a28'); return l; };
  const lisse = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  for (const [x, y, z, s, a, b] of [[-13, -4, -19, 2, '#ff6fa3', '#fff3e0'], [13, -3, -23, 2.3, '#4fc3ff', '#ffe27a'], [25, -5, -20, 2.6, '#ff8a4d', '#fff3e0'], [-25, -6, -16, 2.8, '#8f7bff', '#ffd0ec'], [2, 13, -70, 4.6, '#3fcf9f', '#fff6c9']]) { const g = new THREE.Group(); fuseau(a, b).fondre(g, { ombre: false }); g.scale.setScalar(s); g.position.set(x, y, z); monde.add(g); ballons.push({ g, x, y, z, k: x }); }

  // ─── Plateforme ───
  const socle = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), liseré = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.15 });
  function plateforme(id) {
    const a = ARENES[id], st = STYLES[id], g = new THREE.Group(), w = a.R / 5, lots = [], dalles = new THREE.MeshStandardMaterial({ map: T[st.tex], roughness: id === 'finale' ? 0.12 : 0.62, metalness: id === 'finale' ? 0.05 : 0 });
    const lot = (geo, liste) => { const m = new THREE.InstancedMesh(geo, dalles, liste.length); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; liste.forEach((d, i) => { d.m = m; d.i = i; d.h = Math.random(); m.setColorAt(i, C.set(d.b === 4 ? st.bords[1] : d.b === 3 ? st.bords[0] : st.c[d.p % 2])); if (d.b > 2 && d.p % 2) { C.offsetHSL(0, 0, 0.06); m.setColorAt(i, C); } }); g.add(m); lots.push(...liste); };
    const e = 0.055;
    if (a.forme === 'carre') { const s = new THREE.Shape(), q = w / 2 - e; s.moveTo(-q, -q); s.lineTo(q, -q); s.lineTo(q, q); s.lineTo(-q, q); const l = []; for (let i = 0; i < 10; i++) for (let k = 0; k < 10; k++) l.push({ x: (i - 4.5) * w, z: (k - 4.5) * w, a: 0, p: i + k, b: Math.max(Math.abs(i - 4.5), Math.abs(k - 4.5)) - 0.5 }); lot(aPlat(s), l); }
    else [6, 10, 16, 20, 26].forEach((n, b) => { const s = new THREE.Shape(), r0 = b * w + e, r1 = (b + 1) * w - e, da = Math.PI / n, m0 = b ? e / r0 : 0.35, m1 = e / r1; s.absarc(0, 0, r1, -da + m1, da - m1, false); if (b) s.absarc(0, 0, r0, da - m0, -da + m0, true); else s.lineTo(e * 1.6, 0); const l = []; for (let i = 0; i < n; i++) l.push({ x: 0, z: 0, a: (i / n) * 6.28318 + b * 0.2, p: i, b, cx: (b + 0.5) * w }); lot(aPlat(s), l); });
    // dessous : poutres ou rocher
    const L = creerLot(), r = a.R * 0.56, roc = new THREE.ConeGeometry(r, r * 1.5, 14, 5).rotateX(Math.PI).translate(0, -0.42 - r * 0.75, 0), p = roc.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.12 * Math.sin(p.getX(i) * 2.3 + p.getY(i) * 3.1) * Math.cos(p.getZ(i) * 2.7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } roc.computeVertexNormals();
    L.mettre(socle, roc, (c, x, y) => c.set(st.roche).offsetHSL(0, 0, borne((y + 3) * 0.03, -0.09, 0.05))); L.mettre(socle, a.forme === 'rond' ? cylindre(a.R * 0.58, a.R * 0.5, 0.5, 0, -0.62, 0, 0, 0, 0, 30) : boite(a.R * 1.12, 0.5, a.R * 1.12, 0, -0.62, 0), st.dessous);
    if (a.pivot) { L.mettre(socle, cylindre(0.5, 0.58, 1.5, 0, 0.75, 0, 0, 0, 0, 22), '#ff6f61'); L.mettre(socle, cylindre(0.53, 0.53, 0.22, 0, 1.05, 0, 0, 0, 0, 22), '#fff3e0'); L.mettre(socle, cylindre(0.62, 0.5, 0.18, 0, 1.55, 0, 0, 0, 0, 22), '#ffc23d'); L.mettre(socle, pose(new THREE.SphereGeometry(0.4, 18, 12), 0, 1.85, 0), '#4fc3ff'); }
    L.fondre(g);
    // liseré lumineux au bord : on voit toujours où ça s'arrête
    const bord = (f) => { const R2 = a.R * f - 0.05, h = 0.05; let geo; if (a.forme === 'rond') geo = new THREE.TorusGeometry(R2, h, 8, 90).rotateX(Math.PI / 2); else { const l = creerLot(); for (const [x, z, lx, lz] of [[0, R2, R2 * 2, h * 2], [0, -R2, R2 * 2, h * 2], [R2, 0, h * 2, R2 * 2], [-R2, 0, h * 2, R2 * 2]]) l.mettre(liseré, boite(lx + (lz > lx ? 0 : h), h * 1.5, lz + (lz > lx ? h : 0), x, 0, z)); const t = new THREE.Group(); l.fondre(t); geo = t.children[0].geometry; } const m = new THREE.Mesh(geo, liseré); m.position.y = 0.02; m.receiveShadow = true; g.add(m); return m; };
    plateau.add(g); return { id, a, g, lots, dalles, bords: a.chutes.length ? [bord(1), bord(0.8), bord(0.6)] : [bord(1)], fige: false };
  }
  function placer(d, y, rx, rz, dx = 0, dz = 0) { E.set(rx, d.a, rz); Q.setFromEuler(E); d.m.setMatrixAt(d.i, M.compose(V.set(d.x + dx, y, d.z + dz), Q, UN)); d.m.instanceMatrix.needsUpdate = true; }
  function majDalles(t) {
    const { a, lots } = P; let bouge = false;
    for (const d of lots) {
      const k = d.b === 4 ? 0 : d.b === 3 ? 1 : -1, tc = k < 0 || !a.chutes.length ? Infinity : a.chutes[k], s = t - tc;
      if (s < -3) { if (d.e !== 0) { d.e = 0; placer(d, 0, 0, 0); } continue; } bouge = true;
      if (s < 0) { const f = (s + 3) / 3; d.e = 1; placer(d, Math.sin(t * 46 + d.h * 9) * 0.035 * f, Math.sin(t * 39 + d.h * 20) * 0.012 * f, 0); continue; }
      const q = Math.max(0, s - d.h * 0.35), y = -11 * q * q; if (y < -60) { if (d.e !== 3) { d.e = 3; placer(d, -900, 0, 0); } continue; } d.e = 2; const r = q * q; placer(d, y, r * (d.h - 0.3) * 0.5, a.forme === 'rond' ? 0 : r * (d.h - 0.6) * 0.5);
    }
    P.bords.forEach((b, i) => { b.visible = a.chutes.length ? (i === 0 ? t < a.chutes[0] : i === 1 ? t >= a.chutes[0] && t < a.chutes[1] : t >= a.chutes[1]) : true; });
    const c = a.chutes.find((x) => t > x - 3 && t < x); liseré.emissive.set(c ? '#ff2a2a' : '#ffffff'); liseré.color.set(c ? '#ff5a5a' : '#ffffff'); liseré.emissiveIntensity = c ? 0.6 + 0.6 * Math.sin(t * 16) : 0.15; return bouge;
  }
  return {
    plateau, get tremble() { return P ? P.a.chutes.some((x) => P.t > x - 3 && P.t < x) : false; },
    arene(id) { if (P?.id === id) { for (const d of P.lots) d.e = -1; P.fait = false; return; } if (P) { plateau.remove(P.g); P.g.traverse((o) => o.geometry?.dispose()); P.dalles.dispose(); } P = plateforme(id); },
    ambiance(a) { A = a; nuMat.color.set(a.nuage); nuMat.emissive.set(a.ombreN); nuMat.emissiveIntensity = 0.42; },
    maj(dt, t, temps) {
      t0 = temps; P.t = t; if (P.a.chutes.length || P.fait !== true) { majDalles(t); P.fait = true; }
      for (const q of paquets) { q.x += q.v * dt; if (q.x > 130) q.x = -130; }
      // les nuages dérivent si lentement qu'une image sur quatre suffit
      if (image++ % 4 === 0) { boules.forEach((b, i) => { V.set(b.q.x + b.x, b.q.y + b.y + Math.sin(t0 * 0.3 + b.q.d) * 0.5, b.q.z + b.z); M.makeScale(b.r, b.r * 0.8, b.r).setPosition(V); nuages.setMatrixAt(i, M); }); nuages.instanceMatrix.needsUpdate = true; }
      for (const l of iles) { l.g.position.y = l.y + Math.sin(t0 * 0.5 + l.k) * 0.5; l.g.rotation.y = Math.sin(t0 * 0.1 + l.k) * 0.25; }
      for (const b of ballons) { b.g.position.set(b.x + Math.sin(t0 * 0.12 + b.k) * 3, b.y + Math.sin(t0 * 0.35 + b.k) * 0.9, b.z); b.g.rotation.y = t0 * 0.12; b.g.rotation.z = Math.sin(t0 * 0.6 + b.k) * 0.04; }
    },
  };
}
