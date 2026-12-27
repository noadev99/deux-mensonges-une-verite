// 🚩 La Course au drapeau, côté écran : affiche sur la plage ce que le serveur calcule (positions reçues 20 fois par seconde, lissées).
// Mêmes personnages, ciel, effets et habillage que « Gare aux rondins ».
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from '../rondins/moteur/scene.js';
import { creerPerso, oublierPersos } from '../rondins/moteur/perso.js';
import { creerEffets } from '../rondins/moteur/effets.js';
import { oublier } from '../rondins/moteur/matieres.js';
import { creerPlage, etiquette } from './moteur/plage.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mel = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (k) => { k = borne(k); return k * k * (3 - 2 * k); };
const RETARD = 0.12, CONF = ['#ff6fa3', '#ffc23d', '#2fd3a7', '#4fc3ff', '#8f7bff'], CRIS = ['ALLEZ !', 'PLUS VITE !', 'OUAIS !', 'GO GO GO !', 'À FOND !'];

// joueur(id) → { nom, couleur, accessoire, visages, tete } · moi : id du joueur si l'écran est son téléphone
export async function creerPlage3D({ scene: boite, joueur, sons, actif, quality, moi = null, esc }) {
  try { await Promise.race([document.fonts.load('400 40px "Bagel Fat One"'), new Promise((r) => setTimeout(r, 900))]); } catch (e) { /* police de secours */ }
  const M = creerScene(boite.querySelector('canvas'), { nom: 'plage' }); M.demarrer(quality); const plage = creerPlage(M.scene), monde = new THREE.Group(); M.scene.add(monde); const fx = creerEffets(monde, { fumee: 900, etoiles: 360 });
  let soleil = null; M.scene.traverse((o) => { if (o.isDirectionalLight) soleil = o; }); Object.assign(soleil.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 }); soleil.shadow.camera.updateProjectionMatrix();
  const hud = boite.querySelector('.rd-hud'); hud.innerHTML = '<div class="pl-vite"></div><div class="rd-manche"></div><div class="rd-chrono"></div><div class="pl-clas"></div><div class="pl-feu"><i></i><i></i><i></i></div><div class="rd-noms"></div><div class="rd-fil"></div><div class="pl-barre"><div></div></div><div class="rd-mot"></div>';
  const q = (s) => hud.querySelector(s), E = { vite: q('.pl-vite'), manche: q('.rd-manche'), chrono: q('.rd-chrono'), clas: q('.pl-clas'), feu: q('.pl-feu'), noms: q('.rd-noms'), fil: q('.rd-fil'), barre: q('.pl-barre'), mot: q('.rd-mot') }, html = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } };
  // traits de vitesse : fines lames blanches posées dans l'air, que la caméra dépasse
  const NT = 46, traits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), NT), TR = Array.from({ length: NT }, () => ({ t: 9 })); let iT = 0; traits.frustumCulled = false; monde.add(traits); const m4 = new THREE.Matrix4();

  let g = null, cle = null, raf = 0, avant = performance.now(), mort = false, temps = 0, images = [], ecarts = [], t = -5, compte = 9, gagnant = null, tG = 0, motT = 0, lumiere = 0, tete = null, teteT = 0, derniere = false, cris = [], criT = 2, premiere = true, plan = '', cadre = 0, artif = 0, arrives = [];
  const A = new Map(), cam = { p: V(0, 5, 10), v: V(), f: 34 }, v1 = V(), v2 = V(), v3 = V();
  function mot(texte, classe = '', duree = 1.2, sous = '') { E.mot.className = 'rd-mot'; E.mot.innerHTML = texte ? `<b>${esc(texte)}</b>${sous ? `<span>${esc(sous)}</span>` : ''}` : ''; void E.mot.offsetWidth; if (texte) E.mot.className = `rd-mot on ${classe}`; motT = duree; }
  function dire(txt, c) { const d = document.createElement('div'); d.style.setProperty('--c', c); d.innerHTML = txt; E.fil.append(d); while (E.fil.children.length > 2) E.fil.firstChild.remove(); setTimeout(() => d.remove(), 2600); }
  function retirer(id) { const a = A.get(id); if (!a) return; a.p.detruire(); a.tag.remove(); A.delete(id); }
  const nomDe = (a) => (a.id === moi ? 'Toi' : a.j.nom), mat = () => g.mode.id === 'mat';

  // ─── Nouvel état du salon ───
  function maj(etat) {
    g = etat; if (g.phase !== 'race') return;
    if (cle !== g.cle) {
      cle = g.cle; boite.classList.toggle('essai', !!g.practice); boite.classList.toggle('grimpe', g.mode.id === 'mat'); lumiere = -1; E.feu.className = 'pl-feu'; for (const id of [...A.keys()]) retirer(id); images = []; ecarts = []; t = -5.2; compte = 9; gagnant = null; tG = 0; tete = null; derniere = false; plan = ''; arrives = []; cadre = 0; E.fil.innerHTML = ''; mot('');
      const amb = M.ambiance(g.mode.ciel); plage.ambiance(amb, g.mode.ciel); const J = g.players.map((id) => joueur(id) || { nom: '?', couleur: '#cccccc', visages: {}, accessoire: 0, tete: '' });
      plage.piste({ mode: g.mode.id, n: J.length, len: g.mode.len, couleurs: J.map((j) => j.couleur), part: M.Q.part }); for (const c of cris) c.t.dispose(); cris = [...CRIS.map((x) => etiquette(x)), ...J.map((j) => etiquette(`ALLEZ ${j.nom.toUpperCase()} !`, j.couleur))];
      g.players.forEach((id, i) => { const j = J[i], p = creerPerso(j, i * 1.7), tag = document.createElement('span'); monde.add(p.racine, p.ombre); tag.style.setProperty('--c', j.couleur); tag.className = id === moi ? 'moi' : ''; tag.textContent = id === moi ? 'TOI' : j.nom; E.noms.append(tag); A.set(id, { id, i, j, p, tag, x: plage.P.lignes[i], d: 0, v: 0, f: 0, e: 0, y: 0, pas: 0, cap: Math.PI, s: {} }); });
      html(E.manche, g.practice ? '<b>🎯 Entraînement</b><span>rien ne compte, on repart au début</span>' : `<b>${esc(g.mode.name)}</b><span>Manche ${g.round} / ${g.totalRounds}</span>`);
      E.clas.innerHTML = g.practice ? '' : [...A.values()].map((a) => `<div data-id="${esc(a.id)}" class="${a.id === moi ? 'moi' : ''}" style="--c:${a.j.couleur}"><b></b>${a.j.tete}<span>${esc(a.j.nom)}</span><i></i></div>`).join(''); for (const a of A.values()) { a.ligne = E.clas.querySelector(`[data-id="${CSS.escape(a.id)}"]`); a.rang = -1; }
      E.barre.className = `pl-barre ${mat() ? 'mat' : ''}`; E.barre.innerHTML = `<div>${[...A.values()].map((a) => `<em data-id="${esc(a.id)}" class="${a.id === moi ? 'moi' : ''}">${a.j.tete}</em>`).join('')}</div><u>🚩</u>`; for (const a of A.values()) a.point = E.barre.querySelector(`[data-id="${CSS.escape(a.id)}"]`);
      E.feu.style.display = g.light ? '' : 'none'; if (g.image) images.push(g.image);
      if (premiere) { premiere = false; plage.maj(0, 0, 0); M.prechauffer(); } if (!g.practice) sons.manche(); sons.foule(actif);
    }
  }
  function recevoir(m) { if (!g || m.k !== cle) return; const w = performance.now() / 1000; if (images.length && m.i[0] <= images[images.length - 1][0]) return; images.push(m.i); if (images.length > 30) images.shift(); ecarts.push(m.i[0] - w); if (ecarts.length > 50) ecarts.shift(); }
  // position d'un coureur à l'instant w, entre deux images reçues
  function lire(i, w) {
    let n = images.length - 1; while (n > 0 && images[n - 1][0] >= w) n--; const b = images[n], a = images[n - 1] || b, y = b[2 + i], x = a[2 + i]; if (!y) return [0, 0, 0, 0];
    if (w > b[0]) return [y[0] + (y[3] ? 0 : y[1] * Math.min(0.2, w - b[0])), y[1], y[2], y[3]]; const k = a === b ? 1 : borne((w - a[0]) / (b[0] - a[0] || 1)); if (y[0] < x[0] - 3) return y; return [mel(x[0], y[0], k), mel(x[1], y[1], k), mel(x[2], y[2], k), k < 1 ? x[3] : y[3]];
  }

  // ─── Un coureur : course, chute, arrivée ───
  function coureur(a, dt) {
    const [d, v, f, e] = lire(a.i, t), M0 = g.mode, mt = mat(), len = M0.len, avantD = a.d, avantE = a.e; a.v = v; a.f = f; a.e = e;
    if (e === 2 && avantE !== 2) { a.chute = { t: 0, z: Math.max(avantD, a.dVu || 0) }; sons.pris(); fx.choc(a.x, 1, -a.chute.z, 0, 4, a.j.couleur); dire(`${a.j.tete}<b>${esc(nomDe(a))}</b> ${a.id === moi ? 'as' : 'a'} bougé au rouge !`, a.j.couleur); if (a.id === moi) mot('Au rouge !', 'out', 1.4, 'Retour au départ'); }
    if (g.practice && d < avantD - 5 && e !== 2) { fx.confettis(a.x, 1, -len); fx.onde(a.x, 0, 1.2); if (a.id === moi || !moi) sons.arrive(); }
    a.d = d; if (e !== 2 && !a.chute) a.dVu = d;
    if (e === 1 && avantE !== 1 && !a.fin) arriver(a);
    let x = a.x, y = 0, z = -d, etat = 0, cap = Math.PI, vz = -v, vy = 0, grimpe = false; const sp = mt ? 0 : borne((v - 2.4) / (M0.max - 2.6));
    if (mt) { z = 0.43; y = d; vz = 0; vy = v; grimpe = t > -0.6; if (!grimpe) z = 1.5 - 1.07 * doux((t + 1.6) / 1); }
    if (a.chute) { const c = a.chute; c.t += dt; const k = Math.min(1, c.t / 1.15); z = -c.z * (1 - k); y = Math.sin(k * Math.PI) * Math.min(5, 1.8 + c.z * 0.06); etat = 2; vz = 0; if (k >= 1) { a.chute = null; fx.recevoir(a.x, 0, 1.4); jet(a.x, 0, 14, 0); sons.reception(); } else if (Math.random() < dt * 30) fx.trainee(a.x, y + 0.6, z, a.j.couleur); }
    if (a.fin) {
      const F = a.fin; F.t += dt; const k = Math.min(1, F.t / F.D); cap = 0;
      if (mt) { y = mel(len, len + 0.2, k) + Math.sin(k * Math.PI) * 0.7; z = mel(0.43, 0.02, k); etat = k < 1 ? 1 : 0; vy = k < 0.5 ? 2 : -2; grimpe = false; }
      else if (F.rang === 0) { x = mel(a.x, 0, doux(k)); z = mel(-len, -(len + 3.0), k); y = Math.sin(k * Math.PI) * 1.5; etat = k < 1 ? 1 : 0; vy = k < 0.5 ? 4 : -4; vz = k < 1 ? -6 : 0; cap = k < 1 ? Math.PI : 0; if (k >= 1) y = plage.hautPodium; }
      else { x = mel(a.x, F.x, doux(k)); z = mel(-len, F.z, 1 - (1 - k) ** 2); vz = -(1 - k) * 8; cap = k < 0.85 ? Math.PI : 0; }
      if (k >= 1 && !F.fait) { F.fait = true; fx.recevoir(x, z, 1); if (F.rang < 3) a.p.feter(); if (F.rang === 0) triomphe(a, x, z); }
    }
    let c = cap - a.cap; a.cap += Math.atan2(Math.sin(c), Math.cos(c)) * Math.min(1, dt * 10); if (a.chute) a.cap = 0;
    // sable qui vole sous les pieds, à chaque foulée
    if (!mt && etat === 0 && Math.abs(vz) > 0.8 && t > 0) { a.pas -= dt * Math.abs(vz); if (a.pas < 0) { a.pas = 0.75 + sp * 0.55; a.cote = -(a.cote || 1); jet(x + a.cote * 0.17, z + 0.1, 2 + Math.round(sp * 7), Math.abs(vz)); if (sp > 0.35) fx.poussiere(x, 0.08, z + 0.3, 0, 0.7, Math.abs(vz) * 0.12, 0.3 + sp * 0.35); if (a.id === moi || (!moi && a.id === tete)) sons.pas(sp); } }
    if (!mt && etat === 0 && sp > 0.72 && !a.fin && Math.random() < dt * 26) fx.trainee(x, 0.75, z + 0.45, a.j.couleur);
    if (mt && grimpe && v < -0.3 && d > 0.05 && Math.random() < dt * 14) fx.poussiere(x + 0.2, y + 0.3, z, 0, 0.6, 0.5, 0.25);
    if (M0.id === 'feu' && lumiere === 2 && v > 3) a.p.peur(0.2);
    Object.assign(a.s, { x, y, z, vx: 0, vy, vz, cap: a.cap, etat, sprint: a.fin ? 0.4 : sp, grimpe }); a.p.maj(a.s, dt, temps, null); if (mt && !a.fin) a.p.ombre.position.z = 0.5;
  }
  function jet(x, z, n, v) { for (let i = 0; i < n; i++) fx.sable(x, 0.05, z, 0, 1.6 + v * 0.28, v ? v * 0.3 : (Math.random() - 0.5) * 6, 0.19 + v * 0.01); }
  function arriver(a) {
    arrives.push(a.id); const s = g.finished.indexOf(a.id), rang = s >= 0 ? s : arrives.length - 1, cote = a.x < 0 || (a.x === 0 && rang % 2) ? -1 : 1; a.fin = { t: 0, rang, D: mat() ? 0.5 : rang ? 0.9 : 0.55, x: cote * Math.max(2.5, Math.abs(a.x)), z: -(g.mode.len + 2.2 + (rang % 3) * 0.9) };
    if (rang === 0) { gagnant = a; tG = 0; sons.drapeau(); } else { fx.confettis(a.x, mat() ? g.mode.len : 0.5, mat() ? 0.4 : -g.mode.len); sons.arrive(); dire(`${a.j.tete}<b>${esc(nomDe(a))}</b> ${rang + 1}ᵉ au drapeau`, a.j.couleur); }
  }
  // victoire : le drapeau dans la main, le podium de sable qui jaillit, confettis et feux d'artifice
  function triomphe(a, x, z) {
    const d = mat() ? plage.P.drapeaux[a.i] : plage.P.drapeau; a.porte = d; if (!mat()) { plage.podiumMonte(); jet(0, z, 40, 0); fx.onde(0, z, 3, 0xffe9b0); } plage.feter(); fx.secousse(0.2); for (let i = 0; i < 3; i++) fx.confettis(x + (i - 1) * 1.6, a.s.y + 0.5, z); artif = 0.2; for (const c of cris) c.t.dispose(); cris = [`BRAVO ${a.j.nom.toUpperCase()} !`, 'BRAVO !', 'HOURRA !', 'OUAIS !'].map((x, i) => etiquette(x, i ? undefined : a.j.couleur));
    mot(a.id === moi ? 'Tu' : a.j.nom, 'gagne', 9, a.id === moi ? 'attrapes le drapeau !' : 'attrape le drapeau !'); sons.victoire();
  }
  function fete(dt) {
    const a = gagnant; tG += dt; if (!a?.fin?.fait) return; const s = a.s, d = a.porte, w = Math.sin(temps * 5) * 0.28; v1.set(s.x + 0.62, s.y + 0.55 + Math.abs(Math.sin(a.fin.t * 6.2)) * 0.5, s.z + 0.16); if (!mat()) d.scale.setScalar(mel(d.scale.x, 0.5, Math.min(1, dt * 8))); d.position.lerp(v1, Math.min(1, dt * 14)); d.rotation.z = -0.22 + w;
    if (Math.random() < dt * 2.6) fx.confettis(s.x + (Math.random() - 0.5) * 3, s.y + 0.6, s.z); artif -= dt; if (artif < 0) { artif = 0.35 + Math.random() * 0.45; const X = s.x + (Math.random() - 0.5) * 15, Y = s.y + 5.5 + Math.random() * 4.5; fx.bouquet(X, Y, s.z - 7 - Math.random() * 6, CONF[Math.floor(Math.random() * 5)]); sons.artifice(); }
  }

  // ─── Classement en direct ───
  function classer(dt) {
    const l = [...A.values()].sort((a, b) => (a.fin && b.fin ? a.fin.rang - b.fin.rang : a.fin ? -1 : b.fin ? 1 : Math.abs(a.d - b.d) < 0.05 ? a.i - b.i : b.d - a.d)), max = l[0]?.d || 0;
    l.forEach((a, r) => { if (a.point) a.point.style.setProperty('--k', borne(a.d / g.mode.len).toFixed(3)); if (!a.ligne) return; if (a.rang !== r) { a.rang = r; a.ligne.style.setProperty('--r', r); a.ligne.firstChild.textContent = r + 1; a.ligne.classList.toggle('un', r === 0); } const x = a.fin ? '🚩' : t < 0 || !r ? '' : `−${(max - a.d).toFixed(max - a.d < 10 ? 1 : 0).replace('.', ',')} m`; if (a.ecart !== x && (temps - (a.ecartT || 0) > 0.2 || a.fin)) { a.ecart = x; a.ecartT = temps; a.ligne.lastChild.textContent = x; } });
    if (t < 1.5 || gagnant || g.practice || l.length < 2) { tete = l[0]?.id; return; } teteT += dt;
    if (l[0].id !== tete && l[0].d - l[1].d > (mat() ? 0.15 : 0.7) && teteT > 1.6) { tete = l[0].id; teteT = 0; dire(`${l[0].j.tete}<b>${l[0].id === moi ? 'Tu' : esc(nomDe(l[0]))}</b> ${l[0].id === moi ? 'prends' : 'prend'} la tête !`, l[0].j.couleur); sons.encourager(); }
    if (!derniere && max > g.mode.len * 0.8) { derniere = true; mot(mat() ? 'Presque en haut !' : 'Dernière ligne droite !', 'alerte', 1.6); sons.encourager(1); }
  }

  // ─── Caméra ───
  const viser = (px, py, pz, x, y, z, f = 34) => { v1.set(px, py, pz); v2.set(x, y, z); v3.x = f; };
  function camera(dt) {
    const c = M.camera, asp = c.aspect, haut = asp < 1, P = plage.P, D = P.demi, len = g.mode.len, l = [...A.values()]; if (!l.length) return; const L = Math.max(...l.map((a) => (a.fin ? len : a.d))), me = moi && A.get(moi); let nom, k = 4;
    const largeur = (w) => w / (2 * Math.tan((34 * Math.PI) / 360) * asp);          // recul pour voir w mètres de large
    if (gagnant && tG > 0.15 && (!me || me.fin || tG < 4.2)) { nom = 'gagne'; const s = gagnant.s, a = Math.sin(tG * 0.5 - 0.5) * 0.75, r = mel(haut ? 9.5 : 8.5, haut ? 7.6 : 6.4, doux(tG / 2)); viser(s.x + Math.sin(a) * r, s.y + 1.7, s.z + Math.cos(a) * r, s.x, s.y + 1.65, s.z, 38); }
    else if (t < -3.1 && !g.practice) { nom = 'survol'; const u = doux((t + 5.2) / 2.1); if (P.mt) viser(mel(9, 0, u), mel(len + 5, 6, u), mel(9, 15, u), 0, mel(len + 1, 4, u), 0, 40); else { const z = mel(-(len - 4), -8, u); viser(D + 4, 5.2, z + 11, -1, 1.4, z - 3, 42); } }
    else if (t < -0.9 && !P.mt) { nom = 'visages'; const r = Math.max(5, largeur(D * 2 + 1.6)); viser(mel(-0.8, 0.8, (t + 3.1) / 2.2), 1.5 + r * 0.05, -r, 0, 1, 0); }
    else if (P.mt) { nom = 'mats'; if (haut && me) { const r = 11.5; viser(me.x * 0.7 + 2.2, me.s.y + 1.4, r, me.x * 0.85, me.s.y + 1.9, 0); } else { const der = Math.min(len, ...l.map((a) => (a.fin ? len : a.d))), H = Math.max(8.5, L - der + 6), y = Math.max(H / 2 - 0.6, (L + der) / 2 + 1.2), r = Math.max(H / (2 * Math.tan((34 * Math.PI) / 360)), largeur(D * 2 + 5)); viser(Math.sin(temps * 0.2) * 3, y + 0.6, r, 0.8, y, 0); k = 2; } }
    else if (!moi && L > len - 15) { nom = 'arrivee'; viser(D + 6.5, 3, -(len - 6.5), -0.3, 1.3, -(len - 0.6), 46); }
    else {
      nom = 'course'; const vit = borne(((me || l.find((a) => a.id === tete) || l[0]).v - 2) / 7.5), f = 34 + vit * 13;
      if (me) { const r = haut ? 9.5 : 8; viser(me.x * 0.75 + (haut ? 1.6 : 3.2), 3.1 + (haut ? 1.1 : 0), me.s.z + r, me.x * 0.8, 1.1, me.s.z - 3.2, f); if (me.chute) k = 3; }
      else { const pres = l.filter((a) => !a.fin && L - a.d < 13), der = Math.min(L, ...pres.map((a) => a.d)), S = L - der, r = Math.max(7.6, S * 0.66 + 6, D * 1.2 + 3.6), z = -(L * 0.62 + der * 0.38); viser(r * 0.5 + 0.6, r * 0.42 + 0.5, z + r * 0.84, 0.5, 0.9, z - 2.6, f); k = 3; }
    }
    const e = nom !== plan ? 1 : 1 - Math.exp(-k * dt); if (nom !== plan && plan === 'course' && nom === 'gagne') cadre = 1; plan = nom; if (P.arches) { P.arches[0].visible = nom === 'survol' || nom === 'visages'; P.arches[1].visible = nom !== 'gagne'; }
    if (nom === 'course') { const dz = v1.z - cam.p.z; cam.p.lerp(v1, e); cam.p.z += dz * (1 - e) * (e < 1 ? borne(dt * 6) : 0); } else cam.p.lerp(v1, e); cam.v.lerp(v2, e); cam.f += (v3.x - cam.f) * (e === 1 ? 1 : Math.min(1, dt * 3));
    c.position.copy(cam.p); if (c.fov !== cam.f) { c.fov = cam.f; c.updateProjectionMatrix(); } c.lookAt(cam.v); const s = fx.sec; if (s) { c.position.x += Math.sin(temps * 71) * s * 0.4; c.position.y += Math.sin(temps * 59) * s * 0.4; }
    const z = nom === 'survol' || nom === 'arrivee' || nom === 'gagne' || nom === 'mats' ? cam.v.z : cam.v.z + 1; soleil.target.position.set(cam.v.x, nom === 'mats' ? cam.v.y : 0, z); soleil.position.copy(soleil.target.position).addScaledVector(v3.set(...M.A.soleil).normalize(), 34);
  }
  function vitesse(dt) {
    const R = moi ? A.get(moi) : A.get(tete), sp = R && !R.fin && !mat() && t > 0 && plan === 'course' ? borne((R.v - 4) / 5) : 0; E.vite.style.opacity = (sp * 0.75).toFixed(2);
    if (sp > 0.1 && Math.random() < dt * 34 * sp * M.Q.part) { const o = TR[iT]; iT = (iT + 1) % NT; Object.assign(o, { t: 0, x: (Math.random() - 0.5) * (plage.P.demi * 2 + 6), y: 0.5 + Math.random() * 3.2, z: R.s.z - 4 - Math.random() * 9, l: 1.2 + sp * 2.8 }); }
    TR.forEach((o, i) => { o.t += dt; if (o.t > 0.75) m4.makeScale(0, 0, 0); else m4.makeScale(1, 1, o.l * Math.sin((o.t / 0.75) * Math.PI)).setPosition(o.x, o.y, o.z + o.t * 9); traits.setMatrixAt(i, m4); }); traits.instanceMatrix.needsUpdate = true;
  }
  function etiquettes() { const cv = M.renderer.domElement, l = cv.clientWidth, h = cv.clientHeight, vu = plan !== 'survol' && !(plan === 'gagne' && gagnant); for (const a of A.values()) { v1.set(a.s.x, a.s.y + 1.95, a.s.z).project(M.camera); const ok = vu && !a.chute && v1.z < 1 && Math.abs(v1.x) < 1.05; a.tag.style.display = ok ? '' : 'none'; if (ok) a.tag.style.transform = `translate(${(((v1.x + 1) / 2) * l).toFixed(1)}px,${(((1 - v1.y) / 2) * h).toFixed(1)}px) translate(-50%,-100%)`; } }

  function boucle(ms) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire(); const brut = (ms - avant) / 1000, dt = Math.min(0.05, brut); avant = ms; if (!g || !images.length || !A.size) return; temps += dt; M.taille();
    if (ecarts.length) { const vise = Math.max(...ecarts) + performance.now() / 1000 - RETARD; t = Math.abs(vise - t) > 0.5 ? vise : t + dt + (vise - t - dt) * Math.min(1, dt * 5); }
    const n = Math.ceil(-t); if (n !== compte && n >= 0 && n < 4) { compte = n; if (n > 0) { mot(String(n), 'compte', 0.95); sons.bip(); } else { mot(moi ? 'SECOUE !' : 'SECOUEZ !', 'go', 1); sons.go(); for (const a of A.values()) jet(a.x, 0.3, mat() ? 0 : 8, 3); } }
    const im = images.find((x) => x[0] >= t) || images[images.length - 1]; if (g.light && im[1] !== lumiere) { lumiere = im[1]; E.feu.className = `pl-feu f${lumiere}`; if (t > 0 && !gagnant) { if (lumiere === 2) mot('STOP !', 'out', 0.9); else if (lumiere === 0) mot(moi ? 'SECOUE !' : 'SECOUEZ !', 'go', 0.7); sons.feu(lumiere); } } if (!g.light) lumiere = 0; boite.classList.toggle('avant', t < -0.9 && !g.practice); if (gagnant) E.feu.style.display = 'none'; boite.classList.toggle('rouge', g.light && lumiere === 2 && !gagnant);
    for (const a of A.values()) coureur(a, dt); if (gagnant) fete(dt); classer(dt); const L = Math.max(...[...A.values()].map((a) => (a.fin ? g.mode.len : a.d))), zf = mat() ? -6 : -L; plage.maj(dt, temps, zf); plage.feu(lumiere, -Math.min(g.mode.len + 2, (moi ? A.get(moi)?.d ?? L : L) + 15), dt, !gagnant);
    if (t > 0.5 && (criT -= dt) < 0) { criT = (gagnant ? 0.35 : derniere ? 0.5 : 0.85) + Math.random() * 0.8; const l = [...A.values()], a = l[Math.floor(Math.random() * l.length)], c = gagnant?.porte ? cris[Math.floor(Math.random() * cris.length)] : Math.random() < 0.55 ? cris[CRIS.length + a.i] : cris[Math.floor(Math.random() * CRIS.length)]; plage.crier(c, mat() ? -7 : -(moi && A.get(moi) && !gagnant ? A.get(moi).d : L) - 3, !moi || !!gagnant); if (Math.random() < 0.4) sons.encourager(); }
    html(E.chrono, t > 0 && !g.practice ? `${((gagnant ? g.times?.[gagnant.id] / 1000 || (gagnant.temps ??= t) : t)).toFixed(1).replace('.', ',')} s` : '');
    if (motT > 0 && (motT -= dt) <= 0) E.mot.className = 'rd-mot'; vitesse(dt); fx.q = M.Q.part; fx.maj(dt, M.hauteur / (2 * Math.tan((M.camera.fov * Math.PI) / 360)) / 1.6); camera(dt); etiquettes(); M.dessiner(dt); if (document.visibilityState === 'visible') M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); for (const id of [...A.keys()]) retirer(id); for (const c of cris) c.t.dispose(); plage.detruire(); fx.detruire(); traits.dispose(); traits.material.dispose(); M.detruire(); oublierPersos(); oublier(); boite.remove(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); ecarts = []; }; document.addEventListener('visibilitychange', relancer); raf = requestAnimationFrame(boucle);
  return { maj, recevoir, detruire, get mort() { return mort; }, _debug: { M, A, cam, fx, plage, get t() { return t; }, get plan() { return plan; }, get images() { return images; }, get lumiere() { return lumiere; } } };
}
