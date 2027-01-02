// 🎭 Branche le décor 3D derrière les jeux de cartes (public/salle/). Tout le reste du site marche sans lui :
// si la 3D ne démarre pas, l'écran garde simplement son fond habituel.
window.SALLE = (() => {
  // ces jeux ont déjà leur propre monde 3D : la salle se retire pour leur laisser toute la mémoire
  const EN_3D = new Set(['braquage', 'ring', 'bolides', 'drapeau', 'demineur', 'etiquette', 'duel', 'samourai', 'sorciers', 'petanque', 'tennis', 'funambule', 'golf', 'manoir', 'casse', 'battle']);
  // jeux de cartes qui ont leur propre scène à la place de la salle commune
  const PROPRES = { infiltres: () => import('/infiltres/ecran.js') }, grand = (S) => S?.phase === 'playing' && !!window.PLATEAU?.plein(S), scene = (S) => (S.phase === 'playing' && PROPRES[S.gameId] ? S.gameId : grand(S) ? `plateau:${S.gameId}` : 'salle');
  const charge3D = (q) => (PROPRES[q] ? PROPRES[q]() : q.startsWith('plateau:') ? import('/plateau/ecran.js') : import('/salle/ecran.js'));
  let salle = null, sorte = '', charge = false, erreur = false, boite = null;
  const corps = document.body, INK = '#1a0f2e', svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="3 6 34 30" preserveAspectRatio="none" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${c}</svg>`;
  const YEUX = { peur: '<circle cx="14" cy="16" r="5" fill="#fff"/><circle cx="26" cy="16" r="5" fill="#fff"/><circle cx="14" cy="16" r="1.5" fill="#1a0f2e"/><circle cx="26" cy="16" r="1.5" fill="#1a0f2e"/><path d="M9 9.5l5-1.5M31 9.5l-5-1.5"/>', ko: '<path d="M10.5 13l6 6M16.5 13l-6 6M23.5 13l6 6M29.5 13l-6 6" stroke-width="2.6"/>', joie: '<path d="M10 18q4-5.5 8 0M22 18q4-5.5 8 0" stroke-width="2.6"/>' };
  const BOUCHES = { peur: '<ellipse cx="20" cy="27.5" rx="3.6" ry="4" fill="#1a0f2e"/>', ko: '<path d="M14 28q2-3 4 0t4 0 4 0"/>', joie: '<path d="M12.5 23.5q7.5 11 15 0z" fill="#1a0f2e"/><path d="M17 29q3-2 6 0" stroke="#ff6fa3" stroke-width="2.6"/>' };
  function visages(l) { const { EYES, MOUTHS, EXTRAS } = ICONS.parts, x = [1, 4, 6].includes(l.acc) ? EXTRAS[l.acc] : '', r = { normal: svg(x + EYES[l.eyes] + MOUTHS[l.mouth]) }; for (const k of ['peur', 'ko', 'joie']) r[k] = svg(x + YEUX[k] + BOUCHES[k]); return r; }
  const joueur = (id) => { const p = UI.state?.players.find((x) => x.id === id); if (!p) return null; const l = PERSO.norm(p.look || { col: 5 }); return { nom: p.name, couleur: PERSO.color(l), accessoire: l.acc, visages: visages(l) }; };
  const petit = () => innerWidth < 900 || innerWidth < innerHeight, format = () => (corps.classList.contains('if-plein') ? 'plein' : petit() ? 'bande' : corps.classList.contains('salle-cote') ? 'cote' : corps.classList.contains('tv') ? 'plein' : 'bureau');
  const liste = (...l) => [...new Set(l.flatMap((x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string') : [])))];
  // seulement ce qui est déjà affiché à tout le monde
  function resume(S) {
    const lobby = S.phase === 'lobby', g = lobby ? {} : S.game || {}, c = g.cur || {}, la = S.players.filter((p) => p.connected).map((p) => p.id), qui = (v) => (typeof v === 'string' && la.includes(v) ? v : null);
    const enVie = Array.isArray(g.alive) ? la.filter((id) => g.scores && id in g.scores && !g.alive.includes(id)) : [], joueurs = lobby ? la : la.filter((id) => !g.scores || id in g.scores);
    return { lieu: lobby ? 'salon' : S.gameId, phase: lobby ? 'lobby' : g.phase, joueurs: lobby && S.spectator ? [] : joueurs, points: g.phase === 'end' ? { ...g.scores } : {}, fin: g.phase === 'end',
      actif: qui(g.speaker) || qui(g.holder) || qui(g.giver) || qui(c.actor) || qui(c.giver) || qui(c.player) || qui(c.singer) || qui(c.hummer) || qui(g.leader) || qui(g.hot) || qui(g.judge), hors: liste(enVie, g.out), faits: liste(g.submitted, g.done, g.voted, g.written, g.played, g.guessed, c.done) };
  }
  const voulue = (S) => !!S && !erreur && !(S.phase === 'playing' && EN_3D.has(S.gameId)) && (S.spectator || !S.tv);
  function fermer() { salle?.detruire(); salle = null; boite?.remove(); boite = null; corps.classList.remove('salle', 'salle-cote', 'salle-lobby', 'if-cine', ...(UI.state?.phase === 'playing' ? [] : ['if-plein'])); }
  function donner(S) {
    const e = resume(S); if (sorte.startsWith('plateau:')) e.jeu = PLATEAU.scene(S); else if (sorte !== 'salle') e.jeu = UI.scene(sorte, S);
    salle.maj(e); corps.classList.toggle('if-cine', !!salle.cine);    // révélation en plein écran : les cartes de texte s'effacent un instant
  }
  async function sync(S) {
    if (S?.phase === 'playing' && !grand(S) && !PROPRES[S.gameId]) corps.classList.remove('if-plein');
    if (!voulue(S)) { if (salle || boite) fermer(); return; }
    if (salle && sorte !== scene(S)) fermer();
    corps.classList.toggle('salle-lobby', S.phase === 'lobby');
    if (salle) { donner(S); return; } if (charge) return; charge = true;
    try {
      const quoi = scene(S), mod = await charge3D(quoi); if (!voulue(UI.state)) { charge = false; return; }
      if (scene(UI.state) !== quoi) { charge = false; return sync(UI.state); } sorte = quoi;
      boite = document.createElement('div'); boite.className = 'sl'; boite.setAttribute('aria-hidden', 'true'); boite.innerHTML = '<canvas></canvas><div class="sl-voile"></div><div class="sl-noms"></div>'; corps.prepend(boite); corps.classList.add('salle'); window.TV_FIT?.(true);
      const q = new URLSearchParams(location.search).get('qualite'); salle = mod.creerSalle({ boite, joueur, format, quality: q == null ? undefined : Number(q) }); donner(UI.state);
    } catch (e) { console.error(e); erreur = true; fermer(); UI.refresh(); window.TV_FIT?.(true); }
    charge = false;
  }
  addEventListener('resize', () => salle?.placer());
  return { sync, fermer, replacer: () => salle?.placer(), infos: () => salle?.infos(), get _s() { return salle; }, get echec() { return erreur; }, get active() { return !!boite; } };
})();
