// ─────────────────────────────────────────────────────────────────────────────
// 📺 Écran partagé : tout doit tenir sur la télé, sans défiler.
// Après chaque affichage, on cherche la mise en page la plus lisible :
//   · une colonne si ça tient, sinon 2 ou 3 colonnes (la largeur d'une télé sert enfin) ;
//   · si c'est encore trop chargé, sans le détail des points (il est sur chaque téléphone) ;
//   · puis la plus grande taille qui tient en hauteur (on réduit ou on agrandit tout).
// Petits écrans et écrans en hauteur : rien ne change, on peut défiler.
// ─────────────────────────────────────────────────────────────────────────────
window.TV_FIT = (() => {
  const app = document.getElementById('app');
  const canZoom = !!(window.CSS && CSS.supports && CSS.supports('zoom', '1'));
  const MIN = 0.3, PAD_X = 32, PAD_Y = 18;
  const COL_MIN = 460;   // largeur minimale d'une colonne : en dessous, noms et échelles débordent des cartes
  let last = '';
  const wanted = () => document.body.classList.contains('tv') && innerWidth >= 900 && innerWidth > innerHeight;

  function clear() {
    app.style.cssText = '';
    app.classList.remove('fit', 'fit-2', 'fit-3', 'slim', 'duo');
    document.body.classList.remove('tvfit', 'salle-cote');
  }
  // hauteur prise par le contenu, à l'échelle s et en n colonnes
  function height(n, s, maxW, W) {
    app.classList.toggle('fit-2', n === 2);
    app.classList.toggle('fit-3', n === 3);
    const w = Math.floor(Math.min(maxW, W / s));
    if (n > 1 && w / n < COL_MIN) return Infinity;
    app.style.maxWidth = app.style.width = `${w}px`;
    app.classList.toggle('duo', w / n >= 760);   // cartes assez larges pour une liste sur deux colonnes
    // contenu passé dans une colonne de trop, hors de l'écran (+40 : ombres et étiquettes penchées)
    return n > 1 && app.scrollWidth > app.clientWidth + 40 ? Infinity : app.scrollHeight;
  }
  function fit(force) {
    // table 3D en plein écran (Les Infiltrés) : pas de cartes à ranger
    if (document.body.classList.contains('if-plein')) { if (last !== 'plein') { clear(); last = 'plein'; window.SALLE?.replacer(); } return; }
    if (!wanted()) { if (last) { clear(); last = ''; } return; }
    // rien n'a bougé depuis la dernière fois : on ne recalcule pas (jeux en temps réel)
    const sig = () => [innerWidth, innerHeight, app.scrollHeight, app.scrollWidth, app.childElementCount].join('|');
    if (!force && last && last === sig()) return;
    clear();
    document.body.classList.add('tvfit');
    app.classList.add('fit');
    const W0 = innerWidth - PAD_X * 2; let W = W0; const H = innerHeight - PAD_Y * 2;
    // salon et album de dessins : déjà rangés en grille, sur toute la largeur
    const lobby = !!app.querySelector('.tv-lobby, .dc-album'), canvas = !!app.querySelector('canvas');
    // grande télé (2K, 4K) : on agrandit, pour rester lisible depuis le canapé
    const cap = Math.max(1, Math.min(W / 1856, H / 1044)) * (canvas ? 1 : 1.25);
    // longues listes (indices, classement à 12…) : deux colonnes dans la carte
    app.querySelectorAll('.card, .card > [data-live]').forEach((c) => c.classList.toggle('many', [...c.children].filter((x) => x.matches('.score, .pr-row')).length >= 7));
    const search = () => {
      let best = { s: 0, n: 1, maxW: 1280 };
      for (const n of lobby || canvas ? [1] : [1, 2, 3]) {
        const maxW = lobby ? Infinity : n === 1 ? 1280 : Infinity;
        let lo = MIN, hi = cap;
        if (n > 1 && best.s >= cap * 0.7) break;   // une colonne de moins suffit, à une taille confortable
        // inutile de chercher plus loin si cette mise en page ne peut pas faire nettement mieux
        if (best.s && (best.s * 1.12 >= cap || height(n, best.s * 1.12, maxW, W) * best.s * 1.12 > H)) continue;
        if (height(n, hi, maxW, W) * hi <= H) lo = hi;
        else for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (height(n, m, maxW, W) * m <= H) lo = m; else hi = m; }
        // à taille presque égale, on préfère moins de colonnes : plus simple à lire
        if (lo > best.s * 1.12) best = { s: lo, n, maxW };
      }
      return best;
    };
    // 🎭 décor 3D : les cartes se rangent à gauche et la scène vit à droite, tant que le texte garde presque sa taille
    const salle = document.body.classList.contains('salle') && !lobby && !canvas; document.body.classList.toggle('salle-cote', salle);
    let best = null;
    if (salle) { W = Math.floor(W0 * 0.6); best = search(); if (best.s < cap * 0.72) { document.body.classList.remove('salle-cote'); W = W0; best = null; } }
    best = best || search();
    if (best.s < cap * 0.75 && app.querySelector('.gains-card')) { app.classList.add('slim'); best = search(); }
    height(best.n, best.s, best.maxW, W);
    if (canZoom) app.style.zoom = best.s;
    else { app.style.transform = `scale(${best.s})`; app.style.transformOrigin = 'top left'; app.style.marginLeft = `${Math.max(0, (W - app.offsetWidth * best.s) / 2)}px`; }
    scrollTo(0, 0);
    app.dataset.fit = `${best.n} col · ${best.s.toFixed(2)}`;
    last = sig();
    window.SALLE?.replacer();
  }
  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(() => fit(true), 120); };
  addEventListener('resize', later);
  document.fonts?.ready.then(later);
  // les images (QR code) changent la hauteur en arrivant
  app.addEventListener('load', later, true);
  return fit;
})();
