// 🔮 Le Duel des sorciers : toutes les règles du combat et du tournoi, sans image ni réseau.
// Le MÊME fichier tourne sur le serveur (il a toujours raison), sur les téléphones (leçon de magie) et dans la version « un seul fichier HTML ».
//
//   geste → PRÉPARATION (visible : couleur et posture) → LANCEMENT → trajectoire → choc, contre ou impact
//   • garder le pouce sur « Charger » retient le sort : il gagne en puissance, mais on peut se faire interrompre
//   • un autre geste pendant la préparation change de sort : c'est la FEINTE
//   • répéter le même sort l'use : il coûte plus cher et frappe moins fort (LASSE : secondes avant qu'il se repose)
//   • aucun sort ne gagne toujours : voir CONTRES. Le bon contre au bon moment ouvre un AFFRONTEMENT entre les deux magies
(function (racine, usine) { const M = usine(); if (typeof module === 'object' && module.exports) module.exports = M; else racine.SORCIERS = M; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  const DT = 1 / 30, D = 8;                                  // pas de calcul (s) ; distance entre les deux sorciers (m)
  const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  // cout : énergie · prep : préparation minimale (s) · v : vitesse (m/s) · deg : dégâts sans charge
  const SORTS = {
    feu: { nom: 'Boule de feu', geste: 'vers le haut', fleche: '↑', couleur: '#ff7a1e', cout: 20, prep: 0.45, v: 7.4, deg: 14 },
    eclair: { nom: 'Éclair', geste: 'vers le bas', fleche: '↓', couleur: '#b79bff', cout: 24, prep: 0.55, delai: 0.5, deg: 11 },
    glace: { nom: 'Glace', geste: 'vers la gauche', fleche: '←', couleur: '#7fdcff', cout: 18, prep: 0.4, v: 7, deg: 10 },
    telekinesie: { nom: 'Télékinésie', geste: 'vers la droite', fleche: '→', couleur: '#ff6fd0', cout: 16, prep: 0.32, v: 15, deg: 6 },
    bouclier: { nom: 'Bouclier', geste: 'en cercle', fleche: '◯', couleur: '#ffd66b', cout: 14, prep: 0.1, deg: 0 },
    tornade: { nom: 'Tornade', geste: 'tour de poignet', fleche: '↻', couleur: '#7ff0b8', cout: 30, prep: 0.6, v: 4.4, deg: 14 },
  };
  const LISTE = Object.keys(SORTS);
  // ce qui répond bien à chaque sort, du plus fort au plus simple (affiché dans les règles et la leçon)
  const CONTRES = {
    feu: [['glace', 'l\'éteint'], ['bouclier', 'l\'arrête'], ['tornade', 'l\'avale']], glace: [['feu', 'la fait fondre'], ['bouclier', 'l\'arrête'], ['tornade', 'l\'avale']],
    eclair: [['bouclier', 'l\'absorbe s\'il est levé au dernier moment']], tornade: [['telekinesie', 'la disperse'], ['bouclier', 'l\'arrête']], telekinesie: [['bouclier', 'l\'arrête']], bouclier: [['eclair', 'le brise s\'il est levé depuis trop longtemps']],
  };
  const R = {
    VIE: 100, ENERGIE: 100, REGAIN: 13, CHARGE: 1.6, CHARGE_COUT: 10, FEINTE: 4, REPOS: 0.3, RETARD: 0.2,
    BOUCLIER: 1.5, BOUCLIER_MAX: 3.4, BOUCLIER_DRAIN: 13, PARFAIT: 0.42, SYNCHRO: 0.55,       // parfait : bouclier levé juste avant l'impact ; synchro : seul un bouclier plus jeune que ça tient contre l'éclair
    ESQUIVE: 0.46, ESQUIVE_REPOS: 1.1, ESQUIVE_COUT: 10, GEL: 2.6, CONTRE: 0.75,               // contre parfait : lancé moins de 0,75 s après le sort adverse
    LASSE: 5, LUTTE: 2.8, POUSSEE: 0.062, LUTTE_DEG: 24, MANCHE: 4.4, REPRISE: 1.9, TEMPS: 80, SUBITE: 25,
  };
  const ETATS = ['libre', 'prepare', 'lance', 'bouclier', 'esquive', 'etourdi', 'ko', 'victoire'];

  // a, b : { id, ia: niveau 0…1, 'cible' ou null } · but : manches à gagner · lecon : personne ne perd de vie
  function creerDuel({ a, b, but = 2, finale = false, lecon = false, hasard = Math.random } = {}) {
    const S = { t: 0, phase: 'compte', manche: 1, reste: R.TEMPS, subite: false, but, finale, evts: [], vainqueur: null, raison: null, lutte: null, tPhase: 0 };
    const mage = (o, i) => ({ i, id: o.id, ia: o.ia ?? null, vie: R.VIE, en: R.ENERGIE, pts: 0, sort: null, t0: 0, tenu: false, force: 0.5, bouclier: null, esq: null, esqA: -9, sens: 1, gel: 0, etourdi: 0, lanceA: -9, dernier: null, rep: 0, absent: false, plans: [], vu: {}, pense: 1.2, stats: { touches: 0, parfaits: 0, contres: 0, feintes: 0, luttes: 0, degats: 0 } });
    const W = [mage(a, 0), mage(b, 1)]; let P = [], n = 0;
    const evt = (e, o = {}) => S.evts.push({ n: ++n, e, t: S.t, ...o }), de = (id) => W.find((w) => w.id === id), autre = (w) => W[1 - w.i];
    const prep = (w) => SORTS[w.sort].prep * (w.gel > S.t ? 1.45 : 1), charge = (w) => (w.sort ? borne((S.t - w.t0 - prep(w)) / R.CHARGE) : 0);
    // le même sort lancé plusieurs fois de suite s'use
    const lasse = (w, s) => (w.dernier === s && S.t - w.lanceA < R.LASSE ? Math.min(3, w.rep + 1) : 0), cout = (w, s) => SORTS[s].cout * (1 + 0.3 * lasse(w, s));
    const actif = () => S.phase === 'combat';

    // ─── Gestes ───
    // recul : retard du réseau (s), rendu au joueur · force 0…1 : vivacité du geste, un petit supplément de puissance
    function geste(id, sort, { recul = 0, force = 0.5 } = {}) {
      const w = de(id); if (!w || !SORTS[sort] || S.phase === 'fini') return false; if (S.lutte) { pousser(id, 1.6); return true; }
      if (!actif() || w.etourdi > S.t || w.esq || S.t - w.lanceA < R.REPOS) return false; if (w.sort === sort || (sort === 'bouclier' && w.bouclier)) return false;
      const c = SORTS[sort], feinte = !!w.sort; if (w.en < cout(w, sort) + (feinte ? R.FEINTE : 0)) { evt('vide', { de: w.i, s: sort }); return false; }
      if (w.bouclier) { w.bouclier = null; evt('baisse', { de: w.i }); }
      if (feinte) { w.en -= R.FEINTE; w.stats.feintes++; w.feinteA = S.t; evt('feinte', { de: w.i, avant: w.sort, s: sort }); }
      w.force = borne(force); w.vuN = (w.vuN || 0) + 1;
      if (sort === 'bouclier') { w.sort = null; w.en -= cout(w, sort); w.rep = lasse(w, sort); w.bouclier = { t0: S.t - borne(recul, 0, R.RETARD) }; w.lanceA = S.t; w.dernier = sort; evt('bouclier', { de: w.i }); return true; }
      w.sort = sort; w.t0 = S.t - borne(recul, 0, R.RETARD); evt('prepare', { de: w.i, s: sort }); return true;
    }
    function tenir(id, v) { const w = de(id); if (w) w.tenu = !!v; }
    function esquiver(id, sens = 0) {
      const w = de(id); if (!w || !actif() || S.lutte || w.etourdi > S.t || w.esq || S.t - w.esqA < R.ESQUIVE_REPOS || w.en < R.ESQUIVE_COUT) return false;
      if (w.sort) { evt('annule', { de: w.i, s: w.sort }); w.sort = null; } w.bouclier = null; w.en -= R.ESQUIVE_COUT; w.sens = sens ? Math.sign(sens) : -w.sens; w.esq = { t0: S.t }; w.esqA = S.t; evt('esquive', { de: w.i, sens: w.sens }); return true;
    }
    // pendant un affrontement, chaque mouvement de baguette pousse le nœud de magie vers l'adversaire
    function pousser(id, k = 1) { const w = de(id), l = S.lutte; if (!w || !l) return; const m = l.jauge; m[w.i] = Math.min(3, m[w.i] + k); }

    // ─── Sorts ───
    function lancer(w) {
      const s = w.sort, c = SORTS[s], p = borne(charge(w) + (w.force - 0.5) * 0.16), use = lasse(w, s); w.en = Math.max(0, w.en - cout(w, s) - R.CHARGE_COUT * p); w.sort = null; w.rep = use; w.lanceA = S.t; w.dernier = s;
      const q = { id: ++n, s, de: w.i, x: 0, p, t: S.t, av: null, use }; if (c.delai) q.frappe = S.t + c.delai; P.push(q); evt('lance', { de: w.i, s, id: q.id, p });
    }
    const finir = (q) => { q.mort = true; };
    function croiser(q, r) {                                  // q vient de 0, r vient de 1, ils se rencontrent
      const s = [q.s, r.s], x = q.x, tard = q.t > r.t ? q : r, tot = tard === q ? r : q, ecart = tard.t - tot.t, a = s.includes('feu') && s.includes('glace');
      if (a || (q.s === r.s && ['feu', 'glace'].includes(q.s))) {
        const parfait = a && ecart <= R.CONTRE && ecart > 0.12;
        if (parfait || (q.p > 0.45 && r.p > 0.45)) { if (parfait) { W[tard.de].stats.contres++; } finir(q); finir(r); return lutter(q, r, x, parfait ? tard.de : null); }
        if (a) { finir(tot); tard.p *= 0.55; tard.faible = true; W[tard.de].stats.contres++; return evt('neutralise', { x, s: tard.s, contre: tot.s, de: tard.de }); }
        finir(q); finir(r); return evt('annulent', { x, s: q.s });
      }
      const to = q.s === 'tornade' ? q : r.s === 'tornade' ? r : null; if (!to) return; const o = to === q ? r : q;
      if (o.s === 'feu' || o.s === 'glace') { finir(o); to.av = o.s; to.p = borne(to.p + 0.35); W[to.de].stats.contres++; return evt('avale', { x, s: o.s, de: to.de }); }
      if (o.s === 'telekinesie') { finir(o); finir(to); W[o.de].stats.contres++; return evt('disperse', { x, de: o.de }); }
      if (o.s === 'tornade') { finir(o); finir(to); return evt('annulent', { x, s: 'tornade' }); }
    }
    function lutter(q, r, x, avantage) {
      for (const z of P) finir(z); for (const w of W) { w.sort = null; w.bouclier = null; w.esq = null; }
      S.lutte = { k: avantage == null ? 0 : avantage ? -0.22 : 0.22, t0: S.t, x, s: [q.s, r.s], jauge: [0, 0], parfait: avantage }; evt('lutte', { x, s: [q.s, r.s], parfait: avantage });
    }
    function blesser(w, deg, s, o = {}) {
      const v = autre(w); if (!lecon) w.vie = Math.max(0, w.vie - deg); v.stats.touches++; v.stats.degats += deg; evt('touche', { de: v.i, sur: w.i, s, deg: Math.round(deg), p: o.p || 0, ...o });
      if (S.subite || w.vie <= 0) { if (!lecon) finManche(v.i, S.subite ? 'subite' : 'ko', s); }
    }
    function toucher(q) {
      const w = W[1 - q.de], c = SORTS[q.s], b = w.bouclier; finir(q);
      const fen = q.s === 'tornade' ? 0.34 : R.ESQUIVE; if (w.esq && S.t - w.esq.t0 <= fen) return evt('evite', { sur: w.i, s: q.s, p: q.p });
      if (b) {
        const age = S.t - b.t0;
        if (q.s === 'eclair') {
          if (age <= R.SYNCHRO) { w.stats.parfaits++; w.en = Math.min(R.ENERGIE, w.en + 16); w.bouclier = null; return evt('parfait', { sur: w.i, s: q.s }); }
          w.bouclier = null; w.etourdi = S.t + 0.8; evt('brise', { sur: w.i, s: q.s }); return blesser(w, c.deg * (1 + 0.9 * q.p) * (1 - 0.17 * (q.use || 0)), q.s, { p: q.p, brise: true });
        }
        if (age <= R.PARFAIT) {
          w.stats.parfaits++; w.en = Math.min(R.ENERGIE, w.en + 12); evt('parfait', { sur: w.i, s: q.s, renvoi: q.s === 'feu' || q.s === 'glace' });
          if ((q.s === 'feu' || q.s === 'glace') && !(q.renvois > 2)) { const z = { id: ++n, s: q.s, de: w.i, x: 0, p: borne(q.p + 0.15), t: S.t, av: null, renvois: (q.renvois || 0) + 1 }; P.push(z); evt('renvoi', { de: w.i, s: q.s, id: z.id, p: z.p }); } return;
        }
        w.bouclier = null; return evt('bloque', { sur: w.i, s: q.s, p: q.p });
      }
      const deg = (c.deg + (q.av === 'feu' ? 6 : q.av ? 3 : 0)) * (1 + 0.9 * q.p) * (q.faible ? 0.7 : 1) * (1 - 0.17 * (q.use || 0));
      if (q.s === 'telekinesie') { const s = w.sort; if (s) { w.sort = null; w.etourdi = S.t + 0.9; w.en = Math.max(0, w.en - 8); evt('perturbe', { sur: w.i, s }); autre(w).stats.contres++; } return blesser(w, deg * (s ? 1.5 : 1), q.s, { p: q.p }); }
      if (q.s === 'glace' || q.av === 'glace') w.gel = S.t + R.GEL; if (q.s === 'tornade') { w.sort = null; w.etourdi = S.t + 0.6; } if (q.s === 'feu' && q.p > 0.6) { w.sort = null; w.etourdi = S.t + 0.35; }
      blesser(w, deg, q.s, { p: q.p, av: q.av });
    }

    // ─── Manches ───
    function finManche(g, raison, s = null) {
      if (S.phase !== 'combat') return; W[g].pts++; P = []; S.lutte = null; for (const w of W) { w.sort = null; w.bouclier = null; w.esq = null; w.plans = []; w.tenu = false; }
      const fini = W[g].pts >= but; S.phase = fini ? 'fini' : 'manche'; S.tPhase = S.t; evt(fini ? 'victoire' : 'manche', { de: g, raison, s }); if (fini) { S.vainqueur = W[g].id; S.raison = raison; }
    }
    function abandon(id, raison = 'forfait') { const w = de(id); if (!w || S.phase === 'fini') return; const v = autre(w); S.phase = 'fini'; S.vainqueur = v.id; S.raison = raison; P = []; S.lutte = null; evt('victoire', { de: v.i, raison }); }
    function reprise() { S.manche++; S.reste = R.TEMPS; S.subite = false; for (const w of W) { w.vie = R.VIE; w.en = R.ENERGIE; w.gel = w.etourdi = 0; w.esqA = w.lanceA = -9; w.pense = S.t + 2.4 + hasard(); w.vu = {}; } S.phase = 'compte'; S.tPhase = S.t; evt('reprise', { manche: S.manche }); }

    function avancer(dt = DT) {
      S.t += dt; const e = S.t - S.tPhase;
      if (S.phase === 'manche') { if (e > R.MANCHE) reprise(); return; } if (S.phase === 'compte') { if (e > R.REPRISE) { S.phase = 'combat'; S.tPhase = S.t; evt('go', { manche: S.manche }); } return; } if (S.phase === 'fini') return;
      if (S.lutte) return avancerLutte(dt);
      if (!lecon) { S.reste -= dt; if (S.reste <= 0) { const d = W[0].vie - W[1].vie; if (Math.abs(d) >= 1) return finManche(d > 0 ? 0 : 1, 'temps'); if (!S.subite) { S.subite = true; S.reste = R.SUBITE; evt('subite'); } else return finManche(W[0].stats.degats >= W[1].stats.degats ? 0 : 1, 'temps'); } }
      for (const w of W) if (w.ia != null && !w.absent) penser(w);      // les deux voient la même image : aucun côté n'est avantagé
      for (const w of W) {
        if (w.esq && S.t - w.esq.t0 > R.ESQUIVE + 0.12) w.esq = null;
        if (w.bouclier) { const age = S.t - w.bouclier.t0; if (w.tenu) w.en -= R.BOUCLIER_DRAIN * dt; if (age > (w.tenu ? R.BOUCLIER_MAX : R.BOUCLIER) || w.en <= 0) { w.bouclier = null; w.lanceA = S.t; evt('baisse', { de: w.i }); } }
        else if (!w.sort) w.en = Math.min(R.ENERGIE, w.en + R.REGAIN * dt * (w.gel > S.t ? 0.5 : 1) * (S.subite ? 2 : 1));
        if (w.sort && S.t - w.t0 >= prep(w) && (!w.tenu || charge(w) >= 1)) lancer(w);
      }
      for (const q of P) { if (q.frappe) { q.x = D * borne(1 - (q.frappe - S.t) / SORTS.eclair.delai); } else q.x += SORTS[q.s].v * (1 + 0.15 * q.p) * dt; }
      // les projectiles qui se croisent : distance parcourue par l'un + par l'autre = l'écart entre les sorciers
      for (const q of P) if (q.de === 0) for (const r of P) if (r.de === 1 && !q.mort && !r.mort && !q.frappe && !r.frappe && q.x + r.x >= D && !(q.croise || []).includes(r.id)) { (q.croise = q.croise || []).push(r.id); croiser(q, r); }
      for (const q of P) if (!q.mort && q.x >= D - 0.35 && (!q.frappe || S.t >= q.frappe)) toucher(q);
      P = P.filter((q) => !q.mort);
    }
    function avancerLutte(dt) {
      const l = S.lutte, e = S.t - l.t0; for (const w of W) if (w.ia != null) { w.lu = (w.lu || 0) - dt; if (w.lu <= 0) { const f = typeof w.ia === 'number' ? w.ia : 0; w.lu = 1 / (3.2 + 3.4 * f) * (0.7 + 0.6 * hasard()); pousser(w.id); } }
      if (e < 0.5) { l.jauge[0] = Math.min(l.jauge[0], 0.6); l.jauge[1] = Math.min(l.jauge[1], 0.6); } else for (const i of [0, 1]) { const k = Math.min(l.jauge[i], 9.5 * dt); l.jauge[i] -= k; l.k += (i ? -1 : 1) * k * R.POUSSEE * 2; } l.k = borne(l.k, -1, 1);
      if (Math.abs(l.k) >= 1 || e > R.LUTTE) {
        const g = l.k === 0 ? (hasard() < 0.5 ? 0 : 1) : l.k > 0 ? 0 : 1, w = W[1 - g]; S.lutte = null; W[g].stats.luttes++; w.etourdi = S.t + 1.1; for (const m of W) { m.lanceA = S.t; m.pense = Math.max(m.pense, S.t + 0.9); } evt('explosion', { de: g, sur: w.i, s: l.s[g], x: l.x }); blesser(w, R.LUTTE_DEG, l.s[g], { p: 1, lutte: true });
      }
    }

    // ─── Adversaires de l'ordinateur : ils voient ce qu'un joueur voit (la couleur du sort préparé, les projectiles), avec un temps de réaction ───
    const plus = (w, d, f) => w.plans.push({ t: S.t + d, f });
    function penser(w) {
      for (const p of w.plans.splice(0)) if (p.t <= S.t) p.f(); else w.plans.push(p);
      if (w.ia === 'cible') return; const f = w.ia, v = autre(w), r = (x) => hasard() < x, reac = 0.42 - f * 0.17 + hasard() * 0.16;
      // 1. répondre à ce qui arrive
      for (const q of P) if (q.de === v.i && !w.vu[q.id]) {
        w.vu[q.id] = 1; const u = (q.use || 0) * 0.16; if (!r(0.34 + f * 0.5 + u)) continue; const reste = q.frappe ? q.frappe - S.t : (D - q.x) / SORTS[q.s].v, juste = r(0.25 + f * 0.6 + u), tard = juste ? 0.14 + hasard() * 0.2 : 0.5 + hasard() * 0.5;
        const contre = q.s === 'feu' ? 'glace' : q.s === 'glace' ? 'feu' : q.s === 'tornade' ? 'telekinesie' : null;
        if (contre && r(0.3 + f * 0.35 + u)) { plus(w, reac * 0.7, () => geste(w.id, contre)); continue; }
        if (r(0.3)) plus(w, Math.max(0.05, reste - 0.12 - hasard() * (0.45 - f * 0.25)), () => esquiver(w.id, r(0.5) ? 1 : -1)); else plus(w, Math.max(reac * (q.frappe ? 0.55 : 1), reste - tard), () => geste(w.id, 'bouclier'));
      }
      // 2. interrompre une longue préparation, briser un bouclier qui dure
      const cv = `${v.vuN || 0}`; if (v.sort && charge(v) > 0.15 && w.vu.c !== cv) { w.vu.c = cv; if (r(0.2 + f * 0.55)) plus(w, reac * 0.6, () => { if (v.sort) geste(w.id, 'telekinesie'); }); }
      if (v.bouclier && S.t - v.bouclier.t0 > 0.35 && w.vu.b !== v.bouclier.t0) { w.vu.b = v.bouclier.t0; if (r(0.15 + f * 0.45)) plus(w, 0.1, () => geste(w.id, 'eclair')); }
      // 3. attaquer
      if (S.t < w.pense || w.sort || w.bouclier || w.esq || w.etourdi > S.t) return; w.pense = S.t + 1.0 + (1 - f) * 1.1 + hasard() * (1.9 - f * 0.8);
      if (w.en < 34 && r(0.7)) return; const L = ['feu', 'feu', 'glace', 'glace', 'eclair', 'eclair', 'tornade', 'telekinesie'], s = L[Math.floor(hasard() * L.length)]; if (!geste(w.id, s, { force: 0.3 + f * 0.5 })) return;
      if (r(0.12 + f * 0.28) && s !== 'telekinesie') { w.tenu = true; plus(w, 0.5 + hasard() * (0.7 + f * 0.7), () => { w.tenu = false; }); }
      if (r(0.05 + f * 0.24)) plus(w, 0.2 + hasard() * 0.18, () => { if (w.sort) geste(w.id, ['feu', 'glace', 'eclair', 'telekinesie'].filter((x) => x !== w.sort)[Math.floor(hasard() * 3)]); });
    }

    // image compacte, envoyée 20 fois par seconde. W : [vie, énergie, état, sort, préparation, charge, âge du bouclier, esquive, gelé, étourdi, sens] ; P : [id, sort, de, x, puissance, avalé]
    const c2 = (v) => Math.round(v * 100) / 100, etat = (w) => (S.phase === 'fini' ? (S.vainqueur === w.id ? 7 : 6) : S.phase === 'manche' && w.vie <= 0 ? 6 : w.etourdi > S.t ? 5 : w.esq ? 4 : w.bouclier ? 3 : w.sort ? 1 : S.t - w.lanceA < 0.4 ? 2 : 0);
    const image = () => ({ t: c2(S.t), h: S.phase, r: c2(Math.max(0, S.reste)), W: W.map((w) => [c2(w.vie), c2(w.en), etat(w), w.sort ? LISTE.indexOf(w.sort) : -1, w.sort ? c2(borne((S.t - w.t0) / prep(w))) : 0, c2(charge(w)), w.bouclier ? c2(S.t - w.bouclier.t0) : -1, w.esq ? c2(S.t - w.esq.t0) : -1, w.gel > S.t ? 1 : 0, w.etourdi > S.t ? 1 : 0, w.sens]), P: P.map((q) => [q.id, LISTE.indexOf(q.s), q.de, c2(q.x), c2(q.p), q.av ? LISTE.indexOf(q.av) : -1]), L: S.lutte ? [c2(S.lutte.k), c2(S.t - S.lutte.t0), c2(S.lutte.x), LISTE.indexOf(S.lutte.s[0]), LISTE.indexOf(S.lutte.s[1])] : null });
    return { S, W, geste, tenir, esquiver, pousser, abandon, avancer, image, get P() { return P; }, finManche, lancerPour: (i, s, p = 0) => { const w = W[i]; w.sort = s; w.en = 100; w.force = 0.5; lancer(w); P[P.length - 1].p = p; } };
  }

  // ─── La leçon de magie : les six gestes, puis les contres face à un maître patient, puis la feinte et la charge ───
  const conseil = { feu: 'Lève la baguette d\'un coup sec', eclair: 'Abats la baguette d\'un coup sec', glace: 'Balaie vers la gauche', telekinesie: 'Balaie vers la droite', bouclier: 'Dessine un cercle avec la pointe', tornade: 'Fais tourner ton poignet, comme une clé' };
  function creerLecon(id = 'moi', hasard = Math.random) {
    const D2 = creerDuel({ a: { id }, b: { id: 'maitre', ia: 'cible' }, lecon: true, hasard }), E = [...LISTE.map((s) => ({ type: 'geste', s, titre: SORTS[s].nom, aide: conseil[s] })),
      { type: 'contre', s: 'feu', bon: ['glace', 'bouclier', 'tornade'], titre: 'Une boule de feu arrive', aide: 'Éteins-la avec la glace (vers la gauche)' }, { type: 'contre', s: 'glace', bon: ['feu', 'bouclier', 'tornade'], titre: 'De la glace arrive', aide: 'Fais-la fondre avec le feu (vers le haut)' },
      { type: 'contre', s: 'eclair', bon: ['bouclier'], titre: 'Un éclair se prépare', aide: 'Lève le bouclier (cercle) au tout dernier moment' }, { type: 'contre', s: 'tornade', bon: ['telekinesie', 'bouclier'], titre: 'Une tornade avance', aide: 'Disperse-la par télékinésie (vers la droite)' },
      { type: 'charge', titre: 'Charge un sort', aide: 'Garde CHARGER appuyé, fais ton geste, puis relâche' }, { type: 'feinte', titre: 'Fais une feinte', aide: 'Commence un sort, puis change de geste avant qu\'il ne parte' }, { type: 'libre', titre: 'Entraînement libre', aide: 'Le maître varie ses attaques : trouve les bons contres' }];
    const L = { duel: D2, i: 0, msg: '', bien: 0, suite: 0, nb: E.length, get etape() { return E[L.i]; } }; let attente = 1.2, essais = 0, enCours = false;
    const reussi = (m) => { L.msg = m; L.bien++; L.suite = 1.4; enCours = false; }, rate = (m) => { L.msg = m; enCours = false; attente = 1.8; };
    L.passer = () => { L.i = Math.min(E.length - 1, L.i + 1); L.suite = 0; L.msg = ''; enCours = false; attente = 1; essais = 0; };
    L.avancer = (dt = DT) => {
      D2.avancer(dt); for (const w of D2.W) { w.en = R.ENERGIE; } const e = L.etape; if (L.suite > 0 && e.type !== 'libre') { L.suite -= dt; if (L.suite <= 0) L.passer(); return D2.S.evts.splice(0); }
      const l = D2.S.evts.splice(0);
      for (const x of l) {
        if (e.type === 'geste' && x.de === 0 && (x.e === 'prepare' || x.e === 'bouclier' || x.e === 'feinte')) { const s = x.e === 'bouclier' ? 'bouclier' : x.s; if (s === e.s) reussi('Parfait !'); else L.msg = `C'était ${SORTS[s].nom.toLowerCase()} (${SORTS[s].geste})`; }
        if (e.type === 'charge' && x.e === 'lance' && x.de === 0) { if (x.p > 0.4) reussi('Sort chargé : bien plus puissant !'); else L.msg = 'Garde CHARGER appuyé un peu plus longtemps'; } if (e.type === 'feinte' && x.e === 'feinte' && x.de === 0) reussi(`Feinte : ${SORTS[x.avant].nom} devient ${SORTS[x.s].nom}`);
        if (e.type === 'contre' || e.type === 'libre') {
          const ok = x.e === 'neutralise' && x.de === 0 ? 'Contre réussi !' : x.e === 'lutte' ? 'Contre parfait : agite ta baguette !' : x.e === 'parfait' && x.sur === 0 ? 'Bouclier parfait !' : x.e === 'bloque' && x.sur === 0 ? 'Bloqué ! Plus tard, il aurait renvoyé le sort' : x.e === 'avale' && x.de === 0 ? 'Ta tornade l\'a avalé !' : x.e === 'disperse' ? 'Dispersée !' : x.e === 'evite' && x.sur === 0 ? 'Esquivé !' : '';
          if (ok && !(e.type === 'contre' && x.e === 'evite')) { if (e.type === 'libre') { L.msg = ok; L.bien++; enCours = false; attente = 1.6; } else if (x.e === 'lutte') L.msg = ok; else reussi(ok); } else if (x.e === 'explosion' && e.type === 'contre') reussi('Bravo, c\'était un contre parfait !'); else if ((x.e === 'touche' && x.sur === 0) || (x.e === 'evite' && e.type === 'contre')) { rate(x.brise ? 'Bouclier brisé : trop tôt ! Attends le dernier moment' : e.type === 'contre' ? `Essaie encore : ${e.aide.toLowerCase()}` : 'Touché ! Cherche le bon contre'); }
        }
      }
      if ((e.type === 'contre' || e.type === 'libre') && !enCours && D2.S.phase === 'combat' && !D2.S.lutte) { attente -= dt; if (attente <= 0) { enCours = true; essais++; if (e.type === 'libre') L.msg = ''; attente = 3; D2.W[1].en = 100; D2.geste('maitre', e.type === 'libre' ? ['feu', 'glace', 'eclair', 'tornade'][Math.floor(hasard() * 4)] : e.s); D2.W[1].tenu = true; D2.W[1].plans.push({ t: D2.S.t + Math.max(0.5, 1.3 - essais * 0.1), f: () => { D2.W[1].tenu = false; } }); } }
      if (enCours && !D2.P.length && !D2.W[1].sort && !D2.S.lutte) { attente -= dt; if (attente <= 0) { enCours = false; attente = 1; } } return l;
    };
    return L;
  }

  // ─── Tournoi à élimination directe : 4, 8 ou 16 places ───
  const TOURS = { 1: 'Finale', 2: 'Demi-finale', 4: 'Quart de finale', 8: 'Huitième de finale' }, puissance = (n) => { let k = 2; while (k < n) k *= 2; return k; };
  // entrants : identifiants, les vrais joueurs d'abord ; ils sont placés le plus loin possible les uns des autres
  function creerArbre(entrants, N) {
    const nM = N / 2, bits = Math.log2(nM), ordre = Array.from({ length: nM }, (_, i) => { let v = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) v |= 1 << (bits - 1 - b); return v; }), vide = () => ({ a: null, b: null, w: null, pts: null });
    const p = Array.from({ length: nM }, vide); entrants.forEach((id, i) => { const k = p[ordre[i % nM]]; if (i < nM) k.a = id; else k.b = id; }); const l = [p]; for (let n = nM / 2; n >= 1; n /= 2) l.push(Array.from({ length: n }, vide)); return l;
  }
  function noter(arbre, r, m, id, pts = null) { const k = arbre[r][m], s = arbre[r + 1]?.[m >> 1]; k.w = id; k.pts = pts; if (s) s[m % 2 ? 'b' : 'a'] = id; return s ? null : id; }
  // prochain duel à jouer { r, m } ; règle au passage les exemptions, les absents et les duels entre deux adversaires de l'ordinateur. null : tournoi terminé
  function prochain(arbre, r, m, { ia, la = () => true, hasard = Math.random }) {
    for (;;) {
      m++; if (m >= arbre[r].length) { r++; m = 0; } if (r >= arbre.length) return null; const k = arbre[r][m]; if (k.w || (!k.a && !k.b)) continue;
      if (!k.a || !k.b) { noter(arbre, r, m, k.a || k.b); continue; }
      if (ia(k.a) && ia(k.b)) { const w = hasard() < 0.5 ? k.a : k.b, x = hasard() < 0.5 ? 0 : 1, b = r === arbre.length - 1 ? 3 : 2; noter(arbre, r, m, w, { [k.a]: w === k.a ? b : x, [k.b]: w === k.b ? b : x }); continue; }
      const A = la(k.a), B = la(k.b); if (!A || !B) { noter(arbre, r, m, A ? k.a : B ? k.b : hasard() < 0.5 ? k.a : k.b); k.forfait = true; continue; }
      return { r, m };
    }
  }
  const NIVEAUX = { apprenti: 0, mage: 0.25, archimage: 0.55 }, force = (niveau, r, tours) => borne((NIVEAUX[niveau] ?? 0.25) + r * 0.13 + (r === tours - 1 ? 0.08 : 0));
  // sorciers de l'ordinateur : nom et maison
  const MAGES = [['Morgane', 'des Brumes'], ['Balthazar', 'le Pourpre'], ['Ysolde', 'aux Corbeaux'], ['Aldric', 'Cendrelune'], ['Séléné', 'la Pâle'], ['Corvus', 'Noirépine'], ['Mélusine', 'des Eaux'], ['Thaddeus', 'Valdor'], ['Ombeline', 'la Rouge'], ['Isidore', 'le Sage'], ['Hécate', 'Nocturne'], ['Barnabé', 'des Runes'], ['Circé', 'l\'Ancienne'], ['Eudes', 'Tonnefer'], ['Viviane', 'du Lac'], ['Gaspard', 'Follebraise']];
  const TEINTES = ['#5a2a86', '#8c2230', '#1f4f8c', '#2d6b4a', '#8a6420', '#2a6f7a', '#7a3b63', '#4b5168'];
  return { DT, D, R, SORTS, LISTE, CONTRES, ETATS, TOURS, NIVEAUX, MAGES, TEINTES, conseil, creerDuel, creerLecon, creerArbre, noter, prochain, force, puissance, borne };
});
