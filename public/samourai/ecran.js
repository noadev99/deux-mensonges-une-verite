// ⚔️ Le duel côté écran : relie l'état du serveur et les gestes des téléphones au jardin, aux samouraïs, à la caméra et à l'affichage.
// Le serveur décide de tout ; ici, on met en scène. La lame suit l'heure commune : elle touche à l'instant exact calculé par le serveur.
import * as THREE from '../golf/vendor/three.js';
import { borne, doux, melange } from '../duel/moteur/matieres.js';
import { creerScene } from './moteur/scene.js';
import { creerJardin } from './moteur/jardin.js';
import { contact, creerEffets } from './moteur/effets.js';
import { creerCamera, ECART } from './moteur/camera.js';
import { creerSamourai } from './personnage/samourai.js';
import { oublierAcier } from './personnage/katana.js';
import { creerInterface, dessinerArbre } from './interface.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MARCHE = 3.1, COTES = { haut: 'de haut en bas', gauche: 'vers la gauche', droite: 'vers la droite' }, VENUES = { haut: 'd\'en haut', gauche: 'de sa gauche', droite: 'de sa droite' };

// joueur(id) → { nom, couleur, avatar, graine } · heure() → heure du serveur (ms) · panneau(g) → affiche du résultat · actif() → la partie est toujours affichée
export async function creerDuel({ scene: boite, joueur, sons, actif, quality, panneau, accueil, esc, heure, moi = null }) {
  await Promise.race([document.fonts?.load("700 40px 'Shippori Mincho'").catch(() => {}), new Promise((r) => setTimeout(r, 1800))]);
  const M = creerScene(boite.querySelector('canvas')); M.demarrer(quality);
  const J = creerJardin(M), fx = creerEffets(M.scene), cam = creerCamera(M.camera), cam2 = creerCamera(M.camera2), ui = creerInterface(boite, { esc });
  let g = null, raf = 0, avant = performance.now(), mort = false, cle = '', phase = '', rythme = 1, rythmeC = 1, suite = [], T = 0, vent = 0.35, vus = { issue: 0, parade: 0, coup: 0 }, frappe = null, elan = 0, etape = 0, suspendu = false, dernierCompte = 9;
  const acteurs = new Map(), centre = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), pt = V(), dir = V();
  const plusTard = (s, f) => suite.push({ t: s, f }), A = (id) => acteurs.get(id), autre = (id) => A(id === g.c.a ? g.c.b : g.c.a);

  // ═══ Qui filme-t-on ? Deux joueurs sur la télé : une caméra derrière chacun. Un joueur seul, ou son propre téléphone : toujours derrière lui. ═══
  let deux = false; const FACE = ['compte', 'garde', 'coup', 'paree', 'parfaite'], humain = (id) => !g.cb?.[id];
  const duo = () => !moi && humain(g.c.a) && humain(g.c.b) && M.cadre(deux) >= 1.2;
  const soi = () => (moi ? (moi === g.c.a ? -1 : moi === g.c.b ? 1 : 0) : humain(g.c.a) === humain(g.c.b) ? 0 : humain(g.c.a) ? -1 : 1);
  function partager(v) { if (v === deux) return; deux = v; ui.partage(v); }
  function filmer(n, s, duree = 0) {
    if (!FACE.includes(n)) { partager(false); return cam.aller(n, s, duree); }
    if (duo()) { const neuf = !deux; partager(true); cam.aller('dos', -1, neuf ? 0 : duree); return cam2.aller('dos', 1, neuf ? 0 : duree); }
    partager(false); const m = soi(); if (!m) return cam.aller(n, s, duree); return cam.aller(['compte', 'parfaite'].includes(n) ? n : 'dos', m, n === 'parfaite' ? 0 : cam.nom === 'compte' || cam.nom === 'dos' ? 0.6 : duree);
  }
  const secouer = (f) => { cam.secouer(f); cam2.secouer(f); };
  // la lueur rouge du côté d'où vient la lame, pour la personne qui défend
  function menacer() { const c = g?.c, k = c?.coup, i = c ? (c.def === c.a ? 0 : 1) : 0, vu = k && phase === 'combat' && c.etape === 'coup' && !k.arret && humain(c.def) && (deux || soi() === (i ? 1 : -1)); ui.menace(i, vu ? k.dir : '', vu && A(c.def)?.zone === k.dir); }

  function vider() { for (const a of acteurs.values()) a.sam.detruire(); acteurs.clear(); fx.vider(); suite = []; frappe = null; }
  function ajouter(id, x, z, cote) { const j = joueur(id) || { nom: '?', couleur: '#b3362b', avatar: '', graine: 0 }, sam = creerSamourai({ couleur: j.couleur, graine: j.graine }); sam.groupe.position.set(x, 0, z); if (cote > 0) sam.groupe.rotation.y = Math.PI; M.scene.add(sam.groupe); const a = { id, j, sam, cote, i: acteurs.size }; acteurs.set(id, a); return a; }
  const ciel = () => { const a = M.ambiance(g.ciel); J.ambiance(a); fx.ambiance(a); };

  // ═══ Nouvel état du serveur ═══
  function maj(etat) {
    g = etat; if (g.phase === 'end') return; if (g.phase === 'intro') return seuil(); if (g.phase === 'practice') return essai();
    const c = g.c, k = `${g.round}|${c.a}|${c.b}`; if (k !== cle) { cle = k; phase = ''; vider(); ciel(); rythme = rythmeC = 1; suspendu = false; vus = { issue: c.issue?.n || 0, parade: c.parade?.n || 0, coup: 0 }; ui.noms([]); ui.panneau(''); ui.mot(''); ui.compte('', ''); ui.aide(''); const a = ajouter(c.a, -ECART, 0, -1), b = ajouter(c.b, ECART, 0, 1); for (const x of [a, b]) { x.sam.fourreau(); x.sam.marcher(-MARCHE); } M.prechauffer(); }
    const neuf = phase !== g.phase; phase = g.phase; for (const x of acteurs.values()) x.sam.groupe.visible = phase !== 'tableau'; const a = A(c.a), b = A(c.b), combat = ['combat', 'manche'].includes(phase);
    ui.tour(c.finale ? '決勝 · Finale' : g.tour || ''); ui.plaques([a, b].map((x) => ({ ...x.j, pts: c.pts[x.id], but: c.subite ? Math.max(c.but, 1) : c.but, role: combat && c.etape !== 'impact' ? (x.id === c.att ? 'attaque' : 'defense') : null, note: g.absent === x.id ? 'Revient bientôt…' : phase === 'entree' ? (c.prets.includes(x.id) ? 'En garde ✔' : 'Se prépare…') : '' })));
    if (phase === 'tableau' && neuf) { etape = 0; filmer('jardin', -1); ui.decor({ voile: true }); ui.arbre(dessinerArbre(g, joueur, esc)); sons.tableau?.(); }
    if (phase === 'entree') { if (neuf) { etape = 0; ui.arbre(''); ui.annonce(''); ui.mot(''); ui.decor({ cinema: true }); for (const x of [a, b]) { x.sam.fourreau(); x.sam.marcher(-MARCHE); } a.t0 = 0; b.t0 = 2.15; filmer('entree', -1); } }
    if (phase === 'compte' && neuf) { dernierCompte = 9; ui.arbre(''); ui.annonce(''); ui.aide(''); ui.mot(''); ui.decor({ plaques: true }); for (const x of [a, b]) { x.t0 = null; x.sam.marcher(0); x.sam.degainer(); } sons.degaine(); filmer('compte', cote(c.att)); }
    if (phase === 'combat') { ui.arbre(''); ui.annonce(''); ui.aide(''); for (const x of [a, b]) if (x.sam.mode === 'fourreau') { x.t0 = null; x.sam.garde(); } if (neuf || c.etape === 'garde') { ui.decor({ plaques: true }); if (neuf) { rythmeC = 1; ui.panneau(''); if (dernierCompte === 9) ui.compte('', ''); } } }
    if (g.absent) { frappe = null; ui.mot(`${joueur(g.absent)?.nom || '?'} a décroché`, 'petit', 'On l\'attend quelques secondes'); }
    else if (neuf || c.etape === 'garde') { if (phase === 'combat' && c.etape === 'garde' && !suite.length) ui.mot(''); }
    if (combat || phase === 'final') jouer(c, a, b);
    if (phase === 'final' && neuf && c.raison !== 'touche') { conclure(1.2); }
  }
  const cote = (id) => A(id)?.cote ?? -1;

  // ═══ Le combat ═══
  function jouer(c) {
    const att = A(c.att), def = A(c.def); if (!att || !def) return;
    if (c.parade && c.parade.n > vus.parade) { vus.parade = c.parade.n; if (c.etape !== 'impact' && phase === 'combat' && c.parade.dir && !humain(c.def)) { def.sam.parer(c.parade.dir); sons.parade?.(); } }
    if (c.issue && c.issue.n > vus.issue) { vus.issue = c.issue.n; return denouer(c, c.issue); }
    if (phase !== 'combat') return;
    if (c.etape === 'garde') {
      if (frappe && c.coup?.arret) { att.sam.retenir(); sons.retenue?.(); }          // c'était une feinte : la lame revient
      frappe = null; for (const x of [att, def]) if (['coup', 'touche', 'rebond', 'vacille', 'victoire'].includes(x.sam.mode) && !(c.pretAt - heure() > 900)) x.sam.garde();
      filmer('garde', att.cote, cam.nom === 'coup' && cam.cote === att.cote ? 0.4 : 0.85);
    }
    if (c.etape === 'coup' && c.coup) { const k = c.coup; if (!frappe || frappe.n !== k.n) { frappe = { n: k.n, k: 0, avant: null, crie: false }; filmer('coup', att.cote, 0.25); } frappe.c = k; frappe.id = c.att; if (k.avant && !frappe.avant) { frappe.avant = k.avant; frappe.k0 = Math.min(0.5, frappe.k); sons.detour?.(); } }
  }
  // 0 garde → 0,5 armé → 1 contact. La lame marque un temps à l'armé, puis part d'un coup.
  function suivreCoup() {
    const f = frappe; if (!f || f.fini) return; const k = f.c, t = heure(), a = A(f.id); if (!a) return;
    if (f.avant) { const u = borne((t - k.detour) / Math.max(1, k.impact - k.detour)); f.k = u < 0.5 ? melange(Math.max(0.34, f.k0), 0.5, doux(u * 2)) : 0.5 + 0.5 * ((u - 0.5) * 2) ** 1.7; } else { const u = borne((t - k.at) / k.d); f.k = u < 0.5 ? 0.5 * doux(Math.min(1, u / 0.38)) : 0.5 + 0.5 * ((u - 0.5) * 2) ** 1.7; }
    if (f.k > 0.62 && !f.crie) { f.crie = true; sons.elan(k.dir); } const retard = t - k.impact; if (retard > -30) f.k = Math.min(f.k, 0.93 + 0.03 * borne(retard / 300)); a.sam.coup(k.dir, f.k);
  }
  function toucherLames(att, def, force) { M.scene.updateMatrixWorld(); att.sam.segment(v1, v2); def.sam.segment(v3, v4); contact(v1, v2, v3, v4, pt); dir.set(-att.cote, 0.3, 0); fx.choc(pt, dir, force); }
  function denouer(c, i) {
    // au moment d'une parade, le serveur n'a pas encore inversé les rôles
    const att = A(c.att), def = A(c.def), f = frappe; frappe = null; vus.coup = i.n;
    if (i.type === 'hesite') { ui.mot('Trop d\'hésitation !', 'petit', `${A(i.qui).j.nom} perd l'initiative`); plusTard(1, () => ui.mot('')); return; }
    if (i.type === 'temps') { ui.mot('Le temps est écoulé', 'petit'); return; }
    if (i.type === 'paree' || i.type === 'parfaite') {
      const P = i.type === 'parfaite'; att.sam.coup(i.dir, 1, 60); def.sam.parer(i.dir); rythmeC = 1; let n = 0;
      const choc = () => { toucherLames(att, def, P ? 1.7 : 1); sons.choc(P ? 1.3 : 0.9, P); secouer(P ? 0.05 : 0.032); vent = 0.9; if (P) { cam.o.p.copy(pt); rythme = rythmeC = 0.1; filmer('parfaite', att.cote); ui.decor({ cinema: !deux, plaques: true }); ui.mot('Parade parfaite', 'parfaite', def.j.nom); plusTard(0.75, () => { rythmeC = 1; att.sam.rebond(true); def.sam.garde(); fx.poussiere(att.sam.groupe.localToWorld(v1.set(att.sam.avance, 0, 0)), 5, 0.7); }); plusTard(1.35, () => { ui.mot(''); ui.decor({ plaques: true }); }); } else { rythme = 0.25; att.sam.rebond(false); def.sam.pousser(0.14); filmer('paree', att.cote, 0.3); } }; void n;
      return plusTard(f && f.k > 0.85 ? 0.035 : 0.09, choc);                      // le temps que les lames se rejoignent
    }
    // un coup est passé
    const fin = phase === 'final'; att.sam.pousser(-0.45); att.sam.coup(i.dir, 1.05, 60); M.scene.updateMatrixWorld(); def.sam.poitrine(v2); att.sam.segment(v1, v3); pt.copy(v3).lerp(v2, 0.6); cam.o.p.copy(v1).lerp(v2, 0.55);
    dir.set(-att.cote * 0.9, 0.35, i.dir === 'gauche' ? att.cote * 0.9 : i.dir === 'droite' ? -att.cote * 0.9 : 0);
    if (!fin) {
      rythme = 0.3; rythmeC = 0.3; filmer('touche', att.cote); fendre(att, i.dir, 0.55); plusTard(0.12, () => { fx.gerbe(pt, dir, 60); fx.choc(pt, dir, 0.5); sons.touche(); cam.secouer(0.05); def.sam.toucher(); }); plusTard(0.65, () => { rythmeC = 1; });
      plusTard(0.75, () => { ui.decor({ plaques: true, cinema: true }); ui.mot(`Touché ! ${c.pts[c.a]} – ${c.pts[c.b]}`, 'touche', raconter(i, att, def)); }); plusTard(3.5, () => { ui.mot(''); ui.decor({ plaques: true }); }); plusTard(3.9, () => { for (const x of [att, def]) x.sam.garde(5); }); return;
    }
    // ─── dernier coup : tout s'arrête, les pétales restent suspendus, puis la lame passe ───
    ui.decor({ cinema: true }); ui.mot(''); rythme = rythmeC = 0.035; suspendu = true; filmer('lames', att.cote); sons.suspens(); fx.choc(cam.o.p, dir, 0.6);
    plusTard(1.7, () => { suspendu = false; rythme = rythmeC = 0.34; cam.aller('silhouettes', att.cote); fendre(att, i.dir, 0.5); sons.tranche(); fx.gerbe(pt, dir, 130); cam.secouer(0.04); vent = 1.3; def.sam.mourir(); });
    plusTard(2.75, () => { rythmeC = 1; cam.aller('chute', att.cote); }); plusTard(4.45, () => { sons.chute(); fx.poussiere(def.sam.groupe.localToWorld(v1.set(def.sam.avance, 0, 0)), 10, 1); cam.secouer(0.02); });
    conclure(6.1);
  }
  // après le contact, la lame finit sa course (durée réelle)
  function fendre(att, d, s) { frappe = { fini: true, id: att.id, dir: d, t: 0, s }; }
  function raconter(i, att, def) { return i.feinte ? `${def.j.nom} s'est laissé prendre par la feinte` : i.rate === 'direction' ? `${def.j.nom} gardait le mauvais côté : la lame venait ${VENUES[i.dir]}` : i.rate === 'temps' ? `La garde de ${def.j.nom} n'était pas en place à temps` : `${att.j.nom} frappe ${COTES[i.dir]}`; }
  function conclure(s) {
    const c = g.c, w = A(c.vainqueur), l = autre(c.vainqueur); if (!w) return;
    plusTard(s, () => { rythmeC = 1; frappe = null; cam.o.av = w.sam.avance; w.sam.gagner(); if (l.sam.mode !== 'mort') l.sam.garde(); filmer('vainqueur', w.cote); ui.decor({ cinema: true }); ui.mot(w.j.nom, 'vainqueur', c.finale ? 'Champion du tournoi' : c.raison === 'forfait' ? 'gagne par forfait' : c.raison === 'temps' ? 'gagne à la fin du temps' : 'remporte le duel'); sons.victoire(c.finale); });
    plusTard(s + (c.raison === 'touche' ? 2.6 : 2), () => { ui.mot(''); ui.decor({}); cam.o.decale = 0.95; cam.aller('resultat', w.cote, 0.9); ui.panneau(panneau(g)); });
  }

  // ═══ Tableau, entrée, compte à rebours : à l'heure de l'écran ═══
  function derouler(dt) {
    const c = g.c; if (!c) return;
    if (phase === 'tableau' && etape === 0 && cam.temps > 4) { etape = 1; const [a, b] = [A(c.a).j, A(c.b).j]; ui.arbre(''); ui.annonce(`<small>${c.finale ? '決勝 · La finale' : esc(g.tour || 'Prochain duel')}</small><div><b style="--c:${a.couleur}">${a.avatar}${esc(a.nom)}</b><i>対</i><b style="--c:${b.couleur}">${b.avatar}${esc(b.nom)}</b></div><small>Premier à ${c.but} touches</small>`, c.finale ? 'finale' : ''); sons.annonce(c.finale); }
    if (phase === 'entree') {
      for (const x of acteurs.values()) { if (x.t0 == null) continue; const k = borne((cam0 - x.t0) / 2.3), d = -MARCHE * (1 - (k < 0.85 ? k * 1.05 : melange(0.8925, 1, doux((k - 0.85) / 0.15)))); x.sam.marcher(k >= 1 ? 0 : d); if (k > 0 && k < 1) { x.pas = (x.pas || 0) - dt; if (x.pas < 0) { x.pas = 0.46; sons.pas(); } } }
      const carte = (id, cl) => { const j = A(id).j; ui.annonce(`<div><b style="--c:${j.couleur}">${j.avatar}${esc(j.nom)}</b></div>${g.cb[id] ? '<small>Rōnin</small>' : ''}`, cl); };
      if (etape === 0 && cam0 > 0.2) { etape = 1; carte(c.a, 'entre g'); } if (etape === 1 && cam0 > 2.2) { etape = 2; cam.aller('entree', 1); carte(c.b, 'entre d'); } if (etape === 2 && cam0 > 4.5) { etape = 3; ui.annonce(''); cam.aller('deux', -1); ui.decor({ plaques: true }); }
      if (etape === 3) { const att = [c.a, c.b].filter((id) => !c.prets.includes(id)); ui.aide(att.length ? `<b>${att.map((id) => esc(A(id).j.nom)).join(' et ')}</b> : ${att.length > 1 ? 'tenez votre' : 'tiens ton'} téléphone comme un sabre, pointé vers l'écran` : ''); }
      cam0 += dt;
    } else cam0 = 0;
    if (phase === 'compte' && c.compteAt) { const t = heure() - c.compteAt, n = t < 900 ? 3 : t < 1800 ? 2 : t < 2700 ? 1 : 0; if (n !== dernierCompte) { dernierCompte = n; ui.compte(['始', '一', '二', '三'][n], n ? String(n) : 'DUEL !'); sons.compte(n); if (!n) plusTard(1.1, () => ui.compte('', '')); } }
    if (phase === 'combat') ui.chrono(Math.max(0, c.reste - (c.tourne ? Math.max(0, heure() - c.tourne) : 0)), c.subite); else if (['tableau', 'entree', 'compte'].includes(phase)) ui.chrono(c.reste);
  }
  let cam0 = 0;

  // écran d'accueil : le jardin, le titre et les réglages choisis par l'hôte
  function seuil() { if (cle !== 'seuil') { cle = 'seuil'; vider(); g.ciel = g.ciel || 'couchant'; ciel(); filmer('seuil', -1); M.prechauffer(); } phase = 'intro'; ui.decor({ voile: true }); ui.panneau(''); ui.arbre(accueil(g)); }

  // ═══ Entraînement : chacun voit son samouraï refaire ses gestes ═══
  function essai() {
    const ids = g.players.filter(joueur).slice(0, 10), k = `essai|${ids.join()}`; if (k !== cle) { cle = k; vider(); ciel(); ui.panneau(''); ui.arbre(''); ui.annonce(''); ui.compte('', ''); const n = ids.length, e = Math.min(1.7, 9.5 / n); ids.forEach((id, i) => { const a = ajouter(id, (i % 2) * (n > 5 ? 0.9 : 0), (i - (n - 1) / 2) * e, -1); a.sam.garde(30); }); cam.o.nb = Math.max(1.6, n * e * 0.8); filmer('essai', -1); M.prechauffer(); }
    phase = 'practice'; ui.decor({}); ui.mot('Entraînement', 'essai', 'Attaque : un coup de sabre. Défense : place ton sabre en haut, à gauche ou à droite'); ui.aide(`${g.ready.filter((x) => ids.includes(x)).length} / ${ids.length} prêts`);
  }
  function jouerEssai(a, dt) { const e = a.essai; if (!e) return; e.t += dt; const k = e.t < 0.16 ? 0.5 * doux(e.t / 0.16) : 0.5 + 1.5 * borne((e.t - 0.16) / 0.3); if (e.t > 0.16 && !e.s) { e.s = 1; sons.elan(e.dir, 0.5); } if (e.t > 0.75) { a.essai = null; a.sam.garde(); } else a.sam.coup(e.dir, k); }

  // ═══ La lame, en direct du téléphone ═══
  function lame(m) { const a = A(m.p); if (!a || !g) return; a.sam.lame(m.x, m.y, !!m.d, m.z); const z = m.d ? m.z : null; if (z && z !== a.zone && !['entree', 'manche', 'final'].includes(phase)) sons.parade?.(); a.zone = m.z || null; if (g.phase === 'practice' && m.g && (!a.essai || a.essai.t > 0.4)) a.essai = { dir: m.g, t: 0 }; }

  function boucle(t) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire(); const brut = (t - avant) / 1000, reel = Math.min(0.05, brut); avant = t; if (!g || !cle) return;
    rythme += (rythmeC - rythme) * Math.min(1, reel * 9); const dt = reel * rythme; T += dt; vent += (0.32 + 0.16 * Math.sin(T * 0.4) + 0.2 * Math.max(0, Math.sin(T * 0.23 + 1)) ** 3 - vent) * Math.min(1, dt * 1.2); J.force.value = vent;
    for (const s of suite.splice(0)) { s.t -= reel; if (s.t <= 0) s.f(); else suite.push(s); }
    derouler(reel); suivreCoup(); if (frappe?.fini) { const f = frappe, a = A(f.id); f.t += reel; a?.sam.coup(f.dir, 1.05 + 0.95 * doux(f.t / f.s), 40); if (f.t > f.s + 0.8) frappe = null; }
    for (const a of acteurs.values()) { jouerEssai(a, reel); a.sam.maj(suspendu ? dt : a.sam.mode === 'coup' && frappe && !frappe.fini ? reel : dt, vent); if (a.i < 2) { const vif = a.sam.mode === 'coup' && (frappe ? frappe.fini ? frappe.t < 0.4 : frappe.k > 0.56 : a.essai?.t > 0.16); fx.trainee(a.i, a.sam, vif ? 0.75 : 0); } }
    J.maj(T, dt, M.Q.petales); fx.maj(dt, reel); M.cadre(deux); cam.maj(reel); if (deux) cam2.maj(reel); menacer();
    if (phase === 'practice') ui.noms([...acteurs.values()].map((a) => { a.sam.groupe.getWorldPosition(v1); v1.y = 2.2; v1.project(M.camera); return { nom: a.j.nom, couleur: a.j.couleur, pret: g.ready.includes(a.id), x: (v1.x * 0.5 + 0.5) * 100, y: (0.5 - v1.y * 0.5) * 100 }; }));
    M.dessiner(dt, centre.set(phase === 'practice' ? 1 : 0, 0, 0), phase === 'practice' ? 9 : ['parfaite', 'lames'].includes(cam.nom) ? 4 : 7.5, deux); if (brut < 0.25 && document.visibilityState === 'visible') M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); vider(); fx.detruire(); J.detruire(); oublierAcier(); M.detruire(); boite.remove(); sons.fin?.(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); }; document.addEventListener('visibilitychange', relancer); raf = requestAnimationFrame(boucle);
  return { maj, lame, detruire, get mort() { return mort; }, _debug: { M, J, acteurs, cam, cam2, fx, get deux() { return deux; }, get g() { return g; }, get frappe() { return frappe; }, get rythme() { return rythme; } } };
}
