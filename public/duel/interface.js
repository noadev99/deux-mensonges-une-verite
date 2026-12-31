// 🤠 Affichage par-dessus la scène : bandes de cinéma, plaques des duellistes, signal, chronomètre, affiche du vainqueur.
export function creerInterface(boite, { esc }) {
  const h = boite.querySelector('.dw-hud');
  h.innerHTML = `<div class="dw-coupe"></div><div class="dw-bande haut"></div><div class="dw-bande bas"></div><div class="dw-vignette"></div><div class="dw-eclair"></div>
    <div class="dw-plaque g"></div><div class="dw-plaque d"></div><div class="dw-titre"></div><div class="dw-mot"></div><div class="dw-bulle"></div><div class="dw-chrono"></div><div class="dw-pied"></div><div class="dw-noms"></div><div class="dw-panneau"></div>`;
  const q = (s) => h.querySelector(s), plG = q('.dw-plaque.g'), plD = q('.dw-plaque.d'), mot = q('.dw-mot'), titre = q('.dw-titre'), chrono = q('.dw-chrono'), pied = q('.dw-pied'), pan = q('.dw-panneau'), noms = q('.dw-noms'), bulle = q('.dw-bulle');
  const html = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } };
  let dernier = '';
  const U = {
    partage(v) { h.classList.toggle('partage', v); },                       // un trait entre les deux moitiés de l'écran
    // cinema : bandes noires ; plaques : noms visibles
    decor({ cinema = false, plaques = false }) { h.classList.toggle('cinema', cinema); h.classList.toggle('plaques', plaques); },
    plaques(a, b, g) { for (const [e, j] of [[plG, a], [plD, b]]) html(e, `<span class="dw-tete" style="--c:${j.couleur}">${j.avatar}</span><span class="dw-nom">${esc(j.nom)}</span><span class="dw-etat ${j.pret && g.phase === 'place' ? 'ok' : ''}">${g.phase === 'place' ? (j.pret ? 'En position ✔' : 'Bras baissé…') : j.victoires ? '★'.repeat(Math.min(6, j.victoires)) : ''}</span>`); },
    titre(gros, petit) { html(titre, gros ? `<b>${esc(gros)}</b><span>${esc(petit || '')}</span>` : ''); titre.classList.remove('joue'); void titre.offsetWidth; if (gros) titre.classList.add('joue'); },
    mot(texte, classe = '', sous = '') { const k = `${texte}|${classe}|${sous}`; if (k === dernier) return; dernier = k; mot.className = 'dw-mot'; mot.innerHTML = texte ? `<b>${esc(texte)}</b>${sous ? `<span>${esc(sous)}</span>` : ''}` : ''; void mot.offsetWidth; if (texte) mot.className = `dw-mot on ${classe}`; },
    // un spectateur crie depuis le bord de la rue ; jamais au centre, jamais avec la cloche
    bulle(texte, cote) { bulle.className = 'dw-bulle'; if (!texte) return; bulle.innerHTML = `<b>${esc(texte)}</b><span>un spectateur</span>`; void bulle.offsetWidth; bulle.className = `dw-bulle on ${cote < 0 ? 'g' : 'd'}`; },
    eclair() { const e = q('.dw-eclair'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); },
    chrono(ms, fige) { chrono.classList.toggle('on', ms != null); chrono.classList.toggle('fige', !!fige); if (ms != null) chrono.textContent = `${(ms / 1000).toFixed(fige ? 3 : 2).replace('.', ',')} s`; },
    pied(v) { html(pied, v); }, panneau(v) { html(pan, v || ''); pan.classList.toggle('on', !!v); h.classList.toggle('resultat', !!v); },
    noms(l) { html(noms, l.map((n) => `<span class="${n.pret ? 'ok' : ''}" style="left:${n.x.toFixed(1)}%;top:${n.y.toFixed(1)}%;--c:${n.couleur}">${esc(n.nom)}${n.pret ? ' ✔' : ''}</span>`).join('')); },
  };
  return U;
}
