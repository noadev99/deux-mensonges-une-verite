// 🪵 Personnage : un petit œuf à pattes qui porte la bouille du joueur. Toutes les poses sont calculées à partir de son mouvement réel.
import '../physique.js';
import { THREE, textures } from './matieres.js';
import { creerLot, cylindre, pose, boite } from '../../duel/moteur/matieres.js';
const { P, marge } = globalThis.RONDINS;
const PROFIL = new THREE.CatmullRomCurve3([[0, 0.13], [0.2, 0.15], [0.35, 0.3], [0.415, 0.56], [0.41, 0.82], [0.36, 1.1], [0.25, 1.33], [0.1, 1.45], [0, 1.47]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
const pts = PROFIL.getPoints(34), rayonA = (y) => { for (let i = 1; i < pts.length; i++) if (pts[i].y >= y) { const a = pts[i - 1], b = pts[i], k = (y - a.y) / (b.y - a.y || 1); return a.x + (b.x - a.x) * k; } return 0; };
let G = null;
function geometries() {
  if (G) return G; const corps = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 30);
  const plaque = (y0, y1, ang, d) => { const g = new THREE.PlaneGeometry(1, 1, 16, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2 * ang, y = y0 + (p.getY(i) + 0.5) * (y1 - y0), r = rayonA(y) + d; p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r); } g.computeVertexNormals(); return g; };
  const bras = new THREE.CapsuleGeometry(0.085, 0.2, 5, 12).translate(0, -0.16, 0), pied = new THREE.SphereGeometry(0.15, 16, 12).scale(0.85, 0.62, 1.25).translate(0, 0.02, 0.05);
  return (G = { corps, visage: plaque(0.52, 1.36, 0.98, 0.012), ventre: plaque(0.2, 0.62, 0.8, 0.006), bras, pied, ombre: new THREE.CircleGeometry(0.46, 24).rotateX(-Math.PI / 2) });
}
export function oublierPersos() { if (G) for (const g of Object.values(G)) g.dispose(); G = null; }
function toileVisage(svg) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const i = new Image(); i.onload = () => { const k = c.getContext('2d'); k.clearRect(0, 0, 256, 256); k.drawImage(i, 0, 0, 256, 256); t.needsUpdate = true; }; i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; return t;
}
const mel = (a, b, k) => a + (b - a) * k, vers = (k, dt) => 1 - Math.exp(-k * dt);
// j : { nom, couleur, accessoire, visages: { normal, peur, ko, joie } }
export function creerPerso(j, graine = 0) {
  const g = geometries(), T = textures(), C = new THREE.Color(j.couleur), sombre = C.clone().lerp(new THREE.Color('#3a1a4a'), 0.38), clair = C.clone().lerp(new THREE.Color('#ffffff'), 0.55);
  const peau = new THREE.MeshStandardMaterial({ color: C, roughness: 0.42 }), foncé = new THREE.MeshStandardMaterial({ color: sombre, roughness: 0.5 }), pale = new THREE.MeshStandardMaterial({ color: clair, roughness: 0.6 }), vis = {}, visage = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const bord = [...C.clone().lerp(new THREE.Color('#ffffff'), 0.6).toArray(), 0.55]; for (const m of [peau, foncé, pale]) m.userData.matiere = { matiere: 'tissu', relief: 0.28, rugo: 0.5, usure: 0.35, lisere: bord };
  for (const [k, s] of Object.entries(j.visages)) vis[k] = toileVisage(s); visage.map = vis.normal;
  const racine = new THREE.Group(), pivot = new THREE.Group(), corps = new THREE.Group(); racine.add(pivot); pivot.position.y = 0.7; pivot.add(corps); corps.position.y = -0.7;
  const mk = (geo, m, p = corps) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; p.add(o); return o; };
  mk(g.corps, peau); mk(g.ventre, pale).castShadow = false; const face = mk(g.visage, visage); face.castShadow = false;
  const membre = (geo, m, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); mk(geo, m, o); corps.add(o); return o; };
  const bG = membre(g.bras, peau, -0.4, 0.8, 0), bD = membre(g.bras, peau, 0.4, 0.8, 0), pG = membre(g.pied, foncé, -0.17, 0.09, 0), pD = membre(g.pied, foncé, 0.17, 0.09, 0);
  // accessoire de la bouille, en volume
  const accM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), l = creerLot(), a = j.accessoire;
  if (a === 2) { l.mettre(accM, cylindre(0.018, 0.022, 0.26, 0, 1.56, 0, 0, 0, 0.12), '#2a1a40'); l.mettre(accM, pose(new THREE.SphereGeometry(0.08, 14, 10), -0.03, 1.72, 0), '#ffe27a'); }
  if (a === 3) { for (const s of [-1, 1]) l.mettre(accM, pose(new THREE.ConeGeometry(0.13, 0.24, 12), s * 0.13, 1.47, 0.12, 0, 0, s * Math.PI / 2), '#ff6fa3'); l.mettre(accM, pose(new THREE.SphereGeometry(0.06, 12, 10), 0, 1.47, 0.14), '#ff4f8a'); }
  if (a === 5) for (const s of [-1, 1]) { l.mettre(accM, pose(new THREE.ConeGeometry(0.08, 0.26, 12), s * 0.22, 1.45, 0, 0, 0, -s * 0.5), '#fff6e0'); }
  if (a === 7) { l.mettre(accM, cylindre(0.33, 0.33, 0.04, 0, 1.4, 0, 0, 0, 0, 24), '#2a1a40'); l.mettre(accM, cylindre(0.22, 0.2, 0.32, 0, 1.57, 0, 0, 0, 0, 24), '#2a1a40'); l.mettre(accM, cylindre(0.212, 0.206, 0.07, 0, 1.46, 0, 0, 0, 0, 24), '#ff6fa3'); }
  if (j.robot) { l.mettre(accM, cylindre(0.02, 0.02, 0.2, 0, 1.54, 0), '#5a4a3a'); l.mettre(accM, pose(new THREE.SphereGeometry(0.1, 10, 6).scale(1.5, 0.25, 0.8), 0.1, 1.64, 0, 0, 0, 0.35), '#5cc46a'); }
  const accs = l.fondre(corps);
  const omb = new THREE.Mesh(g.ombre, new THREE.MeshBasicMaterial({ map: T.rond, color: 0x1a0f2e, transparent: true, opacity: 0.4, depthWrite: false })); omb.renderOrder = 1;
  let phase = graine, sq = 1, vsq = 0, etat = 0, tEtat = 0, expr = 'normal', fete = 0, incX = 0, incZ = 0, avantVy = 0, cligne = 2 + graine % 3, tour = 0, axe = 1, peurT = 0;
  const mettre = (e) => { if (e !== expr && vis[e]) { expr = e; visage.map = vis[e]; } };
  return {
    racine, ombre: omb, corps, pivot, bG, bD, peaux: [peau, foncé, pale], expression: mettre, get etat() { return etat; }, peur(s = 0.5) { peurT = s; }, feter(v = true) { fete = v ? 0.001 : 0; },
    // s : { x, y, z, vx, vy, vz, cap, etat } dans le repère de la plateforme ; sprint (0 → 1) : foulées amples et rapides, grimpe : accroché à un mât (Course au drapeau)
    maj(s, dt, t, ar) {
      racine.position.set(s.x, s.y, s.z); racine.rotation.y = s.cap; tEtat += dt; peurT -= dt;
      if (s.etat !== etat) { if (s.etat === 1 && s.vy > 3) vsq = 5.5; if (s.etat === 0 && etat === 1) { vsq = -Math.min(7, 2.4 + Math.abs(avantVy) * 0.5); } if (s.etat === 2) { axe = Math.random() < 0.5 ? -1 : 1; tour = 0; } etat = s.etat; tEtat = 0; }
      avantVy = s.vy; const v = Math.hypot(s.vx, s.vz), sin = Math.sin(s.cap), cos = Math.cos(s.cap), av = s.vx * sin + s.vz * cos, lat = s.vx * cos - s.vz * sin;
      // ressort : le corps s'étire au décollage et s'écrase à la réception
      vsq += ((1 - sq) * 210 - vsq * 15) * dt; sq = Math.max(0.55, Math.min(1.4, sq + vsq * dt)); const h = sq, w = 1 / Math.sqrt(h); corps.scale.set(w, h, w);
      let gx = 0, gz = 0, dx = 0, dz = 0, pg = 0, pd = 0, yg = 0, yd = 0, rx = 0, rz = 0, saute = 0, vrille = 0; const sp = s.sprint || 0, course = Math.min(1, v / 4.6), m = ar && etat === 0 ? marge(ar.a, s.x, s.z, ar.t) : 2;
      if (s.grimpe && etat === 0) {
        phase += dt * (2 + Math.abs(s.vy) * 9); const c = Math.sin(phase), k = Math.min(1, Math.abs(s.vy) * 2.5); gz = -2.55; dz = 2.55; gx = -0.55 - c * 0.5 * k; dx = -0.55 + c * 0.5 * k; yg = 0.12 + Math.max(0, c) * 0.2 * k; yd = 0.12 + Math.max(0, -c) * 0.2 * k; pg = pd = 0.9; saute = Math.abs(c) * 0.08 * k; rx = 0.12; rz = c * 0.1 * k; vrille = c * 0.14 * k; if (s.vy < -0.3) peurT = Math.max(peurT, 0.1);
      } else if (etat === 0) {
        phase += dt * (3.2 + v * 3.3 * (1 - 0.35 * sp)); const c = Math.sin(phase), k = course;
        pg = c * 0.95 * k; pd = -c * 0.95 * k; yg = Math.max(0, Math.cos(phase)) * 0.17 * k; yd = Math.max(0, -Math.cos(phase)) * 0.17 * k; saute = Math.abs(Math.sin(phase)) * 0.07 * k + (1 - k) * (Math.sin(t * 3.4 + graine) * 0.5 + 0.5) * 0.02;
        gx = -c * 1.1 * k; dx = c * 1.1 * k; gz = mel(-0.35, -0.55, k); dz = -gz; rx = av * 0.05; rz = -lat * 0.075; if (sp) { pg *= 1 + sp; pd *= 1 + sp; yg *= 1 + sp * 1.3; yd *= 1 + sp * 1.3; saute += Math.abs(Math.cos(phase)) * 0.11 * sp * k; gx *= 1 + sp * 0.35; dx *= 1 + sp * 0.35; gz = mel(gz, -0.3, sp); dz = -gz; vrille = c * 0.24 * sp; }                    // penché dans le sens de la glissade
        if (m < 0.75 && v < 4) { const q = Math.sin(t * 17 + graine), f = 1 - Math.max(0, m) / 0.75; gz = -1.5 - q * f; dz = 1.5 - q * f; gx = q * 0.9; dx = -q * 0.9; rx += q * 0.2 * f; rz += Math.cos(t * 13) * 0.16 * f; peurT = Math.max(peurT, 0.1); }   // déséquilibre au bord
        if (tEtat < 0.16 && avantVy === 0) { gz -= 0.5; dz += 0.5; }
      } else if (etat === 1) { const monte = s.vy > 0; gz = monte ? -2.5 : -1.9; dz = -gz; gx = dx = monte ? -0.3 : 0.2; pg = monte ? 0.5 : -0.25; pd = monte ? -0.35 : 0.3; yg = 0.07; yd = 0.02; rx = av * 0.045; rz = -lat * 0.05; }
      else { const q = t * 19 + graine; gz = -1.9 + Math.sin(q) * 0.7; dz = 1.9 + Math.sin(q * 1.1) * 0.7; gx = Math.cos(q) * 0.8; dx = Math.sin(q) * 0.8; pg = Math.sin(q * 0.9) * 0.9; pd = -pg; }
      if (fete && etat < 2) { fete += dt; const q = fete * 6.2; saute = Math.abs(Math.sin(q)) * 0.55; gz = -2.7 + Math.sin(q * 2) * 0.25; dz = 2.7 + Math.sin(q * 2) * 0.25; gx = dx = 0; yg = yd = 0.05; rz = Math.sin(q) * 0.14; racine.rotation.y = Math.atan2(Math.sin(s.cap), Math.cos(s.cap)) * Math.exp(-fete * 5) + Math.sin(fete * 1.6) * 0.45; }
      const k = vers(etat >= 2 ? 30 : 20, dt); bG.rotation.x += (gx - bG.rotation.x) * k; bG.rotation.z += (gz - bG.rotation.z) * k; bD.rotation.x += (dx - bD.rotation.x) * k; bD.rotation.z += (dz - bD.rotation.z) * k;
      pG.rotation.x = pg * 0.5; pD.rotation.x = pd * 0.5; pG.position.set(-0.17, 0.09 + yg, pg * 0.2); pD.position.set(0.17, 0.09 + yd, pd * 0.2); incX += (rx - incX) * vers(12, dt); incZ += (rz - incZ) * vers(12, dt); corps.position.y = -0.7 + saute; corps.rotation.y = vrille;
      if (etat >= 2) { tour += dt * (etat === 2 ? 11 : 5); pivot.rotation.set(-tour, 0, axe * tour * 0.35); } else pivot.rotation.set(incX, 0, incZ);
      cligne -= dt; if (cligne < -0.12) cligne = 1.8 + Math.random() * 3; face.scale.y = 1; mettre(etat === 2 ? 'ko' : etat === 3 ? 'peur' : fete ? 'joie' : peurT > 0 ? 'peur' : 'normal');
      const sur = ar ? marge(ar.a, s.x, s.z, ar.t) > -0.1 && s.y > -0.3 : true; omb.visible = sur && etat !== 4; if (sur) { const f = Math.max(0.35, 1 - s.y * 0.22); omb.position.set(s.x, 0.025, s.z); omb.scale.setScalar(f * (s.baisse ? 1.15 : 1)); omb.material.opacity = 0.42 * f; } racine.visible = etat !== 4;
    },
    detruire() { racine.removeFromParent(); omb.removeFromParent(); omb.material.dispose(); for (const x of [peau, foncé, pale, visage, accM]) x.dispose(); for (const x of accs) x.geometry.dispose(); for (const x of Object.values(vis)) x.dispose(); },
  };
}
