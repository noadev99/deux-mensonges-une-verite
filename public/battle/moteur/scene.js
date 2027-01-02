// 🎬 La réalisation : assemble le plateau, règle les ambiances de lumière, conduit les caméras et colle la page nette sur l'écran géant.
import * as THREE from '../../golf/vendor/three.js';
import { habillerScene, oublierDetails } from '../../moteur/matieres.js';
import { creerRendu } from './rendu.js';
import { creerLumieres } from './lumieres.js';
import { creerPlateau, ECRAN } from './plateau.js';
import { creerPupitres } from './pupitres.js';
import { creerEffets } from './effets.js';

// Ambiances. cle : lumière du public · amb : ambiance · contre : contre-jour aux couleurs de la manche · led : décor lumineux · fais : faisceaux · mode : où ils visent
const REGIES = {
  noir: { cle: 0.04, amb: 0.1, contre: 0.5, led: 0.1, fais: 0.1, env: 0.06, pub: 0.12, mode: 'cadre', vitesse: 2 },
  accueil: { cle: 0.8, amb: 0.75, contre: 1, led: 0.8, fais: 0.5, env: 0.5, pub: 0.5, mode: 'cadre', vitesse: 1.6 },
  generique: { cle: 0.42, amb: 0.42, contre: 1.5, led: 1.15, fais: 1.15, env: 0.4, pub: 0.5, mode: 'balaye', vitesse: 3 },
  annonce: { cle: 0.5, amb: 0.5, contre: 1.3, led: 1.05, fais: 0.95, env: 0.4, pub: 0.45, mode: 'croise', vitesse: 2.4 },
  question: { cle: 0.68, amb: 0.62, contre: 1, led: 0.72, fais: 0.42, env: 0.42, pub: 0.3, mode: 'cadre', vitesse: 1.6 },
  suspense: { cle: 0.16, amb: 0.22, contre: 1.3, led: 0.36, fais: 0.95, env: 0.16, pub: 0.14, mode: 'cible', vitesse: 2.6 },
  revele: { cle: 0.95, amb: 0.85, contre: 1.4, led: 1.15, fais: 0.95, env: 0.5, pub: 0.6, mode: 'cible', vitesse: 5 },
  scene: { cle: 0.26, amb: 0.3, contre: 1.1, led: 0.55, fais: 0.85, env: 0.25, pub: 0.22, mode: 'cible', vitesse: 2.6 },
  classement: { cle: 0.55, amb: 0.42, contre: 1.3, led: 0.55, fais: 0.85, env: 0.35, pub: 0.4, mode: 'cible', vitesse: 2 },
  finale: { cle: 0.5, amb: 0.42, contre: 1.4, led: 0.72, fais: 0.7, env: 0.35, pub: 0.25, mode: 'cadre', vitesse: 2 },
  victoire: { cle: 0.85, amb: 0.7, contre: 1.6, led: 1.3, fais: 1.25, env: 0.5, pub: 0.75, mode: 'fete', vitesse: 4 },
};
const CHAMPS = ['cle', 'amb', 'contre', 'led', 'fais', 'env', 'pub'], doux = (t) => t * t * t * (t * (t * 6 - 15) + 10), borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function creerScene(canvas, liste, { SIGNES, ENCRES, qualite }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.3, 90); scene.background = new THREE.Color(0x05031a); scene.fog = new THREE.Fog(0x0b0628, 24, 62);
  const v3 = () => new THREE.Vector3(), un = (v) => ({ value: v }), quatre = () => Array.from({ length: 7 }, () => new THREE.Vector4(0, 0, 0, 0)), U = { t: un(0), led: un(0.1), cA: un(new THREE.Color('#6b46d8')), cB: un(new THREE.Color('#ff3f8e')), agite: un(0), son: un(0), fond: un(0), volet: un(0), voletC: un(new THREE.Color('#ffc933')), eclair: un(0), brume: un(1), hauteur: un(1080), ecranC: un(new THREE.Color()), humeur: un(quatre()), place: un(quatre()), eclat: un(new Array(7).fill(0.5)), tapis: un(Array.from({ length: 5 }, () => new THREE.Color(0, 0, 0))) };
  let M = null, lum, plateau, pupitres, effets, cle;
  M = creerRendu(canvas, scene, camera, {
    surNiveau(Q) { if (!cle) return; cle.castShadow = Q.ombre > 0; if (Q.ombre && cle.shadow.mapSize.x !== Q.ombre) { cle.shadow.mapSize.set(Q.ombre, Q.ombre); cle.shadow.map?.dispose(); cle.shadow.map = null; } lum.niveau(Q); plateau.niveau(Q); pupitres.niveau(Q); effets.niveau(Q); matieres = 0; },
    surTaille(l, h, y) { U.hauteur.value = y; cadrer(); surTaille?.(l, h); },
  });
  let matieres = 0, surTaille = null;

  // ─── Lumières ───
  cle = new THREE.DirectionalLight(0xfff0dc, 2.4); cle.position.set(4, 12, 13); cle.target.position.set(0, 1, -2); Object.assign(cle.shadow.camera, { left: -9.5, right: 9.5, top: 7.5, bottom: -5, near: 4, far: 32 }); cle.shadow.bias = -0.0005; cle.shadow.normalBias = 0.03; cle.shadow.radius = 3; cle.shadow.mapSize.set(1024, 1024);
  const amb = new THREE.HemisphereLight(0xcdd2ff, 0x2b1a58, 1), cA = new THREE.DirectionalLight(0xffffff, 1), cB = new THREE.DirectionalLight(0xffffff, 1); cA.position.set(-9, 6.5, -8); cB.position.set(9, 6.5, -8); scene.add(cle, cle.target, amb, cA, cB);
  // petit studio de panneaux lumineux, pour que l'or et la laque aient quelque chose à refléter
  const pmrem = new THREE.PMREMGenerator(M.renderer), st = new THREE.Scene(); st.background = new THREE.Color(0x0d0830); const pan = (c, f, x, y, z, l, h, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f) })); m.position.set(x, y, z); st.add(m); };
  pan(0xfff2df, 8, 0, 7, 4, 7, 0.3, 1.6); pan(0xfff2df, 6, -5, 6, 0, 1, 0.3, 5); pan(0xfff2df, 6, 5, 6, 0, 1, 0.3, 5); pan(0x7f6bff, 3.4, -8, 2.4, 0, 0.3, 5, 4); pan(0xff6fa0, 3.4, 8, 2.4, 0, 0.3, 5, 4); pan(0xffe2b0, 2.2, 0, 3.4, -8, 9, 2.4, 0.3); pan(0xffffff, 3, 0, 3.2, 8, 9, 1.4, 0.3); pan(0xcbbcff, 1.2, 0, 1, 8, 10, 1, 0.3); const env = pmrem.fromScene(st, 0.025); scene.environment = env.texture; st.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });

  lum = creerLumieres(U); plateau = creerPlateau(U, M.miroir); pupitres = creerPupitres(U, liste, { SIGNES, ENCRES }); effets = creerEffets(U); effets.briller(env.texture); scene.add(plateau.groupe, pupitres.groupe, effets.groupe, lum.groupe);
  const regleMatiere = (m) => (m.transparent || m.metalness > 0.6 ? 'metal' : { matiere: 'plastique' }), habiller = () => habillerScene(scene, regleMatiere, Math.max(1, M.Q.matiere));
  habiller();

  // ─── Régie ───
  let but = REGIES.noir, nom = 'noir', vite = 2.2; const R = { ...REGIES.noir }, bA = new THREE.Color('#6b46d8'), bB = new THREE.Color('#ff3f8e'), c1 = new THREE.Color(), BLANC = new THREE.Color('#fff1d8'), OR = new THREE.Color('#ffc14a'), faisceaux = [BLANC.clone(), OR.clone()]; let teintesF = null, eclair = 0, butFond = 0, net = 0;
  function regie(n, { couleur, seconde, cibles, teintes, vitesse = 2.4, mode, scintille = false, fond } = {}) {
    nom = n; but = REGIES[n] || REGIES.question; vite = vitesse; if (couleur) bA.set(couleur); if (seconde) bB.set(seconde); teintesF = teintes?.length ? teintes.map((c) => new THREE.Color(c)) : null; if (fond != null) butFond = fond;
    lum.regler({ mode: mode || but.mode, vitesse: but.vitesse, cibles: (cibles || []).map((c) => (typeof c === 'string' ? pupitres.position(c).add(new THREE.Vector3(0, 1.1, -0.5)) : new THREE.Vector3(...c))), scintille });
  }

  // ─── Caméras ─── p : position · c : point visé · f : ouverture · s : décalage vertical de l'image (l'écran géant reste ainsi parfaitement droit)
  const VUES = {
    lecture: () => ({ p: [0, 3, 15], c: [0, 3, -7], f: 28, s: 0.101 }),
    large: () => ({ p: [0, 5.2, 21.5], c: [0, 4.7, -4], f: 36, s: 0 }),
    plongee: () => ({ p: [-9.5, 9, 13], c: [0.5, 2.6, -4], f: 38, s: 0 }),
    sol: () => ({ p: [7.2, 0.75, 8.6], c: [-0.6, 3.1, -4], f: 42, s: 0 }),
    equipe: (id) => { const p = pupitres.position(id); return { p: [p.x * 0.82, 1.95 + p.y, p.z + 5.5], c: [p.x, 1.42 + p.y, p.z - 0.5], f: 31, s: 0 }; },
    classement: () => ({ p: [0, 2.5, 14.5], c: [0, 3.35, -2], f: 31, s: 0 }),
    duel: () => ({ p: [0, 2.1, 10.5], c: [0, 2.6, -3], f: 42, s: 0 }),
    gagnant: (id) => { const p = pupitres.position(id); return { p: [p.x * 0.45 - 1.6, 1.75, p.z + 7.4], c: [p.x * 0.6, 2.35 + p.y * 0.6, p.z - 1], f: 38, s: 0 }; },
  };
  const V = { p: v3(), c: v3(), f: 28, s: 0.101 }, A = { p: v3(), c: v3(), f: 28, s: 0 }, B = { p: v3(), c: v3(), f: 28, s: 0 }; let T = 1, duree = 1, vue = 'lecture', bouge = true, film = null, derive = 0;
  const lire = (o, d) => { d.p.set(...o.p); d.c.set(...o.c); d.f = o.f; d.s = o.s; return d; };
  function aller(n, ms = 1400, arg) { film = null; vue = n; lire(VUES[n](arg), B); if (ms <= 0) { V.p.copy(B.p); V.c.copy(B.c); V.f = B.f; V.s = B.s; T = 1; } else { A.p.copy(V.p); A.c.copy(V.c); A.f = V.f; A.s = V.s; T = 0; duree = ms / 1000; } derive = 0; bouge = true; }
  // film : suite de plans [{ vue, arg, t (début, en s), ms (raccord ; 0 = coupe franche), avance }]
  function filmer(plans) { film = { plans, k: -1, t: 0 }; }
  const mel = (a, b, k) => a + (b - a) * k, axe = v3();
  function cadrer() { const l = M.L || 1, h = M.H || 1, asp = l / h; camera.position.copy(V.p); camera.up.set(0, 1, 0); camera.lookAt(V.c); let t = Math.tan((V.f * Math.PI) / 360); if (asp < 1.74) t *= 1.7778 / asp; camera.fov = (Math.atan(t) * 360) / Math.PI; camera.setViewOffset(l, h, 0, -V.s * h, l, h); camera.updateMatrixWorld(); coller(); }
  function conduire(dt) {
    if (film) { film.t += dt; const p = film.plans[film.k + 1]; if (p && film.t >= p.t) { const f = film; aller(p.vue, p.ms ?? 0, p.arg); film = f; film.k++; derive = p.avance || 0; } }
    if (T < 1) { T = Math.min(1, T + dt / duree); const k = doux(T); V.p.lerpVectors(A.p, B.p, k); V.c.lerpVectors(A.c, B.c, k); V.f = mel(A.f, B.f, k); V.s = mel(A.s, B.s, k); bouge = true; }
    if (derive) { axe.subVectors(V.c, V.p).normalize(); V.p.addScaledVector(axe, derive * dt); B.p.addScaledVector(axe, derive * dt); bouge = true; }
    if (bouge) { cadrer(); bouge = T < 1 || !!derive; }
  }

  // ─── La page (texte net) collée sur l'écran géant ───
  let page = null, W = 0, HP = 0, matrice = ''; const coin = v3(), xy = new Float32Array(8);
  const mesurer = () => { const l = M.L || 1, h = M.H || 1, asp = l / h, t = Math.tan((14 * Math.PI) / 180) * (asp < 1.74 ? 1.7778 / asp : 1), k = h / (2 * 22 * t); return [Math.round(ECRAN.l * k), Math.round(ECRAN.h * k)]; };
  function coller() {
    if (!page) return; const l = M.L, h = M.H, [w, hh] = mesurer(); if (w !== W || hh !== HP) { W = w; HP = hh; page.style.width = `${w}px`; page.style.height = `${hh}px`; page.style.fontSize = `${w / 100}px`; }
    for (const [i, x, y] of [[0, -1, 1], [1, 1, 1], [2, 1, -1], [3, -1, -1]]) { coin.set((x * ECRAN.l) / 2, ECRAN.y + (y * ECRAN.h) / 2, ECRAN.z).project(camera); xy[i * 2] = (coin.x * 0.5 + 0.5) * l; xy[i * 2 + 1] = (0.5 - coin.y * 0.5) * h; }
    const [x0, y0, x1, y1, x2, y2, x3, y3] = xy; let m; if (Math.abs(y0 - y1) < 0.3 && Math.abs(x0 - x3) < 0.3 && Math.abs(x1 - x0 - W) < 1.5) m = `translate(${Math.round(x0)}px, ${Math.round(y0)}px)`;
    else { const a1 = x1 - x2, a2 = x3 - x2, a3 = x0 - x1 + x2 - x3, b1 = y1 - y2, b2 = y3 - y2, b3 = y0 - y1 + y2 - y3, d = a1 * b2 - a2 * b1, g = (a3 * b2 - a2 * b3) / d, k = (a1 * b3 - a3 * b1) / d, n = (x) => x.toFixed(9); m = `matrix3d(${n((x1 - x0 + g * x1) / W)}, ${n((y1 - y0 + g * y1) / W)}, 0, ${n(g / W)}, ${n((x3 - x0 + k * x3) / HP)}, ${n((y3 - y0 + k * y3) / HP)}, 0, ${n(k / HP)}, 0, 0, 1, 0, ${x0.toFixed(3)}, ${y0.toFixed(3)}, 0, 1)`; }
    if (m !== matrice) { matrice = m; page.style.transform = m; }
  }

  // ─── Humeurs, volet de transition ───
  const bH = quatre(); let volet = null, agite = 0, butAgite = 0, elan = 0;
  function dessiner(dt) {
    dt = Math.min(dt, 0.1); U.t.value += dt; if (matieres++ % 90 === 0) habiller(); const k = 1 - Math.exp(-dt * vite);
    for (const q of CHAMPS) R[q] += (but[q] - R[q]) * k; U.cA.value.lerp(bA, k); U.cB.value.lerp(bB, k); U.fond.value += (butFond - U.fond.value) * k; net += ((vue === 'lecture' ? 1 : 0) - net) * (1 - Math.exp(-dt * 2.6)); eclair *= Math.exp(-dt * 3.4); U.eclair.value = eclair; elan *= Math.exp(-dt * 0.8); agite += (Math.max(butAgite, elan) - agite) * (1 - Math.exp(-dt * 3)); U.agite.value = agite;
    cle.intensity = 2.5 * R.cle + eclair * 1.1; amb.intensity = 1.05 * R.amb + eclair * 0.5; cA.intensity = cB.intensity = 1.9 * R.contre; c1.copy(U.cA.value).lerp(BLANC, 0.18); cA.color.copy(c1); c1.copy(U.cB.value).lerp(BLANC, 0.18); cB.color.copy(c1); scene.environmentIntensity = 0.12 + 0.62 * R.env; U.led.value = R.led + eclair * 0.5; U.ecranC.value.copy(U.cA.value).multiplyScalar(0.16 * R.led + eclair * 0.5); U.eclat.value[5] = 1; U.eclat.value[6] = R.pub + eclair * 0.4;
    for (let i = 0; i < 7; i++) U.humeur.value[i].lerp(i === 6 ? bH[6].set(agite > 0.55 ? (agite - 0.55) * 1.6 : 0, 0, borne(agite * 2.2), 0) : bH[i], 1 - Math.exp(-dt * 4.5));
    if (volet) { volet.t += dt / volet.d; U.volet.value = Math.min(1, volet.t); if (volet.t >= 0.5 && volet.milieu) { const f = volet.milieu; volet.milieu = null; f(); } if (volet?.t >= 1) { U.volet.value = 0; volet = null; } }
    lum.regler({ teintes: teintesF || [faisceaux[0].copy(U.cA.value).lerp(BLANC, 0.35), faisceaux[1].copy(U.cB.value).lerp(BLANC, 0.3)], force: R.fais + eclair * 0.7, net }); lum.maj(dt); pupitres.maj(dt); plateau.maj(dt); effets.maj(dt); conduire(dt); M.rendre(dt);
  }
  return {
    U, M, camera, pupitres, effets, plateau, ECRAN, regie, aller, filmer, dessiner, get regieNom() { return nom; }, get vue() { return vue; }, get enMouvement() { return T < 1 || !!film; }, get trajet() { return T; },
    page(el) { page = el; W = 0; matrice = ''; cadrer(); }, surTaille(f) { surTaille = f; }, humeur(id, o = {}) { bH[pupitres.rang.get(id)].set(o.joie || 0, o.peine || 0, o.applaudit || 0, o.regarde || 0); }, public(v, pousse = 0) { butAgite = v; elan = Math.max(elan, pousse); },
    eclair(f = 1) { eclair = Math.max(eclair, f); }, volet(couleur, milieu, d = 0.85) { if (volet?.milieu) volet.milieu(); U.voletC.value.set(couleur); volet = { t: 0, d, milieu }; }, voile(v) { M.R.voile = v; },
    demarrer() { M.demarrer(qualite); aller('lecture', 0); pupitres.poser(); M.prechauffer(); cadrer(); },
    detruire() { for (const x of [lum, plateau, pupitres, effets]) x.detruire(); env.dispose(); pmrem.dispose(); oublierDetails(); M.detruire(); },
  };
}
