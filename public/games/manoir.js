// 👻 Le Manoir : ce fichier relie le salon au jeu 3D (public/manoir/), chargé seulement quand on joue.
// Chaque téléphone montre ce que voient les yeux de son personnage : on tourne le téléphone, on tourne la tête. La télé, s'il y en a une, filme la nuit sans jamais trahir personne.
// Le rôle ne se lit qu'en gardant le doigt appuyé, avant la nuit.
(() => {
  const { esc, P, av } = UI, { colorOf } = MANETTE;
  const NOMS = ['craquement', 'grince', 'claque', 'murmure', 'souffle', 'allume', 'craque', 'clic', 'vide', 'recharge', 'gele', 'delivre', 'chasse', 'frisson', 'esprit', 'apparition', 'secret', 'eclair', 'pas', 'appel', 'heure', 'aube', 'defaite', 'revelation', 'vote', 'suspense', 'fond', 'arreter', 'ecouter', 'trouve', 'tiroir', 'pousse', 'oreille'];
  // avec une télé, c'est elle qui fait tous les bruits ; sans télé, chaque téléphone les fait entendre autour de soi
  let bruits = null; const muet = () => !UI.state?.spectator && UI.state?.tv, SONS = Object.fromEntries(NOMS.map((n) => [n, (...a) => (n === 'arreter' || !muet() ? bruits?.[n]?.(...a) : undefined)]));
  VOIX.brancher('manoir', SONS, { heure: 'derniere', aube: 'aube', defaite: 'defaite', revelation: 'revelation' });
  const jeuEtat = () => (UI.state?.gameId === 'manoir' ? UI.state.game : null), robotLook = (r) => PERSO.norm({ col: r.graine, eyes: Math.floor(r.graine / 7), mouth: Math.floor(r.graine / 11), acc: 0 });
  function qui(id) {
    const p = P(id); if (p) return { nom: p.name, couleur: colorOf(id), tete: av(p, 'sm'), graine: Math.max(0, (jeuEtat()?.participants || []).indexOf(id)) * 7 + 3 };
    const r = jeuEtat()?.robots?.find((x) => x.id === id); if (!r) return { nom: '?', couleur: '#99a', tete: '', graine: 1 }; const l = robotLook(r); return { nom: r.nom, couleur: PERSO.color(l), robot: true, graine: r.graine, tete: `<span class="av sm" style="background:${PERSO.color(l)}">${PERSO.head(l)}</span>` };
  }
  const nom = (id) => esc(qui(id).nom);

  // ═══ La scène 3D ═══ sur chaque téléphone qui joue, et sur la télé. Préparée pendant les règles, elle reste prête jusqu'à la fin de la partie.
  let jeu = null, enCharge = false, erreur3d = false, attente = [], recu = 0, commandes = null;
  const tel = () => !!UI.state && !UI.state.spectator, enPartie = () => { const S = UI.state; return !!(S && S.phase === 'playing' && S.gameId === 'manoir' && S.game && S.game.phase !== 'end'); };
  // le téléphone montre la 3D pendant la nuit, et, sans télé, la fin de la nuit et la révélation
  const visible = () => { const S = UI.state, g = S?.game; return enPartie() && (S.spectator || (g.phase === 'play' ? g.me === 'alive' || !S.tv : !S.tv && ['fin', 'verdict'].includes(g.phase))); };
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const ici = tel(), boite = document.createElement('div'); boite.className = `mn-ecran ${ici ? 'tel' : ''}`; boite.classList.toggle('cachee', !visible()); boite.innerHTML = '<canvas></canvas><div class="mn-hud"></div><div class="mn-charge"><b>Le Manoir</b><span>La porte s\'entrouvre…</span></div>'; document.body.append(boite);
    try {
      const [{ creerManoir3D }, { creerSons, ENREGISTRES }, { creerCommandes }] = await Promise.all([import('/manoir/ecran.js'), import('/manoir/sons.js'), import('/manoir/manette/commandes.js')]), q = new URLSearchParams(location.search).get('qualite'); if (!bruits) { bruits = creerSons(MANETTE); MANETTE.charger(ENREGISTRES); }
      if (ici) commandes = creerCommandes({ envoyer: (m) => UI.emit('ctl', m), vibrer: (d) => navigator.vibrate?.(d) });
      jeu = await creerManoir3D({ scene: boite, sons: SONS, actif: enPartie, visible, soi: ici ? UI.state.you : null, commandes, demarrer: () => MANETTE.audio(), quality: q == null ? undefined : Number(q), joueur: qui, esc, etat: jeuEtat }); window.__manoir = jeu;
      if (enPartie()) { jeu.maj(UI.state.game, recu); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.mn-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.mn-charge')?.remove(), 1200);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast(ici ? 'La 3D ne démarre pas sur ce téléphone : essaie avec un autre navigateur' : 'La 3D ne démarre pas sur cet appareil : branche un autre écran 📺'); }
    enCharge = false; vue();
  }
  UI.on('manoir', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { m.recu = performance.now() / 1000; attente.push(m); if (attente.length > 80) attente.shift(); } });
  UI.on('manoir-moi', (m) => { if (jeu && !jeu.mort) jeu.prive?.(m); });
  function vue() {
    const v = visible(), S = UI.state, phase = S?.game?.phase, moi = tel(); document.body.classList.toggle('mnjeu', v && moi && phase === 'play'); document.body.classList.toggle('mnici', v && moi && phase !== 'play'); const b = document.querySelector('.mn-ecran'); if (b) { b.classList.toggle('cachee', !v); b.classList.toggle('ici', moi && phase !== 'play'); }
    if (!enPartie()) return; if (jeu && !jeu.mort) jeu.maj(S.game, recu); else if (v || phase !== 'intro') ecran(); else { clearTimeout(avance); avance = setTimeout(() => { if (enPartie()) ecran(); }, 500); }   // pendant les règles, la page s'affiche d'abord
  }
  let avance = 0;
  const SECRET = { e: ['Tu explores', 'Allume les cinq bougies. Éclaire les figés pour les délivrer.'], f: ['Tu es le fantôme', 'Ton personnage marche tout seul. Toi, tu flottes à travers les murs : approche les autres et garde Toucher appuyé.'] };
  const sombre = (t, corps) => `<div class="mn-tel"><div class="mn-t">${t}</div>${corps}</div>`, fini = (S, g) => (UI.isHost() ? `<p class="center"><a class="mn-lien" data-host-action="next">${{ vote: 'Dépouiller sans attendre', verdict: g.round < g.totalRounds ? 'Nuit suivante' : 'Voir le classement' }[g.phase] || ''}</a></p>` : '');
  const REGLES = `<div class="rg-rules">
      <div><span class="rg-ico">🔦</span><b>Regardez</b><small>tourne ton téléphone : tu tournes la tête, et ta lampe suit</small></div>
      <div><span class="rg-ico">🕯️</span><b>Cinq bougies</b><small>cachées, à allumer avant l'aube</small></div>
      <div><span class="rg-ico">🧊</span><b>Délivrez</b><small>3 secondes de lumière sur un figé</small></div>
      <div><span class="rg-ico">👻</span><b>L'un de vous</b><small>dirige le fantôme en secret</small></div></div>`;
  const screens = {
    intro: (S, g) => `<div class="phase"><div class="step">${g.totalRounds} nuit${g.totalRounds > 1 ? 's' : ''} · 4 minutes chacune</div><div class="t">Le Manoir 👻</div></div>
        <div class="card center keep"><p style="margin-top:0">${S.tv ? '<b>📱 Ton téléphone, ce sont tes yeux.</b><br>Tu es dans le manoir, et la télé filme la nuit.' : '<b>📱 Ton téléphone, ce sont tes yeux.</b><br>Tu es dans le manoir. Mets le son !'} On commence par un <b>entraînement</b>.</p>${REGLES}</div>${UI.hostButton('Entrer dans le manoir')}`,
    roles: (S, g) => (g.me !== 'alive' ? sombre(`Nuit ${g.round}`, '<p>Tu entreras à la prochaine nuit.</p>') : sombre(`Nuit ${g.round} sur ${g.totalRounds}`, `<div class="mn-role" data-mn-role><div class="mn-cache"><b>Garde le doigt ici</b><span>pour lire ton rôle, à l'abri des regards</span></div><div class="mn-su"><b>${SECRET[g.role][0]}</b><span>${SECRET[g.role][1]}</span></div></div><p>Ne dis rien. Ne montre rien.</p>`)),
    play: (S, g) => (g.me !== 'alive' ? sombre('La nuit a commencé', '<p>Tu entreras à la prochaine nuit.</p>') : sombre('La porte s\'entrouvre…', '')),
    fin: (S, g) => sombre(g.result.gagnant === 'fantome' ? 'Plus personne ne bouge…' : g.result.raison === 'bougies' ? 'Les cinq bougies brûlent' : g.result.raison === 'aube' ? 'Le jour se lève' : 'La nuit s\'arrête là', '<p>Il va falloir voter.</p>'),
    vote: (S, g) => sombre('Qui est le fantôme ?', g.me !== 'alive' ? '<p>Les autres votent.</p>' : g.monVote ? `<div class="mn-vote"><div class="mn-choix pris"><span>${qui(g.monVote).tete}</span><b>${nom(g.monVote)}</b></div></div><p>Vote verrouillé. Attends les autres.</p>${fini(S, g)}` : `<div class="mn-vote">${g.suspects.filter((id) => id !== S.you).map((id) => `<button class="mn-choix" data-mn-vote="${esc(id)}"><span>${qui(id).tete}</span><b>${nom(id)}</b></button>`).join('')}</div><button class="mn-valider" data-mn-valider disabled>Verrouiller mon vote</button><p>Personne ne verra ton choix avant la fin.</p>${fini(S, g)}`),
    verdict(S, g) { const su = g.ecoule + (performance.now() - recu) > 13500, r = g.result, f = r.fantome === S.you, j = r.justes.includes(S.you); return sombre(su ? (f ? (r.demasque ? 'On t\'a démasqué' : 'Personne ne t\'a démasqué') : j ? 'Tu avais vu juste' : `C'était ${nom(r.fantome)}`) : 'Regarde l\'écran…', su ? `<p>🤫 Les scores sont dévoilés à la fin de la partie.</p>${fini(S, g)}` : '<p>Les votes sont dévoilés.</p>'); },
    end: (S, g) => UI.endScreen(g),
  };
  let voteTmp = null, relance = 0, etatVu = null;   // etatVu : un simple rafraîchissement de la page ne remet pas l'heure du verdict à zéro
  UI.registerGame('manoir', {
    rules: () => `<ol class="rules">
        <li>Il fait nuit dans le manoir, et tu y es : ton téléphone montre ce que voient tes yeux. <b>L'un de vous est le fantôme</b> : son personnage marche tout seul, pendant qu'il dirige le spectre en secret.</li>
        <li><b>Tourne ton téléphone</b> pour regarder partout autour de toi, et <b>marche avec ton pouce gauche</b>. Un doute ? Touche « Recentrer ». La lampe s'use : elle se recharge près d'une bougie allumée, ou avec une pile trouvée dans un tiroir.</li>
        <li>Trouvez les <b>cinq bougies</b> cachées : approche-toi et <b>garde le gros bouton appuyé</b>. Il sert aussi à ouvrir les portes et les tiroirs. Le fantôme peut souffler les bougies.</li>
        <li>Le spectre ne se voit <b>que dans un faisceau</b>. Garde-le éclairé 2 secondes : il se disperse et doit revenir de loin. Il sent les gens à travers les murs, sauf ceux qui sont <b>accroupis, lampe éteinte, sans bouger</b>.</li>
        <li>Quelqu'un est <b>figé</b> ? Éclaire-le 3 secondes pour le délivrer.</li>
        <li>À la fin, chacun vote en secret : <b>qui était le fantôme ?</b></li></ol>
      <div class="muted" style="font-size:.92rem">Explorateurs : les 5 bougies, ou au moins une personne libre à l'aube, 3 points · bougie allumée ou personne délivrée, 1 point (2 au plus de chaque) · bon vote, 3 points.<br>Fantôme : tout le monde figé en même temps, 6 points · ne pas être démasqué par la majorité, 3 points · un point toutes les 3 personnes figées (3 au plus).</div>`,
    key: (S, g) => [g.phase, g.round, g.practice, S.spectator ? '' : [g.me, g.role, g.monVote, MANETTE.isReady(g, S.you), g.phase === 'verdict' && g.ecoule + (performance.now() - recu) > 13500, g.phase === 'vote' ? g.suspects.length : 0].join()].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g), tv: (S, g) => (g.phase === 'end' ? null : '<div class="mn-tv"></div>'),
    onState: (S, g) => {
      if (g !== etatVu) { etatVu = g; recu = performance.now(); } if (g.phase !== 'vote') voteTmp = null;
      clearTimeout(relance); if (g.phase === 'verdict' && g.ecoule + (performance.now() - recu) < 13500) relance = setTimeout(() => UI.refresh(), Math.max(60, 13600 - g.ecoule - (performance.now() - recu))); document.body.classList.toggle('mnsombre', !S.spectator && !['intro', 'end'].includes(g.phase)); vue();
    },
    live: { ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => {
      if (S.spectator) return;
      const r = root.querySelector('[data-mn-role]'); if (r) { const v = (o) => (e) => { e.preventDefault(); r.classList.toggle('vu', o); }; r.addEventListener('pointerdown', v(true)); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) r.addEventListener(e, v(false)); r.addEventListener('contextmenu', (e) => e.preventDefault()); }
      const V = root.querySelector('[data-mn-valider]'); root.querySelectorAll('[data-mn-vote]').forEach((b) => { const m = () => b.classList.toggle('pris', b.dataset.mnVote === voteTmp); m(); b.addEventListener('click', () => { voteTmp = b.dataset.mnVote; root.querySelectorAll('[data-mn-vote]').forEach((x) => x.classList.toggle('pris', x === b)); V.disabled = false; }); }); if (V) { V.disabled = !voteTmp; V.addEventListener('click', () => { if (voteTmp) UI.send('vote', { pour: voteTmp }); }); }
    },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'manoir') { document.body.classList.remove('mnsombre'); clearTimeout(avance); vue(); } });
})();
