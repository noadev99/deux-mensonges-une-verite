// 🤠 Effets : feu et fumée du revolver, balle, poussière, sable qui file, brume lumineuse.
import * as THREE from '../../golf/vendor/three.js';
import { boite, borne, textures } from './matieres.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function creerEffets(scene, vent) {
  const T = textures(), pool = [], N = 110, groupe = new THREE.Group(); scene.add(groupe); let A = { poussiere: 0xffd9a8 }; const teint = new THREE.Color();
  for (let i = 0; i < N; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.fumee, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; groupe.add(s); pool.push({ s, v: V(), t: 0, d: 0 }); }
  let tour = 0;
  const bouffee = (p, v, { d = 1.2, a = 0.15, b = 0.9, o = 0.5, c = 0xffffff, frein = 1.6, monte = 0 } = {}) => { const x = pool[tour++ % N]; x.s.visible = true; x.s.position.copy(p); x.v.copy(v); Object.assign(x, { t: 0, d, a, b, o, frein, monte }); x.s.material.color.set(c); x.s.material.rotation = Math.random() * 7; };
  const flamme = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.rond, color: new THREE.Color(9, 4.4, 1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), dard = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42, 10, 1, true).rotateZ(-Math.PI / 2).translate(0.2, 0, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 4.6, 1.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), eclat = new THREE.PointLight(0xffa850, 0, 12, 1.6); flamme.visible = dard.visible = false; groupe.add(flamme, dard, eclat); let tf = 9;
  // la balle et sa traînée
  const balles = [0, 1, 2].map(() => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.03, 4, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8a24a, metalness: 0.9, roughness: 0.25, emissive: 0xff8a2a, emissiveIntensity: 1.5 })), t = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.012, 1, 8, 1, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 1), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); g.add(b, t); g.visible = false; groupe.add(g); return { g, t }; });
  // grains de poussière dans la lumière
  const nP = 420, pp = new Float32Array(nP * 3), pg = new THREE.BufferGeometry(); for (let i = 0; i < nP; i++) pp.set([(Math.random() - 0.5) * 26, Math.random() * 6, (Math.random() - 0.5) * 18], i * 3); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const pm = new THREE.PointsMaterial({ map: T.rond, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), points = new THREE.Points(pg, pm); points.frustumCulled = false; groupe.add(points);
  let sable = 0; const v = V(), p = V();
  const E = {
    ambiance(a) { A = a; teint.set(a.poussiere); pm.color.set(a.poussiere); },
    coup(pos, dir) { tf = 0; flamme.position.copy(pos).addScaledVector(dir, 0.06); dard.position.copy(pos); dard.quaternion.setFromUnitVectors(v.set(1, 0, 0), dir); eclat.position.copy(pos).addScaledVector(dir, 0.2); for (let i = 0; i < 12; i++) bouffee(pos, v.copy(dir).multiplyScalar(0.5 + i * 0.32).add(p.set((Math.random() - 0.5) * 0.5, Math.random() * 0.45, (Math.random() - 0.5) * 0.5)), { d: 1 + Math.random() * 1.1, a: 0.06, b: 0.45 + Math.random() * 0.5, o: 0.42, c: 0xe9e2d6, frein: 3.2, monte: 0.25 }); },
    fumerolle(pos) { bouffee(pos, v.set((Math.random() - 0.5) * 0.08, 0.32, (Math.random() - 0.5) * 0.08), { d: 1.4, a: 0.02, b: 0.24, o: 0.3, c: 0xf2ece2, frein: 0.6 }); },
    nuage(pos, n = 16, f = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, r = Math.random(); bouffee(p.copy(pos).add(v.set(Math.cos(a) * r * 0.4 * f, 0.05, Math.sin(a) * r * 0.3 * f)), v.set(Math.cos(a) * 1.5 * f, 0.35 + Math.random() * 0.8, Math.sin(a) * 1.2 * f), { d: 1.4 + Math.random() * 1.5, a: 0.18 * f, b: 1.05 * f, o: 0.42, c: teint.clone().multiplyScalar(0.72).getHex(), frein: 2.6 }); } },
    impact(pos, dir) { for (let i = 0; i < 9; i++) bouffee(pos, v.copy(dir).multiplyScalar(-0.6 - Math.random() * 1.4).add(p.set(0, Math.random() * 0.7, (Math.random() - 0.5) * 1.1)), { d: 0.7 + Math.random() * 0.5, a: 0.05, b: 0.4, o: 0.5, c: 0xcdb18d, frein: 4 }); },
    balle(i, a, b, k) { const B = balles[i]; if (k < 0 || k > 1) { B.g.visible = false; return; } B.g.visible = true; B.g.position.lerpVectors(a, b, k); B.g.quaternion.setFromUnitVectors(v.set(1, 0, 0), p.subVectors(b, a).normalize()); B.t.scale.x = Math.max(0.01, Math.min(1.6, k * a.distanceTo(b))); },
    vider() { pool.forEach((x) => { x.s.visible = false; x.d = 0; }); balles.forEach((b) => { b.g.visible = false; }); tf = 9; },
    maj(dt, t, quantite) {
      tf += dt; const f = tf < 0.09; flamme.visible = dard.visible = f; if (f) { const k = 1 - tf / 0.09; flamme.scale.setScalar(0.18 + 0.24 * k); dard.scale.set(0.6 + k, 0.7 + k * 0.7, 0.7 + k * 0.7); } eclat.intensity = tf < 0.16 ? 26 * (1 - tf / 0.16) : 0;
      for (const x of pool) { if (!x.s.visible) continue; x.t += dt; const k = x.t / x.d; if (k >= 1) { x.s.visible = false; continue; } x.v.multiplyScalar(Math.exp(-dt * x.frein)); x.v.x += vent.force.value * dt * 1.6; x.v.y += x.monte * dt; x.s.position.addScaledVector(x.v, dt); x.s.scale.setScalar(x.a + (x.b - x.a) * Math.sqrt(k)); x.s.material.opacity = x.o * borne(k * 12) * (1 - k) ** 1.4; }
      for (let i = 0; i < nP; i++) { pp[i * 3] += dt * (0.18 + vent.force.value * 1.8) * (0.6 + (i % 7) * 0.12); pp[i * 3 + 1] += Math.sin(t * 0.7 + i) * dt * 0.06; if (pp[i * 3] > 13) pp[i * 3] -= 26; } pg.attributes.position.needsUpdate = true;
      sable -= dt; if (sable < 0) { sable = 0.24 / (0.3 + vent.force.value) / quantite; bouffee(p.set(-9 + Math.random() * 14, 0.12, -4.5 + Math.random() * 7), v.set(1.5 + vent.force.value * 3, 0.04, 0), { d: 2.6, a: 0.5, b: 2, o: 0.09 + vent.force.value * 0.08, c: teint.clone().multiplyScalar(0.8).getHex(), frein: 0.25 }); }
    },
    detruire() { groupe.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); scene.remove(groupe); },
  };
  return E;
}
