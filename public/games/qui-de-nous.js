// 🗳️ Qui de nous ? — affichage
(() => {
  // « de rater », mais « d'oublier »
  const de = (verbe) => (/^[aeiouyàâéèêëîïôûœ]/i.test(verbe) ? 'd\'' : 'de ');
  const { esc, P, av, name } = UI;
  // choix en cours (avant validation)
  let pick = { vote: null, round: 0 };

  const screens = {
    vote(S, g) {
      if (pick.round !== g.round) pick = { vote: g.myVote, round: g.round };
      const answered = !!g.myVote;
      return `
        ${UI.header(g.round, g.totalRounds, `Question ${g.round} / ${g.totalRounds}`, 'Qui de nous…')}
        <div class="card center reveal"><div class="qdn-q">…est le plus susceptible ${de(g.question)}<b>${esc(g.question)} ?</b></div></div>
        ${answered ? `
          <div class="card center">
            <h2>C'est voté ✅</h2>
            <div class="muted">Ton vote : ${av(P(g.myVote), 'sm')} ${name(g.myVote)}</div>
            <div style="height:10px"></div>
            <button class="ghost" data-change>Changer</button>
          </div>` : `
          <div class="card">
            <h2>Ton vote <span class="muted" style="font-size:.9rem;font-weight:400">(secret)</span></h2>
            ${UI.playerGrid(g.participants, pick.vote, 'vote')}
          </div>
          <button class="full" data-send ${pick.vote ? '' : 'disabled'}>Valider</button>
          <div style="height:10px"></div>`}
        <div class="card"><div data-live="progress"></div></div>
        ${UI.forceLink('Révéler maintenant')}`;
    },

    reveal(S, g) {
      const r = g.result;
      const ranked = Object.keys(r.counts).filter(P).sort((a, b) => r.counts[b] - r.counts[a]);
      const max = Math.max(1, ...Object.values(r.counts));
      return `
        ${UI.header(g.round, g.totalRounds, `Question ${g.round} / ${g.totalRounds}`, 'Le verdict')}
        <div class="card center reveal">
          <div class="muted">…le plus susceptible ${de(g.question)}${esc(g.question)}</div>
          <div style="display:flex;justify-content:center;gap:16px;margin-top:12px;flex-wrap:wrap">
            ${r.top.map((id) => `<div>${av(P(id), 'lg')}<h2 style="margin:8px 0 0">${name(id)}</h2></div>`).join('') || '<div class="muted">Aucun vote</div>'}
          </div>
        </div>
        <div class="card">
          <h2>Les votes</h2>
          ${ranked.map((id) => `
            <div class="qdn-bar">${av(P(id))}<div style="flex:1"><div>${name(id)}</div>
              <div class="qdn-track"><div style="width:${(r.counts[id] / max) * 100}%"></div></div></div><b>${r.counts[id]}</b></div>`).join('')}
        </div>
        <div class="card gains-card">${UI.gainsBlock(r.gains)}</div>
        <div class="card"><h2>Classement</h2>${UI.scoreboard(g.scores, UI.gainTotals(r.gains))}</div>
        ${UI.hostButton(g.round >= g.totalRounds ? 'Voir le podium 🏆' : 'Question suivante')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  UI.registerGame('qui-de-nous', {
    rules: () => `
      <ol class="rules">
        <li>Une question tombe : <b>« Qui de nous est le plus susceptible de… ? »</b></li>
        <li>Tu votes en secret pour un joueur (toi compris).</li>
        <li>Le joueur le plus désigné est révélé.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">🎯 Voté comme la majorité : <b>+100</b> · 🌟 Être le plus désigné : <b>+50</b><br>Les votes restent anonymes, seuls les totaux sont révélés.</div>`,

    tv: (S, g) => g.phase !== 'vote' ? null : `
      ${UI.header(g.round, g.totalRounds, `Question ${g.round} sur ${g.totalRounds}`, 'Qui de nous…')}
      <div class="card center"><div class="qdn-q">…est le plus susceptible ${de(g.question)}<b class="tv-big">${esc(g.question)} ?</b></div></div>
      <div class="card"><div data-live="progress"></div></div>`,

    key: (S, g) => [g.phase, g.round, g.myVote, pick.vote].join('|'),

    screen: (S, g) => screens[g.phase](S, g),

    live: {
      progress: (S, g) => `<div class="muted" style="margin-bottom:8px">${g.done.length} / ${g.needed} ont voté</div>
        <div class="players">${g.participants.filter((id) => P(id)?.connected).map((id) => `<div class="player">${av(P(id))}<span>${name(id)} ${g.done.includes(id) ? '✅' : '<span class="wait">🤔</span>'}</span></div>`).join('')}</div>`,
    },

    bind: (S, g, root) => {
      const on = (sel, fn) => root.querySelectorAll(sel).forEach((el) => el.addEventListener('click', fn));
      const redraw = () => UI.refresh();
      on('[data-vote]', (e) => { pick.vote = e.currentTarget.dataset.vote; redraw(); });
      on('[data-send]', () => UI.send('answer', { vote: pick.vote }));
      on('[data-change]', () => UI.send('change'));
    },
  });
})();
