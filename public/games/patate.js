// 💣 Patate chaude — affichage
(() => {
  const { esc, P, av, name } = UI;
  let lastHolder = null;
  let fuseTimer = null;
  let litAt = 0; // heure locale estimée de l'allumage

  const bomb = (cls = '') => `
    <div class="pt-bomb ${cls}">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <path class="pt-fuse" d="M78 30c6-10 14-16 26-14" fill="none" stroke="#1a0f2e" stroke-width="5" stroke-linecap="round"/>
        <rect x="62" y="26" width="22" height="16" rx="4" transform="rotate(30 73 34)" fill="#3c2a5c" stroke="#1a0f2e" stroke-width="4"/>
        <circle cx="54" cy="70" r="38" fill="#3c2a5c" stroke="#1a0f2e" stroke-width="5"/>
        <path d="M34 58a22 22 0 0 1 16-14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
        <g class="pt-spark"><circle cx="105" cy="16" r="7" fill="#ffc23d" stroke="#1a0f2e" stroke-width="3"/><path d="M105 2v6M119 16h-6M115 6l-4 4M95 6l4 4" stroke="#ff6fa3" stroke-width="3" stroke-linecap="round"/></g>
      </svg>
    </div>`;

  const ansText = (a) => (a.text == null ? '🎤 <i>dite à l\'oral</i>' : esc(a.text));
  const answersList = (g) => g.answers.length
    ? `<div class="pt-answers">${g.answers.slice().reverse().map((a, i) => `<span class="pt-ans ${i === 0 ? 'reveal' : ''}">${av(P(a.pid), 'sm')} ${ansText(a)}</span>`).join('')}</div>`
    : '<div class="muted center">Aucune réponse pour l\'instant</div>';

  // Dernière réponse, en grand sur tous les téléphones (même en mode salon)
  const lastAnswer = (g) => {
    const a = g.answers[g.answers.length - 1];
    const undo = g.undone ? `<div class="pt-undone">↩️ Réponse de ${name(g.undone.pid)} annulée${g.undone.text ? ` («&nbsp;${esc(g.undone.text)}&nbsp;»)` : ''} : à refaire !</div>` : '';
    return `${undo}<div class="muted">Dernière réponse</div>
      <div class="pt-last">${a ? `${av(P(a.pid), 'sm')} ${ansText(a)}` : '<span class="muted">—</span>'}</div>
      <div class="muted" style="font-size:.85rem">${g.answers.length} réponse${g.answers.length > 1 ? 's' : ''} au total</div>`;
  };

  // La mèche brûle de plus en plus vite (sans révéler quand la bombe explose)
  // bruitages : la mèche brûle, le tic-tac accélère, la bombe passe de main en main puis explose
  const { joue, salle, maitre } = MANETTE; let phaseAvant = '', coups = 0;
  function bruits(S, g) {
    MANETTE.charger(['meche', 'tic', 'lance', 'explosion', 'fanfare', 'hourra']);
    if (g.phase === 'playing' && maitre(S)) MANETTE.fond('meche', 0.16, () => UI.state?.phase === 'playing' && UI.state.gameId === 'patate' && UI.state.game.phase === 'playing');
    if (salle(S) && phaseAvant) {
      if (g.phase === 'playing' && lastHolder !== null && g.holder !== lastHolder) joue('lance', 0.6);
      if (g.phase === 'boom' && phaseAvant === 'playing') joue('explosion', 1);
      if (g.phase === 'end' && phaseAvant !== 'end') MANETTE.podium();
    }
    phaseAvant = g.phase;
  }
  function startFuse() {
    clearInterval(fuseTimer);
    fuseTimer = setInterval(() => {
      const el = document.querySelector('.pt-bomb');
      if (!el) return clearInterval(fuseTimer);
      const t = (Date.now() - litAt) / 1000;
      if ((t > 15 || ++coups % 2) && maitre(UI.state)) { joue('tic', 0.5); if (t > 30) joue('tic', 0.5, 1.1, 0.25); }
      el.style.setProperty('--shake', `${Math.max(.12, .9 - t / 45)}s`);
    }, 500);
  }

  const screens = {
    ready(S, g) {
      return `
        ${UI.header(g.round, g.totalRounds, `Manche ${g.round} sur ${g.totalRounds}`, 'Prépare-toi…')}
        <div class="card center reveal">
          <div class="muted">La catégorie</div>
          <div class="pt-cat">${esc(g.category)}</div>
          <div class="muted">${av(P(g.holder), 'sm')} <b>${name(g.holder)}</b> commence avec la bombe</div>
        </div>
        ${bomb('pt-off')}
        <p class="center white">Quand la mèche est allumée : réponds vite et la bombe passe au suivant. Pas de doublons !</p>
        ${UI.hostButton('Allumer la mèche 🔥')}`;
    },

    playing(S, g) {
      const mine = g.holder === S.you;
      return `
        <div class="card center pt-catbar"><div class="pt-cat sm">${esc(g.category)}</div></div>
        ${bomb(mine ? 'pt-mine' : '')}
        <div class="phase"><div class="t">${mine ? 'C\'est toi ! Vite !' : `${name(g.holder)} a la bombe`}</div></div>
        ${mine ? (g.oral
          ? `<div class="card stack pt-input keep"><p class="center" style="margin:0">Crie ta réponse ! Tu peux aussi l'écrire :</p>
            <input id="ans" maxlength="40" placeholder="Ta réponse (facultatif)" autocomplete="off" autocapitalize="off" enterkeyhint="send" />
            <button class="full alt pt-pass" data-ans>💣 Passer la bombe !</button></div>`
          : `<div class="card stack pt-input">
            <input id="ans" maxlength="40" placeholder="Ta réponse…" autocomplete="off" autocapitalize="off" enterkeyhint="send" />
            <button class="full alt" data-ans>Passer la bombe</button></div>`) : ''}
        <div class="card center keep"><div data-live="last"></div></div>
        <div class="card"><div data-live="answers"></div></div>
        ${g.answers.length ? UI.forceLink('↩️ Annuler la dernière réponse', 'undo') : ''}`;
    },

    boom(S, g) {
      const r = g.result;
      return `
        ${UI.header(g.round, g.totalRounds, `Manche ${g.round} sur ${g.totalRounds}`, 'BOUM ! 💥')}
        <div class="card center reveal pt-boom">
          ${av(P(r.victim), 'lg')}
          <h2 style="margin:10px 0 0">${name(r.victim)} a explosé</h2>
          <div class="muted">au bout de ${Math.round(r.duration / 1000)} secondes et ${g.answers.length} réponses</div>
        </div>
        <div class="card"><h2>${esc(g.category)}</h2>${answersList(g)}</div>
        <div class="card gains-card">${UI.gainsBlock(r.gains)}</div>
        <div class="card"><h2>Classement</h2>${UI.scoreboard(g.scores, UI.gainTotals(r.gains))}</div>
        ${UI.hostButton(g.round >= g.totalRounds ? 'Voir le podium 🏆' : 'Manche suivante')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  UI.registerGame('patate', {
    rules: () => `
      <ol class="rules">
        <li>Une <b>catégorie</b> s'affiche (ex. : des fruits).</li>
        <li>Celui qui a la bombe tape une réponse (ou la crie, en mode oral : l'écrire est alors facultatif) : la bombe passe au joueur suivant. <b>Pas de doublons !</b></li>
        <li>La bombe explose au bout d'un <b>temps secret</b>. Celui qui la tient à ce moment-là ne marque pas.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">💬 Chaque réponse : <b>+10</b> · 😮‍💨 Survivre à l'explosion : <b>+100</b><br>Réponse bidon ? L'hôte peut l'<b>annuler</b> : la bombe revient à son auteur.</div>`,

    key: (S, g) => [g.phase, g.round, g.holder === S.you, g.phase === 'playing' ? g.holder : '', g.answers.length > 0].join('|'),

    onState: (S, g) => {
      bruits(S, g);
      if (g.phase === 'playing') {
        if (!litAt || g.elapsed < 1500) litAt = Date.now() - g.elapsed;
        if (g.holder === S.you && lastHolder !== S.you) navigator.vibrate?.(150);
      } else litAt = 0;
      if (g.phase === 'boom' && lastHolder !== null) navigator.vibrate?.([300, 80, 300]);
      lastHolder = g.phase === 'playing' ? g.holder : null;
    },

    screen: (S, g) => screens[g.phase](S, g),

    live: { answers: (S, g) => answersList(g), last: (S, g) => lastAnswer(g) },

    bind: (S, g, root) => {
      if (g.phase === 'playing') startFuse();
      const input = root.querySelector('#ans');
      const send = () => { if (g.oral || input.value.trim()) UI.send('answer', input.value); };
      if (input) {
        input.focus();
        input.addEventListener('keydown', (e) => e.key === 'Enter' && send());
        root.querySelector('[data-ans]').addEventListener('click', send);
      }
    },
  });
})();
