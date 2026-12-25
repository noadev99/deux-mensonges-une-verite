// ⛳ Caméra : survol du trou, vue derrière le joueur, poursuite de la balle, green.
import * as THREE from '../vendor/three.js';
import { doux, melange } from '../parcours/terrain.js';

export function creerCamera(camera, terrain) {
  const pos = new THREE.Vector3(), vise = new THREE.Vector3(), pV = new THREE.Vector3(), vV = new THREE.Vector3(), cp = new THREE.Vector3();
  let mode = 'adresse', t = 0, coupe = true, cap = new THREE.Vector3(0, 0, -1), secousse = 0;
  const sol = (p, m) => { p.y = Math.max(p.y, terrain.hauteur(p.x, p.z) + m); };
  return {
    get mode() { return mode; },
    aller(m, net = false) { if (m !== mode) { mode = m; t = 0; } if (net) coupe = true; },
    secouer(f) { secousse = Math.max(secousse, f); },
    // o : { balle, dir (radians), dist, vitesse, practice }
    maj(dt, o) {
      t += dt; let raide = 5;
      const f = { x: Math.sin(o.dir), z: -Math.cos(o.dir) }, d = { x: Math.cos(o.dir), z: Math.sin(o.dir) }, b = o.balle, T = terrain.trou;
      if (mode === 'practice') {
        const n = o.nb || 1, x = [-1.2, 0, -1.4, 0.2][n - 1], r = 6.3 + n * 1.1; pV.set(x + 0.5, terrain.hauteur(0, 0) + 2.1 + n * 0.2, r); vV.set(x + 0.5, terrain.hauteur(0, -14) + 0.7, -14);
      } else if (mode === 'survol') {
        const k = doux(0, 1, Math.min(1, t / o.duree)), R = [...terrain.T.route].reverse(), q = k * (R.length - 1), i = Math.min(R.length - 2, Math.floor(q)), u = q - i;
        const x = melange(R[i][0], R[i + 1][0], u), z = melange(R[i][1], R[i + 1][1], u), a = o.dir + 0.9 * (1 - k);
        pV.set(x + Math.sin(a) * -22 * (1 - k * 0.5), 0, z + Math.cos(a) * 22 * (1 - k * 0.5)); pV.y = Math.max(terrain.hauteur(pV.x, pV.z) + 8, terrain.hauteur(x, z) + 15 - 7 * k);
        vV.set(melange(T.x, b.x + f.x * 30, k), 0, melange(T.z, b.z + f.z * 30, k)); vV.y = terrain.hauteur(vV.x, vV.z) + 1; raide = 2.4;
      } else if (mode === 'adresse') {
        const putt = o.putt, r = putt ? 4 : 6, h = putt ? 1.8 : 2.1, c = (putt ? 0.6 : 0.7) * (o.gaucher ? -1 : 1);
        pV.set(b.x - f.x * r + d.x * c, b.y + h, b.z - f.z * r + d.z * c); sol(pV, 1.1);
        const l = putt ? Math.min(o.dist * 0.4, 5) : 14; vV.set(b.x + f.x * l, 0, b.z + f.z * l);
        vV.y = putt ? terrain.hauteur(vV.x, vV.z) + 0.1 : b.y + 0.2 + (terrain.hauteur(vV.x, vV.z) - b.y) * 0.3; raide = 3.6;
      } else if (mode === 'vol') {
        const v = o.vitesse, h = Math.hypot(v.x, v.z), pres = Math.hypot(b.x - T.x, b.z - T.z);
        if (h > 1) cap.lerp(cp.set(v.x / h, 0, v.z / h), Math.min(1, dt * 2)).normalize();
        if (t < 0.55 && !o.putt) { pV.copy(pos); vV.set(b.x, b.y, b.z); raide = 14; }              // on reste sur le joueur le temps du contact
        else if (pres < 22 && b.y - T.y < 7) {                                                      // près du trou : on cadre la balle et le drapeau
          const x = b.x - T.x, z = b.z - T.z, l = Math.hypot(x, z) || 1, r = 3.2 + pres * 0.16, dx = l > 0.6 ? x / l : -cap.x, dz = l > 0.6 ? z / l : -cap.z;
          pV.set(b.x + dx * r, b.y + 1.5 + pres * 0.07, b.z + dz * r); vV.set(melange(b.x, T.x, 0.35), melange(b.y, T.y + 0.2, 0.35), melange(b.z, T.z, 0.35)); raide = 2.2; sol(pV, 0.8);
        } else {
          const r = 6.5 + Math.min(9, h * 0.16); pV.set(b.x - cap.x * r, b.y + 2 + Math.min(4, h * 0.07), b.z - cap.z * r); sol(pV, 1.4); vV.set(b.x + cap.x * 3, b.y, b.z + cap.z * 3); raide = 3.4;
        }
      } else if (mode === 'trou') {
        const a = t * 0.35 + o.dir; pV.set(T.x - Math.sin(a) * 4.2, T.y + 1.9, T.z + Math.cos(a) * 4.2); sol(pV, 0.8); vV.set(T.x, T.y + 0.5, T.z); raide = 2.5;
      }
      const k = coupe ? 1 : 1 - Math.exp(-raide * dt); pos.lerp(pV, k); vise.lerp(vV, coupe ? 1 : 1 - Math.exp(-(raide + 3) * dt)); coupe = false;
      sol(pos, 0.7);
      camera.position.copy(pos);
      if (secousse > 0.001) { camera.position.x += (Math.random() - 0.5) * secousse; camera.position.y += (Math.random() - 0.5) * secousse; secousse *= Math.exp(-9 * dt); }
      camera.lookAt(vise);
      return t;
    },
  };
}
