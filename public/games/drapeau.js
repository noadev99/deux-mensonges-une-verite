// 🚩 La Course au drapeau — ce fichier relie le salon à la plage en 3D (public/plage/), chargée seulement quand on joue.
// Le téléphone mesure les secousses gauche-droite (public/plage/secousse.js) et envoie leur énergie ; le serveur calcule la course.
// Écran partagé : la 3D s'affiche dessus et les téléphones sont des manettes. Sans écran, chaque téléphone affiche la course lui-même (vue « ici »).
// Pas de capteur (ordi, autorisation refusée) ? On peut taper très vite sur un gros bouton.
(() => {
  const { esc, P, av, name } = UI;
  const { tone, noise, colorOf, joue: jouer, salle } = MANETTE;

  // ═══ Capteur de secousses ═══
  const motion = { on: false, events: 0, denied: false }; let S3 = null, enAttente = 0;
  let racing = false, goAt = 0, tape = 0, tapLevel = 0;
  const preparer = () => { if (!S3) import('/plage/secousse.js').then((m) => { S3 ||= m.creerSecousse(); }).catch(() => {}); };
  function onMotion(e) {
    const a = e.accelerationIncludingGravity, n = e.acceleration;
    if (!a || a.x == null) return;
    motion.events++; if (!S3) return;
    S3.maj([a.x, a.y, a.z], n && n.x != null ? [n.x, n.y, n.z] : null, performance.now());
    if (!racing || Date.now() < goAt) S3.vider();
  }
  // on écoute tout de suite : sur Android les mesures arrivent sans rien demander
  if (window.DeviceMotionEvent) window.addEventListener('devicemotion', onMotion);
  const askable = () => !!window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function';
  function enableMotion() {
    // iPhone : il faut une autorisation, demandée lors d'un appui
    if (!askable() || motion.on) return Promise.resolve(true);
    return DeviceMotionEvent.requestPermission()
      .then((r) => { motion.on = r === 'granted'; motion.denied = !motion.on; return motion.on; })
      .catch(() => false);
  }
  const hasSensor = () => motion.events > 5;
  const needsPermission = () => askable() && !motion.on && !motion.denied && !hasSensor();
  // envoi au serveur 10 fois par seconde
  setInterval(() => {
    if (!racing || Date.now() < goAt) { enAttente = 0; return; }
    const e = (S3 ? S3.vider() : 0) + enAttente; enAttente = 0;
    if (e > 0.05) UI.send('shake', Math.round(e * 100) / 100);
  }, 100);

  // ═══ Bruitages : sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés ═══
  const ENREGISTRES = ['bip', 'sifflet', 'tour', 'dommage', 'foule', 'hourra', 'bravo', 'gagne', 'fanfare', 'bonk', 'pose', 'explosion', 'klaxon'];
  let dernierCri = 0, dernierPas = 0;
  const SONS = {
    bip: () => jouer('bip', 0.5) || tone(660, 0.16, 'square', 0.1), go: () => { if (jouer('sifflet', 0.55)) return; tone(880, 0.12, 'square', 0.1); tone(1320, 0.35, 'square', 0.1, 0, 0.12); },
    manche: () => jouer('gagne', 0.35) || [392, 494, 587, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, 0, i * 0.1)),
    foule: (actif) => { MANETTE.fond('foule', 0.14, actif); },
    // la foule encourage : cris, et des claquements de mains en rythme
    encourager: (fort) => { const n = Date.now(); if (!fort && n - dernierCri < 2600) return; dernierCri = n; jouer(Math.random() < 0.5 ? 'hourra' : 'bravo', fort ? 0.5 : 0.24, 0.92 + Math.random() * 0.2); for (let i = 0; i < 5; i++) setTimeout(() => noise(0.05, fort ? 0.2 : 0.1, 1700), [0, 260, 520, 650, 780][i]); },
    pas: (v) => { const n = performance.now(); if (n - dernierPas < 90) return; dernierPas = n; noise(0.07, 0.05 + v * 0.1, 900 + v * 700, -500); },
    pris: () => { jouer('bonk', 0.6) || tone(180, 0.3, 'square', 0.2, -90); jouer('dommage', 0.4); }, reception: () => jouer('pose', 0.4) || noise(0.1, 0.25, 400),
    feu: (l) => { if (l === 2) jouer('sifflet', 0.6) || tone(300, 0.4, 'square', 0.14); else if (l === 0) jouer('tour', 0.55) || tone(900, 0.2, 'square', 0.1); else tone(560, 0.1, 'square', 0.07); },
    drapeau: () => { jouer('foule', 0.7); tone(520, 0.5, 'triangle', 0.16, 900); }, arrive: () => jouer('tour', 0.35) || tone(880, 0.2, 'triangle', 0.12),
    victoire: () => { jouer('fanfare', 0.55) || [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, 0, i * 0.13)); jouer('hourra', 0.55); },
    artifice: () => { noise(0.5, 0.16, 900, -750); tone(150, 0.3, 'sine', 0.16, -90); },
  };
  VOIX.brancher('drapeau', SONS, { go: 'go', pris: 'pris' });

  // ═══ Personnages : la bouille du joueur, avec quatre expressions (comme dans « Gare aux rondins ») ═══
  const INK = '#1a0f2e', svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="3 6 34 30" preserveAspectRatio="none" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${c}</svg>`;
  const YEUX = { peur: '<circle cx="14" cy="16" r="5" fill="#fff"/><circle cx="26" cy="16" r="5" fill="#fff"/><circle cx="14" cy="16" r="1.5" fill="#1a0f2e"/><circle cx="26" cy="16" r="1.5" fill="#1a0f2e"/><path d="M9 9.5l5-1.5M31 9.5l-5-1.5"/>', ko: '<path d="M10.5 13l6 6M16.5 13l-6 6M23.5 13l6 6M29.5 13l-6 6" stroke-width="2.6"/>', joie: '<path d="M10 18q4-5.5 8 0M22 18q4-5.5 8 0" stroke-width="2.6"/>' };
  const BOUCHES = { peur: '<ellipse cx="20" cy="27.5" rx="3.6" ry="4" fill="#1a0f2e"/>', ko: '<path d="M14 28q2-3 4 0t4 0 4 0"/>', joie: '<path d="M12.5 23.5q7.5 11 15 0z" fill="#1a0f2e"/><path d="M17 29q3-2 6 0" stroke="#ff6fa3" stroke-width="2.6"/>' };
  function visages(l) { const { EYES, MOUTHS, EXTRAS } = ICONS.parts, x = [1, 4, 6].includes(l.acc) ? EXTRAS[l.acc] : '', r = { normal: svg(x + EYES[l.eyes] + MOUTHS[l.mouth]) }; for (const k of ['peur', 'ko', 'joie']) r[k] = svg(x + YEUX[k] + BOUCHES[k]); return r; }
  function qui(id) { const p = P(id); if (!p) return null; const l = PERSO.norm(p.look || { col: 5 }); return { nom: p.name, couleur: colorOf(id), accessoire: l.acc, visages: visages(l), tete: av(p, 'sm') }; }

  // ═══ La scène 3D : sur l'écran partagé, ou sur le téléphone s'il n'y en a pas ═══
  let jeu = null, enCharge = false, erreur3d = false, attente = [];
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); };
  const enPartie = () => { const S = UI.state; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'drapeau' && S.game?.phase === 'race'); };
  document.addEventListener('pointerdown', () => { if (UI.state?.gameId === 'drapeau' && ici()) MANETTE.audio(); });
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `rd-ecran pl-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="rd-hud"></div><div class="rd-charge"><b>La Course au drapeau</b><span>On ratisse le sable…</span></div>'; document.body.append(boite);
    try {
      const { creerPlage3D } = await import('/plage/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerPlage3D({ scene: boite, sons: SONS, actif: enPartie, moi: tel ? UI.state.you : null, quality: q == null ? (tel ? 1 : undefined) : Number(q), joueur: qui, esc }); window.__plage = jeu;
      if (enPartie()) { jeu.maj(UI.state.game); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.rd-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.rd-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.refresh?.(); }
    enCharge = false; vueIci();
  }
  UI.on('plage', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { attente.push(m); if (attente.length > 80) attente.shift(); } if (erreur3d) secours(m); });
  function vueIci() { document.body.classList.toggle('plageici', ici() && enPartie()); if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); } }

  // ═══ Secours si la 3D ne démarre pas : une piste simple, vue de côté ═══
  const pct = (g, d) => Math.min(1, (d || 0) / g.mode.len).toFixed(3);
  const lanes = (g, big) => `<div class="dr-lanes ${g.mode.id === 'mat' ? 'mat' : ''} ${big ? 'big' : ''}">${g.players.filter(P).map((id) => `<div class="dr-lane" style="--c:${colorOf(id)}"><span class="dr-goal">🚩</span><span class="dr-runner" data-id="${esc(id)}" style="--k:${pct(g, g.image?.[2 + g.players.indexOf(id)]?.[0])}">${av(P(id), big ? '' : 'sm')}<i class="dr-fx"></i></span><b class="dr-name">${name(id)}</b></div>`).join('')}</div>`;
  const lightHtml = (g) => (g.light ? `<div class="dr-light ${g.light}"><i></i><i></i><i></i></div>` : '');
  function secours(m) { const g = UI.state?.game; if (!g?.players || g.phase !== 'race' || m.k !== g.cle) return; document.querySelectorAll('.dr-runner[data-id]').forEach((el) => { const r = m.i[2 + g.players.indexOf(el.dataset.id)]; if (!r) return; el.style.setProperty('--k', pct(g, r[0])); el.classList.toggle('fast', r[1] > 4); el.classList.toggle('caught', r[3] === 2); el.classList.toggle('done', r[3] === 1); }); }

  const RULES = `<div class="rg-rules">
      <div><span class="rg-ico">📳</span><b>Gauche, droite !</b><small>secoue ton téléphone : plus c'est rapide, plus tu accélères</small></div>
      <div><span class="rg-ico">🚦</span><b>Feu rouge</b><small>au rouge, on s'arrête net… sinon retour au départ !</small></div>
      <div><span class="rg-ico">🧗</span><b>Le mât</b><small>si tu t'arrêtes, tu glisses vers le bas</small></div>
      <div><span class="rg-ico">✋</span><b>Tiens bien</b><small>ton téléphone, et fais de la place autour de toi</small></div>
    </div>`;
  const sensorCard = () => {
    if (needsPermission()) return `<button class="big dr-perm" data-perm>📳 Activer le capteur de secousses</button>`;
    if (motion.denied) return `<p class="muted center">Capteur refusé : tu joueras en tapant très vite sur l'écran.</p>`;
    if (!window.DeviceMotionEvent) return `<p class="muted center">Pas de capteur sur cet appareil : tu joueras en tapant très vite sur l'écran.</p>`;
    return `<p class="center dr-ok">📳 Capteur prêt <span data-live="sensor"></span></p>`;
  };
  const ord = (n) => (n === 1 ? '1er' : `${n}ᵉ`);

  const screens = {
    intro(S, g) {
      const list = g.modes.map((m, i) => `<span class="dr-mode">${i + 1}. ${m.emoji} ${esc(m.name)}</span>`).join('');
      if (S.spectator) {
        return `<div class="rg-title"><span class="rg-art" style="background:#3fbf8f">${ICONS.game('drapeau')}</span><div><h1>La Course au drapeau</h1><p class="white">Tous à la plage : secouez vos téléphones de gauche à droite !</p></div></div>
          ${RULES}<div class="dr-modes">${list}</div>
          <p class="center white tv-big">${name(S.hostId)} lance la course depuis son téléphone 📱</p>`;
      }
      return `<div class="phase"><div class="step">${g.totalRounds} manches</div><div class="t">La Course au drapeau 🚩</div></div>
        <div class="card center keep">${RULES}<div class="dr-modes">${list}</div>${sensorCard()}</div>
        <p class="center muted">On commence par un <b>entraînement</b> pour essayer de secouer.</p>
        ${UI.hostButton('Entraînement 🎯')}`;
    },

    race(S, g) {
      const head = `<div class="dr-head"><span class="dr-mtitle">${g.mode.emoji} ${esc(g.mode.name)}</span><span class="muted">${g.practice ? 'rien ne compte' : `Manche ${g.round}/${g.totalRounds}`}</span></div>`;
      if (S.spectator) {
        const b = g.practice ? MANETTE.practiceBanner('Secouez vos téléphones de gauche à droite pour accélérer. Appuyez sur « Je suis prêt » quand vous avez compris.') : '';
        return erreur3d ? `<div class="dr-tv">${b || head.replace('muted', 'white')}<p class="white center">${esc(g.mode.hint)}</p><div class="dr-stage">${lightHtml(g)}${lanes(g, true)}<div class="dr-count" data-count></div></div></div>` : `<div class="rd-tv">${b}</div>`;
      }
      if (g.me === 'wait') return `${head}<div class="card center"><p>⏳ Tu courras à la prochaine manche !</p></div>`;
      const tap = !hasSensor() && !needsPermission();
      return `<div class="dr-phone pl-tel ${g.me}" style="--pc:${colorOf(S.you)}">
          <div class="pl-haut">${head}<p class="center pl-aide">${esc(g.mode.hint)}</p></div>
          <div class="dr-stage">${lightHtml(g)}<div class="dr-count" data-count></div>
          ${needsPermission() ? '<button class="big dr-perm" data-perm>📳 Activer le capteur</button>' : ''}
          <button class="dr-zone ${tap ? 'tap' : ''}" data-tap>
            <span class="pl-geste"><i>◀</i><span class="dr-phone-ico">📱</span><i>▶</i></span>
            <b data-live="cta"></b>
            <span class="dr-meter"><i data-meter></i></span>
            <small data-astuce>${tap ? 'Pas de capteur : tape le plus vite possible ici !' : 'De gauche à droite, le plus vite possible'}</small>
            <span class="pl-rang" data-live="rang"></span>
          </button></div>
          ${g.practice ? `<div class="center pl-pret">${MANETTE.readyBtn(S, g)}</div>` : ''}
          ${erreur3d && !S.tv ? lanes(g) : ''}
        </div>
        ${UI.isHost() ? `<div class="center pl-hote"><a class="link" data-host-action="next">${g.practice ? 'Passer l\'entraînement' : 'Arrêter la manche'}</a></div>` : ''}`;
    },

    roundEnd(S, g) {
      const r = g.result;
      const last = g.round >= g.totalRounds;
      const win = r.finished[0];
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Manche ${g.round} sur ${g.totalRounds} · ${g.mode.emoji} ${esc(g.mode.name)}`, win ? `${name(win)} attrape le drapeau ! 🚩` : 'Personne n\'a atteint le drapeau 😅')}
        <div class="card"><h2>Arrivée</h2>
          ${r.ranking.filter(P).map((id, i) => `<div class="score"><b>${i + 1}</b>${av(P(id))}<span class="n">${name(id)} <small class="muted">· ${r.times[id] ? (r.times[id] / 1000).toFixed(2).replace('.', ',') + ' s' : Math.round((r.pos[id] / g.mode.len) * 100) + ' % du parcours'}</small></span>${r.gains[id] ? `<span class="plus">+${r.gains[id].total}</span>` : ''}</div>`).join('')}</div>
        <div class="card"><h2>Total</h2>${UI.scoreboard(g.scores)}</div>
        ${UI.hostButton(last ? 'Voir le podium 🏆' : 'Manche suivante 🚩')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  // ═══ Le téléphone : compte à rebours, jauge, dessin qui suit la main ═══
  let raf = 0, cur = null, goCle = -1;
  const bruit = { phase: '', effort: 0, moi: null, arrives: 0 };
  function bruits(S, g) {
    MANETTE.charger([...(salle(S) ? ENREGISTRES : []), ...(S.spectator ? [] : ['effort1', 'effort2', 'effort3', 'souffle'])]);
    const b = bruit, neuf = g.phase !== b.phase;
    if (!neuf && g.me === 'done' && b.moi === 'race') jouer('souffle', 0.6);
    if (neuf && b.phase && salle(S)) { if (g.phase === 'roundEnd') jouer('gagne', 0.5); if (g.phase === 'end') MANETTE.podium(); }
    Object.assign(b, { phase: g.phase, moi: g.me });
  }
  function anim() {
    raf = 0;
    if (!cur || cur.phase !== 'race') return;
    const left = goAt - Date.now(), voir3d = ici();
    document.querySelectorAll('[data-count]').forEach((el) => {
      const txt = voir3d ? '' : left > 3000 ? '' : left > 0 ? String(Math.ceil(left / 1000)) : left > -900 ? 'SECOUE !' : '';
      if (el.textContent !== txt) { el.textContent = txt; el.classList.toggle('go', left <= 0); }
    });
    const meter = document.querySelector('[data-meter]');
    if (meter) {
      const cap = hasSensor() && S3, lvl = Math.min(1, Math.max(cap ? S3.force * 1.15 : 0, tapLevel / 7));
      if (racing && left <= 0 && lvl > 0.6 && Date.now() > bruit.effort) { bruit.effort = Date.now() + 1300 + Math.random() * 1500; jouer(['effort1', 'effort2', 'effort3', 'effort2'][Math.floor(Math.random() * 4)], 0.25 + lvl * 0.2); }
      meter.style.width = `${Math.round(lvl * 100)}%`;
      const ico = document.querySelector('.pl-geste .dr-phone-ico');
      if (ico) { ico.style.transform = cap && lvl > 0.08 ? `translateX(${S3.cote * (8 + lvl * 22)}px) rotate(${S3.cote * (6 + lvl * 16)}deg)` : ''; ico.classList.toggle('demo', !cap || lvl <= 0.08); }
      const a = document.querySelector('[data-astuce]'); if (a && cap) { const x = S3.vertical && lvl > 0.1 ? '↔ De gauche à droite, pas de haut en bas !' : 'De gauche à droite, le plus vite possible'; if (a.textContent !== x) a.textContent = x; }
    }
    tapLevel *= 0.95;
    raf = requestAnimationFrame(anim);
  }

  UI.registerGame('drapeau', {
    rules: () => `
      <ol class="rules">
        <li>Ton personnage court tout seul sur la plage. <b>Secoue ton téléphone de gauche à droite</b> : plus tu secoues vite et fort, plus il accélère.</li>
        <li>Le premier qui <b>attrape le drapeau</b> 🚩 gagne la manche. Les autres continuent quelques secondes pour les places.</li>
        <li>3 manches : 🏃 <b>le sprint</b>, 🚦 <b>feu rouge, feu vert</b> (au rouge, si tu secoues, retour au départ !) et 🧗 <b>le mât savonné</b> (si tu t'arrêtes, tu glisses).</li>
        <li>Pas de capteur ? Tape très vite sur le gros bouton. Tiens bien ton téléphone et fais de la place autour de toi !</li>
      </ol>
      <div class="muted" style="font-size:.92rem">Points par manche : 8, 5, 3, 2, 1 selon l'ordre d'arrivée (puis selon l'avancée)</div>`,

    key: (S, g) => [g.phase, g.round, g.practice, erreur3d, S.spectator ? '' : g.me, S.spectator ? '' : MANETTE.isReady(g, S.you), needsPermission(), motion.denied, hasSensor()].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),

    onState: (S, g) => {
      cur = g; bruits(S, g); if (!S.spectator) preparer();
      racing = g.phase === 'race' && g.me === 'race';
      if (g.phase === 'race') {
        // heure du départ : fixée une fois par manche (après le départ, le serveur envoie 0)
        if (g.goIn > 0) { goAt = Date.now() + g.goIn; goCle = g.cle; }
        else if (goCle !== g.cle) { goAt = Date.now() - 5000; goCle = g.cle; }
        document.querySelectorAll('.dr-light').forEach((el) => { el.className = `dr-light ${g.light || ''}`; });
        document.body.classList.toggle('pl-stop', !S.spectator && g.light === 'red' && racing);
        if (!raf) raf = requestAnimationFrame(anim);
      } else { S3?.vider(); document.body.classList.remove('pl-stop'); }
      vueIci();
      if (g.phase === 'intro' && (S.spectator || ici())) import('/plage/ecran.js').catch(() => {});   // la 3D se télécharge pendant la lecture des règles
    },

    live: {
      ready: (S, g) => MANETTE.readyChips(g),
      sensor: () => (hasSensor() ? '✅' : '(secoue pour tester)'),
      rang: (S, g) => { const n = (g.ordre || []).indexOf(S.you) + 1; return g.practice || !n || g.ordre.length < 2 || g.goIn > 0 ? '' : `<b>${ord(n)}</b> sur ${g.ordre.length}`; },
      cta: (S, g) => (g.me === 'done' ? (g.finished[0] === S.you ? '🚩 Tu as le drapeau !' : `Arrivé ${ord(g.finished.indexOf(S.you) + 1)} !`)
        : g.caught.includes(S.you) ? '🚨 Retour au départ !' : g.light === 'red' ? '✋ STOP !' : g.mode.id === 'mat' ? 'GRIMPE !' : 'SECOUE !'),
    },

    bind: (S, g, root) => {
      root.querySelectorAll('[data-perm]').forEach((b) => b.addEventListener('click', () => enableMotion().then(() => UI.refresh())));
      const zone = root.querySelector('[data-tap]');
      if (zone) {
        zone.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (needsPermission()) enableMotion().then(() => UI.refresh());
          if (!racing || Date.now() < goAt) return;
          enAttente += hasSensor() ? 0.6 : 2.4;     // taper rapporte moins que secouer
          tapLevel = Math.min(8, tapLevel + 1.2);
          navigator.vibrate?.(8);
        });
      }
      // le capteur se vérifie tout seul : on redessine quand il commence à répondre
      if (!hasSensor() && motion.on) setTimeout(() => hasSensor() && UI.refresh(), 1500);
    },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'drapeau') { racing = false; document.body.classList.remove('pl-stop'); vueIci(); } });
})();
