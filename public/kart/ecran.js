// 🏎️ Le jeu côté écran : relie circuit, physique, karts, caméras et affichage.
import * as THREE from '../golf/vendor/three.js';
import RAPIER from '../golf/vendor/rapier.js';
import { creerPiste } from './parcours/piste.js';
import { creerCourse, PAS, HAUT, VMAX } from './physique/monde.js';
import { creerScene } from './moteur/scene.js';
import { creerCircuit } from './moteur/circuit.js';
import { creerDecor } from './moteur/decor.js';
import { creerEffets } from './moteur/effets.js';
import { creerCamera } from './moteur/camera.js';
import { creerKart } from './vehicule/kart.js';
import { creerInterface } from './interface.js';
import { std, pose, teinte, colle, toile } from './moteur/matieres.js';

let pret = null; const charger = () => (pret = pret || Promise.all([fetch(new URL('modeles.json', import.meta.url)).then((r) => r.json()), RAPIER.init()]).catch((e) => { pret = null; throw e; }));
const melange = (a, b, t) => a + (b - a) * t, angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cleRecord = (id) => `kart-record-${id}`;

// joueur(id) → { nom, couleur, visage, present } · envoyer(type, données) → serveur · commande(id) → dernière commande du téléphone
export async function creerKarting({ scene: boite, joueur, envoyer, commande, sons, objets, actif, quality }) {
  const [MODELES] = await charger(), canvas = boite.querySelector('canvas'), M = creerScene(canvas), temps = { value: 0 }; M.regler(quality ?? 3);
  const effets = creerEffets(M.scene, M.taillePt); let g = null, J = null, raf = 0, avant = performance.now(), acc = 0, mort = false, cle = '';
  const infos = {}, qui = (id) => { const r = g?.robots?.find((x) => x.id === id); if (r) return r; const j = joueur(id); if (j) infos[id] = j; return infos[id] || { nom: '?', couleur: '#ffffff' }; };
  const ui = creerInterface(boite, { objets, qui });

  // ─── Objets de course ───
  const etiquette = (txt, c) => { const t = toile(256, 64, (k, l, h) => { let p = 38; k.font = `700 ${p}px Fredoka, sans-serif`; while (k.measureText(txt).width > 236 && p > 14) k.font = `700 ${--p}px Fredoka, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineWidth = 9; k.strokeStyle = '#1a0f2e'; k.lineJoin = 'round'; k.strokeText(txt, l / 2, h / 2); k.fillStyle = c; k.fillText(txt, l / 2, h / 2); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(2.8, 0.7, 1); return s; };
  const mat = std({ vertexColors: true, roughness: 0.4 }), F = {
    savon: colle([teinte(pose(new THREE.CapsuleGeometry(0.32, 0.5, 6, 14), 0, 0.3, 0, 0, 0, Math.PI / 2), 0xff8fb5), teinte(pose(new THREE.SphereGeometry(0.16, 12, 8), 0.3, 0.7, 0.1), 0xffffff), teinte(pose(new THREE.SphereGeometry(0.11, 12, 8), 0.05, 0.8, -0.12), 0xffffff)]),
    bouchon: colle([teinte(pose(new THREE.CylinderGeometry(0.26, 0.26, 0.55, 14), -0.1, 0, 0, 0, 0, Math.PI / 2), 0xc98d4a), teinte(pose(new THREE.SphereGeometry(0.36, 14, 10), 0.28, 0, 0), 0xe0a860)]),
    mouette: colle([teinte(pose(new THREE.CapsuleGeometry(0.3, 0.7, 6, 12), 0, 0, 0, 0, 0, Math.PI / 2), 0xffffff), teinte(pose(new THREE.SphereGeometry(0.26, 12, 10), 0.68, 0.22, 0), 0xffffff), teinte(pose(new THREE.ConeGeometry(0.09, 0.34, 8), 1.02, 0.2, 0, 0, 0, -Math.PI / 2), 0xffa01f)]), aile: teinte(pose(new THREE.BoxGeometry(0.5, 0.05, 1.3), 0, 0, 0.7), 0xe8edf5),
    cone: colle([teinte(pose(new THREE.ConeGeometry(0.33, 0.85, 14), 0, 0.02, 0), 0xff6a1f), teinte(pose(new THREE.CylinderGeometry(0.155, 0.21, 0.17, 14), 0, 0.02, 0), 0xffffff), teinte(pose(new THREE.BoxGeometry(0.72, 0.07, 0.72), 0, -0.39, 0), 0xff6a1f)]),
  };
  const texQ = toile(128, 128, (k, l) => { const d = k.createLinearGradient(0, 0, l, l); ['#ff6fa3', '#ffc23d', '#3fdf9f', '#4fc3ff', '#c77dff'].forEach((c, i) => d.addColorStop(i / 4, c)); k.fillStyle = d; k.fillRect(0, 0, l, l); k.strokeStyle = '#fff'; k.lineWidth = 10; k.strokeRect(5, 5, l - 10, l - 10); k.fillStyle = '#fff'; k.font = '400 92px "Bagel Fat One", sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('?', l / 2, l / 2 + 6); });
  const matQ = std({ map: texQ, emissive: 0xffffff, emissiveMap: texQ, emissiveIntensity: 0.35, roughness: 0.25, transparent: true, opacity: 0.92 }), geoQ = new THREE.BoxGeometry(1.15, 1.15, 1.15);
  const BOULES = { campagne: ['#ff5d7a', '#ffffff'], desert: ['#c0683a', '#e0a060'], port: ['#ffc23d', '#1d6fd1'], neige: ['#ffffff', '#cfe3f7'] };

  function vider() { if (!J) return; for (const k of J.karts) { M.scene.remove(k.V.groupe, k.nom); k.V.detruire(); k.nom.material.map.dispose(); k.nom.material.dispose(); } M.scene.remove(J.circuit.groupe, J.decor.groupe, J.divers); J.circuit.detruire(); J.decor.detruire(); J.divers.traverse((o) => { if (o.userData.aMoi) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); J.course.detruire(); effets.vider(); J = null; }
  function monter() {
    const P = creerPiste(g.track.id), humains = g.players.slice(); vider(); M.theme(P.theme);
    const coureurs = [...humains.map((id) => ({ id, modele: g.karts?.[id]?.modele })), ...(g.robots || []).map((r) => ({ id: r.id, robot: true, modele: r.modele }))];
    const course = creerCourse({ RAPIER, piste: P, modeles: MODELES, coureurs, tours: g.track.laps, graine: (g.seed % 100000) + 1, essai: !!g.practice, niveau: g.niveau, dire });
    const divers = new THREE.Group(), bien = (m) => { m.userData.aMoi = true; divers.add(m); return m; };
    J = { P, course, divers, humains, circuit: creerCircuit(P, temps), decor: creerDecor(P, temps, M.Q.nature), fin: 0, premier: 0, envoye: false, record: null };
    try { J.record = Number(localStorage.getItem(cleRecord(P.id))) || null; } catch (e) { /* stockage bloqué */ }
    J.karts = course.karts.map((k) => { const q = qui(k.id), c = g.karts?.[k.id]?.couleur || q.couleur, V = creerKart({ modele: Object.keys(MODELES).find((m) => MODELES[m] === k.M), couleur: c, teint: q.couleur, visage: q.visage }), nom = etiquette(q.nom, k.robot ? '#dfe3f0' : '#ffe14d'); M.scene.add(V.groupe, nom); return { k, V, nom, r: { x: k.x, y: k.y, z: k.z, cap: k.cap }, tr: 0 }; });
    J.parId = Object.fromEntries(J.karts.map((k) => [k.k.id, k]));
    J.caisses = P.caisses.map((q) => { const m = new THREE.Mesh(geoQ, matQ); m.castShadow = true; divers.add(m); return { m, q }; });
    J.cones = course.cones.map((c) => { const m = new THREE.Mesh(F.cone, mat); m.castShadow = true; divers.add(m); return { m, c }; });
    J.boules = course.mobiles.map((b) => { const c = BOULES[P.theme], t = toile(256, 128, (k, l, h) => { for (let i = 0; i < 8; i++) { k.fillStyle = c[i % 2]; k.fillRect((i * l) / 8, 0, l / 8 + 1, h); } }), m = bien(new THREE.Mesh(new THREE.SphereGeometry(b.r, 26, 18), std({ map: t, roughness: 0.4 }))); m.castShadow = true; return { m, b }; });
    J.vifs = new Map(); J.ondes = [0, 1, 2].map(() => { const m = bien(new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true }))); m.rotation.x = Math.PI / 2; m.visible = false; return m; });
    M.scene.add(J.circuit.groupe, J.decor.groupe, divers);
    const cases = ui.installer(course, P, humains, g); J.vues = humains.map((id, i) => { const c = creerCamera(humains.length === 2 ? 1.12 : 1), a = J.parId[id]; return { ...cases[i], id, a, cam: c, camera: c.camera, centre: new THREE.Vector3(), avant: () => { for (const k of J.karts) k.nom.visible = k !== a && k.k.depose <= 0 && k.nom.position.distanceToSquared(c.camera.position) > 64; } }; });
    acc = 0; avant = performance.now(); sons.moteurs(humains.length); window.dispatchEvent(new Event('kart-pret'));
  }

  // ─── Ce qui se passe dans la course → bruitages, effets, serveur ───
  const buzz = (k, type, x = {}) => { if (!k.robot) envoyer(type, { pid: k.id, ...x }); };
  const cam = (k) => J.vues?.find((v) => v.id === k.id)?.cam, vu = (k) => !k.robot || J.vues?.some((v) => Math.hypot(v.a.k.x - k.x, v.a.k.z - k.z) < 28), dit = (k, t, c) => ui.message(k.id, t, c), son = (k, n, ...a) => { if (vu(k)) sons[n]?.(...a); };
  const best = () => (J.course.meilleur ? { pid: J.course.meilleur.id, ms: Math.round(J.course.meilleur.s * 1000) } : null);
  function dire(type, d) {
    if (!J?.course) return; const k = d.k, V = k && J.parId[k.id]?.V;
    if (type === 'turbo') { son(k, 'turbo'); buzz(k, 'boost'); } else if (type === 'boost') { if (d.n > 1) dit(k, d.n === 3 ? 'TURBO VIOLET !' : 'Super turbo !', d.n === 3 ? '#c77dff' : '#ff9f1a'); }
    else if (type === 'etincelles') son(k, 'etincelles', d.n); else if (type === 'derape') { son(k, 'derape'); V?.saut(); }
    else if (type === 'canon') dit(k, 'Démarrage canon ! 🚀', '#ffd23d'); else if (type === 'cale') { son(k, 'cale'); dit(k, 'Calé ! 💨', '#d8d8e8'); }
    else if (type === 'saute') { son(k, 'saute'); V?.saut(); } else if (type === 'atterrit') { V?.secouer(d.force); if (d.force > 4) { son(k, 'pouf'); cam(k)?.choc(Math.min(0.6, d.force * 0.035)); effets.jet({ x: k.x, y: k.y - HAUT, z: k.z }, 8, ['#e9e4f2', '#cfc8de'], { v: 3, haut: 1.4, vie: 0.5, s: 0.4, g: 0, gr: 1.4, a: 0.5 }); } if (d.air > 0.7) dit(k, 'Quel saut ! ✨', '#9fdcff'); }
    else if (type === 'choc') { son(k, 'choc', Math.min(1, d.force / 14)); cam(k)?.choc(Math.min(1, d.force * 0.06)); V?.secouer(d.force * 0.3); effets.jet({ x: k.x - d.dx * 0.8, y: k.y, z: k.z - d.dz * 0.8 }, 10, ['#ffe08a', '#ffffff', '#ffb52e'], { v: 5, haut: 3, vie: 0.35, s: 0.1 }); if (d.force > 6) buzz(k, 'choc'); }
    else if (type === 'heurt') envoyer('bump', { a: d.a.id, b: d.b.id });
    else if (type === 'toupie') { son(k, 'toupie'); cam(k)?.choc(0.8); effets.jet(k, 22, ['#ffd23d', '#ffffff', '#ff6fa3'], { v: 6, haut: 6, vie: 0.7, s: 0.2 }); envoyer('spin', { pid: k.id, by: d.par }); }
    else if (type === 'plouf') { son(k, 'plouf'); dit(k, 'Plouf ! 💦', '#9fdcff'); effets.jet({ x: k.x, y: J.P.T.eau ?? k.y, z: k.z }, 60, ['#ffffff', '#bfeaff', '#7fd0ee'], { v: 4, haut: 11, vie: 1.1, s: 0.3 }); } else if (type === 'depose') { son(k, 'mouette'); dit(k, '🐦 Retour en piste', '#fff'); }
    else if (type === 'objet') { son(k, 'objet'); if (d.id === 'klaxon') son(k, 'klaxon'); if (d.id === 'bouchon') son(k, 'pop'); } else if (type === 'main') { if (d.recu) { if (!k.robot) sons.recu(); if (!k.robot) dit(k, `${objets[k.objet.id].emoji} ${objets[k.objet.id].label}`, '#fff'); } buzz(k, 'item', { item: k.objet?.id || null, left: k.objet?.reste || 0, used: !d.recu }); }
    else if (type === 'mouette') { sons.mouette(); if (!d.cible.robot) dit(d.cible, '🐦 Une mouette te vise !', '#ff9a8a'); } else if (type === 'fiente') son(k, 'mouette');
    else if (type === 'aspiration') dit(k, 'Aspiration ! 💨', '#9fdcff'); else if (type === 'caisse') { if (!k.robot) sons.caisse(); effets.jet({ x: d.q.x, y: d.q.y + 1, z: d.q.z }, 16, ['#ff6fa3', '#ffc23d', '#4fc3ff', '#3fdf9f'], { v: 5, haut: 5, vie: 0.6, s: 0.2 }); }
    else if (type === 'tour') { if (k.robot) return; const C = J.course, r = C.karts.filter((o) => !o.robot && o.meilleur).reduce((m, o) => Math.min(m, o.meilleur), 1e9); if (!C.essai && d.lt > 8 && r < (J.record || 1e9)) { const neuf = !!J.record; J.record = r; try { localStorage.setItem(cleRecord(J.P.id), String(r)); } catch (e) { /* stockage bloqué */ } if (neuf) dit(k, 'Nouveau record du circuit ! ⏱️', '#ffd23d'); } if (!C.essai && k.tour + 1 === C.tours) { sons.dernier(); dit(k, 'Dernier tour !', '#ff6fa3'); } else sons.tour(); envoyer('lap', { pid: k.id, lap: k.tour + 1 }); }
    else if (type === 'arrivee') { const p = k.place; if (!k.robot) { dit(k, p === 1 ? '🏆 VICTOIRE !' : `🏁 ${p}ᵉ !`, p === 1 ? '#ffd23d' : '#fff'); sons.victoire(p); const d0 = J.P.pts[0]; for (const s of [-1, 1]) effets.jet({ x: d0.x + d0.nx * s * d0.demi, y: d0.y + 3, z: d0.z + d0.nz * s * d0.demi }, 90, ['#ff6fa3', '#ffc23d', '#2fd3a7', '#6d8bff', '#ffffff'], { v: 7, haut: 10, vie: 2.2, s: 0.26, g: 5 }); if (!J.premier) J.premier = J.course.t; if (k.meilleur && k.meilleur < (J.record || 1e9)) { J.record = k.meilleur; try { localStorage.setItem(cleRecord(J.P.id), String(k.meilleur)); } catch (e) { /* stockage bloqué */ } } } envoyer('finish', { pid: k.id, ms: Math.round(k.temps * 1000), best: best() }); }
  }
  // les commandes du téléphone (ou du clavier) deviennent celles du kart
  function lire(id) {
    const m = commande(id) || {}; let x = m.x || 0; const y = m.y || 0; if (Math.abs(Math.abs(y) - 0.707) < 0.01) x *= 1.414;       // clavier : les diagonales sont raccourcies
    return { x, gaz: y < -0.5, frein: y > 0.5, a: m.a, b: m.b, c: m.c };
  }
  function maj(n) { g = n; if (g.phase !== 'play') { if (J) { vider(); sons.moteurs(0); cle = ''; } return; } const c = `${g.round}|${g.startedAt}`; if (c !== cle) { cle = c; monter(); } }

  function particules(a, dt) {
    const k = a.k, r = a.r; if (!vu(k) || k.depose > 0) return; const c = Math.cos(k.cap - (k.drift ? -k.drift.sens * 0.3 : 0)), s = Math.sin(k.cap - (k.drift ? -k.drift.sens * 0.3 : 0)), sol = r.y - HAUT; a.tr -= dt;
    const roue = (av, co) => [r.x + c * av - s * co, sol + 0.12, r.z + s * av + c * co], glisse = k.sol && (k.drift || Math.abs(k.vL) > 4 || k.tete > 0 || (k.frein && k.v > 6)), terre = { herbe: '#8a7a45', terre: '#b98a56', sable: '#ecd09a', neige: '#ffffff', glace: '#e4f7ff' }[k.solNom];
    if (k.sol && a.tr <= 0) {
      a.tr = 0.028; for (const co of [-0.72, 0.72]) {
        const [x, y, z] = roue(-0.7, co);
        if (glisse) { if (!terre) { effets.trace(x, sol + 0.05, z, -s, c, k.vx * 0.045, k.vz * 0.045); effets.fumee(x, y, z, k.vx * 0.25, k.vz * 0.25); } else effets.fumee(x, y, z, k.vx * 0.3, k.vz * 0.3, terre, 0.55); } else if (terre && Math.abs(k.v) > 6 && Math.random() < 0.6) effets.fumee(x, y, z, k.vx * 0.3, k.vz * 0.3, terre, 0.42);
        const n = k.drift?.niv; if (n) for (let i = 0; i < 2; i++) effets.etincelle(x, y, z, k.vx * 0.55, k.vz * 0.55, [0, '#5fd0ff', '#ffa62e', '#cf8bff'][n]);
      }
      if (k.turbo > 0) { for (const co of [-0.27, 0.27]) for (let i = 0; i < 2; i++) { const [x, , z] = roue(-1.6 - i * 0.45, co + (Math.random() - 0.5) * 0.12); effets.un(x, r.y - 0.18, z, k.vx * 0.72, 0.5, k.vz * 0.72, 0.17 + Math.random() * 0.1, 0.19, Math.random() < 0.5 ? '#ffd23d' : '#ff6a2a', { g: 0, gr: 0.4, a: 0.75 }); } }
      if (k.enAspi) effets.un(r.x + (Math.random() - 0.5) * 2, r.y + Math.random(), r.z + (Math.random() - 0.5) * 2, k.vx * 0.2, 0, k.vz * 0.2, 0.22, 0.1, '#ffffff', { g: 0, a: 0.8 });
      if (!glisse && k.v < 9 && k.gaz) { const [x, , z] = roue(-1.35, 0.24); effets.fumee(x, r.y - 0.2, z, k.vx * 0.5 - c * 2, k.vz * 0.5 - s * 2, '#c9c4d4', 0.25); }
    }
  }
  const dejaVu = new Set();
  function objetsMobiles(t, dt) {
    const C = J.course, v = J.vifs; dejaVu.clear();
    for (const { m, q } of J.caisses) { m.visible = q.pause <= 0 || q.pause < 0.3; m.scale.setScalar(q.pause > 0 ? Math.max(0.01, 1 - q.pause / 0.3) : 1); m.position.set(q.x, q.y + 1.15 + Math.sin(t * 2.4 + q.x) * 0.14, q.z); m.rotation.set(0.4, t * 1.5 + q.z, 0.3); }
    for (const { m, c } of J.cones) { const p = c.b.translation(), q = c.b.rotation(); m.position.set(p.x, p.y, p.z); m.quaternion.set(q.x, q.y, q.z, q.w); }
    for (const { m, b } of J.boules) { const dx = b.x - (m.userData.x ?? b.x), dz = b.z - (m.userData.z ?? b.z), l = Math.hypot(dx, dz); m.userData.x = b.x; m.userData.z = b.z; m.position.set(b.x, b.y, b.z); if (l > 1e-4) { m.rotateOnWorldAxis(new THREE.Vector3(dz / l, 0, -dx / l), l / b.r); } }
    const pour = (o, f, geo, mt = mat) => { let m = v.get(o); if (!m) { m = new THREE.Mesh(geo, mt); m.castShadow = true; J.divers.add(m); v.set(o, m); } dejaVu.add(o); f(m, o); };
    for (const s of C.savons) pour(s, (m) => { m.position.set(s.x, s.y + 0.05, s.z); m.rotation.y = s.ne * 9; m.scale.setScalar(1.25); }, F.savon);
    for (const b of C.bouchons) pour(b, (m) => { m.position.set(b.x, b.y, b.z); m.rotation.set(t * 16, -Math.atan2(b.vz, b.vx), 0, 'YXZ'); }, F.bouchon);
    for (const o of C.mouettes) pour(o, (m) => { if (!m.children.length) for (const s of [-1, 1]) { const a = new THREE.Mesh(F.aile, mat); a.scale.z = s; m.add(a); } m.position.set(o.x, o.y, o.z); m.rotation.y = -o.cap; m.children.forEach((a, i) => { a.rotation.x = Math.sin(t * 18) * 0.6 * (i ? -1 : 1); }); m.scale.setScalar(1.3); }, F.mouette);
    for (const f of C.fientes) pour(f, (m) => { m.position.set(f.x, f.y + 0.06, f.z); m.scale.set(1, 1, 0.8); m.rotation.x = -Math.PI / 2; }, geoFiente, matFiente);
    for (const [o, m] of v) if (!dejaVu.has(o)) { J.divers.remove(m); v.delete(o); }
    J.ondes.forEach((m, i) => { const o = C.ondes[i]; m.visible = !!o; if (o) { m.position.set(o.x, o.y, o.z); m.scale.setScalar(1 + (o.t / 0.5) * 12); m.material.opacity = 1 - o.t / 0.5; } }); void dt;
  }
  const geoFiente = (() => { const s = new THREE.Shape(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.283, r = 3.1 * (0.78 + 0.22 * Math.sin(i * 2.7)); if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); })(), matFiente = std({ color: 0xf6f2e4, roughness: 0.3, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });

  function boucle(ts) {
    if (mort) return; raf = requestAnimationFrame(boucle); if (!actif()) { detruire(); return; }
    const brut = (ts - avant) / 1000, dt = Math.max(0, Math.min(0.1, brut)); avant = ts; if (!J || !g) return; temps.value += dt; const C = J.course;
    acc += dt; let n = 0; const ent = {}; for (const id of J.humains) { ent[id] = lire(id); C.parId[id].auto = !joueur(id)?.present; }   // téléphone coupé : un robot tient le volant en attendant
    while (acc >= PAS && n++ < 7) { C.pas(ent); acc -= PAS; } if (acc > PAS * 3) acc = 0; const e = acc / PAS;
    for (const a of J.karts) { const k = a.k, r = a.r; r.x = melange(k.px, k.x, e); r.y = melange(k.py, k.y, e); r.z = melange(k.pz, k.z, e); r.cap = k.pcap + angle(k.cap - k.pcap) * e; a.V.maj(k, r.x, r.y, r.z, r.cap, HAUT, dt, !!M.Q.ombre); a.nom.position.set(r.x, r.y + 1.75, r.z); particules(a, dt); }
    objetsMobiles(temps.value, dt); effets.maj(dt); J.circuit.maj(temps.value); J.decor.maj(temps.value);
    for (const v of J.vues) { const { k, r } = v.a; v.cam.maj(dt, k, r.x, r.y, r.z, r.cap, C.t); v.centre.set(r.x + Math.cos(r.cap) * 16, r.y, r.z + Math.sin(r.cap) * 16); }
    J.vues.forEach((v, i) => sons.moteur(i, v.a.k.v / VMAX, v.a.k.gaz, v.a.k.turbo > 0, C.t));
    ui.maj(dt, sons, J.record); M.dessiner(J.vues, temps.value);
    // fin de course : tous les joueurs arrivés, ou 40 s après le premier d'entre eux
    if (!C.essai && !J.envoye) { const reste = J.humains.filter((id) => !C.parId[id].fini && joueur(id)?.present); if (J.premier && reste.length) ui.fin(`Fin dans ${Math.max(0, Math.ceil(40 - (C.t - J.premier)))} s`); else ui.fin(''); if (J.premier && !reste.length && !J.fin) J.fin = C.t; if ((J.fin && C.t - J.fin > 4.5) || (J.premier && C.t - J.premier > 40) || C.t > 330) { J.envoye = true; envoyer('raceEnd', { order: C.ordre, best: best() }); } }
    if (document.visibilityState === 'visible' && C.t > -3) M.surveiller(brut);
  }
  function detruire() { if (mort) return; mort = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', relancer); vider(); sons.moteurs(0); effets.detruire(); M.detruire(); boite.remove(); }
  const relancer = () => { avant = performance.now(); }; document.addEventListener('visibilitychange', relancer); raf = requestAnimationFrame(boucle);
  return { maj, detruire, essai: (h) => ui.essai(h), get mort() { return mort; }, _debug: { M, get J() { return J; }, get g() { return g; } } };
}
