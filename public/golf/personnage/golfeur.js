// ⛳ Le golfeur : corps stylisé, bouille du joueur, bras placés par cinématique inverse (IK).
// Son geste est piloté par un seul angle : celui du téléphone (positif = élan, négatif = après la balle).
import * as THREE from '../vendor/three.js';
import { borne, melange } from '../parcours/terrain.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAD = Math.PI / 180;
const LONG = { driver: 1.02, bois: 0.99, fer: 0.93, wedge: 0.89, putter: 0.84 };

export function creerGolfeur({ couleur, visage }) {
  let gaucher = false;
  const racine = new THREE.Group(), corps = new THREE.Group(); racine.add(corps);
  const cote = THREE.FrontSide;
  const mat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 0.7, side: cote });
  const peau = mat(couleur, 0.55), haut = mat('#ffffff'), manche = mat(new THREE.Color(couleur).multiplyScalar(0.62)), bas = mat('#2b3358'), noir = mat('#1a1626', 0.5), blanc = mat('#f7f7f7', 0.5), acier = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.25, metalness: 0.9, side: cote });
  const ajoute = (g, m, parent = corps) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  // membre : capsule tendue entre deux points
  const membre = (r, m, r2 = r) => { const o = ajoute(new THREE.CylinderGeometry(r2, r, 1, 14, 1), m); return o; };
  const Y = V(0, 1, 0), t1 = V(), q1 = new THREE.Quaternion();
  const tendre = (o, a, b) => { t1.subVectors(b, a); const l = t1.length() || 1e-3; o.position.copy(a).addScaledVector(t1, 0.5); o.scale.set(1, l, 1); o.quaternion.copy(q1.setFromUnitVectors(Y, t1.divideScalar(l))); };
  const boule = (r, m) => ajoute(new THREE.SphereGeometry(r, 18, 14), m);

  // le golfeur se tient en x = −0,8 et regarde la balle (vers +x) ; la cible est vers −z
  const AX = -0.82;
  const torse = new THREE.Group(); corps.add(torse);
  const tr = ajoute(new THREE.CapsuleGeometry(0.2, 0.3, 8, 20), haut, torse); tr.scale.set(0.85, 1, 1.08); tr.position.y = 0.27;
  const bande = ajoute(new THREE.CylinderGeometry(0.207, 0.21, 0.1, 24), manche, torse); bande.scale.set(0.86, 1, 1.09); bande.position.y = 0.3;
  const bassin = ajoute(new THREE.SphereGeometry(0.2, 20, 14), bas); bassin.scale.set(0.88, 0.75, 1.05);
  const tete = new THREE.Group(); corps.add(tete);
  const crane = ajoute(new THREE.SphereGeometry(0.225, 32, 24), peau, tete); crane.scale.set(1, 1.02, 1.04);
  // la bouille dessinée du joueur est posée sur le visage
  const c = document.createElement('canvas'); c.width = c.height = 512; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const masque = new THREE.Mesh(new THREE.SphereGeometry(0.2275, 32, 24, Math.PI * 0.5, Math.PI, 0.28, 2.35), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, side: cote, polygonOffset: true, polygonOffsetFactor: -2 }));
  masque.scale.set(1, 1.02, 1.04); tete.add(masque);
  const peindre = () => { try { const k = c.getContext('2d'); k.clearRect(0, 0, 512, 512); if (gaucher) { k.translate(512, 0); k.scale(-1, 1); } k.drawImage(visage, 66, 66, 380, 380); k.setTransform(1, 0, 0, 1, 0, 0); tex.needsUpdate = true; } catch (e) { /* image pas prête */ } };
  if (visage.complete && visage.naturalWidth !== 0) peindre(); else visage.addEventListener('load', peindre);
  // visière
  const coiffe = ajoute(new THREE.SphereGeometry(0.238, 28, 12, 0, 6.29, 0, 1.12), manche, tete); coiffe.position.y = 0.02; coiffe.scale.set(1, 0.96, 1.04);
  const bord = ajoute(new THREE.CylinderGeometry(0.17, 0.18, 0.022, 24, 1, false, 0, Math.PI), manche, tete); bord.position.set(0.15, 0.125, 0); bord.rotation.z = -0.16; bord.scale.set(1.25, 1, 1.15);

  const J = { braG: membre(0.056, haut, 0.062), braD: membre(0.056, haut, 0.062), avG: membre(0.045, peau, 0.052), avD: membre(0.045, peau, 0.052), cuG: membre(0.075, bas, 0.095), cuD: membre(0.075, bas, 0.095), jaG: membre(0.055, bas, 0.075), jaD: membre(0.055, bas, 0.075) };
  const art = { epG: boule(0.072, haut), epD: boule(0.072, haut), coG: boule(0.054, peau), coD: boule(0.054, peau), maG: boule(0.066, blanc), maD: boule(0.066, blanc), geG: boule(0.076, bas), geD: boule(0.076, bas) };
  const pied = () => { const p = ajoute(new THREE.CapsuleGeometry(0.065, 0.15, 6, 12), noir); p.rotation.z = Math.PI / 2; p.scale.set(0.75, 1, 1); return p; };
  const piG = pied(), piD = pied();
  // club
  const club = new THREE.Group(); corps.add(club);
  const manch = ajoute(new THREE.CylinderGeometry(0.0095, 0.012, 1, 10), acier, club), grip = ajoute(new THREE.CylinderGeometry(0.018, 0.015, 0.26, 10), noir, club);
  const tetes = {};
  const TC = { bois: () => { const g = new THREE.SphereGeometry(0.066, 18, 12); g.scale(1.25, 0.72, 1); return g; }, lame: () => new THREE.BoxGeometry(0.115, 0.066, 0.022), putt: () => new THREE.BoxGeometry(0.15, 0.036, 0.034) };
  tetes.driver = ajoute(TC.bois(), mat('#24202e', 0.25), club); tetes.bois = ajoute(TC.bois(), mat('#7b1f2b', 0.3), club); tetes.bois.scale.setScalar(0.82); tetes.fer = ajoute(TC.lame(), acier, club); tetes.wedge = ajoute(TC.lame(), acier, club); tetes.wedge.rotation.x = 0.5; tetes.putter = ajoute(TC.putt(), acier, club);

  let theta = 0, cible = 0, quoi = 'fer', frappe = null, joie = 0, vie = Math.random() * 9, armee = false;
  const mains = V(), tClub = V(), cen = V(), d0 = V(), s0 = V(), s1 = V(), cou = V(), tmp = V(), pole = V(), hG = V(), hD = V();
  // deux os vers une cible, le coude ou le genou part vers « pole »
  function ik(a, b, l1, l2, pl, out) {
    tmp.subVectors(b, a); let d = tmp.length(); const m = (l1 + l2) * 0.999;
    if (d > m) { tmp.multiplyScalar(m / d); b.copy(a).add(tmp); d = m; }
    const u = tmp.clone().divideScalar(d || 1e-3), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const n = pl.clone().addScaledVector(u, -pl.dot(u)).normalize(); out.copy(a).addScaledVector(u, x).addScaledVector(n, h);
  }
  function poser(dt) {
    vie += dt; const putt = quoi === 'putter', th = theta, L = LONG[quoi], souffle = Math.sin(vie * 1.8) * 0.008;
    const fete = joie > 0 ? Math.min(1, joie * 2.5) : 0, saut = fete * Math.abs(Math.sin(vie * 7)) * 0.22;
    const yBas = 0.8 + saut, flex = putt ? 0.62 : 0.52;
    // le bassin et les épaules tournent avec l'élan, puis se déroulent vers la cible
    const tour = borne(th * (putt ? 0.18 : 0.52), -88, 82) * RAD, hanche = borne(th * (putt ? 0.04 : 0.26), -72, 34) * RAD, transfert = putt ? 0 : borne(-th / 160, -0.35, 1) * 0.09;
    bassin.position.set(AX - 0.06, yBas, -transfert); bassin.rotation.set(0, -hanche, 0);
    torse.position.copy(bassin.position); torse.position.y += 0.02; torse.rotation.set(0, 0, 0); const penche = melange(-flex, 0.03, fete);
    torse.quaternion.setFromEuler(new THREE.Euler(0, 0, penche * (1 - borne(-th - 60, 0, 90) / 190))).multiply(q1.setFromAxisAngle(Y, -tour));
    torse.updateMatrix(); corps.updateMatrixWorld();
    s0.set(0, 0.5 + souffle, -0.215).applyQuaternion(torse.quaternion).add(torse.position);      // épaule avant (côté cible)
    s1.set(0, 0.5 + souffle, 0.215).applyQuaternion(torse.quaternion).add(torse.position);
    cou.set(0, 0.66, 0).applyQuaternion(torse.quaternion).add(torse.position); cen.addVectors(s0, s1).multiplyScalar(0.5);
    tete.position.copy(cou).add(t1.set(0.03, 0.17 + souffle, 0));
    const suit = borne((-th - 40) / 80, 0, 1); tete.rotation.set(0, melange(0, 1.25, suit) * (1 - fete), melange(-0.62, -0.08, Math.max(suit, fete)));
    // mains et club : ils tournent dans le plan incliné qui passe par les épaules et la balle
    const pivot = t1.set(AX + (putt ? 0.24 : 0.2), putt ? 1.22 : 1.24, -transfert * 0.6).clone(); d0.set(0, 0.03, 0).sub(pivot).normalize();
    const dist = pivot.length(), bras = Math.max(0.42, dist - L), a = borne(th * (putt ? 0.95 : 0.66), -128, 118) * RAD, k = (putt ? th : borne(th * 1.32, -235, 225)) * RAD;
    mains.copy(pivot).addScaledVector(d0, Math.cos(a) * bras).add(t1.set(0, 0, Math.sin(a) * bras));
    tClub.copy(d0).multiplyScalar(Math.cos(k)).add(t1.set(0, 0, Math.sin(k)));
    if (fete) { mains.lerp(t1.set(AX + 0.1, 2.02 + saut + Math.sin(vie * 9) * 0.05, -0.12), fete); tClub.lerp(t1.set(0.1, 0.95, 0.35 * Math.sin(vie * 5)), fete).normalize(); }
    club.position.copy(mains); club.quaternion.setFromUnitVectors(t1.set(0, -1, 0), tClub.normalize());
    manch.scale.y = L; manch.position.y = -L / 2; grip.position.y = -0.04; for (const n in tetes) { tetes[n].visible = n === quoi; tetes[n].position.set(n === 'driver' || n === 'bois' ? 0.045 : 0.04, -L + 0.02, 0); }
    hG.copy(mains).addScaledVector(tClub, -0.04); hD.copy(mains).addScaledVector(tClub, 0.06);
    if (fete) hG.lerp(t1.set(AX, 1.95 + saut, -0.42), fete);
    const lb = 0.3, la = 0.3; const co = art.coG.position, cd = art.coD.position;
    ik(s0, hG, lb, la, pole.set(-0.25, -0.7, -0.5), co); ik(s1, hD, lb, la, pole.set(-0.35, -0.8, 0.45), cd);
    art.epG.position.copy(s0); art.epD.position.copy(s1); art.maG.position.copy(hG); art.maD.position.copy(hD);
    tendre(J.braG, s0, co); tendre(J.avG, co, hG); tendre(J.braD, s1, cd); tendre(J.avD, cd, hD);
    // jambes : le talon arrière se lève à la fin du geste
    const talon = putt ? 0 : borne((-th - 25) / 90, 0, 1), ec = putt ? 0.17 : 0.25;
    for (const [s, cu, ja, ge, pi] of [[-1, J.cuG, J.jaG, art.geG, piG], [1, J.cuD, J.jaD, art.geD, piD]]) {
      const h = t1.set(0, -0.03, s * 0.105).applyAxisAngle(Y, -hanche).add(bassin.position).clone(), ar = s > 0 ? talon : 0, p = V(AX - 0.02, 0.1 + ar * 0.13 + saut * 0.9, s * ec - ar * 0.05);
      ik(h, p, 0.38, 0.38, pole.set(0.9, 0.1, s * 0.1 - ar * 0.6), ge.position); tendre(cu, h, ge.position); tendre(ja, ge.position, p);
      pi.position.set(p.x + 0.06, p.y - 0.045, p.z); pi.rotation.set(0, ar * 0.6, Math.PI / 2 - ar * 0.9);
    }
  }
  const G = {
    groupe: racine,
    // un gaucher est le reflet d'un droitier : de l'autre côté de la balle
    gaucher(v) { if (v === gaucher) return; gaucher = v; corps.scale.x = v ? -1 : 1; peindre(); },
    club(n) { if (LONG[n]) quoi = n; },
    // position de la balle et direction de visée (0 = −z)
    placer(p, dir) { racine.position.set(p.x, p.y - 0.05, p.z); racine.rotation.y = -dir; },
    // angle du téléphone, en direct
    angle(th, arme) { cible = borne(th, -215, 200); armee = arme; },
    frapper(apres) { if (!frappe) frappe = { t: 0, apres, depuis: theta, touche: false }; joie = 0; },
    repos() { frappe = null; joie = 0; cible = 0; armee = false; },
    feter() { joie = 2.6; frappe = null; cible = 0; },
    get theta() { return theta; }, get enFrappe() { return !!frappe; },
    maj(dt) {
      if (joie > 0) joie = Math.max(0, joie - dt);
      if (frappe) {
        const putt = quoi === 'putter', f = frappe; f.t += dt;
        // la balle part quand le club arrive dessus ; le geste se termine ensuite tout seul, ou suit le téléphone
        if (!f.touche) { const haut = Math.max(f.depuis, 0); theta = haut * (1 - Math.min(1, f.t / 0.06) ** 2); if (f.t >= 0.06) { f.touche = true; f.apres?.(); } }
        else { const u = Math.min(1, (f.t - 0.06) / (putt ? 0.5 : 0.42)), fin = putt ? -28 : -172; theta = fin * (1 - (1 - u) ** 2.4); }
      } else { const but = armee || Math.abs(cible) > 1 ? cible : Math.sin(vie * 1.3) * 1.6; theta += (but - theta) * (1 - Math.exp(-dt * (armee ? 34 : 9))); }
      poser(dt);
    },
    detruire() { racine.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); tex.dispose(); racine.parent?.remove(racine); },
  };
  poser(0);
  return G;
}
