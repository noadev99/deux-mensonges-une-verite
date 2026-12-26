// 🏎️ Affichage par-dessus la 3D : place, tours, chrono, vitesse, dérapage, objet, mini-carte, feux de départ.
import { VTURBO, niveauDrift } from './physique/monde.js';
const COUL = ['#fff', '#4fc3ff', '#ff9f1a', '#c77dff'];
export const chrono = (s) => { const c = Math.max(0, Math.floor(s * 100)); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
export const rang = (n) => `${n}<sup>${n === 1 ? 'er' : 'e'}</sup>`;

export function creerInterface(boite, { objets, qui }) {
  const hud = boite.querySelector('.kt-hud'); let vues = [], C = null, P = null, carte = null, fond = null, tCarte = 0, comptes = 9, nom = '';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mettre = (e, v) => { if (e && e._v !== v) { e._v = v; e.innerHTML = v; } }, style = (e, k, v) => { const c = `_${k}`; if (e[c] !== v) { e[c] = v; e.style.setProperty(k, v); } };
  function plan(l, h) {   // le tracé vu de haut, calculé une fois
    const c = document.createElement('canvas'), k = c.getContext('2d'), r = P.cadre, M = 74, s = Math.min(l / (r.x1 - r.x0 - M * 2), h / (r.z1 - r.z0 - M * 2)); c.width = l; c.height = h; const px = (x) => l / 2 + (x - (r.x0 + r.x1) / 2) * s, pz = (z) => h / 2 + (z - (r.z0 + r.z1) / 2) * s;
    k.lineJoin = k.lineCap = 'round'; for (const [w, cl] of [[15, '#1a0f2e'], [9, '#ffffff']]) { k.lineWidth = w; k.strokeStyle = cl; for (const b of P.branches) { k.beginPath(); b.pts.forEach((p, i) => (i ? k.lineTo(px(p.x), pz(p.z)) : k.moveTo(px(p.x), pz(p.z)))); k.lineWidth = w * 0.55; k.stroke(); k.lineWidth = w; } k.beginPath(); P.pts.forEach((p, i) => (i % 2 ? 0 : k.lineTo(px(p.x), pz(p.z)))); k.closePath(); k.stroke(); }
    const d = P.pts[0]; k.save(); k.translate(px(d.x), pz(d.z)); k.rotate(d.cap); k.fillStyle = '#e8383d'; k.fillRect(-3, -9, 6, 18); k.restore(); return { c, px, pz };
  }
  return {
    // disposition : une case par joueur ; la case libre sert au classement
    installer(course, piste, joueurs, g) {
      C = course; P = piste; comptes = 9; nom = g.track.name; const n = Math.max(1, joueurs.length), col = n <= 1 ? 1 : n <= 4 ? 2 : 3, lig = n <= 2 ? 1 : 2, cases = [];
      for (let i = 0; i < n; i++) cases.push({ x: (i % col) / col, y: Math.floor(i / col) / lig, l: 1 / col, h: 1 / lig });
      const libre = n === 3 || n === 5, seul = n === 1; hud.className = `kt-hud n${n}`; hud.style.setProperty('--u', `${(n === 1 ? 1 : n === 2 ? 0.86 : n <= 4 ? 0.66 : 0.56)}`);
      hud.innerHTML = cases.map((c, i) => `<div class="kt-vue" style="left:${c.x * 100}%;top:${c.y * 100}%;width:${c.l * 100}%;height:${c.h * 100}%" data-i="${i}">
          <div class="kt-lignes"></div><div class="kt-place"><b></b><i>/${C.karts.length}</i></div>${n > 1 ? `<div class="kt-nom" style="--c:${qui(joueurs[i]).couleur}">${esc(qui(joueurs[i]).nom)}</div>` : ''}
          <div class="kt-temps"><b data-k="tour"></b><span data-k="chrono"></span><small data-k="best"></small></div>
          <div class="kt-objet"><span></span><em></em></div><div class="kt-msg"></div><div class="kt-sens">↩️ Demi-tour !</div>
          <div class="kt-bas"><div class="kt-drift"><i></i><u></u><u></u></div><div class="kt-vit"><b></b><small>km/h</small></div></div></div>`).join('')
        + `<div class="kt-carte${libre ? ' case' : seul ? ' seul' : n === 2 ? ' deux' : ' milieu'}" ${libre ? `style="left:${((n % col) / col) * 100}%;top:50%;width:${100 / col}%;height:50%"` : ''}><canvas width="340" height="240"></canvas>${libre ? '<ol class="kt-class"></ol>' : ''}</div>`
        + (seul ? '<ol class="kt-class seul"></ol>' : '') + '<div class="kt-feux"><div><i></i><i></i><i></i></div><p></p></div><div class="kt-titre"></div><div class="kt-fin"></div><div class="kt-essai"></div>';
      vues = joueurs.map((id, i) => { const e = hud.querySelector(`[data-i="${i}"]`), q = (s) => e.querySelector(s); return { id, e, place: q('.kt-place b'), tour: q('[data-k=tour]'), chrono: q('[data-k=chrono]'), best: q('[data-k=best]'), objet: q('.kt-objet'), ob: q('.kt-objet span'), oe: q('.kt-objet em'), msg: q('.kt-msg'), sens: q('.kt-sens'), jauge: q('.kt-drift'), ji: q('.kt-drift i'), vit: q('.kt-vit b'), lignes: q('.kt-lignes') }; });
      carte = hud.querySelector('.kt-carte canvas'); fond = plan(340, 240); mettre(hud.querySelector('.kt-titre'), `<small>${g.practice ? 'Entraînement' : `Course ${g.round} sur ${g.totalRounds}`}</small>${esc(nom)}`); return cases;
    },
    message(id, texte, couleur = '#fff') { const v = vues.find((x) => x.id === id); if (!v) return; v.msg.innerHTML = `<span style="--c:${couleur}">${texte}</span>`; },
    essai(html) { mettre(hud.querySelector('.kt-essai'), html || ''); },
    maj(dt, sons, record) {
      if (!C) return; const t = C.t, n = Math.ceil(-t);
      if (n !== comptes) { comptes = n; const f = hud.querySelector('.kt-feux'); if (n > 0 && n <= 3) { sons.bip(); f.className = `kt-feux on f${n}`; mettre(f.querySelector('p'), 'Appuie sur DÉRAPAGE juste avant le départ… mais pas trop tôt !'); } else if (n === 0) { sons.go(); f.className = 'kt-feux on go'; mettre(f.querySelector('p'), 'PARTEZ !'); } else if (n < 0) f.className = 'kt-feux'; hud.querySelector('.kt-titre').classList.toggle('on', n > 2); }
      for (const v of vues) {
        const k = C.parId[v.id]; if (!k) continue; mettre(v.place, rang(k.place)); style(v.e, '--pl', k.place === 1 ? '#ffd23d' : k.place <= 3 ? '#fff' : '#ffb3a8');
        mettre(v.tour, C.essai ? `Tour ${k.tour + 1}` : `Tour ${Math.min(C.tours, k.tour + 1)}/${C.tours}`); mettre(v.chrono, chrono(k.fini ? k.temps : Math.max(0, t))); mettre(v.best, k.meilleur ? `⏱️ ${chrono(k.meilleur)}` : record ? `Record ${chrono(record)}` : '');
        const it = k.roue > 0 ? Object.values(objets)[Math.floor(t * 14) % 6].emoji : k.objet ? objets[k.objet.id].emoji : ''; mettre(v.ob, it); mettre(v.oe, k.objet?.id === 'triple' ? `×${k.objet.reste}` : ''); v.objet.classList.toggle('plein', !!it); v.objet.classList.toggle('tourne', k.roue > 0);
        mettre(v.vit, String(Math.round(Math.abs(k.v) * 4.2))); const c = k.drift?.charge || 0; style(v.ji, 'width', `${Math.min(100, (c / 3) * 100).toFixed(0)}%`); style(v.jauge, '--c', COUL[niveauDrift(c)]); v.jauge.classList.toggle('on', c > 0); v.jauge.classList.toggle('turbo', k.turbo > 0); if (k.turbo > 0 && !c) style(v.ji, 'width', `${((k.turbo / k.turboMax) * 100).toFixed(0)}%`);
        style(v.lignes, 'opacity', (k.turbo > 0 ? 0.85 : Math.max(0, Math.abs(k.v) / VTURBO - 0.62) * 0.9).toFixed(2)); v.sens.classList.toggle('on', k.contre > 1);
      }
      tCarte -= dt; if (tCarte > 0) return; tCarte = 0.06;
      const k = carte.getContext('2d'); k.clearRect(0, 0, 340, 240); k.drawImage(fond.c, 0, 0); for (const o of C.karts.slice().reverse().sort((a, b) => (a.robot ? 0 : 1) - (b.robot ? 0 : 1))) { k.beginPath(); k.arc(fond.px(o.x), fond.pz(o.z), o.robot ? 6 : 9, 0, 7); k.fillStyle = qui(o.id).couleur; k.fill(); k.lineWidth = o.robot ? 2 : 3.5; k.strokeStyle = o.robot ? '#1a0f2e' : '#fff'; k.stroke(); }
      const l = hud.querySelector('.kt-class'); if (l) mettre(l, C.ordre.map((id) => { const q = qui(id), o = C.parId[id]; return `<li class="${o.robot ? '' : 'moi'}" style="--c:${q.couleur}"><b>${o.place}</b><i></i>${esc(q.nom)}${o.fini ? ' 🏁' : ''}</li>`; }).join(''));
    },
    fin(txt) { mettre(hud.querySelector('.kt-fin'), txt || ''); },
  };
}
