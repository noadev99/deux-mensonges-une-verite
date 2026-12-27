// 💣 Le Démineur — la bombe et le manuel découpé entre les joueurs.
// La cave en 3D (public/demineur/) s'affiche sur l'écran partagé, ou sur les téléphones s'il n'y en a pas ; elle rejoue les gestes validés par le serveur.
// Le téléphone garde ses commandes : un module à la fois, et les fiches du joueur.
(() => {
  const { esc, P, av, name } = UI;

  let tab = 'bomb';          // téléphone : onglet affiché (bombe / manuel)
  let sel = null;            // module ouvert sur le téléphone
  let armed = null;          // câble sélectionné (il faut toucher deux fois pour couper)
  let recvAt = 0, cur = null, offset = 0, raf = 0;

  const LAMP = { rouge: '#ff4d4d', verte: '#3fdf8f', bleue: '#4fa3ff', éteinte: '#3b3450' };
  const WIRE = { rouge: '#e8383d', bleu: '#3d7bff', jaune: '#ffd23d', vert: '#2fbf5f', noir: '#1a0f2e', blanc: '#f4f1ea' };
  const BTN = { rouge: '#ff4d4d', bleu: '#4fa3ff', jaune: '#ffd23d', vert: '#3fdf8f', blanc: '#f4f1ea' };
  const THERMO = { rouge: '#ff6b6b', bleu: '#5aa9ff', vert: '#4fd18b', jaune: '#ffd23d' };

  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // Horloge du serveur : mesurée par aller-retour (le plus court fait foi). Un message lu en retard, téléphone figé un instant, ne décale donc plus le chrono.
  let hor = { cle: '', rtt: Infinity, max: -Infinity };
  function regler(g) {
    if (hor.cle !== g.cle) { const h = hor = { cle: g.cle, rtt: Infinity, max: -Infinity }; for (let i = 0; i < 6; i++) setTimeout(() => { if (hor !== h) return; const a = Date.now(); UI.emit('echo', (s) => { const b = Date.now(); if (b - a < h.rtt) { h.rtt = b - a; offset = s - (a + b) / 2; } }); }, [0, 250, 700, 1500, 4000, 9000][i]); }
    hor.max = Math.max(hor.max, g.now - Date.now()); if (hor.rtt === Infinity) offset = hor.max;
  }
  const timeLeft = () => (cur?.bomb ? Math.max(0, cur.bomb.rem - (Date.now() + offset - cur.now) * cur.bomb.rate) : 0);
  const thermoValue = (m) => { const { seq, period, t0 } = m.pub; const k = Math.floor((Date.now() + offset - t0) / period); return seq[((k % seq.length) + seq.length) % seq.length]; };

  // ═══ Bandeau de la bombe : chrono, erreurs, numéro de série, piles, lampe ═══
  // règle spéciale et piège : en entier, ou résumés en une ligne sur le téléphone pour laisser la place aux commandes
  const regles = (b) => `${b.trio ? `<div class="dm-trio">${b.trio.emoji} <b>Règle à 3 : ${esc(b.trio.name)}</b> — ${esc(b.trio.desc)}${b.trio.captain ? `<br>🧑‍✈️ Capitaine : <b>${name(b.trio.captain)}</b>` : ''}${b.trio.mute ? `<br>🤐 Muet : <b>${name(b.trio.mute)}</b>` : ''}</div>` : ''}${b.twist ? `<div class="dm-twist">${b.twist.emoji} <b>Piège : ${esc(b.twist.name)}</b> — ${esc(b.twist.desc)}</div>` : ''}`;
  const resume = (b) => (b.trio || b.twist ? `<div class="dm-resume">${b.trio ? `<span>${b.trio.emoji} ${esc(b.trio.name)}${b.trio.captain || b.trio.mute ? ` : ${name(b.trio.captain || b.trio.mute)}` : ''}</span>` : ''}${b.twist ? `<span>${b.twist.emoji} ${esc(b.twist.name)}</span>` : ''}</div>` : '');
  function bombHead(b, big, court) {
    const rem = cur?.bomb === b ? timeLeft() : b.rem;      // l'heure exacte, même si l'écran est redessiné entre deux nouvelles du serveur
    return `<div class="dm-head ${big ? 'big' : ''}">
      <div class="dm-timer ${b.rate > 1 ? 'fast' : ''}" data-timer>${b.twist?.id === 'masque' && rem > 30000 ? '??:??' : fmt(rem)}</div>
      <div class="dm-strikes">${Array.from({ length: b.maxStrikes }, (_, i) => `<span class="${i < b.strikes ? 'on' : ''}">✖</span>`).join('')}</div>
      <div class="dm-props">
        <span class="dm-serial" title="Numéro de série">N° ${esc(b.serial)}</span>
        <span class="dm-piles" title="Piles">${b.piles ? '🔋'.repeat(b.piles) : '<i>aucune pile</i>'}</span>
        <span class="dm-lamp" title="Lampe"><i style="background:${LAMP[b.lamp]}"></i>lampe ${esc(b.lamp)}</span>
      </div>
    </div>${court ? resume(b) : regles(b)}`;
  }

  // ═══ Modules ═══
  // règles à 3 : qui a le droit de toucher ce module ?
  function canTouch(m) {
    const t = cur?.bomb?.trio, you = UI.state?.you;
    if (!t) return true;
    if (t.id === 'capitaine') return you === t.captain;
    if (t.id === 'proprio') return !m.owner || m.owner === you;
    if (t.id === 'relais') return cur.bomb.modules.find((x) => !x.solved)?.label === m.label;
    return true;
  }
  function moduleHtml(m, live) {
    const dis = live && canTouch(m) ? '' : 'disabled';
    const lab = `<div class="dm-mhead"><b>${m.label}</b><span>${esc(m.name)}</span>${m.owner && P(m.owner) ? `<span class="dm-owner">🔒 ${name(m.owner)}</span>` : ''}</div>`;
    const cls = m.hard ? 'dm-mod hard' : 'dm-mod';
    if (m.solved) return `<div class="dm-mod solved">${lab}<div class="dm-ok">✅ Désamorcé${m.by && P(m.by) ? ` par ${name(m.by)}` : ''}</div></div>`;
    let body = '';
    if (m.type === 'wires') {
      body = `<div class="dm-wires">${m.pub.list.map((w, i) => `
        <button class="dm-wire ${w.cut ? 'cut' : ''} ${armed === `${m.label}${i}` ? 'armed' : ''}" data-cut="${m.label}|${i}" ${dis || (w.cut ? 'disabled' : '')}>
          <span class="dm-wn">${i + 1}</span>
          <span class="dm-wl ${w.s ? 'striped' : ''}" style="--w:${WIRE[w.c]}"></span>
          <span class="dm-wc">${w.cut ? '✂️ coupé' : armed === `${m.label}${i}` ? 'Couper ?' : '✂️'}</span>
        </button>`).join('')}</div>`;
    } else if (m.type === 'dial') {
      body = `<div class="dm-dial"><button class="alt" data-dial="${m.label}|-1" ${dis}>◀</button><span class="dm-digit">${m.pub.value}</span><button class="alt" data-dial="${m.label}|1" ${dis}>▶</button></div>
        <button class="dm-validate" data-ok="${m.label}" ${dis}>Valider</button>`;
    } else if (m.type === 'symbols') {
      body = `<div class="dm-syms">${m.pub.glyphs.map((g, i) => {
        const k = m.pub.done.indexOf(i);
        return `<button class="dm-sym ${k >= 0 ? 'done' : ''}" data-sym="${m.label}|${i}" ${dis || (k >= 0 ? 'disabled' : '')}>${g}&#xFE0E;${k >= 0 ? `<small>${k + 1}</small>` : ''}</button>`;
      }).join('')}</div>`;
    } else if (m.type === 'thermo' && m.pub.mode === 'chrono') {
      body = `<div class="dm-thermo off" style="--t:${THERMO[m.pub.color]}"><span class="dm-tlabel">Thermostat ${esc(m.pub.color.toUpperCase())}</span><span class="dm-temp">--</span><span class="dm-unit">⏱️</span></div>
        <button class="dm-validate" data-ok="${m.label}" ${dis}>Valider maintenant</button>`;
    } else if (m.type === 'code') {
      const e = m.pub.entry;
      body = `<div class="dm-code">${[0, 1, 2, 3].map((k) => `<span>${e[k] ?? '·'}</span>`).join('')}</div>
        <div class="dm-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => `<button data-key="${m.label}|${d}" ${dis || (e.length >= 4 ? 'disabled' : '')}>${d}</button>`).join('')}<button class="alt" data-clear="${m.label}" ${dis}>Effacer</button></div>
        <button class="dm-validate" data-ok="${m.label}" ${dis}>Valider</button>`;
    } else if (m.type === 'button') {
      const taps = m.pub.mode === 'taps';
      body = `<div class="dm-bigbtn-wrap"><button class="dm-bigbtn" style="--b:${BTN[m.pub.color]}" data-press="${m.label}" ${dis}>${esc(m.pub.word)}</button>
        ${taps ? `<div class="dm-count">Appuis : <b>${m.pub.count}</b></div>` : ''}</div>
        ${taps ? `<div class="dm-row2"><button class="alt" data-clear="${m.label}" ${dis}>Recommencer</button><button class="dm-validate" data-ok="${m.label}" ${dis}>Valider</button></div>` : ''}`;
    } else if (m.type === 'arrows') {
      const e = m.pub.entry;
      body = `<div class="dm-code">${Array.from({ length: m.pub.len }, (_, k) => `<span>${e[k] ?? '·'}</span>`).join('')}</div>
        <div class="dm-arrows">${['⬆', '➡', '⬇', '⬅'].map((d) => `<button data-arrow="${m.label}|${d}" ${dis || (e.length >= m.pub.len ? 'disabled' : '')}>${d}&#xFE0E;</button>`).join('')}</div>
        <div class="dm-row2"><button class="alt" data-clear="${m.label}" ${dis}>Effacer</button><button class="dm-validate" data-ok="${m.label}" ${dis}>Valider</button></div>`;
    } else if (m.type === 'thermo') {
      body = `<div class="dm-thermo" style="--t:${THERMO[m.pub.color]}"><span class="dm-tlabel">Thermostat ${esc(m.pub.color.toUpperCase())}</span><span class="dm-temp" data-thermo="${m.label}">${thermoValue(m)}</span><span class="dm-unit">°</span></div>
        <button class="dm-validate" data-ok="${m.label}" ${dis}>Valider maintenant</button>`;
    } else if (m.type === 'switches') {
      body = `<div class="dm-sws">${m.pub.state.map((up, i) => `<button class="dm-sw ${up ? 'up' : ''}" data-sw="${m.label}|${i}" ${dis}><i></i><small>${i + 1}</small></button>`).join('')}</div>
        <button class="dm-validate" data-ok="${m.label}" ${dis}>Valider</button>`;
    }
    return `<div class="${cls}">${lab}${body}</div>`;
  }

  const bombHtml = (g, live, big) => `<div class="dm-bomb ${big ? 'big' : ''}">${bombHead(g.bomb, big)}<div class="dm-mods">${g.bomb.modules.map((m) => moduleHtml(m, live)).join('')}</div></div>`;

  const handHtml = (g) => (!g.hand.length ? '<div class="card center"><p>🧑‍✈️ Tu es le capitaine : aucune fiche ! Écoute les autres et agis.</p></div>' : '') + `<div class="dm-hand">${g.hand.map((c) => `<div class="dm-card"><div class="dm-ctitle">${esc(c.title)}</div><ul>${c.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}
    <p class="muted center" style="font-size:.85rem">Les autres ont les autres fiches : lisez-les à voix haute !</p></div>`;

  const logHtml = (g) => (g.log.length ? `<div class="dm-log">${g.log.map((e) => `<span class="${e.ok ? 'ok' : 'ko'}">${e.pid ? `${e.ok ? '✅' : '💥'} ${name(e.pid)} · ` : ''}${esc(e.what)}</span>`).join('')}</div>` : '');

  // ═══ Personnages : la bouille du joueur, avec quatre expressions (comme dans « Gare aux rondins ») ═══
  const { colorOf } = MANETTE;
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

  // ═══ La cave en 3D ═══
  let jeu = null, enCharge = false, erreur3d = false, attente = [], finA = 0, finCle = '';
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); };
  // l'explosion ou la victoire se regarde en entier avant les résultats
  const enFin = () => { const S = UI.state; return !erreur3d && S?.game?.phase === 'boom' && performance.now() < finA; };
  const enPartie = () => { const S = UI.state; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'demineur' && (S.game?.phase === 'bomb' ? S.game.me !== 'wait' || S.spectator || ici() : enFin())); };
  document.addEventListener('pointerdown', () => { if (UI.state?.gameId === 'demineur' && ici()) MANETTE.audio(); });
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `rd-ecran dm-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="rd-hud"></div><div class="rd-charge"><b>Le Démineur</b><span>On descend à la cave…</span></div>'; document.body.append(boite);
    try {
      const { creerCave3D } = await import('/demineur/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerCave3D({ scene: boite, sons: SONS, actif: enPartie, moi: tel ? UI.state.you : null, choix: () => (tab === 'bomb' ? sel : null), temps: timeLeft, degres: thermoValue, quality: q == null ? (tel ? 1 : undefined) : Number(q), joueur: qui, esc,
        texte: () => (cur?.bomb?.twist?.id === 'masque' && timeLeft() > 30000 ? '??:??' : fmt(timeLeft())), entete: (g) => (tel ? '' : `<span class="rg-round">Bombe ${g.round}/${g.totalRounds}</span>${bombHead(g.bomb)}`) }); window.__cave = jeu;
      if (enPartie()) { jeu.maj(UI.state.game); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.rd-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.rd-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast('La 3D ne démarre pas sur cet appareil : on joue avec la bombe dessinée 💣'); }
    enCharge = false; vueIci(); if (erreur3d) UI.refresh();
  }
  UI.on('demineur', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) attente.push(m); });
  function vueIci() { const on = ici() && enPartie(); document.body.classList.toggle('demici', on); document.body.classList.toggle('demfin', on && enFin()); document.body.classList.toggle('demfiches', on && !enFin() && tab === 'hand'); if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); } }

  // bruitages de la cave : sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés
  const { tone, noise } = MANETTE, hz = () => 0.94 + Math.random() * 0.12, LIGNE = [55, 55, 65.4, 55, 58.3, 55, 51.9, 49]; let gresille = false;
  const seul = () => MANETTE.maitre(UI.state);      // sans télé, un seul téléphone fait entendre les sons répétés
  const ronfler = () => { if (!gresille) { gresille = true; MANETTE.fond('moteur', 0.05, () => gresille && enPartie()); } };
  const SONS = {
    debut: () => { joue('tole', 0.4, 0.7); tone(220, 0.5, 'sawtooth', 0.05, -90); }, bip: (d) => { ronfler(); if (!seul()) return; joue('tic', 0.4); joue('bip', 0.1 + d * 0.16, 1.15 + d * 0.2) || tone(1180 + d * 260, 0.07, 'square', 0.04 + d * 0.05); },
    musique: (n, d) => { if (!seul()) return; const f = LIGNE[n % 8]; tone(f, 0.24, 'triangle', 0.1 + d * 0.1); if (n % 4 === 0) tone(f * 2, 0.5, 'sawtooth', 0.012 + d * 0.022, 3); if (n % 16 === 8) tone(LIGNE[(n >> 4) % 8] * 6, 1.4, 'triangle', 0.018 + d * 0.02); if (d > 0.6 && n % 2) noise(0.04, 0.05 * d, 5200, 0); },
    coupe: () => { joue('coupe', 0.75, hz()) || noise(0.07, 0.4, 3800, -2500); joue('court-circuit', 0.14, 1.8); }, touche: (gros) => { joue('pose', gros ? 0.7 : 0.45, (gros ? 0.8 : 1.35) * hz()) || tone(gros ? 160 : 420, 0.06, 'square', 0.12, -60); }, levier: () => joue('armer', 0.55, 1.25 * hz()) || tone(260, 0.06, 'square', 0.12, 120), cran: () => joue('tic', 0.6, 0.8 * hz()) || tone(700, 0.03, 'square', 0.1), debranche: () => joue('bouchon', 0.55, hz()) || tone(300, 0.1, 'sine', 0.2, 500),
    juste: () => joue('juste', 0.55) || [660, 990].forEach((f, i) => tone(f, 0.14, 'triangle', 0.14, 0, i * 0.1)), erreur: () => { joue('court-circuit', 0.65) || noise(0.4, 0.4, 2400, -1500); for (let i = 0; i < 4; i++) tone(i % 2 ? 480 : 640, 0.2, 'square', 0.07, 0, 0.15 + i * 0.22); }, etincelle: () => { if (seul()) joue('court-circuit', 0.08, 1.5 * hz()) || noise(0.08, 0.05, 5000, -2000); },
    arret: () => tone(880, 0.5, 'sine', 0.12, -620), explosion: () => { joue('explosion', 1, 0.85) || noise(1.6, 0.9, 420, -330); joue('tole', 0.4, 0.7, 0.5); joue('troncs', 0.35, 0.8, 0.35); tone(70, 1.1, 'sine', 0.5, -35); }, victoire: () => { joue('hourra', 0.45, 1, 0.3); if (!joue('fanfare', 0.5)) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.14, 0, i * 0.13)); }, silence: () => { gresille = false; },
  };
  VOIX.brancher('demineur', SONS, { juste: 'juste', erreur: 'erreur', victoire: 'desamorcee', explosion: 'explosion' });

  // un module à la fois sur le téléphone : on choisit lequel dans la barre
  const ICO = { wires: '🔌', dial: '🎛️', symbols: '🔣', thermo: '🌡️', switches: '🎚️', button: '🔴', arrows: '⬆️', code: '🔢' };
  const ouvert = (g) => g.bomb.modules.find((m) => m.label === sel) || g.bomb.modules.find((m) => !m.solved) || g.bomb.modules[0];
  const unModule = (g) => { const m = ouvert(g); return `<div class="dm-choix">${g.bomb.modules.map((x) => `<button class="${x === m ? 'on' : ''} ${x.solved ? 'fait' : ''} ${x.hard ? 'dur' : ''}" data-choix="${x.label}"><b>${x.label}</b><i>${x.solved ? '✅' : ICO[x.type]}</i></button>`).join('')}</div><div class="dm-bomb">${ici() ? '' : bombHead(g.bomb, false, true)}<div class="dm-mods">${moduleHtml(m, true)}</div></div>`; };

  // ═══ Écrans ═══
  const RULES = `<div class="rg-rules">
      <div><span class="rg-ico">💣</span><b>La bombe</b><small>sur la télé et sur chaque téléphone ; tout le monde peut agir</small></div>
      <div><span class="rg-ico">📖</span><b>Le manuel</b><small>découpé en fiches : chacun n'a que les siennes</small></div>
      <div><span class="rg-ico">🗣️</span><b>Parlez !</b><small>les règles changent à chaque bombe</small></div>
      <div><span class="rg-ico">✖</span><b>Erreur</b><small>le chrono perd du temps et défile plus vite</small></div>
    </div>`;

  const screens = {
    intro(S, g) {
      const lvl = g.level === 'expert' ? 'Expert 💀' : 'Normal';
      if (S.spectator) {
        return `<div class="rg-title"><span class="rg-art" style="background:#ff7a1a">${ICONS.game('demineur')}</span><div><h1>Le Démineur</h1><p class="white">3 bombes à désamorcer en équipe · difficulté ${lvl}</p></div></div>
          ${RULES}<p class="center white tv-big">${name(S.hostId)} lance le compte à rebours depuis son téléphone 📱</p>`;
      }
      return `<div class="phase"><div class="step">${g.totalRounds} bombes · ${lvl}</div><div class="t">Le Démineur 💣</div></div>
        <div class="card keep">${RULES}<p style="margin-bottom:0">Chaque bombe a plusieurs modules (A, B, C…). Lis tes fiches, écoute celles des autres, et agissez ensemble avant la fin du chrono.</p></div>
        ${UI.hostButton('Armer la bombe ! 💣')}`;
    },

    bomb(S, g) {
      if (S.spectator && !erreur3d) return '<div class="dm-tv"></div>';
      if (S.spectator) {
        const hands = g.players.filter(P).map((id) => `<span class="rg-chip" style="--c:#ffd27a">${av(P(id), 'sm')}${name(id)} · ${g.handCount[id] || 0} fiche${g.handCount[id] > 1 ? 's' : ''}</span>`).join('');
        return `<div class="dm-tv"><div class="rg-hud"><span class="rg-round">Bombe ${g.round}/${g.totalRounds}</span><span class="dm-hands">${hands}</span></div>
          ${bombHtml(g, false, true)}${logHtml(g)}</div>`;
      }
      if (g.me === 'wait') return `<div class="dm-pad"><div class="card center"><p>⏳ Tu rejoindras l'équipe à la prochaine bombe.</p></div>${bombHtml(g, false)}</div>`;
      return `<div class="dm-pad"><div class="dm-tabs"><button class="${tab === 'bomb' ? 'on' : ''}" data-tab="bomb">💣 Bombe</button><button class="${tab === 'hand' ? 'on' : ''}" data-tab="hand">📖 Mes fiches (${g.hand.length})</button></div>
        ${ici() ? bombHead(g.bomb, false, true) : ''}
        ${tab === 'bomb' ? unModule(g) : `${ici() ? '' : bombHead(g.bomb, false, true)}${handHtml(g)}`}
        ${regles(g.bomb)}
        ${logHtml(g)}
        ${UI.isHost() ? '<div class="center"><a class="link" data-host-action="next">Abandonner cette bombe</a></div>' : ''}</div>`;
    },

    boom(S, g) {
      const r = g.result;
      if (enFin()) return `<div class="dm-pad dm-attente"><div class="card center keep dm-fin"><div class="dm-finico">${r.defused ? '😮‍💨' : r.why === 'stop' ? '🏳️' : '💥'}</div><h2>${r.defused ? 'Bombe désamorcée !' : r.why === 'stop' ? 'Bombe abandonnée' : 'BOUM !'}</h2><p class="muted">Les résultats arrivent…</p></div></div>`;
      const last = g.round >= g.totalRounds;
      const title = r.defused ? `Bombe désamorcée ! 🎉 (${r.left} s restantes)` : r.why === 'stop' ? 'Bombe abandonnée… 🏳️' : r.why === 'time' ? 'BOUM ! Plus de temps 💥' : 'BOUM ! Trop d\'erreurs 💥';
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Bombe ${g.round} sur ${g.totalRounds}`, title)}
        <div class="card"><h2>Les solutions</h2>${g.solutions.map((x) => `<div class="score"><b>${x.label}</b><span class="n">${esc(x.name)} <small class="muted">· ${esc(x.text)}</small></span></div>`).join('')}</div>
        <div class="card"><h2>Points</h2>${UI.scoreboard(g.scores)}</div>
        ${UI.hostButton(last ? 'Voir le podium 🏆' : 'Bombe suivante 💣')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  // ═══ Animation : chrono et thermostat ═══
  // bruitages : tic-tac de la bombe, module désamorcé, erreur, explosion
  const { joue, salle } = MANETTE, bruit = { phase: '', cle: '', erreurs: 0, faits: 0, sec: -1 };
  function bruits(S, g) {
    if (salle(S)) MANETTE.charger(['tic', 'bip', 'coupe', 'juste', 'court-circuit', 'explosion', 'gagne', 'fanfare', 'hourra', 'pose', 'armer', 'bouchon', 'tole', 'troncs', 'moteur']); else MANETTE.charger(['coupe']);
    const b = bruit, faits = g.bomb ? g.bomb.modules.filter((m) => m.solved).length : 0, erreurs = g.bomb?.strikes || 0;
    if (salle(S) && b.phase && (erreur3d || g.phase === 'end')) {
      if (g.phase === 'bomb' && b.phase === 'bomb') { if (erreurs > b.erreurs) joue('court-circuit', 0.6); if (faits > b.faits) joue('juste', 0.5); }
      if (g.phase === 'boom' && b.phase === 'bomb') { if (g.result?.defused) { joue('gagne', 0.5); joue('hourra', 0.4, 1, 0.5); } else joue('explosion', 1); }
      if (g.phase === 'end' && b.phase !== 'end') MANETTE.podium();
    }
    Object.assign(b, { phase: g.phase, erreurs, faits });
  }
  function anim() {
    raf = 0;
    if (!cur || cur.phase !== 'bomb') return;
    const left = timeLeft();
    const sec = Math.ceil(left / 1000);
    if (sec !== bruit.sec) { const e = { 60: 'soixante', 30: 'trente', 10: 'dix' }[sec]; if (e && bruit.sec === sec + 1) VOIX.dire(e); bruit.sec = sec; if (erreur3d && left > 0 && MANETTE.maitre(UI.state)) { joue('tic', 0.55); if (left < 30000) joue('bip', 0.2, 1.2); if (left < 10000) joue('tic', 0.55, 1.1, 0.5); } }
    const hide = cur.bomb.twist?.id === 'masque' && left > 30000;
    document.querySelectorAll('[data-timer]').forEach((el) => {
      el.textContent = hide ? '??:??' : fmt(left);
      el.classList.toggle('danger', left < 30000);
    });
    for (const m of cur.bomb.modules) {
      if (m.type !== 'thermo' || m.solved || m.pub.mode === 'chrono') continue;
      document.querySelectorAll(`[data-thermo="${m.label}"]`).forEach((el) => { const v = String(thermoValue(m)); if (el.textContent !== v) el.textContent = v; });
    }
    raf = requestAnimationFrame(anim);
  }

  // éclair vert ou rouge sur le téléphone, pour toute l'équipe
  let suite = null, gesteVu = 0, gesteCle = '';
  function eclat(bon) { const d = document.createElement('div'); d.className = `dm-eclat ${bon ? 'bon' : 'faux'}`; document.body.append(d); setTimeout(() => d.remove(), 700); }

  const modKey = (g) => (g.bomb ? g.bomb.modules.map((m) => `${m.label}${m.solved}${m.type === 'thermo' ? '' : JSON.stringify(m.pub)}`).join(';') + g.bomb.strikes : '');

  // Doigt posé sur un bouton : si un équipier agit au même moment, on attend le lever du doigt pour redessiner, sinon l'appui serait perdu.
  let doigt = 0, tenue = ['', ''];
  const lever = () => { if (doigt) { const d = doigt; setTimeout(() => { if (doigt === d) { doigt = 0; if (cur) UI.refresh(); } }, 60); } };
  document.addEventListener('pointerdown', (e) => { if (!cur || !e.target.closest?.('.dm-pad button')) return; const d = doigt = performance.now(); setTimeout(() => { if (doigt === d) lever(); }, 1200); }, true);
  for (const n of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) document.addEventListener(n, lever, true);
  document.addEventListener('click', () => { if (doigt) { doigt = 0; setTimeout(() => { if (cur) UI.refresh(); }); } }, true);      // l'appui est pris en compte : on redessine tout de suite
  const tenir = (phase, k) => { if (doigt && tenue[0] === phase) return tenue[1]; tenue = [phase, k]; return k; };

  UI.registerGame('demineur', {
    rules: () => `
      <ol class="rules">
        <li>Jeu <b>en équipe</b> : une bombe s'affiche (sur la télé et sur chaque téléphone) avec plusieurs <b>modules</b>. Tout le monde peut y toucher.</li>
        <li>Le <b>manuel</b> est découpé en fiches réparties entre les joueurs : personne n'a tout. Lisez vos fiches à voix haute et recoupez-les. Les règles <b>changent à chaque bombe</b>.</li>
        <li>Modules : 🔌 câbles, 🎛️ cadran, 🔣 symboles, 🌡️ thermostat, 🎚️ interrupteurs, 🔴 gros bouton, ⬆️ flèches. Chacun a plusieurs façons de se désamorcer : c'est la fiche qui le dit !</li>
        <li>Chaque module a plusieurs <b>variantes</b> tirées au hasard, dont des versions <b>très dures 💀</b> (câbles multiples, code à 4 chiffres, interrupteurs binaires, flèches).</li>
        <li>La bombe <b>grossit avec le nombre de joueurs</b> (jusqu'à 8 modules) et peut cacher un <b>piège</b> : 🔀 fiches tournantes, 🙈 chrono masqué, ⚡ court-circuit.</li>
        <li><b>À 3 joueurs</b>, chaque bombe tire une règle spéciale : 🔒 chacun ses modules, 🏃 relais, 🧑‍✈️ le capitaine, 🤐 le muet, 🃏 fiches anonymes.</li>
        <li>Chaque <b>erreur</b> fait perdre du temps et <b>accélère le chrono</b>. Trop d'erreurs ou plus de temps : BOUM.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">Bombe désamorcée : <b>+60</b> et +1 par 2 s restantes pour toute l'équipe · module désamorcé par toi : <b>+15</b> · erreur : <b>−8</b></div>`,

    key: (S, g) => tenir(`${g.phase}${g.round}`, [g.phase, g.round, S.spectator ? '' : g.me, tab, sel, armed, enFin(), ici(), erreur3d, modKey(g), (g.log || []).length, (g.hand || []).map((c) => c.title).join(',')].join('|')),
    screen: (S, g) => { cur = g; return (screens[g.phase] || screens.intro)(S, g); },
    tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),

    onState: (S, g) => {
      cur = g; recvAt = Date.now(); bruits(S, g);
      if (g.bomb) regler(g);
      if (g.phase === 'bomb' && !raf) raf = requestAnimationFrame(anim);
      if (g.phase !== 'bomb') { armed = null; tab = 'bomb'; sel = null; }
      if (g.phase === 'bomb') {
        // module ouvert : le premier à faire ; une fois désamorcé, on passe au suivant après un instant
        const m = g.bomb.modules.find((x) => x.label === sel); if (!m) sel = (g.bomb.modules.find((x) => !x.solved) || g.bomb.modules[0]).label; else if (m.solved && !m.vuFait && suite !== sel) { const l = suite = sel; setTimeout(() => { if (suite === l && sel === l && cur?.phase === 'bomb') { sel = (cur.bomb.modules.find((x) => !x.solved) || m).label; UI.refresh(); } suite = null; }, 1300); }
        const e = g.gestes?.at(-1); if (e && !S.spectator && gesteVu && e.n > gesteVu && g.cle === gesteCle && e.ok != null) eclat(e.ok); gesteVu = e?.n || 0.5; gesteCle = g.cle;
      }
      if (g.phase === 'boom' && finCle !== g.cle) { finCle = g.cle; finA = recvAt - Date.now() + performance.now() + Math.max(0, (g.result.why === 'stop' ? 2800 : 7200) - g.depuis); setTimeout(() => { if (UI.state?.gameId === 'demineur') { UI.refresh(); vueIci(); } }, Math.max(0, finA - performance.now()) + 30); }
      vueIci(); if (g.phase === 'intro' && (S.spectator || ici())) import('/demineur/ecran.js').catch(() => {});   // la 3D se télécharge pendant la lecture des règles
    },

    bind: (S, g, root) => {
      root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; vueIci(); UI.refresh(); }));
      root.querySelectorAll('[data-choix]').forEach((b) => b.addEventListener('click', () => { sel = b.dataset.choix; suite = null; armed = null; UI.refresh(); }));
      root.querySelectorAll('[data-cut]').forEach((b) => b.addEventListener('click', () => {
        const [m, i] = b.dataset.cut.split('|');
        if (armed === `${m}${i}`) { armed = null; if (!ici()) joue('coupe', 0.7); UI.send('cut', { m, i: Number(i) }); }
        else { armed = `${m}${i}`; UI.emit('ctl', { m, i: Number(i) }); UI.refresh(); setTimeout(() => { if (armed === `${m}${i}`) { armed = null; UI.refresh(); } }, 3000); }
      }));
      root.querySelectorAll('[data-dial]').forEach((b) => b.addEventListener('click', () => { const [m, d] = b.dataset.dial.split('|'); UI.send('dial', { m, d: Number(d) }); }));
      root.querySelectorAll('[data-ok]').forEach((b) => b.addEventListener('click', () => UI.send('ok', { m: b.dataset.ok })));
      root.querySelectorAll('[data-sym]').forEach((b) => b.addEventListener('click', () => { const [m, i] = b.dataset.sym.split('|'); UI.send('sym', { m, i: Number(i) }); }));
      root.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => { const [m, d] = b.dataset.key.split('|'); UI.send('key', { m, d: Number(d) }); }));
      root.querySelectorAll('[data-press]').forEach((b) => b.addEventListener('click', () => { navigator.vibrate?.(15); UI.send('press', { m: b.dataset.press }); }));
      root.querySelectorAll('[data-arrow]').forEach((b) => b.addEventListener('click', () => { const [m, d] = b.dataset.arrow.split('|'); UI.send('arrow', { m, d }); }));
      root.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => UI.send('clear', { m: b.dataset.clear })));
      root.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => { const [m, i] = b.dataset.sw.split('|'); UI.send('sw', { m, i: Number(i) }); }));
    },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'demineur') { cur = null; vueIci(); } });
})();
