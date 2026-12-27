// 🏷️ L'Étiquette en plateau télé : relie l'état du serveur au studio, aux candidats, au présentateur, au grand écran et aux caméras.
// Rien n'est décidé ici : les propositions, le prix et les gagnants viennent du serveur. Chaque étape suit un conducteur daté
// depuis le début de l'étape (« age » envoyé par le serveur) : tous les écrans montrent la même chose au même moment.
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from './moteur/scene.js';
import { creerPlateau, ECRAN } from './moteur/plateau.js';
import { creerMur, nombre } from './moteur/mur.js';
import { creerPupitres, placer } from './moteur/pupitres.js';
import { creerEffets, creerProduit } from './moteur/effets.js';
import { creerCamera } from './moteur/camera.js';
import { creerPersonne } from './personnage/personne.js';
import { creerInterface } from './interface.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TOMBE = 1.6;                                  // secondes entre l'arrivée du prix et le moment où ses derniers chiffres se fixent

// joueur(id) → { nom, couleur, tete (image), la (connecté) } · panneau(g) → classement · sons : bruitages · actif() → la partie est toujours affichée
export async function creerPlateauTV({ scene: boite, joueur, sons, voix, actif, quality, fige, panneau, esc, volume, nom = 'L\'Étiquette' }) {
  await Promise.race([Promise.all([document.fonts?.load('60px "Bagel Fat One"').catch(() => {}), document.fonts?.load('600 40px Fredoka').catch(() => {})]), new Promise((r) => setTimeout(r, 2500))]);
  const M = creerScene(boite.querySelector('canvas')), mur = creerMur(), deco = creerPlateau(M, mur), produit = creerProduit(), fx = creerEffets(M.scene), ui = creerInterface(boite, { esc, volume }), S = { cx: 0, large: 12, w: 6, px: -4, py: 0, pz: 1.5, ox: -5.4, oz: 1.5, gx: 0, gy: 0, gz: 0, rangs: 1 }, cam = creerCamera(M.camera, S);
  M.scene.add(deco.groupe, produit.groupe); M.surNiveau = (Q) => deco.monde(Q.public); M.demarrer(quality); if (fige) M.fixe();
  const animateur = creerPersonne({ animateur: true, couleur: '#4b2bb0', graine: 1 }); M.scene.add(animateur.groupe);
  let g = null, C = [], pup = null, cle = '', phase = '', manche = -1, debut = 0, suite = [], raf = 0, avant = performance.now(), mort = false, faits = new Set(), agite = 0, agiteC = 0, dernier = 99, battue = -1, decal = 0, montres = false, sec = 0;
  const OEIL = V(), v1 = V(), P_ECRAN = V(0, ECRAN.y - 0.4, ECRAN.z), P_PRODUIT = V(), P_PRES = V(), P_CAND = V(0, 1.6, 0), tous = (f) => C.forEach(f), par = (id) => C.find((c) => c.id === id);

  // ─── Distribution : candidats et pupitres, dans l'ordre de la partie ───
  function distribuer() {
    const ids = g.participants.filter((id) => joueur(id)), k = ids.join(); if (k === cle) return; cle = k; for (const c of C) c.p.detruire(); pup?.detruire(); const plan = placer(ids.length);
    C = ids.map((id, i) => { const j = joueur(id), pl = plan.places[i], d = 0.62, p = creerPersonne({ couleur: j.couleur, graine: g.participants.indexOf(id) }), c = { id, i, j: { ...j, numero: i + 1 }, p, x: pl.x - Math.sin(pl.cap) * d, y: pl.y, z: pl.z - Math.cos(pl.cap) * d, cap: pl.cap, retard: (i * 0.37) % 0.5 }; p.placer(c.x, c.y, c.z, c.cap); M.scene.add(p.groupe); return c; });
    pup = creerPupitres(C.map((c) => c.j), plan); M.scene.add(pup.groupe);
    Object.assign(S, { w: plan.largeur, rangs: plan.rangs, px: -(plan.largeur / 2 + 1.25) }); S.ox = S.px - 1.45; const dr = plan.largeur / 2 + 0.5, ga = S.ox - 0.9; S.large = Math.max(11.8, dr - ga); S.cx = (dr + ga) / 2 * (S.large > 11.8 ? 1 : 0.55); produit.groupe.position.set(S.ox, 0, S.oz); if (phase !== 'intro' || !animateur.enRoute) animateur.placer(S.px, 0, S.pz, 0.18); P_PRODUIT.set(S.ox, 1.6, S.oz); P_PRES.set(S.px, 1.6, S.pz);
  }
  const capVers = (p) => Math.atan2(p.x - S.px, p.z - S.pz);
  const dire = (texte, s = 3) => { ui.dire(texte.replace(/ ([?!:])/g, '\u00a0$1'), s + 0.6); animateur.parler(s); };
  const dit = (e) => { if (decal < 0.7) voix?.(e); };                          // l'animateur parle pour de vrai (public/js/voix.js)
  const son = (n, ...a) => { if (decal < 0.7) sons[n]?.(...a); };         // on arrive en cours d'étape : pas de bruitages en rafale
  // positions du présentateur
  const face = () => { animateur.tourner(0.18); animateur.regarder(OEIL); }, auxCandidats = (pose, o) => { animateur.tourner(Math.PI * 0.36); animateur.regarder(P_CAND); animateur.prendre(pose, o); }, aLEcran = () => { animateur.tourner(capVers(P_ECRAN) - 0.75); animateur.regarder(P_ECRAN); animateur.prendre('montrer', { vers: P_ECRAN }); };
  const regards = (p) => tous((c) => c.p.regarder(p));
  // le conducteur : [seconde, action]
  const conducteur = (L) => { suite = L.map(([t, f]) => ({ t, f })).sort((a, b) => a.t - b.t); jouer(); };
  function jouer() { const t = (performance.now() - debut) / 1000; while (suite.length && suite[0].t <= t) { const s = suite.shift(); decal = t - s.t; s.f(decal); } decal = 0; }
  const boucler = (t0, duree, plans) => { const L = []; for (let i = 0; i < 40; i++) L.push([t0 + i * duree, () => { const p = plans[i % plans.length]; typeof p === 'function' ? p() : cam.aller(p, 1.6); }]); return L; };

  // ─── 1. Arrivée des candidats ───
  function arrivee() {
    produit.cacher(); M.regie('noir', 9); mur.montrer('titre', { nom });
    tous((c) => { pup.etat(c.i, 'attente'); });
    const deja = (performance.now() - debut) / 1000; if (deja < 1.8) { tous((c) => { const s = c.x < 0 || (c.x === 0 && c.i % 2) ? -1 : 1, r = Math.abs(c.x); c.p.placer(s * (S.w / 2 + 2.3 + (S.w / 2 - r) * 0.55), 0, c.z - 0.75, -s * Math.PI / 2); }); animateur.placer(0.2, 0, ECRAN.z + 1.2, 0); } else animateur.placer(S.px, 0, S.pz, 0.18);
    conducteur([
      [0, () => { son('generique'); cam.aller('grue'); agiteC = 0.75; }], [0.5, () => M.regie('plateau', 1.6)],
      [0.3, (d) => { if (d > 1.5) { tous((c) => c.p.placer(c.x, c.y, c.z, c.cap)); return animateur.placer(S.px, 0, S.pz, 0.18); } tous((c) => { c.p.aller(c.x, c.y, c.z - 0.3, c.cap, () => { c.p.aller(c.x, c.y, c.z, c.cap, () => { c.p.prendre('saluer', { puis: 'attente', apres: 1.6 + c.retard }); }); }); }); animateur.aller(S.px, 0, S.pz, 0.18); }],
      [5.4, () => { cam.aller('presentateur'); face(); animateur.prendre('accueillir', { puis: 'parler', apres: 2 }); agiteC = 0.1; dit('bonsoir'); dire(`Bonsoir et bienvenue dans <b>${esc(nom)}</b> !`, 2.8); son('foule'); regards(P_PRES); }],
      [9, () => { auxCandidats('montrer', { vers: P_CAND }); cam.aller('candidats'); dire(C.length > 1 ? `${C.length} candidats, un seul but : trouver le juste prix.` : 'Notre candidat est prêt.', 3.2); regards(OEIL); tous((c) => c.p.prendre(c.i % 3 ? 'applaudir' : 'saluer', { puis: 'attente', apres: 2 + c.retard })); }],
      [15, () => { mur.montrer('regles'); aLEcran(); cam.aller('ecran', 1.6); regards(P_ECRAN); dit('regle'); dire('Le plus proche <b>sans dépasser</b> gagne la manche !', 3.4); }],
      [22, () => { cam.aller('general', 1.6); face(); animateur.prendre('ecouter'); regards(null); }], ...boucler(30, 9, ['candidats', () => { cam.aller('presentateur', 1.6); animateur.prendre('parler', { puis: 'ecouter', apres: 3 }); dire('On commence dès que vous êtes prêts.', 2.4); }, 'general', 'ecran']),
    ]);
  }

  // ─── 2 et 3. Présentation du produit, puis propositions ───
  const INVITE = ['À vos téléphones : combien ça coûte ?', 'Alors, quel est votre prix ?', 'Attention à ne pas dépasser !', 'Prenez votre temps… mais pas trop !'];
  function presentation() {
    const c = g.cur; faits = new Set(); montres = false; dernier = 99; agiteC = 0.05; ui.panneau(''); cam.panneau = 0; fx.rangerConfettis(); tous((x) => { pup.etat(x.i, 'pense'); x.p.regarder(P_PRODUIT); x.p.prendre('attente'); });
    conducteur([
      [0, () => { M.regie('plateau', 4); mur.montrer('produit', { emoji: c.emoji, label: c.label, unit: c.unit, faits: 0, nb: presents(), total: 35 }); cam.aller('duo'); animateur.tourner(capVers(P_PRODUIT) * 0.55); animateur.regarder(P_PRODUIT); animateur.prendre('montrer', { vers: P_PRODUIT }); son('produit'); }],
      [0.35, (d) => { produit.montrer(c.emoji, d); if (d < 1) fx.etincelles(v1.set(S.ox, 1.1, S.oz), '#ffd98a', 40, 2.6); dire(`${g.round === g.totalRounds ? 'Dernier objet ! ' : ''}Combien coûte… <b>${esc(c.label)}</b> ?`, 3.4); }],
      [2.5, () => cam.aller('produit')], [4.3, () => { cam.aller('ecran'); aLEcran(); regards(P_ECRAN); }],
      [8, () => { cam.aller('general', 1.8); M.regie('reflexion', 1.2); auxCandidats('montrer', { vers: P_CAND }); dit(`invite${1 + (g.round % INVITE.length)}`); dire(INVITE[g.round % INVITE.length], 2.6); tous(cherche); }], [11.5, () => { animateur.prendre('ecouter'); }],
      [13, () => cam.aller('candidats', 1.6)], [19.5, () => cam.aller('ecran', 1.6)], [24, () => { cam.aller('general', 1.6); }], [25, () => { if (C.some((x) => !faits.has(x.id))) { auxCandidats('parler', { puis: 'ecouter', apres: 2.6 }); dire('Plus que dix secondes !', 2); } agiteC = 0.12; }],
    ]);
  }
  const cherche = (c) => { if (faits.has(c.id)) return; c.p.prendre(c.i % 2 ? 'reflechir' : 'chercher'); c.p.regarder(c.i % 2 ? P_ECRAN : null); };
  const presents = () => C.filter((c) => joueur(c.id)?.la).length || C.length;
  function validations(frais) { for (const id of g.cur.done) { if (faits.has(id)) continue; faits.add(id); const c = par(id); if (!c) continue; pup.etat(c.i, 'valide'); c.p.regarder(null); if (frais) { pup.flash(c.i); c.p.prendre('valider', { vitesse: 16, puis: 'confiant', apres: 0.8 }); fx.etincelles(pup.ecran(c.i, v1).setY(c.y + 1.2), c.j.couleur, 26); son('valide', c.i); } else c.p.prendre('confiant'); } }

  // ─── 4. Verrouillage : les pupitres dévoilent les propositions, jamais le prix ───
  const montrerPrix = (net) => { montres = true; const p = g.cur.props || Object.fromEntries((g.cur.list || []).map((x) => [x.id, x.v])); return C.map((c, i) => [1.35 + (net ? 0 : (i * 1.35) / C.length), () => { if (p[c.id] == null) return pup.etat(c.i, 'muet'); pup.etat(c.i, 'montre', { v: p[c.id] }); if (!net) { pup.flash(c.i, 0.9); son('pupitre', i / C.length); } }]); };
  function verrou() {
    tous((c) => { c.p.regarder(P_PRES); c.p.prendre(g.cur.props[c.id] == null ? 'hausser' : 'attente'); });
    conducteur([[0, () => { M.regie('verrou', 5); mur.montrer('verrou'); cam.aller('general'); auxCandidats('montrer', { vers: P_CAND }); dit('verrou'); dire('Les prix sont verrouillés. Montrez vos réponses !', 2.4); son('verrou'); agiteC = 0; }], [1.1, () => cam.aller('pupitres')], ...montrerPrix(false),
      [3.1, () => { M.regie('suspense', 3.4); mur.montrer('suspense'); cam.aller('revelation', 1.2); animateur.tourner(capVers(P_ECRAN) - 0.9); animateur.regarder(P_ECRAN); animateur.prendre('suspensePres'); dit('suspense'); dire('Et le vrai prix est…', 2); tous((c) => { c.p.prendre('suspense'); c.p.regarder(P_ECRAN); }); son('suspense'); }], [4.6, () => aLEcran()]]);
  }

  // ─── 5 et 6. Révélation, puis gagnants ───
  function revelation() {
    const c = g.cur, L = c.list, W = C.filter((x) => c.gains[x.id]), exact = L.some((x) => c.gains[x.id] && x.d < 1e-9), trop = L.length && L.every((x) => x.over), ligne = (id) => L.find((x) => x.id === id), noms = W.map((x) => x.j.nom).join(' & ');
    if (!montres) for (const [, f] of montrerPrix(true)) f(); if (W[0]) Object.assign(S, { gx: W[0].x, gy: W[0].y, gz: W[0].z }); if (!produit.present) produit.montrer(c.emoji, 9);
    const T = TOMBE; conducteur([
      [0, (d) => { M.regie('suspense', 5); mur.montrer('prix', { prix: c.price, unit: c.unit, note: c.note, label: c.label, emoji: c.emoji, duree: T }, d); cam.aller('revelation'); if (cam.temps < 1) cam.avancer(2.4); tous((x) => { x.p.prendre('suspense'); x.p.regarder(P_ECRAN); }); aLEcran(); son('chiffres'); }],
      [T, () => { M.regie('revele', 9); if (decal < 0.6) { M.eclair(0.9); cam.secouer(0.05); } agiteC = W.length ? 0.8 : 0.15; son('revele', !!W.length); dire(`${nombre(c.price)} ${esc(c.unit)} !`, 1.6);
        tous((x) => { const l = ligne(x.id), gagne = W.includes(x); if (l) pup.etat(x.i, gagne ? 'gagne' : l.over || trop ? 'perdu' : 'montre', { v: l.v, extra: l.d < 1e-9 ? 'PRIX EXACT !' : l.over ? `+${nombre(Math.round(l.d * 100) / 100)} : trop cher` : `à ${nombre(Math.round(l.d * 100) / 100)} près` }); x.p.prendre(gagne ? 'joie' : l ? 'decu' : 'hausser', { vitesse: 12, puis: gagne ? null : 'applaudir', apres: 2.6 + x.retard }); x.p.regarder(gagne ? OEIL : null); }); }],
      ...(W.length ? [
        [T + 2.1, () => { M.viser(W[0].x, W[0].y + 1.2, W[0].z); M.regie('gagnant', 4); cam.aller('gagnant'); mur.montrer('gagnant', { titre: exact ? 'Prix exact !' : trop ? 'Le moins loin…' : 'Gagné !', noms, sous: `+${c.gains[W[0].id].total} points` }); auxCandidats('montrer', { vers: V(W[0].x, W[0].y + 1.3, W[0].z) }); animateur.regarder(V(W[0].x, W[0].y + 1.6, W[0].z)); dit(trop ? 'trop' : exact ? 'exact' : 'gagne'); dire(trop ? `Tout le monde a dépassé ! ${esc(noms)} limite la casse.` : exact ? `Incroyable, ${esc(noms)} : au centime près !` : `Bravo <b>${esc(noms)}</b>, le plus proche sans dépasser !`, 3.2); son('victoire', exact); }],
        [T + 2.2, (d) => { if (d < 1.5 && !trop) fx.confettis(W[0].x * 0.6, 0.6, Math.max(3.4, S.w * 0.55), M.Q.confettis); tous((x) => { if (!W.includes(x)) x.p.regarder(V(W[0].x, W[0].y + 1.5, W[0].z)); }); }]] : [
        [T + 2, () => { cam.aller('presentateur'); face(); animateur.prendre('rire', { puis: 'parler', apres: 2.6 }); dit('personne'); dire('Personne n\'a proposé de prix ? Réveillez-vous !', 3); son('rire'); }]]),
      [T + (W.length ? 6 : 5), () => { M.regie('plateau', 2); cam.panneau = 1; cam.aller('classement', 1.4); ui.panneau(panneau(g)); agiteC = 0.1; face(); animateur.prendre(W.length ? 'accueillir' : 'parler', { puis: 'ecouter', apres: 3 }); tous((x) => { x.p.prendre(W.includes(x) ? 'poing' : 'applaudir', { puis: 'attente', apres: 2.4 + x.retard * 2 }); x.p.regarder(W.includes(x) ? OEIL : P_PRES); }); }],
      [T + 14, () => { mur.montrer('prix', { prix: c.price, unit: c.unit, note: c.note, label: c.label, emoji: c.emoji, duree: 0 }, 1); regards(null); }],
    ]);
  }

  // ─── Final : le vainqueur de la partie, puis l'écran habituel (podium, trophées) ───
  function final() {
    const m = Math.max(...C.map((c) => g.scores[c.id] ?? 0)), W = C.filter((c) => (g.scores[c.id] ?? 0) === m && m > 0), noms = W.map((x) => x.j.nom).join(' & '); ui.panneau(''); cam.panneau = 0; produit.cacher(); if (W[0]) Object.assign(S, { gx: W[0].x, gy: W[0].y, gz: W[0].z });
    conducteur([[0, () => { cam.aller('general'); agiteC = 1; if (!W.length) return; M.viser(W[0].x, W[0].y + 1.2, W[0].z); M.regie('gagnant', 4); mur.montrer('gagnant', { titre: 'Grand gagnant', noms, sous: `${m} points` }); son('final'); fx.confettis(0, 0, S.w * 0.7 + 2, M.Q.confettis); auxCandidats('montrer', { vers: V(W[0].x, W[0].y + 1.3, W[0].z) }); dire(`<b>${esc(noms)}</b> remporte la partie !`, 3.4); tous((x) => { x.p.prendre(W.includes(x) ? 'joie' : 'applaudir'); x.p.regarder(W.includes(x) ? OEIL : V(W[0].x, W[0].y + 1.5, W[0].z)); }); }], [2, () => { if (W.length) cam.aller('gagnant', 1.2); }]]);
  }

  function maj(etat) {
    g = etat; distribuer(); tous((c) => { const j = joueur(c.id); if (j) pup.infos(c.i, { score: g.scores[c.id] ?? 0, la: j.la }); }); ui.manche(g.round ? `Manche <b>${g.round}</b> / ${g.totalRounds}` : '');
    const neuf = g.phase !== phase || g.round !== manche; if (neuf) { phase = g.phase; manche = g.round; debut = performance.now() - (g.age || 0); ({ intro: arrivee, guess: presentation, lock: verrou, reveal: revelation, end: final })[phase]?.(); }
    if (phase === 'guess') { sec = g.left ? performance.now() + g.left : 0; validations(!neuf || (g.age || 0) < 800); mur.changer({ faits: g.cur.done.length, nb: presents() }); }
  }

  function boucle(t) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire(); const brut = (t - avant) / 1000, dt = Math.min(0.05, Math.max(0.001, brut)); avant = t; if (!g) return; jouer();
    if (phase === 'guess' && sec) { const r = Math.max(0, Math.ceil((sec - performance.now()) / 1000)); if (r !== dernier) { if (r <= 10 && r > 0 && dernier < 99) sons.compte?.(r); dernier = r; mur.changer({ reste: r }); } const b = Math.floor((performance.now() - debut) / 500); if (b !== battue) { battue = b; if (b > 9 && r > 0) sons.pas?.(b); } }
    agite += (agiteC - agite) * Math.min(1, dt * 2.5); M.U.agite.value = agite; OEIL.copy(M.camera.position); const T = M.U.t.value;
    deco.maj(T, dt); produit.maj(dt, T); pup.maj(dt, T); fx.maj(dt); animateur.maj(dt); tous((c) => c.p.maj(dt)); mur.maj(dt); ui.maj(dt); cam.maj(dt); M.dessiner(dt); if (brut < 0.25 && document.visibilityState === 'visible') M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); tous((c) => c.p.detruire()); animateur.detruire(); pup?.detruire(); produit.detruire(); fx.detruire(); deco.detruire(); mur.detruire(); M.detruire(); boite.remove(); sons.fin?.(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); }; document.addEventListener('visibilitychange', relancer);
  return { maj(e) { maj(e); if (!raf) { M.prechauffer(); avant = performance.now(); raf = requestAnimationFrame(boucle); } }, detruire, get mort() { return mort; }, _debug: { M, cam, S, mur, animateur, get C() { return C; }, get pup() { return pup; }, get g() { return g; } } };
}
