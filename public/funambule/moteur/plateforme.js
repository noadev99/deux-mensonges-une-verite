// 🎪 Plateformes volantes, billes, canons et projectiles du Funambule, modélisés par le code.
import { THREE, textures, hasard } from '../../rondins/moteur/matieres.js';
import { creerLot, boite, cylindre, pose, toile } from '../../duel/moteur/matieres.js';
const INK = '#1a0f2e', C = new THREE.Color(), clair = (c, k) => `#${C.set(c).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#241038'), Math.abs(k)).getHexString()}`;
let G = null;
function pieces() {
  if (G) return G; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.25 }), geo = (f, m = mat) => { const l = creerLot(), g = new THREE.Group(); f(l, m); l.fondre(g); return g.children[0].geometry; };
  const tour = (pts, n = 22) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n).rotateX(Math.PI / 2);         // profil [rayon, longueur] couché vers l'avant (z+)
  const H = hasard(5), roc = new THREE.ConeGeometry(1.12, 1.9, 11, 5).rotateX(Math.PI).translate(0, -1.32, 0), p = roc.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 4 + p.getY(i) * 5) * Math.cos(p.getZ(i) * 4.3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const canon = {
    boulet: (l, m) => { l.mettre(m, tour([[0, -0.3], [0.2, -0.28], [0.27, -0.1], [0.25, 0.1], [0.2, 0.62], [0.19, 0.7], [0.26, 0.72], [0.26, 0.86], [0.15, 0.86], [0.15, 0.5], [0, 0.5]]), '#4a4266'); l.mettre(m, pose(new THREE.TorusGeometry(0.245, 0.035, 8, 22), 0, 0, 0.18), '#ffc23d'); l.mettre(m, pose(new THREE.SphereGeometry(0.09, 10, 8), 0, 0, -0.34), '#ffc23d'); },
    dispersion: (l, m) => { for (const [x, y] of [[-0.17, -0.06], [0.17, -0.06], [0, 0.17]]) l.mettre(m, tour([[0, -0.3], [0.13, -0.28], [0.13, 0.62], [0.17, 0.64], [0.17, 0.76], [0.09, 0.76], [0.09, 0.4], [0, 0.4]], 14).translate(x, y, 0), '#ff9f43'); l.mettre(m, tour([[0.3, 0], [0.34, 0.04], [0.34, 0.18], [0.3, 0.22], [0.1, 0.22], [0.1, 0]]), '#7a3fa0'); },
    bombe: (l, m) => { l.mettre(m, tour([[0, -0.3], [0.26, -0.26], [0.34, 0], [0.33, 0.4], [0.42, 0.46], [0.42, 0.62], [0.28, 0.62], [0.28, 0.2], [0, 0.2]]), '#3b3450'); l.mettre(m, pose(new THREE.TorusGeometry(0.34, 0.045, 8, 22), 0, 0, 0.2), '#ff4d5e'); l.mettre(m, pose(new THREE.SphereGeometry(0.24, 16, 12), 0, 0, 0.46), '#241a38'); },
    vent: (l, m) => { l.mettre(m, tour([[0, -0.32], [0.17, -0.3], [0.17, 0.1], [0.24, 0.34], [0.42, 0.62], [0.5, 0.68], [0.46, 0.68], [0.36, 0.56], [0.12, 0.16], [0, 0.16]]), '#7fe3ff'); for (let i = 0; i < 4; i++) l.mettre(m, boite(0.5, 0.09, 0.03, 0, 0, 0.44, 0, 0, i * Math.PI / 4), '#ffffff'); },
    missile: (l, m) => { l.mettre(m, boite(0.66, 0.46, 0.8, 0, 0, 0.18), '#4f9d69'); l.mettre(m, boite(0.7, 0.5, 0.08, 0, 0, 0.56), '#2f6b46'); for (const x of [-0.17, 0.17]) for (const y of [-0.11, 0.11]) { l.mettre(m, cylindre(0.085, 0.085, 0.06, x, y, 0.62, Math.PI / 2), '#ffffff'); l.mettre(m, pose(new THREE.ConeGeometry(0.08, 0.16, 12).rotateX(Math.PI / 2), x, y, 0.72), '#ff4d5e'); } },
    super: (l, m) => { for (const x of [-0.18, 0.18]) l.mettre(m, tour([[0, -0.34], [0.2, -0.3], [0.22, 0.6], [0.29, 0.66], [0.29, 0.92], [0.15, 0.92], [0.15, 0.5], [0, 0.5]], 16).translate(x, 0, 0), '#ffc23d'); l.mettre(m, boite(0.7, 0.14, 0.18, 0, 0, 0.2), '#ff6fa3'); l.mettre(m, pose(new THREE.IcosahedronGeometry(0.13, 0), 0, 0.22, 0.1), '#ffffff'); },
  };
  G = {
    mat, metal, canon: Object.fromEntries(Object.entries(canon).map(([k, f]) => [k, geo(f, metal)])),
    roche: geo((l, m) => { l.mettre(m, roc.toNonIndexed(), (c, x, y) => c.set(y > -0.75 ? '#c79a72' : y > -1.4 ? '#a87a58' : '#85604a')); l.mettre(m, cylindre(1.2, 1.08, 0.2, 0, -0.42, 0, 0, 0, 0, 22), '#7ed36a'); for (let i = 0; i < 9; i++) { const a = i * 0.7 + H(); l.mettre(m, pose(new THREE.IcosahedronGeometry(0.1 + H() * 0.08, 0), Math.cos(a) * 1.08, -0.42, Math.sin(a) * 1.08), i % 3 ? '#68c75c' : '#ffd76b'); } l.mettre(m, cylindre(0.2, 0.34, 0.34, 0, -0.2, 0, 0, 0, 0, 14), '#5a4f78'); l.mettre(m, pose(new THREE.SphereGeometry(0.17, 14, 10), 0, -0.06, 0), '#ffc23d'); for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 0.55 - i * 0.05; l.mettre(m, pose(new THREE.OctahedronGeometry(0.12, 0).scale(0.7, 1.7, 0.7), Math.cos(a) * r, -1.45 - i * 0.12, Math.sin(a) * r), i % 2 ? '#8fe8ff' : '#d3a4ff'); } }),
    chariot: geo((l, m) => { l.mettre(m, boite(0.62, 0.12, 0.6, 0, -0.04, 0), '#8a5a3a'); l.mettre(m, boite(0.1, 0.34, 0.34, -0.28, 0.14, 0.08), '#a8673a'); l.mettre(m, boite(0.1, 0.34, 0.34, 0.28, 0.14, 0.08), '#a8673a'); for (const x of [-0.36, 0.36]) { l.mettre(m, cylindre(0.2, 0.2, 0.09, x, -0.08, 0.04, 0, 0, Math.PI / 2, 16), '#4a3a5e'); l.mettre(m, cylindre(0.08, 0.08, 0.12, x, -0.08, 0.04, 0, 0, Math.PI / 2, 10), '#ffc23d'); } }),
    disque: new THREE.CylinderGeometry(1, 0.94, 0.16, 48).translate(0, -0.08, 0), rebord: new THREE.TorusGeometry(1, 0.055, 10, 56).rotateX(Math.PI / 2), rail: new THREE.TorusGeometry(1, 0.03, 6, 48).rotateX(Math.PI / 2), bille: new THREE.SphereGeometry(0.24, 28, 20), balle: new THREE.SphereGeometry(1, 16, 12), mire: new THREE.RingGeometry(0.3, 0.42, 28).rotateX(-Math.PI / 2), rayon: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), anneau: new THREE.TorusGeometry(0.75, 0.09, 8, 30),
    fusee: geo((l, m) => { l.mettre(m, tour([[0, -0.34], [0.11, -0.34], [0.13, 0.12], [0.08, 0.34], [0, 0.44]], 14), (c, x, y, z) => c.set(z > 0.14 ? '#ff4d5e' : '#ffffff')); for (let i = 0; i < 4; i++) l.mettre(m, boite(0.02, 0.2, 0.2, 0, 0.14, -0.26, 0, 0, i * Math.PI / 2), '#4fc3ff'); }, metal),
    noir: new THREE.MeshStandardMaterial({ color: 0x2c2440, roughness: 0.35, metalness: 0.2 }), or: new THREE.MeshStandardMaterial({ color: 0xffc23d, emissive: 0xff9a1f, emissiveIntensity: 0.5, roughness: 0.3 }), plomb: new THREE.MeshStandardMaterial({ color: 0xffa94d, emissive: 0xff7a1f, emissiveIntensity: 0.7 }), bombe: new THREE.MeshStandardMaterial({ color: 0xff4d5e, emissive: 0xff2030, emissiveIntensity: 0.4, roughness: 0.4 }), feu: new THREE.MeshStandardMaterial({ color: 0x6a3a2a, emissive: 0xff5a1f, emissiveIntensity: 0.9 }), blanc: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    souffle: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), rouge: new THREE.MeshBasicMaterial({ color: 0xff2f45, transparent: true, opacity: 0.9, depthWrite: false }),
    trait: toile(16, 64, (k) => { const g = k.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,1)'); k.fillStyle = g; k.fillRect(3, 0, 10, 64); }, { boucle: false }),
  };
  return G;
}
export function oublierPieces() { if (!G) return; const v = (o) => { if (o?.dispose) o.dispose(); else if (o && typeof o === 'object') Object.values(o).forEach(v); }; v(G); G = null; }
const decor = (c, i) => toile(256, 256, (k) => {      // dessus du plateau : cible aux couleurs du joueur, un motif différent d'une plateforme à l'autre
  k.fillStyle = '#fff4dc'; k.fillRect(0, 0, 256, 256); k.translate(128, 128); const n = 8 + (i % 3) * 4; k.fillStyle = clair(c, 0.72); for (let a = 0; a < n; a += 2) { k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, 130, (a / n) * 6.2832, ((a + 1) / n) * 6.2832); k.fill(); }
  k.strokeStyle = c; k.lineWidth = 9; k.beginPath(); k.arc(0, 0, 100, 0, 7); k.stroke(); k.lineWidth = 6; k.setLineDash([12, 10]); k.beginPath(); k.arc(0, 0, 62, 0, 7); k.stroke(); k.setLineDash([]); k.fillStyle = c; k.beginPath(); k.arc(0, 0, 24, 0, 7); k.fill(); k.fillStyle = '#fff'; k.beginPath(); k.arc(0, 0, 11, 0, 7); k.fill();
}, { boucle: false });
const peau = (c) => toile(256, 128, (k) => { k.fillStyle = c; k.fillRect(0, 0, 256, 128); k.fillStyle = '#fff'; for (let i = 0; i < 4; i++) k.fillRect(i * 64 + 6, 0, 16, 128); k.fillStyle = INK; k.fillRect(0, 58, 256, 12); k.fillStyle = clair(c, 0.5); k.fillRect(0, 61, 256, 6); }, { boucle: false });

export function creerPlateforme(couleur, i) {
  const g = pieces(), racine = new THREE.Group(), plateau = new THREE.Group(), canon = new THREE.Group(), tube = new THREE.Group(), siege = new THREE.Group(), T = textures();
  const mk = (geo, m, p, ombre = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = ombre; o.receiveShadow = true; p.add(o); return o; };
  const M = { haut: new THREE.MeshStandardMaterial({ map: decor(couleur, i), roughness: 0.6 }), cote: new THREE.MeshStandardMaterial({ color: clair(couleur, -0.35), roughness: 0.6 }), bord: new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.35, emissive: 0xff1030, emissiveIntensity: 0 }), bille: new THREE.MeshStandardMaterial({ map: peau(couleur), roughness: 0.18, metalness: 0.05 }), rail: new THREE.MeshStandardMaterial({ color: 0x5a4f78, roughness: 0.4 }), trait: new THREE.MeshBasicMaterial({ map: g.trait, color: couleur, transparent: true, opacity: 0.5, depthWrite: false }), ombre: new THREE.MeshBasicMaterial({ map: T.rond, color: 0x1a0f2e, transparent: true, opacity: 0.45, depthWrite: false }) };
  mk(g.roche, g.mat, racine); const rail = mk(g.rail, M.rail, racine, false); rail.position.y = -0.36; racine.add(plateau, canon);
  const disque = new THREE.Mesh(g.disque, [M.cote, M.haut, M.cote]); disque.castShadow = disque.receiveShadow = true; plateau.add(disque); const bord = mk(g.rebord, M.bord, plateau), bille = mk(g.bille, M.bille, plateau), tache = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), M.ombre); tache.position.y = 0.012; tache.renderOrder = 1; plateau.add(tache); const mire = new THREE.Mesh(g.mire, g.rouge); mire.position.y = 0.03; mire.visible = false; plateau.add(mire);
  canon.add(siege); const chariot = mk(g.chariot, g.mat, siege); siege.position.y = -0.3; tube.position.set(0, 0.2, 0.1); tube.scale.setScalar(0.9); siege.add(tube); const fut = mk(g.canon.boulet, g.metal, tube); tube.rotation.x = -0.12; const trait = new THREE.Mesh(g.rayon, M.trait); trait.position.y = 0.16; trait.renderOrder = 2; canon.add(trait); const place = new THREE.Group(); place.position.set(0, 0.06, -0.36); place.scale.setScalar(0.68); siege.add(place);
  let arme = 'boulet', recul = 0, tremble = 0; const q = new THREE.Quaternion(), axe = new THREE.Vector3(); let bx = 0, bz = 0;
  return {
    racine, plateau, canon, bille, place, trait, mire, bord, M, couleur,
    armer(a) { if (a !== arme && g.canon[a]) { arme = a; fut.geometry = g.canon[a]; } }, get arme() { return arme; },
    tirer(f = 1) { recul = 0.3 * f; }, secouer(v) { tremble = Math.min(0.3, tremble + v); },
    // R : rayon du plateau ; (x, z) bille ; (ix, iz) inclinaison ; a : angle du canon
    maj(dt, R, x, z, ix, iz, a, angle, danger, remous) {
      disque.scale.set(R, 1, R); bord.scale.set(R, 0.7 + 0.9 * Math.max(0, 1 - danger * 0.3), R); rail.scale.setScalar(R + 0.3); siege.position.z = R + 0.42; canon.rotation.y = a; tremble *= Math.exp(-dt * 6); const v = tremble + remous * 0.05, h = () => (Math.random() - 0.5) * v;
      plateau.rotation.set(iz * angle + h() * 0.5, 0, -ix * angle + h() * 0.5); plateau.position.set(h() * 0.3, h() * 0.4, h() * 0.3); recul *= Math.exp(-dt * 7); tube.position.z = 0.1 - recul; siege.rotation.x = -recul * 0.5; chariot.position.y = recul * 0.1;
      // la bille roule vraiment : elle tourne autour de l'axe perpendiculaire à son déplacement
      const dx = x - bx, dz = z - bz, d = Math.hypot(dx, dz); bx = x; bz = z; if (d > 1e-5 && d < 0.6) { axe.set(dz / d, 0, -dx / d); bille.quaternion.premultiply(q.setFromAxisAngle(axe, d / 0.24)); } bille.position.set(x, 0.24, z); tache.position.set(x, 0.012, z);
    },
    ombre(v) { tache.visible = v; },
    detruire() { racine.removeFromParent(); tache.geometry.dispose(); for (const m of Object.values(M)) { if (m.map && m !== M.trait && m !== M.ombre) m.map.dispose(); m.dispose(); } },
  };
}
// projectiles : un petit objet par boulet, recyclé
export function creerProjectile(arme) {
  const g = pieces(), [geo, mat, s] = { boulet: [g.balle, g.noir, 0.2], dispersion: [g.balle, g.plomb, 0.12], bombe: [g.balle, g.bombe, 0.28], super: [g.balle, g.or, 0.3], ciel: [g.balle, g.feu, 0.3], missile: [g.fusee, g.metal, 1.25], vent: [g.anneau, g.souffle, 1] }[arme] || [g.balle, g.noir, 0.2]; const o = new THREE.Mesh(geo, mat); o.scale.setScalar(s); o.castShadow = arme !== 'vent'; return o;
}
