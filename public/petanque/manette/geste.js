// 💪 Le bras du joueur. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
// On tient le téléphone comme une boule ; il ne quitte jamais la main. Un lancer est un cycle de quatre étapes, toutes obligatoires :
// Avant cela, dans cet ordre, comme au golf :
//   a. le bras pend, immobile un instant : il se VERROUILLE EN BAS tout seul (« enBas »)     b. on vise, téléphone tourné à gauche ou à droite, bras toujours en bas
//   c. APPUYER sur le bouton verrouille la direction, et le bras peut reculer tout de suite ; plus aucun mouvement ne change la visée jusqu'au départ. Lever le pouce la libère.
//   1. préparation (« pret ») : le bras est calme un court instant        2. armement (« arme ») : il recule, assez loin et assez longtemps
//   3. lancer (« avant »)     : il revient vite dans l'autre sens          4. libération : la boule part au sommet de vitesse du geste vers l'avant
// PUISSANCE, comme au golf : la jauge suit l'angle du bras en arrière, à la montée comme à la descente. Dès que le bras part vers l'avant, elle se bloque : balancer plus fort n'ajoute rien.
// Capteurs réunis : gyroscope → sens, amplitude et vitesse du bras ; accéléromètre → vitesse de la main, vraie taille du mouvement (une secousse du poignet ne déplace pas la main).
import { creerJauge } from '../../golf/manette/swing.js';
const RAD = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, borne = (v, a, b) => Math.max(a, Math.min(b, v)), croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], conj = (q) => [-q[0], -q[1], -q[2], q[3]], tourne = (q, v) => mulQ(mulQ(q, [v[0], v[1], v[2], 0]), conj(q)).slice(0, 3);
// ⚙️ Tous les seuils de détection. Angles en degrés, vitesses en degrés par seconde, durées en secondes.
export const REGLAGES = {
  filtre: 0.009,                               // lissage des vibrations : plus grand = plus doux, mais départ plus tardif
  calme: 38, calmePret: 0.16,                  // 1. bras calme : vitesse maximale et durée
  recul: 16, dureeRecul: 0.15,                 // 2. armement : amplitude et durée minimales du recul
  pleine: 68, immobile: 1.2,                   //    angle du bras (degrés) qui remplit la jauge ; le bras est vraiment posé s'il tourne de moins de tant de degrés en 0,4 seconde
  seuil: 0.2, mini: 60,                        // 3. vitesse minimale vers l'avant : part de la vitesse d'étalonnage, et plancher
  avance: 32, dureeAvance: 0.07, droit: 0.6,   //    amplitude et durée minimales vers l'avant ; part du mouvement qui suit bien l'axe du bras
  retour: 0.85, sommet: 0.05, chute: 0.93,     // 4. libération : chemin parcouru avant de guetter le sommet, pente restante au sommet, baisse qui confirme un sommet passé
  main: 0.35,                                  // la main doit vraiment se déplacer : part du rayon de bras mesuré à l'étalonnage
  attente: 15, pouce: 0.35, repos: 0.45,        // bras gardé en arrière, pouce levé pendant le geste, pause après un lancer
  lacet: 0.4, maxLacet: 12, viseMini: 4,       // visée : degrés de direction par degré tourné, écart maximal, rotation plus lente ignorée (tremblement)
  avantPouce: 0.12, aplomb: 22,                // le verrou prend la direction d'avant l'appui, qui fait bouger le téléphone ; bras considéré comme pendant à moins de tant de degrés
  poser: 0.35, tremble: 16,                    // bras verrouillé en bas : immobile aussi longtemps, à moins de tant de degrés par seconde
  bas: 30, quitte: 42, adopte: [46, 1.4],      //    écart permis avec la position de l'étalonnage, écart qui déverrouille ; tenu un peu autrement mais longtemps immobile : cette position est adoptée
  nEtalon: 3,
};
export const LIMITES = { sens: [0.5, 2], gain: [0.6, 1.6] };
// surLancer / surEssai({ j, w, m, d, e, l, t }) : j jauge de 0 à 1, w vitesse du bras (°/s), m vitesse de la main (m/s, null sans mesure), d écart de direction (rad), e effet, l hauteur en plus (°), t instant
// surRefus({ raison }) : un mouvement a été reconnu mais refusé — « doux », « secousse », « court », « travers », « sans-recul », « bras-haut » (bouton appuyé avant que le bras soit en bas)
export function creerBras({ surLancer = () => {}, surEssai = () => {}, surEtat = () => {}, surEtalon = () => {}, surRefus = () => {} } = {}) {
  const K = REGLAGES, B = { etat: 'attente', axe: null, ref: 0, refM: 0, sens: 1, gain: 1, angle: 0, vitesse: 0, avant: 0, main: 0, direction: 0, tenu: false, enBas: false, nEtalon: 0, puissance: null, refus: null, amplitude: 0, seuil: 0, axeGeste: null };
  const J = creerJauge(); let hPose = null, demi = false, bloquee = null;
  let f = null, calme = 0, V = [0, 0, 0], tV = 0, pV = 0, ang = 0, mini = 0, tRecul = 0, tAvant = 0, pic = 0, tot = 0, droit = 0, hist = [], tors = 0, W = [0, 0, 0], F = null, vm = [0, 0, 0], picM = 0, repos = 0, tenuA = -1e9, T = 0, histD = [], aplomb = null, tArme = 0, essais = [], E = null, garde = 0, immo = 0, rI = [0, 0, 0], tI = 0, sI = [0, 0, 0], pI = null, pose = 0, leve = 0;
  const vers = (e) => { if (e !== B.etat) { B.etat = e; surEtat(e); } }, refuser = (raison) => { B.refus = { raison, t: T }; surRefus({ raison }); };
  const avantRemis = () => { tAvant = pic = tot = droit = tors = picM = 0; W = [0, 0, 0]; hist = []; bloquee = null; };
  const remise = () => { V = [0, 0, 0]; tV = pV = ang = mini = tRecul = tArme = 0; vm = [0, 0, 0]; B.angle = B.avant = B.main = B.amplitude = 0; F = null; hPose = null; demi = false; J.remise(); B.puissance = null; avantRemis(); };
  const charge = () => borne((J.niveau / K.pleine) * B.gain, 0, 1);
  // version : les réglages d'avant la jauge pouvaient retenir une position de repos penchée ; ils sont à refaire une fois
  const VERSION = 2;
  B.charger = (o) => { if (o?.version === VERSION && o.axe?.length === 3 && o.axe.every(Number.isFinite) && o.ref > 60 && o.ref < 1500) { B.axe = unit(o.axe); B.ref = o.ref; B.refM = o.refM > 0.5 && o.refM < 25 ? o.refM : 0; aplomb = o.aplomb?.length === 3 && o.aplomb.every(Number.isFinite) ? unit(o.aplomb) : null; B.regler(o); return true; } return false; };
  B.memoire = () => (B.axe ? { version: VERSION, axe: B.axe, ref: B.ref, refM: B.refM, sens: B.sens, gain: B.gain, aplomb } : null);
  // sens : sensibilité de la détection (plus grand = un geste plus doux suffit) · gain : force donnée par un même geste
  B.regler = (o = {}) => { for (const k of ['sens', 'gain']) if (Number.isFinite(o[k])) B[k] = borne(o[k], ...LIMITES[k]); };
  B.etalonner = () => { B.axe = aplomb = null; B.ref = B.refM = 0; essais = []; B.nEtalon = 0; B.enBas = false; E = null; calme = 0; remise(); vers('etalon'); };
  // appuyer ne compte que bras verrouillé en bas ; le geste est alors prêt à l'instant même
  B.tenir = (v) => {
    if (v === B.tenu) return; if (v && B.axe && !B.enBas) return refuser('bras-haut'); B.tenu = v; if (!v) tenuA = T;
    else if (!['arme', 'avant'].includes(B.etat)) { const h = histD.find((x) => T - x[0] <= K.avantPouce); if (h) B.direction = h[1]; if (B.axe && repos <= 0) { const p = immobile(B.vitesse) ? unit(pes) : null, ok = B.vitesse < K.calme; remise(); hPose = p; vers(ok ? 'pret' : 'repos'); } }
    histD = []; surEtat(B.etat);
  };
  // le bras pend-il, immobile ? tourner le téléphone sur place ne change pas la pesanteur : viser ne déverrouille donc rien
  function surveiller(v, dt) {
    if (B.tenu || ['arme', 'avant', 'fini', 'etalon'].includes(B.etat)) { pose = leve = 0; return; } const net = !pes || Math.abs(Math.hypot(...pes) - 9.81) < 0.8, ec = pes && aplomb ? Math.acos(borne(dot(unit(pes), aplomb), -1, 1)) / RAD : 0;
    if (B.enBas) { leve = net && ec > K.quitte ? leve + dt : 0; if (leve > 0.2) { B.enBas = false; pose = leve = 0; surEtat(B.etat); } return; }
    pose = v < K.tremble && net ? pose + dt : 0; if (pose < K.poser || (ec > K.bas && (ec > K.adopte[0] || pose < K.adopte[1]))) return; if (ec > K.bas) aplomb = unit(pes); B.enBas = true; pose = leve = 0; histD = []; surEtat(B.etat);
  }
  B.recentrer = () => { histD = []; B.direction = 0; };
  B.decaler = (deg) => { if (!B.tenu) { B.direction = borne(B.direction - deg, -K.maxLacet, K.maxLacet); histD = []; } };
  // visée : seule une rotation franche autour de la verticale compte ; lever ou baisser le bras ne déplace pas la ligne
  function viser(q, w, v, dt) { if (B.tenu || !B.enBas || T - tenuA < K.pouce || ['arme', 'avant', 'fini'].includes(B.etat)) return; const y = tourne(q, w)[1] / RAD; if (Math.abs(y) > K.viseMini && Math.abs(y) > v * 0.6 && v < 200) B.direction = borne(B.direction + y * K.lacet * dt, -K.maxLacet, K.maxLacet); histD.push([T, B.direction]); while (histD.length > 2 && T - histD[0][0] > 0.4) histD.shift(); }
  B.apres = () => { remise(); B.recentrer(); B.enBas = false; pose = leve = 0; repos = 0; calme = 0; vers(B.axe ? 'repos' : 'etalon'); };

  // ─── Filtre : un pic isolé (choc, vibration) est ramené entre ses voisins, puis léger lissage ───
  let brut = null; function filtrer(w, dt) { if (!f) { f = [...w]; brut = [...w]; return f; } const saut = 2.5 + 60 * dt; const s = w.map((x, i) => borne(x, brut[i] - saut, brut[i] + saut)); brut = s; const k = dt / (dt + K.filtre); f = f.map((x, i) => x + (s[i] - x) * k); return f; }
  // la pesanteur dit si le bras pend, comme au repos de l'étalonnage : baisser le téléphone après avoir visé n'est pas un élan
  // elle est lissée et lue bras immobile : au premier instant d'un geste, l'élan s'y ajoute et la ferait pencher
  let pes = null; const peser = (haut, dt) => { if (!haut) { pes = null; return; } const k = Math.min(1, dt / 0.09); pes = pes ? pes.map((x, i) => x + (haut[i] - x) * k) : [...haut]; };
  const immobile = (v) => !!pes && calme > 0.1 && v < 12 && Math.abs(Math.hypot(...pes) - 9.81) < 0.6, ecartAplomb = (v) => (aplomb && immobile(v) ? Math.acos(borne(dot(unit(pes), aplomb), -1, 1)) / RAD : 180);
  // vitesse de la main : accélération, moins la pesanteur, ajoutée au fil du geste ; remise à zéro dès que le bras est calme, donc sans dérive
  function deplacer(q, haut, dt, immobile) { if (!q || !haut) return; if (immobile) { vm = [0, 0, 0]; return; } const a = tourne(q, haut); vm[0] += a[0] * dt; vm[1] += (a[1] - 9.81) * dt; vm[2] += a[2] * dt; }

  // ─── Étalonnage : trois lancers tranquilles. Du calme, un recul, puis l'avant : c'est l'ordre qui dit où est « devant », pas le mouvement le plus fort. ───
  function etalonner(w, v, dt) {
    if (calme > 0.18) { if (E?.F && !E.fait) surEtalon({ ok: false, raison: 'court' }); E = { h: immobile(v) ? unit(pes) : E && !E.fait && !E.F ? E.h : null, V: [0, 0, 0], p: 0, F: null, amp: 0, pf: 0, m: 0, W: [0, 0, 0] }; return; } if (!E || E.fait) return;
    if (!E.F) { E.V = E.V.map((x, i) => x + (w[i] * dt) / RAD); const l = Math.hypot(...E.V), u = unit(E.V), r = dot(w, u) / RAD; E.p = Math.max(E.p, r); if (l > 14 && r < -35) E.F = u.map((x) => -x); return; }
    const av = dot(w, E.F) / RAD; if (av > 0) { E.amp += av * dt; E.W = E.W.map((x, i) => x + w[i] * dt); } if (av > E.pf) { E.pf = av; E.m = Math.hypot(...vm); } if (E.pf < 90 ? av > 0 : av > E.pf * 0.5) return; if (E.pf < 90 && calme < 0.1) return;
    const e = E; E.fait = true; if (e.h) aplomb = e.h; if (e.pf < 90 || e.amp < 30) return surEtalon({ ok: false, raison: 'court' }); if (e.pf < e.p * 0.9) return surEtalon({ ok: false, raison: 'elan' }); const a = unit(e.W);
    if (essais.length && dot(essais[0].a, a) < 0.6) { essais = [{ a, v: e.pf, m: e.m }]; B.nEtalon = 1; return surEtalon({ ok: false, raison: 'different' }); }
    essais.push({ a, v: e.pf, m: e.m }); B.nEtalon = essais.length; if (essais.length < K.nEtalon) return surEtalon({ ok: true, n: essais.length });
    const milieu = (k) => [...essais].map((x) => x[k]).sort((x, y) => x - y)[Math.floor(essais.length / 2)]; B.axe = unit([0, 1, 2].map((i) => essais.reduce((s, x) => s + x.a[i], 0))); B.ref = milieu('v'); const m = milieu('m'), bras = m / (B.ref * RAD); B.refM = bras > 0.25 && bras < 1.6 ? m : 0; repos = K.repos; remise(); vers('repos'); surEtalon({ ok: true, n: essais.length, fini: true, ref: B.ref, refM: B.refM });
  }
  function liberer(t) {
    const j = Math.max(0.03, bloquee ?? charge()), tw = tors / RAD, tenu = B.tenu || T - tenuA < K.pouce;
    const c = { j, w: pic, m: B.refM && picM > 0.4 ? picM : null, amplitude: ang - mini, d: -B.direction * RAD, e: Math.abs(tw) < 20 ? 0 : borne((tw - Math.sign(tw) * 20) / 45, -1, 1), l: borne((ang - 12) * 0.12, -5, 5), t }; repos = K.repos; calme = 0; remise(); B.puissance = j; B.refus = null;
    vers('fini'); if (tenu) surLancer(c); else { surEssai(c); }
  }
  // q : orientation · w : rotation (rad/s, axes du téléphone) · dt en secondes · t : instant de la mesure · haut : accéléromètre, pesanteur comprise (m/s², axes du téléphone, vers le haut au repos)
  B.maj = (q, w0, dt, t, haut = null) => {
    if (!q) return; T += dt; const w = filtrer(w0, dt), v = Math.hypot(...w) / RAD; B.vitesse = v; calme = v < K.calme ? calme + dt : 0; tI += dt; rI = rI.map((x, i) => x + (w[i] * dt) / RAD); if (haut) sI = sI.map((x, i) => x + haut[i] * dt); if (Math.hypot(...rI) > K.immobile) { rI = [0, 0, 0]; sI = [0, 0, 0]; tI = immo = 0; pI = null; } else if (tI > 0.4) { immo += tI; const h = haut && Math.abs(Math.hypot(...sI) / tI - 9.81) < 0.6 ? unit(sI) : null; if (B.etat === 'pret' && immo > 0.25 && Math.hypot(...V) < 12) hPose = pI; pI = immo > 0.6 ? h : null; rI = [0, 0, 0]; sI = [0, 0, 0]; tI = 0; }     // pesanteur au repos : ni la première mesure (fin du geste d'avant), ni la dernière (un geste part peut-être) ; sans elle, le gyroscope suffit
    peser(haut, dt); deplacer(q, haut, dt, calme > 0.12); B.main = Math.hypot(...vm);
    if (B.etat === 'etalon') return etalonner(w, v, dt); if (!B.axe) return; if (B.etat === 'attente') vers('repos'); if (repos > 0) { repos -= dt; calme = 0; return; } surveiller(v, dt); viser(q, w, v, dt); if (!B.tenu && !B.enBas && !['arme', 'avant', 'fini'].includes(B.etat)) { if (B.etat !== 'repos') { remise(); vers('repos'); } return; }     // lever ou baisser le bras pour regarder son téléphone n'est pas un geste
    const seuil = B.seuil = Math.max(K.mini, B.ref * K.seuil) / B.sens;
    // 1 ─ préparation
    if (B.etat === 'fini' || B.etat === 'repos') { B.angle *= 1 - Math.min(1, dt * 6); if (calme > K.calmePret) { remise(); vers('pret'); } return; }
    if (B.etat === 'pret') {
      V = V.map((x, i) => x + (w[i] * dt) / RAD); let l = Math.hypot(...V); if (immo > 0.25 && l < 12) { V = [0, 0, 0]; l = tV = pV = garde = 0; demi = false; }           // vraiment posé : c'est d'ici que part la jauge
      tV = l < 3 ? 0 : tV + dt; const u = unit(V), c = l ? dot(u, B.axe) : 0, r = dot(w, u) / RAD; pV = Math.max(pV, r); B.angle = c * l; J.maj(-c * l, dt); B.puissance = l > 3 && c < -0.3 ? charge() : 0;
      if (r > 10) demi = false; if (r < -25 && l < K.recul) { tV = pV = 0; if (!demi && l > 2) { demi = true; garde++; } if (garde > 5) { garde = 0; refuser('secousse'); vers('repos'); calme = 0; } return; }     // aller-retour trop court : ce n'est pas un bras qui recule
      if (l < K.recul) return; if (c > 0.3) { if (r < 25) { if (pV > seuil) refuser('sans-recul'); tV = pV = 0; } return; } if (c > -0.3) { if (l > 40) { refuser('travers'); vers('repos'); calme = 0; } return; }
      if (tV < K.dureeRecul) { if (r < 0) { refuser('secousse'); vers('repos'); calme = 0; } return; } F = unit(V).map((x) => -x); ang = mini = -l; tRecul = tV; tArme = 0; vers('arme'); return;
    }
    // 2 ─ armement : le bras peut reculer encore, s'arrêter derrière, ou revenir doucement sans rien lancer
    const av = dot(w, F) / RAD; ang += av * dt; if (B.etat === 'arme' && hPose && calme > 0.3 && immobile(v)) ang += (-Math.acos(borne(dot(unit(pes), hPose), -1, 1)) / RAD - ang) * Math.min(1, dt / 0.6);     // le gyroscope donne l'angle à l'instant même ; bras tenu en arrière, la pesanteur le recale
     B.angle = ang; B.avant = av; J.maj(-ang, dt); B.puissance = bloquee ?? charge();
    if (B.etat === 'arme') {
      tArme += dt; if (ang < mini) mini = ang; if (av < -20) { const g = unit(F.map((x, i) => x * 40 - (w[i] * dt) / RAD)); F = g; } B.amplitude = -mini;
      const ec = calme > 0.2 ? ecartAplomb(v) : 180; if ((calme > 0.2 && (ang > -4 || (ec < K.aplomb && -ang > ec + 25))) || (immo > 0.2 && (ang > -12 || tArme > K.attente))) { remise(); vers('pret'); return; }     // bras posé le long du corps : l'élan repart de là
      if (av > seuil) { avantRemis(); bloquee = B.puissance = charge(); vers('avant'); } else { if (av > pic) pic = av; if (ang > mini + 55 && av < pic * 0.5 && pic > seuil * 0.55) { refuser('doux'); mini = ang; pic = 0; } return; }
    }
    // 3 ─ lancer
    tAvant += dt; tot += v * dt; droit += Math.max(0, av) * dt; W = W.map((x, i) => x + w[i] * dt); tors += (w[1] - av * RAD * F[1]) * dt; hist.push([T, av]); if (hist.length > 4) hist.shift(); if (av > pic) pic = av; picM = Math.max(picM, B.main); B.amplitude = ang - mini;
    const chemin = (ang - mini) / Math.max(1, -mini), h = hist[Math.max(0, hist.length - 3)], pente = hist.length > 2 ? ((av - h[1]) / (T - h[0])) * 0.0167 : 1e9, amp = ang - mini;
    const sommet = chemin >= K.retour && pente < pic * K.sommet && av > pic * 0.8, passe = chemin >= 0.55 && av < pic * K.chute, fin = av < pic * 0.45;
    if (!sommet && !passe && !fin && ang < 75) return;
    if (amp < K.avance || tAvant < K.dureeAvance) { if (!fin) return; refuser(tAvant < 0.12 ? 'secousse' : 'court'); mini = ang; F = F || B.axe; avantRemis(); if (ang > -8) { vers('repos'); calme = 0; } else vers('arme'); return; }
    // 4 ─ libération
    if (droit / Math.max(1, tot) < K.droit) { refuser('travers'); avantRemis(); vers('repos'); calme = 0; return; }
    if (B.refM && haut && picM / (pic * RAD) < K.main * (B.refM / (B.ref * RAD))) { refuser('secousse'); avantRemis(); vers('repos'); calme = 0; return; }
    if (fin && chemin < 0.55) { mini = Math.min(mini, ang); avantRemis(); vers('arme'); return; }                  // élan interrompu : on peut recommencer
    liberer(t);
  };
  // 🩺 pour l'espace de test et le diagnostic
  B.diag = () => ({ etat: B.etat, tenu: B.tenu, enBas: B.enBas, angle: B.angle, vitesse: B.vitesse, avant: B.avant, seuil: B.seuil, main: B.main, amplitude: B.amplitude, puissance: B.puissance, calme, ref: B.ref, refM: B.refM, sens: B.sens, gain: B.gain, axe: B.axe, axeGeste: F, refus: B.refus && T - B.refus.t < 4 ? B.refus.raison : null });
  return B;
}
