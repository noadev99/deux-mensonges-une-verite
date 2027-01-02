// 🎤 Les cinq pupitres : façade de LED au nom de l'équipe, gros buzzer, cinq candidats derrière, et un ascenseur qui monte avec les points.
import * as THREE from '../../golf/vendor/three.js';
import { boite, creerLot, cylindre, pose } from '../../duel/moteur/matieres.js';
import { creerFoule } from './personnes.js';
const SORTIE = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', F = { l: 720, h: 270 }, C = { l: 512, h: 768 }, HAUT = 3.7;

export function creerPupitres(U, liste, { SIGNES, ENCRES }) {
  const G = new THREE.Group(), jeter = [], garder = (x) => { jeter.push(x); return x; }, N = liste.length, rang = new Map(liste.map((e, i) => [e.id, i])), K = new THREE.Color();
  const laque = garder(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3 })), or = garder(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.78 })); laque.userData.matiere = { matiere: 'plastique', relief: 0.5, rugo: 0.3, usure: 0.4 }; or.userData.matiere = { matiere: 'plastique', relief: 0.3, rugo: 0.5, usure: 0.6 };
  const couleurs = liste.map((e) => new THREE.Color(e.couleur)), teintes = new Float32Array(N * 3), eclat = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(0.4), 1);
  couleurs.forEach((c, i) => c.toArray(teintes, i * 3));
  // lumières du pupitre : couleur de l'équipe, force réglée équipe par équipe
  const neon = garder(new THREE.ShaderMaterial({ uniforms: { t: U.t }, vertexShader: 'attribute float feu; varying vec3 vC, vP; varying float vF; void main(){ vC = instanceColor; vF = feu; vP = position; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vC, vP; varying float vF; uniform float t; void main(){ float o = .82 + .18 * sin(vP.x * 5. + vP.y * 4. - t * 3.); gl_FragColor = vec4((vC * 1.55 + .05) * o * (.12 + 1.25 * vF), 1.); ${SORTIE} }` }));
  const lot = creerLot(), NUIT = '#17103c', DOR = '#ffcf70';
  // plateforme, caisson, plateau, montants
  lot.mettre(laque, boite(2.86, 0.16, 2.75, 0, -0.08, -0.62), '#1d1550'); lot.mettre(laque, boite(2.5, 0.96, 0.5, 0, 0.5, 0.08), NUIT); lot.mettre(laque, pose(new THREE.BoxGeometry(2.66, 0.07, 0.78), 0, 1.02, 0.06, 0.05), '#241a63'); lot.mettre(laque, boite(2.2, 0.8, 0.12, 0, 0.48, -0.26), '#120c30');
  for (const s of [-1, 1]) { lot.mettre(or, boite(0.06, 1.0, 0.56, s * 1.27, 0.5, 0.09), DOR); lot.mettre(or, boite(0.05, 0.1, 2.75, s * 1.44, -0.07, -0.62), DOR); } lot.mettre(or, pose(new THREE.BoxGeometry(2.7, 0.03, 0.03), 0, 1.035, 0.455, 0.05), DOR); lot.mettre(or, boite(2.9, 0.05, 0.05, 0, -0.02, 0.77), DOR);
  lot.mettre(or, cylindre(0.2, 0.235, 0.06, 0, 1.075, 0.08, 0.05, 0, 0, 28), DOR); lot.mettre(laque, cylindre(0.24, 0.26, 0.03, 0, 1.05, 0.08, 0.05, 0, 0, 28), '#0b0820');
  lot.mettre(neon, boite(2.54, 0.045, 0.03, 0, 0.055, 0.345)); lot.mettre(neon, boite(2.8, 0.05, 0.03, 0, -0.1, 0.765)); for (const s of [-1, 1]) { lot.mettre(neon, boite(0.035, 0.86, 0.03, s * 1.2, 0.53, 0.36)); lot.mettre(neon, boite(0.03, 0.05, 2.7, s * 1.465, -0.1, -0.62)); }
  const tmp = new THREE.Group(), INST = []; for (const o of lot.fondre(tmp)) { const g = garder(o.geometry), m = new THREE.InstancedMesh(g, o.material, N); m.castShadow = o.material !== neon; m.receiveShadow = true; m.frustumCulled = false; if (o.material === neon) { m.instanceColor = new THREE.InstancedBufferAttribute(teintes, 3); g.setAttribute('feu', eclat); } INST.push(m); G.add(m); }
  // colonne de l'ascenseur : elle sort du sol quand la plateforme monte
  const fut = new THREE.InstancedMesh(garder(new THREE.BoxGeometry(2.6, HAUT, 2.4).translate(0, -HAUT / 2 - 0.16, -0.62)), garder(new THREE.MeshStandardMaterial({ color: '#1a1246', roughness: 0.4, metalness: 0.5 })), N); fut.material.userData.matiere = 'metal'; fut.castShadow = fut.receiveShadow = true; fut.frustumCulled = false; INST.push(fut); G.add(fut);
  // buzzers
  const feuB = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), gB = garder(new THREE.SphereGeometry(0.165, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(0, 1.1, 0.075)); gB.setAttribute('feu', feuB);
  const buzzers = new THREE.InstancedMesh(gB, garder(new THREE.ShaderMaterial({ uniforms: { t: U.t }, vertexShader: 'attribute float feu; varying float vF; varying vec3 vN, vV; void main(){ vF = feu; vec4 m = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: `varying float vF; varying vec3 vN, vV; uniform float t; void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = pow(1. - max(dot(n, v), 0.), 2.), s = pow(max(dot(reflect(-v, n), normalize(vec3(.2, .8, .6))), 0.), 40.); vec3 c = vec3(.72, .02, .035) * (.3 + .7 * max(n.y, 0.)) + f * vec3(.5, .1, .12) + s * .9; c += vec3(2.6, .42, .2) * vF * (.7 + .3 * sin(t * 22.)); gl_FragColor = vec4(c, 1.); ${SORTIE} }` })), N); buzzers.frustumCulled = false; INST.push(buzzers); G.add(buzzers);

  // ─── Façades dessinées ───
  const TRACES = Object.fromEntries(Object.entries(SIGNES).map(([id, d]) => [id, new Path2D(d)])), ecrans = liste.map((e, i) => {
    const faire = (D, l, h) => { const c = document.createElement('canvas'); c.width = D.l; c.height = D.h; const t = garder(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = garder(new THREE.ShaderMaterial({ uniforms: { m: { value: t }, f: { value: 1.12 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D m; uniform float f; void main(){ vec2 p = abs(fract(vUv * vec2(${(l * 62).toFixed(0)}., ${(h * 62).toFixed(0)}.)) - .5); float w = fwidth(vUv.x * ${(l * 62).toFixed(0)}.); vec3 c = texture2D(m, vUv).rgb * mix(.72 + .42 * smoothstep(.5, .28, max(p.x, p.y)), 1., clamp(w * 1.8 - .2, 0., 1.)); gl_FragColor = vec4(c * f, 1.); ${SORTIE} }` })); return { k: c.getContext('2d'), t, m, o: new THREE.Mesh(garder(new THREE.PlaneGeometry(l, h)), m) }; };
    const groupe = new THREE.Group(), face = faire(F, 2.3, 0.8625), col = faire(C, 2.36, 3.54); face.o.position.set(0, 0.52, 0.338); col.o.position.set(0, -0.2 - 1.77, 0.595); groupe.add(face.o, col.o); G.add(groupe); return { id: e.id, groupe, face, col, vu: '', vuR: null, f: 1.12, but: 1.12 };
  });
  const police = (k, t, px, max) => { k.font = `${px}px "Bagel Fat One", system-ui`; const l = k.measureText(t).width; if (l > max) k.font = `${Math.floor((px * max) / l)}px "Bagel Fat One", system-ui`; }, clair = (hex, d) => { K.set(hex); const h = {}; K.getHSL(h); return `#${K.setHSL(h.h, Math.min(1, h.s * 1.05), Math.max(0, Math.min(1, h.l + d))).getHexString()}`; };
  function rond(k, x, y, r, fond, trait, genre) { k.fillStyle = fond; k.beginPath(); k.arc(x, y, r, 0, 7); k.fill(); k.strokeStyle = trait; k.lineWidth = r * 0.26; k.lineCap = k.lineJoin = 'round'; k.beginPath(); if (genre === 'ok') { k.moveTo(x - r * 0.42, y + r * 0.04); k.lineTo(x - r * 0.1, y + r * 0.36); k.lineTo(x + r * 0.46, y - r * 0.32); } else { for (const s of [-1, 1]) { k.moveTo(x - r * 0.33, y - s * r * 0.33); k.lineTo(x + r * 0.33, y + s * r * 0.33); } } k.stroke(); }
  // e : { nom, couleur, grand, legende, petit, badge ('ok', 'non', 'x2', 'attente'), ton ('vrai', 'faux', 'or', 'eteint'), point (animation de l'attente) }
  function facade(id, e) {
    const E = ecrans[rang.get(id)], cle = JSON.stringify(e); if (!E || E.vu === cle) return; E.vu = cle; const { k } = E.face, { l, h } = F, fond = e.ton === 'vrai' ? '#12a866' : e.ton === 'faux' ? '#3a2c52' : e.ton === 'or' ? '#ffc933' : e.ton === 'eteint' ? '#221a48' : e.couleur, encre = e.ton === 'or' ? '#2a1c00' : e.ton ? '#ffffff' : ENCRES[id] || '#ffffff';
    const g = k.createLinearGradient(0, 0, 0, h); const som = encre === '#ffffff' && !e.ton ? 0.075 : 0; g.addColorStop(0, clair(fond, 0.04 - som)); g.addColorStop(1, clair(fond, -0.11 - som)); k.fillStyle = g; k.fillRect(0, 0, l, h); k.globalAlpha = 0.1; k.fillStyle = '#fff'; for (let i = -1; i < 6; i++) { k.beginPath(); k.moveTo(i * 170, h); k.lineTo(i * 170 + 130, 0); k.lineTo(i * 170 + 190, 0); k.lineTo(i * 170 + 60, h); k.fill(); } k.globalAlpha = 1;
    k.save(); k.translate(26, 24); k.scale(0.8, 0.8); k.fillStyle = encre; k.fill(TRACES[id]); k.restore(); k.fillStyle = encre; k.textBaseline = 'middle'; k.textAlign = 'left'; const petit = e.petit != null && e.petit !== '' ? String(e.petit) : ''; let dispo = l - 126 - 30; if (petit) { k.font = '600 48px Fredoka, system-ui'; k.textAlign = 'right'; k.globalAlpha = 0.85; k.fillText(petit, l - 28, 68); k.globalAlpha = 1; dispo -= k.measureText(petit).width + 26; k.textAlign = 'left'; } police(k, e.nom, 66, dispo); k.fillText(e.nom, 126, 66);
    k.fillStyle = e.ton === 'or' ? 'rgba(42,28,0,.18)' : encre === '#ffffff' ? 'rgba(0,0,0,.24)' : 'rgba(0,0,0,.13)'; k.beginPath(); k.roundRect(20, 122, l - 40, h - 140, 22); k.fill(); k.fillStyle = encre;
    const badge = e.badge ? 120 : 0, gr = String(e.grand ?? ''), lf = '600 52px Fredoka, system-ui'; k.font = lf; const ll = e.legende ? k.measureText(e.legende).width + 22 : 0; police(k, gr, 122, l - 84 - badge - ll); if (gr === '0') k.font = '600 124px Fredoka, system-ui'; k.fillText(gr, 42, gr === '0' ? 197 : 191);      // le zéro de la police des titres ressemble à un interrupteur
    if (e.legende) { const x = 42 + k.measureText(gr).width + 20; k.font = lf; k.fillText(e.legende, x, 198); }
    if (e.badge === 'ok') rond(k, l - 84, 187, 46, '#fff7e6', '#0d8f55', 'ok'); else if (e.badge === 'non') rond(k, l - 84, 187, 46, '#fff7e6', '#e0314b', 'non'); else if (e.badge === 'x2') { k.fillStyle = '#ffc933'; k.beginPath(); k.roundRect(l - 148, 140, 118, 94, 20); k.fill(); k.fillStyle = '#2a1c00'; k.font = '76px "Bagel Fat One", system-ui'; k.textAlign = 'center'; k.fillText('×2', l - 89, 190); k.textAlign = 'left'; } else if (e.badge === 'attente') for (let i = 0; i < 3; i++) { k.globalAlpha = i === (e.point || 0) ? 1 : 0.32; k.beginPath(); k.arc(l - 124 + i * 40, 190, 13, 0, 7); k.fill(); } k.globalAlpha = 1;
    k.strokeStyle = 'rgba(255,255,255,.28)'; k.lineWidth = 5; k.strokeRect(4, 4, l - 8, h - 8); E.face.t.needsUpdate = true;
  }
  // chiffre géant sur la colonne
  function rangSur(id, texte) { const E = ecrans[rang.get(id)]; if (!E || E.vuR === texte) return; E.vuR = texte; const { k } = E.col, { l, h } = C, c = liste[rang.get(id)].couleur, g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c); g.addColorStop(1, clair(c, -0.32)); k.fillStyle = g; k.fillRect(0, 0, l, h); k.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 64) k.fillRect(0, y, l, 6); k.fillStyle = ENCRES[id] || '#fff'; k.textAlign = 'center'; k.textBaseline = 'middle'; police(k, texte, 250, l - 60); k.fillText(texte, l / 2, 140); k.strokeStyle = 'rgba(255,255,255,.35)'; k.lineWidth = 8; k.strokeRect(6, 6, l - 12, h - 12); E.col.t.needsUpdate = true; }

  // ─── Les candidats : cinq par équipe, aux couleurs de l'équipe ───
  const places = []; liste.forEach((e, g) => { [[-0.92, -0.72], [-0.46, -0.58], [0.02, -0.66], [0.5, -0.57], [0.95, -0.74]].forEach(([x, z], i) => places.push({ x, z: z - (i % 2) * 0.04, ry: -x * 0.1, g, couleur: e.couleur })); });
  const gens = creerFoule(U, places, { fin: true, ombre: true, graine: 19 }); G.add(gens.objet);

  // ─── Placement : côte à côte en arc, ou les deux finalistes de part et d'autre de la coupe ───
  const P = liste.map(() => ({ x: 0, y: 0, z: -2, a: 0, bx: 0, by: 0, bz: -2, ba: 0, la: 1, bla: 1 })), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), e1 = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  let feuN = liste.map(() => 0.4), feuV = liste.map(() => 0.4), buzz = liste.map(() => 0);
  function aligner(ids, { duel = null } = {}) {
    const n = ids.length, pas = Math.min(3.15, 11.6 / Math.max(1, n - 1)); liste.forEach((e, i) => { const k = ids.indexOf(e.id), p = P[i]; p.bla = k >= 0 ? 1 : 0; if (k < 0) return; if (duel) { const d = duel.indexOf(e.id); if (d >= 0) { p.bx = d ? 4.1 : -4.1; p.bz = -1.5; p.ba = d ? -0.16 : 0.16; } else p.bla = 0; return; } p.bx = (k - (n - 1) / 2) * pas; p.bz = -1.95 + Math.abs(p.bx) ** 2 * 0.011; p.ba = -p.bx * 0.024; });
  }
  return {
    groupe: G, facade, rangSur, aligner, places: P, rang, niveau(Q) { gens.objet.castShadow = Q.ombre > 0; },
    monter(id, h) { P[rang.get(id)].by = h; }, lumiere(id, f) { feuV[rang.get(id)] = f; }, face(id, f) { ecrans[rang.get(id)].but = f; }, buzzer(id, f) { buzz[rang.get(id)] = f; }, position(id) { const p = P[rang.get(id)]; return new THREE.Vector3(p.bx, p.by, p.bz); },
    poser() { for (const p of P) { p.x = p.bx; p.y = p.by; p.z = p.bz; p.a = p.ba; p.la = p.bla; } },
    maj(dt) {
      const k = 1 - Math.exp(-dt * 3.2), km = 1 - Math.exp(-dt * 2.4);
      P.forEach((p, i) => {
        p.x += (p.bx - p.x) * k; p.z += (p.bz - p.z) * k; p.a += (p.ba - p.a) * k; p.y += (p.by - p.y) * km; p.la += (p.bla - p.la) * k; const y = p.y + 0.16 - (1 - p.la) * 3.4; U.place.value[i].set(p.x, y, p.z, p.a); m4.compose(v.set(p.x, y, p.z), q.setFromAxisAngle(Y, p.a), e1); for (const o of INST) o.setMatrixAt(i, m4); ecrans[i].groupe.position.copy(v); ecrans[i].groupe.quaternion.copy(q); ecrans[i].groupe.visible = p.la > 0.03; ecrans[i].col.o.visible = y > 0.2;
        feuN[i] += (feuV[i] - feuN[i]) * (1 - Math.exp(-dt * 7)); eclat.setX(i, feuN[i] * p.la); U.eclat.value[i] = 0.16 + 0.95 * feuN[i]; U.tapis.value[i].copy(couleurs[i]).multiplyScalar((0.15 + feuN[i]) * p.la * (1 - Math.min(1, p.y))); const E = ecrans[i]; E.f += (E.but - E.f) * (1 - Math.exp(-dt * 9)); E.face.m.uniforms.f.value = E.f; E.col.m.uniforms.f.value = 0.45 + 0.4 * feuN[i]; feuB.setX(i, feuB.getX(i) + (buzz[i] - feuB.getX(i)) * (1 - Math.exp(-dt * 16)));
      });
      for (const o of INST) o.instanceMatrix.needsUpdate = true; eclat.needsUpdate = feuB.needsUpdate = true;
    },
    oublier() { for (const E of ecrans) { E.vu = ''; E.vuR = null; } }, detruire() { gens.detruire(); jeter.forEach((x) => x.dispose()); },
  };
}
