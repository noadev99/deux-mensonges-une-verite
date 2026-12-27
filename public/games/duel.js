// 🤠 Le Duel de cowboys — ce fichier relie le salon au duel 3D (public/duel/), chargé seulement quand on joue.
//   écran partagé → /duel/ecran.js (rue, cow-boys, caméra)
//   téléphone     → /duel/manette/telephone.js (angle du bras, faux départ, tir à 90°)
// Sans écran partagé, chaque téléphone affiche lui-même la scène 3D, au-dessus de sa manette (vue « ici »), avec les mêmes règles.
(() => {
  const { esc, P, av, name } = UI;
  const { tone, noise, colorOf } = MANETTE;
  const sec = (ms) => `${(Math.max(10, ms) / 1000).toFixed(2).replace('.', ',')} s`;
  const vib = (p) => navigator.vibrate?.(p);

  // ═══ Bruitages : sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés ═══
  const { joue: entendre } = MANETTE, ENREGISTRES = ['tir', 'metal', 'vent', 'western', 'cloche', 'bottes', 'armer', 'corps', 'poing', 'coeur', 'tonnerre', 'rate', 'foule', 'cogne', 'tole', 'swing', 'effort1', 'effort2', 'effort3'];
  let vent = null;
  function souffler() {
    const a = MANETTE.audio(); if (!a || vent) return;
    const e = MANETTE.boucle('vent', 0.16); if (e) { vent = { s: e, o: null }; return; }
    const b = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v += (Math.random() * 2 - 1 - v) * 0.12; d[i] = v; } for (let i = 0; i < 8000; i++) d[i] = d[i] * (i / 8000) + d[d.length - 8000 + i] * (1 - i / 8000);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), o = a.createOscillator(), og = a.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (d.length - 8000) / a.sampleRate; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.8; g.gain.value = 0.16; o.frequency.value = 0.13; og.gain.value = 190; o.connect(og).connect(f.frequency); s.connect(f).connect(g).connect(MANETTE.sortie()); s.start(); o.start(); vent = { s, o };
  }
  const cloche = (f, v, d = 0) => [1, 2.01, 2.76, 5.4].forEach((k, i) => tone(f * k, 1.7 / (i + 1), 'sine', v / (i + 1), 0, d));
  const SONS = {
    arrivee: () => { souffler(); entendre('western', 0.4); if (entendre('bottes', 0.5, 1, 0.5)) { for (let i = 0; i < 4; i++) tone(3900 + i * 60, 0.05, 'sine', 0.02, 0, 0.55 + i * 0.62); return; } for (let i = 0; i < 5; i++) setTimeout(() => { noise(0.07, 0.12, 900, -500); tone(3900 + i * 60, 0.05, 'sine', 0.025); }, 500 + i * 460); },
    preparation: () => { entendre('armer', 0.7); tone(147, 1.5, 'triangle', 0.13); tone(220, 1.5, 'triangle', 0.08, 0, 0.12); tone(294, 1.2, 'triangle', 0.06, 0, 0.24); },
    silence: () => tone(1180, 0.9, 'sine', 0.035, -420),
    coeur: () => { if (entendre('coeur', 0.9)) return; tone(58, 0.13, 'sine', 0.42, -14); tone(50, 0.15, 'sine', 0.3, -12, 0.2); },
    feu: () => { if (!entendre('cloche', 0.8)) cloche(620, 0.22); tone(880, 0.14, 'square', 0.12); },
    tir: (v = 1) => { if (entendre('tir', 1 * v, 0.96 + Math.random() * 0.08)) { tone(95, 0.22, 'sine', 0.35 * v, -50); return; } noise(0.05, 0.9 * v, 9000, -5000); noise(0.32, 0.7 * v, 2600, -2300); tone(95, 0.22, 'sine', 0.55 * v, -50); [0.14, 0.3, 0.52].forEach((t, i) => setTimeout(() => noise(0.5, (0.17 * v) / (i + 1), 900, -600), t * 1000)); },
    touche: () => { if (entendre('poing', 0.8)) return; noise(0.12, 0.45, 700, -450); tone(110, 0.16, 'sine', 0.35, -50); }, chute: () => { if (entendre('corps', 0.9)) return; noise(0.35, 0.5, 340, -230); tone(55, 0.25, 'sine', 0.45, -15); },
    metal: () => { if (entendre('metal', 0.35)) return; tone(2300, 0.07, 'triangle', 0.07); tone(3400, 0.05, 'triangle', 0.05, 0, 0.03); },
    faute: () => { if (entendre('rate', 0.55)) return; tone(233, 0.28, 'sawtooth', 0.1); tone(208, 0.28, 'sawtooth', 0.1, 0, 0.26); tone(175, 0.7, 'sawtooth', 0.11, -30, 0.52); },
    victoire: () => { entendre('foule', 0.45, 1, 0.3); if (!entendre('western', 0.5)) [392, 523, 659, 784, 659, 1047].forEach((f, i) => tone(f, i === 5 ? 0.7 : 0.17, 'triangle', 0.13, 0, i * 0.13)); },
    tonnerre: () => setTimeout(() => { if (entendre('tonnerre', 0.6)) return; noise(2.4, 0.4, 260, -190); noise(1.2, 0.25, 500, -400); }, 700),
    feinte: (f) => LEURRES[f.type]?.(f),
    fin: () => { try { vent?.s.stop(); vent?.o.stop(); } catch (e) { /* déjà arrêté */ } vent = null; },
  };
  VOIX.brancher('duel', SONS, { faute: 'faute', victoire: 'victoire' });
  // Bruits des feintes. Ni la cloche ni le bip du vrai signal n'y servent jamais : l'oreille peut toujours faire la différence.
  const cri = (v, h = 1) => { entendre(`effort${1 + (v % 3)}`, 1, 0.85 * h) || (tone(240 * h, 0.3, 'sawtooth', 0.16, 90), noise(0.2, 0.15, 1400, -600)); tone(210 * h, 0.26, 'sawtooth', 0.07, 80); };
  const LEURRES = {
    tonnerre: () => { noise(0.12, 0.8, 5000, -3500); entendre('tonnerre', 1) || noise(1.8, 0.6, 320, -240); },
    porte: () => { entendre('cogne', 1, 0.7) || noise(0.12, 0.7, 500, -300); tone(300, 0.35, 'sawtooth', 0.035, 260, 0.06); entendre('cogne', 0.6, 0.85, 0.36); entendre('cogne', 0.35, 0.95, 0.7); },
    cheval: (f) => { const h = f.v ? 1.12 : 1; for (let i = 0; i < 11; i++) { const u = i / 10; tone((1250 - 700 * u + (i % 2 ? 150 : -60)) * h, 0.1, 'sawtooth', 0.075 * (1 - u * 0.5), -60, i * 0.068); } noise(0.7, 0.13, 2600, -1500); for (let i = 0; i < 4; i++) setTimeout(() => noise(0.06, 0.35, 420, -250), 420 + i * 130); },
    bouteille: () => setTimeout(() => { noise(0.16, 0.6, 7500, -2500); [3100, 4300, 5200, 6100, 3700, 4900].forEach((x, i) => tone(x, 0.14 + i * 0.03, 'triangle', 0.09, -200, i * 0.035)); }, 160),
    spectateur: (f) => cri(f.v, f.v % 2 ? 1.2 : 1), cri: (f) => cri(f.v, 1.1),
    sherif: () => { entendre('swing', 0.7) || noise(0.18, 0.25, 1500, -900); entendre('armer', 0.6, 1.1, 0.05); },
    mot: () => { tone(196, 0.3, 'square', 0.13); tone(147, 0.4, 'triangle', 0.2, 0, 0.04); noise(0.08, 0.3, 1200, -700); },
  };
  const TEXTES = { mot: ['FEUILLE !', 'FEUTRE !', 'PEU !', 'JEU !', 'FEUILLETON !', 'FEU ROUGE !', 'FAUX FEU !'], spectateur: ['Dégaine !', 'Maintenant !', 'Attention !', 'Vas-y, tire !', 'Derrière toi !'], cri: ['FEU !', 'FEUUU !'], tonnerre: ['⚡'], porte: ['VLAN !'], cheval: ['Hiii !'], bouteille: ['CRAC !'], sherif: ['Le shérif bouge…'] };
  const texteFeinte = (f) => TEXTES[f.type][f.v % TEXTES[f.type].length];
  // Le serveur prévient un quart de seconde avant : chaque appareil attend l'heure exacte, d'après l'horloge commune
  let feinteVue = 0, leurre = null;
  function programmer(g) {
    const f = g.phase === 'aim' && g.cur?.feinte; if (!f || f.n === feinteVue) return; feinteVue = f.n;
    const dans = horloge ? f.at - horloge.ecart - performance.now() : f.dans; if (dans < -400) return;
    setTimeout(() => { if (phase !== 'aim' || cur?.cur?.feinte?.n !== f.n) return; const S = UI.state; if (jeu && !jeu.mort) jeu.feinte(f, texteFeinte(f)); else if (S.spectator || !S.tv) simple(f); }, Math.max(0, Math.min(600, dans)));
  }
  // sans la 3D : le même bruit, et un mot à l'écran
  function simple(f) { SONS.feinte(f); leurre?.remove(); leurre = document.createElement('div'); leurre.className = 'dw-leurre'; leurre.innerHTML = `<b>${esc(texteFeinte(f))}</b>${['spectateur', 'cri'].includes(f.type) ? '<span>un spectateur</span>' : ''}`; document.body.append(leurre); const l = leurre; setTimeout(() => l.remove(), 850); }
  const bang = () => { if (!document.body.classList.contains('duelici')) SONS.tir(0.8); vib([70]); };   // en vue « ici », le coup est joué par la scène
  const signal = () => { tone(880, 0.12, 'square', 0.22); tone(1320, 0.2, 'square', 0.22, 0, 0.09); vib(110); };

  // ═══ Écran partagé en 3D ═══
  let jeu = null, enCharge = false, erreur3d = false, sans3d = false;
  try { sans3d = localStorage.getItem('duel-sans-3d') === '1'; } catch (e) { /* stockage bloqué */ }
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !sans3d && !erreur3d); };
  const SONS_ICI = { ...SONS, feu: () => {} };             // sur le téléphone, le signal est déjà joué par la manette
  const enPartie = () => { const S = UI.state; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'duel' && S.game && S.game.phase !== 'end' && S.game.phase !== 'intro'); };
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return;
    enCharge = true; const tel = ici();
    const boite = document.createElement('div'); boite.className = `dw-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="dw-hud"></div><div class="dw-charge"><b>Le Duel</b><span>La ville se réveille…</span></div>'; document.body.append(boite);
    try {
      const { creerDuel } = await import('/duel/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerDuel({ scene: boite, sons: tel ? SONS_ICI : SONS, actif: enPartie, moi: tel ? UI.state.you : null, quality: q == null ? (tel ? 2 : undefined) : Number(q), panneau: affiche, esc,
        joueur: (id) => (P(id) ? { nom: P(id).name, couleur: colorOf(id), avatar: av(P(id)), graine: Math.max(0, UI.state.game.participants.indexOf(id)) } : null) });
      window.__duel = jeu;                                  // aide au débogage
      if (enPartie()) jeu.maj(UI.state.game); else jeu.detruire();
      boite.querySelector('.dw-charge')?.classList.add('fini'); setTimeout(() => boite.querySelector('.dw-charge')?.remove(), 700);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; vueIci(); }   // pas de 3D ici : l'affichage simple, dessous, prend le relais
    enCharge = false;
  }
  UI.on('bras', (m) => jeu && !jeu.mort && jeu.bras(m));
  // Vue « ici » : la scène occupe le haut du téléphone, la manette devient un bandeau en bas (sa hauteur règle celle de la scène)
  const $app = document.getElementById('app'); let mesure = null;
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('duelici', v);
    if (v && !mesure && window.ResizeObserver) { mesure = new ResizeObserver(() => document.body.style.setProperty('--dw-bas', `${$app.offsetHeight}px`)); mesure.observe($app); }
    if (!v && mesure) { mesure.disconnect(); mesure = null; document.body.style.removeProperty('--dw-bas'); }
    if (v) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); }
  }

  // affiche du résultat posée sur la scène
  function affiche(g) {
    const c = g.cur, w = c.winner, S = UI.state, tot = UI.gainTotals(c.gains), t = (id) => (c.early.includes(id) ? (c.pieges?.[id] ? `piégé par ${c.pieges[id]}` : c.avance?.[id] ? `parti ${sec(c.avance[id])} avant « FEU ! »` : 'faux départ') : c.rt[id] != null ? `${c.rt[id]} ms` : 'touché avant de tirer');
    const paris = Object.entries(c.betsList).filter(([id]) => P(id)), bons = paris.filter(([, b]) => b === w);
    return `<div class="dw-affiche"><small>${w ? (c.early.length ? 'Victoire sur faux départ' : 'La gâchette la plus rapide') : 'Pas de vainqueur'}</small><h2>${w ? name(w) : esc(c.why)}</h2>
      ${w ? `<div class="dw-temps">${c.pair.map((id) => `<div class="${id === w ? 'gagne' : ''}">${av(P(id))}<b>${name(id)}</b><span>${w ? t(id) : ''}</span></div>`).join('')}</div>` : ''}
      ${paris.length ? `<p>💰 ${bons.length ? `Bien vu : ${bons.map(([id]) => name(id)).join(', ')}` : 'Aucun bon pari'}</p>` : ''}</div>
      <div class="dw-affiche"><h3>Classement</h3>${UI.scoreboard(g.scores, tot)}</div>
      ${g.histo.length > 1 ? `<div class="dw-affiche"><h3>Derniers duels</h3><ol class="dw-histo">${g.histo.slice(-5).reverse().map((h) => `<li>${h.winner ? `<b>${name(h.winner)}</b> bat ${name(h.pair.find((x) => x !== h.winner))}<span>${h.rt != null ? `${h.rt} ms` : 'faux départ'}</span>` : `${h.pair.map((x) => name(x)).join(' et ')}<span>nul</span>`}</li>`).join('')}</ol></div>` : ''}
      <p class="dw-suite">${name(S.hostId)} lance la suite sur son téléphone 📱</p>`;
  }

  // ═══ Téléphone : le bras ═══
  let man = null, charge = null, cur = null, phase = '', fireT = 0, armedAt = 0, envoyePose = null, joue = false;
  function manette() {
    charge = charge || import('/duel/manette/telephone.js').then((m) => { man = m.creerManette({ emettre: (d) => { if (!joue && cur?.phase !== 'practice') return; UI.emit('bras', d); if (jeu && !jeu.mort && ici()) jeu.bras({ p: UI.state.you, ...d }); }, surEvenement: evenement, surChange: peindre }); setTimeout(peindre, 2700); peindre(); return man; }).catch((e) => { charge = null; console.error(e); UI.toast('Connexion lente : recharge la page'); });
    return charge;
  }
  const direPose = () => { if (phase !== 'place' || !joue || !man) return; const ok = man.etat === 'pret'; if (ok !== envoyePose) { envoyePose = ok; UI.send('pose', ok); } };
  function evenement(type, d) {
    if (type === 'etat') { if (d.etat === 'pret' && (joue || pr.actif)) { vib(35); tone(640, 0.06, 'triangle', 0.1); } direPose(); if (pr.actif) essaiEtat(d.etat); return; }
    if (cur?.phase === 'practice') return essaiGeste(type, d);
    if (!joue) return;
    // Bras levé alors que ce téléphone n'a pas reçu le signal : on le dit tout de suite au serveur, seul arbitre. S'il a déjà donné le signal, il compare les heures.
    if (type === 'leve' && phase === 'aim') { leve = { t: d.t, tir: null }; UI.send('early', horloge ? { at: Math.round(d.t + horloge.ecart), marge: marge() } : null); }
    if (type === 'tir' && phase === 'aim' && leve) leve.tir = d;
    if (type === 'tir' && phase === 'fire') tirer(d);
  }
  let leve = null, commun = 0;
  const marge = () => (horloge ? Math.min(80, Math.round(20 + horloge.rtt / 2)) : 80);   // incertitude de l'horloge commune : le doute profite au joueur
  // Temps compté depuis le signal : le même instant pour tous s'il y a un écran partagé, sinon son affichage sur ce téléphone
  function tirer(d) { bang(); const r = UI.state?.tv || d.depart < fireT ? commun : fireT; UI.send('draw', { rt: Math.round(d.t - r), depart: Math.round(d.depart - r), marge: marge() }); }
  function signalRecu(g) {
    fireT = performance.now(); commun = horloge && g.cur.fireAt ? Math.max(fireT - 2000, Math.min(fireT, g.cur.fireAt - horloge.ecart)) : fireT;
    if (joue && leve?.tir) tirer(leve.tir);
  }
  // Écart entre l'horloge du téléphone et celle du serveur, d'après l'aller-retour le plus rapide
  let horloge = null, base = 0; const mesures = [];
  function mesurer() {
    const d = Date.now() - performance.now(); if (Math.abs(d - base) > 40) { base = d; mesures.length = 0; }   // téléphone mis en veille : son horloge s'est arrêtée, on remesure
    const a = performance.now(); UI.emit('echo', (s) => { const b = performance.now(); if (!Number.isFinite(s)) return; mesures.push({ rtt: b - a, ecart: s - (a + b) / 2 }); if (mesures.length > 12) mesures.shift(); horloge = mesures.reduce((m, x) => (x.rtt < m.rtt ? x : m)); }); }
  setInterval(() => { if (cur && ['practice', 'place', 'aim'].includes(phase)) mesurer(); }, 900);

  // ═══ Entraînement local : mêmes règles, temps affiché ═══
  const pr = { actif: false, etat: 'repos', t0: 0, minuteur: 0, meilleur: null, msg: '', essais: 0, piege: '' };
  function essayer() { MANETTE.audio(); clearTimeout(pr.minuteur); pr.actif = true; pr.etat = 'place'; pr.msg = ''; if (!man.doigt) man.recalibrer(); peindre(); }
  function essaiEtat(e) { if (pr.etat === 'place' && e === 'pret') { pr.etat = 'attend'; pr.piege = ''; const feu = () => { pr.piege = ''; pr.etat = 'feu'; pr.t0 = performance.now(); signal(); peindre(); }, piege = pr.essais++ > 0 && Math.random() < 0.6; pr.minuteur = setTimeout(() => { if (!piege) return feu(); const T = Object.keys(LEURRES), f = { type: T[Math.floor(Math.random() * T.length)], v: Math.floor(Math.random() * 7), cote: 1 }; pr.piege = texteFeinte(f); SONS.feinte(f); peindre(); pr.minuteur = setTimeout(() => { pr.piege = ''; peindre(); pr.minuteur = setTimeout(feu, 300 + Math.random() * 1800); }, 850); }, 1800 + Math.random() * 2600); } peindre(); }
  function essaiGeste(type, d) {
    if (!pr.actif) { if (type === 'tir') bang(); return; }
    if (type === 'leve' && pr.etat === 'attend') { clearTimeout(pr.minuteur); vib(300); pr.actif = false; pr.etat = 'repos'; pr.msg = '😬 Faux départ ! Ton bras a bougé avant le signal.'; }
    if (type === 'tir' && pr.etat === 'feu') { bang(); const rt = Math.round(d.t - pr.t0), tot = d.depart < pr.t0; pr.actif = false; pr.etat = 'repos'; if (tot) pr.msg = '😬 Trop tôt : tu as anticipé le signal.'; else { pr.meilleur = Math.min(pr.meilleur ?? Infinity, rt); pr.msg = `💥 ${rt} ms ${rt < 450 ? '⚡ Rapide !' : rt < 750 ? '👍' : '🐢'}`; } }
    peindre();
  }

  // ═══ Affichage du téléphone : mis à jour sans tout redessiner ═══
  const zone = (S, g) => `<div class="dw-tel" data-etape="jouer">
      <div class="dw-auto"><p>Pour suivre ton bras, le téléphone doit pouvoir lire ses <b>mouvements</b>.</p><button class="alt" data-dw-autoriser>Autoriser les mouvements 📳</button><button class="chipbtn" data-dw-doigt="1">Jouer au doigt à la place</button></div>
      <div class="dw-zone" data-dw-zone><svg viewBox="0 0 220 150" aria-hidden="true"><path class="arc" d="M40 128 A100 100 0 0 0 140 28"/><path class="but" d="M122.6 29.5 A100 100 0 0 0 140 28"/><g class="bras"><path d="M40 28 V104"/><path class="arme" d="M40 100 V126 M40 104 H30"/></g><circle cx="40" cy="28" r="9"/></svg>
        <b data-d="gros"></b><span data-d="petit"></span></div>
      <div class="dw-bas"><span data-d="capt"></span>${S.tv || erreur3d ? '' : `<button class="chipbtn" data-dw-3d>${sans3d ? 'Voir en 3D' : 'Sans 3D'}</button>`}<button class="chipbtn" data-dw-doigt></button></div></div>`;
  function peindre() {
    const z = document.querySelector('.dw-tel'), g = cur; if (!z || !g) return;
    const q = (s) => z.querySelector(s), t = (s, v) => { const e = q(`[data-d=${s}]`); if (e && e.textContent !== v) e.textContent = v; }, zn = q('.dw-zone');
    if (!man) { t('gros', 'Un instant…'); return; }
    const C = man.capteurs; if (!man.doigt && (C.etat === 'absent' || C.etat === 'refuse')) man.auDoigt(true);
    z.dataset.etape = !man.doigt && C.aDemander() ? 'autoriser' : 'jouer'; z.classList.toggle('doigt', man.doigt);
    q('.bras').style.transform = `rotate(${-Math.min(110, man.theta)}deg)`; t('capt', man.doigt ? '👆 Au doigt' : C.etat === 'ok' ? `📳 Bras : ${Math.round(man.theta)}°` : '📳 Recherche des capteurs…'); const bd = q('.dw-bas [data-dw-doigt]'); bd.dataset.dwDoigt = man.doigt ? '0' : '1'; bd.textContent = man.doigt ? 'Utiliser les mouvements' : 'Jouer au doigt';
    const ps = document.querySelector('.dw-passer'); if (ps) ps.style.visibility = phase === 'place' ? '' : 'hidden';
    const position = man.doigt ? ['Pose ton pouce en bas', 'et garde-le là, sans bouger'] : ['Bras le long du corps', man.message === 'incline' ? 'Le haut du téléphone doit pointer vers le sol' : 'haut du téléphone vers le sol, puis ne bouge plus'], tirer = man.doigt ? 'Glisse ton pouce vers le haut !' : 'Lève le bras à l\'horizontale !';
    let e = 'place', T = position; const pret = man.etat === 'pret';
    if (g.phase === 'practice') { if (pr.etat === 'feu') { e = 'feu'; T = ['FEU !', tirer]; } else if (pr.etat === 'attend') { e = 'attend'; T = pr.piege ? [pr.piege, 'Un piège ! Ne bouge pas'] : ['Ne bouge plus…', 'Attends le vrai signal']; } else if (pr.etat === 'place') T = position; else { e = 'repos'; T = [pr.msg || 'Prêt à essayer ?', pr.meilleur ? `Ton meilleur temps : ${pr.meilleur} ms` : 'Touche « Essayer un duel »']; } }
    else if (g.cur?.drew) { e = 'fini'; T = g.cur.tot ? ['😬 Trop tôt !', 'Ce n\'était pas le vrai signal'] : ['💥 Tiré !', 'Résultat…']; }
    else if (phase === 'fire') { e = 'feu'; T = ['FEU !', tirer]; }
    else if (phase === 'aim') { const arme = Date.now() >= armedAt; e = arme ? 'attend' : 'prep'; T = arme ? ['Ne bouge plus…', 'Bouger maintenant = faux départ'] : ['Prépare-toi', 'Garde le bras baissé']; }
    else if (pret) { e = 'pret'; T = ['En position ✔', g.cur && g.cur.poses.length < 2 ? 'On attend ton adversaire' : 'Reste comme ça']; }
    if (zn.dataset.e !== e) zn.dataset.e = e; t('gros', T[0]); t('petit', T[1]);
  }
  setInterval(() => { if (phase === 'aim') peindre(); }, 200);
  function lier(root) {
    const z = root.querySelector('.dw-tel'); if (!z) return; document.body.classList.add('duelmode'); manette();
    z.querySelector('[data-dw-autoriser]').addEventListener('click', async () => { MANETTE.audio(); if (!man) return; const r = await man.capteurs.demander(); if (r !== 'ok') { man.auDoigt(true); UI.toast(r === 'refuse' ? 'Mouvements refusés : tu joues au doigt' : 'Pas de capteur : tu joues au doigt'); } direPose(); peindre(); });
    z.querySelectorAll('[data-dw-doigt]').forEach((b) => b.addEventListener('click', async (ev) => { ev.stopPropagation(); if (!man) return; const v = b.dataset.dwDoigt === '1'; if (!v) { const r = await man.capteurs.demander(); if (r !== 'ok') return UI.toast('Les capteurs ne répondent pas sur ce téléphone'); } man.auDoigt(v); direPose(); }));
    z.querySelector('[data-dw-3d]')?.addEventListener('click', (e) => { sans3d = !sans3d; try { localStorage.setItem('duel-sans-3d', sans3d ? '1' : '0'); } catch (x) { /* stockage bloqué */ } e.currentTarget.textContent = sans3d ? 'Voir en 3D' : 'Sans 3D'; vueIci(); });
    const zn = z.querySelector('.dw-zone'); let doigt = null; if (man?.doigt) man.lacher();
    zn.addEventListener('pointerdown', (e) => { MANETTE.audio(); if (!man?.doigt || doigt != null) return; e.preventDefault(); doigt = e.pointerId; try { zn.setPointerCapture(doigt); } catch (x) { /* rien */ } man.poser(e.clientY, Math.max(280, zn.clientHeight)); });
    zn.addEventListener('pointermove', (e) => { if (e.pointerId === doigt) man.glisser(e.clientY); });
    const fin = (e) => { if (e.pointerId === doigt) { doigt = null; man.lacher(); } }; zn.addEventListener('pointerup', fin); zn.addEventListener('pointercancel', fin); zn.addEventListener('touchstart', (e) => { if (man?.doigt) e.preventDefault(); }, { passive: false }); z.addEventListener('contextmenu', (e) => e.preventDefault());
    peindre();
  }

  const duelists = (g, big) => {
    const [a, b] = g.cur.pair;
    return `<div class="du-vs ${big ? 'big' : ''}"><div>${av(P(a), 'lg')}<b>${name(a)}</b></div><span class="du-x">VS</span><div>${av(P(b), 'lg')}<b>${name(b)}</b></div></div>`;
  };
  const step = (g) => `Duel ${g.round} / ${g.totalRounds}`;

  const parier = (g) => `<div class="card keep center"><p style="margin-top:0"><b>Qui va gagner ?</b> Bon pari : +30</p>
          <div class="row">${g.cur.pair.map((id) => `<button class="${g.cur.myBet === id ? '' : 'ghost'}" data-bet="${esc(id)}">${name(id)}</button>`).join('')}</div>
          <p class="muted" style="margin-bottom:0">Les paris ferment au signal 🤫</p></div>`;
  const passer = (t) => (UI.isHost() ? `<p class="center"><a class="link" data-host-action="next">${t}</a></p>` : '');
  const duel = (S, g) => (g.cur.me === 'duel' ? `${UI.header(g.round, g.totalRounds, step(g), 'À toi de jouer ! 🤠')}${zone(S, g)}` : `${UI.header(g.round, g.totalRounds, step(g), g.phase === 'fire' ? 'FEU ! 🔫' : 'Faites vos paris 💰')}${duelists(g)}${g.phase === 'fire' ? '' : parier(g)}`) + (g.phase === 'place' || g.cur.me === 'duel' ? `<div class="dw-passer">${passer('Commencer sans attendre')}</div>` : '');

  const screens = {
    intro(S, g) {
      return `${UI.header(1, 1, 'Le Duel de cowboys', 'Qui dégaine le plus vite ? 🤠')}
        <div class="card keep">${GAME.rules()}</div>
        <p class="center muted">On commence par un <b>entraînement</b> pour essayer.</p>
        ${UI.hostButton('Entraînement 🎯')}`;
    },

    practice(S, g) {
      if (S.spectator) return `<div class="dr-tv">${MANETTE.practiceBanner('Chacun fait des duels d\'essai sur son téléphone. Appuyez sur « Je suis prêt » quand vous avez compris.')}</div>`;
      return `${UI.header(1, 1, '🎯 Entraînement · rien ne compte', 'Essaie de dégainer !')}
        ${zone(S, g)}
        <div class="card keep center dw-essai"><button class="full" data-try>🔫 Essayer un duel</button>
          <div style="margin-top:10px">${MANETTE.readyBtn(S, g)}</div></div>
        <div class="card"><div class="pr-chips" data-live="ready"></div></div>
        ${passer('Passer l\'entraînement')}`;
    },
    place: duel, aim: duel, fire: duel,

    result(S, g) {
      const c = g.cur;
      const line = (id) => `<div class="score">${av(P(id))}<span class="n">${name(id)}${c.winner === id ? ' 🏆' : ''}</span><span class="p">${c.early.includes(id) ? (c.pieges?.[id] ? `😬 piégé par ${c.pieges[id]}` : c.avance?.[id] ? `😬 parti ${sec(c.avance[id])} avant « FEU ! »` : '😬 faux départ') : c.rt[id] != null ? `${c.rt[id]} ms` : c.winner ? '💥 touché avant de tirer' : '😴 pas tiré'}</span></div>`;
      return `${UI.header(g.round + 1, g.totalRounds + 1, step(g), c.winner ? `${name(c.winner)} gagne le duel ! 🤠` : esc(c.why))}
        <div class="card center reveal">${c.winner ? `${av(P(c.winner), 'lg')}<h2>${c.why === 'early' ? 'Victoire sur faux départ adverse !' : 'La gâchette la plus rapide !'}</h2>` : `<h2>${esc(c.why)}</h2>`}</div>
        <div class="card">${c.pair.map(line).join('')}</div>
        ${Object.keys(c.betsList).length ? `<div class="card"><h2>Paris</h2>${Object.entries(c.betsList).filter(([id]) => P(id)).map(([id, b]) => `<div class="score">${av(P(id), 'sm')}<span class="n">${name(id)} → ${name(b)}</span><span>${b === c.winner ? '✅' : '❌'}</span></div>`).join('')}</div>` : ''}
        <div class="card gains-card">${UI.gainsBlock(c.gains)}</div>
        <div class="card"><h2>Classement</h2>${UI.scoreboard(g.scores, UI.gainTotals(c.gains))}</div>
        ${UI.hostButton(g.round >= g.totalRounds ? 'Voir le podium 🏆' : 'Duel suivant 🤠')}`;
    },

    end: (S, g) => UI.endScreen(g),
  };

  const GAME = {
    rules: () => `<ol class="rules">
        <li>Deux duellistes, <b>bras le long du corps</b>, le haut du téléphone <b>vers le sol</b>. Ton cow-boy fait les mêmes gestes que toi.</li>
        <li>Après un silence imprévisible : <b>FEU !</b> Lève le bras <b>jusqu'à l'horizontale</b> : le premier arrivé à 90° tire.</li>
        <li>⚠️ Gare aux <b>feintes</b> : tonnerre, porte qui claque, cris, geste du shérif, faux « FEU ! »… Le seul vrai signal : <b>la cloche et FEU ! en très grand</b>, et ton téléphone vibre (sauf iPhone).</li>
        <li>Lever le bras avant = <b>faux départ</b>, duel perdu sur-le-champ ! Les autres parient sur le gagnant.</li>
        <li>Tiens bien ton téléphone, et garde de la place devant toi.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">Duel gagné : <b>+100</b> · bon pari : <b>+30</b> · pas de capteur ? tu joues au doigt</div>`,
    // affichage simple, sous la 3D : il prend le relais si l'écran ne sait pas afficher la 3D
    tv: (S, g) => {
      if (g.phase === 'practice') return screens.practice(S, g);
      if (g.phase === 'place' || g.phase === 'aim') return `${UI.header(g.round, g.totalRounds, step(g), g.phase === 'place' ? 'En position…' : 'Silence… 🤫')}${duelists(g, true)}<div class="du-zone wait big"><b>🤫</b><span>${g.phase === 'place' ? 'Bras le long du corps, haut du téléphone vers le sol' : 'Attendez le signal'}</span><small>${g.cur.bets} pari${g.cur.bets > 1 ? 's' : ''}</small></div>`;
      if (g.phase === 'fire') return `${UI.header(g.round, g.totalRounds, step(g), 'FEU ! 🔫')}${duelists(g, true)}<div class="du-zone fire big"><b class="du-fire">FEU !</b></div>`;
      return null;
    },
    // un duelliste garde le même écran de la mise en place au tir : rien ne se redessine sous ses doigts
    key: (S, g) => [g.cur?.me === 'duel' && ['place', 'aim', 'fire'].includes(g.phase) ? 'duel' : g.phase, g.round, g.cur?.myBet, MANETTE.isReady(g, S.you)].join('|'),
    screen: (S, g) => screens[g.phase](S, g),
    onState: (S, g) => {
      MANETTE.charger(S.spectator || ici() ? ENREGISTRES : ['tir']);
      cur = g; const avant = phase, neuf = g.phase !== phase; phase = g.phase;
      if (phase !== 'aim') leurre?.remove(); if (S.spectator) { programmer(g); if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(g); else ecran(); } if (g.phase === 'fire' && neuf && (!jeu || jeu.mort)) signal(); return; }
      joue = g.cur?.me === 'duel' && ['place', 'aim', 'fire'].includes(g.phase);
      if (g.phase !== 'practice') { pr.actif = false; clearTimeout(pr.minuteur); pr.etat = 'repos'; }
      if (g.phase === 'place' && (neuf || avant === '')) { envoyePose = null; if (joue && man && !g.cur.reprises) man.recalibrer(); }
      if (g.phase === 'aim' && neuf) armedAt = Date.now() + (g.cur.armIn || 0);
      if (!['aim', 'fire'].includes(g.phase)) leve = null;
      if (g.phase === 'fire' && neuf) { signalRecu(g); if (joue) signal(); else if (!S.tv) signal(); }
      if (!joue && g.phase !== 'practice') document.body.classList.remove('duelmode');
      direPose(); peindre(); vueIci(); programmer(g);
      if (g.phase === 'intro' && ici()) import('/duel/ecran.js').catch(() => {});   // on télécharge la 3D pendant la lecture des règles
    },
    live: { ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => {
      root.querySelectorAll('[data-bet]').forEach((b) => b.addEventListener('click', () => UI.send('bet', b.dataset.bet)));
      root.querySelector('[data-try]')?.addEventListener('click', () => man && essayer());
      if (!S.spectator) lier(root);
    },
  };
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'duel') { document.body.classList.remove('duelmode'); joue = false; cur = null; phase = ''; vueIci(); } });
  UI.registerGame('duel', GAME);
})();
