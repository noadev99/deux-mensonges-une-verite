// ⛳ Le Golf — ce fichier relie le salon au moteur 3D (public/golf/), chargé seulement quand on joue.
//   écran partagé → /golf/ecran.js (3D, physique, caméra)
//   téléphone     → /golf/manette/telephone.js (capteurs, détection du swing)
(() => {
  const { esc, P, av, name } = UI;
  const { tone, noise, colorOf, faceImg } = MANETTE;
  const vib = (p) => navigator.vibrate?.(p);
  // iPhone : Safari n'a pas de vibreur pour les sites. Jusqu'à iOS 26.4 un interrupteur caché qui bascule donne un petit « toc » ;
  // après, ce choc grave du haut-parleur se sent un peu dans la main. Sur Android, c'est vib() qui s'en charge (manette/telephone.js).
  function choc(p) {
    if (navigator.vibrate || !/iPhone|iPod/.test(navigator.userAgent)) return;
    try { const l = document.createElement('label'); l.style.display = 'none'; l.innerHTML = '<input type="checkbox" switch>'; document.head.appendChild(l); l.click(); l.remove(); } catch (e) { /* bloqué */ }
    tone(150, 0.07, 'sine', 0.5 + 0.35 * Math.min(1, p), -70);
  }

  // ═══ Bruitages : sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés ═══
  const { joue } = MANETTE, ENREGISTRES = ['swing', 'golf', 'putt', 'sable', 'herbe', 'eau', 'feuilles', 'trou', 'bravo', 'tour'];
  const SONS = {
    elan: (p) => joue('swing', 0.2 + p * 0.45, 0.85 + p * 0.3) || noise(0.16, 0.05 + p * 0.1, 900, 2600),
    frappe: (club, p, sol) => {
      if (club === 'putter') { if (joue('putt', 0.45)) return; tone(1500, 0.05, 'triangle', 0.16); tone(700, 0.05, 'sine', 0.12); return; }
      if (sol === 'bunker') joue('sable', 0.6) || noise(0.35, 0.35, 2400, -1700);
      if (joue('golf', 0.5 + p * 0.5, club === 'driver' ? 1.05 : 0.95)) { tone(240, 0.12, 'sine', 0.15 * p, -120); return; }
      noise(0.05, 0.4, 6000, -3000); tone(club === 'driver' ? 1900 : 1300, 0.09, 'triangle', 0.22, -700); tone(240, 0.12, 'sine', 0.25 * p, -120);
    },
    rebond: (sol, f) => joue(sol === 'bunker' ? 'sable' : 'herbe', Math.min(0.55, 0.12 + f * 0.03), 1.1) || (sol === 'bunker' ? noise(0.3, 0.3, 1500, -900) : noise(0.09, Math.min(0.3, 0.05 + f * 0.012), sol === 'green' ? 520 : 380, -200)),
    eau: () => { if (joue('eau', 0.7)) return; noise(0.7, 0.45, 2600, -2100); tone(320, 0.35, 'sine', 0.12, -200, 0.06); },
    feuilles: () => joue('feuilles', 0.7) || noise(0.45, 0.22, 4200, -1500),
    dehors: () => {},
    trou: () => { const e = joue('trou', 0.7); if (e) joue('bravo', 0.6, 1, 0.45); else { tone(900, 0.05, 'triangle', 0.2); tone(620, 0.07, 'triangle', 0.2, 0, 0.07); tone(480, 0.09, 'triangle', 0.18, 0, 0.15); } [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, 0, 0.42 + i * 0.1)); if (!e) setTimeout(() => noise(1.6, 0.16, 1900, -900), 420); },
    tour: () => { if (joue('tour', 0.4)) return; tone(660, 0.1, 'triangle', 0.1); tone(880, 0.14, 'triangle', 0.1, 0, 0.1); },
  };
  VOIX.brancher('golf', SONS, { eau: 'eau', dehors: 'dehors', feuilles: 'feuilles', trou: (coups) => (coups === 1 ? 'unseulcoup' : 'trou'), rebond: (sol) => (sol === 'bunker' ? 'sable' : null) });

  // ═══ Écran partagé ═══
  let jeu = null, enCharge = false, erreur = '';
  const enPartie = () => { const S = UI.state; return !!(S && S.spectator && S.phase === 'playing' && S.gameId === 'golf' && S.game && S.game.phase !== 'end' && S.game.phase !== 'intro'); };
  async function ecran() {
    if (enCharge || (jeu && !jeu.mort)) return;
    enCharge = true; erreur = '';
    const boite = document.createElement('div'); boite.className = 'gf-ecran';
    boite.innerHTML = '<canvas></canvas><div class="gf-hud"></div><div class="gf-charge"><span>⛳</span>Préparation du parcours…</div>';
    document.body.append(boite);
    try {
      const { creerGolf } = await import('/golf/ecran.js');
      const q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerGolf({
        scene: boite, sons: SONS, actif: enPartie, quality: q == null ? undefined : Number(q),
        joueur: (id) => (P(id) ? { nom: P(id).name, couleur: colorOf(id), visage: faceImg(id) } : null),
        envoyer: (type, payload) => UI.emit('screenEvent', { type, payload }),
      });
      window.__golf = jeu;                                   // aide au débogage
      const S = UI.state; if (enPartie()) { jeu.maj(S.game); montrer(S.game); } else jeu.detruire();
      boite.querySelector('.gf-charge')?.remove();
    } catch (e) {
      console.error(e); boite.remove(); jeu = null; erreur = 'La 3D ne démarre pas sur cet écran. Ouvre la même adresse dans Chrome sur un ordinateur.';
      const el = document.querySelector('[data-golf-etat]'); if (el) el.textContent = erreur;
    }
    enCharge = false;
  }
  const montrer = (g) => { const b = document.querySelector('.gf-ecran'); if (b) b.style.display = g.phase === 'play' ? '' : 'none'; };
  UI.on('club', (m) => jeu && !jeu.mort && jeu.club(m));

  // ═══ Téléphone ═══
  let man = null, manCharge = null, reglages = false, enLigne = true, batterie = null, visTimer = 0;
  navigator.getBattery?.().then((b) => { const f = () => { batterie = Math.round(b.level * 100); peindre(); }; f(); b.addEventListener('levelchange', f); }).catch(() => {});
  UI.on('disconnect', () => { enLigne = false; peindre(); });
  UI.on('connect', () => { enLigne = true; peindre(); });
  function manette() {
    manCharge = manCharge || import('/golf/manette/telephone.js').then((m) => m.creerManette({
      emettre: (d) => UI.emit('club', d), frapper: (c) => UI.send('swing', c), vibrer: vib,
      son: { pret: () => tone(880, 0.07, 'triangle', 0.12), frappe: (p) => { choc(p); if (!joue('golf', 0.4 + p * 0.3)) { noise(0.06, 0.4, 5000, -2500); tone(1300, 0.09, 'triangle', 0.2 + p * 0.1, -600); } const f = document.querySelector('.gf-zone'); if (f) { f.classList.remove('coup'); void f.offsetWidth; f.classList.add('coup'); } } },
      surChange: () => peindre(),
    })).then((m) => { man = m; auDoigt = false; suivre(); return m; }).catch((e) => { manCharge = null; console.error(e); UI.toast('Connexion lente : recharge la page'); });
    return manCharge;
  }
  function suivre() {
    const S = UI.state, g = S?.game; if (!man || !S || S.gameId !== 'golf') return;
    const b = g?.balles?.[S.you], actif = S.phase === 'playing' && g?.phase === 'play' && g.moi === 'joue';
    man.jeu({ actif, peut: actif && !g.vols[S.you], balle: b, cle: b && `${g.debut}|${b.x}|${b.z}|${b.coups}`, trou: g.debut, aide: g?.aide });
    peindre();
  }
  const metres = (d) => (d < 10 ? `${d.toFixed(1).replace('.', ',')} m` : `${Math.round(d)} m`);
  // met à jour l'affichage sans redessiner (le pouce reste posé sur la zone)
  function peindre() {
    const z = document.querySelector('.gf-tel'), S = UI.state; if (!z || !man || !S?.game) return;
    const g = S.game, b = g.balles?.[S.you], C = man.capteurs, q = (s) => z.querySelector(s), t = (s, v) => { const e = q(s); if (e && e.textContent !== v) e.textContent = v; };
    t('[data-g=lien]', enLigne ? '🟢 Connecté' : '🔴 Coupé'); t('[data-g=bat]', batterie == null ? '' : `🔋 ${batterie} %`);
    const tactile = auDoigt || C.etat === 'absent' || C.etat === 'refuse'; if (tactile !== man.R.tactile) man.R.tactile = tactile;   // des capteurs qui se réveillent tard reprennent la main
    t('[data-g=capt]', tactile ? '👆 Mode tactile' : C.etat === 'ok' ? (man.detecteur.vitesse > 60 ? '📳 Mouvement !' : '📳 Capteurs OK') : '📳 Capteurs…');
    const demande = C.aDemander() && !tactile, etape = demande ? 'autoriser' : man.calib ? 'calibrer' : 'jouer'; if (z.dataset.etape !== etape) z.dataset.etape = etape;
    z.classList.toggle('reglages', reglages);
    if (!b) return;
    t('[data-g=dist]', metres(b.dist)); t('[data-g=sol]', man.CLUBS.sols[b.sol]?.nom || ''); const c = man.CLUBS.clubs[man.club]; t('[data-g=club]', c.nom); t('[data-g=cdesc]', man.club === 'putter' ? c.desc : `${c.portee} m à fond · ${c.desc.toLowerCase()}`);
    t('[data-g=aim]', Math.abs(man.aim) < 0.05 ? 'Tout droit' : `${Math.abs(man.aim).toLocaleString('fr')}° ${man.aim < 0 ? 'à gauche' : 'à droite'}`);
    const zone = q('.gf-zone'), e = man.etat, vole = !man.peut && !man.calib; zone.dataset.e = vole ? 'vol' : e;
    const n = man.calib ? man.calib.length + 1 : 0;
    const [gros, petit] = vole ? ['Regarde l\'écran !', man.dernier ? '' : 'La balle est en jeu']
      : tactile ? (e === 'elan' ? ['Lance vers le haut !', 'Plus tu descends, plus ça part fort'] : ['Glisse vers le bas', 'puis lance ton doigt vers le haut'])
      : e === 'pret' ? ['PRÊT ! Frappe', 'Élan en arrière, puis swing vers l\'avant'] : e === 'elan' || e === 'descente' ? [`${Math.round(man.annoncee() * 100)} %`, 'Lève ou baisse pour doser, puis frappe d\'un coup'] : e === 'pose' ? ['Ne bouge plus…', man.message || 'Le haut du téléphone vers le sol'] : e === 'fini' ? ['Relève ton pouce', man.message]
      : [man.calib ? `Swing ${n} sur 3, club bien haut !` : 'Garde ton pouce ici', man.message || 'Le haut du téléphone vers le sol, comme un club'];
    t('[data-g=gros]', gros); t('[data-g=petit]', petit || ''); q('.gf-boule').style.transform = `rotate(${Math.max(-170, Math.min(170, man.detecteur.theta))}deg)`;
    const d = man.dernier; q('.gf-dernier').style.visibility = d ? 'visible' : 'hidden';
    if (d) { q('[data-g=barre]').style.width = `${Math.min(100, (d.power * 100) / 1.1)}%`; t('[data-g=pow]', `${Math.round(d.power * 100)} %`); t('[data-g=face]', Math.abs(d.face) < 1.5 ? '🎯 bien droit' : `${d.face < 0 ? '↖️ à gauche' : '↗️ à droite'}${Math.abs(d.face) > 7 ? ', beaucoup' : ''}`); }
    t('[data-g=sens]', `${Math.round(man.R.sens * 100)} %`); q('[data-r=gaucher]')?.classList.toggle('on', man.R.gaucher); q('[data-r=tactile]')?.classList.toggle('on', man.R.tactile); { const k = q('.gf-calib'); if (k) { k.classList.toggle('neuf', !man.R.calibre); k.style.display = tactile || reglages || etape === 'autoriser' ? 'none' : ''; if (etape === 'calibrer') k.textContent = 'Annuler le réglage'; else k.textContent = '💪 Régler mon élan maximum (3 swings)'; } }
  }
  // iPhone exige un appui avant de donner les mouvements : le premier appui dans le jeu, n'importe où, suffit
  let auDoigt = false, demandeEnCours = false;
  async function autoriser() {
    if (!man || demandeEnCours) return; demandeEnCours = true; const r = await man.capteurs.demander(); demandeEnCours = false;
    if (r !== 'ok') UI.toast(r === 'refuse' ? 'Mouvements refusés : mode tactile activé' : 'Pas de capteur : mode tactile activé'); peindre();
  }
  document.addEventListener('click', (e) => { const S = UI.state; if (man && S?.gameId === 'golf' && S.phase === 'playing' && !S.spectator && S.game?.phase !== 'end' && !auDoigt && man.capteurs.etat === 'attente' && man.capteurs.aDemander() && !e.target.closest?.('[data-g-autoriser], [data-r]')) autoriser(); }, true);
  function lier(root) {
    const z = root.querySelector('.gf-tel'); if (!z) return;
    document.body.classList.add('golfmode');
    const clic = (s, f) => z.querySelectorAll(s).forEach((e) => e.addEventListener('click', (ev) => { MANETTE.audio(); if (man) f(ev.currentTarget); }));
    clic('[data-g-autoriser]', async () => { await autoriser(); });
    clic('[data-club]', (e) => { vib(12); man.changer(Number(e.dataset.club)); });
    clic('[data-centre]', () => man.centrer());
    clic('[data-reglages]', () => { reglages = !reglages; peindre(); });
    clic('[data-calibrer]', () => { reglages = false; man.calibrer(); });
    clic('[data-sens]', (e) => man.reglage('sens', Math.max(0.5, Math.min(2, Math.round((man.R.sens + Number(e.dataset.sens)) * 10) / 10))));
    clic('[data-r]', async (e) => { const k = e.dataset.r; if (k !== 'tactile') return man.reglage(k, !man.R[k]); auDoigt = !man.R.tactile; if (!auDoigt && await man.capteurs.demander() !== 'ok') UI.toast('Les capteurs ne répondent pas sur ce téléphone'); peindre(); });
    clic('[data-reco]', () => location.reload());
    // viser : appui bref = petit pas, appui long = ça tourne
    z.querySelectorAll('[data-aim]').forEach((b) => {
      const s = Number(b.dataset.aim), stop = () => { clearInterval(visTimer); visTimer = 0; };
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (!man) return; stop(); vib(10); const pas = () => man.club === 'putter' ? 0.5 : 1; man.viser(s * pas()); let n = 0; visTimer = setInterval(() => { if (++n > 5) man.viser(s * pas() * (n > 25 ? 2 : 1)); }, 60); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((x) => b.addEventListener(x, stop));
    });
    const zone = z.querySelector('.gf-zone'); let doigt = null;
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!man || doigt != null) return; MANETTE.audio(); doigt = e.pointerId; try { zone.setPointerCapture(doigt); } catch (x) { /* rien */ } if (man.R.tactile) man.tactile.bas(e.clientX, e.clientY); else man.tenir(true); });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === doigt && man?.R.tactile) man.tactile.bouge(e.clientX, e.clientY, e.timeStamp); });
    const fin = (e) => { if (e.pointerId !== doigt) return; doigt = null; if (man?.R.tactile) man.tactile.haut(); man?.tenir(false); };
    zone.addEventListener('pointerup', fin); zone.addEventListener('pointercancel', fin);
    z.addEventListener('contextmenu', (e) => e.preventDefault()); zone.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    peindre();
  }

  const REGLES = `<ol class="rules">
      <li><b>Tiens ton téléphone comme un club</b> : le haut vers le sol, bien serré dans les deux mains. Fais de la place autour de toi !</li>
      <li>Choisis ton <b>club</b> et ta <b>direction</b> sur le téléphone. Tu gardes ton club d'un coup à l'autre ; sur le green, le putter sort tout seul.</li>
      <li><b>Garde ton pouce sur la grande zone</b> et ne bouge plus. Au signal « PRÊT », prends ton élan et frappe. Sans le pouce, rien ne part.</li>
      <li>Plus tu <b>lèves le club</b>, plus la barre monte et plus la balle va loin. Baisse-le pour réduire, puis frappe d'un coup : la force ne bouge plus. Si ton <b>poignet tourne</b>, elle part de travers.</li>
      <li>Le moins de coups gagne. Dans l'eau, la lave ou hors limites : <b>+1 coup</b>.</li>
    </ol>`;
  const carte = (g, id) => g.pars.map((_, i) => g.cartes[id]?.[i] ?? '').map((c, i) => c === '' ? '<span class="gf-c vide"></span>' : `<span class="gf-c ${c < g.pars[i] ? 'bien' : c > g.pars[i] ? 'mal' : ''}">${c}</span>`).join('');
  const screens = {
    intro(S, g) {
      if (S.spectator) return `<div class="rg-title"><span class="rg-art" style="background:#4cc46a">${ICONS.game('golf')}</span><div><h1>${g.parcours.emoji} ${esc(g.parcours.nom)}</h1><p class="white">Le Golf · ${g.totalRounds} trou${g.totalRounds > 1 ? 's' : ''} · ${esc(g.parcours.desc)}. Ton téléphone est le club !</p></div></div>
          <div class="card">${REGLES}</div>
          <div class="card"><div class="players figs">${g.participants.filter(P).map((id) => `<div class="pfig" style="--c:${colorOf(id)}">${av(P(id), 'xl')}<span class="pn">${name(id)}</span></div>`).join('')}</div></div>
          <p class="center white tv-big">${name(S.hostId)} lance la partie depuis son téléphone 📱</p>`;
      return `<div class="phase"><div class="step">${g.totalRounds} trou${g.totalRounds > 1 ? 's' : ''}</div><div class="t">${g.parcours.emoji} ${esc(g.parcours.nom)}</div></div>
        <p class="center white" style="margin-top:0">${esc(g.parcours.desc)}</p>
        <div class="card keep"><p class="center" style="margin-top:0"><b>📱 Ton téléphone devient un club de golf.</b></p>${REGLES}</div>
        <p class="center muted">On commence par le <b>practice</b> pour essayer ton swing.</p>
        ${UI.hostButton('Aller au practice 🎯')}`;
    },
    play(S, g) {
      if (S.spectator) return `<p class="center white tv-big" data-golf-etat>${esc(erreur || 'Préparation du parcours…')}</p>`;
      const hote = UI.isHost() ? `<a class="link" data-host-action="next">${g.practice ? 'Passer le practice' : 'Passer ce trou'}</a>` : '';
      if (g.moi !== 'joue') return `<div class="card center keep gf-attente"><div data-live="golfTour"></div></div><div class="card keep"><h2>${g.practice ? 'Practice' : `Trou ${g.round} · par ${g.trou.par}`}</h2><div data-live="golfScores"></div></div><p class="center">${hote}</p>`;
      return `<div class="gf-tel" data-etape="jouer">
          <div class="gf-etat"><span data-g="lien"></span><span data-g="capt"></span><span data-g="bat"></span><button data-reglages aria-label="Réglages">⚙️</button></div>
          <div class="gf-auto"><p>Pour sentir ton swing, le téléphone doit pouvoir lire ses <b>mouvements</b>.</p><button class="alt" data-g-autoriser>Autoriser les mouvements 📳</button><button class="chipbtn" data-r="tactile">Jouer au doigt à la place</button></div>
          <div class="gf-regl"><h2>Réglages</h2>
            <button class="alt" data-calibrer>Régler mon élan maximum (3 swings)</button>
            <div class="gf-l"><span>Sensibilité</span><button data-sens="-0.1">−</button><b data-g="sens"></b><button data-sens="0.1">+</button></div>
            <button class="chipbtn" data-r="gaucher">🫲 Je suis gaucher</button>
            <button class="chipbtn" data-r="tactile">👆 Jouer au doigt</button>
            <button class="chipbtn" data-reco>🔄 Se reconnecter</button>
            <button data-reglages>OK</button></div>
          <div class="gf-jeu">
            <div class="gf-dist"><div><small>${g.practice ? 'Drapeau à' : 'Au trou'}</small><b data-g="dist"></b></div><div><small>Balle sur</small><b data-g="sol"></b></div></div>
            <div class="gf-choix"><button data-club="-1" aria-label="Club précédent">◀</button><div><b data-g="club"></b><small data-g="cdesc"></small></div><button data-club="1" aria-label="Club suivant">▶</button></div>
            ${g.practice ? '' : '<div class="gf-choix gf-vise"><button data-aim="-1" aria-label="Viser à gauche">↺</button><div data-centre><b data-g="aim"></b><small>Touche pour recentrer</small></div><button data-aim="1" aria-label="Viser à droite">↻</button></div>'}
          </div>
          <div class="gf-zone"><div class="gf-boule"><i></i></div><b data-g="gros"></b><small data-g="petit"></small></div>
          <div class="gf-dernier"><small>Dernier swing</small><div class="gf-b"><i data-g="barre"></i></div><b data-g="pow"></b><span data-g="face"></span></div>
          ${g.practice ? `<button class="chipbtn gf-calib" data-calibrer>💪 Régler mon élan maximum (3 swings)</button>` : ''}
          <div class="gf-bas">${MANETTE.readyBtn(S, g)}${hote}</div>
        </div>`;
    },
    roundEnd(S, g) {
      const r = g.result, fin = g.round >= g.totalRounds, l = r.lignes[0];
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Trou ${g.round} sur ${g.totalRounds} · ${esc(r.nom)} · par ${r.par}`, r.lignes.length === 1 ? `${esc(l.nom)} !` : `${name(l.id)} ${r.lignes[1].coups === l.coups ? 'et d\'autres font' : 'fait'} le meilleur score ⛳`)}
        <div class="card"><h2>Ce trou</h2>${r.lignes.filter((x) => P(x.id)).map((x, i) => `<div class="score"><b>${i + 1}</b>${av(P(x.id))}<span class="n">${name(x.id)} <small class="muted">· ${esc(x.nom)}</small></span><span class="plus">${x.coups} coup${x.coups > 1 ? 's' : ''}</span></div>`).join('')}</div>
        <div class="card"><h2>Carte de score</h2><div class="gf-carnet"><div class="gf-lg"><span>Par</span><div>${g.pars.map((p) => `<span class="gf-c par">${p}</span>`).join('')}</div><b>pts</b></div>
          ${g.participants.filter(P).sort((a, b) => g.scores[b] - g.scores[a]).map((id) => `<div class="gf-lg"><span>${av(P(id), 'sm')} ${name(id)}</span><div>${carte(g, id)}</div><b>${g.scores[id]}</b></div>`).join('')}</div>
          <p class="muted" style="margin-bottom:0">Le par vaut 10 points, chaque coup de moins ou de plus change 2 points.</p></div>
        ${UI.hostButton(fin ? 'Voir le podium 🏆' : 'Trou suivant ⛳')}`;
    },
    end: (S, g) => UI.endScreen(g),
  };

  UI.registerGame('golf', {
    rules: () => `${REGLES}<div class="muted" style="font-size:.92rem">11 parcours de 3 trous, à choisir ou au hasard · practice avant de commencer · se joue dans Chrome sur un ordinateur, branché à la télé si tu veux</div>`,
    key: (S, g) => [g.phase, g.round, g.practice, S.spectator ? '' : g.moi, S.spectator || g.phase !== 'play' ? '' : MANETTE.isReady(g, S.you)].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    onState: (S, g) => {
      MANETTE.charger(S.spectator ? ENREGISTRES : ['golf']);
      if (S.spectator && g.phase === 'intro') import('/golf/ecran.js').catch(() => {});   // la 3D se télécharge pendant la lecture des règles
      if (S.spectator) { if (g.phase === 'play') ecran(); if (jeu && !jeu.mort) { jeu.maj(g); montrer(g); } } else {
        if (!(g.phase === 'play' && g.moi === 'joue')) document.body.classList.remove('golfmode');
        if (g.phase !== 'end') manette(); suivre();
      }
    },
    live: {
      golfTour: (S, g) => { const v = g.tour && P(g.tour); return v ? `${av(v, 'xl')}<p style="margin:8px 0 0"><b>${name(g.tour)}</b> joue${g.balles[g.tour].dist ? ` à ${metres(g.balles[g.tour].dist)} du trou` : ''}</p>${g.balles[S.you]?.fini ? '<p class="muted">Tu as terminé ce trou 👏</p>' : ''}` : 'On attend les autres…'; },
      golfScores: (S, g) => (g.players || []).filter(P).map((id) => { const b = g.balles[id]; return `<div class="score">${av(P(id))}<span class="n">${name(id)}</span><span>${b.coups} coup${b.coups > 1 ? 's' : ''}${b.fini ? ' ✅' : ''}</span></div>`; }).join(''),
    },
    bind: (S, g, root) => { if (!S.spectator && g.phase === 'play') lier(root); },
  });
  // en quittant le golf, le téléphone retrouve son défilement normal
  setInterval(() => { if (document.body.classList.contains('golfmode') && !document.querySelector('.gf-tel')) document.body.classList.remove('golfmode'); if (man && UI.state?.gameId !== 'golf') { man.arreter(); man = manCharge = null; } }, 1000);
})();
