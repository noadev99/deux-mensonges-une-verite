// iPhone : le texte tapé (pseudo, code) doit être oublié avant un jeu à mouvement, sinon Safari affiche « Annuler Saisie » quand on secoue.
import { webkit, devices } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const port = 3198, url = `http://localhost:${port}`, srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
let nav;
try {
  await new Promise((r) => setTimeout(r, 900)); nav = await webkit.launch();
  await Promise.all(['golf', 'drapeau', 'duel', 'funambule', 'buzzer'].map(async (jeu) => {
    const tel = []; let code;
    for (const nom of ['Noé', 'Léa', 'Tom']) {
      const p = await (await nav.newContext({ ...devices['iPhone 13'] })).newPage(); p.charges = 0; p.on('load', () => p.charges++); tel.push(p);
      await p.goto(code ? `${url}/?salon=${code}` : url); await p.locator('#name').click(); await p.keyboard.type(nom);
      await p.getByRole('button', { name: code ? /rejoindre|entrer/i : /cr[ée]er/i }).first().click(); await p.waitForFunction(() => UI.state?.code); code = await p.evaluate(() => UI.state.code);
    }
    const ec = await (await nav.newContext()).newPage(); await ec.goto(`${url}/?ecran=${code}`); const h = tel[0]; await h.waitForFunction(() => UI.state.tv);
    const annulable = () => Promise.all(tel.map((p) => p.evaluate(() => document.queryCommandEnabled('undo')))), avant = await annulable(), ids = await Promise.all(tel.map((p) => p.evaluate(() => UI.state.you)));
    await h.evaluate((j) => UI.emit('selectGame', j), jeu); await h.waitForFunction((j) => UI.state.gameId === j, jeu); await h.evaluate(() => UI.emit('startGame'));
    await new Promise((r) => setTimeout(r, 3500)); await Promise.all(tel.map((p) => p.waitForFunction(() => UI.state?.phase === 'playing')));
    const apres = await annulable(), charges = tel.map((p) => p.charges), etat = await h.evaluate(() => ({ phase: UI.state.game.phase, hote: UI.state.hostId, la: UI.state.players.filter((p) => p.connected).length }));
    console.log(jeu, JSON.stringify({ avant, apres, charges, etat: etat.phase, connectes: etat.la }));
    assert.deepEqual(await Promise.all(tel.map((p) => p.evaluate(() => UI.state.you))), ids); assert.equal(etat.hote, ids[0]); assert.equal(etat.la, 3);
    assert.deepEqual(charges, jeu === 'buzzer' ? [1, 1, 1] : [2, 2, 2]); if (jeu !== 'buzzer') { assert.deepEqual(apres, [false, false, false]); assert.equal(etat.phase, 'intro'); }
  }));
  console.log('✔ texte oublié, chacun a gardé sa place');
} catch (e) { console.log('✖', e.message); process.exitCode = 1; } finally { await nav?.close(); srv.kill(); }
