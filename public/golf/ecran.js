// ⛳ Le jeu côté écran : relie le terrain, la physique, les golfeurs, la caméra et l'affichage.
import * as THREE from './vendor/three.js';
import RAPIER from './vendor/rapier.js';
import { creerTerrain } from './parcours/terrain.js';
import { MONDES } from './parcours/mondes.js';
import { creerMonde, depart, porteePutter, PAS } from './physique/monde.js';
import { creerScene } from './moteur/scene.js';
import { creerSol } from './moteur/sol.js';
import { creerDecor } from './moteur/decor.js';
import { creerEffets } from './moteur/effets.js';
import { creerCamera } from './moteur/camera.js';
import { creerGolfeur } from './personnage/golfeur.js';
import { creerInterface } from './interface.js';

const lire = (f) => fetch(new URL(f, import.meta.url)).then((r) => r.json());
let pret = null;
const charger = () => (pret = pret || Promise.all([lire('clubs.json'), lire('parcours/trous.json'), RAPIER.init()]).catch((e) => { pret = null; throw e; }));

// joueur(id) → { nom, couleur, visage } · envoyer(type, données) → serveur · sons : bruitages · actif() → la partie est toujours affichée
export async function creerGolf({ scene: boite, joueur, envoyer, sons, actif, quality }) {
  const [CLUBS, TROUS] = await charger();
  const canvas = boite.querySelector('canvas');
  const M = creerScene(canvas); M.demarrer(quality);
  const effets = creerEffets(M.scene), ui = creerInterface(boite, CLUBS);
  const vent = { temps: { value: 0 }, souffle: { value: new THREE.Vector2() } };
  let g = null, trou = null, raf = 0, avant = performance.now(), acc = 0, cache = false, mort = false;
  const acteurs = new Map();
  const matBalle = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, envMapIntensity: 0.9 }), geoBalle = new THREE.SphereGeometry(0.05, 20, 16);
  // repère de visée : pointillés au sol et cercle d'arrivée
  const visee = new THREE.Group(), pointG = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), pointM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const points = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(pointG, pointM); visee.add(m); return m; });
  const anneau = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false })); visee.add(anneau); M.scene.add(visee);

  function chargerTrou(cle, T) {
    viderTrou(); const W = MONDES[T.monde] || MONDES.campagne; M.monde(W); effets.monde(W);
    const terrain = creerTerrain(T), monde = creerMonde(RAPIER, terrain), sol = creerSol(terrain, vent.temps), decor = creerDecor(terrain, vent, T.graine);
    M.scene.add(sol.mesh, decor.groupe);
    trou = { cle, T, terrain, monde, sol, decor, camera: creerCamera(M.camera, terrain), survol: 0 };
    ui.carte(terrain);
  }
  function viderTrou() {
    for (const a of acteurs.values()) retirer(a); acteurs.clear();
    if (!trou) return;
    M.scene.remove(trou.sol.mesh, trou.decor.groupe); trou.decor.detruire(); trou.sol.mesh.geometry.dispose(); trou.sol.mesh.material.dispose(); trou.sol.uni.zones.value.dispose(); trou.monde.liberer(); trou = null;
  }
  function creerActeur(id) {
    const j = joueur(id), golfeur = creerGolfeur(j), bille = new THREE.Mesh(geoBalle, matBalle); bille.castShadow = true;
    M.scene.add(golfeur.groupe, bille);
    const a = { id, nom: j.nom, couleur: j.couleur, golfeur, bille, trainee: effets.trainee(j.couleur), balle: trou.monde.creerBalle(), aim: 0, club: 'fer', volId: 0, vol: null, place: '', e: '', phase: 'attend' };
    acteurs.set(id, a); return a;
  }
  function retirer(a) { a.golfeur.detruire(); a.trainee.retirer(); M.scene.remove(a.bille); a.balle.retirer(); }
  const cap = (a) => { const p = a.balle.p; return trou.terrain.viser(p.x, p.z) + (a.aim * Math.PI) / 180; };

  // ─── Nouvel état du serveur ───
  function maj(etat) {
    g = etat;
    if (g.phase !== 'play') { cache = true; return; }
    cache = false;
    const cle = `${g.parcours.id}|${g.trou.i}|${g.debut}`;
    if (!trou || trou.cle !== cle) {
      const P = TROUS.parcours.find((p) => p.id === g.parcours.id) || TROUS.parcours[0]; chargerTrou(cle, { ...(g.trou.i < 0 ? TROUS.essai : P.trous[g.trou.i]), monde: P.id });
      trou.survol = !g.practice && Object.values(g.balles).every((b) => !b.coups) ? 5.2 : 0;
      trou.camera.aller(g.practice ? 'practice' : trou.survol ? 'survol' : 'adresse', true); ui.voile();
      ui.titre(g); trou.tour = null; avant = performance.now();
    }
    trou.monde.vent(g.vent.x, g.vent.z); vent.souffle.value.set(g.vent.x, g.vent.z);
    for (const id of g.players) {
      if (!joueur(id)) continue;
      const a = acteurs.get(id) || creerActeur(id), b = g.balles[id], v = g.vols[id];
      if (v && !v.fini && v.id > a.volId) { a.volId = v.id; poserActeur(a, b); preparer(a, v); }
      else if (!v && a.phase !== 'attend') { a.phase = 'attend'; a.vol = null; a.golfeur.repos(); a.trainee.vider(); a.place = ''; }
      if (!v && a.phase === 'attend') poserActeur(a, b);
    }
    if (g.tour !== trou.tour) { trou.tour = g.tour; const a = acteurs.get(g.tour); if (a) { a.aim = 0; ui.tour(a, g); sons.tour?.(); } }
    ui.maj(g);
  }
  function poserActeur(a, b) {
    const k = `${b.x}|${b.z}|${b.coups}`; if (a.place === k) return;
    const nouveau = a.place !== ''; a.place = k;
    a.balle.poser(b.x, b.z); a.trainee.vider(); if (nouveau || !g.practice) a.aim = g.vols[a.id] ? a.aim : 0;
    if (trou.camera.mode !== 'survol' && !g.practice) { a.neuf = true; }
  }
  function preparer(a, v) {
    const b0 = g.balles[a.id];
    if (trou.camera.mode === 'survol') { trou.camera.aller('adresse', true); trou.camera.maj(0, { balle: a.balle.p, dir: cap(a), dist: b0.dist, putt: v.coup.club === 'putter', vitesse: a.balle.v, duree: 5 }); }
    a.vol = v; a.club = v.coup.club; a.aim = v.coup.aim; a.phase = 'frappe'; trou.survol = 0;
    a.golfeur.club(a.club); a.golfeur.placer(a.balle.p, cap(a)); sons.elan?.(v.coup.power);
    const b = g.balles[a.id];
    a.golfeur.frapper(() => {
      if (mort || !trou || !acteurs.has(a.id)) return;
      const p = { ...a.balle.p }, d = depart(CLUBS, v.coup, b.sol, b.dist, cap(a), trou.terrain.W.gravite);
      a.balle.lancer(d); a.phase = 'vol'; a.arret = 0;
      effets.impact(b.sol, p, v.coup.club === 'putter' ? 0 : 6 + v.coup.power * 12); sons.frappe(v.coup.club, v.coup.power, b.sol);
      if (v.coup.club !== 'putter') trou.camera.secouer(0.05 * v.coup.power);
      ui.puissance(a, v.coup);
    });
    if (!g.practice) trou.camera.aller('vol');
  }

  // ─── Mouvement du téléphone, en direct ───
  function club(m) {
    const a = acteurs.get(m.p); if (!a || !trou) return;
    a.e = m.e; a.pw = m.pw || 0; a.gaucher = !!m.g; a.golfeur.gaucher(a.gaucher);
    if (a.phase !== 'attend') return;
    if (CLUBS.clubs[m.club]) a.club = m.club;
    if (g.practice || g.tour === a.id) { a.aim = m.aim; a.golfeur.angle(m.th, m.e === 'pret' || m.e === 'elan' || m.e === 'descente'); }
  }

  function evenements(a) {
    for (const e of a.balle.evenements.splice(0)) {
      if (e.type === 'rebond') { if (e.force > 1.2) { effets.impact(e.sol, e.p, e.force); sons.rebond(e.sol, e.force); } }
      else if (e.type === 'eau') { const E = trou.terrain.W.eau || {}; effets.eau(e.p); sons.eau(); if (!g.practice) ui.annonce(E.lave ? 'Dans la lave ! 🔥' : E.choco ? 'Dans le chocolat ! 🍫' : 'Plouf ! 💦', '+1 coup de pénalité', E.lave ? '#ff8a3d' : E.choco ? '#d89a64' : '#4fc3f7'); }
      else if (e.type === 'feuilles') { effets.feuilles(e.p); sons.feuilles(); }
      else if (e.type === 'dehors') { sons.dehors?.(); if (!g.practice) ui.annonce('Hors limites !', '+1 coup, on rejoue du même endroit', '#ff8a65'); }
      else if (e.type === 'trou') {
        sons.trou(g.practice ? 0 : g.balles[a.id]?.coups); effets.fete(trou.terrain.trou); a.golfeur.feter();
        if (!g.practice) { ui.score(g.balles[a.id].coups, g.trou.par); trou.camera.aller('trou'); }
      }
    }
  }

  const v3 = new THREE.Vector3();
  function boucle(t) {
    raf = requestAnimationFrame(boucle);
    if (!actif()) return detruire();
    const dt = Math.min(0.1, (t - avant) / 1000), brut = (t - avant) / 1000; avant = t;
    if (cache || !trou || !g) return;
    vent.temps.value += dt;
    const Tr = trou.terrain, cam = trou.camera, principal = acteurs.get(g.tour);
    // physique à pas fixe ; les longs vols sont un peu accélérés
    const enVol = [...acteurs.values()].filter((a) => a.phase === 'vol' && !a.balle.resultat);
    if (enVol.length) {
      const long = enVol.some((a) => a.balle.t > 1.2 && a.vol.coup.club !== 'putter') && !g.practice ? 1.3 : 1;
      acc += dt * long; let n = 0;
      while (acc >= PAS && n++ < 32) { trou.monde.pas(); acc -= PAS; for (const a of enVol) if (n % 3 === 0 && a.vol.coup.club !== 'putter') a.trainee.ajouter(a.balle.p); }
      if (acc > PAS * 4) acc = 0;
    } else acc = 0;
    for (const a of acteurs.values()) {
      if (a.phase === 'vol') {
        evenements(a);
        if (a.balle.resultat) {
          a.arret += dt;
          if (a.arret > (a.balle.resultat.eau ? 1.3 : 0.5)) { a.phase = 'fini'; const r = a.balle.resultat; envoyer('arret', { pid: a.id, id: a.vol.id, x: r.x, z: r.z, sol: r.sol, dedans: r.dedans, eau: r.eau, dehors: r.dehors, distance: r.distance }); if (!g.practice && !r.dedans && !r.eau && !r.dehors) ui.arret(a, r); }
        }
      }
      const visible = !!(g.practice || a === principal || (a.vol && a.phase !== 'attend'));   // un vrai booléen : Three.js affiche ce qui vaut null
      const p = a.balle.p, b = g.balles[a.id], dans = a.balle.resultat?.dedans, noye = a.balle.resultat?.eau;
      a.golfeur.groupe.visible = visible;
      if (visible) { if (a.phase === 'attend') { a.golfeur.club(a.club); a.golfeur.placer(p, cap(a)); } a.golfeur.maj(dt); }
      a.bille.visible = !noye && !(b.fini && a.phase === 'attend') && (visible || b.coups > 0) && !(dans && a.arret > 0.25);
      a.bille.position.set(p.x, p.y - (dans ? a.arret * 0.6 : 0), p.z);
      a.bille.scale.setScalar(Math.max(1, Math.min(9, M.camera.position.distanceTo(a.bille.position) / 13)));
      if (a.phase === 'vol') a.bille.rotation.x -= dt * 14;
      a.trainee.maj(M.camera);
    }
    // caméra
    const o = { balle: { x: 0, y: 0, z: 0 }, dir: 0, dist: 100, vitesse: { x: 0, y: 0, z: 0 }, putt: false, duree: trou.survol || 5, nb: acteurs.size };
    if (principal) { const p = principal.balle.p; o.balle = p; o.dir = cap(principal); o.dist = Math.hypot(p.x - Tr.trou.x, p.z - Tr.trou.z); o.vitesse = principal.balle.v; o.putt = principal.club === 'putter'; o.gaucher = principal.gaucher; }
    if (g.practice) cam.aller('practice');
    else if (cam.mode === 'survol' && !trou.survol) cam.aller('adresse');
    else if (principal?.phase === 'attend' && cam.mode !== 'survol') { const net = principal.neuf || cam.mode !== 'adresse'; if (net) { cam.aller('adresse', true); ui.voile(); principal.neuf = false; } }
    const tc = cam.maj(dt, o); if (cam.mode === 'survol' && tc > trou.survol) { trou.survol = 0; cam.aller('adresse'); if (principal) principal.neuf = false; }

    // repère de visée
    const vis = !g.practice && principal?.phase === 'attend' && cam.mode === 'adresse'; visee.visible = !!vis;
    trou.sol.uni.grille.value += ((vis && o.putt ? 1 : 0) - trou.sol.uni.grille.value) * Math.min(1, dt * 5);
    if (vis) {
      const b = g.balles[principal.id], C = CLUBS.clubs[principal.club], S = CLUBS.sols[b.sol] || CLUBS.sols.fairway, f = principal.club === 'putter' ? 1 : (principal.club === 'wedge' && S.wedge) || S.force;
      const portee = principal.club === 'putter' ? Math.min(o.dist * 1.05, porteePutter(b.dist)) : C.portee * f, dx = Math.sin(o.dir), dz = -Math.cos(o.dir), depuis = o.putt ? 0.35 : 3;
      points.forEach((m, i) => { const d = melangeQuad(depuis, portee, i / points.length, o.putt), x = o.balle.x + dx * d, z = o.balle.z + dz * d, l = v3.set(x, 0, z).distanceTo(M.camera.position); const e = Tr.eauEn(x, z); m.position.set(x, (e ? e.niveau : Tr.hauteur(x, z)) + 0.02, z); m.scale.setScalar(Math.max(0.012, l * 0.0032)); });
      const x = o.balle.x + dx * portee, z = o.balle.z + dz * portee, e = Tr.eauEn(x, z), r = Math.max(0.12, Math.hypot(x - M.camera.position.x, z - M.camera.position.z) * 0.02); anneau.visible = !o.putt; anneau.position.set(x, (e ? e.niveau : Tr.hauteur(x, z)) + 0.1, z); anneau.scale.setScalar(r * (1 + 0.08 * Math.sin(t / 180)));
      ui.viser(principal, b, o.dir, o.putt ? b.dist / porteePutter(b.dist) : b.dist / (C.portee * f));
    }
    const centre = principal && !g.practice ? (cam.mode === 'trou' ? Tr.trou : o.balle) : { x: 0, y: Tr.hauteur(0, -4), z: -4 };
    if (cam.mode !== 'survol') trou.decor.semer(centre.x, centre.z, M.Q.herbe);
    trou.decor.maj(M.camera, Math.atan2(-g.vent.z, g.vent.x || 0.001), false);
    M.ombre(cam.mode === 'survol' ? v3.set(M.camera.position.x, Tr.hauteur(M.camera.position.x, M.camera.position.z), M.camera.position.z) : centre, cam.mode === 'survol' ? 90 : o.putt && !g.practice ? 14 : 38);
    effets.maj(dt);
    M.dessiner(vent.temps.value);
    ui.image({ camera: M.camera, terrain: Tr, acteurs, principal, g, mode: cam.mode });
    if (brut < 0.25 && document.visibilityState === 'visible') M.surveiller(brut);
  }
  const melangeQuad = (a, b, t, putt) => a + (b - a) * (putt ? t : t * t * 0.6 + t * 0.4);

  function detruire() {
    if (mort) return; mort = true; cancelAnimationFrame(raf); viderTrou(); geoBalle.dispose(); matBalle.dispose(); M.detruire(); boite.remove();
  }
  const relancer = () => { avant = performance.now(); };
  document.addEventListener('visibilitychange', relancer);
  raf = requestAnimationFrame(boucle);
  return { maj, club, detruire, get mort() { return mort; }, _debug: { M, acteurs, get trou() { return trou; }, get g() { return g; } } };
}
