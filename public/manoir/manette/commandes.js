// 🎮 Les commandes à la première personne : le téléphone est le regard, le pouce gauche marche, le pouce droit agit.
// Ce fichier ne dessine rien : il dit où l'on regarde (regard), où l'on veut aller (joy) et ce que l'on fait (a, b, bas). Chaque image du jeu le lit directement : rien n'attend le réseau.
//   téléphone : rotation = regard · joystick à gauche · doigt qui glisse à droite = tourner aussi (et seul moyen sans capteurs)
//   ordinateur : souris = regard (clic sur l'image) · ZQSD ou flèches · E agir · F lampe ou pouvoir · C s'accroupir · R recentrer
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerRegard } from './regard.js';
const PORTE = 54, MINI = 90;      // course du joystick (pixels) · durée minimale d'un appui (ms) : un tapotement n'est jamais perdu entre deux envois
export const angleEcran = () => screen.orientation?.angle ?? ((window.orientation || 0) + 360) % 360;
const memoire = { lire: () => { try { return JSON.parse(localStorage.getItem('mn-regard')) || null; } catch { return null; } }, garder: (v) => { try { localStorage.setItem('mn-regard', JSON.stringify(v)); } catch { /* navigation privée */ } } };

export function creerCommandes({ envoyer, vibrer = () => {} }) {
  const regard = creerRegard(), C = { regard, joy: { x: 0, y: 0 }, a: false, b: false, bas: false, mode: 'attente', n: 0, envois: [], gain: memoire.lire()?.gain || 1, calibrage: null }; let calme = 0, aRegler = false, derniere = null, el = null, oublis = [], dernier = '', quand = 0, presse = false;
  const capteurs = (C.capteurs = creerCapteurs((q, w, dt, t) => {
    if (C.mode === 'attente' || C.mode === 'doigt') { if (C.mode === 'attente') regard.q = q; return; } regard.mesurer(q, t, angleEcran()); derniere = performance.now();
    if (aRegler && regard.calibrer(angleEcran())) aRegler = false; if (C.calibrage) { calme = Math.hypot(w[0], w[1], w[2]) < 0.5 ? calme + dt : Math.max(0, calme - dt * 2); avancer(C.calibrage); }
  }));
  // ─── Calibration ─── la position du moment devient « droit devant » : on attend que la main soit calme, jamais plus de trois secondes
  function avancer(k) { const passe = (performance.now() - k.debut) / 3000; k.part = Math.min(1, Math.max(calme / k.duree, passe)); if (k.part < 1) return; const ok = regard.calibrer(angleEcran()); if (!ok && passe < 1.1) return; aRegler = !ok; C.calibrage = null; k.ok(true); }
  C.calibrer = (duree = 0.7) => new Promise((ok) => {
    if (C.mode !== 'capteurs') { ok(false); return; } calme = 0; aRegler = false; C.calibrage?.ok(false); const k = (C.calibrage = { duree, debut: performance.now(), part: 0, ok });
    // un téléphone posé, parfaitement immobile, n'envoie plus rien : ce silence vaut du calme. Et s'il n'a encore rien dit, on joue quand même : sa première mesure donnera « droit devant »
    const veille = setInterval(() => { if (C.calibrage !== k) { clearInterval(veille); return; } if (derniere && performance.now() - derniere > 90) calme += 0.05; avancer(k); }, 50);
  });
  C.recentrer = () => { if (C.mode === 'capteurs') regard.calibrer(angleEcran()); else { regard.lv = 0; } vibrer(15); };
  C.choisir = (gain) => { C.gain = gain; regard.gain = gain; memoire.garder({ gain }); };
  // à appeler pendant un appui (iPhone l'exige). Renvoie true si le téléphone dirige le regard
  C.activer = async () => { const r = await capteurs.demander(); C.mode = r === 'ok' ? 'capteurs' : 'doigt'; derniere = performance.now(); regard.gain = C.gain; return r === 'ok'; };
  C.auDoigt = () => { C.mode = 'doigt'; capteurs.arreter(); };
  C.reprendre = () => { if (C.mode === 'capteurs') capteurs.demarrer(); };
  C.muet = () => C.mode === 'capteurs' && derniere && performance.now() - derniere > 1500;   // plus aucune mesure : le doigt reprend la main

  const presser = (k, v) => { if (C[k] === v) return; C[k] = v; presse = true; if (v) vibrer(10); };
  const on = (c, n, f, o) => { c.addEventListener(n, f, o); oublis.push(() => c.removeEventListener(n, f, o)); };
  // ─── Le doigt ───
  C.brancher = (racine) => {
    C.debrancher(); el = racine; const zone = el.querySelector('.mf-gauche'), base = el.querySelector('.mf-base'), bouton = el.querySelector('.mf-pouce'), droite = el.querySelector('.mf-droite'); let id = null, ox = 0, oy = 0; const poser = () => { bouton.style.transform = `translate(${C.joy.x * PORTE}px, ${C.joy.y * PORTE}px)`; };
    on(zone, 'pointerdown', (e) => { if (id != null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch { /* doigt déjà levé */ } const r = zone.getBoundingClientRect(); ox = Math.max(r.left + 62, Math.min(r.right - 20, e.clientX)); oy = Math.max(r.top + 40, Math.min(r.bottom - 62, e.clientY)); base.style.left = `${ox - r.left}px`; base.style.top = `${oy - r.top}px`; base.classList.add('on'); });
    on(zone, 'pointermove', (e) => { if (e.pointerId !== id) return; let x = (e.clientX - ox) / PORTE, y = (e.clientY - oy) / PORTE; const l = Math.hypot(x, y); if (l > 1) { /* le joystick suit un pouce qui s'éloigne : on ne perd jamais la direction */ ox += (x - x / l) * PORTE * 0.5; oy += (y - y / l) * PORTE * 0.5; x /= l; y /= l; } C.joy.x = x; C.joy.y = y; poser(); });
    const lacher = (e) => { if (e.pointerId !== id) return; id = null; C.joy.x = C.joy.y = 0; base.classList.remove('on'); base.style.left = base.style.top = ''; poser(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(zone, n, lacher);
    let gid = null, gx = 0, gy = 0; on(droite, 'pointerdown', (e) => { if (e.pointerType === 'mouse') { droite.requestPointerLock?.(); return; } if (gid != null) return; gid = e.pointerId; gx = e.clientX; gy = e.clientY; try { droite.setPointerCapture(gid); } catch { /* doigt déjà levé */ } });
    on(droite, 'pointermove', (e) => { if (e.pointerId !== gid) return; regard.glisser((e.clientX - gx) * 0.0062, (gy - e.clientY) * 0.0055, C.mode !== 'capteurs' || C.muet()); gx = e.clientX; gy = e.clientY; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(droite, n, (e) => { if (e.pointerId === gid) gid = null; });
    el.querySelectorAll('[data-k]').forEach((b) => { const k = b.dataset.k; if (k === 'r') { on(b, 'pointerdown', (e) => { e.preventDefault(); C.recentrer(); b.classList.add('bas'); setTimeout(() => b.classList.remove('bas'), 180); }); return; } if (k === 'bas') { on(b, 'pointerdown', (e) => { e.preventDefault(); presser('bas', !C.bas); b.classList.toggle('mis', C.bas); }); return; }
      let t0 = 0; on(b, 'pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } t0 = performance.now(); b.classList.add('bas'); presser(k, true); }); const haut = () => { b.classList.remove('bas'); const r = MINI - (performance.now() - t0); if (r > 0) setTimeout(() => presser(k, false), r); else presser(k, false); }; for (const n of ['pointerup', 'pointercancel']) on(b, n, haut); });
    on(el, 'touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); on(el, 'contextmenu', (e) => e.preventDefault());
    // ─── Clavier et souris ───
    const T = new Set(), marche = () => { const v = (...k) => (k.some((c) => T.has(c)) ? 1 : 0); let x = v('KeyD', 'ArrowRight') - v('KeyA', 'ArrowLeft'), y = v('KeyS', 'ArrowDown') - v('KeyW', 'ArrowUp'); const l = Math.hypot(x, y) || 1, d = T.has('ShiftLeft') ? 0.5 : 1; C.joy.x = (x / l) * d; C.joy.y = (y / l) * d; }, TOUCHES = { KeyE: 'a', Space: 'a', KeyF: 'b' };
    on(window, 'keydown', (e) => { if (e.target.matches?.('input, textarea') || e.metaKey || e.ctrlKey) return; if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { T.add(e.code); marche(); e.preventDefault(); } else if (TOUCHES[e.code]) { presser(TOUCHES[e.code], true); e.preventDefault(); } else if (!e.repeat && e.code === 'KeyC') { presser('bas', !C.bas); el.querySelector('[data-k=bas]')?.classList.toggle('mis', C.bas); } else if (!e.repeat && e.code === 'KeyR') C.recentrer(); });
    on(window, 'keyup', (e) => { if (T.delete(e.code)) marche(); else if (TOUCHES[e.code]) presser(TOUCHES[e.code], false); }); on(window, 'blur', () => { T.clear(); C.joy.x = C.joy.y = 0; C.a = C.b = false; });
    on(document, 'mousemove', (e) => { if (document.pointerLockElement === droite) regard.glisser(e.movementX * 0.0024, -e.movementY * 0.0024, true); });
  };
  C.debrancher = () => { for (const f of oublis) f(); oublis = []; C.joy.x = C.joy.y = 0; C.a = C.b = false; if (document.pointerLockElement) document.exitPointerLock?.(); };
  // ─── Envoi ─── un appui part tout de suite ; le reste, trente fois par seconde quand quelque chose change, et de temps en temps sinon
  C.envoi = (x, y, la, lv, t = performance.now()) => {
    const r = (v) => Math.round(v * 1000) / 1000, m = { x: r(x), y: r(y), a: C.a, b: C.b, s: C.bas, h: r(Math.atan2(Math.sin(la), Math.cos(la)) + 10), v: r(lv) }, k = JSON.stringify(m); if (!presse && (t - quand < 32 || (k === dernier && t - quand < 250))) return; presse = false; dernier = k; quand = t; m.n = ++C.n; C.envois.push([m.n, t]); if (C.envois.length > 60) C.envois.shift(); envoyer(m);
  };
  C.arreter = () => { C.debrancher(); capteurs.arreter(); C.calibrage?.ok(false); C.calibrage = null; C.bas = false; };
  return C;
}
