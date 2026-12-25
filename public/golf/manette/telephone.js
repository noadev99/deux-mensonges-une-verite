// ⛳ Le téléphone est le club : capteurs → détecteur de swing → serveur.
import { creerCapteurs } from './capteurs.js';
import { creerDetecteur } from './swing.js';
const CLE = 'golf-reglages';
const AIDES = { facile: 0.12, normal: 0.3, pro: 0.6 };

export async function creerManette({ emettre, frapper, vibrer, son, surChange }) {
  const CLUBS = await fetch(new URL('../clubs.json', import.meta.url)).then((r) => r.json());
  const R = Object.assign({ reference: 700, sens: 1, gaucher: false, tactile: false, calibre: false }, (() => { try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch (e) { return {}; } })());
  const DEFAUT = { plein: 5.6, putt: 5.2, doigt: 0.0085 }; R.rythme = { ...DEFAUT, ...R.rythme };
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (e) { /* stockage bloqué */ } };
  const M = { R, CLUBS, club: 'fer', aim: 0, peut: false, dernier: null, calib: null, message: '', etat: 'libre' };
  let envoi = 0, place = '';
  const D = creerDetecteur({ surEvenement(type, d) {
    if (type === 'etat') { M.etat = d.etat; if (d.etat === 'pret') { vibrer(25); son.pret(); } if (d.etat === 'pose') M.message = ''; diffuser(true); }
    if (type === 'annule') { M.message = d.raison === 'pouce' ? 'Garde ton pouce posé jusqu\'à la frappe' : 'Trop doux : frappe plus franchement'; }
    if (type === 'incline') M.message = 'Pointe le haut du téléphone vers le sol';
    if (type === 'frappe') touche(d);
    surChange();
  } });
  function regler() { D.reference = R.reference / R.sens; D.putter = M.club === 'putter' && !M.calib; }
  function touche(d) {
    if (M.calib) {
      M.calib.push(d.vitesse); vibrer([40, 40, 40]); son.frappe(1);
      if (M.calib.length >= 3) { const v = [...M.calib].sort((a, b) => b - a); R.reference = Math.max(220, Math.min(1900, ((v[0] + v[1]) / 2) * 0.97)); R.calibre = true; R.sens = 1; garder(); M.calib = null; M.message = 'C\'est réglé ! À toi de jouer 💪'; }
      regler(); return;
    }
    M.dernier = d; apprendre(d); vibrer(d.power > 0.7 ? [90, 30, 60] : [60]); son.frappe(d.power);
    if (M.peut) { M.peut = false; frapper({ club: M.club, power: d.power, face: d.face, loft: d.loft, aim: M.aim }); }
  }
  const C = creerCapteurs((q, w, dt) => { if (!R.tactile) { D.maj(q, w, dt); diffuser(); } });
  C.demarrer();   // sur Android les mesures arrivent souvent sans rien demander
  // Puissance annoncée pendant l'élan : la hauteur du club × le rythme habituel du joueur (vitesse à la balle par degré d'élan).
  // Ce rythme s'affine à chaque frappe, donc la jauge annonce de mieux en mieux la vraie puissance.
  const rythme = () => (R.tactile ? 'doigt' : M.club === 'putter' ? 'putt' : 'plein');
  let sommet = 0, dernierePw = 0;
  function annoncee() {
    if (M.etat === 'fini') return Math.min(1.1, dernierePw);
    if (M.etat !== 'pret' && M.etat !== 'elan' && M.etat !== 'descente') { sommet = 0; return 0; }
    const th = Math.max(0, D.theta); sommet = M.etat === 'descente' && !R.tactile ? D.sommet : M.etat === 'elan' && th > sommet * 0.86 ? Math.max(sommet, th) : th;   // la jauge reste en haut pendant la descente
    const k = rythme(), ref = k === 'doigt' ? 1 : D.reference * (k === 'putt' ? 0.42 : 1);
    dernierePw = (sommet * R.rythme[k]) / ref; return Math.min(1.1, dernierePw);
  }
  function apprendre(d) {
    if (!(d.elan > 5)) return; const k = rythme(), v = (k === 'doigt' ? d.power : d.vitesse) / d.elan;
    R.rythme[k] = Math.max(DEFAUT[k] * 0.4, Math.min(DEFAUT[k] * 2.5, R.rythme[k] * 0.6 + v * 0.4)); garder();
  }
  function diffuser(force) {
    const t = performance.now(), vif = M.etat !== 'libre' && M.etat !== 'pose';
    if (!M.actif || (!force && t - envoi < (vif ? 30 : 350))) return; envoi = t;
    emettre({ th: Math.round(D.theta * 10) / 10, g: R.gaucher, aim: M.aim, club: M.club, e: M.etat, pw: Math.round(annoncee() * 100) / 100 });
  }
  const battement = setInterval(() => { diffuser(); surChange(true); }, 400);
  // ─── Secours tactile : on tire vers le bas puis on lance vers le haut ───
  let tac = null;
  M.tactile = {
    bas(x, y) { if (!M.peut && !M.calib) return; tac = { x, y, max: 0, pts: [], h: Math.max(180, innerHeight * 0.3) }; M.etat = 'pret'; D.theta = 0; diffuser(true); surChange(); },
    bouge(x, y, t) {
      if (!tac) return; const d = (y - tac.y) / tac.h, avant = D.theta; D.theta = Math.max(-20, Math.min(1.15, d)) * 120; tac.max = Math.max(tac.max, d); tac.pts.push([x, y, t]); if (tac.pts.length > 6) tac.pts.shift();
      M.etat = D.theta > 12 ? 'elan' : M.etat;
      if (tac.max > 0.2 && avant > 0 && D.theta <= 0) {
        const a = tac.pts[0], v = (a[1] - y) / tac.h / Math.max(0.01, (t - a[2]) / 1000), p = Math.min(1, tac.max) * Math.min(1.08, 0.55 + v * 0.075);
        const sommetDoigt = Math.min(1.15, tac.max) * 120, face = Math.max(-14, Math.min(14, ((x - tac.x) / tac.h) * 40 * (D.aide / 0.3))); tac = null; M.etat = 'fini';
        if (!M.calib) touche({ power: Math.max(0.04, p), face: Math.abs(face) < 1.5 ? 0 : face, loft: 0, vitesse: 0, elan: sommetDoigt });
      }
      diffuser(); surChange();
    },
    haut() { if (tac) { tac = null; D.theta = 0; } M.etat = 'libre'; diffuser(true); surChange(); },
  };
  Object.assign(M, {
    capteurs: C, detecteur: D,
    tenir(v) { regler(); if (v && !M.peut && !M.calib) return; D.tenir(v); },
    // nouvel état du jeu : club conseillé, visée remise au centre quand la balle a bougé
    jeu({ actif, peut, balle, cle, aide }) {
      M.actif = actif; M.peut = peut; D.aide = AIDES[aide] || AIDES.normal;
      if (cle !== place && balle) { place = cle; M.aim = 0; M.club = M.conseil(balle); M.dernier = null; diffuser(true); }
      regler();
    },
    conseil(b) {
      if (b.sol === 'green') return 'putter';
      if (b.sol === 'bunker') return 'wedge';
      const f = CLUBS.sols[b.sol]?.force || 1; if (b.dist < 12 && b.sol === 'fairway') return 'putter';
      return ['wedge', 'fer', 'bois', 'driver'].find((c) => CLUBS.clubs[c].portee * f >= b.dist * 0.97) || (b.sol === 'depart' ? 'driver' : 'bois');
    },
    changer(s) { const o = CLUBS.ordre; M.club = o[(o.indexOf(M.club) + s + o.length) % o.length]; regler(); diffuser(true); surChange(); },
    viser(d) { M.aim = Math.max(-90, Math.min(90, Math.round((M.aim + d) * 10) / 10)); diffuser(true); surChange(); },
    centrer() { M.aim = 0; diffuser(true); surChange(); },
    calibrer() { M.calib = M.calib ? null : []; M.message = ''; regler(); surChange(); },
    reglage(k, v) { R[k] = v; garder(); regler(); surChange(); },
    arreter() { clearInterval(battement); C.arreter(); },
  });
  regler();
  return M;
}
