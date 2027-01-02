// 📺 Ce qui s'écrit sur l'écran géant du plateau, pour chaque moment de l'émission. Rien ici ne bouge ni ne sonne : la réalisation est dans ecran.js.
// Unité : 1em = 1 % de la largeur de l'écran géant (environ 100 × 52). Les têtes des candidats cachent les 4 derniers : on n'écrit rien tout en bas.
// Chaque bloc porte un data-k : un bloc inchangé reste en place, seuls les nouveaux arrivent (voir poser()).
import { dessiner } from './objets.js';

const LETTRES = 'ABCDEF', OUVERTS = new Set(['ouvert', 'd-ouvert']), CHRONOS = new Set(['ouvert', 'd-ouvert', 'jeu', 'tour', 'main', 'note', 'regard', 'categorie', 'prono']);

// un nom d'équipe ou un titre trop long est réduit juste ce qu'il faut pour tenir sur une ligne (mesuré dans la police des titres)
let toise; const largeur = (t) => { toise ||= document.createElement('canvas').getContext('2d'); toise.font = '400 100px "Bagel Fat One"'; return toise.measureText(String(t ?? '')).width / 100; };

export function creerAffichage({ QUAND, esc, fr, dessin, teinte, accord, COCHE, CROIX }) {
  const typo = (t) => esc(t ?? '').replace(/ ([?!:;»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/\u202f/g, '\u00a0').replace(/(\d) (?=(?:g|kg|mg|ml|cl|dl|l|L|mm|cm|m|km|W|Go|ans?)(?![\p{L}\d]))/gu, '$1\u00a0').replace(/(\p{L})-(?=\p{L})/gu, '$1-\u2060'), eq = (g, id) => g.equipes.find((e) => e.id === id), nom = (g, id) => esc(eq(g, id)?.nom || ''), tient = (t, max) => { const l = largeur(t); return l > max ? `<bdi style="font-size:${(max / l).toFixed(3)}em">${esc(t)}</bdi>` : esc(t); }, grand = (g, id, max = 6.9) => tient(eq(g, id)?.nom || '', max), dit = (g, id, un, ils) => accord(eq(g, id)?.nom, un, ils), rang = (n) => (n === 1 ? '1<sup>re</sup>' : `${n}<sup>e</sup>`);
  const trouve = (e, n = e.trouves) => `trouvé${e.genre === 'fredonne' ? 'e' : ''}${n > 1 ? 's' : ''}`;
  const nombreSeul = (v) => (Number(v) === 0 ? '<bdi class="t-zero">0</bdi>' : v);
  const signe = (g, id, c = '') => `<i class="t-signe ${c}" style="${teinte(eq(g, id))}">${dessin(id)}</i>`, signes = (g, l) => l.map((id) => signe(g, id)).join(''), taille = (t, a = 44, b = 80, c = 120) => { const n = String(t || '').length; return n < a ? 'g1' : n < b ? 'g2' : n < c ? 'g3' : 'g4'; };
  const points = (i, n) => (n > 1 && n < 15 ? `<span class="t-pas" aria-label="Question ${i + 1} sur ${n}">${Array.from({ length: n }, (_, k) => `<u class="${k < i ? 'fait' : k === i ? 'ici' : ''}"></u>`).join('')}</span>` : '');
  const tete = (g, i, n) => `<header class="t-tete" data-k="tete"><i>${g.manche.icone}</i><b>${esc(g.manche.nom)}</b>${points(i ?? 0, n ?? 0)}${g.manche.double ? '<em>Points doublés</em>' : ''}</header>`;
  const chrono = (g, c = '') => (g.reste != null && CHRONOS.has(g.ep?.etape) ? `<div class="t-chrono ${c}" data-k="chrono"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle class="tour" cx="50" cy="50" r="43" pathLength="100"/></svg><b></b></div>` : g.ep?.etape === 'verrou' || g.ep?.etape === 'd-verrou' ? `<div class="t-stop ${c}" data-k="stop">Stop !</div>` : '');
  const question = (g, c = '', texte = g.ep.question) => `<div class="t-q ${taille(texte)} ${c}" data-k="q"><h2>${typo(texte)}</h2></div>`;
  const valeur = (t) => { const l = largeur(t); return l > 6.1 ? `style="font-size:${(51 / l).toFixed(2)}em"` : ''; };
  const fini = (e) => e.etape === 'devoile' || e.etape === 'd-devoile';
  const duo = (t) => { const [a, ...b] = String(t || '').split(' · '); return { a, b: b.join(', ') }; };

  // ═══ Quatre réponses ═══ au dévoilement, le signe de chaque équipe se pose sur la réponse qu'elle a choisie
  function tuiles(g, l, { bonne, res = [], c = '', quand = '' } = {}) {
    const long = Math.max(...l.map((t) => String(t).length)), T = long <= 11 ? 'l1' : long <= 22 ? 'l2' : long <= 40 ? 'l3' : 'l4', f = bonne !== undefined;
    return `<div class="t-choix n${l.length} ${T} ${c}" data-k="choix">${l.map((t, i) => `<div class="t-rep ${f ? (i === bonne ? 'bon' : 'non') : ''} ${quand}" style="--i:${i}" ${quand ? `data-s="tuile,${150 + i * 100}"` : ''}><b>${f && i === bonne ? COCHE : LETTRES[i]}</b><span>${typo(t)}</span>${f ? `<i class="t-qui">${res.filter((r) => r.v === i).map((r) => signe(g, r.id)).join('')}</i>` : ''}</div>`).join('')}</div>`;
  }
  const sourcer = (t) => typo(/^(Photo|Enregistrement|Prix|Vente|Sondage|Étude|Enquête|Baromètre|Compt|Entrées|À vol|Règlement|Mesure|Fréquentation|Classement)/.test(t) ? t : `Source : ${t}`);
  const credits = (e) => (fini(e) && e.source ? `<p class="t-source" data-k="source">${sourcer(e.source)}</p>` : '');
  const musical = (m) => !!m && (m.url || m.air || m.dj || m.local != null);
  function choix(g, avant = tete(g, g.ep.i, g.ep.n)) {
    const e = g.ep, m = e.media, f = fini(e), quand = OUVERTS.has(e.etape) ? 'entre' : '', o = { bonne: e.bonne, res: e.res || [], quand };
    if (m?.image || (f && m?.scene)) {                                   // une image à gauche, les réponses à droite
      return `${avant}${chrono(g)}${e.chute && e.etape === 'ouvert' ? `<div class="t-vaut" data-k="vaut"><b data-vaut="${e.chute}"></b><span>points</span></div>` : ''}<div class="t-photo" data-k="photo">${m.image ? '<canvas data-photo></canvas>' : etagere(m.scene, { vise: m.vise, petit: true })}</div><div class="t-q cote ${taille(e.question, 22, 40, 64)}" data-k="q"><h2>${typo(e.question)}</h2></div>${e.choix ? tuiles(g, e.choix, { ...o, c: 'cote' }) : ''}${e.attend ? '<p class="t-aide" data-k="aide">La photo arrive…</p>' : ''}${f && e.info ? `<p class="t-info cote" data-k="info">${typo(e.info)}</p>` : ''}${credits(e)}`;
    }
    const t = duo(e.titre), centre = e.etape === 'pose' && !musical(m);
    return `${avant}${chrono(g)}${question(g, musical(m) ? 'haute' : centre ? 'centre' : quand ? 'monte' : '')}${musical(m) ? (f ? `<div class="t-morceau" data-k="morceau"><h3>${typo(t.a)}</h3>${t.b ? `<p>${typo(t.b)}</p>` : ''}${e.info ? `<small>${typo(e.info)}</small>` : ''}</div>` : `<div class="t-barres ${e.etape}" data-k="barres" data-barres>${'<u></u>'.repeat(33)}${e.etape === 'pose' ? `<p>${m.dj ? 'La musique arrive…' : 'Écoutez bien…'}</p>` : ''}</div>`) : f && (e.info || e.titre) ? `<p class="t-info" data-k="info">${typo(e.info || e.titre)}</p>` : ''}${e.choix ? tuiles(g, e.choix, o) : ''}${credits(e)}`;
  }

  // ═══ Un nombre à trouver ═══ (Le Juste Prix, Au plus proche, départage)
  const ecrire = (e, v) => (v == null ? '—' : e.an ? String(v) : fr(v)), unite = (e) => (e.an ? '' : esc(e.unite || ''));
  function lignes(g, e, debut) {
    const l = e.res || [], n = l.length; return `<div class="t-lignes" data-k="lignes">${l.map((r, k) => [r, QUAND.ligne(n, k, r.ok, debut)]).map(([r, t]) => `<div class="t-ligne ${String(r.v).length > 8 ? 'long' : ''} ${r.ok ? 'bon' : ''} ${r.trop ? 'trop' : ''}" data-s="${r.ok ? 'bon' : 'ligne'}:${r.id},${Math.round(t * 1000)}" style="${teinte(eq(g, r.id))};--d:${t.toFixed(2)}s">${dessin(r.id)}<b>${ecrire(e, r.v)}<small>${unite(e)}</small></b><span>${r.trop ? 'trop haut' : r.exact ? 'Pile !' : ''}</span>${r.pts ? `<em>+${fr(r.pts)}</em>` : ''}</div>`).join('') || '<p>Aucune réponse cette fois.</p>'}</div>`;
  }
  function objets(m) { const l = m.caddie, prix = l[0].prix; return `<div class="t-caddie n${l.length} ${prix ? 'prix' : ''}" data-k="visuel">${l.map((x, i) => `<div style="--i:${i}"><i>${esc(x.emoji)}</i><span>${typo(x.nom)}</span>${x.prix ? `<b data-s="point,${350 + i * 380}">${esc(x.prix)}</b>` : ''}</div>`).join('')}</div>`; }
  function nombre(g, avant = tete(g, g.ep.i, g.ep.n)) {
    const e = g.ep, m = e.media || {}, f = fini(e), q = String(e.question || ''), visuel = m.caddie ? objets(m) : m.bocal ? `<canvas class="t-bocal" data-k="visuel" data-bocal="${m.bocal},${m.graine}" width="900" height="1000"></canvas>` : m.emoji || m.icone ? `<div class="t-objet" data-k="visuel"><i>${esc(m.emoji || m.icone)}</i></div>` : '';
    if (!f) return `${avant}${chrono(g)}${m.objet ? `<div class="t-produit ${taille(q, 24, 44, 64)}" data-k="produit">${visuel}<div><h2>${typo(q)}</h2><p>${typo(e.aide)}</p></div></div>` : `${question(g, `${m.caddie || m.bocal ? 'haute' : ''} ${visuel ? '' : 'centre'}`)}${visuel}`}${OUVERTS.has(e.etape) ? `<p class="t-aide ${e.plafond ? 'attention' : ''}" data-k="aide">${e.plafond ? 'Le plus proche, sans dépasser !' : 'Le plus proche gagne.'}</p>` : ''}`;
    const vrai = e.exact && m.caddie ? e.exact : e.exact || `${ecrire(e, e.reponse)}${e.an ? '' : ` ${unite(e)}`}`, d = QUAND.nombre(m.caddie?.length);
    return `${avant}<div class="t-gauche ${m.caddie ? 'caddie' : ''}" data-k="gauche">${m.caddie ? objets(m) : `<h2 class="${taille(q, 40, 70, 110)}">${typo(q)}</h2>${visuel}`}<div class="t-vrai" style="--d:${d}s" data-s="vrai,${Math.round(d * 1000)}"><b ${valeur(vrai)} data-compte="${Number.isFinite(e.reponse) ? `${e.reponse},${Math.round(d * 1000)},${e.an ? 1 : 0}` : ''}">${esc(vrai)}</b>${e.info ? `<p>${typo(e.info)}</p>` : ''}</div></div>${lignes(g, e, d + 1.5)}${credits(e)}`;
  }

  // ═══ Mémoire flash ═══
  function etagere(S, { vise, petit } = {}) { return `<div class="t-etagere r${S.rangs} ${petit ? 'petit' : ''} ${vise ? 'montre' : ''}" style="--p:${S.places};--r:${S.rangs}">${Array.from({ length: S.rangs }, (_, r) => `<div class="t-planche">${S.objets.map((o, i) => (o.r === r ? `<i class="${vise?.includes(i) ? 'vise' : ''}" style="--i:${i}">${dessiner(o.o, TEINTES[o.c])}</i>` : '')).join('')}</div>`).join('')}</div>`; }
  function regard(g) {
    const e = g.ep, M = tete(g, e.i, e.n); if (e.etape === 'pret') return `${M}<div class="t-grand" data-k="grand"><h1>${e.objets} objets</h1><p>Vous avez 10 secondes pour tout retenir.</p><div class="t-trois"><u data-s="tic,1200">3</u><u data-s="tic,2200">2</u><u data-s="tic,3200">1</u></div></div>`;
    return `${e.etape === 'regard' ? chrono(g, 'bas') : ''}<div class="t-meuble" data-k="meuble">${etagere(e.media.scene)}</div>${e.etape === 'noir' ? '<div class="t-rideau" data-k="rideau"><h1>C\'est fini !</h1><p>Et maintenant, de mémoire…</p></div>' : ''}`;
  }

  // ═══ Chaque équipe passe à son tour ═══ mime, chanson fredonnée, imitation
  const VERBES = { mime: ['mime', 'miment'], fredonne: ['fredonne', 'fredonnent'], imite: ['imite', 'imitent'] };
  function passage(g) {
    const e = g.ep, x = eq(g, e.equipe), style = teinte(x), [un, ils] = VERBES[e.genre], M = tete(g, e.k, e.n), qui = `<div class="t-equipe" data-k="equipe" style="${style}">${dessin(x.id)}<b>${grand(g, x.id)}</b></div>`;
    if (e.etape === 'categorie') return `${M}${chrono(g)}${qui}<p class="t-sous" data-k="sous">Choisissez une catégorie sur votre téléphone</p><div class="t-cats" data-k="cats">${e.cats.map((c, i) => `<div style="--i:${i}"><i>${esc(c.icone)}</i><b>${esc(c.nom)}</b></div>`).join('')}</div>`;
    if (e.etape === 'pret') return `${M}${qui}<div class="t-consigne" data-k="consigne">${e.cat ? `<p class="t-cat">${esc(e.cat.icone)} ${esc(e.cat.nom)}</p>` : ''}<h2>${e.genre === 'mime' ? 'Qui va mimer ?' : e.genre === 'fredonne' ? 'Qui va fredonner ?' : 'Qui va imiter ?'}</h2><p>${e.genre === 'mime' ? 'Cette personne se place devant la télé, le téléphone à la main. Aucun mot, aucun bruit.' : e.genre === 'fredonne' ? 'Cette personne prend le téléphone et fredonne sans les paroles.' : 'Cette personne prend le téléphone et découvre son personnage.'}</p></div>`;
    if (e.genre === 'imite') {
      const s = e.sujet || {}, notes = e.etape === 'bilan' ? e.notes : null, la = Array.isArray(e.notes) ? e.notes : [], autres = g.equipes.filter((y) => y.joue && y.id !== e.equipe), m = e.passes.at(-1)?.v;
      return `${M}${chrono(g)}<div class="t-perso ${e.etape} ${String(s.t || '').length > 26 ? 'g2' : ''}" data-k="perso">${e.etape === 'bilan' ? '' : `<p>${esc(x.nom)} ${accord(x.nom, un, ils)}</p>`}<h1>${typo(s.t || '')}</h1>${e.etape === 'jeu' ? `<p>${typo(s.d || '')}</p>` : ''}</div>${e.etape === 'jeu' ? '' : `<div class="t-notes" data-k="notes">${autres.map((y, i) => `<div class="${notes ? 'tourne' : la.includes(y.id) ? 'la' : ''}" style="${teinte(y)};--i:${i}" ${notes ? `data-s="carte,${200 + i * 450}"` : ''}>${dessin(y.id)}<b>${notes ? notes[y.id] ?? '—' : la.includes(y.id) ? COCHE : '?'}</b></div>`).join('')}</div>`}${e.etape === 'note' ? '<p class="t-aide" data-k="aide">Notez sur 10 avec votre téléphone</p>' : e.etape === 'bilan' ? `<div class="t-moyenne" data-k="moyenne" data-s="bon:${e.equipe},${QUAND.moyenne * 1000}"><b>${fr(m ?? 0)}</b><span>sur 10</span></div>` : ''}`;
    }
    const mots = (e.etape === 'bilan' ? e.fait : [...e.fait].reverse()).map((y) => `<span class="${y.ok ? 'ok' : 'non'}">${y.ok ? COCHE : CROIX}${typo(y.t)}</span>`).join('');
    if (e.etape === 'bilan') return `${M}${qui}<div class="t-bilan" data-k="bilan"><b>${nombreSeul(e.trouves)}</b><span>${trouve(e)} !</span></div><div class="t-mots centre" data-k="mots">${mots || '<p>Ce sera pour la prochaine fois.</p>'}</div>`;
    return `${M}${qui}${chrono(g, 'geant')}<div class="t-compteur" data-k="compteur"><b class="tape">${nombreSeul(e.trouves)}</b><span>${trouve(e)}</span></div><div class="t-mots" data-k="mots">${mots}</div>`;
  }

  // ═══ Le Buzzer ═══
  function buzzer(g) {
    const e = g.ep, M = tete(g, e.i, e.n), r = e.resultat, Q = question(g, e.etape === 'pose' ? 'centre' : e.etape === 'ouvert' && !e.bloques.length ? 'monte' : '');
    if (e.etape === 'pose') return `${M}${Q}`; if (e.etape === 'ouvert') return `${M}${chrono(g)}${Q}<div class="t-champignon" data-k="champignon"><i></i><p>${e.bloques.length ? 'Aux autres équipes !' : 'Buzzez !'}</p></div>`;
    if (e.etape === 'devoile') return `${M}${Q}<div class="t-reponse" data-k="reponse"><p>La réponse</p><h1 class="${taille(e.reponse, 24, 40, 70)}">${typo(e.reponse)}</h1>${r ? `<div class="t-equipe petite" style="${teinte(eq(g, r.id))}">${dessin(r.id)}<b>${grand(g, r.id)}</b><em>+10</em></div>` : '<p>Personne n\'a trouvé.</p>'}</div>`;
    const id = e.main || r?.id, rate = e.etape === 'rate'; return `${M}${rate ? '' : chrono(g)}${Q}<div class="t-main ${rate ? 'rate' : ''}" data-k="main" style="${teinte(eq(g, id))}">${dessin(id)}<b>${grand(g, id, 9)}</b><span>${rate ? 'Faux !' : e.oral ? 'Répondez à voix haute !' : 'Répondez sur le téléphone !'}</span></div>`;
  }

  // ═══ La Réponse populaire ═══ un tableau qui se retourne, case par case
  function populaire(g) {
    const e = g.ep, M = tete(g, e.i, e.n), Q = question(g, e.etape === 'pose' ? 'centre' : 'haute'), source = `<p class="t-source" data-k="source">${sourcer(e.source)}</p>`, tout = ['reste', 'devoile'].includes(e.etape);
    if (e.etape === 'pose') return `${M}${Q}${e.oral ? '' : '<p class="t-aide" data-k="aide">Misez sur la réponse la plus citée.</p>'}`;
    if (!e.oral && !tout) return `${M}${chrono(g)}${Q}${tuiles(g, e.choix.map((c) => c.t), { quand: e.etape === 'ouvert' ? 'entre' : '', c: 'six' })}${source}`;
    const n = e.cases.length, fermees = e.cases.map((c, i) => i).filter((i) => !tout || e.cases[i].par == null), ordre = (i) => fermees.length - 1 - fermees.indexOf(i), d = e.dernier;
    const cases = e.cases.map((c, i) => { const par = c && (c.par ? [c.par] : (e.res || []).filter((r) => e.choix?.[0] && r.v === i).map((r) => r.id)), retard = tout && fermees.includes(i); return c ? `<div class="t-case ouverte ${retard || d?.i === i ? 'retourne' : ''}" data-k="case${i}" ${retard ? `data-s="carte,${Math.round(QUAND.carte(ordre(i), e.pas) * 1000)}"` : ''} style="--d:${retard ? ((ordre(i) * e.pas) / 1000).toFixed(2) : 0}s"><u>${i + 1}</u><b>${i + 1}</b><span>${typo(c.t)}</span><em>${fr(c.v)}${e.unite === '%' ? '\u00a0%' : /^million/.test(e.unite) ? '\u00a0M' : ''}</em>${par.length ? `<i class="t-qui">${signes(g, par)}</i>` : ''}</div>` : `<div class="t-case" data-k="case${i}"><u>${i + 1}</u></div>`; }).join('');
    const bas = e.etape === 'tour' ? `<div class="t-main bas" data-k="main" style="${teinte(eq(g, e.tour))}">${dessin(e.tour)}<b>${grand(g, e.tour)}</b><span>à vous !</span></div>` : e.etape === 'croix' ? `<div class="t-main bas rate" data-k="main" style="${teinte(eq(g, d.id))}">${dessin(d.id)}<b>${grand(g, d.id)}</b><span>Pas au tableau !</span></div>` : e.etape === 'retourne' ? `<div class="t-main bas bravo" data-k="main" style="${teinte(eq(g, d.id))}">${dessin(d.id)}<b>${grand(g, d.id)}</b><em>+${d.pts}</em></div>` : '';
    return `${M}${chrono(g)}${Q}<div class="t-tableau n${n}" data-k="tableau" data-fils>${cases}</div>${bas}${source}`;
  }

  // ═══ Le Grand Duel ═══
  const cote = (g, id, v, c) => `<div class="t-cote ${c}" style="${teinte(eq(g, id))}">${dessin(id)}<b>${grand(g, id)}</b>${v == null ? '' : `<em>${nombreSeul(v)}</em>`}</div>`;
  function finale(g) {
    const e = g.ep;
    if (e.etape?.startsWith('d-')) { const M = `<header class="t-tete" data-k="tete"><i>⚖️</i><b>Départage</b></header>`; return fini(e) ? `${M}<div class="t-gauche" data-k="gauche"><h2 class="${taille(e.question, 40, 70, 110)}">${typo(e.question)}</h2><div class="t-vrai" style="--d:.5s" data-s="vrai,500"><b ${valeur(`${ecrire(e, e.reponse)} ${e.an ? '' : e.unite || ''}`.trim())} data-compte="${e.reponse},500,${e.an ? 1 : 0}">${ecrire(e, e.reponse)} ${unite(e)}</b></div><p class="t-duo" style="--d:${(2.6 + e.res.length * 0.5).toFixed(1)}s">${e.res.filter((r) => r.ok).map((r) => `<span>${nom(g, r.id)}</span>`).join(' et ')} en finale !</p></div>${lignes(g, { ...e, res: e.res.map((r) => ({ ...r, pts: 0 })) }, 2)}${credits(e)}` : `${M}${chrono(g)}${question(g, 'centre')}<div class="t-egaux" data-k="egaux">${signes(g, e.departage.egaux)}</div>`; }
    const [a, b] = e.duel, H = `<header class="t-duel" data-k="duel">${cote(g, a, e.score?.[a] ?? 0, 'a')}${cote(g, b, e.score?.[b] ?? 0, 'b')}</header>`;
    if (e.etape === 'prono') { const paris = (id) => Object.entries(e.pronos).filter(([, v]) => v === id).map(([k]) => k), autres = g.equipes.some((x) => x.joue && !e.duel.includes(x.id)); return `${chrono(g)}<h1 class="t-titre" data-k="titre">${autres ? 'Qui va gagner ?' : 'Prêts pour le duel ?'}</h1><div class="t-face" data-k="face">${[a, b].map((id, i) => `<div class="${i ? 'b' : 'a'}" style="${teinte(eq(g, id))}">${dessin(id)}<b>${grand(g, id)}</b>${e.avantage === id ? '<small>En tête : 1 segment d\'avance</small>' : ''}<p>${signes(g, paris(id))}</p></div>`).join('')}</div>${autres ? '<p class="t-aide" data-k="aide">Les autres équipes parient sur leur téléphone : 20 points à gagner.</p>' : ''}`; }
    if (e.etape === 'victoire') return `<div class="t-vainqueur" data-k="vainqueur" style="${teinte(eq(g, e.vainqueur))}">${dessin(e.vainqueur)}<h1>${grand(g, e.vainqueur)}</h1><p>${dit(g, e.vainqueur, 'gagne', 'gagnent')} la Battle !</p></div>`;
    const drap = e.mort ? '<em class="mort">Mort subite</em>' : e.or ? '<em>Question en or : tout compte double</em>' : ''; return `<div class="t-finale ${e.media?.image ? 'image' : ''}" data-k="fond"></div>${choix(g, `${H}<p class="t-theme ${e.or ? 'or' : ''}" data-k="theme">${drap || `${e.icone} ${esc(e.theme)}`}</p>`)}`;
  }

  // ═══ Entre les épreuves ═══
  const qr = (S) => `<img src="/api/qr?u=${encodeURIComponent(`${location.origin}/?battle=${S.code}`)}" alt="QR code pour rejoindre l'émission">`;
  function accueil(S, g) {
    const n = g.equipes.filter((e) => e.la).length, suite = n >= 2 ? '<button data-ordre="lancer" class="t-bouton">Lancer l\'émission</button>' : ''; return `<div class="t-accueil" data-k="accueil"><h1>La Battle<br>des équipes</h1><p>${g.programme.length} épreuves, puis la finale.<br>Environ ${g.minutes} minutes.</p><div class="t-icones">${g.programme.map((x) => `<i title="${esc(x.nom)}">${x.icone}</i>`).join('')}</div></div><div class="t-carre" data-k="qr">${qr(S)}</div><div class="t-inviter" data-k="inviter"><h2>Un seul téléphone par équipe</h2><p>Visez ce carré avec l'appareil photo, puis choisissez votre couleur.</p><p class="code">Sans appareil photo, entrez ce code sur<br>${esc(location.host)}</p><strong>${esc(S.code)}</strong></div><div class="t-depart" data-k="depart"><button data-ordre="menu" class="t-bouton doux">Programme</button>${suite || `<p>${n ? 'Encore une équipe et on peut commencer.' : 'Les pupitres vous attendent !'}</p>`}<button data-ordre="musiques" class="t-bouton doux">Vos musiques${g.musiques ? ` (${g.musiques})` : ''}</button></div>`;
  }
  const generique = () => '<div class="t-logo" data-k="logo"><h1><span>La Battle</span><span>des équipes</span></h1></div>';
  function annonce(g) {
    const M = g.manche, e = g.ep; if (M.finale) { const d = e.duel, dep = e.departage; return d ? `<h1 class="t-titre" data-k="titre">${esc(M.nom)}</h1><div class="t-face" data-k="face">${d.map((id, i) => `<div class="${i ? 'b' : 'a'}" style="${teinte(eq(g, id))}">${dessin(id)}<b>${grand(g, id)}</b></div>`).join('')}<u>contre</u></div><ol class="t-regles duel" data-k="regles">${M.regles.map((r, i) => `<li style="--i:${i}">${typo(r)}</li>`).join('')}</ol>` : `<h1 class="t-titre" data-k="titre">Égalité !</h1><div class="t-egaux grand" data-k="egaux">${dep.egaux.map((id) => `<div style="${teinte(eq(g, id))}">${dessin(id)}<b>${grand(g, id, [6.9, 6.9, 6.9, 6.2, 4.8][dep.egaux.length - 1])}</b></div>`).join('')}</div><p class="t-aide" data-k="aide">${dep.surs.length ? `${nom(g, dep.surs[0])} ${dit(g, dep.surs[0], 'est', 'sont')} en finale. ` : ''}Une question pour choisir ${dep.places > 1 ? 'les deux finalistes' : 'l\'autre finaliste'}.</p>`; }
    const jokers = g.equipes.filter((x) => x.joue && x.x2).map((x) => x.id), libres = g.equipes.some((x) => x.joue && x.joker);
    return `<div class="t-annonce" data-k="annonce"><div class="t-disque"><i>${M.icone}</i></div><p>Manche ${g.n + 1} sur ${g.total}</p><h1>${tient(M.nom, 6.75)}</h1><h3>${typo(M.accroche)}</h3><ol class="t-regles">${M.regles.map((r, i) => `<li style="--i:${i}"><b>${i + 1}</b>${typo(r)}</li>`).join('')}</ol></div>${M.double ? '<div class="t-joker double" data-k="joker"><b>×2</b><span>Dernière manche avant la finale : points doublés !</span></div>' : libres || jokers.length ? `<div class="t-joker" data-k="joker"><b>×2</b><span>${jokers.length ? 'Joker joué par' : 'Joker : doublez vos points sur cette manche. C\'est maintenant, sur le téléphone !'}</span>${signes(g, jokers)}</div>` : ''}`;
  }
  const DETAILS = { mime: (v) => `${fr(v)} trouvé${v > 1 ? 's' : ''}`, fredonne: (v) => `${fr(v)} trouvée${v > 1 ? 's' : ''}`, imitateur: (v) => `${fr(v)} sur 10` };
  function resultat(g) { const l = g.gains, n = l.length; return `<h1 class="t-titre" data-k="titre">${g.manche.icone} ${esc(g.manche.nom)}</h1><div class="t-table n${n}" data-k="table">${l.map((x, k) => [x, QUAND.rang(n, k, x.rang === 1)]).map(([x, t]) => `<div class="t-rang ${x.rang === 1 && x.pts > 0 ? 'premier' : ''}" data-s="${x.rang === 1 && x.pts > 0 ? 'premier' : 'ligne'}:${x.id},${Math.round(t * 1000)}" style="${teinte(eq(g, x.id))};--d:${t.toFixed(2)}s"><b>${rang(x.rang)}</b>${dessin(x.id)}<span>${grand(g, x.id, 8.5)}</span><small>${(DETAILS[g.manche.id] || ((v) => `${fr(v)} point${v > 1 ? 's' : ''} marqué${v > 1 ? 's' : ''}`))(x.pts)}</small>${x.fois > 1 ? '<u>×2</u>' : ''}<strong>+${fr(x.gain)}</strong></div>`).join('')}</div>`; }
  const classement = (g) => { const suite = g.programme?.[g.n + 1]; return `<div class="t-classement" data-k="classement"><h1>Classement général</h1>${g.phase === 'classement' ? `<p>Ensuite : ${suite ? `${suite.icone} ${esc(suite.nom)}` : 'la finale !'}</p>` : ''}</div>`; };
  const fin = (g) => `<h1 class="t-titre" data-k="titre">${tient(`${eq(g, g.gagnant)?.nom || ''} ${dit(g, g.gagnant, 'gagne', 'gagnent')} la Battle !`, 15.2)}</h1><div class="t-table n${g.final.length}" data-k="table">${g.final.map((x, k) => `<div class="t-rang ${k ? '' : 'premier'}" style="${teinte(eq(g, x.id))};--d:${(0.3 + (g.final.length - 1 - k) * 0.3).toFixed(2)}s"><b>${k ? rang(k + 1) : '🏆'}</b>${dessin(x.id)}<span>${grand(g, x.id, 8.5)}</span><small>${k ? (k === 1 ? 'finaliste' : '') : 'gagne la finale'}</small><strong>${fr(x.points)}</strong></div>`).join('')}</div>`;
  const reprise = (S, g) => `<div class="t-accueil" data-k="accueil"><h1>L'émission<br>reprend !</h1><p>Vos équipes et vos points sont gardés. Rouvrez la page sur vos téléphones.</p></div><div class="t-carre" data-k="qr">${qr(S)}</div><div class="t-inviter" data-k="inviter"><h2>Téléphone perdu ?</h2><p>Visez ce carré avec un autre téléphone et choisissez votre équipe.</p><strong>${esc(S.code)}</strong></div>${g.equipes.some((e) => e.la) ? '<div class="t-depart" data-k="depart"><button data-ordre="suite" class="t-bouton">Reprendre maintenant</button></div>' : ''}`;

  // ═══ L'écran du moment ═══ k : ce qui identifie l'écran (quand il change, le volet de lumière passe) · h : son contenu
  const TYPES = { choix, nombre, regard, passage, buzzer, populaire, finale };
  function ecran(S, g) {
    const e = g.ep || {}; if (g.voir) return { k: 'voir', h: classement(g) }; switch (g.phase) {
      case 'equipes': return { k: 'equipes', h: accueil(S, g) }; case 'generique': return { k: 'generique', h: generique() }; case 'reprise': return { k: 'reprise', h: reprise(S, g) };
      case 'annonce': return { k: `annonce${g.n}`, h: annonce(g) }; case 'resultat': return { k: `resultat${g.n}`, h: resultat(g) }; case 'classement': return { k: `classement${g.n}`, h: classement(g) }; case 'end': return { k: 'fin', h: fin(g) };
      default: { const q = e.type === 'passage' ? `${e.k}${['categorie', 'pret'].includes(e.etape) ? 'a' : e.etape === 'jeu' ? 'b' : 'c'}` : e.type === 'regard' ? `r${e.manche}` : e.type === 'finale' ? (e.etape.startsWith('d-') ? 'dep' : ['prono', 'victoire'].includes(e.etape) ? e.etape : e.i) : e.i; return { k: `${g.n}.${e.type}.${q}`, h: TYPES[e.type]?.(g) || '' }; }
    }
  }
  return { ecran, qr, typo, nom };
}
const TEINTES = { rouge: '#e8344a', bleu: '#2f7df0', vert: '#22b866', jaune: '#ffc928', rose: '#ff7fc0', violet: '#8b4fe0', orange: '#ff8a1f' };

// ═══ Poser un écran ═══ les blocs identiques restent en place (leurs animations ne repartent pas), les autres sont remplacés
export function poser(el, html, neuf) {
  const m = document.createElement('template'); m.innerHTML = html; const vieux = new Map([...el.children].map((c) => [c.dataset.k, c])), ajoutes = [];
  const suite = [...m.content.children].map((n) => { const v = vieux.get(n.dataset.k); n.source = n.outerHTML; if (v && v.source === n.source) return v; if (v && 'fils' in n.dataset && v.className === n.className) { const s = n.source; ajoutes.push(...poser(v, n.innerHTML)); v.source = s; return v; } ajoutes.push(n); return n; });
  const garde = new Set(suite); for (const c of [...el.children]) if (!garde.has(c)) c.remove(); let ici = el.firstChild; for (const n of suite) { if (n === ici) ici = ici.nextSibling; else el.insertBefore(n, ici); } neuf?.(ajoutes); return ajoutes;
}

// ═══ Le bocal de bonbons ═══ exactement n bonbons, rangés au hasard (même graine : même bocal)
export function dessinerBocal(c, n, graine) {
  const k = c.getContext('2d'), L = c.width, H = c.height; let s = graine + 1; const R = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; k.clearRect(0, 0, L, H);
  const x0 = 70, x1 = L - 70, y0 = 190, y1 = H - 40, r0 = 110, verre = () => { k.beginPath(); k.moveTo(190, 120); k.lineTo(L - 190, 120); k.bezierCurveTo(L - 190, 170, x1, 180, x1, 300); k.lineTo(x1, y1 - r0); k.quadraticCurveTo(x1, y1, x1 - r0, y1); k.lineTo(x0 + r0, y1); k.quadraticCurveTo(x0, y1, x0, y1 - r0); k.lineTo(x0, 300); k.bezierCurveTo(x0, 180, 190, 170, 190, 120); k.closePath(); };
  verre(); k.fillStyle = 'rgba(214,226,255,.2)'; k.fill(); const couches = n > 110 ? 3 : 2, haut = y0 + (1 - Math.min(1, 0.62 + n / 640)) * 420, aire = (x1 - x0 - 40) * (y1 - 20 - haut), r = Math.min(62, Math.sqrt((aire * couches) / (n * 3.55))), l = [], col = ['#ff3d55', '#2e8dff', '#1fcf7c', '#ffc31a', '#a65cff', '#ff8a1f', '#ff7fc0'];
  for (let c2 = 0; c2 < couches; c2++) { const m = Math.floor(n / couches) + (c2 < n % couches ? 1 : 0), parL = Math.max(1, Math.floor((x1 - x0 - 30) / (r * 2))); let fait = 0; for (let rg = 0; fait < m; rg++) { const nb = Math.min(parL - (rg % 2), m - fait), y = y1 - 18 - r - rg * r * 1.74, marge = y > y1 - r0 ? Math.max(0, r0 - Math.sqrt(Math.max(0, r0 * r0 - (y - (y1 - r0) + r * 0.6) ** 2))) * 0.8 : 0, l0 = x0 + 15 + marge + r, l1 = x1 - 15 - marge - r; for (let i = 0; i < nb; i++) l.push({ x: (nb > 1 ? l0 + ((l1 - l0) * (i + (rg % 2 && nb === parL - 1 ? 0.25 : 0))) / (nb - 1 + (rg % 2 && nb === parL - 1 ? 0.5 : 0)) : (l0 + l1) / 2) + (R() - 0.5) * r * 0.5, y: y + (R() - 0.5) * r * 0.45, c2, col: col[Math.floor(R() * col.length)], a: R() * 3.14 }); fait += nb; } }
  k.save(); verre(); k.clip(); for (const b of l) { const f = (b.c2 + 1) / couches; k.save(); k.translate(b.x, b.y); k.rotate(b.a); k.fillStyle = b.col; k.beginPath(); k.arc(0, 0, r * 0.97, 0, 7); k.fill(); k.fillStyle = `rgba(27,17,64,${0.5 * (1 - f) + 0.04})`; k.fill(); k.strokeStyle = 'rgba(27,17,64,.45)'; k.lineWidth = r * 0.09; k.stroke(); k.strokeStyle = 'rgba(255,255,255,.55)'; k.lineWidth = r * 0.17; k.beginPath(); k.arc(0, 0, r * 0.55, 0.4, 2.2); k.stroke(); k.rotate(-b.a); k.fillStyle = 'rgba(255,255,255,.75)'; k.beginPath(); k.ellipse(-r * 0.34, -r * 0.4, r * 0.22, r * 0.13, -0.7, 0, 7); k.fill(); k.restore(); } k.restore();
  const g = k.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(0.12, 'rgba(255,255,255,.04)'); g.addColorStop(0.86, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.26)'); verre(); k.fillStyle = g; k.fill(); k.strokeStyle = 'rgba(240,245,255,.8)'; k.lineWidth = 9; k.stroke(); k.strokeStyle = 'rgba(255,255,255,.7)'; k.lineWidth = 16; k.lineCap = 'round'; k.beginPath(); k.moveTo(x0 + 44, 330); k.lineTo(x0 + 44, 620); k.stroke();
  k.fillStyle = '#ffc933'; k.beginPath(); k.roundRect(168, 34, L - 336, 92, 22); k.fill(); k.fillStyle = 'rgba(122,74,0,.35)'; for (let x = 190; x < L - 190; x += 34) k.fillRect(x, 46, 12, 68); return l.length;
}
