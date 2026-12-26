// 🚩 Mesure des secousses. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
// Ce qui compte : le va-et-vient GAUCHE-DROITE de l'écran, que le téléphone soit tenu debout, couché ou à plat.
// Les autres directions comptent un peu, pour ne bloquer personne. Main immobile ou qui marche : rien.
const MORT = 2.5, GAIN = 1.7, AUTRE = 0.3;
const lon = (a) => Math.hypot(a[0], a[1], a[2]);
export function creerSecousse() {
  let g = null, avantT = 0;
  // energie : à envoyer au serveur puis à vider · force : 0 → 1 pour la jauge · cote : -1 / 1, sens du mouvement en cours · vertical : on secoue surtout de haut en bas
  const S = { energie: 0, force: 0, cote: 0, vertical: false, coups: 0 }; let l = 0, h = 0, dernier = 0;
  // brut : accélération avec la gravité ; nette : sans la gravité si le téléphone la donne · t en ms
  S.maj = (brut, nette, t) => {
    const dt = avantT ? Math.min(0.1, Math.max(0.001, (t - avantT) / 1000)) : 1 / 60; avantT = t;
    let a;
    if (nette && nette.every(Number.isFinite)) { a = nette; g = brut.map((v, i) => v - nette[i]); }
    else { const k = g ? 1 - Math.exp(-dt / 0.7) : 1; g = g ? g.map((v, i) => v + (brut[i] - v) * k) : brut.slice(); a = brut.map((v, i) => v - g[i]); }
    // direction horizontale dans le plan de l'écran : gravité × perpendiculaire à l'écran
    const n = lon(g) || 1, u = [g[1] / n, -g[0] / n, 0], q = Math.hypot(u[0], u[1]), d = q > 0.35 ? [u[0] / q, u[1] / q] : [1, 0];
    const lat = a[0] * d[0] + a[1] * d[1], reste = Math.sqrt(Math.max(0, lon(a) ** 2 - lat * lat));
    const p = (Math.max(0, Math.abs(lat) - MORT) + Math.max(0, reste - MORT) * AUTRE) * GAIN;
    S.energie += p * dt; S.force += (Math.min(1, p / 25) - S.force) * Math.min(1, dt * 5);
    l += (Math.abs(lat) - l) * dt * 3; h += (reste - h) * dt * 3; S.vertical = h > 6 && h > l * 1.6;
    const c = lat > MORT * 1.5 ? 1 : lat < -MORT * 1.5 ? -1 : 0; if (c && c !== dernier) { dernier = c; S.coups++; } S.cote = dernier;
  };
  S.vider = () => { const e = S.energie; S.energie = 0; return e; };
  return S;
}
