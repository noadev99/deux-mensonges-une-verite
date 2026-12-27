// 🎪 Le Funambule — ce fichier relie le salon à l'arène en 3D (public/funambule/), chargée seulement quand on joue.
// Le serveur calcule tout. L'écran partagé affiche l'arène et les téléphones sont des manettes : on penche pour garder sa bille, un gros bouton pour tirer.
// Sans écran partagé, chaque téléphone affiche l'arène lui-même, vue de derrière sa plateforme (vue « ici »).
// Pas de capteur d'inclinaison ? On glisse le doigt.
(() => {
  const { esc, P, av } = UI;
  const { tone, noise, colorOf, joue, salle, kbName, kbResume } = MANETTE;
  const borne = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;

  // ═══ Inclinaison du téléphone ═══
  const tilt = { events: 0, on: false, denied: false, x: 0, y: 0, x0: 0, y0: 0, fx: 0, fy: 0, t: 0 };   // x, y : angles lissés ; x0, y0 : position neutre ; fx, fy : commande lissée
  function onOrient(e) {
    if (e.beta == null || e.gamma == null) return; tilt.events++;
    // direction de la pesanteur vue par l'écran : marche téléphone à plat, incliné vers soi, debout ou couché
    const b = e.beta * RAD, g = e.gamma * RAD; let x = Math.asin(borne(Math.cos(b) * Math.sin(g))), y = Math.atan2(Math.sin(b), Math.cos(b) * Math.cos(g)); const o = ((window.orientation ?? screen.orientation?.angle ?? 0) + 360) % 360;
    if (o === 90) [x, y] = [Math.asin(borne(Math.sin(b))), -Math.atan2(Math.cos(b) * Math.sin(g), Math.cos(b) * Math.cos(g))]; else if (o === 270) [x, y] = [-Math.asin(borne(Math.sin(b))), Math.atan2(Math.cos(b) * Math.sin(g), Math.cos(b) * Math.cos(g))];
    const n = performance.now(), k = 1 - Math.exp(-(n - tilt.t) / 45); tilt.t = n; if (tilt.events < 3 || Math.abs(y - tilt.y) > 2) { tilt.x = x; tilt.y = y; } tilt.x += (x - tilt.x) * k; tilt.y += (y - tilt.y) * k; if (tilt.events === 6) { calibrate(); if (cur) UI.refresh(); }      // premières mesures : position neutre provisoire. Filtre : les tremblements de la main disparaissent
  }
  if (window.DeviceOrientationEvent) window.addEventListener('deviceorientation', onOrient);
  const askable = () => !!window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function';
  const hasSensor = () => tilt.events > 5;
  const needsPermission = () => askable() && !tilt.on && !tilt.denied && !hasSensor();
  const enable = () => (!askable() || tilt.on ? Promise.resolve(true) : DeviceOrientationEvent.requestPermission().then((r) => { tilt.on = r === 'granted'; tilt.denied = !tilt.on; return tilt.on; }).catch(() => false));
  const calibrate = () => { tilt.x0 = tilt.x; tilt.y0 = tilt.y; };
  // sensibilité : angle qui donne l'inclinaison maximale
  const SENS = [['Douce', 34], ['Normale', 25], ['Vive', 17]]; let sens = 1; try { sens = Number(localStorage.getItem('fa-sens') ?? 1); if (!SENS[sens]) sens = 1; } catch (e) { /* stockage bloqué */ }
  const doigt = { on: false, x: 0, y: 0, ox: 0, oy: 0, id: null };
  function commande() {
    if (doigt.on) return [doigt.x, doigt.y]; if (!hasSensor()) return [0, 0]; const m = SENS[sens][1] * RAD; let x = (tilt.x - tilt.x0) / m, y = (tilt.y - tilt.y0) / m; const l = Math.hypot(x, y); if (l < 0.05) return [0, 0];
    const f = Math.min(1, (l - 0.05) / 0.95) ** 1.15 / l; return [x * f, y * f];                    // petite zone morte, puis réponse douce au début
  }

  // ═══ Envoi au serveur : inclinaison 30 fois par seconde, tir tout de suite ═══
  let cur = null, timer = 0, tirs = 0, sent = '', last = 0, pretA = 0, dureeA = 1, base = null, calA = '';
  const mesures = []; let delai = 0.08, mesureT = 0;
  const mesurer = () => { const s = performance.now(); UI.emit('echo', () => { mesures.push((performance.now() - s) / 1000); if (mesures.length > 12) mesures.shift(); delai = [...mesures].sort((a, b) => a - b)[Math.floor(mesures.length / 2)]; }); };
  function envoyer(force) {
    let [x, y] = commande(); if (ici() && jeu && !jeu.mort) { const c = Math.cos(jeu.cap), s = Math.sin(jeu.cap); [x, y] = [c * x + s * y, -s * x + c * y]; }
    const m = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, n: tirs, r: Math.round((delai + 0.1) * 100) / 100 }, k = `${m.x}|${m.y}|${m.n}`, n = performance.now(); if (!force && k === sent && n - last < 250) return; sent = k; last = n; UI.emit('ctl', m);
  }
  const enJeu = () => !!(cur && cur.phase === 'play' && UI.state?.gameId === 'funambule' && !UI.state.spectator && cur.me !== 'wait' && UI.state.phase === 'playing');
  function suivre() {
    if (timer) return; tirs = 0; sent = ''; mesurer(); mesureT = setInterval(mesurer, 1500);
    timer = setInterval(() => { if (!enJeu()) { clearInterval(timer); clearInterval(mesureT); timer = 0; return; } envoyer(); peindre(); }, 33);
  }
  const tempsJeu = () => (base ? base.t + (performance.now() - base.l) / 1000 : 0);
  const armeDe = () => { const t = tempsJeu(); return cur.monde?.evts.some((e) => e.type === 'super' && t >= e.debut && t < e.fin) ? 'super' : cur.armes?.[UI.state.you]?.[0] || 'boulet'; };
  const ARMES = { boulet: ['💣', 'Canon', 1.9], dispersion: ['🎇', 'Dispersion', 2.4], bombe: ['🧨', 'Bombe', 2.8], vent: ['🌬️', 'Canon à vent', 2.4], missile: ['🚀', 'Missile', 2.8], super: ['⭐', 'Super canon', 1.1] };
  function tirer() {
    const n = performance.now(); if (!enJeu() || cur.me !== 'play' || cur.fini || n < pretA || tempsJeu() < 0) return; dureeA = ARMES[armeDe()][2] * 1000; pretA = n + dureeA; tirs++; envoyer(true); navigator.vibrate?.(28);
    const b = document.querySelector('[data-tir]'); if (b) { b.classList.remove('feu'); void b.offsetWidth; b.classList.add('feu'); }
  }
  // le niveau à bulle et la recharge du canon
  function peindre() {
    const [x, y] = commande(), b = document.querySelector('.fa-bulle'); if (b) b.style.transform = `translate(${(x * 100).toFixed(1)}%, ${(y * 100).toFixed(1)}%)`; const t = document.querySelector('[data-tir]'); if (!t) return;
    const k = borne(1 - (pretA - performance.now()) / dureeA, 0, 1); t.style.setProperty('--k', k.toFixed(2)); t.classList.toggle('charge', k < 1); t.classList.toggle('vise', k >= 1 && !!(ici() && jeu?.vise)); const a = armeDe(), n = a === 'super' || a === 'boulet' ? '' : ` ×${cur.armes?.[UI.state.you]?.[1] || ''}`, s = t.querySelector('small'), v = `${ARMES[a][0]} ${ARMES[a][1]}${n}`; if (s.textContent !== v) { s.textContent = v; t.classList.toggle('special', a !== 'boulet'); }
  }

  // ═══ Bruitages : sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés ═══
  const ENREGISTRES = ['bip', 'sifflet', 'explosion', 'cogne', 'lance', 'souffle', 'vent', 'tombe', 'tonnerre', 'bonus', 'gagne', 'fanfare', 'hourra', 'klaxon', 'troncs', 'meche'], hz = () => 0.92 + Math.random() * 0.16; let vente = false;
  const SONS = {
    bip: () => joue('bip', 0.5) || tone(660, 0.16, 'square', 0.1), go: () => joue('sifflet', 0.5) || tone(1320, 0.35, 'square', 0.1), manche: () => joue('gagne', 0.35) || [392, 494, 587, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, 0, i * 0.1)),
    tir: (a, v) => { if (a === 'vent') return joue('souffle', 0.6 * v, 1.2) || noise(0.4, 0.3 * v, 1400, -900); if (a === 'missile') joue('lance', 0.5 * v, 0.8); tone(a === 'super' ? 110 : 150, 0.16, 'sine', 0.3 * v, -80); joue('explosion', (a === 'super' ? 0.4 : 0.24) * v, (a === 'dispersion' ? 1.9 : a === 'bombe' ? 1.15 : 1.55) * hz()) || noise(0.16, 0.4 * v, 1300, -900); },
    impact: (a, v) => { if (a === 'dispersion') return joue('cogne', 0.3 * v, 1.3 * hz()) || noise(0.08, 0.25 * v, 1500, -700); joue('cogne', 0.45 * v, hz()); joue('explosion', (a === 'bombe' || a === 'super' ? 0.6 : 0.34) * v, (a === 'bombe' ? 0.85 : 1.1) * hz()) || noise(0.35, 0.45 * v, 800, -600); },
    souffle: (v) => joue('souffle', 0.5 * v, 0.9) || noise(0.5, 0.3 * v, 1000, -500), arme: () => joue('bonus', 0.4) || [660, 880].forEach((f, i) => tone(f, 0.1, 'triangle', 0.12, 0, i * 0.08)), chute: (v) => joue('tombe', 0.45 * v, hz()) || tone(980, 1, 'sine', 0.09 * v, -820), ecroule: () => joue('troncs', 0.45, 0.85) || noise(0.9, 0.4, 500, -380),
    annonce: () => { if (!joue('klaxon', 0.35)) for (let i = 0; i < 4; i++) tone(i % 2 ? 520 : 700, 0.2, 'square', 0.08, 0, i * 0.24); tone(440, 0.5, 'sawtooth', 0.05, 440); }, tonnerre: () => joue('tonnerre', 0.45, hz()) || noise(0.9, 0.4, 260, -180),
    vent: (v) => { vente = v; if (v) MANETTE.fond('vent', 0.4, () => vente && enPartie()); }, artifice: () => { noise(0.5, 0.16, 900, -750); tone(150, 0.3, 'sine', 0.16, -90); }, victoire: () => { joue('hourra', 0.45, 1, 0.4); if (!joue('fanfare', 0.5)) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.14, 0, i * 0.13)); },
  };
  VOIX.brancher('funambule', SONS, { go: 'go', annonce: 'annonce', chute: 'chute' });

  // ═══ Personnages : la bouille du joueur, avec quatre expressions (comme dans « Gare aux rondins ») ═══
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
  let jeu = null, enCharge = false, erreur3d = false, attente = [];
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); };
  const enPartie = () => { const S = UI.state; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'funambule' && S.game?.phase === 'play'); };
  document.addEventListener('pointerdown', () => { if (UI.state?.gameId === 'funambule' && ici()) MANETTE.audio(); });
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `rd-ecran fa-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="rd-hud"></div><div class="rd-charge"><b>Le Funambule</b><span>On charge les canons…</span></div>'; document.body.append(boite);
    try {
      const { creerArene3D } = await import('/funambule/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerArene3D({ scene: boite, sons: SONS, actif: enPartie, moi: tel ? UI.state.you : null, commande: tel ? commande : null, echo: () => delai, quality: q == null ? (tel ? 1 : undefined) : Number(q), joueur: qui, esc }); window.__arene = jeu;
      if (enPartie()) { jeu.maj(UI.state.game); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.rd-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.rd-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast('La 3D ne démarre pas sur cet appareil : branche un autre écran 📺'); }
    enCharge = false; vueIci();
  }
  UI.on('arene', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { attente.push(m); if (attente.length > 120) attente.shift(); } });
  function vueIci() { document.body.classList.toggle('areneici', ici() && enPartie()); if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); } }

  const KB_HELP = '<b>Flèches</b> ou <b>ZQSD</b> : pencher · <b>Espace</b> : tirer';
  const RULES = `<div class="rg-rules">
      <div><span class="rg-ico">📱</span><b>Penche</b><small>ta bille roule du côté où tu penches : garde-la sur ta plateforme</small></div>
      <div><span class="rg-ico">💣</span><b>TIRER</b><small>ton canon tourne tout seul : appuie quand il est en face de quelqu'un</small></div>
      <div><span class="rg-ico">🎁</span><b>Armes</b><small>bombe, missile, canon à vent… tout le monde en reçoit en même temps</small></div>
      <div><span class="rg-ico">🌪️</span><b>Dangers</b><small>tempête, vent, pluie de boulets : ils sont annoncés</small></div>
    </div>`;
  const sensorLine = () => (needsPermission() ? '<button class="big dr-perm" data-perm>📐 Activer le capteur d\'inclinaison</button>' : hasSensor() ? '<p class="center dr-ok">📐 Capteur prêt</p>' : '<p class="muted center">Pas de capteur : tu <b>glisseras le doigt</b> pour pencher.</p>');

  const screens = {
    intro(S, g) {
      if (S.spectator) return `<div class="rg-title"><span class="rg-art" style="background:#9c6bff">${ICONS.game('funambule')}</span><div><h1>Le Funambule</h1><p class="white">Gardez votre bille, faites tomber celles des autres !</p></div></div>${RULES}
          <div class="card"><div class="players figs">${g.participants.filter(P).map((id) => `<div class="pfig" style="--c:${colorOf(id)}">${av(P(id), 'xl')}<span class="pn">${nom(id)}</span></div>`).join('')}</div></div>
          <p class="center white tv-big">${nom(S.hostId)} lance la partie depuis son téléphone 📱</p>`;
      return `<div class="phase"><div class="step">${g.totalRounds} manche${g.totalRounds > 1 ? 's' : ''}</div><div class="t">Le Funambule 🎪</div></div>
        <div class="card center keep"><p style="margin-top:0">${S.tv ? '<b>📱 Ton téléphone devient une manette.</b><br>Regarde la télé !' : '<b>📱 Tout se joue sur ton téléphone.</b>'}</p>${RULES}${sensorLine()}</div>
        <p class="center muted">On commence par un <b>entraînement</b> pour essayer.</p>${UI.hostButton('Entraînement 🎯')}`;
    },
    play(S, g) {
      if (S.spectator) return `<div class="rd-tv">${g.practice ? MANETTE.practiceBanner('Penchez pour garder la bille, TIRER quand le canon est en face de quelqu\'un. Appuyez sur « Je suis prêt » quand vous avez compris.') : ''}${kbName() ? `<div class="rg-kbhelp">⌨️ ${esc(kbName())} : ${KB_HELP}</div>` : ''}</div>`;
      if (g.me === 'wait') return '<div class="card center keep"><p>⏳ Tu joueras à la prochaine manche !</p></div>';
      const out = g.me === 'out';
      return `<div class="fa-pad ${out ? 'out' : ''} ${hasSensor() ? '' : 'doigt'}" style="--pc:${colorOf(S.you)}">
          <div class="fa-haut">${av(P(S.you), 'sm')}<b data-live="status"></b>${MANETTE.readyBtn(S, g)}</div>
          <div class="fa-zone" data-zone><div class="fa-niveau"><span class="fa-bulle"><i></i></span></div><p>${out ? 'Ta bille est tombée : regarde la fin !' : hasSensor() ? (S.tv ? 'Regarde la télé et penche ton téléphone' : '') : '<b>Glisse le doigt ici</b> pour pencher'}</p></div>
          <div class="fa-reglages">${needsPermission() ? '<button class="dr-perm" data-perm>📐 Activer le capteur</button>' : hasSensor() ? `<button class="ghost" data-calib>🎯 Recentrer</button><button class="ghost" data-sens>🎚️ ${SENS[sens][0]}</button>` : ''}</div>
          <button class="fa-tir" data-tir ${out ? 'disabled' : ''}><b>TIRER</b><small></small></button>
        </div>
        ${UI.isHost() ? `<div class="fa-hote"><a class="link" data-host-action="next">${g.practice ? 'Passer l\'entraînement' : 'Arrêter la manche'}</a></div>` : ''}`;
    },
    roundEnd(S, g) {
      const r = g.result, w = r.winners, robots = w.length > 0 && w.every((id) => !P(id)), sec = (id) => `${((r.falls[id] || 0) / 1000).toFixed(1).replace('.', ',')} s`;
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Manche ${g.round} / ${g.totalRounds} · ${esc(g.arene.name)}`, r.left.length === 1 ? `${nom(r.left[0])} gagne ! 🎪` : r.left.length ? (robots ? 'Les robots gagnent ! 🤖' : 'Manche arrêtée') : w.length === 1 ? `${nom(w[0])} tombe en dernier ! 🎪` : 'Tombés en même temps : égalité !')}
        <div class="card"><h2>Classement de la manche</h2>${r.ranking.map((id) => { const j = qui(id); return j ? `<div class="score"><b>${r.rangs[id]}</b>${P(id) ? av(P(id)) : j.tete}<span class="n">${esc(j.nom)}${j.robot ? ' <small class="muted">🤖 robot</small>' : ''}${r.pushes[id] ? ` <small class="muted">· ${r.pushes[id]} bille${r.pushes[id] > 1 ? 's' : ''} éjectée${r.pushes[id] > 1 ? 's' : ''} 💥</small>` : ''}</span><small class="muted">${r.left.includes(id) ? 'en jeu' : sec(id)}</small>${r.gains[id] ? `<span class="plus">+${r.gains[id].total}</span>` : ''}</div>` : ''; }).join('')}</div>
        <div class="card"><h2>Total</h2>${UI.scoreboard(g.scores)}</div>${UI.hostButton(g.round >= g.totalRounds ? 'Voir le podium 🏆' : 'Manche suivante 🎪')}`;
    },
    end: (S, g) => UI.endScreen(g),
  };

  let phaseAvant = '';
  UI.registerGame('funambule', {
    keyboard: MANETTE.keyboard(KB_HELP),
    rules: () => `<ol class="rules">
        <li>Chacun a sa <b>plateforme volante</b>, sa <b>bille</b> et son <b>canon</b>. Penche ton téléphone : ta bille roule du même côté. Si elle tombe, tu es éliminé.</li>
        <li>Ton canon <b>tourne tout seul</b>. Appuie sur <b>TIRER</b> quand il est en face de quelqu'un : le choc secoue sa plateforme et chasse sa bille.</li>
        <li>Des <b>armes spéciales</b> arrivent pour tout le monde en même temps, et des <b>dangers</b> sont annoncés : tempête, vent, pluie de boulets…</li>
        <li>Les plateformes bougent de plus en plus, puis <b>rétrécissent</b>. La dernière bille en jeu gagne la manche.</li>
      </ol><div class="muted" style="font-size:.92rem">3 manches · dernier en jeu : <b>+100</b>, puis 60, 40, 20, 10 · chaque bille éjectée : <b>+20</b> · les robots ne marquent pas</div>`,
    // rien ne se redessine pendant la manche, sauf quand le joueur est éliminé
    key: (S, g) => [g.phase, g.round, g.practice, g.phase === 'play' ? g.cle : '', S.spectator ? '' : g.me === 'chute' ? 'play' : g.me, S.spectator ? '' : MANETTE.isReady(g, S.you), needsPermission(), tilt.denied, hasSensor(), S.spectator ? '' : sens].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    onState: (S, g) => {
      cur = g; if (salle(S)) MANETTE.charger(ENREGISTRES);
      if (g.phase !== phaseAvant) { if (phaseAvant && salle(S)) { if (g.phase === 'roundEnd') joue('gagne', 0.45); if (g.phase === 'end') MANETTE.podium(); } phaseAvant = g.phase; }
      if (g.phase === 'play') { base = { t: g.image?.[0] ?? 0, l: performance.now() }; if (!S.spectator && g.me !== 'wait') { suivre(); if (calA !== g.cle) { calA = g.cle; pretA = 0; if (g.goIn > 0) setTimeout(calibrate, Math.max(0, g.goIn - 250)); } } }   // position neutre : celle de la main juste avant le départ
      vueIci(); if (g.phase === 'intro' && (S.spectator || ici())) import('/funambule/ecran.js').catch(() => {});   // la 3D se télécharge pendant la lecture des règles
    },
    live: { ready: (S, g) => MANETTE.readyChips(g), status: (S, g) => (g.practice ? '🎯 Entraînement' : g.me === 'out' ? '💥 Éliminé' : g.fini ? '🎪 Gagné !' : `Encore ${(g.ordre || []).length - g.fallen.length} en jeu`) },
    bind: (S, g, root) => {
      root.querySelectorAll('[data-perm]').forEach((b) => b.addEventListener('click', () => enable().then(() => { setTimeout(() => { calibrate(); UI.refresh(); }, 350); UI.refresh(); })));
      root.querySelector('[data-calib]')?.addEventListener('click', () => { calibrate(); navigator.vibrate?.(30); UI.toast('Recentré 🎯'); });
      root.querySelector('[data-sens]')?.addEventListener('click', () => { sens = (sens + 1) % 3; try { localStorage.setItem('fa-sens', sens); } catch (e) { /* stockage bloqué */ } UI.toast(`Sensibilité : ${SENS[sens][0].toLowerCase()}`); UI.refresh(); });
      const b = root.querySelector('[data-tir]'); b?.addEventListener('pointerdown', (e) => { e.preventDefault(); tirer(); });
      root.querySelector('.fa-pad')?.addEventListener('contextmenu', (e) => e.preventDefault()); root.querySelector('.fa-pad')?.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      const z = root.querySelector('[data-zone]'); if (z) {
        const fin = (e) => { if (e.pointerId === doigt.id) Object.assign(doigt, { on: false, x: 0, y: 0, id: null }); };
        z.addEventListener('pointerdown', (e) => { if (hasSensor() || doigt.on) return; e.preventDefault(); z.setPointerCapture?.(e.pointerId); Object.assign(doigt, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); });
        z.addEventListener('pointermove', (e) => { if (e.pointerId !== doigt.id) return; e.preventDefault(); const x = (e.clientX - doigt.ox) / 70, y = (e.clientY - doigt.oy) / 70, l = Math.max(1, Math.hypot(x, y)); doigt.x = x / l; doigt.y = y / l; }); z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin);
      } else Object.assign(doigt, { on: false, x: 0, y: 0, id: null });
      if (S.spectator) kbResume(); if (!hasSensor() && tilt.on) setTimeout(() => hasSensor() && UI.refresh(), 1500);
    },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'funambule') { cur = null; vueIci(); } });
})();
