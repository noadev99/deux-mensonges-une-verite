// 🤠 Le duel côté écran : relie l'état du serveur et l'angle des bras à la rue, aux cow-boys, à la caméra et à l'affichage.
// Rien n'est joué « au hasard » : le bras suit le téléphone, le coup part quand le serveur annonce le tir, la chute quand le vainqueur est connu.
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from './moteur/scene.js';
import { creerRue } from './moteur/rue.js';
import { creerEffets } from './moteur/effets.js';
import { creerCamera, ECART } from './moteur/camera.js';
import { creerCowboy } from './personnage/cowboy.js';
import { creerLeurres } from './moteur/leurres.js';
import { creerInterface } from './interface.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// joueur(id) → { nom, couleur, avatar, graine } · panneau(g) → affiche du résultat · sons : bruitages · actif() → la partie est toujours affichée
export async function creerDuel({ scene: boite, joueur, sons, actif, quality, panneau, esc, moi = null }) {
  await Promise.race([document.fonts?.load('40px Rye').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);   // les enseignes sont peintes avec cette police
  const M = creerScene(boite.querySelector('canvas')); M.demarrer(quality);
  const vent = { temps: { value: 0 }, force: { value: 0.3 } }, rue = creerRue(vent), fx = creerEffets(M.scene, vent), cam = creerCamera(M.camera, M.camera2), ui = creerInterface(boite, { esc }), leurres = creerLeurres(M.scene);
  M.scene.add(rue.groupe);
  let g = null, raf = 0, avant = performance.now(), mort = false, cle = '', phase = '', rythme = 1, rythmeC = 1, feu = 0, armeA = 0, plan = 0, suite = [], fini = false, fume = 0, coeur = 0, sifflet = false, tire = false, detour = 0, partage = false;
  const acteurs = new Map(), centre = V(), v1 = V(), v2 = V(), X = V(1, 0, 0);
  const plusTard = (s, f) => suite.push({ t: s, f });
  const autre = (id) => acteurs.get(g.cur.pair.find((x) => x !== id));

  function vider() { for (const a of acteurs.values()) a.cow.detruire(); acteurs.clear(); fx.vider(); suite = []; }
  function ajouter(id, x, y, cote) {
    const j = joueur(id) || { nom: '?', couleur: '#c0392b', avatar: '', graine: 0 }, cow = creerCowboy({ couleur: j.couleur, graine: j.graine, gaucher: cote > 0 });
    cow.groupe.position.set(x, 0, y); M.scene.add(cow.groupe); const a = { id, j, cow, cote, e: '', tir: null }; acteurs.set(id, a); return a;
  }
  const ciel = () => { const A = M.ambiance(g.ciel); rue.ambiance(A); fx.ambiance(A); if (!temoin) { temoin = creerCowboy({ couleur: '#c0392b', graine: 1 }); M.scene.add(temoin.groupe); M.prechauffer(); temoin.groupe.visible = false; } };
  let temoin = null;                                                       // jamais montré : garde prêt ce qu'il faut pour dessiner un cow-boy d'un duel à l'autre

  // ─── Nouvel état du serveur ───
  function maj(etat) {
    g = etat; if (g.phase === 'intro' || g.phase === 'end') return;
    if (g.phase === 'practice') return essai();
    const k = `${g.round}|${g.cur.pair.join()}`;
    if (k !== cle) {                                                       // nouveau duel : on place les deux cow-boys
      cle = k; phase = ''; vider(); ciel(); fini = false; tire = false; feu = 0; rythme = rythmeC = 1; ui.noms([]); ui.panneau(''); ui.chrono(null); ui.mot('');
      const [a, b] = g.cur.pair; ajouter(a, -ECART, 0, -1); const B = ajouter(b, ECART, 0, 1); B.cow.groupe.rotation.y = Math.PI;
      cam.aller('grue', -1); ui.titre(`Duel ${g.round}`, g.round === g.totalRounds ? 'Le dernier de la soirée' : `sur ${g.totalRounds}`); sons.arrivee?.();
    }
    const nouveau = phase !== g.phase; phase = g.phase; M.calme = phase === 'aim'; if (nouveau) { if (phase !== 'aim') finFeinte(); if (phase === 'place') leurres.repos(); if (phase === 'fire') leurres.signal(); } leurres.montrer(true); const [A, B] = g.cur.pair.map((id) => acteurs.get(id));
    const vict = (id) => g.histo.slice(0, g.round - 1).filter((x) => x.winner === id).length; ui.plaques({ ...A.j, pret: g.cur.poses.includes(A.id), victoires: vict(A.id) }, { ...B.j, pret: g.cur.poses.includes(B.id), victoires: vict(B.id) }, g);
    ui.pied(g.phase === 'result' ? '' : `<span>💰 ${g.cur.bets} pari${g.cur.bets > 1 ? 's' : ''}</span>`);
    if (g.phase === 'place') { ui.decor({ plaques: true }); if (nouveau) { for (const a of [A, B]) { a.cow.repos(); a.cow.garde(false); } ui.chrono(null); if (g.cur.reprises) { cam.aller('large', -1, true); ui.mot('On reprend sa place', 'petit', 'Bras le long du corps, on ne bouge plus'); } } if (!g.cur.reprises) ui.mot(g.cur.poses.length < 2 && cam.temps > 3.6 ? 'En position' : '', 'petit', 'Bras le long du corps, haut du téléphone vers le sol'); }
    if (g.phase === 'aim' && nouveau) { armeA = performance.now() + (g.cur.armIn || 0); ui.decor({ cinema: true, plaques: true }); ui.titre(''); ui.mot('Préparez-vous…', 'prep'); A.cow.garde(true); B.cow.garde(true); plan = 0; sifflet = false; cam.aller('epaule', acteurs.get(moi)?.cote || 1); sons.preparation?.(); }
    if (g.phase === 'fire' && nouveau) { feu = performance.now(); ui.decor({ cinema: false, plaques: true }); ui.mot('FEU !', 'feu'); ui.eclair(); cam.aller('tir', -1); sons.feu(); }
    if (g.phase === 'fire' || g.phase === 'result') for (const id of g.cur.tirs) tirer(id);
    if (g.phase === 'result' && nouveau) conclure();
  }

  // ─── Feintes : décidées par le serveur, jouées au même instant sur tous les écrans. Ni cloche, ni éclair rouge, ni chronomètre : ça, c'est le vrai signal. ───
  function feinte(f, texte) {
    if (phase !== 'aim' || g.cur.early?.length) return; const v = 1.05; ui.bulle(''); ui.mot(''); detour = performance.now() + v * 1000; sons.feinte(f);
    if (f.type === 'tonnerre') { M.foudre(); cam.secouer(0.035); }
    if (f.type === 'porte') { rue.claquer(); cam.aller('porte', -1); }
    if (f.type === 'cheval') { rue.cabrer(f.cote < 0 ? f.v : 2); cam.aller('cheval', f.cote); }
    if (f.type === 'bouteille') { leurres.bouteille(f.cote, (p) => { fx.nuage(p, 6, 0.45); cam.secouer(0.015); }); cam.aller('bouteille', f.cote); }
    if (f.type === 'sherif') { leurres.geste(f.v); cam.aller('sherif', -1); }
    if (f.type === 'spectateur' || f.type === 'cri') { ui.bulle(texte, f.cote); cam.aller('large', -1); }
    if (f.type === 'mot') { ui.mot(texte, 'feinte'); cam.aller('tir', -1); }
  }
  function finFeinte() { if (!detour) return; detour = 0; ui.bulle(''); if (phase === 'aim') { ui.mot(''); plan = Math.min(plan, 4); } }

  // ─── Un tir annoncé par le téléphone ───
  function tirer(id) { const a = acteurs.get(id); if (!a || a.tir || g.cur.early?.length) return; a.tir = { etat: 'bras', k: 0 }; a.cow.degainer(); if (cam.nom !== 'tir') cam.aller('tir', -1); }
  function partir(a) {
    const cible = autre(a.id); a.cow.groupe.updateMatrixWorld(true); a.cow.bouche(v1); a.tir.de = v1.clone(); a.tir.vers = cible.cow.poitrine(v2).clone(); a.tir.etat = 'vol'; a.tir.k = 0;
    const d = v2.clone().sub(v1).normalize(); fx.coup(v1, d); a.cow.tirer(); sons.tir(); cam.secouer(0.05); fume = 2.4;
    if (!tire) { tire = true; ui.mot(''); rythmeC = 0.2; if (g.cur.rt?.[a.id] == null) ui.chrono(performance.now() - feu); feu = 0; }
  }
  function toucher(a) { const p = autre(a.id); a.tir.etat = 'fini'; rythmeC = 0.45; fx.impact(a.tir.vers, X.clone().multiplyScalar(-a.cote)); tomber(p); }
  function tomber(p) { p.cow.mourir((o) => { fx.nuage(p.cow.groupe.localToWorld(o.clone()), 4, 0.5); sons.metal?.(); }); sons.touche(); cam.aller('chute', p.cote); plusTard(0.42, () => { rythmeC = 1; }); plusTard(0.72, () => { fx.nuage(p.cow.groupe.localToWorld(V(-1, 0, 0)), 26, 1.25); sons.chute(); cam.secouer(0.03); }); }

  // ─── Résultat connu ───
  function conclure() {
    const c = g.cur, W = c.winner && acteurs.get(c.winner); fini = false; ui.pied('');
    const affiche = (s) => plusTard(s, () => { if (W) { cam.o.decale = 1.05; cam.aller('resultat', W.cote, true); } else cam.aller('deux', -1, true); ui.mot(''); ui.decor({}); ui.panneau(panneau(g)); });
    const triomphe = (s) => plusTard(s, () => { W.cow.gagner(); cam.aller('gagnant', W.cote); ui.decor({ cinema: true }); ui.mot(W.j.nom, 'vainqueur', c.early.length ? 'gagne sur faux départ' : `${c.rt[W.id]} ms`); sons.victoire(); });
    if (c.early.length) { rythmeC = 1; const FS = c.early.map((id) => acteurs.get(id)), F = FS[0], P = c.pieges?.[F.id]; ui.chrono(null); ui.mot(FS.length > 1 ? 'Double faux départ !' : 'Faux départ !', 'faute', FS.length > 1 ? 'Les deux ont bougé avant le signal' : P ? `${F.j.nom} s'est fait avoir par ${P}` : c.avance?.[F.id] ? `${F.j.nom} a bougé ${(Math.max(10, c.avance[F.id]) / 1000).toFixed(2).replace('.', ',')} s avant « FEU ! »` : `${F.j.nom} a bougé avant le signal`); if (FS.length > 1) cam.aller('tir', -1); else cam.aller('faute', F.cote); sons.faute(); for (const x of FS) { x.cow.bras(Math.max(30, x.cow.theta)); plusTard(0.35, () => { x.cow.rater((o) => { fx.nuage(x.cow.groupe.localToWorld(o.clone()), 5, 0.5); sons.metal?.(); }); }); } plusTard(1.7, () => cam.aller('tir', -1)); if (W) triomphe(2.7); affiche(W ? 6 : 3.4); return; }
    if (!W) { const tous = c.pair.filter((id) => c.rt[id] != null); if (tous.length === 2) { fini = 'egalite'; plusTard(2, () => ui.mot('Égalité parfaite !', 'faute', 'Les deux ont tiré en même temps')); affiche(4.5); return; } ui.chrono(null); ui.mot('Personne n\'a tiré', 'faute', 'Le bras doit monter jusqu\'à l\'horizontale'); cam.aller('deux', -1, true); for (const id of c.pair) acteurs.get(id).cow.garde(false); affiche(3); return; }
    fini = W; tirer(W.id); ui.chrono(c.rt[W.id], true);
    W.apres = () => { triomphe(1.7); affiche(5.6); };
  }
  function suivreTirs(dt) {
    for (const a of acteurs.values()) {
      const T = a.tir; if (!T || T.etat === 'fini') continue; const i = a.cote < 0 ? 0 : 1;
      if (T.etat === 'bras') { if (a.cow.mode !== 'attente') T.etat = 'fini'; else if (a.cow.theta > 80) partir(a); continue; }
      const sur = fini === a || fini === 'egalite', rate = fini && !sur;     // tant que le vainqueur n'est pas connu, la balle reste en l'air
      T.k += dt * (sur ? 2.6 : rate ? 2.6 : T.k < 0.5 ? 1.6 : T.k < 0.78 ? 0.45 : 0.04); if (rate && !T.devie) { T.devie = 1; T.vers = T.vers.clone().add(V(-a.cote * 9, 1.1, -0.9)); T.k *= 0.42; }
      fx.balle(i, T.de, T.vers, T.k);
      if (T.k >= 1) { if (sur) { toucher(a); a.apres?.(); a.apres = null; } else T.etat = 'fini'; }
    }
  }

  // ─── Entraînement : tout le monde aligné, chacun voit son bras bouger ───
  function essai() {
    const ids = g.players.filter(joueur).slice(0, 12), k = `essai|${ids.join()}`; if (k !== cle) { cle = k; vider(); ciel(); ui.panneau(''); ui.titre(''); ui.chrono(null); const n = ids.length, e = Math.min(1.5, 11 / n); ids.forEach((id, i) => { const a = ajouter(id, (i - (n - 1) / 2) * e, (i % 2) * -0.7 * (n > 6 ? 1 : 0), -1); a.cow.groupe.rotation.y = -Math.PI / 2; }); cam.o.nb = Math.max(2.4, n * e * 0.95); cam.aller('essai', -1); }
    phase = 'practice'; leurres.montrer(false); ui.decor({}); ui.mot('Entraînement', 'essai', 'Lève le bras : ton cow-boy te suit. Puis touche « Je suis prêt »'); ui.pied(`<span>${g.ready.length} / ${ids.length} prêts</span>`);
  }

  // ─── Angle du bras, en direct ───
  function bras(m) {
    const a = acteurs.get(m.p); if (!a || !g) return; const e0 = a.e; a.e = m.e;
    if (a.cow.mode === 'attente' && !a.tir) a.cow.bras(m.e === 'libre' ? Math.min(m.th, 25) : m.th);
    if (g.phase === 'practice' && m.e === 'tire' && e0 !== 'tire') { a.cow.bras(90); plusTard(0.09, () => { a.cow.groupe.updateMatrixWorld(true); a.cow.bouche(v1); fx.coup(v1, V(0, 0, 1)); a.cow.tirer(); sons.tir(0.5); }); }
  }

  function boucle(t) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire();
    const brut = (t - avant) / 1000, reel = Math.min(0.05, brut); avant = t; if (!g || !cle) return;
    rythme += (rythmeC - rythme) * Math.min(1, reel * 14); const dt = reel * rythme;
    vent.temps.value += dt; const T = vent.temps.value; vent.force.value = 0.22 + 0.2 * Math.sin(T * 0.31) + 0.18 * Math.sin(T * 0.83 + 1) ** 2 + (g.phase === 'aim' ? 0.18 : 0);
    for (const s of suite.splice(0)) { s.t -= reel; if (s.t <= 0) s.f(); else suite.push(s); }
    if (phase === 'aim') {                                                 // le silence : gros plans, cœur qui bat, puis retour au plan large
      const w = performance.now(); if (detour && w > detour) finFeinte(); if (w > armeA && !detour) { if (!sifflet) ui.mot(''); if (!sifflet) { sifflet = true; sons.silence?.(); } const n = Math.floor((w - armeA) / 1250); if (n >= plan && n < 4) { plan = n + 1; const P = [['main', -1], ['visage', 1], ['main', 1], ['visage', -1]][(n + g.round) % 4]; cam.aller(...P); } else if (n >= 4 && plan < 9) { plan = 9; cam.aller('bottes', -1); } coeur -= reel; if (coeur < 0) { coeur = 0.92; sons.coeur?.(); } }
    }
    if (phase === 'place' && cam.nom === 'grue' && cam.temps > 3.6) { cam.aller('large', -1, true); maj(g); }
    if (phase === 'fire' && feu) ui.chrono(performance.now() - feu);
    for (const a of acteurs.values()) a.cow.maj(dt, vent.force.value);
    suivreTirs(reel);
    if (fume > 0) { fume -= reel; for (const a of acteurs.values()) if (a.tir && a.tir.etat !== 'bras' && a.cow.mode !== 'mort' && Math.random() < reel * 14) fx.fumerolle(a.cow.bouche(v1)); }
    rue.maj(T, dt); leurres.maj(dt, vent.force.value); fx.maj(dt, T, M.Q.poudre);
    cam.o.partage = !moi && phase !== 'practice' && M.cadre(false) >= 1.2; const deux = cam.deux; if (deux !== partage) { partage = deux; ui.partage(deux); } M.cadre(deux); cam.maj(reel);
    if (phase === 'practice') ui.noms([...acteurs.values()].map((a) => { a.cow.groupe.getWorldPosition(v1); v1.y = 2.12; v1.project(M.camera); return { nom: a.j.nom, couleur: a.j.couleur, pret: g.ready.includes(a.id), x: (v1.x * 0.5 + 0.5) * 100, y: (0.5 - v1.y * 0.5) * 100 }; }));
    M.dessiner(dt, centre.set(deux ? 0 : M.camera.position.x * 0.3, 0, -2), cam.nom === 'visage' || cam.nom === 'main' ? 11 : 17, () => sons.tonnerre?.(), deux);
    if (brut < 0.25 && document.visibilityState === 'visible') M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); vider(); temoin?.detruire(); leurres.detruire(); fx.detruire(); rue.detruire(); M.detruire(); boite.remove(); sons.fin?.(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); }; document.addEventListener('visibilitychange', relancer);
  raf = requestAnimationFrame(boucle);
  return { maj, bras, feinte, detruire, get mort() { return mort; }, _debug: { M, acteurs, cam, vent, leurres, rue, get g() { return g; } } };
}
