// Fabrique « public/attaque-du-train.html » : le jeu complet dans un seul fichier, sans rien à télécharger à côté.  node outils/train/assembler.mjs
import { build } from 'esbuild'; import fs from 'node:fs'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const R = new URL('../../', import.meta.url), lire = (f) => fs.readFileSync(new URL(f, R), 'utf8'), chemin = (f) => fileURLToPath(new URL(f, R));
// empreinte des sources : le test vérifie que le fichier unique est à jour
export const empreinte = () => { const h = crypto.createHash('sha1'); for (const f of ['outils/train/seul.js', 'outils/train/page.html', ...fs.readdirSync(new URL('public/braquage/', R)).filter((f) => f.endsWith('.js')).sort().map((f) => 'public/braquage/' + f), 'public/duel/moteur/scene.js', 'public/duel/moteur/matieres.js']) h.update(lire(f)); return h.digest('hex').slice(0, 12); };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sur = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), vide = { name: 'regles', setup(b) { b.onLoad({ filter: /braquage\/regles\.js$/ }, () => ({ contents: '' })); } };
  const r = await build({ entryPoints: [chemin('outils/train/seul.js')], bundle: true, write: false, format: 'esm', target: 'es2021', minify: true, legalComments: 'inline', plugins: [vide] }), { STYLE } = await import(new URL('public/braquage/interface.js', R));
  const regles = (await build({ stdin: { contents: lire('public/braquage/regles.js').replace("typeof module === 'object' && module.exports", 'false'), loader: 'js' }, write: false, minify: true })).outputFiles[0].text;
  const page = lire('outils/train/page.html').replace('/*STYLE*/', () => STYLE).replace('/*REGLES*/', () => sur(regles)).replace('/*JEU*/', () => sur(r.outputFiles[0].text)).replace('<html lang="fr">', `<html lang="fr" data-version="${empreinte()}">`); fs.writeFileSync(new URL('public/attaque-du-train.html', R), page); console.log(`public/attaque-du-train.html : ${(page.length / 1e6).toFixed(2)} Mo`);
}
