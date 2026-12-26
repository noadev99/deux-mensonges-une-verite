// 🏎️ La course : conduite arcade sur la physique de Rapier, objets, tours, classement.
// Aucun lien avec l'affichage. Le temps avance par pas fixes : même course sur un ordinateur lent ou rapide.
import { SOLS } from '../parcours/circuits.js';
import { hasard } from '../parcours/piste.js';
import { creerPilote } from './pilote.js';

export const PAS = 1 / 60, DEPART = 4;           // 4 s de feux avant le départ
export const VMAX = 27, VTURBO = 38, HAUT = 0.72; // m/s ; hauteur du centre du kart au-dessus du sol
const G = 24, RAYON = 0.62, SEUILS = [1, 2, 3], TURBOS = [0, 0.7, 1.15, 1.7];
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// groupes de collision : [appartient à] << 16 | [touche]
const GR = { sol: 1, mur: 2, kart: 4, objet: 8 }, groupe = (a, b) => ((a << 16) | b) >>> 0;
export const niveauDrift = (c) => (c >= SEUILS[2] ? 3 : c >= SEUILS[1] ? 2 : c >= SEUILS[0] ? 1 : 0);
export const OBJETS = ['piment', 'savon', 'bouchon', 'klaxon', 'mouette', 'triple'];

function tirage(rang, n, r) {
  const t = rang === 0 ? [['savon', 45], ['bouchon', 30], ['klaxon', 25]]
    : rang >= Math.max(1, Math.ceil(n * 0.6)) ? [['piment', 25], ['triple', 27], ['mouette', 18], ['bouchon', 18], ['klaxon', 12]]
      : [['piment', 27], ['savon', 20], ['bouchon', 25], ['klaxon', 18], ['triple', 10]];
  let x = r() * t.reduce((s, y) => s + y[1], 0); for (const [id, p] of t) if ((x -= p) < 0) return id; return t[0][0];
}

// coureurs : [{ id, robot, modele }] · dire(type, données) : bruitages, effets et messages au serveur
export function creerCourse({ RAPIER, piste, coureurs, modeles, tours, graine = 1, essai = false, niveau = 'normal', dire = () => {} }) {
  const rand = hasard(graine), monde = new RAPIER.World({ x: 0, y: -G, z: 0 }); monde.timestep = PAS;
  const P = piste, fixe = monde.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const maille = (pos, idx, gr, opt = {}) => { const d = RAPIER.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setCollisionGroups(gr).setFriction(opt.f ?? 0.6).setRestitution(opt.r ?? 0); return monde.createCollider(d, fixe); };
  // le sol porte les objets ; les karts, eux, « flottent » dessus grâce à un rayon (voir plus bas)
  for (const m of P.morceaux) if (m.idx.length) maille(m.pos, m.idx, groupe(GR.sol, GR.objet));
  for (const t of P.tremplins) maille(t.pos, t.idx, groupe(GR.sol | GR.mur, GR.objet));
  { const pos = [], idx = []; for (const m of P.murs) { const q = pos.length / 3; pos.push(m.a[0], m.a[1] - 2, m.a[2], m.b[0], m.b[1] - 2, m.b[2], m.a[0], m.a[1] + 14, m.a[2], m.b[0], m.b[1] + 14, m.b[2]); idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } if (idx.length) maille(pos, idx, groupe(GR.mur, GR.kart | GR.objet), { f: 0, r: 0.25 }); }
  // cônes : de vrais objets, qu'on envoie valser
  const cones = P.cones.map((c) => {
    const b = monde.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, c.y + 0.5, c.z).setAngularDamping(1.2).setLinearDamping(0.3));
    monde.createCollider(RAPIER.ColliderDesc.cylinder(0.42, 0.34).setDensity(0.12).setFriction(0.7).setCollisionGroups(groupe(GR.objet, GR.sol | GR.mur | GR.kart | GR.objet)), b);
    return { b, dep: c, loin: 0 };
  });
  // boules géantes qui traversent la route
  const mobiles = P.mobiles.map((m, i) => {
    const b = monde.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(m.l.x, m.l.y + 1.5, m.l.z));
    monde.createCollider(RAPIER.ColliderDesc.ball(1.5).setRestitution(0.6).setFriction(0).setCollisionGroups(groupe(GR.objet, GR.kart | GR.objet)), b);
    return { b, m, r: 1.5, phase: i * 1.7, x: m.l.x, y: m.l.y + 1.5, z: m.l.z, lat: 0 };
  });
  const rayon = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), SOLG = groupe(GR.objet, GR.sol), MURG = groupe(GR.objet, GR.mur);
  function sonder(x, y, z, max) {
    rayon.origin.x = x; rayon.origin.y = y; rayon.origin.z = z; rayon.dir.x = 0; rayon.dir.y = -1; rayon.dir.z = 0;
    const h = monde.castRayAndGetNormal(rayon, max, true, undefined, SOLG); if (!h) return null;
    let n = h.normal; if (n.y < 0) n = { x: -n.x, y: -n.y, z: -n.z }; return { d: h.timeOfImpact, n };
  }

  // ─── Les karts ───
  const ordreGrille = coureurs.slice().sort((a, b) => (a.robot ? 0 : 1) - (b.robot ? 0 : 1) || rand() - 0.5);   // les joueurs partent derrière les robots
  if (!coureurs.some((c) => c.robot)) ordreGrille.sort(() => rand() - 0.5);
  const karts = ordreGrille.map((c, i) => {
    const recul = 6 + Math.floor(i / 2) * 5.2 + (i % 2) * 2.4, k0 = P.en(-recul / 2), o = (i % 2 ? 1 : -1) * k0.demi * 0.42, M = modeles[c.modele] || modeles.classique;
    const x = k0.x + k0.nx * o, z = k0.z + k0.nz * o, y = k0.y + HAUT;
    const b = monde.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).lockRotations().setCcdEnabled(true).setLinearDamping(0).setCanSleep(false));
    // capsule couchée dans le sens du kart
    const col = monde.createCollider(RAPIER.ColliderDesc.capsule(0.45, RAYON).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setMass(M.masse).setFriction(0).setRestitution(0.35).setCollisionGroups(groupe(GR.kart, GR.mur | GR.kart | GR.objet)), b);
    return {
      id: c.id, robot: !!c.robot, auto: !!c.robot, M, b, col, x, y, z, px: x, py: y, pz: z, cap: k0.cap, pcap: k0.cap, vx: 0, vy: 0, vz: 0, v: 0, vL: 0, volant: 0, gaz: 0, frein: false,
      i: P.a(k0.f), progres: -recul, tour: 0, debutTour: 0, meilleur: 0, fini: false, temps: 0, place: i + 1,
      sol: true, air: 0, n: { x: 0, y: 1, z: 0 }, solNom: 'asphalte', drift: null, turbo: 0, turboMax: 0, tete: 0, protege: 0, cale: 0, aspi: 0, aspiPause: 0, enAspi: false, depose: 0, pose: false, hors: 0, contre: 0,
      objet: null, roue: 0, roueId: null, aA: false, aB: false, aC: false, gazDepuis: null, parti: false, fiente: 0, pilote: creerPilote({ graine: graine + i * 31, niveau }), choc: 0, relance: 0, distRoue: 0,
    };
  });
  const parId = Object.fromEntries(karts.map((k) => [k.id, k]));
  const C = { karts, parId, cones, mobiles, savons: [], bouchons: [], mouettes: [], fientes: [], ondes: [], t: -DEPART, tours, essai, premier: 0, finie: false, meilleur: null, ordre: karts.map((k) => k.id), modeles };
  const heurts = {};

  function turbo(k, s, force = 1) { if (k.turbo < s) { k.turbo = s; k.turboMax = s; } k.v = Math.max(k.v, Math.min(VTURBO * 0.92, k.v + 5 * force)); dire('turbo', { k }); }
  function toupie(k, par) {
    if (k.protege > 0 || k.fini || k.tete > 0 || k.depose > 0) return false;
    k.tete = 1; k.protege = 2.4; k.drift = null; k.turbo = 0; dire('toupie', { k, par: par || null }); return true;
  }
  function deposer(k, eau) { if (k.depose > 0) return; k.depose = 1.5; k.pose = false; k.drift = null; k.turbo = 0; k.tete = 0; dire(eau ? 'plouf' : 'depose', { k }); }
  function utiliser(k) {
    const o = k.objet; if (!o) return; const fx = Math.cos(k.cap), fz = Math.sin(k.cap); dire('objet', { k, id: o.id });
    if (o.id === 'piment' || o.id === 'triple') turbo(k, o.id === 'triple' ? 1 : 1.6);
    else if (o.id === 'savon') { const x = k.x - fx * 2.4, z = k.z - fz * 2.4, h = sonder(x, k.y + 1, z, 8); C.savons.push({ x, z, y: h ? k.y + 1 - h.d : k.y - HAUT, de: k.id, ne: C.t, vie: 45 }); }
    else if (o.id === 'bouchon') { const v = 46; C.bouchons.push({ x: k.x + fx * 1.9, y: k.y, z: k.z + fz * 1.9, vx: fx * v, vz: fz * v, de: k.id, ne: C.t, vie: 2.6 }); }
    else if (o.id === 'klaxon') {
      C.ondes.push({ x: k.x, y: k.y, z: k.z, t: 0 });
      for (const a of karts) if (a !== k && Math.hypot(a.x - k.x, a.z - k.z) < 13 && Math.abs(a.y - k.y) < 5) toupie(a, k.id);
      const loin = (s) => Math.hypot(s.x - k.x, s.z - k.z) > 13; C.savons = C.savons.filter(loin); C.bouchons = C.bouchons.filter((s) => s.de === k.id || loin(s));
    } else if (o.id === 'mouette') { const c = C.ordre.map((id) => parId[id]).find((a) => a !== k && !a.fini); if (c) { C.mouettes.push({ x: k.x, y: k.y + 4, z: k.z, cible: c.id, de: k.id, vie: 9, cap: k.cap }); dire('mouette', { k, cible: c }); } }
    k.objet = o.id === 'triple' && o.reste > 1 ? { id: 'triple', reste: o.reste - 1 } : null; dire('main', { k });
  }

  // cmd : { x: volant -1…1, gaz, frein, a: dérapage, b: objet, c: replacer }
  function conduire(k, cmd, dt) {
    const a = !!cmd.a, b = !!cmd.b, c = !!cmd.c;
    if (C.t < 0) {
      if (a && k.gazDepuis == null) k.gazDepuis = C.t; if (!a) k.gazDepuis = null;
      k.gaz = cmd.gaz ? 1 : 0; k.volant += (borne(cmd.x || 0, -1, 1) - k.volant) * Math.min(1, dt * 9); k.b.setGravityScale(0, true); k.b.setLinvel({ x: 0, y: 0, z: 0 }, true); k.aA = a; k.aB = b; return;
    }
    if (!k.parti) {
      k.parti = true;
      if (k.robot) { if (rand() < 0.3) turbo(k, 0.7); } else if (k.gazDepuis != null && k.gazDepuis > -0.8) { turbo(k, 1.1); dire('canon', { k }); }
      else if (k.gazDepuis != null && k.gazDepuis < -1.9) { k.cale = 0.8; dire('cale', { k }); }
    }
    for (const q of ['protege', 'cale', 'turbo', 'fiente', 'choc', 'relance', 'aspiPause']) k[q] = Math.max(0, k[q] - dt);
    // ── où en est-on ?
    const S = P.situer(k.x, k.z, k.i); let d = S.i - k.i; if (d > P.N / 2) d -= P.N; if (d < -P.N / 2) d += P.N;
    k.i = S.i; k.progres += d * 2; k.solNom = S.sol; k.cote = S.cote; k.demi = S.p.demi; k.branche = S.branche;
    // filet de sécurité : là où il y a un mur, on ne passe jamais au travers
    { const s = Math.sign(S.cote), lim = S.p.demi + S.p.bord - RAYON, e = Math.abs(S.cote); if (!S.branche && e > lim + 0.15 && e < lim + 12 && P.aMur(S.i, s) && k.y > S.p.y - 3) { const r = (lim - e) * s; k.x += S.p.nx * r; k.z += S.p.nz * r; k.b.setTranslation({ x: k.x, y: k.y, z: k.z }, true); const v = k.b.linvel(), q = v.x * S.p.nx + v.z * S.p.nz; if (q * s > 0) k.b.setLinvel({ x: v.x - S.p.nx * q, y: v.y, z: v.z - S.p.nz * q }, true); S.hors = 0; } }
    // ── replacé sur la piste : chute, sortie, ou demande du joueur
    if (c && !k.aC && k.relance <= 0 && !k.fini) { k.relance = 3; deposer(k); }
    k.aC = c;
    if (k.depose > 0) {
      k.depose -= dt; k.b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (k.depose <= 0.75 && !k.pose) { const p = P.en(k.i), y = p.y + HAUT + 2.6; k.pose = true; k.b.setTranslation({ x: p.x, y, z: p.z }, true); k.x = k.px = p.x; k.y = k.py = y; k.z = k.pz = p.z; k.cap = k.pcap = p.cap; k.v = k.vL = k.vy = 0; k.hors = 0; }
      if (k.pose) k.b.setTranslation({ x: k.x, y: k.y, z: k.z }, true);
      if (k.depose <= 0) { k.depose = 0; k.protege = Math.max(k.protege, 1.2); }
      k.aA = a; k.aB = b; return;
    }
    const chute = k.y < S.p.y - 3.2; k.hors = S.hors > 1.2 && !chute ? k.hors + dt : 0;
    if (chute || k.hors > 1.2) { deposer(k, P.T.eau != null); return; }
    // ── objets
    if (k.roue > 0) { k.roue -= dt; if (k.roue <= 0) { k.roue = 0; k.objet = { id: k.roueId, reste: k.roueId === 'triple' ? 3 : 0 }; dire('main', { k, recu: true }); } }
    if (b && !k.aB && k.objet && k.tete <= 0 && !k.fini) utiliser(k);

    // ── sol sous le kart : un rayon vers le bas sert de suspension
    const h = sonder(k.x, k.y + 0.5, k.z, 6), haut = h ? h.d - 0.5 : 9, etait = k.sol;
    const f0x = Math.cos(k.cap), f0z = Math.sin(k.cap), vit = k.b.linvel();
    let vF = vit.x * f0x + vit.z * f0z, vL = -vit.x * f0z + vit.z * f0x, vy = vit.y;
    let vySol = 0; if (h) vySol = -(h.n.x * vit.x + h.n.z * vit.z) / h.n.y;
    // le kart quitte le sol si la route se dérobe plus vite qu'il ne tombe
    k.sol = !!h && (etait ? haut < HAUT + 0.3 && !(haut > HAUT + 0.05 && vySol < vy - 2.4) : haut <= HAUT + 0.02 && vy <= vySol + 0.5);
    if (k.sol && !etait) { const force = vySol - vy; if (k.air > 0.25) { dire('atterrit', { k, force, air: k.air }); if (k.saut && k.air > 0.45) { turbo(k, 0.6); } } k.saut = false; }
    if (!k.sol && etait && vy > 2.5) { k.saut = true; dire('saute', { k }); }
    k.air = k.sol ? 0 : k.air + dt;
    if (h) { const q = Math.min(1, dt * (k.sol ? 16 : 3)); k.n.x += (h.n.x - k.n.x) * q; k.n.y += (h.n.y - k.n.y) * q; k.n.z += (h.n.z - k.n.z) * q; }

    // ── commandes, avec un peu d'inertie dans la direction
    let cible = borne(cmd.x || 0, -1, 1); k.volant += borne(cible - k.volant, -dt * 7.5, dt * 7.5); let volant = k.volant;
    const gaz = !!cmd.gaz, frein = !!cmd.frein, S0 = SOLS[S.sol] || SOLS.asphalte, horsRoute = S0.vmax < 0.6; k.gaz = gaz ? 1 : 0; k.frein = frein;
    const rang = k.place - 1; let vm = VMAX * k.M.vmax * (k.robot ? k.pilote.vitesse(C, k) : 1 + Math.min(0.08, 0.015 * rang));
    vm *= k.turbo > 0 ? Math.max(S0.vmax, 0.85) : S0.vmax; if (k.fiente > 0) vm *= 0.6; if (k.fini) vm *= 0.62;
    if (k.turbo > 0) vm = Math.max(vm, horsRoute ? VMAX * 0.85 : VTURBO * k.M.vmax);
    let tourne = 0;
    if (k.tete > 0) { k.tete -= dt; const q = Math.exp(-2.6 * dt); vF *= q; vL *= q; k.spin = (k.spin || 0) + dt; if (k.tete <= 0) { k.tete = 0; k.spin = 0; } }
    else if (k.cale > 0) vF *= Math.exp(-6 * dt);
    else if (k.sol) {
      if (frein) vF = vF > 0.5 ? Math.max(0, vF - 34 * dt) : Math.max(-9, vF - 14 * dt);
      else if (gaz || k.turbo > 0) { if (vF < vm) vF = Math.min(vm, vF + (k.turbo > 0 ? 42 : 19 * k.M.acc * (1.12 - 0.72 * Math.max(0, vF) / vm)) * dt); else vF = Math.max(vm, vF - Math.max(S0.frein, 11) * dt); }
      else { const r = (horsRoute ? 16 : 7) * dt; vF = Math.abs(vF) < r ? 0 : vF - Math.sign(vF) * r; if (vF > vm) vF = Math.max(vm, vF - Math.max(S0.frein, 11) * dt); }
      vF -= borne((h.n.y < 1 ? -(h.n.x * f0x + h.n.z * f0z) / h.n.y : 0) * 6, -3, 3) * dt;      // la pente aide ou retient un peu
      // ── dérapage : bouton tenu en tournant, à bonne vitesse
      if (a && !k.drift && Math.abs(volant) > 0.28 && vF > 13 && !horsRoute) { k.drift = { sens: Math.sign(volant), charge: 0, niv: 0, t: 0 }; dire('derape', { k }); }
    }
    if (k.drift && k.tete <= 0) {
      const D = k.drift; D.t += dt;
      if (!a || vF < 9 || (horsRoute && k.sol)) { const n = a ? 0 : niveauDrift(D.charge); if (n) { turbo(k, TURBOS[n]); dire('boost', { k, n }); } k.drift = null; }
      else {
        const serre = (volant * D.sens + 1) / 2;                 // 0 : on contre-braque · 1 : on serre le virage
        tourne = D.sens * (0.5 + 1.42 * serre) * k.M.tour; if (k.sol) { D.charge = Math.min(3.4, D.charge + dt * (0.62 + 1.15 * serre)); vL -= D.sens * 13 * dt * (vF / VMAX); }
        const n = niveauDrift(D.charge); if (n > D.niv) { D.niv = n; dire('etincelles', { k, n }); }
      }
    }
    if (!k.drift && k.tete <= 0) { const vv = Math.abs(vF); tourne = volant * 1.62 * k.M.tour * Math.min(1, vv / 7) * (1 - 0.22 * Math.min(1, vv / VTURBO)) * (vF < -0.5 ? -1 : 1); }
    if (!k.sol) tourne *= 0.45;
    k.tourne = tourne; k.cap = angle(k.cap + tourne * dt);
    // ── adhérence : la vitesse latérale s'éteint plus ou moins vite selon le sol
    const f1x = Math.cos(k.cap), f1z = Math.sin(k.cap), wx = f0x * vF - f0z * vL, wz = f0z * vF + f0x * vL; let nF = wx * f1x + wz * f1z, nL = -wx * f1z + wz * f1x;
    if (k.sol) { const adh = k.tete > 0 ? 1.2 : k.drift ? Math.min(3, S0.adh) : S0.adh, perdu = Math.abs(nL); nL *= Math.exp(-adh * dt); const plus = (perdu - Math.abs(nL)) * 0.55; if (nF >= 0 && nF < vm) nF = Math.min(vm, nF + plus); else if (nF < 0) nF -= plus; }
    nF = borne(nF, -14, VTURBO * 1.08); nL = borne(nL, -20, 20); k.v = nF; k.vL = nL;
    // ── aspiration : rester dans le sillage d'un autre
    k.enAspi = false;
    if (nF > 20 && !k.fini && k.turbo <= 0 && k.aspiPause <= 0) for (const o of karts) { if (o === k || o.fini) continue; const ax = o.x - k.x, az = o.z - k.z, l = Math.hypot(ax, az); if (l > 2.4 && l < 12 && (ax * f1x + az * f1z) / l > 0.965 && Math.abs(o.y - k.y) < 2) { k.enAspi = true; break; } }
    k.aspi = k.enAspi ? k.aspi + dt : Math.max(0, k.aspi - dt * 2); if (k.aspi > 1.5) { k.aspi = 0; k.aspiPause = 5; turbo(k, 0.75); dire('aspiration', { k }); }
    // ── vitesse finale confiée à Rapier, qui gère murs, autres karts et objets
    const nx = f1x * nF - f1z * nL, nz = f1z * nF + f1x * nL;
    if (k.sol) { const pente = -(h.n.x * nx + h.n.z * nz) / h.n.y; vy = pente + (HAUT - haut) * 11; } else vy = Math.max(-34, vy - G * dt);
    k.vise = [nx, nz]; k.b.setGravityScale(0, true); k.b.setLinvel({ x: nx, y: vy, z: nz }, true); k.vy = vy;
    k.b.setRotation({ x: 0, y: Math.sin(-k.cap / 2), z: 0, w: Math.cos(-k.cap / 2) }, true);
    k.distRoue += nF * dt; k.aA = a; k.aB = b;
    // ── mauvais sens
    k.contre = Math.cos(k.cap - S.p.cap) < -0.35 && nF > 3 && !k.fini ? k.contre + dt : 0;
    // ── plaques turbo et caisses
    if (!k.fini && k.sol) {
      for (const t of P.turbos) if ((t.x - k.x) ** 2 + (t.z - k.z) ** 2 < t.r ** 2 && Math.abs(t.y - k.y) < 3 && k.turbo < 0.5) { turbo(k, 1); dire('plaque', { k }); }
    }
    if (!k.fini) for (const q of P.caisses) if (q.pause <= 0 && (q.x - k.x) ** 2 + (q.z - k.z) ** 2 < 2.4 && Math.abs(q.y - k.y) < 3) { q.pause = 5; dire('caisse', { k, q }); if (!k.objet && k.roue <= 0) { k.roue = 1.1; k.roueId = tirage(rang, karts.length, rand); } }
    // ── tours
    const L = P.longueur, tr = Math.floor(k.progres / L);
    if (!k.fini && tr > k.tour) {
      const lt = C.t - k.debutTour; k.tour = tr; k.debutTour = C.t;
      if (lt > 8 && (!k.meilleur || lt < k.meilleur)) k.meilleur = lt;
      if (lt > 8 && (!C.meilleur || lt < C.meilleur.s)) C.meilleur = { id: k.id, s: lt };
      if (!essai && tr >= tours) { k.fini = true; k.temps = C.t; k.drift = null; k.objet = null; k.roue = 0; k.place = karts.filter((o) => o.fini).length; dire('arrivee', { k }); }
      else dire('tour', { k, lt });
    }
  }

  function pas(entrees = {}) {
    const dt = PAS; C.t += dt;
    for (const m of mobiles) { m.lat = Math.sin(((C.t + m.phase) / m.m.periode) * Math.PI * 2); const o = m.lat * m.m.l.p.demi * 0.85, l = m.m.l; m.x = l.x + l.p.nx * o; m.z = l.z + l.p.nz * o; m.y = l.y + 1.5; m.b.setNextKinematicTranslation({ x: m.x, y: m.y, z: m.z }); }
    for (const k of karts) {
      k.px = k.x; k.py = k.y; k.pz = k.z; k.pcap = k.cap;
      const e = entrees[k.id], auto = k.robot || k.auto || k.fini || !e; conduire(k, auto ? k.pilote.commande(C, P, k, dt) : e, dt);
    }
    monde.step();
    for (const k of karts) {
      const p = k.b.translation(), v = k.b.linvel(); k.x = p.x; k.y = p.y; k.z = p.z; k.vx = v.x; k.vz = v.z;
      if (k.vise && C.t > 0 && k.depose <= 0) {
        const ex = v.x - k.vise[0], ez = v.z - k.vise[1], e = Math.hypot(ex, ez);
        if (e > 1.2) { if (e > 3.5 && k.choc <= 0) { k.choc = 0.4; dire('choc', { k, force: e, dx: ex / e, dz: ez / e }); } if (k.drift && e > 8) k.drift = null; }
      }
    }
    // qui a heurté qui (pour les vibrations)
    for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) { const a = karts[i], b = karts[j]; if (Math.abs(a.x - b.x) > 2.6 || Math.abs(a.z - b.z) > 2.6 || Math.abs(a.y - b.y) > 1.5) continue; if ((a.choc > 0.38 || b.choc > 0.38) && !(C.t - (heurts[i * 99 + j] || -9) < 0.6)) { heurts[i * 99 + j] = C.t; dire('heurt', { a, b }); } }
    if (C.t < 0) return;
    // ── savons, bouchons, mouettes
    const vifs = karts.filter((k) => !k.fini && k.depose <= 0);
    for (const s of C.savons) { s.vie -= dt; for (const k of vifs) if (!(k.id === s.de && C.t - s.ne < 1) && (k.x - s.x) ** 2 + (k.z - s.z) ** 2 < 1.9 && Math.abs(k.y - s.y) < 1.4 && toupie(k, k.id === s.de ? null : s.de)) s.vie = 0; }
    C.savons = C.savons.filter((s) => s.vie > 0);
    for (const c of C.bouchons) {
      c.vie -= dt; const l = Math.hypot(c.vx, c.vz), ux = c.vx / l, uz = c.vz / l; rayon.origin.x = c.x; rayon.origin.y = c.y; rayon.origin.z = c.z; rayon.dir.x = ux; rayon.dir.y = 0; rayon.dir.z = uz;
      const m = monde.castRayAndGetNormal(rayon, l * dt + 0.35, true, undefined, MURG);
      if (m) { const n = m.normal, q = 2 * (c.vx * n.x + c.vz * n.z); c.vx -= q * n.x; c.vz -= q * n.z; dire('rebond', { c }); } else { c.x += c.vx * dt; c.z += c.vz * dt; }
      const h = sonder(c.x, c.y + 1.2, c.z, 8); if (h) c.y += (c.y + 1.2 - h.d + 0.55 - c.y) * Math.min(1, dt * 14); else c.y -= 9 * dt;
      for (const k of vifs) if (c.vie > 0 && !(k.id === c.de && C.t - c.ne < 0.5) && (k.x - c.x) ** 2 + (k.z - c.z) ** 2 < 2 && Math.abs(k.y - c.y) < 1.8) { toupie(k, k.id === c.de ? null : c.de); c.vie = 0; }
      for (const s of C.savons) if (c.vie > 0 && (s.x - c.x) ** 2 + (s.z - c.z) ** 2 < 1.3) { s.vie = 0; c.vie = 0; }
    }
    C.bouchons = C.bouchons.filter((c) => c.vie > 0);
    for (const m of C.mouettes) {
      m.vie -= dt; const k = parId[m.cible]; if (!k || k.fini) { m.vie = 0; continue; }
      const dx = k.x - m.x, dy = k.y + 2.6 - m.y, dz = k.z - m.z, l = Math.hypot(dx, dy, dz), v = 62; m.cap = Math.atan2(dz, dx);
      if (l < 1.8) { toupie(k, m.de); C.fientes.push({ x: k.x, y: k.y - HAUT, z: k.z, r: 3.2, vie: 8 }); dire('fiente', { k }); m.vie = 0; } else { m.x += (dx / l) * v * dt; m.y += (dy / l) * v * dt; m.z += (dz / l) * v * dt; }
    }
    C.mouettes = C.mouettes.filter((m) => m.vie > 0);
    for (const f of C.fientes) { f.vie -= dt; for (const k of vifs) if (k.sol && (k.x - f.x) ** 2 + (k.z - f.z) ** 2 < f.r ** 2 && Math.abs(k.y - f.y) < 2) k.fiente = 0.2; }
    C.fientes = C.fientes.filter((f) => f.vie > 0);
    for (const o of C.ondes) o.t += dt; C.ondes = C.ondes.filter((o) => o.t < 0.5);
    for (const q of P.caisses) q.pause = Math.max(0, q.pause - dt);
    // les cônes reviennent à leur place après un moment
    for (const c of cones) { const p = c.b.translation(), d = Math.hypot(p.x - c.dep.x, p.z - c.dep.z); c.loin = d > 0.8 || p.y < c.dep.y - 2 ? c.loin + dt : 0; if (c.loin > 7) { c.loin = 0; c.b.setTranslation({ x: c.dep.x, y: c.dep.y + 0.5, z: c.dep.z }, true); c.b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); c.b.setLinvel({ x: 0, y: 0, z: 0 }, true); c.b.setAngvel({ x: 0, y: 0, z: 0 }, true); } }
    // ── classement en direct
    const l = karts.slice().sort((a, b) => (a.fini && b.fini ? a.temps - b.temps : a.fini ? -1 : b.fini ? 1 : b.progres - a.progres)); C.ordre = l.map((k) => k.id); l.forEach((k, i) => { k.place = i + 1; });
  }
  return Object.assign(C, { pas, turbo, toupie, deposer, detruire() { monde.free(); } });
}
