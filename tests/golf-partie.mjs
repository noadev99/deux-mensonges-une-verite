// Partie complète à 2 joueurs, du practice au podium : npm run test:golf:partie (une à deux minutes)
// Un autre parcours : node tests/golf-partie.mjs lune 3198
import assert from 'node:assert/strict';
import { banc } from './golf-banc.mjs';
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await banc({ port: +(process.argv[3] || 3197), parcours: process.argv[2] || 'campagne', joueurs: ['Noé', 'Léa'], tactile: true, qualite: 0, taille: { width: 960, height: 540 } }), t0 = Date.now();
const S = { driver: 260, bois: 215, fer: 160, wedge: 90 }, F = { rough: 0.82, bois: 0.7, bunker: 0.9 }, coups = {}, vus = { eau: 0, dehors: 0, dedans: 0 };
try {
  await b.suivant(); await b.ec.waitForFunction(() => window.__golf, null, { timeout: 20000 }); await w(500);
  await Promise.all(b.tel.map((p, i) => p.evaluate((x) => UI.send('swing', x), { club: ['driver', 'fer', 'wedge'][i], power: 0.8, face: 0, loft: 0, aim: 0 })));
  await b.ec.waitForFunction(() => Object.values(UI.state.game.balles).every((x) => x.dernier), null, { timeout: 20000 });
  await Promise.all(b.tel.map((p) => p.evaluate(() => UI.send('ready')))); await b.h.waitForFunction(() => UI.state.game.round === 1);
  // on accélère le temps de l'écran pour aller plus vite : la physique garde son pas
  await b.ec.evaluate(() => { const r = window.requestAnimationFrame.bind(window), k = 5; let d = null, v = 0; window.requestAnimationFrame = (f) => r((t) => { if (d != null && t !== d) v += (t - d) * k; if (d == null) v = t; d = t; f(v); }); });
  let dernier = 0;
  while (Date.now() - t0 < 240000) {
    const g = await b.etat();
    if (g.phase === 'end') break;
    if (g.phase === 'roundEnd') { console.log(`trou ${g.round} :`, g.result.lignes.map((l) => l.coups).join(' '), `en ${Math.round((Date.now() - t0) / 1000)} s`); assert.equal(g.result.lignes.length, 2); await b.suivant(); await w(300); continue; }
    const id = g.tour, B = g.balles[id], v = id && g.vols[id];
    if (!id || v || B.fini) { if (v?.fini && v.id !== dernier) { dernier = v.id; for (const k in vus) if (B.dernier?.[k]) vus[k]++; } await w(60); continue; }
    const p = b.tel[g.players.indexOf(id)], club = B.sol === 'green' ? 'putter' : B.sol === 'bunker' ? 'wedge' : ['wedge', 'fer', 'bois', 'driver'].find((c) => S[c] * (F[B.sol] || 1) >= B.dist) || (B.sol === 'depart' ? 'driver' : 'bois');
    const power = club === 'putter' ? (B.dist * 1.15 + 0.3) / Math.max(5, Math.min(40, B.dist * 1.7 + 1)) : B.dist / S[club] / (F[B.sol] || 1);
    await p.evaluate((x) => UI.send('swing', x), { club, power: Math.min(1, power * (0.93 + Math.random() * 0.12)), face: (Math.random() - 0.5) * 5, loft: 0, aim: 0 }); coups[id] = (coups[id] || 0) + 1; await w(80);
  }
  const g = await b.etat(); assert.equal(g.phase, 'end', `bloqué en ${g.phase} trou ${g.round}`);
  assert.ok(vus.dedans >= 2, 'trop peu de balles rentrées'); assert.equal(await b.ec.evaluate(() => document.querySelectorAll('.gf-ecran').length), 0, 'la 3D doit être fermée au podium');
  assert.deepEqual(b.erreurs.filter((e) => !/WebSocket|socket\.io/.test(e)), []);
  console.log('✔ partie complète', process.argv[2] || 'campagne', JSON.stringify({ scores: Object.values(g.scores), vus, trophées: g.awards.map((a) => a.title), secondes: Math.round((Date.now() - t0) / 1000) }));
} catch (e) { console.error('✖', e.message, b.erreurs.slice(0, 5)); process.exitCode = 1; }
await b.fin(); process.exit();
