// 🏎️ Le kart et son pilote, construits en 3D. L'avant regarde vers +x.
import * as THREE from '../../golf/vendor/three.js';
import { std, pose, nu } from '../moteur/matieres.js';
const BX = (x, y, z) => new THREE.BoxGeometry(x, y, z), CY = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), SP = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b);
// profil vu de côté → volume aux bords arrondis
function profil(pts, large, rond = 0.05) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: large - rond * 2, bevelEnabled: true, bevelThickness: rond, bevelSize: rond, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -(large - rond * 2) / 2); return g; }
const FORMES = {
  classique: { nez: [[0.35, 0.02], [1.18, 0.02], [1.26, 0.1], [1.12, 0.24], [0.5, 0.42], [0.35, 0.42]], largeNez: 0.62, flanc: 0.2, ailes: 0, roues: [0.27, 0.32], voie: 0.68 },
  fusee: { nez: [[0.3, 0.02], [1.45, 0], [1.5, 0.05], [1.2, 0.17], [0.5, 0.4], [0.3, 0.42]], largeNez: 0.5, flanc: 0.17, ailes: 1, roues: [0.26, 0.34], voie: 0.7 },
  puce: { nez: [[0.3, 0.02], [0.92, 0.02], [1.06, 0.14], [1.0, 0.34], [0.6, 0.5], [0.3, 0.48]], largeNez: 0.74, flanc: 0.24, ailes: 0, roues: [0.25, 0.28], voie: 0.62 },
  costaud: { nez: [[0.3, 0], [1.14, 0], [1.22, 0.1], [1.22, 0.4], [0.95, 0.52], [0.3, 0.52]], largeNez: 0.92, flanc: 0.28, ailes: 0, roues: [0.33, 0.37], voie: 0.76 },
};
export function creerKart({ modele = 'classique', couleur = '#ff5d5d', teint, visage }) {
  const F = FORMES[modele] || FORMES.classique, racine = new THREE.Group(), caisse = new THREE.Group(), aJeter = []; racine.add(caisse); racine.scale.setScalar(1.12);
  const peint = new THREE.MeshPhysicalMaterial({ color: couleur, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.8 }), fonce = std({ color: 0x241f33, roughness: 0.55 }), metal = std({ color: 0xd5dbe6, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.4 }), blanc = std({ color: 0xffffff, roughness: 0.4 }), pneu = std({ color: 0x1b1922, roughness: 0.85 }), tenue = std({ color: new THREE.Color(teint || couleur).multiplyScalar(0.75), roughness: 0.7 }), peau = std({ color: teint || couleur, roughness: 0.55 });
  const feuAv = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 1.6 }), feuAr = new THREE.MeshStandardMaterial({ color: 0xaa1420, emissive: 0xff1a2a, emissiveIntensity: 0.4 });
  const lots = new Map(), met = (m, g) => { if (!lots.has(m)) lots.set(m, []); lots.get(m).push(nu(g)); }, finir = (parent) => { for (const [m, l] of lots) { const o = new THREE.Mesh(THREE.mergeGeometries(l), m); o.castShadow = true; o.receiveShadow = true; parent.add(o); } lots.clear(); };
  // ── châssis
  met(fonce, pose(BX(2, 0.1, 1.06), 0, 0.02)); met(peint, pose(profil(F.nez, F.largeNez), 0, 0));
  for (const s of [-1, 1]) {
    met(peint, pose(profil([[-0.55, 0], [0.42, 0], [0.5, 0.1], [0.3, F.flanc + 0.08], [-0.5, F.flanc + 0.14], [-0.6, 0.1]], 0.3), 0, 0, s * 0.52)); met(blanc, pose(BX(0.7, 0.045, 0.015), -0.05, 0.14, s * 0.682));
    met(metal, pose(CY(0.035, 0.035, 0.9, 8), 0, -0.02, s * 0.7, 0, 0, Math.PI / 2)); met(feuAv, pose(SP(0.075, 12, 8), F.nez[1][0] - 0.2, 0.25, s * F.largeNez * 0.36)); met(feuAr, pose(BX(0.05, 0.09, 0.22), -1.04, 0.3, s * 0.36));
    met(metal, pose(CY(0.075, 0.06, 0.5, 12), -1.05, 0.13, s * 0.24, 0, 0, Math.PI / 2 - 0.25)); met(fonce, pose(CY(0.055, 0.055, 0.02, 12), -1.29, 0.19, s * 0.24, 0, 0, Math.PI / 2 - 0.25));
    met(metal, pose(CY(0.022, 0.022, 0.45, 6), 0.72, 0.1, s * 0.42, Math.PI / 2)); met(metal, pose(CY(0.026, 0.026, 0.45, 6), -0.68, 0.1, s * 0.42, Math.PI / 2));
  }
  met(metal, pose(new THREE.CapsuleGeometry(0.045, 0.7, 4, 10), F.nez[1][0] + 0.03, 0.06, 0, Math.PI / 2)); met(metal, pose(new THREE.CapsuleGeometry(0.045, 0.85, 4, 10), -1.14, 0.02, 0, Math.PI / 2));
  met(blanc, pose(CY(0.17, 0.17, 0.02, 20), 0.78, F.nez[3][1] + (modele === 'costaud' ? 0.1 : 0.1), 0, 0, 0, modele === 'costaud' ? 0 : -0.3)); // rond de course
  met(fonce, pose(BX(0.42, 0.34, 0.6), -0.78, 0.26)); met(metal, pose(BX(0.3, 0.08, 0.5), -0.78, 0.47)); for (let i = 0; i < 4; i++) met(metal, pose(BX(0.03, 0.2, 0.62), -0.92 + i * 0.09, 0.26)); // moteur
  met(fonce, pose(profil([[-0.55, 0.05], [0.05, 0.05], [0.05, 0.16], [-0.36, 0.2], [-0.5, 0.78], [-0.62, 0.78]], 0.56), 0, 0)); // siège
  if (F.ailes) { met(peint, pose(BX(0.34, 0.05, 1.5), -1.12, 0.86, 0, 0, 0, 0.18)); for (const s of [-1, 1]) { met(fonce, pose(BX(0.1, 0.5, 0.05), -1.06, 0.6, s * 0.42)); met(blanc, pose(BX(0.42, 0.24, 0.04), -1.12, 0.86, s * 0.75)); met(peint, pose(BX(0.24, 0.04, 0.42), 1.25, 0.06, s * 0.42)); } }
  else if (modele === 'costaud') { met(metal, pose(new THREE.TorusGeometry(0.42, 0.045, 8, 18, Math.PI), -0.62, 0.62, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) met(metal, pose(CY(0.07, 0.07, 0.7, 10), -0.95, 0.68, s * 0.34)); }
  else if (modele === 'puce') { met(blanc, pose(SP(0.12), 0.93, 0.44, 0.2)); met(blanc, pose(SP(0.12), 0.93, 0.44, -0.2)); met(fonce, pose(SP(0.06), 1.03, 0.46, 0.2)); met(fonce, pose(SP(0.06), 1.03, 0.46, -0.2)); }
  else met(peint, pose(BX(0.22, 0.05, 0.95), -1.06, 0.62, 0, 0, 0, 0.12)), met(fonce, pose(BX(0.08, 0.26, 0.05), -1.02, 0.5, 0.3)), met(fonce, pose(BX(0.08, 0.26, 0.05), -1.02, 0.5, -0.3));
  finir(caisse);
  // ── pilote
  const pilote = new THREE.Group(); caisse.add(pilote); met(tenue, pose(new THREE.CapsuleGeometry(0.2, 0.28, 6, 14), -0.22, 0.5)); met(fonce, pose(new THREE.CapsuleGeometry(0.085, 0.42, 4, 10), 0.14, 0.24, 0.14, 0, 0, Math.PI / 2 - 0.1)); met(fonce, pose(new THREE.CapsuleGeometry(0.085, 0.42, 4, 10), 0.14, 0.24, -0.14, 0, 0, Math.PI / 2 - 0.1)); finir(pilote);
  const tete = new THREE.Group(); tete.position.set(-0.2, 0.98, 0); pilote.add(tete); met(peau, SP(0.255, 26, 20)); met(peint, pose(new THREE.SphereGeometry(0.295, 30, 18, 0, 6.29, 0, 1.62), 0, 0, 0, 0, 0, 0.8)); met(fonce, pose(new THREE.TorusGeometry(0.29, 0.02, 6, 30), 0, 0, 0, Math.PI / 2, 0, 0.8)); met(blanc, pose(new THREE.TorusGeometry(0.29, 0.024, 6, 28, 2.1), 0, 0, 0, 0, 0, 1.3)); finir(tete);
  if (visage) { const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; aJeter.push(t); const m = new THREE.Mesh(new THREE.SphereGeometry(0.262, 26, 20, Math.PI * 0.5, Math.PI, 0.35, 2.2), std({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); tete.add(m); const p = () => { try { const k = c.getContext('2d'); k.clearRect(0, 0, 256, 256); k.drawImage(visage, 30, 26, 196, 196); t.needsUpdate = true; } catch (e) { /* image pas prête */ } }; if (visage.complete && visage.naturalWidth) p(); else visage.addEventListener('load', p); }
  const direction = new THREE.Group(); direction.position.set(0.24, 0.56, 0); direction.rotation.z = 0.5; caisse.add(direction); const volant = new THREE.Group(); direction.add(volant); met(fonce, pose(new THREE.TorusGeometry(0.16, 0.026, 8, 22), 0, 0, 0, 0, Math.PI / 2)); met(metal, pose(BX(0.02, 0.05, 0.3), 0, 0)); met(blanc, pose(SP(0.055, 10, 8), 0, 0.03, 0.16)); met(blanc, pose(SP(0.055, 10, 8), 0, 0.03, -0.16)); finir(volant);
  const bras = [-1, 1].map((s) => { const o = new THREE.Mesh(CY(0.05, 0.062, 1, 10), tenue); o.castShadow = true; caisse.add(o); return { o, s }; });
  // ── roues : pneu bombé, jante à rayons
  const roues = [], [rAv, rAr] = F.roues;
  for (const [x, z, r, l, av] of [[0.72, F.voie, rAv, 0.24, 1], [0.72, -F.voie, rAv, 0.24, 1], [-0.68, F.voie + 0.04, rAr, 0.34, 0], [-0.68, -F.voie - 0.04, rAr, 0.34, 0]]) {
    const pivot = new THREE.Group(), roule = new THREE.Group(); pivot.position.set(x, 0, z); pivot.add(roule); racine.add(pivot);
    const b = 0.055, prof = [[r * 0.6, -l / 2], [r - b, -l / 2], [r, -l / 2 + b], [r, l / 2 - b], [r - b, l / 2], [r * 0.6, l / 2]].map(([a, c]) => new THREE.Vector2(a, c)); met(pneu, pose(new THREE.LatheGeometry(prof, 22), 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283, d = BX(0.03, 0.035, l * 0.86); d.translate(0, r, 0); d.rotateZ(a); met(pneu, d); }
    met(metal, pose(CY(r * 0.6, r * 0.6, l * 0.7, 18), 0, 0, 0, Math.PI / 2)); for (let i = 0; i < 5; i++) { const d = BX(r * 0.2, r * 1.05, l * 0.82); d.rotateZ((i / 5) * Math.PI); met(peint, d); } met(blanc, pose(CY(r * 0.18, r * 0.18, l * 0.9, 12), 0, 0, 0, Math.PI / 2)); finir(roule);
    roues.push({ pivot, roule, r, av, x, z, y: 0, vy: 0 });
  }
  // ── flammes du turbo
  const mf = new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), mf2 = mf.clone(); mf2.color.set(0x6fd0ff); const flammes = [-1, 1].map((s) => { const f = new THREE.Group(), a = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1, 10, 1, true), mf), b = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 10, 1, true), mf2); for (const [o, h] of [[a, 1], [b, 0.6]]) { o.rotation.z = Math.PI / 2; o.position.x = -h / 2; f.add(o); } f.position.set(-1.3, 0.2, s * 0.24); f.visible = false; caisse.add(f); return f; });
  // ombre douce sous le kart quand les vraies ombres sont coupées
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float d = length((u-.5)*2.); gl_FragColor = vec4(.04,.02,.09, smoothstep(1.,.25,d)*.5); }' })); ombre.rotation.x = -Math.PI / 2; racine.add(ombre);

  const E = { roulis: 0, vR: 0, tangage: 0, vT: 0, y: 0, vY: 0, glisse: 0, braque: 0, prevV: 0, flamme: 0 }, up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const ressort = (x, v, cible, k, c, dt) => { const n = v + ((cible - x) * k - v * c) * dt; return [x + n * dt, n]; };
  let t = 0;
  return {
    groupe: racine, caisse, E,
    secouer(f) { E.vY -= f * 0.16; E.vT += (Math.random() - 0.5) * f * 0.1; }, saut() { E.vY += 1.2; },
    // k : kart de la course · pos/cap : position lissée entre deux pas de physique
    maj(k, x, y, z, cap, haut, dt, reel) {
      t += dt; dt = Math.min(dt, 0.04); racine.position.set(x, y - haut, z); up.set(k.n.x, k.n.y, k.n.z).normalize(); q1.setFromUnitVectors(Y, up);
      E.glisse += ((k.drift ? k.drift.sens * 0.36 : 0) + Math.max(-0.12, Math.min(0.12, -k.vL * 0.02)) - E.glisse) * Math.min(1, dt * 8); const tours = k.tete > 0 ? (k.spin || 0) * Math.PI * 4 : 0; q2.setFromAxisAngle(Y, -cap - E.glisse - tours); racine.quaternion.copy(q1).multiply(q2);
      const acc = dt > 0 ? (k.v - E.prevV) / dt : 0; E.prevV = k.v; const lat = (k.tourne || 0) * k.v;
      [E.roulis, E.vR] = ressort(E.roulis, E.vR, Math.max(-0.2, Math.min(0.2, lat * 0.0052)), 90, 11, dt); [E.tangage, E.vT] = ressort(E.tangage, E.vT, Math.max(-0.09, Math.min(0.12, acc * 0.0035)) + (k.sol ? 0 : 0.08), 80, 10, dt);
      [E.y, E.vY] = ressort(E.y, E.vY, k.sol ? 0 : 0.07, 260, 15, dt); E.y = Math.max(-0.13, Math.min(0.16, E.y));
      const r0 = 0.32, vib = k.v > 1 ? Math.sin(t * 60) * 0.004 : Math.sin(t * 42) * 0.007; caisse.position.y = r0 + E.y + vib; caisse.rotation.x = E.roulis; caisse.rotation.z = E.tangage;
      E.braque += (k.volant * 0.5 - (k.drift ? k.drift.sens * 0.5 : 0) - E.braque) * Math.min(1, dt * 12);
      for (const w of roues) { w.roule.rotation.z = -k.distRoue / w.r; if (w.av) w.pivot.rotation.y = -E.braque; const c = k.sol ? Math.sin(k.distRoue * 1.7 + w.x * 3 + w.z) * (k.solNom === 'asphalte' ? 0.006 : 0.03) : -0.1; w.y += (c - w.y) * Math.min(1, dt * 18); w.pivot.position.y = w.r + w.y; }
      volant.rotation.x = k.volant * 1.5; tete.rotation.y = -k.volant * 0.35 + (k.drift ? -k.drift.sens * 0.2 : 0); tete.rotation.x = E.roulis * 0.7; pilote.rotation.x = E.roulis * 0.9;
      if (k.fini) { tete.rotation.z = Math.sin(t * 7) * 0.12; }
      caisse.updateMatrixWorld(); for (const { o, s } of bras) { a.set(-0.18, 0.66, s * 0.2); if (k.fini) b.set(0.05, 1.25 + Math.sin(t * 9 + s) * 0.08, s * 0.42); else { const an = k.volant * 1.5; b.set(0.24 - Math.cos(an) * 0 + Math.sin(an) * s * -0.06, 0.58 - Math.sin(an) * 0.15 * s, s * Math.cos(an) * 0.16); } o.position.copy(a).add(b).multiplyScalar(0.5); b.sub(a); const l = b.length(); o.scale.y = l; o.quaternion.setFromUnitVectors(Y, b.divideScalar(l)); }
      feuAr.emissiveIntensity = k.frein ? 3 : 0.35; E.flamme += ((k.turbo > 0 ? 1 : 0) - E.flamme) * Math.min(1, dt * 14); flammes.forEach((f, i) => { f.visible = E.flamme > 0.05; const s = E.flamme * (0.75 + Math.sin(t * 71 + i * 2) * 0.2 + Math.random() * 0.2); f.scale.set(s * 1.15, 0.7 + s * 0.45, 0.7 + s * 0.45); });
      racine.visible = !(k.protege > 0 && k.tete <= 0 && k.depose <= 0 && Math.floor(t * 14) % 3 === 0); ombre.visible = !reel; ombre.position.y = 0.05; if (!k.sol) ombre.visible = false;
    },
    detruire() { racine.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); }); aJeter.forEach((x) => x.dispose()); },
  };
}
