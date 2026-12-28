// Banc d'essai : serveur local + écran + téléphones simulés (capteurs compris) dans Chrome.
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';

// Dans la page du téléphone : fabrique les mesures d'un swing et les envoie comme de vrais événements.
function simulateur() {
  const RAD = Math.PI / 180, mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0))), T = (A) => A[0].map((_, j) => A.map((r) => r[j]));
  const rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  let geste = null;
  const angle = (t) => { if (!geste) return 0; const u = t - geste.t0, { A, T1, B } = geste; if (u < 0.8) return 0; if (u < 1.7) return A * (0.5 - 0.5 * Math.cos(((u - 0.8) / 0.9) * Math.PI)); if (B && u < 2.7) return (A + B) / 2 + ((A - B) / 2) * Math.cos((u - 1.7) * Math.PI); const H = B || A, k = (u - (B ? 3 : 1.7)) / T1; if (k < 0) return H; return k < 2 ? H * Math.cos((k * Math.PI) / 2) : -H * Math.max(0, 1 - (k - 2)); };   // B : on redescend le club à B degrés avant de frapper
  const tors = (t) => (geste ? geste.tw * Math.min(1, Math.max(0, t - geste.t0 - 0.8)) : 0);
  const pose = (t) => mul(ry(0.7), mul(rz(angle(t) * RAD), mul(rx(0.5), mul(rx(Math.PI), ry(0.4 + tors(t) * RAD)))));
  setInterval(() => {
    const t = performance.now() / 1000, e = 1e-4, R = pose(t), R2 = pose(t + e), W = mul(T(R), R2).map((r, i) => r.map((v, j) => (v - (i === j ? 1 : 0)) / e)), g = [0, 1, 2].map((i) => R[1][i] * 9.81), n = () => (Math.random() - 0.5) * 0.05;
    const ev = new Event('devicemotion'); Object.assign(ev, { accelerationIncludingGravity: { x: g[0] + n(), y: g[1] + n(), z: g[2] + n() }, rotationRate: { alpha: W[2][1] / RAD + n(), beta: W[0][2] / RAD + n(), gamma: W[1][0] / RAD + n() }, interval: 16 }); window.dispatchEvent(ev);
  }, 16);
  const zone = (type) => document.querySelector('.gf-zone')?.dispatchEvent(new PointerEvent(type, { pointerId: 7, bubbles: true, cancelable: true, clientX: 200, clientY: 600 }));
  window.swing = ({ A = 100, T1 = 0.28, tw = 0, B = 0 } = {}) => new Promise((ok) => { zone('pointerdown'); geste = { t0: performance.now() / 1000, A, T1, tw, B }; setTimeout(() => { zone('pointerup'); geste = null; ok(); }, (0.8 + 0.9 + (B ? 1.3 : 0) + T1 * 3.2) * 1000 + 150); });
}
export async function banc({ port = 3199, joueurs = ['Noé'], taille = { width: 1280, height: 720 }, tactile = false, qualite = '', parcours = 'campagne' } = {}) {
  const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: port }, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const url = `http://localhost:${port}`, erreurs = [], tel = [];
  const suivre = (p, n) => { p.on('pageerror', (e) => erreurs.push(`${n} : ${e.message}`)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|GPU stall|favicon/.test(m.text() + m.location().url)) erreurs.push(`${n} [${m.type()}] ${m.text().slice(0, 600)} ${m.location().url}`); }); return p; };
  let code;
  for (const nom of joueurs) {
    const c = await nav.newContext({ ...devices['Pixel 7'] }), p = suivre(await c.newPage(), nom); if (!tactile) await p.addInitScript(simulateur);
    await p.goto(code ? `${url}/?salon=${code}` : url); tel.push(p);
    await p.locator('input').first().fill(nom);
    if (!code) { await p.getByRole('button', { name: /cr[ée]er/i }).first().click(); await p.waitForFunction(() => UI.state?.code); code = await p.evaluate(() => UI.state.code); }
    else { await p.getByRole('button', { name: /rejoindre|entrer/i }).first().click(); await p.waitForFunction(() => UI.state?.code); }
  }
  const ec = suivre(await (await nav.newContext({ viewport: taille })).newPage(), 'écran'); await ec.goto(`${url}/?ecran=${code}${qualite === '' ? '' : `&qualite=${qualite}`}`); await tel[0].waitForFunction(() => UI.state.tv);
  const h = tel[0];
  await h.evaluate(() => { UI.emit('selectGame', 'golf'); }); await h.waitForFunction(() => UI.state.gameId === 'golf'); await h.evaluate((p) => UI.emit('setOption', { key: 'parcours', value: p }), parcours); await h.waitForFunction((p) => UI.state.options?.parcours === p, parcours); await h.evaluate(() => UI.emit('startGame')); await h.waitForFunction(() => UI.state.phase === 'playing' && UI.state.game?.phase === 'intro');
  return { srv, nav, ec, tel, h, code, erreurs, etat: () => h.evaluate(() => UI.state.game), suivant: () => h.evaluate(() => UI.send('next', undefined)), async fin() { await nav.close(); srv.kill(); } };
}
