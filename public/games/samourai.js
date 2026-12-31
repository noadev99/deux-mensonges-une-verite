// ⚔️ Le Duel des samouraïs — ce fichier relie le salon au duel 3D (public/samourai/), chargé seulement quand on joue.
//   écran partagé → /samourai/ecran.js (jardin, samouraïs, caméra, arbre du tournoi)
//   téléphone     → /samourai/manette/telephone.js (gestes du sabre, ou doigt)
// Sans écran partagé, chaque téléphone affiche lui-même la scène, au-dessus de sa manette (vue « ici »), avec les mêmes règles.
(() => {
  const { esc, P, av, name } = UI, { tone, noise, colorOf, joue: entendre } = MANETTE, vib = (p) => navigator.vibrate?.(p);
  const NOMS = { haut: 'Vertical', gauche: 'Vers la gauche', droite: 'Vers la droite' }, FLECHES = { haut: '↓', gauche: '←', droite: '→' }, DIRS = ['gauche', 'haut', 'droite'];
  const GARDES = { haut: 'en haut', gauche: 'à gauche', droite: 'à droite' }, FLG = { haut: '↑', gauche: '←', droite: '→' }, VENUE = { haut: 'd\'en haut', gauche: 'de la gauche', droite: 'de la droite' };

  // ═══ Bruitages : acier, tambours, flûte et cordes calculés, doublés par les sons enregistrés ═══
  const ENREGISTRES = ['metal', 'swing', 'vent', 'corps', 'poing', 'bottes', 'coeur', 'cloche', 'foule', 'effort1', 'effort2', 'effort3'];
  let vent = null, balade = 0;
  function note(f, { dur = 1, vol = 0.1, type = 'sine', att = 0.005, d = 0, vib: vb = 0, glisse = 0, filtre = 0 } = {}) {
    const a = MANETTE.audio(); if (!a) return; const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f * (glisse ? 1 - glisse : 1), t); if (glisse) o.frequency.linearRampToValueAtTime(f, t + 0.16);
    if (vb) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * vb, t + dur * 0.6); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); let s = o; if (filtre) { const b = a.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = filtre; s = o.connect(b); } s.connect(g).connect(MANETTE.sortie()); o.start(t); o.stop(t + dur + 0.05);
  }
  function souffle(dur, vol, f0, f1, d = 0, Q = 1.2) { const a = MANETTE.audio(); if (!a) return; const t = a.currentTime + d, n = Math.ceil(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin((i / n) * Math.PI) ** 1.4; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = Q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.value = vol; s.connect(f).connect(g).connect(MANETTE.sortie()); s.start(t); }
  const acier = (v, h = 1, long = 1) => { [1, 1.483, 2.093, 2.741, 3.462, 4.237, 5.61].forEach((k, i) => { note(1730 * h * k * (1 + (Math.random() - 0.5) * 0.012), { dur: (1.5 - i * 0.17) * long, vol: (v * 0.13) / (1 + i * 0.45), att: 0.001 }); note(1730 * h * k * 1.0045, { dur: (1.2 - i * 0.14) * long, vol: (v * 0.07) / (1 + i * 0.5), att: 0.001 }); }); souffle(0.09, v * 0.9, 6200, 3000, 0, 0.6); note(210, { dur: 0.13, vol: v * 0.34, type: 'triangle' }); };
  const taiko = (v = 1, d = 0, f = 78) => { const a = MANETTE.audio(); if (!a) return; const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.8); g.gain.setValueAtTime(0.75 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.85); o.connect(g).connect(MANETTE.sortie()); o.start(t); o.stop(t + 0.9); souffle(0.07, 0.5 * v, 900, 260, d, 0.7); };
  const flute = (l, v = 0.075) => { let d = 0; for (const [f, t] of l) { if (f) { note(f, { dur: t * 1.25, vol: v, att: 0.12, vib: 0.011, glisse: 0.045, d }); note(f * 2, { dur: t, vol: v * 0.16, att: 0.16, d }); souffle(t, v * 0.55, f * 2.2, f * 1.9, d, 5); } d += t; } };
  const koto = (l, v = 0.13, pas = 0.16) => l.forEach((f, i) => { note(f, { dur: 1.5, vol: v, type: 'triangle', d: i * pas, filtre: 2600 }); note(f * 2.002, { dur: 0.7, vol: v * 0.35, d: i * pas }); });
  const gong = (v = 0.3) => [1, 1.52, 2.24, 2.9, 3.6].forEach((k, i) => note(92 * k, { dur: 5 - i * 0.7, vol: v / (1 + i * 0.7), att: 0.02 + i * 0.03 }));
  const bois = (d = 0, v = 0.3) => { note(1240, { dur: 0.09, vol: v, type: 'triangle', d }); note(1870, { dur: 0.05, vol: v * 0.5, d }); };
  const jardin = () => { if (!vent) vent = MANETTE.boucle('vent', 0.1); if (performance.now() - balade > 16000) { balade = performance.now(); flute([[440, 1.1], [523, 0.5], [587, 1.5], [0, 0.4], [523, 0.5], [440, 0.6], [392, 1.9]]); } };
  const kiai = (v) => entendre(`effort${1 + Math.floor(Math.random() * 3)}`, v, 0.92 + Math.random() * 0.14);
  const SONS = {
    tableau: () => { jardin(); koto([293, 440, 466, 587, 698, 880]); },
    annonce: (finale) => { for (let i = 0; i < (finale ? 9 : 6); i++) taiko(0.35 + i * 0.09, i * (0.3 - i * 0.02)); if (finale) gong(0.34); },
    pas: () => { entendre('bottes', 0.3, 1.1) || noise(0.08, 0.14, 700, -350); }, degaine: () => { souffle(0.55, 0.45, 2400, 7200, 0.42, 4); note(3900, { dur: 1.3, vol: 0.05, d: 0.85 }); note(5830, { dur: 0.9, vol: 0.03, d: 0.86 }); },
    compte: (n) => { if (n) { taiko(0.75, 0, 84); bois(0.02, 0.2); } else { taiko(1); taiko(0.7, 0.09, 60); gong(0.2); } },
    elan: (d, v = 1) => { entendre('swing', 0.75 * v, 1.05) || 0; souffle(0.2, 0.5 * v, 900, 3600, 0, 1.6); if (v === 1 && Math.random() < 0.55) kiai(0.4); },
    parade: () => souffle(0.12, 0.22, 1500, 2700, 0, 2), retenue: () => souffle(0.2, 0.2, 2100, 800, 0, 2), detour: () => souffle(0.13, 0.24, 1300, 3300, 0, 2.4),
    choc: (v, parfaite) => { acier(v, parfaite ? 1.12 : 0.94 + Math.random() * 0.12, parfaite ? 2.2 : 1); entendre('metal', 0.55 * v, 1); if (parfaite) { taiko(0.8, 0.02, 58); note(3520, { dur: 3, vol: 0.05, vib: 0.002 }); } vib(parfaite ? [40, 30, 90] : 45); },
    touche: () => { entendre('poing', 0.7); souffle(0.24, 0.55, 3200, 600, 0, 1); taiko(0.95, 0.03, 64); kiai(0.5); },
    suspens: () => { note(5274, { dur: 2.6, vol: 0.05, att: 0.3 }); note(62, { dur: 2.2, vol: 0.3, att: 0.5 }); taiko(0.5, 0, 52); taiko(0.6, 0.85, 52); },
    tranche: () => { souffle(0.42, 0.95, 1200, 6400, 0, 1.3); entendre('swing', 1, 0.8); acier(0.5, 1.3, 1.6); taiko(1, 0.1, 50); gong(0.26); }, chute: () => { entendre('corps', 0.8) || noise(0.35, 0.5, 340, -230); note(48, { dur: 0.4, vol: 0.35 }); },
    victoire: (finale) => { flute([[587, 0.5], [698, 0.4], [880, 1.5]], 0.1); koto([293, 440, 587, 880, 1174], 0.12, 0.11); if (finale) { gong(0.36); for (let i = 0; i < 12; i++) taiko(0.5 + i * 0.03, 0.6 + i * 0.16); entendre('foule', 0.5, 1, 0.6); } },
    fin: () => { vent?.stop(); vent = null; },
  };
  // Dans la main : une réponse immédiate, sans attendre le serveur
  const enMain = (dir, f = 0.7) => { vib(28); if (UI.state?.tv) { souffle(0.16, 0.3 + f * 0.25, 1000, dir === 'haut' ? 2600 : 3400, 0, 1.6); } };

  // ═══ Écran en 3D ═══
  let jeu = null, enCharge = false, erreur3d = false, sans3d = false; try { sans3d = localStorage.getItem('samourai-sans-3d') === '1'; } catch (e) { /* stockage bloqué */ }
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !sans3d && !erreur3d); };
  const enPartie = () => { const S = UI.state, p = S?.game?.phase; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'samourai' && S.game && p !== 'end' && (p !== 'intro' || S.spectator)); };
  const perso = (g, id) => { const r = g?.cb?.[id]; if (r?.ia) return { nom: r.nom, couleur: r.couleur, graine: r.graine, avatar: `<span class="sm-ronin">浪</span>`, ia: true }; const p = P(id); return p ? { nom: p.name, couleur: colorOf(id), graine: Math.max(0, (g?.participants || []).indexOf(id)), avatar: av(p) } : null; };
  const nomDe = (g, id) => esc(perso(g, id)?.nom || '?');
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `sm-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="sm-hud"></div><div class="sm-charge"><i>侍</i><b>Le Duel des samouraïs</b><span>Les cerisiers fleurissent…</span></div>'; document.body.append(boite);
    try {
      const { creerDuel } = await import('/samourai/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerDuel({ scene: boite, sons: SONS, actif: enPartie, moi: tel ? UI.state.you : null, quality: q == null ? (tel ? 1 : undefined) : Number(q), panneau: affiche, accueil, esc, heure, joueur: (id) => perso(UI.state?.game, id) });
      window.__samourai = jeu; if (enPartie()) jeu.maj(UI.state.game); else jeu.detruire();
      boite.querySelector('.sm-charge')?.classList.add('fini'); setTimeout(() => boite.querySelector('.sm-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; vueIci(); }
    enCharge = false;
  }
  UI.on('lame', (m) => jeu && !jeu.mort && jeu.lame(m));
  const $app = document.getElementById('app'); let mesure = null;
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('samouici', v);
    if (v && !mesure && window.ResizeObserver) { mesure = new ResizeObserver(() => document.body.style.setProperty('--sm-bas', `${$app.offsetHeight}px`)); mesure.observe($app); } if (!v && mesure) { mesure.disconnect(); mesure = null; document.body.style.removeProperty('--sm-bas'); }
    if (v) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); }
  }
  const TAILLES = { auto: 'Juste nous', 4: '4', 8: '8', 16: '16' };
  const accueil = (g) => `<div class="sm-accueil"><i>侍</i><h1>Le Duel des samouraïs</h1><p>Tournoi de <b>${g.places} combattants</b>${g.places > g.participants.filter(P).length && (g.taille !== 'auto' || g.participants.length === 1) ? ', les places libres sont tenues par des rōnins' : ''}</p>
      <div class="sm-gestes">${DIRS.map((d) => `<span><em>${FLECHES[d]}</em>${NOMS[d]}</span>`).join('')}</div><p class="petit">L'attaquant choisit sa direction. Le défenseur place son sabre <b>du côté d'où vient la lame</b> : en haut, à gauche ou à droite.<br>${UI.name(UI.state.hostId)} lance le tournoi ou l'entraînement sur son téléphone.</p></div>`;
  // affiche posée sur la scène à la fin d'un duel
  function affiche(g) {
    const c = g.c, w = c.vainqueur, l = w === c.a ? c.b : c.a, tot = UI.gainTotals(c.gains || {}), suite = g.arbre.flat().some((k) => !k.w && k !== g.arbre[g.r]?.[g.m]);
    return `<div class="sm-affiche"><small>${c.finale ? 'Champion du tournoi' : `Vainqueur · ${esc(g.tour || '')}`}</small><h2>${nomDe(g, w)}</h2><p>${c.raison === 'forfait' ? 'Victoire par forfait' : `${c.pts[w]} – ${c.pts[l]} contre ${nomDe(g, l)}`}</p>${c.parfaites ? '' : ''}</div>
      <div class="sm-affiche"><h3>Points</h3>${UI.scoreboard(g.scores, tot)}</div><p class="sm-suite">${suite ? 'Prochain duel dans un instant' : 'Le tournoi est terminé'}</p>`;
  }

  // ═══ Heure commune : celle du serveur, d'après l'aller-retour le plus rapide ═══
  let horloge = null, base = 0, secours = 0, cur = null, phase = ''; const mesures = [];
  function mesurer() { const d = Date.now() - performance.now(); if (Math.abs(d - base) > 40) { base = d; mesures.length = 0; } const a = performance.now(); UI.emit('echo', (s) => { const b = performance.now(); if (!Number.isFinite(s)) return; mesures.push({ rtt: b - a, ecart: s - (a + b) / 2 }); if (mesures.length > 12) mesures.shift(); horloge = mesures.reduce((m, x) => (x.rtt < m.rtt ? x : m)); }); }
  setInterval(() => { if (cur && phase !== 'end') mesurer(); }, 1100);
  const heure = () => performance.now() + (horloge ? horloge.ecart : secours);

  // ═══ Téléphone : le sabre ═══
  let man = null, charge = null, joue = false, envoyePret = null, retenu = false, eclair = null, reglage = false;
  function manette() {
    charge = charge || import('/samourai/manette/telephone.js').then((m) => { man = m.creerManette({ emettre: (d) => { if (!joue && cur?.phase !== 'practice') return; UI.emit('lame', d); if (jeu && !jeu.mort && ici()) jeu.lame({ p: UI.state.you, ...d }); }, surCoup, surZone, surGarde: () => { direPret(); peindre(); }, surChange: peindre }); man.R = m.REGLAGES; setTimeout(peindre, 2700); role(); peindre(); return man; }).catch((e) => { charge = null; console.error(e); UI.toast('Connexion lente : recharge la page'); });
    return charge;
  }
  const direPret = () => { if (phase !== 'entree' || !joue || !man) return; const ok = !!man.garde; if (ok !== envoyePret) { envoyePret = ok; UI.send('pret', ok); } };
  // la garde : envoyée à chaque changement, datée à l'heure commune
  const dater = (t) => Math.round(t + (horloge ? horloge.ecart : secours));
  function surZone(z) {
    if (man?.defense && z.dir) vib(18); if (phase === 'practice') { pr.gardes.push(z); if (pr.gardes.length > 12) pr.gardes.shift(); } else if (joue && ['compte', 'combat', 'manche'].includes(phase)) UI.send('garde', { dir: z.dir, at: dater(z.t) });
  }
  let cleGarde = '';
  function role() {
    if (!man) return; const c = cur?.c; man.defense = phase === 'practice' ? pr.mode === 'parade' : !!(joue && c && c.def === UI.state.you && ['compte', 'combat', 'manche'].includes(phase));
    const k = joue && ['compte', 'combat'].includes(phase) ? `${cur.round}|${c.manche}|${c.def}` : ''; if (k !== cleGarde) { cleGarde = k; if (k) UI.send('garde', { dir: man.zone, at: dater(performance.now()) }); }
  }
  function surCoup(c) {
    if (!joue && phase !== 'practice') return; enMain(c.dir, c.force); eclair = { dir: c.dir, t: performance.now() };
    if (phase === 'practice') return essaiCoup(c); if (phase === 'combat') UI.send('geste', { dir: c.dir, feinte: retenu, at: Math.round(c.t + (horloge ? horloge.ecart : secours)) });
    setTimeout(peindre, 420);
  }

  // ═══ Entraînement : attaquer librement, ou parer la lame dessinée sur le téléphone ═══
  const pr = { mode: 'libre', msg: '', n: 0, bien: 0, coup: null, minuteur: 0, gardes: [] };
  function exercice() { MANETTE.audio(); pr.mode = pr.mode === 'parade' ? 'libre' : 'parade'; pr.n = pr.bien = 0; pr.msg = ''; clearTimeout(pr.minuteur); pr.coup = null; pr.gardes = []; role(); if (pr.mode === 'parade') prochainCoup(1800); peindre(); }
  function prochainCoup(d) { clearTimeout(pr.minuteur); pr.minuteur = setTimeout(() => { if (pr.mode !== 'parade' || phase !== 'practice') return; const a = DIRS[Math.floor(Math.random() * 3)], feinte = pr.n > 2 && Math.random() < 0.4, duree = Math.max(760, 1500 - pr.n * 70); pr.msg = ''; pr.coup = { dir: a, puis: feinte ? DIRS.filter((x) => x !== a)[Math.floor(Math.random() * 2)] : null, t: performance.now(), d: duree, impact: performance.now() + duree }; pr.n++; animer(); pr.minuteur = setTimeout(jugerEssai, duree + 110); }, d); }
  function essaiCoup(c) { if (pr.mode === 'parade') return; pr.msg = `${FLECHES[c.dir]} Coup ${NOMS[c.dir].toLowerCase()}`; peindre(); }
  function jugerEssai() { const k = pr.coup; if (!k) return; const v = k.puis || k.dir, l = pr.gardes, p = l.find((x, i) => x.dir === v && x.t <= k.impact + 90 && (l[i + 1]?.t ?? Infinity) >= k.impact - 60); k.fini = true; if (p) { pr.bien++; SONS.choc(p.t > k.impact - 200 ? 0.9 : 0.6, p.t > k.impact - 200); } pr.msg = p ? (p.t > k.impact - 200 ? '✨ Parade parfaite !' : '⚔️ Paré !') : `Elle venait ${VENUE[v]}${k.puis ? ' : c\'était une feinte' : ''}`; peindre(); prochainCoup(1500); }
  function animer() { const k = pr.coup, z = document.querySelector('.sm-lame-essai'); if (!z || !k || k.fini || phase !== 'practice') { if (z) z.style.opacity = 0; return; } const u = Math.min(1, (performance.now() - k.t) / k.d), d = k.puis && u > 0.42 ? k.puis : k.dir, w = k.puis ? (u > 0.42 ? (u - 0.42) / 0.58 : u / 0.42 * 0.5) : u, p = w < 0.5 ? w * 2 : 1, f = w < 0.5 ? 0 : ((w - 0.5) * 2) ** 1.7; const A = { haut: [0, -46, 0, -10, 90], gauche: [-78, 0, -40, 0, 0], droite: [78, 0, 40, 0, 180] }[d]; z.style.opacity = 1; z.setAttribute('transform', `translate(${110 + A[0] * p + (A[2] - A[0]) * f} ${70 + A[1] * p + (A[3] - A[1]) * f}) rotate(${A[4]})`); requestAnimationFrame(animer); }

  // ═══ Affichage du téléphone : mis à jour sans tout redessiner ═══
  const zone = (S) => `<div class="sm-tel" data-etape="jouer">
      <div class="sm-auto"><p>Ton téléphone devient un <b>katana</b>. Il doit pouvoir lire tes <b>mouvements</b>.</p><button data-sm-autoriser>Autoriser les mouvements 📳</button><button class="chipbtn" data-sm-doigt="1">Jouer au doigt à la place</button></div>
      <div class="sm-zone" data-sm-zone><svg viewBox="0 0 220 140" aria-hidden="true"><g class="fl"><path data-f="gauche" d="M58 70H18M32 54L16 70l16 16"/><path data-f="droite" d="M162 70h40M188 54l16 16-16 16"/><path data-f="haut" d="M110 96v32M96 114l14 16 14-16"/></g><g class="zn"><path data-z="gauche" d="M20 40V104"/><path data-z="droite" d="M200 40V104"/><path data-z="haut" d="M74 8H146"/></g><g class="sabre"><path class="l" d="M110 84Q104 44 112 8"/><path class="g" d="M98 86h24"/><path class="p" d="M110 90v26"/></g><g class="sm-lame-essai" style="opacity:0"><path d="M-34 0H34M22-9L36 0 22 9"/></g></svg>
        <b data-d="gros"></b><span data-d="petit"></span></div>
      <div class="sm-taps">${DIRS.map((d) => `<button data-sm-tap="${d}" aria-label="${NOMS[d]}">${FLECHES[d]}</button>`).join('')}</div>
      <button class="sm-feinte" data-sm-feinte><b>FEINTE</b><small>garde appuyé, puis lance ton geste : la lame partira… et reviendra</small></button>
      <div class="sm-bas"><span data-d="capt"></span><button class="chipbtn" data-sm-reglage>Sensibilité</button>${S.tv || erreur3d ? '' : `<button class="chipbtn" data-sm-3d>${sans3d ? 'Voir en 3D' : 'Sans 3D'}</button>`}<button class="chipbtn" data-sm-doigt></button></div>
      <label class="sm-reglage"><span>Gestes amples</span><input type="range" min="0" max="100" step="5" data-sm-seuil aria-label="Sensibilité aux gestes"><span>Petits gestes</span></label></div>`;
  function peindre() {
    const z = document.querySelector('.sm-tel'), g = cur; if (!z || !g) return; const q = (s) => z.querySelector(s), t = (s, v) => { const e = q(`[data-d=${s}]`); if (e && e.textContent !== v) e.textContent = v; }; if (!man) { t('gros', 'Un instant…'); return; }
    const C = man.capteurs, c = g.c; if (!man.doigt && (C.etat === 'absent' || C.etat === 'refuse')) man.auDoigt(true); z.dataset.etape = !man.doigt && C.aDemander() ? 'autoriser' : 'jouer'; z.classList.toggle('doigt', man.doigt); z.classList.toggle('regle', reglage && !man.doigt);
    const def = man.defense, zn0 = def ? man.zone : null; if (z.classList.contains('garde') !== def) { z.classList.toggle('garde', def); z.querySelectorAll('[data-sm-tap]').forEach((b) => { b.textContent = (def ? FLG : FLECHES)[b.dataset.smTap]; }); } z.querySelectorAll('[data-z]').forEach((f) => f.classList.toggle('on', f.dataset.z === zn0)); z.querySelectorAll('[data-sm-tap]').forEach((f) => f.classList.toggle('on', def && f.dataset.smTap === zn0));
    const px = zn0 === 'haut' ? 0 : man.x, py = zn0 && zn0 !== 'haut' ? 0 : Math.max(0, man.y); q('.sabre').style.transform = def ? `translate(${(px * 58).toFixed(0)}px, ${(-py * 44).toFixed(0)}px) rotate(${(-84 * py).toFixed(0)}deg) scale(.7)` : `rotate(${(man.x * 62).toFixed(0)}deg) translateY(${(-man.y * 10).toFixed(0)}px)`; t('capt', man.doigt ? '👆 Au doigt' : C.etat === 'ok' ? '📳 Mouvements' : '📳 Recherche des capteurs…'); const bd = q('.sm-bas [data-sm-doigt]'); bd.dataset.smDoigt = man.doigt ? '0' : '1'; bd.textContent = man.doigt ? 'Utiliser les mouvements' : 'Au doigt';
    const vif = eclair && performance.now() - eclair.t < 400 ? eclair.dir : null; z.querySelectorAll('[data-f]').forEach((f) => f.classList.toggle('on', f.dataset.f === vif));
    const s = q('[data-sm-seuil]'), R = man.R; if (document.activeElement !== s) s.value = Math.round((1 - (man.seuil - R.min) / (R.max - R.min)) * 100);
    const geste = man.doigt ? 'Glisse ou touche une flèche' : 'Donne un vrai coup de sabre', tenu = man.doigt ? 'Glisse vers le haut, la gauche ou la droite, et reste appuyé' : 'Lève ton téléphone, ou va à gauche ou à droite', moi = UI.state.you, att = c?.att === moi; let e = 'attend', T = ['', ''];
    if (phase === 'practice') { e = pr.mode === 'parade' ? 'defense' : 'garde'; T = pr.mode === 'parade' ? [pr.msg || (zn0 ? `Garde ${GARDES[zn0]}` : pr.coup && !pr.coup.fini ? 'Va du côté de la flèche !' : 'Regarde la flèche…'), pr.n > 1 || pr.coup?.fini ? `${pr.bien} parade${pr.bien > 1 ? 's' : ''} sur ${pr.coup?.fini ? pr.n : Math.max(0, pr.n - 1)}` : tenu] : [pr.msg || 'Donne un coup !', `${geste} : ↓ ← →`]; }
    else if (g.absent) T = [g.absent === moi ? 'Te revoilà' : 'On attend ton adversaire', 'Sa connexion a été coupée'];
    else if (phase === 'entree') { const ok = man.garde; e = ok ? 'pret' : 'garde'; T = ok ? ['En garde ✔', c.prets.length < 2 ? 'On attend ton adversaire' : 'Le duel commence'] : ['Tiens-le comme un sabre', 'Le haut du téléphone pointé vers l\'écran, un peu levé']; }
    else if (phase === 'compte') { e = att ? 'attaque' : 'defense'; T = [att ? 'Tu vas attaquer' : 'Tu vas défendre', att ? 'Dès « DUEL ! », choisis ton coup' : tenu]; }
    else if (phase === 'combat' && c.etape === 'impact') { const i = c.issue; e = 'attend'; T = i?.type === 'parfaite' ? (i.qui === moi ? ['✨ Parade parfaite !', 'À toi : attaque vite'] : ['Parade parfaite', 'Tu es déséquilibré : défends-toi !']) : i?.type === 'paree' ? (i.qui === moi ? ['⚔️ Paré !', 'À toi d\'attaquer'] : ['Il a paré', 'Prépare ta défense']) : i?.type === 'hesite' ? ['Trop d\'hésitation', 'L\'attaque change de camp'] : ['', '']; if (T[0] === 'Il a paré') T[0] = 'Coup paré'; }
    else if (phase === 'combat') { e = att ? 'attaque' : 'defense'; T = att ? ['ATTAQUE !', c.etape === 'coup' ? 'Change de direction maintenant pour feinter' : geste] : zn0 ? [`Garde ${GARDES[zn0]}`, 'Change de côté si la lame change'] : ['DÉFENDS !', tenu]; }
    else if (phase === 'manche') { const w = c.issue?.qui === moi; e = w ? 'pret' : 'touche'; T = [w ? 'Touché !' : 'Tu es touché', `${c.pts[moi]} – ${c.pts[moi === c.a ? c.b : c.a]} · ${w ? 'tu défends à la reprise' : c.issue?.rate === 'direction' ? `la lame venait ${VENUE[c.issue.dir]}` : 'tu attaques à la reprise'}`]; }
    const zn = q('.sm-zone'); if (zn.dataset.e !== e) zn.dataset.e = e; t('gros', T[0]); t('petit', T[1]); z.classList.toggle('attaque', e === 'attaque' && phase === 'combat');
  }
  setInterval(() => { if (joue || phase === 'practice') peindre(); }, 150);
  function lier(root) {
    const z = root.querySelector('.sm-tel'); if (!z) return; document.body.classList.add('samoumode'); manette(); const cl = (s, f) => z.querySelectorAll(s).forEach((b) => b.addEventListener('click', f));
    cl('[data-sm-autoriser]', async () => { MANETTE.audio(); if (!man) return; const r = await man.capteurs.demander(); if (r !== 'ok') { man.auDoigt(true); UI.toast(r === 'refuse' ? 'Mouvements refusés : tu joues au doigt' : 'Pas de capteur : tu joues au doigt'); } direPret(); peindre(); });
    cl('[data-sm-doigt]', async (ev) => { if (!man) return; const v = ev.currentTarget.dataset.smDoigt === '1'; if (!v) { const r = await man.capteurs.demander(); if (r !== 'ok') return UI.toast('Les capteurs ne répondent pas sur ce téléphone'); } man.auDoigt(v); direPret(); });
    cl('[data-sm-reglage]', () => { reglage = !reglage; peindre(); }); z.querySelector('[data-sm-seuil]').addEventListener('input', (e) => { if (man) man.regler(man.R.max - (e.target.value / 100) * (man.R.max - man.R.min)); });
    cl('[data-sm-3d]', (e) => { sans3d = !sans3d; try { localStorage.setItem('samourai-sans-3d', sans3d ? '1' : '0'); } catch (x) { /* stockage bloqué */ } e.currentTarget.textContent = sans3d ? 'Voir en 3D' : 'Sans 3D'; vueIci(); });
    z.querySelectorAll('[data-sm-tap]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); MANETTE.audio(); man?.taper(b.dataset.smTap); if (man?.defense) try { b.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } })); z.querySelectorAll('[data-sm-tap]').forEach((b) => { for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { if (man?.defense) man.lacher(); }); });
    const f = z.querySelector('[data-sm-feinte]'), tenir = (v) => { retenu = v; f.classList.toggle('on', v); }; f.addEventListener('pointerdown', (e) => { e.preventDefault(); MANETTE.audio(); vib(15); try { f.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } tenir(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) f.addEventListener(n, () => tenir(false));
    const zn = z.querySelector('.sm-zone'); let doigt = null; zn.addEventListener('pointerdown', (e) => { MANETTE.audio(); if (!man?.doigt || doigt != null) return; e.preventDefault(); doigt = e.pointerId; try { zn.setPointerCapture(doigt); } catch (x) { /* rien */ } man.poser(e.clientX, e.clientY); }); zn.addEventListener('pointermove', (e) => { if (e.pointerId === doigt) man.glisser(e.clientX, e.clientY); }); const fin = (e) => { if (e.pointerId === doigt) { doigt = null; man.lacher(); } }; zn.addEventListener('pointerup', fin); zn.addEventListener('pointercancel', fin);
    z.addEventListener('touchstart', (e) => { if (!e.target.closest('input, .chipbtn, .sm-auto')) { if (e.cancelable) e.preventDefault(); } }, { passive: false }); z.addEventListener('contextmenu', (e) => e.preventDefault()); tenir(false); peindre();
  }

  // ═══ Écrans du téléphone ═══
  const tour = (g) => g.tour || 'Tournoi', passer = (t) => (UI.isHost() ? `<p class="center"><a class="link" data-host-action="next">${t}</a></p>` : '');
  const versus = (g) => { const c = g.c, F = (id) => { const j = perso(g, id); return `<div>${j?.avatar || ''}<b>${esc(j?.nom || '?')}</b><span class="sm-pts">${'●'.repeat(c.pts[id])}${'○'.repeat(Math.max(0, c.but - c.pts[id]))}</span><small>${['combat', 'manche'].includes(g.phase) ? (id === c.att ? 'attaque' : 'défend') : ''}</small></div>`; }; return `<div class="sm-vs">${F(c.a)}<i>対</i>${F(c.b)}</div>`; };
  const TITRES = { 1: 'Finale', 2: 'Demi-finales', 4: 'Quarts de finale', 8: 'Huitièmes de finale' };
  const arbre = (g) => `<div class="card sm-liste">${g.arbre.map((l, r) => `<h2>${TITRES[l.length] || ''}</h2>${l.map((k, m) => (k.a || k.b ? `<div class="${r === g.r && m === g.m ? 'encours' : ''}"><span class="${k.w === k.a && k.w ? 'gagne' : ''}">${k.a ? nomDe(g, k.a) : '…'}</span><em>${k.pts ? `${k.pts[k.a] ?? ''} – ${k.pts[k.b] ?? ''}` : k.w && !k.b ? 'exempt' : 'contre'}</em><span class="${k.w === k.b && k.w ? 'gagne' : ''}">${k.b ? nomDe(g, k.b) : k.w ? '' : '…'}</span></div>` : '')).join('')}`).join('')}</div>`;
  const elimine = (g, id) => g.arbre?.flat().some((k) => k.w && k.w !== id && (k.a === id || k.b === id));
  const moiEn = (g) => g.c && (g.c.a === UI.state.you || g.c.b === UI.state.you);
  const combat = (S, g) => (g.c.me === 'duel' ? `${UI.header(g.r + 1, g.arbre.length, tour(g), 'À toi de combattre ⚔️')}<div data-live="versus"></div>${zone(S)}${g.phase === 'entree' ? '' : ''}` : `${UI.header(g.r + 1, g.arbre.length, tour(g), elimine(g, S.you) ? 'Le tournoi continue' : 'Observe tes futurs adversaires 👀')}<div data-live="versus"></div><div class="card keep center"><p>${S.tv || ici() ? 'Regarde bien les lames : qui feinte ? De quel côté ?' : 'Le duel est en cours.'}</p></div>${g.phase === 'entree' ? passer('Commencer sans attendre') : ''}`);
  const GAME = {
    rules: () => `<ol class="rules">
        <li>Tiens ton téléphone <b>comme un sabre</b>, le haut pointé vers l'écran. Ton samouraï suit tes mouvements.</li>
        <li><b>Attaque</b> : donne un vrai coup vers le bas ↓, la gauche ← ou la droite →.</li>
        <li><b>Défense</b> : place ton sabre <b>du côté d'où vient la lame</b>. <b>Lève</b> le téléphone pour couvrir en haut, amène-le <b>à gauche</b> ou <b>à droite</b> pour couvrir ce côté, et restes-y. Si tu y arrives au dernier moment, c'est une <b>parade parfaite</b>.</li>
        <li><b>Feinte</b> : pars d'un côté, puis change de direction avant que la lame ne tombe. Ou garde le bouton FEINTE appuyé pour retenir ton coup.</li>
        <li>Parer te donne l'attaque. <b>2 touches</b> pour gagner un duel, 3 en finale. Le perdant est éliminé.</li>
        <li>Tiens bien ton téléphone, et garde de la place autour de toi.</li></ol>
      <div class="muted" style="font-size:.92rem">Duel gagné : <b>+100</b> · coup porté : <b>+20</b> · parade parfaite : <b>+10</b> · champion : <b>+150</b> · pas de capteur ? tu joues au doigt</div>`,
    tv: (S, g) => (g.phase === 'end' ? null : g.phase === 'intro' ? `<div class="sm-simple">${accueil(g)}</div>` : g.phase === 'practice' ? `<div class="dr-tv">${MANETTE.practiceBanner('Essayez les trois coups et la parade sur vos téléphones.')}</div>` : `${UI.header(g.r + 1, g.arbre.length, tour(g), g.phase === 'combat' ? 'Duel !' : '')}${versus(g)}${g.phase === 'tableau' || g.phase === 'final' ? arbre(g) : `<div class="card center"><h2>${g.c.etape === 'coup' ? `La lame part ${FLECHES[g.c.coup?.dir] || ''}` : g.c.issue?.type === 'touche' ? 'Touché !' : 'En garde'}</h2></div>`}`),
    // le combattant garde le même écran du début à la fin : rien ne se redessine sous ses doigts
    key: (S, g) => [g.phase === 'intro' ? `intro${g.taille}${g.places}` : g.phase === 'practice' ? `essai${MANETTE.isReady(g, S.you)}` : ['entree', 'compte', 'combat', 'manche'].includes(g.phase) ? (S.spectator ? `${g.phase}${g.c.etape}${g.c.coup?.dir}` : g.c.me === 'duel' ? 'duel' : `voir${g.phase === 'entree'}`) : g.phase, g.round].join('|'),
    screen: (S, g) => {
      if (g.phase === 'intro') return `${UI.header(1, 1, 'Le Duel des samouraïs', 'Ton téléphone est un katana ⚔️')}
        ${UI.isHost() ? `<div class="card keep"><h2>Nombre de participants</h2><div class="sm-choix">${Object.entries(TAILLES).map(([v, l]) => `<button class="${g.taille === v ? '' : 'ghost'}" data-sm-taille="${v}" aria-pressed="${g.taille === v}">${l}</button>`).join('')}</div><p class="muted" style="margin:8px 0 0">${g.taille === 'auto' ? (g.participants.length === 1 ? 'Seul, tu affrontes trois rōnins, joués par l\'ordinateur.' : 'Le tableau s\'adapte au nombre de joueurs.') : 'Les places libres sont prises par des rōnins, joués par l\'ordinateur.'}</p></div>
        <div class="sm-lancer"><button class="alt" data-sm-tournoi>Lancer le tournoi ⚔️</button><button class="ghost" data-host-action="next">Mode entraînement 🎯</button></div>` : `<p class="center muted">${UI.name(S.hostId)} lance le tournoi ou l'entraînement.</p>`}
        <div class="card keep"><h2>Explication des gestes</h2>${GAME.rules()}</div>`;
      if (g.phase === 'practice') return `${UI.header(1, 1, '🎯 Entraînement · rien ne compte', 'Essaie ton sabre')}${zone(S)}<div class="card keep center sm-essai"><button class="ghost" data-sm-exo>S'entraîner à parer 🛡️</button>${MANETTE.readyBtn(S, g)}</div><div class="card"><div class="pr-chips" data-live="ready"></div></div>${passer('Lancer le tournoi sans attendre')}`;
      if (g.phase === 'tableau') return `${UI.header(g.r + 1, g.arbre.length, tour(g), moiEn(g) ? 'C\'est à toi ! Prépare ton sabre ⚔️' : 'Prochain duel')}${versus(g)}${arbre(g)}${passer('Faire entrer les combattants')}`;
      if (g.phase === 'final') { const c = g.c, moi = moiEn(g), w = c.vainqueur; return `${UI.header(g.r + 1, g.arbre.length, tour(g), moi ? (w === S.you ? 'Victoire ! 🏯' : 'Tu es éliminé') : `${nomDe(g, w)} l'emporte`)}<div class="sm-apres">${versus(g)}${Object.keys(c.gains || {}).length ? `<div class="card gains-card">${UI.gainsBlock(c.gains)}</div>` : ''}${UI.hostButton('Continuer ⚔️')}</div>`; }
      if (g.phase === 'end') { const j = perso(g, g.champion); return `${j ? `<div class="card center reveal sm-champion"><small>Champion du tournoi</small><h2>${esc(j.nom)}</h2></div>` : ''}${UI.endScreen(g)}`; }
      return combat(S, g);
    },
    onState: (S, g) => {
      secours = secours && Math.abs(g.t - performance.now() - secours) > 3000 ? g.t - performance.now() : Math.max(secours, g.t - performance.now()); if (!horloge) mesurer();
      MANETTE.charger(S.spectator || ici() ? ENREGISTRES : ['swing']); const neuf = g.phase !== phase; cur = g; phase = g.phase;
      if (S.spectator) { if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(g); else ecran(); } return; }
      joue = g.c?.me === 'duel' && ['entree', 'compte', 'combat', 'manche'].includes(g.phase);
      if (g.phase !== 'practice') { pr.mode = 'libre'; pr.msg = ''; pr.coup = null; clearTimeout(pr.minuteur); } if (g.phase === 'entree' && neuf) { envoyePret = null; }
      if (joue || g.phase === 'tableau' && moiEn(g)) manette(); if (!joue && g.phase !== 'practice') { document.body.classList.remove('samoumode'); retenu = false; }
      const i = g.c?.issue; if (joue && i && i.n !== vu) { vu = i.n; if (i.type === 'touche') vib(i.qui === S.you ? [30, 40, 60] : 260); else if (i.type === 'paree' || i.type === 'parfaite') { vib(i.type === 'parfaite' ? [40, 30, 110] : 60); if (S.tv) acier(0.35, 1.1, 0.6); } } if (g.phase === 'final' && neuf && moiEn(g)) vib(g.c.vainqueur === S.you ? [60, 50, 60, 50, 140] : 420);
      role(); direPret(); peindre(); vueIci(); if (g.phase === 'intro' && ici()) import('/samourai/ecran.js').catch(() => {});
    },
    live: { ready: (S, g) => MANETTE.readyChips(g), versus: (S, g) => (g.c ? versus(g) : '') },
    bind: (S, g, root) => {
      root.querySelectorAll('[data-sm-taille]').forEach((b) => b.addEventListener('click', () => UI.send('taille', b.dataset.smTaille))); root.querySelector('[data-sm-tournoi]')?.addEventListener('click', () => { MANETTE.audio(); UI.send('tournoi'); });
      root.querySelector('[data-sm-exo]')?.addEventListener('click', (e) => { exercice(); e.currentTarget.textContent = pr.mode === 'parade' ? 'Revenir aux attaques ⚔️' : 'S\'entraîner à parer 🛡️'; }); if (!S.spectator) lier(root);
    },
  };
  let vu = 0;
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'samourai') { document.body.classList.remove('samoumode'); joue = false; cur = null; phase = ''; vueIci(); } });
  UI.registerGame('samourai', GAME);
})();
