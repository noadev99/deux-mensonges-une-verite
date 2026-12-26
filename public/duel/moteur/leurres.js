// 🤠 Accessoires des feintes : le shérif qui surveille le duel, et la bouteille qui éclate dans la rue.
import * as THREE from '../../golf/vendor/three.js';
import { creerCowboy } from '../personnage/cowboy.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PLACE_SHERIF = V(0, 0, -3.7);
export function creerLeurres(scene) {
  const sherif = creerCowboy({ couleur: '#2f5fa8', graine: 7 }); sherif.groupe.position.copy(PLACE_SHERIF); sherif.groupe.rotation.y = -Math.PI / 2; scene.add(sherif.groupe);
  // étoile de shérif
  const f = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, r = i % 2 ? 0.024 : 0.055; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const or = new THREE.MeshStandardMaterial({ color: 0xffcf4d, metalness: 0.7, roughness: 0.3, emissive: 0x6b4300 }), etoile = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.01, bevelEnabled: false }).rotateY(Math.PI / 2), or); etoile.position.set(0.2, 1.4, -0.1); sherif.groupe.add(etoile);
  // bouteille et éclats
  const verre = new THREE.MeshStandardMaterial({ color: 0x3f8f4a, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.8, side: THREE.DoubleSide }), profil = [[0, 0], [0.04, 0], [0.042, 0.02], [0.042, 0.16], [0.016, 0.215], [0.014, 0.28], [0.018, 0.29]].map(([x, y]) => new THREE.Vector2(x, y));
  const bout = new THREE.Mesh(new THREE.LatheGeometry(profil, 14).translate(0, -0.14, 0), verre), N = 26, ecl = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.026), verre, N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), un = V(1, 1, 1); bout.castShadow = true; ecl.frustumCulled = false; bout.visible = ecl.visible = false; scene.add(bout, ecl);
  const E = Array.from({ length: N }, () => ({ p: V(), v: V(), r: V(), w: V() })); let t = 9, cote = 1, casse = null, gestes = [];
  return {
    sherif,
    // la bouteille tombe et éclate au bout de 0,16 s ; fait(p) : au moment du choc
    bouteille(c, fait) { t = 0; cote = c; casse = fait; bout.visible = true; ecl.visible = false; },
    // gestes trompeurs : [seconde, angle du bras]. Aucun n'est le signal.
    geste(v) { gestes = [[[0, 88], [0.55, 12], [0.9, 0]], [[0, 48], [0.22, 8], [0.4, 62], [0.75, 0]], [[0, 118], [0.7, 0]]][v % 3].map(([s, a]) => ({ s, a })); },
    signal() { gestes = [{ s: 0, a: 118 }]; }, repos() { gestes = []; sherif.repos(); }, montrer(v) { sherif.groupe.visible = v; },
    maj(dt, vent) {
      for (const g of gestes) { g.s -= dt; if (g.s <= 0 && !g.fait) { g.fait = true; sherif.bras(g.a); } } if (sherif.groupe.visible) sherif.maj(dt, vent);
      if (t > 5) { ecl.visible = false; return; } const a = t; t += dt;
      if (bout.visible) { const k = Math.min(1, t / 0.16); bout.position.set(cote * (0.95 - 0.35 * k), 0.55 - 0.45 * k * k, 0.9); bout.rotation.set(0.4, 0, cote * (0.5 + k * 1.4)); }
      if (a < 0.16 && t >= 0.16) { const p = V(cote * 0.6, 0.08, 0.9); bout.visible = false; ecl.visible = true; for (const x of E) { const b = Math.random() * 6.3, f2 = 0.5 + Math.random() * 1.7; x.p.copy(p); x.v.set(Math.cos(b) * f2, 0.8 + Math.random() * 2.2, Math.sin(b) * f2); x.r.set(b, b * 2, 0); x.w.set(Math.random() * 14, Math.random() * 14, 0); } casse?.(p); casse = null; }
      if (ecl.visible) { E.forEach((x, i) => { x.v.y -= 9.8 * dt; x.p.addScaledVector(x.v, dt); if (x.p.y < 0.02) { x.p.y = 0.02; x.v.multiplyScalar(0.3); x.v.y = Math.abs(x.v.y); x.w.multiplyScalar(0.4); } x.r.addScaledVector(x.w, dt); m4.compose(x.p, q.setFromEuler(e.set(x.r.x, x.r.y, 0)), un); ecl.setMatrixAt(i, m4); }); ecl.instanceMatrix.needsUpdate = true; }
    },
    detruire() { sherif.detruire(); for (const o of [bout, ecl, etoile]) { o.geometry.dispose(); o.removeFromParent(); } ecl.dispose(); verre.dispose(); or.dispose(); },
  };
}
