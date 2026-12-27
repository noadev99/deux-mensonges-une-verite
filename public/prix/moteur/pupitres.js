// 🏷️ Les pupitres : un par candidat, avec sa couleur, son écran, son buzzer. Jusqu'à 8 de front, puis un second rang surélevé.
import * as THREE from '../../golf/vendor/three.js';
import { boite, creerLot, cylindre, doux, volume } from '../../duel/moteur/matieres.js';
import { nombre } from './mur.js';
const TITRE = '"Bagel Fat One", "Arial Rounded MT Bold", sans-serif', TEXTE = 'Fredoka, "Arial Rounded MT Bold", sans-serif', L = 512, H = 352;
// place de chaque candidat : { x, y, z, cap } (cap : rotation du pupitre, légèrement tourné vers le centre)
export function placer(n) {
  const parRang = n <= 8 ? n : Math.ceil(n / 2), pas = n <= 8 ? Math.min(1.75, 11.4 / n) : Math.min(1.5, 11.6 / parRang), R = 15, P = [];
  for (let i = 0; i < n; i++) { const r = i < parRang ? 0 : 1, m = r ? n - parRang : parRang, j = r ? i - parRang : i, x = (j - (m - 1) / 2) * pas + (r && m === parRang ? pas / 2 : 0), a = x / R; P.push({ x, y: r ? 0.98 : 0.2, z: (1 - Math.cos(a)) * R * 0.9 - (r ? 2.15 : 0), cap: -a * 0.8, rang: r }); }
  return { places: P, largeur: Math.max(...P.map((p) => p.x)) - Math.min(...P.map((p) => p.x)) + 1.2, rangs: n > 8 ? 2 : 1, pas };
}
export function creerPupitres(joueurs, plan) {
  const G = new THREE.Group(), n = joueurs.length, e = Math.min(1, plan.pas / 1.32), jeter = [], K = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), un = new THREE.Vector3(e, 1, 1);
  const laque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.12 }), lum = new THREE.MeshBasicMaterial({ vertexColors: false }), verre = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }); jeter.push(laque, lum, verre); laque.userData.matiere = verre.userData.matiere = null;
  const fondre = (f) => { const l = creerLot(), g = new THREE.Group(); f(l); const o = l.fondre(g)[0]; return o.geometry; };
  // corps galbé, tablette inclinée, cadre d'écran, petit micro
  const corps = fondre((l) => { l.mettre(laque, volume([[0, 0.36, 0.3], [0.05, 0.38, 0.32], [0.06, 0.33, 0.25], [0.3, 0.36, 0.22], [0.92, 0.55, 0.25], [1.0, 0.57, 0.28]], { n: 40, carre: 0.42 }), (C, x, y) => C.set(y < 0.055 ? '#120a30' : '#2a1a6b').multiplyScalar(0.75 + y * 0.45)); l.mettre(laque, volume([[0, 0.6, 0.32], [0.05, 0.62, 0.34], [0.07, 0.6, 0.32]], { n: 40, carre: 0.42 }).rotateX(0.12).translate(0, 1.0, 0), '#241566'); l.mettre(laque, boite(1.06, 0.76, 0.06, 0, 0.62, 0.262, -0.06), '#0b0720'); l.mettre(laque, cylindre(0.012, 0.014, 0.26, -0.42, 1.19, 0.02, -0.35), '#8d8aa8'); l.mettre(laque, new THREE.SphereGeometry(0.032, 10, 8).translate(-0.42, 1.32, -0.035), '#1a1730'); });
  const liseres = fondre((l) => { l.mettre(lum, volume([[0, 0.628, 0.348], [0.022, 0.628, 0.348]], { n: 40, carre: 0.42 }).rotateX(0.12).translate(0, 1.022, 0), '#fff'); l.mettre(lum, volume([[0.052, 0.392, 0.332], [0.078, 0.392, 0.332]], { n: 40, carre: 0.42 }), '#fff'); for (const s of [-1, 1]) l.mettre(lum, boite(0.028, 0.78, 0.035, s * 0.55, 0.62, 0.28, -0.06), '#fff'); });
  const bouton = new THREE.SphereGeometry(0.105, 20, 10, 0, 6.3, 0, 1.45).scale(1, 0.62, 1).translate(0, 0.005, 0);
  const I = (g, m) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = m === laque; o.receiveShadow = m === laque; o.frustumCulled = false; G.add(o); return o; }, iC = I(corps, laque), iL = I(liseres, lum), iB = I(bouton, lum), dalle = new THREE.PlaneGeometry(0.98, 0.98 * (H / L)).rotateX(-0.06).translate(0, 0.62, 0.296);
  // estrades
  const est = creerLot(), larg = plan.largeur / 2 + 0.5, mEst = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 }), mLis = new THREE.MeshBasicMaterial({ vertexColors: true }); jeter.push(mEst, mLis); mEst.userData.matiere = null;
  const marche = (h0, h, z0, z1, c, li) => { const s = new THREE.Shape(), N = 28, R = 13.5, z = (x) => (1 - Math.cos(x / 15)) * R; for (let i = 0; i <= N; i++) { const x = -larg + (2 * larg * i) / N; i ? s.lineTo(x, -(z(x) + z1)) : s.moveTo(x, -(z(x) + z1)); } for (let i = N; i >= 0; i--) { const x = -larg + (2 * larg * i) / N; s.lineTo(x, -(z(x) + z0)); } s.closePath(); est.mettre(mEst, new THREE.ExtrudeGeometry(s, { depth: h - h0, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, h0, 0), c); const L2 = []; for (let i = 0; i <= N; i++) { const x = -larg + (2 * larg * i) / N; L2.push(new THREE.Vector3(x, h - 0.035, z(x) + z1 + 0.01)); } est.mettre(mLis, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L2), 40, 0.022, 5), li); };
  marche(0, 0.2, -1.35, 0.75, '#3a2390', '#ffc97a'); if (plan.rangs > 1) marche(0, 0.98, -3.5, -1.38, '#321d80', '#ff8fb8'); for (const o of est.fondre(G, { ombre: false })) o.receiveShadow = o.material === mEst;

  const P = joueurs.map((j, i) => {
    const p = plan.places[i], c = document.createElement('canvas'); c.width = L; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshBasicMaterial({ map: t }), o = new THREE.Mesh(dalle, m); o.position.set(p.x, p.y, p.z); o.rotation.y = p.cap; o.scale.x = e; G.add(o); jeter.push(m, t);
    q.setFromAxisAngle(Y, p.cap); m4.compose(v.set(p.x, p.y, p.z), q, un); iC.setMatrixAt(i, m4); iL.setMatrixAt(i, m4); return { j, p, c, k: c.getContext('2d'), t, e: 'attente', v: null, d: null, extra: '', score: 0, vu: '', lueur: 1, but: 1, flash: 0, appui: 0, anim: 9, bat: false };
  });
  function dessiner(o) {
    const { k, j } = o, a = doux(o.anim / 0.28), cle = `${o.e}|${o.v}|${o.extra}|${o.score}|${o.la}|${o.anim < 0.3 ? o.anim.toFixed(2) : ''}|${o.pts}|${j.tete?.complete}`; if (cle === o.vu) return; o.vu = cle; const F = { attente: ['#2b1a78', '#160b45'], valide: ['#17624f', '#0a2f2b'], montre: ['#2f3fb8', '#15195c'], perdu: ['#5a1a3c', '#2a0b22'], gagne: ['#ffb02e', '#e0592a'] }[o.e] || ['#2b1a78', '#160b45'], g = k.createLinearGradient(0, 0, 0, H); g.addColorStop(0, F[0]); g.addColorStop(1, F[1]); k.fillStyle = g; k.fillRect(0, 0, L, H);
    k.fillStyle = j.couleur; k.fillRect(0, 0, L, 92); k.fillStyle = 'rgba(12,4,34,.32)'; k.fillRect(0, 86, L, 6); k.save(); k.beginPath(); k.arc(52, 45, 37, 0, 7); k.fillStyle = 'rgba(255,255,255,.55)'; k.fill(); k.clip(); if (j.tete?.complete && j.tete.naturalWidth) k.drawImage(j.tete, 13, 6, 78, 78); k.restore();
    k.textBaseline = 'middle'; k.textAlign = 'left'; k.fillStyle = '#1a0f2e'; let s = 50; do { k.font = `${s}px ${TITRE}`; s -= 2; } while (k.measureText(j.nom).width > 318 && s > 18); k.fillText(j.nom, 104, 48); k.textAlign = 'right'; k.font = `700 34px ${TEXTE}`; k.fillStyle = 'rgba(26,15,46,.75)'; k.fillText(`n°${j.numero}`, L - 14, 48);
    k.textAlign = 'center'; k.save(); k.translate(L / 2, 200); k.scale(1, Math.max(0.04, a)); const gros = (tx, m, c) => { let z = m; do { k.font = `${z}px ${TITRE}`; z -= 4; } while (k.measureText(tx).width > L - 40 && z > 20); k.fillStyle = c; k.fillText(tx, 0, 0); };
    if (!o.la) gros('Déconnecté', 58, 'rgba(255,255,255,.5)'); else if (o.v != null) gros(nombre(o.v), 124, o.e === 'gagne' ? '#5a1030' : o.e === 'perdu' ? '#ffb3c4' : '#fff'); else if (o.e === 'valide') gros('✔ Validé', 86, '#9dffd4'); else if (o.e === 'muet') gros('Pas de prix', 62, 'rgba(255,255,255,.55)'); else gros(o.e === 'pense' ? '? ? ?' : '★ ★ ★', o.e === 'pense' ? 110 : 60, o.e === 'pense' ? '#ffd45c' : 'rgba(255,255,255,.4)'); k.restore();
    k.font = `700 40px ${TEXTE}`; k.fillStyle = o.e === 'gagne' ? '#5a1030' : o.e === 'perdu' ? '#ff9db3' : '#d9d2ff'; k.fillText(o.extra || (o.v != null || o.e === 'valide' || o.e === 'pense' ? '' : `${o.score} pts`), L / 2, 308); o.t.needsUpdate = true;
  }
  return {
    groupe: G, liste: P, echelle: e,
    etat(i, e2, { v: val = null, extra = '' } = {}) { const o = P[i]; if (!o || (o.e === e2 && o.v === val && o.extra === extra)) return; if (o.e !== e2 || o.v !== val) o.anim = 0; o.e = e2; o.v = val; o.extra = extra; o.but = { attente: 0.9, pense: 0.75, valide: 1.35, montre: 1.25, perdu: 0.28, gagne: 1.5, muet: 0.35 }[e2] ?? 1; o.bat = e2 === 'gagne'; },
    infos(i, { score, la }) { P[i].score = score; P[i].la = la; }, flash(i, f = 1.6) { P[i].flash = f; P[i].appui = 1; },
    ecran(i, out) { const o = P[i].p; return out.set(o.x, o.y + 0.62, o.z); },
    maj(dt, t) {
      P.forEach((o, i) => { o.anim += dt; o.lueur += (o.but - o.lueur) * (1 - Math.exp(-dt * 6)); o.flash *= Math.exp(-dt * 3.2); o.appui *= Math.exp(-dt * 7); const f = o.lueur * (o.bat ? 0.75 + 0.35 * Math.sin(t * 11) : 1) + o.flash; iL.setColorAt(i, K.set(o.bat && Math.sin(t * 11) > 0.4 ? '#fff0b8' : o.j.couleur).multiplyScalar(f)); iB.setColorAt(i, K.set(o.e === 'valide' ? '#45ffb0' : '#ff3d5e').multiplyScalar(0.7 + o.flash + (o.e === 'pense' ? 0.35 * Math.sin(t * 5 + i) : 0.2))); q.setFromAxisAngle(Y, o.p.cap); v.set(0.2 * e, 1.075 - o.appui * 0.035, 0.03).applyQuaternion(q); m4.compose(v.add(new THREE.Vector3(o.p.x, o.p.y, o.p.z)), q, un); iB.setMatrixAt(i, m4); dessiner(o); });
      iL.instanceColor.needsUpdate = iB.instanceColor.needsUpdate = iB.instanceMatrix.needsUpdate = true;
    },
    detruire() { G.parent?.remove(G); G.traverse((o) => { o.geometry?.dispose(); o.dispose?.(); }); jeter.forEach((x) => x.dispose()); },
  };
}
