// 🎬 La réalisation : pour chaque moment de l'émission, quelle caméra, quelle lumière, quels pupitres, quels sons, quelles humeurs.
// Rien ne se décide ici : le serveur dit où en est l'émission, la réalisation la met en scène.
const VIOLET = '#6b46d8', ROSE = '#ff3f8e', OR = '#ffc933', MESURE = 1.875;      // une mesure du générique, en secondes : les plans changent en musique
const SECONDES = { blindtest: '#7c3cff', image: '#12b5c9', prix: '#ff5a3c', mime: '#ffb020', memoire: '#4f6bff', populaire: '#ff5fa8', proche: '#12c9b5', buzzer: '#ff9a1f', fredonne: '#8d5cff', imitateur: '#ff5fa8', finale: '#ff7a3c' };
export const VUES_PAGE = new Set(['lecture', 'large', 'classement']);             // les seules vues où l'écran géant est dégagé : ailleurs, son texte passerait devant les gens
const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function creerRealisation({ scene, musique, outils: { fr, esc, dessin, teinte, accord, voix = () => {} }, bandeau, avis, coeurs, reduit }) {
  const P = scene.pupitres, F = scene.effets, timers = new Set();
  let G = null, sig = '', montre = new Set(), compte = null, dernierBon = 0, dernierEvt = null, avantScore = null, gagne = 0, dits = new Set();
  // le présentateur : une phrase aux moments forts, jamais pendant un extrait ni pendant qu'une équipe cherche
  const parler = (ms, evt, fois) => { if (fois && dits.has(fois)) return; if (fois) dits.add(fois); const prio = { toutes: 1, aucune: 1, juste: 1, faux: 1, depasse: 1, top: 3, victoire: 3 }[evt]; plus(ms, () => voix(evt, prio && { prio })); };
  const plus = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, Math.max(0, ms)); timers.add(t); }, annuler = () => { for (const t of timers) clearTimeout(t); timers.clear(); };
  const eq = (id) => G.equipes.find((e) => e.id === id), joueuses = () => G.equipes.filter((e) => e.joue), ids = () => joueuses().map((e) => e.id), coup = (...a) => musique.coup(...a), foule = (...a) => musique.foule(...a);
  const vers = (vue, ms = 1300, arg) => scene.aller(vue, reduit ? 0 : ms, arg), film = (plans, neuf = true) => { if (!neuf || reduit) { const p = plans.at(-1); scene.aller(p.vue, 0, p.arg); } else scene.filmer(plans); };
  const humeurs = (m = {}, autres = {}) => { for (const e of G.equipes) scene.humeur(e.id, m[e.id] || autres); }, liste = (l, h) => Object.fromEntries(l.map((id) => [id, h])), eclair = (f) => { if (!reduit) scene.eclair(f); };
  function couleurs(g) {
    if (g.phase === 'end') return [eq(g.gagnant)?.couleur || VIOLET, OR]; const d = g.ep?.duel; if (d && g.manche?.finale) return [eq(d[0]).couleur, eq(d[1]).couleur];
    return g.manche && ['annonce', 'epreuve', 'resultat'].includes(g.phase) ? [g.manche.couleur, SECONDES[g.manche.id] || VIOLET] : [VIOLET, ROSE];
  }
  const regie = (nom, o = {}) => { const [couleur, seconde] = couleurs(G); scene.regie(nom, { couleur, seconde, fond: 1, ...o }); };
  const podiums = (h = 0, o) => { P.aligner(o?.tous ? G.equipes.map((e) => e.id) : ids(), o?.duel ? { duel: o.duel } : {}); for (const e of G.equipes) P.monter(e.id, h); };
  // une ou plusieurs équipes ont trouvé
  function bravo(l, fort = 1) { if (performance.now() - dernierBon < 320) return; dernierBon = performance.now(); coup('bon', 0.62 * fort); foule('bravo', 0.3 * fort, 0.2); eclair(0.5 * fort); scene.public(0.45, 0.9 * fort); }

  // ═══ Les moments de l'émission ═══ neuf : l'étape commence vraiment (sinon, la page vient d'être rechargée en cours de route)
  const PHASES = {
    equipes() { podiums(0, { tous: true }); regie('accueil'); vers('lecture', 1400); musique.arreter(0.6); musique.lit('salon', 0.34); F.montrerCoupe(false); F.ranger(); scene.public(0.12); },
    reprise(g, neuf) { if (neuf) parler(700, 'retour'); podiums(0, { tous: true }); regie('accueil'); vers('lecture', 1400); musique.lit('salon', 0.34); scene.public(0.12); },
    generique(g, neuf) {
      podiums(0); regie('generique', { fond: 0 }); musique.lit('generique', 0.8, { boucle: false, depuis: g.age / 1000, relance: true }); scene.public(0.85); F.montrerCoupe(false); F.ranger(); const l = joueuses(); if (!neuf) { vers('large', 0); return; } parler(500, 'ouverture'); parler(2 * MESURE * 1000 + 300, 'accueil');
      // deux mesures sur le logo, une par équipe, puis le plateau en entier sur la dernière
      const plans = [{ vue: 'large', t: 0, ms: 0, avance: 0.5 }]; let m = 2; for (const e of l) { const t = m++ * MESURE; plans.push({ vue: 'equipe', arg: e.id, t, ms: 0, avance: 0.28 }); plus(t * 1000, () => { bandeau(e); musique.coup('souffle', 0.25); humeurs(liste([e.id], { joie: 1 }), { applaudit: 0.7 }); eclair(0.45); }); }
      plus(m * MESURE * 1000, () => { bandeau(null); humeurs({}, { applaudit: 0.8 }); }); for (const v of ['plongee', 'sol', 'plongee', 'sol']) if (m < 7) plans.push({ vue: v, t: m++ * MESURE, ms: 0, avance: 0.5 });
      plans.push({ vue: 'large', t: m * MESURE, ms: 0, avance: 0.5 }); plus(m * MESURE * 1000, () => { F.etincelles(1.5); eclair(0.8); humeurs({}, { joie: 1 }); foule('foule', 0.35); }); film(plans);
    },
    annonce(g, neuf) {
      const d = g.ep?.duel, M = g.manche; podiums(0, { duel: d }); regie('annonce', { fond: M.finale ? 1 : 0 }); plus(neuf ? 2100 : 0, () => regie('annonce', { mode: 'cadre' })); musique.arreter(0.8); musique.lit(M.finale ? 'finale' : 'salon', M.finale ? 0.5 : 0.36); F.montrerCoupe(!!d); scene.public(0.3); if (neuf) { coup('ouvre', 0.6, 0.3); parler(700, d ? 'finale' : M.finale ? 'departage' : `m_${M.id}`); if (M.double && !M.finale) parler(4800, 'double'); }
      if (d) { humeurs(liste(d, { joie: 0.6 })); film([{ vue: 'large', t: 0, ms: 1000 }, { vue: 'duel', t: 1.7, ms: 1500, avance: 0.12 }, { vue: 'lecture', t: 5, ms: 1300 }], neuf); } else film([{ vue: 'large', t: 0, ms: 1000 }, { vue: 'lecture', t: 1.9, ms: 1500 }], neuf);
    },
    epreuve(g, neuf) { const e = g.ep; (EPREUVES[e.type] || EPREUVES.choix)(g, e, neuf); },
    resultat(g, neuf) {
      podiums(0); regie('annonce', { fond: 1 }); musique.arreter(0.9); musique.lit('salon', 0.3); vers('lecture', 900); scene.public(0.35); if (!neuf) { for (const x of g.gains) montre.add(x.id); return; } parler(350, 'points');
      const un = g.gains.filter((x) => x.rang === 1 && x.pts > 0); if (un.length === 1) { plus(5400, () => { const e = eq(un[0].id); vers('equipe', 1000, e.id); bandeau(e, `+${fr(un[0].gain)} points`); humeurs(liste([e.id], { joie: 1 }), { applaudit: 0.8 }); foule('bravo', 0.3); }); plus(10500, () => { bandeau(null); vers('lecture', 1100); }); }
    },
    classement(g, neuf) {
      const l = joueuses(), max = Math.max(1, ...l.map((e) => e.points), ...l.map((e) => g.avant?.[e.id] ?? 0)), h = (p) => 0.22 + 3.2 * (p / max), rang = (e) => 1 + l.filter((x) => x.points > e.points).length, tetes = l.filter((e) => rang(e) === 1).map((e) => e.id);
      P.aligner(ids()); F.montrerCoupe(false); regie('classement', { fond: 0, couleur: VIOLET, seconde: ROSE }); musique.arreter(0.8); musique.lit('salon', 0.36); scene.public(0.35); vers('classement', 1400);
      const poser = () => { for (const e of l) P.rangSur(e.id, String(rang(e))); scene.regie('classement', { couleur: VIOLET, seconde: ROSE, fond: 0, cibles: tetes }); humeurs(liste(tetes, { joie: 1 }), { applaudit: 0.6 }); };
      if (!neuf || g.voir || !g.avant) { for (const e of l) P.monter(e.id, h(e.points)); poser(); return; }
      for (const e of l) { P.monter(e.id, h(g.avant[e.id] || 0)); P.rangSur(e.id, ''); } compte = { debut: performance.now() + 1700, d: 2000, avant: g.avant }; parler(250, 'general');
      const av = (e) => g.avant[e.id] ?? 0, menaient = l.filter((e) => l.every((x) => av(x) <= av(e))).map((e) => e.id); if (g.n > 0 && tetes.length === 1 && !menaient.includes(tetes[0])) parler(4500, 'tete');
      plus(1700, () => { coup('montee', 0.42); for (const e of l) P.monter(e.id, h(e.points)); }); plus(4000, () => { poser(); coup('frappe', 0.7); eclair(0.7); foule('bravo', 0.3); scene.public(0.5, 1); });
    },
    end(g, neuf) {
      const id = g.gagnant, e = eq(id); podiums(0); F.montrerCoupe(true, true); scene.regie('victoire', { couleur: e.couleur, seconde: OR, fond: 1, cibles: [id] }); musique.arreter(0.5); musique.lit('victoire', 0.62); scene.public(0.9); humeurs(liste([id], { joie: 1 }), { applaudit: 1 });
      if (!neuf) { vers('lecture', 0); return; } bandeau(e, `${accord(e.nom, 'gagne', 'gagnent')} la Battle !`); film([{ vue: 'gagnant', arg: id, t: 0, ms: 900, avance: 0.16 }, { vue: 'large', t: 5.2, ms: 2200 }, { vue: 'lecture', t: 9.2, ms: 1800 }]);
      F.confettis([e.couleur, OR, '#fff7e6', e.couleur], true); F.etincelles(5); foule('hourra', 0.5); plus(5200, () => bandeau(null)); plus(30000, () => F.ranger());
    },
  };

  // ═══ Les épreuves ═══
  const musical = (m) => !!m && (m.url || m.air || m.local != null || m.dj);
  const quiz = (g, e, neuf) => {
    const m = musical(e.media), duel = e.type === 'finale' && !e.etape.startsWith('d-'), calme = duel ? 'finale' : 'question', etape = e.etape.replace('d-', ''), fond = () => musique.lit(m ? null : duel ? 'finale' : 'question', duel ? (e.tendu ? 0.55 : 0.42) : 0.32);
    podiums(0, { duel: duel ? e.duel : null }); F.montrerCoupe(duel); scene.public(0.12);
    if (etape === 'pose') { musique.arreter(0.7); fond(); regie(calme, duel && (e.or || e.mort) ? { scintille: true } : {}); vers('lecture', 1000); humeurs({}, { regarde: 0.8 }); if (e.or || e.mort) coup('joker', 0.5); else if (e.tendu) coup('battement', 0.5); if (neuf && duel) { if (e.mort) parler(200, 'mort', 'mort'); else if (e.or) parler(200, 'enor'); else if (e.tendu) parler(200, 'balle', 'balle'); } }
    else if (etape === 'ouvert') { if (m && !e.media.dj) musique.jouer(e.media, g.age / 1000); fond(); regie(calme); vers('lecture', 900); humeurs({}, { regarde: 0.5 }); }
    else if (etape === 'verrou') { fond(); coup('verrou', 0.6); musique.baisser(m ? 1 : 0.3); regie('suspense', { cibles: e.repondu || [] }); vers('lecture', 900); if (e.type === 'nombre' || e.type === 'finale') coup('roulement', 0.5); }
    else {
      vers('lecture', 900); fond(); if (e.type === 'nombre' || e.etape === 'd-devoile') { musique.baisser(0.45); regie('suspense', { cibles: (e.res || []).map((r) => r.id) }); return; }      // la suite vient des repères de l'écran : le nombre, puis chaque équipe
      const ok = (e.res || []).filter((r) => r.ok).map((r) => r.id), non = (duel ? e.duel : ids()).filter((id) => !ok.includes(id)); for (const id of ids()) montre.add(id); regie('revele', { cibles: ok, mode: ok.length ? 'cible' : 'cadre', vitesse: 5 });
      humeurs({ ...liste(non, { peine: 0.7 }), ...liste(ok, { joie: 1 }) }); if (neuf) { if (ok.length) bravo(ok); else { coup('rien', 0.6); foule('dommage', 0.22, 0.1); } if (!duel && (!ok.length || ok.length === ids().length)) parler(500, ok.length ? 'toutes' : 'aucune'); if (duel && ok.length) { gagne = performance.now(); F.etincelles(1.1); } } plus(2600, () => humeurs(liste(ok, { applaudit: 0.7 })));
    }
  };
  const gros = (id, autres = 0.72) => { for (const e of joueuses()) P.face(e.id, e.id === id ? 1.2 : autres); };
  const EPREUVES = {
    choix: quiz, nombre: quiz,
    finale(g, e, neuf) {
      if (e.etape === 'prono') {
        const d = e.duel; podiums(0, { duel: d }); F.montrerCoupe(true); regie('finale'); musique.arreter(0.6); musique.lit('finale', 0.5); scene.public(0.5); humeurs(liste(d, { joie: 0.5 })); avantScore = null;
        if (neuf && e.departage) film([{ vue: 'duel', t: 0, ms: 1300, avance: 0.12 }, { vue: 'lecture', t: 3.4, ms: 1300 }]); else vers('lecture', 900); if (neuf && joueuses().length > 2) parler(e.departage ? 3800 : 900, 'paris'); return;
      }
      if (e.etape === 'victoire') {
        const id = e.vainqueur, x = eq(id); podiums(0, { duel: e.duel }); F.montrerCoupe(true, true); scene.regie('victoire', { couleur: x.couleur, seconde: OR, fond: 0, cibles: [id] }); musique.arreter(0.3); musique.lit('victoire', 0.72, { fondu: 0.1 }); scene.public(1, 1); humeurs(liste([id], { joie: 1 }), { applaudit: 1 });
        if (neuf) { parler(900, 'victoire'); coup('frappe', 0.9); foule('hourra', 0.55); eclair(1); F.confettis([x.couleur, OR, '#fff7e6', x.couleur]); F.etincelles(4); film([{ vue: 'lecture', t: 0, ms: 500 }, { vue: 'gagnant', arg: id, t: 2.4, ms: 1600, avance: 0.1 }]); plus(3100, () => bandeau(x, `${accord(x.nom, 'gagne', 'gagnent')} la Battle !`)); } else vers('lecture', 0); return;
      }
      quiz(g, e, neuf);
    },
    regard(g, e, neuf) {
      podiums(0); scene.public(0.1); vers('lecture', 1000); musique.arreter(0.6); humeurs({}, { regarde: 1 });
      if (e.etape === 'pret') { musique.lit('question', 0.25); regie('question', { fond: 0 }); } else if (e.etape === 'regard') { musique.lit('question', 0.42); regie('question'); if (neuf) coup('ouvre', 0.4); } else { musique.lit('question', 0.2); regie('suspense'); if (neuf) coup('verrou', 0.7); }
    },
    passage(g, e, neuf) {
      const x = eq(e.equipe), muet = e.genre !== 'mime', cibles = [x.id], ambiance = { couleur: x.couleur, seconde: g.manche.couleur, cibles }; podiums(0); musique.arreter(0.6); scene.public(0.2); gros(x.id, 0.85);
      if (e.etape === 'categorie' || e.etape === 'pret') {
        musique.lit('scene', 0.34); regie('scene', ambiance); humeurs(liste(cibles, { joie: 0.7 })); const premiere = e.etape === 'categorie' || muet;      // gros plan sur l'équipe qui passe
        if (neuf && premiere) { coup('ouvre', 0.45); bandeau(x, 'à vous de jouer !'); film([{ vue: 'equipe', arg: x.id, t: 0, ms: 900, avance: 0.1 }, { vue: 'lecture', t: 2.5, ms: 1100 }]); plus(2500, () => bandeau(null)); } else vers('lecture', 700); return;
      }
      vers('lecture', 600); if (e.etape === 'jeu') { musique.lit(muet ? null : 'scene', 0.45); regie('scene', ambiance); humeurs({}, { regarde: 0.3 }); if (neuf) { coup('frappe', 0.45); if (e.genre !== 'imite') parler(60, 'top'); } }
      else if (e.etape === 'note') { musique.lit('question', 0.24); regie('question'); humeurs(liste(cibles, { joie: 0.4 })); }
      else { musique.lit('scene', 0.3); const bien = e.genre === 'imite' || e.trouves > 0; regie('revele', { ...ambiance, vitesse: 4 }); if (e.genre === 'imite') { humeurs(liste(cibles, { joie: 0.5 })); return; } humeurs(bien ? liste(cibles, { joie: 1 }) : liste(cibles, { peine: 0.7 }), { applaudit: 0.7 }); if (neuf) { if (bien) bravo(cibles); else coup('rien', 0.6); } }
    },
    buzzer(g, e, neuf) {
      const id = e.main || e.resultat?.id; podiums(0); musique.lit('question', 0.34); scene.public(0.12); vers('lecture', 900); musique.arreter(0.5);
      if (e.etape === 'pose' || e.etape === 'ouvert') { regie('question'); humeurs({}, { regarde: 0.7 }); return; }
      if (e.etape === 'main') { musique.baisser(0.25); regie('scene', { couleur: eq(id).couleur, seconde: g.manche.couleur, cibles: [id] }); gros(id); P.buzzer(id, 1); humeurs(liste([id], { joie: 0.35 }), { regarde: 0.4 }); if (neuf) { coup('buzz', 0.72); eclair(0.45); } return; }
      if (e.etape === 'rate') { regie('suspense', { cibles: [id] }); humeurs(liste([id], { peine: 1 })); if (neuf) { coup('non', 0.65); foule('dommage', 0.2); if (!g.anime) parler(450, 'faux'); } return; }
      const ok = e.resultat?.ok ? [id] : []; regie('revele', { cibles: ok, mode: ok.length ? 'cible' : 'cadre' }); humeurs(liste(ok, { joie: 1 }), ok.length ? { applaudit: 0.5 } : { peine: 0.4 }); if (neuf) { if (ok.length) bravo(ok); else coup('rien', 0.6); if (!ok.length || !g.anime) parler(450, ok.length ? 'juste' : 'aucune'); }
    },
    populaire(g, e, neuf) {
      if (!e.oral && !['pose', 'reste'].includes(e.etape)) {
        if (e.etape !== 'devoile') return quiz(g, e, neuf); podiums(0); vers('lecture', 900); musique.lit('question', 0.24); regie('suspense', { cibles: ids() }); const fin = e.cases.length * e.pas + 500;
        plus(neuf ? fin : 0, () => { const ok = e.res.filter((r) => r.v <= 1).map((r) => r.id); for (const id of ids()) montre.add(id); facades(); regie('revele', { cibles: ok, mode: ok.length ? 'cible' : 'cadre' }); humeurs(liste(ok, { joie: 1 }), { applaudit: 0.5 }); if (ok.length) bravo(ok); else coup('rien', 0.5); }); return;
      }
      const d = e.dernier; podiums(0); vers('lecture', 900); musique.arreter(0.5); musique.lit('question', 0.28); scene.public(0.15);
      if (e.etape === 'tour') { regie('question', { mode: 'cible', cibles: [e.tour] }); gros(e.tour); humeurs(liste([e.tour], { regarde: 0.8 })); if (neuf) coup('recu', 0.4); }
      else if (e.etape === 'retourne') { regie('revele', { cibles: [d.id] }); humeurs(liste([d.id], { joie: 1 }), { applaudit: 0.5 }); if (neuf) { coup('carte', 0.55); plus(330, () => bravo([d.id], 0.85)); } }
      else if (e.etape === 'croix') { regie('suspense', { cibles: [d.id] }); humeurs(liste([d.id], { peine: 1 })); if (neuf) { coup('non', 0.7); foule('dommage', 0.2); } }
      else if (e.etape === 'reste') { if (neuf) parler(200, 'reste'); regie('annonce', { fond: 1 }); humeurs({}, { regarde: 0.8 }); }
      else { regie('question'); humeurs({}, { regarde: 0.8 }); }
    },
  };

  // ═══ Ce que chaque pupitre affiche ═══ en gros : ce qui compte maintenant ; en petit, le total de l'émission
  function facades() {
    const g = G; if (!g) return; const e = g.ep || {}, ph = g.phase, debut = ph === 'equipes' || ph === 'reprise', manche = ph === 'epreuve' && !g.voir, duel = manche && e.type === 'finale' && e.duel, point = Math.floor(performance.now() / 420) % 3, k = compte ? borne((performance.now() - compte.debut) / compte.d) : 1, doux = 1 - (1 - k) ** 3; if (compte && k >= 1) compte = null;
    for (const x of g.equipes) {
      const b = { nom: x.nom, couleur: x.couleur }, total = { ...b, grand: fr(x.points), legende: x.points > 1 ? 'points' : 'point', badge: x.x2 ? 'x2' : undefined }; let f = total, feu = 0.55;
      if (debut) { f = x.la ? { ...b, grand: x.robot ? 'Robot' : 'Prêts !', badge: 'ok' } : { ...b, grand: ph === 'reprise' && x.joue ? 'On vous attend' : 'Libre', ton: 'eteint' }; feu = x.la ? 0.95 : 0.12; }
      else if (!x.joue) continue;
      else if (ph === 'generique' || ph === 'annonce') { feu = 0.9; if (duel) f = { ...b, grand: 'Finaliste' }; }
      else if (ph === 'resultat' && !g.voir) { const r = g.gains.find((y) => y.id === x.id), vu = montre.has(x.id); f = vu ? { ...b, grand: `+${fr(r?.gain || 0)}`, badge: r?.fois > 1 ? 'x2' : undefined, ton: r?.rang === 1 && r.pts > 0 ? 'or' : undefined, petit: `${fr(x.points)} pts` } : { ...total, badge: undefined, grand: fr(g.avant?.[x.id] ?? x.points) }; feu = vu ? 0.95 : 0.35; }
      else if (ph === 'classement' && compte) { const a = compte.avant[x.id] || 0; f = { ...total, badge: undefined, grand: fr(Math.round(a + (x.points - a) * doux)) }; feu = 0.8; }
      else if (ph === 'end') { const y = x.id === g.gagnant; f = y ? { ...total, ton: 'or' } : total; feu = y ? 1 : 0.5; }
      else if (manche) [f, feu] = facadeManche(g, e, x, b, point);
      P.facade(x.id, f); P.lumiere(x.id, feu);
    }
  }
  function facadeManche(g, e, x, b, point) {
    const petit = `${fr(x.points)} pts`, pts = e.pts?.[x.id] || 0, base = { ...b, grand: fr(pts), legende: 'cette manche', petit, badge: x.x2 ? 'x2' : undefined }, r = e.res?.find((y) => y.id === x.id), rep = e.repondu?.includes(x.id), vu = montre.has(x.id), attend = { ...base, badge: rep ? 'ok' : 'attente', point: rep ? 0 : point };
    if (e.type === 'finale') {
      if (e.etape.startsWith('d-')) { const la = e.departage.egaux.includes(x.id); if (!la) return [{ ...b, grand: e.departage.surs.includes(x.id) ? 'Finaliste' : fr(x.points), ton: 'eteint' }, 0.2]; return e.etape === 'd-devoile' && vu ? [{ ...b, grand: r?.v == null ? '—' : e.an ? String(r.v) : fr(r.v), ton: r?.ok ? 'or' : 'faux' }, r?.ok ? 1 : 0.3] : [{ ...b, grand: 'Égalité', badge: e.etape === 'd-pose' ? undefined : rep ? 'ok' : 'attente', point }, 0.8]; }
      const s = e.score?.[x.id] ?? 0, score = { ...b, grand: String(s), legende: `sur ${e.cible}` }; if (e.etape === 'prono') return [{ ...b, grand: 'Finaliste' }, 1]; if (e.etape === 'victoire') return x.id === e.vainqueur ? [{ ...b, grand: 'Victoire !', ton: 'or' }, 1] : [score, 0.3];
      return e.etape === 'ouvert' ? [{ ...score, badge: rep ? 'ok' : 'attente', point }, rep ? 1 : 0.6] : e.etape === 'devoile' ? [{ ...score, ton: r?.ok ? 'vrai' : 'faux', badge: r?.ok ? 'ok' : 'non' }, r?.ok ? 1 : 0.25] : [score, 0.7];
    }
    if (e.type === 'choix' || (e.type === 'populaire' && !e.oral)) {
      if (e.etape === 'ouvert' || e.etape === 'verrou') return [attend, rep ? 1 : 0.45]; if (e.etape !== 'devoile' || !vu) return [{ ...base, grand: fr(pts - (e.etape === 'devoile' ? r?.pts || 0 : 0)) }, 0.55]; const bon = e.type === 'populaire' ? !!r : r?.ok;
      return [{ ...b, petit, grand: r?.pts ? `+${fr(r.pts)}` : rep ? '0' : '—', legende: r?.pts ? 'points' : rep ? 'point' : 'pas de réponse', ton: bon ? 'vrai' : 'faux', badge: bon ? 'ok' : 'non' }, bon ? 1 : 0.22];
    }
    if (e.type === 'nombre') { if (e.etape === 'ouvert' || e.etape === 'verrou') return [attend, rep ? 1 : 0.45]; if (e.etape !== 'devoile') return [base, 0.55]; if (!vu) return [{ ...b, grand: rep ? '…' : '—', legende: rep ? '' : 'pas de réponse' }, 0.45]; return [{ ...b, petit: r?.pts ? `+${fr(r.pts)}` : '', grand: r ? (e.an ? String(r.v) : fr(r.v)) : '—', legende: !e.an && String(e.unite || '').length < 3 ? e.unite : '', ton: r?.ok ? 'or' : r?.trop ? 'faux' : undefined }, r?.ok ? 1 : 0.5]; }
    if (e.type === 'buzzer') { if (e.main === x.id && e.etape === 'main') return [{ ...b, grand: 'À vous !' }, 1]; if (e.resultat?.id === x.id && ['rate', 'devoile'].includes(e.etape)) return [{ ...b, petit, grand: e.resultat.ok ? '+10' : 'Faux', ton: e.resultat.ok ? 'vrai' : 'faux', badge: e.resultat.ok ? 'ok' : 'non' }, e.resultat.ok ? 1 : 0.2]; return e.bloques?.includes(x.id) ? [{ ...base, ton: 'eteint' }, 0.12] : [base, e.main ? 0.2 : 0.6]; }
    if (e.type === 'populaire') { const d = e.dernier; if (e.tour === x.id) return [{ ...b, grand: 'À vous !', petit }, 1]; if (d?.id === x.id) return [d.rate ? { ...b, petit, grand: 'Raté', ton: 'faux', badge: 'non' } : { ...b, petit, grand: `+${fr(d.pts)}`, ton: 'vrai', badge: 'ok' }, d.rate ? 0.2 : 1]; return [base, 0.45]; }
    if (e.type === 'passage') {
      const fait = e.passes.find((y) => y.id === x.id), mot = (n) => (e.genre === 'imite' ? 'sur 10' : `trouvé${e.genre === 'fredonne' ? 'e' : ''}${n > 1 ? 's' : ''}`); if (e.equipe === x.id) return [e.genre === 'imite' ? (fait && vu ? { ...b, grand: fr(fait.v), legende: mot(), ton: 'or' } : { ...b, grand: 'À vous !' }) : { ...b, grand: fr(e.trouves), legende: mot(e.trouves), ton: e.etape === 'bilan' && e.trouves ? 'or' : undefined }, 1];
      return [fait ? { ...b, grand: fr(fait.v), legende: mot(fait.v), petit } : { ...b, grand: fr(x.points), legende: 'points' }, e.etape === 'note' ? 0.6 : 0.25];
    }
    return [base, 0.55];
  }

  // ═══ Les repères posés dans l'écran ═══ « quand cette ligne apparaît… » (attribut data-s, voir affichage.js)
  function repere(quoi) {
    const [nom, id] = quoi.split(':'); if (nom === 'tuile') coup('tuile', 0.34); else if (nom === 'tic') coup('tic', 0.55); else if (nom === 'carte') coup('carte', 0.5); else if (nom === 'point') coup('point', 0.4);
    else if (nom === 'vrai') regie('annonce', { fond: 1, mode: 'croise' }); else if (nom === 'frappe') { coup('frappe', 0.6); eclair(0.4); }
    else if (nom === 'ligne') { montre.add(id); facades(); coup('tuile', 0.42); }
    else if (nom === 'bon' || nom === 'premier') { montre.add(id); facades(); const l = [...(G.ep?.res || [])].filter((r) => r.ok).map((r) => r.id), t = nom === 'premier' ? G.gains.filter((x) => x.rang === 1).map((x) => x.id) : l.length ? l : [id]; regie('revele', { cibles: t }); humeurs(liste(t, { joie: 1 }), { applaudit: 0.5 }); bravo(t); musique.baisser(1); const r = G.ep?.res || []; if (nom === 'bon' && r.some((x) => x.ok && x.exact)) parler(500, 'exact'); else if (nom === 'bon' && r.length && r.every((x) => x.trop)) parler(500, 'depasse'); }
  }

  // ═══ Ce qui arrive pendant une étape ═══
  function changements(a, g) {
    const e = g.ep, f = a?.ep; if (!e || !f || a.phase !== g.phase || a.n !== g.n || f.etape !== e.etape || f.i !== e.i || f.k !== e.k) return;
    const nouveaux = (e.repondu || []).filter((id) => !(f.repondu || []).includes(id)), notes = Array.isArray(e.notes) && Array.isArray(f.notes) ? e.notes.filter((id) => !f.notes.includes(id)) : [], paris = Object.keys(e.pronos || {}).filter((id) => !(id in (f.pronos || {}))); if (nouveaux.length + notes.length + paris.length) coup('recu', 0.42);
    if (e.m > f.m) { const ok = e.fait.at(-1)?.ok; coup(ok ? 'point' : 'non', ok ? 0.6 : 0.22); if (ok) { eclair(0.22); scene.public(0.2, 0.5); humeurs(liste([e.equipe], { joie: 0.9 }), { applaudit: 0.4 }); } }
  }
  const va = (id, un, ils) => accord(eq(id)?.nom, un, ils), nomme = (id) => `<i style="${teinte(eq(id))}">${dessin(id)}</i><span>${esc(eq(id)?.nom || '')}`, MESSAGES = {
    equipe: (v) => { coup('bon', 0.45); eclair(0.3); scene.humeur(v.equipe, { joie: 1 }); setTimeout(() => { if (G?.phase === 'equipes') scene.humeur(v.equipe, {}); }, 2400); },
    retour: (v) => { coup('recu', 0.5); avis(`${nomme(v.equipe)} ${va(v.equipe, 'est', 'sont')} de retour</span>`); }, arrivee: (v) => { coup('bon', 0.45); avis(`${nomme(v.equipe)} ${va(v.equipe, 'entre', 'entrent')} dans le jeu</span>`); }, animateur: () => { if (G.phase === 'equipes') { coup('recu', 0.5); avis('<span>La personne qui anime est prête</span>'); } },
    joker: (v) => { coup('joker', 0.6); eclair(0.4); scene.humeur(v.equipe, { joie: 1 }); avis(`${nomme(v.equipe)} ${va(v.equipe, 'joue son', 'jouent leur')} joker : points doublés !</span>`, true); voix('joker'); }, rejouer: () => avis('<span>On rejoue cette manche</span>'),
    bonus: (v) => { coup('joker', 0.5); avis(`${nomme(v.equipe)} : bonus de ${fr(v.pts)} points</span>`, true); }, correction: (v) => avis(`${nomme(v.equipe)} : score corrigé, ${v.pts > 0 ? '+' : '−'}${fr(Math.abs(v.pts))}</span>`), bravo: (v) => { coeurs(v.equipe); foule('bravo', 0.14); scene.public(0.3, 0.6); scene.humeur(v.equipe, { applaudit: 1 }); },
  };
  function evenements(g) { const n = Math.max(0, ...g.evts.map((v) => v.n)); if (dernierEvt === null || n < dernierEvt) { dernierEvt = n; return; } for (const v of g.evts) if (v.n > dernierEvt) MESSAGES[v.type]?.(v); dernierEvt = n; }

  // ═══ À chaque état reçu ═══
  function maj(g) {
    const a = G; G = g; const e = g.ep || {}, s = [g.phase, g.n, g.voir, e.type, e.etape, e.i, e.k, e.manche, e.main, e.tour, e.dernier && `${e.dernier.i}${e.dernier.id}`, g.phase === 'annonce' ? g.manche?.id : ''].join('|');
    if (s !== sig) {
      const neuf = sig !== '' && g.age < 2500; if (g.phase === 'equipes' || g.phase === 'generique') dits.clear(); if (g.phase === 'epreuve' && e.type === 'finale' && e.etape === 'devoile') avantScore = a?.ep?.score || null; else if (e.etape !== 'devoile') avantScore = null;
      sig = s; annuler(); montre = new Set(); compte = null; bandeau(null); musique.baisser(1); for (const x of g.equipes) { P.face(x.id, 1.12); P.buzzer(x.id, 0); } humeurs(); if (g.voir) PHASES.classement(g, false); else PHASES[g.phase]?.(g, neuf);
    } else changements(a, g);
    evenements(g); facades();
  }

  // ═══ Les deux tours de lumière ═══ le temps qui reste ; pendant le Grand Duel, les segments gagnés
  let dernierT = ''; function tours(now, reste, duree, compteur) {
    const g = G; if (!g) return; const e = g.ep || {}, L = scene.plateau;
    if (g.phase === 'epreuve' && e.type === 'finale' && e.score && !e.etape.startsWith('d-')) { const clic = now - gagne < 1500, k = `${JSON.stringify(e.score)}${clic ? Math.floor(now / 90) : ''}`; if (k === dernierT) return; dernierT = k; e.duel.forEach((id, c) => { const n = e.score[id], a = avantScore?.[id] ?? n; for (let i = 0; i < 10; i++) L.tour(c, i, eq(id).couleur, i >= n ? 0.05 : clic && i >= a ? (Math.floor(now / 90) % 2 ? 1.25 : 0.25) : 1); }); return; }
    const c = couleurs(g); if (compteur && duree) { const p = reste / duree, vite = reste < 5000, k = `${Math.round(p * 120)}${vite}${c[0]}`; if (k === dernierT) return; dernierT = k; for (let s = 0; s < 2; s++) for (let i = 0; i < 10; i++) L.tour(s, i, vite ? '#ff2a40' : c[0], 0.05 + 0.95 * borne(p * 10 - i)); return; }
    const k = `o${Math.floor(now / 50)}`; if (k === dernierT) return; dernierT = k; const v = ['generique', 'end'].includes(g.phase) ? 2 : 1; for (let s = 0; s < 2; s++) for (let i = 0; i < 10; i++) L.tour(s, i, c[s], 0.34 + 0.4 * v * Math.max(0, Math.sin(now * 0.0032 * v - i * 0.62)) ** 3);
  }
  return { maj, repere, facades, tours, couleurs, annuler, get compte() { return !!compte; } };
}
