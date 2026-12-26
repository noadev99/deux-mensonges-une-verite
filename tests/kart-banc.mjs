// Banc d'essai du karting : serveur local + écran + téléphones simulés (inclinaison comprise) dans Chrome.
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
// dans la page du téléphone : window.pencher(degrés) comme si on tournait le volant (positif = à droite)
export function simulateur(ios = false) {
  let deg = 0, a = 0, avant = 0, permis = !ios; const s = ios ? -1 : 1; window.pencher = (d) => { deg = d; };
  if (ios) { window.DeviceMotionEvent = class extends Event {}; window.DeviceMotionEvent.requestPermission = async () => { permis = true; return 'granted'; }; window.DeviceOrientationEvent = class extends Event {}; window.DeviceOrientationEvent.requestPermission = async () => 'granted'; Object.defineProperty(screen, 'orientation', { value: undefined, configurable: true }); Object.defineProperty(window, 'orientation', { get: () => (innerWidth > innerHeight ? 90 : 0), configurable: true }); }
  setInterval(() => { if (!permis) return; avant = a; a += Math.max(-6, Math.min(6, (deg - a) * 0.35)); const v = (a - avant) / 0.016, r = (a * Math.PI) / 180, g = 9.81 * s, n = () => (Math.random() - 0.5) * 0.12, h = [Math.cos(r) * 0.8, Math.sin(r), Math.cos(r) * 0.6]; const e = new Event('devicemotion'); Object.assign(e, { accelerationIncludingGravity: { x: h[0] * g + n(), y: h[1] * g + n(), z: h[2] * g + n() }, rotationRate: { alpha: 0.6 * v + n(), beta: n(), gamma: -0.8 * v + n() }, interval: 16 }); window.dispatchEvent(e); }, 16);
}
export async function banc({ port = 3198, joueurs = ['Noé'], taille = { width: 1280, height: 720 }, qualite = '', options = {}, avant = null, url = `http://localhost:${port}` } = {}) {
  const local = url.includes('localhost'), srv = local ? spawn('node', ['server.js'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, PORT: port }, stdio: 'ignore' }) : { kill() {} }; if (local) await new Promise((r) => setTimeout(r, 900));
  const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const erreurs = [], tel = [], suivre = (p, n) => { p.on('pageerror', (e) => erreurs.push(`${n} : ${e.message} ${e.stack?.split('\n')[1] || ''}`)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|GPU stall|favicon/.test(m.text() + m.location().url)) erreurs.push(`${n} [${m.type()}] ${m.text().slice(0, 600)}`); }); return p; };
  let code; const iw = devices['Pixel 7 landscape'];
  for (const nom of joueurs) {
    const p = suivre(await (await nav.newContext({ ...iw })).newPage(), nom); await p.addInitScript(simulateur, false); await p.goto(code ? `${url}/?salon=${code}` : url); tel.push(p); await p.locator('input').first().fill(nom);
    if (!code) { await p.getByRole('button', { name: /cr[ée]er/i }).first().click(); await p.waitForFunction(() => UI.state?.code); code = await p.evaluate(() => UI.state.code); } else { await p.getByRole('button', { name: /rejoindre|entrer/i }).first().click(); await p.waitForFunction(() => UI.state?.code); }
  }
  const ec = suivre(await (await nav.newContext({ viewport: taille })).newPage(), 'écran'); await ec.goto(`${url}/?ecran=${code}${qualite === '' ? '' : `&qualite=${qualite}`}`); await tel[0].waitForFunction(() => UI.state.tv); await avant?.(code, url);
  const h = tel[0]; await h.evaluate(() => UI.emit('selectGame', 'bolides')); await h.waitForFunction(() => UI.state.gameId === 'bolides'); for (const [key, value] of Object.entries(options)) await h.evaluate((o) => UI.emit('setOption', o), { key, value });
  await h.evaluate(() => UI.emit('startGame')); await h.waitForFunction(() => UI.state.phase === 'playing' && UI.state.game?.phase === 'intro');
  return { srv, nav, ec, tel, h, code, erreurs, etat: () => h.evaluate(() => UI.state.game), suivant: () => h.evaluate(() => UI.send('next', undefined)), appui: (p, k, on) => p.evaluate(([k, on]) => document.querySelector(`[data-btn=${k}]`)?.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 9, bubbles: true, cancelable: true })), [k, on]), async fin() { await nav.close(); srv.kill(); } };
}
