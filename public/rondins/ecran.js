// 🪵 Gare aux rondins, côté écran : affiche ce que le serveur calcule.
// · Sur l'écran partagé, tout est montré au même instant (celui des images reçues, à peine retardé pour être fluide).
// · Sur un téléphone, le personnage du joueur réagit tout de suite : le même calcul que le serveur tourne ici, puis se recale sur lui.
import './physique.js';
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from './moteur/scene.js';
import { creerMonde } from './moteur/monde.js';
import { creerPerso, oublierPersos } from './moteur/perso.js';
import { creerRondins } from './moteur/rondin.js';
import { creerEffets } from './moteur/effets.js';
import { oublier } from './moteur/matieres.js';
const PHY = globalThis.RONDINS, { ARENES, DT, borne } = PHY, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mel = (a, b, k) => a + (b - a) * k;

// joueur(id) → { nom, couleur, accessoire, visages, tete, robot } · moi : id du joueur si l'écran est son téléphone · manette() → joystick et boutons · echo() → aller-retour réseau (s)
export async function creerRondins3D({ scene: boite, joueur, sons, actif, quality, moi = null, manette = () => null, echo = () => 0.06, esc }) {
  const M = creerScene(boite.querySelector('canvas'), { nom: 'rondins' }); M.demarrer(quality); const monde = creerMonde(M.scene), fx = creerEffets(monde.plateau), rondins = creerRondins(monde.plateau, fx);
  const hud = boite.querySelector('.rd-hud'); hud.innerHTML = '<div class="rd-manche"></div><div class="rd-chrono"></div><div class="rd-reste"></div><div class="rd-noms"></div><div class="rd-fil"></div><div class="rd-mot"></div>';
  const q = (s) => hud.querySelector(s), E = { manche: q('.rd-manche'), chrono: q('.rd-chrono'), reste: q('.rd-reste'), noms: q('.rd-noms'), fil: q('.rd-fil'), mot: q('.rd-mot') }, html = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } };
  let g = null, cle = 0, ar = null, raf = 0, avant = performance.now(), mort = false, temps = 0, images = [], ecarts = [], t = -4, tPrec = -4, compte = 9, fini = null, tFin = 0, motT = 0, avance = 0, local = null, histo = [], dec = V(), suivi = null, suiviT = 0, premiere = true, tremblait = false;
  const A = new Map(), cam = { p: V(0, 14, 16), v: V(), d: 20, dist: 0, larg: 0 }, v1 = V(), v2 = V();

  function mot(texte, classe = '', duree = 1.2, sous = '') { E.mot.className = 'rd-mot'; E.mot.innerHTML = texte ? `<b>${esc(texte)}</b>${sous ? `<span>${esc(sous)}</span>` : ''}` : ''; void E.mot.offsetWidth; if (texte) E.mot.className = `rd-mot on ${classe}`; motT = duree; }
  function dire(txt, c) { const d = document.createElement('div'); d.style.setProperty('--c', c); d.innerHTML = txt; E.fil.append(d); while (E.fil.children.length > 3) E.fil.firstChild.remove(); setTimeout(() => d.remove(), 3200); }
  function retirer(id) { const a = A.get(id); if (!a) return; a.p.detruire(); a.tag.remove(); A.delete(id); }

  // ─── Nouvel état du salon ───
  function maj(etat) {
    g = etat; if (g.phase !== 'play') return;
    if (cle !== g.startedAt) {
      cle = g.startedAt; ar = ARENES[g.arena.id]; for (const id of [...A.keys()]) retirer(id); rondins.vider(); images = []; ecarts = []; t = tPrec = -4; compte = 9; fini = null; local = null; histo = []; dec.set(0, 0, 0); suivi = null; cam.dist = 0; E.fil.innerHTML = ''; mot('');
      const amb = M.ambiance(g.arena.ciel); monde.ambiance(amb); monde.arene(g.arena.id);
      g.tous.forEach((id, i) => { const j = joueur(id) || { nom: '?', couleur: '#cccccc', visages: {}, accessoire: 0 }, p = creerPerso(j, i * 1.7), tag = document.createElement('span'); monde.plateau.add(p.racine, p.ombre); tag.style.setProperty('--c', j.couleur); tag.className = id === moi ? 'moi' : ''; tag.textContent = id === moi ? 'TOI' : j.nom; E.noms.append(tag); A.set(id, { id, i, j, p, tag, s: null, hors: false }); });
      html(E.manche, g.practice ? '<b>🎯 Entraînement</b><span>rien ne compte, tu reviens si tu tombes</span>' : `<b>${esc(g.arena.name)}</b><span>Manche ${g.round} / ${g.totalRounds}</span>`);
      if (premiere) { premiere = false; monde.maj(0, -4, 0); M.prechauffer(); } if (!g.practice) sons.manche();
    }
    for (const r of g.rondins) rondins.ajouter(r);
    html(E.reste, g.practice ? '' : `<b>${g.alive.length}</b><span>${g.alive.length > 1 ? 'debout' : 'debout !'}</span><i>${g.tous.map((id) => { const j = joueur(id); return j ? `<em class="${g.alive.includes(id) ? '' : 'out'}" style="--c:${j.couleur}">${j.tete}</em>` : ''; }).join('')}</i>`);
    if (g.fini && !fini) { fini = g.alive.slice(); tFin = 0; }
  }
  // ─── Message en direct : une image de la partie, ou un nouveau rondin ───
  function recevoir(m) {
    if (!g || m.k !== cle) return; if (m.r) return rondins.ajouter(m.r);
    const w = performance.now() / 1000; if (images.length && m.i[0] <= images[images.length - 1][0]) return;
    // les autres personnages : l'écart entre ce qu'on montrait et la nouvelle image s'efface en douceur, au lieu d'un petit saut
    const suite = images.length && local, avantE = suite && [...A.values()].map((a) => etatA(a.i, tAutres())); images.push(m.i); if (images.length > 40) images.shift();
    if (suite) [...A.values()].forEach((a, i) => { if (a.id === moi) return; const o = avantE[i], n = etatA(a.i, tAutres()), d = a.dec || (a.dec = V()); d.x += o.x - n.x; d.y += o.y - n.y; d.z += o.z - n.z; if (d.length() > 1.8 || n.etat !== o.etat && n.etat > 1) d.set(0, 0, 0); });
    ecarts.push(m.i[0] - w); if (ecarts.length > 60) ecarts.shift(); if (local) recaler(m.i);
  }
  // Le serveur a toujours raison : on repart de SON image (position et vitesse), puis on rejoue les commandes envoyées depuis.
  // L'écart restant est effacé en douceur à l'affichage, sans jamais pousser le personnage.
  function recaler(im) {
    const a = A.get(moi), s = lire(im[1 + a.i]);
    if (s.etat >= 2) {                                   // le serveur confirme : on passe à son image sans à-coup
      if (local.frappe != null) { const o = deMoi(local), n = etatA(a.i, t); a.dec = V(o.x - n.x, o.y - n.y, o.z - n.z); if (a.dec.length() > 3) a.dec.set(0, 0, 0); }
      local = null; return;
    }
    if (local.frappe != null) { if (im[0] > local.frappe + PHY.P.attente + 0.12) local = null; return; }   // touché chez moi, le serveur répond bientôt ; s'il n'est pas d'accord, on reprend sa position
    let k = histo.length - 1; while (k >= 0 && histo[k].t > im[0]) k--; const h = histo[k]; if (!h) return;
    const ax = local.x + dec.x, ay = local.y + dec.y, az = local.z + dec.z, j = Object.assign({}, local, s, h.e);
    if (h.p.etat === 1 && s.etat === 0 && im[0] - h.e.saut < 0.35) { j.y = h.p.y; j.vy = h.p.vy; j.etat = 1; }   // mon saut est parti, le serveur ne l'a pas encore reçu
    let avantT = im[0]; for (let i = k + 1; i < histo.length; i++) { const q = histo[i]; unPas(j, q.cmd, q.t, Math.min(DT, q.t - avantT)); avantT = q.t; noter(q, j); }
    histo.splice(0, k); Object.assign(local, j); dec.set(ax - j.x, ay - j.y, az - j.z); if (dec.length() > 2.5) dec.set(0, 0, 0);
  }
  // un pas de mon personnage ; si un rondin me percute, il part aussitôt, sans attendre la réponse du serveur
  function unPas(j, cmd, tt, dt) {
    PHY.pas(j, cmd, ar, tt, dt); if (j.frappe != null) return; if (j.etat >= 2) j.etat = 1; if (tt < 0 || fini) return;
    const r = PHY.juger(j, rondins.liste(), tt); if (r) { PHY.projeter(j, r, ar, tt); j.frappe = tt; const p = manette(); if (p) { p.h = [r.id, tt]; MANETTE.envoyerPad(); } }   // et il le dit au serveur, pour qu'ils soient d'accord
  }
  const noter = (q, j) => { q.e = { contacts: j.contacts, sauve: j.sauve, sauveT: j.sauveT, n: j.n, veut: j.veut, appui: j.appui, sol: j.sol, saut: j.saut ?? -9 }; q.p = { y: j.y, vy: j.vy, etat: j.etat }; };

  const lire = (l) => ({ x: l[0], y: l[1], z: l[2], vx: l[3], vy: l[4], vz: l[5], cap: l[6], etat: l[7] });
  function etatA(i, w) {
    let n = images.length - 1; while (n > 0 && images[n - 1][0] >= w) n--; const b = images[n], a = images[n - 1] || b, sb = lire(b[1 + i]);
    if (w > b[0]) { const d = Math.min(0.22, w - b[0]); sb.x += sb.vx * d; sb.z += sb.vz * d; if (sb.etat) { sb.y += sb.vy * d - (PHY.P.g * d * d) / 2; sb.vy -= PHY.P.g * d; if (sb.etat === 1 && sb.y < 0) { sb.y = 0; if (PHY.marge(ar, sb.x, sb.z, w) > -0.1) sb.etat = 0; } } return sb; }
    if (a === b) return sb; const sa = lire(a[1 + i]), k = borne((w - a[0]) / (b[0] - a[0] || 1), 0, 1); if (Math.hypot(sa.x - sb.x, sa.z - sb.z) > 4) return sb;
    for (const c of ['x', 'y', 'z', 'vx', 'vy', 'vz']) sb[c] = mel(sa[c], sb[c], k); let d = sb.cap - sa.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); sb.cap = sa.cap + d * k; if (k < 0.5) { sb.etat = sa.etat; } return sb;
  }
  const deMoi = (l) => { const r = borne(t - l.t, 0, DT); return { x: l.x + dec.x + l.vx * r, y: Math.max(l.etat ? -9 : 0, l.y + dec.y + (l.etat ? l.vy * r : 0)), z: l.z + dec.z + l.vz * r, vx: l.vx, vy: l.vy, vz: l.vz, cap: l.cap, etat: l.etat }; };
  const tAutres = () => Math.min(t, images[images.length - 1][0] + 0.2);
  const adoucir = (a, s, dt) => { if (a.dec) { a.dec.multiplyScalar(Math.exp(-dt * 11)); s.x += a.dec.x; s.z += a.dec.z; s.y = s.etat ? s.y + a.dec.y : Math.max(0, s.y + a.dec.y); } return s; };
  function avancerLocal(dt) {
    const a = A.get(moi), der = images[images.length - 1]; if (!a || !der) return; const s = lire(der[1 + a.i]); if (s.etat >= 2) { local = null; return; }
    if (!local) { local = Object.assign(PHY.creer(s.x, s.z), s, { sol: der[0], t: der[0], veut: -9, saut: -9, n: null }); histo = []; dec.set(0, 0, 0); const m = manette(); if (m) m.h = null; }
    const p = manette(), cmd = fini ? { x: 0, y: 0, n: p?.na || 0 } : { x: p?.x || 0, y: p?.y || 0, n: p?.na || 0 };
    if (t - local.t > 0.5) { local = null; return; } dec.multiplyScalar(Math.exp(-dt * 9)); if (p?.ta != null) cmd.t = p.ta;
    while (local.t + DT <= t) { local.t += DT; unPas(local, cmd, local.t, DT); const q = { t: local.t, cmd: { ...cmd } }; noter(q, local); histo.push(q); if (histo.length > 90) histo.shift(); }
  }

  // ─── Ce qui se voit et s'entend quand un personnage change d'état ───
  function suivre(a, s, dt) {
    const p = a.s; a.s = s; const S = ARENES[g.arena.id]; a.p.maj(s, dt, temps, { a: S, t });
    if (p) {
      const j = a.j; if (p.etat === 0 && s.etat === 1 && s.vy > 2) { fx.decoller(s.x, s.z); sons.saut(a.id === moi ? 1 : 0.45); } if (p.etat === 1 && s.etat === 0) { const f = Math.min(1.5, Math.abs(p.vy) / 8); fx.recevoir(s.x, s.z, f); sons.reception(f * (a.id === moi ? 1 : 0.4)); }
      if (s.etat === 0) { const v = Math.hypot(s.vx, s.vz); a.pas = (a.pas || 0) - dt * v; if (a.pas < 0 && v > 2) { a.pas = 1.1; fx.poussiere(s.x, 0.06, s.z, -s.vx * 0.15, 0.5, -s.vz * 0.15, 0.28); } }
      if (p.etat < 2 && s.etat >= 2) { if (s.etat === 2) { fx.choc(s.x, s.y + 0.8, s.z, s.vx, s.vz, j.couleur); sons.choc(); } else sons.oups(); if (!g.practice) { suivi = a; suiviT = a.id === moi ? 1.9 : A.size > 2 && !fini ? 0.8 : 1.4; } }
      if (s.etat >= 2 && s.etat < 4) { fx.trainee(s.x, s.y + 0.6, s.z, j.couleur); if (!a.hors && s.y < -5) { a.hors = true; sons.chute(); } }
      if (p.etat < 4 && s.etat === 4) fx.disparait(s.x, -18, s.z, j.couleur); if (s.etat < 2) a.hors = false;
    }
  }
  const vusOut = new Set(); let vusCle = 0;
  function annoncer() {
    if (g.practice) return; if (vusCle !== cle) { vusCle = cle; vusOut.clear(); }
    for (const id of g.tous) if (!g.alive.includes(id) && !vusOut.has(id)) { vusOut.add(id); const a = A.get(id); if (!a) continue; const rang = g.alive.length + 1; dire(`${a.j.tete}<b>${esc(a.j.nom)}</b> est éliminé`, a.j.couleur); if (id === moi && !g.fini) mot('Éliminé !', 'out', 2.6, `${rang}ᵉ sur ${g.tous.length} · ${Math.round(g.temps[id] || 0)} s de survie`); }
  }

  // ─── Caméra : toute la plateforme, quel que soit l'écran ───
  function cadrer() {
    const c = M.camera, h = ar.R + 0.9, el = c.aspect < 1 ? 1 : 0.7, haut = moi ? (c.aspect > 1.3 ? 0.8 : 0.74) : 0.8; cam.v.set(0, 0, 0.2); let a = 8, b = 70;
    const coins = ar.forme === 'rond' ? Array.from({ length: 12 }, (_, i) => [Math.cos(i * 0.5236) * h, Math.sin(i * 0.5236) * h]) : [[h, h], [-h, h], [h, -h], [-h, -h]];
    for (let i = 0; i < 16; i++) { const d = (a + b) / 2; c.position.set(0, Math.sin(el) * d, Math.cos(el) * d + 0.2); c.lookAt(cam.v); c.updateMatrixWorld(); let ok = true; for (const [x, z] of coins) for (const y of [0, 1.9]) { v1.set(x, y, z).project(c); if (Math.abs(v1.x) > 0.97 || v1.y > haut || v1.y < -0.93) ok = false; } if (ok) b = d; else a = d; }
    cam.dist = b; cam.el = el; cam.aspect = c.aspect;
  }
  function camera(dt) {
    const c = M.camera; if (!cam.dist || cam.aspect !== c.aspect) { cadrer(); if (t < -3.4 || !cam.pret) { cam.pret = true; cam.p.set(0, Math.sin(cam.el) * cam.dist * 1.25, Math.cos(cam.el) * cam.dist * 1.25); cam.vise = V(0, 0, 0.2); } }
    let k = 2.6, d = cam.dist, x = 0, z = 0.2, el = cam.el, y = 0; const W = fini?.length && A.get(fini[0]), me = local || A.get(moi)?.s;
    if (fini) tFin += dt; suiviT -= dt;
    if (fini && tFin > 1.1 && W?.s && W.s.etat < 2) { d = c.aspect < 1 ? 7.5 : 6; x = W.s.x; z = W.s.z; y = 0.9; el = 0.36; k = 3.2; }
    else if (suivi?.s && suiviT > 0) { const s = suivi.s, f = suivi.id === moi ? 0.62 : 0.14; x = s.x * f; z = s.z * f; y = Math.max(-9, s.y) * f; d *= suivi.id === moi ? 0.72 : 0.96; k = 4; }
    else if (moi && me && me.etat < 2) { x = me.x * 0.12; z = me.z * 0.1; }
    v1.set(x * 0.8, y + Math.sin(el) * d, z + Math.cos(el) * d); v2.set(x, y, z); const e = 1 - Math.exp(-k * dt); cam.p.lerp(v1, e); cam.vise.lerp(v2, e); const s = fx.sec + (monde.tremble ? 0.02 : 0);
    c.position.copy(cam.p); c.lookAt(cam.vise); if (s) { c.position.x += Math.sin(temps * 71) * s * 0.5; c.position.y += Math.sin(temps * 59 + 1) * s * 0.5; c.rotateZ(Math.sin(temps * 47) * s * 0.02); }
  }
  function etiquettes() {
    const cv = M.renderer.domElement, l = cv.clientWidth, h = cv.clientHeight; for (const a of A.values()) { if (!a.s || a.s.etat >= 2) { a.tag.style.display = 'none'; continue; } v1.set(a.s.x, a.s.y + 1.95, a.s.z); monde.plateau.localToWorld(v1).project(M.camera); a.tag.style.display = ''; a.tag.style.transform = `translate(${(((v1.x + 1) / 2) * l).toFixed(1)}px,${(((1 - v1.y) / 2) * h).toFixed(1)}px) translate(-50%,-100%)`; }
  }
  function boucle(ms) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire(); const brut = (ms - avant) / 1000, dt = Math.min(0.05, brut); avant = ms; if (!g || !ar) return; temps += dt; M.taille();
    if (images.length) {
      const base = Math.max(...ecarts) + performance.now() / 1000, vivant = moi && g.alive.includes(moi) && (g.practice || !fini); avance += ((vivant ? borne(echo(), 0, 0.25) : -0.07) - avance) * Math.min(1, dt * 3); const vise = base + avance;
      t = Math.abs(vise - t) > 0.4 ? vise : t + dt + (vise - t - dt) * Math.min(1, dt * 6);
      const n = Math.ceil(-t); if (!g.practice && n !== compte && n >= 0 && n < 4) { compte = n; if (n > 0) { mot(String(n), 'compte', 0.95); sons.bip(); } else { mot('SAUTEZ !', 'go', 0.9); sons.go(); } }
      if (vivant) avancerLocal(dt); else local = null;
      for (const a of A.values()) suivre(a, a.id === moi && local ? deMoi(local) : adoucir(a, etatA(a.i, local ? tAutres() : t), dt), dt);
      if (t > 0 && !fini) for (const a of A.values()) if (a.s.etat === 0 && rondins.liste().some((r) => r.type !== 'pivot' && r.t0 - t < 0.2 && t < r.t0 + r.D / r.v && r.type === 'rapide')) a.p.peur(0.2);
      annoncer(); rondins.maj(t, dt, sons); monde.maj(dt, t, temps);
      if (monde.tremble !== tremblait) { tremblait = monde.tremble; if (tremblait) { mot('Le bord s\'écroule !', 'alerte', 2, 'Reviens vers le centre'); sons.alerte(); } else if (ar.chutes.some((x) => Math.abs(t - x) < 0.5)) { sons.ecroule(); fx.secousse(0.25); } }
      html(E.chrono, t > 0 && !g.practice ? `${Math.floor((fini ? Math.max(...Object.values(g.temps), 0) : t) / 60)}:${String(Math.floor((fini ? Math.max(...Object.values(g.temps), 0) : t) % 60)).padStart(2, '0')}` : '');
      if (fini && tFin > 1 && !fini.fete) { fini.fete = true; const l = fini.map((id) => A.get(id)).filter(Boolean); for (const a of l) a.p.feter(); if (l.length > 1 && l.every((a) => a.j.robot)) { mot('Les robots', 'gagne', 9, 'gagnent la manche !'); sons.victoire(); } else if (l.length) { mot(l.map((a) => (a.id === moi ? 'Tu' : a.j.nom)).join(' & '), 'gagne', 9, l.length > 1 ? 'terminent à égalité !' : l[0].id === moi ? 'gagnes la manche !' : 'gagne la manche !'); sons.victoire(); } else mot('Personne !', 'gagne', 9, 'Tout le monde est tombé'); }
      if (fini?.fete) for (const id of fini) { const a = A.get(id); if (a?.s && Math.random() < dt * 2.4) fx.confettis(a.s.x, a.s.y, a.s.z); }
    } else monde.maj(dt, t, temps);
    if (motT > 0 && (motT -= dt) <= 0) E.mot.className = 'rd-mot'; fx.q = M.Q.part; fx.maj(dt, M.hauteur / (2 * Math.tan((M.camera.fov * Math.PI) / 360)) / 1.6); camera(dt); etiquettes(); M.dessiner(dt); if (document.visibilityState === 'visible') M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); for (const id of [...A.keys()]) retirer(id); rondins.detruire(); fx.detruire(); M.detruire(); oublierPersos(); oublier(); boite.remove(); sons.fin?.(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); ecarts = []; }; document.addEventListener('visibilitychange', relancer); raf = requestAnimationFrame(boucle);
  return { maj, recevoir, detruire, instant: () => (local ? t : null), get mort() { return mort; }, _debug: { M, A, cam, fx, monde, rondins, get t() { return t; }, get local() { return local; }, get dec() { return dec; }, get images() { return images; } } };
}
