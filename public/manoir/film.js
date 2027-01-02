// 🎥 La télé filme la nuit comme un film : des caméras posées à hauteur d'œil dans chaque pièce, jamais de vue du dessus.
// Le cadreur suit quelqu'un au hasard, change de plan toutes les huit à douze secondes, et saute sur ce qui arrive de public (quelqu'un est figé, une bougie prend). Il ne sait pas qui est le fantôme.
import './plan.js';
import * as THREE from '../golf/vendor/three.js';
const P = globalThis.MANOIR_PLAN, PI = Math.PI, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// emplacements : les coins et le milieu des murs de chaque pièce, là où rien ne gêne
export const PLACES = P.PIECES.flatMap((p) => { const e = 0.42, l = []; for (const x of [p.x0 + e, p.cx, p.x1 - e]) for (const z of [p.z0 + e, p.cz, p.z1 - e]) if (!(x === p.cx && z === p.cz) && P.PORTES.every((d) => Math.hypot(d.x - x, d.z - z) > d.l / 2 + 0.25)) for (const h of [1.25, 1.85]) { const q = { x, z }; if (h < 2) P.pousser(q, 0.3); if (P.piece(q.x, q.z).id === p.id && !P.MURS.some((w) => q.x > w.x0 && q.x < w.x1 && q.z > w.z0 && q.z < w.z1)) l.push({ p: p.id, x: q.x, z: q.z, y: Math.min(P.sol(q.x, q.z) + h, p.c - 0.3) }); } return l; });
// un meuble haut devant l'objectif (piano, armoire, colonne) : ce plan ne montrerait rien
const HAUTS = P.OBSTACLES.map((o) => ({ ...o, h: o.t === 'piano' ? 1.9 : o.h })).filter((o) => o.h > 1); export const masque = (c, s) => { const y1 = s.y + 1.1; for (let i = 1; i < 16; i++) { const k = i / 16, x = c.x + (s.x - c.x) * k, z = c.z + (s.z - c.z) * k, y = c.y + (y1 - c.y) * k; if (HAUTS.some((o) => x > o.x0 - 0.12 && x < o.x1 + 0.12 && z > o.z0 - 0.12 && z < o.z1 + 0.12 && y < P.sol(x, z) + o.h + 0.1)) return true; } return false; };
export function creerFilm(camera) {
  const F = { sujet: 0, place: null, age: 0, perdu: 0, duree: 9 }, vise = new THREE.Vector3(), but = new THREE.Vector3(); let avant = null;
  const note = (c, s, clos) => { const d = Math.hypot(c.x - s.x, c.z - s.z); if (d < 1.9 || d > 9 || !P.voit(c.x, c.z, s.x, s.z, clos) || masque(c, s)) return -1; const face = Math.cos(tour(Math.atan2(c.z - s.z, c.x - s.x) - s.la)); return 3 - Math.abs(d - 4) * 0.45 + face * 0.8 - Math.max(0, (c.y - s.y - 1.1) / d - 0.14) * 7 + (c === avant ? -3 : 0) + Math.random() * 1.4; };   // on ne plonge pas sur les gens : plus la caméra est haute, plus elle se tient loin
  const meilleur = (s, clos) => { let m = null, n = 0; for (const c of PLACES) { const v = note(c, s, clos); if (v > n) { n = v; m = c; } } return m; };
  F.couper = (gens, clos, i = null) => {
    const l = gens.map((s, k) => ({ s, k })).filter((v) => v.s.la != null && !v.s.cache); if (!l.length) return; let ordre = l.map((v) => ({ ...v, w: Math.random() + (v.k === F.sujet ? -0.6 : 0) + (v.s.prog > 0 || v.s.agit ? 0.5 : 0) + (v.s.force > 0.2 ? 0.45 : 0) })).sort((a, b) => b.w - a.w); if (i != null) ordre = [...l.filter((v) => v.k === i), ...ordre];
    for (const v of ordre) { const c = meilleur(v.s, clos); if (!c) continue; F.sujet = v.k; avant = F.place = c; F.age = F.perdu = 0; F.duree = 8 + Math.random() * 4; F.derive = Math.random() < 0.5 ? -1 : 1; vise.set(v.s.x, v.s.y + 1.15, v.s.z); return; }
    F.age = Math.min(F.age, F.duree - 0.5); F.perdu = 0;   // aucun bon plan : on garde celui-ci et on rechoisit dans un instant
  };
  F.maj = (dt, T, gens, clos) => {
    F.age += dt; const s = gens[F.sujet]; if (!F.place || !s || s.cache) { F.couper(gens, clos); if (!F.place) return; } const q = gens[F.sujet], d = Math.hypot(F.place.x - q.x, F.place.z - q.z), vu = P.voit(F.place.x, F.place.z, q.x, q.z, clos); F.perdu = d < 1.1 || d > 10 || !vu || (F.age > 2 && masque(F.place, q)) ? F.perdu + dt : 0; if (F.perdu > (vu ? 0.7 : 0.3) || F.age > F.duree) F.couper(gens, clos);
    const c = F.place, g = gens[F.sujet]; if (P.voit(c.x, c.z, g.x, g.z, clos)) but.set(g.x, g.y + 1.1 - 0.35 * (g.bas || 0), g.z); else if (!F.age) but.copy(vise);   // quelqu'un passe derrière un mur : l'objectif reste là où on l'a vu partir, il ne le suit pas à travers la cloison
    vise.lerp(but, 1 - Math.exp(-dt * 2.6)); camera.fov = borne(74 - Math.hypot(vise.x - c.x, vise.z - c.z) * 4.5, 40, 64); const a = F.age * 0.012 * F.derive; camera.up.set(0, 1, 0); camera.position.set(c.x + a * 0.6 + 0.012 * Math.sin(T * 0.7), c.y + 0.01 * Math.sin(T * 0.9), c.z + a * 0.4); camera.lookAt(vise); camera.updateMatrixWorld();
  };
  return F;
}
void PI;
