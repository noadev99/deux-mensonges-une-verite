// ⛳ Le téléphone est le club : capteurs → détecteur de swing → serveur.
import { creerCapteurs } from './capteurs.js';
import { creerDetecteur, creerJauge } from './swing.js';
const CLE = 'golf-reglages';
const AIDES = { facile: 0.12, normal: 0.3, pro: 0.6 };

export async function creerManette({ emettre, frapper, vibrer, son, surChange }) {
  const CLUBS = await fetch(new URL('../clubs.json', import.meta.url)).then((r) => r.json());
  const R = Object.assign({ pleine: 0, sens: 1, gaucher: false, tactile: false, calibre: false }, (() => { try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch (e) { return {}; } })());
  R.tactile = false; R.gaucher = false;      // chaque partie commence avec les capteurs, en droitier : ces deux choix ne sont pas gardés d'une fois sur l'autre
  const PLEINE = 125, PLEINE_PUTT = 56, PLEINE_DOIGT = 120;   // hauteur d'élan (degrés) qui donne 100 %
  if (!R.pleine) { R.pleine = PLEINE; R.sens = 1; R.calibre = false; delete R.reference; delete R.rythme; }   // anciens réglages : ils mesuraient la vitesse
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ ...R, tactile: undefined, gaucher: undefined })); } catch (e) { /* stockage bloqué */ } };
  const M = { R, CLUBS, club: 'fer', aim: 0, peut: false, dernier: null, calib: null, message: '', etat: 'libre' };
  let envoi = 0, place = '';
  // Le club reste celui du joueur d'un coup à l'autre. Seul le green sort le putter ; ensuite on retrouve le club d'avant.
  // Gardé dans l'onglet : recharger la page ne le change pas.
  const CLE_CLUB = 'golf-club', K = Object.assign({ club: '', garde: '', vert: false, trou: null }, (() => { try { return JSON.parse(sessionStorage.getItem(CLE_CLUB) || '{}'); } catch (e) { return {}; } })());
  function prendre(club) {
    M.club = K.club = club; if (!K.vert && club !== 'putter') K.garde = club;
    try { sessionStorage.setItem(CLE_CLUB, JSON.stringify(K)); } catch (e) { /* stockage bloqué */ }
  }
  function choisir(balle, trou) {
    const vert = balle.sol === 'green', change = vert !== K.vert || trou !== K.trou; K.vert = vert; K.trou = trou;
    if (vert) return prendre(change || !K.club ? 'putter' : K.club);
    prendre((change && K.club === 'putter' ? K.garde : K.club) || M.conseil(balle));
  }
  const D = creerDetecteur({ surEvenement(type, d) {
    if (type === 'etat') { M.etat = d.etat; if (d.etat === 'pret') { vibrer(25); son.pret(); } if (d.etat === 'pose') M.message = ''; diffuser(true); }
    if (type === 'annule') { M.message = d.raison === 'pouce' ? 'Garde ton pouce posé jusqu\'à la frappe' : 'Pour frapper, ramène le club d\'un coup sec'; }
    if (type === 'incline') M.message = 'Pointe le haut du téléphone vers le sol';
    if (type === 'frappe') touche(d);
    surChange();
  } });
  function regler() { D.putter = M.club === 'putter' && !M.calib; D.pleine = (D.putter ? PLEINE_PUTT : R.pleine) / R.sens; }
  function touche(d) {
    if (M.calib) {
      M.calib.push(d.elan); vibrer([40, 40, 40]); son.frappe(1);
      if (M.calib.length >= 3) { const v = [...M.calib].sort((a, b) => b - a); R.pleine = Math.max(60, Math.min(200, ((v[0] + v[1]) / 2) * 0.97)); R.calibre = true; R.sens = 1; garder(); M.calib = null; M.message = 'C\'est réglé ! À toi de jouer 💪'; }
      regler(); return;
    }
    M.dernier = d; dernierePw = d.power; vibrer(Math.round(18 + 27 * Math.min(1, d.power)));      // légère, un peu plus marquée quand on tape fort
    son.frappe(d.power);
    if (M.peut) { M.peut = false; frapper({ club: M.club, power: d.power, face: d.face, loft: d.loft, aim: M.aim }); }
  }
  const C = creerCapteurs((q, w, dt) => { if (!R.tactile) { D.maj(q, w, dt); diffuser(); } });
  C.demarrer();   // sur Android les mesures arrivent souvent sans rien demander
  // Ce que montre la barre : exactement la puissance qui partira si on frappe maintenant.
  let dernierePw = 0; const JD = creerJauge();
  function annoncee() {
    if (M.etat === 'fini') return dernierePw;
    if (M.etat !== 'pret' && M.etat !== 'elan' && M.etat !== 'descente') return 0;
    return R.tactile ? Math.min(1.1, JD.niveau / PLEINE_DOIGT) : D.puissance();
  }
  M.annoncee = annoncee;
  function diffuser(force) {
    const t = performance.now(), vif = M.etat !== 'libre' && M.etat !== 'pose';
    if (!M.actif || (!force && t - envoi < (vif ? 30 : 350))) return; envoi = t;
    emettre({ th: Math.round(D.theta * 10) / 10, g: R.gaucher, aim: M.aim, club: M.club, e: M.etat, pw: Math.round(annoncee() * 100) / 100 });
  }
  const battement = setInterval(() => { diffuser(); surChange(true); }, 400);
  // ─── Secours tactile : on tire vers le bas puis on lance vers le haut ───
  let tac = null;
  M.tactile = {
    bas(x, y) { if (!M.peut && !M.calib) return; JD.remise(); tac = { x, y, t: 0, h: Math.max(180, innerHeight * 0.3) }; M.etat = 'pret'; D.theta = 0; diffuser(true); surChange(); },
    bouge(x, y, t) {
      if (!tac) return; const avant = D.theta; D.theta = Math.max(-20, Math.min(1.15, (y - tac.y) / tac.h) * 120);
      JD.maj(D.theta, tac.t ? (t - tac.t) / 1000 : 0.016); tac.t = t;
      if (D.theta > 12) M.etat = JD.bloque ? 'descente' : 'elan';
      if (avant > 0 && D.theta <= 0 && (M.etat === 'elan' || M.etat === 'descente')) {
        if (!JD.bloque || JD.niveau < 12) { M.etat = 'pret'; JD.remise(); }           // doigt ramené doucement : pas de frappe
        else {
          const face = Math.max(-14, Math.min(14, ((x - tac.x) / tac.h) * 40 * (D.aide / 0.3))), power = Math.max(0.04, annoncee()); tac = null; M.etat = 'fini';
          if (!M.calib) touche({ power, face: Math.abs(face) < 1.5 ? 0 : face, loft: 0, elan: JD.niveau });
        }
      }
      diffuser(); surChange();
    },
    haut() { if (tac) { tac = null; D.theta = 0; } M.etat = 'libre'; diffuser(true); surChange(); },
  };
  Object.assign(M, {
    capteurs: C, detecteur: D,
    tenir(v) { regler(); if (v && !M.peut && !M.calib) return; D.tenir(v); },
    // nouvel état du jeu : club conservé, visée remise au centre quand la balle a bougé
    jeu({ actif, peut, balle, cle, trou, aide }) {
      M.actif = actif; M.peut = peut; D.aide = AIDES[aide] || AIDES.normal;
      if (cle !== place && balle) { place = cle; M.aim = 0; choisir(balle, trou); M.dernier = null; diffuser(true); }
      regler();
    },
    conseil(b) {
      if (b.sol === 'green') return 'putter';
      if (b.sol === 'bunker') return 'wedge';
      const f = CLUBS.sols[b.sol]?.force || 1; if (b.dist < 12 && b.sol === 'fairway') return 'putter';
      return ['wedge', 'fer', 'bois', 'driver'].find((c) => CLUBS.clubs[c].portee * f >= b.dist * 0.97) || (b.sol === 'depart' ? 'driver' : 'bois');
    },
    changer(s) { const o = CLUBS.ordre; prendre(o[(o.indexOf(M.club) + s + o.length) % o.length]); regler(); diffuser(true); surChange(); },
    viser(d) { M.aim = Math.max(-90, Math.min(90, Math.round((M.aim + d) * 10) / 10)); diffuser(true); surChange(); },
    centrer() { M.aim = 0; diffuser(true); surChange(); },
    calibrer() { M.calib = M.calib ? null : []; M.message = ''; regler(); surChange(); },
    reglage(k, v) { R[k] = v; garder(); regler(); surChange(); },
    arreter() { clearInterval(battement); C.arreter(); },
  });
  regler();
  return M;
}
