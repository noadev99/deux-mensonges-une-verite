// 💎 Le Casse du musée : ce fichier relie le salon au jeu 3D (public/casse/), chargé seulement quand on joue.
// La télé montre tout le musée aux cambrioleurs. Leur téléphone se penche pour avancer ; celui du gardien est un poste de vidéosurveillance, avec ses propres images.
(() => {
  const { esc, P, av } = UI, { colorOf, startPad, stopPad } = MANETTE;
  const NOMS = ['pas', 'choc', 'chute', 'laser', 'pris', 'libre', 'perdu', 'repris', 'vole', 'commande', 'levier', 'serrure', 'ouverte', 'perce', 'sortie', 'sorti', 'verrou', 'ouvre', 'porte', 'lumiere', 'alarme', 'lasers', 'camera', 'brouille', 'flash', 'victoire', 'defaite', 'micro', 'sonnette', 'zap', 'touche', 'fond', 'ecouter', 'arreter'];
  let bruits = null, outilSons = null; const SONS = Object.fromEntries(NOMS.map((n) => [n, (...a) => bruits?.[n]?.(...a)]));
  VOIX.brancher('casse', SONS, { vole: 'vole', ouverte: 'ouverte', pris: 'pris', victoire: 'victoire', defaite: 'defaite' });
  const chargerSons = () => (outilSons ||= import('/casse/sons.js').then(({ creerSons }) => { bruits = creerSons(MANETTE); }).catch((e) => { outilSons = null; console.error(e); }));
  const jeuEtat = () => (UI.state?.gameId === 'casse' ? UI.state.game : null), robotLook = (r) => PERSO.norm({ col: r.graine, eyes: Math.floor(r.graine / 7), mouth: Math.floor(r.graine / 11), acc: 0 });
  function qui(id) {
    const p = P(id); if (p) return { nom: p.name, couleur: colorOf(id), tete: av(p, 'sm'), graine: Math.max(0, (jeuEtat()?.participants || []).indexOf(id)) * 7 + 3 };
    const r = jeuEtat()?.robots?.find((x) => x.id === id); if (!r) return { nom: '?', couleur: '#99a', tete: '', graine: 1 }; const l = robotLook(r); return { nom: r.nom, couleur: PERSO.color(l), robot: true, graine: r.graine, tete: `<span class="av sm" style="background:${PERSO.color(l)}">${PERSO.head(l)}</span>` };
  }
  const nom = (id) => esc(qui(id).nom);

  // ═══ La scène 3D : sur la télé, ou en haut du téléphone d'un cambrioleur s'il n'y en a pas ═══
  let jeu = null, enCharge = false, erreur3d = false, attente = [], moi = null, recu = 0;
  const ici = () => { const S = UI.state; return !!(S && !S.spectator && !S.tv && !erreur3d); }, enPartie = () => { const S = UI.state, g = S?.game; return !!(S && S.phase === 'playing' && S.gameId === 'casse' && g && g.phase !== 'end' && (S.spectator || (ici() && ['play', 'fin'].includes(g.phase) && g.role !== 'g'))); };
  async function ecran() {
    if (enCharge || erreur3d || (jeu && !jeu.mort)) return; enCharge = true; const tel = ici(), boite = document.createElement('div'); boite.className = `cs-ecran ${tel ? 'ici' : ''}`; boite.innerHTML = '<canvas></canvas><div class="cs-hud"></div><div class="cs-charge"><b>Le Casse du musée</b><span>On coupe le courant…</span></div>'; document.body.append(boite);
    try {
      const [{ creerCasse3D }] = await Promise.all([import('/casse/ecran.js'), chargerSons()]), q = new URLSearchParams(location.search).get('qualite');
      jeu = await creerCasse3D({ scene: boite, sons: SONS, actif: enPartie, tel, quality: q == null ? undefined : Number(q), joueur: qui, esc, etat: jeuEtat }); window.__casse = jeu;
      if (enPartie()) { jeu.maj(UI.state.game, recu); for (const m of attente) jeu.recevoir(m); } else jeu.detruire(); attente = [];
      requestAnimationFrame(() => boite.querySelector('.cs-charge')?.classList.add('fini')); setTimeout(() => boite.querySelector('.cs-charge')?.remove(), 1200);
    } catch (e) { console.error(e); boite.remove(); jeu = null; erreur3d = true; UI.toast('La 3D ne démarre pas sur cet appareil : branche un autre écran 📺'); }
    enCharge = false; vue();
  }
  UI.on('casse', (m) => { if (jeu && !jeu.mort) jeu.recevoir(m); else if (enCharge) { m.recu = performance.now() / 1000; attente.push(m); if (attente.length > 80) attente.shift(); } });
  function vue() { const v = ici() && enPartie(); document.body.classList.toggle('csici', v); if (enPartie()) { if (jeu && !jeu.mort) jeu.maj(UI.state.game, recu); else ecran(); } }
  const vus = {}, mettre = (el, k, v) => { if (el && vus[k] !== v) { vus[k] = v; el.textContent = v; } }, neuf = (el) => { if (vus.el !== el) { for (const k in vus) delete vus[k]; vus.el = el; } }, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mn = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ═══ Téléphone d'un cambrioleur ═══
  let incl = null, outils = null, doigt = false, disque = null, ecole = null, fleche = null, prochain = 0;
  const chargerManette = () => (outils ||= import('/casse/manette/inclinaison.js').then(({ creerInclinaison }) => { incl = creerInclinaison({ surChange: () => MANETTE.envoyerPad(), surAngle: (a) => { const p = MANETTE.etatPad(); if (!p) return; p.h = a == null ? null : Math.round((a + 10) * 100) / 100; MANETTE.envoyerPad(); }, ou: () => moi?.cap || 0, bloque: () => MANETTE.etatPad()?.stickId != null }); return incl; }).catch((e) => { outils = null; console.error(e); UI.toast('Connexion lente : recharge la page'); }));
  const penche = () => !!(incl?.actif && !doigt), lire = (p) => (p.stickId != null || !penche() ? p : { x: incl.x, y: incl.y });
  const ACTES = ['Rien ici', 'Tenir', 'Percer', 'Libérer', 'Forcer'];
  const PHRASES = { dehors: 'Tu es dehors : regarde la télé', cage: 'En cage : garde « Forcer » appuyé', fuir: 'Tu as le diamant ! Suis la flèche', vu: 'Une caméra te voit : sauve-toi', liberer: 'Garde « Libérer » appuyé', aider: 'Quelqu\'un est en cage : suis la flèche', ramasser: 'Le diamant est par terre : suis la flèche', couvrir: 'Fais du bruit ailleurs, ou sors', percer: 'Garde « Percer » appuyé', vitrine: 'Va à la vitrine du diamant', maintenir: 'Garde « Tenir » appuyé', attendre: 'Ne lâche pas ! Il faut aussi l\'autre commande', tenir: 'Ne lâche rien !', commandes: 'Suis la flèche jusqu\'à une commande' };
  // l'entraînement : une seule chose à la fois
  function lecon(m) {
    ecole ||= { x: m.x, z: m.z, n: 0, i: 0, b: 0 }; const e = ecole, d = Math.hypot(m.x - e.x, m.z - e.z), p = MANETTE.etatPad(); e.x = m.x; e.z = m.z; if (d < 1) e.n += d; if (p?.b) e.b += d;
    if (e.i === 0 && e.n > 3) e.i = 1; if (e.i === 1 && e.b > 1) e.i = 2; if (e.i === 2 && m.acte && p?.a && m.prise > 0.3) e.i = 3;
    return [penche() ? '1 · Penche ton téléphone pour avancer' : '1 · Pose ton pouce ici et glisse pour avancer', '2 · Garde « S\'accroupir » appuyé et avance', m.acte ? `3 · Garde « ${ACTES[m.acte]} » appuyé` : '3 · Suis la flèche jusqu\'à une commande', 'Tu sais tout ! Touche « Je suis prêt »'][e.i];
  }
  function but(m) { const C = window.CASSE_PLAN; if (!C) return null; if (m.g === 'aider') { const l = m.amis.filter((a) => a[2]); return l.sort((a, b) => Math.hypot(a[0] - m.x, a[1] - m.z) - Math.hypot(b[0] - m.x, b[1] - m.z))[0]; } if (m.g === 'ramasser') return [m.d[1], m.d[2]]; if (m.s >= 0) return [C.SORTIES[m.s].x, C.SORTIES[m.s].z]; if (m.g === 'vitrine') return [0, -6.4]; if (m.o < 2 && !m.acte) return (m.c.filter((c) => !c[2]).length ? m.c.filter((c) => !c[2]) : m.c).slice().sort((a, b) => Math.hypot(a[0] - m.x, a[1] - m.z) - Math.hypot(b[0] - m.x, b[1] - m.z))[0]; return null; }
  function viser(m) { const n = performance.now(); if (n < prochain) return; prochain = n + 400; const C = window.CASSE_PLAN, b = m.e & 9 ? null : but(m); if (!b) { fleche = null; return; } const l = C.chemin(m.x, m.z, b[0], b[1], C.grille(m.p.map((k) => C.CLOTURES[k]))) || [{ x: b[0], z: b[1] }], q = l[Math.min(l.length - 1, 4)] || { x: b[0], z: b[1] }; fleche = Math.hypot(b[0] - m.x, b[1] - m.z) < 0.9 ? null : Math.atan2(q.z - m.z, q.x - m.x); }
  // le disque : une bille qui penche, un cercle qui gonfle avec le bruit, une flèche vers le but
  function creerDisque(T) {
    const c = T.getContext('2d'); let fini = false, b = 0, bx = 0, by = 0, fa = 0; const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    (function dessine() {
      if (fini) return; requestAnimationFrame(dessine); if (!T.isConnected || !moi || moi.r !== 'c') return; const d = Math.min(3, devicePixelRatio || 1), L = T.clientWidth, H = T.clientHeight; if (T.width !== Math.round(L * d) || T.height !== Math.round(H * d)) { T.width = Math.round(L * d); T.height = Math.round(H * d); } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, L, H);
      const x = L / 2, y = H / 2, R = Math.min(L * 0.36, H * 0.4), m = moi, v = m.v, col = v > 2.5 ? '#ff5a4a' : v > 1.25 ? '#f0c566' : '#6fc3ff', bruit = borne(m.b / 13); b += (bruit - b) * 0.15; c.lineWidth = 2; c.strokeStyle = '#2c3d6b'; for (const k of [0.36, 0.7, 1]) { c.beginPath(); c.arc(x, y, R * k, 0, 7); c.stroke(); } c.globalAlpha = 0.28; c.fillStyle = col; c.beginPath(); c.arc(x, y, R * (0.1 + 0.9 * b), 0, 7); c.fill(); c.globalAlpha = 1; if (m.vu > 0.04) { c.strokeStyle = '#ff4a3d'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, R + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * borne(m.vu)); c.stroke(); }
      if (fleche != null) { fa += tour(fleche - fa) * 0.18; c.save(); c.translate(x, y); c.rotate(fa); c.fillStyle = '#f0c566'; c.beginPath(); c.moveTo(R + 26, 0); c.lineTo(R + 4, -15); c.lineTo(R + 10, 0); c.lineTo(R + 4, 15); c.closePath(); c.fill(); c.restore(); }
      const p = MANETTE.etatPad(), o = p ? lire(p) : { x: 0, y: 0 }; bx += (o.x - bx) * 0.35; by += (o.y - by) * 0.35; const sous = p?.stickId != null; if (!sous) { c.fillStyle = col; c.beginPath(); c.arc(x + bx * R * 0.8, y + by * R * 0.8, R * 0.2, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x + bx * R * 0.8 - R * 0.06, y + by * R * 0.8 - R * 0.07, R * 0.05, 0, 7); c.fill(); }
      if (m.prise > 0.01) { c.strokeStyle = '#5cf0a6'; c.lineWidth = 9; c.beginPath(); c.arc(x, y, R * 0.7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * borne(m.prise)); c.stroke(); }
    }()); return { arreter() { fini = true; } };
  }
  function peindreVoleur(m) {
    const el = document.querySelector('.cs-pad'); if (!el) return; neuf(el); const g = jeuEtat(), q = (s) => el.querySelector(s), att = penche() && !incl.pret(); viser(m); mettre(q('.cs-lieu'), 'lieu', window.CASSE_PLAN?.piece(m.x, m.z).nom || ''); mettre(q('.cs-info'), 'info', g?.practice ? 'Entraînement' : mn(m.rs));
    mettre(q('.cs-dit'), 'dit', att ? 'Tiens ton téléphone comme tu veux, sans bouger…' : g?.practice && !(m.e & 1) ? lecon(m) : m.e & 4 ? 'Tu es par terre !' : m.e & 16 ? 'Un laser ! Tu es sonné' : m.g === 'cage' && m.amis.some((a) => !a[2]) ? 'En cage : garde « Forcer », ou attends les autres' : PHRASES[m.g] || ''); const a = q('.cs-agir'); mettre(a?.querySelector('b'), 'acte', ACTES[m.acte] || ACTES[0]); a?.classList.toggle('prete', m.acte > 0); el.classList.toggle('vu', m.vu > 0.1); el.classList.toggle('dehors', !!(m.e & 8)); const r = q('.cs-recentrer'); if (r && r.hidden === penche()) r.hidden = !penche();
  }
  function brancherVoleur(root) {
    const el = root.querySelector('.cs-pad'); if (!el) return; startPad(root, { vite: true, lire }); disque?.arreter(); disque = creerDisque(el.querySelector('canvas')); el.querySelector('.cs-recentrer').onclick = () => { incl?.recentrer(); navigator.vibrate?.(20); };
    chargerManette().then((I) => { if (!I || !el.isConnected) return; const p = el.querySelector('.cs-permis'), dem = !doigt && I.capteurs.aDemander(); p.hidden = !dem; if (!dem && !doigt) { I.recentrer(); I.capteurs.demarrer(); } p.querySelector('[data-oui]').onclick = async () => { MANETTE.audio(); I.recentrer(); if ((await I.capteurs.demander()) !== 'ok') { doigt = true; UI.toast('Pas de capteur : glisse ton pouce sur le disque'); } p.hidden = true; }; p.querySelector('[data-non]').onclick = () => { doigt = true; p.hidden = true; }; });
  }

  // ═══ Téléphone du gardien ═══
  let cctv = null, carte = null, chargeC = false, erreurC = false, arme = null, vise = { x: 0, y: 0, z: 1 }, envoiT = 0, envoiN = 0, parle = { t: 0, m: '' }, camAv = -1;
  const POUV = { verrou: ['Porte', 'Touche une porte à verrouiller'], lumiere: ['Lumière', 'Touche une salle à éclairer'], alarme: ['Sirène', 'Touche une salle : la sirène ralentit tout le monde'], lasers: ['Lasers', 'Touche une salle : ses lasers accélèrent'] };
  const garde = () => { const S = UI.state, g = S?.game; return !!(S && !S.spectator && S.phase === 'playing' && S.gameId === 'casse' && g?.phase === 'play' && g.role === 'g'); };
  function tourner(force) { const n = performance.now(); clearTimeout(envoiT); if (!force && n - envoiN < 55) { envoiT = setTimeout(tourner, 56 - (n - envoiN)); return; } envoiN = n; const a = (v) => Math.round(v * 1000) / 1000; UI.emit('ctl', { x: a(vise.x), y: a(vise.y), z: a(vise.z) }); }
  function armer(k) { arme = arme === k ? null : k; carte?.armer(arme); document.querySelectorAll('.cs-garde [data-p]').forEach((b) => b.classList.toggle('arme', b.dataset.p === arme)); if (moi?.r === 'g') peindreGarde(moi); }
  function phraseGarde(m, g) {
    if (arme) return POUV[arme][1]; if (m.etat === 2) return `Les systèmes démarrent : ${Math.max(1, Math.ceil(8 - m.t))} s`; if (m.etat === 1) return 'Caméra en panne : choisis-en une autre sur le plan'; if (m.vus.some((v) => !(v[4] & 1))) return 'Quelqu\'un ! Garde-le dans le cercle'; if (performance.now() - parle.t < 3600) return parle.m;
    if (m.vol) return `Diamant volé ! Garde ${window.CASSE_PLAN.SORTIES[m.s]?.nom || 'la sortie'}`; if (g?.practice) return 'Glisse sur l\'image pour tourner la caméra'; return m.bat[m.cam] < 0.25 ? 'La caméra chauffe : change-en vite' : 'Touche un numéro du plan pour changer de caméra';
  }
  function peindreGarde(m) {
    const el = document.querySelector('.cs-garde'); if (!el) return; neuf(el); const q = (s) => el.querySelector(s), g = jeuEtat(); if (m.cam !== camAv) { camAv = m.cam; if (vise.x || vise.y || vise.z !== 1) vise = { x: 0, y: 0, z: 1 }; SONS.zap(); }
    mettre(q('.cs-cam'), 'cam', `${m.cam + 1} · ${window.CASSE_PLAN?.CAMERAS[m.cam].nom || ''}`); mettre(q('.cs-tps'), 'tps', g?.practice ? 'Essai' : mn(m.rs)); mettre(q('.cs-dit'), 'dit', phraseGarde(m, g)); mettre(q('.cs-zoom'), 'zoom', `Zoom ×${Math.round(vise.z)}`); mettre(q('.cs-reste'), 'reste', m.pris.length ? `${m.pris.length} en cage` : '');
    el.dataset.etat = m.etat; mettre(q('.cs-msg'), 'msg', ['', 'Plus d\'image', 'Démarrage', ''][m.etat]); const j = Math.max(0, ...m.vus.map((v) => v[6])); q('.cs-cercle').style.setProperty('--j', borne(j).toFixed(2)); q('.cs-cercle').classList.toggle('vise', j > 0.03); q('.cs-bat i').style.transform = `scaleX(${m.bat[m.cam]})`; q('.cs-bat').classList.toggle('bas', m.bat[m.cam] < 0.3);
    for (const k in POUV) { const b = q(`[data-p="${k}"]`), c = m.cd[k] || 0; b.style.setProperty('--c', c); b.classList.toggle('att', c > 0); }
    for (const e of m.ev || []) { if (e.e === 'bruit') { carte?.echo(e); SONS.micro(e); if (e.k === 'choc' || e.k === 'chute' || e.k === 'perce') parle = { t: performance.now(), m: `Gros bruit : ${window.CASSE_PLAN.PIECE[e.p]?.nom.toLowerCase()}` }; } else if (e.e === 'alerte') { SONS.sonnette(e.x); parle = { t: performance.now(), m: e.k === 'vol' ? 'Le diamant est volé !' : `Laser touché : ${window.CASSE_PLAN.PIECE[e.p]?.nom.toLowerCase()}` }; } else if (e.e === 'info') { const t = { serrure: 'Une serrure vient de lâcher', ouverte: 'Les serrures sont ouvertes : surveille le diamant', chauffe: 'Caméra en panne : choisis-en une autre' }[e.k]; if (t) { SONS.sonnette(0); parle = { t: performance.now(), m: t }; } } }
    carte?.maj(m); if (cctv && !cctv.mort) cctv.maj(m);
  }
  async function image() {
    const T = document.querySelector('.cs-garde .cs-ecr canvas'); if (!T || chargeC || erreurC || (cctv && !cctv.mort && cctv.toile === T)) return; cctv?.detruire(); chargeC = true;
    try { const [{ creerCCTV }] = await Promise.all([import('/casse/manette/cctv.js'), chargerSons()]); const q = new URLSearchParams(location.search).get('qualite'); cctv = await creerCCTV({ canvas: T, niveau: jeuEtat()?.niveau, quality: q == null ? undefined : Number(q), actif: () => garde() && T.isConnected }); cctv.toile = T; window.__cctv = cctv; if (moi?.r === 'g') cctv.maj(moi); T.parentNode.classList.add('pret'); } catch (e) { console.error(e); erreurC = true; UI.toast('Pas d\'image 3D sur ce téléphone : surveille le plan'); } chargeC = false; if (garde() && !document.contains(T)) image();
  }
  function brancherGarde(root) {
    const el = root.querySelector('.cs-garde'); if (!el) return; arme = null; vise = { x: 0, y: 0, z: 1 }; camAv = -1; chargerSons(); const E = el.querySelector('.cs-ecr'), doigts = new Map(); let ecart = 0;
    import('/casse/manette/carte.js').then(({ creerCarte }) => { if (!el.isConnected) return; carte?.arreter(); carte = creerCarte(el.querySelector('.cs-carte'), { toucher: (k, x) => { navigator.vibrate?.(15); SONS.touche(); if (k === 'camera') UI.send('camera', x); else { UI.send('pouvoir', { k, sur: x }); armer(k); } } }); if (moi?.r === 'g') carte.maj(moi); }).catch((e) => { console.error(e); UI.toast('Connexion lente : recharge la page'); }); image();
    // glisser tourne la caméra, pincer zoome
    E.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); E.setPointerCapture?.(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); ecart = 0; });
    E.addEventListener('pointermove', (e) => { const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; d[0] = e.clientX; d[1] = e.clientY; if (doigts.size > 1) { const [a, b] = [...doigts.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) vise.z = borne(vise.z * (l / ecart), 1, 3); ecart = l; } else { const L = E.clientWidth, amp = window.CASSE_PLAN?.CAMERAS[moi?.cam || 0].amp || 0.75; vise.x = borne(vise.x - (dx / L) * (1.4 / amp / vise.z), -1, 1); vise.y = borne(vise.y - (dy / L) * (3.2 / vise.z), -1, 1); } tourner(); });
    for (const n of ['pointerup', 'pointercancel']) E.addEventListener(n, (e) => { doigts.delete(e.pointerId); ecart = 0; tourner(true); }); el.querySelector('.cs-zoom').onclick = () => { vise.z = vise.z > 2.4 ? 1 : Math.round(vise.z) + 1; tourner(true); if (moi?.r === 'g') peindreGarde(moi); }; el.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { SONS.touche(); if (moi?.cd?.[b.dataset.p] > 0 && arme !== b.dataset.p) { UI.toast('Encore en recharge'); return; } armer(b.dataset.p); }; });
  }
  UI.on('casse-moi', (m) => { if (moi?.r !== m.r) { for (const k in vus) delete vus[k]; } moi = m; if (m.r === 'g') peindreGarde(m); else peindreVoleur(m); });

  // ═══ Écrans ═══
  const sombre = (t, corps) => `<div class="cs-tel"><div class="cs-t">${t}</div>${corps}</div>`, suite = (S, g, t) => (UI.isHost() ? `<p><a class="cs-lien" data-host-action="next">${t}</a></p>` : '');
  const REGLES = `<div class="rg-rules">
      <div><span class="rg-ico">📱</span><b>Penche</b><small>ton téléphone pour avancer</small></div>
      <div><span class="rg-ico">🔴</span><b>Évite les lasers</b><small>passe dessous, à côté, au bon moment</small></div>
      <div><span class="rg-ico">🤫</span><b>Pas de bruit</b><small>plus tu vas vite, plus on t'entend</small></div>
      <div><span class="rg-ico">📹</span><b>Un gardien</b><small>surveille les caméras sur son téléphone</small></div></div>`;
  const ROLE = { c: ['Tu es cambrioleur', 'Ouvrez deux serrures, à deux et en même temps. Percez la vitrine, puis sortez avec le diamant.'], g: ['Tu es le gardien', 'Tourne le dos à la télé. Garde chaque silhouette dans le cercle de la caméra pour l\'arrêter.'] };
  const essai = (g) => (g.practice ? `<button class="cs-poste" data-poste="${g.role === 'g' ? 0 : 1}">${g.role === 'g' ? 'Revenir au cambrioleur' : 'Essayer le gardien'}</button>` : '');
  const screens = {
    intro: (S, g) => `<div class="phase"><div class="step">${g.totalRounds} casse${g.totalRounds > 1 ? 's' : ''} · 4 à 5 minutes chacun</div><div class="t">Le Casse du musée 💎</div></div>
        <div class="card center keep"><p style="margin-top:0">${S.tv ? '<b>📱 Ton téléphone devient ta manette.</b><br>Le musée est sur la télé.' : '<b>📺 Ce jeu se joue avec une télé ou un ordinateur.</b><br>Sans grand écran, le musée s\'affiche en petit sur chaque téléphone.'} On commence par un <b>entraînement</b>.</p>${REGLES}</div>${UI.hostButton('Entrer dans le musée')}`,
    roles: (S, g) => (g.me !== 'alive' ? sombre(`Casse ${g.round}`, '<p>Tu joueras au prochain casse.</p>') : sombre(ROLE[g.role][0], `<p>${ROLE[g.role][1]}</p><p>${g.role === 'g' ? (g.totalRounds > 1 ? 'Le gardien change à chaque casse.' : 'Change de caméra en touchant le plan.') : `Le gardien : <b>${g.gardienRobot ? esc(g.gardienRobot) : nom(g.gardien)}</b>`}</p>${suite(S, g, 'Commencer tout de suite')}`)),
    play(S, g) {
      if (g.me !== 'alive') return sombre('Le casse a commencé', '<p>Tu joueras au prochain.</p>'); const hote = UI.isHost() && g.practice ? '<a class="link" data-host-action="next">Passer l\'entraînement</a>' : '';
      if (g.role === 'g') return `<div class="cs-garde"><div class="cs-gh"><b class="cs-cam">…</b><span class="cs-reste"></span><span class="cs-tps"></span>${MANETTE.readyBtn(S, g)}</div>
          <div class="cs-ecr"><canvas></canvas><div class="cs-grain"></div><div class="cs-cercle"></div><div class="cs-msg"></div><div class="cs-bat"><i></i></div><button class="cs-zoom">Zoom ×1</button></div>
          <div class="cs-dit">…</div><div class="cs-plan"><canvas class="cs-carte"></canvas></div>
          <div class="cs-pouv">${Object.entries(POUV).map(([k, [t]]) => `<button data-p="${k}"><b>${t}</b></button>`).join('')}</div>${g.practice ? `<div class="cs-bas">${essai(g)}${hote}</div>` : ''}</div>`;
      return `<div class="pad cs-pad"><div class="pad-top cs-haut"><b>${esc(P(S.you)?.name || '')}</b><span class="cs-textes"><span class="cs-lieu">…</span><span class="cs-info"></span></span>${MANETTE.readyBtn(S, g)}</div>
          <div class="cs-dit">…</div>
          <div class="pad-left cs-zone"><canvas></canvas><div class="pad-base"><div class="pad-knob"></div></div><button class="cs-recentrer" hidden>Recentrer</button></div>
          <div class="cs-permis" hidden><b>Penche ton téléphone<br>pour avancer</b><button data-oui>Activer</button><button data-non class="cs-lien">Jouer avec le pouce</button></div>
          <div class="cs-btns"><button data-btn="b"><b>S'accroupir</b></button><button data-btn="c"><b>Lentement</b></button><button data-btn="a" class="cs-agir"><b>Rien ici</b></button></div>${g.practice ? `<div class="cs-bas">${essai(g)}${hote}</div>` : ''}</div>`;
    },
    fin: (S, g) => { const v = g.result.gagnant === 'voleurs'; return sombre(v ? 'Casse réussi !' : 'Musée sauvé', `<p>${g.me !== 'alive' ? '' : (g.role === 'c') === v ? 'Bien joué !' : 'Pas cette fois.'}</p>`); },
    bilan: (S, g) => { const r = g.result, j = r.joueurs?.[S.you], v = r.gagnant === 'voleurs'; return sombre(v ? 'Les cambrioleurs gagnent' : 'Le gardien gagne', `${j ? `<p>Tu as touché <b>${j.lasers}</b> laser${j.lasers > 1 ? 's' : ''}, libéré <b>${j.liberes}</b> personne${j.liberes > 1 ? 's' : ''}.</p>` : r.gardien === S.you ? `<p>Tu as fait <b>${r.arrets}</b> arrestation${r.arrets > 1 ? 's' : ''}.</p>` : ''}<p>🤫 Les scores sont dévoilés à la fin de la partie.</p>${suite(S, g, g.round < g.totalRounds ? 'Casse suivant' : 'Voir le classement')}`); },
    end: (S, g) => UI.endScreen(g),
  };
  let etatVu = null; const ranger = () => { stopPad(); incl?.arreter(); disque?.arreter(); disque = null; carte?.arreter(); carte = null; };
  UI.registerGame('casse', {
    rules: () => `<ol class="rules">
        <li>Une équipe de cambrioleurs entre dans le musée. <b>L'un de vous est le gardien</b> : il tourne le dos à la télé et surveille les caméras sur son téléphone. Le rôle change à chaque casse.</li>
        <li><b>Penche ton téléphone</b> pour avancer. Doucement, tu ne fais aucun bruit. Vite, tout le musée t'entend. Tu peux aussi jouer avec le pouce.</li>
        <li><b>Évite les lasers</b> : passe dessous en te baissant, contourne-les ou attends le bon moment.</li>
        <li>Deux personnes tiennent <b>deux commandes en même temps</b>, deux fois de suite. Ensuite, on perce la vitrine.</li>
        <li>Diamant volé : les portes se ferment et le temps file. <b>Une seule sortie est ouverte</b>, et elle change.</li>
        <li>Quelqu'un est en cage ? Approche-toi et garde <b>Libérer</b> appuyé.</li></ol>
      <div class="muted" style="font-size:.92rem">Cambrioleurs : casse réussi, 3 points, et 2 de plus pour qui sort le diamant · sortir du musée, 1 point · personne libérée, 1 point (3 au plus) · diamant volé mais pas sorti, 1 point.<br>Gardien : musée sauvé, 6 points · arrestation, 1 point (4 au plus).</div>`,
    key: (S, g) => [g.phase, g.round, g.practice, S.spectator ? '' : [g.me, g.role, MANETTE.isReady(g, S.you)].join()].join('|'),
    screen: (S, g) => (screens[g.phase] || screens.intro)(S, g), tv: (S, g) => (g.phase === 'end' ? null : '<div class="cs-tv"></div>'),
    onState: (S, g) => {
      if (!g.practice) ecole = null; if (g !== etatVu) { etatVu = g; recu = performance.now(); } if (S.spectator || g.phase !== 'play') { if (!S.spectator) ranger(); } else if (g.me === 'alive') { if (g.role === 'g') { if (MANETTE.etatPad()) { stopPad(); incl?.arreter(); } } else { carte?.arreter(); carte = null; } }
      if (!S.spectator && g.phase !== 'end') chargerManette(); document.body.classList.toggle('cssombre', !S.spectator && !['intro', 'end'].includes(g.phase)); document.body.classList.toggle('csgarde', garde()); vue();
    },
    live: { ready: (S, g) => MANETTE.readyChips(g) },
    bind: (S, g, root) => { if (S.spectator || g.phase !== 'play' || g.me !== 'alive') return; if (g.role === 'g') brancherGarde(root); else brancherVoleur(root); root.querySelector('[data-poste]')?.addEventListener('click', (e) => { moi = null; UI.send('poste', Number(e.currentTarget.dataset.poste)); }); },
  });
  UI.on('state', (S) => { if (!S || S.phase !== 'playing' || S.gameId !== 'casse') { document.body.classList.remove('cssombre', 'csgarde'); if (moi || disque || carte) ranger(); moi = null; vue(); } });
})();
