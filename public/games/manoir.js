// 👻 Le Manoir : ce fichier relie le salon au jeu 3D (public/manoir/), chargé seulement quand on joue.
// La télé montre tout le manoir et ne reçoit que des informations publiques. Chaque téléphone montre le même écran sombre, quel que soit le rôle :
// un plan, un joystick, une phrase qui dit quoi faire, un gros bouton et un petit. Le rôle ne se lit qu'en gardant le doigt appuyé.
(() => {
  const { esc, P, av } = UI, { colorOf, startPad, stopPad } = MANETTE;
  const NOMS = ['craquement', 'grince', 'claque', 'murmure', 'souffle', 'allume', 'craque', 'clic', 'vide', 'recharge', 'gele', 'delivre', 'chasse', 'frisson', 'esprit', 'apparition', 'secret', 'eclair', 'pas', 'appel', 'heure', 'aube', 'defaite', 'revelation', 'vote', 'suspense', 'fond', 'arreter', 'ecouter', 'trouve'];
  let bruits = null; const SONS = Object.fromEntries(NOMS.map((n) => [n, (...a) => bruits?.[n]?.(...a)]));
  VOIX.brancher('manoir', SONS, { heure: 'derniere', aube: 'aube', defaite: 'defaite', revelation: 'revelation' });
  const jeuEtat = () => (UI.state?.gameId === 'manoir' ? UI.state.game : null), robotLook = (r) => PERSO.norm({ col: r.graine, eyes: Math.floor(r.graine / 7), mouth: Math.floor(r.graine / 11), acc: 0 });
  function qui(id) {
    const p = P(id); if (p) return { nom: p.name, couleur: colorOf(id), tete: av(p, 'sm'), graine: Math.max(0, (jeuEtat()?.participants || []).indexOf(id)) * 7 + 3 };
    const r = jeuEtat()?.robots?.find((x) => x.id === id); if (!r) return { nom: '?', couleur: '#99a', tete: '', graine: 1 }; const l = robotLook(r); return { nom: r.nom, couleur: PERSO.color(l), robot: true, graine: r.graine, tete: `<span class="av sm" style="background:${PERSO.color(l)}">${PERSO.head(l)}</span>` };
  }
  const nom = (id) => esc(qui(id).nom);

  // ═══ La scène 3D : sur la télé, ou en haut du téléphone s'il n'y en a pas ═══
  let jeu = null, enCharge = false, erreur3d = false, attente = [], moi = null, recu = 0;
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); }, enPartie = () => { const S = UI.state, p = S?.game?.phase; return !!(S && S.phase === 'playing' && S.gameId === 'manoir' && S.game && p !== 'end' && (S.spectator || (ici() && !['intro', 'roles', 'vote'].includes(p)))); };
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `mn-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="mn-hud"></div><div class="mn-charge"><b>Le Manoir</b><span>La porte s\'entrouvre…</span></div>'; document.body.append(boite);
    try {
      const [{ creerManoir3D }, { creerSons, ENREGISTRES }] = await Promise.all([import('/manoir/ecran.js'), import('/manoir/sons.js')]), q = new URLSearchParams(location.search).get('qualite'); if (!bruits) { bruits = creerSons(MANETTE); MANETTE.charger(ENREGISTRES); }
      jeu = await creerManoir3D({ scene: boite, sons: SONS, actif: enPartie, tel, quality: q == null ? undefined : Number(q), joueur: qui, esc, etat: jeuEtat }); window.__manoir = jeu;
      if (enPartie()) { jeu.maj(UI.state.game, recu); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.mn-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.mn-charge')?.remove(), 1200);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast('La 3D ne démarre pas sur cet appareil : branche un autre écran 📺'); }
    enCharge = false; vue();
  }
  UI.on('manoir', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { m.recu = performance.now() / 1000; attente.push(m); if (attente.length > 80) attente.shift(); } });
  function vue() { const v = ici() && enPartie(); document.body.classList.toggle('mnici', v); if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game, recu); else ecran(); } }

  // ═══ Le téléphone ═══
  let cadran = null, lampe = null, outils = null, doigt = false;
  const charger = () => (outils ||= Promise.all([import('/manoir/manette/cadran.js'), import('/manoir/manette/lampe.js')]).then(([c, l]) => { lampe = l.creerLampe({ surAngle: angle, marche: () => { const p = MANETTE.etatPad(); return !p || Math.hypot(p.x, p.y) > 0.12; }, ou: () => moi?.l || 0 }); return { creerCadran: c.creerCadran }; }).catch((e) => { outils = null; console.error(e); UI.toast('Connexion lente : recharge la page'); }));
  function angle(a) { const p = MANETTE.etatPad(); if (!p) return; p.h = a == null ? null : Math.round((a + 10) * 100) / 100; MANETTE.envoyerPad(); }
  // mêmes places, même gris pour les deux rôles : seuls les petits mots changent
  const ACTES = ['Rien à portée', 'Allumer', 'Passage', 'Toucher', 'Souffler'], POUVOIRS = ['Éteindre', 'Claquer', 'Se figer'];
  // l'entraînement : une seule chose à la fois
  let ecole = null; const ETAPES = ['1 · Marche avec ton pouce, en bas à gauche', '2 · Éclaire Igor pour le délivrer', '3 · Va vers un petit rond du plan', 'Tu sais tout ! Touche « Je suis prêt »'];
  function lecon(m) {
    ecole ||= { x: m.x, z: m.z, n: 0, i: 0 }; const e = ecole, d = Math.hypot(m.x - e.x, m.z - e.z); e.x = m.x; e.z = m.z; if (d < 1) e.n += d;
    if (e.i === 0 && e.n > 2) e.i = 1; if (e.i === 1 && m.fait?.[1]) e.i = 2; if (e.i === 2 && m.fait?.[0]) e.i = 3; return e.i === 2 && m.a === 1 ? '3 · Garde « Allumer » appuyé' : ETAPES[e.i];
  }
  // une phrase à la fois : quoi faire maintenant
  function consigne(m, g) {
    if (m.r) return m.abs > 0 ? `Dispersé : retour dans ${Math.ceil(m.abs)} s` : m.vu > 0.05 ? 'On t\'éclaire : sors de la lumière' : m.t < 15 ? `Laisse-les se séparer : ${Math.ceil(15 - m.t)} s` : m.a === 3 ? 'Garde « Toucher » appuyé' : m.a === 4 ? 'Tu peux souffler cette bougie' : 'Approche-toi de quelqu\'un';
    if (m.g) return 'Figé : attends qu\'on t\'éclaire'; if (g?.practice) return lecon(m); if (m.cache) return 'Dans le passage…'; if (m.off) return 'Ta lampe grésille…'; if (!m.on) return m.bat < 0.2 ? 'Lampe vide : elle revient toute seule' : 'Ta lampe est éteinte';
    return m.a === 1 ? 'Garde « Allumer » appuyé' : m.a === 2 ? 'Un passage secret est ici' : m.J.some((j) => j[3] & 2) ? 'Quelqu\'un est figé : va l\'éclairer' : m.ind > 0.6 ? 'Une bougie est tout près' : 'Cherche une bougie';
  }
  const vus = {}; const mettre = (el, k, v) => { if (el && vus[k] !== v) { vus[k] = v; el.textContent = v; } };
  function peindre() {
    const el = document.querySelector('.mn-pad'); if (!el || !moi) return; const g = jeuEtat(), m = moi, f = m.r, q = (s) => el.querySelector(s); if (vus.el !== el) { for (const k in vus) delete vus[k]; vus.el = el; }
    mettre(q('.mn-lieu'), 'lieu', m.p); mettre(q('.mn-info'), 'info', g?.practice ? 'Entraînement' : `${m.C.filter((c) => c && c[2] === 2).length} / 5 bougies`); mettre(q('.mn-dit'), 'dit', consigne(m, g));
    const w = f ? m.w : [0, 0], btn = (k, t, pret, att) => { const x = q(`[data-btn="${k}"]`); if (!x) return; mettre(x.querySelector('b'), `b${k}`, t); mettre(x.querySelector('small'), `s${k}`, att > 0 ? `${Math.ceil(att)} s` : ''); x.classList.toggle('prete', !!pret); };
    btn('a', ACTES[m.a] || ACTES[0], m.a > 0 && !(w[0] > 0), m.a ? w[0] : 0); btn('b', f ? POUVOIRS[m.po] : 'Lampe', f ? !w[1] : m.on, w[1]);
    // la même jauge pour tous : pile de la lampe, ou souffle du spectre
    const j = f ? (m.abs > 0 ? 1 - m.abs / 9 : 1 - m.vu) : m.bat, J = q('.mn-jauge i'); if (J) J.style.transform = `scaleX(${Math.max(0, Math.min(1, j))})`; q('.mn-jauge')?.classList.toggle('bas', j < 0.22);
    const p = f ? 0 : m.g ? m.pr : m.q, T = q('.mn-tient i'); if (T) { T.style.transform = `scaleX(${p})`; T.parentNode.classList.toggle('on', p > 0.01); } el.style.setProperty('--pres', f ? 0 : m.ind); el.classList.toggle('fige', !!m.g);
    cadran?.maj(m);
  }
  UI.on('manoir-moi', (m) => { moi = m; peindre(); });
  const autorise = () => lampe && !doigt && lampe.capteurs.aDemander();
  function brancher(root, S, g) {
    const el = root.querySelector('.mn-pad'); if (!el) return; startPad(root, { vite: true });
    charger().then((o) => {
      if (!o || !el.isConnected) return; const T = el.querySelector('canvas'); cadran?.arreter(); cadran = o.creerCadran(T, { initiale: (i) => (qui(jeuEtat()?.tous?.[i])?.nom || '?')[0].toUpperCase() }); peindre();
      const p = el.querySelector('.mn-permis'); p.hidden = !autorise(); if (!autorise() && !doigt) lampe.capteurs.demarrer();
      p.querySelector('[data-oui]').onclick = async () => { MANETTE.audio(); if ((await lampe.capteurs.demander()) !== 'ok') doigt = true; p.hidden = true; }; p.querySelector('[data-non]').onclick = () => { doigt = true; p.hidden = true; };
    });
  }
  const SECRET = { e: ['Tu explores', 'Allume les cinq bougies. Éclaire les figés pour les délivrer.'], f: ['Tu es le fantôme', 'Ton personnage marche tout seul. Toi, approche les autres et garde Toucher appuyé.'] };
  const sombre = (t, corps) => `<div class="mn-tel"><div class="mn-t">${t}</div>${corps}</div>`, fini = (S, g) => (UI.isHost() ? `<p class="center"><a class="mn-lien" data-host-action="next">${{ vote: 'Dépouiller sans attendre', verdict: g.round < g.totalRounds ? 'Nuit suivante' : 'Voir le classement' }[g.phase] || ''}</a></p>` : '');
  const REGLES = `<div class="rg-rules">
      <div><span class="rg-ico">🔦</span><b>Éclairez</b><small>la lampe éclaire là où vous marchez</small></div>
      <div><span class="rg-ico">🕯️</span><b>Cinq bougies</b><small>cachées, à allumer avant l'aube</small></div>
      <div><span class="rg-ico">🧊</span><b>Délivrez</b><small>3 secondes de lumière sur un figé</small></div>
      <div><span class="rg-ico">👻</span><b>L'un de vous</b><small>dirige le fantôme en secret</small></div></div>`;
  const screens = {
    intro: (S, g) => `<div class="phase"><div class="step">${g.totalRounds} nuit${g.totalRounds > 1 ? 's' : ''} · 4 minutes chacune</div><div class="t">Le Manoir 👻</div></div>
        <div class="card center keep"><p style="margin-top:0">${S.tv ? '<b>📱 Ton téléphone devient une lampe torche.</b><br>Le manoir est sur la télé.' : '<b>📺 Ce jeu se joue avec une télé ou un ordinateur.</b><br>Sans grand écran, le manoir s\'affiche en petit sur chaque téléphone.'} On commence par un <b>entraînement</b>.</p>${REGLES}</div>${UI.hostButton('Entrer dans le manoir')}`,
    roles: (S, g) => (g.me !== 'alive' ? sombre(`Nuit ${g.round}`, '<p>Tu entreras à la prochaine nuit.</p>') : sombre(`Nuit ${g.round} sur ${g.totalRounds}`, `<div class="mn-role" data-mn-role><div class="mn-cache"><b>Garde le doigt ici</b><span>pour lire ton rôle, à l'abri des regards</span></div><div class="mn-su"><b>${SECRET[g.role][0]}</b><span>${SECRET[g.role][1]}</span></div></div><p>Ne dis rien. Ne montre rien.</p>`)),
    play(S, g) {
      if (g.me !== 'alive') return sombre('La nuit a commencé', '<p>Tu entreras à la prochaine nuit.</p>');
      return `<div class="pad mn-pad"><div class="pad-top mn-haut"><b>${esc(P(S.you)?.name || '')}</b><span class="mn-textes"><span class="mn-lieu">…</span><span class="mn-info"></span></span>${MANETTE.readyBtn(S, g)}</div>
          <div class="mn-dit">…</div>
          <div class="mn-cadran"><canvas></canvas><div class="mn-jauge"><i></i></div><div class="mn-tient"><i></i></div><div class="mn-permis" hidden><b>À l'arrêt, tourne ton téléphone :<br>la lampe tourne avec toi</b><button data-oui>Activer</button><button data-non class="mn-lien">Jouer sans</button></div></div>
          <div class="pad-left"><div class="pad-base"><div class="pad-knob"></div></div><span class="pad-hint">Marcher</span></div>
          <div class="mn-btns"><button data-btn="b"><b>Lampe</b><small></small></button><button data-btn="a" class="mn-agir"><b>Rien à portée</b><small></small></button></div>
        </div>${UI.isHost() && g.practice ? '<div class="pad-host mn-hote"><a class="link" data-host-action="next">Passer l\'entraînement</a></div>' : ''}`;
    },
    fin: (S, g) => sombre(g.result.gagnant === 'fantome' ? 'Plus personne ne bouge…' : g.result.raison === 'bougies' ? 'Les cinq bougies brûlent' : g.result.raison === 'aube' ? 'Le jour se lève' : 'La nuit s\'arrête là', '<p>Pose ta lampe. Il va falloir voter.</p>'),
    vote: (S, g) => sombre('Qui est le fantôme ?', g.me !== 'alive' ? '<p>Les autres votent.</p>' : g.monVote ? `<div class="mn-vote"><div class="mn-choix pris"><span>${qui(g.monVote).tete}</span><b>${nom(g.monVote)}</b></div></div><p>Vote verrouillé. Attends les autres.</p>${fini(S, g)}` : `<div class="mn-vote">${g.suspects.filter((id) => id !== S.you).map((id) => `<button class="mn-choix" data-mn-vote="${esc(id)}"><span>${qui(id).tete}</span><b>${nom(id)}</b></button>`).join('')}</div><button class="mn-valider" data-mn-valider disabled>Verrouiller mon vote</button><p>Personne ne verra ton choix avant la fin.</p>${fini(S, g)}`),
    verdict(S, g) { const su = g.ecoule + (performance.now() - recu) > 13500, r = g.result, f = r.fantome === S.you, j = r.justes.includes(S.you); return sombre(su ? (f ? (r.demasque ? 'On t\'a démasqué' : 'Personne ne t\'a démasqué') : j ? 'Tu avais vu juste' : `C'était ${nom(r.fantome)}`) : 'Regarde l\'écran…', su ? `<p>🤫 Les scores sont dévoilés à la fin de la partie.</p>${fini(S, g)}` : '<p>Les votes sont dévoilés.</p>'); },
    end: (S, g) => UI.endScreen(g),
  };
  let voteTmp = null, relance = 0, etatVu = null;   // etatVu : un simple rafraîchissement de la page ne remet pas l'heure du verdict à zéro
  UI.registerGame('manoir', {
    rules: () => `<ol class="rules">
        <li>Il fait nuit dans le manoir. Vous êtes tous à l'écran, mais <b>l'un de vous est le fantôme</b> : son personnage marche tout seul, pendant qu'il dirige le spectre en secret sur son téléphone.</li>
        <li><b>Marche avec ton pouce</b> : la lampe éclaire devant toi. À l'arrêt, tourne ton téléphone pour regarder autour. Elle se recharge près d'une bougie allumée.</li>
        <li>Trouvez les <b>cinq bougies</b> cachées : approche-toi et <b>garde le gros bouton appuyé</b>. Le fantôme peut les souffler.</li>
        <li>Le spectre ne se voit <b>que dans un faisceau</b>. Garde-le éclairé 2 secondes : il se disperse et doit revenir de loin.</li>
        <li>Quelqu'un est <b>figé</b> ? Éclaire-le 3 secondes pour le délivrer.</li>
        <li>À la fin, chacun vote en secret : <b>qui était le fantôme ?</b></li></ol>
      <div class="muted" style="font-size:.92rem">Explorateurs : les 5 bougies, ou au moins une personne libre à l'aube, 3 points · bougie allumée ou personne délivrée, 1 point (2 au plus de chaque) · bon vote, 3 points.<br>Fantôme : tout le monde figé en même temps, 6 points · ne pas être démasqué par la majorité, 3 points · un point toutes les 3 personnes figées (3 au plus).</div>`,
    key: (S, g) => [g.phase, g.round, g.practice, S.spectator ? '' : [g.me, g.role, g.monVote, MANETTE.isReady(g, S.you), g.phase === 'verdict' && g.ecoule + (performance.now() - recu) > 13500, g.phase === 'vote' ? g.suspects.length : 0].join()].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g), tv: (S, g) => (g.phase === 'end' ? null : '<div class="mn-tv"></div>'),
    onState: (S, g) => {
      if (!g.practice) ecole = null;
      if (g !== etatVu) { etatVu = g; recu = performance.now(); } if (!['play'].includes(g.phase)) { stopPad(); if (!S.spectator) lampe?.arreter(); cadran?.arreter(); cadran = null; } if (g.phase !== 'vote') voteTmp = null;
      if (!S.spectator && g.phase !== 'end') charger(); clearTimeout(relance); if (g.phase === 'verdict' && g.ecoule + (performance.now() - recu) < 13500) relance = setTimeout(() => UI.refresh(), Math.max(60, 13600 - g.ecoule - (performance.now() - recu))); document.body.classList.toggle('mnsombre', !S.spectator && !['intro', 'end'].includes(g.phase)); vue();
    },
    live: { ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => {
      if (S.spectator) return; if (g.phase === 'play' && g.me === 'alive') brancher(root, S, g);
      const r = root.querySelector('[data-mn-role]'); if (r) { const v = (o) => (e) => { e.preventDefault(); r.classList.toggle('vu', o); }; r.addEventListener('pointerdown', v(true)); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) r.addEventListener(e, v(false)); r.addEventListener('contextmenu', (e) => e.preventDefault()); }
      const V = root.querySelector('[data-mn-valider]'); root.querySelectorAll('[data-mn-vote]').forEach((b) => { const m = () => b.classList.toggle('pris', b.dataset.mnVote === voteTmp); m(); b.addEventListener('click', () => { voteTmp = b.dataset.mnVote; root.querySelectorAll('[data-mn-vote]').forEach((x) => x.classList.toggle('pris', x === b)); V.disabled = false; }); }); if (V) { V.disabled = !voteTmp; V.addEventListener('click', () => { if (voteTmp) UI.send('vote', { pour: voteTmp }); }); }
    },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'manoir') { document.body.classList.remove('mnsombre'); lampe?.arreter(); cadran?.arreter(); cadran = null; moi = null; vue(); } });
})();
