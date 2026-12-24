// ─────────────────────────────────────────────────────────────────────────────
// 📚 Grande réserve de contenu : mots, questions, phrases, chansons…
// Tout est dans les fichiers .txt de ce dossier, faciles à compléter à la main :
//   « # NOM »   → une entrée par ligne (les « | » séparent les champs)
//   « #, NOM »  → des entrées séparées par des virgules
// Pour ajouter du contenu : écrire une ligne, c'est tout. Les doublons avec les
// listes déjà présentes dans les jeux sont retirés automatiquement (voir « ajoute »).
// ─────────────────────────────────────────────────────────────────────────────
const fs = require('fs');
const path = require('path');

const R = {};
for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('.txt')).sort()) {
  let cur = null, commas = false;
  for (const raw of fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^#(,?)\s*([A-Z_]+)$/.exec(line);
    if (m) { commas = !!m[1]; cur = R[m[2]] = R[m[2]] || []; continue; }
    if (commas) cur.push(...line.split(',').map((x) => x.trim()).filter(Boolean));
    else cur.push(line.includes('|') ? line.split('|').map((x) => x.trim()) : line);
  }
}
R.PAIRES = R.PAIRES.map((x) => x.split('/').map((w) => w.trim()));
R.PAIRES_ANIME = R.PAIRES_ANIME.map((x) => x.split('/').map((w) => w.trim()));
for (const k of ['ESTIM', 'ESTIM_HARD']) R[k] = R[k].map(([q, v, u]) => [q, Number(v), u || '']);
// « Titre : 🍎 Pomme, 🍌 Banane » → [titre, [[image, nom] × 10]]
R.FAMILLES = R.FAMILLES.map((l) => {
  const i = l.indexOf(' : ');
  return [l.slice(0, i), l.slice(i + 3).split(',').map((x) => { const t = x.trim(), j = t.indexOf(' '); return [t.slice(0, j), t.slice(j + 1)]; })];
});

// clé de comparaison : accents, majuscules et ponctuation ne comptent pas
const cle = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/gi, 'oe').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const parDefaut = (x) => cle(Array.isArray(x) ? x[0] : x);
// base + contenu en plus, sans doublon
function ajoute(base, nom, id = parDefaut) {
  if (!R[nom]) throw new Error(`Contenu inconnu : ${nom}`);
  const vus = new Set(), out = [];
  for (const x of [...base, ...R[nom]]) { const k = id(x); if (vus.has(k)) continue; vus.add(k); out.push(x); }
  return out;
}
module.exports = { ajoute, cle, R };
