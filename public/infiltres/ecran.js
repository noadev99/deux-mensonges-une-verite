// 🥸 Les Infiltrés en 3D : la planque, la table ronde et les vraies cartes. Même contrat que la salle (public/salle/ecran.js) : public/js/salle.js la branche.
// Rien n'est décidé ici. La scène ne reçoit que des informations publiques ; un rôle n'arrive qu'une fois l'élimination votée.
// Une révélation est une fonction du temps écoulé depuis le vote (heure donnée par le serveur) : tous les écrans jouent la même au même moment.
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from '../rondins/moteur/scene.js';
import { creerPerso, oublierPersos } from '../rondins/moteur/perso.js';
import { creerEffets } from '../rondins/moteur/effets.js';
import { construire } from '../salle/lieux.js';
import { creerLot, cylindre, pose } from '../duel/moteur/matieres.js';
import { creerJeuDeCartes, ROLES, H as HC, L as LC } from './cartes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mel = (a, b, k) => a + (b - a) * k, vers = (v, dt) => 1 - Math.exp(-v * dt), borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pas = (t, a, b) => { const k = borne((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const TABLE = 0.86, RT = 2.1, RJ = 2.72, RC = 1.42, ASSISE = 0.42, X = V(1, 0, 0), Y = V(0, 1, 0);
// le conducteur d'une élimination, en secondes
export const T = { vol: 0.25, leve: 1.7, face: 2.7, tourne: 4.0, montre: 4.55, trappe: 5.5, rend: 6.5 };

export function creerSalle({ boite, joueur, format, quality }) {
  boite.classList.add('if'); const canvas = boite.querySelector('canvas'), noms = boite.querySelector('.sl-noms'), tel = format() === 'bande'; boite.insertAdjacentHTML('beforeend', '<div class="if-titre"></div><div class="if-volet"></div>'); const titre = boite.querySelector('.if-titre'), volet = boite.querySelector('.if-volet');
  const M = creerScene(canvas, { nom: 'infiltres', champ: 8, style: { contraste: 1.1, saturation: 1.08, vignette: 0.26, halo: 0.46, seuil: 1.1, ao: 1 } }); M.demarrer(quality);
  const lieu = construire('infiltres', M.scene, M.Q.part, M.hauteur || 900); M.ambiance(lieu.ambiance);
  const fx = creerEffets(M.scene, { fumee: 160, etoiles: 120 }), jeu = creerJeuDeCartes(M.scene), monde = new THREE.Group(); M.scene.add(monde);
  // ─── La table, les tabourets, les jetons, la trappe ───
  const mt = (o, d = null) => { const m = new THREE.MeshStandardMaterial(o); m.userData.matiere = d; return m; }, feutre = mt({ color: 0x1f6f55, roughness: 0.95 }, { matiere: 'tissu', relief: 0.6 }), bois = mt({ vertexColors: true, roughness: 0.4 }, { matiere: 'bois', relief: 0.7 }), or = mt({ color: 0xffc95a, roughness: 0.25, metalness: 0.7, emissive: 0x6a3a00, emissiveIntensity: 0.4 }), cuir = mt({ color: 0xb03048, roughness: 0.5 }, { matiere: 'tissu', relief: 0.3 });
  { const l = creerLot(); l.mettre(bois, cylindre(RT, RT - 0.08, 0.16, 0, TABLE - 0.09, 0, 0, 0, 0, 72), '#7a4024'); l.mettre(bois, pose(new THREE.TorusGeometry(RT - 0.02, 0.085, 12, 80), 0, TABLE - 0.02, 0, Math.PI / 2), '#8f4e2c'); l.mettre(bois, cylindre(0.34, 0.5, TABLE - 0.2, 0, (TABLE - 0.2) / 2, 0, 0, 0, 0, 28), '#5e2f1a'); l.mettre(bois, cylindre(0.95, 1.05, 0.12, 0, 0.06, 0, 0, 0, 0, 36), '#5e2f1a'); l.fondre(monde); }
  const f = new THREE.Mesh(new THREE.CircleGeometry(RT - 0.09, 72).rotateX(-Math.PI / 2), feutre); f.position.y = TABLE; f.receiveShadow = true; monde.add(f); for (const [r, e] of [[1.92, 0.012], [0.62, 0.01]]) { const a = new THREE.Mesh(new THREE.RingGeometry(r - e, r + e, 80).rotateX(-Math.PI / 2), or); a.position.y = TABLE + 0.004; monde.add(a); }
  const gSiege = new THREE.CylinderGeometry(0.4, 0.36, 0.12, 28), gPied = new THREE.CylinderGeometry(0.05, 0.07, ASSISE - 0.1, 12), gBase = new THREE.CylinderGeometry(0.26, 0.3, 0.05, 24), gJeton = new THREE.CylinderGeometry(0.105, 0.105, 0.034, 24), gTrou = new THREE.CircleGeometry(0.62, 40).rotateX(-Math.PI / 2), noir = new THREE.MeshBasicMaterial({ color: 0x050208 }), gBord = new THREE.TorusGeometry(0.62, 0.045, 8, 48).rotateX(Math.PI / 2);
  const trou = new THREE.Group(), fondTrou = new THREE.Mesh(gTrou, noir); fondTrou.position.y = 0.05; const bordTrou = new THREE.Mesh(gBord, or); bordTrou.position.y = 0.06; trou.add(fondTrou, bordTrou); trou.visible = false; monde.add(trou);
  const spot = new THREE.SpotLight(0xfff0d0, 0, 16, 0.24, 0.6, 1.4); spot.position.set(0, 6.4, 3); M.scene.add(spot, spot.target); const lueur = new THREE.PointLight(0xffffff, 0, 6, 1.6); M.scene.add(lueur);
  // pioche : quelques cartes empilées au centre
  const pioche = [0, 1, 2, 3, 4].map((i) => { const c = jeu.carte(); c.g.position.set((i % 2) * 0.01, TABLE + 0.015 + i * 0.017, 0); c.g.rotation.set(Math.PI / 2, 0, 0.12 - i * 0.05); return c; });

  const A = new Map(), cam = { p: V(0, 4.6, 12), cap: 0, pique: 0, fov: 34, pret: false }, v = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), p1 = V(), p2 = V(), dirC = V();
  let e = null, J = null, raf = 0, mort = false, avant = performance.now(), t = 0, manche = 0, donne = 99, show = null, joue = new Set(), etaitCine = false, etaitPlein = false, clePlaques = '', largeur = 3.4, indice = '', indiceT = 0, fin = false, gagnants = [], vote = [], cleT = '';
  const dureeShow = () => (show ? show.out + show.fin : 0), age = () => (show ? (performance.now() - show.t0) / 1000 : 99), cine = () => !!show && age() < dureeShow();
  const une = (cle, f) => { if (joue.has(cle)) return; joue.add(cle); f(); }, son = (n, g, k, d) => J?.son(n, g, k, d);
  function dire(gros, petit = '') { const k = gros + petit; if (k === cleT) return; cleT = k; titre.classList.toggle('on', !!gros); document.body.classList.toggle('if-dit', !!gros); if (!gros) return; titre.textContent = ''; const b = document.createElement('b'); b.textContent = gros; titre.append(b); if (petit) { const s = document.createElement('span'); s.textContent = petit; titre.append(s); } }

  // ─── État ───
  function retirer(k) { const a = A.get(k); if (!a) return; a.p.detruire(); a.carte.detruire(); a.siege.removeFromParent(); a.jeton.removeFromParent(); a.jeton.material.dispose(); a.tag.remove(); A.delete(k); }
  function asseoir(ids) {
    for (const k of [...A.keys()]) if (!ids.includes(k)) retirer(k); const n = ids.length, S = n <= 4 ? 1.25 : n === 5 ? 1.45 : n === 6 ? 1.62 : n === 7 ? 1.8 : 1.95; largeur = 1;
    ids.forEach((k, i) => {
      const j = joueur(k); if (!j) return; const cle = j.couleur + j.accessoire + j.visages.normal + j.nom; let a = A.get(k); if (a && a.cle !== cle) { retirer(k); a = null; }
      if (!a) {
        const p = creerPerso(j, i * 1.7), tag = document.createElement('span'), txt = document.createElement('b'), ind = document.createElement('em'), avantI = document.createElement('small'); ind.hidden = avantI.hidden = true; txt.style.font = 'inherit'; txt.textContent = j.nom; tag.append(avantI, ind, txt); tag.style.setProperty('--c', j.couleur); noms.append(tag);
        const siege = new THREE.Group(); for (const [g, m, y] of [[gSiege, cuir, ASSISE - 0.06], [gPied, or, (ASSISE - 0.1) / 2], [gBase, or, 0.025]]) { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; siege.add(o); }
        const jeton = new THREE.Mesh(gJeton, mt({ color: j.couleur, roughness: 0.35 })); jeton.castShadow = true; jeton.visible = false; monde.add(p.racine, siege, jeton); a = { k, j, cle, p, tag, ind, avantI, siege, jeton, carte: jeu.carte(), cap: 0, chute: 0, y: 0, vy: 0, saut: 0, fete: false, h: 0 }; A.set(k, a);
      }
      a.i = i; a.a = n < 2 ? 0 : mel(-S, S, i / (n - 1)); a.x = Math.sin(a.a) * RJ; a.z = -Math.cos(a.a) * RJ; a.siege.position.set(a.x, 0, a.z); largeur = Math.max(largeur, Math.abs(a.x) + 0.75);
      a.cp = V(Math.sin(a.a) * RC, TABLE + 0.013, -Math.cos(a.a) * RC); a.cq = -a.a * 0.32;
    });
  }
  function maj(etat) {
    e = etat; J = e.jeu; if (!J) return; const la = J.participants.filter((k) => joueur(k)); asseoir(la);
    if (J.manche !== manche) { if (manche || (J.phase === 'clues' && J.tour === 1 && J.sorties.length === 0)) donne = 0; manche = J.manche; for (const a of A.values()) { a.carte.vierge(); a.chute = 0; a.fete = false; a.p.feter(false); } }
    const s = J.show, nv = s && `${s.n}|${s.t0}`; if (s && show?.cle !== nv) { const nouveau = performance.now() - s.t0 < 2500; show = { ...s, cle: nv }; joue = new Set(); vote = []; if (!nouveau) joue.add('vieux'); }
    if (show && s) { show.out = s.out; show.fin = s.fin; } if (!s) show = null;
    // le recto n'est peint que pour un rôle déjà public
    for (const o of J.sorties) peindre(o.pid, o.role); if (J.final) for (const [k, r] of Object.entries(J.final.roles)) peindre(k, r);
    if (show?.out && J.dernier && !vote.length) vote = Object.entries(J.dernier.votes).filter(([a, b]) => A.has(a) && A.has(b)).map(([de, a], i) => ({ de, a, i }));
    const c = J.indice, ci = c ? `${J.manche}|${c.tour}|${c.pid}` : ''; if (ci !== indice) { indice = ci; indiceT = c && c.text && J.phase !== 'intro' ? 5 : 0; for (const a of A.values()) a.ind.hidden = true; if (indiceT && A.get(c.pid)) { const a = A.get(c.pid); a.ind.textContent = c.text; a.ind.hidden = false; a.saut = 1; } }
    fin = e.fin; const max = Math.max(0, ...Object.values(e.points || {})); gagnants = fin && max > 0 ? la.filter((k) => e.points[k] === max) : [];
    boite.classList.toggle('fin', fin); basculer(); if (!cam.pret) { cam.pret = true; M.taille(); cadrer(1); poserTout(0); M.prechauffer(); boite.classList.add('la'); avant = performance.now(); }
  }
  // plein écran : ce que les cartes de texte disaient est écrit au-dessus de chaque personnage (indices, puis votes, puis rôles une fois la scène finie)
  const NOMROLE = { ok: '🤝 Fidèle', inf: '🥸 Infiltré', blank: '❓ Sans mot' };
  function plaques() {
    const P = format() === 'plein' && !fin, c = cine(), cle = [P, c, J.phase, J.manche, J.tour, J.indices.length, A.size].join('|'); if (cle === clePlaques) return; const avant = clePlaques; clePlaques = cle; if (!P) { if (avant.startsWith('true')) for (const a of A.values()) a.ind.hidden = a.avantI.hidden = true; return; }
    for (const a of A.values()) {
      const l = J.indices.filter((i) => i.pid === a.k), der = l.at(-1); let gros = der ? der.text ?? '🎤 dit' : '', petit = l.slice(0, -1).map((i) => i.text).filter(Boolean).join(' · ');
      if (J.phase === 'out' || (J.phase === 'reveal' && c)) { const v = A.get(J.dernier?.votes?.[a.k]); gros = v ? `→ ${v.j.nom}` : ''; petit = ''; }
      if (J.phase === 'reveal' && !c && J.final) { gros = NOMROLE[J.final.roles[a.k]] || ''; petit = ''; }
      a.tag.classList.toggle('vote', J.phase === 'out' || (J.phase === 'reveal' && c)); a.ind.textContent = gros; a.ind.hidden = !gros; a.avantI.textContent = petit; a.avantI.hidden = !petit;
    }
  }
  function peindre(k, r) { const a = A.get(k); if (a) a.carte.peindre(r, a.j.nom, a.j.couleur); }
  // entrée et sortie du plein écran : un volet cache le changement de taille
  function basculer() { const c = cine(); const P = format() === 'plein'; if (c === etaitCine && P === etaitPlein) return; const coupe = !P || !etaitPlein; etaitCine = c; etaitPlein = P; document.body.classList.toggle('if-cine', c); if (!c) dire(''); if (!coupe) return; volet.classList.remove('on'); void volet.offsetWidth; volet.classList.add('on'); for (let i = 0; i < 13 && !M.taille(); i++); if (cam.pret) cadrer(1); }

  // ─── Caméra ───
  const CAMV = { p: V(), cap: 0, pique: 0 };
  function viser(b, px, py, pz, x, y, z, nx = 0, ny = 0) {      // place (x, y, z) au point (nx, ny) de l'image
    const tf = Math.tan((M.camera.fov * Math.PI) / 360), dx = x - px, dy = y - py, dz = z - pz; b.p.set(px, py, pz); b.cap = Math.atan2(-dx, -dz) + Math.atan(nx * tf * M.camera.aspect); b.pique = Math.atan2(dy, Math.hypot(dx, dz)) - Math.atan(ny * tf);
  }
  const large = (part, haut) => { const tf = Math.tan((M.camera.fov * Math.PI) / 360), asp = M.camera.aspect; return Math.max(largeur / (tf * asp * part), haut / tf); };
  function cadrer(k) {
    const C = M.camera, F = format(), c = cine(), pl = !c && F === 'plein', s = age(); const portrait = C.aspect < 1; C.fov = portrait ? 46 : 32; let nx = 0, part = 0.94, vis = 5;
    if (c && show.out && s < show.out) {
      const a = A.get(J.dernier?.pid), y = ASSISE + 0.8; if (a) {
        const pr = pas(s, 0.9, T.leve + 0.9), d = large(0.94, 2.1); dirC.set(-a.x * 0.5, 0, -a.z + 2.6).normalize();
        viser(CAMV, 0, 1.2 + d * 0.42, d * 0.92, 0, 1, 0); p1.copy(CAMV.p); const c0 = CAMV.cap, i0 = CAMV.pique, dd = (portrait ? 5.4 : 5.6) - pas(s, T.face, T.tourne) * 0.7;
        viser(CAMV, a.x + dirC.x * dd, 2.75, a.z + dirC.z * dd, a.x, y, a.z, portrait ? 0 : 0.42, portrait ? -0.44 : -0.05); CAMV.p.lerp(p1, 1 - pr); CAMV.cap = mel(c0, CAMV.cap, pr); CAMV.pique = mel(i0, CAMV.pique, pr); vis = 7;
      }
    } else {
      if (!c && F === 'cote') { nx = 0.6; part = 0.335; } else if (!c && F === 'bureau') { nx = 0.5; part = 0.46; }
      const d = large(part, F === 'bande' && !c ? 1.75 : 2.05) * (pl ? (A.size > 6 ? 1.3 : 1.23) * (J.phase === 'reveal' ? 1.1 : 1) : 1), z = Math.min(d, 19), ac = A.get(e?.actif), g = c || pl ? 0.5 : A.size > 6 ? 0.48 : 0.38;
      viser(CAMV, (ac ? ac.x * 0.12 : 0), 1.1 + z * g, z * 0.93, ac ? ac.x * 0.1 : 0, F === 'bande' && !c ? 1.35 : 1.12, 0, nx, c ? 0.02 : pl ? -0.2 : F === 'bande' ? -0.12 : 0); vis = 2.2;
    }
    const w = k === 1 ? 1 : vers(vis, k); cam.p.lerp(CAMV.p, w); cam.cap = mel(cam.cap, CAMV.cap, w); cam.pique = mel(cam.pique, CAMV.pique, w); const tr = fx.sec * 0.35;
    C.position.set(cam.p.x + Math.sin(t * 0.17) * 0.16 + (Math.random() - 0.5) * tr, cam.p.y + Math.sin(t * 0.23) * 0.07 + (Math.random() - 0.5) * tr, cam.p.z); C.rotation.set(cam.pique, cam.cap, 0, 'YXZ'); C.updateProjectionMatrix(); C.updateMatrixWorld();
  }

  // ─── Cartes : posées, distribuées, levées, retournées ───
  function poserTout(dt) {
    const s = age(), C = M.camera, tf = Math.tan((C.fov * Math.PI) / 360), sorties = new Map(J.sorties.map((o) => [o.pid, o.role])), dern = show?.out ? J.dernier?.pid : null, sf = show && show.fin ? s - show.out : -1, posees = J.manche > 0 && !fin;
    for (const c of pioche) c.g.visible = !fin && !(show?.out && s < show.out);
    for (const a of A.values()) {
      const g = a.carte.g, d = donne - 0.3 - a.i * 0.16; g.visible = posees && d > 0; if (!g.visible) continue; const montre = sorties.has(a.k);
      // à plat devant le joueur : dos visible, ou recto si le rôle est connu
      q1.setFromAxisAngle(Y, a.cq); q2.setFromAxisAngle(X, montre ? -Math.PI / 2 : Math.PI / 2); g.quaternion.copy(q1).multiply(q2); g.position.copy(a.cp); g.scale.setScalar(1); a.carte.eclairer(0);
      if (d < 0.6) { const k = pas(d, 0, 0.6); g.position.set(a.cp.x * k, a.cp.y + Math.sin(k * Math.PI) * 0.5, a.cp.z * k); q3.setFromAxisAngle(Y, (1 - k) * 5); g.quaternion.premultiply(q3); if (J.maitre) une(`donne${J.manche}${a.k}`, () => son('glisse', 0.16, 1.5 + Math.random() * 0.3)); }
      const eg = J.egalite.includes(a.k) ? 1 : 0; a.h = mel(a.h, eg, vers(6, dt)); if (a.h > 0.01) { g.position.y += a.h * (0.34 + Math.sin(t * 3 + a.i) * 0.05); q3.setFromAxisAngle(X, -a.h * 0.75); g.quaternion.premultiply(q3); }
      if (a.k === dern && s < show.out) {
        // la carte du condamné monte jusque devant la caméra, tremble, puis se retourne
        const portrait = C.aspect < 1, dist = Math.max(HC / ((portrait ? 0.4 : 0.66) * 2 * tf), LC / ((portrait ? 0.62 : 0.4) * 2 * tf * C.aspect)); p1.set((portrait ? 0 : -0.34) * tf * C.aspect * dist, (portrait ? 0.4 : 0.12) * tf * dist, -dist).applyMatrix4(C.matrixWorld);
        const m = pas(s, T.leve, T.face), rend = pas(s, T.rend, show.out - 0.05), fl = pas(s, T.tourne, T.montre), tr = pas(s, T.face, T.tourne) * (1 - fl), ang = Math.PI + Math.PI * 3 * fl + Math.sin(s * 2.6) * 0.32 * tr + Math.sin(s * 47) * 0.05 * tr;
        q1.setFromAxisAngle(Y, a.cq); q2.setFromAxisAngle(X, Math.PI / 2); p2.copy(a.cp); q3.copy(q1).multiply(q2);                                                        // départ : dos visible
        const qa = new THREE.Quaternion().setFromAxisAngle(Y, ang), qb = C.quaternion.clone().multiply(qa); q3.slerp(qb, m); g.position.lerpVectors(p2, p1, m); g.position.y += Math.sin(m * Math.PI) * 0.35 + Math.sin(s * 53) * 0.006 * tr; g.scale.setScalar(1 + 0.16 * Math.sin(borne((s - T.tourne) / (T.montre - T.tourne + 0.25)) * Math.PI));
        if (rend > 0) { q1.setFromAxisAngle(Y, a.cq); q2.setFromAxisAngle(X, -Math.PI / 2); q3.slerp(q1.multiply(q2), rend); g.position.lerp(a.cp, rend); } g.quaternion.copy(q3); p2.copy(g.position); a.carte.eclairer(m * (1 - rend));
        lueur.position.copy(p2).lerp(C.position, 0.35); lueur.color.set(ROLES[a.carte.role]?.lueur ?? 0xffffff); lueur.intensity = fl * (1 - rend) * 1.6;
        if (s > T.leve) une('leve', () => son('souffle', 0.35, 1.2)); for (const [i, x] of [T.face - 0.2, T.face + 0.45, T.tourne - 0.35].entries()) if (s > x) une(`c${i}`, () => son('coeur', 0.7)); if (s > T.tourne) une('tourne', () => son('glisse', 0.5, 1.1));
        if (s > T.montre - 0.12) une('montre', () => { const r = a.carte.role; son(r === 'ok' ? 'dommage' : 'juste', 0.55); fx.secousse(0.16); fx.etincelles(p2.x, p2.y, p2.z, 26, 1.1, new THREE.Color(ROLES[r].lueur).getStyle()); dire(r === 'ok' ? 'C\'était un fidèle…' : r === 'inf' ? 'Infiltré démasqué\u00a0!' : 'Pas de mot\u00a0!', a.j.nom); });
      }
      if (sf >= 0 && J.final) {
        // fin de manche : toutes les cartes se dressent et se retournent, l'une après l'autre
        const x = sf - 0.35 - a.i * 0.17, m = pas(x, 0, 0.45), fl = montre ? 1 : pas(x, 0.15, 0.7); q1.setFromAxisAngle(Y, a.cq); q2.setFromAxisAngle(X, -Math.PI / 2 + m * 0.62); q3.setFromAxisAngle(Y, Math.PI * (1 - fl)); g.quaternion.copy(q1).multiply(q2).multiply(q3); g.position.copy(a.cp); g.position.y += m * 0.26 + Math.sin(borne(x / 0.8) * Math.PI) * 0.45; if (x > 0.1 && !montre) une(`f${a.k}`, () => son('glisse', 0.3, 1.1 + a.i * 0.07));
      }
    }
    if (!(dern && s < show.out)) lueur.intensity = mel(lueur.intensity, 0, vers(8, dt));
    // jetons : chaque vote vole de son auteur jusqu'à la carte visée
    for (const a of A.values()) a.jeton.visible = false; const pile = {};
    if (show?.out) for (const o of vote) { const a = A.get(o.de), b = A.get(o.a); if (!a || !b) continue; const n = (pile[o.a] = (pile[o.a] || 0) + 1) - 1, k = pas(s, T.vol + o.i * 0.1, T.vol + 0.55 + o.i * 0.1); if (k <= 0 || (J.phase === 'clues' || J.phase === 'vote')) continue; const r = (RC + 0.02) / RC, cote = 0.46, bx = b.cp.x * r + Math.cos(b.a) * cote, bz = b.cp.z * r + Math.sin(b.a) * cote; a.jeton.visible = true; a.jeton.position.set(mel(a.x * 0.85, bx, k), mel(1.2, TABLE + 0.02 + n * 0.036, k) + Math.sin(k * Math.PI) * 0.9, mel(a.z * 0.85, bz, k)); a.jeton.rotation.set((1 - k) * 9, 0, (1 - k) * 5); if (k >= 1) une(`j${o.i}`, () => son('pose', 0.35, 1.3 + n * 0.08)); }
  }

  // ─── Les joueurs ───
  function animer(dt) {
    plaques();
    const s = age(), dern = show?.out ? J.dernier?.pid : null, scene = dern && s < show.out, sorties = new Map(J.sorties.map((o) => [o.pid, o.role])), final = J.final && show && s > show.out + 0.3 + (scene ? 9 : 0), F = J.final, parle = A.get(e.actif), W = canvas.clientWidth, HH = canvas.clientHeight; trou.visible = false;
    const gagne = (k) => (fin ? gagnants.includes(k) : F && final && s > show.out + 1.7 && (F.gagnant === 'ok' ? F.roles[k] === 'ok' : F.gagnant === 'blank' ? F.roles[k] === 'blank' : F.roles[k] === 'inf' || (F.roles[k] === 'blank' && F.vivants.includes(k))));
    if (F && final && s > show.out + 1.7) une('final', () => { son('fanfare', 0.45); son('hourra', 0.3, 1, 0.4); for (const x of [-2, 0, 2]) fx.confettis(x, 1.4, 0); dire(F.gagnant === 'ok' ? 'Les fidèles gagnent\u00a0!' : F.gagnant === 'imp' ? 'Les imposteurs gagnent\u00a0!' : 'Victoire volée\u00a0!', `Le mot : ${F.mot} · Mot des infiltrés : ${F.proche}`); }); else if (show?.fin && s > show.out && s < show.out + 1) dire('');
    for (const [k, a] of A) {
      const dehors = sorties.has(k) && !final && !fin, tombe = scene && k === dern, but = dehors && (!tombe || s > T.trappe + 0.35) ? 1 : 0;
      if (tombe) { const o = pas(s, T.trappe, T.trappe + 0.3) * (1 - pas(s, T.rend + 0.1, T.rend + 0.5)); if (o > 0) { trou.visible = true; trou.position.set(a.x, 0, a.z); trou.scale.setScalar(Math.max(0.01, o)); } if (s > T.trappe + 0.35) une('tombe', () => son('tombe', 0.5, 1.15)); }
      if (but) { a.vy -= 16 * dt; a.chute = Math.max(-3.2, a.chute + a.vy * dt); if (!tombe) a.chute = -3.2; } else { if (a.chute < 0) a.chute = Math.min(0, a.chute + 9 * dt); a.vy = 0; }
      if (a.saut > 0) { a.saut = Math.max(0, a.saut - dt * 2.4); } const y = ASSISE + a.chute + Math.sin(a.saut * Math.PI) * 0.28, vis = a.chute > -2.6; a.siege.position.y = a.chute; a.siege.visible = a.p.racine.visible = vis;
      // regard : le condamné, sinon celui qui parle, sinon ses voisins ; toujours un peu vers le public
      let cx = 0, cz = 1.4; const o = scene && s > 0.8 && k !== dern ? A.get(dern) : parle && parle !== a && !fin ? parle : null; if (o) { cx = o.x; cz = o.z + 0.5; } else if (parle === a) { cx = Math.sin(t * 0.9) * 2; cz = 2.4; } else cx = Math.sin(t * 0.43 + a.i * 2.1) * 1.6; let cap = Math.atan2(cx - a.x, cz - a.z); if (fin) cap = Math.atan2(-a.x * 0.4, 4); a.cap += Math.atan2(Math.sin(cap - a.cap), Math.cos(cap - a.cap)) * vers(6, dt);
      const fete = gagne(k) || (scene && k !== dern && s > T.montre && s < T.rend + 0.4 && J.dernier.role !== 'ok'); if (!!fete !== a.fete) { a.fete = !!fete; a.p.feter(a.fete); }
      if (tombe && s > 1.2 && s < T.montre) a.p.peur(0.2); if (scene && k !== dern && s > T.montre && J.dernier.role === 'ok') a.p.peur(0.2); if (J.egalite.includes(k)) a.p.peur(0.2);
      a.p.maj({ x: a.x, y, z: a.z, vx: 0, vy: a.vy, vz: 0, cap: a.cap, etat: tombe && s > T.trappe + 0.35 && vis ? 1 : 0 }, dt, t); a.p.racine.visible = vis; if (tombe && s > T.montre) a.p.expression(J.dernier.role === 'ok' ? 'ko' : 'peur'); a.p.corps.rotation.x = parle === a ? 0.1 : 0;
      // étiquette
      v.set(a.x, vis ? y + 1.62 + (a.fete ? 0.3 : 0) : 1.25, a.z).project(M.camera); a.tag.style.transform = `translate(${((v.x + 1) / 2) * W}px,${((1 - v.y) / 2) * HH}px) translate(-50%,-100%)`; a.tag.style.opacity = scene && s > T.leve && s < show.out ? 0 : ''; a.tag.classList.toggle('hors', dehors && !tombe); a.tag.classList.toggle('actif', k === e.actif && !fin); a.tag.style.visibility = v.z < 1 ? '' : 'hidden';
    }
    const cible = scene && s > 0.9 ? A.get(dern) : fin ? A.get(gagnants[0]) : parle; spot.intensity = mel(spot.intensity, cible ? (scene ? 46 : 34) : 0, vers(4, dt)); if (cible) { spot.target.position.lerp(p1.set(cible.x, 0.9, cible.z), vers(8, dt)); spot.position.x = mel(spot.position.x, cible.x * 0.5, vers(6, dt)); }
    M.soleil.intensity = mel(M.soleil.intensity, M.A.force * (scene && s > 0.9 && s < T.rend ? 0.35 : 1), vers(4, dt)); if (indiceT > 0 && (indiceT -= dt) <= 0 && format() !== 'plein') for (const a of A.values()) a.ind.hidden = true;
  }
  function image(dt) { t += dt; donne += dt; basculer(); lieu.maj(dt, t); cadrer(dt); poserTout(dt); animer(dt); fx.maj(dt, M.hauteur); M.soleil.target.position.set(0, 0, 0); M.dessiner(dt); }
  function boucle(w) {
    raf = requestAnimationFrame(boucle); if (mort || !cam.pret || !J || document.hidden) { avant = w; return; } const dt = (w - avant) / 1000; if (dt < 0.002) return;
    // téléphone : 30 images par seconde pour le décor, toutes les images pendant une révélation ; et rien pendant qu'on écrit
    if (tel && !cine() && dt < 0.031) return; if (tel && !cine() && !etaitCine && /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { avant = w; return; }
    avant = w; image(Math.min(0.06, dt)); M.surveiller(tel && !cine() ? dt / 2 : dt);
  }
  raf = requestAnimationFrame(boucle);
  return {
    maj, placer() { if (cam.pret) { for (let i = 0; i < 13 && !M.taille(); i++); cadrer(1); } }, get cine() { return cine(); }, infos: () => ({ lieu: 'infiltres', niveau: M.niveau, appels: M.renderer.info.render.calls, tris: M.renderer.info.render.triangles, geo: M.renderer.info.memory.geometries, tex: M.renderer.info.memory.textures, format: format(), age: age(), cine: cine() }),
    _debug: { M, A, get show() { return show; }, aller(x) { if (show) show.t0 = performance.now() - x * 1000; } }, get mort() { return mort; },
    detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); for (const k of [...A.keys()]) retirer(k); lieu.detruire(); jeu.detruire(); fx.detruire(); for (const m of [feutre, bois, or, cuir, noir]) m.dispose(); for (const g of [gSiege, gPied, gBase, gJeton, gTrou, gBord]) g.dispose(); oublierPersos(); M.detruire(); document.body.classList.remove('if-cine', 'if-dit'); boite.remove(); },
  };
}
