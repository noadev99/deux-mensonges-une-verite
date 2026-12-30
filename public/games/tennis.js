// 🎾 Le Tennis : Grand Chelem — ce fichier relie le salon au match en 3D (public/tennis/), chargé seulement quand on joue.
//   écran partagé → /tennis/ecran.js (stade, joueurs, balle, caméras) · téléphone → /tennis/manette/panneau.js (la raquette)
// Sans écran partagé, chaque téléphone affiche lui-même le court au-dessus de sa manette (vue « ici »).
(() => {
  const { esc, P } = UI, { colorOf } = MANETTE, vib = (p) => navigator.vibrate?.(p), lireS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let jeu = null, enCharge = false, erreur3d = false, sans3d = lireS('tennis-sans-3d') === '1', B = null, I = null, chargeB = null, sons = null, cur = null, phase = '', pan = null, chargeP = null;
  const regles = () => (chargeB = chargeB || Promise.all([import('/tennis/regles.js'), import('/tennis/interface.js'), import('/tennis/sons.js')]).then(([, i, s]) => { B = globalThis.TENNIS; I = i; sons = s.creerSons({ audio: () => MANETTE.audio(), sortie: () => MANETTE.sortie() }); return B; }).catch((e) => { chargeB = null; throw e; }));

  // ═══ Heure commune : celle du serveur, d'après l'aller-retour le plus rapide ═══
  let horloge = null, base = 0, secours = Date.now() - performance.now(), tMesure = 0; const mesures = [];
  function mesurer() { const d = Date.now() - performance.now(); if (Math.abs(d - base) > 40) { base = d; mesures.length = 0; } const a = performance.now(); UI.emit('echo', (s) => { const b = performance.now(); if (!Number.isFinite(s)) return; mesures.push({ rtt: b - a, ecart: s - (a + b) / 2 }); if (mesures.length > 12) mesures.shift(); horloge = mesures.reduce((m, x) => (x.rtt < m.rtt ? x : m)); }); }
  setInterval(() => { if (cur && phase !== 'end' && ++tMesure % (mesures.length < 6 ? 1 : 4) === 0) mesurer(); }, 450);
  const heure = () => performance.now() + (horloge ? horloge.ecart : secours);

  // ═══ Écran en 3D ═══
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !sans3d && !erreur3d); };
  const enPartie = () => { const S = UI.state, p = S?.game?.phase; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'tennis' && S.game && p !== 'end' && (p !== 'intro' || S.spectator)); };
  const joueur = (id) => { const g = UI.state?.game, r = g?.cb?.[id]; if (r) return { nom: r.nom, graine: r.graine + 3, couleur: '#ccc' }; const p = P(id); return p ? { nom: p.name, couleur: colorOf(id), graine: Math.max(0, (g?.participants || []).indexOf(id)) } : null; }, nom = (id) => esc(joueur(id)?.nom || '?');
  const SCORES = { 'zéro': 0, quinze: 15, trente: 30, quarante: 40 };
  function dire(cle, texte) { if (cle === 'score') { const g = cur || UI.state?.game, m = /^(\S+), (\S+)$/.exec(texte), a = /^(\S+) A$/.exec(texte); cle = m && m[1] in SCORES && m[2] in SCORES ? `s${SCORES[m[1]]}_${SCORES[m[2]]}` : a ? `s${SCORES[a[1]]}_a` : texte === 'Égalité' ? 'egalite' : /^Avantage/.test(texte) ? (g?.score?.serveur?.camp === g?.res?.camp ? 'avservice' : 'avretour') : null; } if (cle) window.VOIX?.dire(cle, { texte: false }); }
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), surface = UI.state.game.surface, boite = document.createElement('div'); boite.className = `tn-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="tn-hud"></div><div class="tn-charge"><b>Le Tennis</b><span>On prépare le court…</span></div>'; document.body.append(boite);
    try {
      const [{ creerEcran }] = await Promise.all([import('/tennis/ecran.js'), regles()]), q = new URLSearchParams(location.search).get('qualite'); style();
      jeu = await creerEcran({ scene: boite, regles: B, sons, actif: enPartie, heure, surface, moi: tel ? UI.state.you : null, quality: q == null ? (tel ? 1 : undefined) : Number(q), accueil, esc, joueur, dire });
      window.__tennis = jeu; if (enPartie()) montrer(UI.state.game); else jeu.detruire(); boite.querySelector('.tn-charge')?.classList.add('fini'); setTimeout(() => boite.querySelector('.tn-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; vueIci(); }
    enCharge = false;
  }
  // l'hôte change de court : on reconstruit le stade
  function montrer(g) { if (!jeu || jeu.mort) return ecran(); if (jeu.surface !== g.surface && !enCharge) { jeu.detruire(); jeu = null; return ecran(); } jeu.maj(g); }
  function style() { if (document.getElementById('tn-style')) return; const s = document.createElement('style'); s.id = 'tn-style'; s.textContent = I.STYLE; document.head.append(s); }
  const $app = document.getElementById('app'); let mesure = null;
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('tennisici', v); if (v && !mesure && window.ResizeObserver) { mesure = new ResizeObserver(() => document.body.style.setProperty('--tn-bas', `${$app.offsetHeight}px`)); mesure.observe($app); } if (!v && mesure) { mesure.disconnect(); mesure = null; document.body.style.removeProperty('--tn-bas'); }
    if (v) montrer(UI.state.game);
  }
  const SURF = { terre: 'Terre battue', gazon: 'Gazon', dur: 'Court dur', nuit: 'Nocturne' }, EPREUVES = { auto: 'Auto', match: 'Un match', t4: 'Tournoi à 4', t8: 'Tournoi à 8', t16: 'Tournoi à 16' }, EQUIPES = { auto: 'Auto', simple: 'Simple', double: 'Double' }, FORMATS = { eclair: 'Tie-break', rapide: 'Set court', set: 'Un set', officiel: 'Officiel' }, NIVEAUX = { amateur: 'Amateur', pro: 'Pro', legende: 'Légende' }, AIDES = { large: 'Tolérant', normale: 'Normal', serree: 'Exigeant' };
  const resume = (g) => `${g.prevu?.taille > 2 ? `Tournoi à ${g.prevu.taille}` : 'Un match'} en ${g.prevu?.double ? 'double' : 'simple'} · ${(FORMATS[g.format] || '').toLowerCase()}`;
  const accueil = (g) => `<h1>Le Tennis<small>${resume(g)} · ${(SURF[g.surface] || '').toLowerCase()}</small></h1><div class="tn-gestes"><div><b>Coup puissant</b>Balance vite vers l'avant.</div><div><b>Viser</b>Vers la gauche ou la droite.</div><div><b>Lob</b>Geste vers le haut.</div><div><b>Amorti</b>Geste vers le bas.</div><div><b>Effet</b>Tourne le poignet en frappant.</div></div><p>Ton joueur court tout seul. Frappe quand le cercle blanc touche la cible.</p><p>${UI.name(UI.state.hostId)} lance la partie ou l'entraînement sur son téléphone</p>`;

  // ═══ Téléphone : la raquette ═══
  const moi = () => UI.state?.you, sert = (g) => (g.sv && !g.sv.fait && ['service', 'practice'].includes(g.phase) ? g.sv : null), aMoi = (g = cur) => !!g && ((sert(g)?.j === moi() && !g.sv.ia) || (g.coup?.rec?.j === moi() && g.coup.rec.h && !g.coup.rate && ['echange', 'practice'].includes(g.phase)));
  function panneau() {
    return (chargeP = chargeP || Promise.all([import('/tennis/manette/panneau.js'), regles()]).then(([m]) => {
      if (!document.getElementById('tn-style-tel')) { const s = document.createElement('style'); s.id = 'tn-style-tel'; s.textContent = m.STYLE_TEL; document.head.append(s); }
      pan = m.creerPanneau({ heure, agir: {
        // tous les mouvements partent vers l'écran, une trentaine de fois par seconde
        direct: (d) => { const g = cur; if (!g?.joueurs?.some((l) => l.includes(moi()))) return; UI.emit('raquette', d); if (jeu && !jeu.mort && ici()) jeu.raquette({ p: moi(), ...d }); },
        lancer: () => UI.send('lancer'), main: (v) => UI.send('main', v), change: () => { if (cur) UI.refresh(); }, dire: (t) => UI.toast(t), toucher: () => MANETTE.audio(), vib,
        // l'écran filme parfois mon camp de face : le serveur remet alors la droite à droite
        frapper: (c) => { if (UI.state?.tv) sons?.elan(0, c.f); UI.send('frappe', { ...c, vue: I.coteFilme(cur, UI.state?.tv ? null : moi()) }); },
      } }); if (pan.man.raq.gauche) UI.send('main', 'gauche'); return pan;
    }).catch((e) => { chargeP = null; console.error(e); UI.toast('Connexion lente : recharge la page'); }));
  }
  // ce que le panneau doit savoir du match
  function pousser() {
    const g = cur; if (!pan || !g || !B) return; const s = sert(g), c = g.coup, fen = B.FENETRES[g.aide] || 1, j = moi(); if (c?.j === j && !c.auto) pan.resultat(c); if (c?.rec?.j === j && c.rec.h && c.rate) pan.rate(c.n);
    if (s?.j === j && !s.ia) return pan.jeu(s.toss ? { e: 'frapper', service: true, ideal: s.tc, n: `s${s.toss}`, fen, main: 1 } : { e: 'lancer', service: true, n: `l${s.n}${s.rate || 0}` });
    if (aMoi(g)) return pan.jeu({ e: 'frapper', ideal: c.t0 + c.rec.t * 1000, n: `c${c.n}`, fen, main: c.rec.main });
    const joue = g.joueurs?.some((l) => l.includes(j)), autre = s ? s.j : c?.j; pan.jeu({ e: 'attend', n: `a${g.phase}${c?.n || ''}`, gros: g.phase === 'practice' ? (autre && autre !== 'machine' ? `À ${nom(autre)} d'essayer` : 'Prépare-toi') : g.phase === 'point' ? (g.res?.raison || '') : joue ? (g.phase === 'service' ? `Service de ${nom(s?.j)}` : 'Ton joueur se replace') : 'Regarde le match', petit: g.phase === 'service' && joue ? 'Prépare ta frappe' : '' });
  }

  // ═══ Écrans du téléphone ═══
  const passer = (t) => (UI.isHost() ? `<p class="center"><a class="link" data-host-action="next">${t}</a></p>` : ''), zone = (S) => (pan ? pan.html(S.tv || erreur3d ? '' : `<button class="tn-lien" data-tn-3d>${sans3d ? 'Voir en 3D' : 'Sans 3D'}</button>`) : '<div class="card center"><p>Ta raquette arrive…</p></div>');
  const campN = (g, i) => esc(I ? I.campNom(g, g.joueurs[i], joueur) : '?');
  const score = (g) => { if (!g.score || !g.joueurs || !I) return ''; const S = g.score, C = I.couleursMatch(g); return `<div class="tn-petit">${[0, 1].map((i) => `<div style="--c:${C[i]}" class="${g.joueurs[i].includes(moi()) ? 'moi' : ''}"><i class="${S.serveur?.camp === i ? 'on' : ''}"></i><span>${campN(g, i)}</span>${S.sets.map((x) => `<u>${x.jeux[i]}</u>`).join('')}${S.fini == null ? `<u>${S.jeux[i]}</u><b>${S.pts[i]}</b>` : ''}</div>`).join('')}</div>`; };
  const tete = (g, t) => UI.header((g.tour || 0) + 1, g.tab?.tours.length || Math.max(1, (g.tour || 0) + 1), g.match?.tour || 'Le Tennis', t);
  const choix = (n, l, v) => `<div class="tn-options">${Object.entries(l).map(([k, t]) => `<button class="${v === k ? '' : 'ghost'}" data-tn-choix="${n}:${k}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>`;
  const tableau = (g) => (g.tab && I ? `<div class="card tn-liste"><h2>Tableau</h2>${g.tab.tours.map((l, i) => `<h3>${B.nomTour(g.tab, i)}</h3>${l.map((m, k) => { const n = (c) => (c == null ? '…' : esc(I.campNom(g, g.camps[c].joueurs, joueur))); return `<p class="${i === g.tour && k === g.prochain ? 'on' : ''}"><span class="${m.g != null && m.g !== m.a ? 'p' : ''}">${n(m.a)}</span> contre <span class="${m.g != null && m.g !== m.b ? 'p' : ''}">${n(m.b)}</span>${m.score ? ` <b>${m.score}</b>` : ''}</p>`; }).join('')}`).join('')}</div>` : '');
  const enMatch = (g) => ['entree', 'service', 'echange', 'point'].includes(g.phase), jeJoue = (g) => !!g.joueurs?.some((l) => l.includes(moi()));
  const GAME = {
    rules: () => `<ol class="rules"><li>Ton joueur <b>court tout seul</b> et sa raquette suit ton téléphone. Toi, tu frappes : <b>balance le téléphone comme une raquette</b> quand le cercle se referme sur la cible.</li><li><b>Le moment</b> fait la précision : trop tôt ou trop tard, la balle part de travers ou tu la rates.</li><li><b>La vitesse du geste</b> fait la puissance. Vers la gauche ou la droite, tu vises. <b>Vers le haut</b> : lob. <b>Vers le bas</b> : amorti. <b>Le poignet</b> : lift ou coupé.</li><li><b>Pour servir</b> : lève la raquette, la balle monte, et frappe. Deux essais.</li><li>15, 30, 40, jeu. À 40 partout, il faut deux points d'écart.</li><li>Dans un long échange, les jambes fatiguent : <b>fais courir l'autre</b>.</li><li>Tiens bien ton téléphone et garde de la place autour de toi.</li></ol><div class="muted" style="font-size:.92rem">Match gagné : <b>+150</b> · jeu : <b>+20</b> · ace : <b>+8</b> · point : <b>+4</b> · pas de capteur ? tu joues au doigt</div>`,
    tv: (S, g) => (g.phase === 'end' ? null : `<div class="card center"><h2>Le Tennis</h2></div>${score(g)}`),
    // pendant un match, le joueur garde le même écran : rien ne se redessine sous ses doigts
    key: (S, g) => [g.phase === 'intro' ? `intro${g.epreuve}${g.equipe}${g.format}${g.surface}${g.niveau}${g.aide}${!!pan}` : g.phase === 'practice' ? `essai${MANETTE.isReady(g, S.you)}` : enMatch(g) && jeJoue(g) ? `match${g.match?.a}${g.match?.b}` : enMatch(g) ? `vu${JSON.stringify(g.score?.pts)}${JSON.stringify(g.score?.jeux)}` : `${g.phase}${g.tour}${g.prochain}`, !!B, !!pan].join('|'),
    screen: (S, g) => {
      const j = S.you; if (g.phase === 'intro') return `${UI.header(1, 1, 'Le Tennis', 'Ton téléphone est la raquette 🎾')}${UI.isHost() ? `<div class="tn-lancer1"><button class="alt" data-tn-partie>Commencer la partie</button><button class="ghost" data-host-action="next">Mode entraînement</button></div><div class="card keep"><p class="muted" style="margin:0 0 10px">Pour vous : ${resume(g).toLowerCase()}.</p><h2>Court</h2>${choix('surface', SURF, g.surface)}<h2>Épreuve</h2>${choix('epreuve', EPREUVES, g.epreuve)}<h2>Équipes</h2>${choix('equipe', EQUIPES, g.equipe)}<h2>Durée</h2>${choix('format', FORMATS, g.format)}<h2>Niveau de l'ordinateur</h2>${choix('niveau', NIVEAUX, g.niveau)}<h2>Timing</h2>${choix('aide', AIDES, g.aide)}</div>` : `<p class="center muted">${UI.name(S.hostId)} lance la partie ou l'entraînement.</p>`}<div class="card keep"><h2>Comment jouer</h2>${GAME.rules()}</div>`;
      if (g.phase === 'practice') return `${UI.header(1, 1, 'Entraînement · rien ne compte', 'Trouve ton geste')}${zone(S)}<div class="card keep center tn-essai">${MANETTE.readyBtn(S, g)}</div><div class="card"><div class="pr-chips" data-live="ready"></div></div>${passer('Commencer la partie sans attendre')}`;
      if (g.phase === 'end') return `${g.camps && g.vainqueur != null && I ? `<div class="card center reveal"><small>${g.tab?.n > 2 ? 'Vainqueur du tournoi' : esc(g.dernier?.score || '')}</small><h2>${esc(I.campNom(g, g.camps[g.vainqueur].joueurs, joueur, false))}</h2></div>` : ''}${UI.endScreen(g)}`;
      if (enMatch(g) && jeJoue(g)) return `${tete(g, `${campN(g, 0)} contre ${campN(g, 1)}`)}<div data-live="score"></div>${zone(S)}`;
      if (enMatch(g)) return `${tete(g, `${campN(g, 0)} contre ${campN(g, 1)}`)}${score(g)}<div class="card center keep"><p>${g.camps?.some((c, i) => c.joueurs.includes(j) && g.tab.tours.slice(g.tour).some((l) => l.some((m) => m.g == null && (m.a === i || m.b === i)))) ? 'Ton match vient ensuite.' : 'Tu es spectateur de ce match.'}</p></div>`;
      if (g.phase === 'finmatch') return `${tete(g, 'Jeu, set et match')}<div class="card center keep reveal"><small>${esc(g.dernier?.score || '')}</small><h2>${campN(g, g.score?.fini ?? 0)}</h2></div>${passer('Continuer')}`;
      return `${tete(g, B && g.tab ? B.nomTour(g.tab, Math.min(g.tour, g.tab.tours.length - 1)) : '')}${tableau(g)}${passer('Continuer')}`;
    },
    onState: (S, g) => {
      const neuf = g.phase !== phase; cur = g; phase = g.phase; if (Number.isFinite(g.t)) secours = g.t - performance.now(); if (neuf && !mesures.length) mesurer(); const sansB = !B; if (g.phase === 'intro' || sansB) regles().then(() => { if (sansB && cur) UI.refresh(); }).catch(() => {});
      if (S.spectator) { if (enPartie()) montrer(g); return; }
      if (g.phase !== 'end') { const la = !!pan; panneau().then((p) => { if (p && !la && cur) { UI.refresh(); pousser(); } }); } const joue = g.phase === 'practice' || (enMatch(g) && jeJoue(g)); document.body.classList.toggle('tennismode', joue); if (!joue) pan?.lacher(); if (g.phase === 'point' && neuf && g.res?.ace && g.res.j === S.you) vib([60, 40, 60, 40, 120]); pousser(); vueIci(); if (g.phase === 'intro' && ici()) import('/tennis/ecran.js').catch(() => {});
    },
    live: { ready: (S, g) => MANETTE.readyChips(g), score: (S, g) => score(g) },
    bind: (S, g, root) => {
      root.querySelectorAll('[data-tn-choix]').forEach((b) => b.addEventListener('click', () => { const [n, v] = b.dataset.tnChoix.split(':'); UI.send(n, v); })); root.querySelector('[data-tn-partie]')?.addEventListener('click', () => { MANETTE.audio(); UI.send('partie'); });
      root.querySelector('[data-tn-3d]')?.addEventListener('click', (e) => { sans3d = !sans3d; try { localStorage.setItem('tennis-sans-3d', sans3d ? '1' : '0'); } catch (x) { /* stockage bloqué */ } e.currentTarget.textContent = sans3d ? 'Voir en 3D' : 'Sans 3D'; vueIci(); }); if (!S.spectator && pan) { pousser(); pan.lier(root); }
    },
  };
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'tennis') { document.body.classList.remove('tennismode'); pan?.lacher(); cur = null; phase = ''; vueIci(); } });
  UI.on('raquette', (m) => jeu && !jeu.mort && jeu.raquette(m)); window.__tennisTel = () => pan; UI.registerGame('tennis', GAME);
})();
