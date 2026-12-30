// 🔮 Le Duel des sorciers — ce fichier relie le salon au tournoi 3D (public/sorciers/), chargé seulement quand on joue.
//   écran partagé → /sorciers/ecran.js (académie, sorciers, sorts, caméra) · téléphone → /sorciers/manette/panneau.js (la baguette)
// Sans écran partagé, chaque téléphone affiche lui-même la scène au-dessus de sa manette (vue « ici »).
(() => {
  const { esc, P, av } = UI, { colorOf } = MANETTE, vib = (p) => navigator.vibrate?.(p), lireS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let jeu = null, enCharge = false, erreur3d = false, sans3d = lireS('sorciers-sans-3d') === '1', B = null, chargeB = null, attente = [], sons = null, X = null;
  // règles + interface : petits fichiers partagés par la télé et le téléphone
  const regles = () => (chargeB = chargeB || Promise.all([import('/sorciers/regles.js'), import('/sorciers/interface.js'), import('/sorciers/sons.js')]).then(([, i, s]) => { B = globalThis.SORCIERS; X = i; sons = s.creerSons({ audio: () => MANETTE.audio(), sortie: () => MANETTE.sortie(), vib: () => {} }); return B; }).catch((e) => { chargeB = null; throw e; }));

  // ═══ Écran en 3D ═══
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !sans3d && !erreur3d); };
  const enPartie = () => { const S = UI.state, p = S?.game?.phase; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'sorciers' && S.game && p !== 'end' && (p !== 'intro' || S.spectator)); };
  const perso = (g, id) => { if (id === 'maitre') return { nom: 'Le Maître', titre: 'des Arcanes', couleur: '#4a3a7a', graine: 3 }; const r = g?.cb?.[id]; if (r?.ia) return { ...r, avatar: '' }; const p = P(id); return p ? { nom: p.name, titre: '', couleur: colorOf(id), graine: Math.max(0, (g?.participants || []).indexOf(id)), avatar: av(p) } : null; }, nomDe = (g, id) => esc(perso(g, id)?.nom || '?');
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `so-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="so-hud"></div><div class="so-charge"><i>✦</i><b>Le Duel des sorciers</b><span>On allume les bougies…</span></div>'; document.body.append(boite);
    try {
      const [{ creerEcran }] = await Promise.all([import('/sorciers/ecran.js'), regles()]), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerEcran({ scene: boite, regles: B, sons, actif: enPartie, moi: tel ? UI.state.you : null, quality: q == null ? (tel ? 1 : undefined) : Number(q), panneau: affiche, accueil, esc, joueur: (id) => perso(UI.state?.game, id) });
      window.__sorciers = jeu; if (enPartie()) { jeu.maj(vue(UI.state.game)); attente.splice(0).forEach((m) => jeu.recevoir(m)); } else jeu.detruire(); boite.querySelector('.so-charge')?.classList.add('fini'); setTimeout(() => boite.querySelector('.so-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; vueIci(); }
    enCharge = false;
  }
  UI.on('sorts', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { attente.push(m); if (attente.length > 60) attente.shift(); } });
  UI.on('baguette', (m) => { if (jeu && !jeu.mort) jeu.baguette(m); });
  // pendant l'entraînement sans télé, la scène du téléphone montre sa propre leçon
  const vue = (g) => (g.phase === 'practice' && ici() ? { ...g, lecon: true, c: { a: UI.state.you, b: 'maitre', k: 'lecon', but: 0, pts: {}, prets: [], titre: 'Entraînement' } } : g);
  const $app = document.getElementById('app'); let mesure = null;
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('sorcierici', v); if (v && !mesure && window.ResizeObserver) { mesure = new ResizeObserver(() => document.body.style.setProperty('--so-bas', `${$app.offsetHeight}px`)); mesure.observe($app); } if (!v && mesure) { mesure.disconnect(); mesure = null; document.body.style.removeProperty('--so-bas'); }
    if (v) { if (jeu && !jeu.mort) jeu.maj(vue(UI.state.game)); else ecran(); }
  }
  const TAILLES = { auto: 'Juste nous', 4: '4', 8: '8', 16: '16' }, NIVEAUX = { apprenti: 'Apprenti', mage: 'Mage', archimage: 'Archimage' };
  const GESTES = [['Boule de feu', 'vers le haut ↑', 'fait fondre la glace'], ['Éclair', 'vers le bas ↓', 'brise un bouclier levé trop tôt'], ['Glace', 'vers la gauche ←', 'éteint le feu'], ['Télékinésie', 'vers la droite →', 'interrompt un sort, défait la tornade'], ['Bouclier', 'un cercle ◯', 'au dernier moment, renvoie le sort'], ['Tornade', 'tour de poignet ↻', 'avale feu et glace']];
  const accueil = (g) => `<div class="so-accueil"><h1>Le Duel des sorciers<small>Tournoi des Arcanes · ${g.places} sorciers</small></h1><div class="so-gestes">${B.LISTE.map((s, i) => `<span style="--s:${B.SORTS[s].couleur}"><i>${X.ICONES[s]}</i><b>${GESTES[i][0]}</b>${GESTES[i][1]}</span>`).join('')}</div><p class="petit">Change de geste avant que le sort ne parte pour feinter. Garde CHARGER appuyé pour un sort plus puissant.</p><p class="petit">${UI.name(UI.state.hostId)} lance le tournoi ou l'entraînement sur son téléphone.</p></div>`;
  function affiche(g) { const c = g.c, w = c.vainqueur, l = w === c.a ? c.b : c.a, suite = g.arbre.flat().some((k) => !k.w && k !== g.arbre[g.r]?.[g.m]); return `<div class="so-affiche"><small>${c.finale ? 'Archimage du tournoi' : `Vainqueur · ${esc(g.tour || '')}`}</small><h2>${nomDe(g, w)}</h2><p>${c.raison === 'forfait' ? 'Victoire par forfait' : `${c.pts[w]} – ${c.pts[l]} contre ${nomDe(g, l)}`}</p></div><p class="so-suite">${suite ? 'Prochain duel dans un instant' : 'Le tournoi est terminé'}</p>`; }

  // ═══ Heure du serveur, d'après l'aller-retour le plus rapide ═══
  let horloge = null, secours = 0, cur = null, phase = '', joue = false, moi = null, envoyePret = null, pan = null, chargeP = null, L = null, tL = 0; const mesures = [];
  function mesurer() { const a = performance.now(); UI.emit('echo', (s) => { const b = performance.now(); if (!Number.isFinite(s)) return; mesures.push({ rtt: b - a, ecart: s - (a + b) / 2 }); if (mesures.length > 12) mesures.shift(); horloge = mesures.reduce((m, x) => (x.rtt < m.rtt ? x : m)); }); }
  setInterval(() => { if (cur && phase !== 'end' && !UI.state?.spectator) mesurer(); }, 1500); const decalage = () => (horloge ? horloge.ecart : secours);

  // ═══ Téléphone : la baguette ═══
  const essai = () => phase === 'practice' && !!L, son = (s) => { if (sons && UI.state?.tv) sons.preparer(s, 0); };
  function panneau() {
    return (chargeP = chargeP || Promise.all([import('/sorciers/manette/panneau.js'), regles()]).then(([m]) => {
      if (!document.getElementById('so-style-tel')) { const s = document.createElement('style'); s.id = 'so-style-tel'; s.textContent = m.STYLE_TEL; document.head.append(s); }
      pan = m.creerPanneau({ regles: B, agir: {
        sort: (c) => { if (essai()) { L.duel.geste(UI.state.you, c.s, { force: c.f }); UI.emit('baguette', { x: 0, y: 0, a: 0, g: c.s }); son(c.s); } else if (joue && phase === 'combat') { UI.send('sort', { s: c.s, f: Math.round(c.f * 100) / 100, at: Math.round(c.t + decalage()) }); son(c.s); } },
        tenir: (v) => { if (essai()) L.duel.tenir(UI.state.you, v); else if (joue && phase === 'combat') UI.send('tenir', v); }, esquiver: (s) => { if (essai()) L.duel.esquiver(UI.state.you, s); else if (joue && phase === 'combat') UI.send('esquive', s); }, pousser: (k) => { if (essai()) L.duel.pousser(UI.state.you, k); else if (joue) UI.send('pousser', Math.round(k * 100) / 100); },
        baguette: (d) => { if (!joue && phase !== 'practice') return; UI.emit('baguette', d); if (jeu && !jeu.mort && ici()) jeu.baguette({ p: UI.state.you, ...d }); }, calibre: () => direPret(), toucher: () => MANETTE.audio(), dire: (t) => UI.toast(t),
      } }); pan.etatLecon = m.etatLecon; return pan;
    }).catch((e) => { chargeP = null; console.error(e); UI.toast('Connexion lente : recharge la page'); }));
  }
  const direPret = () => { if (phase !== 'entree' || !joue || !pan) return; const ok = !!pan.man.calibre && !(pan.man.capteurs.aDemander() && !pan.man.doigt); if (ok !== envoyePret) { envoyePret = ok; UI.send('pret', ok); } };
  function etat() {
    const g = cur, c = g?.c, toi = UI.state?.you; if (!g) return { e: 'attend', gros: '', petit: '' }; if (essai()) return pan.etatLecon(L, B.SORTS); const bar = moi ? { vie: moi.v, energie: moi.e, sort: moi.b ? 'bouclier' : moi.s } : {};
    if (g.absent) return { e: 'attend', gros: g.absent === toi ? 'Te revoilà' : 'On attend ton adversaire', petit: 'Sa connexion a été coupée' };
    if (phase === 'entree') return { e: 'pret', gros: 'Baguette prête', petit: c.prets.length < 2 ? 'On attend ton adversaire' : 'Le duel commence bientôt' };
    if (phase === 'combat') { if (moi?.l) return { ...bar, e: 'lutte', lutte: true, gros: 'AGITE TA BAGUETTE !', petit: 'Plus vite que ton adversaire' }; if (moi?.x) return { ...bar, e: 'touche', gros: 'Étourdi…', petit: '' }; if (moi?.h === 'compte') return { ...bar, e: 'combat', gros: 'Prépare-toi', petit: 'Le duel commence' }; if (moi?.h === 'manche') return { ...bar, e: 'attend', gros: `${c.pts[toi]} – ${c.pts[toi === c.a ? c.b : c.a]}`, petit: 'Prochaine manche dans un instant' }; return { ...bar, e: 'combat', gros: moi?.s ? B.SORTS[moi.s].nom : moi?.b ? 'Bouclier levé' : 'Lance un sort !', petit: moi?.s ? 'Change de geste pour feinter' : (moi?.e ?? 100) < 20 ? 'Énergie basse : attends un peu' : 'Observe l\'autre, puis contre' }; }
    return { e: 'attend', gros: '', petit: '' };
  }
  UI.on('sorcier-moi', (m) => { moi = m; pan?.peindre(etat()); }); setInterval(() => { if (pan && (joue || phase === 'practice')) pan.peindre(etat()); }, 160);
  // la leçon tourne sur le téléphone : aucun retard, chacun avance à son rythme
  let nLecon = 0; setInterval(() => {
    if (!essai() || document.hidden) { tL = performance.now(); return; } const t = performance.now(); let r = Math.min(0.2, (t - tL) / 1000); if (r < B.DT) return; tL = t; const evts = []; while (r >= B.DT * 0.99) { evts.push(...L.avancer()); r -= B.DT; } tL -= r * 1000;
    for (const x of evts) { if (x.e === 'touche' && x.sur === 0) vib(160); else if (['parfait', 'neutralise', 'lutte', 'bloque'].includes(x.e)) vib([30, 30, 60]); if (!ici() && sons && UI.state.tv) { if (x.e === 'lance' && x.de === 1) sons.lancer(x.s, 0); if (x.e === 'parfait') sons.parfait(0); if (x.e === 'neutralise') sons.neutralise(x.s); } } if (jeu && !jeu.mort && ici()) jeu.recevoir({ k: 'lecon', i: L.duel.image(), e: evts });
    const n = L.i + (L.suite > 0 ? 0.5 : 0); if (n !== nLecon) { nLecon = n; const b = document.querySelector('[data-so-etape]'); if (b) b.textContent = `Exercice ${L.i + 1} sur ${L.nb}`; }
  }, 25);

  // ═══ Écrans du téléphone ═══
  const zone = (S) => (pan ? pan.html(S.tv || erreur3d ? '' : `<button class="so-lien" data-so-3d>${sans3d ? 'Voir en 3D' : 'Sans 3D'}</button>`) : '<div class="so-attente card center"><p>Ta baguette arrive…</p></div>');
  const passer = (t) => (UI.isHost() ? `<p class="center"><a class="link" data-host-action="next">${t}</a></p>` : ''), moiEn = (g) => g.c && (g.c.a === UI.state.you || g.c.b === UI.state.you), elimine = (g, id) => g.arbre?.flat().some((k) => k.w && k.w !== id && (k.a === id || k.b === id));
  const versus = (g) => { const c = g.c, F = (id) => { const j = perso(g, id); return `<div>${j?.avatar || `<i class="so-rond" style="--c:${j?.couleur}">${X?.SCEAU || ''}</i>`}<b>${esc(j?.nom || '?')}</b><span>${'◆'.repeat(c.pts[id] || 0)}${'◇'.repeat(Math.max(0, c.but - (c.pts[id] || 0)))}</span></div>`; }; return `<div class="so-vs">${F(c.a)}<em>contre</em>${F(c.b)}</div>`; };
  const TITRES = { 1: 'Finale', 2: 'Demi-finales', 4: 'Quarts de finale', 8: 'Huitièmes de finale' }, arbre = (g) => `<div class="card so-liste">${g.arbre.map((l, r) => `<h2>${TITRES[l.length] || ''}</h2>${l.map((k, m) => (k.a || k.b ? `<div class="${r === g.r && m === g.m ? 'encours' : ''}"><span class="${k.w && k.w === k.a ? 'gagne' : ''}">${k.a ? nomDe(g, k.a) : '…'}</span><em>${k.pts ? `${k.pts[k.a] ?? ''} – ${k.pts[k.b] ?? ''}` : k.w && !k.b ? 'exempt' : 'contre'}</em><span class="${k.w && k.w === k.b ? 'gagne' : ''}">${k.b ? nomDe(g, k.b) : k.w ? '' : '…'}</span></div>` : '')).join('')}`).join('')}</div>`, tete = (g, t) => UI.header(g.r + 1, g.arbre.length, g.tour || 'Tournoi', t);
  const choix = (nom, l, v) => `<div class="so-choix">${Object.entries(l).map(([k, t]) => `<button class="${v === k ? '' : 'ghost'}" data-so-${nom}="${k}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>`;
  const GAME = {
    rules: () => `<ol class="rules"><li>Tiens ton téléphone <b>comme une baguette</b>, pointé vers l'écran. Chaque geste lance un sort :<ul class="so-regles">${GESTES.map(([n, g, u]) => `<li><b>${n}</b> : ${g}, ${u}</li>`).join('')}</ul></li>
        <li><b>Contre</b> : réponds au sort adverse avec le bon sort. Au moment exact, c'est l'<b>affrontement</b> : agite ta baguette !</li><li><b>Feinte</b> : commence un sort, puis change de geste avant qu'il ne parte.</li><li><b>Charge</b> : garde CHARGER appuyé, fais ton geste, relâche. Plus c'est long, plus c'est fort, mais tu peux être interrompu.</li>
        <li><b>2 manches</b> pour gagner un duel, 3 en finale. Le perdant est éliminé.</li><li>Tiens bien ton téléphone, et garde de la place autour de toi.</li></ol><div class="muted" style="font-size:.92rem">Duel gagné : <b>+100</b> · manche : <b>+25</b> · affrontement : <b>+15</b> · contre ou bouclier parfait : <b>+10</b> · champion : <b>+150</b> · pas de capteur ? tu joues au doigt</div>`,
    tv: (S, g) => (g.phase === 'end' ? null : g.phase === 'intro' ? '<div class="card center"><h2>Le Duel des sorciers</h2></div>' : g.phase === 'practice' ? `<div class="dr-tv">${MANETTE.practiceBanner('Suivez la leçon de magie sur vos téléphones.')}</div>` : `${tete(g, '')}${versus(g)}${g.phase === 'tableau' || g.phase === 'final' ? arbre(g) : ''}`),
    // le duelliste garde le même écran du début à la fin : rien ne se redessine sous ses doigts
    key: (S, g) => [g.phase === 'intro' ? `intro${g.taille}${g.places}${g.niveau}` : g.phase === 'practice' ? `essai${MANETTE.isReady(g, S.you)}${!!pan}` : ['entree', 'combat'].includes(g.phase) ? (g.c.me === 'duel' ? `duel${!!pan}` : `voir${g.phase}`) : g.phase, g.round].join('|'),
    screen: (S, g) => {
      if (g.phase === 'intro') return `${UI.header(1, 1, 'Le Duel des sorciers', 'Ton téléphone est une baguette magique 🔮')}${UI.isHost() ? `<div class="card keep"><h2>Nombre de participants</h2>${choix('taille', TAILLES, g.taille)}<p class="muted" style="margin:8px 0 0">${g.taille === 'auto' ? (g.participants.length === 1 ? 'Seul, tu affrontes trois sorciers de l\'ordinateur.' : 'Le tableau s\'adapte au nombre de joueurs.') : 'Les places libres sont prises par des sorciers de l\'ordinateur.'}</p>${g.taille !== 'auto' || g.participants.length === 1 ? `<h2 style="margin-top:12px">Niveau de l'ordinateur</h2>${choix('niveau', NIVEAUX, g.niveau)}` : ''}</div>
        <div class="so-lancer"><button class="alt" data-so-tournoi>Lancer le tournoi</button><button class="ghost" data-host-action="next">Mode entraînement</button></div>` : `<p class="center muted">${UI.name(S.hostId)} lance le tournoi ou l'entraînement.</p>`}<div class="card keep"><h2>Les six gestes</h2>${GAME.rules()}</div>`;
      if (g.phase === 'practice') return `${UI.header(1, 1, 'Entraînement · rien ne compte', 'Leçon de magie')}${zone(S)}<div class="so-lecon"><b data-so-etape>Exercice ${(L?.i || 0) + 1} sur ${L?.nb || 13}</b><button class="so-lien ghost" data-so-suivant>Passer cet exercice</button></div><div class="card keep center so-essai">${MANETTE.readyBtn(S, g)}</div><div class="card"><div class="pr-chips" data-live="ready"></div></div>${passer('Lancer le tournoi sans attendre')}`;
      if (g.phase === 'tableau') return `${tete(g, moiEn(g) ? 'C\'est à toi ! Prépare ta baguette' : 'Prochain duel')}${versus(g)}${arbre(g)}${passer('Faire entrer les sorciers')}`;
      if (g.phase === 'final') { const c = g.c, w = c.vainqueur; return `${tete(g, moiEn(g) ? (w === S.you ? 'Victoire !' : 'Tu es éliminé') : `${nomDe(g, w)} l'emporte`)}<div class="so-apres">${versus(g)}${Object.keys(c.gains || {}).length ? `<div class="card gains-card">${UI.gainsBlock(c.gains)}</div>` : ''}${UI.hostButton('Continuer')}</div>`; }
      if (g.phase === 'end') { const j = perso(g, g.champion); return `${j ? `<div class="card center reveal"><small>Archimage du tournoi</small><h2>${esc(j.nom)}</h2></div>` : ''}${UI.endScreen(g)}`; }
      return g.c.me === 'duel' ? `${tete(g, 'À toi de combattre')}<div data-live="versus"></div>${zone(S)}` : `${tete(g, elimine(g, S.you) ? 'Le tournoi continue' : 'Observe tes futurs adversaires')}<div data-live="versus"></div><div class="card keep center"><p>Regarde bien : qui feinte ? Quel sort revient souvent ?</p></div>${g.phase === 'entree' ? passer('Commencer sans attendre') : ''}`;
    },
    onState: (S, g) => {
      secours = secours && Math.abs(g.t - performance.now() - secours) > 3000 ? g.t - performance.now() : Math.max(secours, g.t - performance.now()); const neuf = g.phase !== phase; cur = g; phase = g.phase; if (g.phase === 'intro') regles().catch(() => {});
      if (S.spectator) { if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(g); else ecran(); } return; }
      if (!horloge) mesurer(); joue = g.c?.me === 'duel' && ['entree', 'combat'].includes(g.phase); if (neuf && g.phase === 'entree') { envoyePret = null; moi = null; }
      const redessine = () => { if (cur) UI.refresh(); }; if (joue || g.phase === 'practice' || (g.phase === 'tableau' && moiEn(g)) || g.phase === 'intro') { const la = !!pan; panneau().then((p) => { if (p && !la) redessine(); }); }
      if (g.phase === 'practice' && !L && B) { L = B.creerLecon(S.you); tL = performance.now(); } else if (g.phase === 'practice' && !L) regles().then(() => { if (phase === 'practice' && !L) { L = B.creerLecon(S.you); tL = performance.now(); } }); if (g.phase !== 'practice') L = null;
      document.body.classList.toggle('sorciermode', joue || g.phase === 'practice'); if (!joue && g.phase !== 'practice') pan?.lacher(); if (g.phase === 'final' && neuf && moiEn(g)) vib(g.c.vainqueur === S.you ? [60, 50, 60, 50, 140] : 420);
      direPret(); pan?.peindre(etat()); vueIci(); if (g.phase === 'intro' && ici()) import('/sorciers/ecran.js').catch(() => {});
    },
    live: { ready: (S, g) => MANETTE.readyChips(g), versus: (S, g) => (g.c ? versus(g) : '') },
    bind: (S, g, root) => {
      for (const n of ['taille', 'niveau']) root.querySelectorAll(`[data-so-${n}]`).forEach((b) => b.addEventListener('click', () => UI.send(n, b.getAttribute(`data-so-${n}`)))); root.querySelector('[data-so-tournoi]')?.addEventListener('click', () => { MANETTE.audio(); UI.send('tournoi'); }); root.querySelector('[data-so-suivant]')?.addEventListener('click', () => { if (!L) return; if (L.i >= L.nb - 1) { L = B.creerLecon(S.you); } else L.passer(); });
      root.querySelector('[data-so-3d]')?.addEventListener('click', (e) => { sans3d = !sans3d; try { localStorage.setItem('sorciers-sans-3d', sans3d ? '1' : '0'); } catch (x) { /* stockage bloqué */ } e.currentTarget.textContent = sans3d ? 'Voir en 3D' : 'Sans 3D'; vueIci(); }); if (!S.spectator && pan) { pan.lier(root); pan.peindre(etat()); direPret(); }
    },
  };
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'sorciers') { document.body.classList.remove('sorciermode'); joue = false; cur = null; phase = ''; L = null; vueIci(); } });
  UI.registerGame('sorciers', GAME);
})();
