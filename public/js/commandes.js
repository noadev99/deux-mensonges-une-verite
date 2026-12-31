// ─────────────────────────────────────────────────────────────────────────────
// 🖱️ Commandes de l'ordinateur : quitter le jeu, rejouer, son, plein écran, réglages, accueil.
// Écran partagé (télé, ordi) : une colonne sur le bord gauche (en bas à gauche dans le salon). Elle s'efface pendant le jeu et revient dès qu'on bouge la souris ou qu'on touche une télécommande.
// Ordinateur qui joue : un onglet sur le bord gauche, au-dessus des jeux 3D. Sur téléphone, rien : chaque manette a déjà ses boutons.
// ─────────────────────────────────────────────────────────────────────────────
window.COMMANDES = (() => {
  const corps = document.body, cadre = window.parent !== window, souris = matchMedia('(hover: hover) and (pointer: fine)'), CLE = 'reglages';
  let R = { son: true, vol: 1, image: 'auto' }; try { R = { ...R, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch (e) { /* stockage bloqué */ }
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (e) { /* stockage bloqué */ } };
  const actif = () => !cadre && (corps.classList.contains('tv') || souris.matches), { esc } = UI;
  let S = null, barre = null, fenetre = null, cle = '', repos = 0;

  // ═══ Son général ═══ s'ajoute aux réglages des voix
  const volume = () => (actif() && !R.son ? 0 : actif() ? R.vol : 1), sonner = () => window.MANETTE?.volume?.(volume());
  // ═══ Finesse de l'image ═══ les jeux 3D la lisent dans l'adresse de la page (?qualite=)
  const IMAGES = [['auto', 'Automatique'], ['0', 'Légère'], ['2', 'Équilibrée'], ['3', 'Belle']];
  function image(choisie) {
    if (!actif() || (R.image === 'auto' && !choisie)) return; const u = new URL(location.href), v = u.searchParams.get('qualite'), n = R.image === 'auto' ? null : R.image; if (v === n) return;
    if (n == null) u.searchParams.delete('qualite'); else u.searchParams.set('qualite', n); history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  }

  // ═══ Plein écran ═══
  const racine = document.documentElement, plein = () => document.fullscreenElement || document.webkitFullscreenElement, peutPlein = !!(racine.requestFullscreen || racine.webkitRequestFullscreen);
  const basculer = async () => { try { if (plein()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await (racine.requestFullscreen || racine.webkitRequestFullscreen).call(racine); } catch (e) { UI.toast('Le plein écran est refusé par ce navigateur'); } };

  // ═══ La barre ═══
  const joue = () => S?.phase === 'playing', fini = () => joue() && S.game?.phase === 'end', regles = () => joue() && S.game?.phase === 'intro', essai = () => joue() && !regles() && !!(S.game?.practice || S.game?.phase === 'practice'), chef = () => !!S && (S.spectator || S.hostId === S.you);
  const B = (k, icone, texte, c = '', titre = texte) => `<button class="cm-b ${c}" data-cm="${k}" title="${titre}" aria-label="${titre}"><i aria-hidden="true">${icone}</i>${texte ? `<span>${texte}</span>` : ''}</button>`;
  function boutons() {
    const l = [], m = S?.marathon && !S.marathon.done; if (S?.spectator && regles()) l.push(B('suite', '▶', 'Commencer', 'oui')); if (S?.spectator && essai()) l.push(B('suite', '⏭', 'Passer l\'entraînement', 'oui'));
    if (fini() && chef()) l.push(m ? B('suivant', '➜', 'Jeu suivant', 'oui') : B('rejouer', '↻', 'Rejouer', 'oui'), B('autre', '🎲', 'Autre jeu')); else if (joue()) l.push(chef() ? B('quitter', '✕', 'Quitter le jeu', 'non') : B('partir', '✕', 'Quitter le salon', 'non'));
    l.push(B('son', R.son ? '🔊' : '🔇', '', '', R.son ? 'Couper le son' : 'Remettre le son')); if (peutPlein) l.push(B('plein', '⛶', '', '', plein() ? 'Quitter le plein écran' : 'Plein écran')); l.push(B('menu', '⚙️', 'Réglages')); if (S) l.push(B('accueil', '🏠', '', '', S.spectator ? 'Fermer cet écran' : 'Quitter le salon')); return l.join('');
  }
  const cote = () => !corps.classList.contains('tv') && (joue() || innerWidth < 1200);
  function peindre() {
    if (!actif()) { barre?.remove(); barre = null; cle = ''; corps.classList.remove('cm-repos'); return; }
    if (!barre) { barre = document.createElement('div'); barre.className = 'cm-barre'; barre.setAttribute('role', 'toolbar'); barre.setAttribute('aria-label', 'Commandes'); document.body.append(barre); }
    const h = cote() ? B('menu', '☰', '', 'cm-onglet', 'Menu : quitter, son, réglages') : boutons(); barre.classList.toggle('cote', cote()); barre.classList.toggle('bas', !!S?.spectator && !joue()); if (h !== cle) { cle = h; barre.innerHTML = h; }
  }
  // pendant un jeu, la barre et la flèche de la souris s'effacent quand personne ne touche à rien
  function montrer(d = 3200) { if (!barre) return; corps.classList.remove('cm-repos'); clearTimeout(repos); repos = setTimeout(() => { if (corps.classList.contains('tv') && joue() && !fini() && !regles() && !fenetre && !barre?.matches(':hover')) { if (barre?.contains(document.activeElement)) document.activeElement.blur(); corps.classList.add('cm-repos'); } }, d); }

  // ═══ Fenêtres ═══
  function ouvrir(html, nom) { fermer(); fenetre = document.createElement('div'); fenetre.className = 'cm-voile'; fenetre.innerHTML = `<div class="card cm-fen" role="dialog" aria-modal="true" aria-label="${nom}">${html}</div>`; document.body.append(fenetre); fenetre.nom = nom; montrer(); fenetre.querySelector('[data-debut]')?.focus({ preventScroll: true }); }
  function fermer() { fenetre?.remove(); fenetre = null; montrer(); }
  const demander = (titre, texte, oui, action) => { ouvrir(`<h2>${titre}</h2><p class="muted">${texte}</p><div class="row"><button class="ghost" data-cm="fermer">Annuler</button><button class="cm-rouge" data-cm="oui" data-debut>${oui}</button></div>`, titre); fenetre.action = action; };
  const inter = (k, oui, nom) => `<div class="vx-ligne"><span>${nom}</span><button class="switch ${oui ? 'on' : ''}" data-cm="${k}" aria-pressed="${oui}" aria-label="${nom}"><span></span></button></div>`, glisse = (k, v, nom, ok) => `<label class="vx-ligne ${ok ? '' : 'off'}"><span>${nom}</span><input type="range" min="0" max="1" step="0.05" value="${v}" data-cm-vol="${k}" ${ok ? '' : 'disabled'} aria-label="${nom}"></label>`;
  const reglages = () => { const v = window.VOIX?.reglages?.(), en3d = joue() && !!document.querySelector('canvas'), attente = R.image !== (fenetre?.imageAvant ?? R.image); return `<h2>Réglages</h2>
      ${joue() || S ? `<div class="cm-actions">${joue() && chef() ? B('quitter', '✕', fini() ? 'Revenir au salon' : 'Quitter le jeu', 'non') : ''}${S ? B('accueil', '🏠', S.spectator ? 'Fermer cet écran' : 'Quitter le salon') : ''}</div>` : ''}
      ${inter('son', R.son, 'Son')}${glisse('general', R.vol, 'Volume', R.son)}${v ? `${inter('voix', v.on, 'Voix des personnages')}${glisse('voix', v.vol, 'Volume des voix', v.on)}${inter('sous', v.st, 'Sous-titres')}` : ''}${peutPlein ? inter('plein', !!plein(), 'Plein écran') : ''}
      <div class="cm-image"><span>Image des jeux 3D</span><div class="chips">${IMAGES.map(([k, n]) => `<button class="chipbtn ${R.image === k ? 'on' : ''}" data-cm-image="${k}" aria-pressed="${R.image === k}">${n}</button>`).join('')}</div><small class="muted">${R.image === '0' ? 'La plus fluide, pour un ordinateur lent.' : R.image === '3' ? 'La plus détaillée, pour un ordinateur puissant.' : R.image === '2' ? 'Un bon compromis.' : 'Le jeu choisit et s\'adapte tout seul.'}${attente && !en3d ? ' Prise en compte au prochain jeu.' : ''}</small>${attente && en3d ? '<button class="ghost full" data-cm="recharger">Appliquer maintenant</button>' : ''}</div>
      <button class="full alt" data-cm="fermer" data-debut>C'est bon</button><p class="muted cm-aide">Touche Échap : ouvrir ou fermer ce menu.</p>`; };
  const menu = () => { const a = R.image; ouvrir('', 'Réglages'); fenetre.imageAvant = a; fenetre.firstChild.innerHTML = reglages(); fenetre.querySelector('[data-debut]')?.focus({ preventScroll: true }); }, repeindre = () => { peindre(); if (fenetre?.nom === 'Réglages') { const f = document.activeElement?.dataset?.cm; fenetre.firstChild.innerHTML = reglages(); if (f) fenetre.querySelector(`[data-cm="${f}"]`)?.focus({ preventScroll: true }); } };

  const ACTIONS = {
    menu: () => (fenetre?.nom === 'Réglages' ? fermer() : menu()), fermer, oui: () => { const a = fenetre?.action; fermer(); a?.(); }, plein: basculer, recharger: () => location.reload(),
    son: () => { R.son = !R.son; garder(); sonner(); repeindre(); }, voix: () => { window.VOIX.regler({ on: !window.VOIX.reglages().on }); repeindre(); }, sous: () => { window.VOIX.regler({ st: !window.VOIX.reglages().st }); repeindre(); },
    suite: () => { fermer(); UI.emit('action', { type: 'next', v: S?.v }); },
    rejouer: () => { fermer(); UI.emit('restartGame'); }, suivant: () => { fermer(); UI.emit('marathonNext'); }, autre: () => { fermer(); UI.emit('toLobby'); },
    quitter: () => { if (fini()) { fermer(); UI.emit('toLobby'); return; } demander('Quitter le jeu ?', `La partie s'arrête pour tout le monde et vous revenez au salon. Les points de cette partie sont perdus.${S.marathon && !S.marathon.done ? ' La soirée enchaînée s\'arrête aussi.' : ''}`, 'Quitter le jeu', () => UI.emit('toLobby')); },
    partir: () => ACTIONS.accueil(),
    accueil: () => (S?.spectator ? demander('Fermer cet écran ?', `Cet ordinateur revient à l'accueil. Le salon ${esc(S.code)} reste ouvert sur les téléphones.`, 'Fermer l\'écran', () => { location.href = '/'; }) : demander('Quitter le salon ?', 'Tu reviens à l\'accueil. Les autres continuent sans toi.', 'Quitter le salon', () => UI.quitter())),
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-cm]'); if (b) { e.stopPropagation(); const clavier = e.detail === 0; if (!clavier) b.blur(); ACTIONS[b.dataset.cm]?.(); return; }    // on rend le clavier au jeu : sinon la barre d'espace rappuierait sur ce bouton
    const i = e.target.closest?.('[data-cm-image]'); if (i) { R.image = i.dataset.cmImage; garder(); image(true); repeindre(); return; } if (fenetre && e.target === fenetre) fermer();
  });
  document.addEventListener('input', (e) => { const k = e.target.dataset?.cmVol; if (k === 'general') { R.vol = Number(e.target.value); garder(); sonner(); } });
  document.addEventListener('change', (e) => { if (e.target.dataset?.cmVol === 'voix') window.VOIX.regler({ vol: Number(e.target.value) }); });
  document.addEventListener('keydown', (e) => {
    if (!actif()) return; if (e.key === 'Escape') { e.preventDefault(); if (fenetre) fermer(); else menu(); return; }
    // choisir un jeu au clavier ou à la télécommande
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-pc-jeu]')) { e.preventDefault(); e.target.click(); } if (corps.classList.contains('tv')) montrer();
  });
  let px = -1, py = -1; for (const t of ['pointermove', 'pointerdown']) document.addEventListener(t, (e) => { if (t === 'pointermove' && e.screenX === px && e.screenY === py) return; px = e.screenX; py = e.screenY; montrer(); }, { capture: true, passive: true });
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, repeindre); addEventListener('resize', peindre); souris.addEventListener?.('change', () => peindre());

  // ═══ Choisir et lancer un jeu depuis l'ordinateur ═══
  document.addEventListener('click', (e) => { if (!S?.spectator || S.phase !== 'lobby') return; const t = e.target.closest?.('[data-pc-jeu]'); if (t) UI.emit('selectGame', t.dataset.pcJeu); if (e.target.closest?.('[data-pc-lancer]')) UI.emit('startGame'); });

  let ecran = '';
  function sync(etat) { S = etat; if (!actif()) { peindre(); return; } image(); sonner(); const k = `${S?.phase}|${S?.gameId}|${S?.game?.phase}|${!!S?.game?.practice}`; if (k !== ecran) { const avant = ecran.split('|')[0]; ecran = k; if (fenetre && avant !== (S?.phase || 'undefined')) fermer(); peindre(); montrer(7000); } else peindre(); }
  peindre(); image(); return { sync, menu, volume, _r: () => R };
})();
