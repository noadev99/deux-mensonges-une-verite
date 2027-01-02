// ─────────────────────────────────────────────────────────────────────────────
// Livraison rapide des pages : le serveur est loin des joueurs (≈ 200 ms par aller-retour), donc
//  · tous les scripts du site partent en UN seul fichier (/app.js) ;
//  · chaque fichier porte l'empreinte du site dans son adresse : le navigateur le garde un an sans rien redemander,
//    et une mise à jour change l'adresse (un simple redémarrage du serveur, lui, ne fait rien retélécharger) ;
//  · la page connaît d'avance la liste des modules 3D de chaque jeu : ils partent tous ensemble, pas l'un après l'autre.
// ─────────────────────────────────────────────────────────────────────────────
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PUBLIC = path.join(__dirname, 'public');
const DOSSIERS_3D = ['golf', 'kart', 'moteur', 'salle', 'rondins', 'prix', 'plage', 'funambule', 'demineur', 'duel', 'samourai', 'sorciers', 'petanque', 'tennis', 'manoir', 'casse', 'braquage', 'infiltres', 'plateau', 'battle'];

function fichiers(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((f) => (f.name.startsWith('.') || f.name === 'node_modules' ? [] : f.isDirectory() ? fichiers(path.join(dir, f.name)) : [path.join(dir, f.name)]));
}

// l'empreinte change dès qu'un fichier du site ou des règles change
function empreinte() {
  const h = crypto.createHash('sha1');
  for (const f of [...fichiers(PUBLIC), ...fichiers(path.join(__dirname, 'games')), path.join(__dirname, 'server.js'), __filename]) h.update(path.relative(__dirname, f)).update(fs.readFileSync(f));
  return h.digest('hex').slice(0, 10);
}

// tous les fichiers dont un module a besoin, lui compris : { '/duel/ecran.js': ['/duel/ecran.js', …] }
function dependances(url, vus = new Set()) {
  if (vus.has(url)) return vus;
  const fichier = path.join(PUBLIC, url);
  if (!fs.existsSync(fichier)) return vus;
  vus.add(url);
  if (url.includes('/vendor/')) return vus;
  const code = fs.readFileSync(fichier, 'utf8');
  for (const m of code.matchAll(/^\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)) {
    if (/^[./]/.test(m[1])) dependances(path.posix.resolve(path.posix.dirname(url), m[1]), vus);
  }
  return vus;
}

function preparer({ catalog }) {
  const BUILD = empreinte();
  const source = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
  const scripts = [...source.matchAll(/<script src="\/((?:js|games)\/[^"]+)"><\/script>\s*/g)];
  // les fichiers restent séparés dans le projet ; ils sont seulement mis bout à bout pour le voyage
  const connexion = fs.readFileSync(path.join(path.dirname(require.resolve('socket.io/package.json')), 'client-dist', 'socket.io.min.js'), 'utf8').replace(/^\/\/# sourceMappingURL.*$/m, '');
  const app = connexion + '\n;' + scripts.map((m) => `// ${m[1]}\n${fs.readFileSync(path.join(PUBLIC, m[1]), 'utf8')}\n;`).join('\n');
  const entrees = new Set(['/salle/ecran.js', ...[...app.matchAll(/import\('(\/[^']+)'\)/g)].map((m) => m[1])]);
  const modules = Object.fromEntries([...entrees].map((e) => [e, [...dependances(e)]]));
  const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  const carte = { imports: Object.fromEntries(DOSSIERS_3D.map((d) => [`/${d}/`, `/v/${BUILD}/${d}/`])) };
  let page = source.replace('<script src="/socket.io/socket.io.js"></script>\n', '');
  for (const m of scripts) page = page.replace(m[0], '');
  page = page
    .replace('href="/css/style.css"', `href="/v/${BUILD}/css/style.css"`)
    .replace('</head>', () => `<link rel="preload" as="script" href="/v/${BUILD}/app.js" />\n<script type="importmap">${json(carte)}</script>\n</head>`)
    .replace('<script>UI.boot();</script>', () => `<script>window.BUILD=${json(BUILD)};window.CATALOGUE=${json(catalog)};window.MODULES=${json(modules)};</script>\n<script src="/v/${BUILD}/app.js"></script>\n<script>UI.boot();</script>`);
  return { BUILD, page, app, modules };
}

module.exports = { preparer, dependances, DOSSIERS_3D };
