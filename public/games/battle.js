// 🏆 La Battle des équipes : les téléphones (une équipe, la personne qui anime, le public) et le branchement de la télé (public/battle/ecran.js).
// Règle d'or des téléphones : une seule consigne à la fois, de gros boutons, rien à apprendre. Tout le spectacle est sur la télé.
(() => {
  const { esc } = UI, envoyer = (type, payload) => UI.emit('action', { type, payload }), fr = (v) => Number(v).toLocaleString('fr-FR'), rang = (n) => (n === 1 ? '1<sup>re</sup>' : `${n}<sup>e</sup>`);
  // typographie : jamais un « ? » seul à la ligne, ni « a-t-il » coupé en deux
  const typo = (t) => esc(t).replace(/ ([?!:;»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/[^\s\u00a0<>&;«]+-[^\s\u00a0<>&;]+/g, (m) => (m.length < 17 ? `<span class="btl-lie">${m}</span>` : m));
  const signe = (v) => (v > 0 ? `+${fr(v)}` : fr(v).replace('-', '−'));

  // ═══ Le signe de chaque équipe, dessiné (le même sur la télé et sur les téléphones) ═══
  const SIGNES = { rouge: 'M50 11 93 85H7Z', bleu: 'M50 9a41 41 0 1 0 .01 0Z', vert: 'M14 14H86V86H14Z', jaune: 'M50 6 62.9 36.3 95.7 39.2 70.9 60.8 78.2 92.9 50 75.8 21.8 92.9 29.1 60.8 4.3 39.2 37.1 36.3Z', violet: 'M50 4 92 50 50 96 8 50Z' };
  const dessin = (id, c = '') => `<svg class="btl-signe ${c}" viewBox="0 0 100 100" aria-hidden="true"><path d="${SIGNES[id]}"/></svg>`;
  const ENCRES = { jaune: '#241a00', vert: '#00231a' }, teinte = (e) => `--eq:${e.couleur};--eqt:${ENCRES[e.id] || '#fff'}`;
  const COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5"/></svg>', CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5"/></svg>';

  // ═══ La feuille de style de l'émission (à part : elle ne sert qu'ici) ═══
  let habille = false;
  function habiller() {
    if (document.getElementById('btl-style')) return; const l = document.createElement('link'); l.id = 'btl-style'; l.rel = 'stylesheet'; l.href = `/v/${window.BUILD || 'x'}/battle/style.css`;
    l.onload = l.onerror = () => { habille = true; document.body.classList.add('btl-habille'); }; document.head.append(l); setTimeout(() => l.onload(), 4000);
  }
  if (/[?&]battle\b/.test(location.search)) habiller();

  // ═══ Le temps ═══ le serveur envoie le temps restant ; chaque écran le fait descendre avec sa propre horloge
  let vu = null, fin = 0, duree = 0, arrete = false, depuis = 0, reveil = 0; const reste = () => (fin ? Math.max(0, arrete ? fin : fin - performance.now()) : 0);
  function caler(S, g) {
    if (vu === S) return; vu = S; depuis = performance.now() - g.age; clearTimeout(reveil); const d = instant(g) * 1000 - g.age; if (d > 0 && !S.spectator) reveil = setTimeout(() => UI.refresh(), d + 20);
    duree = g.duree; arrete = g.pause; fin = g.reste == null ? 0 : g.pause ? g.reste : performance.now() + g.reste;
  }
  const barre = () => (fin && duree ? `<i style="animation-duration:${duree}ms;animation-delay:-${Math.max(0, duree - reste())}ms${arrete ? ';animation-play-state:paused' : ''}"></i>` : '');
  setInterval(() => { const el = document.querySelector('.btl-sec'); if (!el) return; const s = Math.ceil(reste() / 1000); if (el.dataset.s !== String(s)) { el.dataset.s = s; el.textContent = fin ? s : ''; el.classList.toggle('vite', fin > 0 && s <= 5); } }, 120);

  // ═══ Le suspense ═══ l'instant, en secondes, où la télé montre le résultat de chaque équipe : le téléphone attend ce moment-là pour parler
  const QUAND = { nombre: (articles = 0) => 0.5 + articles * 0.38, ligne: (n, k, ok, debut) => debut + (n - 1 - k) * 0.5 + (ok ? 0.35 : 0), carte: (rang, pas) => (rang * pas + 250) / 1000, moyenne: 2.3, rang: (n, k, un) => 0.45 + (n - 1 - k) * 0.55 + (un ? 0.5 : 0), podiums: 4 };
  function instant(g) {
    const e = g.ep || {}, ou = (l) => l.findIndex((x) => x.id === g.moi); if (!g.moi) return 0;
    if (g.phase === 'resultat') { const k = ou(g.gains); return k < 0 ? 0 : QUAND.rang(g.gains.length, k, g.gains[k].rang === 1) + 0.4; } if (g.phase === 'classement') return g.avant && !g.voir ? QUAND.podiums : 0; if (g.phase !== 'epreuve') return 0;
    if (e.etape === 'd-devoile' || (e.etape === 'devoile' && e.type === 'nombre')) { const k = ou(e.res), d = QUAND.nombre(e.articles); return k < 0 ? d + 1.2 : QUAND.ligne(e.res.length, k, e.res[k].ok, d + 1.5) + 0.1; }
    if (e.etape === 'devoile' && e.type === 'populaire' && !e.oral) return QUAND.carte(e.nb - 1 - (e.moi?.v ?? 0), e.pas) + 0.3; return e.etape === 'bilan' && e.genre === 'imite' ? QUAND.moyenne : 0;
  }
  const tait = (g) => instant(g) * 1000 - (performance.now() - depuis) > 0;

  // ═══ Ce que retient le téléphone ═══
  let envoye = { cle: '', v: null }, saisie = { cle: '', v: '' }, feuille = null, onglet = 'manches', arme = null, renomme = false;
  const trouve = (e) => `${e.trouves} trouvé${e.genre === 'fredonne' ? 'e' : ''}${e.trouves > 1 ? 's' : ''}`, aucun = (e) => (e.genre === 'fredonne' ? 'Aucune trouvée' : 'Aucun trouvé'), points = (v) => (v ? fr(v) : '<bdi class="btl-zero">0</bdi>');      // un zéro tout seul, dans la police des titres, ressemble à un interrupteur
  const cle = (g) => `${g.n}|${g.ep?.i ?? ''}|${g.ep?.etape?.startsWith('d-') ? 'd' : ''}`, moi = (g) => g.equipes.find((e) => e.id === g.moi), eq = (g, id) => g.equipes.find((e) => e.id === id), nomDe = (g, id) => esc(eq(g, id)?.nom || '');
  // « Les Rouges gagnent », mais « La Table du fond gagne »
  const accord = (nom, un, ils) => (/^(les|nos|mes|des|ces|deux|trois|quatre|cinq|six)\s/i.test(nom || '') ? ils : un), dit = (g, id, un, ils) => `${nomDe(g, id)} ${accord(eq(g, id)?.nom, un, ils)}`;
  const repondu = (g) => g.ep?.moi?.v ?? (envoye.cle === cle(g) && !/verrou|devoile/.test(g.ep.etape) ? envoye.v : null);      // envoyé, puis confirmé par le serveur
  const chef = (S, g) => g.qui === 'animateur' || (!g.anime && S.hostId === S.you);

  // ═══ Morceaux d'écran ═══
  const B = (type, v, html, c = '', attr = '') => `<button class="btl-b ${c}" data-bt="${type}"${v === undefined ? '' : ` data-v='${esc(JSON.stringify(v))}'`} ${attr}>${html}</button>`;
  const grand = (kicker, titre, texte = '', plus = '') => `<div class="btl-centre">${kicker ? `<p class="btl-kick">${kicker}</p>` : ''}<h1>${titre}</h1>${texte ? `<p class="btl-texte">${texte}</p>` : ''}${plus}</div>`;
  const tele = '<p class="btl-tele-la">Regardez la télé</p>', LETTRES = 'ABCDEF';
  const choix = (g, l, o = {}) => { const r = repondu(g), fini = g.ep.bonne !== undefined; return `<div class="btl-choix n${l.length} ${r != null ? 'pris' : ''}">${l.map((t, i) => { const v = o.v ? o.v[i] : i; return B('rep', v, `<b>${LETTRES[i]}</b><span>${typo(t)}</span>`, `btl-rep ${r === v ? 'moi' : ''} ${fini && g.ep.bonne === v ? 'bon' : ''}`, r != null || o.bloque ? 'disabled' : ''); }).join('')}</div>`; };
  const question = (g, c = '') => `<div class="btl-q ${c}"><h2>${typo(g.ep.question || '')}</h2></div>`;
  const verdict = (ok, titre, texte, pts) => `<div class="btl-verdict ${ok === null ? 'vide' : ok ? 'ok' : 'ko'}"><div class="btl-rond">${ok === null ? '…' : ok ? COCHE : CROIX}</div><h1>${titre}</h1>${pts ? `<p class="btl-gain">${signe(pts)}</p>` : ''}${texte ? `<p class="btl-texte">${texte}</p>` : ''}</div>`;
  const enregistre = (quoi) => `<div class="btl-centre"><div class="btl-rond petit">${COCHE}</div><h1>C'est envoyé !</h1>${quoi ? `<p class="btl-ta">${quoi}</p>` : ''}${tele}</div>`;
  const ecrire = (g, v) => (g.ep.an ? String(v) : fr(v)) + (g.ep.unite && !g.ep.an ? ` ${esc(g.ep.unite)}` : '');

  // le pavé de chiffres : aucun clavier du téléphone, rien ne saute à l'écran
  function pave(g) {
    if (saisie.cle !== cle(g)) saisie = { cle: cle(g), v: '' }; const an = g.ep.an, T = ['1', '2', '3', '4', '5', '6', '7', '8', '9', an ? '' : '000', '0', 'eff'];
    return `<div class="btl-pave">${question(g, 'court')}${g.ep.aide ? `<p class="btl-aide">${esc(g.ep.aide)}</p>` : ''}<div class="btl-nombre" aria-live="polite"><span data-nombre>${affiche(g)}</span></div>
      <div class="btl-touches">${T.map((t) => (t === '' ? '<span></span>' : `<button class="btl-t" data-touche="${t}" aria-label="${t === 'eff' ? 'Effacer' : t}">${t === 'eff' ? '<svg viewBox="0 0 24 24"><path d="M9 5H20V19H9L3 12ZM12 9.5 17 14.5M17 9.5 12 14.5"/></svg>' : t}</button>`)).join('')}</div>
      ${B('valider', undefined, g.ep.plafond ? 'Valider <small>sans dépasser !</small>' : 'Valider', 'btl-oui', saisie.v ? '' : 'disabled')}</div>`;
  }
  const affiche = (g) => (saisie.v ? `${g.ep.an ? saisie.v : fr(saisie.v)}<em>${g.ep.an ? '' : esc(g.ep.unite || '')}</em>` : `<i>${g.ep.an ? 'Année ?' : `? ${esc(g.ep.unite || '')}`}</i>`);
  function touche(t) {
    const g = UI.state?.game; if (!g?.ep) return; let v = saisie.v; if (t === 'eff') v = v.slice(0, -1); else if (!(v === '' && t === '000') && (v + t).length <= (g.ep.an ? 4 : 10)) v = v === '0' ? t : v + t; if (/^0+$/.test(v)) v = '0'; saisie.v = v;
    const el = document.querySelector('[data-nombre]'), b = document.querySelector('[data-bt="valider"]'); if (el) el.innerHTML = affiche(g); if (b) b.disabled = !v;
  }

  // ═══ L'équipe ═══
  function accueil(S, g) {
    const m = moi(g); if (!m) {
      return `<div class="btl-liste"><h1>Quelle est votre équipe ?</h1>${g.equipes.map((e) => B('equipe', e.id, `${dessin(e.id)}<span>${esc(e.nom)}</span>${e.la && !e.robot ? '<small>déjà là</small>' : ''}`, 'btl-eq', `style="${teinte(e)}" ${e.la && !e.robot ? 'disabled' : ''}`)).join('')}
      ${g.anime ? '' : '<button class="btl-lien" data-bt="animer">Je suis la personne qui anime</button>'}</div>`;
    }
    const n = g.equipes.filter((e) => e.la).length, c = chef(S, g); if (renomme) return `<div class="btl-centre"><p class="btl-kick">Le nom de votre équipe</p><input class="btl-champ" maxlength="16" value="${esc(m.nom)}" autocomplete="off" aria-label="Nom de l'équipe">${B('nommer', undefined, 'C\'est bon', 'btl-oui')}</div>`;
    return `<div class="btl-centre btl-vous">${dessin(m.id, 'geant')}<p class="btl-kick">Vous êtes</p><h1>${esc(m.nom)}</h1><p class="btl-texte">Posez ce téléphone au milieu de l'équipe.<br>Tout se passe sur la télé.</p></div>
      ${c ? `<div class="btl-pied">${B('lancer', undefined, n < 2 ? 'Il faut au moins 2 équipes' : 'Lancer l\'émission', 'btl-oui', n < 2 ? 'disabled' : '')}${n < 2 ? B('robot', g.equipes.find((e) => !e.la)?.id, 'Jouer contre une équipe robot', 'btl-doux') : ''}</div>` : ''}
      <div class="btl-liens"><button class="btl-lien" data-bt="renommer">Changer le nom</button><button class="btl-lien" data-bt="quitter">Changer d'équipe</button></div>`;
  }
  function annonce(g) {
    const m = moi(g), M = g.manche; if (M.finale) { const d = g.ep?.duel, dep = g.ep?.departage; if (dep?.egaux.includes(g.moi)) return grand('Départage', 'Égalité !', 'Une question pour décider qui va en finale.', tele); return d?.includes(g.moi) || dep?.surs.includes(g.moi) ? grand(M.nom, 'Vous êtes en finale !', 'Soyez les plus rapides. Une erreur ne coûte rien.', tele) : grand(M.nom, 'Place à la finale', 'Préparez-vous à parier sur l\'équipe gagnante.', tele); }
    return `${grand(`Manche ${g.n + 1} sur ${g.total}`, esc(M.nom), esc(M.consigne))}${!m?.joue ? '' : M.double ? '<p class="btl-double">Cette manche compte double !</p>' : m.x2 ? '<p class="btl-double">Joker joué : vos points comptent double !</p>' : m.joker ? `<div class="btl-pied">${B('joker', undefined, 'Jouer notre joker ×2<small>Points doublés sur cette manche, une seule fois dans l\'émission</small>', 'btl-or')}</div>` : ''}`;
  }
  function quiz(g) {
    const e = g.ep, r = repondu(g), ecoute = g.manche.id === 'blindtest';
    if (e.type === 'regard') return e.etape === 'noir' ? grand('', 'Et maintenant…', 'Répondez de mémoire !') : grand(`Scène ${e.manche + 1} sur 3`, 'Regardez la télé !', e.etape === 'pret' ? `${e.objets} objets vont apparaître. Retenez tout !` : 'Retenez tout !');
    if (e.etape === 'pose') return `${question(g)}<p class="btl-attend">${ecoute ? 'Écoutez bien…' : 'Préparez-vous…'}</p>`;
    if (e.etape === 'devoile' && tait(g)) return r != null ? enregistre(ecrire(g, r)) : grand('', 'Trop tard !', '', tele);
    if (e.etape === 'devoile') { const m = e.moi, bon = e.type === 'choix' ? esc(e.choix[e.bonne]) : esc(e.exact || '') || ecrire(g, e.reponse); if (!m) return verdict(null, 'Pas de réponse', `C'était : <b>${bon}</b>`); return e.type === 'choix' ? verdict(m.ok, m.ok ? 'Bravo !' : 'Raté', m.ok ? '' : `C'était : <b>${bon}</b>`, m.pts) : verdict(m.ok ? true : m.trop ? false : null, m.exact ? 'Pile dessus !' : m.ok ? 'Les plus proches !' : m.trop ? 'Dépassé !' : m.rang === 2 ? 'Deuxièmes !' : m.rang === 3 ? 'Troisièmes' : 'Trop loin…', `La réponse : <b>${bon}</b><br>Vous : ${ecrire(g, m.v)}`, m.pts); }
    if (e.type === 'nombre') return r != null ? enregistre(ecrire(g, r)) : e.etape === 'verrou' ? grand('', 'Trop tard !', '', tele) : pave(g);
    return `${question(g, 'court')}${choix(g, e.choix, { bloque: e.etape !== 'ouvert' })}<p class="btl-attend bas">${r != null ? 'C\'est envoyé ! Regardez la télé' : e.etape === 'verrou' ? 'Trop tard !' : ''}</p>`;
  }
  const GENRES = { mime: [['mime', 'miment'], 'La personne qui mime lit le mot, puis le fait deviner. Une autre tient le téléphone.'], fredonne: [['fredonne', 'fredonnent'], 'La personne qui fredonne lit la chanson. Une autre tient le téléphone.'], imite: [['imite', 'imitent'], 'Prenez le téléphone, lisez le personnage, puis lancez-vous.'] };
  function passage(g) {
    const e = g.ep, [[un, ils], aide] = GENRES[e.genre], verbe = accord(eq(g, e.equipe)?.nom, un, ils), mienne = e.equipe === g.moi;
    if (e.etape === 'note' && !mienne) return e.maNote != null || (envoye.cle === `note${e.k}` && envoye.v != null) ? enregistre(`${e.maNote ?? envoye.v} sur 10`) : `<div class="btl-q"><p class="btl-kick">${nomDe(g, e.equipe)}</p><h2>Quelle note pour cette imitation ?</h2></div><div class="btl-notes">${Array.from({ length: 10 }, (_, i) => B('note', i + 1, i + 1, 'btl-note')).join('')}</div>`;
    if (e.etape === 'bilan' && tait(g)) return e.maNote != null ? enregistre(`${e.maNote} sur 10`) : grand('', 'Les notes arrivent…', '', tele);
    if (e.etape === 'bilan') { const p = e.passes.at(-1); return mienne ? verdict(true, e.genre === 'imite' ? `${fr(p?.v ?? 0)} sur 10` : e.trouves ? `${trouve(e)} !` : aucun(e), e.trouves || e.genre === 'imite' ? 'Bien joué !' : 'Ce sera pour la prochaine fois.') : grand(nomDe(g, e.equipe), e.genre === 'imite' ? `${fr(p?.v ?? 0)} sur 10` : e.trouves ? trouve(e) : aucun(e), '', tele); }
    if (!mienne) return grand('', `${nomDe(g, e.equipe)} ${verbe}`, e.genre === 'imite' ? 'Ouvrez les oreilles : vous allez noter.' : 'Regardez, mais ne soufflez rien !', tele);
    if (e.etape === 'categorie') return `<div class="btl-q"><p class="btl-kick">C'est à vous !</p><h2>Choisissez une catégorie</h2></div><div class="btl-cats">${e.cats.map((c) => B('categorie', c.id, `<i>${c.icone}</i><span>${esc(c.nom)}</span>`, 'btl-cat')).join('')}</div>`;
    if (e.etape === 'pret') return `${e.genre === 'imite' && e.secret ? `<div class="btl-secret"><p class="btl-kick">À imiter</p><h1>${esc(e.secret.t)}</h1><p class="btl-texte">${esc(e.secret.d || '')}</p></div>` : grand(e.cat ? esc(e.cat.nom) : '', 'À vous !', aide)}<div class="btl-pied">${B('pret', undefined, 'On est prêts !', 'btl-oui')}</div>`;
    if (e.etape === 'jeu' && e.genre === 'imite') return `<div class="btl-secret"><p class="btl-kick">À imiter</p><h1>${esc(e.secret?.t || '')}</h1><p class="btl-texte">${esc(e.secret?.d || '')}</p></div><div class="btl-pied">${B('fini', undefined, 'J\'ai fini', 'btl-oui')}</div>`;
    if (e.etape === 'jeu') return `<div class="btl-secret"><p class="btl-kick">${trouve(e)}</p><h1>${esc(e.secret?.t || 'Terminé !')}</h1>${e.secret?.d ? `<p class="btl-texte">${esc(e.secret.d)}</p>` : ''}</div><div class="btl-duo">${B('mot', { k: e.m, ok: false }, 'Passer', 'btl-doux')}${B('mot', { k: e.m, ok: true }, 'TROUVÉ !', 'btl-oui')}</div>`;
    return grand('', 'Les notes arrivent…', '', tele);
  }
  function buzzer(g) {
    const e = g.ep, mien = e.main === g.moi, bloque = e.bloques.includes(g.moi);
    if (e.etape === 'pose') return `${question(g)}<p class="btl-attend">Le doigt sur le buzzer…</p><div class="btl-buzz pret"><button disabled>BUZZ</button></div>`;
    if (e.etape === 'ouvert') return bloque ? grand('', 'Attendez la suite', 'Votre réponse était fausse : aux autres de jouer.', tele) : `${question(g, 'court')}<div class="btl-buzz"><button data-bt="buzz">BUZZ !</button></div>`;
    if (e.etape === 'main') return mien ? (e.choix ? `${question(g, 'court')}${choix(g, e.choix)}` : grand('Vous avez la main', 'Répondez à voix haute !', esc(e.question))) : grand('', `${dit(g, e.main, 'a', 'ont')} la main`, '', tele);
    if (e.etape === 'rate') return e.resultat?.id === g.moi ? verdict(false, 'Raté !', 'Les autres peuvent buzzer.') : grand('', 'Raté !', bloque ? '' : 'À vous : tenez-vous prêts !');
    return e.resultat?.id === g.moi ? verdict(true, 'Bravo !', `<b>${esc(e.reponse)}</b>`, 10) : grand('La réponse', esc(e.reponse), e.resultat ? `${dit(g, e.resultat.id, 'marque', 'marquent')} 10 points.` : 'Personne n\'a trouvé.');
  }
  function populaire(g) {
    const e = g.ep; if (e.etape === 'pose') return `${question(g)}<p class="btl-attend">${e.oral ? 'Réfléchissez ensemble…' : 'Les réponses arrivent…'}</p>`;
    if (e.oral) { if (e.etape === 'reste') return grand('', 'Le tableau complet', '', tele); return e.tour === g.moi ? (e.etape === 'retourne' ? verdict(true, 'Au tableau !', '', e.dernier?.pts) : e.etape === 'croix' ? verdict(false, 'Pas au tableau') : grand('C\'est à vous !', 'Donnez une réponse à voix haute', esc(e.question))) : `${question(g)}<p class="btl-attend">${dit(g, e.tour, 'répond', 'répondent')}…</p>`; }
    if (e.etape === 'devoile' && !tait(g)) { const m = e.moi; return m ? verdict(m.ok || m.pts >= 6, m.ok ? 'La plus citée !' : m.pts >= 6 ? 'Bien vu !' : 'Peu citée…', '', m.pts) : verdict(null, 'Pas de réponse', ''); }
    const r = repondu(g); return `${question(g, 'court')}${choix(g, e.choix.map((c) => c.t), { v: e.choix.map((c) => c.i), bloque: e.etape !== 'ouvert' })}<p class="btl-attend bas">${r != null ? 'C\'est envoyé ! Regardez la télé' : ''}</p>`;
  }
  function finale(g) {
    const e = g.ep, duel = e.duel?.includes(g.moi), r = repondu(g);
    if (e.etape?.startsWith('d-')) { const dedans = e.departage?.egaux.includes(g.moi); if (!dedans) return grand('Départage', 'Qui ira en finale ?', esc(e.question || ''), tele); if (e.etape === 'd-pose') return question(g); if (e.etape === 'd-devoile') { const m = e.res.find((x) => x.id === g.moi); if (tait(g)) return m ? enregistre(ecrire(g, m.v)) : grand('', 'Trop tard !', '', tele); return verdict(!!m?.ok, m?.ok ? 'En finale !' : 'Si près…', `La réponse : <b>${ecrire(g, e.reponse)}</b>`); } return r != null ? enregistre(ecrire(g, r)) : e.etape === 'd-ouvert' ? pave(g) : grand('', 'Trop tard !'); }
    if (e.etape === 'prono') { if (duel) return grand('Le Grand Duel', 'Préparez-vous !', 'La première colonne remplie gagne l\'émission.'); const p = e.monProno ?? (envoye.cle === 'prono' ? envoye.v : null); return p ? enregistre(nomDe(g, p)) : `<div class="btl-q"><p class="btl-kick">Votre pari vaut 20 points</p><h2>Qui va gagner la finale ?</h2></div><div class="btl-cats">${e.duel.map((id) => B('prono', id, `${dessin(id)}<span>${nomDe(g, id)}</span>`, 'btl-eq', `style="${teinte(eq(g, id))}"`)).join('')}</div>`; }
    if (e.etape === 'victoire') return e.vainqueur === g.moi ? verdict(true, 'VICTOIRE !', 'Levez-vous !') : grand('', `${dit(g, e.vainqueur, 'gagne', 'gagnent')} !`, e.monProno === e.vainqueur ? 'Votre pari était bon : +20 points !' : '', tele);
    if (!duel) return `<div class="btl-centre"><p class="btl-kick">${nomDe(g, e.duel[0])} ${e.score[e.duel[0]]} – ${e.score[e.duel[1]]} ${nomDe(g, e.duel[1])}</p><h1>Faites du bruit !</h1><div class="btl-buzz doux"><button data-bt="bravo">BRAVO !</button></div></div>`;
    if (e.etape === 'pose') return `<div class="btl-q"><p class="btl-kick">${e.mort ? 'Mort subite' : e.or ? 'Question en or : tout compte double' : esc(e.theme)}</p><h2>${typo(e.question)}</h2></div><p class="btl-attend">Préparez-vous…</p>`;
    if (e.etape === 'devoile') { const m = e.moi; return m ? verdict(m.ok, m.ok ? (m.pts >= (e.or ? 4 : 2) ? 'Les plus rapides !' : 'Bonne réponse !') : 'Raté', m.ok ? '' : `C'était : <b>${esc(e.choix[e.bonne])}</b>`, m.pts) : verdict(null, 'Trop tard', `C'était : <b>${esc(e.choix[e.bonne])}</b>`); }
    return `${question(g, 'court')}${choix(g, e.choix)}<p class="btl-attend bas">${r != null ? 'C\'est envoyé !' : ''}</p>`;
  }
  const VUES = { choix: quiz, nombre: quiz, regard: quiz, passage, buzzer, populaire, finale };
  const classement = (g) => g.equipes.filter((e) => e.joue).sort((a, b) => b.points - a.points), place = (g, e) => 1 + g.equipes.filter((x) => x.joue && x.points > e.points).length;
  function equipe(S, g) {
    const m = moi(g); if (g.phase === 'equipes') return accueil(S, g); if (!m?.joue && g.phase !== 'end') return grand('', 'Vous êtes dans la partie !', 'Votre équipe joue dès la prochaine manche.', tele);
    if (g.pause) return grand('', g.voir ? 'Le classement' : 'Pause', g.voir ? 'Il est affiché sur la télé.' : 'L\'émission reprend dans un instant.', chef(S, g) ? `<div class="btl-pied">${B('reprendre', undefined, 'Reprendre', 'btl-oui')}</div>` : '');
    if (g.phase === 'generique') return grand('', 'C\'est parti !', '', tele); if (g.phase === 'reprise') return grand('', 'On reprend !', 'L\'émission repart là où elle s\'était arrêtée.', tele); if (g.phase === 'annonce') return annonce(g);
    if (g.phase === 'resultat') { const x = g.gains.find((y) => y.id === g.moi); return x && !tait(g) ? `<div class="btl-centre"><p class="btl-kick">${esc(g.manche.nom)}</p><h1>${x.pts > 0 ? `${rang(x.rang)} de la manche` : 'Aucun point trouvé'}</h1><p class="btl-gain geant">${signe(x.gain)}</p>${x.fois > 1 ? '<p class="btl-texte">Points doublés !</p>' : ''}</div>` : grand('', 'Fin de la manche', '', tele); }
    if (g.phase === 'classement' && tait(g)) return grand('', 'Le classement général', '', tele); if (g.phase === 'classement') return `<div class="btl-centre"><p class="btl-kick">Classement général</p><h1>${rang(place(g, m))} sur ${classement(g).length}</h1><p class="btl-gain geant">${fr(m.points)}<small> points</small></p></div>`;
    if (g.phase === 'end') { const f = g.final.find((x) => x.id === g.moi), r = f?.rang; return `${g.gagnant === g.moi ? verdict(true, 'VICTOIRE !', `Vous remportez la Battle avec ${fr(m.points)} points.`) : `<div class="btl-centre">${dessin(m.id, 'geant')}<h1>${r ? `${rang(r)} place` : 'Merci !'}</h1><p class="btl-texte">${fr(m.points)} points. Merci d'avoir joué !</p></div>`}${finir(S)}`; }
    return g.ep ? (VUES[g.ep.type] || (() => tele))(g) : tele;
  }
  const finir = (S) => (S.hostId === S.you ? `<div class="btl-pied">${B('encore', undefined, 'Rejouer, mêmes équipes', 'btl-oui')}${B('salon', undefined, 'Choisir un autre jeu', 'btl-doux')}</div>` : '');

  // ═══ Le public : un téléphone de plus, sans équipe ═══ il peut prendre la place d'un téléphone perdu
  function visite(S, g) {
    if (g.phase === 'equipes') return accueil(S, g); if (g.phase === 'end') return `${grand('', `${dit(g, g.gagnant, 'gagne', 'gagnent')} !`, 'Merci d\'avoir suivi l\'émission.')}${finir(S)}`; const libres = g.equipes.filter((e) => !e.la && !e.robot);
    return `<div class="btl-liste"><h1>${libres.length ? 'L\'émission a commencé' : 'Vous êtes dans le public'}</h1><p class="btl-texte">${libres.length ? 'Touchez une équipe pour lui prêter ce téléphone.' : 'Toutes les équipes ont déjà leur téléphone. Regardez la télé !'}</p>${libres.map((e) => B('equipe', e.id, `${dessin(e.id)}<span>${esc(e.nom)}</span><small>${e.joue ? 'téléphone perdu' : 'libre'}</small>`, 'btl-eq', `style="${teinte(e)}"`)).join('')}${g.anime ? '' : '<button class="btl-lien" data-bt="animer">Je suis la personne qui anime</button>'}</div>`;
  }

  // ═══ La personne qui anime ═══ un gros bouton « suite », et tout le reste dans un menu
  const SUITES = { equipes: 'Lancer l\'émission', generique: 'Passer le générique', annonce: 'On joue !', resultat: 'Voir le classement', classement: 'Manche suivante', reprise: 'Reprendre l\'émission' }, suite = (g) => (g.pause ? 'Reprendre' : g.phase === 'classement' && g.n + 1 >= g.total ? 'Vers la finale' : g.ep?.prive?.dj && g.ep.etape === 'pose' ? 'La musique est lancée' : SUITES[g.phase] || 'Passer à la suite');
  function prive(g) {
    const e = g.ep; if (!e || g.phase !== 'epreuve') return ''; const p = e.prive;
    if (e.type === 'buzzer') return `<div class="btl-prive"><p>${typo(e.question || '')}</p><h2>${esc(p.reponse)}</h2></div>${e.etape === 'main' && e.oral ? `<p class="btl-attend">${dit(g, e.main, 'répond', 'répondent')}</p><div class="btl-duo">${B('faux', undefined, 'Faux', 'btl-non')}${B('juste', undefined, 'Juste', 'btl-oui')}</div>` : ''}`;
    if (e.type === 'populaire' && e.oral) return `<div class="btl-prive"><p>${typo(e.question || '')}</p>${e.etape === 'tour' ? `<h2>${dit(g, e.tour, 'répond', 'répondent')}</h2>` : ''}</div><div class="btl-tableau">${p.cases.map((c) => B('trouve', c.i, `<span>${esc(c.t)}</span><small>${fr(c.v)}${e.unite === '%' ? '\u00a0%' : /^million/.test(e.unite) ? '\u00a0M' : ''}</small>`, c.pris ? 'pris' : '', c.pris || e.etape !== 'tour' ? 'disabled' : '')).join('')}</div>${B('faux', undefined, 'Pas au tableau', 'btl-non', e.etape !== 'tour' ? 'disabled' : '')}`;
    if (e.type === 'passage') return `<div class="btl-prive"><p>${nomDe(g, e.equipe)}${e.genre === 'imite' ? (e.etape === 'note' ? ' : les autres équipes notent' : '') : ` : ${trouve(e)}`}</p>${e.secret || e.sujet ? `<h2>${esc((e.secret || e.sujet).t)}</h2>` : ''}</div>${e.etape === 'jeu' && e.genre !== 'imite' ? `<div class="btl-duo">${B('mot', { k: e.m, ok: false }, 'Passer', 'btl-doux')}${B('mot', { k: e.m, ok: true }, 'Trouvé', 'btl-oui')}</div>` : ''}`;
    if (p?.dj && ['pose', 'ouvert'].includes(e.etape)) return `<div class="btl-prive"><p>Lancez cette chanson sur votre application de musique</p><h2>${typo(p.dj)}</h2>${p.par && !p.dj.includes(p.par) ? `<p>${esc(p.par)}</p>` : ''}</div>`;
    return p?.reponse ? `<div class="btl-prive"><p>${typo(e.question || '')}</p><h2>${esc(p.reponse)}</h2></div>` : '';
  }
  function animation(S, g) {
    if (g.phase === 'end') return `${grand('', `${dit(g, g.gagnant, 'gagne', 'gagnent')} !`)}${finir(S)}`; const M = g.manche, n = g.equipes.filter((e) => e.la).length, e = g.ep, rep = e?.repondu;
    // quand il faut valider une réponse, les gros boutons sont « Juste » et « Faux », pas « Suite »
    const valide = e && ((e.type === 'buzzer' && e.etape === 'main' && e.oral) || (e.type === 'populaire' && e.oral && e.etape === 'tour') || (e.type === 'passage' && e.etape === 'jeu' && e.genre !== 'imite'));
    return `<div class="btl-regie"><p class="btl-kick">${g.phase === 'equipes' ? `${n} équipe${n > 1 ? 's' : ''} prête${n > 1 ? 's' : ''}` : M ? `${M.finale ? 'La finale' : `Manche ${g.n + 1} sur ${g.total}`} · ${esc(M.nom)}` : 'La Battle des équipes'}</p>
      ${prive(g) || (g.phase === 'equipes' ? `<div class="btl-presents">${g.equipes.map((x) => `<span class="${x.la ? 'la' : ''}" style="${teinte(x)}">${dessin(x.id)}${esc(x.nom)}${x.robot ? ' (robot)' : ''}</span>`).join('')}</div>` : `<div class="btl-scores">${classement(g).map((x) => `<span style="${teinte(x)}">${dessin(x.id)}<b>${esc(x.nom)}</b><i>${points(x.points)}</i></span>`).join('')}</div>`)}
      ${rep && ['ouvert', 'd-ouvert'].includes(e.etape) ? `<p class="btl-attend">${rep.length} réponse${rep.length > 1 ? 's' : ''} sur ${g.equipes.filter((x) => x.joue && x.la && (!e.duel || e.duel.includes(x.id))).length}</p>` : ''}</div>
      ${valide && !g.pause ? `<div class="btl-commandes btl-trio">${B('suite', g.pas, 'Suite', 'btl-doux')}${B('pause', undefined, 'Pause', 'btl-doux')}${B('menu', undefined, 'Menu', 'btl-doux')}</div>`
        : `<div class="btl-commandes">${B('suite', g.pas, suite(g), 'btl-oui', g.phase === 'equipes' && n < 2 ? 'disabled' : '')}<div class="btl-duo">${g.phase === 'equipes' ? '' : B('pause', undefined, g.pause ? 'Reprendre' : 'Pause', 'btl-doux')}${B('menu', undefined, 'Menu', 'btl-doux')}</div></div>`}`;
  }

  // ═══ Le menu de l'animation ═══ le même sur le téléphone et sur l'ordinateur de la télé
  const inter = (type, oui, nom, aide) => `<div class="btl-reglage"><span>${nom}${aide ? `<small>${aide}</small>` : ''}</span>${B(type, !oui, oui ? 'Oui' : 'Non', oui ? 'on' : '', `aria-pressed="${oui}"`)}</div>`;
  const risque = (k, type, v, texte, c = 'btl-doux') => (arme === k ? B(type, v, 'Toucher encore pour confirmer', 'btl-non') : B('armer', k, texte, c));
  const ONGLETS = { manches: 'Manches', points: 'Points', equipes: 'Équipes', reglages: 'Réglages' };
  function menu(g) {
    const debut = g.phase === 'equipes', corps = {
      manches: () => (debut ? `<p class="btl-texte">La soirée dure environ <b>${g.minutes} minutes</b>. Touchez une épreuve pour l'ajouter ou l'enlever.</p><div class="btl-formats">${[['courte', 'Courte', '20 min'], ['normale', 'Normale', '35 min'], ['longue', 'Longue', '45 min']].map(([k, n, d]) => B('format', k, `${n}<small>${d}</small>`, g.format === k ? 'on' : '')).join('')}</div><div class="btl-grille">${g.epreuves.map((x) => { const i = g.programme.findIndex((y) => y.id === x.id); return B('programme', x.id, `<i>${x.icone}</i><span>${esc(x.nom)}</span>${i >= 0 ? `<b>${i + 1}</b>` : ''}`, i >= 0 ? 'on' : ''); }).join('')}</div>`
        : `<div class="btl-rang">${risque('rejouer', 'rejouer', undefined, 'Rejouer la manche')}${risque('finale', 'finale', undefined, 'Lancer la finale')}</div>${B('classement', undefined, g.voir ? 'Cacher le classement' : 'Montrer le classement', 'btl-doux')}<p class="btl-texte">Lancer une autre épreuve maintenant :</p><div class="btl-grille">${g.epreuves.map((x) => (arme === `e-${x.id}` ? B('epreuve', x.id, '<span>Toucher encore pour lancer</span>', 'btl-non') : B('armer', `e-${x.id}`, `<i>${x.icone}</i><span>${esc(x.nom)}</span>${g.programme.some((y) => y.id === x.id && y.faite) ? '<small>jouée</small>' : ''}`))).join('')}</div>`),
      points: () => (debut ? '<p class="btl-texte">Les points se corrigent ici pendant l\'émission.</p>' : g.equipes.filter((e) => e.joue).map((e) => `<div class="btl-corrige" style="${teinte(e)}">${dessin(e.id)}<span>${esc(e.nom)}</span><b>${points(e.points)}</b><div class="btl-actions">${B('points', { equipe: e.id, delta: -10 }, '−10')}${B('points', { equipe: e.id, delta: 10 }, '+10')}${B('points', { equipe: e.id, delta: 20, bonus: true }, 'Bonus +20', 'btl-or')}</div></div>`).join('')),
      equipes: () => g.equipes.map((e) => `<div class="btl-corrige" style="${teinte(e)}">${dessin(e.id)}<span>${esc(e.nom)}<small>${e.robot ? 'robot' : e.la ? 'téléphone connecté' : e.prise ? 'téléphone perdu' : 'libre'}</small></span><div class="btl-actions">${e.prise && !e.robot ? risque(`l-${e.id}`, 'liberer', e.id, 'Changer de téléphone') : ''}${!e.la || e.robot ? B('robot', e.id, e.robot ? 'Enlever le robot' : 'Mettre un robot', 'btl-doux', e.robot && !debut ? 'disabled' : '') : ''}</div></div>`).join(''),
      reglages: () => `${inter('auto', g.auto, 'Enchaîner tout seul', 'Sinon, l\'émission attend « Suite » entre deux épreuves')}<div class="btl-reglage"><span>Réponses à voix haute<small>Buzzer et Réponse populaire : vous validez</small></span><div class="btl-trois">${[['auto', 'Auto'], ['oui', 'Oui'], ['non', 'Non']].map(([k, n]) => B('voix', k, n, g.voix === k ? 'on' : '')).join('')}</div></div>${inter('dj', g.dj, 'Blind test avec votre musique', 'Votre téléphone dit quelle chanson lancer, la télé propose quatre réponses')}${risque('arreter', 'salon', undefined, 'Arrêter l\'émission')}`,
    };
    return `<div class="btl-menu" role="dialog" aria-label="Menu de l'animation"><div class="btl-onglets" role="tablist">${Object.entries(ONGLETS).map(([k, n]) => B('onglet', k, n, onglet === k ? 'on' : '', `role="tab" aria-selected="${onglet === k}"`)).join('')}</div><div class="btl-menu-corps">${corps[onglet]()}</div>${B('menu', undefined, 'Fermer', 'btl-oui')}</div>`;
  }

  // ═══ Écran du téléphone ═══
  // l'entrée en fondu ne sert qu'à un nouvel écran : un simple appui ou un score qui change ne fait rien clignoter
  const moment = (g) => { const e = g.ep || {}, t = e.etape?.replace('verrou', 'ouvert'); return [g.phase, g.n, g.pause, g.voir, g.moi, g.qui, renomme, tait(g), e.type, t, e.i, e.k, e.manche, e.main, e.tour, e.type === 'nombre' || t === 'd-ouvert' ? repondu(g) != null : t === 'note' ? e.maNote != null || envoye.cle === `note${e.k}` : t === 'prono' ? !!e.monProno || envoye.cle === 'prono' : ''].join('|'); };
  let momentVu = '', menuVu = '', hautMenu = 0;
  document.addEventListener('scroll', (ev) => { if (ev.target.classList?.contains('btl-menu-corps')) hautMenu = ev.target.scrollTop; }, true);
  function ecranTel(S, g) {
    const anime = g.qui === 'animateur', m = moi(g), dedans = anime ? animation(S, g) : m ? equipe(S, g) : visite(S, g), chrono = g.phase === 'epreuve' && !g.pause && ['ouvert', 'jeu', 'tour', 'main', 'd-ouvert', 'note', 'prono', 'categorie', 'regard'].includes(g.ep?.etape);
    const t = moment(g), fixe = t === momentVu, mm = `${feuille}${onglet}`, menuFixe = mm === menuVu; momentVu = t; menuVu = mm; if (!menuFixe) hautMenu = 0;
    return `<div class="btl btl-tel ${fixe ? 'fixe' : ''} ${menuFixe ? 'menu-fixe' : ''} ${anime ? 'btl-anime' : ''} ${m ? '' : 'btl-sans'} ph-${g.phase}" style="${m ? teinte(m) : '--eq:#6b46d8;--eqt:#fff'}">
      <header class="btl-haut">${anime ? '<b>Animation</b>' : m ? `${dessin(m.id)}<b>${esc(m.nom)}</b>` : '<b>La Battle des équipes</b>'}${m?.x2 ? '<em>×2</em>' : ''}<span class="btl-pts" data-live="btPoints"></span>${chrono ? '<span class="btl-sec"></span>' : ''}${!anime && g.phase !== 'equipes' ? '<button class="btl-plus" data-bt="plus" aria-label="Options">⋯</button>' : ''}</header>
      <div class="btl-temps" data-live="btTemps"></div><main class="btl-corps">${dedans}</main>${anime && feuille === 'menu' ? menu(g) : ''}${feuille === 'plus' ? `<div class="btl-menu petit" role="dialog" aria-label="Options">${!m && g.phase !== 'end' && !g.anime ? B('animer', undefined, 'Je suis la personne qui anime', 'btl-doux') : ''}${chef(S, g) && !anime ? `${B('pause', undefined, g.pause ? 'Reprendre' : 'Mettre en pause', 'btl-doux')}${B('suite', g.pas, 'Passer à la suite', 'btl-doux')}${risque('arreter', 'salon', undefined, 'Arrêter l\'émission')}` : ''}${risque('partir', 'partir', undefined, 'Quitter avec ce téléphone')}${B('plus', undefined, 'Fermer', 'btl-oui')}</div>` : ''}</div>`;
  }
  const empreinte = (S, g) => {
    const e = g.ep || {}, m = moi(g), anime = g.qui === 'animateur', eqs = ['equipes', 'end'].includes(g.phase) || !m || feuille ? g.equipes.map((x) => `${x.nom}${x.la ? 1 : 0}${x.robot ? 1 : 0}${x.prise ? 1 : 0}${feuille || anime ? x.points : ''}`).join() : '';
    return [g.phase, g.qui, g.moi, g.n, tait(g), g.anime, g.pause, g.voir, m?.joker, m?.x2, m?.nom, m?.joue, e.etape, e.i, e.manche, e.k, e.m, e.equipe, e.trouves, e.main, e.tour, e.bloques?.join(), e.maNote, e.monProno, repondu(g), envoye.cle === `note${e.k}` ? envoye.v : '', envoye.cle === 'prono' ? envoye.v : '', e.choix?.length, eqs, feuille, onglet, arme, renomme,
      anime || feuille ? [e.repondu?.length, JSON.stringify(e.prive?.cases?.map((c) => c.pris)), g.format, g.auto, g.voix, g.dj, g.minutes, g.programme?.map((x) => x.id + x.faite).join(), g.equipes.map((x) => x.points).join()].join('~') : '', e.etape === 'devoile' || e.etape?.startsWith('d-dev') ? 1 : 0, e.duel && !e.duel.includes(g.moi) ? JSON.stringify(e.score) : '', g.pas].join('|');
  };

  // ═══ Les boutons ═══
  const LOCAUX = {
    menu: () => { feuille = feuille === 'menu' ? null : 'menu'; arme = null; }, plus: () => { feuille = feuille === 'plus' ? null : 'plus'; arme = null; }, onglet: (v) => { onglet = v; arme = null; }, armer: (v) => { arme = v; },
    renommer: () => { renomme = true; setTimeout(() => { const i = document.querySelector('.btl-champ'); i?.focus(); i?.select(); }, 60); }, nommer: () => { const v = document.querySelector('.btl-champ')?.value || ''; renomme = false; envoyer('nom', v); },
    valider: () => { const g = UI.state.game; if (!saisie.v) return; envoye = { cle: cle(g), v: Number(saisie.v) }; envoyer('rep', Number(saisie.v)); },
    encore: () => UI.emit('restartGame'), salon: () => { feuille = null; arme = null; UI.emit('toLobby'); }, partir: () => { feuille = null; arme = null; if (location.search.includes('battle')) history.replaceState(null, '', '/'); UI.quitter(); },
  };
  const FERMENT = new Set(['epreuve', 'rejouer', 'finale', 'classement', 'reprendre']);
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest?.('[data-touche]'); if (t) { touche(t.dataset.touche); return; } const b = ev.target.closest?.('[data-bt]'); if (!b || b.disabled) return; const type = b.dataset.bt, v = b.dataset.v === undefined ? undefined : JSON.parse(b.dataset.v), g = UI.state?.game; if (!g || UI.state.gameId !== 'battle') return;
    if (type !== 'armer') { if (arme && type !== 'onglet') arme = null; } navigator.vibrate?.(15);
    if (LOCAUX[type]) LOCAUX[type](v); else {
      if (type === 'rep') { if (repondu(g) != null) return; envoye = { cle: cle(g), v }; } if (type === 'note') envoye = { cle: `note${g.ep.k}`, v }; if (type === 'prono') envoye = { cle: 'prono', v }; if (type === 'bravo') { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); }
      if (FERMENT.has(type)) feuille = null; envoyer(type, v);
    }
    if (window.BATTLE.tele) window.BATTLE.tele.menu?.(); UI.refresh();
  });
  // le pavé répond au premier contact, sans attendre que le doigt se relève
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('.btl-champ')) LOCAUX.nommer(), UI.refresh(); });

  // ═══ La télé ═══
  const tours = {};      // le présentateur ne répète pas deux fois de suite la même phrase
  let enCharge = false; const enEmission = () => { const S = UI.state; return !!(S && S.spectator && S.phase === 'playing' && S.gameId === 'battle'); };
  async function brancher() {
    if (enCharge || window.BATTLE.tele) return; enCharge = true; const boite = document.createElement('div'); boite.className = 'btl btl-tv'; boite.innerHTML = '<canvas></canvas><div class="btl-charge"><b>La Battle<br>des équipes</b><span>On allume les projecteurs…</span></div>'; document.body.append(boite);
    try {
      const { creerTele } = await import('/battle/ecran.js'), q = new URLSearchParams(location.search).get('qualite');
      const t = await creerTele({ boite, equipes: UI.state.game.equipes, actif: enEmission, qualite: q == null ? undefined : Number(q), outils: { QUAND, esc, fr, rang, signe, dessin, teinte, accord, SIGNES, ENCRES, COCHE, CROIX, menu, envoyer, reste, duree: () => duree, arrete: () => arrete, voix: (evt, o) => window.VOIX?.dire(evt, { jeu: 'battle', texte: false, n: (tours[evt] = (tours[evt] ?? Math.floor(Math.random() * 12)) + 1), ...o }), cadre: () => feuille === 'menu', ouvrirMenu: (o) => { feuille = o === undefined ? (feuille === 'menu' ? null : 'menu') : o ? 'menu' : null; arme = null; } }, fermer: () => { window.BATTLE.tele = null; feuille = null; } });
      window.BATTLE.tele = t; if (enEmission()) t.maj(UI.state, UI.state.game); else t.detruire();
    } catch (e) { console.error(e); boite.remove(); UI.toast('La 3D ne démarre pas sur cet ordinateur : ouvre la page dans Chrome ou Safari à jour.'); setTimeout(() => { enCharge = false; if (enEmission()) brancher(); }, 15000); return; }
    enCharge = false;
  }

  window.BATTLE = { tele: null, signe: dessin, SIGNES, habiller };
  const vide = (S) => document.body.classList.toggle('btl-plein', S.phase === 'playing' && S.gameId === 'battle');
  new MutationObserver(() => { const S = UI.state; if (document.body.classList.contains('btl-plein') && !(S?.phase === 'playing' && S.gameId === 'battle')) document.body.classList.remove('btl-plein', 'if-plein'); }).observe(document.getElementById('app'), { childList: true });
  UI.registerGame('battle', {
    rules: () => `<p>Un vrai jeu télévisé, en équipes de 4 à 6. <b>Un seul téléphone par équipe</b>, tout se passe sur la télé.</p><ul><li>Blind test, image mystère, juste prix, mime, mémoire, sondages… : chaque manche rapporte 100, 70, 50 ou 20 points.</li><li>Chaque équipe a un joker pour doubler une manche.</li><li>Les deux meilleures équipes s'affrontent dans le Grand Duel.</li></ul>`,
    onState: (S, g) => { habiller(); caler(S, g); vide(S); if (g.phase !== 'epreuve') envoye = { cle: '', v: null }; if (S.spectator) { document.body.classList.add('if-plein'); if (window.BATTLE.tele) window.BATTLE.tele.maj(S, g); else brancher(); } else { if (feuille === 'menu' && g.qui !== 'animateur') feuille = null; if (!/[?&]battle=/.test(location.search)) history.replaceState(history.state, '', `/?battle=${S.code}`); } },
    key: (S, g) => (S.spectator ? 'tele' : empreinte(S, g)),
    bind: (S) => { const c = !S.spectator && hautMenu ? document.querySelector('.btl-tel .btl-menu-corps') : null; if (c) c.scrollTop = hautMenu; },
    screen: (S, g) => ecranTel(S, g), tv: () => '<div class="btl-vide"></div>',
    live: { btTemps: () => barre(), btPoints: (S, g) => { const m = moi(g); return m && !['equipes', 'end'].includes(g.phase) ? `${fr(g.phase === 'resultat' && tait(g) ? g.avant?.[g.moi] ?? m.points : m.points)}<small> pts</small>` : ''; } },
  });
})();
