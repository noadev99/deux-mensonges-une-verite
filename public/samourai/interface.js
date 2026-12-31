// ⚔️ Affichage par-dessus la scène : noms, rôles, manches, chronomètre, compte à rebours, arbre du tournoi, annonces.
export function creerInterface(boite, { esc }) {
  const h = boite.querySelector('.sm-hud');
  h.innerHTML = `<div class="sm-bande haut"></div><div class="sm-bande bas"></div><div class="sm-voile"></div><div class="sm-menace g"></div><div class="sm-menace d"></div><div class="sm-coupe"></div><div class="sm-plaque g"></div><div class="sm-plaque d"></div><div class="sm-centre"><b class="sm-tour"></b><span class="sm-chrono"></span></div>
    <div class="sm-annonce"></div><div class="sm-compte"></div><div class="sm-mot"></div><div class="sm-aide"></div><div class="sm-noms"></div><div class="sm-arbre"></div><div class="sm-panneau"></div>`;
  const q = (s) => h.querySelector(s), html = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } }, pl = [q('.sm-plaque.g'), q('.sm-plaque.d')], mot = q('.sm-mot'), compte = q('.sm-compte'), annonce = q('.sm-annonce'), arbre = q('.sm-arbre'), pan = q('.sm-panneau');
  let dm = '', dc = ''; const men = [q('.sm-menace.g'), q('.sm-menace.d')];
  return {
    // écran partagé : la moitié gauche est au combattant de gauche, la droite à l'autre
    partage(v) { h.classList.toggle('partage', !!v); },
    // d'où vient la lame, sur la vue de celui qui défend. couvert : sa garde est du bon côté
    menace(i, dir = '', couvert = false) { men.forEach((e, k) => { const d = k === i ? dir || '' : ''; if (e.dataset.d !== d) e.dataset.d = d; e.classList.toggle('ok', !!d && couvert); }); },
    decor({ cinema = false, plaques = false, voile = false }) { h.classList.toggle('cinema', cinema); h.classList.toggle('plaques', plaques); h.classList.toggle('voile', voile); },
    // j : { nom, couleur, avatar, pts, but, role: 'attaque' | 'defense' | null, note }
    plaques(l) { l.forEach((j, i) => { html(pl[i], `<i class="sm-sceau" style="--c:${j.couleur}">${j.avatar}</i><span class="sm-nom">${esc(j.nom)}</span><span class="sm-manches" aria-label="${j.pts} sur ${j.but}">${Array.from({ length: j.but }, (_, k) => `<i class="${k < j.pts ? 'on' : ''}"></i>`).join('')}</span><span class="sm-role ${j.role || ''}">${j.note ? esc(j.note) : j.role === 'attaque' ? '攻 Attaque' : j.role === 'defense' ? '守 Défense' : ''}</span>`); pl[i].classList.toggle('attaque', j.role === 'attaque'); }); },
    tour(v) { html(q('.sm-tour'), esc(v || '')); },
    chrono(ms, subite) { const e = q('.sm-chrono'); e.classList.toggle('subite', !!subite); const v = subite ? 'Mort subite' : ms == null ? '' : `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`; if (e.textContent !== v) e.textContent = v; e.classList.toggle('peu', !subite && ms != null && ms < 15000); },
    compte(kanji, texte) { const k = kanji + texte; if (k === dc) return; dc = k; compte.className = 'sm-compte'; compte.innerHTML = texte ? `<i>${kanji}</i><b>${esc(texte)}</b>` : ''; void compte.offsetWidth; if (texte) compte.className = `sm-compte on ${texte.length > 1 ? 'duel' : ''}`; },
    mot(texte, classe = '', sous = '') { const k = `${texte}|${classe}|${sous}`; if (k === dm) return; dm = k; mot.className = 'sm-mot'; mot.innerHTML = texte ? `<b>${esc(texte)}</b>${sous ? `<span>${esc(sous)}</span>` : ''}` : ''; void mot.offsetWidth; if (texte) mot.className = `sm-mot on ${classe}`; },
    aide(v) { html(q('.sm-aide'), v || ''); },
    // annonce d'un combattant qui entre, ou des deux
    annonce(v, classe = '') { annonce.className = 'sm-annonce'; html(annonce, v || ''); void annonce.offsetWidth; if (v) annonce.className = `sm-annonce on ${classe}`; },
    noms(l) { html(q('.sm-noms'), l.map((n) => `<span class="${n.pret ? 'ok' : ''}" style="left:${n.x.toFixed(1)}%;top:${n.y.toFixed(1)}%;--c:${n.couleur}">${esc(n.nom)}${n.pret ? ' ✔' : ''}</span>`).join('')); },
    arbre(v) { html(arbre, v || ''); arbre.classList.toggle('on', !!v); },
    panneau(v) { html(pan, v || ''); pan.classList.toggle('on', !!v); h.classList.toggle('resultat', !!v); },
  };
}
// arbre du tournoi : une colonne par tour, le duel en cours en rouge
export function dessinerArbre(g, joueur, esc) {
  const TITRES = { 1: 'Finale', 2: 'Demi-finales', 4: 'Quarts de finale', 8: 'Huitièmes' };
  const ligne = (k, id) => { const j = id && joueur(id), perd = k.w && id && k.w !== id; return `<span class="${k.w && k.w === id ? 'gagne' : ''} ${perd ? 'perd' : ''}" style="--c:${j?.couleur || '#8a7a62'}"><b>${j ? esc(j.nom) : id === null && k.w ? '—' : ''}</b><em>${k.pts && id ? k.pts[id] ?? '' : ''}</em></span>`; };
  return `<div class="sm-tableau n${g.arbre[0].length * 2}">${g.arbre.map((l, r) => `<div class="sm-col"><h4>${TITRES[l.length] || ''}</h4><div>${l.map((k, m) => `<div class="sm-match ${r === g.r && m === g.m && !g.champion ? 'encours' : ''}">${ligne(k, k.a)}${ligne(k, k.b)}</div>`).join('')}</div></div>`).join('')}</div>`;
}
