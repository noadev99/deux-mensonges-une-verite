// Déroulé commun des épreuves où chaque équipe passe à son tour devant tout le monde : mime, chanson fredonnée, imitation.
// L'équipe la moins bien classée commence. Le téléphone de l'équipe qui joue affiche le secret ; les autres regardent.
module.exports = function passages(o) {
  const suivante = (api, e) => {
    if (++e.k >= e.ordre.length) return api.finir(); const x = api.equipe(e.ordre[e.k]); e.liste = []; e.m = 0; e.trouves = 0; e.sujet = null; e.notes = {};
    if (!api.la(x)) { if (!e.revus.includes(x.id)) { e.revus.push(x.id); e.ordre.push(x.id); } return suivante(api, e); }       // téléphone coupé : l'équipe repassera à la fin
    api.vibrer(x.id, [120, 60, 120]); if (o.categories) { e.cats = o.categories(api); api.etape('categorie', x.robot ? 3500 : 12000, () => choisir(api, e, e.cats[Math.floor(Math.random() * e.cats.length)].id)); if (x.robot) return; } else preparer(api, e);
  };
  const choisir = (api, e, id) => { const c = e.cats.find((y) => y.id === id); if (e.etape !== 'categorie' || !c) return; e.cat = c; preparer(api, e); };
  const preparer = (api, e) => { const x = api.equipe(e.ordre[e.k]); e.liste = o.tirer(api, e.cat?.id); api.etape('pret', x.robot ? 3500 : 30000, () => jouer(api, e)); };
  const jouer = (api, e) => {
    const x = api.equipe(e.ordre[e.k]); api.etape('jeu', x.robot ? 9000 : o.temps, () => (o.note ? noter(api, e) : bilan(api, e)));
    if (x.robot && !o.note) for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) api.plusTard(1200 + i * 1400 + Math.random() * 900, () => mot(api, e, { k: e.m, ok: true }));
  };
  const mot = (api, e, v) => { if (e.etape !== 'jeu' || o.note || !v || v.k !== e.m || e.m >= e.liste.length) return; e.liste[e.m].ok = !!v.ok; if (v.ok) { e.trouves++; api.marquer(e.ordre[e.k], 1); } e.m++; if (e.m >= e.liste.length) api.bientot(600); };
  const noter = (api, e) => { const x = e.ordre[e.k]; api.etape('note', 15000, () => bilan(api, e)); for (const y of api.presentes()) if (y.robot && y.id !== x) api.plusTard(api.entre(1500, 7000), () => donner(api, e, y.id, Math.round(api.entre(5, 10)))); };
  const donner = (api, e, id, v) => { v = Math.round(Number(v)); if (e.etape !== 'note' || id === e.ordre[e.k] || id in e.notes || !(v >= 1 && v <= 10)) return; e.notes[id] = v; if (api.presentes().every((y) => y.id === e.ordre[e.k] || y.id in e.notes)) api.bientot(900); };
  const bilan = (api, e) => {
    const id = e.ordre[e.k]; if (o.note) { const l = Object.values(e.notes), m = l.length ? Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10 : 5; api.marquer(id, m); e.passes.push({ id, v: m, sujet: e.liste[0]?.t }); } else e.passes.push({ id, v: e.trouves });
    api.etape('bilan', o.note ? 7500 : 6000, () => suivante(api, e));
  };
  return {
    creer(api, e) { const l = [...api.equipes()].sort(() => Math.random() - 0.5).sort((a, b) => a.points - b.points); Object.assign(e, { ordre: l.map((x) => x.id), k: -1, revus: [], passes: [], notes: {}, liste: [] }); },
    demarrer: suivante,
    action(api, e, id, type, v) {
      if (type === 'note') return donner(api, e, id, v); if (id !== e.ordre[e.k]) return;
      if (type === 'categorie') choisir(api, e, v); else if (type === 'pret' && e.etape === 'pret') jouer(api, e); else if (type === 'mot') mot(api, e, v); else if (type === 'fini' && o.note && e.etape === 'jeu' && api.ecoule() > 3000) noter(api, e);
    },
    animer(api, e, type, v) { if (type === 'mot') mot(api, e, v); if (type === 'juste') mot(api, e, { k: e.m, ok: true }); if (type === 'faux') mot(api, e, { k: e.m, ok: false }); },
    absence(api, e) { const x = api.equipe(e.ordre[e.k]); if (x && !api.la(x) && ['categorie', 'pret'].includes(e.etape) && !e.revus.includes(x.id)) { e.revus.push(x.id); e.ordre.push(x.id); suivante(api, e); } },
    vue(api, e, qui) {
      const eq = e.ordre[e.k], moi = qui === eq, secret = e.liste[e.m], fait = e.liste.slice(0, e.m), s = { type: 'passage', genre: o.genre, equipe: eq, k: new Set(e.ordre.slice(0, e.k + 1)).size - 1, n: new Set(e.ordre).size, trouves: e.trouves, passes: e.passes, cat: e.cat, fait: fait.slice(-8).map((x) => ({ t: x.t, d: x.d, ok: x.ok })), m: e.m };
      if (e.etape === 'categorie') s.cats = e.cats; if (['jeu', 'pret'].includes(e.etape) && (moi || qui === 'animateur')) s.secret = e.etape === 'pret' && !o.note ? null : secret && { t: secret.t, d: secret.d };
      if (o.note) { if (!['categorie', 'pret'].includes(e.etape)) s.sujet = e.liste[0] && { t: e.liste[0].t, d: e.liste[0].d }; s.notes = e.etape === 'bilan' ? e.notes : Object.keys(e.notes); if (qui in e.notes) s.maNote = e.notes[qui]; }
      return s;
    },
  };
};
