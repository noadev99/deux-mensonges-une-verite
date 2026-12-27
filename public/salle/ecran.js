// 🎭 La salle : le décor 3D des jeux de cartes, de mots et de bluff. Les cartes restent en HTML (lisibles), la scène vit à côté.
// Elle ne reçoit que ce que tout le monde voit déjà : qui parle, qui a répondu, les points, les éliminés. Jamais un rôle ou un mot secret.
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from '../rondins/moteur/scene.js';
import { creerPerso, oublierPersos } from '../rondins/moteur/perso.js';
import { construire, LIEUX } from './lieux.js';

const borne = (x) => Math.max(-4.5, Math.min(4.5, x)), mel = (a, b, k) => a + (b - a) * k, vers = (v, dt) => 1 - Math.exp(-v * dt);
// joueur(id) → { nom, couleur, accessoire, visages } · format() → 'cote' (télé, cartes à gauche), 'plein' ou 'bande' (haut du téléphone)
export function creerSalle({ boite, joueur, format, quality }) {
  const canvas = boite.querySelector('canvas'), noms = boite.querySelector('.sl-noms'), tel = format() === 'bande';
  const M = creerScene(canvas, { nom: 'salle', champ: 13, style: { contraste: 1.08, saturation: 1.1, vignette: 0.18, halo: 0.42, seuil: 1.15, ao: 0.9 } }); M.demarrer(quality);
  const troupe = new THREE.Group(), A = new Map(), v = new THREE.Vector3(), spot = new THREE.SpotLight(0xfff0d0, 0, 16, 0.24, 0.6, 1.4); M.scene.add(troupe, spot, spot.target); // gradins : à partir de deux rangs, ceux de derrière sont surélevés
  const boisG = new THREE.MeshStandardMaterial({ color: 0x5b3f8f, roughness: 0.55 }), gradins = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), boisG); m.receiveShadow = m.castShadow = true; m.visible = false; troupe.add(m); return m; }); spot.position.set(0, 8.4, 5);
  let lieu = null, id = '', etat = null, raf = 0, mort = false, avant = performance.now(), t = 0, reste = 0, phase = '', gagnants = [], actif = null, faits = new Set(), points = null, fin = false, bientot = 0;
  const cam = { x: 0, y: 3.9, z: 13, cap: 0, pique: 0, pret: false }, but = { ...cam };

  function poser(n) {
    if (n === id) return; id = n; boite.classList.remove('la'); clearTimeout(bientot);
    const faire = () => { if (mort) return; lieu?.detruire(); lieu = construire(n, M.scene, M.Q.part, M.hauteur || 900); M.ambiance(lieu.ambiance); placer(); cadrer(1); M.prechauffer(); boite.classList.add('la'); avant = performance.now(); };
    if (lieu) bientot = setTimeout(faire, 260); else faire();
  }
  function maj(e) {
    etat = e; poser(LIEUX[e.lieu] ? e.lieu : 'salon');
    const vus = new Set(e.joueurs); for (const [k, a] of A) if (!vus.has(k)) { a.p.detruire(); a.tag.remove(); A.delete(k); }
    for (const [i, k] of e.joueurs.entries()) {
      const j = joueur(k); if (!j) continue; let a = A.get(k); const cle = j.couleur + j.accessoire + j.visages.normal;
      if (a && a.cle !== cle) { a.p.detruire(); a.tag.remove(); A.delete(k); a = null; }
      if (!a) { const p = creerPerso(j, i * 1.7), tag = document.createElement('span'); tag.style.setProperty('--c', j.couleur); noms.append(tag); troupe.add(p.racine, p.ombre); a = { p, tag, cle, x: 0, z: 0, bx: 0, bz: 0, y: 3 + (i % 5) * 0.4, vy: 0, cap: 0, vx: 0, vz: 0, joie: 0, peur: 0, saut: 9, neuf: true }; A.set(k, a); }
      a.hors = e.hors.includes(k); a.tag.textContent = j.nom; a.tag.classList.toggle('hors', a.hors); a.tag.classList.toggle('actif', k === e.actif);
    }
    // quelqu'un vient de répondre : il sautille
    for (const k of e.faits) if (!faits.has(k) && A.get(k)) A.get(k).saut = 0; faits = new Set(e.faits);
    // des points tombent : ceux qui gagnent exultent, avec leur gain au-dessus de la tête
    if (points) for (const [k, n] of Object.entries(e.points)) { const d = n - (points[k] ?? n), a = A.get(k); if (!a || !d || fin) continue; if (d > 0) a.joie = 3.2; else a.peur = 2; const s = document.createElement('i'); s.textContent = d > 0 ? `+${d}` : d; s.className = d > 0 ? '' : 'moins'; a.tag.append(s); a.bulle = s; setTimeout(() => s.remove(), 2600); }
    points = { ...e.points }; const max = Math.max(0, ...Object.values(e.points)); fin = e.fin; gagnants = fin && max > 0 ? e.joueurs.filter((k) => e.points[k] === max) : [];
    if (phase !== e.phase) { phase = e.phase; cam.elan = 1; } actif = e.actif && A.has(e.actif) && !fin ? e.actif : null; boite.classList.toggle('fin', fin); placer();
    boite.classList.toggle('seul', !!e.sansNoms);
  }
  // ─── Placement : une ou deux rangées, celui qui a la parole s'avance sous le projecteur ───
  function placer() {
    if (!etat) return; const f = format(), devant = fin ? gagnants : actif ? [actif] : [], l = [...A.keys()].filter((k) => !devant.includes(k)), n = l.length, large = f === 'cote' || f === 'bureau' ? 4.6 : f === 'bande' ? 6.6 : 12, rangs = Math.ceil(n / Math.floor(large / 0.9)) || 1, parRang = Math.max(1, Math.ceil(n / rangs)), recul = devant.length ? 0.7 : 0;
    l.forEach((k, i) => { const a = A.get(k), r = Math.floor(i / parRang), nb = Math.min(parRang, n - r * parRang), pas = Math.min(1.35, large / nb), c = i % parRang; a.bx = (c - (nb - 1) / 2) * pas + (r % 2 && nb === parRang && n > parRang ? pas * 0.5 : 0); a.by = r * 0.62; a.bz = 0.7 - recul - r * 1.15 - Math.abs(c - (nb - 1) / 2) * 0.06; });
    devant.forEach((k, q) => { const a = A.get(k); if (a) { a.bx = (q - (devant.length - 1) / 2) * 1.15; a.bz = 1.7; a.by = 0; } }); gradins.forEach((m, i) => { m.visible = i + 1 < rangs; const h = (i + 1) * 0.62; m.scale.set(large + 1.6, h, 1.15); m.position.set(0, h / 2, 0.7 - recul - (i + 1) * 1.15 - 0.1); }); for (const a of A.values()) if (a.neuf) { a.neuf = false; a.x = a.bx; a.z = a.bz; }
  }
  function cadrer(k) {
    const f = format(), asp = M.camera.aspect || 1.6, portrait = f === 'bande';
    // sur la télé, la scène occupe la partie droite : la caméra pivote pour que le décor y soit centré
    if (portrait) { but.y = 2.9; but.z = 12.2; but.cap = 0; but.pique = -0.035; M.camera.fov = 26; } else { but.y = 3.7; but.z = 13.4; M.camera.fov = 34; but.cap = f === 'cote' || f === 'bureau' ? Math.atan(Math.tan(17 * Math.PI / 180) * asp * 0.58) : 0; but.pique = -0.075; }
    but.x = 0; if (actif || fin) but.z -= portrait ? 0.7 : 0.9;
    for (const c of ['x', 'y', 'z', 'cap', 'pique']) cam[c] = mel(cam[c], but[c], k); cam.elan = (cam.elan || 0) * (1 - Math.min(1, k * 0.6));
    const C = M.camera; C.position.set(cam.x + Math.sin(t * 0.16) * 0.35, cam.y + Math.sin(t * 0.23) * 0.1 + (cam.elan || 0) * 0.35, cam.z + (cam.elan || 0) * 0.9); C.rotation.set(cam.pique, cam.cap + Math.sin(t * 0.16) * 0.025, 0, 'YXZ'); C.updateProjectionMatrix();
  }
  function image(dt) {
    t += dt; lieu.maj(dt, t); const L = canvas.clientWidth, H = canvas.clientHeight, ac = actif && A.get(actif);
    let i = 0; for (const [k, a] of A) {
      const g = vers(5, dt), ax = a.x, az = a.z; a.x = mel(a.x, a.bx, g); a.z = mel(a.z, a.bz, g); a.b = mel(a.b ?? a.by, a.by, g); a.vx = borne((a.x - ax) / dt); a.vz = borne((a.z - az) / dt); const marche = Math.hypot(a.vx, a.vz);
      if (a.y > 0 || a.vy > 0) { a.vy -= 18 * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = 0; a.vy = 0; } } a.saut += dt; if (a.saut < 0.1 && a.y === 0) { a.vy = 4.2; a.y = 0.01; a.saut = 1; }
      // regard : vers celui qui parle, sinon vers le public, avec de petits coups d'œil aux voisins
      let cap = Math.sin(t * 0.5 + i * 2.1) * 0.22 + Math.sin(t * 0.21 + i) * 0.18; if (ac && a !== ac) cap = Math.atan2(ac.x - a.x, ac.z - a.z) * 0.6; if (a === ac) cap = Math.sin(t * 1.4) * 0.3; if (marche > 0.5) cap = Math.atan2(a.vx, a.vz); a.cap += Math.atan2(Math.sin(cap - a.cap), Math.cos(cap - a.cap)) * vers(7, dt);
      a.joie -= dt; a.peur -= dt; const fete = gagnants.includes(k) || a.joie > 0; if (fete !== !!a.fete) { a.fete = fete; a.p.feter(fete); } if (fin && !fete && !a.hors && a.y === 0 && Math.sin(t * 5 + i * 1.3) > 0.995) { a.vy = 2.4; a.y = 0.01; }
      if (a.peur > 0) a.p.peur(0.2); a.p.ombre.visible = true; a.p.maj({ x: a.x, y: a.y + a.b, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, cap: a.cap, etat: a.y > 0 ? 1 : 0 }, dt, t); if (a.hors) { a.p.expression('ko'); a.p.corps.rotation.x = 0.16; } else a.p.corps.rotation.x = 0;
      v.set(a.x, a.y + a.b + (a.fete ? 2.15 : 1.78), a.z).project(M.camera); a.tag.style.transform = `translate(${((v.x + 1) / 2) * L}px,${((1 - v.y) / 2) * H}px) translate(-50%,-100%)`; i++;
    }
    const cible = ac || (fin && A.get(gagnants[0])), o = cible ? 55 : 0; spot.intensity = mel(spot.intensity, o, vers(4, dt)); if (cible) { spot.target.position.set(cible.x, 0, cible.z); spot.position.x = mel(spot.position.x, cible.x, 0.1); }
    M.soleil.target.position.set(0, 0, -1); cadrer(vers(2.4, dt)); M.dessiner(dt);
  }
  function boucle(w) {
    raf = requestAnimationFrame(boucle); if (!lieu || mort || document.hidden) { avant = w; return; } const dt = (w - avant) / 1000; if (dt < 0.002) return;
    // téléphone : 30 images par seconde suffisent à un décor, la batterie tient toute la soirée ; et rien pendant qu'on écrit
    if (tel && dt < 0.031) return; if (tel && /INPUT|TEXTAREA/.test(document.activeElement?.tagName) && lieu.vu) { avant = w; return; }
    avant = w; lieu.vu = true; image(Math.min(0.06, dt)); M.surveiller(tel ? dt / 2 : dt);
  }
  raf = requestAnimationFrame(boucle);
  return { maj, placer, infos: () => ({ lieu: id, niveau: M.niveau, appels: M.renderer.info.render.calls, tris: M.renderer.info.render.triangles, geo: M.renderer.info.memory.geometries, tex: M.renderer.info.memory.textures, format: format() }), get mort() { return mort; }, detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); clearTimeout(bientot); for (const a of A.values()) a.p.detruire(); lieu?.detruire(); boisG.dispose(); oublierPersos(); M.detruire(); boite.remove(); } };
}
