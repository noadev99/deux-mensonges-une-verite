// 🏎️ Les Bolides — ce fichier relie le salon au karting 3D (public/kart/), chargé seulement quand on joue.
//   écran partagé → /kart/ecran.js (3D, physique, adversaires, caméras)
//   téléphone     → /kart/manette/volant.js (inclinaison) + boutons, envoyés par la manette commune
(() => {
  const { esc, P, av, name } = UI;
  const { tone, noise, audio, inputs, faceImg, colorOf, startPad, stopPad, envoyerPad, kbResume, kbName } = MANETTE;
  const vib = (p) => navigator.vibrate?.(p);

  // ═══ Bruitages : sons enregistrés, et leur version générée tant qu'ils ne sont pas chargés ═══
  const { joue } = MANETTE;
  const ENREGISTRES = ['moteur', 'demarrage', 'turbo', 'derape', 'toupie', 'tole', 'cogne', 'klaxon', 'cale', 'plouf', 'atterrit', 'bonus', 'brille', 'bouchon', 'oiseau', 'tour', 'lance', 'bip', 'saut', 'fanfare', 'hourra', 'dommage'];
  let moteurs = [], sortie = null;
  const SONS = {
    bip: () => joue('bip', 0.5) || tone(520, 0.18, 'square', 0.1), go: () => { joue('demarrage', 0.6); joue('bip', 0.5, 1.6) || tone(1320, 0.4, 'square', 0.1); },
    turbo: () => { if (joue('turbo', 0.75)) { tone(170, 0.45, 'sawtooth', 0.03, 430); return; } noise(0.5, 0.2, 2600, -1900); tone(170, 0.38, 'sawtooth', 0.05, 430); },
    etincelles: (n) => tone([0, 700, 900, 1150][n] || 700, 0.08, 'square', 0.05),
    derape: () => joue('derape', 0.3, 0.95 + Math.random() * 0.15) || noise(0.16, 0.08, 3200, -1400), saute: () => joue('saut', 0.3, 0.85) || tone(330, 0.2, 'triangle', 0.07, 320),
    pouf: () => { if (joue('atterrit', 0.55)) return; noise(0.14, 0.24, 420, -200); tone(110, 0.12, 'sine', 0.14, -40); },
    choc: (f) => { if (joue(f > 0.45 ? 'tole' : 'cogne', 0.25 + f * 0.5, 0.95 + Math.random() * 0.15)) return; noise(0.12, 0.12 + f * 0.25, 700); tone(150, 0.12, 'sine', 0.16, -60); },
    toupie: () => { if (joue('toupie', 0.5)) return; tone(700, 0.5, 'sawtooth', 0.06, -550); noise(0.35, 0.15, 900); },
    caisse: () => joue('bonus', 0.4) || [660, 880, 1100].forEach((f, i) => tone(f, 0.07, 'square', 0.05, 0, i * 0.05)), recu: () => joue('brille', 0.4) || tone(1320, 0.12, 'triangle', 0.08), objet: () => joue('lance', 0.45) || tone(400, 0.15, 'square', 0.05, 300),
    klaxon: () => { if (joue('klaxon', 0.65)) return; tone(330, 0.35, 'square', 0.1); tone(415, 0.35, 'square', 0.08); }, pop: () => { if (joue('bouchon', 0.65)) return; noise(0.08, 0.35, 3000); tone(900, 0.1, 'square', 0.05, -500); },
    mouette: () => { if (joue('oiseau', 0.4, 1.35)) { joue('oiseau', 0.3, 1.5, 0.28); return; } tone(1100, 0.08, 'square', 0.05, -400); tone(900, 0.1, 'square', 0.05, -300, 0.09); },
    plouf: () => { if (joue('plouf', 0.65)) return; noise(0.7, 0.4, 1900, -1600); tone(500, 0.3, 'sine', 0.08, -350); },
    cale: () => { if (joue('cale', 0.5)) return; noise(0.5, 0.2, 400); tone(90, 0.4, 'sawtooth', 0.08, -30); }, tour: () => { if (joue('tour', 0.55)) return; tone(988, 0.1, 'square', 0.07); tone(1319, 0.2, 'square', 0.07, 0, 0.1); },
    dernier: () => { joue('tour', 0.55); [784, 784, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.4 : 0.12, 'square', 0.08, 0, i * 0.14)); },
    victoire: (p = 1) => { if (p <= 3 ? joue('fanfare', 0.5) : joue('dommage', 0.4)) return; (p <= 3 ? [523, 659, 784, 1047, 1319] : [523, 494, 523]).forEach((f, i) => tone(f, 0.22, 'square', 0.08, 0, i * 0.11)); },
    // moteurs : un par joueur, grave au ralenti, aigu à fond (moteur enregistré, ou ronron généré s'il n'est pas chargé)
    moteurs(n) {
      moteurs.forEach((m) => { if (m.b) return m.b.stop(); try { m.o.stop(); m.o2.stop(); m.g.disconnect(); } catch (e) { /* déjà arrêté */ } }); moteurs = []; const a = n && audio(); if (!a) return; sortie = a;
      for (let i = 0; i < n; i++) {
        const b = MANETTE.boucle('moteur'); if (b) { moteurs.push({ b, g: b.g }); continue; }
        const o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(MANETTE.sortie()); o.start(); o2.start(); moteurs.push({ o, o2, f, g, essai: a.currentTime });
      }
    },
    moteur(i, v, gaz, turbo) {
      let m = moteurs[i]; if (!m) return; const t = sortie.currentTime, u = Math.min(1.5, Math.abs(v)), rap = (u * 3.2) % 1, vol = Math.sqrt(moteurs.length);
      if (!m.b && t - m.essai > 1) { m.essai = t; const b = MANETTE.boucle('moteur'); if (b) { try { m.o.stop(); m.o2.stop(); m.g.disconnect(); } catch (e) { /* déjà arrêté */ } m = moteurs[i] = { b, g: b.g }; } }   // le son vient d'arriver : il prend le relais
      if (m.b) { m.b.src.playbackRate.setTargetAtTime(0.72 + u * 0.95 + (u < 1 ? rap * 0.28 : 0.28) + (gaz ? 0.08 : 0) + (turbo ? 0.25 : 0), t, 0.06); m.g.gain.setTargetAtTime((0.11 + u * 0.08 + (gaz ? 0.05 : 0)) / vol, t, 0.08); return; }
      const h = 52 + u * 74 + (u < 1 ? rap * 22 : 22) + (gaz ? 6 : 0) + (turbo ? 18 : 0); m.o.frequency.setTargetAtTime(h, t, 0.05); m.o2.frequency.setTargetAtTime(h * 0.502, t, 0.05); m.f.frequency.setTargetAtTime(260 + u * 620 + (gaz ? 220 : 0), t, 0.06); m.g.gain.setTargetAtTime((0.018 + u * 0.016 + (gaz ? 0.01 : 0)) / vol, t, 0.08);
    },
  };
  VOIX.brancher('bolides', SONS, { go: 'go', dernier: 'dernier', plouf: 'plouf', toupie: 'toupie', victoire: (place = 1) => (place === 1 ? 'victoire' : null) });

  const ITEM = {
    piment: { emoji: '🌶️', label: 'Piment' }, triple: { emoji: '🌶️', label: '3 piments' }, savon: { emoji: '🧼', label: 'Savon' },
    bouchon: { emoji: '🍾', label: 'Bouchon' }, klaxon: { emoji: '📯', label: 'Klaxon' }, mouette: { emoji: '🐦', label: 'Mouette' },
  };

  // ═══ Écran partagé ═══
  let jeu = null, enCharge = false, erreur = '';
  const enPartie = () => { const S = UI.state; return !!(S && S.spectator && S.phase === 'playing' && S.gameId === 'bolides' && S.game && !['end', 'intro'].includes(S.game.phase)); };
  async function ecran() {
    if (enCharge || (jeu && !jeu.mort)) return; enCharge = true; erreur = '';
    const boite = document.createElement('div'); boite.className = 'kt-ecran'; boite.innerHTML = '<canvas></canvas><div class="kt-hud"></div><div class="gf-charge" style="background:#ff5d5d"><span>🏎️</span>Les karts chauffent…</div>'; document.body.append(boite);
    try {
      const { creerKarting } = await import('/kart/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      await document.fonts?.load('400 40px "Bagel Fat One"').catch(() => {});
      jeu = await creerKarting({
        scene: boite, sons: SONS, objets: ITEM, actif: enPartie, quality: q == null ? undefined : Number(q), commande: (id) => inputs[id],
        joueur: (id) => (P(id) ? { nom: P(id).name, couleur: UI.state.game?.karts?.[id]?.couleur || colorOf(id), visage: faceImg(id), present: P(id).connected } : null),
        envoyer: (type, payload) => UI.emit('screenEvent', { type, payload }),
      });
      window.__kart = jeu;                                   // aide au débogage
      if (enPartie()) { jeu.maj(UI.state.game); montrer(UI.state.game); } else jeu.detruire(); boite.querySelector('.gf-charge')?.remove();
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur = 'La 3D ne démarre pas sur cet écran. Ouvre la même adresse dans Chrome sur un ordinateur.'; const el = document.querySelector('[data-kart-etat]'); if (el) el.textContent = erreur; }
    enCharge = false;
  }
  const montrer = (g) => {
    const b = document.querySelector('.kt-ecran'); if (b) b.style.display = g.phase === 'play' ? '' : 'none';
    jeu?.essai?.(g.practice ? `<b>🎯 ENTRAÎNEMENT</b> <span>${kbName() ? `⌨️ ${esc(kbName())} : ${KB_HELP}` : 'Rien ne compte : essayez les commandes, puis « Je suis prêt » sur le téléphone.'}</span><div>${MANETTE.readyChips(g)}</div>` : '');
  };

  // ═══ Tout sur le téléphone (un joueur seul) ═══
  // L'écran du salon s'ouvre dans la page, sous la manette : même jeu, même serveur, commandes transmises directement.
  const DEDANS = new URLSearchParams(location.search).has('ici'), CLE_ICI = 'kart-ici';
  if (DEDANS) { document.documentElement.classList.add('kt-dedans'); window.KART_CTL = (m) => { inputs[m.p] = m; }; window.KART_SON = audio; window.KART_FIN = UI.couper; }
  let cadre = null, lancer = false;
  const iciActif = () => { try { return sessionStorage.getItem(CLE_ICI); } catch (e) { return null; } };
  function ouvrirCadre(code) {
    cadre = document.createElement('iframe'); cadre.className = 'kt-cadre'; cadre.title = 'La course'; cadre.setAttribute('allow', 'autoplay; fullscreen; screen-wake-lock'); cadre.src = `/?ecran=${code}&ici=1&qualite=2`; document.body.append(cadre); document.body.classList.add('kt-ici');
    window.ECRAN_ICI = (m) => { const f = cadre?.contentWindow?.KART_CTL; if (!f) return false; f({ p: UI.state.you, ...m }); return true; };
  }
  function fermerCadre() {
    // on prévient le serveur avant de retirer l'écran, sinon il le croit branché pendant près d'une minute
    const f = cadre, bus = MANETTE.sousBus; if (f) { f.classList.remove('on'); try { f.contentWindow.KART_FIN?.(); } catch (e) { /* cadre pas prêt */ } setTimeout(() => { f.remove(); try { bus?.disconnect(); } catch (e) { /* déjà coupé */ } }, 600); }
    cadre = null; lancer = false; window.ECRAN_ICI = null; document.body.classList.remove('kt-ici'); try { sessionStorage.removeItem(CLE_ICI); } catch (e) { /* stockage bloqué */ } }
  function ici() {
    const S = UI.state; try { sessionStorage.setItem(CLE_ICI, S.code); } catch (e) { /* stockage bloqué */ } lancer = true; if (!cadre) ouvrirCadre(S.code);
    setTimeout(() => { if (lancer) { fermerCadre(); UI.refresh(); UI.toast('Connexion trop lente : réessaie'); } }, 20000);
  }
  if (!DEDANS) {
    UI.on('state', (S) => {                                // l'état reçu, pas UI.state : l'iPhone peut être en train de recharger la page
      if (!S || S.spectator || (!cadre && iciActif() !== S.code)) return;
      if (S.gameId !== 'bolides' || (S.phase === 'lobby' && !lancer)) { fermerCadre(); return; }
      if (!cadre) { ouvrirCadre(S.code); document.body.classList.remove('tvmode'); }   // page rechargée en cours de partie
      if (lancer && S.phase === 'lobby' && S.tv) { lancer = false; UI.emit('startGame'); }
      cadre.classList.toggle('on', S.phase === 'playing' && S.game?.phase === 'play');
    });
    // iPhone : le son ne démarre qu'après un vrai appui sur la page
    for (const t of ['pointerdown', 'touchend']) document.addEventListener(t, () => { try { cadre?.contentWindow?.KART_SON?.(); } catch (e) { /* cadre pas prêt */ } });
  }

  // ═══ Téléphone : volant + boutons ═══
  let vol = null, volCharge = null, ouvert = false;
  const chargerVolant = () => (volCharge = volCharge || import('/kart/manette/volant.js').then((m) => { vol = m.creerVolant(() => { envoyerPad(); peindre(); }); peindre(); return vol; }).catch((e) => { volCharge = null; console.error(e); UI.toast('Connexion lente : recharge la page'); }));
  const auDoigt = () => !vol || vol.R.doigt || ['absent', 'refuse'].includes(vol.capteurs.etat);
  function lire(p) { const doigt = auDoigt(); return { x: doigt ? p.x : vol.x, y: p.f ? 1 : p.g || vol?.R.auto ? -1 : 0 }; }
  function peindre() {
    const z = document.querySelector('.kt-pad'); if (!z || !vol) return; const doigt = auDoigt(), demande = vol.capteurs.aDemander() && !vol.R.doigt;
    z.classList.toggle('doigt', doigt && !demande); z.classList.toggle('demande', demande); z.classList.toggle('reglages', ouvert); z.classList.toggle('auto', vol.R.auto);
    const i = z.querySelector('.kt-aig'); if (i) i.style.transform = `rotate(${doigt ? 0 : Math.max(-60, Math.min(60, vol.deg))}deg)`; const b = z.querySelector('.kt-barre i'); if (b) b.style.transform = `translateX(${(doigt ? 0 : vol.x) * 50}%)`;
    const s = z.querySelector('[data-v=sens]'); if (s) s.textContent = `${Math.round(vol.R.sens * 100)} %`; for (const k of ['auto', 'doigt']) z.querySelector(`[data-r=${k}]`)?.classList.toggle('on', !!vol.R[k]);
  }
  function lier(root) {
    const z = root.querySelector('.kt-pad'); if (!z) return; startPad(root, { lire, couche: () => !!cadre && innerHeight > innerWidth }); chargerVolant();
    const clic = (s, f) => z.querySelectorAll(s).forEach((e) => e.addEventListener('click', (ev) => { ev.preventDefault(); if (vol) f(ev.currentTarget); }));
    clic('[data-capt]', async () => { const r = await vol.capteurs.demander(); if (r !== 'ok') { vol.regler('doigt', true); UI.toast(r === 'refuse' ? 'Mouvements refusés : direction au doigt' : 'Pas de capteur : direction au doigt'); } peindre(); });
    clic('[data-doigt]', () => { vol.regler('doigt', true); peindre(); }); clic('[data-regl]', () => { ouvert = !ouvert; peindre(); }); clic('[data-calib]', () => { vol.calibrer(); vib(40); UI.toast('C\'est noté : cette position va tout droit'); });
    clic('[data-sens]', (e) => vol.regler('sens', Math.max(0.5, Math.min(2, Math.round((vol.R.sens + Number(e.dataset.sens)) * 10) / 10))));
    clic('[data-r]', async (e) => { const k = e.dataset.r; vol.regler(k, !vol.R[k]); if (k === 'doigt' && !vol.R.doigt) { const r = await vol.capteurs.demander(); if (r !== 'ok') { vol.regler('doigt', true); UI.toast('Les capteurs ne répondent pas sur ce téléphone'); } } peindre(); });
    peindre();
  }

  // ═══ Choix du kart ═══
  const CLE = 'kart-choix'; let envoye = '';
  const dessin = (m, c) => { const long = { classique: 0, fusee: 14, puce: -14, costaud: 4 }[m], h = { classique: 0, fusee: 5, puce: -8, costaud: -10 }[m]; return `<svg viewBox="0 0 150 80" class="kt-dessin"><g stroke="#1a0f2e" stroke-width="4" stroke-linejoin="round"><path d="M28 56 L30 36 L58 36 L70 ${40 + h} L${112 + long} ${46 + h * 0.6} L${120 + long} 58 Z" fill="${c}"/>${m === 'fusee' ? `<path d="M14 20h28l-4 9H16z" fill="${c}"/><path d="M28 29v12" />` : ''}${m === 'costaud' ? '<path d="M34 36V16h8v20M24 36V18h8v18" fill="#d5dbe6"/>' : ''}<circle cx="62" cy="22" r="13" fill="${c}"/><path d="M62 22h13" /><circle cx="36" cy="60" r="${m === 'costaud' ? 16 : 14}" fill="#2b2838"/><circle cx="36" cy="60" r="5" fill="#fff"/><circle cx="${104 + long * 0.7}" cy="61" r="${m === 'costaud' ? 15 : 12}" fill="#2b2838"/><circle cx="${104 + long * 0.7}" cy="61" r="4.5" fill="#fff"/></g></svg>`; };
  const monKart = (S, g) => g.karts?.[S.you] || { modele: 'classique', couleur: g.couleurs?.[0] || '#ff4d4d' };
  function garage(S, g) {
    const k = monKart(S, g), notes = ['Vitesse', 'Accélération', 'Maniabilité'];
    return `<div class="card keep kt-garage"><h2>Ton kart</h2><div class="kt-modeles">${Object.entries(g.modeles || {}).map(([id, m]) => `<button class="kt-modele ${k.modele === id ? 'sel' : ''}" data-modele="${id}" aria-pressed="${k.modele === id}">${dessin(id, k.couleur)}<b>${esc(m.nom)}</b><small>${esc(m.desc)}</small>${notes.map((n, i) => `<span class="kt-note"><em>${n}</em><i style="--n:${m.notes[i]}"></i></span>`).join('')}</button>`).join('')}</div>
      <div class="kt-couleurs">${(g.couleurs || []).map((c) => `<button data-couleur="${c}" class="${k.couleur === c ? 'sel' : ''}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')}</div></div>`;
  }
  function choisir(o) { const S = UI.state, k = { ...monKart(S, S.game), ...o }; try { localStorage.setItem(CLE, JSON.stringify(k)); } catch (e) { /* stockage bloqué */ } vib(12); UI.send('kart', k); }

  // ═══ Écrans ═══
  const KB_HELP = '<b>↑</b> : gaz · <b>↓</b> : frein · <b>←</b> <b>→</b> : volant · <b>Espace</b> : dérapage · <b>Maj</b> : objet · <b>F</b> : replacer';
  const keyboard = MANETTE.keyboard(KB_HELP);
  const RULES = `
    <div class="rg-rules">
      <div><span class="rg-ico">📱</span><b>Volant</b><small>téléphone couché : penche-le à gauche ou à droite</small></div>
      <div><span class="rg-ico" style="background:#3fcf7f;width:40px;border-radius:50%;border:3px solid var(--ink)">▲</span><b>Gaz</b><small>garde ton pouce droit dessus</small></div>
      <div><span class="rg-ico rg-a">⤴</span><b>Dérapage</b><small>maintiens en tournant : 🔵 → 🟠 → 🟣, relâche = turbo</small></div>
      <div><span class="rg-ico rg-b">?</span><b>Objet</b><small>ramasse les caisses, puis lance-le</small></div>
    </div>`;
  const qui = (g, id) => (P(id) ? { html: av(P(id)), nom: name(id) } : (() => { const r = (g.robots || []).find((x) => x.id === id); return r && { html: `<span class="kt-robot" style="background:${r.couleur}">🤖</span>`, nom: esc(r.nom) }; })());
  const itemTxt = (it) => (it ? `${ITEM[it.id]?.emoji || ''}${it.id === 'triple' ? `×${it.left}` : ''}` : '—');
  const statusLabel = (g) => (g.me === 'done' ? `🏁 Arrivé${g.myPlace ? ` ${g.myPlace === 1 ? '1er' : g.myPlace + 'ᵉ'}` : ''} !` : g.practice ? `🎯 Essai · tour ${g.myLap}` : g.me === 'race' ? `🏎️ Tour ${g.myLap}/${g.track.laps}` : '⏳ Prochaine course');

  const screens = {
    intro(S, g) {
      const prog = g.tracks.map((t) => `<span class="kt-etape">${esc(t.name)}</span>`).join('');
      if (S.spectator) return `<div class="rg-title"><span class="rg-art" style="background:#ff5d5d">${ICONS.game('bolides')}</span><div><h1>Les Bolides</h1><p class="white">Karting en 3D : ton téléphone est le volant !</p></div></div>
          ${RULES}<p class="center kt-prog">${prog}</p>
          <div class="card"><div class="players figs">${g.participants.filter(P).map((id) => `<div class="pfig" style="--c:${g.karts[id]?.couleur || colorOf(id)}">${av(P(id), 'xl')}<span class="pn">${name(id)}</span>${dessin(g.karts[id]?.modele || 'classique', g.karts[id]?.couleur || colorOf(id))}</div>`).join('')}</div></div>
          <p class="center white tv-big">Choisissez vos karts, puis ${name(S.hostId)} lance la course 📱</p>`;
      return `<div class="phase"><div class="step">${g.totalRounds} course${g.totalRounds > 1 ? 's' : ''}</div><div class="t">Les Bolides 🏎️</div></div>
        ${garage(S, g)}
        ${UI.hostButton('Tour d\'essai 🎯')}
        <div class="card center keep"><p style="margin-top:0"><b>📱 Ton téléphone devient un volant.</b><br>Tiens-le <b>couché</b>, à deux mains${cadre ? ' : la course s\'affiche dessus' : ', et regarde l\'écran'} !</p>${RULES}</div>`;
    },
    play(S, g) {
      if (S.spectator) return `<p class="center white tv-big" data-kart-etat>${esc(erreur || 'Les karts chauffent…')}</p>`;
      const me = P(S.you), B = (k, c, t, s) => `<button class="kt-b ${c}" data-btn="${k}"><b>${t}</b><small>${s}</small></button>`;
      return `<div class="pad kt-pad ${g.me === 'race' ? 'alive' : g.me === 'done' ? 'out' : 'wait'}" style="--pc:${g.karts?.[S.you]?.couleur || colorOf(S.you)}">
          <div class="pad-top">${av(me, 'sm')}<span class="pad-status" data-live="status"></span>${MANETTE.readyBtn(S, g)}${UI.isHost() ? `<a class="link kt-hote" data-host-action="next">${g.practice ? 'Passer l\'essai' : 'Arrêter la course'}</a>` : ''}<button class="pad-fs" data-regl aria-label="Réglages">⚙️</button><button class="pad-fs" data-fs aria-label="Plein écran">⛶</button></div>
          <div class="kt-g">${B('b', 'objet', '<span data-live="item"></span>', 'Objet')}${B('a', 'derape', '⤴', 'Dérapage')}</div>
          <div class="pad-left"><div class="pad-base"><div class="pad-knob"></div></div><span class="pad-hint">Glisse ton pouce<br>pour tourner</span>
            <div class="kt-volant"><svg viewBox="0 0 100 100" class="kt-aig"><circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-width="10"/><path d="M12 46h76M50 50v38" stroke="#fff" stroke-width="9"/><circle cx="50" cy="50" r="11" fill="var(--pc)" stroke="#fff" stroke-width="4"/></svg><div class="kt-barre"><i></i></div><button class="chipbtn" data-calib>Remettre droit</button></div>
            <button class="kt-repl" data-btn="c">🐦 Replacer mon kart</button></div>
          <div class="kt-d">${B('f', 'frein', '▼', 'Frein')}${B('g', 'gaz', '▲', 'Gaz')}</div>
          <div class="kt-demande"><p>Pour tourner en penchant le téléphone, il doit pouvoir lire ses <b>mouvements</b>.</p><button class="alt" data-capt>Autoriser les mouvements 📳</button><button class="chipbtn" data-doigt>Tourner au doigt à la place</button></div>
          <div class="kt-regl"><h2>Réglages</h2><button class="alt" data-calib>Cette position va tout droit</button><div class="gf-l"><span>Sensibilité</span><button data-sens="-0.1">−</button><b data-v="sens"></b><button data-sens="0.1">+</button></div><button class="chipbtn" data-r="auto">▲ Accélération automatique</button><button class="chipbtn" data-r="doigt">👆 Tourner au doigt</button><button data-regl>OK</button></div>
        </div>`;
    },
    roundEnd(S, g) {
      const r = g.result, last = g.round >= g.totalRounds, fmt = (ms) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(2).padStart(5, '0')}`, l = r.ranking.map((id) => [id, qui(g, id)]).filter((x) => x[1]), win = l[0];
      return `${UI.header(g.round + 1, g.totalRounds + 1, `Course ${g.round} sur ${g.totalRounds} · ${esc(g.track.name)}`, r.finished.length && win ? `${win[1].nom} remporte la course ! 🏁` : 'Personne n\'a franchi la ligne ! 😅')}
        <div class="card"><h2>Arrivée</h2>${l.map(([id, q], i) => `<div class="score ${P(id) ? '' : 'kt-bot'}"><b>${i + 1}</b>${q.html}<span class="n">${q.nom} <small class="muted">· ${r.times[id] ? fmt(r.times[id]) : 'pas arrivé'}${r.best?.pid === id ? ' · ⏱️ meilleur tour' : ''}</small></span>${r.gains[id] ? `<span class="plus">+${r.gains[id].total}</span>` : ''}</div>`).join('')}</div>
        <div class="card"><h2>Total</h2>${UI.scoreboard(g.scores)}</div>
        ${UI.hostButton(last ? 'Voir le podium 🏆' : 'Course suivante 🏎️')}${S.spectator || last ? '' : garage(S, g)}`;
    },
    end: (S, g) => UI.endScreen(g),
  };

  let gagne = 0;
  UI.registerGame('bolides', {
    keyboard, ici,
    rules: () => `
      <ol class="rules">
        <li>La course est en 3D sur l'<b>écran</b>, vue de derrière ton kart. À plusieurs, l'écran se partage. Ton <b>téléphone est le volant</b> : tiens-le couché et penche-le.</li>
        <li><b>Dérapage</b> : maintiens le bouton en tournant. Les étincelles passent du 🔵 au 🟠 puis au 🟣 ; relâche pour un <b>turbo</b>, plus long s'il est bien chargé.</li>
        <li><b>Départ canon</b> : appuie sur Dérapage pendant le dernier feu rouge. Trop tôt, tu cales !</li>
        <li>Les caisses <b>?</b> donnent un objet : 🌶️ turbo, 🧼 savon à poser derrière toi, 🍾 bouchon tiré tout droit, 📯 klaxon qui fait déraper autour, 🐦 mouette qui vise le premier.</li>
        <li>Les plaques jaunes et les grands sauts donnent un turbo, le sillage d'un autre kart aussi. L'herbe et le sable ralentissent, la glace glisse. Coincé ? <b>Replacer mon kart</b>.</li>
      </ol>
      <div class="muted" style="font-size:.92rem">4 circuits · points selon la place : 10, 8, 6, 5, 4, 3, 2, 1 · meilleur tour : <b>+2</b> · les robots prennent des places, pas de points</div>`,
    key: (S, g) => [g.phase, g.round, g.practice, S.spectator ? '' : g.me, S.spectator ? '' : MANETTE.isReady(g, S.you), g.phase === 'play' ? '' : JSON.stringify(S.spectator ? g.karts : g.karts?.[S.you])].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    tv: (S, g) => (screens[g.phase] || screens.intro)(S, g),
    onState: (S, g) => {
      if (!S.spectator) {
        if (g.phase !== 'play') stopPad();
        // on propose tout de suite le kart choisi la dernière fois
        if (g.phase === 'intro' && !g.karts?.[S.you] && g.participants.includes(S.you) && envoye !== S.code + S.you) { envoye = S.code + S.you; let k = {}; try { k = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { /* stockage bloqué */ } UI.send('kart', k); }
        return;
      }
      MANETTE.charger(ENREGISTRES);
      if (g.phase === 'intro') import('/kart/ecran.js').catch(() => {});   // la 3D se télécharge pendant la lecture des règles
      if (enPartie()) { if (!jeu || jeu.mort) ecran(); else { jeu.maj(g); montrer(g); } }
      if (g.phase === 'roundEnd' && gagne !== g.round) { gagne = g.round; joue('hourra', 0.45) || SONS.victoire(); }
    },
    live: { status: (S, g) => statusLabel(g), ready: (S, g) => MANETTE.readyChips(g), item: (S, g) => (g.me === 'race' ? itemTxt(g.myItem) : '—') },
    bind: (S, g, root) => {
      if (S.spectator) { kbResume(); return; }
      if (g.phase === 'play') lier(root);
      root.querySelectorAll('[data-modele]').forEach((b) => b.addEventListener('click', () => choisir({ modele: b.dataset.modele }))); root.querySelectorAll('[data-couleur]').forEach((b) => b.addEventListener('click', () => choisir({ couleur: b.dataset.couleur })));
    },
  });
})();
