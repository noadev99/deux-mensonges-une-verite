// 💪 Le bras du joueur. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
// On tient le téléphone comme une boule, bras le long du corps. Le bras recule, revient vers l'avant, et la boule part toute seule quand le geste est le plus rapide :
// le téléphone ne quitte jamais la main. L'étalonnage apprend, pour chaque joueur, quel mouvement est « vers l'avant » et à quelle vitesse il lance d'habitude.
const RAD = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], conj = (q) => [-q[0], -q[1], -q[2], q[3]];
export const REGLAGES = { calme: 28, calmePret: 0.22, depart: 0.34, mini: 85, chute: 0.86, lacet: 0.5, maxLacet: 16 };     // vitesses en degrés par seconde, durées en secondes
// surLancer({ r, d, e, l, t }) : r vitesse par rapport au geste d'étalonnage, d écart de direction (rad), e effet, l hauteur en plus (degrés), t instant
export function creerBras({ surLancer = () => {}, surEssai = () => {}, surEtat = () => {}, surEtalon = () => {} } = {}) {
  const B = { etat: 'attente', axe: null, ref: 0, angle: 0, vitesse: 0, direction: 0, tenu: false, nEtalon: 0 }; let q0 = null, calme = 0, pic = 0, angPic = 0, tors = 0, lat = 0, sorti = false, mvt = [], silence = 0, essais = [], repos = 0, lache = 0, stable = 0;
  const vers = (e) => { if (e !== B.etat) { B.etat = e; surEtat(e); } }, remise = () => { pic = angPic = tors = lat = 0; sorti = false; lache = 0; };
  B.charger = (o) => { if (o?.axe?.length === 3 && o.ref > 60 && o.ref < 1500) { B.axe = unit(o.axe); B.ref = o.ref; return true; } return false; }; B.memoire = () => (B.axe ? { axe: B.axe, ref: B.ref } : null);
  B.etalonner = () => { B.axe = null; B.ref = 0; essais = []; B.nEtalon = 0; mvt = []; silence = 0; vers('etalon'); }; B.tenir = (v) => { if (v === B.tenu) return; B.tenu = v; lache = 0; if (v) { q0 = null; calme = 0; B.angle = 0; remise(); if (B.axe) vers('pose'); } else if (B.etat === 'pose' || B.etat === 'pret') { B.angle = 0; vers('libre'); } };
  B.recentrer = () => { q0 = null; B.direction = 0; };
  // ─── Étalonnage : deux lancers tranquilles. Dans chaque geste, on cherche le mouvement le plus vif précédé d'un mouvement opposé (l'élan). ───
  function etalonner(w, dt) {
    const v = Math.hypot(...w) / RAD; if (v > 45) { silence = 0; mvt.push([w[0], w[1], w[2], dt]); if (mvt.length > 400) mvt.shift(); return; } if (!mvt.length || (silence += dt) < 0.28) return;
    const l = mvt; mvt = []; let i = 0; l.forEach((m, k) => { if (Math.hypot(m[0], m[1], m[2]) > Math.hypot(l[i][0], l[i][1], l[i][2])) i = k; }); const p = l[i], vm = Math.hypot(p[0], p[1], p[2]) / RAD; if (vm < 110) return;
    const a = unit(p.slice(0, 3)); let recul = 0, angle = 0; for (let k = 0; k < l.length; k++) { const d = (dot(l[k], a) * l[k][3]) / RAD; if (k <= i) { if (d < 0) recul -= d; } if (Math.abs(k - i) < 60 && d > 0) angle += d; } if (recul < 9 || angle < 25) { surEtalon({ ok: false, raison: recul < 9 ? 'elan' : 'court' }); return; }
    if (essais.length && dot(essais[0].a, a) < 0.7) { essais = [{ a, vm }]; B.nEtalon = 1; surEtalon({ ok: false, raison: 'different' }); return; } essais.push({ a, vm }); B.nEtalon = essais.length; if (essais.length < 2) return surEtalon({ ok: true, n: 1 });
    B.axe = unit([0, 1, 2].map((k) => essais[0].a[k] + essais[1].a[k])); B.ref = Math.sqrt(essais[0].vm * essais[1].vm); vers('libre'); surEtalon({ ok: true, n: 2, ref: B.ref });
  }
  // q : orientation · w : rotation (rad/s, axes du téléphone) · dt en secondes · t : instant de la mesure
  B.maj = (q, w, dt, t) => {
    if (!q) return; const v = Math.hypot(...w) / RAD; B.vitesse = v; if (B.etat === 'etalon') return etalonner(w, dt); if (!B.axe) return; if (B.etat === 'attente') vers('libre');
    const av = dot(w, B.axe) / RAD, tw = w[1] / RAD; if (repos > 0) { repos -= dt; return; }
    stable = v < REGLAGES.calme ? stable + dt : 0; if (B.etat === 'pose') { calme = v < REGLAGES.calme ? calme + dt : 0; if (calme > REGLAGES.calmePret) { q0 = q; B.angle = 0; remise(); vers('pret'); } }
    if (!B.tenu && B.etat === 'elan' && (lache += dt) > 0.25) { B.angle = 0; remise(); vers('libre'); }
    // direction : tourner le téléphone à gauche ou à droite pendant qu'on vise
    if (B.etat === 'pret' && q0) { const d = mulQ(q, conj(q0)), a = (2 * Math.atan2(d[1], d[3])) / RAD, l = a > 180 ? a - 360 : a < -180 ? a + 360 : a; if (v < 70) B.direction = Math.max(-REGLAGES.maxLacet, Math.min(REGLAGES.maxLacet, l * REGLAGES.lacet)); }
    B.angle = Math.abs(av) > 6 || B.etat === 'elan' ? B.angle + av * dt : B.angle * (1 - Math.min(1, dt * 4)); if (B.etat === 'libre' && stable > 0.3) B.angle = 0;
    const seuil = Math.max(REGLAGES.mini, B.ref * REGLAGES.depart); if (B.etat === 'pret' && Math.abs(av) > 40) vers('elan'); if (av > seuil) { sorti = true; if (av > pic) { pic = av; angPic = B.angle; } tors += tw * dt; lat += (v ** 2 - av ** 2 > 0 ? Math.sqrt(v * v - av * av) : 0) * dt; }
    else if (!sorti && B.etat === 'elan' && stable > 0.35) { q0 = q; B.angle = 0; remise(); vers('pret'); }
    if (sorti && (av < pic * REGLAGES.chute || B.angle > 100)) {
      const c = { r: pic / B.ref, d: (-B.direction + Math.max(-4, Math.min(4, tors * 0.05))) * RAD, e: Math.max(-1, Math.min(1, tors / 45)), l: Math.max(-6, Math.min(6, (angPic - 18) * 0.16)), t }, bon = B.tenu && B.etat === 'elan'; repos = 0.55; B.angle = 0; remise(); if (bon) { vers('fini'); surLancer(c); } else if (B.etat !== 'fini') surEssai(c);
    }
  };
  B.apres = () => { B.angle = 0; remise(); q0 = null; vers(B.axe ? (B.tenu ? 'pose' : 'libre') : 'etalon'); };
  return B;
}
