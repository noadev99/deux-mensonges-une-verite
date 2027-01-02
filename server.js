// ─────────────────────────────────────────────────────────────────────────────
// Plateforme de jeux de soirée — cœur commun
// Gère : salons, joueurs, reconnexion, hôte, choix du jeu, classement de soirée.
// Chaque jeu est un module autonome dans /games (voir games/README.md).
// ─────────────────────────────────────────────────────────────────────────────
const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Server } = require('socket.io');
const GAMES = require('./games');
const { shuffle } = require('./games/_utils');
const TUEUR = require('./games/tueur'); // 🗡️ jeu de fond de la soirée (hors liste des jeux)

const app = express();
const server = http.createServer(app);
// Un téléphone en veille ou sur une autre appli n'est déclaré absent qu'après ~1 min
const io = new Server(server, { pingInterval: 20000, pingTimeout: 40000 });
const MAX_PLAYERS = 16, MAX_LIBRE = 40; // MAX_LIBRE : jeux à entrée libre (la Battle des équipes), où l'on arrive sans pseudo, même en cours de partie
// Numéro de la bouille dessinée côté client (public/js/icons.js → ICONS.avatar)
const AVATARS = Array.from({ length: 16 }, (_, i) => i);
const COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#748ffc', '#da77f2', '#f783ac', '#a9e34b'];

const rooms = new Map();

// ─── Utilitaires ─────────────────────────────────────────────────────────────
function newCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do c = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
  while (rooms.has(c));
  return c;
}

// Bouille choisie par le joueur (dessinée côté client, public/js/perso.js)
const LOOK_KEYS = ['col', 'eyes', 'mouth', 'acc'];
const cleanLook = (l) => Object.fromEntries(LOOK_KEYS.map((k) => {
  const v = l && l[k];
  return [k, Number.isInteger(v) && v >= 0 && v < 64 ? v : Math.floor(Math.random() * 64)];
}));

function newPlayer(room, name, look) {
  const used = new Set([...room.players.values()].map((p) => p.avatar));
  const pool = AVATARS.filter((a) => !used.has(a));
  const list = pool.length ? pool : AVATARS;
  const p = {
    id: crypto.randomUUID(),
    name: name.slice(0, 20),
    avatar: list[Math.floor(Math.random() * list.length)],
    color: COLORS[room.players.size % COLORS.length],
    look: cleanLook(look),
    connected: true,
    socketId: null,
    soiree: 0, // points cumulés sur toute la soirée
  };
  room.players.set(p.id, p);
  return p;
}

function newRoom(code) {
  const r = {
    code: code || newCode(), players: new Map(), hostId: null, phase: 'lobby',
    gameId: catalog[0].id, wantedGame: catalog[0].id, game: null, gameEnded: false, history: [], oral: false, screens: new Set(), options: {}, used: new Map(),
  };
  rooms.set(r.code, r);
  return r;
}

// Jeu à entrée libre en cours, avec sa télé : le salon vit tant que la télé est là, même sans aucun téléphone
const libre = (room) => room.phase === 'playing' && !!GAMES[room.gameId]?.entreeLibre;
const tenu = (room) => libre(room) && room.screens.size > 0;
const connected = (room) => [...room.players.values()].filter((p) => p.connected);

// Retire seulement les joueurs absents depuis plus de 20 min (partis pour de bon)
const GONE_AFTER = 20 * 60 * 1000;
function purgeGone(room) {
  for (const [id, p] of room.players) if (!p.connected && p.leftAt && Date.now() - p.leftAt > GONE_AFTER) room.players.delete(id);
}
// Durée estimée d'un jeu (minutes) : [fixe, par manche] — sert à composer une soirée enchaînée
const EST = {
  'deux-mensonges': [12, 0], 'qui-de-nous': [1, 1], intrus: [1, 2.5], dico: [1, 2.5], chute: [1, 2.5], patate: [1, 1.5],
  classement: [1, 2.5], dessin: [12, 0], note: [3, 2], butin: [1, 1.5], complot: [22, 0], alliances: [14, 0],
  ring: [2, 1.2], image: [1, 2.5], trombi: [2, 3], bolides: [2, 2.5], drapeau: [1, 1.2], demineur: [2, 5], buzzer: [2, 0.6], mime: [3, 6], imitateur: [1, 2],
  infiltres: [1, 5], sondage: [1, 1], etiquette: [1, 0.8], curseur: [1, 1.5], petitbac: [1, 2.5], valise: [8, 0], fredonnette: [1, 1.2], duel: [2, 0.4], samourai: [10, 0], sorciers: [12, 0], petanque: [18, 0], tennis: [12, 0], manoir: [2, 5.5], casse: [2, 6.5], battle: [38, 0], braquage: [8, 0], funambule: [2, 1.5], golf: [3, 5],
};
const estMinutes = (id, rounds) => { const [f, r] = EST[id] || [10, 0]; return Math.round(f + r * rounds); };
const catalog = Object.values(GAMES).map(({ id, name, emoji, color, tagline, description, minPlayers, maxPlayers, duration, oral, options, requiresTv, keyboard, entreeLibre, public: monde }) =>
  ({ id, name, emoji, color, tagline, description, minPlayers, maxPlayers, duration, oral: !!oral, options: options || [], requiresTv: !!requiresTv, keyboard: !!keyboard, libre: !!entreeLibre, monde, est: EST[id] || [10, 0] }));

// Options d'un jeu choisies par l'hôte (ex. thème des questions), avec les valeurs par défaut
function gameOptions(room, gameId = room.gameId) {
  const defs = GAMES[gameId]?.options || [];
  const chosen = room.options[gameId] || {};
  return Object.fromEntries(defs.map((o) => [o.key, chosen[o.key] ?? o.default]));
}
app.get('/api/games', (req, res) => res.json(catalog));
// Numéro de version : l'empreinte des fichiers du site, donc il change à chaque mise à jour.
// Les pages ouvertes avec une ancienne version se rechargent toutes seules.
const { BUILD, page: INDEX, app: APP } = require('./livraison').preparer({ catalog });
const UN_AN = 'public, max-age=31536000, immutable';
app.get(['/', '/index.html'], (req, res) => { res.set('Cache-Control', 'no-store'); res.type('html').send(INDEX); });
// /v/<empreinte>/… : adresse qui change à chaque mise à jour, donc gardée un an par le navigateur sans rien redemander
app.get('/v/:build/app.js', (req, res) => res.set('Cache-Control', req.params.build === BUILD ? UN_AN : 'no-store').type('js').send(APP));
app.use('/v/:build', (req, res, next) => { req.aJour = req.params.build === BUILD; next(); }, express.static(path.join(__dirname, 'public'), { index: false, cacheControl: false, setHeaders: (res) => res.set('Cache-Control', res.req.aJour ? UN_AN : 'no-store') }));
// voix : l'empreinte est dans le nom de chaque fichier, une mise à jour du site ne les fait pas retélécharger
app.use('/voix', express.static(path.join(__dirname, 'public', 'voix'), { index: false, maxAge: '365d', immutable: true }));
// sans numéro de version (vieux navigateurs) : le navigateur vérifie à chaque fois si le fichier a changé
app.use(express.static(path.join(__dirname, 'public'), { index: false, maxAge: 0 }));
// QR code (SVG) pour rejoindre un salon : /api/qr?u=<lien>
const QRCode = require('qrcode');
app.get('/api/qr', async (req, res) => {
  const u = String(req.query.u || '').slice(0, 300);
  if (!u) return res.status(400).end();
  try {
    const svg = await QRCode.toString(u, { type: 'svg', margin: 1, color: { dark: '#1a0f2eff', light: '#ffffffff' } });
    res.set('Cache-Control', 'public, max-age=86400').type('image/svg+xml').send(svg);
  } catch (e) { res.status(500).end(); }
});
// Ping des clients pendant une soirée : empêche l'hébergeur de mettre le serveur en veille
app.get('/api/ping', (req, res) => res.json({ ok: true, rooms: rooms.size }));

const ecouteurs = (room) => (room.screens.size ? [...room.screens] : [...room.players.values()].filter((p) => p.connected && p.socketId).map((p) => p.socketId));
// Contexte passé aux modules de jeu : tout ce dont un jeu a besoin, rien de plus.
function ctx(room) {
  return {
    room,
    player: (id) => room.players.get(id),
    players: () => [...room.players.values()],
    connected: () => connected(room),
    // Le jeu appelle endGame(scores) une fois terminé → points de soirée
    endGame: (scores) => endGame(room, scores),
    oral: () => !!room.oral, // l'hôte a choisi « réponses à l'oral »
    option: (key) => gameOptions(room)[key], // option du jeu choisie par l'hôte
    // nombre de manches : raccourci à 3, 4 ou 5 pendant une soirée enchaînée
    rounds: (n) => (room.marathon && !room.marathon.done ? Math.max(1, Math.min(n, room.marathon.rounds)) : n),
    // fait vibrer le téléphone d'un joueur (jeux en temps réel)
    buzz: (pid, pattern) => { const p = room.players.get(pid); if (p?.connected && p.socketId) io.to(p.socketId).emit('buzz', pattern); },
    // Tire n éléments de list en évitant ceux déjà sortis dans ce salon
    // (on ne retombe pas sur les mêmes questions d'une partie à l'autre)
    fresh: (list, n) => {
      if (!room.used.has(list)) room.used.set(list, new Set());
      const used = room.used.get(list);
      let pool = list.map((_, i) => i).filter((i) => !used.has(i));
      if (pool.length < n) { used.clear(); pool = list.map((_, i) => i); }
      const picked = shuffle(pool).slice(0, n);
      picked.forEach((i) => used.add(i));
      return picked.map((i) => list[i]);
    },
    // Jeu calculé par le serveur : envoie un message en direct à l'écran partagé ou, sans écran, à chaque téléphone.
    // leger : un message perdu n'est pas renvoyé (le suivant le remplace)
    // sauf : joueurs qui ne doivent pas recevoir ce message (un gardien ne voit pas la position des voleurs)
    flux: (nom, msg, leger, sauf) => { const non = sauf?.length ? sauf.map((id) => room.players.get(id)?.socketId) : null; for (const sid of ecouteurs(room)) if (!non || room.screens.has(sid) || !non.includes(sid)) (leger ? io.to(sid).volatile : io.to(sid)).emit(nom, msg); },
    // à l'écran partagé ET à tous les téléphones (jeux où chacun a sa propre vue)
    partout: (nom, msg, leger) => { for (const sid of new Set([...room.screens, ...[...room.players.values()].filter((p) => p.connected && p.socketId).map((p) => p.socketId)])) (leger ? io.to(sid).volatile : io.to(sid)).emit(nom, msg); },
    prive: (pid, nom, msg) => { const p = room.players.get(pid); if (p?.connected && p.socketId) io.to(p.socketId).emit(nom, msg); },   // à un seul téléphone
    destinataires: () => ecouteurs(room).length,
    // Boucle serveur : s'arrête toute seule quand la partie change. fn renvoie 'stop', 'etat' (nouvel écran) ou 'doux' (simple mise à jour).
    boucle: (ms, fn) => {
      const game = room.game, id = setInterval(() => {
        if ((room.game !== game && room.game) || room.phase !== 'playing' || rooms.get(room.code) !== room) return clearInterval(id);
        const r = fn(); if (r === 'stop') return clearInterval(id);
        if (r === 'etat' || r === 'doux') broadcast(room, r === 'doux');
      }, ms);
    },
    // Minuteur serveur : exécute fn après ms, puis renvoie l'état à tous.
    // Ignoré si la partie a changé entre-temps (retour au salon, rejouer…).
    // soft(): renvoie true si rien n'a changé d'écran (simple mise à jour des positions)
    schedule: (ms, fn, soft) => {
      const game = room.game;
      return setTimeout(() => {
        if (room.game !== game || room.phase !== 'playing') return;
        fn();
        broadcast(room, !!(soft && soft()));
      }, ms);
    },
  };
}

// Points de soirée : le 1er d'une partie à N joueurs gagne N points, le dernier 1.
// Les ex æquo partagent le meilleur rang.
function endGame(room, scores) {
  if (room.gameEnded) return;
  room.gameEnded = true;
  const entries = Object.entries(scores).filter(([id]) => room.players.has(id)).sort((a, b) => b[1] - a[1]);
  const n = entries.length;
  const gains = {};
  entries.forEach(([id, s], i) => {
    const rank = entries.findIndex(([, s2]) => s2 === s); // ex æquo
    gains[id] = n - rank;
    room.players.get(id).soiree += gains[id];
  });
  const top = entries.length ? entries[0][1] : null;
  marathonScore(room, entries);
  room.history.push({
    gameId: room.gameId,
    winners: entries.filter(([, s]) => s === top).map(([id]) => id),
    gains,
  });
}

// ─── Soirée enchaînée (marathon) ─────────────────────────────────────────────
// Points du marathon : on classe les joueurs dans chaque jeu → 1er = 10, dernier = 1,
// les autres entre les deux. Chaque jeu pèse pareil, quel que soit son barème.
const MARATHON_WAIT = 25000; // pause entre deux jeux
function marathonScore(room, entries) {
  const m = room.marathon;
  if (!m || m.done) return;
  const n = entries.length;
  const pts = {};
  entries.forEach(([id, sc]) => {
    const rank = entries.findIndex(([, s2]) => s2 === sc);
    pts[id] = n <= 1 ? 10 : Math.round(1 + (9 * (n - 1 - rank)) / (n - 1));
    m.totals[id] = (m.totals[id] || 0) + pts[id];
  });
  m.results.push({ gameId: room.gameId, pts });
  m.nextAt = Date.now() + MARATHON_WAIT;
  const step = m.idx;
  setTimeout(() => { if (room.marathon === m && m.idx === step && room.gameEnded && room.phase === 'playing') { marathonNext(room); broadcast(room); } }, MARATHON_WAIT);
}
function marathonStart(room) {
  const m = room.marathon;
  while (m.idx < m.list.length && !playable(room, GAMES[m.list[m.idx]])) m.idx++; // jeu plus jouable (joueurs partis…) : on saute
  if (m.idx >= m.list.length) { m.done = true; room.phase = 'lobby'; room.game = null; return; }
  room.gameId = m.list[m.idx];
  m.nextAt = null;
  purgeGone(room);
  startGame(room);
}
function marathonNext(room) {
  const m = room.marathon;
  if (!m || m.done) return;
  m.idx++;
  marathonStart(room);
}

// ─── État envoyé à chaque joueur ─────────────────────────────────────────────
function stateFor(room, pid) {
  const s = {
    code: room.code,
    you: pid,
    hostId: room.hostId,
    phase: room.phase, // 'lobby' | 'playing'
    build: BUILD,
    v: room.v || 0, // numéro de l'état (anti double-clic de l'hôte)
    gameId: room.gameId,
    // la liste des jeux (22 Ko) arrive une fois pour toutes avec la page : inutile de la renvoyer à chacun à chaque action
    oral: !!room.oral,
    options: gameOptions(room),     // options du jeu choisi (ex. { pack: 'anime' })
    depuis: room.depuis,             // heure de la dernière étape : toutes les voix partent en même temps
    voix: room.voix || null,         // réglage des voix du grand écran, choisi par l'hôte
    tv: room.screens.size > 0,      // un écran partagé (mode salon) est connecté
    marathon: room.marathon ? {
      list: room.marathon.list, idx: room.marathon.idx, rounds: room.marathon.rounds, done: room.marathon.done,
      totals: room.marathon.totals, results: room.marathon.results,
      nextIn: room.marathon.nextAt ? Math.max(0, room.marathon.nextAt - Date.now()) : null,
    } : null,
    spectator: pid === null,         // c'est l'écran partagé qui reçoit cet état
    history: room.history,
    players: [...room.players.values()].map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, color: p.color, look: p.look, kb: !!p.kb, connected: p.connected, soiree: p.soiree,
    })),
  };
  if (room.phase === 'playing' && room.game) s.game = GAMES[room.gameId].stateFor(ctx(room), room.game, pid);
  s.tueur = TUEUR.stateFor(room, pid); // jeu de fond de la soirée
  return s;
}

// Nombre de joueurs qui comptent pour un jeu : le joueur au clavier de la télé ne joue qu'aux jeux qui l'acceptent
const playersFor = (room, g) => connected(room).filter((p) => !p.kb || g.keyboard).length;
const playable = (room, g) => { const n = playersFor(room, g); return g && n >= g.minPlayers && n <= g.maxPlayers && (!g.requiresTv || room.screens.size > 0); };

// Dans le salon : si le jeu choisi n'est plus jouable avec ce nombre de joueurs,
// on en sélectionne un qui l'est (ex. à 2 joueurs → Le Duel de cowboys)
function fitGame(room) {
  if (room.phase !== 'lobby') return;
  const n = connected(room).length;
  if (!n) return;
  const ok = (g) => playable(room, g);
  const wanted = GAMES[room.wantedGame || room.gameId];
  // le jeu choisi par l'hôte passe d'abord ; s'il ne manque que la télé, on le garde : le salon explique comment la brancher
  const k = playersFor(room, wanted);
  if (k >= wanted.minPlayers && k <= wanted.maxPlayers) { room.gameId = wanted.id; return; }
  if (ok(GAMES[room.gameId])) return;
  const next = Object.values(GAMES).find(ok) || Object.values(GAMES).find((g) => { if (g.minPlayers < 2) return false; const k = playersFor(room, g); return k >= g.minPlayers && k <= g.maxPlayers; });
  if (next) room.gameId = next.id;
}

function broadcast(room, soft = false) {
  fitGame(room);
  TUEUR.tick(room);
  // soft : simple mise à jour en cours de manche (positions…) → l'écran ne change pas,
  // donc le numéro anti double-clic reste le même et « Suivant / Arrêter » reste valable
  if (!soft) room.v = (room.v || 0) + 1;
  const g = room.phase === 'playing' ? room.game : null, etape = [room.phase, room.gameId, g?.phase, g?.practice, g?.round, g?.manche, g?.tour].join('|');
  if (etape !== room.etape) { room.etape = etape; room.depuis = Date.now(); }
  for (const p of room.players.values()) {
    if (p.connected && p.socketId) io.to(p.socketId).emit('state', stateFor(room, p.id));
  }
  if (room.screens.size) {
    const spec = stateFor(room, null); // l'écran ne voit que ce qui est public
    for (const sid of room.screens) io.to(sid).emit('state', spec);
  }
}

// Prévient le jeu qu'un joueur est parti / revenu (pour débloquer un vote, etc.)
function notifyGame(room) {
  if (room.phase === 'playing' && room.game) GAMES[room.gameId].onPlayersChanged?.(ctx(room), room.game);
}

function startGame(room, reprise) {
  const mod = GAMES[room.gameId];
  room.game = mod.create(ctx(room), reprise);
  room.gameEnded = false;
  room.phase = 'playing';
}

// ─── Sockets ─────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  socket.emit('hello', { build: BUILD }); // permet aux pages périmées de se recharger
  socket.use((m, suite) => { if (m[1] === null) m[1] = undefined; suite(); }); // un message sans détail arrive du navigateur avec « null » : on le traite comme « rien », sinon une réception qui lit ses détails ferait tomber le serveur
  let room = null;
  let player = null;

  const err = (msg) => socket.emit('errorMsg', msg);
  const isHost = () => room && player && room.hostId === player.id;
  const attach = (r, p) => {
    room = r;
    player = p;
    const old = p.socketId && p.socketId !== socket.id && io.sockets.sockets.get(p.socketId);
    p.connected = true;
    p.socketId = socket.id;
    p.leftAt = null;
    if (old) old.disconnect(true); // ancien onglet / ancienne connexion du même joueur
    socket.emit('joined', { code: r.code, playerId: p.id });
    notifyGame(r);
    broadcast(r);
  };

  socket.on('create', ({ name, look } = {}) => {
    name = String(name || '').trim();
    if (!name) return err('Choisis un pseudo');
    const r = newRoom();
    const p = newPlayer(r, name, look);
    r.hostId = p.id;
    attach(r, p);
  });

  socket.on('join', ({ name, code, look, kb, sansNom } = {}) => {
    name = String(name || '').trim();
    code = String(code || '').trim().toUpperCase();
    const r = rooms.get(code);
    if (!r) return sansNom ? socket.emit('entreeFermee', { code }) : err('Salon introuvable');
    const anonyme = !!sansNom && !name; if (anonyme) { if (!libre(r)) return socket.emit('entreeFermee', { code, ouvert: true }); let n = 1; while ([...r.players.values()].some((p) => p.name === `Téléphone ${n}`)) n++; name = `Téléphone ${n}`; }
    if (!name) return err('Choisis un pseudo');
    // Même pseudo qu'un joueur absent → on lui rend sa place (téléphone changé, session perdue…)
    const same = [...r.players.values()].find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same && !same.connected) { if (look) same.look = cleanLook(look); return attach(r, same); }
    if (same) return err('Ce pseudo est déjà pris');
    if (r.phase !== 'lobby' && !libre(r)) return err('Une partie est en cours : attends la fin, ou reprends ta place avec ton ancien pseudo');
    if (r.players.size >= (libre(r) ? MAX_LIBRE : MAX_PLAYERS)) return err('Salon plein');
    const p = newPlayer(r, name, look); if (anonyme) p.sansNom = true;
    if (kb) p.kb = true; // joueur au clavier sur l'ordi de la télé
    if (!r.hostId || !r.players.has(r.hostId)) r.hostId = p.id; // salon créé par un écran : le 1er joueur est l'hôte
    attach(r, p);
  });

  socket.on('rejoin', ({ code, playerId } = {}) => {
    const r = rooms.get(String(code || '').toUpperCase());
    const p = r && r.players.get(playerId);
    if (!p) return socket.emit('rejoinFailed', { code: String(code || '').toUpperCase() });
    attach(r, p);
  });

  socket.on('leave', () => {
    if (!room || !player) return;
    const r = room;
    r.players.delete(player.id);
    if (r.hostId === player.id) r.hostId = connected(r)[0]?.id ?? null;
    room = player = null;
    if (r.players.size === 0 && !tenu(r)) return rooms.delete(r.code);
    notifyGame(r);
    broadcast(r);
  });

  // Écran partagé (télé / ordi) : il regarde le salon sans être un joueur
  let watching = null;
  // qui commande le salon : l'hôte sur son téléphone, ou l'écran partagé avec ses propres boutons (choisir, lancer, quitter, rejouer)
  const aux = () => (isHost() ? room : !player && watching && rooms.get(watching.code) === watching ? watching : null);
  // Mode télé : l'écran crée lui-même le salon (sans joueur), les téléphones le rejoignent avec le QR code
  // ─── Jeux en temps réel : la télé fait tourner le jeu, les téléphones sont des manettes ───
  // Manette → télé : uniquement les commandes (joystick + boutons), 30 fois par seconde au maximum.
  let lastCtl = 0;
  socket.on('ctl', (c) => {
    if (!room || !player || room.phase !== 'playing' || !(GAMES[room.gameId]?.realtime || GAMES[room.gameId]?.onCtl)) return;
    if (GAMES[room.gameId].onCtl) return GAMES[room.gameId].onCtl(room.game, player.id, c);   // ce jeu tourne sur le serveur : rien à relayer
    if (!room.screens.size) return;
    const now = Date.now();
    if (now - lastCtl < 30) return;
    lastCtl = now;
    const clamp = (v) => Math.max(-1, Math.min(1, Number(v) || 0));
    const msg = { p: player.id, x: clamp(c?.x), y: clamp(c?.y), a: !!c?.a, b: !!c?.b, c: !!c?.c };
    for (const sid of room.screens) io.to(sid).emit('ctl', msg);
  });
  // aller-retour jusqu'au serveur : le téléphone mesure son délai pour réagir juste
  socket.on('echo', (rep) => { if (typeof rep === 'function') rep(Date.now()); });   // l'heure du serveur sert à dater un geste (duel)
  // ⛳ Club de golf : angle du manche, visée et club choisi, en continu. Un message perdu n'est pas renvoyé (volatile).
  let lastClub = 0;
  socket.on('club', (c) => {
    if (!room || !player || room.phase !== 'playing' || room.gameId !== 'golf' || !room.screens.size) return;
    const now = Date.now();
    if (now - lastClub < 15) return;
    lastClub = now;
    const n = (v, max) => Math.max(-max, Math.min(max, Number(v) || 0));
    const msg = { p: player.id, th: n(c?.th, 400), g: !!c?.g, pw: Math.max(0, n(c?.pw, 1.1)), aim: n(c?.aim, 90), club: String(c?.club || '').slice(0, 10), e: String(c?.e || '').slice(0, 10) };
    for (const sid of room.screens) io.to(sid).volatile.emit('club', msg);
  });
  // 🤠 Duel : angle du bras en direct (0 = le long du corps, 90 = à l'horizontale), pour animer le cow-boy sur l'écran ou sur les autres téléphones
  let lastBras = 0;
  socket.on('bras', (c) => {
    if (!room || !player || room.phase !== 'playing' || room.gameId !== 'duel') return;
    const now = Date.now();
    // sans écran partagé, chaque téléphone affiche la scène : on transmet aux autres joueurs, moins souvent s'ils sont nombreux
    const cibles = room.screens.size ? [...room.screens] : [...room.players.values()].filter((p) => p !== player && p.connected && p.socketId).map((p) => p.socketId);
    if (now - lastBras < (room.screens.size ? 15 : Math.max(30, 12 * cibles.length))) return;
    lastBras = now;
    const msg = { p: player.id, th: Math.max(0, Math.min(180, Number(c?.th) || 0)), e: String(c?.e || '').slice(0, 10) };
    for (const sid of cibles) io.to(sid).volatile.emit('bras', msg);
  });
  // ⚔️ Samouraïs : position de la lame en direct (x : gauche −1 → droite +1 · y : baissée −1 → levée +1), pour que le katana suive le téléphone
  let lastLame = 0, lastCoup = 0, lastZone = 0, derniereZone = null;
  socket.on('lame', (c) => {
    if (!room || !player || room.phase !== 'playing' || room.gameId !== 'samourai') return;
    const now = Date.now(), cibles = room.screens.size ? [...room.screens] : [...room.players.values()].filter((p) => p !== player && p.connected && p.socketId).map((p) => p.socketId);
    // un coup de sabre, ou un changement de garde, a sa propre limite : il ne se perd jamais derrière une simple position
    const zone = ['haut', 'gauche', 'droite'].includes(c?.z) ? c.z : null, change = zone !== derniereZone;
    if (c?.g) { if (now - lastCoup < 100) return; lastCoup = now; } else if (zone !== derniereZone && now - lastZone >= 30) lastZone = now; else if (now - lastLame < (room.screens.size ? 25 : Math.max(40, 12 * cibles.length))) return;
    lastLame = now; derniereZone = zone;
    const n = (v) => Math.max(-1, Math.min(1, Number(v) || 0)), msg = { p: player.id, x: n(c?.x), y: n(c?.y), g: ['haut', 'gauche', 'droite'].includes(c?.g) ? c.g : null, z: zone, d: !!c?.d };
    for (const sid of cibles) (msg.g || change ? io.to(sid) : io.to(sid).volatile).emit('lame', msg);
  });
  // 🔮 Sorciers : position de la baguette en direct (x, y de −1 à +1, a : agitation) ; g : sort reconnu pendant l'entraînement
  let lastBaguette = 0, lastSort = 0;
  socket.on('baguette', (c) => {
    if (!room || !player || room.phase !== 'playing' || room.gameId !== 'sorciers') return;
    const now = Date.now(), cibles = room.screens.size ? [...room.screens] : [...room.players.values()].filter((p) => p !== player && p.connected && p.socketId).map((p) => p.socketId), g = c && room.game?.phase === 'practice' && ['feu', 'eclair', 'glace', 'telekinesie', 'bouclier', 'tornade'].includes(c.g) ? c.g : null;
    if (g) { if (now - lastSort < 150) return; lastSort = now; } else if (now - lastBaguette < (room.screens.size ? 25 : Math.max(40, 12 * cibles.length))) return;
    lastBaguette = now; const n = (v) => Math.max(-1, Math.min(1, Number(v) || 0)), msg = { p: player.id, x: n(c?.x), y: n(c?.y), a: Math.max(0, n(c?.a)), g };
    for (const sid of cibles) (g ? io.to(sid) : io.to(sid).volatile).emit('baguette', msg);
  });
  // ⚪ Pétanque : bras du lanceur en direct (a : angle, v : force, d : direction, s : façon de lancer, cible, k : jauge, i : bonne force, m : dernier lancer) ; g : lancer d'entraînement
  let lastBoule = 0, lastEssai = 0;
  socket.on('boule', (c) => {
    if (!room || !player || !c || room.phase !== 'playing' || room.gameId !== 'petanque') return;
    const f = room.game?.phase, essai = f === 'practice'; if (!essai && !(['viser', 'cochonnet'].includes(f) && room.game.tour?.j === player.id)) return;
    const now = Date.now(), cibles = room.screens.size ? [...room.screens] : [...room.players.values()].filter((p) => p !== player && p.connected && p.socketId).map((p) => p.socketId), n = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0)), mot = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : null), g = essai && c.g ? { s: mot(c.g.s), v: n(c.g.v, 14), c: n(c.g.c, 0.5) } : null;
    if (g) { if (now - lastEssai < 700) return; lastEssai = now; } else if (now - lastBoule < (room.screens.size ? 25 : Math.max(40, 12 * cibles.length))) return;
    lastBoule = now; const msg = { p: player.id, a: n(c.a, 1.7), v: n(c.v, 14), d: n(c.d, 0.35), s: mot(c.s), cible: mot(c.cible), k: c.k == null ? null : n(c.k, 1), i: c.i == null ? null : n(c.i, 1), m: c.m == null ? null : n(c.m, 1), o: [1, 2, 3].includes(c.o) ? c.o : 0, g };
    for (const sid of cibles) (g ? io.to(sid) : io.to(sid).volatile).emit('boule', msg);
  });
  // 🎾 Tennis : raquette en direct (q : orientation du téléphone, h : déplacement de la main), pour qu'elle suive tous les mouvements
  let lastRaquette = 0;
  socket.on('raquette', (c) => {
    if (!room || !player || !Array.isArray(c?.q) || c.q.length !== 4 || room.phase !== 'playing' || room.gameId !== 'tennis' || !room.game?.M?.camps?.some((l) => l.includes(player.id))) return;
    const now = Date.now(), cibles = room.screens.size ? [...room.screens] : [...room.players.values()].filter((p) => p !== player && p.connected && p.socketId).map((p) => p.socketId); if (now - lastRaquette < (room.screens.size ? 18 : Math.max(36, 12 * cibles.length))) return;
    const n = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0)), q = c.q.map((v) => n(v, 1)); if (Math.hypot(...q) < 0.5) return; lastRaquette = now;
    const msg = { p: player.id, q, h: [0, 1, 2].map((i) => n(c.h?.[i], 0.5)) }; for (const sid of cibles) io.to(sid).volatile.emit('raquette', msg);
  });
  // Télé → serveur : ce qui se passe dans le jeu (chute, choc, fin de manche). Seul le premier écran fait foi.
  socket.on('screenEvent', ({ type, payload } = {}) => {
    const r = watching;
    if (!r || r.phase !== 'playing' || !r.game || [...r.screens][0] !== socket.id) return;
    const mod = GAMES[r.gameId];
    if (!mod.onScreenEvent) return;
    const changed = mod.onScreenEvent(ctx(r), r.game, String(type || ''), payload);
    if (changed) broadcast(r);
  });

  // jeu : la télé ouvre directement ce jeu (la Battle des équipes) ; reprise : après un redémarrage du serveur, la télé lui rend l'émission en cours
  socket.on('createScreen', ({ jeu, reprise } = {}) => {
    if (watching) watching.screens.delete(socket.id);
    const mod = GAMES[jeu]?.entreeLibre ? GAMES[jeu] : null, code = mod && reprise && /^[A-Z]{4}$/.test(reprise.code) ? reprise.code : null, deja = code && rooms.get(code), r = deja || newRoom(code);
    watching = r;
    r.screens.add(socket.id);
    socket.emit('screenCreated', { code: r.code });
    if (mod && !deja) {
      r.gameId = r.wantedGame = mod.id;
      for (const j of (code && Array.isArray(reprise.joueurs) ? reprise.joueurs : []).slice(0, MAX_LIBRE)) {
        if (!/^[\w-]{8,60}$/.test(String(j?.id))) continue; const p = newPlayer(r, String(j.name || 'Téléphone'), null); r.players.delete(p.id); p.id = j.id; p.sansNom = !!j.sansNom; p.connected = false; p.leftAt = Date.now(); r.players.set(p.id, p);
      }
      startGame(r, code ? reprise : undefined);
    }
    broadcast(r);
  });
  socket.on('watch', ({ code } = {}) => {
    const r = rooms.get(String(code || '').trim().toUpperCase());
    if (!r) return socket.emit('watchFailed');
    if (watching) watching.screens.delete(socket.id);
    watching = r;
    r.screens.add(socket.id);
    broadcast(r); // les téléphones passent en mode manette
  });

  // L'hôte change une option du jeu choisi (ex. thème)
  // 🗡️ Le Tueur silencieux : jeu de fond, jouable dans le salon ET pendant les autres jeux
  socket.on('tueur', (type) => {
    if (!room || !player) return;
    const r = room;
    const res = TUEUR.action(r, player.id, String(type || ''), isHost(), (ms, fn) => setTimeout(() => { fn(); broadcast(r); }, ms)) || {};
    if (res.error) return err(res.error);
    if (res.buzz) { const p = r.players.get(res.buzz.to); if (p?.connected && p.socketId) io.to(p.socketId).emit('buzz', res.buzz.pattern); }
    if (res.toast) { const p = r.players.get(res.toast.to); if (p?.connected && p.socketId) io.to(p.socketId).emit('errorMsg', res.toast.msg); }
    broadcast(r, r.phase === 'playing'); // en pleine partie : ne pas périmer le bouton « Suivant » de l'hôte
  });

  socket.on('setOption', ({ key, value } = {}) => {
    if (!isHost() || room.phase !== 'lobby') return;
    const def = (GAMES[room.gameId]?.options || []).find((o) => o.key === key);
    if (!def || !def.choices.some((c) => c.value === value)) return;
    room.options[room.gameId] = { ...(room.options[room.gameId] || {}), [key]: value };
    broadcast(room);
  });

  // L'hôte active / désactive les réponses à l'oral
  // Le joueur change son perso (depuis le salon)
  socket.on('setVoix', (v) => {
    const room = aux(); if (!room || !v) return;
    room.voix = { on: v.on !== false, st: v.st !== false, vol: Math.max(0, Math.min(1, Number(v.vol) || 0)) };
    broadcast(room, true);
  });

  socket.on('setLook', (look) => {
    if (!room || !player) return;
    player.look = cleanLook(look);
    broadcast(room);
  });

  // L'hôte donne son rôle à un autre joueur connecté
  socket.on('setHost', (targetId) => {
    if (!isHost()) return;
    const t = room.players.get(targetId);
    if (!t || !t.connected || t.id === player.id) return;
    room.hostId = t.id;
    broadcast(room);
  });

  socket.on('setOral', (on) => {
    if (!isHost() || room.phase !== 'lobby') return;
    room.oral = !!on;
    broadcast(room);
  });

  // L'hôte choisit le jeu dans le salon
  socket.on('selectGame', (gameId) => {
    const room = aux(); if (!room || room.phase !== 'lobby' || !GAMES[gameId]) return;
    // jeu bloqué tant qu'il n'y a pas assez de joueurs (ou trop)
    const g = GAMES[gameId], n = playersFor(room, g);
    if (n < g.minPlayers) return err(`${g.name} : il faut au moins ${g.minPlayers} joueurs (vous êtes ${n})`);
    if (n > g.maxPlayers) return err(`${g.name} : ${g.maxPlayers} joueurs maximum`);
    room.gameId = gameId;
    room.wantedGame = gameId; // choix de l'hôte, gardé même si le nombre de joueurs change
    broadcast(room);
  });

  socket.on('startGame', () => {
    const room = aux(); if (!room || room.phase !== 'lobby') return;
    const mod = GAMES[room.gameId];
    const n = playersFor(room, mod);
    if (n < mod.minPlayers) return err(`${mod.name} : il faut au moins ${mod.minPlayers} joueurs`);
    if (n > mod.maxPlayers) return err(`${mod.name} : ${mod.maxPlayers} joueurs maximum`);
    if (mod.requiresTv && !room.screens.size) return err(`${mod.name} se joue sur une télé : branche le mode télé (bouton 📺)`);
    startGame(room);
    broadcast(room);
  });

  // Rejouer au même jeu
  // Soirée enchaînée : l'hôte donne une liste de jeux OU une durée, et 3 à 5 manches par jeu
  socket.on('startMarathon', ({ games, minutes, rounds } = {}) => {
    if (!isHost() || room.phase !== 'lobby') return;
    const r = Math.max(3, Math.min(5, Number(rounds) || 3));
    const ok = Object.values(GAMES).filter((g) => !g.entreeLibre && playable(room, g));
    let list;
    if (Array.isArray(games) && games.length) list = games.filter((id) => ok.some((g) => g.id === id));
    else {
      const budget = Math.max(15, Math.min(240, Number(minutes) || 30));
      list = []; let total = 0;
      for (const g of shuffle(ok)) {
        const t = estMinutes(g.id, r);
        if (!list.length || total + t <= budget) { list.push(g.id); total += t; }
      }
    }
    if (!list.length) return err('Aucun jeu jouable avec ce nombre de joueurs');
    room.marathon = { list, idx: 0, rounds: r, totals: {}, results: [], done: false, nextAt: null };
    for (const p of connected(room)) room.marathon.totals[p.id] = 0;
    marathonStart(room);
    broadcast(room);
  });
  socket.on('marathonNext', () => {
    const room = aux(); if (!room || !room.marathon || room.phase !== 'playing' || !room.gameEnded) return;
    marathonNext(room);
    broadcast(room);
  });
  socket.on('stopMarathon', () => {
    if (!isHost() || !room.marathon) return;
    room.marathon = null;
    room.phase = 'lobby';
    room.game = null;
    broadcast(room);
  });

  socket.on('restartGame', () => {
    const room = aux(); if (!room || room.phase !== 'playing' || (room.marathon && !room.marathon.done)) return;
    purgeGone(room);
    startGame(room);
    broadcast(room);
  });

  // Retour au salon (changer de jeu)
  socket.on('toLobby', () => {
    const room = aux(); if (!room) return;
    if (room.marathon && !room.marathon.done) room.marathon = null; // quitter le jeu arrête la soirée enchaînée
    room.phase = 'lobby';
    room.game = null;
    purgeGone(room);
    broadcast(room);
  });

  // Toutes les actions de jeu passent par ici → module du jeu
  socket.on('action', ({ type, payload, v } = {}) => {
    const ecran = !player && aux();                         // certains jeux se pilotent entièrement depuis l'ordinateur de la télé
    if (ecran && ecran.phase === 'playing' && ecran.game && GAMES[ecran.gameId].onEcran) { const res = GAMES[ecran.gameId].onEcran(ctx(ecran), ecran.game, String(type || ''), payload); if (res?.error) return err(res.error); broadcast(ecran); return; }
    if (!player && type === 'next') {                       // l'écran partagé peut seulement démarrer après les règles et passer l'entraînement, au nom de l'hôte
      const r = aux(), g = r?.phase === 'playing' && r.game, h = r?.hostId; if (!g || !h || !(g.phase === 'intro' || g.practice || g.phase === 'practice') || (v != null && v !== r.v)) return;
      const res = GAMES[r.gameId].onAction(ctx(r), g, h, 'next', undefined, { isHost: true }); if (res?.error) return err(res.error); broadcast(r); return;
    }
    if (!room || !player || room.phase !== 'playing' || !room.game) return;
    // « Suivant » cliqué sur un écran déjà dépassé (double-clic) : ignoré
    if ((type === 'next' || type === 'undo') && v != null && v !== room.v) return;
    const mod = GAMES[room.gameId];
    const res = mod.onAction(ctx(room), room.game, player.id, String(type || ''), payload, { isHost: isHost() });
    if (res && res.error) return err(res.error);
    if (res && res.quiet) return; // action très fréquente (secousses…) : le jeu renvoie l'état lui-même, à son rythme
    broadcast(room);
  });

  socket.on('disconnect', () => {
    if (watching) {
      const w = watching;
      w.screens.delete(socket.id);
      broadcast(w);
      watching = null;
      // salon sans joueur connecté ni écran : supprimé au bout de 10 min
      setTimeout(() => { if (rooms.get(w.code) === w && !connected(w).length && !w.screens.size) rooms.delete(w.code); }, 10 * 60 * 1000);
    }
    if (!room || !player) return;
    const r = room;
    const p = player;
    // Le téléphone s'est déjà reconnecté avec une nouvelle connexion : rien à faire
    if (p.socketId !== socket.id) return;
    p.connected = false;
    p.socketId = null;
    p.leftAt = Date.now();
    if (r.hostId === p.id) {
      // 45 s de grâce pour que l'hôte revienne (veille, rechargement, réseau…)
      setTimeout(() => {
        if (p.connected || r.hostId !== p.id) return;
        const next = connected(r)[0];
        if (next) { r.hostId = next.id; broadcast(r); }
      }, 45000);
    }
    if (connected(r).length === 0) {
      setTimeout(() => { if (rooms.get(r.code) === r && connected(r).length === 0 && !tenu(r)) rooms.delete(r.code); }, 10 * 60 * 1000);
      if (!tenu(r)) return;
    }
    notifyGame(r);
    broadcast(r);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n🎉  Soirée Jeux — serveur lancé (${catalog.length} jeu(x))\n`);
  console.log(`   Sur cet ordi :        http://localhost:${PORT}`);
  for (const ip of ips) console.log(`   Sur le même Wi-Fi :   http://${ip}:${PORT}`);
  console.log('');
});
