// ⛳ Affichage par-dessus la 3D : trou, coups, distance, club, vent, puissance, mini-carte.
import { porteePutter } from './physique/monde.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NOMS = { '-3': 'Albatros !!!', '-2': 'Eagle !!', '-1': 'Birdie !', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
export const metres = (d) => (d < 10 ? `${d.toFixed(1).replace('.', ',')} m` : `${Math.round(d)} m`);

export function creerInterface(boite, CLUBS) {
  const hud = boite.querySelector('.gf-hud');
  hud.innerHTML = `
    <div class="gf-trou"><b data-h="num"></b><span data-h="nom"></span><i data-h="par"></i></div>
    <div class="gf-joueur" data-h="joueur"></div>
    <div class="gf-vent"><svg viewBox="-20 -20 40 40" data-h="fleche"><path d="M0 -15 L9 4 L0 -1 L-9 4 Z"/></svg><span data-h="vent"></span></div>
    <div class="gf-infos"><div><small>Au trou</small><b data-h="dist"></b></div><div><small>Club</small><b data-h="club"></b></div><div><small>Balle sur</small><b data-h="sol"></b></div></div>
    <div class="gf-jauge" data-h="jauge"><div class="gf-jt"><i data-h="plein"></i><em data-h="cible"></em></div><small>Puissance</small></div>
    <canvas class="gf-carte" data-h="carte" width="220" height="330"></canvas>
    <div class="gf-aide" data-h="aide"></div>
    <div class="gf-pin" data-h="pin"></div>
    <div class="gf-noms" data-h="noms"></div>
    <div class="gf-annonce" data-h="annonce"></div>
    <div class="gf-voile" data-h="voile"></div>`;
  const E = Object.fromEntries([...hud.querySelectorAll('[data-h]')].map((e) => [e.dataset.h, e]));
  const txt = (k, v) => { if (E[k].textContent !== v) E[k].textContent = v; };
  let repere = false, fond = null, ech = 1, T = null, tA = 0, dernierP = {}, noms = new Map();
  const v = { x: 0, y: 0, z: 0 };
  function annonce(a, b = '', c = '#ffc23d', ms = 2400) { E.annonce.innerHTML = `<b style="color:${c}">${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}`; E.annonce.classList.remove('on'); void E.annonce.offsetWidth; E.annonce.classList.add('on'); clearTimeout(tA); tA = setTimeout(() => E.annonce.classList.remove('on'), ms); }
  // pendant l'élan la jauge suit le club ; dès que la frappe part elle reste bloquée, jusqu'au coup suivant
  const enElan = (a) => a.phase === 'attend' && (a.e === 'pret' || a.e === 'elan' || a.e === 'descente');
  function jauge(a) { if (enElan(a)) E.plein.style.height = `${Math.min(100, (a.pw * 100) / 1.1)}%`; else if (a.phase === 'attend' && a.e !== 'fini') E.plein.style.height = '0%'; }
  return {
    annonce,
    voile() { E.voile.classList.remove('on'); void E.voile.offsetWidth; E.voile.classList.add('on'); },
    titre(g) {
      dernierP = {}; E.noms.innerHTML = ''; noms = new Map(); hud.classList.toggle('essai', g.practice); hud.classList.toggle('seul', g.practice && g.players.length === 1); E.plein.style.height = '0%'; E.cible.style.display = g.repere ? '' : 'none'; repere = g.repere;
      if (!g.practice) annonce(`Trou ${g.round} · Par ${g.trou.par}`, g.trou.nom, '#fff', 4200); else annonce(`${g.parcours.emoji} ${g.parcours.nom}`, g.parcours.desc, '#fff', 4200);
    },
    tour(a, g) { if (g.players.length > 1) annonce(`À ${a.nom} !`, g.balles[a.id].coups ? `Coup n° ${g.balles[a.id].coups + 1}` : '', '#fff', 1900); },
    score(coups, par) { annonce(coups === 1 ? 'TROU EN UN ! 🤯' : NOMS[coups - par] || `${coups} coups`, `${coups} coup${coups > 1 ? 's' : ''} · par ${par}`, coups < par ? '#ffe14d' : '#fff', 3400); },
    arret(a, r) { if (a.vol.coup.club !== 'putter') annonce(metres(r.distance), CLUBS.sols[r.sol]?.nom || '', '#fff', 1500); },
    puissance(a, coup) { txt('club', CLUBS.clubs[coup.club].nom); dernierP[a.id] = coup.power; E.plein.style.height = `${Math.min(100, coup.power * 100 / 1.1)}%`; E.jauge.classList.add('flash'); setTimeout(() => E.jauge.classList.remove('flash'), 500); },
    maj(g) {
      txt('num', g.practice ? 'Practice' : `Trou ${g.round}/${g.totalRounds}`); txt('nom', g.practice ? 'Essaie ton swing, rien ne compte' : g.trou.nom); txt('par', g.practice ? '' : `Par ${g.trou.par}`);
      const f = Math.hypot(g.vent.x, g.vent.z); txt('vent', f < 0.3 ? 'Pas de vent' : `${f.toFixed(1).replace('.', ',')} m/s`); E.fleche.style.opacity = f < 0.3 ? 0.25 : 1;
    },
    // p : puissance conseillée pour atteindre le trou
    viser(a, b, dir, p) {
      txt('dist', metres(b.dist)); txt('club', CLUBS.clubs[a.club].nom); txt('sol', CLUBS.sols[b.sol]?.nom || '—');
      E.cible.style.bottom = `${Math.min(100, (p * 100) / 1.1)}%`; E.cible.classList.toggle('loin', p > 1.05);
      jauge(a);
      txt('aide', a.club === 'putter' ? `À fond : ${metres(porteePutter(b.dist))}${repere ? ' · le repère jaune montre la force qu\'il faut' : ''}` : a.e === 'pret' ? 'Prêt ! Prends ton élan et frappe' : a.e === 'pose' ? 'Ne bouge plus…' : a.e === 'elan' ? '' : 'Pose ton pouce sur le téléphone, le haut vers le sol');
    },
    // mini-carte : le fond est peint une fois
    carte(terrain) {
      T = terrain; const W = E.carte.width, H = E.carte.height; ech = Math.min(W / T.nx, H / T.nz); fond = document.createElement('canvas'); fond.width = T.nx; fond.height = T.nz;
      const S = T.W?.sol, O = T.W?.eau, rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), N = S ? [rvb(T.W.gel ? '#8fd0ee' : O?.lave ? '#ff6a1f' : O?.choco ? '#6a3416' : O?.haut || '#40a4d6'), rvb(S.green[1]), rvb(S.sable[1]), rvb(S.fairway[1]), rvb(S.rough[0])] : [[64, 164, 214], [150, 232, 120], [242, 222, 164], [104, 190, 72], [52, 112, 46]];
      const k = fond.getContext('2d'), im = k.createImageData(T.nx, T.nz), Z = T.zones;
      for (let i = 0; i < T.nx * T.nz; i++) { const c = Z[i * 4 + 3] > 127 ? N[0] : Z[i * 4 + 1] > 127 ? N[1] : Z[i * 4 + 2] > 127 ? N[2] : Z[i * 4] > 127 ? N[3] : N[4]; im.data.set([...c, 255], i * 4); }
      k.putImageData(im, 0, 0); k.fillStyle = S ? 'rgba(10, 20, 24, .38)' : '#24582a'; for (const a of T.arbres) { k.beginPath(); k.arc(a.x - T.x0, a.z - T.z0, a.r || 1.2, 0, 7); k.fill(); }
      k.fillStyle = '#1a0f2e'; for (const c of T.colonnes || []) { k.beginPath(); k.arc(c.x - T.x0, c.z - T.z0, c.r + 0.8, 0, 7); k.fill(); }
    },
    image({ camera, terrain, acteurs, principal, g, mode }) {
      const W = boite.clientWidth, H = boite.clientHeight;
      const proj = (x, y, z) => { const p = camera.position.clone().set(x, y, z).project(camera); return p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 ? { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H } : null; };
      const joue = principal && !g.practice; hud.classList.toggle('jeu', !!joue && mode === 'adresse'); hud.classList.toggle('vol', mode === 'vol' || mode === 'trou'); hud.classList.toggle('survol', mode === 'survol');
      if (joue) {
        const b = g.balles[principal.id], h = `<i style="background:${principal.couleur}"></i>${esc(principal.nom)} · ${b.coups === 0 ? '1er coup' : principal.phase === 'attend' ? `coup n° ${b.coups + 1}` : `coup n° ${b.coups}`}`; if (E.joueur.dataset.v !== h) { E.joueur.innerHTML = h; E.joueur.dataset.v = h; }
        if (mode === 'vol') { const p = principal.balle.p; txt('dist', metres(Math.hypot(p.x - terrain.trou.x, p.z - terrain.trou.z))); }
      } else if (E.joueur.dataset.v) { E.joueur.innerHTML = ''; E.joueur.dataset.v = ''; }
      // le vent est montré par rapport à la vue
      camera.getWorldDirection(camera.userData.d = camera.userData.d || camera.position.clone()); const d = camera.userData.d, a = Math.atan2(g.vent.x, -g.vent.z) - Math.atan2(d.x, -d.z); E.fleche.style.transform = `rotate(${a}rad)`;
      const t = terrain.trou, dc = Math.hypot(camera.position.x - t.x, camera.position.z - t.z), ph = proj(t.x, t.y + 2.4 * Math.max(1, Math.min(4.5, dc / 45)) + 0.4, t.z);
      if (ph && !g.practice && mode !== 'trou' && dc > 9) { E.pin.style.display = ''; E.pin.style.transform = `translate(${ph.x}px, ${ph.y}px) translate(-50%, -100%)`; if (joue) { const p = principal.balle.p; txt('pin', `⛳ ${metres(Math.hypot(p.x - t.x, p.z - t.z))}`); } } else E.pin.style.display = 'none';
      if (g.practice && acteurs.size === 1) jauge([...acteurs.values()][0]);
      if (g.practice) for (const x of acteurs.values()) {
        let e = noms.get(x.id); if (!e) { e = document.createElement('div'); e.className = 'gf-nom'; E.noms.append(e); noms.set(x.id, e); }
        const b = g.balles[x.id] || {}, q = x.golfeur.groupe.position, s = proj(q.x - 0.7, q.y + 2.25, q.z);
        const enVol = x.phase === 'vol', ds = enVol ? x.balle.distance : b.dernier?.distance;
        const h = `<b style="background:${x.couleur}">${esc(x.nom)}</b><span>${CLUBS.clubs[x.club].nom}${ds ? ` · <strong>${metres(ds)}</strong>` : ''}${dernierP[x.id] ? ` · ${Math.round(dernierP[x.id] * 100)} %` : ''}</span><u><i></i></u>`;
        if (e.dataset.v !== h) { e.innerHTML = h; e.dataset.v = h; } e.querySelector('i').style.width = `${Math.min(100, ((enElan(x) || (x.phase === 'attend' && x.e === 'fini') ? x.pw : x.phase === 'attend' ? 0 : dernierP[x.id] || 0) * 100) / 1.1)}%`; e.style.display = s ? '' : 'none'; if (s) e.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
      }
      if (fond && !g.practice) {
        const k = E.carte.getContext('2d'), CW = E.carte.width, CH = E.carte.height, ox = (CW - T.nx * ech) / 2, oz = (CH - T.nz * ech) / 2, P = (x, z) => [ox + (x - T.x0) * ech, oz + (z - T.z0) * ech];
        k.clearRect(0, 0, CW, CH); k.drawImage(fond, ox, oz, T.nx * ech, T.nz * ech);
        const [hx, hz] = P(t.x, t.z); k.strokeStyle = '#fff'; k.lineWidth = 2.5; k.beginPath(); k.moveTo(hx, hz); k.lineTo(hx, hz - 15); k.stroke(); k.fillStyle = '#ff3b3b'; k.beginPath(); k.moveTo(hx, hz - 16); k.lineTo(hx + 12, hz - 11); k.lineTo(hx, hz - 6); k.fill();
        for (const x of acteurs.values()) { if (g.balles[x.id]?.fini) continue; const p = x.balle.p, [bx, bz] = P(p.x, p.z); k.fillStyle = x.couleur; k.strokeStyle = '#fff'; k.lineWidth = x === principal ? 3 : 1.5; k.beginPath(); k.arc(bx, bz, x === principal ? 6.5 : 4.5, 0, 7); k.fill(); k.stroke(); }
      }
    },
  };
}
