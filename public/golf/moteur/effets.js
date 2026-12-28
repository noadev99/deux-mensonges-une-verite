// ⛳ Particules (herbe, sable, eau, confettis) et traînée de la balle.
import * as THREE from '../vendor/three.js';
const MAX = 700;
export function creerEffets(scene) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), tai = new Float32Array(MAX), P = [];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('taille', new THREE.BufferAttribute(tai, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: 'attribute float taille; varying vec3 c; void main(){ c = color; vec4 m = modelViewMatrix*vec4(position,1.); gl_PointSize = taille*600./max(.5,-m.z); gl_Position = projectionMatrix*m; }',
    fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor = vec4(c, smoothstep(.5,.35,d)); }',
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const c = new THREE.Color();
  function jet(p, { n = 20, couleurs = ['#ffffff'], v = 3, haut = 3, taille = 0.05, vie = 0.8, g = 9.8, dir = null }) {
    for (let i = 0; i < n && P.length < MAX; i++) {
      const a = Math.random() * 6.283, s = Math.random() * v; c.set(couleurs[i % couleurs.length]);
      P.push({ x: p.x, y: p.y + 0.03, z: p.z, vx: Math.cos(a) * s + (dir ? dir.x : 0), vy: haut * (0.4 + Math.random() * 0.8), vz: Math.sin(a) * s + (dir ? dir.z : 0), t: vie * (0.6 + Math.random() * 0.6), t0: vie, s: taille * (0.6 + Math.random() * 0.8), g, r: c.r, v: c.g, b: c.b });
    }
  }
  const SOLS = {
    green: { n: 5, couleurs: ['#7ed957', '#4fae3c'], v: 0.8, haut: 0.9, taille: 0.025, vie: 0.4 }, fairway: { n: 16, couleurs: ['#5fae38', '#8fd05a', '#7a5a34'], v: 2, haut: 2.6, taille: 0.045 },
    depart: { n: 14, couleurs: ['#5fae38', '#8fd05a'], v: 1.6, haut: 2, taille: 0.035 }, rough: { n: 24, couleurs: ['#3e7d25', '#6fae3c', '#7a5a34'], v: 2, haut: 3, taille: 0.05 },
    bois: { n: 20, couleurs: ['#3e7d25', '#7a5a34'], v: 2, haut: 2.6, taille: 0.05 }, bunker: { n: 70, couleurs: ['#f0dca8', '#e2c98c', '#fff0c8'], v: 2.6, haut: 4.6, taille: 0.05, vie: 1 },
  };
  // traînée : un ruban qui s'affine
  const N = 90;
  function trainee(couleur) {
    const gp = new Float32Array(N * 6), ga = new Float32Array(N * 2), id = [];
    for (let i = 0; i < N; i++) { ga[i * 2] = ga[i * 2 + 1] = 1 - i / (N - 1); if (i < N - 1) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(gp, 3)); g.setAttribute('a', new THREE.BufferAttribute(ga, 1)); g.setIndex(id);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(couleur) } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float v; void main(){ gl_FragColor = vec4(mix(c, vec3(1.), .55), v*v*.8); }' }));
    m.frustumCulled = false; m.visible = false; scene.add(m);
    let L = []; const d = new THREE.Vector3(), o = new THREE.Vector3(), k = new THREE.Vector3();
    return {
      vider() { L = []; m.visible = false; },
      ajouter(p) { const q = L[0]; if (q && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.12) return; L.unshift({ x: p.x, y: p.y, z: p.z }); if (L.length > N) L.pop(); },
      maj(cam) {
        m.visible = L.length > 2; if (!m.visible) return;
        for (let i = 0; i < N; i++) {
          const p = L[Math.min(i, L.length - 1)], q = L[Math.min(i + 1, L.length - 1)], r = L[Math.max(0, Math.min(i, L.length - 1) - 1)];
          d.set(r.x - q.x, r.y - q.y, r.z - q.z); k.set(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); const w = Math.min(0.5, 0.0021 * k.length() + 0.01) * (1 - i / N);
          o.crossVectors(d, k).normalize().multiplyScalar(w); gp.set([p.x + o.x, p.y + o.y, p.z + o.z, p.x - o.x, p.y - o.y, p.z - o.z], i * 6);
        }
        g.attributes.position.needsUpdate = true;
      },
      retirer() { scene.remove(m); g.dispose(); m.material.dispose(); },
    };
  }
  // couleurs des éclats selon le monde (sable noir, neige, chocolat, lave…)
  const ORIGINE = Object.fromEntries(Object.entries(SOLS).map(([k, s]) => [k, s.couleurs])), GERBE = ['#ffffff', '#bfeaff', '#7fd0ee'], FEUILLES = ['#5d9a35', '#86bf4a', '#3c7426']; let gerbe = GERBE, feuilles = FEUILLES;
  SOLS.glace = { n: 26, couleurs: ['#ffffff', '#cfeeff', '#9fd8f4'], v: 2.4, haut: 2.4, taille: 0.035 };
  function monde(W) {
    const S = W.sol; for (const k in ORIGINE) SOLS[k].couleurs = !S ? ORIGINE[k] : k === 'bunker' ? [...S.sable] : k === 'green' ? [...S.green] : k === 'rough' || k === 'bois' ? [...S.rough] : [...S.fairway, S.coupe];
    gerbe = W.gerbe || GERBE; feuilles = W.essences?.rond.forme === 'cerisier' ? ['#ff9fc4', '#ffd6e6', '#e87aa4'] : W.essences?.rond.forme === 'sucette' ? ['#ff8fc8', '#ffffff', '#d8a0ff'] : S?.neon ? ['#ff3fc0', '#35e8ff'] : W.gel ? ['#ffffff', '#dcecff', '#4a7a60'] : FEUILLES;
  }
  return {
    trainee, monde,
    impact(sol, p, force = 10) { const s = SOLS[sol]; if (s) jet(p, { ...s, n: Math.round(s.n * Math.min(1.5, force / 10 + 0.3)) }); },
    eau(p) { jet(p, { n: 110, couleurs: gerbe, v: 2.4, haut: 7.5, taille: 0.075, vie: 1.3 }); },
    feuilles(p) { jet(p, { n: 26, couleurs: feuilles, v: 2, haut: 1, taille: 0.09, vie: 1.8, g: 2.2 }); },
    fete(p) { jet(p, { n: 170, couleurs: ['#ff6fa3', '#ffc23d', '#2fd3a7', '#6d8bff', '#ffffff'], v: 3, haut: 8, taille: 0.075, vie: 2.4, g: 4.5 }); },
    maj(dt) {
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t -= dt; if (p.t <= 0) { P.splice(i, 1); continue; } p.vy -= p.g * dt; const f = Math.exp(-1.2 * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      P.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.r; col[i * 3 + 1] = p.v; col[i * 3 + 2] = p.b; tai[i] = p.s * Math.min(1, (p.t / p.t0) * 2); });
      geo.setDrawRange(0, P.length); for (const k of ['position', 'color', 'taille']) geo.attributes[k].needsUpdate = true;
    },
  };
}
