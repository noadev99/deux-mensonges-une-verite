// Une vraie partie de bout en bout : le téléphone conduit (inclinaison + boutons) jusqu'au podium.
//   node tests/kart-partie.mjs [circuit] [joueurs] [dossier de captures]
import { banc } from './kart-banc.mjs';
const [, , circuit = 'parc', nj = '1', dossier = ''] = process.argv, w = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await banc({ port: 3200 + ['parc', 'epingles', 'port', 'huit'].indexOf(circuit) * 10 + Number(nj), joueurs: ['Noé', 'Léa', 'Max', 'Zoé', 'Tom', 'Ana'].slice(0, +nj), options: { circuit } }), photo = (p, n) => dossier && p.screenshot({ path: `${dossier}/partie-${circuit}-${nj}-${n}.png` });
let ok = true; const dit = (c, t) => { ok &&= !!c; console.log(c ? '✅' : '❌', t); };
try {
  await b.suivant(); await b.ec.waitForFunction(() => window.__kart?._debug.J, null, { timeout: 30000 }); for (const t of b.tel) await t.getByRole('button', { name: /prêt/ }).click({ timeout: 4000, force: true }); await b.h.waitForFunction(() => UI.state.game.phase === 'play' && !UI.state.game.practice, null, { timeout: 9000 });
  dit(true, 'l\'essai se termine quand tout le monde est prêt'); await b.ec.waitForFunction(() => { const J = __kart._debug.J; return J && !J.course.essai && J.course.t > -0.5; }, null, { timeout: 20000 });
  for (const t of b.tel) { await b.appui(t, 'a', true); await b.appui(t, 'g', true); } await w(700); for (const t of b.tel) await b.appui(t, 'a', false);
  const t0 = Date.now(); let i = 0, derape = {}, turbos = 0, objets = 0; const fini = {};
  while (Date.now() - t0 < 170000) {
    // chaque joueur regarde la route devant lui et penche son téléphone
    const v = await b.ec.evaluate(() => { const J = window.__kart?._debug.J, S = UI.state.game; if (!J || S.phase !== 'play') return null; const { P, course: C } = J; return J.humains.map((id) => { const k = C.parId[id], p = P.en(k.i + Math.round((9 + k.v * 0.42) / 2)), a = Math.atan2(p.z - k.z, p.x - k.x) - k.cap; return { a: Math.atan2(Math.sin(a), Math.cos(a)), v: k.v, d: !!k.drift, niv: k.drift?.niv || 0, tb: k.turbo > 0, o: !!k.objet, fini: k.fini }; }); });
    if (!v) break; if (v.every((x) => x.fini) && !fini.ok) { fini.ok = 1; await w(1500); await photo(b.ec, 'arrivee'); await photo(b.h, 'tel-arrivee'); }
    await Promise.all(v.map(async (k, n) => { const T = b.tel[n]; if (k.fini) return; await T.evaluate((d) => window.pencher(d), Math.max(-30, Math.min(30, k.a * 75))); const veut = k.d ? Math.sign(k.a) === derape[n] && Math.abs(k.a) > 0.08 && k.niv < 3 : Math.abs(k.a) > 0.4 && k.v > 16; if (veut !== !!derape[n]) { derape[n] = veut ? Math.sign(k.a) || 1 : 0; await b.appui(T, 'a', veut); } if (k.tb) turbos++; if (k.o && Math.random() < 0.08) { objets++; await b.appui(T, 'b', true); await w(60); await b.appui(T, 'b', false); } }));
    if (++i % 130 === 0) await photo(b.ec, `course${i / 130}`); await w(45);
  }
  await b.h.waitForFunction(() => UI.state.game.phase === 'roundEnd', null, { timeout: 60000 }); const g = await b.etat(), r = g.result; const nom = (id) => g.robots.find((x) => x.id === id)?.nom || 'JOUEUR ' + (g.participants.indexOf(id) + 1);
  console.log(r.ranking.map((id, n) => `${n + 1}. ${nom(id)} ${r.times[id] ? (r.times[id] / 1000).toFixed(1) + ' s' : '—'} ${r.gains[id] ? '+' + r.gains[id].total : ''}`).join('\n')); dit(g.participants.every((id) => r.times[id]), 'tous les joueurs ont franchi la ligne'); dit(turbos > 0, `turbos obtenus (${turbos} relevés), objets lancés : ${objets}`); dit(r.ranking.length >= 6, 'les robots sont dans le classement'); dit(Object.keys(g.scores).every((id) => g.participants.includes(id)), 'les robots ne marquent pas de points');
  await w(500); await photo(b.ec, 'resultat'); await photo(b.h, 'tel-resultat'); await b.suivant(); await b.h.waitForFunction(() => UI.state.game?.phase === 'end' || UI.state.phase !== 'playing', null, { timeout: 5000 }); await w(700); await photo(b.ec, 'podium'); dit(!(await b.ec.locator('.kt-ecran').count()), 'l\'écran 3D est bien refermé'); dit(!b.erreurs.filter((e) => /\[error\]|:/.test(e) && !/WebSocket|400/.test(e)).length, 'aucune erreur');
} catch (e) { ok = false; console.log('❌', e.message); } if (b.erreurs.length) console.log(b.erreurs.slice(0, 6)); await b.fin(); process.exit(ok ? 0 : 1);
