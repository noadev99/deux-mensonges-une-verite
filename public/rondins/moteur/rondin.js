// 🪵 Les rondins : vrais troncs en volume (écorce, cernes, nœuds), qui roulent sur leur axe. Couleur des bagues = ce qu'il faut faire.
import '../physique.js';
import { THREE, textures } from './matieres.js';
import { creerLot, cylindre, pose } from '../../duel/moteur/matieres.js';
const { rondin } = globalThis.RONDINS;
export const COULEURS = { bas: '#ff9a3d', double: '#ffd23d', rapide: '#ff3d4f', haut: '#38a8ff', pivot: '#ff6fa3' };
export function creerRondins(plateau, fx) {
  const T = textures(), ecorce = new THREE.MeshStandardMaterial({ map: T.ecorce, bumpMap: T.ecorceR, bumpScale: 2.2, roughness: 0.85 }), bout = new THREE.MeshStandardMaterial({ map: T.bout, roughness: 0.7 }), peint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  const pal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 0.92 }), vus = new Map(), geos = new Map(), o = {};
  function tronc(r, L) {                       // l'axe du tronc est x
    const n = 24, m = Math.max(8, Math.round(L * 3)), g = new THREE.CylinderGeometry(1, 1, L * 2, n, m, true).rotateZ(Math.PI / 2), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), a = Math.atan2(p.getZ(i), p.getY(i)), q = r * (1 + 0.035 * Math.sin(a * 3 + x * 1.7) + 0.025 * Math.sin(a * 7 - x * 2.9) + 0.02 * Math.sin(x * 5)); p.setY(i, Math.cos(a) * q); p.setZ(i, Math.sin(a) * q); const v = u.getX(i); u.setXY(i, x / 1.6, v * Math.max(1, Math.round(r * 4))); }
    g.computeVertexNormals(); return g;
  }
  function modele(d) {
    const cle = `${d.type}|${d.r.toFixed(2)}|${d.L.toFixed(1)}`; let k = geos.get(cle);
    if (!k) {
      const L = d.L, r = d.r, l = creerLot(), c = COULEURS[d.type], bague = (x, w, coul) => l.mettre(peint, pose(new THREE.CylinderGeometry(r * 1.075, r * 1.075, w, 26), x, 0, 0, 0, 0, Math.PI / 2), coul);
      for (const s of [-1, 1]) { bague(s * (L - 0.35), 0.3, c); bague(s * (L - 0.66), 0.1, '#fff6e6'); } if (L > 3) { bague(0, 0.42, c); bague(0.29, 0.08, '#fff6e6'); bague(-0.29, 0.08, '#fff6e6'); }
      if (d.type === 'rapide') for (let x = -L + 1.5; x < L - 1.2; x += 1.5) if (Math.abs(x) > 0.7) bague(x, 0.12, c);
      const nds = creerLot(); for (let i = 0; i < Math.floor(L * 1.3); i++) { const a = i * 2.4, x = -L + 1.1 + (i * 1.47) % Math.max(1, 2 * L - 2.2), g = cylindre(r * 0.16, r * 0.24, r * 0.34, 0, r * 1.02, 0, 0, 0, 0, 8); g.rotateX(a); g.translate(x, 0, 0); nds.mettre(peint, g, '#9a5e34'); }
      const G1 = new THREE.Group(), G2 = new THREE.Group(); l.fondre(G1); nds.fondre(G2); k = { t: tronc(r, L), b: new THREE.CircleGeometry(r * 1.02, 24).rotateY(Math.PI / 2), peints: [...G1.children, ...G2.children].map((m) => m.geometry) }; geos.set(cle, k);
    }
    const g = new THREE.Group(), roule = new THREE.Group(); g.add(roule); const mk = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; roule.add(q); return q; };
    mk(k.t, ecorce); for (const q of k.peints) mk(q, peint); const b1 = mk(k.b, bout), b2 = mk(k.b, bout); b1.position.x = d.L; b2.position.x = -d.L; b2.rotation.y = Math.PI; const helices = [];
    if (d.type === 'haut') for (const s of [-1, 1]) {                     // porté par deux petites hélices
      const h = new THREE.Group(), l = creerLot(); l.mettre(peint, cylindre(0.045, 0.045, 0.62, 0, 0.31, 0), '#fff6e6'); l.mettre(peint, cylindre(0.1, 0.13, 0.14, 0, 0.6, 0), COULEURS.haut); l.fondre(h); h.position.set(s * (d.L + 0.12), 0, 0); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 14).rotateZ(Math.PI / 2), peint); h.add(a);
      const pa = new THREE.Group(); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(helice, pal); q.rotation.y = (i / 3) * 6.283; pa.add(q); } pa.position.y = 0.68; h.add(pa); g.add(h); helices.push(pa);
    }
    plateau.add(g); return { g, roule, helices, d, pose: false, pou: 0 };
  }
  const helice = new THREE.BoxGeometry(0.62, 0.02, 0.13).translate(0.33, 0, 0);
  // panneaux au sol à l'arrivée de chaque rondin
  const pGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), panneaux = [];
  const pan = () => { const q = panneaux.find((x) => !x.m.visible); if (q) return q; const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide }), m = new THREE.Mesh(pGeo.clone(), mat); m.renderOrder = 2; plateau.add(m); const x = { m, s: T.saute.clone(), b: T.baisse.clone() }; panneaux.push(x); return x; };
  function panneau(e, t) {
    const d = e.d; if (d.type === 'pivot') return; const reste = d.t0 - t, on = reste < 1.75 && reste > -0.15;
    if (!on) { if (e.pan) { e.pan.m.visible = false; e.pan = null; } return; }
    if (!e.pan) { const q = (e.pan = pan()), n = Math.max(2, Math.round(d.L * 1.05)), tx = d.type === 'haut' ? q.b : q.s, prof = d.type === 'rapide' ? 2.6 : 1.7; q.m.material.map = tx; q.m.material.color.set(COULEURS[d.type]); q.m.material.needsUpdate = true; const dx = Math.cos(d.a), dz = Math.sin(d.a), s = -d.D + prof / 2 + 0.12, quart = Math.round(d.a / (Math.PI / 2)), long = quart % 2 !== 0;
      // la flèche reste droite pour celui qui regarde : vers le haut = saute, vers le bas = baisse-toi
      tx.repeat.set(long ? n : prof / 1.7, long ? prof / 1.7 : n); q.m.scale.set(long ? d.L * 2 : prof, 1, long ? prof : d.L * 2); q.m.position.set(dx * s - dz * d.o, 0.045, dz * s + dx * d.o); q.m.rotation.y = -(d.a - quart * (Math.PI / 2)); q.m.visible = true; }
    e.pan.m.material.opacity = (0.8 + 0.2 * Math.sin(t * (d.type === 'rapide' ? 26 : 15))) * Math.min(1, (1.75 - reste) * 5) * Math.min(1, (reste + 0.15) * 6);
  }
  return {
    ajouter(d) { if (!vus.has(d.id)) vus.set(d.id, modele(d)); }, vider() { for (const e of vus.values()) { plateau.remove(e.g); if (e.pan) e.pan.m.visible = false; } vus.clear(); },
    liste: () => [...vus.values()].map((e) => e.d), couleur: (d) => COULEURS[d.type],
    maj(t, dt, sons) {
      for (const [id, e] of vus) {
        const d = e.d; rondin(d, t, o); if (d.type !== 'pivot' && t > d.t0 + (2 * d.D) / d.v + 1.6) { plateau.remove(e.g); if (e.pan) e.pan.m.visible = false; vus.delete(id); continue; }
        const loin = d.type === 'pivot' ? 1 : Math.min(1, (o.s + d.D + 5.5) / 1.2); e.g.visible = loin > 0.02; if (loin > 0) e.g.scale.setScalar(Math.max(0.02, loin)); /* il surgit à 5 m du bord */ e.g.position.set(o.x, o.y, o.z); e.g.rotation.y = Math.atan2(-o.az, o.ax); e.roule.rotation.x = -o.tour; for (const h of e.helices) h.rotation.y = t * 34; panneau(e, t);
        if (!e.pose && d.type !== 'pivot' && t >= d.t0) { e.pose = true; if (d.type !== 'haut') { sons.pose(d.type); fx.secousse(d.type === 'rapide' ? 0.05 : 0.09); for (let i = 0; i < 9; i++) { const l = (i / 8 - 0.5) * 2 * d.L; fx.poussiere(o.x + o.ax * l, 0.12, o.z + o.az * l, o.vx * 0.25, 1.3, o.vz * 0.25, 0.7); } } else sons.vole(); }
        if (o.sur && t > 0 && d.type !== 'haut') { e.pou -= dt; if (e.pou < 0) { e.pou = d.type === 'rapide' ? 0.025 : 0.06; const l = (Math.random() * 2 - 1) * d.L, x = o.x + o.ax * l, z = o.z + o.az * l; if (d.type === 'rapide') fx.flamme(x, o.y + 0.2, z, -o.vx * 0.05, 0.8, -o.vz * 0.05); else fx.poussiere(x, 0.1, z, 0, 0.7, 0, 0.42); } }
      }
    },
    detruire() { for (const k of geos.values()) { k.t.dispose(); k.b.dispose(); k.peints.forEach((q) => q.dispose()); } for (const m of [ecorce, bout, peint, pal]) m.dispose(); for (const q of panneaux) { q.s.dispose(); q.b.dispose(); q.m.material.dispose(); } },
  };
}
