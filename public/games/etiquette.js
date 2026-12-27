// 🏷️ L'Étiquette — affichage. Le plateau télé en 3D est dans public/prix/ (chargé seulement quand on joue) :
//   écran partagé → toute l'émission en grand ; les téléphones ne servent qu'à taper son prix
//   sans écran partagé → chaque téléphone montre le plateau en haut et le champ de saisie dessous
// Sans 3D (appareil trop ancien, ou « Sans 3D »), l'affichage simple reste complet.
(() => {
  const { esc, P, av, name } = UI;
  const { tone, noise, colorOf } = MANETTE;
  let draft = { round: 0, text: '' };

  // ═══ Sons : musiques et roulement composés ici, réactions du public enregistrées (public/sons) ═══
  const ENREGISTRES = ['foule', 'bravo', 'hourra', 'fanfare', 'juste', 'dommage', 'brille', 'pose', 'tic'], entendre = MANETTE.joue;
  const VOL = 'prix-volume', lireVol = () => { try { const v = localStorage.getItem(VOL); return v == null ? 1 : Number(v); } catch (e) { return 1; } }; let vol = lireVol();
  const volume = (v) => { if (v != null) { vol = v; try { localStorage.setItem(VOL, v); } catch (e) { /* stockage bloqué */ } regler(); } return vol; };
  const regler = (v = vol) => { const s = MANETTE.audio() && MANETTE.sortie(); if (s) s.gain.value = v; };
  let roule = null;
  function roulement(v) {                                  // roulement de caisse claire de 3,9 s qui monte, fabriqué une seule fois
    const a = MANETTE.audio(); if (!a || a.state !== 'running') return;
    if (!roule || roule.sampleRate !== a.sampleRate) { const sr = a.sampleRate, n = Math.floor(sr * 3.9), b = a.createBuffer(1, n, sr), d = b.getChannelData(0); for (let t = 0; t < 3.85; t += 0.058 - 0.014 * (t / 3.9)) { const i0 = Math.floor((t + Math.random() * 0.006) * sr), f = (0.25 + 0.75 * (t / 3.9) ** 1.6) * (0.75 + Math.random() * 0.25); let lp = 0; for (let i = 0; i < sr * 0.09 && i0 + i < n; i++) { const x = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.02)); lp += (x - lp) * 0.45; d[i0 + i] += f * (lp * 0.8 + Math.sin((i / sr) * 6.283 * 185) * Math.exp(-i / (sr * 0.013)) * 0.35); } } roule = b; }
    const s = a.createBufferSource(), g = a.createGain(); s.buffer = roule; g.gain.value = v; s.connect(g).connect(MANETTE.sortie()); s.start();
  }
  const accord = (F, dur, v, d, type = 'sawtooth') => F.forEach((f) => tone(f, dur, type, v / F.length, 0, d)), foule = (v, d = 0) => { entendre('bravo', v, 1, d); };
  const SONS = {
    generique() { const b = 0.235, M = [[0, 523], [1, 659], [2, 784], [3, 1047], [5, 988], [6, 784], [8, 880], [9, 988], [10, 1047], [12, 1175], [13, 1047], [14, 1319], [18, 1568]], A = [[0, [262, 330, 392]], [4, [349, 440, 523]], [8, [392, 494, 587]], [12, [349, 440, 523]], [16, [392, 494, 587]], [18, [523, 659, 784]]]; for (const [t, f] of M) { tone(f, t === 18 ? 1.3 : b * 1.1, 'square', 0.055, 0, t * b); tone(f / 2, b, 'sawtooth', 0.035, 0, t * b); } for (const [t, F] of A) accord(F, t === 18 ? 1.5 : b * 2.6, 0.12, t * b); for (let i = 0; i < 18; i++) { tone([131, 131, 175, 196, 175, 196][Math.floor(i / 3)], b * 0.8, 'triangle', 0.2, 0, i * b); tone(i % 2 ? 7200 : 5200, 0.03, 'square', 0.012, 0, i * b); if (i % 4 === 0) tone(95, 0.14, 'sine', 0.35, -50, i * b); } foule(0.45, 0.4); foule(0.35, 3.4); },
    foule: () => entendre('hourra', 0.3),
    produit() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, 0, i * 0.07)); entendre('brille', 0.5, 1, 0.3); },
    pas(b) { const n = b % 8; tone([98, 0, 98, 117, 131, 0, 117, 98][n] || 49, 0.16, 'triangle', [1, 5].includes(n) ? 0.0001 : 0.13); if (n % 2) tone(6400, 0.025, 'square', 0.008); if (n === 0) tone(392, 0.5, 'sine', 0.025); if (n === 4) tone(466, 0.5, 'sine', 0.025); },
    compte: (r) => { tone(r <= 3 ? 1245 : 880, 0.09, 'square', r <= 3 ? 0.13 : 0.07); if (r <= 3) tone(622, 0.12, 'triangle', 0.12); },
    valide: (i) => { const f = [523, 587, 659, 698, 784, 880][i % 6]; tone(f, 0.1, 'square', 0.1); tone(f * 1.5, 0.22, 'triangle', 0.16, 0, 0.08); entendre('pose', 0.4); },
    verrou() { tone(196, 0.16, 'square', 0.16); tone(98, 0.5, 'sawtooth', 0.14, -30, 0.05); noise(0.12, 0.3, 1800, -1400); },
    pupitre: (k) => { tone(440 * 2 ** (k * 0.9), 0.11, 'triangle', 0.18); },
    suspense() { roulement(0.42); tone(110, 3.8, 'sawtooth', 0.035, 90); tone(82, 1.5, 'sine', 0.22); },
    chiffres() { for (let i = 0; i < 18; i++) tone(700 + (i % 5) * 130, 0.035, 'square', 0.028, 0, i * 0.085); },
    revele(ok) { tone(65, 0.7, 'sine', 0.5, -20); accord([523, 659, 784, 1047], 1.2, 0.3, 0); noise(0.5, 0.25, 7000, -5000); if (ok) entendre('juste', 0.4); else entendre('dommage', 0.45, 1, 0.3); },
    victoire(exact) { if (!entendre('fanfare', 0.5)) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'square', 0.1, 0, i * 0.13)); foule(0.6, 0.15); entendre('hourra', exact ? 0.6 : 0.35, 1, 0.5); if (exact) foule(0.5, 3); },
    rire: () => { entendre('dommage', 0.35); }, final() { SONS.victoire(true); }, fin() { regler(1); },
  };

  // ═══ Plateau 3D ═══
  let jeu = null, enCharge = false, erreur3d = false, sans3d = false, finale = 0;
  try { sans3d = localStorage.getItem('prix-sans-3d') === '1'; } catch (e) { /* stockage bloqué */ }
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !sans3d && !erreur3d); };
  const enPartie = () => { const S = UI.state; if (!(S && S.phase === 'playing' && S.gameId === 'etiquette' && S.game)) return false; if (S.spectator) return S.game.phase !== 'end' || Date.now() < finale; return ici() && S.game.phase !== 'end'; };
  // une couleur par candidat : celle de sa bouille, ou une autre si elle est déjà prise
  const PALETTE = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#da77f2', '#ffa94d', '#38d9a9', '#f783ac', '#748ffc', '#a9e34b', '#ffffff', '#c8a165', '#3bc9db', '#ff8787', '#b197fc', '#e8c468'];
  const couleurs = () => { const pris = new Set(), r = {}; for (const id of UI.state.game.participants) { let c = colorOf(id).toLowerCase(); if (pris.has(c)) c = PALETTE.find((x) => !pris.has(x)) || c; pris.add(c); r[id] = c; } return r; };
  const classement = (g) => `<div class="px-carte"><small>${step(g)}</small><h2>Classement</h2>${UI.scoreboard(g.scores, UI.gainTotals(g.cur.gains))}</div><p class="px-suite">${name(UI.state.hostId)} lance la suite sur son téléphone 📱</p>`;
  async function plateau() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return;
    enCharge = true; const tel = !UI.state.spectator, boite = document.createElement('div'); boite.className = `px-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="px-hud"></div><div class="px-charge"><b>L\'Étiquette</b><span>Le plateau s\'allume…</span></div>'; document.body.append(boite);
    try {
      const { creerPlateauTV } = await import('/prix/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerPlateauTV({ scene: boite, sons: SONS, voix: (e) => VOIX.dire(e, { texte: false }), actif: enPartie, fige: q != null, quality: q == null ? (tel ? 1 : undefined) : Number(q), panneau: tel ? () => '' : classement, esc, volume,
        joueur: (id) => { const p = P(id); return p ? { nom: p.name, couleur: couleurs()[id] || colorOf(id), tete: MANETTE.faceImg(id), la: !!p.connected } : null; } });
      window.__prix = jeu;                                 // aide au débogage
      if (enPartie()) { regler(); MANETTE.fond('foule', 0.03, () => !!jeu && !jeu.mort); jeu.maj(UI.state.game); } else jeu.detruire();
      boite.querySelector('.px-charge')?.classList.add('fini'); setTimeout(() => boite.querySelector('.px-charge')?.remove(), 700);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; vue(); }   // pas de 3D ici : l'affichage simple, dessous, prend le relais
    enCharge = false;
  }
  function vue() {
    const dessus = ici() && enPartie(); document.body.classList.toggle('prixici', dessus); document.body.classList.toggle('prixsaisie', dessus && UI.state.game.phase === 'guess');
    if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else if (UI.state.game.phase !== 'end') plateau(); }
  }
  const bouton3d = () => (UI.state.tv || UI.state.spectator || erreur3d ? '' : `<p class="center px-choix"><button class="chipbtn" data-px-3d>${sans3d ? 'Voir le plateau en 3D' : 'Sans 3D'}</button></p>`);
  // le plateau garde le suspense : sur le téléphone, le résultat n'apparaît qu'au moment où le prix tombe
  const apres = (g, html) => { const S = UI.state, d = !S.spectator && (S.tv || ici()) ? Math.max(0, 1700 - (g.age || 0)) : 0; return d ? `<div class="px-avant" style="animation-delay:${d}ms"><div class="card keep center"><div class="et-emoji">🥁</div><h2>Le prix tombe…</h2></div></div><div class="px-apres" style="animation-delay:${d}ms">${html}</div>` : html; };

  const step = (g) => `Manche ${g.round} / ${g.totalRounds}`;
  const fmt = (v, unit) => `${Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${esc(unit)}`;
  const itemCard = (g, big) => `<div class="card center keep et-item">
      <div class="et-emoji ${big ? 'tv-big' : ''}">${g.cur.emoji}</div>
      <div class="muted">Combien coûte…</div>
      <div class="et-label ${big ? 'tv-big' : ''}">${esc(g.cur.label)} ?</div>
      <div class="et-unit">en ${esc(g.cur.unit)}</div></div>`;
  // avec une télé, les cartes détaillées sont sur le grand écran : chacun garde ici son propre résultat
  const monBilan = (S, g) => {
    if (!S.tv || S.spectator) return ''; const c = g.cur, x = c.list.find((l) => l.id === S.you), G = c.gains?.[S.you];
    if (!x) return `<div class="card keep center px-bilan"><div class="et-price">${fmt(c.price, c.unit)}</div><p>Tu n'as pas proposé de prix</p></div>`;
    return `<div class="card keep center px-bilan ${G ? 'gagne' : ''}"><h2>${G ? (x.d < 1e-9 ? 'Prix exact ! 🎯' : 'Gagné ! 🏆') : x.over ? 'Trop cher ! 💸' : 'Pas assez proche'}</h2><div class="et-price">${fmt(c.price, c.unit)}</div><p>Ton prix : <b>${fmt(x.v, c.unit)}</b>${G ? `<br><b class="px-plus">+${G.total} points</b>` : ''}</p></div>`;
  };
  const progress = (g) => `<div class="players">${g.participants.filter((id) => P(id)?.connected).map((id) => `<div class="player">${av(P(id))}<span>${name(id)} ${g.cur.done.includes(id) ? '✅' : '<span class="wait">🤔</span>'}</span></div>`).join('')}</div>`;

  const screens = {
    intro: (S, g) => `${UI.header(1, 1, 'L\'Étiquette', 'Combien ça coûte ? 🏷️')}<div class="card">${GAME.rules()}</div>${bouton3d()}${UI.hostButton('Première étiquette')}`,

    guess(S, g) {
      if (draft.round !== g.round) draft = { round: g.round, text: '' };
      const c = g.cur;
      return `${UI.header(g.round, g.totalRounds, step(g), 'Ton prix ? 🤔')}
        ${itemCard(g)}
        <div class="card keep stack">
          ${c.mine != null ? `<p class="center" style="margin-top:0">Ton prix : <b>${fmt(c.mine, c.unit)}</b> ✅<br><small class="muted">Tu peux encore le changer</small></p>` : '<p class="center muted" style="margin-top:0">Le plus proche <b>sans dépasser</b> gagne !</p>'}
          <div class="row bz-estrow"><input id="et-in" inputmode="decimal" placeholder="Ton prix (${esc(c.unit)})" value="${esc(draft.text)}"><button data-send>OK</button></div>
          <p class="center" style="margin-bottom:0">${UI.timer(g.left)}</p>
        </div>
        <div class="card"><div data-live="progress"></div></div>
        ${UI.forceLink('Révéler maintenant')}`;
    },

    lock(S, g) {
      const c = g.cur;
      return `${UI.header(g.round, g.totalRounds, step(g), 'Réponses verrouillées 🔒')}
        <div class="card keep center"><div class="et-emoji">${c.emoji}</div><div class="et-label">${esc(c.label)}</div>
          <p style="margin-bottom:0">${c.mine != null ? `Ton prix : <b class="px-mien">${fmt(c.mine, c.unit)}</b>` : S.spectator ? '' : 'Tu n\'as pas proposé de prix'}</p></div>
        <p class="center muted">${S.tv && !S.spectator ? 'Regarde le plateau : le prix arrive ! 📺' : 'Le vrai prix arrive…'}</p>
        ${UI.forceLink('Passer le suspense')}`;
    },

    reveal(S, g) {
      const c = g.cur;
      const winners = Object.keys(c.gains || {});
      return `${UI.header(g.round + 1, g.totalRounds + 1, step(g), 'Le vrai prix')}
        ${apres(g, `${monBilan(S, g)}<div class="card center reveal">${c.emoji ? `<div class="et-emoji">${c.emoji}</div>` : ''}<div class="muted">${esc(c.label)}</div>
          <div class="et-price">${fmt(c.price, c.unit)}</div><p class="muted" style="margin-bottom:0">${esc(c.note)}</p></div>
        <div class="card">${c.list.map((x) => `<div class="score ${x.over ? 'et-over' : ''}">${av(P(x.id))}<span class="n">${name(x.id)}${winners.includes(x.id) ? ' 🏆' : ''}</span><span class="p">${fmt(x.v, c.unit)}${x.over ? ' <small>trop cher !</small>' : ''}</span></div>`).join('') || '<p class="muted center">Personne n\'a répondu</p>'}</div>
        <div class="card gains-card">${UI.gainsBlock(c.gains)}</div>
        <div class="card"><h2>Classement</h2>${UI.scoreboard(g.scores, UI.gainTotals(c.gains))}</div>`)}
        ${UI.hostButton(g.round >= g.totalRounds ? 'Voir le podium 🏆' : 'Étiquette suivante')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  const GAME = {
    rules: () => `<ol class="rules">
        <li>On vous montre une chose : un ticket de métro, une amende, un record d'enchères…</li>
        <li>Chacun tape <b>son prix</b> en secret sur son téléphone.</li>
        <li>Le plus proche <b>sans dépasser</b> gagne. Si tout le monde dépasse, le plus proche gagne un peu quand même.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">Gagnant : <b>+100</b> · prix exact : <b>+50</b> en plus</div>`,
    tv: (S, g) => (g.phase === 'guess' ? `${UI.header(g.round, g.totalRounds, step(g), 'Tapez votre prix 🏷️')}${itemCard(g, true)}<div class="card">${progress(g)}<p class="center">${UI.timer(g.left)}</p></div>` : null),
    key: (S, g) => [g.phase, g.round, g.cur?.mine].join('|'),
    screen: (S, g) => screens[g.phase](S, g),
    onState: (S, g) => {
      if (g.phase === 'end' && S.spectator && jeu && !jeu.mort && !finale) finale = Date.now() + 7500;
      if (g.phase !== 'end') finale = 0;
      if (S.spectator || ici()) MANETTE.charger(ENREGISTRES);
      vue();
    },
    live: { progress: (S, g) => progress(g) },
    bind: (S, g, root) => {
      root.querySelector('[data-px-3d]')?.addEventListener('click', (e) => { sans3d = !sans3d; try { localStorage.setItem('prix-sans-3d', sans3d ? '1' : '0'); } catch (x) { /* stockage bloqué */ } e.currentTarget.textContent = sans3d ? 'Voir le plateau en 3D' : 'Sans 3D'; vue(); });
      const inp = root.querySelector('#et-in');
      if (!inp) return;
      inp.addEventListener('input', () => { draft.text = inp.value; });
      const go = () => { if (inp.value.trim()) UI.send('price', inp.value); };
      root.querySelector('[data-send]')?.addEventListener('click', go);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    },
  };
  UI.registerGame('etiquette', GAME);
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'etiquette') { document.body.classList.remove('prixici', 'prixsaisie'); finale = 0; } });
})();
