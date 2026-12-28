// ⛳ Physique : Rapier gère les corps, la gravité et les chocs (troncs, rochers, barrières).
// Par-dessus : l'air (traînée, effet Magnus, vent), le rebond avec spin et le roulement selon le sol et la pente.
export const PAS = 1 / 120, RAYON = 0.05, TROU_R = 0.13;
const R = 0.02135;                 // rayon réel d'une balle : sert au calcul du spin
const TERRE = 9.81;
// rebond, frein au roulement (m/s²), accroche au rebond
const SURFACES = {
  green: { e: 0.34, frein: 0.7, mu: 0.42 }, depart: { e: 0.36, frein: 3.6, mu: 0.48 }, fairway: { e: 0.36, frein: 3.6, mu: 0.48 },
  rough: { e: 0.24, frein: 5.5, mu: 0.5 }, bois: { e: 0.26, frein: 5, mu: 0.5 }, bunker: { e: 0.04, frein: 14, mu: 0.8 }, eau: { e: 0, frein: 20, mu: 1 },
};
SURFACES.glace = { e: 0.42, frein: 1.5, mu: 0.08 };
const FREIN_GREEN = SURFACES.green.frein;
const croix = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norme = (a) => Math.hypot(a.x, a.y, a.z);

// amplitude du putter : « à fond » dépend de la distance au trou, pour pouvoir doser finement
export const porteePutter = (dist) => Math.max(5, Math.min(40, dist * 1.7 + 1));

// Swing du téléphone → vitesse et rotation de la balle au départ
// g : gravité du monde. Vitesse et rotation suivent sa racine : la balle va aussi loin que sur Terre, mais plane plus longtemps.
export function depart(CLUBS, coup, sol, distTrou, cap, g = 1) { const d = departTerre(CLUBS, coup, sol, distTrou, cap), k = Math.sqrt(g); if (k !== 1) for (const v of [d.v, d.w]) for (const a of ['x', 'y', 'z']) v[a] *= k; return d; }
function departTerre(CLUBS, coup, sol, distTrou, cap) {
  const C = CLUBS.clubs[coup.club], S = CLUBS.sols[sol] || CLUBS.sols.fairway;
  const face = coup.face * C.erreur;                                   // degrés, positif = droite
  if (coup.club === 'putter') {
    const d = porteePutter(distTrou) * coup.power, frein = sol === 'green' ? FREIN_GREEN : SURFACES[sol]?.frein || 2;
    const v = Math.sqrt(2 * FREIN_GREEN * d) * (sol === 'green' ? 1 : Math.min(1.5, Math.sqrt(frein / FREIN_GREEN)));
    const a = cap + (face * Math.PI) / 180;
    return { v: { x: Math.sin(a) * v, y: 0, z: -Math.cos(a) * v }, w: { x: 0, y: 0, z: 0 }, roule: true };
  }
  const force = (coup.club === 'wedge' && S.wedge) || S.force;
  const v = C.vitesse * Math.pow(coup.power, 0.78) * Math.pow(force, 0.78);
  const a = cap + (face * 0.6 * Math.PI) / 180, haut = ((C.angle + coup.loft) * Math.PI) / 180;
  const f = { x: Math.sin(a), y: 0, z: -Math.cos(a) }, droite = { x: Math.cos(a), y: 0, z: Math.sin(a) };
  const tilt = (Math.max(-28, Math.min(28, face * 1.7)) * Math.PI) / 180, W = ((C.spin * 2 * Math.PI) / 60) * Math.pow(coup.power, 0.5) * (sol === 'rough' || sol === 'bois' ? 0.6 : 1);
  return {
    v: { x: f.x * Math.cos(haut) * v, y: Math.sin(haut) * v, z: f.z * Math.cos(haut) * v },
    // axe de rotation : effet rétro (vers la droite) incliné quand la face est ouverte ou fermée
    w: { x: droite.x * Math.cos(tilt) * W, y: -Math.sin(tilt) * W, z: droite.z * Math.cos(tilt) * W }, roule: false,
  };
}

export function creerMonde(RAPIER, terrain) {
  const W = terrain.W || {}, k = W.gravite || 1, G = TERRE * k, vk = Math.sqrt(k), SOLS = Object.fromEntries(Object.entries(SURFACES).map(([n, s]) => { const t = { ...s, ...W.sols?.[n] }; return [n, { ...t, frein: t.frein * k }]; }));
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 });
  world.timestep = PAS;
  const fixe = (desc, e = 0.45) => world.createCollider(desc.setRestitution(e).setFriction(0.5).setCollisionGroups(0x00020001));
  for (const a of terrain.arbres) fixe(RAPIER.ColliderDesc.cylinder(a.h * 0.35, a.tronc + 0.05).setTranslation(a.x, a.y + a.h * 0.35, a.z));
  const N = terrain.monument; if (N) fixe(RAPIER.ColliderDesc.cone(N.h / 2 + 2, N.r * 1.25).setTranslation(N.x, N.y + N.h / 2, N.z), 0.3);
  for (const c of terrain.colonnes || []) fixe(RAPIER.ColliderDesc.cylinder(c.h / 2 + 1, c.r).setTranslation(c.x, c.y + c.h / 2 - 1, c.z), 0.55);
  for (const r of terrain.rochers) fixe(RAPIER.ColliderDesc.ball(r.r).setTranslation(r.x, r.y, r.z), 0.6);
  for (const b of terrain.barrieres) fixe(RAPIER.ColliderDesc.cuboid(b.long / 2, 0.6, 0.08).setTranslation(b.x, b.y + 0.5, b.z).setRotation({ x: 0, y: Math.sin(b.angle / 2), z: 0, w: Math.cos(b.angle / 2) }));
  const vent = { x: 0, y: 0, z: 0 };
  const balles = new Set();

  function creerBalle() {
    const corps = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false).lockRotations());
    world.createCollider(RAPIER.ColliderDesc.ball(RAYON).setRestitution(0.5).setFriction(0.3).setMass(0.046).setCollisionGroups(0x00010002), corps);
    const b = {
      corps, etat: 'repos', w: { x: 0, y: 0, z: 0 }, t: 0, sol: 'depart', evenements: [], resultat: null, debut: null, apex: 0, distance: 0, sec: null, porte: null,
      get p() { return corps.translation(); }, get v() { return corps.linvel(); },
      poser(x, z) { corps.setTranslation({ x, y: terrain.hauteur(x, z) + RAYON, z }, true); corps.setLinvel({ x: 0, y: 0, z: 0 }, true); corps.setGravityScale(0, true); b.etat = 'repos'; b.sol = terrain.sol(x, z); b.resultat = null; b.evenements = []; },
      lancer(d) {
        const p = b.p; b.debut = { x: p.x, z: p.z }; b.sec = { x: p.x, z: p.z }; b.t = 0; b.apex = 0; b.porte = null; b.resultat = null; b.w = { ...d.w }; b.evenements = []; b.lent = 0; b.perche = 0; b.fuite = null;
        b.etat = d.roule ? 'roule' : 'vol'; corps.setGravityScale(d.roule ? 0 : 1, true); corps.setLinvel(d.v, true);
        if (!d.roule) corps.setTranslation({ x: p.x, y: p.y + 0.03, z: p.z }, true);
      },
      retirer() { balles.delete(b); world.removeRigidBody(corps); },
    };
    corps.setGravityScale(0, true);
    balles.add(b);
    return b;
  }

  function avant(b) {
    const v = b.v;
    if (b.etat === 'vol') {
      const u = { x: v.x - vent.x, y: v.y, z: v.z - vent.z }, s = norme(u);
      if (s > 0.1) {
        const S = (norme(b.w) * R) / s, kd = 0.0187 * (0.22 + 0.18 * Math.min(1, S)), kl = 0.0187 * Math.min(0.3, 1.25 * S + 0.05);
        const dir = { x: u.x / s, y: u.y / s, z: u.z / s }, wl = norme(b.w) || 1;
        const L = croix({ x: b.w.x / wl, y: b.w.y / wl, z: b.w.z / wl }, dir), s2 = s * s * PAS;
        v.x += (-kd * dir.x + kl * L.x) * s2; v.y += (-kd * dir.y + kl * L.y) * s2; v.z += (-kd * dir.z + kl * L.z) * s2;
      }
      const f = Math.exp((-PAS * vk) / 22); b.w.x *= f; b.w.y *= f; b.w.z *= f;
      // le feuillage freine la balle
      const p = b.p;
      for (const a of terrain.arbres) {
        const dx = p.x - a.x, dz = p.z - a.z;
        if (dx * dx + dz * dz > a.r * a.r || p.y > a.y + a.h || p.y < a.y + a.h * a.bas || !a.r) continue;
        if (a.cone && Math.hypot(dx, dz) > a.r * (1 - (p.y - a.y - a.h * 0.2) / (a.h * 0.8))) continue;
        const k = Math.exp(-7 * PAS * vk); v.x *= k; v.y *= k; v.z *= k;
        if (b.feuille !== a) { b.feuille = a; b.evenements.push({ type: 'feuilles', p }); }
      }
      b.corps.setLinvel(v, true);
    } else if (b.etat === 'roule') {
      const p = b.p, n = terrain.normale(p.x, p.z), S = SOLS[b.sol], s = norme(v);
      const pente = { x: G * n.y * n.x, y: 0, z: G * n.y * n.z };                 // la pente entraîne la balle
      if (s > 1e-4) { const k = Math.max(0, 1 - (S.frein * PAS) / s); v.x *= k; v.z *= k; }
      const tire = Math.hypot(pente.x, pente.z);
      if (s > 0.06 * vk || tire > S.frein) { v.x += pente.x * PAS; v.z += pente.z * PAS; }
      v.y = -(v.x * n.x + v.z * n.z) / n.y;                                        // reste collée au sol
      b.corps.setLinvel(v, true);
    }
  }

  function finir(b, r) {
    const p = b.p; b.etat = 'fini'; b.corps.setGravityScale(0, true); b.corps.setLinvel({ x: 0, y: 0, z: 0 }, true);
    b.resultat = { x: p.x, z: p.z, sol: terrain.sol(p.x, p.z), dedans: false, eau: false, dehors: false, porte: b.porte ?? b.distance, distance: Math.hypot(p.x - b.debut.x, p.z - b.debut.z), ...r };
  }

  function apres(b) {
    if (b.etat !== 'vol' && b.etat !== 'roule') return;
    b.t += PAS;
    const p = b.p, v = b.v;
    b.distance = Math.hypot(p.x - b.debut.x, p.z - b.debut.z);
    if (terrain.dehors(p.x, p.z)) { b.evenements.push({ type: 'dehors', p }); return finir(b, { ...b.debut, sol: terrain.sol(b.debut.x, b.debut.z), dehors: true }); }
    const h = terrain.hauteur(p.x, p.z), mare = terrain.eauEn(p.x, p.z);
    if (!mare) { if (terrain.dEau(p.x, p.z) > terrain.sec) b.sec = { x: p.x, z: p.z }; }
    else if (p.y < mare.niveau + RAYON) {
      b.evenements.push({ type: 'eau', p: { x: p.x, y: mare.niveau, z: p.z } });
      return finir(b, { ...b.sec, sol: terrain.sol(b.sec.x, b.sec.z), eau: true });
    }
    b.apex = Math.max(b.apex, p.y - h);
    // le trou : il faut arriver assez doucement
    const T = terrain.trou, d = Math.hypot(p.x - T.x, p.z - T.z), vh = Math.hypot(v.x, v.z);
    if (d < TROU_R && p.y < T.y + 0.25 && vh < 3.4 * vk && Math.abs(v.y) < 9) { b.evenements.push({ type: 'trou', p }); return finir(b, { x: T.x, z: T.z, sol: 'green', dedans: true }); }

    // balle posée sur un pilier, un rocher ou un toit : elle redescend toujours
    if (b.etat === 'vol' && p.y > h + RAYON * 2 && norme(v) < 0.4 * vk) { if ((b.perche = (b.perche || 0) + PAS) > 0.4) { const a = (b.fuite ??= Math.atan2(b.debut.x - p.x, b.debut.z - p.z)); b.perche = 0; b.corps.setLinvel({ x: Math.sin(a) * 3 * vk, y: 1.2 * vk, z: Math.cos(a) * 3 * vk }, true); return; } } else b.perche = 0;
    if (b.etat === 'vol' && b.t > 60 / vk) return finir(b, { ...b.sec, sol: terrain.sol(b.sec.x, b.sec.z) });
    if (b.etat === 'vol' && p.y <= h + RAYON) {
      const n = terrain.normale(p.x, p.z), vn = dot(v, n);
      b.sol = terrain.sol(p.x, p.z); if (b.porte == null) b.porte = b.distance;
      p.y = h + RAYON;
      if (vn < 0) {
        const S = SOLS[b.sol], e = S.e * Math.max(0.55, 1 - -vn / (55 * vk));
        b.evenements.push({ type: 'rebond', p: { ...p }, sol: b.sol, force: -vn });
        // vitesse du point de contact : le spin freine la balle ou la fait repartir
        const wn = croix(b.w, { x: -n.x * R, y: -n.y * R, z: -n.z * R });
        const c = { x: v.x - vn * n.x + wn.x, y: v.y - vn * n.y + wn.y, z: v.z - vn * n.z + wn.z }, cl = norme(c) || 1;
        const j = Math.min(S.mu * (1 + e) * -vn, (2 / 7) * cl), J = { x: (-c.x / cl) * j, y: (-c.y / cl) * j, z: (-c.z / cl) * j };
        v.x += J.x - (1 + e) * vn * n.x; v.y += J.y - (1 + e) * vn * n.y; v.z += J.z - (1 + e) * vn * n.z;
        const dw = croix({ x: -n.x, y: -n.y, z: -n.z }, J), q = 5 / (2 * R);
        b.w.x += dw.x * q; b.w.y += dw.y * q; b.w.z += dw.z * q;
        if (b.sol === 'bunker') { v.x *= 0.25; v.y *= 0.3; v.z *= 0.25; }
        const rn = dot(v, n);
        if (rn < 0.7 * vk) { b.etat = 'roule'; b.corps.setGravityScale(0, true); v.x -= rn * n.x; v.y -= rn * n.y; v.z -= rn * n.z; }
      }
      b.corps.setTranslation(p, true); b.corps.setLinvel(v, true);
    } else if (b.etat === 'roule') {
      b.sol = terrain.sol(p.x, p.z);
      p.y = h + RAYON; b.corps.setTranslation(p, true);
      const s = Math.hypot(v.x, v.z); b.lent = s < 0.07 * vk ? b.lent + PAS : 0;
      if (b.lent > 0.25 || b.t > 45 / vk) finir(b, {});
    }
  }

  return {
    creerBalle, balles,
    vent(x, z) { vent.x = x * vk; vent.z = z * vk; },
    pas() { for (const b of balles) avant(b); world.step(); for (const b of balles) apres(b); },
    liberer() { world.free(); },
  };
}
