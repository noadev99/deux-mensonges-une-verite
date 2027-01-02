// ─────────────────────────────────────────────────────────────────────────────
// 🗣️ Les voix des personnages, communes à tous les jeux. Bibliothèque : public/voix/ (fabriquée par outils/voix/).
//  · Un évènement portant le nom d'une phase du jeu se déclenche tout seul ; les autres sont branchés sur les bruitages (VOIX.brancher).
//  · Une seule voix à la fois : une annonce plus importante coupe la précédente, une moins importante se tait ou attend son tour.
//  · Tous les appareils choisissent la même réplique et la disent à la même heure (horloge du serveur).
//  · Fichier absent → voix de l'appareil → sous-titre seul : le jeu n'attend jamais une voix.
//  · Les bruitages et musiques ne changent pas : ils baissent seulement un peu pendant qu'on parle.
// ─────────────────────────────────────────────────────────────────────────────
window.VOIX = (() => {
  const CLE = 'voix', DEFAUT = { on: true, vol: 0.8, st: true }, cadre = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
  const URGENT = 3, NORMAL = 2, AMBIANCE = 1;
  const PRIO = { explosion: 3, faute: 3, dix: 3, trente: 3, soixante: 3, dernier: 3, end: 3, unseulcoup: 3, exact: 3, arrivee: 1, chute: 1, toupie: 1, plouf: 1, sable: 1, feuilles: 1, juste: 1, invite1: 1, invite2: 1, invite3: 1, invite4: 1, annonce: 2 };
  const DELAI = 450;             // le temps que l'annonce arrive chez tout le monde
  let S = null, cat = null, demandeCat = null, jeuPret = '', phaseVue = '', ecart = null, enCours = null, attente = null, gain = null, dernierAmb = 0;
  let sons = {};                 // fichier → { tampon } | { rate: true } | { p: promesse }
  let local = { ...DEFAUT }; try { local = { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch (e) { /* stockage bloqué */ }

  // qui parle : le grand écran s'il y en a un, sinon les téléphones. Le grand écran suit les réglages de l'hôte.
  const parleIci = (s = S) => !!s && (s.spectator || !s.tv);
  const reglage = () => (S?.spectator && !cadre ? { ...DEFAUT, ...S.voix } : local);

  // ═══ Horloge commune ═══
  async function caler() {
    let mieux = 1e9;
    for (let i = 0; i < 5; i++) {
      const a = performance.now(), t = await new Promise((ok) => { UI.emit('echo', ok); setTimeout(() => ok(null), 2500); }), b = performance.now();
      if (t && b - a < mieux) { mieux = b - a; ecart = t + (b - a) / 2 - b; }
      await new Promise((ok) => setTimeout(ok, 120));
    }
  }
  const heure = () => (ecart == null ? Date.now() : performance.now() + ecart);

  // ═══ Bibliothèque ═══
  const adresse = (f) => `/voix/${f}`;      // l'empreinte est dans le nom du fichier : gardé un an par le navigateur
  function catalogue() {
    if (cat) return Promise.resolve(cat);
    return (demandeCat = demandeCat || fetch(`/v/${window.BUILD}/voix/catalogue.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((c) => (cat = c)).catch(() => { demandeCat = null; return null; }));
  }
  function charger(f) {
    const x = sons[f]; if (x && !(x.rate && performance.now() - x.quand > 20000)) return x.p || Promise.resolve(x.octets ? decoder(x) : x);
    const n = sons[f] = {};
    n.p = fetch(adresse(f)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((o) => { n.octets = o; return decoder(n); }).catch(() => { n.rate = true; n.quand = performance.now(); }).then(() => { n.p = null; return n; });
    return n.p;
  }
  // le navigateur n'autorise le son qu'après un premier appui sur l'écran : avant, seulement les sous-titres
  const audio = () => (MANETTE.ouvert() || navigator.userActivation?.hasBeenActive !== false ? MANETTE.audio() : null);
  // le décodage attend que le son soit autorisé (premier appui sur l'écran)
  function decoder(n) {
    const a = audio(); if (!a || !n.octets) return n;
    const o = n.octets; n.octets = null;
    return new Promise((ok) => a.decodeAudioData(o, (b) => { n.tampon = b; ok(n); }, () => { n.rate = true; n.quand = performance.now(); ok(n); }));
  }
  async function preparer(jeu) {
    if (!jeu || jeuPret === jeu || !parleIci() || !reglage().on) return; jeuPret = jeu;
    const c = await catalogue(); if (!c) { jeuPret = ''; return; } if (jeuPret !== jeu) return;
    const l = [...(S?.spectator ? Object.values(c.jeux.salon) : []), ...Object.values(c.jeux[jeu] || {})].flat(2).map((s) => s.f).filter(Boolean), garde = new Set(l);
    for (const f of Object.keys(sons)) if (!garde.has(f)) delete sons[f];
    for (let i = 0; i < l.length; i += 4) await Promise.all(l.slice(i, i + 4).map(charger));
  }

  // ═══ Dire ═══
  const hache = (t) => { let h = 7; for (const x of t) h = (h * 31 + x.charCodeAt(0)) >>> 0; return h; };
  // la même réplique partout, et pas deux fois de suite la même quand l'évènement revient
  const choisir = (l, evt, quand) => l[(hache(`${S?.code}|${S?.gameId}|${evt}`) + Math.floor(quand / 5000)) % l.length];
  // { jeu, prio, quand (heure du serveur), texte: false (le jeu affiche déjà la phrase), n: numéro de la variante (sinon, choisie d'après l'heure) }
  function dire(evt, o = {}) {
    if (!S || !parleIci()) return false; const R = reglage(); if (!R.on && !R.st) return false;
    const jeu = o.jeu || S.gameId, prio = o.prio || PRIO[evt] || NORMAL, quand = o.quand ?? heure();
    catalogue().then((c) => {
      const l = c?.jeux[jeu]?.[evt]; if (!l?.length || !S) return;
      const d = { suite: o.n != null ? l[o.n % l.length] : choisir(l, evt, quand), prio, quand, texte: o.texte !== false, perime: quand + (prio === AMBIANCE ? 700 : 2600), jeu };
      if (prio === AMBIANCE) { if (performance.now() - dernierAmb < 6000) return; dernierAmb = performance.now(); }
      proposer(d);
    });
    return true;
  }
  function proposer(d) {
    if (enCours) {
      if (d.prio > enCours.prio) { arreter(); attente = null; }
      else { if (d.prio >= NORMAL && (!attente || d.prio >= attente.prio)) attente = d; return; }
    }
    jouer(d);
  }
  const plusTard = (d, ms, f) => { d.minuteur = setTimeout(() => { if (enCours === d) f(); }, Math.max(0, ms)); };
  async function jouer(d) {
    enCours = d; d.i = -1;
    await Promise.race([Promise.all(d.suite.map((s) => (s.f && reglage().on ? charger(s.f) : null))), new Promise((ok) => setTimeout(ok, Math.max(200, d.perime - heure())))]);
    if (enCours !== d) return;
    if (heure() > d.perime) return fini(d);
    plusTard(d, d.quand - heure(), () => suivante(d));
  }
  function suivante(d) {
    const s = d.suite[++d.i]; if (!s || !valable(d)) return fini(d);
    const R = reglage(), n = s.f && sons[s.f], a = audio(); let duree = s.d || Math.max(1.4, s.t.length / 15);
    if (n?.octets) decoder(n);
    if (R.on && n?.tampon && a?.state === 'running') {
      if (!gain || gain.context !== a) { gain = a.createGain(); gain.connect(MANETTE.general?.() || a.destination); }
      const src = a.createBufferSource(), g = a.createGain(); src.buffer = n.tampon; duree = n.tampon.duration; gain.gain.value = R.vol * 1.15; g.gain.value = 1; src.connect(g).connect(gain); src.start(); d.src = src; d.g = g; baisser(true);
    } else if (R.on && !n?.tampon && a?.state === 'running') d.secours = secours(s, R);
    if (d.texte && R.st) sousTitre(s, duree);
    plusTard(d, duree * 1000 + 120, () => suivante(d));
  }
  // une annonce n'a plus de sens si la partie est passée à autre chose
  const valable = (d) => !!S && parleIci() && (d.jeu === 'salon' ? S.phase === 'lobby' : S.phase === 'playing' && S.gameId === d.jeu && !silence());
  // duel : jamais une voix entre « Préparez-vous » et le tir, pour ne pas faire bouger un joueur trop tôt
  const silence = () => S?.gameId === 'duel' && ['aim', 'fire'].includes(S.game?.phase);
  function secours(s, R) {
    try {
      const v = speechSynthesis.getVoices().filter((x) => /^fr/i.test(x.lang)); if (!v.length) return false;
      const u = new SpeechSynthesisUtterance(s.t); u.lang = 'fr-FR'; u.voice = v[hache(s.p) % v.length]; u.volume = R.vol * (window.COMMANDES?.volume() ?? 1); u.rate = 1.1; speechSynthesis.speak(u); return true;
    } catch (e) { return false; }
  }
  function fini(d) {
    if (enCours !== d) return; enCours = null; baisser(false); sousTitre(null);
    const a = attente; attente = null; if (a && heure() < a.perime) { a.quand = 0; jouer(a); }
  }
  function arreter() {
    const d = enCours; if (!d) return; enCours = null; clearTimeout(d.minuteur);
    try { if (d.src) { const t = d.g.context.currentTime; d.g.gain.setTargetAtTime(0, t, 0.03); d.src.stop(t + 0.15); } if (d.secours) speechSynthesis.cancel(); } catch (e) { /* déjà fini */ }
    baisser(false); sousTitre(null);
  }
  // les bruitages s'effacent un peu derrière la voix, puis reviennent
  function baisser(oui) { try { const b = audio() && MANETTE.retrait(); if (b) b.gain.setTargetAtTime(oui ? 0.6 : 1, b.context.currentTime, oui ? 0.06 : 0.25); } catch (e) { /* pas de son */ } }

  // ═══ Sous-titres ═══
  let bande = null, cacher = null;
  function sousTitre(s, duree) {
    clearTimeout(cacher); if (!s) { bande?.classList.remove('vu'); return; }
    if (!bande) { bande = document.createElement('div'); bande.className = 'vx-st'; bande.setAttribute('aria-live', 'polite'); document.body.appendChild(bande); }
    const p = cat.personnages[s.p] || {}; bande.innerHTML = `<b style="--c:${p.couleur || '#ffc23d'}">${UI.esc(p.nom || '')}</b><span>${UI.esc(s.t)}</span>`; bande.classList.add('vu');
    cacher = setTimeout(() => bande.classList.remove('vu'), Math.max(1600, duree * 1000 + 350));
  }

  // ═══ Déclenchement par les phases du jeu ═══
  function etat(s) {
    const avant = S; S = s; if (!s) { arreter(); phaseVue = ''; jeuPret = ''; return; }
    if (!avant) caler();
    if (enCours && (!valable(enCours) || silence()))  { arreter(); attente = null; }
    if (!parleIci()) return;
    if (enCours?.src && !reglage().on) arreter();                    // l'hôte vient de couper la voix du grand écran
    preparer(s.phase === 'playing' ? s.gameId : s.spectator ? 'salon' : '');
    const cle = `${s.gameId}|${s.phase}|${s.depuis}`; if (cle === phaseVue) return; const neuf = !phaseVue; phaseVue = cle;
    const age = heure() - (s.depuis || 0), quand = s.depuis ? s.depuis + DELAI : heure();
    if (s.phase === 'lobby') { if (s.spectator && !cadre) { if (neuf) dire('bienvenue', { jeu: 'salon' }); } return; }
    if (ecart != null && age > 3000) return;                       // page rechargée en cours de manche : on ne répète pas
    const ph = s.game?.phase, debut = !avant || avant.phase !== 'playing' || avant.gameId !== s.gameId;
    if (s.game?.practice) return;
    if (ph === 'reprise') return;                                  // la Battle reprend après une coupure : elle a sa propre phrase
    dire(debut ? 'intro' : ph, { quand, texte: s.gameId !== 'battle' });
  }
  // grand écran jamais touché : le navigateur interdit tout son, on le dit
  let rappel = null;
  function rappeler() {
    const muet = !!S?.spectator && !cadre && navigator.userActivation?.hasBeenActive === false && !MANETTE.ouvert();
    if (muet && !rappel) { rappel = document.createElement('div'); rappel.className = 'vx-rappel'; rappel.textContent = '🔊 Clique une fois sur cet écran pour avoir le son'; document.body.appendChild(rappel); } else if (!muet && rappel) { rappel.remove(); rappel = null; }
  }
  for (const e of ['pointerdown', 'pointerup', 'keyup']) document.addEventListener(e, () => setTimeout(rappeler, 50), { capture: true, passive: true });
  // quelqu'un entre dans le salon : la télé salue
  function joueurs(avant, s) { if (avant && s?.spectator && !cadre && s.phase === 'lobby' && avant.phase === 'lobby' && s.players.length > avant.players.length) dire('arrivee', { jeu: 'salon' }); }
  // relie des bruitages à des répliques : le bruitage est joué comme avant, la voix vient en plus
  function brancher(jeu, bruits, table) {
    for (const [nom, evt] of Object.entries(table)) {
      const f = bruits[nom]; if (!f) { console.warn('voix : bruitage inconnu', jeu, nom); continue; }
      bruits[nom] = (...x) => { const r = f(...x); const e = typeof evt === 'function' ? evt(...x) : evt; if (e && S?.gameId === jeu && !S.game?.practice) dire(e, { jeu }); return r; };
    }
  }

  // ═══ Réglages ═══
  // avec un grand écran, l'hôte règle la voix du grand écran ; sinon chacun règle son téléphone
  const peutRegler = () => !!S && !S.spectator && (!S.tv || S.hostId === S.you);
  const valeurs = () => (S?.tv && !cadre ? { ...DEFAUT, ...S.voix } : local);
  function changer(m) {
    if (S?.tv && !cadre) { S.voix = { ...valeurs(), ...m }; UI.emit('setVoix', S.voix); } else { local = { ...local, ...m }; try { localStorage.setItem(CLE, JSON.stringify(local)); } catch (e) { /* stockage bloqué */ } if (!local.on) arreter(); else preparer(S?.phase === 'playing' ? S.gameId : ''); if (!local.st) sousTitre(null); if (gain) gain.gain.value = local.vol * 1.15; }
    peindre();
  }
  const bouton = () => (peutRegler() ? `<button class="vx-btn" data-voix title="Voix et sous-titres" aria-label="Régler les voix">${valeurs().on ? '🗣️' : '🤐'}</button>` : '');
  let panneau = null;
  function peindre() {
    for (const b of document.querySelectorAll('.vx-btn')) b.textContent = valeurs().on ? '🗣️' : '🤐';
    if (!panneau) return; const v = valeurs(), inter = (k, oui, nom) => `<div class="vx-ligne"><span>${nom}</span><button class="switch ${oui ? 'on' : ''}" data-vx="${k}" aria-pressed="${oui}" aria-label="${nom}"><span></span></button></div>`;
    panneau.querySelector('.vx-corps').innerHTML = `<h2>Voix des personnages</h2><p class="muted">${S?.tv ? 'Ces réglages s\'appliquent au grand écran.' : 'Ces réglages ne changent que ton téléphone.'}</p>${inter('on', v.on, 'Voix')}
      <label class="vx-ligne ${v.on ? '' : 'off'}"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${v.vol}" data-vx-vol ${v.on ? '' : 'disabled'} aria-label="Volume des voix"></label>${inter('st', v.st, 'Sous-titres')}
      <p class="muted vx-note">Personnages inventés, voix de synthèse.</p><button class="full" data-vx-ok>C\'est bon</button>`;
  }
  function ouvrir() {
    panneau = document.createElement('div'); panneau.className = 'vx-panneau'; panneau.innerHTML = '<div class="card vx-corps" role="dialog" aria-label="Voix des personnages"></div>'; document.body.appendChild(panneau); peindre();
    panneau.addEventListener('click', (e) => { const k = e.target.closest('[data-vx]')?.dataset.vx; if (k) return changer({ [k]: !valeurs()[k] }); if (e.target === panneau || e.target.closest('[data-vx-ok]')) { panneau.remove(); panneau = null; } });
    panneau.addEventListener('change', (e) => { if (e.target.matches('[data-vx-vol]')) changer({ vol: Number(e.target.value) }); });
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-voix]') && !panneau) { e.stopPropagation(); ouvrir(); } }, true);

  return { etat: (s) => { const a = S; etat(s); joueurs(a, s); rappeler(); }, dire, brancher, bouton, arreter, reglages: () => (S && (S.spectator || peutRegler()) ? valeurs() : null), regler: changer, URGENT, NORMAL, AMBIANCE, _infos: () => ({ enCours, attente, sons, cat, ecart, reglage: reglage() }) };
})();
