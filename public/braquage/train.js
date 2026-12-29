// 🚂 Le train : assemble les pièces de Blender, ouvre la paroi du wagon où se trouve la bande, anime roues, bielles, portes, leviers et coffres.
import * as THREE from '../golf/vendor/three.js';
import { poser, creerMatieres, assembler, LAMPE, VERRE } from './modele.js';
const T = (x = 0, y = 0, z = 0, ry = 0, s = 1) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
export function creerTrain(scene, B) {
  const { WAGONS, PORTES, SOL, CHARGE } = B, mats = creerMatieres(), jeter = [...mats], W = [], racine = new THREE.Group(); scene.add(racine);
  // paroi qui s'efface par petits points quand la bande est à l'intérieur
  const fondu = (l) => { const u = { value: 0 }; for (const o of l) { const m = o.material.clone(); m.userData = { matiere: o.material.userData.matiere }; m.onBeforeCompile = (s) => { s.uniforms.uOuvre = u; s.fragmentShader = 'uniform float uOuvre;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', 'if (uOuvre > .01) { float d = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (d < uOuvre * 1.02) discard; }\n#include <clipping_planes_fragment>'); }; m.customProgramCacheKey = () => 'ouvre'; o.material = m; jeter.push(m); } return u; };
  for (const w of WAGONS) {
    const G = new THREE.Group(); G.position.x = w.x0; racine.add(G); const o = { G, w, ouvre: 0, vise: 0, recul: 0, vit: 0 }, dem = T(14, 0, 0, Math.PI), ti = w.i === 3 ? { 3: '#9fb0a0' } : null;
    if (w.type === 'plat') poser(G, ['chassis', 'plat_base'], mats); if (w.type === 'tender') poser(G, ['tender'], mats); if (w.type === 'loco') poser(G, ['loco'], mats);
    if (w.ferme) { const n = { fret: 'fret', voyageurs: 'voy', coffre: 'coffre' }[w.type], sol = w.type === 'coffre' ? { 4: '#8a8f98' } : null; poser(G, [['chassis', null, sol], 'acces', [n + '_base', null, ti], n === 'coffre' ? 'coffre_loin' : [n + '_pres', dem, ti], n + '_dedans', n + '_toit', ...(n === 'coffre' ? ['forte_bati'].map((p) => [p, T(6.4, SOL, -0.78)]) : [])], mats); o.u = fondu(poser(G, [[n + '_pres', null, ti]], mats)); }
    W.push(o);
  }
  const groupe = (l, parent) => { const g = new THREE.Group(); poser(g, l, mats); parent.add(g); return g; };
  const portes = PORTES.map((p) => { const G = W[p.w].G, g = groupe([p.w === 4 ? 'porteB' : 'porte'], G); g.position.set(p.x - W[p.w].w.x0, SOL, -0.53); return { p, g, a: 0 }; });
  const mVoyant = []; const leviers = []; for (const p of PORTES) if (p.leviers) for (const s of [-1, 1]) { const G = W[p.w].G, g = groupe(['levier_socle'], G); g.position.set(p.x - W[p.w].w.x0 - 0.28, SOL, s * 1.22); g.scale.setScalar(1.05); const v = new THREE.MeshStandardMaterial({ color: '#200', emissive: 0xff2a10, emissiveIntensity: 3 }); v.userData.matiere = null; jeter.push(v); g.children.forEach((m) => { if (m.userData.m === LAMPE) m.material = v; }); const b = groupe(['levier_bras'], g); b.position.y = 0.72; leviers.push({ id: p.id * 2 + (s > 0 ? 1 : 0), p, g, b, v, a: 0 }); }
  mVoyant.length = 0;
  // coffres
  const doreur = (o) => o; const coffres = []; function coffre(c) {
    const G = W[c.w].G, g = new THREE.Group(), x = c.x - W[c.w].w.x0; G.add(g); const r = { c, g, o: 0, id: c.id }; const face = c.z > 0 ? Math.PI : 0;
    if (c.type === 'forte') { g.position.set(x, SOL + 1.15, -0.74); const p = new THREE.Group(); p.position.set(-0.98, 0, 0.02); g.add(p); poser(p, [['forte_porte', T(0.98, 0, 0)]], mats); const v = groupe(['forte_volant'], p); v.position.set(0.98, 0, 0.12); r.p = p; r.v = v; }
    else { g.position.set(x, SOL + (c.type === 'valise' ? 0.55 : 0), c.z > 0 ? 1.25 : -1.25); if (c.type === 'rare') g.position.z = c.z; g.rotation.y = c.type === 'rare' ? 0 : face; const te = c.type === 'rare' ? { 4: '#ffb060', 0: '#ffd070' } : null, k = c.type === 'rare' ? 1.25 : 1; g.scale.setScalar(k); if (c.type === 'caisse' && WAGONS[c.w].type === 'plat') g.position.z = c.z; poser(g, [[c.type === 'rare' ? 'caisse' : c.type, null, te]], mats); r.p = groupe([[c.type === 'rare' ? 'caisse_couv' : c.type + '_couv', null, te]], g); if (c.type === 'coffre') r.p.position.set(-0.41, 0.7, 0.4); else r.p.position.set(0, c.type === 'valise' ? 0.2 : 0.49, c.type === 'valise' ? -0.2 : -0.265); }
    coffres.push(r); return r;
  } void doreur;
  const volet = groupe(['coffre_volet'], W[4].G); volet.position.set(CHARGE.x - W[4].w.x0, 2.3, 1.6);
  // chariot tiré le long du train : on y jette l'or
  const chariot = new THREE.Group(); racine.add(chariot); poser(chariot, [0, 1, 2, 3, 4].map((i) => ['caisse', T(-0.9 + (i % 3) * 0.9, 0.75, i > 2 ? 0.35 : -0.3, i, 0.9)]).slice(0, 2), mats); { const l = [], b = (a, h, c, x, y, z, co) => { const g = new THREE.BoxGeometry(a, h, c).translate(x, y, z), n = g.attributes.position.count; g.deleteAttribute('uv'); const k = new THREE.Color(co); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => k.toArray()).flat(), 3)); l.push(g); }; b(3.6, 0.1, 1.7, 0, 0.75, 0, '#8a6240'); for (const z of [-0.85, 0.85]) for (const y of [0.95, 1.18]) b(3.6, 0.18, 0.06, 0, y, z, '#a5794d'); for (const x of [-1.8, 1.8]) b(0.06, 0.5, 1.7, x, 1.05, 0, '#a5794d'); b(3.2, 0.14, 0.14, 3, 0.7, 0, '#6d4c33'); const m = new THREE.Mesh(THREE.mergeGeometries(l), mats[4]); m.castShadow = m.receiveShadow = true; chariot.add(m); }
  const roues = [['roueP', 0.42, []], ['roueM', 0.85, []]]; for (const w of WAGONS) { if (w.type === 'loco') { for (const x of [5.2, 7.9]) for (const s of [-1, 1]) roues[1][2].push([w.i, x, 0.85, s]); for (const x of [10.6, 12.2]) for (const s of [-1, 1]) roues[0][2].push([w.i, x, 0.42, s]); } else for (const x of w.type === 'tender' ? [2, 7] : [2, 12]) for (const d of [-0.85, 0.85]) for (const s of [-1, 1]) roues[0][2].push([w.i, x + d, 0.42, s]); }
  for (const x of [-1, 1]) for (const s of [-1, 1]) roues[1][2].push([-1, x, 0.62, s]);
  for (const r of roues) { r.m = []; for (const [i, g] of assembler([r[0]])) { const o = new THREE.InstancedMesh(g, mats[i], r[2].length); o.castShadow = true; o.frustumCulled = false; racine.add(o); r.m.push(o); } }
  const L = W[6].G, bielles = [-1, 1].map((s) => ({ s, a: groupe(['bielle'], L), b: groupe(['bielleM'], L), c: groupe(['piston'], L) }));
  let phi = 0; const chaud = mats[LAMPE]; void VERRE;
  return {
    racine, W, mats, coffres, leviers, portes, chariot, get phi() { return phi; },
    cheminee: (o) => o.set(WAGONS[6].x0 + 12.05, 4.95, 0), phare: (o) => o.set(WAGONS[6].x0 + 13.4, 3.92, 0),
    // e : dernière image du serveur ; presents : ensemble des wagons où quelqu'un est à l'intérieur ; nouveaux coffres : e.X
    maj(dt, e, v, t, presents, regles) {
      phi += (v * dt) / 0.85; const petit = (phi * 0.85) / 0.42;
      for (const o of W) { const i = o.w.i; if (i < e.pe) { o.vit = Math.min(26, o.vit + dt * 5); o.recul += o.vit * dt; } else { o.recul = o.vit = 0; } o.G.visible = o.recul < 220; o.G.position.set(o.w.x0 - o.recul, 0.012 * Math.sin(t * 9 + i * 2), 0); o.G.rotation.x = 0.0035 * Math.sin(t * 2.3 + i); if (o.u) { o.vise = presents.has(i) ? 1 : 0; o.ouvre += (o.vise - o.ouvre) * Math.min(1, dt * 7); o.u.value = o.ouvre > 0.985 ? 1 : o.ouvre; } }
      for (const r of roues) { r[2].forEach(([w, x, y, s], k) => { const cw = w < 0, px = cw ? chariot.position.x + x : W[w].w.x0 - W[w].recul + x, a = -(r[0] === 'roueM' && !cw ? phi : cw ? phi * 1.37 : petit) + (s < 0 && !cw ? Math.PI / 2 : 0); M4.makeRotationZ(a); if (s < 0) { M5.makeScale(1, 1, -1); M4.multiply(M5); } if (cw) M4.scale(new THREE.Vector3(0.73, 0.73, 0.7).multiplyScalar(chariot.visible ? 1 : 0)); M4.setPosition(px, y, cw ? chariot.position.z + s * 0.95 : s * 0.76); r.m.forEach((m) => m.setMatrixAt(k, M4)); }); r.m.forEach((m) => { m.instanceMatrix.needsUpdate = true; }); }
      for (const { s, a, b, c } of bielles) { const q = -phi + (s < 0 ? Math.PI / 2 : 0), mx = 5.2 + Math.cos(q) * 0.3, my = 0.85 + Math.sin(q) * 0.3; a.position.set(mx, my, s * 1.0); const px = 7.9 + Math.cos(q) * 0.3, tx = Math.sqrt(2.6 ** 2 - (my - 1) ** 2) + px; b.position.set(px, my, s * 1.1); b.rotation.z = Math.atan2(1 - my, tx - px); c.position.set(tx, 1.0, s * 1.06); }
      for (const q of portes) { const c = e.po[q.p.id] === 1 ? 1 : 0; q.a += (c - q.a) * Math.min(1, dt * 7); q.g.rotation.y = -q.a * 1.62 * (q.p.bout ? -1 : 1); }
      for (const l of leviers) { const ouv = e.po[l.p.id] === 1, tenu = e.le.includes(l.id); l.a += ((ouv || tenu ? 1 : 0) - l.a) * Math.min(1, dt * 9); l.b.rotation.z = 0.75 - l.a * 1.5; l.v.emissive.set(ouv ? 0x30ff50 : tenu ? 0xffb020 : 0xff2a10); l.v.emissiveIntensity = ouv || tenu ? 3.5 : 2.2 + Math.sin(t * 5) * 1.4; }
      if (!coffres.length) regles.forEach(coffre); for (const x of e.X) if (!coffres.some((c) => c.id === x[0])) coffre({ id: x[0], w: WAGONS.findIndex((w) => x[1] < w.x1), x: x[1], z: x[2], type: 'rare' });
      for (const r of coffres) { const s = e.C[r.id]; if (!s) { r.g.visible = false; continue; } r.g.visible = !(r.c.type === 'rare' && s[0] === 2); const k = s[0] === 1 ? 1 : 0; r.o += (k - r.o) * Math.min(1, dt * (r.c.type === 'forte' ? 1.6 : 6)); const secoue = !k && s[2] ? Math.sin(t * 40) * 0.012 : 0; if (r.c.type === 'forte') { r.p.rotation.y = -r.o * 1.9; r.v.rotation.z = -s[1] * 14 - r.o * 3; r.g.position.y = SOL + 1.15 + secoue * 0.5; } else if (r.c.type === 'coffre') { r.p.rotation.y = -r.o * 2; r.g.rotation.z = secoue; } else { r.p.rotation.x = -r.o * 1.95 - (s[2] ? Math.abs(secoue) * 4 : 0); r.g.rotation.z = secoue; } }
      volet.position.x = CHARGE.x - W[4].w.x0 - e.ch * 1.45; volet.position.z = 1.6 + Math.min(1, e.ch * 8) * 0.16; chariot.position.set(CHARGE.x - 45 * (1 - e.ch) ** 1.4 - (e.ev ? 0 : 0), 0.03 * Math.abs(Math.sin(t * 13)) - 0.2, 3.5); chariot.visible = e.ch > 0.02; chaud.emissiveIntensity = 3 + Math.sin(t * 13) * 0.25 + Math.sin(t * 31) * 0.15;
    },
    vider() { for (const r of coffres) { r.g.removeFromParent(); r.g.traverse((o) => o.geometry?.dispose()); } coffres.length = 0; for (const o of W) { o.recul = o.vit = 0; } },
    detruire() { racine.traverse((o) => o.geometry?.dispose()); jeter.forEach((m) => m.dispose()); racine.removeFromParent(); },
  };
}
