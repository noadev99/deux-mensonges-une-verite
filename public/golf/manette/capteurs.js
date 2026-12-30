// ⛳ Capteurs du téléphone : autorisation, différences entre iPhone et Android, solution de secours.
import { creerAttitude, creerAxes } from './swing.js';
const RAD = Math.PI / 180;

export function creerCapteurs(surMesure) {
  const attitude = creerAttitude(), axes = creerAxes(), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const C = { etat: 'attente', gyro: false, mesures: 0, hz: 0, axes };
  let signe = ios ? -1 : 1, vote = 0, tPrec = 0, euler = null, qE = null, tE = 0, actif = false;
  const demandable = () => typeof window.DeviceMotionEvent?.requestPermission === 'function';

  // instant réel de la mesure : si le téléphone s'est figé un moment, les mesures en attente gardent leur heure
  const instant = (e) => { const n = performance.now(); return e.timeStamp <= n && n - e.timeStamp < 2000 ? e.timeStamp : n; };
  function motion(e) {
    const a = e.accelerationIncludingGravity, r = e.rotationRate; if (!a || a.x == null) return;
    const t = e.timeStamp || performance.now(), dt = tPrec ? Math.min(0.1, Math.max(0.002, (t - tPrec) / 1000)) : 1 / 60; tPrec = t;
    C.mesures++; C.hz = C.hz ? C.hz * 0.95 + 0.05 / dt : 1 / dt; if (C.mesures > 4) C.etat = 'ok';
    let haut = [a.x, a.y, a.z];
    // iPhone et Android donnent la gravité en sens opposé : on vérifie avec l'orientation
    if (euler) {
      const [b, g] = euler, u = [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)], d = (u[0] * a.x + u[1] * a.y + u[2] * a.z) / 9.81;
      if (Math.abs(d) > 0.7) vote = Math.max(-30, Math.min(30, vote + Math.sign(d))); if (Math.abs(vote) > 12) signe = Math.sign(vote);
    }
    haut = haut.map((v) => v * signe);
    if (r && r.alpha != null && (r.alpha || r.beta || r.gamma)) {
      C.gyro = true; axes.apprendre(r, haut, dt); const w = axes.lire(r); surMesure(attitude.maj(w, haut, dt), w, dt, instant(e), haut);
    }
  }
  // secours sans gyroscope : on déduit la rotation de l'orientation
  function orientation(e) {
    if (e.beta == null) return; euler = [e.beta * RAD, e.gamma * RAD];
    if (C.gyro) return;
    const [a, b, g] = [(e.alpha || 0) * RAD / 2, e.beta * RAD / 2, e.gamma * RAD / 2], [cx, sx, cy, sy, cz, sz] = [Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g), Math.cos(a), Math.sin(a)];
    const q0 = [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz];
    const m = Math.SQRT1_2, q = [m * q0[0] - m * q0[3], m * q0[1] + m * q0[2], m * q0[2] - m * q0[1], m * q0[3] + m * q0[0]];   // axe Z vers le haut → axe Y vers le haut
    const t = e.timeStamp || performance.now(), dt = (t - tE) / 1000; tE = t;
    if (qE && dt > 0.002 && dt < 0.2) {
      let d = [qE[3] * q[0] - qE[0] * q[3] - qE[1] * q[2] + qE[2] * q[1], qE[3] * q[1] + qE[0] * q[2] - qE[1] * q[3] - qE[2] * q[0], qE[3] * q[2] - qE[0] * q[1] + qE[1] * q[0] - qE[2] * q[3], qE[3] * q[3] + qE[0] * q[0] + qE[1] * q[1] + qE[2] * q[2]];
      if (d[3] < 0) d = d.map((v) => -v); const s = Math.hypot(d[0], d[1], d[2]), k = s > 1e-6 ? (2 * Math.atan2(s, d[3])) / s / dt : 0;
      C.mesures++; if (C.mesures > 4) C.etat = 'ok'; surMesure(q, [d[0] * k, d[1] * k, d[2] * k], dt, instant(e));
    }
    qE = q;
  }
  C.demarrer = () => { if (actif) return; actif = true; window.addEventListener('devicemotion', motion); window.addEventListener('deviceorientation', orientation); setTimeout(() => { if (C.etat === 'attente' && !demandable()) C.etat = 'absent'; }, 2500); };
  C.arreter = () => { actif = false; window.removeEventListener('devicemotion', motion); window.removeEventListener('deviceorientation', orientation); tPrec = 0; qE = null; attitude.remise(); };
  C.aDemander = () => demandable() && C.etat !== 'ok';
  // à appeler pendant un appui : iPhone l'exige
  C.demander = async () => {
    if (!window.isSecureContext && !window.DeviceMotionEvent) { C.etat = 'absent'; return C.etat; }
    try {
      const l = [window.DeviceMotionEvent, window.DeviceOrientationEvent].filter((x) => typeof x?.requestPermission === 'function').map((x) => x.requestPermission());
      const r = await Promise.all(l); if (r.some((x) => x !== 'granted')) { C.etat = 'refuse'; return C.etat; }
    } catch (e) { C.etat = 'refuse'; return C.etat; }
    C.demarrer(); if (C.etat === 'absent') C.etat = 'attente'; await new Promise((ok) => { let n = 0; const t = setInterval(() => { if (C.etat === 'ok' || ++n > 15) { clearInterval(t); ok(); } }, 100); });
    if (C.etat !== 'ok') C.etat = 'absent';
    return C.etat;
  };
  return C;
}
