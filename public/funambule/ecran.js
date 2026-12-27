// 🎪 Le Funambule, côté écran : affiche l'arène calculée par le serveur (images lissées, tirs et événements joués à leur heure).
// Mêmes personnages, ciel, nuages, effets et habillage que « Gare aux rondins ».
import * as THREE from '../golf/vendor/three.js';
import './physique.js';
import { creerScene } from '../rondins/moteur/scene.js';
import { creerMonde } from '../rondins/moteur/monde.js';
import { creerPerso, oublierPersos } from '../rondins/moteur/perso.js';
import { creerEffets } from '../rondins/moteur/effets.js';
import { oublier } from '../rondins/moteur/matieres.js';
import { creerPlateforme, creerProjectile, oublierPieces } from './moteur/plateforme.js';
const { P, ARMES, EVTS, borne, doux, rayon, milieu, pas, force } = globalThis.FUNAMBULE;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mel = (a, b, k) => a + (b - a) * k, tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), CONF = ['#ff6fa3', '#ffc23d', '#2fd3a7', '#4fc3ff', '#8f7bff'], DT = 1 / 60, TEINTES = { tempete: '#7fb2ff', vent: '#bff0ff', boulets: '#ff8a4d', gravite: '#c79bff', pente: '#ffc23d', super: '#ffe04d' };

// joueur(id) → { nom, couleur, accessoire, visages, tete } · moi : id du joueur si l'écran est son téléphone
// commande() → [x, y] : inclinaison du téléphone, vue par le joueur · echo() → aller-retour jusqu'au serveur (s)
export async function creerArene3D({ scene: boite, joueur, sons, actif, quality, moi = null, commande = null, echo = () => 0.08, esc }) {
  const M = creerScene(boite.querySelector('canvas'), { nom: 'funambule' }); M.demarrer(quality); const nuages = creerMonde(M.scene); nuages.arene('essai'); nuages.plateau.visible = false; nuages.plateau.parent.children.find((o) => o.isGroup && o !== nuages.plateau).position.y = -26; const monde = new THREE.Group(); M.scene.add(monde); const fx = creerEffets(monde, { fumee: moi ? 620 : 1300, etoiles: moi ? 260 : 520 });
  let soleil = null; M.scene.traverse((o) => { if (o.isDirectionalLight) soleil = o; });
  const hud = boite.querySelector('.rd-hud'); hud.innerHTML = '<div class="fa-voile"></div><div class="rd-manche"></div><div class="rd-chrono"></div><div class="rd-reste fa-reste"></div><div class="fa-evt"></div><div class="rd-noms fa-noms"></div><div class="rd-fil"></div><div class="rd-mot"></div>';
  const q = (s) => hud.querySelector(s), E = { voile: q('.fa-voile'), manche: q('.rd-manche'), chrono: q('.rd-chrono'), reste: q('.rd-reste'), evt: q('.fa-evt'), noms: q('.rd-noms'), fil: q('.rd-fil'), mot: q('.rd-mot') }, html = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } };
  // le vent se voit : fines lames blanches qui traversent l'arène
  const NT = 70, traits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), NT), TR = Array.from({ length: NT }, () => ({ t: 9 })), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), Y = V(0, 1, 0), un = V(1, 1, 1); let iT = 0; traits.frustumCulled = false; monde.add(traits);

  let g = null, cle = null, raf = 0, avant = performance.now(), mort = false, temps = 0, images = [], ecarts = [], file = [], t = -5, compte = 9, W = { graine: 1, niveau: 0, essai: true, evts: [] }, gagnants = null, tG = 0, motT = 0, premiere = true, plan = '', artif = 0, mires = [], eclair = 0, cap = 0, hist = [], evtVu = null, coupe = 0, kos = {};
  const A = new Map(), PR = new Map(), cam = { p: V(0, 20, 20), v: V(), f: 34 }, v1 = V(), v2 = V(), v3 = V(), RETARD = moi ? 0.09 : 0.08;
  function mot(texte, classe = '', duree = 1.2, sous = '') { E.mot.className = 'rd-mot'; E.mot.innerHTML = texte ? `<b>${esc(texte)}</b>${sous ? `<span>${esc(sous)}</span>` : ''}` : ''; void E.mot.offsetWidth; if (texte) E.mot.className = `rd-mot on ${classe}`; motT = duree; }
  function dire(txt, c) { const d = document.createElement('div'); d.style.setProperty('--c', c); d.innerHTML = txt; E.fil.append(d); while (E.fil.children.length > (moi ? 2 : 4)) E.fil.firstChild.remove(); setTimeout(() => d.remove(), 3200); }
  function retirer(id) { const a = A.get(id); if (!a) return; a.p.detruire(); a.f.detruire(); a.tag.remove(); A.delete(id); }
  const vit = (a) => !a.chute;

  function maj(etat) {
    g = etat; if (g.phase !== 'play' || !g.monde) return;
    if (cle !== g.cle) {
      cle = g.cle; for (const id of [...A.keys()]) retirer(id); for (const o of PR.values()) o.o.removeFromParent(); PR.clear(); images = []; ecarts = []; file = []; mires = []; hist = []; kos = {}; t = g.image[0]; compte = 9; gagnants = null; tG = 0; plan = ''; evtVu = null; coupe = 0; E.fil.innerHTML = ''; E.reste.style.display = g.practice ? 'none' : ''; mot(''); boite.classList.toggle('essai', !!g.practice);
      const amb = M.ambiance(g.arene.ciel); nuages.ambiance(amb);
      g.ordre.forEach((id, i) => { const j = joueur(id) || { nom: '?', couleur: '#cccccc', visages: {}, accessoire: 0, tete: '' }, f = creerPlateforme(j.couleur, i), p = creerPerso(j, i * 1.7), tag = document.createElement('span'); monde.add(f.racine); f.place.add(p.racine); tag.style.setProperty('--c', j.couleur); tag.className = id === moi ? 'moi' : ''; tag.innerHTML = `${esc(id === moi ? 'TOI' : j.nom)}<i></i>`; E.noms.append(tag); A.set(id, { id, i, j, f, p, tag, y: null, chute: null, s: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cap: 0, etat: 0 }, bille: null }); if (g.fallen.includes(id) && !g.practice) { A.get(id).chute = { t: 9 }; f.racine.visible = false; } });
      images.push(g.image); html(E.manche, g.practice ? '<b>🎯 Entraînement</b><span>rien ne compte, on remet ta bille si elle tombe</span>' : `<b>${esc(g.arene.name)}</b><span>Manche ${g.round} / ${g.totalRounds}</span>`);
      if (premiere) { premiere = false; for (const a of Object.keys(ARMES).concat('ciel')) { const o = creerProjectile(a); o.position.y = -50; monde.add(o); setTimeout(() => o.removeFromParent(), 50); } nuages.maj(0, 0, 0); M.prechauffer(); } if (!g.practice) sons.manche();
    }
    W = { ...g.monde, evts: [...g.monde.evts] }; for (const a of A.values()) { const [arme, n] = g.armes[a.id] || ['boulet', 0]; a.arme = arme; a.mun = n; } compter();
  }
  function recevoir(m) {
    if (!g || m.k !== cle) return;
    if (m.e) { for (const e of m.e) { if (e.e === 'evt') for (const x of e.evts) if (!W.evts.some((y) => y.debut === x.debut)) W.evts.push(x); file.push(e); } return; }
    const w = performance.now() / 1000; if (images.length && m.i[0] <= images[images.length - 1][0]) return; images.push(m.i); if (images.length > 30) images.shift(); ecarts.push(m.i[0] - w); if (ecarts.length > 60) ecarts.shift();
  }
  function compter() { if (!g || g.practice) return; const l = [...A.values()], r = l.filter((a) => !a.chute).length; html(E.reste, `<b>${r}</b><span>en jeu</span><i>${l.map((a) => `<em class="${a.chute ? 'out' : ''}">${a.j.tete}${kos[a.id] ? `<u>${kos[a.id]}</u>` : ''}</em>`).join('')}</i>`); }

  // ─── Lecture des images reçues ───
  function lire(w) {
    let n = images.length - 1; while (n > 0 && images[n - 1][0] >= w) n--; const b = images[n], a = images[n - 1] || b, k = a === b ? 1 : borne((w - a[0]) / (b[0] - a[0] || 1)), plus = Math.min(0.12, Math.max(0, w - b[0]));
    for (const x of A.values()) { const u = a[1][x.i], v = b[1][x.i]; if (!v) continue; if (u[0] !== v[0]) { x.y = k < 1 ? u : v; continue; } const r = v.map((c, i) => (i === 12 ? u[12] + tour((c - u[12]) / 100) * 100 * k : mel(u[i], c, k))); if (plus) { r[4] += v[6] * plus; r[5] += v[7] * plus; } x.y = r; }
    const vus = new Set(); for (const p of b[2]) { const o = a[2].find((x) => x[0] === p[0]) || p; vus.add(p[0]); let e = PR.get(p[0]); if (!e) { e = { o: creerProjectile(p[1]), arme: p[1], ax: null }; monde.add(e.o); PR.set(p[0], e); } const X = mel(o[2], p[2], k) / 100, Yy = mel(o[3], p[3], k) / 100, Z = mel(o[4], p[4], k) / 100; e.dx = (p[2] - o[2]) / 100; e.dy = (p[3] - o[3]) / 100; e.dz = (p[4] - o[4]) / 100; e.o.position.set(X, Yy, Z); }
    for (const [id, e] of PR) if (!vus.has(id)) { e.o.removeFromParent(); PR.delete(id); }
  }
  // ma bille : je la calcule en avance avec mes derniers gestes, pour qu'elle réponde sans attendre l'aller-retour jusqu'au serveur
  function devancer(a) {
    if (!commande || !ecarts.length || gagnants || t < -2.4) return; const est = Math.max(...ecarts) + performance.now() / 1000, rtt = Math.min(0.3, echo()), [x, y] = commande(), co = Math.cos(cap), si = Math.sin(cap); hist.push([est, co * x + si * y, -si * x + co * y]); if (hist.length > 90) hist.shift();
    const im = images[images.length - 1], v = im[1][a.i]; if (!v || v[0]) { a.bille = null; return; } const b = { x: v[4] / 100, z: v[5] / 100, vx: v[6] / 100, vz: v[7] / 100, ix: v[8] / 100, iz: v[9] / 100, wx: v[10] / 100, wz: v[11] / 100 };
    let k = 0, h = hist[0]; const fin = Math.min(im[0] + 0.4, est + rtt); for (let s = im[0]; s < fin; s += DT) { while (k + 1 < hist.length && hist[k + 1][0] <= s - rtt) k++; h = hist[k]; if (s < 0) { b.ix += (h[1] - b.ix) * 0.1; b.iz += (h[2] - b.iz) * 0.1; } else pas(b, h[1], h[2], milieu(W, a.i, s), DT); }
    const l = a.bille ||= { x: b.x, z: b.z, ix: b.ix, iz: b.iz }, e = 0.55; for (const c of ['x', 'z', 'ix', 'iz']) l[c] += (b[c] - l[c]) * e; a.y = [...a.y]; a.y[4] = l.x * 100; a.y[5] = l.z * 100; a.y[8] = l.ix * 100; a.y[9] = l.iz * 100;
  }

  // ─── Événements du serveur, joués à l'instant où l'image les montre ───
  function jouer(e) {
    const a = A.get(e.id || e.de || e.sur), pres = !moi || e.de === moi || e.sur === moi || e.id === moi ? 1 : 0.4;
    if (e.e === 'tir') { a.f.tirer(e.arme === 'super' ? 1.5 : 1); a.p.peur(0.12); const p = a.f.racine.position, X = p.x + Math.sin(e.a) * 2.3, Z = p.z + Math.cos(e.a) * 2.3; for (let i = 0; i < 6; i++) { fx.poussiere(X, p.y, Z, Math.sin(e.a) * 3, 0.8, Math.cos(e.a) * 3, 0.55); if (e.arme !== 'vent') fx.flamme(X, p.y, Z, Math.sin(e.a) * 4, 0.4, Math.cos(e.a) * 4); } sons.tir(e.arme, pres * (e.de === moi ? 1 : 0.6)); if (e.de === moi) fx.secousse(0.05); }
    if (e.e === 'impact') { const s = A.get(e.sur), gros = { bombe: 2, super: 1.6, dispersion: 0.6, ciel: 1.4, missile: 1.4 }[e.arme] || 1; fx.boum(e.x, e.y, e.z, s.j.couleur, gros); if (gros > 1.3) fx.onde(e.x, e.z, e.arme === 'bombe' ? 4 : 2, 0xffe9b0); for (const id of e.touches) { const c = A.get(id); c.f.secouer(id === e.sur ? 0.22 * gros : 0.1); c.p.peur(0.7); } sons.impact(e.arme, pres); fx.secousse(moi ? (e.touches.includes(moi) ? 0.2 : 0) : gros > 1.3 ? 0.05 : 0.015); if (e.touches.includes(moi)) coup(); }
    if (e.e === 'souffle') { for (let i = 0; i < 16; i++) fx.ruban(e.x + (Math.random() - 0.5) * 2.4, e.y + 0.3 + Math.random() * 0.5, e.z + (Math.random() - 0.5) * 2.4, Math.sin(e.a) * 7, Math.cos(e.a) * 7); A.get(e.sur).f.secouer(0.12); A.get(e.sur).p.peur(0.7); sons.souffle(pres); if (e.sur === moi) coup(); }
    if (e.e === 'arme' && e.n && a) { a.arme = e.arme; a.mun = e.n; a.neuf = 1.2; const p = a.f.racine.position; if (!moi || e.id === moi) { fx.onde(p.x, p.z, 1.8, 0xffe04d); if (e.id === moi) { const r = ARMES[e.arme]; dire(`<b>${r.emoji} ${esc(r.nom)}</b> ×${e.n}`, '#ffc23d'); } sons.arme(); } }
    if (e.e === 'evt') { const x = EVTS[e.evts[0].type]; evtVu = e.evts[0]; mot(x.nom, 'alerte fa-gros', 1.6, x.aide); sons.annonce(e.evts[0].type); }
    if (e.e === 'mire') mires.push({ ...e, t0: e.t });
    if (e.e === 'sorti' && !(a.chute && !g.practice)) tomber(a, e);
    if (e.e === 'retour') { a.chute = null; a.bille = null; a.f.ombre(true); a.f.bille.visible = true; a.f.plateau.add(a.f.bille); }
    if (e.e === 'fin') { gagnants = e.gagnants; tG = 0; }
  }
  function coup() { E.voile.classList.remove('coup'); void E.voile.offsetWidth; E.voile.classList.add('coup'); }
  function tomber(a, e) {
    const r = a.f.racine.position; a.chute = { t: 0, x: r.x + e.x, y: r.y + 0.24, z: r.z + e.z, vx: e.vx * 1.2, vz: e.vz * 1.2, vy: 1.6 }; monde.add(a.f.bille); a.f.ombre(false); sons.chute(!moi || a.id === moi ? 1 : 0.5); if (g.practice) { if (a.id === moi) mot('Oups !', 'out', 1.1, 'on remet ta bille'); return; }
    const k = e.par && A.get(e.par); if (k) { kos[e.par] = (kos[e.par] || 0) + 1; k.p.feter(); setTimeout(() => !mort && k.p.feter(false), 1300); dire(`${k.j.tete}<b>${esc(k.id === moi ? 'Tu' : k.j.nom)}</b> ${k.id === moi ? 'fais' : 'fait'} tomber ${a.id === moi ? 'ta bille' : esc(a.j.nom)} 💥`, k.j.couleur); if (k.id === moi) mot('Touché !', 'go fa-petit', 1.3, `+20 · ${a.j.nom} tombe`); } else dire(`${a.j.tete}<b>${esc(a.id === moi ? 'Ta bille' : a.j.nom)}</b> tombe dans le vide`, a.j.couleur);
    if (a.id === moi) { mot('Éliminé !', 'out', 2, 'regarde la fin de la bataille'); coup(); } compter(); const n = [...A.values()].filter(vit).length; if (n === 2 && A.size > 3) setTimeout(() => { if (!mort && !gagnants) mot('Duel final !', 'alerte fa-gros', 1.8); }, 900);
  }

  // ─── Une plateforme ───
  function plateforme(a, dt) {
    const y = a.y; if (!y) return; const f = a.f, m = milieu(W, a.i, t), x = y[4] / 100, z = y[5] / 100, R = m.R, C0 = a.chute;
    if (C0) {
      C0.t += dt; if (C0.t < 6 && C0.x != null) { C0.vy -= 15 * dt; C0.x += C0.vx * dt; C0.y += C0.vy * dt; C0.z += C0.vz * dt; f.bille.position.set(C0.x, C0.y, C0.z); f.bille.rotation.x += dt * 9; if (Math.random() < dt * 40) fx.trainee(C0.x, C0.y, C0.z, a.j.couleur); if (C0.y < -16 && !C0.fait) { C0.fait = true; f.bille.visible = false; fx.disparait(C0.x, C0.y, C0.z, a.j.couleur); } }
      if (!g.practice) {      // la plateforme vacille, craque puis s'écroule dans le vide avec son canon
        if (C0.t > 5) { f.racine.visible = false; return; } const k = C0.t - 0.7; a.s.etat = k > 0 ? 3 : 0; a.p.peur(1); a.p.maj(a.s, dt, temps, null); if (k < 0) { f.secouer(0.1); f.maj(dt, R, 0, 0, 0, 0, a.a || 0, P.angle, 1, 1); } else { if (!C0.crac) { C0.crac = true; const p = f.racine.position; fx.boum(p.x, p.y, p.z, a.j.couleur, 2.2); fx.onde(p.x, p.z, 4); fx.secousse(moi && a.id !== moi ? 0.04 : 0.14); sons.ecroule(); } f.racine.position.y -= 14 * k * dt + 0.5 * dt; f.racine.rotation.x += dt * 0.9 * (a.i % 2 ? 1 : -1); f.racine.rotation.z += dt * 0.6; } f.trait.visible = false; return;
      }
    }
    f.racine.position.set(y[1] / 100, y[2] / 100, y[3] / 100); a.a = y[12] / 100; const rr = Math.hypot(x, z) / R, danger = a.chute ? 0 : borne((rr - 0.62) / 0.3), pente = W.evts.find((e) => e.type === 'pente' && e.qui.includes(a.i) && t > e.debut && t < e.fin), sup = W.evts.find((e) => e.type === 'super' && t > e.debut && t < e.fin);
    f.armer(sup ? 'super' : a.arme || 'boulet'); f.maj(dt, R, a.chute ? 0 : x, a.chute ? 0 : z, y[8] / 100, y[9] / 100, a.a, P.angle, danger, m.remous); f.M.bord.emissiveIntensity = danger > 0 ? danger * (0.9 + 0.7 * Math.sin(temps * 18)) : 0; if (danger > 0.3) a.p.peur(0.15);
    // ligne de mire : elle s'allume quand le canon est en face de quelqu'un
    let vise = 0; for (const c of A.values()) { if (c === a || c.chute || !c.y) continue; const dx = (c.y[1] - y[1]) / 100, dz = (c.y[3] - y[3]) / 100, d = Math.hypot(dx, dz); if (Math.abs(tour(a.a - Math.atan2(dx, dz))) < Math.atan(1.35 / d) && (!vise || d < vise)) vise = d; } const pret = y[13] <= 0 && t > 0, me = a.id === moi; f.trait.visible = !gagnants && t > -2 && (vise > 0 || !moi || me); const L = vise && pret ? vise - R - 1.6 : me ? 3.2 : 1.6; f.trait.position.z = R + 1.35; f.trait.scale.set(vise && pret ? 0.6 : 0.34, 1, mel(f.trait.scale.z, Math.max(0.6, L), Math.min(1, dt * 18))); f.M.trait.opacity = vise && pret ? (me || !moi ? 0.95 : 0.3) : pret ? 0.4 : 0.14; a.vise = vise && pret;
    a.p.maj(a.s, dt, temps, null);
  }
  function projectiles(dt) {
    for (const e of PR.values()) { const p = e.o.position, l = Math.hypot(e.dx, e.dy, e.dz); if (l > 0.01 && (e.arme === 'missile' || e.arme === 'vent')) e.o.lookAt(v1.set(p.x + e.dx, p.y + e.dy, p.z + e.dz)); const n = dt * 60 * M.Q.part; if (Math.random() > n) continue;
      if (e.arme === 'vent') { e.o.scale.setScalar(0.8 + Math.sin(temps * 20) * 0.12); for (let i = 0; i < 2; i++) fx.ruban(p.x, p.y + (Math.random() - 0.5), p.z, e.dx * 8, e.dz * 8, '#e8fbff', 0.6); } else if (e.arme === 'missile' || e.arme === 'ciel' || e.arme === 'super') { fx.flamme(p.x - e.dx, p.y - e.dy, p.z - e.dz, 0, 0.3, 0); if (Math.random() < 0.5) fx.poussiere(p.x - e.dx, p.y - e.dy, p.z - e.dz, 0, 0.4, 0, 0.45); } else fx.trainee(p.x, p.y, p.z, e.arme === 'dispersion' ? '#ffd24d' : e.arme === 'bombe' ? '#ff6f7e' : '#8a7fa8'); }
    for (const a of A.values()) a.f.mire.visible = false; mires = mires.filter((m) => { const k = (t - m.t0) / m.d, a = A.get(m.sur); if (k > 1.05 || !a || a.chute) return false; a.f.mire.visible = true; a.f.mire.position.set(m.x, 0.03, m.z); a.f.mire.scale.setScalar(2 - k * 1.2 + Math.sin(temps * 20) * 0.06); return true; });
  }
  // ─── Ambiance des événements ───
  function ambiance(dt) {
    const e = W.evts.find((x) => t >= x.debut && t < x.fin), f = e ? force(e, t) : 0, a = evtVu && t < evtVu.debut ? evtVu : null, m = a || e; let x = '';
    if (m && !gagnants) { const d = EVTS[m.type], s = a ? `dans ${Math.max(1, Math.ceil(m.debut - t))}` : `${Math.max(1, Math.ceil(m.fin - t))} s`; x = `<b>${d.emoji} ${d.nom.replace(' !', '')}</b><span>${s}</span>`; } html(E.evt, x); E.evt.classList.toggle('actif', !!e && !a);
    E.voile.style.setProperty('--e', e ? TEINTES[e.type] : '#fff'); E.voile.style.setProperty('--f', (f * (e?.type === 'tempete' ? 0.55 : 0.34)).toFixed(2)); if (e?.type === 'tempete') { if ((eclair -= dt) < 0) { eclair = 0.9 + Math.random() * 1.6; E.voile.classList.remove('eclair'); void E.voile.offsetWidth; E.voile.classList.add('eclair'); sons.tonnerre(); } fx.secousse(dt * 0.12); } if (e?.type === 'super' && !gagnants) for (const p of A.values()) if (!p.chute && Math.random() < dt * 5) fx.trainee(p.f.racine.position.x + (Math.random() - 0.5) * 3, 0.4, p.f.racine.position.z + (Math.random() - 0.5) * 3, '#ffe04d'); if (e?.type === 'gravite') for (let i = 0; i < 2; i++) if (Math.random() < dt * 25) fx.trainee((Math.random() - 0.5) * 24, Math.random() * 3 - 1, (Math.random() - 0.5) * 22, '#c79bff');
    sons.vent(!!e && (e.type === 'vent' || e.type === 'tempete')); const dir = e?.type === 'vent' ? e.dir : e?.type === 'tempete' ? 0.7 : null; if (dir != null) for (let i = 0; i < 3; i++) if (Math.random() < dt * 30 * f) { Object.assign(TR[iT], { t: 0, x: (Math.random() - 0.5) * 26, y: 0.3 + Math.random() * 1.6, z: (Math.random() - 0.5) * 24, a: dir, l: 1.6 + Math.random() * 2.4 }); iT = (iT + 1) % NT; }
    TR.forEach((o, i) => { o.t += dt; const k = o.t / 0.6; if (k > 1) m4.makeScale(0, 0, 0); else m4.compose(v1.set(o.x + Math.sin(o.a) * o.t * 14, o.y, o.z + Math.cos(o.a) * o.t * 14), q4.setFromAxisAngle(Y, o.a), v2.set(1, 1, o.l * Math.sin(k * Math.PI))); traits.setMatrixAt(i, m4); }); traits.instanceMatrix.needsUpdate = true;
  }
  function fete(dt) {
    tG += dt; const l = gagnants.map((id) => A.get(id)).filter(Boolean); if (tG > 0.5 && !coupe) { coupe = 1; if (l.length === 1) { const a = l[0]; mot(a.id === moi ? 'Tu gagnes !' : `${a.j.nom} gagne !`, 'gagne', 9, a.id === moi ? 'dernière bille en jeu 🎪' : 'dernière bille en jeu'); } else mot(l.length ? 'Les robots gagnent !' : 'Égalité !', 'gagne', 9); if (l.length) sons.victoire(); for (const a of l) { a.p.feter(); a.sacre = 0; } }
    if (!coupe || !l.length) return; for (const a of l.slice(0, l.length > 1 ? 0 : 1)) { a.sacre += dt; const k = doux(a.sacre / 0.6); a.f.plateau.add(a.p.racine); a.p.racine.scale.setScalar(mel(0.68, 1.05, k)); a.p.racine.position.multiplyScalar(1); a.s.cap = tour(cap); const p = a.f.racine.position; if (Math.random() < dt * 3) fx.confettis(p.x + (Math.random() - 0.5) * 3, p.y + 0.8, p.z); a.f.bille.position.set(Math.cos(a.sacre * 2.4) * 0.95, 0.24 + Math.abs(Math.sin(a.sacre * 6)) * 0.7, Math.sin(a.sacre * 2.4) * 0.95); }
    if ((artif -= dt) < 0) { artif = 0.3 + Math.random() * 0.4; const p = l[0].f.racine.position; fx.bouquet(p.x + (Math.random() - 0.5) * 14, p.y + 3 + Math.random() * 5, p.z + (Math.random() - 0.5) * 6 - Math.cos(cap) * 6, CONF[Math.floor(Math.random() * 5)]); sons.artifice(); }
  }

  // ─── Caméra : toute l'arène, toujours dans le même sens (pencher à droite = rouler à droite à l'écran) ───
  function camera(dt) {
    const c = M.camera, asp = c.aspect, me = moi && A.get(moi), l = [...A.values()].filter((a) => a.y && (!a.chute || (a.chute.t < 1.4 && a.chute.x != null))), k0 = 1 - Math.exp(-dt * 2.2); if (me?.y && !me.chute) { const v = Math.atan2(me.y[1], me.y[3]); if (Math.hypot(me.y[1], me.y[3]) > 60) cap = plan ? cap + tour(v - cap) * Math.min(1, dt * 4) : v; }
    const s = Math.sin(cap), co = Math.cos(cap); let nom, k = k0, f = 34;
    if (gagnants && coupe && gagnants.length === 1) { nom = 'gagne'; const p = A.get(gagnants[0]).f.racine.position, a = cap + Math.sin(tG * 0.45 - 0.5) * 0.5, r = asp < 1 ? 9.5 : 7.4; v1.set(p.x + Math.sin(a) * r, p.y + 2.6, p.z + Math.cos(a) * r); v2.set(p.x, p.y + 1, p.z); k = 1 - Math.exp(-dt * 3); f = 38; }
    else if (me?.y && !me.chute && t > -2.9) { nom = 'moi'; const p = me.f.racine.position, h = asp < 1; f = h ? 58 : 46; const r = h ? 4.6 : 5.2, y = h ? 5.5 : 4.4, av = h ? 2.7 : 2.4; v1.set(me.y[1] / 100 + s * r, p.y * 0.4 + y, me.y[3] / 100 + co * r); v2.set(me.y[1] / 100 - s * av, 0, me.y[3] / 100 - co * av); k = 1 - Math.exp(-dt * (t < 0 ? 3 : 9)); }
    else {
      nom = 'arene'; const u = t < 0 && !g.practice ? 1 - doux((t + 5) / 2.8) : 0, pan = cap + u * 1.1, pit = mel(0.88, 0.5, u), a = Math.sin(pan), b = Math.cos(pan), F = v3.set(a * Math.cos(pit), Math.sin(pit), b * Math.cos(pit)).clone(); let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; for (const p of l.length ? l : [...A.values()].filter((q) => q.y).slice(0, 1)) { const X = (p.y[1] * b - p.y[3] * a) / 100, Z = (p.y[1] * a + p.y[3] * b) / 100; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); }
      const tv = Math.tan((34 * Math.PI) / 360), th = tv * asp, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dx = (x1 - x0) / 2 + 2.5, dz = (z1 - z0) / 2; let r = 9; for (const [X, Z] of [[dx, dz + 2.5], [dx, -dz - 2.4]]) { const pr = Z * Math.cos(pit); r = Math.max(r, X / (th * 0.95) + pr, (Math.abs(Z) * Math.sin(pit) + 0.4) / (tv * (Z < 0 ? 0.8 : 0.9)) + pr); } r *= mel(1, 0.8, u); let bas = cz; if (g.practice && !moi) { r *= 1.22; bas += r * 0.1; } const X = cx * b + bas * a, Z = -cx * a + bas * b; v1.set(X + F.x * r, F.y * r, Z + F.z * r); v2.set(X, 0.2, Z); if (t < 0) k = 1 - Math.exp(-dt * 4);
    }
    const e = !plan ? 1 : k; plan = nom; cam.p.lerp(v1, e); cam.v.lerp(v2, e); cam.f += (f - cam.f) * e; c.position.copy(cam.p); if (c.fov !== cam.f) { c.fov = cam.f; c.updateProjectionMatrix(); } c.lookAt(cam.v); const q = fx.sec; if (q) { c.position.x += Math.sin(temps * 71) * q * 0.45; c.position.y += Math.sin(temps * 59) * q * 0.45; }
    const d = nom === 'arene' ? Math.min(17, cam.p.distanceTo(cam.v) * 0.56) : 8, o = soleil.shadow.camera; if (Math.abs(o.right - d) > 0.6) { Object.assign(o, { left: -d, right: d, top: d, bottom: -d }); o.updateProjectionMatrix(); } soleil.target.position.copy(cam.v); soleil.position.copy(cam.v).addScaledVector(v3.set(...M.A.soleil).normalize(), 34);
  }
  function etiquettes() {
    const cv = M.renderer.domElement, l = cv.clientWidth, h = cv.clientHeight; for (const a of A.values()) {
      let ok = a.y && !a.chute && !(gagnants && coupe) && !(plan === 'moi' && a.id === moi); if (ok) { const p = a.f.racine.position, r = plan === 'moi' && a.id !== moi ? 0 : 1; v1.set(p.x + Math.sin(cap) * 1.95 * r, p.y - 0.1 + (r ? 0 : 1.3), p.z + Math.cos(cap) * 1.95 * r).project(M.camera); ok = v1.z < 1 && Math.abs(v1.x) < 1.05 && Math.abs(v1.y) < 1; } a.tag.style.display = ok ? '' : 'none'; if (!ok) continue;
      a.tag.style.transform = `translate(${(((v1.x + 1) / 2) * l).toFixed(1)}px,${(((1 - v1.y) / 2) * h).toFixed(1)}px) translate(-50%,${plan === 'moi' && a.id !== moi ? '-100%' : '0'})`; const n = a.mun && a.arme !== 'boulet' ? ` ${ARMES[a.arme].emoji}${a.mun}` : ''; if (a.txt !== n) { a.txt = n; a.tag.lastChild.textContent = n; }
    }
  }

  function boucle(ms) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire(); const brut = (ms - avant) / 1000, dt = Math.min(0.05, brut); avant = ms; if (!g || !images.length || !A.size) return; temps += dt; M.taille();
    if (ecarts.length) { const vise = Math.max(...ecarts) + performance.now() / 1000 - RETARD; t = Math.abs(vise - t) > 0.5 ? vise : t + dt + (vise - t - dt) * Math.min(1, dt * 5); }
    const n = Math.ceil(-t); if (n !== compte && n >= 0 && n < 4) { compte = n; if (n > 0) { mot(String(n), 'compte', 0.95, n === 3 && moi ? 'tiens ton téléphone à plat' : ''); sons.bip(); } else { mot('FEU !', 'go', 1); sons.go(); } }
    lire(t); const me = moi && A.get(moi); if (me && !me.chute) devancer(me); file.sort((a, b) => a.t - b.t); while (file.length && (file[0].t <= t || (file[0].e === 'tir' && file[0].de === moi) || file[0].t < t - 3)) jouer(file.shift());
    for (const a of A.values()) plateforme(a, dt); projectiles(dt); ambiance(dt); if (gagnants) fete(dt); nuages.maj(dt, 0, temps); html(E.chrono, t > 0 && !g.practice ? `${Math.floor((gagnants ? (tG0 ||= t) : (tG0 = 0, t)) / 60)}:${String(Math.floor((tG0 || t) % 60)).padStart(2, '0')}` : '');
    if (motT > 0 && (motT -= dt) <= 0) E.mot.className = 'rd-mot'; fx.q = M.Q.part; fx.maj(dt, M.hauteur / (2 * Math.tan((M.camera.fov * Math.PI) / 360)) / 1.6); camera(dt); etiquettes(); M.dessiner(dt); if (document.visibilityState === 'visible') M.surveiller(brut);
  }
  let tG0 = 0;
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); sons.vent(false); for (const id of [...A.keys()]) retirer(id); fx.detruire(); traits.dispose(); traits.material.dispose(); M.detruire(); oublierPieces(); oublierPersos(); oublier(); boite.remove(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); ecarts = []; }; document.addEventListener('visibilitychange', relancer); raf = requestAnimationFrame(boucle);
  return { maj, recevoir, detruire, get mort() { return mort; }, get cap() { return cap; }, get vise() { return !!(moi && A.get(moi)?.vise); }, _debug: { M, A, PR, cam, fx, get t() { return t; }, get plan() { return plan; }, get images() { return images; }, get gagnants() { return gagnants; }, get W() { return W; } } };
}
