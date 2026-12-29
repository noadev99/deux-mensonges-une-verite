// 🚂 L'Attaque du train : ce fichier relie le salon au jeu 3D (public/braquage/), chargé seulement quand on joue.
// Le serveur calcule tout. L'écran partagé affiche la scène et les téléphones sont des manettes ;
// sans écran partagé, chaque téléphone affiche la scène lui-même, avec la manette par-dessus (vue « ici »).
(() => {
  const { esc, P, av } = UI, { colorOf, startPad, stopPad, kbResume, kbName } = MANETTE;
  // les bruitages vivent dans /braquage/sons.js, partagé avec la version en un seul fichier
  const NOMS = ['tir', 'poing', 'touche', 'saut', 'pose', 'porte', 'levier', 'piece', 'coffre', 'forte', 'sac', 'explosion', 'alarme', 'sifflet', 'evasion', 'terre', 'releve', 'etape', 'tonnerre', 'siffler', 'victoire', 'defaite', 'bip', 'monte', 'demarrer', 'rouler', 'arreter'];
  let bruits = null; const SONS = Object.fromEntries(NOMS.map((n) => [n, (...a) => bruits?.[n]?.(...a)]));
  VOIX.brancher('braquage', SONS, { forte: 'forte', evasion: 'evasion', victoire: 'victoire', defaite: 'defaite' });

  const robotLook = (r) => PERSO.norm({ col: r.graine, eyes: Math.floor(r.graine / 7), mouth: Math.floor(r.graine / 11), acc: 0 }), jeuEtat = () => UI.state?.game;
  function qui(id) {
    const p = P(id); if (p) return { nom: p.name, couleur: colorOf(id), tete: av(p, 'sm') };
    const r = jeuEtat()?.robots?.find((x) => x.id === id); if (!r) return null; const l = robotLook(r); return { nom: r.nom, couleur: PERSO.color(l), robot: true, tete: `<span class="av sm" style="background:${PERSO.color(l)}">${PERSO.head(l)}</span>` };
  }
  const nom = (id) => esc(P(id)?.name || '?'), argent = (n) => `$${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`;

  // ═══ La scène 3D : sur l'écran partagé, ou sur le téléphone s'il n'y en a pas ═══
  let jeu = null, enCharge = false, erreur3d = false, delai = 0.08, mesureT = null, attente = [], moi = { a: 0, p: 0 };
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); }, enPartie = () => { const S = UI.state; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'braquage' && S.game?.phase === 'play'); };
  // valeur prudente (trois quarts des mesures) : en 4G le délai varie, et une commande en retard fait sauter le personnage
  const mesures = []; function mesurer() { const s = performance.now(); UI.emit('echo', () => { mesures.push((performance.now() - s) / 1000); if (mesures.length > 12) mesures.shift(); delai = [...mesures].sort((a, b) => a - b)[Math.floor(mesures.length * 0.75)]; }); }
  document.addEventListener('pointerdown', () => { if (UI.state?.gameId === 'braquage' && ici()) MANETTE.audio(); });
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `bq-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="bq-hud"></div><div class="bq-charge"><b>L\'Attaque du train</b><span>On chauffe la locomotive…</span></div>'; document.body.append(boite);
    try {
      const [{ creerBraquage3D }, { creerSons, ENREGISTRES }] = await Promise.all([import('/braquage/ecran.js'), import('/braquage/sons.js')]), q = new URLSearchParams(location.search).get('qualite'); if (!bruits) { bruits = creerSons(MANETTE); MANETTE.charger(ENREGISTRES); }
      jeu = await creerBraquage3D({ scene: boite, sons: SONS, actif: enPartie, moi: tel ? UI.state.you : null, manette: MANETTE.etatPad, echo: () => delai, quality: q == null ? (tel ? 1 : undefined) : Number(q), joueur: qui, esc }); window.__braquage = jeu;
      if (enPartie()) { jeu.maj(UI.state.game); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.bq-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.bq-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast('La 3D ne démarre pas sur cet appareil : branche un autre écran 📺'); }
    enCharge = false; vueIci();
  }
  UI.on('braquage', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { attente.push(m); if (attente.length > 80) attente.shift(); } });
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('bqici', v);
    if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); }
    if (v && !mesureT) { mesurer(); mesureT = setInterval(mesurer, 1000); } if (!v && mesureT) { clearInterval(mesureT); mesureT = null; }
  }

  // ═══ La manette : le gros bouton dit toujours ce qu'il va faire ═══
  const ACTES = ['Agir', 'Ouvrir', 'Forcer à deux', 'Tenir le levier', 'Ramasser', 'Charger le butin', 'Grimper', 'Descendre', 'Ouvrir la porte', 'Relever', 'Conduire', 'Retenir le wagon', 'Lâcher les commandes', 'Siffler les chevaux'], TIENT = new Set([1, 2, 3, 9, 11, 13]);
  const POSES = { 5: '🩸 À terre : un complice peut te relever', 7: '🐎 En selle ! Attends les autres', 8: '⏳ Tu reviens dans un instant…', 10: '⏳ Tu remontes à bord…', 9: '🚂 Joystick : accélérer ou freiner' };
  function bouton() {
    const b = document.querySelector('.bq-pad .bq-act'); if (!b) return; b.classList.toggle('prete', moi.a > 0); const t = ACTES[moi.a] || 'Agir', s = moi.a ? (TIENT.has(moi.a) ? 'reste appuyé' : 'appuie') : 'près d\'un objet'; if (b.dataset.v !== t + s) { b.dataset.v = t + s; b.querySelector('b').textContent = t; b.querySelector('small').textContent = s; }
    document.querySelector('.bq-pad')?.classList.toggle('hors', [5, 7, 8, 10].includes(moi.p)); const e = document.querySelector('.bq-pad .pad-status'); if (e) e.textContent = statusLabel(jeuEtat());
  }
  const statusLabel = (g) => (g?.me === 'wait' ? '⏳ Tu joueras le prochain braquage' : g?.fini ? (g.result?.ok ? '🏆 Braquage réussi !' : '💀 Braquage manqué') : POSES[moi.p] || (moi.s ? '💰 Porte le sac au chariot, ou au wagon blindé' : g?.practice ? '🎯 Entraînement' : `${'♥'.repeat(moi.v || 0)} En action`));
  UI.on('braquage-moi', (m) => { moi = m; bouton(); });

  const KB_HELP = '<b>Flèches</b> ou <b>ZQSD</b> : courir · <b>Espace</b> : sauter · <b>Maj</b> ou <b>E</b> : se baisser · <b>F</b> : agir · <b>R</b> : tirer', keyboard = MANETTE.keyboard(KB_HELP);
  const RULES = `<div class="rg-rules">
      <div><span class="rg-ico">🧰</span><b>Pillez</b><small>coffres, valises et chambre forte</small></div>
      <div><span class="rg-ico">🤝</span><b>À deux</b><small>gros coffres et leviers se font à deux</small></div>
      <div><span class="rg-ico">🚇</span><b>Baissez-vous</b><small>tunnels et potences sur les toits</small></div>
      <div><span class="rg-ico">🐎</span><b>Filez !</b><small>sautez sur les chevaux avant la gare</small></div></div>`;
  const bilan = (r) => { const l = (i, n, v) => `<div><span class="rg-ico">${i}</span><b>${v}</b><small>${n}</small></div>`; return `<h1>${r.ok ? 'Braquage réussi ! 🏆' : 'Braquage manqué 💀'}</h1><div class="card center"><div class="muted">Butin de la bande</div><div class="bq-somme">${argent(r.butin)}</div><p style="margin:4px 0"><b>${esc(r.rang)}</b>${r.ok ? ` · prime de ${argent(r.prime)} pour toute la bande` : ` · ${esc(r.raison || '')}`}</p><div class="rg-rules">${l('🧰', 'coffres ouverts', r.coffres)}${l('⭐', 'gardes neutralisés', r.gardes)}${l('🐎', 'évadés', `${r.evades} / ${r.nb}`)}${l('⏱️', 'durée', `${Math.floor(r.temps / 60)} min ${String(r.temps % 60).padStart(2, '0')}`)}</div></div>`; };

  const screens = {
    intro(S, g) {
      if (S.spectator) return `<div class="rg-title"><span class="rg-art">${ICONS.game('braquage')}</span><div><h1>L'Attaque du train</h1><p class="white">Une seule bande, un seul butin : gagnez ensemble !</p></div></div>${RULES}
          <div class="card"><div class="players figs">${g.participants.filter(P).map((id) => `<div class="pfig" style="--c:${colorOf(id)}">${av(P(id), 'xl')}<span class="pn">${nom(id)}</span></div>`).join('')}</div></div><p class="center white tv-big">${nom(S.hostId)} lance la partie depuis son téléphone 📱</p>`;
      return `<div class="phase"><div class="step">Coopératif · ${g.minutes} minutes</div><div class="t">L'Attaque du train 🚂</div></div>
        <div class="card center keep"><p style="margin-top:0">${S.tv ? '<b>📱 Ton téléphone devient une manette.</b><br>Regarde la télé !' : '<b>📱 Tout se joue sur ton téléphone.</b><br>Tourne-le sur le côté, c\'est plus confortable.'}</p>${RULES}</div>
        <p class="center muted">On commence par un <b>entraînement</b> pour essayer les commandes.</p>${UI.hostButton('Entraînement 🎯')}`;
    },
    play(S, g) {
      if (S.spectator) return `<div class="rd-tv">${g.practice ? MANETTE.practiceBanner('Courez, sautez, ouvrez les caisses. Le bouton Action change selon ce qui est devant vous. Puis appuyez sur « Je suis prêt ».') : ''}${kbName() && !g.fini ? `<div class="rg-kbhelp">⌨️ ${esc(kbName())} : ${KB_HELP}</div>` : ''}</div>`;
      const me = P(S.you); return `<div class="pad bq-pad ${g.me} ${g.fini ? 'fini' : ''}" style="--pc:${colorOf(S.you)}">
          <div class="pad-top">${av(me, 'sm')}<b>${esc(me?.name || '')}</b><span class="pad-status" data-live="status"></span>${MANETTE.readyBtn(S, g)}<button class="pad-fs" data-fs aria-label="Plein écran">⛶</button></div>
          <div class="pad-left"><div class="pad-base"><div class="pad-knob"></div></div><span class="pad-hint">Glisse ton pouce ici</span></div>
          <div class="pad-right bq-btns"><button class="pad-btn bq-tir" data-btn="d">💥<small>Tirer</small></button><button class="pad-btn bq-act" data-btn="c"><b>Agir</b><small>près d'un objet</small></button><button class="pad-btn bq-bas" data-btn="b">⬇<small>Se baisser</small></button><button class="pad-btn bq-saut" data-btn="a">⬆<small>Sauter</small></button></div>
        </div>${UI.isHost() ? `<div class="pad-host"><a class="link" data-host-action="next">${g.practice ? 'Passer l\'entraînement' : g.fini ? 'Voir les trophées 🏆' : 'Arrêter la partie'}</a></div>` : ''}`;
    },
    end: (S, g) => `${bilan(g.result)}${g.awards?.length ? `<div class="card"><h2>Trophées de la bande</h2>${g.awards.map((w) => `<div class="award"><span class="e">${w.emoji}</span><div><b>${esc(w.title)}</b> : ${w.winners.map(UI.name).join(' & ')}<div class="muted" style="font-size:.9rem">${esc(w.desc)} (${w.value})</div></div></div>`).join('')}</div>` : ''}${UI.endFooter()}`,
  };
  UI.registerGame('braquage', {
    keyboard,
    rules: () => `<ol class="rules">
        <li>Vous formez <b>une seule bande</b>. Avancez de wagon en wagon, par les toits ou par l'intérieur, et ramassez le plus d'or possible.</li>
        <li>Le bouton <b>Action</b> dit ce qu'il fait : ouvrir, grimper, relever… Pour un coffre, <b>reste appuyé</b>.</li>
        <li>« <b>À deux</b> » : les gros coffres et les portes à deux leviers demandent deux complices en même temps.</li>
        <li>Sur les toits, <b>baisse-toi</b> dans les tunnels. À terre ? Un complice peut te <b>relever</b>.</li>
        <li>Dans la locomotive, on <b>conduit</b>, on freine sur les ponts et on <b>siffle les chevaux</b>. Entre deux wagons, saute sur l'un d'eux avant la fin du trajet.</li></ol>
      <div class="muted" style="font-size:.92rem">Tout le monde gagne ou perd ensemble · toute la bande évadée : prime de +20 %</div>`,
    key: (S, g) => [g.phase, g.practice, g.phase === 'play' ? g.startedAt : '', g.fini, S.spectator ? '' : g.me, S.spectator ? '' : MANETTE.isReady(g, S.you)].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g), tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    onState: (S, g) => { if (g.phase !== 'play') stopPad(); vueIci(); if (g.phase === 'intro' && (S.spectator || ici())) { import('/braquage/ecran.js').catch(() => {}); } },
    live: { status: (S, g) => statusLabel(g), ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => { if (S.spectator) kbResume(); if (g.phase === 'play' && !S.spectator) { if (!g.fini && g.me === 'alive') startPad(root, { vite: true }); else { stopPad(); document.body.classList.add('padmode'); } bouton(); } },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'braquage') vueIci(); });
})();
