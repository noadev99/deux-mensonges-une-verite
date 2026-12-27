// 💣 Le Démineur, côté écran : la cave, la bombe et l'équipe. Le serveur décide de tout ; chaque geste accepté (g.gestes) est rejoué ici par le bon personnage.
// Un fil n'est coupé à l'image que lorsque la pince se referme : l'état des modules avance geste par geste.
import * as THREE from '../golf/vendor/three.js';
import { creerScene } from '../rondins/moteur/scene.js';
import { creerPerso, oublierPersos } from '../rondins/moteur/perso.js';
import { creerEffets } from '../rondins/moteur/effets.js';
import { oublier } from '../rondins/moteur/matieres.js';
import { boite, cylindre, creerLot, pose, toile } from '../duel/moteur/matieres.js';
import { creerCave } from './moteur/cave.js';
import { creerBombe } from './moteur/bombe.js';
import { creerMain, oublierMains } from './moteur/mains.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mel = (a, b, k) => a + (b - a) * k, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (k) => { k = borne(k); return k * k * (3 - 2 * k); }, vers = (k, dt) => 1 - Math.exp(-k * dt), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TABLE = 0.8, OUTIL = { cut: 'pince', dial: 'prise', sw: 'prise', prise: 'prise' };

// joueur(id) → { nom, couleur, accessoire, visages } · moi : id du joueur si l'écran est son téléphone · choix() → module ouvert sur ce téléphone
// temps() → temps restant (ms) · texte() → ce que le chrono affiche · degres(m) → température affichée
export async function creerCave3D({ scene: boiteHtml, joueur, sons, actif, quality, moi = null, choix = () => null, temps, texte, degres, entete, esc }) {
  const M = creerScene(boiteHtml.querySelector('canvas'), { nom: 'demineur' }); M.demarrer(quality); const cave = creerCave(M.scene); M.ambiance('cave'); const fx = creerEffets(M.scene, { fumee: moi ? 260 : 520, etoiles: 120 });
  let soleil = null; M.scene.traverse((o) => { if (o.isDirectionalLight) soleil = o; if (o.material?.isShaderMaterial && o.geometry?.type === 'SphereGeometry') o.visible = false; }); Object.assign(soleil.shadow.camera, { left: -5.2, right: 5.2, top: 5.2, bottom: -5.2 }); soleil.shadow.camera.updateProjectionMatrix();
  const hud = boiteHtml.querySelector('.rd-hud'); hud.innerHTML = '<div class="dm-voile"></div><div class="dm-hud"></div><div class="rd-noms dm-noms"></div><div class="rd-fil"></div><div class="rd-mot"></div>'; const q = (s) => hud.querySelector(s), E = { voile: q('.dm-voile'), tete: q('.dm-hud'), noms: q('.rd-noms'), fil: q('.rd-fil'), mot: q('.rd-mot') };
  let g = null, cle = null, bombe = null, table = null, raf = 0, avant = performance.now(), mort = false, t = 0, vu = 0, fin = null, tFin = 0, faitFin = 0, bipA = 0, beat = 0, pouls = 0, note = 0, panique = 0, motT = 0, premiere = true, dernier = null, vagueT = 0, soul = 0, sursis = 0;
  const A = new Map(), cam = { p: V(0, 4.4, 8.4), v: V(0, 1, 0), f: 40 }, v1 = V(), v2 = V(), v3 = V(), v4 = V(), plan = { nom: 'intro', depuis: 0, change: 0 };

  function mot(txt, classe = '', duree = 1.2, sous = '') { E.mot.className = 'rd-mot'; E.mot.innerHTML = txt ? `<b>${esc(txt)}</b>${sous ? `<span>${esc(sous)}</span>` : ''}` : ''; void E.mot.offsetWidth; if (txt) E.mot.className = `rd-mot on ${classe}`; motT = duree; }
  function dire(html, c) { const d = document.createElement('div'); d.style.setProperty('--c', c); d.innerHTML = html; E.fil.append(d); while (E.fil.children.length > (moi ? 1 : 4)) E.fil.firstChild.remove(); setTimeout(() => d.remove(), 5200); }
  const voile = (c) => { E.voile.className = 'dm-voile'; void E.voile.offsetWidth; E.voile.className = `dm-voile ${c}`; };
  function retirer(id) { const a = A.get(id); if (!a) return; a.p.detruire(); a.main.detruire(); a.tag.remove(); A.delete(id); }

  // ─── Mise en place d'une bombe ───
  function installer() {
    bombe?.detruire(); if (table) { table.removeFromParent(); table.traverse((o) => o.geometry?.dispose?.()); } for (const id of [...A.keys()]) retirer(id); cave.mode('jeu'); fin = null; tFin = faitFin = 0; panique = 0; vu = g.gestes.length ? g.gestes.at(-1).n : 0; E.fil.innerHTML = ''; mot('');
    bombe = creerBombe(g.bomb); bombe.racine.position.set(0, TABLE + 0.02, 0.06); M.scene.add(bombe.racine); bombe.erreurs(g.bomb.strikes);
    // table : plateau de bois cerclé de métal, outils posés
    const L = bombe.LAR / 2 + 0.95, P = bombe.PT / 2 + 0.62, l = creerLot(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }); table = new THREE.Group(); const s = new THREE.Shape(), r = 0.55; s.moveTo(-L + r, -P); s.lineTo(L - r, -P); s.quadraticCurveTo(L, -P, L, -P + r); s.lineTo(L, P - r); s.quadraticCurveTo(L, P, L - r, P); s.lineTo(-L + r, P); s.quadraticCurveTo(-L, P, -L, P - r); s.lineTo(-L, -P + r); s.quadraticCurveTo(-L, -P, -L + r, -P);
    const pl = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, TABLE - 0.13, 0), u = pl.attributes.uv, pp = pl.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, pp.getX(i) / 2.4, pp.getZ(i) / 2.4); const bois = new THREE.MeshStandardMaterial({ map: toile(512, 512, (k) => { k.fillStyle = '#b87a4a'; k.fillRect(0, 0, 512, 512); for (let i = 0; i < 6; i++) { k.fillStyle = `rgba(${i % 2 ? '90,50,25' : '230,170,110'},.16)`; k.fillRect(0, i * 85.3, 512, 85.3); k.fillStyle = 'rgba(50,24,14,.6)'; k.fillRect(0, i * 85.3, 512, 3); } for (let i = 0; i < 120; i++) { const y = Math.random() * 512; k.strokeStyle = `rgba(80,42,20,${0.06 + Math.random() * 0.16})`; k.lineWidth = 1 + Math.random() * 2; k.beginPath(); k.moveTo(0, y); k.bezierCurveTo(170, y + 6, 340, y - 6, 512, y); k.stroke(); } }), roughness: 0.55 }), pt = new THREE.Mesh(pl, bois); pt.castShadow = pt.receiveShadow = true; table.add(pt);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { l.mettre(m, boite(0.2, TABLE - 0.12, 0.2, x * (L - 0.5), (TABLE - 0.12) / 2, z * (P - 0.42)), '#5c5478'); } l.mettre(m, boite(L * 2 - 1, 0.12, 0.12, 0, 0.24, 0), '#5c5478');
    const zO = P - 0.3; l.mettre(m, cylindre(0.035, 0.05, 0.42, -L + 0.75, TABLE + 0.055, zO, 0, 0, Math.PI / 2, 10), '#ffc23d'); l.mettre(m, cylindre(0.013, 0.013, 0.32, -L + 1.08, TABLE + 0.055, zO, 0, 0, Math.PI / 2, 8), '#dfe6f2'); l.mettre(m, cylindre(0.13, 0.13, 0.1, L - 0.62, TABLE + 0.07, zO - 0.02, 0, 0, 0, 22), '#fff4dc'); l.mettre(m, pose(new THREE.TorusGeometry(0.06, 0.02, 8, 16), L - 0.45, TABLE + 0.07, zO - 0.02), '#fff4dc'); l.mettre(m, cylindre(0.11, 0.11, 0.01, L - 0.62, TABLE + 0.121, zO - 0.02, 0, 0, 0, 20), '#5a3018'); l.mettre(m, boite(0.5, 0.012, 0.34, -0.25, TABLE + 0.03, zO + 0.03, 0, 0.16), '#fff8e6'); l.fondre(table); M.scene.add(table);
    // l'équipe en fer à cheval : le devant reste libre pour la caméra
    const ids = g.players, n = ids.length, S = n < 2 ? 0 : n === 2 ? 1.25 : n === 3 ? 1.5 : n === 4 ? 1.62 : 1.95, ech = n > 7 ? 0.86 : 1; ids.forEach((id, i) => {
      const j = joueur(id) || { nom: '?', couleur: '#cccccc', visages: {}, accessoire: 0 }, a = n < 2 ? 0 : mel(-S, S, i / (n - 1)), p = creerPerso(j, i * 1.7), c = new THREE.Color(j.couleur), tag = document.createElement('span'); p.racine.scale.setScalar(ech); M.scene.add(p.racine, p.ombre); const main = creerMain(M.scene, p.peaux[0]); main.montrer(false); tag.style.setProperty('--c', j.couleur); tag.className = id === moi ? 'moi' : ''; E.noms.append(tag);
      A.set(id, { id, i, j, p, main, tag, ech, base: V(Math.sin(a) * (L + 0.5), 0, -Math.cos(a) * (P + 0.5) + 0.05), k: 0, file: [], pas: null, vise: null, h: V(), h0: V(), hier: V(), cote: 1, attend: 0, regard: 0, regT: Math.random() * 4, s: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cap: 0, etat: 0 }, vol: null, c });
    }); etiqueter(); plan.nom = 'intro'; plan.depuis = 0; bipA = 0;
    if (premiere) { premiere = false; for (const a of A.values()) for (const o of ['index', 'prise', 'pince']) { a.main.outil(o); break; } M.prechauffer(); }
    if (g.phase === 'bomb') { mot(`Bombe ${g.round}`, 'alerte dm-gros', 2, `${g.bomb.modules.length} modules à désamorcer`); sons.debut(); }
  }
  function etiqueter() { const T = g.bomb.trio; for (const a of A.values()) a.tag.textContent = `${a.id === moi ? 'TOI' : a.j.nom}${T?.captain === a.id ? ' 🧑‍✈️' : T?.mute === a.id ? ' 🤐' : ''}${moi ? '' : ` 📖${g.handCount[a.id] || 0}`}`; }

  function maj(etat) {
    g = etat; if (!g.bomb || (g.phase !== 'bomb' && g.phase !== 'boom')) return; if (cle !== g.cle) { cle = g.cle; installer(); }
    const neufs = g.gestes.filter((x) => x.n > vu); if (neufs.length) { if (neufs[0].n > vu + 1) recaler(); vu = neufs.at(-1).n; for (const x of neufs) { const a = A.get(x.pid); if (a && !document.hidden) { a.file.push(x); a.vise = null; } else appliquer(x, false); } }
    const h = faitFin ? '' : entete(g); if (E.tete._v !== h) { E.tete._v = h; E.tete.innerHTML = h; }
    if (g.phase === 'boom' && !fin) { fin = g.result; tFin = 0; faitFin = 0; sursis = g.depuis > 3000 ? 0 : 1.5; }
  }
  // un joueur vient de choisir un câble : sa pince s'approche et attend
  function recevoir(m) { if (!g || m.k !== cle || fin) return; const [id, l, i] = m.v, a = A.get(id); if (a && bombe.mods.get(l) && !bombe.mods.get(l).resolu) a.vise = { m: l, type: 'cut', i, t: 3.1 }; }
  function recaler() { if (!bombe) return; for (const m of g.bomb.modules) { const o = bombe.mods.get(m.label); if (!m.solved || !o.resolu) o.voir(m.pub, true); if (m.solved && !o.resolu) o.resoudre(false); } bombe.erreurs(g.bomb.strikes); }

  // ─── Le geste touche la bombe : c'est ici que l'image change ───
  function appliquer(x, vif = true) {
    for (const [l, pub] of Object.entries(x.mods)) { const o = bombe.mods.get(l); if (o && x.n > o.appN) { o.appN = x.n; o.voir(pub, vif); } } const o = bombe.mods.get(x.m); if (!o) return;
    if (vif) { bombe.monde(x.m, x.type, x.i, x.d, v4); if (x.type === 'cut') { fx.etincelles(v4.x, v4.y, v4.z, 20, 0.8); sons.coupe(); } else if (x.type === 'sw') { sons.levier(); fx.etincelles(v4.x, v4.y - 0.1, v4.z, 3, 0.4); } else if (x.type === 'dial') sons.cran(); else { o.presser(x.type === 'sym' ? `sym${x.i}` : x.type === 'key' ? `key${x.d}` : x.type === 'arrow' ? `arrow${x.d}` : x.type); sons.touche(x.type === 'press'); } }
    bombe.erreurs(x.strikes); const a = A.get(x.pid);
    if (x.ok === true) { o.resoudre(vif); if (!vif) return; const p = o.g.getWorldPosition(v4); fx.etincelles(p.x, p.y + 0.15, p.z, 26, 1.1, '#6dffa8'); sons.juste(); voile('bon'); if (a) { dire(`<b>${esc(a.id === moi ? 'Toi' : a.j.nom)}</b> : module ${x.m} désamorcé ✅`, a.j.couleur); a.file.unshift({ type: 'prise', m: x.m }); } }
    if (x.ok === false && vif) { o.alarme(); panique = 1; cave.choc(1); fx.secousse(0.24); const p = o.g.getWorldPosition(v4); fx.etincelles(p.x, p.y + 0.15, p.z, 34, 1.3); for (let i = 0; i < 5; i++) fx.poussiere(p.x, p.y + 0.2, p.z, 0, 0.9, 0, 0.5); sons.erreur(); voile('faux'); mot('Erreur !', 'out dm-gros', 1.3, 'le chrono accélère'); for (const b of A.values()) b.p.peur(1.6 + Math.random() * 0.6); if (a) dire(`<b>${esc(a.id === moi ? 'Toi' : a.j.nom)}</b> : ${esc((g.log.find((y) => !y.ok && y.pid === x.pid)?.what || 'erreur').replace(/^. · /, ''))} 💥`, a.j.couleur); }
  }

  // ─── Un personnage et sa main ───
  function acteur(a, dt) {
    const p = a.p, s = a.s;
    if (a.vol) { const w = a.vol; w.t += dt; if (w.t < 0.75) { s.x += w.vx * dt; s.z += w.vz * dt; s.y = Math.max(0, w.t * 4.6 - w.t * w.t * 6.1); s.etat = 2; } else { s.y = 0; s.etat = 0; } a.main.montrer(false); p.bD.visible = p.bG.visible = true; p.maj(s, dt, t, null); if (w.t > 0.4) p.expression(w.t < 3.4 ? 'ko' : 'peur'); return; }
    // que faire ? la file des gestes d'abord, sinon approcher la pince du câble visé
    if (a.vise && (a.vise.t -= dt) <= 0) a.vise = null; const vite = 1 + Math.min(4, a.file.length * 0.75) + (fin ? 1 : 0); let P = a.pas;
    if (!P && (a.file.length || a.vise)) { const x = a.file.shift() || a.vise, deja = a.k > 0.4 && a.main.racine.visible, visee = x === a.vise; a.main.outil(OUTIL[x.type] || 'index'); if (!deja) { epaule(a, v1); a.h.copy(v1); } a.h0.copy(a.h); P = a.pas = { x, visee, e: 'aller', t: 0, d: deja ? 0.15 : 0.36, fait: false }; a.attend = 0; a.main.montrer(true); }
    if (P?.visee && a.file.length) { const x = a.file[0]; a.main.outil(OUTIL[x.type] || 'index'); a.h0.copy(a.h); a.file.shift(); P = a.pas = { x, visee: false, e: 'aller', t: 0, d: 0.1, fait: false }; } if (P?.visee && a.vise && a.vise !== P.x) { P.x = a.vise; P.e = 'aller'; P.t = 0; P.d = 0.16; a.h0.copy(a.h); } if (P?.visee && !a.vise) { a.pas = P = null; }
    a.k += ((P || a.attend > 0 ? 1 : 0) - a.k) * vers(P ? 13 : 5, dt); let ouvert = 1, tourne = 0;
    if (P) {
      P.t += dt * vite; const x = P.x; bombe.monde(x.m, x.type, x.i, x.d, v2); if (P.gele) v2.copy(P.gele); const k = borne(P.t / P.d);
      if (P.e === 'aller') { a.h.lerpVectors(a.h0, v2, doux(k)); a.h.y = mel(a.h0.y, v2.y + 0.22, doux(k)) + Math.sin(k * Math.PI) * 0.22; if (k >= 1) { P.e = P.visee ? 'guette' : 'toucher'; P.t = 0; P.d = 0.09; } }
      else if (P.e === 'guette') { a.h.set(v2.x, v2.y + 0.1 + Math.sin(t * 5) * 0.025, v2.z + Math.sin(t * 23) * 0.006); ouvert = 0.85 + Math.sin(t * 9) * 0.15; }
      else if (P.e === 'toucher') { a.h.copy(v2); a.h.y += 0.22 * (1 - k); if (k >= 1) { P.e = 'agir'; P.t = 0; P.d = x.type === 'cut' ? 0.2 : x.type === 'prise' ? 0.4 : x.type === 'sw' || x.type === 'dial' ? 0.16 : 0.1; if (x.type === 'prise') { bombe.mods.get(x.m).debrancher(1); sons.debranche(); P.fait = true; } else if (x.type !== 'cut') { appliquer(x); P.fait = true; } if (x.type === 'dial') P.sens = Number(x.d) > 0 ? -1 : 1; } }
      else if (P.e === 'agir') { a.h.copy(v2); if (x.type === 'cut') { if (!P.gele) P.gele = v2.clone(); ouvert = 1 - doux(k * 2); if (k > 0.5 && !P.fait) { P.fait = true; appliquer(x); } } else ouvert = 0; if (x.type === 'dial') tourne = P.sens * k * 0.6; if (OUTIL[x.type] === undefined) a.h.y -= 0.045 * Math.sin(k * Math.PI); if (k >= 1) { P.e = 'lever'; P.t = 0; P.d = a.file.length ? 0.05 : 0.13; a.h0.copy(a.h); } }
      else if (P.e === 'lever') { a.h.copy(a.h0); a.h.y += doux(k) * (x.type === 'prise' ? 0.12 : 0.18); ouvert = x.type === 'cut' ? k : 0.4; if (k >= 1) { a.pas = null; a.attend = 0.55; a.h0.copy(a.h); } }
      dernier = { m: x.m, t: 0, a };
    } else if (a.attend > 0) { a.attend -= dt; a.h.y = a.h0.y + Math.sin(t * 6) * 0.012; }
    else if (a.main.racine.visible) { epaule(a, v1); a.h.lerp(v1, vers(11, dt)); if (a.k < 0.06) a.main.montrer(false); }
    // le corps : face à la bombe, penché vers ce qu'il touche ; les autres observent le geste
    const but = a.main.racine.visible ? a.h : dernier && dernier.t < 1.6 ? dernier.a.h : null; if ((a.regT -= dt) < 0) { a.regT = 1.6 + Math.random() * 3; a.regard = Math.random() < 0.35 ? (Math.random() - 0.5) * 1.3 : 0; } const cx = but ? but.x : 0, cz = but ? but.z : 0, c = Math.atan2(cx - a.base.x, cz - a.base.z) + (but ? 0 : a.regard * (1 - a.k)); s.cap += tour(c - s.cap) * vers(7, dt); a.cote = Math.cos(s.cap) * (a.h.x - s.x) - Math.sin(s.cap) * (a.h.z - s.z) >= 0 ? 1 : -1;
    const l = Math.hypot(a.base.x, a.base.z) || 1; s.x = a.base.x * (1 - (0.2 * a.k) / l); s.z = a.base.z * (1 - (0.2 * a.k) / l); s.y = Math.max(0, a.k - 0.2) * 0.2; if (danger > 0.55 && Math.random() < dt * danger * 0.7) p.peur(0.7 + Math.random()); if (fin?.defused && faitFin > 1) { p.pivot.rotation.x = 0; }
    p.maj(s, dt, t, null); if (faitFin < 2) { p.pivot.rotation.x += 0.1 + a.k * 0.42; if (panique > 0.05 && !a.k) p.pivot.rotation.z += Math.sin(t * 24 + a.i) * 0.09 * panique; } const vis = a.main.racine.visible; const droite = !!(vis && a.cote > 0), gauche = !!(vis && a.cote <= 0); p.bD.visible = !droite; p.bG.visible = !gauche;
    if (vis) { epaule(a, v1); a.main.serrer(ouvert); a.main.placer(a.h, Math.atan2(s.x - a.h.x, s.z - a.h.z), v1, 0.92, tourne); }
  }
  function epaule(a, o) { a.p.corps.updateWorldMatrix(true, false); return a.p.corps.localToWorld(o.set(a.cote * 0.38, 0.84, 0.06)); }

  // ─── Fin : explosion, désamorçage ou abandon ───
  function final(dt) {
    tFin += dt; const occupe = [...A.values()].some((a) => a.file.length || a.pas); if (!faitFin) { if (occupe && (sursis -= dt) > 0) return; for (const a of A.values()) { while (a.file.length) { const x = a.file.shift(); if (x.n) appliquer(x, false); } a.pas = null; a.attend = 0; } faitFin = 1; tFin = 0; plan.depuis = 0; if (fin.defused) { bombe.reussir(); cave.mode('gagne'); cave.tension(0); sons.arret(); } return; }
    if (fin.defused) { if (faitFin === 1 && tFin > 0.9) { faitFin = 2; mot('Bombe désamorcée !', 'gagne dm-gagne', 6, `${fin.left} secondes restantes`); sons.victoire(); voile('bon'); for (const a of A.values()) setTimeout(() => !mort && a.p.feter(), a.i * 90); } if (faitFin === 2 && (vagueT -= dt) < 0) { vagueT = 0.45; const x = (Math.random() - 0.5) * 6; fx.confettis(x, -0.6, 1 + (Math.random() - 0.5) * 4); } return; }
    if (fin.why === 'stop') { if (faitFin === 1) { faitFin = 2; mot('Bombe abandonnée', 'out dm-gros', 5); cave.tension(0); sons.arret(); } return; }
    if (faitFin === 1 && tFin > 0.55) {      // un temps de silence, puis tout saute
      faitFin = 2; vagueT = 0; bombe.exploser(); E.tete.innerHTML = ''; E.tete._v = ''; cave.mode('boum'); cave.choc(1); cave.tension(0.75); voile('flash'); sons.explosion(); mot('BOUM !', 'out dm-boum', 5, fin.why === 'time' ? 'plus de temps…' : 'trop d\'erreurs…'); fx.secousse(0.3); for (let i = 0; i < 5; i++) fx.boum((Math.random() - 0.5) * 2.6, 1.1, (Math.random() - 0.5) * 1.6, '#ffc23d', 2.1); fx.onde(0, 0, 7, 0xffc27a);
      for (const a of A.values()) { const l = Math.hypot(a.base.x, a.base.z) || 1; a.vol = { t: 0, vx: (a.base.x / l) * (Math.abs(a.base.x) > 3 ? 0.3 : 1.2), vz: (a.base.z / l) * 1.1 }; for (const m of a.p.peaux) m.color.lerp(new THREE.Color('#2b2433'), 0.62); }
    } else if (faitFin === 2) { vagueT += dt; if (vagueT < 0.7) fx.secousse(dt * 1.1); if (Math.random() < dt * (vagueT < 1.3 ? 22 : 2.5)) fx.brume((Math.random() - 0.5) * 3, 1 + Math.random(), (Math.random() - 0.5) * 1.6, vagueT < 1 ? '#6d5f78' : '#8d819e', vagueT < 1.3 ? 0.26 : 0.16); if (vagueT < 2.4 && Math.random() < dt * 9) fx.etincelles((Math.random() - 0.5) * 3, 1.1, (Math.random() - 0.5) * 1.6, 8);
      for (const [x, z, h] of [[-0.9, -0.2, 1], [0.35, 0.3, 0.8], [1, -0.35, 0.9]]) if (Math.random() < dt * 45) fx.flamme(x + (Math.random() - 0.5) * 0.4, 1.08, z, 0, 1.3 * h, 0); }
  }

  // ─── Caméra : des plans qui se répondent, toujours reliés par un mouvement doux ───
  const cadre = (l, h, f, asp) => { const v = Math.tan((f * Math.PI) / 360); return Math.max(l / 2 / (v * asp), h / 2 / v); };
  function camera(dt) {
    const c = M.camera, asp = c.aspect; plan.depuis += dt; plan.change += dt; const act = [...A.values()].filter((a) => a.pas || a.attend > 0.1), L = bombe.LAR, P = bombe.PT, by = TABLE + 0.35; let nom, k = 2.6, f = 38, zone = null; if (dernier) dernier.t += dt;
    if (fin && faitFin) nom = 'fin'; else if (plan.nom === 'intro' && plan.depuis < 3) nom = 'intro'; else if (act.length) { const e = new Set(act.map((a) => (a.pas?.x || { m: dernier?.m }).m)); nom = e.size > 1 ? 'bombe' : 'geste'; zone = [...e][0]; } else if (plan.nom === 'geste' && plan.depuis < 0.9) { nom = 'geste'; zone = plan.zone; }
    else if (moi && choix() && bombe.mods.has(choix())) { nom = 'module'; zone = choix(); } else { const r = temps() / 1000; nom = !cache() && ((r < 61 && r > 58.4) || (r < 31 && r > 28.6) || (r < 11 && r > 8.8)) ? 'chrono' : t % 21 < 4.5 && !moi ? 'generale' : 'bombe'; }
    if (nom !== plan.nom || (zone && zone !== plan.zone)) { plan.nom = nom; plan.zone = zone; plan.depuis = 0; } if (nom === 'geste') plan.depuis = act.length ? 0 : plan.depuis;
    const pres = cache() ? 0 : 1 - borne(temps() / Math.max(1, g.duree)), S = bombe.S, der = Math.sin(t * 0.23) * 0.12;
    if (nom === 'intro') { const u = doux(plan.depuis / 3); v1.set(mel(-3.6, 0, u), mel(2.6, 3.9, u), mel(8.2, 7.2, u)); v2.set(0, 1.1, -0.5); f = 42; k = 3.5; }
    else if (nom === 'generale') { const d = cadre(L + 3.4, 3.2, 40, asp) + 1; v1.set(Math.sin(t * 0.16) * 1.1, 1.2 + d * 0.42, d * 0.93); v2.set(0, 1.12, -0.35); f = 40; k = 1.5; }
    else if (nom === 'bombe') { const d = cadre(L + 1.2, (P + 0.9) * 0.93, 36, asp) * (1.13 - pres * 0.13); v1.set(der * 2, by + d * 0.8, 0.1 + d * 0.6); v2.set(0, by - 0.05, -0.12); f = 36; k = 1.7; }
    else if (nom === 'chrono') { bombe.ecran(v2); v1.copy(v2).add(v3.set(der, 1.25, 1.55 + 0.4 * Math.max(0, 1.4 - asp))); f = 34; k = 3; }
    else if (nom === 'geste') { const m = bombe.mods.get(zone); m.g.getWorldPosition(v2); const a = act[0] || dernier?.a, h = a?.h; const cx = h ? mel(v2.x, h.x, 0.5) : v2.x, cz = h ? mel(v2.z, h.z, 0.35) : v2.z, d = cadre(1.45 * S, 1.3 * S, 36, asp) * (g && a?.pas?.x.type === 'cut' ? 0.9 : 1); const dx = a ? borne((v2.x - a.base.x) * 0.16, -0.45, 0.45) : 0; v2.set(cx, v2.y + 0.12, cz - 0.06); v1.set(cx + dx * d * 0.5, v2.y + d * 0.72, cz + d * 0.7); f = 36; k = 4.4; }
    else if (nom === 'module') { const m = bombe.mods.get(zone); m.g.getWorldPosition(v2); const d = cadre(1.16 * S, 1.02 * S, 34, asp) + 0.12; v1.set(v2.x, v2.y + d * 0.88, v2.z + d * 0.46); f = 34; k = 4; }
    else if (fin.defused) { f = asp < 1 ? 56 : 40; const d = Math.min(9.4, cadre(L + 3.2, 3.4, f, asp) + 0.6); v1.set(Math.sin(tFin * 0.3 - 0.5) * (asp < 1 ? 1 : 2.4), 1.5 + d * 0.27, d * 0.98); v2.set(0, asp < 1 ? 1.9 : 1.15, -0.4); k = 1.8; if (faitFin === 1) { bombe.ecran(v2); v1.copy(v2).add(v3.set(0, 1.4, 1.9)); f = 36; k = 3; } }
    else { f = asp < 1 ? 58 : 42; const d = Math.min(9.4, cadre(L + 4.6, 3.8, f, asp) + 0.6); v1.set(0, 1.9 + d * 0.36, d * 0.93); v2.set(0, asp < 1 ? 1.9 : 1.1, -0.4); k = faitFin === 1 ? 2 : 3.2; }
    v1.y = Math.min(v1.y, cave.HAUT - 0.35); const e = vers(k, dt), r = plan.debut ? 1 : e; soul += (Math.min(1, plan.change) - soul) * e; cam.p.lerp(v1, r); cam.v.lerp(v2, r); cam.f += (f - cam.f) * r; c.position.copy(cam.p); if (Math.abs(c.fov - cam.f) > 0.01) { c.fov = cam.f; c.updateProjectionMatrix(); } c.lookAt(cam.v); const q = fx.sec; if (q) { c.position.x += Math.sin(t * 71) * q * 0.35; c.position.y += Math.sin(t * 59) * q * 0.35; c.rotation.z += Math.sin(t * 47) * q * 0.05; }
  }
  const cache = () => g.bomb.twist?.id === 'masque' && temps() > 30000;
  function etiquettes() { const cv = M.renderer.domElement, l = cv.clientWidth, h = cv.clientHeight, large = ['generale', 'bombe', 'intro', 'fin'].includes(plan.nom); for (const a of A.values()) { v1.set(a.s.x, a.s.y + 1.86 * a.ech, a.s.z).project(M.camera); const ok = v1.z < 1 && Math.abs(v1.x) < 0.97 && v1.y < (moi ? 0.9 : g.bomb.twist || g.bomb.trio ? 0.68 : 0.8) && v1.y > -0.95 && (large || a.k > 0.5) && faitFin < 2; a.tag.style.display = ok ? '' : 'none'; if (ok) a.tag.style.transform = `translate(${(((v1.x + 1) / 2) * l).toFixed(1)}px,${(((1 - v1.y) / 2) * h).toFixed(1)}px) translate(-50%,-100%)`; } }

  // ─── Bip, pouls et tension : tout suit le même temps restant ───
  let danger = 0;
  function rythme(dt) {
    beat = Math.max(0, beat - dt * 5); panique = Math.max(0, panique - dt * 0.55); if (fin || g.phase !== 'bomb') return; const r = temps() / 1000, masque = cache(), d = masque ? 0.15 : borne(1 - r / Math.min(90, g.duree / 2000)) * 0.85 + (g.bomb.strikes / g.bomb.maxStrikes) * 0.2; danger = Math.min(1, d); cave.tension(danger);
    if ((bipA -= dt) <= 0 && r > 0) { bipA = masque || r > 60 ? 1 : r > 30 ? 0.5 : r > 10 ? 0.3 : 0.15; beat = 1; sons.bip(danger); } if ((pouls -= dt) <= 0) { pouls = mel(0.52, 0.2, danger); sons.musique(note++, danger); }
    const x = texte(); bombe.chrono.ecrire(x, x === '??:??' ? '#8a7fa8' : r < 30 && beat > 0.5 ? '#ffd0d4' : g.bomb.rate > 1 ? '#ffb020' : '#ff4a58'); for (const m of g.bomb.modules) if (m.type === 'thermo' && m.pub.mode !== 'chrono') bombe.mods.get(m.label).degres?.(degres(m));
  }
  function boucle(ms) {
    raf = requestAnimationFrame(boucle); if (!actif()) return detruire(); const brut = (ms - avant) / 1000, dt = Math.min(0.05, brut); avant = ms; if (!g || !bombe) return; t += dt; M.taille(); rythme(dt); if (fin) final(dt); bombe.maj(dt, t, beat); for (const a of A.values()) acteur(a, dt); cave.maj(dt, t, beat);
    if (Math.random() < dt * 2.2) fx.brume((Math.random() - 0.5) * 9, 0.4 + Math.random() * 2.4, -3 + Math.random() * 4); if (faitFin < 1 && Math.random() < dt * (0.12 + danger * 0.35)) { const s = [[-1.9, 2.9, -5.25], [3.6, 3, -5.3], [0.35, 2.2, -4.8]][Math.floor(Math.random() * 3)]; fx.etincelles(...s, 16, 0.9); sons.etincelle(); }
    if (motT > 0 && (motT -= dt) <= 0) E.mot.className = 'rd-mot'; fx.q = M.Q.part; fx.maj(dt, M.hauteur / (2 * Math.tan((M.camera.fov * Math.PI) / 360)) / 1.6); camera(dt); etiquettes(); M.dessiner(dt); if (document.visibilityState === 'visible') M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); sons.silence(); for (const id of [...A.keys()]) retirer(id); bombe?.detruire(); cave.detruire(); fx.detruire(); M.detruire(); oublierMains(); oublierPersos(); oublier(); boiteHtml.remove(); document.removeEventListener('visibilitychange', relancer); }
  const relancer = () => { avant = performance.now(); if (g && bombe && !document.hidden) { for (const a of A.values()) { a.file.length = 0; a.pas = null; } recaler(); } }; document.addEventListener('visibilitychange', relancer); raf = requestAnimationFrame(boucle);
  return { maj, recevoir, detruire, get mort() { return mort; }, _debug: { M, A, cam, fx, plan, get bombe() { return bombe; }, get fin() { return fin; }, get faitFin() { return faitFin; }, get t() { return t; } } };
}
