// 🪵 Gare aux rondins (l'ancien « Ring savonneux ») : ce fichier relie le salon au jeu 3D (public/rondins/), chargé seulement quand on joue.
// Le serveur calcule tout. L'écran partagé affiche la scène et les téléphones sont des manettes ;
// sans écran partagé, chaque téléphone affiche la scène lui-même, avec la manette par-dessus (vue « ici »).
(() => {
  const { esc, P, av } = UI;
  const { tone, noise, colorOf, startPad, stopPad, kbResume, kbName } = MANETTE;
  // sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés
  const { joue } = MANETTE, ENREGISTRES = ['bip', 'sifflet', 'saut', 'pose', 'tronc', 'troncs', 'bonk', 'poing', 'tombe', 'glisse', 'gagne', 'fanfare', 'hourra'];
  const SONS = {
    bip: () => joue('bip', 0.5) || tone(660, 0.16, 'square', 0.1), go: () => { if (joue('sifflet', 0.5)) return; tone(880, 0.12, 'square', 0.1); tone(1320, 0.35, 'square', 0.1, 0, 0.12); },
    manche: () => joue('gagne', 0.4) || [392, 494, 587, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, 0, i * 0.1)),
    saut: (v = 1) => joue('saut', 0.45 * v, 0.94 + Math.random() * 0.12) || tone(330, 0.16, 'sine', 0.16 * v, 420), reception: (v = 1) => { if (joue('pose', 0.4 * v)) return; noise(0.07, 0.2 * v, 420); tone(120, 0.07, 'sine', 0.16 * v, -40); },
    pose: (type) => { if (joue('tronc', 0.55, type === 'rapide' ? 1.15 : 0.9)) { joue('troncs', 0.4, type === 'rapide' ? 1.2 : 1); return; } noise(0.35, type === 'rapide' ? 0.4 : 0.32, 420, -240); tone(type === 'rapide' ? 95 : 70, 0.25, 'sine', 0.32, -25); if (type === 'rapide') tone(420, 0.4, 'sawtooth', 0.05, 300); }, vole: () => { for (let i = 0; i < 6; i++) tone(150 + (i % 2) * 40, 0.07, 'sawtooth', 0.035, 0, i * 0.07); },
    choc: () => { if (joue('bonk', 0.75)) { joue('poing', 0.5); return; } noise(0.16, 0.55, 1300, -900); tone(190, 0.2, 'square', 0.13, -120); tone(1200, 0.12, 'triangle', 0.09, -500, 0.03); }, oups: () => joue('glisse', 0.35, 1.15) || tone(520, 0.35, 'triangle', 0.12, -320), chute: () => joue('tombe', 0.35) || tone(980, 1.0, 'sine', 0.085, -820),
    alerte: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 520 : 700, 0.2, 'square', 0.08, 0, i * 0.24); }, ecroule: () => { noise(1.1, 0.5, 520, -400); tone(60, 0.8, 'sine', 0.35, -20); },
    victoire: () => { joue('hourra', 0.45, 1, 0.4); if (!joue('fanfare', 0.5)) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.16, 'square', 0.08, 0, i * 0.13)); },
  };
  VOIX.brancher('ring', SONS, { go: 'go', alerte: 'alerte', chute: 'chute' });

  // ═══ Personnages : la bouille du joueur, avec quatre expressions ═══
  const INK = '#1a0f2e', svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="3 6 34 30" preserveAspectRatio="none" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${c}</svg>`;
  const YEUX = { peur: '<circle cx="14" cy="16" r="5" fill="#fff"/><circle cx="26" cy="16" r="5" fill="#fff"/><circle cx="14" cy="16" r="1.5" fill="#1a0f2e"/><circle cx="26" cy="16" r="1.5" fill="#1a0f2e"/><path d="M9 9.5l5-1.5M31 9.5l-5-1.5"/>', ko: '<path d="M10.5 13l6 6M16.5 13l-6 6M23.5 13l6 6M29.5 13l-6 6" stroke-width="2.6"/>', joie: '<path d="M10 18q4-5.5 8 0M22 18q4-5.5 8 0" stroke-width="2.6"/>' };
  const BOUCHES = { peur: '<ellipse cx="20" cy="27.5" rx="3.6" ry="4" fill="#1a0f2e"/>', ko: '<path d="M14 28q2-3 4 0t4 0 4 0"/>', joie: '<path d="M12.5 23.5q7.5 11 15 0z" fill="#1a0f2e"/><path d="M17 29q3-2 6 0" stroke="#ff6fa3" stroke-width="2.6"/>' };
  function visages(l) { const { EYES, MOUTHS, EXTRAS } = ICONS.parts, x = [1, 4, 6].includes(l.acc) ? EXTRAS[l.acc] : '', r = { normal: svg(x + EYES[l.eyes] + MOUTHS[l.mouth]) }; for (const k of ['peur', 'ko', 'joie']) r[k] = svg(x + YEUX[k] + BOUCHES[k]); return r; }
  const robotLook = (r) => PERSO.norm({ col: r.graine, eyes: Math.floor(r.graine / 7), mouth: Math.floor(r.graine / 11), acc: 0 });
  const jeuEtat = () => UI.state?.game;
  function qui(id) {
    const p = P(id); if (p) { const l = PERSO.norm(p.look || { col: 5 }); return { nom: p.name, couleur: colorOf(id), accessoire: l.acc, visages: visages(l), tete: av(p, 'sm') }; }
    const r = jeuEtat()?.robots?.find((x) => x.id === id); if (!r) return null; const l = robotLook(r); return { nom: r.nom, couleur: PERSO.color(l), accessoire: 0, visages: visages(l), robot: true, tete: `<span class="av sm" style="background:${PERSO.color(l)}">${PERSO.head(l)}</span>` };
  }
  const nom = (id) => esc(P(id)?.name || jeuEtat()?.robots?.find((r) => r.id === id)?.nom || '?');

  // ═══ La scène 3D : sur l'écran partagé, ou sur le téléphone s'il n'y en a pas ═══
  let jeu = null, enCharge = false, erreur3d = false, delai = 0.08, mesureT = null;
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); };
  const enPartie = () => { const S = UI.state; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'ring' && S.game?.phase === 'play'); };
  // délai aller-retour jusqu'au serveur (dernières mesures)
  // on prend une valeur prudente (trois quarts des mesures) : en 4G le délai varie, et une commande en retard fait sauter le personnage
  const mesures = []; function mesurer() { const s = performance.now(); UI.emit('echo', () => { mesures.push((performance.now() - s) / 1000); if (mesures.length > 12) mesures.shift(); delai = [...mesures].sort((a, b) => a - b)[Math.floor(mesures.length * 0.75)]; }); }
  // le son se prépare au premier appui, pas en pleine partie : sa création fige l'image un instant
  document.addEventListener('pointerdown', () => { if (UI.state?.gameId === 'ring' && ici()) MANETTE.audio(); });
  let attente = [];
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `rd-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="rd-hud"></div><div class="rd-charge"><b>Gare aux rondins</b><span>On coupe le bois…</span></div>'; document.body.append(boite);
    try {
      const { creerRondins3D } = await import('/rondins/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerRondins3D({ scene: boite, sons: SONS, actif: enPartie, moi: tel ? UI.state.you : null, manette: MANETTE.etatPad, echo: () => delai, quality: q == null ? (tel ? 1 : undefined) : Number(q), joueur: qui, esc }); window.__rondins = jeu;
      if (enPartie()) { jeu.maj(UI.state.game); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.rd-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.rd-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast('La 3D ne démarre pas sur cet appareil : branche un autre écran 📺'); }
    enCharge = false; vueIci();
  }
  UI.on('rondins', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { attente.push(m); if (attente.length > 80) attente.shift(); } });
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('rondici', v);
    if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); }
    if (v && !mesureT) { mesurer(); mesureT = setInterval(mesurer, 1000); } if (!v && mesureT) { clearInterval(mesureT); mesureT = null; }
  }

  const KB_HELP = '<b>Flèches</b> ou <b>ZQSD</b> : courir · <b>Espace</b> : sauter';
  const keyboard = MANETTE.keyboard(KB_HELP);
  const RULES = `
    <div class="rg-rules">
      <div><span class="rg-ico">🕹️</span><b>Joystick</b><small>courir et changer de place</small></div>
      <div><span class="rg-ico rg-a">A</span><b>Sauter</b><small>par-dessus tous les rondins</small></div>
      <div><span class="rg-ico">⚡</span><b>De plus en plus vite</b><small>orange, puis jaune, puis rouge</small></div>
      <div><span class="rg-ico">🪵</span><b>Touché ?</b><small>tu t'envoles dans le vide : éliminé !</small></div>
    </div>`;
  const statusLabel = (me, g) => (g?.practice ? '🎯 Entraînement' : me === 'alive' ? (g.fini ? '👑 Gagné !' : '🟢 En jeu') : me === 'out' ? '💨 Éliminé : regarde la fin !' : '⏳ En attente de la prochaine manche');

  const screens = {
    intro(S, g) {
      if (S.spectator) {
        return `<div class="rg-title"><span class="rg-art">${ICONS.game('ring')}</span><div><h1>Gare aux rondins</h1><p class="white">Sautez, tenez bon : le dernier debout gagne !</p></div></div>
          ${RULES}
          <div class="card"><div class="players figs">${g.participants.filter(P).map((id) => `<div class="pfig" style="--c:${colorOf(id)}">${av(P(id), 'xl')}<span class="pn">${nom(id)}</span></div>`).join('')}</div></div>
          <p class="center white tv-big">${nom(S.hostId)} lance la partie depuis son téléphone 📱</p>`;
      }
      return `<div class="phase"><div class="step">${g.totalRounds} manches</div><div class="t">Gare aux rondins 🪵</div></div>
        <div class="card center keep"><p style="margin-top:0">${S.tv ? '<b>📱 Ton téléphone devient une manette.</b><br>Regarde la télé !' : '<b>📱 Tout se joue sur ton téléphone.</b><br>Debout ou couché, comme tu préfères.'}</p>${RULES}</div>
        <p class="center muted">On commence par un <b>entraînement</b> pour essayer les commandes.</p>
        ${UI.hostButton('Entraînement 🎯')}`;
    },
    play(S, g) {
      if (S.spectator) {
        return `<div class="rd-tv">${g.practice ? MANETTE.practiceBanner('Joystick : courir · A : sauter. Touché ? Tu reviens. Appuyez sur « Je suis prêt » sur votre téléphone.') : ''}${kbName() ? `<div class="rg-kbhelp">⌨️ ${esc(kbName())} : ${KB_HELP}</div>` : ''}</div>`;
      }
      const me = P(S.you), out = g.me !== 'alive';
      return `<div class="pad rd-pad ${g.me}" style="--pc:${colorOf(S.you)}">
          <div class="pad-top">${av(me, 'sm')}<b>${esc(me?.name || '')}</b><span class="pad-status" data-live="status"></span>${MANETTE.readyBtn(S, g)}<button class="pad-fs" data-fs aria-label="Plein écran">⛶</button></div>
          <div class="pad-left"><div class="pad-base"><div class="pad-knob"></div></div><span class="pad-hint">${out ? '' : 'Glisse ton pouce ici'}</span></div>
          <div class="pad-right">
            <button class="pad-btn pad-a" data-btn="a">A<small>Sauter</small></button>
          </div>
        </div>
        ${UI.isHost() ? `<div class="pad-host"><a class="link" data-host-action="next">${g.practice ? 'Passer l\'entraînement' : 'Arrêter la manche'}</a></div>` : ''}`;
    },
    roundEnd(S, g) {
      const r = g.result, last = g.round >= g.totalRounds, w = r.winners;
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Manche ${g.round} sur ${g.totalRounds} · ${esc(g.arena.name)}`, w.length ? `${w.map(nom).join(' & ')} ${w.length > 1 ? 'restent' : 'reste'} debout ! 👑` : 'Tout le monde est tombé ! 💨')}
        <div class="card"><h2>Classement de la manche</h2>
          ${r.ranking.map((id) => { const j = qui(id); return j ? `<div class="score"><b>${r.rangs[id]}</b>${P(id) ? av(P(id)) : j.tete}<span class="n">${esc(j.nom)}${j.robot ? ' <small class="muted">🤖 robot</small>' : ''}${r.ejections[id] ? ` <small class="muted">· ${r.ejections[id]} poussé${r.ejections[id] > 1 ? 's' : ''} 💥</small>` : ''}</span><small class="muted">${Math.round(r.temps[id] || 0)} s</small>${r.gains[id] ? `<span class="plus">+${r.gains[id].total}</span>` : ''}</div>` : ''; }).join('')}</div>
        <div class="card"><h2>Total</h2>${UI.scoreboard(g.scores)}</div>
        ${UI.hostButton(last ? 'Voir le podium 🏆' : 'Manche suivante 🪵')}`;
    },
    end: (S, g) => UI.endScreen(g),
  };

  UI.registerGame('ring', {
    keyboard,
    rules: () => `
      <ol class="rules">
        <li>Tout le monde est sur une <b>plateforme suspendue</b>. Des <b>rondins</b> déboulent de tous les côtés : une flèche au sol annonce chaque arrivée.</li>
        <li><b>Saute</b> par-dessus (A) au bon moment. La couleur dit la vitesse : <b>orange</b>, puis <b>jaune</b>, puis <b>rouge</b>.</li>
        <li>Touché, ou tombé du bord : <b>éliminé</b>. Les rondins vont de plus en plus vite.</li>
        <li>Le <b>dernier debout</b> gagne la manche. Tu peux aussi pousser les autres dans le vide !</li>
      </ol>
      <div class="muted" style="font-size:.92rem">5 manches, 5 plateformes · 1er : <b>+5</b> · 2e : <b>+3</b> · 3e : <b>+1</b> · chaque joueur poussé dans le vide : <b>+1</b> · les robots ne marquent pas</div>`,
    // rien ne se redessine pendant la manche : la scène et la manette restent en place
    key: (S, g) => [g.phase, g.round, g.practice, g.phase === 'play' ? g.startedAt : '', S.spectator ? '' : g.me, S.spectator ? '' : MANETTE.isReady(g, S.you)].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    onState: (S, g) => { if (S.spectator || ici()) MANETTE.charger(ENREGISTRES); if (g.phase !== 'play') stopPad(); vueIci(); if (g.phase === 'intro' && (S.spectator || ici())) import('/rondins/ecran.js').catch(() => {}); },   // la 3D se télécharge pendant la lecture des règles
    live: { status: (S, g) => statusLabel(g.me, g), ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => { if (S.spectator) kbResume(); if (g.phase === 'play' && !S.spectator) startPad(root, { vite: true, horloge: () => (jeu && !jeu.mort && ici() ? jeu.instant() : null) }); },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'ring') vueIci(); });
})();
