// ⚔️ Effets du combat : étincelles au contact des lames, onde de choc, traînée du sabre, pétales arrachés, poussière.
import * as THREE from '../../golf/vendor/three.js';
import { borne, textures } from '../../duel/moteur/matieres.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ETINCELLES = { nombre: 90, eclat: 7 };          // par choc · luminosité (c'est elle qui déclenche le halo)
const NE = 420, NP = 220, NT = 22;

export function creerEffets(scene) {
  const G = new THREE.Group(), T = textures(), jeter = []; scene.add(G); const garde = (x) => { jeter.push(x); return x; }, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), p = V(), v = V(), X = V(1, 0, 0), C = new THREE.Color(), e = new THREE.Euler();
  // étincelles : petits traits étirés dans le sens de leur vitesse, qui rebondissent sur la pierre
  const et = new THREE.InstancedMesh(garde(new THREE.BoxGeometry(1, 1, 1)), garde(new THREE.MeshBasicMaterial({ color: 0xffffff })), NE), E = Array.from({ length: NE }, () => ({ p: V(), v: V(), t: 1, d: 0, l: 1 })); et.frustumCulled = false; et.count = 0; for (let i = 0; i < NE; i++) et.setColorAt(i, C.set(0xffffff)); G.add(et); let ne = 0;
  // pétales arrachés par un coup
  const g = garde(new THREE.PlaneGeometry(0.05, 0.036)), mp = garde(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0x4a0c14, emissiveIntensity: 0.5 })); mp.userData.matiere = null; const pe = new THREE.InstancedMesh(g, mp, NP), P = Array.from({ length: NP }, () => ({ p: V(), v: V(), r: V(), w: V(), t: 1, d: 0 })); pe.frustumCulled = false; pe.count = 0; for (let i = 0; i < NP; i++) pe.setColorAt(i, C.set(['#e0485e', '#ffb9cb', '#c22a3e', '#ffe0e8'][i % 4])); G.add(pe); let np = 0;
  const lueur = (map, c) => { const x = new THREE.Sprite(garde(new THREE.SpriteMaterial({ map, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }))); x.visible = false; x.renderOrder = 5; G.add(x); return x; };
  const eclair = lueur(T.rond, new THREE.Color(3.4, 2.3, 1.3)), etoile = lueur(garde(trait()), new THREE.Color(4, 3, 1.9)), onde = lueur(garde(anneau()), new THREE.Color(1.5, 1.1, 0.8)), feu = new THREE.PointLight(0xffb870, 0, 9, 1.7); G.add(feu); let tc = 9, fort = 0;
  // fumée basse
  const F = Array.from({ length: 34 }, () => { const x = new THREE.Sprite(garde(new THREE.SpriteMaterial({ map: T.fumee, transparent: true, depthWrite: false, opacity: 0 }))); x.visible = false; G.add(x); return { s: x, v: V(), t: 0, d: 1 }; }); let nf = 0;
  // traînées : un ruban par sabre, entre la garde et la pointe
  const tr = [0, 1].map(() => { const b = garde(new THREE.BufferGeometry()), pos = new Float32Array(NT * 6), col = new Float32Array(NT * 6), idx = []; for (let i = 0; i < NT - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); b.setIndex(idx); b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(b, garde(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); m.frustumCulled = false; G.add(m); return { m, pos, col, f: 0, pts: [] }; }), a = V(), b = V();
  let teinte = 0xc8a890;
  return {
    ambiance(A) { teinte = C.set(A.brume).lerp(new THREE.Color(0xffffff), 0.3).getHex(); },
    choc(pt, dir, f = 1) {
      tc = 0; fort = f; for (const x of [eclair, etoile, onde]) x.position.copy(pt); etoile.material.rotation = Math.random() * 3; feu.position.copy(pt); const n = Math.round(ETINCELLES.nombre * f);
      for (let i = 0; i < n; i++) { const x = E[ne++ % NE]; x.p.copy(pt); x.v.set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random() ** 2 * 6.5).addScaledVector(dir, 1.4 * Math.random()); x.t = 0; x.d = 0.25 + Math.random() ** 2 * 0.85; x.l = 0.5 + Math.random(); }
    },
    gerbe(pt, dir, n = 70) { for (let i = 0; i < n; i++) { const x = P[np++ % NP]; x.p.copy(pt).add(v.set((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3)); x.v.copy(dir).multiplyScalar(1 + Math.random() * 3.6).add(v.set((Math.random() - 0.5) * 2, Math.random() * 2.2, (Math.random() - 0.5) * 2.4)); x.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); x.w.set((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11); x.t = 0; x.d = 2.4 + Math.random() * 2.4; } },
    poussiere(pt, n = 8, f = 1) { for (let i = 0; i < n; i++) { const x = F[nf++ % F.length], k = Math.random() * 6.28; x.s.visible = true; x.s.position.copy(pt).add(v.set(Math.cos(k) * 0.2, 0.06, Math.sin(k) * 0.2)); x.v.set(Math.cos(k) * f, 0.25 * Math.random(), Math.sin(k) * f); x.t = 0; x.d = 1 + Math.random(); x.s.material.color.set(teinte); } },
    // f : force de la traînée (0 = éteinte)
    trainee(i, sam, f) { const t = tr[i]; t.f = f; sam.segment(a, b); t.pts.unshift([a.clone().lerp(b, 0.35), b.clone(), f]); if (t.pts.length > NT) t.pts.pop(); },
    vider() { E.forEach((x) => { x.t = 1; x.d = 0; }); P.forEach((x) => { x.t = 1; x.d = 0; }); tr.forEach((t) => { t.pts.length = 0; }); F.forEach((x) => { x.s.visible = false; }); tc = 9; },
    // reel : temps réel ; l'éclair passe vite même au ralenti, les étincelles et les pétales, eux, restent suspendus
    maj(dt, reel = dt) {
      tc += reel; const k = tc / 0.16, vu = k < 1; for (const x of [eclair, etoile]) x.visible = vu; onde.visible = tc < 0.42 && fort > 1; if (vu) { eclair.scale.setScalar((0.22 + k * 0.3) * fort); eclair.material.opacity = (1 - k) ** 2; etoile.scale.setScalar((0.45 + 0.6 * (1 - k)) * fort); etoile.material.opacity = (1 - k) ** 1.5; } if (onde.visible) { const o = tc / 0.42; onde.scale.setScalar(0.2 + o * 1.8); onde.material.opacity = (1 - o) ** 2 * 0.45; } feu.intensity = tc < 0.3 ? 15 * fort * (1 - tc / 0.3) ** 2 : 0;
      let n = 0; for (const x of E) { if (x.t >= x.d) continue; x.t += dt; x.v.y -= 9 * dt; x.v.multiplyScalar(Math.exp(-dt * 1.5)); x.p.addScaledVector(x.v, dt); if (x.p.y < 0.015 && x.v.y < 0) { x.p.y = 0.015; x.v.y *= -0.42; x.v.x *= 0.6; x.v.z *= 0.6; } const u = 1 - x.t / x.d, vit = x.v.length(); et.setMatrixAt(n, m4.compose(x.p, q.setFromUnitVectors(X, v.copy(x.v).divideScalar(vit || 1)), s.set(0.012 + vit * 0.017 * x.l, 0.0032 * (0.4 + u), 0.0032 * (0.4 + u)))); et.setColorAt(n, C.setRGB(1, 0.42 + 0.42 * u, 0.1 + 0.55 * u * u).multiplyScalar(ETINCELLES.eclat * u + 0.2)); n++; } et.count = n; if (n) { et.instanceMatrix.needsUpdate = true; et.instanceColor.needsUpdate = true; }
      n = 0; for (const x of P) { if (x.t >= x.d) continue; x.t += dt; x.v.multiplyScalar(Math.exp(-dt * 1.9)); x.v.y -= 1.5 * dt; x.p.addScaledVector(x.v, dt); if (x.p.y < 0.02) { x.p.y = 0.02; x.v.set(0, 0, 0); x.w.set(0, 0, 0); x.r.x = -Math.PI / 2; x.r.y = 0; } x.r.addScaledVector(x.w, dt); const u = Math.min(1, (x.d - x.t) * 2); pe.setMatrixAt(n++, m4.compose(x.p, q.setFromEuler(e.set(x.r.x, x.r.y, x.r.z)), s.set(u, u, u))); } pe.count = n; if (n) pe.instanceMatrix.needsUpdate = true;
      for (const x of F) { if (!x.s.visible) continue; x.t += dt; const u = x.t / x.d; if (u >= 1) { x.s.visible = false; continue; } x.v.multiplyScalar(Math.exp(-dt * 2.4)); x.s.position.addScaledVector(x.v, dt); x.s.scale.setScalar(0.25 + 0.9 * Math.sqrt(u)); x.s.material.opacity = 0.26 * borne(u * 10) * (1 - u); }
      for (const t of tr) { for (let i = 0; i < NT; i++) { const w = t.pts[Math.min(i, t.pts.length - 1)]; if (!w) { t.col.fill(0); break; } const c = i < t.pts.length ? w[2] * (1 - i / NT) ** 1.8 : 0; t.pos.set([w[0].x, w[0].y, w[0].z, w[1].x, w[1].y, w[1].z], i * 6); t.col.set([c * 0.05, c * 0.05, c * 0.06, c * 0.95, c * 0.82, c * 0.68], i * 6); } t.m.visible = t.pts.some((x) => x[2] > 0.02); t.m.geometry.attributes.position.needsUpdate = t.m.geometry.attributes.color.needsUpdate = true; }
    },
    detruire() { jeter.forEach((x) => x.dispose()); et.dispose(); pe.dispose(); scene.remove(G); },
  };
}
const peindre = (f) => { const c = document.createElement('canvas'); c.width = c.height = 256; f(c.getContext('2d')); return new THREE.CanvasTexture(c); };
const trait = () => peindre((k) => { k.translate(128, 128); for (let i = 0; i < 7; i++) { k.rotate(0.9); const l = 60 + (i % 3) * 32, g = k.createLinearGradient(-l, 0, l, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.beginPath(); k.moveTo(-l, 0); k.lineTo(0, -3); k.lineTo(l, 0); k.lineTo(0, 3); k.fill(); } });
const anneau = () => peindre((k) => { const g = k.createRadialGradient(128, 128, 84, 128, 128, 126); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 256, 256); });
// point de contact entre deux lames : le plus court chemin entre les deux segments
const u1 = V(), u2 = V(), w0 = V();
export function contact(a0, a1, b0, b1, out) {
  u1.subVectors(a1, a0); u2.subVectors(b1, b0); w0.subVectors(a0, b0); const a = u1.dot(u1), b = u1.dot(u2), c = u2.dot(u2), d = u1.dot(w0), e = u2.dot(w0), D = a * c - b * b; let s = D > 1e-6 ? borne((b * e - c * d) / D) : 0.5, t = borne((b * s + e) / c); s = borne((b * t - d) / a);
  const p = a0.clone().addScaledVector(u1, s), r = b0.clone().addScaledVector(u2, t); out.copy(p).add(r).multiplyScalar(0.5); return p.distanceTo(r);
}
