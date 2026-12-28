// ⛳ Terrain d'un trou : relief, surfaces (fairway, green, bunker, eau…), arbres et obstacles.
// Aucune dépendance à l'affichage : la physique, le rendu et les tests utilisent exactement le même terrain.
import { MONDES } from './mondes.js';
export const melange = (a, b, t) => a + (b - a) * t;
export const borne = (v, a, b) => Math.max(a, Math.min(b, v));
export const doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function hasard(graine) {
  let s = graine >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// distance signée à une forme faite de ronds fondus : négatif = dedans
function forme(ronds, x, z) {
  let d = 1e4;
  for (const [cx, cz, r] of ronds) d = smin(d, Math.hypot(x - cx, z - cz) - r, r * 0.8);
  return d;
}
function ruban(pts, x, z) {
  let best = 1e4;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az, ar] = pts[i], [bx, bz, br] = pts[i + 1];
    const vx = bx - ax, vz = bz - az;
    const t = borne(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    best = smin(best, Math.hypot(x - ax - vx * t, z - az - vz * t) - melange(ar, br, t), 6);
  }
  return best;
}
function bruiteur(graine) {
  const h = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(graine, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x, z) => {                                   // −1 … 1, continu
    const X = Math.floor(x), Z = Math.floor(z), u = x - X, v = z - Z, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return melange(melange(h(X, Z), h(X + 1, Z), a), melange(h(X, Z + 1), h(X + 1, Z + 1), a), b) * 2 - 1;
  };
}

export function creerTerrain(T) {
  const W = MONDES[T.monde] || MONDES.campagne, CREUX = W.creux || 0, MER = -2;   // creux : ravins à pic ; T.iles : tout le reste est la mer
  const bruit = bruiteur(T.graine);
  const dRoute = (x, z) => ruban(T.route, x, z);
  const dGreen = (x, z) => forme(T.green, x, z);
  const dTee = (x, z) => forme(T.teeForme, x, z);
  const dBunker = (x, z) => { let d = 1e4; for (const b of T.bunkers) d = Math.min(d, forme(b, x, z)); return d; };
  const [tx, tz] = T.trou;

  // relief général, avant de creuser et d'aplanir
  function fond(x, z) {
    const route = dRoute(x, z), loin = doux(0, 14, route);
    let h = bruit(x / 62, z / 62) * T.relief + bruit(x / 21 + 9, z / 21) * T.relief * melange(0.12, 0.3, loin);
    for (const [cx, cz, r, k] of T.collines) h += k * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
    // les bords montent en collines : le trou est dans un écrin
    h += doux(28, 85, route) * (9 + 7 * bruit(x / 45, z / 45 + 40));
    return h;
  }
  const hTee = fond(...T.depart) + 0.5, hGreen = fond(tx, tz) + 0.5;
  const mares = T.eau.map((ronds) => {
    let niveau = 1e4;
    for (const [cx, cz, r] of ronds) for (let a = 0; a < 6.28; a += 0.5) niveau = Math.min(niveau, fond(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
    return { ronds, niveau: niveau - 0.25 - CREUX };
  });
  const dTerre = T.iles && ((x, z) => { let d = 1e4; for (const i of T.iles) d = Math.min(d, forme(i, x, z)); return d + bruit(x / 9, z / 9 + 20) * 1.6; }), mer = T.iles ? { niveau: MER, mer: true, ronds: [] } : null;
  const dEau = (x, z) => { let d = dTerre ? -dTerre(x, z) : 1e4; for (const m of mares) d = Math.min(d, forme(m.ronds, x, z)); return d; };

  function relief(x, z) {
    let h = fond(x, z);
    if (dTerre) { const d = -dTerre(x, z); h = d > 0 ? melange(MER + 0.4, Math.max(h, MER + 1.8), doux(0, 11, d)) : MER + 0.4 - 4.4 * doux(0, -9, d); }
    h = melange(hTee, h, doux(0.5, 9, dTee(x, z)));
    for (const m of mares) {
      const d = forme(m.ronds, x, z);
      if (W.gel) { if (d < 14) h = melange(m.niveau, h, doux(0, 14, d)); }
      else if (CREUX) { if (d < 3.5) h = d > -2 ? melange(m.niveau + 1.5, h, doux(-2, 3.5, d)) : m.niveau + 1.5 - 3.2 * doux(-2, -7, d); }
      else if (d < 14) h = d > 0 ? melange(m.niveau + 0.3, h, doux(0, 14, d)) : m.niveau + 0.3 - 2.2 * doux(0, -4, d);
    }
    const g = dGreen(x, z);
    if (g < 12) {
      const dx = x - tx, dz = z - tz, cuvette = doux(0.6, 4, Math.hypot(dx, dz));   // plat autour du trou
      const plan = hGreen + dx * T.pente[0] + dz * T.pente[1] + bruit(x / 7, z / 7 + 3) * 0.12 * cuvette;
      h = melange(plan, h, doux(0.5, 12, g));
    }
    const b = dBunker(x, z);
    if (b < 2) h += b < 0 ? 0.18 - 1.15 * doux(0, -2.6, b) : 0.18 * (1 - b / 2);
    return h;
  }

  // ─── Grille d'un mètre : la balle roule exactement sur le sol affiché ───
  const pts = [...T.route, ...T.green];
  const marge = 82;
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0])) - marge), x1 = Math.ceil(Math.max(...pts.map((p) => p[0])) + marge);
  const z0 = Math.floor(Math.min(...pts.map((p) => p[1])) - marge), z1 = Math.ceil(Math.max(...pts.map((p) => p[1])) + 50);
  const nx = x1 - x0 + 1, nz = z1 - z0 + 1;
  const H = new Float32Array(nx * nz), zones = new Uint8Array(nx * nz * 4);
  const code = (d) => borne(Math.round(127.5 - d * 12), 0, 255);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    const x = x0 + i, z = z0 + j, r = Math.min(dRoute(x, z), dTee(x, z));
    H[k] = relief(x, z);
    zones[k * 4] = code(r); zones[k * 4 + 1] = code(dGreen(x, z)); zones[k * 4 + 2] = code(dBunker(x, z));
    zones[k * 4 + 3] = borne(Math.round(127.5 - dEau(x, z) * 12), 0, 255);
  }
  function hauteur(x, z) {
    const fx = borne(x - x0, 0, nx - 1.001), fz = borne(z - z0, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    const a = H[k], b = H[k + 1], c = H[k + nx], d = H[k + nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);   // même découpe en triangles que l'affichage
  }
  function normale(x, z, e = 0.7) {
    const nxv = hauteur(x - e, z) - hauteur(x + e, z), nzv = hauteur(x, z - e) - hauteur(x, z + e), l = Math.hypot(nxv, 2 * e, nzv);
    return { x: nxv / l, y: (2 * e) / l, z: nzv / l };
  }
  function eauEn(x, z) { if (W.gel) return null; if (mer && hauteur(x, z) < MER) return mer; for (const m of mares) if (forme(m.ronds, x, z) < 1.5 && hauteur(x, z) < m.niveau) return m; return null; }
  function sol(x, z) {
    if (eauEn(x, z)) return 'eau';
    if (dGreen(x, z) < 0) return 'green';
    if (W.gel && dEau(x, z) < 0) return 'glace';
    if (dBunker(x, z) < 0) return 'bunker';
    if (dTee(x, z) < 0) return 'depart';
    const r = dRoute(x, z);
    return r < 0 || dGreen(x, z) < 2.5 ? 'fairway' : r < 16 ? 'rough' : 'bois';
  }
  const dehors = (x, z) => x < x0 + 4 || x > x1 - 4 || z < z0 + 4 || z > z1 - 4;

  // ─── Arbres et obstacles ───
  const rnd = hasard(T.graine * 77), arbres = [], colonnes = (T.colonnes || []).map(([x, z, r, h], i) => ({ x, z, r, h, i, y: hauteur(x, z) }));
  for (const [x, z, l, h = 6.5] of T.portes || []) for (const c of [-1, 1]) colonnes.push({ x: x + c * l / 2, z, r: 0.38, h, i: 0, porte: c < 0 ? l : -1, y: Math.min(hauteur(x - l / 2, z), hauteur(x + l / 2, z)) });
  let monument = null;
  if (W.monument && !T.tees) { const [forme, r, h, loin = 58] = W.monument, [px, pz] = T.route[T.route.length - 2], l = Math.hypot(tx - px, tz - pz), x = tx + ((tx - px) / l) * loin, z = tz + ((tz - pz) / l) * loin; monument = { forme, r, h, x, z, y: hauteur(x, z), dir: Math.atan2(px - tx, pz - tz) }; }
  for (let essai = 0; !W.sansArbres && essai < T.arbres * 30 && arbres.length < T.arbres; essai++) {
    const x = melange(x0 + 3, x1 - 3, rnd()), z = melange(z0 + 3, z1 - 3, rnd()), r = dRoute(x, z);
    if (r < (T.iles ? 2.5 : 7) || dGreen(x, z) < 11 || dTee(x, z) < 9 || dBunker(x, z) < 3 || dEau(x, z) < (CREUX ? 5 : 3)) continue;
    if (monument && Math.hypot(monument.x - x, monument.z - z) < monument.r * 1.5 + 2) continue;
    if (colonnes.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 3)) continue;
    if (Math.abs(x - T.depart[0]) < 9 && z > -8) continue;                              // la vue du départ reste dégagée
    if (rnd() > 0.35 + 0.65 * doux(-0.3, 0.4, bruit(x / 26, z / 26 + 70))) continue;    // bosquets
    if (arbres.some((a) => Math.hypot(a.x - x, a.z - z) < 3.4)) continue;
    const pin = bruit(x / 50 + 30, z / 50) > 0.05, t = 0.8 + rnd() * 0.7, E = W.essences[pin ? 'pin' : 'rond'];
    arbres.push({ x, z, y: hauteur(x, z), type: E.forme, cone: !!E.cone, bas: E.bas, t, h: E.h * t, r: E.r * t, tronc: E.tronc * t, tour: rnd() * 6.28, teinte: rnd() });
  }
  const rochers = T.rochers.map(([x, z, r]) => ({ x, z, r, y: hauteur(x, z) + r * 0.25 }));
  const barrieres = T.barrieres.map(([x, z, long, angle]) => ({ x, z, long, angle, y: hauteur(x, z) }));

  // direction conseillée depuis un point : le trou, ou le prochain coude du fairway quand il est encore loin
  function viser(x, z) {
    const reste = Math.hypot(tx - x, tz - z);
    if (T.route.length > 3 && reste > 150) {
      let meilleur = null;
      for (const [px, pz] of T.route.slice(1, -1)) {
        const d = Math.hypot(px - x, pz - z), gagne = reste - Math.hypot(tx - px, tz - pz);
        if (d > 90 && d < 235 && gagne > 50 && (!meilleur || gagne > meilleur.gagne)) meilleur = { x: px, z: pz, gagne };
      }
      if (meilleur) return Math.atan2(meilleur.x - x, -(meilleur.z - z));
    }
    return Math.atan2(tx - x, -(tz - z));     // 0 = tout droit (−z), positif = vers la droite
  }
  return { T, W, mer, colonnes, monument, sec: CREUX ? 6 : 2, x0, x1, z0, z1, nx, nz, H, zones, mares, arbres, rochers, barrieres, hauteur, normale, sol, eauEn, dEau, dGreen, dRoute, dBunker, dehors, viser, trou: { x: tx, z: tz, y: hauteur(tx, tz) } };
}
