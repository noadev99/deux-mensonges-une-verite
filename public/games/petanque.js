// ⚪ La Pétanque — ce fichier relie le salon à la partie en 3D (public/petanque/), chargée seulement quand on joue.
//   écran partagé → /petanque/ecran.js (place du village, boules, caméras, mesure) · téléphone → /petanque/manette/panneau.js (le bras)
// Sans écran partagé, chaque téléphone affiche lui-même la scène au-dessus de sa manette (vue « ici »).
(() => {
  const { esc, P, av } = UI, { colorOf } = MANETTE, vib = (p) => navigator.vibrate?.(p), lireS = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let jeu = null, enCharge = false, erreur3d = false, sans3d = lireS('petanque-sans-3d') === '1', B = null, I = null, chargeB = null, sons = null, cur = null, phase = '', pan = null, chargeP = null, terrain = null, graineT = 0, nEssai = 0, X = null, dernierEssai = '', tEssai = 0;
  const regles = () => (chargeB = chargeB || Promise.all([import('/petanque/regles.js'), import('/petanque/interface.js'), import('/petanque/sons.js')]).then(([, i, s]) => { B = globalThis.PETANQUE; I = i; sons = s.creerSons({ audio: () => MANETTE.audio(), sortie: () => MANETTE.sortie(), vib: () => {} }); return B; }).catch((e) => { chargeB = null; throw e; }));

  // ═══ Écran en 3D ═══
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !sans3d && !erreur3d); };
  const enPartie = () => { const S = UI.state, p = S?.game?.phase; return !!(S && (S.spectator || ici()) && S.phase === 'playing' && S.gameId === 'petanque' && S.game && p !== 'end' && (p !== 'intro' || S.spectator)); };
  const joueur = (id) => { const g = UI.state?.game, r = g?.cb?.[id]; if (r) return { nom: r.nom, graine: r.graine + 8, couleur: '#ccc', avatar: '' }; const p = P(id); return p ? { nom: p.name, couleur: colorOf(id), graine: Math.max(0, (g?.participants || []).indexOf(id)), avatar: av(p) } : null; }, nom = (id) => esc(joueur(id)?.nom || '?');
  const camp = (g, i) => { const c = g.camps?.[i]; if (!c) return { nom: '?', couleur: '#ccc' }; return g.camps.every((x) => x.joueurs.length === 1) ? { nom: joueur(c.joueurs[0])?.nom || '?', couleur: B?.COULEURS[i] || '#ccc' } : B?.EQUIPES[i] || { nom: '?', couleur: '#ccc' }; };
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `pt-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="pt-hud"></div><div class="pt-charge"><i></i><b>La Pétanque</b><span>On ratisse le terrain…</span></div>'; document.body.append(boite);
    try {
      const [{ creerEcran }] = await Promise.all([import('/petanque/ecran.js'), regles()]), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerEcran({ scene: boite, regles: B, sons, actif: enPartie, moi: tel ? UI.state.you : null, quality: q == null ? (tel ? 1 : undefined) : Number(q), accueil, esc, joueur });
      window.__petanque = jeu; if (enPartie()) jeu.maj(UI.state.game); else jeu.detruire(); boite.querySelector('.pt-charge')?.classList.add('fini'); setTimeout(() => boite.querySelector('.pt-charge')?.remove(), 800);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; vueIci(); }
    enCharge = false;
  }
  UI.on('boule', (m) => { if (jeu && !jeu.mort) jeu.bras(m); });
  const $app = document.getElementById('app'); let mesure = null;
  function vueIci() {
    const v = ici() && enPartie(); document.body.classList.toggle('petanqueici', v); if (v && !mesure && window.ResizeObserver) { mesure = new ResizeObserver(() => document.body.style.setProperty('--pt-bas', `${$app.offsetHeight}px`)); mesure.observe($app); } if (!v && mesure) { mesure.disconnect(); mesure = null; document.body.style.removeProperty('--pt-bas'); }
    if (v) { if (jeu && !jeu.mort) jeu.maj(UI.state.game); else ecran(); }
  }
  const FORMATS = { tete: 'Tête-à-tête', doublette: 'Doublette', triplette: 'Triplette', libre: 'Chacun pour soi', equipes: 'Deux équipes' }, MODES = { auto: 'Auto', tete: '1 contre 1', doublette: 'Doublette', triplette: 'Triplette', libre: 'Libre', equipes: 'Équipes' }, NIVEAUX = { debutant: 'Débutant', habitue: 'Habitué', champion: 'Champion' };
  const accueil = (g) => `<div class="pt-carton"><h1>La Pétanque<small>Le Choc des boules · ${FORMATS[g.format] || ''} en ${g.but} points</small></h1><div class="pt-regles"><div><b>Le geste</b>Baisse le bras : il se verrouille en bas. Vise en tournant le poignet. Appuie sur le bouton, recule le bras pour charger la jauge, et lance.</div><div><b>Pointer ou tirer</b>Pointe pour t'approcher du cochonnet. Tire pour chasser la boule des autres.</div><div><b>Marquer</b>Chaque boule plus proche que la meilleure adverse vaut un point. Le plus loin rejoue.</div></div><p>${UI.name(UI.state.hostId)} lance la partie ou l'entraînement sur son téléphone</p></div>`;

  // ═══ Téléphone : le bras ═══
  const aMoi = (g = cur) => !!g && ['viser', 'cochonnet'].includes(g.phase) && g.tour?.j === UI.state?.you && !g.tour.absent;
  function envoyerBras(m) { UI.emit('boule', m); if (jeu && !jeu.mort && ici()) jeu.bras({ p: UI.state.you, ...m }); }
  function panneau() {
    return (chargeP = chargeP || Promise.all([import('/petanque/manette/panneau.js'), regles()]).then(([m]) => {
      X = m; if (!document.getElementById('pt-style-tel')) { const s = document.createElement('style'); s.id = 'pt-style-tel'; s.textContent = m.STYLE_TEL + (document.getElementById('pt-style') ? '' : I.STYLE); document.head.append(s); }
      pan = m.creerPanneau({ regles: B, agir: {
        lancer: (c, l) => {
          if (UI.state?.tv) sons?.elan(0.6); if (phase !== 'practice') return UI.send('lancer', { n: cur?.tour?.n, ...c });
          // à l'entraînement, le lancer est calculé ici et montré à tout le monde
          const r = X.jugerEssai(B, l); envoyerBras({ a: 0, g: r.g });
          dernierEssai = ''; clearTimeout(tEssai); tEssai = setTimeout(() => { dernierEssai = r.texte; nEssai++; if (phase === 'practice') pousser(); }, Math.min(5200, r.duree * 1000 + 300)); pousser();
        },
        bras: envoyerBras, change: () => { if (cur) UI.refresh(); }, dire: (t) => UI.toast(t), toucher: () => MANETTE.audio(), vib, signal: () => MANETTE.tone(880, 0.09, 'triangle', 0.2),
      } }); return pan;
    }).catch((e) => { chargeP = null; console.error(e); UI.toast('Connexion lente : recharge la page'); }));
  }
  // ce que le panneau doit savoir du jeu
  function pousser() {
    const g = cur; if (!pan || !g || !B) return; const gr = phase === 'practice' ? B.ESSAI.graine : g.graine; if (gr && gr !== graineT) { graineT = gr; terrain = B.creerTerrain(gr); }
    if (phase === 'practice') { const e = document.querySelector('[data-pt-resultat]'); if (e) e.textContent = dernierEssai || 'Vise le cochonnet, à 8 mètres'; return pan.jeu({ e: 'essai', n: `e${nEssai}`, ...B.ESSAI, boules: [], terrain, gros: 'Elle roule…', petit: 'Regarde l\'écran' }); }
    const moi = g.camps?.findIndex((c) => c.joueurs.includes(UI.state.you)), l = classer(g); pan.jeu({ e: aMoi(g) ? g.phase : 'attend', n: g.tour?.n, coch: g.coch && [g.coch[0], g.coch[2]], cercle: g.cercle, sens: g.sens, boules: l.map((x, i) => ({ id: x.id, x: x.p[0], z: x.p[2], c: camp(g, x.camp).couleur, adverse: x.camp !== moi, on: !i })), terrain, gros: 'Bien lancé !', petit: 'Regarde l\'écran' });
  }
  const classer = (g) => (g.coch && B ? (g.boules || []).filter((b) => b.p && !b.mort).map((b) => ({ ...b, d: B.ecart(b.p, g.coch) })).sort((a, b) => a.d - b.d) : []);

  // ═══ Écrans du téléphone ═══
  const passer = (t) => (UI.isHost() ? `<p class="center"><a class="link" data-host-action="next">${t}</a></p>` : ''), zone = (S) => (pan ? pan.html(S.tv || erreur3d ? '' : `<button class="pt-lien" data-pt-3d>${sans3d ? 'Voir en 3D' : 'Sans 3D'}</button>`) : '<div class="card center"><p>Tes boules arrivent…</p></div>');
  const score = (g) => (g.camps ? `<div class="pt-score">${g.camps.map((c, i) => `<span style="--c:${camp(g, i).couleur}" class="${c.joueurs.includes(UI.state.you) ? 'moi' : ''}">${esc(camp(g, i).nom)} <b>${c.points}</b></span>`).join('')}</div>` : ''), tete = (g, t) => UI.header(g.mene || 1, g.limite || Math.max(g.mene || 1, 1), `Mène ${g.mene || 1} · en ${g.but} points`, t);
  const choix = (n, l, v) => `<div class="pt-options">${Object.entries(l).map(([k, t]) => `<button class="${String(v) === k ? '' : 'ghost'}" data-pt-${n}="${k}" aria-pressed="${String(v) === k}">${t}</button>`).join('')}</div>`;
  // réglage du bras et espace de test : accessible avant la partie, à l'entraînement et entre deux tours
  const testeur = (urgent) => (pan ? `<div class="card keep center pt-regler">${urgent && !pan.pret ? '<p>Ton bras n\'est pas encore réglé sur ce téléphone.</p>' : ''}<button class="${pan.pret || !urgent ? 'ghost' : 'alt'}" data-pt-tester>${pan.pret || !urgent ? 'Tester et régler mon lancer' : 'Régler mon bras'}</button></div>` : '');
  const situation = (g) => { const l = classer(g), m = l[0], a = m && l.find((x) => x.camp !== m.camp); return m ? `<div class="card center keep pt-situ"><small>Au point</small><h2 style="--c:${camp(g, m.camp).couleur}">${esc(camp(g, m.camp).nom)}</h2><p>${I.cm(m.d)}${a ? ` · ${esc(camp(g, a.camp).nom)} à ${I.cm(a.d)}` : ''}</p></div>` : ''; };
  const reste = (g, id) => (g.boules || []).filter((b) => b.j === id && !b.jouee).length, peutPrendre = (g) => g.phase === 'viser' && g.tour && !g.tour.absent && g.tour.j !== UI.state.you && g.camps[g.tour.camp].joueurs.includes(UI.state.you) && reste(g, UI.state.you) > 0;
  const GAME = {
    rules: () => `<ol class="rules"><li>Lance le <b>cochonnet</b> entre 6 et 10 mètres, puis approche tes boules.</li><li>Le camp <b>le plus loin</b> du cochonnet rejoue, jusqu'à ce qu'il prenne le point ou n'ait plus de boules.</li><li>En fin de mène, chaque boule mieux placée que la meilleure adverse vaut <b>1 point</b>. Premier à 13.</li>
        <li><b>Pour lancer</b> : <b>baisse le bras</b> le long du corps, il se verrouille tout seul. <b>Vise</b> en tournant le poignet. <b>Appuie sur le bouton</b>, garde-le appuyé et recule le bras : <b>plus tu recules, plus la jauge monte</b>. Reviens doucement pour la baisser. Dès que tu balances vers l'avant, la puissance est bloquée et la boule part : ne lâche jamais le téléphone.</li><li><b>Pointer</b> pour s'approcher : rouler, demi-portée ou portée haute. <b>Tirer</b> pour chasser une boule : direct, devant ou au fer.</li><li>Garde de la place autour de toi.</li></ol><div class="muted" style="font-size:.92rem">Partie gagnée : <b>+200</b> · boule gagnante : <b>+20</b> · boule tirée : <b>+10</b> · carreau : <b>+30</b> · pas de capteur ? tu joues au doigt</div>`,
    tv: (S, g) => (g.phase === 'end' ? null : g.phase === 'intro' ? '<div class="card center"><h2>La Pétanque</h2></div>' : g.phase === 'practice' ? `<div class="dr-tv">${MANETTE.practiceBanner('Lancez depuis vos téléphones.')}</div>` : `${tete(g, '')}${score(g)}${B ? situation(g) : ''}`),
    // pendant son tour, le lanceur garde le même écran : rien ne se redessine sous ses doigts
    key: (S, g) => [g.phase === 'intro' ? `intro${g.mode}${g.but}${g.niveau}${g.format}${!!pan}${pan?.pret}` : g.phase === 'practice' ? `essai${MANETTE.isReady(g, S.you)}${!!pan}` : aMoi(g) || (g.phase === 'roule' && g.coup?.j === S.you) ? `moi${g.tour?.n ?? g.coup?.n}${!!pan}` : `${g.phase}${g.tour?.n}${g.tour?.j}${!!g.tour?.absent}${!!pan && !pan.pret}`, g.mene, !!B].join('|'),
    screen: (S, g) => {
      const toi = S.you; if (g.phase === 'intro') return `${UI.header(1, 1, 'La Pétanque', 'Ton téléphone est la boule, ton bras fait le reste ⚪')}${UI.isHost() ? `<div class="card keep"><h2>Format</h2>${choix('mode', MODES, g.mode)}<p class="muted" style="margin:8px 0 0">${g.mode === 'auto' ? `Pour vous : ${(FORMATS[g.format] || '').toLowerCase()}.` : g.format !== g.mode ? `Trop de joueurs pour ce format : ce sera ${(FORMATS[g.format] || '').toLowerCase()}.` : 'Les places libres sont prises par l\'ordinateur.'}</p><h2 style="margin-top:12px">Longueur</h2>${choix('but', { 7: '7 points', 13: '13 points' }, g.but)}<h2 style="margin-top:12px">Niveau de l'ordinateur</h2>${choix('niveau', NIVEAUX, g.niveau)}</div>
        <div class="pt-lancer1"><button class="alt" data-pt-partie>Commencer la partie</button><button class="ghost" data-host-action="next">Mode entraînement</button></div>` : `<p class="center muted">${UI.name(S.hostId)} lance la partie ou l'entraînement.</p>`}${testeur(true)}<div class="card keep"><h2>Comment jouer</h2>${GAME.rules()}</div>`;
      if (g.phase === 'practice') return `${UI.header(1, 1, 'Entraînement · rien ne compte', 'Trouve ton geste')}<p class="center pt-res" data-pt-resultat>Vise le cochonnet, à 8 mètres</p>${zone(S)}<div class="card keep center pt-essai">${MANETTE.readyBtn(S, g)}</div>${S.tv || sans3d ? testeur(false) : ''}<div class="card"><div class="pr-chips" data-live="ready"></div></div>${passer('Commencer la partie sans attendre')}`;
      if (g.phase === 'end') return `${g.camps && g.vainqueur != null ? `<div class="card center reveal"><small>${g.camps.map((c) => c.points).join(' à ')}</small><h2>${esc(camp(g, g.vainqueur).nom)} ${/^Les /.test(camp(g, g.vainqueur).nom) ? 'gagnent' : 'gagne'} la partie</h2></div>` : ''}${UI.endScreen(g)}`;
      if (g.phase === 'equipes') { const i = g.camps.findIndex((c) => c.joueurs.includes(toi)), c = camp(g, i); return `${tete(g, FORMATS[g.format])}<div class="card center keep"><small>${g.camps[i]?.joueurs.length > 1 ? 'Ton équipe' : 'Ta couleur'}</small><h2 class="pt-camp" style="--c:${c.couleur}">${esc(c.nom)}</h2>${g.camps[i]?.joueurs.length > 1 ? `<p>${g.camps[i].joueurs.map(nom).join(', ')}</p>` : ''}</div>${pan && !pan.pret ? testeur(true) : ''}${passer('Commencer')}`; }
      if (aMoi(g) || (g.phase === 'roule' && g.coup?.j === toi)) return `${tete(g, g.phase === 'cochonnet' || g.coup?.id === 'c' ? 'À toi de lancer le cochonnet' : `À toi ! ${reste(g, toi)} boule${reste(g, toi) > 1 ? 's' : ''} en main`)}${score(g)}${zone(S)}`;
      if (g.phase === 'mesure') return `${tete(g, 'On mesure !')}${score(g)}<div class="card center keep"><p>Trop serré à l'œil nu. Regarde l'écran.</p></div>${passer('Passer la mesure')}`;
      if (g.phase === 'mene') { const r = g.res; return `${tete(g, r.camp == null ? 'Mène nulle' : `${esc(camp(g, r.camp).nom)} : +${r.pts}`)}${score(g)}${Object.keys(r.gains || {}).length ? `<div class="card gains-card">${UI.gainsBlock(r.gains)}</div>` : ''}${r.fini == null ? UI.hostButton('Mène suivante') : ''}`; }
      const t = g.tour || g.coup, j = t?.j; return `${tete(g, j ? `${g.phase === 'roule' ? 'Lancer de' : 'Au tour de'} ${nom(j)}` : '')}${score(g)}${pan && !pan.pret ? testeur(true) : ''}${peutPrendre(g) ? '<div class="card center keep"><p>Vous êtes dans la même équipe : qui joue cette boule ?</p><button class="alt" data-pt-prendre>Je la prends !</button></div>' : ''}${B ? situation(g) : ''}${g.tour?.absent ? `<p class="center muted">Son téléphone est en veille : l'ordinateur jouera sa boule.</p>${passer('Ne pas attendre')}` : ''}`;
    },
    onState: (S, g) => {
      const neuf = g.phase !== phase; cur = g; phase = g.phase; const sansB = !B; if (g.phase === 'intro' || sansB) regles().then(() => { if (sansB && cur) UI.refresh(); }).catch(() => {});
      if (S.spectator) { if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(g); else ecran(); } return; }
      if (g.phase !== 'end') { const la = !!pan; panneau().then((p) => { if (p && !la && cur) { UI.refresh(); pousser(); } }); } if (neuf && g.phase === 'practice') { nEssai++; dernierEssai = ''; }
      const actif = aMoi(g) || g.phase === 'practice'; if (pan?.atelier && (aMoi(g) || g.phase === 'end')) pan.atelier.fermer(); document.body.classList.toggle('petanquemode', actif || g.phase === 'roule'); if (!actif) pan?.lacher(); if (g.phase === 'mene' && neuf && g.res?.camp != null) vib(g.camps[g.res.camp].joueurs.includes(S.you) ? [60, 50, 60, 50, 140] : 200); pousser(); vueIci(); if (g.phase === 'intro' && ici()) import('/petanque/ecran.js').catch(() => {});
    },
    live: { ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => {
      for (const n of ['mode', 'but', 'niveau']) root.querySelectorAll(`[data-pt-${n}]`).forEach((b) => b.addEventListener('click', () => UI.send(n, b.getAttribute(`data-pt-${n}`)))); root.querySelector('[data-pt-partie]')?.addEventListener('click', () => { MANETTE.audio(); UI.send('partie'); }); root.querySelector('[data-pt-tester]')?.addEventListener('click', () => { MANETTE.audio(); pan.tester(); }); root.querySelector('[data-pt-prendre]')?.addEventListener('click', () => UI.send('prendre'));
      root.querySelector('[data-pt-3d]')?.addEventListener('click', (e) => { sans3d = !sans3d; try { localStorage.setItem('petanque-sans-3d', sans3d ? '1' : '0'); } catch (x) { /* stockage bloqué */ } e.currentTarget.textContent = sans3d ? 'Voir en 3D' : 'Sans 3D'; vueIci(); }); if (!S.spectator && pan) { pousser(); pan.lier(root); }
    },
  };
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'petanque') { document.body.classList.remove('petanquemode'); pan?.atelier?.fermer(); pan?.lacher(); cur = null; phase = ''; vueIci(); } });
  window.__petanqueTel = () => pan;
  UI.registerGame('petanque', GAME);
})();
