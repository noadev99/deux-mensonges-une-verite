// ⛳ Décor : eau, arbres, rochers, barrières, herbe, drapeau, départ. Tout est construit par le code.
import * as THREE from '../vendor/three.js';
import { hasard } from '../parcours/terrain.js';
import { ARBRES, HORIZONS, MONUMENTS, colonne, pont, tour } from './formes.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.6, ...o });
// bosses irrégulières sur une sphère : feuillages et rochers
function bosseler(geo, force, graine, rond = false) {
  const p = geo.attributes.position, v = new THREE.Vector3(), r = hasard(graine), k = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + k[0]) * Math.sin(v.y * 3.7 + k[1]) * Math.sin(v.z * 3.3 + k[2]) + 0.5 * Math.sin(v.x * 7 + k[1]) * Math.sin(v.z * 6 + k[0]);
    v.multiplyScalar(1 + n * force); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  if (rond) { const n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }   // feuillage lisse
  return geo;
}
// couleur par sommet : dessous sombre, dessus clair (occlusion du feuillage)
function teinter(geo, bas, haut) {
  geo.computeBoundingBox(); const { min, max } = geo.boundingBox, p = geo.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(bas), b = new THREE.Color(haut), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, Math.pow((p.getY(i) - min.y) / (max.y - min.y || 1), 0.8)); c.set([t.r, t.g, t.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
const place = (g, x, y, z, s = 1, sy = s) => { g.scale(s, sy, s); g.translate(x, y, z); return g; };
const simple = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };

function feuillage(vent) {
  const m = std({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.temps = vent.temps; s.uniforms.souffle = vent.souffle;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps; uniform vec2 souffle;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 o = instanceMatrix * vec4(0.,0.,0.,1.); float k = max(0., position.y-.15); float f = .5+.5*sin(temps*1.7+o.x*.3+o.z*.2);
          transformed.xz += (souffle*.012*f + vec2(sin(temps*2.3+position.y*6.+o.x),cos(temps*2.+position.x*7.+o.z))*.006) * k; }`);
    // un arbre collé à la caméra devient transparent (trame) au lieu de boucher la vue
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float pr = length(vViewPosition); if (pr < 9.) { vec2 q = mod(floor(gl_FragCoord.xy), 4.); float b = fract((q.x*5.+q.y*3.)/16.+.03); if (b > (pr-4.)/5.) discard; } }`);
  };
  return m;
}

export function creerDecor(terrain, vent, graine) {
  const g = new THREE.Group(), aJeter = [], W = terrain.W || {}, propre = !!W.ciel;   // propre : un autre monde que la campagne
  const ajoute = (o) => { g.add(o); return o; };
  // ─── Arbres (instances) ───
  const R = hasard(graine * 13);
  const boule = (d, s) => bosseler(new THREE.IcosahedronGeometry(1, d), 0.12, s, true);
  const formes = {
    rond: { tronc: place(new THREE.CylinderGeometry(0.028, 0.045, 0.5, 7), 0, 0.25, 0), feuilles: teinter(THREE.mergeGeometries([simple(place(boule(3, 3), 0, 0.68, 0, 0.3)), simple(place(boule(2, 5), 0.17, 0.52, 0.08, 0.2)), simple(place(boule(2, 8), -0.17, 0.55, -0.06, 0.21)), simple(place(boule(2, 9), 0.02, 0.5, -0.19, 0.19)), simple(place(boule(2, 4), -0.04, 0.53, 0.2, 0.18))]), 0x1f4d17, 0x8cc046) },
    pin: { tronc: place(new THREE.CylinderGeometry(0.018, 0.034, 0.4, 7), 0, 0.2, 0), feuilles: teinter(THREE.mergeGeometries([[0.36, 0.21, 0.36], [0.54, 0.165, 0.32], [0.7, 0.12, 0.28], [0.86, 0.07, 0.26]].map(([y, r, h], i) => simple(place(bosseler(new THREE.ConeGeometry(r, h, 11, 3), 0.25, i + 2), 0, y, 0)))), 0x143a20, 0x4d8f4a) },
  };
  const matTronc = Object.assign(std({ color: 0x6b4a30 }), { userData: { matiere: 'ecorce' } }), matFeuilles = Object.assign(feuillage(vent), { userData: { matiere: { matiere: 'feuille', echelle: 1.8 } } }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  for (const type of new Set(terrain.arbres.map((a) => a.type))) if (!formes[type]) {
    const F = ARBRES[type](), liste = terrain.arbres.filter((a) => a.type === type), mt = Object.assign(std({ color: F.ecorce }), { userData: { matiere: F.matiere || 'ecorce' } });
    const mf = !F.feuilles ? null : F.lumineux ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) : Object.assign(feuillage(vent), { side: THREE.DoubleSide, userData: { matiere: { matiere: 'feuille', echelle: 1.8, relief: 0.5, usure: 0.4 } } });
    const L = [[F.tronc, mt], [F.feuilles, mf]].filter((x) => x[0]).map(([geo, m]) => ajoute(new THREE.InstancedMesh(geo, m, liste.length)));
    liste.forEach((a, i) => { M.compose(new THREE.Vector3(a.x, a.y - 0.12, a.z), q.setFromAxisAngle(Y, a.tour), new THREE.Vector3(a.h, a.h, a.h)); L.forEach((m, k) => { m.setMatrixAt(i, M); if (k) m.setColorAt(i, F.lumineux ? col.setScalar(2.4) : col.setHSL(a.teinte, 0.16, 0.86 + a.teinte * 0.1)); }); });
    L.forEach((m) => { m.castShadow = true; m.receiveShadow = !F.lumineux; m.computeBoundingSphere(); });
  }
  // ─── Colonnes et monument ───
  for (const c of terrain.colonnes || []) { const o = ajoute(colonne(W, c, aJeter)); o.position.set(c.x, c.y - (c.porte ? 0.2 : 0.3), c.z); if (!c.porte) o.rotation.y = c.i * 0.9; }
  for (const [x, z, long, angle = 0] of terrain.T.ponts || []) { const o = ajoute(new THREE.Group()), s = Math.sin(angle) * long / 2, c = Math.cos(angle) * long / 2; o.position.set(x, Math.min(terrain.hauteur(x - s, z - c), terrain.hauteur(x + s, z + c)) - 0.35, z); o.rotation.y = angle; pont(o, long); }
  if (terrain.monument) { const N = terrain.monument, o = ajoute(new THREE.Group()); o.position.set(N.x, N.y - 1.2, N.z); o.rotation.y = N.dir; MONUMENTS[N.forme](o, aJeter); }
  for (const type of ['rond', 'pin']) {
    const liste = terrain.arbres.filter((a) => a.type === type); if (!liste.length) continue;
    const tr = new THREE.InstancedMesh(formes[type].tronc, matTronc, liste.length), fe = new THREE.InstancedMesh(formes[type].feuilles, matFeuilles, liste.length);
    liste.forEach((a, i) => {
      M.compose(new THREE.Vector3(a.x, a.y - 0.1, a.z), q.setFromAxisAngle(Y, a.tour), new THREE.Vector3(a.h * 1.05, a.h, a.h * 1.05));
      tr.setMatrixAt(i, M); fe.setMatrixAt(i, M);
      const auto = type === 'rond' && a.teinte > 0.9;
      fe.setColorAt(i, auto ? col.setRGB(1.75, 1.0, 0.5) : col.setHSL(0.24 + a.teinte * 0.08, 0.3, 0.72 + a.teinte * 0.16).multiplyScalar(1.15));
    });
    for (const m of [tr, fe]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); ajoute(m); }
  }
  // ─── Rochers et barrières ───
  const matRoc = std({ color: W.sol && !W.sol.neon ? new THREE.Color(W.sol.rough[2]).lerp(new THREE.Color(0xa8a49a), W.gel || W.gravite ? 0.7 : 0.35) : 0xa8a49a }); matRoc.userData.matiere = { matiere: 'roche', relief: 1.1 };
  terrain.rochers.forEach((r, i) => { const m = ajoute(new THREE.Mesh(bosseler(new THREE.IcosahedronGeometry(1, 6), 0.16, i + 11), matRoc)); m.position.set(r.x, r.y, r.z); m.scale.setScalar(r.r * 1.03); m.rotation.y = i * 2; m.castShadow = m.receiveShadow = true; });
  const matBois = std({ color: 0xa9774a }); matBois.userData.matiere = 'bois';
  for (const b of terrain.barrieres) {
    const f = ajoute(new THREE.Group()); f.position.set(b.x, b.y, b.z); f.rotation.y = b.angle;
    for (const y of [0.4, 0.85]) { const m = new THREE.Mesh(new THREE.BoxGeometry(b.long, 0.14, 0.07), matBois); m.position.y = y; m.castShadow = true; f.add(m); }
    for (let x = -b.long / 2; x <= b.long / 2 + 0.01; x += b.long / Math.round(b.long / 2.4)) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), matBois); m.position.set(x, 0.4, 0); m.castShadow = true; f.add(m); }
  }
  // ─── Eau ───
  const E = W.eau || {}, lin = (h, r, v, b) => (h ? new THREE.Color(h) : new THREE.Color().setRGB(r, v, b)), uEau = { cBas: { value: lin(E.bas, .015, .17, .30) }, cHaut: { value: lin(E.haut, .10, .50, .52) }, cEcume: { value: lin(E.ecume, .95, .95, .95) }, genre: { value: E.lave ? 1 : E.choco ? 2 : 0 } };
  for (const mare of W.gel ? [] : terrain.mer ? [terrain.mer, ...terrain.mares] : terrain.mares) {
    const p = [], prof = []; let idx = null;
    if (mare.mer) {                                            // la mer : grille de 2 m sur le terrain, puis un grand cadre jusqu'à l'horizon
      const c = 2, nx = Math.ceil((terrain.x1 - terrain.x0) / c) + 1, nz = Math.ceil((terrain.z1 - terrain.z0) / c) + 1; idx = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = Math.min(terrain.x1, terrain.x0 + i * c), z = Math.min(terrain.z1, terrain.z0 + j * c); p.push(x, 0, z); prof.push(Math.max(-0.5, mare.niveau - terrain.hauteur(x, z))); if (i && j) { const d = j * nx + i, b = d - nx, k = d - 1, a = b - 1; if (Math.max(prof[a], prof[b], prof[k], prof[d]) > -0.3) idx.push(a, k, b, b, k, d); } }
      const { x0, x1, z0, z1 } = terrain, G = 1700, n = p.length / 3; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0 - G, z0 - G], [x1 + G, z0 - G], [x1 + G, z1 + G], [x0 - G, z1 + G]]) { p.push(x, 0, z); prof.push(4); }
      for (let i = 0; i < 4; i++) { const a = n + i, b = n + ((i + 1) % 4), c = a + 4, d = b + 4; idx.push(a, b, c, b, d, c); }
    } else {
    const xs = mare.ronds.map((r) => [r[0] - r[2] - 4, r[0] + r[2] + 4]), zs = mare.ronds.map((r) => [r[1] - r[2] - 4, r[1] + r[2] + 4]);
    const a = Math.min(...xs.map((v) => v[0])), b = Math.max(...xs.map((v) => v[1])), c = Math.min(...zs.map((v) => v[0])), d = Math.max(...zs.map((v) => v[1]));
    const dMare = (x, z) => mare.ronds.reduce((m, [cx, cz, r]) => Math.min(m, Math.hypot(x - cx, z - cz) - r), 1e4);
    for (let x = a; x < b; x++) for (let z = c; z < d; z++) {
      if (dMare(x + 0.5, z + 0.5) > 3.2) continue;
      for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { p.push(x + u, 0, z + v); prof.push(Math.max(0, mare.niveau - terrain.hauteur(x + u, z + v))); }
    }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('prof', new THREE.Float32BufferAttribute(prof, 1)); if (idx) geo.setIndex(idx); geo.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.MeshPhysicalMaterial({ color: 0x1d7fa6, roughness: E.lave ? 0.7 : E.choco ? 0.22 : 0.07, metalness: 0, transparent: true, side: THREE.DoubleSide, envMapIntensity: E.lave ? 0.2 : E.choco ? 0.7 : 1.6, specularIntensity: 1 });
    m.onBeforeCompile = (s) => {
      s.uniforms.temps = vent.temps; Object.assign(s.uniforms, uEau);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float prof; varying float vProf; varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvProf = prof; vM = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vProf; varying vec3 vM; uniform float temps, genre; uniform vec3 cBas, cHaut, cEcume; vec3 feu = vec3(0.);\nfloat hE(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); } float bE(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hE(i),hE(i+vec2(1,0)),f.x),mix(hE(i+vec2(0,1)),hE(i+vec2(1,1)),f.x),f.y); }')
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = mix(cHaut, cBas, smoothstep(0.,1.6,vProf));
          float ec = smoothstep(.20,.03,vProf + .05*sin(vM.x*2.+temps*1.3)*sin(vM.z*2.3-temps));
          diffuseColor.rgb = mix(diffuseColor.rgb, cEcume, ec*.75); diffuseColor.a = mix(.62,.95,smoothstep(0.,1.2,vProf));
          if (genre > .5) { vec2 q = vM.xz*(genre > 1.5 ? .22 : .3); float t = temps*(genre > 1.5 ? .12 : .16), a = bE(q+vec2(t,-t*.6)+2.*bE(q*.7-t)), b = bE(q*2.6-t+a*2.); diffuseColor.a = 1.;
            if (genre > 1.5) diffuseColor.rgb = mix(cBas, cHaut, smoothstep(.25,.8,a*.7+b*.3)) + cEcume*ec*.35;
            else { float v = smoothstep(.36,.62,a*.65+b*.35); v = max(v, ec); diffuseColor.rgb = vec3(.05,.02,.02); feu = mix(vec3(.10,.008,.0), mix(cBas, cHaut, v*v), v)*(1.+v*1.2); } }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += feu;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec2 w = vM.xz; float t = temps; vec2 d = vec2(cos(w.x*1.3+t*1.1+w.y*.7)+.6*cos(w.x*3.1-t*1.7+w.y*2.2)+.35*cos(w.x*7.+t*2.6), cos(w.y*1.5-t*.9+w.x*.5)+.6*cos(w.y*2.9+t*1.5-w.x*1.9)+.35*cos(w.y*6.3-t*2.2));
            float at = (genre > .5 ? .35 : 1.)/(1.+length(vViewPosition)*.02); normal = normalize((viewMatrix*vec4(normalize(vec3(d.x*.045*at,1.,d.y*.045*at)),0.)).xyz); }`);
    };
    const mesh = ajoute(new THREE.Mesh(geo, m)); mesh.position.y = mare.niveau; mesh.receiveShadow = true;
  }
  // ─── Trou et drapeau ───
  const T = terrain.trou, noir = new THREE.Mesh(new THREE.CircleGeometry(0.13, 28), new THREE.MeshBasicMaterial({ color: 0x0a120a, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const bord = new THREE.Mesh(new THREE.RingGeometry(0.125, 0.15, 28), new THREE.MeshBasicMaterial({ color: 0xf4f7ef, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
  const n = terrain.normale(T.x, T.z), qn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n.x, n.y, n.z));
  for (const m of [noir, bord]) { m.position.set(T.x, T.y + 0.012, T.z); m.quaternion.copy(qn); ajoute(m); }
  const drapeau = ajoute(new THREE.Group()); drapeau.position.set(T.x, T.y, T.z);
  const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.4, 8), std({ color: 0xffffff, roughness: 0.4 })); mat.position.y = 1.2; mat.castShadow = true;
  const toileG = new THREE.PlaneGeometry(0.85, 0.52, 12, 4); toileG.translate(0.425, 0, 0);
  const toileM = std({ color: W.sol?.drapeau || (E.lave || W.creux ? 0xffe14d : 0xff3b3b), side: THREE.DoubleSide, emissive: E.lave || W.creux ? 0x6a5410 : W.sol?.drapeau ? 0x0a4a7a : 0x7a0d0d, emissiveIntensity: W.sol?.neon ? 2.4 : 0.5 });
  toileM.onBeforeCompile = (s) => { s.uniforms.temps = vent.temps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x*7.-temps*7.)*.09*position.x; transformed.y -= position.x*.06;'); };
  const toile = new THREE.Mesh(toileG, toileM); toile.position.y = 2.1; toile.castShadow = true;
  drapeau.add(mat, toile);

  // ─── Marques de départ ───
  const matM = std({ color: 0x3f6fe0, roughness: 0.4 });
  for (const [x, z] of terrain.T.tees || [terrain.T.depart]) for (const c of [-2, 2]) { if (terrain.T.tees && c > 0) continue; const m = ajoute(new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), matM)); m.position.set(x + c, terrain.hauteur(x + c, z - 0.4) + 0.07, z - 0.4); m.castShadow = true; }
  // panneaux de distance du practice
  for (const d of terrain.T.panneaux || []) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const k = c.getContext('2d');
    k.fillStyle = '#fff'; k.fillRect(0, 0, 256, 128); k.fillStyle = '#1a0f2e'; k.font = 'bold 84px Fredoka, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(`${d} m`, 128, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; aJeter.push(t);
    const s = 1 + d / 60, m = ajoute(new THREE.Mesh(new THREE.BoxGeometry(2 * s, s, 0.1), [matBois, matBois, matBois, matBois, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), matBois]));
    m.position.set(16, terrain.hauteur(16, -d) + s * 0.8, -d); m.castShadow = true;
  }
  // collines lointaines, pour fermer l'horizon
  const Z = HORIZONS[W.relief], matLoin = [0, 1].map((i) => new THREE.MeshLambertMaterial(Z?.couleurs ? { vertexColors: true, color: i ? 0xd8d8e4 : 0xffffff } : { color: new THREE.Color(W.loin?.[i] || [0x6f9f6b, 0x8fb2b0][i]) }));
  const mx = (terrain.x0 + terrain.x1) / 2, mz = (terrain.z0 + terrain.z1) / 2, base = Math.hypot(terrain.nx, terrain.nz) / 2;
  const loinG = Z?.geo ? Z.geo(W) : bosseler(new THREE.SphereGeometry(1, 24, 12, 0, 6.29, 0, 1.6), 0.1, 6); aJeter.push(loinG);
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + R() * 0.1, couche = i % 2, d = base + 70 + couche * 220 + R() * 60, r = 70 + R() * 80 + couche * 60; if (Z?.un && i % Z.un) { R(); continue; } if (Z?.tour) { if (i % 2) { R(); continue; } const t = ajoute(new THREE.Group()); t.position.set(mx + Math.cos(a) * d, -10, mz + Math.sin(a) * d); tour(t, r * Z.l, 40 + R() * 90, i % 8, aJeter); continue; } const m = ajoute(new THREE.Mesh(loinG, matLoin[couche])); m.position.set(mx + Math.cos(a) * d, -10, mz + Math.sin(a) * d); const hz = (26 + R() * 26 + couche * 45) * (Z?.h || 1), lz = r * (Z?.l || 1); m.scale.set(lz, hz, lz); if (Z) m.rotation.y = i * 1.3; }
  if (!terrain.mer) { const plaine = ajoute(new THREE.Mesh(new THREE.CircleGeometry(1500, 48), new THREE.MeshLambertMaterial({ color: new THREE.Color(W.plaine || 0x5c9148) }))); plaine.rotation.x = -Math.PI / 2; plaine.position.set(mx, -9, mz); }

  // ─── Ce qui flotte dans l'air : neige, pétales, braises, lucioles ───
  let air = null;
  if (W.air) {
    const A = W.air, s = new Float32Array(A.n * 3).map(() => Math.random()), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(s, 3)); aJeter.push(geo);
    air = ajoute(new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: A.brille ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { temps: vent.temps, cam: { value: new THREE.Vector3() }, vit: { value: new THREE.Vector3(...A.vit) }, c: { value: new THREE.Color(A.c).multiplyScalar(A.brille ? 1.8 : 1) }, taille: { value: A.taille } },
      vertexShader: 'uniform float temps, taille; uniform vec3 cam, vit; varying float o; const vec3 B = vec3(44.,20.,44.); void main(){ vec3 p = position*B + vit*temps + vec3(sin(temps*.9+position.y*40.), 0., cos(temps*.7+position.x*40.))*.7; p = mod(p-cam, B) - B*.5; float d = length(p); o = smoothstep(22., 13., d)*smoothstep(1.2, 3., d); vec4 m = viewMatrix*vec4(p+cam, 1.); gl_PointSize = taille*(.6+position.z*.8)*900./max(.6,-m.z); gl_Position = projectionMatrix*m; }',
      fragmentShader: 'uniform vec3 c; varying float o; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(c, smoothstep(.5,.2,d)*o*.9);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))); air.frustumCulled = false;
  }

  // ─── Herbe haute autour de l'action ───
  const brin = []; const rb = hasard(5);
  for (let i = 0; i < 5; i++) { const a = rb() * 6.28, x = (rb() - 0.5) * 0.22, z = (rb() - 0.5) * 0.22, h = 0.1 + rb() * 0.12, l = 0.013; brin.push(x - Math.cos(a) * l, 0, z - Math.sin(a) * l, x + Math.cos(a) * l, 0, z + Math.sin(a) * l, x + (rb() - 0.5) * 0.1, h, z + (rb() - 0.5) * 0.1); }
  const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(brin, 3)); gb.setAttribute('normal', new THREE.Float32BufferAttribute(brin.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mb = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mb.onBeforeCompile = (s) => {
    s.uniforms.temps = vent.temps; s.uniforms.souffle = vent.souffle;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps; uniform vec2 souffle; varying float vH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 o = instanceMatrix*vec4(0.,0.,0.,1.); vH = position.y; transformed.xz += (souffle*.03+.12)*(.4+.6*sin(temps*2.+o.x*.6+o.z*.4))*position.y; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.55,1.5,clamp(vH*5.,0.,1.));');
  };
  const herbe = ajoute(new THREE.InstancedMesh(gb, mb, 14000)); herbe.count = 0; herbe.frustumCulled = false; herbe.receiveShadow = true;
  let centre = null, nbHerbe = -1;
  const brinA = new THREE.Color(0.15, 0.34, 0.065), brinB = new THREE.Color(0.25, 0.46, 0.065); if (W.sol) { brinA.set(W.sol.rough[0]); brinB.set(W.sol.rough[1]); }
  const sansHerbe = W.sol && W.sol.matiere !== undefined;
  function semer(x, z, nb) {
    if (sansHerbe) return;
    if (centre && nbHerbe === nb && Math.hypot(centre.x - x, centre.z - z) < 7) return;
    centre = { x, z }; nbHerbe = nb; let k = 0; const rh = hasard(Math.round(x) * 31 + Math.round(z) * 17), v = new THREE.Vector3(), e = new THREE.Vector3();
    for (let i = 0; i < nb; i++) {
      const a = rh() * 6.283, d = Math.sqrt(rh()) * 30, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, t = rh(), s = terrain.sol(px, pz);
      if (s !== 'rough' && s !== 'bois') continue;
      const p = 0.75 + t * 0.8; M.compose(v.set(px, terrain.hauteur(px, pz) - 0.01, pz), q.setFromAxisAngle(Y, t * 40), e.set(p * 1.3, p, p * 1.3));
      herbe.setMatrixAt(k, M); herbe.setColorAt(k, col.copy(brinA).lerp(brinB, t)); k++;
    }
    herbe.count = k; herbe.instanceMatrix.needsUpdate = true; if (herbe.instanceColor) herbe.instanceColor.needsUpdate = true;
  }
  return {
    groupe: g, semer, drapeau,
    // de loin, le drapeau grossit un peu pour rester visible
    maj(camera, angleVent, cache) {
      if (air) air.material.uniforms.cam.value.copy(camera.position);
      const d = camera.position.distanceTo(drapeau.position); drapeau.scale.setScalar(Math.max(1, Math.min(4.5, d / 45)));
      toile.rotation.y = angleVent; drapeau.visible = !cache;
    },
    detruire() { g.traverse((o) => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose()); o.dispose?.(); }); aJeter.forEach((x) => x.dispose()); },
  };
}
