// 🖐️ Ce qui est posé par-dessus la vue : presque rien. Un joystick, trois boutons, une phrase qui dit quoi faire, l'heure et les bougies.
// Mêmes places et mêmes formes pour un explorateur et pour le fantôme : seuls les petits mots changent.
const ACTES = ['Agir', 'Allumer', 'Passage', 'Toucher', 'Souffler', 'Ouvrir', 'Fermer', 'Fouiller'], POUVOIRS = ['Éteindre', 'Claquer', 'Se figer'], TROUVE = ['', 'Une pile ! Ta lampe repart', 'Des allumettes : la prochaine bougie prendra deux fois plus vite', 'Rien dans ce tiroir'];
// l'entraînement : une seule chose à la fois
const ETAPES = ['1 · Tourne ton téléphone pour regarder autour de toi', '2 · Marche avec ton pouce gauche', '3 · Igor est figé : garde ta lampe sur lui', '4 · Va vers une petite flamme', 'Tu sais tout ! Touche « Je suis prêt »'];
export function creerLecon(doigt = false) {
  const e = { i: 0, tourne: 0, marche: 0, la: null, x: null, z: 0 }; return (m, la) => {
    if (e.la != null) e.tourne += Math.abs(Math.atan2(Math.sin(la - e.la), Math.cos(la - e.la))); e.la = la; if (e.x != null) { const d = Math.hypot(m.x - e.x, m.z - e.z); if (d < 1) e.marche += d; } e.x = m.x; e.z = m.z;
    if (e.i === 0 && e.tourne > 1.6) { e.i = 1; e.marche = 0; } if (e.i === 1 && e.marche > 2) e.i = 2; if (e.i === 2 && m.fait?.[1]) e.i = 3; if (e.i >= 2 && m.fait?.[0]) e.i = 4;
    return e.i === 0 && doigt ? '1 · Glisse ton doigt à droite pour regarder autour de toi' : e.i === 3 && m.a === 1 ? '4 · Garde « Allumer » appuyé' : ETAPES[e.i];
  };
}
// une phrase à la fois : quoi faire maintenant
export function consigne(m, g, lecon, la = 0) {
  if (m.r) return m.abs > 0 ? `Dispersé : retour dans ${Math.ceil(m.abs)} s` : m.vu > 0.05 ? 'On t\'éclaire : sors de la lumière' : m.t < 15 ? `Laisse-les se séparer : ${Math.ceil(15 - m.t)} s` : m.a === 3 ? 'Garde « Toucher » appuyé' : m.a === 4 ? 'Tu peux souffler cette bougie' : 'Approche-toi de quelqu\'un. Tu traverses les murs';
  if (m.g) return 'Figé : attends qu\'on t\'éclaire'; if (m.tr) return TROUVE[m.tr]; if (g?.practice && lecon) return lecon(m, la); if (m.cache) return 'Dans le passage…'; if (m.off) return 'Ta lampe grésille…'; if (!m.on) return m.bat < 0.2 ? 'Lampe vide : elle revient toute seule' : 'Ta lampe est éteinte';
  return m.a === 1 ? 'Garde « Allumer » appuyé' : m.a === 2 ? 'Un passage secret est ici' : m.a === 7 ? 'Il y a peut-être une pile là-dedans' : m.J.some((j) => j[3] & 2) ? 'Quelqu\'un est figé : va l\'éclairer' : m.ind > 0.6 ? 'Une bougie est tout près' : 'Cherche une bougie';
}
const IC = { souffle: '<path d="M3 9h10a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h6a2.5 2.5 0 1 1-2.5 2.5"/>', a: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V12m0-.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-1.6a6 6 0 0 1-4.6-2.2L4 15.6a1.5 1.5 0 0 1 2.3-2L8 15.2"/>', lampe: '<path d="M9 3h6v3l-1.6 3v11a1 1 0 0 1-1 1h-.8a1 1 0 0 1-1-1V9L9 6zM9 6h6M12 12v2"/>', bas: '<path d="M6 9l6 6 6-6M6 4l6 6 6-6M5 20h14"/>', haut: '<path d="M6 15l6-6 6 6M6 20l6-6 6 6M5 4h14"/>', r: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>' }, svg = (k) => `<svg viewBox="0 0 24 24">${IC[k]}</svg>`;
const FLAMME = '<svg viewBox="0 0 24 40"><path class="c" d="M8 20h8v18H8z"/><path class="f" d="M12 1c1 5 5 7 5 12a5 5 0 0 1-10 0C7 9 11 7 12 1z"/></svg>';

export function creerInterface(boite, { commandes, demarrer }) {
  const el = document.createElement('div'); el.className = 'mf'; el.innerHTML = `<div class="mf-droite"></div><div class="mf-gauche"><div class="mf-base"><div class="mf-pouce"></div></div></div><div class="mf-marques"></div><i class="mf-point"></i>
    <div class="mf-haut"><div class="mf-etat"><span class="mf-heure"></span><span class="mf-bougies">${FLAMME.repeat(5)}</span><small class="mf-lieu"></small></div><div class="mf-pret"></div><button class="mf-r" data-k="r">${svg('r')}<small>Recentrer</small></button></div>
    <div class="mf-dit"></div><div class="mf-tient"><i></i></div>
    <div class="mf-btns"><button data-k="bas" class="mf-bas">${svg('bas')}<small>Se baisser</small></button><button data-k="b" class="mf-b"><svg class="mf-jauge" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20"/><circle class="v" cx="22" cy="22" r="20" pathLength="100"/></svg>${svg('lampe')}<small>Lampe</small></button><button data-k="a" class="mf-a">${svg('a')}<small>Agir</small></button></div>
    <div class="mf-prise" hidden></div>`; boite.append(el);
  const q = (s) => el.querySelector(s), I = { el }, vus = {}, mettre = (n, k, v) => { if (vus[k] !== v) { vus[k] = v; n.textContent = v; } }, classe = (n, c, v) => { const k = c + (n.dataset.k || n.className); if (vus[k] !== !!v) { vus[k] = !!v; n.classList.toggle(c, !!v); } };
  const A = q('.mf-a'), B = q('.mf-b'), S = q('.mf-bas'), dit = q('.mf-dit'), flammes = [...el.querySelectorAll('.mf-bougies svg')], jauge = q('.mf-jauge .v'), prise = q('.mf-prise'), tient = q('.mf-tient'); commandes.brancher(el);
  // m : ce que le serveur dit à ce téléphone seul · g : état du salon · phrase : quoi faire · heure
  I.maj = (m, g, phrase, heure) => {
    mettre(q('.mf-lieu'), 'lieu', m.p); mettre(q('.mf-heure'), 'heure', heure); mettre(dit, 'dit', phrase); flammes.forEach((f, i) => f.classList.toggle('on', !!(m.C[i] && m.C[i][2] === 2)));
    const f = !!m.r, w = f ? m.w : [0, 0]; if (vus.f !== f) { vus.f = f; el.classList.toggle('esprit', f); B.querySelector('svg:not(.mf-jauge)').outerHTML = svg(f ? 'souffle' : 'lampe'); } mettre(A.querySelector('small'), 'a', f && w[0] > 0 && m.a ? `${Math.ceil(w[0])} s` : ACTES[m.a] || ACTES[0]); classe(A, 'prete', m.a > 0 && !(w[0] > 0)); mettre(B.querySelector('small'), 'b', f ? (w[1] > 0 ? `${Math.ceil(w[1])} s` : POUVOIRS[m.po] || '') : 'Lampe'); classe(B, 'prete', f ? !w[1] : m.on); mettre(S.querySelector('small'), 's', commandes.bas ? 'Se relever' : 'Se baisser');
    // l'anneau : la pile de la lampe, ou le souffle du fantôme
    const j = f ? (m.abs > 0 ? 1 - m.abs / 9 : 1 - m.vu) : m.bat; const d = `${Math.round(Math.max(0, Math.min(1, j)) * 100)} 200`; if (vus.j !== d) { vus.j = d; jauge.style.strokeDasharray = d; } classe(B, 'faible', j < 0.25);
    const p = f ? 0 : m.g ? m.pr : m.a === 1 ? m.q : 0; tient.classList.toggle('on', p > 0.01); tient.firstElementChild.style.transform = `scaleX(${p})`; el.classList.toggle('fige', !!m.g);
  };
  I.pret = (html) => { if (vus.pret !== html) { vus.pret = html; q('.mf-pret').innerHTML = html; } };
  // ─── Repères ─── personnes figées ou qui appellent, bougies trouvées : au bord de l'écran si elles sont derrière soi. l : [clé, x, y, devant, genre, texte]
  const zone = q('.mf-marques'), marques = new Map(), pretes = q('.mf-pret'); let haut = 96, cleHaut = '';
  I.reperes = (l, L, H) => {
    // jamais derrière la phrase qui guide : on ne remesure sa place que lorsqu'elle change
    { const c = `${vus.dit}|${L}|${H}|${pretes.childElementCount}`; if (c !== cleHaut) { cleHaut = c; haut = Math.min(H * 0.45, Math.max(96, ...[dit, pretes].map((n) => { const r = n.getBoundingClientRect(); return r.height ? r.bottom + 26 : 0; }))); } }
    const la = new Set(); for (const [k, x, y, devant, genre, texte, force] of l) { let n = marques.get(k); if (!n) { n = document.createElement('div'); n.innerHTML = '<i></i><b></b>'; zone.append(n); marques.set(k, n); } la.add(k); let X = x, Y = y; const mx = 30, mh = haut, mb = H * 0.34; let bord = false; if (!devant) { X = L - x; Y = H / 2; } if (!devant || X < mx || X > L - mx) { bord = true; X = devant ? (X < mx ? mx : L - mx) : X < L / 2 ? mx : L - mx; Y = Math.max(mh, Math.min(H - mb, Y)); } else if (Y < mh || Y > H - mb) Y = Math.max(mh, Math.min(H - mb, Y)); const c = `mf-m ${genre}${bord ? ' bord' : ''}`; if (n.className !== c) n.className = c; if (n.lastChild.textContent !== texte) n.lastChild.textContent = texte; n.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px)`; n.style.opacity = force; } for (const [k, n] of marques) if (!la.has(k)) { n.remove(); marques.delete(k); }
  };
  // ─── Prise en main ─── un seul appui : il donne l'autorisation des capteurs et règle le « droit devant »
  const cercle = '<div class="mf-cercle"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="20"/><circle class="v" cx="22" cy="22" r="20" pathLength="100"/></svg><svg class="tel" viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18.5h2"/></svg></div>'; let boucle = 0;
  async function regler(texte, duree) { prise.hidden = false; prise.innerHTML = `${cercle}<b>${texte}</b>`; const v = prise.querySelector('.v'); const suivre = () => { const k = commandes.calibrage; if (k) { v.style.strokeDasharray = `${Math.round(k.part * 100)} 200`; boucle = requestAnimationFrame(suivre); } }; const p = commandes.calibrer(duree); suivre(); const ok = await p; cancelAnimationFrame(boucle); prise.hidden = true; return ok; }
  // premier tour : on choisit comment on joue. Ensuite : deux secondes, toutes seules.
  I.accueil = () => new Promise((fin) => {
    if (commandes.mode === 'capteurs') { commandes.reprendre(); regler('Tiens ton téléphone droit devant toi', 0.8).then(fin); return; } if (commandes.mode === 'doigt') { prise.hidden = true; fin(false); return; }
    const souris = !matchMedia('(pointer: coarse)').matches; if (souris) { commandes.auDoigt(); prise.hidden = false; prise.innerHTML = '<b>Clique pour regarder avec la souris</b><p>ZQSD pour marcher · E pour agir · F pour la lampe · C pour se baisser</p><button data-v="0">C\'est parti</button>'; prise.querySelector('button').onclick = () => { demarrer(); prise.hidden = true; q('.mf-droite').requestPointerLock?.(); fin(false); }; return; }
    prise.hidden = false; prise.innerHTML = `${cercle}<b>Ton téléphone, ce sont tes yeux</b><p>Tiens-le droit devant toi, puis choisis\u00a0:</p><div class="mf-choix"><button data-v="1"><b>Je joue debout</b><small>tu tournes sur toi-même</small></button><button data-v="1.8"><b>Je joue assis</b><small>de petits gestes suffisent</small></button></div><button class="mf-lien" data-v="0">Jouer au doigt</button><small class="mf-astuce">Téléphone couché, tu vois plus large</small>`;
    prise.querySelectorAll('[data-v]').forEach((b) => { b.onclick = async () => { demarrer(); const v = Number(b.dataset.v); if (!v) { commandes.auDoigt(); prise.hidden = true; fin(false); return; } commandes.choisir(v); prise.innerHTML = `${cercle}<b>Ne bouge plus…</b>`; if (!(await commandes.activer())) { prise.innerHTML = '<b>Ce téléphone ne donne pas ses mouvements</b><p>Pas grave : glisse ton doigt à droite de l\'écran pour regarder autour de toi.</p><button>D\'accord</button>'; prise.querySelector('button').onclick = () => { prise.hidden = true; fin(false); }; return; } fin(await regler('Ne bouge plus…', 0.5)); }; });
  });
  I.detruire = () => { cancelAnimationFrame(boucle); commandes.debrancher(); el.remove(); }; return I;
}
