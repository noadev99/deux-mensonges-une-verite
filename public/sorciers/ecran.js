// 🎬 Le duel à l'écran : relie les images et les événements du serveur (ou de la page, dans la version en un fichier) aux sorciers, aux sorts, à la caméra, aux sons et à l'affichage.
// Le serveur décide de tout. Ici on rejoue ses images avec un léger retard constant, pour que chaque choc tombe exactement au bon moment.
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from './scene.js';
import { creerAcademie, FACADE } from './academie.js';
import { borne, doux, melange, oublier, textures } from './matieres.js';
import { creerSorcier, statue } from './sorcier.js';
import { COUL, creerSorts, DX, LISTE } from './sorts.js';
import { creerInterface, dessinerArbre } from './interface.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const CONTRE = { feu: 'Le feu fait fondre la glace', glace: 'La glace éteint le feu' };

// joueur(id) → { nom, titre, couleur, avatar, graine } · panneau(g), accueil(g) → affiches · moi : identifiant du joueur si la scène est sur son téléphone
export async function creerEcran({ scene: boite, regles, joueur, sons, actif, quality, panneau, accueil, esc, moi = null, retardImage = 0.085 }) {
  await Promise.race([Promise.all([document.fonts?.load("700 40px 'Cinzel Decorative'"), document.fonts?.load("700 40px 'Cinzel'")]).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  const M = creerScene(boite.querySelector('canvas')); M.demarrer(quality); const souffle = () => new Promise((r) => setTimeout(r, 0)); textures(M.Q.tex); await souffle();
  const gs = statue(), A = creerAcademie(M, { statue: gs }); M.environnement(); await souffle(); const F = creerSorts(M, A), ui = creerInterface(boite, { esc, sorts: regles.SORTS });
  let g = null, raf = 0, avant = performance.now(), mort = false, cle = '', phase = '', rythme = 1, rythmeC = 1, suite = [], T = 0, tP = 0, etape = 0, finale = false; const acteurs = new Map(), v1 = V(), v2 = V(), main = [V(), V()];
  const plusTard = (s, f) => suite.push({ t: s, f }), liste = () => [...acteurs.values()], duo = () => { const c = g?.c; return c ? [acteurs.get(c.a), acteurs.get(c.b)] : []; };
  function vider() { for (const a of acteurs.values()) a.s.detruire(); acteurs.clear(); F.vider(); suite = []; flux.vider(); rythme = rythmeC = 1; ui.noms([]); ui.lutte(null); ui.compte(''); }
  function ajouter(id, i) { const j = joueur(id) || { nom: '?', couleur: '#5a2a86', graine: 0 }, s = creerSorcier({ couleur: j.couleur, graine: j.graine }); M.scene.add(s.racine); const a = { id, j, s, i, cote: i ? 1 : -1, recul: 0, vr: 0, z: 0, tourne: 0, haut: 0, bloque: 0, mode: '' }; acteurs.set(id, a); return a; }

  // ═══ Images du duel : on garde les dernières, on affiche avec un petit retard, on déclenche les événements à leur heure ═══
  const flux = { L: [], E: [], dec: null, t: 0, k: null, vider() { flux.L = []; flux.E = []; flux.dec = null; flux.t = 0; flux.img = null; }, img: null,
    ajouter(m) { const n = performance.now() / 1000; if (m.i) { const d = m.i.t - n; if (flux.dec == null || Math.abs(d - flux.dec) > 0.6) flux.dec = d; else flux.dec += (d - flux.dec) * (d > flux.dec ? 0.25 : 0.03); flux.L.push(m.i); if (flux.L.length > 14) flux.L.shift(); } if (m.e) flux.E.push(...m.e); },
    avancer() {
      const L = flux.L; if (!L.length) return null; flux.t = Math.max(flux.t, Math.min(performance.now() / 1000 + flux.dec - retardImage, L[L.length - 1].t + 0.12)); const t = flux.t; while (flux.E.length && flux.E[0].t <= t + 0.004) evenement(flux.E.shift());
      let b = L.findIndex((x) => x.t >= t); if (b < 0) b = L.length - 1; const B = L[b], Av = L[Math.max(0, b - 1)], k = B.t > Av.t ? borne((t - Av.t) / (B.t - Av.t), 0, 1.6) : 1, im = { t, h: B.h, r: B.r, W: B.W.map((w, i) => { const v = Av.W[i], r = w.slice(); for (const n of [0, 1]) r[n] = melange(v[n], w[n], Math.min(1, k)); for (const n of [4, 5]) if (v[3] === w[3] && w[n] >= v[n]) r[n] = melange(v[n], w[n], Math.min(1, k)); return r; }), P: B.P.map((p) => { const q = Av.P.find((x) => x[0] === p[0]); if (!q) return p; const r = p.slice(); r[3] = q[3] + (p[3] - q[3]) * k; return r; }), L: B.L && Av.L ? [melange(Av.L[0], B.L[0], Math.min(1, k)), melange(Av.L[1], B.L[1], k), ...B.L.slice(2)] : B.L };
      // un sort lancé juste avant l'image suivante n'attend pas : il part au moment de l'événement
      flux.img = im; return im;
    } };

  // ═══ Caméra de cinéma ═══
  const cam = { nom: '', t: 0, p: V(0, 3, 14), l: V(0, 2, 0), f: 40, vp: V(0, 3, 14), vl: V(0, 2, 0), vf: 40, raideur: 5, qui: null, x: 0, c: -1 };
  const large = (demi) => demi / (Math.tan((cam.vf * PI) / 360) * Math.max(0.4, M.camera.aspect)), etroit = () => M.camera.aspect < 0.95;
  // écran partagé : deux personnes face à face sur une télé en largeur. Une seule personne (contre l'ordinateur, ou sur son téléphone) : une caméra derrière elle.
  let deux = false; const cam2 = { p: V(), l: V(), f: 40 }, but2 = { p: V(), l: V() }, humain = (id) => !!id && !g?.cb?.[id];
  const deuxVues = () => cam.nom === 'combat' && !moi && !!g?.c && humain(g.c.a) && humain(g.c.b) && M.cadre(deux) >= 1.2, soi = () => { const c = g?.c; if (!c) return null; const id = moi ? [c.a, c.b].find((x) => x === moi) : humain(c.a) !== humain(c.b) ? (humain(c.a) ? c.a : c.b) : null; return id ? acteurs.get(id) : null; };
  const derriere = (a, p, l, demi) => { const c = a.cote, W = flux.img?.W[a.i], ch = W ? W[5] : 0, x = a.s.racine.position, r = demi ? 1 : 0.92; p.set(c * (DX + (3.75 - ch * 0.3) * r) + (x.x - c * DX) * 0.5, 2.35 + Math.sin(T * 0.31) * 0.04, 1.35 * r + x.z * 0.45); l.set(-c * 0.87, 1.36, x.z * 0.2); };
  function plan(nom, { qui = null, couper = false, raideur = 4.5, cote = -1 } = {}) { cam.nom = nom; cam.t = 0; cam.qui = qui; cam.raideur = raideur; cam.c = cote; cam.neuf = couper; }
  function filmer(dt) {
    M.cadre(false); let partage = false; cam.t += dt; const t = cam.t, p = cam.vp, l = cam.vl, a = cam.qui, ax = a ? a.s.racine.position : v1.set(0, 0, 0), c = cam.c; cam.vf = 38;
    if (cam.nom === 'seuil') { const k = T * 0.06; cam.vf = 48; p.set(Math.sin(k) * 5, 3.1 + Math.sin(k * 1.7) * 0.7, 12.5); l.set(Math.sin(k) * -1, 4.6, -6); }
    else if (cam.nom === 'tableau') { cam.vf = 52; p.set(-7 + t * 0.5, 5.4 - t * 0.12, 9); l.set(1.5 - t * 0.1, 4.4, -8); }
    else if (cam.nom === 'entree') { cam.vf = 34; p.set(ax.x + c * -2.3 + t * 0.08 * c, 0.95 + t * 0.09, ax.z + 4.3); l.set(ax.x + c * 0.25, 1.62, ax.z); }
    else if (cam.nom === 'face') { cam.vf = 24; p.set(ax.x - c * 2.7, 1.72, ax.z + 1.75 + t * 0.05); l.set(ax.x - c * 0.05, 1.83, ax.z); }
    else if (cam.nom === 'lutte') { const k = t * 0.16 * c; cam.vf = 36; const d = Math.max(7.2, large(4.6)); p.set(Math.sin(k) * d * 0.55, 1.15 + t * 0.26, Math.cos(k) * d - t * 0.25); l.set((F.xLutte || 0) * 0.35, 1.7, 0); }
    else if (cam.nom === 'explosion') { cam.vf = 42; p.set(cam.x * 0.2, 2.5 + t * 0.25, Math.max(9.2, large(4.8)) + t * 0.5); l.set(cam.x * 0.2, 1.9, 0); }
    else if (cam.nom === 'ko') { cam.vf = 34; p.set(ax.x + c * -3.2, 0.55 + t * 0.12, 3.5); l.set(ax.x + c * 0.3, 0.95 - Math.min(0.35, t * 0.25), 0); }
    else if (cam.nom === 'vainqueur') { const k = 0.5 + t * 0.12; cam.vf = 32; p.set(ax.x - c * Math.cos(k) * 4.3, 1.0 + t * 0.06, Math.sin(k) * 4.3 + 0.4); l.set(ax.x, 1.95, 0); }
    else if (cam.nom === 'resultat') { cam.vf = 34; const w = etroit(); p.set(ax.x - c * 1.6 + (w ? 0 : 0.9), 1.5, w ? 6.6 : 5.4); l.set(ax.x + (w ? 0 : 1.35), w ? 0.9 : 1.75, 0); }
    else if (cam.nom === 'essai') { cam.vf = 40; const n = Math.max(2, acteurs.size); p.set(Math.sin(T * 0.2) * 0.4, 2.5, Math.max(7.5, large(Math.min(5.2, n * 0.85) + 0.9)) + 1); l.set(0, 1.55, 0); }
    else if (deuxVues()) { cam.vf = 40; const [A, B] = duo(); derriere(A, p, l, true); derriere(B, but2.p, but2.l, true); partage = true; }
    else if (cam.nom === 'combat' && soi()) { const e = M.camera.aspect; cam.vf = e < 0.95 ? 52 : 38; derriere(soi(), p, l, e < 1.2); }
    else { cam.vf = 36; const im = flux.img, ch = im ? Math.max(im.W[0][5], im.W[1][5]) : 0, y = etroit() ? 1.4 : 1.9; p.set(Math.sin(T * 0.23) * 0.5, 1.95 + Math.sin(T * 0.31) * 0.1, Math.max(8.8, large(4.95)) - ch * 0.55); l.set(Math.sin(T * 0.23) * 0.12, y, 0); }
    if (partage !== deux) { deux = partage; cam.neuf = true; ui.partage(deux); } M.cadre(deux);
    if (cam.neuf) { cam.p.copy(p); cam.l.copy(l); cam.f = cam.vf; cam.neuf = false; if (deux) { cam2.p.copy(but2.p); cam2.l.copy(but2.l); } } else { if (deux) { const k = 1 - Math.exp(-dt * cam.raideur); cam2.p.lerp(but2.p, k); cam2.l.lerp(but2.l, k); } const k = 1 - Math.exp(-dt * cam.raideur); cam.p.lerp(p, k); cam.l.lerp(l, k); cam.f += (cam.vf - cam.f) * k; }
    const q = Math.min(0.3, F.secousse); if (deux) { const c = M.camera2; c.position.set(cam2.p.x + Math.sin(T * 61) * q * 0.4, cam2.p.y + Math.sin(T * 73 + 1) * q * 0.45, cam2.p.z + Math.sin(T * 47) * q * 0.3); c.fov = cam.f; c.lookAt(cam2.l.x, cam2.l.y + Math.sin(T * 67) * q * 0.3, cam2.l.z + Math.sin(T * 53 + 2) * q * 0.3); }
    M.camera.position.set(cam.p.x + Math.sin(T * 61) * q * 0.55, Math.max(0.3, cam.p.y + Math.sin(T * 73 + 1) * q * 0.45), cam.p.z + Math.sin(T * 47) * q * 0.2); M.camera.fov = cam.f; M.camera.lookAt(cam.l.x + Math.sin(T * 53 + 2) * q * 0.3, cam.l.y + Math.sin(T * 67) * q * 0.3, cam.l.z); if (!etroit() || cam.nom === 'resultat') M.camera.rotation.z += Math.sin(T * 41) * q * 0.03;
  }

  // ═══ Événements du duel ═══
  const pan = (i) => (i ? 0.55 : -0.55), nomS = (s) => regles.SORTS[s].nom, coulS = (s) => regles.SORTS[s].couleur;
  function mot(t, cl, sous, c, d = 1.1) { ui.mot(t, cl, sous, c); const k = ++nMot; plusTard(d, () => { if (k === nMot) ui.mot(''); }); } let nMot = 0;
  function pousser(a, k) { a.vr += k; }
  function evenement(x) {
    const W = duo(); if (!W[0] || !W[1]) return; const de = W[x.de], sur = W[x.sur], nd = de?.j.nom, ns = sur?.j.nom;
    if (x.e === 'prepare') { sons.preparer(x.s, pan(x.de)); de.sort = x.s; }
    else if (x.e === 'feinte') { F.feinter(x.de, x.avant, x.s); sons.feinte(pan(x.de)); sons.preparer(x.s, pan(x.de)); de.sort = x.s; }
    else if (x.e === 'lance') { de.sort = x.s; de.bloque = 0.42; de.mode = `${x.s}1`; de.s.aller(de.mode, 24); F.lancer(x.s, x.de, x.p); sons.lancer(x.s, pan(x.de)); pousser(de, x.s === 'telekinesie' ? 0.5 : 0.9 + x.p); }
    else if (x.e === 'bouclier') sons.bouclier(pan(x.de));
    else if (x.e === 'esquive') { de.s.esquiver(x.sens * (x.de ? -1 : 1)); de.mode = 'esquive'; F.esquiver(x.de); sons.esquive(pan(x.de)); }
    else if (x.e === 'evite') mot('Esquivé !', '', '', '#cbb8ff', 0.7);
    else if (x.e === 'annule') { F.dissiper(x.de, x.s); sons.annuleSort(pan(x.de)); } else if (x.e === 'vide') { sons.vide(pan(x.de)); F.dissiper(x.de, x.s); }
    else if (x.e === 'neutralise') { F.neutralise(x.x, x.s); sons.neutralise(x.s); mot('Contre !', '', CONTRE[x.s], coulS(x.s)); }
    else if (x.e === 'annulent') { F.annule(x.x, x.s); sons.annule(); } else if (x.e === 'avale') { F.avale(x.x, x.s); sons.avale(); mot('Sort avalé !', '', `La tornade emporte ${x.s === 'feu' ? 'les flammes' : 'la glace'}`, coulS('tornade')); } else if (x.e === 'disperse') { F.disperse(x.x); sons.disperse(); mot('Dispersée !', '', 'La télékinésie défait la tornade', coulS('telekinesie')); }
    else if (x.e === 'bloque') { F.bloquer(x.sur, x.s, false); sons.bloque(pan(x.sur)); pousser(sur, 0.7); }
    else if (x.e === 'parfait') { F.bloquer(x.sur, x.s, true); sons.parfait(pan(x.sur)); mot('Bouclier parfait !', 'grand', x.renvoi ? 'Le sort est renvoyé' : `${ns} absorbe la foudre`, '#ffdf8a', 1.2); ralentir(0.35, 0.28); }
    else if (x.e === 'renvoi') { F.lancer(x.s, x.de, x.p); sons.lancer(x.s, pan(x.de)); } else if (x.e === 'brise') { F.briser(x.sur); sons.brise(pan(x.sur)); mot('Bouclier brisé !', '', 'Levé trop tôt contre la foudre', coulS('eclair')); }
    else if (x.e === 'perturbe') { F.dissiper(x.sur, x.s); sons.perturbe(pan(x.sur)); mot('Sort interrompu !', '', `${nomS(x.s)} n'est jamais parti${x.s === 'feu' || x.s === 'tornade' ? 'e' : ''}`, coulS('telekinesie')); }
    else if (x.e === 'touche') {
      sur.bloque = x.lutte ? 1.0 : 0.5; sur.mode = 'touche'; sur.s.aller('touche', 22); sur.s.frapper(0.7 + x.p * 0.6, x.s === 'telekinesie' ? -1 : 1); if (!x.lutte) { F.impact(x.s, x.de, x.p, { av: x.av || null }); sons.impact(x.s, pan(x.sur), x.p); if (x.p > 0.55 && x.s !== 'telekinesie' && x.s !== 'glace') plusTard(0.12, () => sons.pierres()); } else F.eclairer(F.poitrine(x.sur, v1), x.s, 100, 4);
      pousser(sur, x.lutte ? 6.5 : x.s === 'telekinesie' ? 3.4 : 1.8 + x.p * 2.2); if (x.s === 'tornade' || x.lutte) { sur.vol = 0; sur.volA = x.lutte ? 0.55 : 0.8; sur.volT = x.s === 'tornade' && !x.lutte ? 1 : 0; } if (x.p > 0.7 && !x.lutte) { ralentir(0.3, 0.22); mot('Sort surchargé !', '', '', coulS(x.s), 0.8); }
    }
    else if (x.e === 'lutte') { const P = x.parfait != null; F.eclairer(v1.set(x.x * 0.875 - DX, 1.6, 0), x.s[0], 150, 3); M.onde(v1, 1, 0.8); sons.lutte(P); for (const a of W) { a.bloque = 0; a.mode = 'lutte'; a.s.aller('lutte', 13); } mot(P ? 'Contre parfait !' : 'Choc des magies !', 'grand', P ? `${W[x.parfait].j.nom} prend l'avantage` : 'Deux sorts chargés se heurtent', '#ffe7b0', 1.3); plan('lutte', { raideur: 5, cote: P && x.parfait ? 1 : -1 }); ui.decor({ plaques: true, cinema: true }); ralentir(P ? 0.22 : 0.45, P ? 0.55 : 0.25); }
    else if (x.e === 'explosion') { cam.x = F.xLutte || 0; F.exploser(cam.x, x.sur, x.s); sons.explosion(); sons.pierres(); if (!moi) sons.public(0.7); ralentir(0.16, 0.75); plan('explosion', { raideur: 7 }); plusTard(1.7, () => { if (cam.nom === 'explosion') { plan('combat', { raideur: 2.6 }); ui.decor({ plaques: true }); } }); mot(`${nd} l'emporte !`, 'grand', '', coulS(x.s), 1.3); }
    else if (x.e === 'go') { if (lecon()) return; ui.compte('DUEL !'); sons.go(); compte = -1; } else if (x.e === 'subite') { sons.subite(); mot('Mort subite', 'grand', 'Le prochain sort qui touche gagne la manche', '#ff9c7a', 2.2); }
    else if (x.e === 'reprise') { for (const a of W) { a.bloque = 0; a.mode = 'garde'; a.s.relever(); a.s.aller('garde', 7); } A.reparer(); F.vider(); compte = 9; plan('combat', { raideur: 3.4 }); ui.decor({ plaques: true }); ui.mot(''); }
    else if (x.e === 'manche' || x.e === 'victoire') {
      const perd = W[1 - x.de], fin = x.e === 'victoire', ko = x.raison === 'ko' || x.raison === 'subite'; gagne = x.de; rythmeC = 1; if (ko) { perd.bloque = 99; perd.mode = 'ko'; perd.s.tomber(); perd.vol = null; ralentir(0.2, 0.7); plan('ko', { qui: perd, raideur: 6, cote: perd.cote }); sons.ko(); } else { perd.bloque = 99; perd.mode = 'etourdi'; perd.s.aller('etourdi', 6); } ui.decor({ plaques: !fin, cinema: true }); if (moi == null) sons.public(0.8);
      const s0 = x.s || 'feu'; plusTard(ko ? 1.5 : 0.3, () => { de.bloque = 99; de.mode = 'victoire'; de.s.aller('victoire', 7); F.feter(de.s.pointe(v1), s0); if (!fin) { sons.manche(); mot(`Manche pour ${nd}`, '', { ko: 'Adversaire à terre', temps: 'Plus de vie à la fin du temps', subite: 'Touche en mort subite' }[x.raison] || '', de.j.couleurVive || '#ffe2a6', 1.9); } });
    }
  }
  let gagne = 0, compte = 9; function ralentir(k, s) { rythme = Math.min(rythme, k); rythmeC = k; const n = ++nR; plusTard(s, () => { if (n === nR) rythmeC = 1; }); } let nR = 0;

  // ═══ Nouvel état de la partie ═══
  const lecon = () => g.phase === 'practice' && g.lecon;
  function maj(etat) {
    g = etat; if (g.phase === 'end') return; if (g.phase === 'intro') return seuil(); if (g.phase === 'practice' && !g.lecon) return essai();
    const c = g.c, k = `${g.phase === 'practice' ? 'lecon' : ''}${g.round}|${c.a}|${c.b}|${c.k || ''}`; if (k !== cle) { cle = k; phase = ''; vider(); A.reparer(); finale = !!c.finale; ui.panneau(''); ui.arbre(''); ui.mot(''); ui.annonce(''); ui.aide(''); ajouter(c.a, 0); ajouter(c.b, 1); placer(g.phase === 'tableau' || g.phase === 'entree' ? 0 : 1); if (!chaud) { M.prechauffer(); chaud = true; } }
    const neuf = phase !== g.phase; phase = g.phase; if (lecon()) ui.chrono(null); const [a, b] = duo(); ui.tour(c.titre || (c.finale ? 'Grande finale' : g.tour) || '', c.manche && phase === 'combat' && !lecon() ? `Manche ${c.manche}` : '');
    ui.qui([a, b].map((x) => ({ ...x.j, pts: c.pts?.[x.id] || 0, but: lecon() ? 0 : c.but, note: g.absent === x.id ? 'Revient bientôt…' : phase === 'entree' ? (c.prets.includes(x.id) ? 'Prêt ✔' : 'Se prépare…') : '' })));
    if (phase === 'tableau' && neuf) { etape = 0; tP = 0; for (const x of liste()) x.s.racine.visible = false; plan('tableau', { couper: true }); ui.decor({ voile: true }); ui.arbre(dessinerArbre(g, joueur, esc)); sons.tableau(); }
    if (phase === 'entree' && neuf) { etape = 0; tP = 0; for (const x of liste()) { x.s.racine.visible = true; x.s.relever(); x.s.aller('repos', 6); x.bloque = 0; } placer(0); ui.arbre(''); ui.annonce(''); ui.mot(''); ui.decor({ cinema: true }); plan('entree', { qui: a, couper: true, cote: -1 }); }
    if ((phase === 'combat' || phase === 'practice') && neuf) { ui.arbre(''); ui.annonce(''); ui.aide(''); ui.mot(''); compte = 9; for (const x of [a, b]) { x.s.racine.visible = true; x.s.marcher(0); x.s.aller('garde', 7); x.bloque = 0; } placer(1); ui.decor({ plaques: true }); plan('combat', { raideur: 2.4, couper: phase === 'practice' }); }
    if (g.absent) ui.mot(`${joueur(g.absent)?.nom || '?'} a décroché`, '', 'On l\'attend quelques secondes'); else if (absent) ui.mot(''); absent = g.absent;
    if (phase === 'final' && neuf) conclure(c, a, b);
  }
  let absent = null, chaud = false;
  function conclure(c, a, b) {
    const w = c.vainqueur === c.a ? a : b, l = w === a ? b : a, ko = c.raison === 'ko' || c.raison === 'subite', d = ko ? 2.9 : c.raison === 'temps' ? 1.4 : 0.4; ui.chrono(null); ui.lutte(null);
    plusTard(d, () => { rythmeC = 1; ui.compte(''); w.bloque = 99; w.mode = 'victoire'; w.s.aller('victoire', 7); if (!ko) { l.bloque = 99; l.s.aller('etourdi', 5); } plan('vainqueur', { qui: w, couper: true, cote: w.cote }); ui.decor({ cinema: true }); ui.mot(w.j.nom, 'vainqueur', c.finale ? 'Archimage du tournoi' : c.raison === 'forfait' ? 'gagne par forfait' : 'remporte le duel'); sons.victoire(c.finale); A.choquer(w.j.couleur, 1); fete = c.finale ? 6 : 2; });
    plusTard(d + (c.finale ? 3.8 : 2.7), () => { ui.mot(''); ui.decor({}); plan('resultat', { qui: w, raideur: 3, cote: w.cote }); ui.panneau(panneau(g)); });
  }
  let fete = 0, tFete = 0;
  function seuil() { if (cle !== 'seuil') { cle = 'seuil'; vider(); A.reparer(); finale = false; plan('seuil', { couper: true }); if (!chaud) { M.prechauffer(); chaud = true; } ui.panneau(''); ui.annonce(''); ui.mot(''); ui.aide(''); ui.chrono(null); sons.ambiance(); } phase = 'intro'; ui.decor({ voile: true }); ui.arbre(accueil(g)); }

  // place des duellistes ; k : 0 au pied de l'escalier → 1 à leur poste
  const chemin = (c, k, out) => { const u = 1 - k, x = c * (0.7 * u ** 3 + 3 * 1.1 * u * u * k + 3 * 1.7 * u * k * k + DX * k ** 3), z = -9.4 * u ** 3 + 3 * -5.6 * u * u * k + 3 * -0.2 * u * k * k; return out.set(x, 0, z); };
  function placer(k) { for (const a of duo()) { if (!a) continue; const c = a.cote; chemin(c, k, v1); a.s.racine.position.copy(v1); if (k < 1) { chemin(c, Math.min(1, k + 0.02), v2).sub(v1); a.s.racine.rotation.y = Math.atan2(-v2.z, v2.x); } else a.s.racine.rotation.y = c > 0 ? PI : 0; a.x0 = c * DX; } }
  function derouler(dt) {
    tP += dt; const c = g.c, [a, b] = duo(); if (!a || !b) return;
    if (phase === 'tableau' && etape === 0 && tP > 4) { etape = 1; ui.arbre(''); ui.annonce(`<small>${c.finale ? 'La grande finale' : esc(g.tour || 'Prochain duel')}</small><div><b style="--c:${a.j.couleur}">${esc(a.j.nom)}</b><i>contre</i><b style="--c:${b.j.couleur}">${esc(b.j.nom)}</b></div><small>${c.but} manches gagnantes</small>`, c.finale ? 'finale' : ''); sons.annonce(c.finale); if (c.finale) { M.foudre(1.4, 0xb09aff); A.choquer(0xffc040, 1); } }
    if (phase === 'entree') {
      const D = [0, 2.5]; [a, b].forEach((x, i) => { const k = borne((tP - D[i]) / 2.7), v = doux(k) * 0.35 + k * 0.65, c0 = x.cote; chemin(c0, v, v1); chemin(c0, Math.min(1, v + 0.03), v2).sub(v1); const r = x.s.racine; r.position.copy(v1); const but = k < 1 ? Math.atan2(-v2.z, v2.x) : c0 > 0 ? PI : 0; let d = but - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.rotation.y += d * Math.min(1, dt * 6); x.s.marcher(k > 0 && k < 1 ? 1 : 0); if (k > 0 && k < 1) { x.pas = (x.pas || 0) - dt; if (x.pas < 0) { x.pas = 0.42; sons.pas(pan(i)); F.marquer(v1.x, v1.z, 0.9, i ? 3 : 2, 0.9); } } if (k >= 1 && !x.salue) { x.salue = 1; x.s.aller('salut', 6); x.tS = tP; A.choquer(x.j.couleur, 0.7); F.feter(x.s.pointe(main[i]), i ? 'feu' : 'eclair'); } if (x.salue === 1 && tP > x.tS + 1.1) { x.salue = 2; x.s.aller('garde', 6); } });
      const carte = (x, cl) => ui.annonce(`<div><b style="--c:${x.j.couleur}">${esc(x.j.nom)}</b></div><small>${esc(x.j.titre || '')}</small>`, cl);
      if (etape === 0 && tP > 0.3) { etape = 1; sons.entree(); carte(a, 'entre g'); } if (etape === 1 && tP > 2.5) { etape = 2; plan('entree', { qui: b, couper: true, cote: 1 }); sons.entree(); carte(b, 'entre d'); } if (etape === 2 && tP > 5.3) { etape = 3; ui.annonce(''); plan('combat', { raideur: 2.2 }); ui.decor({ plaques: true }); }
      if (etape === 3) { const att = [c.a, c.b].filter((id) => !c.prets.includes(id)); ui.aide(att.length && !g.absent ? `<b>${att.map((id) => esc(joueur(id)?.nom || '?')).join(' et ')}</b> : ${att.length > 1 ? 'tenez votre' : 'tiens ton'} téléphone comme une baguette, sans bouger` : ''); }
    } else for (const x of [a, b]) x.salue = 0;
  }

  // ═══ Entraînement sur l'écran partagé : chacun voit son sorcier refaire ses gestes ═══
  function essai() {
    const ids = g.players.filter(joueur).slice(0, 10), k = `essai|${ids.join()}`; if (k !== cle) { cle = k; vider(); A.reparer(); ui.panneau(''); ui.arbre(''); ui.annonce(''); ui.mot(''); ui.chrono(null); ui.decor({}); const n = ids.length, e = Math.min(2.1, 9.4 / n); ids.forEach((id, i) => { const a = ajouter(id, 0); a.x0 = (i - (n - 1) / 2) * e; a.s.racine.position.set(a.x0, 0, i % 2 && n > 4 ? -1.1 : 0.4); a.s.racine.rotation.y = -PI / 2 + 0.35; a.s.aller('garde', 8); }); plan('essai', { couper: true }); if (!chaud) { M.prechauffer(); chaud = true; } } phase = 'practice'; ui.aide('Suivez la leçon sur votre téléphone : les six gestes, puis les contres');
  }
  // position de la baguette en direct ; m.g : sort reconnu pendant l'entraînement
  function baguette(m) { const a = acteurs.get(m.p); if (!a) return; if (phase === 'practice' && !lecon()) { a.s.lame(-m.x, m.y, m.a); if (m.g && regles.SORTS[m.g]) { a.montre = m.g; a.tM = T; const s = m.g; a.s.aller(s === 'bouclier' ? 'bouclier' : `${s}0`, 14); a.s.pointe(v1); F.eclats(v1, 16, COUL[s], 2.4); plusTard(0.42, () => { a.s.aller(s === 'bouclier' ? 'bouclier' : `${s}1`, 22); a.s.pointe(v1); F.eclats(v1, 34, COUL[s], 5); F.eclairer(v1, s, 60, 5); if (acteurs.size < 5) sons.lancer(s, 0); }); plusTard(1.2, () => a.s.aller('garde', 7)); } } else a.s.lame(a.cote < 0 ? m.x : -m.x, m.y, m.a); }

  // ═══ Chaque image ═══
  function duel(dt, dtE) {
    const W = duo(); if (!W[0] || !W[1]) return null; const im = flux.avancer(), combat = phase === 'combat' || phase === 'practice', o = { P: [], prep: [null, null], bou: [-1, -1], lut: null, gel: [0, 0], main };
    W.forEach((a, i) => {
      const w = im?.W[i], s = a.s; a.bloque = Math.max(0, a.bloque - dtE);
      if (w && (combat || phase === 'final')) {
        const [vie, en, e, si, k, ch, ab, , gel, et, sens] = w, sort = si >= 0 ? LISTE[si] : null; o.gel[i] = gel; if (combat) ui.jauges(i, { vie, en, s: sort, k, ch, bouclier: ab >= 0 ? Math.max(0.03, 1 - ab / 1.5) : 0, gel, etourdi: et && e === 5 }, dtE);
        if (im.L) { /* posture tenue */ } else if (sort) { o.prep[i] = { s: sort, k, ch }; const m = `${sort}0`; if (a.mode !== m) { a.mode = m; s.aller(m, 15); } a.bloque = 0; } else if (ab >= 0) { o.bou[i] = ab; if (a.mode !== 'bouclier') { a.mode = 'bouclier'; s.aller('bouclier', 17); } a.bloque = 0; } else if (e === 4) { if (a.mode !== 'esquive') { a.mode = 'esquive'; s.esquiver(sens * -a.cote); } } else if (!a.bloque && combat && im.h !== 'manche' && im.h !== 'fini') { const m = e === 5 ? 'etourdi' : 'garde'; if (a.mode !== m) { a.mode = m; s.aller(m, e === 5 ? 9 : 8); } }
        const z = w[7] >= 0 ? Math.sin(borne(w[7] / 0.5) * PI) ** 0.7 * 1.25 * sens : 0; a.z += (z - a.z) * Math.min(1, dt * 18); s.tourbillon(a.volT && a.vol != null ? 3 : 0); s.lueur(sort ? coulS(sort) : ab >= 0 ? coulS('bouclier') : a.sort ? coulS(a.sort) : '#ffe2b0', sort ? 0.5 + ch : ab >= 0 ? 0.7 : 0.25); s.vent(0.35 + (im.L ? 2.2 : 0) + (sort === 'tornade' ? 1.5 : 0) + im.P.filter((p) => p[1] === 5).length * 1.4);
      }
      // recul physique : une masse retenue par un ressort
      if (phase !== 'entree' && phase !== 'tableau') { a.vr += (-a.recul * 34 - a.vr * 7.5) * dt; a.recul += a.vr * dt; let y = 0; if (a.vol != null) { a.vol += dt / (a.volT ? 0.95 : 0.75); if (a.vol >= 1) { a.vol = null; a.tourne = 0; } else { y = Math.sin(a.vol * PI) * a.volA; a.tourne = a.volT ? doux(a.vol) * PI * 4 : 0; } } a.s.racine.position.set(a.x0 + a.cote * borne(a.recul, -0.4, 1.15), y, a.z); a.s.racine.rotation.y = (a.cote > 0 ? PI : 0) + a.tourne + a.cote * (a.face = (a.face || 0) + ((cam.qui === a && (cam.nom === 'vainqueur' || cam.nom === 'resultat') ? 1.05 : 0) - (a.face || 0)) * Math.min(1, dtE * 5)); }   // le vainqueur se tourne vers la caméra
    });
    if (im && combat) { o.P = im.P; if (im.L) o.lut = { k: im.L[0], t: im.L[1], s: [LISTE[im.L[3]], LISTE[im.L[4]]], x: im.L[2] }; ui.lutte(o.lut ? im.L[0] : null, o.lut?.s); if (!lecon()) ui.chrono(im.r, subite); if (im.h === 'compte' && hAvant !== 'compte') tCompte = im.t; if (im.h === 'compte' && !lecon()) { const n = 3 - Math.floor((im.t - tCompte) / 0.62); if (n !== compte && n >= 1) { compte = n; ui.compte(String(n)); sons.compte(n); } } hAvant = im.h; const tension = borne(1 - Math.min(im.W[0][0], im.W[1][0]) / 100 + (finale ? 0.2 : 0)); if (im.h === 'combat') sons.battre(0.2 + tension * 0.8); } else ui.lutte(null);
    return o;
  }
  let hAvant = '', tCompte = 0, subite = false, tOrage = 3; const zero = { P: [], prep: [null, null], bou: [-1, -1], lut: null, gel: [0, 0], main };
  const stats = { n: 0, ms: 0 };
  function image() {
    if (mort) return; raf = requestAnimationFrame(image); if (!actif()) return detruire(); const t = performance.now(), dtE = Math.min(0.1, (t - avant) / 1000); avant = t; if (document.hidden) return; dessiner(dtE); M.surveiller(dtE); stats.n++; stats.ms += dtE * 1000;
  }
  function dessiner(dtE, muet = false) {
    T += dtE; for (let i = suite.length - 1; i >= 0; i--) { suite[i].t -= dtE; } const prets = suite.filter((s) => s.t <= 0); if (prets.length) { suite = suite.filter((s) => s.t > 0); for (const s of prets) s.f(); }
    rythme += (rythmeC - rythme) * (1 - Math.exp(-dtE * (rythmeC < rythme ? 30 : 4.5))); const dt = dtE * rythme; let o = zero;
    if (g?.c && cle !== 'seuil' && !cle.startsWith('essai')) { if (phase === 'tableau' || phase === 'entree') derouler(dtE); o = duel(dt, dtE) || zero; }
    for (const a of acteurs.values()) { a.s.maj(dt); a.s.racine.updateMatrixWorld(true); } const W = duo(); if (W[0] && W[1]) W.forEach((a, i) => a.s.pointe(main[i])); F.maj(dt, o); A.maj(T, dtE);
    // finale : orage au-dessus de l'académie, runes d'or et braises qui montent
    A.U.vie.value += ((finale ? 1.9 : 1) - A.U.vie.value) * Math.min(1, dtE); if (finale && phase !== 'tableau') { tOrage -= dtE; if (tOrage < 0) { tOrage = 3 + Math.random() * 6; M.foudre(0.7 + Math.random() * 0.5, 0xa79aff); const x = (Math.random() - 0.5) * 40; F.foudre(v1.set(x, 26, -44), v2.set(x + (Math.random() - 0.5) * 9, 9, -43), { vie: 0.35, ecart: 1.8, n: 16, w: 0.7, branches: 0.4 }); } if (Math.random() < dtE * 26) { const an = Math.random() * 6.3, r = 5 + Math.random() * 2.6; F.feu.naitre(Math.cos(an) * r, 0.1, Math.sin(an) * r * 0.8 - 1, 0, 0.7 + Math.random(), 0, { type: 1, taille: 0.06, vie: 2.4, c: [2.4, 1.4, 0.4], remous: 1.4, frein: 0.1 }); } }
    if (fete > 0) { fete -= dtE; tFete -= dtE; const w = g?.c && acteurs.get(g.c.vainqueur); if (tFete < 0 && w) { tFete = 0.45; F.feter(w.s.pointe(v1), ['feu', 'glace', 'telekinesie', 'tornade', 'eclair'][Math.floor(Math.random() * 5)]); } }
    if (phase === 'practice' && !lecon() && g) { M.camera.updateMatrixWorld(); ui.noms(liste().map((a) => { v1.copy(a.s.racine.position).setY(2.75).project(M.camera); return { x: (v1.x * 0.5 + 0.5) * 100, y: (-v1.y * 0.5 + 0.5) * 100, nom: a.j.nom, couleur: a.j.couleur, pret: (g.ready || []).includes(a.id), sort: a.montre && T - a.tM < 1.6 ? a.montre : null }; })); }
    filmer(dtE * (rythme < 0.5 ? 0.55 : 1)); if (!muet) M.dessiner(dtE, deux);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); sons.arreter?.(); vider(); F.detruireTout(); A.detruire(); gs.dispose(); oublier(); M.detruire(); boite.remove(); }
  image();
  return { maj, recevoir(m) { if (m.e) for (const x of m.e) { if (x.e === 'subite') subite = true; if (x.e === 'reprise' || x.e === 'manche') subite = false; } if (g?.c?.k != null && m.k !== g.c.k) return; flux.ajouter(m); }, baguette, detruire, get mort() { return mort; }, get deux() { return deux; }, stats, dessiner, M, A, F, cam, get acteurs() { return acteurs; }, get phase() { return phase; }, FACADE };
}
