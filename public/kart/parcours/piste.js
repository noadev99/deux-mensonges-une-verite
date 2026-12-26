// 🏎️ Du tracé à la vraie géométrie : route, vibreurs, bas-côtés, murs, tremplins, relief.
// Aucun lien avec l'affichage : la physique, les adversaires et les tests s'en servent aussi.
import { CIRCUITS, THEMES } from './circuits.js';
export const PAS_PISTE = 2;            // un point de piste tous les 2 m
export const VIB = 0.9;                // largeur d'un vibreur
export function hasard(g) { let s = (g * 7919 + 13) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const lisse = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function echantillonner(brut, ferme) {
  const pts = []; let reste = 0; const n = brut.length;
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const a = brut[i], b = brut[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = reste;
    while (d < l) { const f = d / l; pts.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f }); d += PAS_PISTE; }
    reste = d - l;
  }
  return pts;
}
function directions(pts, ferme) {
  const N = pts.length, en = (i) => (ferme ? pts[(i + N) % N] : pts[Math.max(0, Math.min(N - 1, i))]);
  pts.forEach((p, i) => { const a = en(i - 1), b = en(i + 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.nx = -p.tz; p.nz = p.tx; p.cap = Math.atan2(p.tz, p.tx); p.pente = (b.y - a.y) / l; });
}

export function creerPiste(id) {
  const D = CIRCUITS[id] || CIRCUITS.parc, T = THEMES[D.theme], E = D.echelle, conv = ([x, y, h]) => [(x - 600) * E, (y - 384) * E, h];
  let brut = [];
  if (D.huit) for (let i = 0; i < 1600; i++) { const u = i / 1600, a = (u + 0.12) * Math.PI * 2, dessus = lisse(1 - Math.abs(u - 0.38) / 0.16); brut.push([480 * E * Math.sin(a), 620 * E * Math.sin(a) * Math.cos(a), dessus * 10.5 + 1.5 * (1 + Math.sin(a * 3)) * (1 - dessus)]); }
  else { const p = D.pts.map(conv), n = p.length; for (let i = 0; i < n; i++) for (let s = 0; s < 40; s++) brut.push([0, 1, 2].map((k) => catmull(p[(i - 1 + n) % n][k], p[i][k], p[(i + 1) % n][k], p[(i + 2) % n][k], s / 40))); }
  // coins adoucis : le bord intérieur ne doit pas se replier sur lui-même
  brut = echantillonner(brut, true).map((p) => [p.x, p.z, p.y]);
  for (let k = 0; k < 14; k++) { const n = brut.length; brut = brut.map((p, i) => [0, 1].map((c) => (brut[(i - 2 + n) % n][c] + brut[(i - 1 + n) % n][c] + p[c] + brut[(i + 1) % n][c] + brut[(i + 2) % n][c]) / 5).concat(p[2])); }
  const pts = echantillonner(brut, true), N = pts.length, dans = (l, f) => (l || []).find((z) => f >= z[0] && f <= z[1]);
  // relief adouci, puis bosses
  for (let k = 0; k < 6; k++) { const y = pts.map((p, i) => (pts[(i - 2 + N) % N].y + pts[(i - 1 + N) % N].y + p.y + pts[(i + 1) % N].y + pts[(i + 2) % N].y) / 5); pts.forEach((p, i) => { p.y = y[i]; }); }
  pts.forEach((p, i) => {
    const f = p.f = i / N, b = dans(D.bosses, f); if (b) p.y += b[2] * (0.5 - 0.5 * Math.cos(((f - b[0]) / (b[1] - b[0])) * Math.PI * 2 * b[3]));
    let demi = D.demi; for (const [a, z, l] of D.largeurs || []) { const k = lisse((f - a + 0.015) / 0.015) * lisse((z + 0.015 - f) / 0.015); demi += (l - demi) * k; }
    p.demi = demi; p.sol = dans(D.sols, f)?.[2] || 'asphalte'; p.tunnel = !!dans(D.tunnels, f); p.pont = !!dans(D.ponts, f);
    p.ouvert = !!dans(D.ouverts, f); p.bord = p.pont ? 1.2 : p.tunnel ? 1.6 : D.bord;
  });
  for (let k = 0; k < 4; k++) { const b = pts.map((p, i) => (pts[(i - 1 + N) % N].bord + p.bord * 2 + pts[(i + 1) % N].bord) / 4); pts.forEach((p, i) => { p.bord = b[i]; }); }
  directions(pts, true);
  const en = (i) => pts[((Math.round(i) % N) + N) % N], a = (f) => Math.round((((f % 1) + 1) % 1) * N) % N;
  // courbure (positive : à droite) et trajectoire idéale, pour les adversaires
  pts.forEach((p, i) => { let d = en(i + 4).cap - en(i - 4).cap; d = Math.atan2(Math.sin(d), Math.cos(d)); p.courbe = d / (8 * PAS_PISTE); });
  let ligne = pts.map((p) => Math.max(-1, Math.min(1, p.courbe * 32)) * 0.62);
  for (let k = 0; k < 14; k++) ligne = ligne.map((_, i) => (ligne[(i - 3 + N) % N] + ligne[i] + ligne[(i + 3) % N]) / 3);
  pts.forEach((p, i) => { p.ligne = Math.max(-0.6, Math.min(0.6, ligne[i] * 1.25)); });

  const P = { id, D, T, theme: D.theme, pts, N, longueur: N * PAS_PISTE, en, a, tours: D.tours };
  P.lieu = (f, lat = 0) => { const p = pts[a(f)], o = lat * p.demi; return { x: p.x + p.nx * o, z: p.z + p.nz * o, y: p.y, cap: p.cap, i: a(f), p, pente: p.pente }; };

  // ─── Raccourcis : une seconde route entre deux points du circuit ───
  P.branches = (D.raccourcis || []).map((r) => {
    const p0 = pts[a(r.de)], p1 = pts[a(r.a)], via = r.via.map(conv), q = [[p0.x - p0.tx * 8, p0.z - p0.tz * 8, p0.y], [p0.x, p0.z, p0.y], ...via, [p1.x, p1.z, p1.y], [p1.x + p1.tx * 8, p1.z + p1.tz * 8, p1.y]], b = [];
    for (let i = 1; i < q.length - 2; i++) for (let s = 0; s < 40; s++) b.push([0, 1, 2].map((k) => catmull(q[i - 1][k], q[i][k], q[i + 1][k], q[i + 2][k], s / 40)));
    const l = echantillonner(b, false); directions(l, false); const i0 = a(r.de), i1 = a(r.a), n = (i1 - i0 + N) % N;
    l.forEach((p, i) => { p.demi = r.demi; p.bord = 0.8; p.sol = r.sol; p.i = (i0 + Math.round((i / (l.length - 1)) * n)) % N; });
    // aux deux bouts, la petite route se pose exactement sur la grande
    l.forEach((p) => { let m = null, dm = 1e9; for (const g of pts) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < dm) { dm = d; m = g; } } const k = lisse((dm - m.demi) / 14); p.y = m.y * (1 - k) + p.y * k - 0.05 * (1 - k); p.dG = dm; p.dansG = dm < m.demi + m.bord; });
    return { pts: l, i0, i1 };
  });
  const presBranche = (x, z, marge) => P.branches.some((b) => b.pts.some((p) => Math.hypot(p.x - x, p.z - z) < p.demi + marge));

  // ─── Où est-on ? (recherche autour du dernier point connu) ───
  P.situer = (x, z, depuis, large = 14) => {
    let i = depuis, dm = 1e9;
    for (let k = -large; k <= large; k++) { const j = (((depuis + k) % N) + N) % N, p = pts[j], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < dm) { dm = d; i = j; } }
    const p = pts[i], cote = (x - p.x) * p.nx + (z - p.z) * p.nz, r = { i, p, cote, branche: false };
    if (Math.abs(cote) > p.demi || dm > (p.demi + p.bord) ** 2) for (const b of P.branches) for (const q of b.pts) {
      const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d > (q.demi + q.bord + 1) ** 2 || d > dm) continue;
      dm = d; r.i = q.i; r.p = q; r.cote = (x - q.x) * q.nx + (z - q.z) * q.nz; r.branche = true;
    }
    const e = Math.abs(r.cote); r.hors = Math.max(0, e - r.p.demi - r.p.bord);
    r.sol = e <= r.p.demi + VIB ? r.p.sol : T.bas;
    return r;
  };
  P.situerPartout = (x, z) => { let i = 0, dm = 1e9; pts.forEach((p, j) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < dm) { dm = d; i = j; } }); return { i, d: Math.sqrt(dm) }; };

  // ─── Bandes de géométrie ───
  // Chaque bande : { cle, pos, uv, col?, idx } prête pour l'affichage comme pour la physique.
  function bande(liste, ferme, gauche, droite, { dy = 0, garder = () => true } = {}) {
    const pos = [], uv = [], idx = [], n = liste.length; let L = 0;
    liste.forEach((p, i) => {
      const g = gauche(p), d = droite(p); L = i * PAS_PISTE;
      pos.push(p.x + p.nx * g, p.y + dy, p.z + p.nz * g, p.x + p.nx * d, p.y + dy, p.z + p.nz * d); uv.push(g, L, d, L);
    });
    if (ferme) { const p = liste[0], g = gauche(p), d = droite(p); L += PAS_PISTE; pos.push(...pos.slice(0, 6)); uv.push(g, L, d, L); }
    for (let i = 0; i < (ferme ? n : n - 1); i++) if (garder(liste[i], i)) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    return { pos, uv, idx };
  }
  const morceaux = (P.morceaux = []);
  for (const sol of new Set(pts.map((p) => p.sol))) morceaux.push({ cle: 'route', sol, ...bande(pts, true, (p) => -p.demi, (p) => p.demi, { garder: (p) => p.sol === sol }) });
  for (const s of [-1, 1]) {
    const e1 = (p) => p.demi, e2 = (p) => p.demi + VIB, e3 = (p) => p.demi + p.bord;
    const B = (a1, b1, o) => (s < 0 ? bande(pts, true, (p) => -b1(p), (p) => -a1(p), o) : bande(pts, true, a1, b1, o));
    morceaux.push({ cle: 'vibreur', sol: 'asphalte', ...B(e1, e2, { dy: 0.03 }) }, { cle: 'bas', sol: T.bas, ...B(e2, e3) });
  }
  for (const b of P.branches) morceaux.push({ cle: 'raccourci', sol: b.pts[0].sol, ...bande(b.pts, false, (p) => -p.demi - p.bord, (p) => p.demi + p.bord) });

  // ─── Murs ───
  const murs = (P.murs = []);
  const longer = (liste, ferme, ouvert) => { for (const s of [-1, 1]) for (let i = 0; i < liste.length - (ferme ? 0 : 1); i++) { const p = liste[i], q = liste[(i + 1) % liste.length]; if (ouvert(p, s) || ouvert(q, s)) continue; const o = s * (p.demi + p.bord), u = s * (q.demi + q.bord); murs.push({ s, i, tunnel: !!p.tunnel, a: [p.x + p.nx * o, p.y, p.z + p.nz * o], b: [q.x + q.nx * u, q.y, q.z + q.nz * u] }); } };
  longer(pts, true, (p, s) => p.ouvert || presBranche(p.x + p.nx * s * (p.demi + p.bord), p.z + p.nz * s * (p.demi + p.bord), 0.9));
  const aMur = new Set(murs.map((m) => `${m.s}|${m.i}`)); P.aMur = (i, s) => aMur.has(`${s}|${i}`);
  const dansGrande = (x, z) => pts.some((g) => Math.hypot(g.x - x, g.z - z) < g.demi + g.bord - 0.4);
  for (const b of P.branches) longer(b.pts, false, (p, s) => dansGrande(p.x + p.nx * s * (p.demi + p.bord), p.z + p.nz * s * (p.demi + p.bord)));

  // ─── Ce qui est posé sur la piste ───
  P.tremplins = (D.tremplins || []).map((t) => {
    const l = P.lieu(t.f, t.lat), long = 8, haut = 1.5, c = Math.cos(l.cap), s = Math.sin(l.cap), w = t.large / 2;
    const au = (av, co, h) => { const x = l.x + c * av - s * co, z = l.z + s * av + c * co; return [x, l.y + l.pente * av + h, z]; };
    const v = []; const M = 8; for (let i = 0; i <= M; i++) { const k = i / M, h = haut * k * k * 0.3 + haut * k * 0.7; v.push(au((k - 0.5) * long, -w, h + 0.02), au((k - 0.5) * long, w, h + 0.02), au((k - 0.5) * long, -w, -0.3), au((k - 0.5) * long, w, -0.3)); }
    const idx = []; for (let i = 0; i < M; i++) { const q = i * 4; idx.push(q, q + 4, q + 1, q + 1, q + 4, q + 5, q, q + 2, q + 4, q + 4, q + 2, q + 6, q + 1, q + 5, q + 3, q + 3, q + 5, q + 7); } const q = M * 4; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    return { ...t, l, long, haut, pos: v.flat(), idx, M };
  });
  P.turbos = (D.turbos || []).map((t) => ({ ...P.lieu(t.f, t.lat), r: 2.6 }));
  P.caisses = (D.caisses || []).flatMap((f) => [-0.66, -0.22, 0.22, 0.66].map((lat) => ({ ...P.lieu(f, lat), pause: 0 })));
  P.cones = (D.cones || []).map((c) => P.lieu(c.f, c.lat));
  P.mobiles = (D.mobiles || []).map((m) => ({ ...m, l: P.lieu(m.f, 0) }));

  // ─── Relief autour de la piste ───
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z), M = 90;
  P.cadre = { x0: Math.min(...xs) - M, x1: Math.max(...xs) + M, z0: Math.min(...zs) - M, z1: Math.max(...zs) + M };
  const ref = [...pts.filter((p, i) => !p.pont && i % 2 === 0), ...P.branches.flatMap((b) => b.pts.filter((p, i) => i % 2 === 0))];
  P.relief = (x, z) => {
    let sw = 0, sh = 0, dm = 1e9;
    for (const p of ref) { const d = Math.max(0, Math.hypot(p.x - x, p.z - z) - p.demi - p.bord - 2.5); if (d > 90) continue; const w = 1 / (d + 0.6) ** 4; sw += w; sh += w * p.y; if (d < dm) dm = d; }
    const colline = T.eau != null ? T.fond : T.relief * (0.5 + 0.5 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.026 - 0.4)) + T.relief * 0.25 * Math.sin(x * 0.06 + z * 0.045);
    if (!sw) return { y: colline, d: 99 };
    const k = T.eau != null ? lisse(dm / 9) : lisse(dm / 45);
    return { y: (sh / sw - 0.55) * (1 - k) + colline * k, d: dm };
  };
  return P;
}
