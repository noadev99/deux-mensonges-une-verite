// 🧭 Le cadran du téléphone : un plan sombre du manoir. Le même dessin pour tout le monde ; seul ce qui s'y allume change, et rien ne se lit de loin.
import '../plan.js';
const M = globalThis.MANOIR_PLAN, PI = Math.PI, GRIS = '150,163,196', AMBRE = '255,176,96', FROID = '150,196,255';
export function creerCadran(toile, { initiale }) {
  const c = toile.getContext('2d'); let D = null, fond = null, L = 0, H = 0, K = 1, mort = false, t0 = performance.now(), lis = null; const X = (x) => L / 2 + x * K, Z = (z) => H / 2 + (z + 0.6) * K;
  function taille() { const r = toile.getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1); if (!r.width) return; const l = Math.round(r.width * d), h = Math.round(r.height * d); if (l === L && h === H) return; L = toile.width = l; H = toile.height = h; K = Math.min(L / 31.5, H / 19.6); fond = null; }
  function dessinerFond() {
    fond = document.createElement('canvas'); fond.width = L; fond.height = H; const f = fond.getContext('2d'); f.lineCap = 'round';
    for (const p of M.PIECES) { f.fillStyle = `rgba(${GRIS},${p.y > 0 ? 0.045 : p.y < 0 ? 0.02 : 0.03})`; f.fillRect(X(p.x0), Z(p.z0), (p.x1 - p.x0) * K, (p.z1 - p.z0) * K); }
    f.strokeStyle = `rgba(${GRIS},.3)`; f.lineWidth = Math.max(1, K * 0.13); f.beginPath(); for (const m of M.MURS) { if (m.ax === 'x') { const z = (m.z0 + m.z1) / 2; f.moveTo(X(m.x0), Z(z)); f.lineTo(X(m.x1), Z(z)); } else { const x = (m.x0 + m.x1) / 2; f.moveTo(X(x), Z(m.z0)); f.lineTo(X(x), Z(m.z1)); } } f.stroke();
    f.lineWidth = Math.max(1, K * 0.06); f.strokeStyle = `rgba(${GRIS},.13)`; for (const m of M.MEUBLES) f.strokeRect(X(m.x - m.l / 2), Z(m.z - m.p / 2), m.l * K, m.p * K);
    for (const e of M.ESCALIERS) { f.beginPath(); for (let i = 0; i <= e.n; i++) { const k = i / e.n; if (e.axe === 'z') { const z = e.z0 + (e.z1 - e.z0) * k; f.moveTo(X(e.x0), Z(z)); f.lineTo(X(e.x1), Z(z)); } else { const x = e.x0 + (e.x1 - e.x0) * k; f.moveTo(X(x), Z(e.z0)); f.lineTo(X(x), Z(e.z1)); } } f.stroke(); }
  }
  const rond = (x, z, r, s) => { c.beginPath(); c.arc(X(x), Z(z), r * K, 0, PI * 2); c.fillStyle = s; c.fill(); }, anneau = (x, z, r, s, e = 0.12, a = 0, b = PI * 2) => { c.beginPath(); c.arc(X(x), Z(z), r * K, a, b); c.strokeStyle = s; c.lineWidth = e * K; c.stroke(); };
  function image() {
    if (mort) return; requestAnimationFrame(image); if (document.hidden) return; taille(); if (!L) return; if (!fond) dessinerFond(); const t = (performance.now() - t0) / 1000; c.clearRect(0, 0, L, H); c.drawImage(fond, 0, 0); if (!D) return;
    lis = lis && Math.hypot(lis.x - D.x, lis.z - D.z) < 3 ? { x: lis.x + (D.x - lis.x) * 0.3, z: lis.z + (D.z - lis.z) * 0.3 } : { x: D.x, z: D.z };
    // bougies connues
    for (const q of D.C) { if (!q) continue; if (q[2] === 2) { const v = 0.85 + 0.15 * Math.sin(t * 7 + q[0]); rond(q[0], q[1], 1.1, `rgba(${AMBRE},${0.13 * v})`); rond(q[0], q[1], 0.3, `rgba(${AMBRE},${0.85 * v})`); } else anneau(q[0], q[1], 0.3, `rgba(${GRIS},.65)`); if (q[2] === 1) anneau(q[0], q[1], 0.55, `rgba(${AMBRE},.7)`, 0.13, -PI / 2, -PI / 2 + PI * 2 * q[3]); }
    // les autres : tous pour le fantôme ; seulement ceux qui appellent ou sont figés pour un explorateur
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${Math.round(K * 0.62)}px system-ui`;
    D.J.forEach((j, i) => { if (j[3] & 8) return; const g = j[3] & 2; if (j[3] & 1) { c.beginPath(); c.moveTo(X(j[0]), Z(j[1])); c.arc(X(j[0]), Z(j[1]), 3 * K, j[2] - 0.34, j[2] + 0.34); c.fillStyle = `rgba(${GRIS},.1)`; c.fill(); } rond(j[0], j[1], 0.44, g ? `rgba(${FROID},.5)` : `rgba(${GRIS},.42)`); if (g) anneau(j[0], j[1], 0.66 + 0.06 * Math.sin(t * 4), `rgba(${FROID},.55)`, 0.09); if (D.r) { c.fillStyle = 'rgba(8,10,18,.95)'; c.fillText(j[3] & 4 ? '·' : initiale(i), X(j[0]), Z(j[1]) + K * 0.04); } });
    // moi : même marque pour tous
    if (!D.cache && !(D.abs > 0)) { const a = D.l, R = D.r ? 1.6 : D.on ? 3.4 : 1.2; c.beginPath(); c.moveTo(X(lis.x), Z(lis.z)); c.arc(X(lis.x), Z(lis.z), R * K, a - 0.36, a + 0.36); c.fillStyle = `rgba(${GRIS},.2)`; c.fill(); rond(lis.x, lis.z, 0.42, D.g ? `rgba(${FROID},.9)` : 'rgba(226,232,246,.92)'); anneau(lis.x, lis.z, 0.75 + 0.1 * Math.sin(t * 2.4), `rgba(${GRIS},.4)`, 0.06); }
    // poussière : le plan n'est jamais immobile, pour personne
    for (let i = 0; i < 14; i++) { const x = Math.sin(i * 7.3 + t * 0.05 * (1 + (i % 3))) * 14.5, z = Math.cos(i * 4.1 + t * 0.07) * 8.6 - 0.6; rond(x, z, 0.07, `rgba(${GRIS},${0.12 + 0.1 * Math.sin(t + i)})`); }
  }
  requestAnimationFrame(image);
  return { maj: (d) => { D = d; }, centre: () => { const r = toile.getBoundingClientRect(), d = L / (r.width || 1); return D ? { x: r.left + X(D.x) / d, y: r.top + Z(D.z) / d } : { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, arreter: () => { mort = true; } };
}
