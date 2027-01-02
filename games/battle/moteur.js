// ─────────────────────────────────────────────────────────────────────────────
// 🏆 La Battle des équipes : le déroulé de l'émission.
//   equipes → generique → (annonce → epreuve → resultat → classement) × N → annonce de la finale → finale → end
// Un seul minuteur pour tout le jeu (donc une seule pause possible, et tous les écrans restent à la même heure).
// Chaque épreuve est un module indépendant de ./epreuves : le moteur ne connaît pas ses règles.
// ─────────────────────────────────────────────────────────────────────────────
const EQUIPES = require('./equipes');
const EPREUVES = require('./epreuves'), { cleMedia } = require('./epreuves/_quiz');

const POINTS = [100, 70, 50], AUTRES = 20;
const TEMPS = { generique: 15000, annonce: 15000, resultat: 9000, classement: 8500, finale: 13000, reprise: 15000 };
const PROGRAMMES = {
  courte: ['blindtest', 'image', 'mime', 'populaire', 'buzzer'],
  normale: ['blindtest', 'image', 'prix', 'mime', 'memoire', 'populaire', 'proche', 'buzzer'],
  longue: ['blindtest', 'image', 'prix', 'mime', 'memoire', 'populaire', 'fredonne', 'proche', 'imitateur', 'buzzer'],
};
const CHOISIBLES = Object.keys(EPREUVES).filter((id) => id !== 'finale');
const entre = (a, b) => a + Math.random() * (b - a);

// ═══ Création, reprise après une coupure du serveur, et « on rejoue avec les mêmes équipes » ═══
function create(ctx, reprise) {
  const g = {
    phase: 'equipes', debut: Date.now(), duree: 0, fin: 0, apres: null, tok: 0, pas: 0, pause: null, minuterie: null,
    equipes: EQUIPES.map((e) => ({ ...e, pid: null, robot: false, joue: false, points: 0, joker: true, x2: false })),
    animateur: null, format: 'normale', programme: [...PROGRAMMES.normale], n: -1, faites: [], ep: null, gains: null, avant: null, finale: null,
    auto: true, voix: 'auto', dj: false, voir: false, evts: [], nEvt: 0, musiques: [], scores: {},
  };
  const memo = ctx.room?.battle;                                   // même salon, nouvelle partie : chacun garde son équipe
  if (reprise) restaurer(ctx, g, reprise);
  else if (memo) {
    for (const m of memo.equipes) { const e = equipe(g, m.id); if (e && (m.robot || ctx.player(m.pid))) Object.assign(e, { nom: m.nom, pid: m.pid, robot: m.robot }); }
    if (ctx.player(memo.animateur)) g.animateur = memo.animateur; g.musiques = memo.musiques || []; regler(g, memo.format, memo.programme);
  }
  return g;
}
const equipe = (g, id) => g.equipes.find((e) => e.id === id);
const duTelephone = (g, pid) => g.equipes.find((e) => e.pid && e.pid === pid);
const la = (ctx, e) => e.robot || !!(e.pid && ctx.player(e.pid)?.connected);
const prises = (ctx, g) => g.equipes.filter((e) => la(ctx, e));
const joueuses = (g) => g.equipes.filter((e) => e.joue);
const animateurLa = (ctx, g) => !!(g.animateur && ctx.player(g.animateur)?.connected);
// réponses à voix haute : seulement si quelqu'un peut les valider
const oral = (ctx, g) => (g.voix === 'auto' ? animateurLa(ctx, g) : g.voix === 'oui');
function regler(g, format, programme) { const l = (programme || PROGRAMMES[format] || PROGRAMMES.normale).filter((id) => CHOISIBLES.includes(id)); g.format = PROGRAMMES[format] && !programme ? format : format || 'perso'; g.programme = l.length ? l : [...PROGRAMMES.normale]; }

// ═══ Le minuteur ═══ ms absent : on attend que l'animateur touche « Suite »
function minuter(ctx, g, ms, apres, meme) {
  clearTimeout(g.minuterie); g.tok++; if (!meme) g.pas++; g.debut = Date.now(); g.duree = ms || 0; g.fin = ms ? g.debut + ms : 0; g.apres = apres;
  if (g.pause) { g.pause = { depuis: g.debut, reste: ms || 0 }; return; }
  if (ms) armer(ctx, g, ms);
}
function armer(ctx, g, ms) { const tok = g.tok; g.minuterie = ctx.schedule(Math.max(0, ms), () => { if (g.tok === tok && !g.pause) declencher(g); }); }
function declencher(g) { clearTimeout(g.minuterie); const f = g.apres; g.apres = null; g.fin = 0; f?.(); }
function pauser(g) { if (g.pause || ['equipes', 'end'].includes(g.phase)) return; clearTimeout(g.minuterie); const t = Date.now(); g.pause = { depuis: t, reste: g.fin ? Math.max(0, g.fin - t) : 0 }; }
function reprendre(ctx, g) { const p = g.pause; if (!p) return; g.pause = null; g.voir = false; const t = Date.now(); g.debut += t - p.depuis; if (g.fin) { g.fin = t + p.reste; armer(ctx, g, p.reste); } }
function evt(g, type, o = {}) { g.evts.push({ n: ++g.nEvt, type, ...o }); if (g.evts.length > 6) g.evts.shift(); }

// ═══ Ce qu'une épreuve peut demander au moteur ═══
function outils(ctx, g) {
  const api = {
    ctx, g, evt: (t, o) => evt(g, t, o), oral: () => oral(ctx, g),
    equipes: () => joueuses(g), equipe: (id) => equipe(g, id), presentes: () => joueuses(g).filter((e) => la(ctx, e)), la: (e) => la(ctx, e),
    etape: (nom, ms, suite) => { g.ep.etape = nom; minuter(ctx, g, ms, suite); },
    // tout le monde a répondu : inutile d'attendre la fin du temps
    bientot: (ms) => { if (!g.fin || g.fin - Date.now() <= ms) return; const s = g.apres, d = g.debut, t = g.duree; minuter(ctx, g, ms, s, true); g.debut = d; g.duree = t; },
    ecoule: () => (g.pause ? g.pause.depuis : Date.now()) - g.debut,
    // robots : n'agit que si l'étape est encore la même ; pendant une pause, on attend
    plusTard: (ms, fn) => { const pas = g.pas, ep = g.ep, essayer = (d) => ctx.schedule(d, () => { if (g.ep !== ep || g.pas !== pas) return; if (g.pause) return essayer(800); fn(); }); essayer(ms); },
    marquer: (id, pts) => { g.ep.pts[id] = (g.ep.pts[id] || 0) + pts; },
    frais: (liste, n) => ctx.fresh(liste, n), vibrer: (id, motif) => { const e = equipe(g, id); if (e?.pid) ctx.buzz(e.pid, motif); },
    // la télé annonce ce qu'elle a fini de charger ; sans télé qui l'annonce, on n'attend rien
    pret: (cle) => !g.prets || g.prets.includes(cle), secours: (cle) => EPREUVES[g.ep.id].remplacer?.(api, g.ep, cle),
    finir: () => resultat(ctx, g), couronner: (id, duel) => fin(ctx, g, id, duel), entre,
  };
  return api;
}

// ═══ L'émission ═══
function lancer(ctx, g) {
  const l = prises(ctx, g); if (l.length < 2) return { error: 'Il faut au moins 2 équipes. Pour essayer, ajoutez une équipe robot.' };
  for (const e of g.equipes) { e.joue = l.includes(e); e.points = 0; e.joker = true; e.x2 = false; } g.faites = []; g.n = -1; memoriser(ctx, g);
  g.phase = 'generique'; minuter(ctx, g, TEMPS.generique, () => suivante(ctx, g));
}
function memoriser(ctx, g) { if (ctx.room) ctx.room.battle = { equipes: g.equipes.map(({ id, nom, pid, robot }) => ({ id, nom, pid, robot })), animateur: g.animateur, format: g.format, programme: g.programme, musiques: g.musiques }; }
// une équipe arrivée en retard entre à la manche suivante
function retardataires(ctx, g) { for (const e of g.equipes) if (!e.joue && la(ctx, e)) { e.joue = true; evt(g, 'arrivee', { equipe: e.id }); } }
function suivante(ctx, g) { if (++g.n >= g.programme.length) return annoncerFinale(ctx, g); annoncer(ctx, g, g.programme[g.n]); }
const derniere = (g) => g.programme.length > 1 && g.n === g.programme.length - 1;
function annoncer(ctx, g, id) {
  retardataires(ctx, g); const E = EPREUVES[id]; for (const e of g.equipes) e.x2 = false;
  g.ep = { id, etape: '', pts: {}, double: derniere(g) }; g.gains = null; g.phase = 'annonce'; const api = outils(ctx, g); E.creer(api, g.ep);
  minuter(ctx, g, g.auto ? TEMPS.annonce : null, () => { g.phase = 'epreuve'; E.demarrer(api, g.ep); });
  // un robot joue son joker quand il est à la traîne
  for (const e of joueuses(g)) if (e.robot && e.joker && !g.ep.double && g.n > 0 && Math.random() < 0.3) api.plusTard(entre(3000, 8000), () => joker(g, e));
}
function joker(g, e) { if (g.phase !== 'annonce' || g.ep.finale) return { error: 'Le joker se joue pendant l\'annonce d\'une manche.' }; if (g.ep.double) return { error: 'Cette manche compte déjà double pour tout le monde.' }; if (!e.joker || !e.joue) return { error: 'Joker déjà utilisé.' }; e.joker = false; e.x2 = true; evt(g, 'joker', { equipe: e.id }); }

// classement d'une manche : 1re 100, 2e 70, 3e 50, les autres 20. À égalité, même rang et mêmes points. Sans aucun point, pas de podium.
function classer(l) { return l.map((x) => ({ ...x, rang: 1 + l.filter((y) => y.pts > x.pts).length })).sort((a, b) => a.rang - b.rang); }
function resultat(ctx, g) {
  const ep = g.ep, l = classer(joueuses(g).map((e) => ({ id: e.id, pts: Math.round((ep.pts[e.id] || 0) * 10) / 10 })));
  g.avant = Object.fromEntries(g.equipes.map((e) => [e.id, e.points]));
  g.gains = l.map((x) => { const e = equipe(g, x.id), base = x.pts > 0 ? POINTS[x.rang - 1] ?? AUTRES : AUTRES, fois = ep.double || e.x2 ? 2 : 1; e.points += base * fois; return { ...x, base, fois, gain: base * fois }; });
  g.faites.push({ id: ep.id, n: g.n, gains: Object.fromEntries(g.gains.map((x) => [x.id, x.gain])), jokers: g.gains.filter((x) => equipe(g, x.id).x2).map((x) => x.id) });
  for (const x of g.gains) { const e = equipe(g, x.id); if (e.pid) ctx.buzz(e.pid, x.rang === 1 ? [80, 50, 80, 50, 160] : [60]); }
  g.phase = 'resultat'; minuter(ctx, g, g.auto ? TEMPS.resultat : null, () => montrerClassement(ctx, g));
}
function montrerClassement(ctx, g) { g.phase = 'classement'; minuter(ctx, g, g.auto ? TEMPS.classement : null, () => suivante(ctx, g)); }

// ═══ La finale ═══ les deux meilleures équipes ; une égalité pour la deuxième place se départage par une estimation
function annoncerFinale(ctx, g) {
  retardataires(ctx, g); const l = [...joueuses(g)].sort((a, b) => b.points - a.points); for (const e of g.equipes) e.x2 = false;
  const seuil = l[1].points, surs = l.filter((e) => e.points > seuil), egaux = l.filter((e) => e.points === seuil), places = 2 - surs.length;
  g.gains = null; g.ep = { id: 'finale', finale: true, etape: '', pts: {}, duel: null, departage: null }; const E = EPREUVES.finale, api = outils(ctx, g);
  if (egaux.length > places) { g.ep.departage = { surs: surs.map((e) => e.id), egaux: egaux.map((e) => e.id), places }; }
  else g.ep.duel = l.slice(0, 2).map((e) => e.id);
  E.creer(api, g.ep); g.phase = 'annonce'; minuter(ctx, g, g.auto ? TEMPS.finale : null, () => { g.phase = 'epreuve'; E.demarrer(api, g.ep); });
}
function fin(ctx, g, gagnant, duel) {
  clearTimeout(g.minuterie); const l = [...joueuses(g)].sort((a, b) => (b.id === gagnant) - (a.id === gagnant) || (duel.includes(b.id)) - (duel.includes(a.id)) || b.points - a.points);
  g.final = l.map((e, i) => ({ id: e.id, rang: i + 1, points: e.points })); g.gagnant = gagnant; g.phase = 'end'; g.ep = null; g.pause = null; g.debut = Date.now(); g.fin = 0; g.apres = null; memoriser(ctx, g);
  g.scores = Object.fromEntries(l.filter((e) => e.pid && ctx.player(e.pid)).map((e, i) => [e.pid, e.points + (e.id === gagnant ? 1000 : 0) + (l.length - i)]));
  ctx.endGame(g.scores);
}

// ═══ Les équipes et les téléphones ═══
// un téléphone entré sans pseudo porte le nom de son équipe ; une personne qui a donné son pseudo le garde pour les jeux suivants
const nommer = (ctx, pid, nom) => { const p = ctx.player(pid); if (p?.sansNom) p.name = nom; };
function prendre(ctx, g, pid, id) {
  const e = equipe(g, id), moi = duTelephone(g, pid); if (!e) return; if (moi === e) return;
  if (e.pid && ctx.player(e.pid)?.connected) return { error: `${e.nom} ont déjà leur téléphone.` };
  if (moi && g.phase !== 'equipes') return { error: 'Votre équipe est déjà choisie pour cette émission.' };
  if (moi) moi.pid = null; if (g.animateur === pid) g.animateur = null; e.pid = pid; e.robot = false; nommer(ctx, pid, e.nom);
  evt(g, e.joue ? 'retour' : 'equipe', { equipe: id });
}
function animer(ctx, g, pid) {
  if (animateurLa(ctx, g) && g.animateur !== pid) return { error: 'Il y a déjà quelqu\'un pour animer.' };
  const e = duTelephone(g, pid); if (e && g.phase !== 'equipes') return { error: 'Ce téléphone appartient à une équipe.' }; if (e) e.pid = null;
  g.animateur = pid; nommer(ctx, pid, 'Animation'); if (ctx.room) ctx.room.hostId = pid; evt(g, 'animateur');
}
function onPlayersChanged(ctx, g) {
  // après une coupure du serveur, le salon n'a plus d'hôte : la personne qui anime le redevient, sinon le premier téléphone revenu (pause, suite, rejouer)
  const R = ctx.room; if (R && animateurLa(ctx, g)) R.hostId = g.animateur; else if (R && !ctx.player(R.hostId)) R.hostId = ctx.players().find((p) => p.connected)?.id ?? null;
  if (g.phase === 'reprise' && !g.fin && g.equipes.some((e) => e.pid && la(ctx, e))) minuter(ctx, g, TEMPS.reprise, () => reprise(ctx, g));
  const avec = joueuses(g).filter((e) => e.pid);                    // plus aucun téléphone : on attend tout le monde
  if (!g.pause && avec.length && !avec.some((e) => la(ctx, e)) && !animateurLa(ctx, g) && !['equipes', 'end', 'reprise'].includes(g.phase)) { pauser(g); g.seuls = true; }
  else if (g.pause && g.seuls && avec.some((e) => la(ctx, e))) { g.seuls = false; reprendre(ctx, g); }
  if (g.ep && g.phase === 'epreuve') EPREUVES[g.ep.id].absence?.(outils(ctx, g), g.ep);
}

// ═══ Sauvegarde ═══ gardée par la télé : si le serveur redémarre en pleine soirée, l'émission reprend avec les mêmes équipes et les mêmes points
function sauvegarde(ctx, g) {
  if (['equipes', 'end'].includes(g.phase)) return null;
  return { v: 1, equipes: g.equipes.map(({ id, nom, pid, robot, joue, points, joker, x2 }) => ({ id, nom, pid, robot, joue, points, joker: joker || (x2 && !['resultat', 'classement'].includes(g.phase)) })), animateur: g.animateur, format: g.format, programme: g.programme, musiques: g.musiques,
    n: ['resultat', 'classement'].includes(g.phase) ? g.n + 1 : Math.max(0, g.n), faites: g.faites, auto: g.auto, voix: g.voix, joueurs: ctx.players().map(({ id, name, sansNom }) => ({ id, name, ...(sansNom && { sansNom }) })) };
}
function restaurer(ctx, g, s) {
  const texte = (v, n) => String(v || '').slice(0, n), nombre = (v) => Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
  for (const m of Array.isArray(s.equipes) ? s.equipes.slice(0, 5) : []) { const e = equipe(g, m?.id); if (e) Object.assign(e, { nom: texte(m.nom, 18) || e.nom, pid: m.pid ? texte(m.pid, 60) : null, robot: !!m.robot, joue: !!m.joue, points: nombre(m.points), joker: !!m.joker }); }
  g.animateur = s.animateur ? texte(s.animateur, 60) : null; regler(g, texte(s.format, 10), Array.isArray(s.programme) ? s.programme.map(String).slice(0, 20) : null); g.n = Math.min(nombre(s.n), g.programme.length); g.auto = s.auto !== false; g.voix = ['auto', 'oui', 'non'].includes(s.voix) ? s.voix : 'auto';
  g.faites = (Array.isArray(s.faites) ? s.faites : []).slice(0, 20).filter((f) => EPREUVES[f?.id]).map((f) => ({ id: f.id, n: nombre(f.n), gains: Object.fromEntries(Object.entries(f.gains || {}).filter(([k]) => equipe(g, k)).map(([k, v]) => [k, nombre(v)])), jokers: [] }));
  listerMusiques(g, s.musiques); g.phase = joueuses(g).length >= 2 ? 'reprise' : 'equipes';
}
function reprise(ctx, g) { g.n--; suivante(ctx, g); }
function listerMusiques(g, l) { g.musiques = (Array.isArray(l) ? l : []).slice(0, 400).map((m) => ({ i: Math.max(0, Math.round(Number(m?.i) || 0)), titre: String(m?.titre || '').slice(0, 60).trim(), artiste: String(m?.artiste || '').slice(0, 50).trim() })).filter((m) => m.titre); }

// ═══ Commandes de l'animation (télécommande sur un téléphone, ou clavier et souris sur l'ordinateur de la télé) ═══
function annuler(g, f) { for (const [id, v] of Object.entries(f.gains)) { const e = equipe(g, id); if (e) e.points = Math.max(0, e.points - v); } for (const id of f.jokers || []) equipe(g, id).joker = true; }
const COMMANDES = {
  lancer: (ctx, g) => (g.phase === 'equipes' ? lancer(ctx, g) : undefined),
  suite: (ctx, g, pas) => { if (pas != null && Number(pas) !== g.pas) return; if (g.pause) { reprendre(ctx, g); return; } if (g.phase === 'equipes') return lancer(ctx, g); if (g.phase === 'reprise') return reprise(ctx, g); if (g.phase === 'epreuve' && EPREUVES[g.ep.id].suite?.(outils(ctx, g), g.ep)) return; declencher(g); },
  pause: (ctx, g) => { if (g.pause) reprendre(ctx, g); else pauser(g); },
  reprendre: (ctx, g) => reprendre(ctx, g),
  classement: (ctx, g) => { if (['equipes', 'end', 'generique'].includes(g.phase)) return; if (g.voir) { reprendre(ctx, g); g.voir = false; return; } pauser(g); g.voir = true; },
  // n'importe quelle épreuve, dans n'importe quel ordre ; la manche en cours est abandonnée sans point
  epreuve: (ctx, g, id) => { if (!CHOISIBLES.includes(id) || g.phase === 'end') return; if (g.phase === 'equipes') { const r = lancer(ctx, g); if (r?.error) return r; } relever(g); const reste = g.programme.slice(Math.max(0, g.n + (['resultat', 'classement'].includes(g.phase) ? 1 : 0))), faites = g.faites.map((f) => f.id); const k = reste.indexOf(id); if (k >= 0) reste.splice(k, 1); g.programme = [...faites, id, ...reste]; g.n = faites.length; annoncer(ctx, g, id); },
  rejouer: (ctx, g) => { if (['equipes', 'generique', 'end', 'reprise'].includes(g.phase)) return; relever(g); if (g.ep?.finale) { evt(g, 'rejouer'); return annoncerFinale(ctx, g); } if (['resultat', 'classement'].includes(g.phase)) { const f = g.faites.pop(); if (f) annuler(g, f); } evt(g, 'rejouer'); annoncer(ctx, g, g.programme[g.n]); },
  finale: (ctx, g) => { if (['equipes', 'end'].includes(g.phase) || g.ep?.finale || joueuses(g).length < 2) return; relever(g); g.programme = g.faites.map((f) => f.id); g.n = g.programme.length; annoncerFinale(ctx, g); },
  points: (ctx, g, p) => { const e = equipe(g, p?.equipe), d = Math.max(-500, Math.min(500, Math.round(Number(p?.delta) || 0))); if (!e || !d || g.phase === 'end') return; e.points = Math.max(0, e.points + d); evt(g, p.bonus ? 'bonus' : 'correction', { equipe: e.id, pts: d }); },
  auto: (ctx, g, v) => { g.auto = !!v; }, voix: (ctx, g, v) => { if (['auto', 'oui', 'non'].includes(v)) g.voix = v; },
  dj: (ctx, g, v) => { g.dj = !!v; },
  format: (ctx, g, v) => { if (g.phase === 'equipes' && PROGRAMMES[v]) regler(g, v); },
  programme: (ctx, g, id) => { if (g.phase !== 'equipes' || !CHOISIBLES.includes(id)) return; const l = g.programme.includes(id) ? g.programme.filter((x) => x !== id) : [...g.programme, id]; if (l.length) regler(g, 'perso', l); },
  robot: (ctx, g, id) => { const e = equipe(g, id); if (!e || (e.pid && la(ctx, e) && !e.robot)) return; if (g.phase !== 'equipes' && e.robot) return; e.robot = !e.robot; e.pid = null; if (e.robot) evt(g, 'equipe', { equipe: id }); },
  liberer: (ctx, g, id) => { const e = equipe(g, id); if (e?.pid) { e.pid = null; evt(g, 'libre', { equipe: id }); } },
  // '' : une télé vient de s'allumer, elle n'a encore rien chargé
  mediaPret: (ctx, g, cle) => { if (typeof cle !== 'string' || cle.length > 600) return; if (!cle || !g.prets) g.prets = []; if (!cle) return; g.prets.push(cle); if (g.prets.length > 40) g.prets.shift(); const ep = g.ep; if (ep?.attend && cleMedia(ep.qs[ep.i]) === cle) outils(ctx, g).bientot(250); },
  mediaKo: (ctx, g, cle) => { const ep = g.ep; if (!ep || !['annonce', 'epreuve'].includes(g.phase) || typeof cle !== 'string') return; ep.pannes = (ep.pannes || 0) + 1; if (ep.pannes > 15) return; EPREUVES[ep.id].remplacer?.(outils(ctx, g), ep, cle); },
  musiques: (ctx, g, l) => { if (g.phase === 'equipes') listerMusiques(g, l); },
};
function relever(g) { g.pause = null; g.voir = false; clearTimeout(g.minuterie); if (['annonce', 'epreuve'].includes(g.phase)) for (const e of g.equipes) if (e.x2) { e.x2 = false; e.joker = true; } }
const DIRECTES = new Set(['juste', 'faux', 'trouve', 'mot']);       // ce que l'animateur dit à l'épreuve en cours
function commander(ctx, g, type, v) {
  if (COMMANDES[type]) return COMMANDES[type](ctx, g, v) || undefined;
  if (DIRECTES.has(type) && g.phase === 'epreuve' && !g.pause) return EPREUVES[g.ep.id].animer?.(outils(ctx, g), g.ep, type, v) || undefined;
}

function onAction(ctx, g, pid, type, v, { isHost } = {}) {
  const e = duTelephone(g, pid), anime = g.animateur === pid;
  if (type === 'equipe') return prendre(ctx, g, pid, v);
  if (type === 'animer') return animer(ctx, g, pid);
  if (type === 'next') type = 'suite';
  if (anime) return type === 'rendre' ? void (g.animateur = null) : commander(ctx, g, type, v);
  // sans personne pour animer, le premier téléphone peut lancer l'émission, la mettre en pause et passer à la suite
  if (isHost && !animateurLa(ctx, g) && ['lancer', 'robot', 'format', 'pause', 'reprendre', 'suite', 'epreuve', 'finale', 'rejouer', 'classement'].includes(type)) return commander(ctx, g, type, v);
  if (!e) return;
  if (type === 'nom' && g.phase === 'equipes') { e.nom = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 16) || EQUIPES.find((x) => x.id === e.id).nom; nommer(ctx, pid, e.nom); return; }
  if (type === 'quitter' && g.phase === 'equipes') { e.pid = null; return; }
  if (type === 'joker') return joker(g, e);
  if (g.phase === 'epreuve' && e.joue && !g.pause) return EPREUVES[g.ep.id].action?.(outils(ctx, g), g.ep, e.id, type, v) || undefined;
}
const onEcran = (ctx, g, type, v) => commander(ctx, g, type === 'next' ? 'suite' : type, v);

// ═══ Ce que voit chaque écran ═══
const fiche = (id) => { const E = EPREUVES[id]; return { id, nom: E.nom, icone: E.icone, couleur: E.couleur }; };
function stateFor(ctx, g, pid) {
  const tele = pid == null, t = g.pause ? g.pause.depuis : Date.now(), e = tele ? null : duTelephone(g, pid), anime = !tele && g.animateur === pid, E = g.ep && EPREUVES[g.ep.id], qui = tele ? 'tele' : anime ? 'animateur' : e?.joue ? e.id : 'public';
  const s = {
    phase: g.phase, pas: g.pas, pause: !!g.pause, voir: g.voir, seuls: !!(g.pause && g.seuls), age: Math.max(0, t - g.debut), duree: g.duree, reste: g.fin ? Math.max(0, g.pause ? g.pause.reste : g.fin - t) : null,
    qui: tele ? 'tele' : anime ? 'animateur' : e ? 'equipe' : 'public', moi: e?.id || null, anime: animateurLa(ctx, g), oral: oral(ctx, g), evts: g.evts,
    equipes: g.equipes.map((x) => ({ id: x.id, nom: x.nom, couleur: x.couleur, signe: x.signe, points: x.points, joue: x.joue, robot: x.robot, prise: !!x.pid || x.robot, la: la(ctx, x), joker: x.joker, x2: x.x2 })),
    n: g.n, total: g.programme.length,
  };
  if (E) s.manche = { ...fiche(g.ep.id), accroche: E.accroche, regles: typeof E.regles === 'function' ? E.regles(oral(ctx, g)) : E.regles, consigne: E.consigne, double: !!g.ep.double, finale: !!g.ep.finale };
  if (E && g.phase === 'epreuve') s.ep = { etape: g.ep.etape, pts: g.ep.pts, ...E.vue(outils(ctx, g), g.ep, qui) };
  if (E && g.phase === 'annonce' && g.ep.finale) s.ep = { duel: g.ep.duel, departage: g.ep.departage };
  if (tele && E && ['annonce', 'epreuve'].includes(g.phase)) s.precharge = E.precharge?.(g.ep) || [];
  if (['resultat', 'classement'].includes(g.phase)) { s.gains = g.gains; s.avant = g.avant; }
  if (g.phase === 'end') { s.final = g.final; s.gagnant = g.gagnant; s.faites = g.faites; }
  if (tele || anime || g.phase === 'equipes' || (!animateurLa(ctx, g) && ctx.room?.hostId === pid)) {
    s.programme = g.programme.map((id, i) => ({ ...fiche(id), faite: i < g.faites.length })); s.epreuves = CHOISIBLES.map(fiche); s.format = g.format; s.auto = g.auto; s.voix = g.voix; s.dj = g.dj; s.minutes = 5 * Math.round((g.programme.reduce((n, id) => n + EPREUVES[id].minutes + 0.7, 0) * 0.83 + 1) / 5); s.musiques = g.musiques.length;
  }
  if (tele) s.sauve = sauvegarde(ctx, g);
  return s;
}

module.exports = { create, onAction, onEcran, onPlayersChanged, stateFor, PROGRAMMES, CHOISIBLES, EQUIPES, EPREUVES, _test: { classer, sauvegarde, minuter, pauser, reprendre, oral, POINTS, AUTRES, TEMPS } };
