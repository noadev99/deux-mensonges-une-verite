// 🏎️ Les adversaires : ils voient la piste devant eux, freinent, dérapent, doublent, et se trompent parfois.
import { hasard } from '../parcours/piste.js';
import { niveauDrift } from './monde.js';
const NIVEAUX = {
  facile: { v: 0.86, erreur: 0.5, objet: 5, drift: 0.35, marge: 1.02 },
  normal: { v: 0.94, erreur: 0.3, objet: 3, drift: 0.75, marge: 1.15 },
  difficile: { v: 1.0, erreur: 0.12, objet: 1.6, drift: 1, marge: 1.25 },
};
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function creerPilote({ graine, niveau }) {
  const R = hasard(graine + 5), N = NIVEAUX[niveau] || NIVEAUX.normal, talent = 0.975 + R() * 0.05;
  let prochaine = 5 + R() * 9, faute = 0, ecart = 0, decal = (R() - 0.5) * 0.5, change = 0, attente = 0, bloque = 0, recule = 0, derape = false, veut = 0, vers = null, prend = R() < 0.35;
  return {
    // un petit coup de pouce si les joueurs sont loin devant, et l'inverse
    vitesse(C, k) { let j = -1e9; for (const o of C.karts) if (!o.robot && o.progres > j) j = o.progres; const e = j < -1e8 ? 0 : borne((j - k.progres) / 900, -0.07, 0.07); return N.v * talent * (1 + e); },
    commande(C, P, k, dt) {
      if (C.t < 0) return { x: 0, gaz: C.t > -0.5 };
      const v = Math.max(0, k.v), devant = 7 + v * 0.5; let i = k.i + devant / 2, p = P.en(i);
      // erreur de temps en temps : trajectoire ratée ou freinage trop tardif
      prochaine -= dt; if (prochaine < 0 && !k.fini) { prochaine = (7 + R() * 14) / (0.4 + N.erreur); faute = 0.5 + R() * 0.7; ecart = (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5) * N.erreur * 2; }
      faute = Math.max(0, faute - dt);
      change -= dt; if (change < 0) { change = 2 + R() * 4; decal = (R() - 0.5) * 0.6; }
      let lat = borne(p.ligne + decal * 0.55 + (faute ? ecart : 0), -0.8, 0.8);
      // raccourci : certains robots l'essaient
      for (const b of P.branches) { const n = (b.i0 - k.i + P.N) % P.N; if (n < 10 && n > 6) prend = R() < 0.35; }
      let cible = null; const br = P.branches.find((b) => { const d = (k.i - b.i0 + P.N) % P.N, t = (b.i1 - b.i0 + P.N) % P.N; return prend && (d < t - 4 || d > P.N - 8); });
      if (br) { let m = 0, dm = 1e9; br.pts.forEach((q, j) => { const d = (q.x - k.x) ** 2 + (q.z - k.z) ** 2; if (d < dm) { dm = d; m = j; } }); cible = br.pts[Math.min(br.pts.length - 1, m + Math.round(devant / 2.4))]; lat = 0; }
      // obstacles et karts plus lents devant : on se décale
      if (!br) {
        const fx = Math.cos(k.cap), fz = Math.sin(k.cap), gene = (x, z, y, r, vit = 0) => {
          const dx = x - k.x, dz = z - k.z, av = dx * fx + dz * fz, co = -dx * fz + dz * fx; if (av < 0.5 || av > 6 + (v - vit) * 1.1 + 4 || Math.abs(co) > r + 1.1 || Math.abs(y - k.y) > 3) return;
          lat += (co > 0 ? -1 : 1) * (r + 1.7 - Math.abs(co)) / p.demi;
        };
        for (const m of C.mobiles) gene(m.x, m.z, m.y, 1.9); for (const s of C.savons) gene(s.x, s.z, s.y, 0.8); for (const f of C.fientes) gene(f.x, f.z, f.y, 2.4);
        for (const o of C.karts) if (o !== k && o.v < v + 1) gene(o.x, o.z, o.y, 0.9, o.v);
        if (!k.objet && k.roue <= 0) for (const q of P.caisses) { const n = (q.i - k.i + P.N) % P.N; if (q.pause <= 0 && n > 2 && n < 16) { if (vers !== q.i) { vers = q.i; veut = [-0.66, -0.22, 0.22, 0.66][Math.floor(R() * 4)]; } lat = veut; break; } }
        for (const t of P.tremplins) { const n = (P.a(t.f) - k.i + P.N) % P.N, bord = t.lat - t.large / 2 / p.demi, bd = t.lat + t.large / 2 / p.demi; if (n < 14 && lat > bord - 0.2 && lat < bd + 0.2) lat = t.lat; }
      }
      lat = borne(lat, -0.86, 0.86);
      const x = cible ? cible.x : p.x + p.nx * lat * p.demi, z = cible ? cible.z : p.z + p.nz * lat * p.demi, da = angle(Math.atan2(z - k.z, x - k.x) - k.cap);
      // vitesse possible dans ce qui arrive
      let vmax = 99, tourne = 0; for (let j = 2; j < 6 + v * 0.75; j += 2) { const c = Math.abs(P.en(k.i + j).courbe); if (c > 0.012) vmax = Math.min(vmax, (1.32 * N.marge) / c + j * 0.75); if (j < 12) tourne = Math.max(tourne, c); }
      const cmd = { x: borne(da * 2.6, -1, 1), gaz: v < vmax || !!faute, frein: v > vmax + 4 && !faute && !k.drift };
      // dérapage dans les longs virages
      if (!derape && !br && Math.abs(da) > 0.2 && tourne > 0.026 && v > 17 && k.solNom === 'asphalte' && R() < N.drift * dt * 7) derape = true;
      if (derape && (tourne < 0.014 || (k.drift && (Math.sign(da) !== k.drift.sens && Math.abs(da) > 0.12)) || (k.drift && niveauDrift(k.drift.charge) >= 2 && Math.abs(da) < 0.1))) derape = false;
      cmd.a = derape;
      // objets : pas tout de suite, et au bon moment
      if (k.objet && !k.fini) { attente += dt; if (attente > N.objet) { const o = k.objet.id, tout = tourne < 0.02; const bon = o === 'piment' || o === 'triple' ? tout : o === 'bouchon' ? C.karts.some((q) => q !== k && q.progres > k.progres && q.progres - k.progres < 45) && tout : o === 'klaxon' ? C.karts.some((q) => q !== k && Math.hypot(q.x - k.x, q.z - k.z) < 9) : true; if (bon || attente > N.objet + 8) { cmd.b = true; attente = N.objet * 0.6 * R(); } } } else attente = 0;
      // coincé : marche arrière, puis replacé sur la piste
      bloque = Math.abs(k.v) < 2 && k.depose <= 0 && k.tete <= 0 && k.cale <= 0 ? bloque + dt : Math.max(0, bloque - dt * 3);
      if (recule > 0) { recule -= dt; cmd.gaz = false; cmd.frein = true; cmd.a = false; cmd.x = -cmd.x; } else if (bloque > 1.1) { recule = 0.9; }
      if (bloque > 3.2 || k.contre > 2.5) { cmd.c = !k.aC; bloque = 0; }
      return cmd;
    },
  };
}
