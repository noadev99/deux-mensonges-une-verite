// 🌿 Nature commune : nuages, îles, arbres, herbe au vent, cascades. Tout est calculé par le code, instancié ou fondu en peu d'objets.
import * as THREE from '../golf/vendor/three.js';
import { creerLot, boite, cylindre, pose } from '../duel/moteur/matieres.js';

export const VENT = { value: 0 };                          // le temps, partagé par tout ce qui bouge avec le vent
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 58); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const lis = (t) => t * t * (3 - 2 * t), mel = (a, b, t) => a + (b - a) * t;
export function bruit3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = lis(x - i), v = lis(y - j), w = lis(z - k); return mel(mel(mel(h3(i, j, k), h3(i + 1, j, k), u), mel(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), mel(mel(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), mel(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); }
const vagues = (x, y, z) => bruit3(x, y, z) * 0.6 + bruit3(x * 2.1 + 9, y * 2.1, z * 2.1) * 0.28 + bruit3(x * 4.3, y * 4.3 + 5, z * 4.3) * 0.12;
// Déforme une forme le long de ses normales ; la forme reste lisse et fermée. f(x, y, z) → décalage
export function deformer(g, f) {
  const p = g.attributes.position, n = new THREE.Vector3(), cle = new Map(); g.computeBoundingSphere(); const c = g.boundingSphere.center;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = f(x, y, z); n.set(x - c.x, y - c.y, z - c.z).normalize(); p.setXYZ(i, x + n.x * d, y + n.y * d, z + n.z * d); }
  g.computeVertexNormals(); const N = g.attributes.normal;     // normales adoucies entre les triangles séparés
  const id = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`; for (let i = 0; i < p.count; i++) { const k = id(i), v = cle.get(k) || cle.set(k, new THREE.Vector3()).get(k); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = n.copy(cle.get(id(i))).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return g;
}

// ─── Nuages : boules bosselées, claires dessus, colorées dessous, bords lumineux ───
export function matiereNuage() {
  const U = { cH: { value: new THREE.Color('#ffffff') }, cB: { value: new THREE.Color('#9fc3ee') }, cS: { value: new THREE.Color('#fff1d6') }, dS: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, cF: { value: new THREE.Color('#bfe2ff') }, fF: { value: new THREE.Vector2(40, 190) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 vN, vP; varying float vZ; float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){ mat4 m = modelMatrix * instanceMatrix; vec3 g = m[3].xyz * vec3(.013, .02, .017), q = position * 2.1 + floor(float(gl_InstanceID) * 1.7) * 3.1; float d = n(q) * .3 + n(q * 2.2) * .13 - .2; vec3 e = vec3(.12, 0., 0.);
      vec3 gr = vec3(n(q + e.xyy) - n(q - e.xyy), n(q + e.yxy) - n(q - e.yxy), n(q + e.yyx) - n(q - e.yyx)) * 2.4; vN = normalize(mat3(m) * normalize(normal - gr * .55)); vec4 w = m * vec4(position * (1. + d), 1.); vP = w.xyz; vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`,
  fragmentShader: `varying vec3 vN, vP; varying float vZ; uniform vec3 cH, cB, cS, dS, cF; uniform vec2 fF;
    void main(){ vec3 n = normalize(vN), o = normalize(cameraPosition - vP); float d = dot(n, dS), l = smoothstep(-.55, .95, d), f = pow(1. - max(dot(n, o), 0.), 2.4), t = pow(max(dot(-o, dS), 0.), 3.);
      vec3 c = mix(cB, cH * .97, clamp(l * .72 + .28 * smoothstep(-.7, .9, n.y), 0., 1.)); c += cS * (max(d - .4, 0.) * .1 + f * (.05 + t * .4)); c = mix(c, cF, smoothstep(fF.x, fF.y, vZ) * .75); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  m.regler = (A, dir) => { U.cH.value.set(A.nuage); U.cB.value.set(A.ombreN); U.cS.value.set(A.couleur).multiplyScalar(0.7); U.cF.value.set(A.brume); if (dir) U.dS.value.copy(dir); else U.dS.value.set(...A.soleil).normalize(); return m; };
  return m;
}
export const formeNuage = (fin = 3) => new THREE.IcosahedronGeometry(1, fin * 3);

// ─── Herbe : touffes instanciées qui ondulent. points : [{ x, y, z, e (taille), c (couleur) }] ───
let brin = null;
export function gazon(points, { hauteur = 0.5, brins = 5 } = {}) {
  if (!points.length) return new THREE.Group();
  if (!brin || brin.userData.n !== brins) { const pos = [], uv = [], nor = [], idx = []; for (let i = 0; i < brins; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i), l = 0.045, x = Math.cos(a) * r, z = Math.sin(a) * r, c = Math.cos(a * 1.7) * l, s = Math.sin(a * 1.7) * l, b = pos.length / 3, h = 0.75 + (i % 3) * 0.16, px = Math.cos(a) * 0.16, pz = Math.sin(a) * 0.16; pos.push(x - c, 0, z - s, x + c, 0, z + s, x - c * 0.7 + px * 0.3, h * 0.55, z - s * 0.7 + pz * 0.3, x + c * 0.7 + px * 0.3, h * 0.55, z + s * 0.7 + pz * 0.3, x + px, h, z + pz); uv.push(0, 0, 1, 0, 0, 0.55, 1, 0.55, 0.5, 1); for (let j = 0; j < 5; j++) nor.push(0, 1, 0); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4); } brin = new THREE.BufferGeometry(); brin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); brin.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); brin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); brin.setIndex(idx); brin.userData.n = brins; }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }); mat.userData.matiere = null;
  mat.onBeforeCompile = (s) => { s.uniforms.vent = VENT; s.vertexShader = 'uniform float vent; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vH = position.y; { vec3 o = instanceMatrix[3].xyz; float w = sin(vent * 1.7 + o.x * .7 + o.z * .5) * .6 + sin(vent * 3.1 + o.x * 1.9) * .25; transformed.x += w * vH * vH * .28; transformed.z += w * vH * vH * .12; }`); s.fragmentShader = 'varying float vH;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.55, 1.25, clamp(vH, 0., 1.));').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);'); };
  mat.customProgramCacheKey = () => 'gazon'; const M = new THREE.InstancedMesh(brin, mat, points.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  points.forEach((p, i) => { const e = (p.e ?? 1) * hauteur; q.setFromAxisAngle(Y, i * 2.39996); M.setMatrixAt(i, m.compose(v.set(p.x, p.y, p.z), q, s.set(e, e, e))); M.setColorAt(i, c.set(p.c || '#7ed36a').offsetHSL(((i * 7) % 11) * 0.004 - 0.02, 0, ((i * 5) % 9) * 0.008 - 0.03)); }); M.receiveShadow = true; M.computeBoundingSphere(); return M;
}

// ─── Arbres : feuillage en masses bosselées, sombre dessous et clair dessus ───
const T = new THREE.Color(), T2 = new THREE.Color();
const degrade = (bas, haut, y0, y1) => (c, x, y, z) => { const k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0))); c.copy(T.set(bas)).lerp(T2.set(haut), k * 0.85 + bruit3(x * 9, y * 9, z * 9) * 0.25); };
export function arbre(lot, mat, tronc, x, y, z, h, { genre = 'rond', couleurs = ['#2f8f4e', '#8be36a'], graine = 1 } = {}) {
  const g = graine * 13.7; lot.mettre(tronc, pose(deformer(new THREE.CylinderGeometry(h * 0.045, h * 0.1, h * 0.7, 8, 3), (a, b, c) => (bruit3(a * 6 / h + g, b * 4 / h, c * 6 / h) - 0.5) * h * 0.04), x, y + h * 0.33, z), '#8a5a3a');
  if (genre === 'sapin') { for (const [q, w, e] of [[0.42, 0.42, 0.5], [0.66, 0.33, 0.44], [0.9, 0.23, 0.4], [1.1, 0.13, 0.3]]) { const c = new THREE.ConeGeometry(h * w, h * e, 14, 2), p = c.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.cos(a * 7) * 0.1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, p.getY(i) - Math.abs(Math.cos(a * 3.5)) * h * 0.045); } c.computeVertexNormals(); lot.mettre(mat, pose(c, x, y + h * q, z), degrade(couleurs[0], couleurs[1], y + h * (q - e * 0.6), y + h * (q + e * 0.6))); } return; }
  const n = 5; for (let i = 0; i < n; i++) { const a = i * 2.4 + g, d = i ? h * 0.22 : 0, r = h * (i ? 0.23 + bruit3(i, g, 2) * 0.09 : 0.33), b = deformer(new THREE.IcosahedronGeometry(r, 3), (u, v, w) => (vagues(u * 5 / h + g + i, v * 5 / h, w * 5 / h) - 0.45) * r * 0.75); lot.mettre(mat, pose(b, x + Math.cos(a) * d, y + h * (0.82 + (i % 3) * 0.09), z + Math.sin(a) * d), degrade(couleurs[0], couleurs[1], y + h * 0.55, y + h * 1.2)); }
}
export function rocher(lot, mat, x, y, z, r, graine = 1, c = ['#7d7487', '#c9bfce']) { lot.mettre(mat, pose(deformer(new THREE.IcosahedronGeometry(r, 3), (a, b, d) => (Math.abs(bruit3(a * 2 / r + graine, b * 2 / r, d * 2 / r) - 0.5) * 1.4 - 0.4) * r * 0.55).scale(1, 0.75, 1), x, y + r * 0.35, z, 0, graine), degrade(c[0], c[1], y - r * 0.3, y + r)); }

// ─── Eau qui tombe ───
const eauMat = () => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: VENT }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vUv; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  void main(){ float b = vUv.y, f = n(vec2(vUv.x * 9., b * 5. + t * 2.6)) * .6 + n(vec2(vUv.x * 22., b * 9. + t * 4.)) * .4, c = smoothstep(0., .18, vUv.x) * smoothstep(1., .82, vUv.x); vec3 k = mix(vec3(.38, .74, .95), vec3(1.), smoothstep(.42, .68, f)); gl_FragColor = vec4(k, c * mix(.0, .92, smoothstep(0., .5, b)) * (.6 + f * .5));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }); return m; };
let eau = null; export const cascade = (l, h) => { const g = new THREE.PlaneGeometry(l, h, 8, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.max(0, 0.5 - p.getY(i) / h); p.setZ(i, Math.sqrt(k) * l * 0.5 + Math.cos((p.getX(i) / l) * 3) * l * 0.12); } g.translate(0, -h / 2, 0); return new THREE.Mesh(g, (eau ||= eauMat())); };

// ─── Île volante complète : roche en strates, pelouse bombée, arbres, rochers, cabane, cascade ───
export function creerMatieresIles() {
  const m = (o, d) => { const x = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); x.userData.matiere = d; return x; };
  return { roche: m({ roughness: 0.92 }, { matiere: 'roche', relief: 1.1, usure: 0.7 }), herbe: m({ roughness: 0.88 }, { matiere: 'herbe', relief: 0.8 }), feuille: m({ roughness: 0.75 }, { matiere: 'herbe', echelle: 0.55, relief: 1, usure: 0.8 }), bois: m({ roughness: 0.8 }, { matiere: 'ecorce', echelle: 0.7 }), divers: m({ roughness: 0.6 }, 'plastique'), liste() { return Object.values(this).filter((x) => x.isMaterial); } };
}
const FEUILLES = [['#d8587f', '#ffc3dc'], ['#d98a1e', '#ffe07a'], ['#2f8f4e', '#9be57c']];
export function creerIle(X, r, k, { herbe = 1, roc = ['#6d4636', '#c99a70'] } = {}) {
  const G = new THREE.Group(), l = creerLot(), H = ((s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; })(k * 97 + 5), g = k * 5.3, bord = (a) => 1 + (bruit3(Math.cos(a) * 1.6 + g, Math.sin(a) * 1.6, g) - 0.5) * 0.42;
  // roche : profil creusé puis bosselé
  const R = new THREE.CylinderGeometry(1, 1, 1, 40, 18, false), p = R.attributes.position; for (let i = 0; i < p.count; i++) { const v = Math.max(0, Math.min(1, 0.5 - p.getY(i))), a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.min(1, Math.hypot(p.getX(i), p.getZ(i))), q = d * r * bord(a) * 0.975 * Math.pow(1 - v, 0.72) * (1 + (vagues(Math.cos(a) * 3 + g, v * 5, Math.sin(a) * 3) - 0.5) * 0.7 * v ** 0.4), y = -0.07 * r - v * r * 1.7 - Math.abs(bruit3(Math.cos(a) * 4, g, Math.sin(a) * 4)) * r * 0.25 * v; p.setXYZ(i, Math.cos(a) * q, y, Math.sin(a) * q); } R.computeVertexNormals();
  l.mettre(X.roche, R, (c, x, y, z) => { const s = Math.sin(y * 7 / r + bruit3(x / r * 3, y / r * 3, z / r * 3) * 5) * 0.5 + 0.5; c.copy(T.set(roc[0])).lerp(T2.set(roc[1]), Math.max(0, Math.min(1, 1 + y / (r * 1.5))) * 0.75 + s * 0.22); });
  // pelouse bombée qui déborde sur la roche
  const haut = (x, z) => { const d = Math.hypot(x, z) / (r * bord(Math.atan2(z, x))); return r * (0.13 * (1 - d * d) + (bruit3(x / r * 2 + g, 3, z / r * 2) - 0.5) * 0.12 * (1 - d)); };
  const E = new THREE.CircleGeometry(1, 1), pos = [], idx = [], n = 44, m = 9; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283185, b = bord(a) * r; if (j < m) { const d = (j / (m - 1)) * 1.045, x = Math.cos(a) * d * b, z = Math.sin(a) * d * b; pos.push(x, haut(x, z) + (d > 1 ? -0.01 * r : 0), z); } else { const w = 0.985; pos.push(Math.cos(a) * w * b, -r * (0.1 + bruit3(i * 0.9, g, 1) * 0.13), Math.sin(a) * w * b); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } E.dispose();
  const P = new THREE.BufferGeometry(); P.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); P.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); P.setIndex(idx); P.computeVertexNormals(); l.mettre(X.herbe, P, (c, x, y, z) => c.copy(T.set('#4fae4a')).lerp(T2.set('#b4ee7a'), Math.max(0, Math.min(1, 0.55 + y / (r * 0.3) * 0.5 + (bruit3(x * 5 / r, 2, z * 5 / r) - 0.5) * 0.7))));
  const maison = k % 2, places = []; for (let i = 0; i < 9 && places.length < 6; i++) { const a = H() * 6.28, d = r * (0.34 + H() * 0.42), x = Math.cos(a) * d, z = Math.sin(a) * d; if (places.every((q) => Math.hypot(q[0] - x, q[1] - z) > r * 0.36)) places.push([x, z]); }
  places.forEach(([x, z], i) => (i < 4 ? arbre(l, X.feuille, X.bois, x, haut(x, z), z, r * (0.36 + H() * 0.22), { genre: i % 2 ? 'sapin' : 'rond', couleurs: i % 2 ? ['#1f6b45', '#6fce86'] : FEUILLES[k % 3], graine: k * 3 + i }) : rocher(l, X.roche, x, haut(x, z), z, r * (0.08 + H() * 0.06), k + i)));
  if (maison) { const h = r * 0.42, y = haut(0, 0) - 0.02 * r, B = (w, q, e, a, b, c, col, mm = X.divers) => l.mettre(mm, boite(w * h, q * h, e * h, a * h, y + b * h, c * h), col); B(1.1, 0.16, 1.1, 0, 0.06, 0, '#9a8f9f', X.roche); B(1, 0.8, 0.95, 0, 0.52, 0, '#fff1dc'); for (const s of [-1, 1]) { l.mettre(X.divers, pose(new THREE.BoxGeometry(0.84 * h, 0.09 * h, 1.2 * h), s * 0.32 * h, y + 1.15 * h, 0, 0, 0, -s * 0.72), '#f0604f'); B(0.07, 0.8, 0.07, s * 0.49, 0.52, 0.47, '#8a5a3a', X.bois); } l.mettre(X.divers, pose(new THREE.CylinderGeometry(0.001, 0.71 * h, 0.5 * h, 4), 0, y + 1.14 * h, 0, 0, Math.PI / 4).scale(1, 1, 0.93), '#fff1dc'); B(0.28, 0.5, 0.06, 0, 0.36, 0.49, '#7a4a2e', X.bois); B(0.2, 0.2, 0.06, 0.3, 0.62, 0.48, '#ffd76a'); B(0.2, 0.2, 0.06, -0.3, 0.62, 0.48, '#ffd76a'); B(0.17, 0.5, 0.17, 0.28, 1.35, -0.2, '#a5707a', X.roche); }
  const s = l.fondre(G, { ombre: false }); for (const o of s) o.receiveShadow = false;
  if (k % 3 === 1) { const a = 0.5 + k, b = bord(a) * r, c = cascade(r * 0.3, r * 1.7); c.position.set(Math.cos(a) * b, haut(Math.cos(a) * b, Math.sin(a) * b) - r * 0.02, Math.sin(a) * b); c.rotation.y = Math.PI / 2 - a; G.add(c); }
  if (herbe) { const pts = []; for (let i = 0; i < 260 * herbe; i++) { const a = H() * 6.283, d = Math.sqrt(H()) * 0.97 * bord(a) * r, x = Math.cos(a) * d, z = Math.sin(a) * d; if (maison && Math.hypot(x, z) < r * 0.3) continue; pts.push({ x, y: haut(x, z) - 0.02, z, e: 0.7 + H() * 0.7, c: i % 19 ? '#86d85e' : ['#ffe27a', '#ff9fc0', '#ffffff'][i % 3] }); } G.add(gazon(pts, { hauteur: r * 0.075 })); }
  return G;
}
export function oublierNature() { brin?.dispose(); eau?.dispose(); brin = eau = null; }
