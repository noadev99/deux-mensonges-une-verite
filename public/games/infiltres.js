// 🥸 Les Infiltrés — affichage
(() => {
  const { esc, P, av, name } = UI;
  const ROLE = { ok: ['🤝', 'Fidèle'], inf: ['🥸', 'Infiltré'], blank: ['❓', 'Sans mot'] };
  const infTxt = (n) => `${n} infiltré${n > 1 ? 's' : ''}`;
  const step = (g) => `Manche ${g.round} / ${g.totalRounds} · Tour ${g.tour}`;

  // carte secrète : l'infiltré voit la même carte que les autres (il ne sait pas qu'il l'est)
  const wordCard = (g) => (g.isBlank
    ? `<div class="card center intr-role intr-bad keep"><div class="muted">Ton mot</div><h2>❓ Tu n'as pas de mot !</h2>
        <div class="muted">Écoute les autres et fais semblant. Si tu es éliminé, tu pourras gagner en devinant le mot.</div></div>`
    : `<div class="card center intr-role keep"><div class="muted">Ton mot</div><div class="intr-word if-word">${esc(g.myWord)}</div>
        <div class="muted">Est-ce le vrai mot… ou celui d'un infiltré ? À toi de le comprendre.</div></div>`);
  const spectatorCard = '<div class="card center keep"><h2>👻 Tu es hors jeu</h2><div class="muted">Regarde la suite sans rien dévoiler ! Si ton camp gagne, tu marques aussi des points.</div></div>';
  const myCard = (g) => (g.amAlive ? wordCard(g) : spectatorCard);

  const cluesHtml = (g) => {
    const tours = [...new Set(g.clues.map((c) => c.tour))];
    if (!tours.includes(g.tour) && g.phase === 'clues') tours.push(g.tour);
    return tours.sort((a, b) => b - a).map((t) => {
      const ids = t === g.tour && g.phase === 'clues' ? g.order : g.clues.filter((c) => c.tour === t).map((c) => c.pid);
      return `<div class="muted if-tour">Tour ${t}</div>${ids.filter(P).map((id) => {
        const c = g.clues.find((x) => x.pid === id && x.tour === t), now = t === g.tour && g.speaker === id;
        const out = g.outs.find((o) => o.pid === id);
        return `<div class="score ${now ? 'intr-now' : ''} ${out ? 'va-out' : ''}">${av(P(id))}<span class="n">${name(id)}${out ? ` ${ROLE[out.role][0]}` : ''}</span>
          ${c ? `<b class="intr-clue">${c.text == null ? '🎤 dit' : esc(c.text)}</b>` : now ? '<span class="wait">✍️</span>' : '<span class="muted">…</span>'}</div>`;
      }).join('')}`;
    }).join('');
  };
  const cluesCard = () => '<div class="card"><h2>Indices</h2><div data-live="clues"></div></div>';
  const leftCard = (g) => {
    const out = (r) => g.outs.filter((o) => o.role === r).length;
    return `<div class="if-left"><span class="pill">🥸 Infiltrés en jeu : ${g.nInf - out('inf')}</span><span class="pill">❓ Sans mot en jeu : ${1 - out('blank')}</span></div>`;
  };
  const votesHtml = (votes, roles) => Object.entries(votes).filter(([v, t]) => P(v) && P(t)).map(([v, t]) => `<div class="score">${av(P(v), 'sm')}<span class="n">${name(v)} → ${name(t)}</span>${roles ? ROLE[roles[t]][0] : ''}</div>`).join('');

  // second vote : on montre les voix du premier, pour voir qu'il y a bien égalité
  const tieCard = (g) => {
    if (!g.among) return '';
    const n = {};
    for (const t of Object.values(g.firstVotes || {})) n[t] = (n[t] || 0) + 1;
    return `<div class="card keep"><h2>⚖️ Égalité au premier vote</h2>${Object.entries(n).filter(([id]) => P(id)).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div class="score ${g.among.includes(id) ? 'intr-now' : ''}">${av(P(id), 'sm')}<span class="n">${name(id)}</span><span class="p">${v} voix</span></div>`).join('')}
      <p class="muted" style="margin-bottom:0">Second vote, seulement entre ${g.among.map(name).join(' et ')}.</p></div>`;
  };

  // ─── Révélations : personne ne lit le résultat avant que la carte se soit retournée ───
  // L'écran partagé (ou le téléphone, sans télé) joue la scène en 3D ; ailleurs, une carte d'attente. Le serveur donne l'âge de la scène.
  let vu = null, minuteur = 0;
  function suivre(S, g) {
    const s = g.show, cle = s && `${S.code}|${s.n}|${s.fin}`;
    if (!s) { vu = null; return; }
    if (vu?.cle !== cle || vu.partie !== g.participants.join()) {
      vu = { cle, partie: g.participants.join(), t0: performance.now() - s.age, fin: performance.now() - s.age + s.out + s.fin };
      clearTimeout(minuteur); const r = vu.fin - performance.now(); if (r > 0) minuteur = setTimeout(() => UI.refresh(), r + 30);
    }
  }
  const enScene = (g) => !!vu && ['guess', 'out', 'reveal'].includes(g.phase) && performance.now() < vu.fin;
  const attente = (S, g) => {
    const qui = g.show.out ? `La carte de ${name(g.lastOut.pid)}…` : 'Toutes les cartes se retournent…';
    return `${UI.header(g.round, g.totalRounds, step(g), qui)}<div class="card center keep if-attente"><div class="if-carte" aria-hidden="true">🥸</div><h2>${S.tv && !S.spectator ? 'Regarde l\'écran !' : 'Suspense…'}</h2></div>`;
  };

  const screens = {
    intro: (S, g) => `${UI.header(1, 1, 'Les Infiltrés', 'À qui se fier ? 🥸')}
      <div class="card">${GAME.rules()}</div>
      <p class="center white"><b>Vous êtes ${g.participants.length} : ${g.participants.length - g.nInf - 1} fidèles, ${infTxt(g.nInf)} et 1 joueur sans mot.</b></p>
      ${UI.hostButton('Distribuer les mots')}`,

    clues(S, g) {
      const mine = g.speaker === S.you;
      return `${UI.header(g.round, g.totalRounds, step(g), mine ? 'À toi ! ✍️' : `Au tour de ${name(g.speaker)}…`)}
        ${myCard(g)}
        ${mine ? (g.oral
          ? '<div class="card center keep"><p style="margin:0 0 10px">Dis ton indice <b>à voix haute</b> (un mot), puis :</p><button class="full alt" data-said>C\'est dit ✅</button></div>'
          : `<div class="card stack"><input id="if-clue" maxlength="30" placeholder="Ton indice (un mot)" autocomplete="off"><button class="full" data-clue>Envoyer</button></div>`) : ''}
        ${leftCard(g)}${cluesCard()}
        ${UI.forceLink(`Passer le tour de ${name(g.speaker)}`)}`;
    },

    vote(S, g) {
      const list = (g.among || g.alive).filter((id) => id !== S.you);
      return `${UI.header(g.round, g.totalRounds, `${step(g)} · Vote`, g.among ? 'Égalité : on revote ! ⚖️' : 'Qui élimine-t-on ? 🗳️')}
        ${tieCard(g)}${myCard(g)}
        ${g.amAlive ? `<div class="card keep"><p style="margin-top:0">Discutez, puis votez contre la personne qui a l'air de ne pas avoir <b>votre mot</b>.</p>${UI.playerGrid(list, g.myVote, 'vote')}<p class="center" data-live="count"></p></div>`
          : '<p class="center" data-live="count"></p>'}
        ${leftCard(g)}${cluesCard()}
        ${UI.forceLink('Compter les votes maintenant')}`;
    },

    guess(S, g) {
      const me = g.lastOut.pid === S.you;
      return `${UI.header(g.round, g.totalRounds, step(g), me ? 'Démasqué ! 😱' : `${name(g.lastOut.pid)} n'avait pas de mot !`)}
        ${me ? `<div class="card center keep"><h2>Dernière chance</h2><p class="muted" style="margin-bottom:0">Devine le mot des fidèles et tu voles la victoire.</p></div>
          <div class="card stack"><input id="if-guess" maxlength="40" placeholder="Le mot est…" autocomplete="off"><button class="full" data-guess>C'est mon dernier mot</button></div>`
          : `<div class="card center reveal">${av(P(g.lastOut.pid), 'lg')}<h2>Dernière chance pour ${name(g.lastOut.pid)}…</h2><p class="muted" style="margin:0">Si le mot est trouvé, la victoire est volée. Ne dites rien ! 🤫</p></div>`}
        ${cluesCard()}${UI.forceLink('Pas de réponse : continuer')}`;
    },

    out(S, g) {
      const o = g.lastOut, [e, r] = ROLE[o.role];
      return `${UI.header(g.round, g.totalRounds, step(g), `${name(o.pid)} est hors jeu`)}
        <div class="card center reveal keep">${av(P(o.pid), 'lg')}<h2>${e} ${o.role === 'ok' ? 'C\'était un fidèle… 😬' : r + ' démasqué ! 🎉'}</h2>
          ${o.drawn ? '<p class="muted">Encore une égalité au second vote : le sort a tranché.</p>' : o.second ? '<p class="muted">Départagé au second vote.</p>' : ''}
          ${o.role === 'blank' && g.guess ? `<p class="muted">Sa proposition : « ${esc(g.guess)} » ❌</p>` : ''}</div>
        ${leftCard(g)}
        <div class="card"><h2>Les votes</h2>${votesHtml(o.votes)}</div>
        ${UI.hostButton('Tour suivant')}`;
    },

    reveal(S, g) {
      const w = g.result.winner;
      const title = w === 'ok' ? 'Les fidèles gagnent ! 🎉' : w === 'imp' ? 'Les imposteurs gagnent ! 🥸' : `${name(g.lastOut.pid)} vole la victoire ! 🧠`;
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Manche ${g.round} / ${g.totalRounds}`, title)}
        <div class="card center reveal"><div class="if-words"><div><div class="muted">🤝 Le mot</div><b>${esc(g.word)}</b></div><div><div class="muted">🥸 Mot infiltré</div><b>${esc(g.near)}</b></div></div>
          ${g.guess ? `<p class="muted" style="margin-bottom:0">Proposition du joueur sans mot : « ${esc(g.guess)} » ${w === 'blank' ? '✅' : '❌'}</p>` : ''}</div>
        <div class="card"><h2>Qui était qui ?</h2>${['blank', 'inf', 'ok'].flatMap((r) => g.participants.filter((id) => g.roles[id] === r && P(id))).map((id) => `<div class="score">${av(P(id))}<span class="n">${name(id)}${g.alive.includes(id) ? '' : ' <small class="muted">· éliminé(e)</small>'}</span><span>${ROLE[g.roles[id]].join(' ')}</span></div>`).join('')}</div>
        ${g.lastOut ? `<div class="card"><h2>Le dernier vote</h2>${votesHtml(g.lastOut.votes, g.roles)}</div>` : ''}
        <p class="center white">🤫 Les scores sont dévoilés à la fin de la partie.</p>
        ${UI.hostButton(g.round >= g.totalRounds ? 'Voir le podium 🏆' : 'Manche suivante')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  // ─── Écran partagé : la table 3D occupe toute l'image, avec un simple titre en haut ───
  // Les indices, les votes puis les rôles s'affichent au-dessus des personnages (public/infiltres/ecran.js). Si la 3D ne démarre pas, on garde les cartes.
  const plein = (S, g) => !!S.spectator && !['intro', 'end'].includes(g.phase) && !window.SALLE?.echec;
  const hud = (g, titre, bas = '') => `<div class="if-tv"><small>${step(g)}</small><b>${titre}</b><div class="if-tv-bas">${bas}</div></div>`;
  function grandEcran(S, g) {
    const suite = P(S.hostId) ? `<span class="pill">${name(S.hostId)} lance la suite</span>` : '';
    if (enScene(g)) return hud(g, '');
    if (g.phase === 'clues') return hud(g, `Au tour de ${name(g.speaker)} ${g.oral ? '🎤' : '✍️'}`, leftCard(g));
    if (g.phase === 'vote') {
      const n = {}; for (const t of Object.values(g.firstVotes || {})) n[t] = (n[t] || 0) + 1;
      return hud(g, g.among ? `Égalité entre ${g.among.map(name).join(' et ')} : on revote ! ⚖️` : 'Discutez… puis votez ! 🗳️', `<span data-live="count"></span>${g.among ? `<span class="pill">Premier vote : ${g.among.map((id) => `${name(id)} ${n[id] || 0}`).join(' · ')}</span>` : leftCard(g)}`);
    }
    if (g.phase === 'guess') return hud(g, `Dernière chance pour ${name(g.lastOut.pid)}…`, '<span class="pill">Si le mot est trouvé, la victoire est volée. Ne dites rien ! 🤫</span>');
    if (g.phase === 'out') {
      const o = g.lastOut, [e] = ROLE[o.role];
      return hud(g, `${name(o.pid)} : ${o.role === 'ok' ? `c'était un fidèle… ${e}` : `${o.role === 'inf' ? 'infiltré démasqué' : 'c\'était le joueur sans mot'} ! ${e}`}`, `${o.drawn ? '<span class="pill">Encore une égalité : le sort a tranché</span>' : ''}${o.role === 'blank' && g.guess ? `<span class="pill">Sa proposition : « ${esc(g.guess)} » ❌</span>` : ''}${leftCard(g)}${suite}`);
    }
    const w = g.result.winner;
    return hud(g, w === 'ok' ? 'Les fidèles gagnent ! 🎉' : w === 'imp' ? 'Les imposteurs gagnent ! 🥸' : `${name(g.lastOut.pid)} vole la victoire ! 🧠`,
      `<span class="pill if-mot">🤝 Le mot : <b>${esc(g.word)}</b></span><span class="pill if-mot">🥸 Mot infiltré : <b>${esc(g.near)}</b></span>${g.guess ? `<span class="pill">Mot proposé : « ${esc(g.guess)} » ${w === 'blank' ? '✅' : '❌'}</span>` : ''}${suite}`);
  }

  const GAME = {
    rules: () => `<ol class="rules">
        <li>Les <b>fidèles</b> 🤝 ont tous le même mot. Les <b>infiltrés</b> 🥸 ont un mot <b>proche</b> (café / thé)… et <b>ne savent pas</b> qu'ils sont infiltrés !</li>
        <li>Un joueur est <b>sans mot</b> ❓ : lui le sait, et doit faire semblant.</li>
        <li>Chacun donne <b>un indice</b>, puis on vote pour <b>éliminer</b> quelqu'un. Son rôle est révélé, et on recommence.</li>
        <li>Les fidèles gagnent si tous les imposteurs sont éliminés. Les imposteurs gagnent s'il ne reste <b>qu'un seul fidèle</b>.</li>
        <li>Éliminé, le joueur sans mot peut <b>voler la victoire</b> en devinant le mot.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">4–5 joueurs : <b>1</b> infiltré · 6–7 : <b>2</b> · 8 : <b>3</b> (toujours 1 joueur sans mot)<br>
      Victoire des fidèles : <b>+100</b> · des imposteurs : <b>+150</b> · mot deviné : <b>+200</b> · imposteur bien flairé : <b>+20</b></div>`,
    // l'écran partagé ne montre jamais de mot avant la fin de la manche
    tv: (S, g) => {
      if (plein(S, g)) return grandEcran(S, g);
      if (enScene(g)) return attente(S, g);
      if (g.phase === 'clues') return `${UI.header(g.round, g.totalRounds, step(g), `Au tour de ${name(g.speaker)} ${g.oral ? '🎤' : '✍️'}`)}${leftCard(g)}${cluesCard()}`;
      if (g.phase === 'vote') return `${UI.header(g.round, g.totalRounds, `${step(g)} · Vote`, g.among ? `Égalité entre ${g.among.map(name).join(' et ')} : on revote ! ⚖️` : 'Discutez… puis votez ! 🗳️')}${tieCard(g)}${leftCard(g)}<p class="center white tv-big" data-live="count"></p>${cluesCard()}`;
      return null;
    },
    key: (S, g) => [g.phase, g.round, g.tour, g.speaker, g.myVote, (g.among || []).join(','), enScene(g), plein(S, g)].join('|'),
    screen: (S, g) => (enScene(g) ? attente(S, g) : screens[g.phase](S, g)),
    onState: (S, g) => { suivre(S, g); document.body.classList.toggle('if-plein', plein(S, g)); if (MANETTE.salle(S)) MANETTE.charger(['glisse', 'pose', 'coeur', 'souffle', 'juste', 'dommage', 'tombe', 'fanfare', 'hourra']); },
    // pour la table 3D (public/infiltres/) : uniquement ce que tout le monde voit. Jamais « mon mot » ni « je n'ai pas de mot ».
    scene: (S, g) => ({
      phase: g.phase, manche: g.round, tour: g.tour, participants: g.participants, parle: g.speaker || null, egalite: g.phase === 'vote' ? g.among || [] : [], sorties: (g.outs || []).map((o) => ({ pid: o.pid, role: o.role })),
      indices: g.clues || [], indice: (g.clues || []).at(-1) || null, dernier: g.lastOut || null, show: g.show && vu ? { n: g.show.n, out: g.show.out / 1000, fin: g.show.fin / 1000, t0: vu.t0 } : null,
      final: g.phase === 'reveal' ? { roles: g.roles, mot: g.word, proche: g.near, gagnant: g.result.winner, vivants: g.alive } : null, maitre: MANETTE.maitre(S), son: (n, v, k, d) => { if (MANETTE.salle(S)) MANETTE.joue(n, v, k, d); },
    }),
    live: { clues: (S, g) => cluesHtml(g), count: (S, g) => `<span class="pill">🗳️ ${g.voted} / ${g.needed} votes</span>` },
    bind: (S, g, root) => {
      const field = (id, btn, type) => {
        const el = root.querySelector(id); if (!el) return;
        const go = () => UI.send(type, el.value);
        el.focus(); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        root.querySelector(btn).addEventListener('click', go);
      };
      field('#if-clue', '[data-clue]', 'clue');
      field('#if-guess', '[data-guess]', 'guess');
      root.querySelector('[data-said]')?.addEventListener('click', () => UI.send('clue', ''));
      root.querySelectorAll('[data-vote]').forEach((b) => b.addEventListener('click', () => UI.send('vote', b.dataset.vote)));
    },
  };
  UI.registerGame('infiltres', GAME);
})();
