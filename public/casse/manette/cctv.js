// 📹 L'image des caméras, sur le téléphone du gardien : le même musée que la télé, vu depuis la caméra choisie. Seules les silhouettes envoyées par le serveur apparaissent.
import * as THREE from '../../golf/vendor/three.js';
import '../plan.js';
import { oublierPersonnages } from '../../petanque/personnage.js';
import { U, RAYONS, lumiere, regler } from '../lumieres.js';
import { matiereMusee, oublier } from '../matieres.js';
import { construire } from '../decor.js';
import { creerPortes, creerLasers, creerVerre, creerDiamant, creerCages, creerBoitiers } from '../objets.js';
import { creerScene } from '../scene.js';
import { creerVoleur, NIVEAU, E } from '../ecran.js';
const P = globalThis.CASSE_PLAN, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export async function creerCCTV({ canvas, niveau = 'normal', quality, actif }) {
  const R3 = creerScene(canvas, quality), { scene, camera, UF } = R3, attendre = () => new Promise((ok) => setTimeout(ok, 0)); await attendre(); const mat = matiereMusee(R3.Q.tex); await attendre(); const musee = construire({ matiere: mat, detail: R3.Q.detail, hauts: true }); R3.surf.poser(musee); await attendre();
  const portes = creerPortes(2.35), rayons = creerLasers(), verre = creerVerre(musee.ancres.vitrines), diamant = creerDiamant(false), cages = creerCages(), boit = creerBoitiers(), N = NIVEAU[niveau] || NIVEAU.normal, gens = [], etatLas = { a: [0, 0, 0], b: [0, 0, 0], on: true, bientot: false }; scene.add(portes.racine, rayons.racine, verre.racine, diamant.racine, cages.o, boit.racine); R3.cachesReflet.push(diamant.halo); diamant.halo.material.uniforms.f.value = 0.5;
  camera.near = 0.08; UF.froid.value = 0.75; let m = null, recu = 0, mort = false, avant = performance.now(), attente = 0, vue = { cam: -1, y: 0, i: 0, z: 1 }, camAv = -1; const vise = new THREE.Vector3();
  function dessiner(t) {
    if (mort) return; if (!actif()) { detruire(); return; } requestAnimationFrame(dessiner); if (document.hidden || !m) { avant = t; return; } const vrai = (t - avant) / 1000; if (vrai < 1 / 34) return; /* une caméra de surveillance : 30 images par seconde suffisent */ avant = t; R3.surveiller(vrai / 2); const dt = Math.min(0.1, vrai), c = P.CAMERAS[m.cam];
    const saut = camAv !== m.cam, k = saut ? 1 : Math.min(1, dt * 12); camAv = m.cam; vue.y += (m.y - vue.y) * k; vue.i += (m.i - vue.i) * k; vue.z += (m.z - vue.z) * k; const cap = c.cap + vue.y, inc = c.incl + vue.i, demi = Math.atan(Math.tan(P.CHAMP) / vue.z); camera.fov = (demi * 1.9 * 180) / Math.PI; camera.position.set(c.x, c.y, c.z); vise.set(c.x + Math.cos(cap) * Math.cos(inc), c.y - Math.sin(inc), c.z + Math.sin(cap) * Math.cos(inc)); camera.lookAt(vise);
    // vision nocturne : la lumière part de la caméra
    R3.voute.intensity = 1.5; R3.face.intensity = 1; R3.face.position.set(c.x - Math.cos(cap) * 9, 9, c.z - Math.sin(cap) * 9); R3.face.target.position.set(c.x + Math.cos(cap) * 6, 0, c.z + Math.sin(cap) * 6); R3.face.target.updateMatrixWorld(); let r = false; for (const p of P.PIECES) if (regler(p.id, m.l.includes(p.id) ? 2 : 1)) r = true; if (r) R3.surf.rallumer(); U.uAlarme.value = m.vol ? 0.35 + 0.35 * Math.sin(R3.T * 5.2) : m.a.length || m.n.length ? 0.2 + 0.2 * Math.sin(R3.T * 8) : 0;
    boit.cams.forEach((b, i) => { b.t.visible = i !== m.cam; }); const present = []; const h = (performance.now() - recu) / 1000;
    for (const g of gens) if (g) g.la = false; for (const [i, x, z, cc, f, v, j] of m.vus) { let g = gens[i]; if (!g) { g = gens[i] = creerVoleur({ q: { couleur: '#c8d4ea', graine: 5 + i * 9 }, i, finesse: 0.4, scene }); g.anneau.visible = false; R3.cachesReflet.push(g.anneau); } const neuf = !g.p.racine.visible || saut || Math.hypot(g.x - x, g.z - z) > 1.5; g.la = true; if (neuf) { g.x = x; g.z = z; } const kk = Math.min(1, dt * 11), px = x + Math.cos(cc) * v * Math.min(0.15, h), pz = z + Math.sin(cc) * v * Math.min(0.15, h); g.maj(dt, g.x + (px - g.x) * kk, g.z + (pz - g.z) * kk, cc, v, f); g.jauge = j; present.push([g.x, g.z]); }
    gens.forEach((g) => { if (g) { g.p.racine.visible = g.la; g.anneau.visible = false; } }); for (let i = 0; i < 7; i++) { const p = m.pris[i]; cages.mettre(i, p ? 1 : 0, 0, p?.[1] || 0, 0.02, p?.[2] || 0, 0.52, 2.05, 0.52); } for (let i = 0; i < 9; i++) lumiere.lampe(i, 0, 0, 0, 0, 0, 0.3, 1, 0, []);
    P.LASERS.forEach((l, i) => { if (i >= RAYONS) return; const q = P.laser(l, (m.t + h) * N.vit + (m.dec?.[l.p] || 0), 1, etatLas); lumiere.laser(i, q.a, q.b, l.n > N.n || !q.on ? 0 : 0.8); }); rayons.maj(); portes.maj(dt, present, m.p, () => {}); verre.maj(m.vol ? 1 : 0); diamant.racine.visible = !m.vol; diamant.placer(0, 1.62, -7.4, 0.34, R3.T * 0.5, 0.12); lumiere.boule(0, 0, 1.62, -7.4, m.vol ? 0 : 0.35, [0.7, 0.88, 1.15], 2.6, 'diamant'); boit.sorties.forEach((o, i) => { const on = m.s === i; o.r.position.y = on ? -0.42 : 0.48; o.b.material.color.setRGB(on ? 0.1 : 3.2, on ? 3 : 0.15, 0.4); });
    void E; R3.dessiner(dt);
  }
  function detruire() { if (mort) return; mort = true; lumiere.eteindre(); for (const g of gens) g?.detruire(); oublierPersonnages(); musee.detruire(); for (const o of [portes, rayons, verre, diamant, cages, boit]) o.detruire(); mat.dispose(); oublier(); R3.detruire(); }
  { const c = P.CAMERAS[0]; camera.position.set(c.x, c.y, c.z); camera.lookAt(0, 0, 0); } R3.prechauffer(); requestAnimationFrame(dessiner); void attente; void borne; void tour;
  return { maj(x) { m = x; recu = performance.now(); }, detruire, get mort() { return mort; }, R3 };
}
