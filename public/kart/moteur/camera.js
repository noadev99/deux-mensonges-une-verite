// 🏎️ La caméra : derrière le kart, un peu en hauteur, avec du retard, du poids et de la vitesse.
import * as THREE from '../../golf/vendor/three.js';
import { VMAX } from '../physique/monde.js';
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)), lisse = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function creerCamera(serre = 1) {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.15, 2400), S = { cap: null, y: 0, recul: 5.2, fov: 62, roulis: 0, secousse: 0, t: 0, regard: new THREE.Vector3(), arriere: 0 };
  return {
    camera: cam, S,
    choc(f) { S.secousse = Math.min(1.3, S.secousse + f); }, remise() { S.cap = null; },
    maj(dt, k, x, y, z, cap, tempsCourse) {
      S.t += dt; if (S.cap == null || k.pose && k.depose > 0.68) { S.cap = cap; S.y = y; } const v = Math.max(0, k.v) / VMAX, tb = k.turbo > 0 ? 1 : 0;
      // elle suit l'orientation avec un léger retard, et regarde un peu plus dans le virage en dérapage
      const vise = cap + (k.drift ? k.drift.sens * 0.13 : 0); S.cap += angle(vise - S.cap) * (1 - Math.exp(-dt * (k.drift ? 4.2 : 6.5)));
      S.y += (y - S.y) * (1 - Math.exp(-dt * (k.sol ? 13 : 6)));
      S.recul += ((4.5 + v * 0.9 + tb * 1.1 - (k.frein ? 0.6 : 0)) * serre - S.recul) * (1 - Math.exp(-dt * 3.2)); S.fov += (58 + v * 13 + tb * 13 - S.fov) * (1 - Math.exp(-dt * 4.5));
      S.roulis += ((k.tourne || 0) * v * 0.045 - S.roulis) * (1 - Math.exp(-dt * 5)); S.secousse = Math.max(0, S.secousse - dt * 2.6);
      // présentation avant le départ, puis tour d'honneur à l'arrivée
      let cote = 0, haut = 2.05, recul = S.recul; if (tempsCourse < -1.6) { const e = lisse((tempsCourse + 4) / 2.4); cote = (1 - e) * 2.5; recul += (1 - e) * 1.6; haut += (1 - e) * 0.5; } if (k.fini) { S.arriere = Math.min(1, S.arriere + dt * 0.45); cote = lisse(S.arriere) * 2.75; haut = 1.7; } else S.arriere = 0;
      const a = S.cap + cote, c = Math.cos(a), s = Math.sin(a), sec = S.secousse * S.secousse * 0.32, tr = tb * 0.012 + Math.max(0, v - 0.8) * 0.01;
      cam.position.set(x - c * recul + Math.sin(S.t * 61) * sec + Math.sin(S.t * 47) * tr, S.y + haut + Math.sin(S.t * 53) * sec + Math.cos(S.t * 59) * tr, z - s * recul + Math.cos(S.t * 67) * sec);
      const av = cote ? 0.4 : 3.6; S.regard.set(x + c * av, S.y + (cote ? 0.35 : 0.72) + (k.pente || 0), z + s * av); cam.up.set(0, 1, 0); cam.lookAt(S.regard); cam.rotateZ(-S.roulis); cam.fov = S.fov;
    },
  };
}
