// ─────────────────────────────────────────────────────────────────────────────
// 🥸 Les Infiltrés (4 à 8 joueurs)
// Presque tout le monde reçoit le même mot. Les infiltrés (1, 2 ou 3 selon le nombre
// de joueurs) ont un mot PROCHE… et ne savent pas qu'ils sont infiltrés. Un joueur
// n'a PAS de mot du tout : lui le sait, et doit faire semblant.
// À chaque tour : un indice chacun, puis un vote qui élimine quelqu'un.
//  · les fidèles gagnent quand tous les imposteurs sont éliminés ;
//  · les imposteurs gagnent dès qu'il ne reste plus qu'un fidèle ;
//  · le joueur sans mot, s'il est éliminé, peut voler la victoire en devinant le mot.
// ─────────────────────────────────────────────────────────────────────────────
const { packOption, byPack, shuffle, normalize, gain, applyGains, awards, active, initScores } = require('./_utils');

const PTS = { TEAM: 100, FLAIR: 20, IMPOSTOR: 150, STOLE: 200 };
// Révélations jouées en 3D par les écrans (ms) : une élimination, puis la fin de manche où toutes les cartes se retournent
const DUREE = { out: 7200, fin: 3800 };
const nbInfiltres = (n) => (n >= 8 ? 3 : n >= 6 ? 2 : 1);

// deux mots proches : le sort décide lequel est le vrai
const PAIRS = `café/thé, chat/chien, plage/piscine, pizza/burger, avion/hélicoptère, guitare/violon, lion/tigre, train/métro,
croissant/pain au chocolat, football/rugby, cinéma/théâtre, montagne/colline, stylo/crayon, bière/vin, Noël/anniversaire, roi/président,
vampire/zombie, pirate/viking, sorcière/magicien, fantôme/squelette, dentiste/médecin, pompier/policier, boulanger/pâtissier, coiffeur/esthéticienne,
prof/élève, mariage/fiançailles, hôtel/camping, valise/sac à dos, lunettes/loupe, montre/horloge, bague/collier, chaussette/gant,
écharpe/bonnet, jean/jogging, basket/sandale, robe/jupe, lit/canapé, chaise/tabouret, fourchette/cuillère, couteau/ciseaux,
frigo/congélateur, four/micro-ondes, aspirateur/balai, lave-linge/lave-vaisselle, douche/baignoire, savon/shampoing, brosse à dents/peigne, serviette/drap,
télévision/ordinateur, téléphone/tablette, livre/magazine, journal/dictionnaire, photo/tableau, piano/accordéon, batterie/tambour, trompette/flûte,
tennis/badminton, ski/snowboard, vélo/trottinette, moto/scooter, voiture/camion, bateau/sous-marin, fusée/satellite, bus/tramway,
soleil/lune, étoile/planète, pluie/neige, orage/tornade, rivière/lac, mer/océan, île/désert, forêt/jungle,
rose/tulipe, sapin/palmier, cactus/hérisson, abeille/guêpe, papillon/libellule, araignée/scorpion, fourmi/moustique, escargot/tortue,
requin/dauphin, baleine/orque, pingouin/ours polaire, crocodile/dinosaure, serpent/lézard, girafe/chameau, éléphant/rhinocéros, cheval/âne,
vache/chèvre, poule/canard, aigle/hibou, perroquet/pigeon, lapin/écureuil, souris/hamster, loup/renard, singe/gorille,
pomme/poire, fraise/cerise, citron/orange, banane/ananas, tomate/poivron, carotte/navet, frites/chips, pâtes/riz,
fromage/beurre, raclette/fondue, sushi/kebab, crêpe/gaufre, glace/yaourt, chocolat/caramel, miel/confiture, ketchup/moutarde,
champagne/cidre, cola/limonade, sel/sucre, soupe/salade, barbecue/pique-nique, restaurant/cantine, supermarché/marché, banque/casino,
prison/école, hôpital/pharmacie, château/palais, église/cathédrale, musée/bibliothèque, zoo/cirque, discothèque/concert, karaoké/chorale,
parapluie/parasol, bougie/lampe, miroir/fenêtre, clé/cadenas, ascenseur/escalier, tente/cabane, feu de camp/cheminée, piscine/jacuzzi,
Halloween/carnaval, tatouage/piercing, parfum/déodorant, moustache/barbe, perruque/chapeau, masque/déguisement, robot/extraterrestre, dragon/licorne,
ninja/samouraï, cowboy/shérif, chevalier/gladiateur, princesse/reine, espion/détective, voleur/arnaqueur, avocat/juge, astronaute/pilote,
échecs/dames, poker/loto, puzzle/labyrinthe, toboggan/balançoire, yoga/méditation, boxe/judo, marathon/randonnée, surf/planche à voile,
Paris/Londres, Espagne/Italie, Tour Eiffel/Arc de Triomphe, pyramide/temple, Harry Potter/Gandalf, Batman/Superman, Mario/Sonic, Shrek/Hulk,
Instagram/TikTok, Netflix/YouTube, selfie/vidéo, message/lettre, rêve/cauchemar, amour/amitié, vacances/week-end, secret/mensonge`;
const PAIRS_ANIME = `Naruto/Sasuke, Goku/Vegeta, Luffy/Ace, Zoro/Sanji, Ichigo/Rukia, Tanjiro/Zenitsu, Gojo/Kakashi, Itachi/Madara,
Eren/Livaï, Mikasa/Nezuko, Light Yagami/Lelouch, L/Near, Gon/Kirua, Hisoka/Kurapika, Saitama/All Might, Deku/Bakugo,
Pikachu/Évoli, Dracaufeu/Tortank, Sakura/Hinata, Nami/Robin, Chopper/Brook, Shanks/Barbe Blanche, Freezer/Cell, Trunks/Gohan,
Sukuna/Kurama, Megumi/Yuji, Edward Elric/Roy Mustang, Denji/Power, Anya/Totoro, One Piece/Fairy Tail, Naruto (la série)/Bleach, Death Note/Code Geass,
Demon Slayer/Jujutsu Kaisen, Dragon Ball/One Punch Man, Pokémon/Digimon, katana/kunaï, Sharingan/Byakugan, Rasengan/Kamehameha, fruit du démon/boules de cristal, titan/bijuu,
Hokage/roi des pirates, Shinigami/Hollow, manga/anime, cosplay/costume, ramen/onigiri, ninja/samouraï`;
const parse = (t) => t.split(',').map((x) => x.trim().split('/').map((w) => w.trim()));
const { ajoute, cle } = require('./contenu');
const pairId = (p) => p.map(cle).sort().join('/');   // café/thé et thé/café : la même paire
const LIST = ajoute(parse(PAIRS), 'PAIRES', pairId), LIST_ANIME = ajoute(parse(PAIRS_ANIME), 'PAIRES_ANIME', pairId);

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['flair', 'impWins', 'stole']);
  const ids = Object.keys(scores);
  const n = ctx.rounds(3);
  const g = {
    scores, stats, oral: ctx.oral(), round: 0, totalRounds: n, phase: 'intro',
    show: null, nInf: nbInfiltres(ids.length), pairs: ctx.fresh(byPack(ctx, LIST, LIST_ANIME), n), lastBlank: null,
  };
  return g;
}

function newRound(ctx, g) {
  g.round++;
  const ids = Object.keys(g.scores);
  const here = active(ctx, g).map((p) => p.id);
  // rôles : on évite de donner deux fois de suite « sans mot » à la même personne
  const pool = shuffle(ids);
  const blank = pool.find((id) => id !== g.lastBlank && here.includes(id)) || pool[0];
  const infs = pool.filter((id) => id !== blank).slice(0, g.nInf);
  g.lastBlank = blank;
  g.roles = Object.fromEntries(ids.map((id) => [id, id === blank ? 'blank' : infs.includes(id) ? 'inf' : 'ok']));
  const [a, b] = shuffle(g.pairs[g.round - 1]);
  g.word = a; g.near = b;
  g.alive = shuffle(ids);
  g.outs = [];            // [{ pid, role, tour }] dans l'ordre d'élimination
  g.clues = [];
  g.flair = {};           // votes justes de chaque joueur pendant la manche
  g.guess = null; g.result = null; g.tour = 0;
  newTour(ctx, g);
}

function newTour(ctx, g) {
  g.tour++;
  const o = g.alive;
  if (g.tour > 1) o.push(o.shift());
  // le joueur sans mot ne parle jamais en premier (sinon il est perdu d'avance)
  if (g.roles[o[0]] === 'blank') [o[0], o[1]] = [o[1], o[0]];
  g.order = [...o];
  g.turn = 0;
  g.votes = {};
  g.among = null;         // égalité : on revote seulement entre les ex æquo
  g.firstVotes = null;    // les voix du 1er vote, montrées pendant le second
  g.early = false;        // l'hôte a demandé à compter alors qu'il manquait des votes
  g.lastOut = null;
  g.phase = 'clues';
  skipAbsent(ctx, g);
}

const speaker = (g) => g.order[g.turn];
function nextTurn(g) { g.turn++; if (g.turn >= g.order.length) g.phase = 'vote'; }
function skipAbsent(ctx, g) {
  const here = new Set(active(ctx, g).map((p) => p.id));
  while (g.phase === 'clues' && !here.has(speaker(g))) nextTurn(g);
}
const voters = (ctx, g) => active(ctx, g).filter((p) => g.alive.includes(p.id));

function tally(ctx, g) {
  const counts = {};
  for (const t of Object.values(g.votes)) counts[t] = (counts[t] || 0) + 1;
  const max = Math.max(...Object.values(counts));
  let top = Object.keys(counts).filter((id) => counts[id] === max);
  if (top.length > 1) {
    if (!g.among) { g.among = top; g.firstVotes = g.votes; g.votes = {}; g.early = false; return; }   // vraie égalité : second vote
    top = [shuffle(top)[0]];                                  // encore égalité : le sort tranche
    g.drawn = true;
  } else g.drawn = false;
  const pid = top[0], role = g.roles[pid];
  if (role !== 'ok') for (const [v, t] of Object.entries(g.votes)) if (t === pid && g.roles[v] === 'ok') g.flair[v] = (g.flair[v] || 0) + 1;
  g.alive = g.alive.filter((id) => id !== pid);
  g.lastOut = { pid, role, tour: g.tour, votes: { ...g.votes }, drawn: g.drawn, second: !!g.among };
  g.outs.push({ pid, role, tour: g.tour });
  g.show = { n: (g.show?.n || 0) + 1, out: DUREE.out, fin: 0, at: Date.now() };
  if (role === 'blank' && ctx.player(pid)?.connected) g.phase = 'guess';
  else afterOut(ctx, g);
}

function afterOut(ctx, g) {
  const left = (r) => g.alive.filter((id) => g.roles[id] === r).length;
  if (left('inf') + left('blank') === 0) finishRound(ctx, g, 'ok');
  else if (left('ok') <= 1) finishRound(ctx, g, 'imp');
  else g.phase = 'out';
}

function finishRound(ctx, g, winner) {
  const gains = {};
  for (const [id, n] of Object.entries(g.flair)) { gain(gains, id, n * PTS.FLAIR, `${n} imposteur${n > 1 ? 's' : ''} bien flairé${n > 1 ? 's' : ''} 👃`); g.stats[id].flair += n; }
  const blank = Object.keys(g.roles).find((id) => g.roles[id] === 'blank');
  if (winner === 'blank') { gain(gains, blank, PTS.STOLE, 'Sans mot… mais l\'a deviné ! 🧠'); g.stats[blank].stole++; }
  for (const [id, role] of Object.entries(g.roles)) {
    if (winner === 'ok' && role === 'ok') gain(gains, id, PTS.TEAM, 'Tous les imposteurs sont éliminés 🎉');
    // les infiltrés gagnent ensemble ; le joueur sans mot seulement s'il a tenu jusqu'au bout
    if (winner === 'imp' && (role === 'inf' || (role === 'blank' && g.alive.includes(id)))) { gain(gains, id, PTS.IMPOSTOR, 'Victoire des imposteurs 🥸'); g.stats[id].impWins++; }
  }
  applyGains(g.scores, gains);
  g.result = { winner, gains };
  g.phase = 'reveal';
  // dernier vote : la fin de manche s'enchaîne ; mot proposé après coup : elle se joue seule
  if (g.show && Date.now() - g.show.at < 500) g.show.fin = DUREE.fin;
  else g.show = { n: (g.show?.n || 0) + 1, out: 0, fin: DUREE.fin, at: Date.now() };
}

function autoAdvance(ctx, g) {
  if (g.phase === 'clues') skipAbsent(ctx, g);
  if (g.phase === 'vote') {
    const v = voters(ctx, g);
    if (v.length && v.every((p) => p.id in g.votes)) tally(ctx, g);
  }
}

// la bonne réponse : accents, majuscules, articles et petites fautes de frappe tolérés
function sameWord(a, b) {
  const clean = (s) => normalize(String(s).trim().replace(/^(un|une|le|la|les|des|du)\s+/i, '').replace(/^l['’]/i, ''));
  const x = clean(a), y = clean(b);
  if (!x) return false;
  if (x === y) return true;
  if (y.length < 6 || Math.abs(x.length - y.length) > 1) return false;
  let i = 0; while (i < x.length && x[i] === y[i]) i++;
  return x.slice(i + 1) === y.slice(i + 1) || x.slice(i) === y.slice(i + 1) || x.slice(i + 1) === y.slice(i);
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'clue') {
    if (g.phase !== 'clues' || speaker(g) !== pid) return;
    let text = null;                                        // à l'oral : on note juste que c'est dit
    if (!g.oral) {
      text = String(payload || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      if (!text) return { error: 'Écris un indice' };
      if (text.split(' ').length > 3) return { error: 'Trois mots maximum !' };
      const mine = g.roles[pid] === 'ok' ? g.word : g.roles[pid] === 'inf' ? g.near : null;
      if (mine) {
        const w = normalize(mine);
        if (text.split(' ').some((x) => normalize(x) === w) || (w.length >= 4 && normalize(text).includes(w)) || normalize(text) === w) return { error: 'Tu ne peux pas donner ton mot 😅' };
      }
    }
    g.clues.push({ pid, text, tour: g.tour });
    nextTurn(g);
    return autoAdvance(ctx, g);
  }
  if (type === 'vote') {
    if (g.phase !== 'vote' || !g.alive.includes(pid) || payload === pid || !g.alive.includes(payload)) return;
    if (g.among && !g.among.includes(payload)) return;
    g.votes[pid] = payload;
    return autoAdvance(ctx, g);
  }
  if (type === 'guess') {
    if (g.phase !== 'guess' || pid !== g.lastOut.pid) return;
    g.guess = String(payload || '').trim().slice(0, 40);
    if (!g.guess) return { error: 'Écris le mot que tu proposes' };
    return sameWord(g.guess, g.word) ? finishRound(ctx, g, 'blank') : afterOut(ctx, g);
  }
  if (type === 'next' && isHost) {
    // double appui sur « Compter les votes » : le second ne doit pas sauter la révélation qui vient de commencer
    if (g.show && ['guess', 'out', 'reveal'].includes(g.phase) && Date.now() - g.show.at < 1500) return;
    if (g.phase === 'intro') newRound(ctx, g);
    else if (g.phase === 'clues') { nextTurn(g); autoAdvance(ctx, g); }   // passer le tour de quelqu'un
    else if (g.phase === 'vote') {
      if (!Object.keys(g.votes).length) return { error: 'Personne n\'a encore voté' };
      // une égalité provisoire n'est pas une vraie égalité : on attend les votes manquants
      // (un 2e appui force quand même, si quelqu'un ne répond plus)
      const c = {};
      for (const t of Object.values(g.votes)) c[t] = (c[t] || 0) + 1;
      const best = Math.max(...Object.values(c));
      const missing = voters(ctx, g).filter((p) => !(p.id in g.votes)).length;
      if (missing && !g.early && Object.values(c).filter((x) => x === best).length > 1) {
        g.early = true;
        return { error: `Pas encore départagé : il manque ${missing} vote${missing > 1 ? 's' : ''}. Appuie encore pour compter sans attendre.` };
      }
      tally(ctx, g);
    } else if (g.phase === 'guess') afterOut(ctx, g);
    else if (g.phase === 'out') newTour(ctx, g);
    else if (g.phase === 'reveal') {
      if (g.round < g.totalRounds) return newRound(ctx, g);
      g.phase = 'end';
      g.awards = awards(g.stats, [
        ['flair', 'Fin limier', '👃', 'a voté contre le plus d\'imposteurs éliminés'],
        ['impWins', 'Agent double', '🥸', 'a gagné le plus souvent côté imposteurs'],
        ['stole', 'Voleur de mots', '🧠', 'a deviné le mot sans jamais l\'avoir vu'],
      ]);
      ctx.endGame(g.scores);
    }
  }
}

function stateFor(ctx, g, pid) {
  const s = {
    phase: g.phase, round: g.round, totalRounds: g.totalRounds, scores: g.scores, participants: Object.keys(g.scores),
    nInf: g.nInf, oral: g.oral,
  };
  if (g.roles) {
    const role = g.roles[pid];
    Object.assign(s, {
      tour: g.tour, order: g.order, alive: g.alive, outs: g.outs, clues: g.clues,
      speaker: g.phase === 'clues' ? speaker(g) : null,
      // un infiltré voit son mot SANS savoir qu'il est infiltré : on n'envoie jamais son rôle
      myWord: role === 'ok' ? g.word : role === 'inf' ? g.near : null,
      isBlank: role === 'blank', amAlive: g.alive.includes(pid),
      myVote: g.votes[pid] ?? null, among: g.among, firstVotes: g.among ? g.firstVotes : null,
      voted: Object.keys(g.votes).length, needed: voters(ctx, g).length, lastOut: g.lastOut,
    });
    if (g.show) s.show = { n: g.show.n, out: g.show.out, fin: g.show.fin, age: Date.now() - g.show.at };
    if (g.phase === 'out' || g.phase === 'reveal') s.guess = g.guess;
    if (g.phase === 'reveal') Object.assign(s, { roles: g.roles, word: g.word, near: g.near, result: g.result });
  }
  if (g.phase === 'end') s.awards = g.awards;
  return s;
}

module.exports = {
  id: 'infiltres',
  color: '#8f7bff',
  name: 'Les Infiltrés',
  emoji: '🥸',
  tagline: 'Un joueur sans mot, des infiltrés avec un mot proche… et si c\'était toi ?',
  description: 'Presque tout le monde a le même mot. Les infiltrés ont un mot proche sans le savoir, et un joueur n\'a rien du tout. Indices, votes, éliminations !',
  minPlayers: 4,
  maxPlayers: 8,
  duration: '15–20 min',
  oral: true,
  options: [packOption('Café / thé, vampire / zombie, raclette / fondue…', 'Naruto / Sasuke, katana / kunaï…')],
  create,
  onAction,
  onPlayersChanged: autoAdvance,
  stateFor,
  _test: { LIST, LIST_ANIME, nbInfiltres, sameWord },
};
