// 🖱️ L'écran partagé (ordinateur, télé) commande le salon : choisir, lancer, commencer, quitter, rejouer. Un inconnu ou un simple joueur, non.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), PORT = 3590 + (process.pid % 300), attendre = (ms) => new Promise((r) => setTimeout(r, ms)); const GAMES = req('../games/index.js');
let io; try { io = req('socket.io-client').io; } catch { io = null; }
// petit client Socket.IO sans dépendance : le protocole tient en quelques lignes sur WebSocket
function client() {
  if (io) { const s = io(`http://localhost:${PORT}`, { transports: ['websocket'] }), c = { etat: null, emit: (...a) => s.emit(...a), fermer: () => s.close(), recus: {} }; s.on('state', (e) => { c.etat = e; }); s.onAny((n, d) => { c.recus[n] = d; }); return c; }
  const ws = new WebSocket(`ws://localhost:${PORT}/socket.io/?EIO=4&transport=websocket`), c = { etat: null, recus: {}, file: [], pret: false, emit(...a) { const m = `42${JSON.stringify(a)}`; if (c.pret) ws.send(m); else c.file.push(m); }, fermer: () => ws.close() };
  ws.onmessage = ({ data }) => { if (data[0] === '0') ws.send('40'); else if (data === '2') ws.send('3'); else if (data.startsWith('40')) { c.pret = true; c.file.splice(0).forEach((m) => ws.send(m)); } else if (data.startsWith('42')) { const [n, d] = JSON.parse(data.slice(2)); c.recus[n] = d; if (n === 'state') c.etat = d; } }; return c;
}
const jusque = async (f, t = 4000) => { const a = Date.now(); while (Date.now() - a < t) { if (f()) return true; await attendre(15); } return false; };
let srv; test.before(async () => { srv = spawn('node', ['server.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT }, stdio: 'ignore' }); for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/api/ping`); break; } catch { await attendre(100); } } }); test.after(() => srv.kill());
async function salon(n) { const e = client(); e.emit('createScreen'); await jusque(() => e.etat); const code = e.etat.code, J = []; for (let i = 0; i < n; i++) { const j = client(); j.emit('join', { name: `J${i}`, code }); await jusque(() => j.etat); J.push(j); } await jusque(() => e.etat.players.length === n); return { e, J, code, fin() { e.fermer(); J.forEach((j) => j.fermer()); } }; }

test('dans chaque jeu, l\'écran choisit, lance, passe les règles et revient au salon', async () => {
  const { e, fin } = await salon(4), rates = [];
  for (const g of Object.values(GAMES)) { if (g.minPlayers > 4 || g.maxPlayers < 4) continue; e.emit('selectGame', g.id); if (!await jusque(() => e.etat.gameId === g.id)) { rates.push(`${g.id} choisir`); continue; } e.emit('startGame'); if (!await jusque(() => e.etat.phase === 'playing')) { rates.push(`${g.id} lancer`); continue; }
    if (e.etat.game.phase === 'intro') { e.emit('action', { type: 'next', v: e.etat.v }); if (!await jusque(() => e.etat.game?.phase !== 'intro')) rates.push(`${g.id} commencer`); } e.emit('toLobby'); if (!await jusque(() => e.etat.phase === 'lobby')) rates.push(`${g.id} quitter`); }
  fin(); assert.deepEqual(rates, []);
});
test('l\'écran ne joue pas à la place des gens, et un simple joueur ne peut pas arrêter la partie', async () => {
  const { e, J, fin } = await salon(3); e.emit('selectGame', 'manoir'); await jusque(() => e.etat.gameId === 'manoir'); e.emit('startGame'); await jusque(() => e.etat.phase === 'playing'); J[1].emit('toLobby'); await attendre(150); assert.equal(e.etat.phase, 'playing');
  e.emit('action', { type: 'next' }); await jusque(() => e.etat.game.practice); e.emit('action', { type: 'next' }); await jusque(() => e.etat.game.phase === 'roles'); e.emit('action', { type: 'next' }); await attendre(200); assert.equal(e.etat.game.phase, 'roles', 'une fois la partie lancée, seul le téléphone de l\'hôte fait avancer');
  const x = client(); x.emit('toLobby'); x.emit('startGame'); await attendre(200); assert.equal(e.etat.phase, 'playing'); x.fermer(); J[0].emit('toLobby'); assert.ok(await jusque(() => e.etat.phase === 'lobby'), 'l\'hôte garde la main'); fin();
});
test('l\'écran règle les voix ; un salon vide ne se lance pas', async () => { const { e, fin } = await salon(2); e.emit('setVoix', { on: false, st: true, vol: 0.4 }); assert.ok(await jusque(() => e.etat.voix?.on === false && e.etat.voix.vol === 0.4)); fin(); const v = client(); v.emit('createScreen'); await jusque(() => v.etat); v.emit('startGame'); await attendre(200); assert.equal(v.etat.phase, 'lobby'); v.fermer(); });
