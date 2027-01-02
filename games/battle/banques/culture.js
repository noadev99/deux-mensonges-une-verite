// 💡 Culture générale : les questions du jeu Buzzer, avec quatre réponses crédibles quand il en faut.
// Beaucoup de ces questions se posent à l'oral et n'ont que leur bonne réponse. Les fausses viennent alors de leur famille :
// une capitale se cache parmi d'autres capitales, un écrivain parmi d'autres écrivains, un nombre parmi des nombres voisins.
const { shuffle } = require('../../_utils'), { QCM, QCM_HARD } = require('../../buzzer')._test;

// [motif de la question, réponses ajoutées à la famille]
const FAMILLES = [
  [/^Quelle est la capitale/], [/^Qui a écrit/], [/^Qui a réalisé/], [/^Dans quel pays se trouve/], [/^Qui a peint/],
  [/^Qui a composé/, 'Vivaldi', 'Ennio Morricone'], [/^De quel pays vien/, 'Le Portugal', 'L\'Italie', 'Le Brésil', 'La Suède'], [/^Quel fleuve traverse/, 'La Loire', 'Le Rhin'],
  [/^Quel élément chimique a pour symbole/, 'L\'or', 'Le cuivre', 'L\'argent'], [/^Quelle est l'unité de/, 'Le volt', 'Le joule'], [/^Quelle (est|était) la monnaie/, 'Le rouble', 'Le yen'],
  [/^(Quel est le petit de|Comment s'appelle le petit)/, 'L\'agneau', 'Le chevreau'], [/^Comment s'appelle le médecin/, 'Le cardiologue', 'Le dentiste'], [/^Quel (savant|astronome|chimiste)/, 'Galilée', 'Blaise Pascal'],
  [/^Quelle planète/, 'Jupiter', 'Mars', 'Vénus', 'Neptune'], [/^Comment s'appelle l'étude/, 'La botanique', 'La météorologie', 'La géologie'], [/^Comment s'appelle la peur/, 'L\'agoraphobie', 'L\'hydrophobie', 'La coulrophobie'],
  [/^Quel est le dieu grec/, 'Zeus', 'Apollon', 'Arès', 'Hermès'], [/^Quelle est la déesse grecque/, 'Héra', 'Artémis', 'Déméter'], [/^Quel est le (roi des dieux romains|dieu romain)/, 'Neptune', 'Pluton', 'Mercure', 'Vulcain'],
  [/^Quel groupe/, 'Les Rolling Stones', 'Pink Floyd', 'U2', 'Genesis'], [/^Comment s'appelle le chien/, 'Pluto', 'Snoopy', 'Rantanplan', 'Scooby-Doo'], [/^Quel est le vrai nom de/, 'Tony Stark', 'Steve Rogers', 'Barry Allen'],
  [/^Quelle langue parle-t-on/, 'Le français', 'L\'italien', 'Le néerlandais'], [/^Quel organe/, 'Le foie', 'L\'estomac', 'La rate'], [/^Quel (appareil|instrument sert)/, 'Le baromètre', 'Le microscope', 'Le sismographe'],
  [/^Dans quelle ville se (trouve|joue)/, 'Rome', 'Berlin', 'Lyon', 'Madrid'], [/^(De quelle couleur|Quelle couleur obtient-on)/, 'Rouge', 'Rose', 'Blanc'], [/^Quel pays a gagné la Coupe du monde de football/, 'Le Brésil', 'L\'Allemagne', 'L\'Espagne', 'L\'Italie'],
  [/^Quel volcan/, 'Le Stromboli', 'Le piton de la Fournaise', 'Le Kilimandjaro'], [/^Quel canal/, 'Le canal du Midi', 'Le canal de Corinthe', 'Le canal Saint-Martin'], [/^Quelle ville française/, 'Lyon', 'Bordeaux', 'Montélimar', 'Nancy'],
  [/^De quelle région/, 'La Normandie', 'La Provence', 'L\'Auvergne'], [/^Qui a été le premier homme/, 'Buzz Aldrin', 'Thomas Pesquet', 'Jean-Loup Chrétien'], [/^Qui a été la première femme dans l'espace/, 'Claudie Haigneré', 'Sally Ride', 'Amelia Earhart'],
  [/^Qui a été la première femme à recevoir/, 'Simone Veil', 'Rosa Parks', 'Mère Teresa'], [/^(Qui a (signé|révoqué|fait construire)|Quel roi était surnommé)/, 'Louis XVI', 'Saint Louis', 'Charles X'], [/^Quel chanteur est surnommé/, 'Freddie Mercury', 'Frank Sinatra', 'Johnny Hallyday', 'Prince'],
  [/^Quel pays a (un drapeau|un cèdre|pour drapeau)/, 'La Suisse', 'Le Bhoutan', 'La Corée du Sud', 'Chypre'], [/^Quelle pierre précieuse/, 'Le saphir', 'L\'améthyste', 'La topaze'], [/^Quelle entreprise/, 'Google', 'Samsung', 'IBM', 'Sony'],
  [/^Quelle est la plus grande île/, 'La Crète', 'Madagascar', 'L\'Islande', 'Chypre'], [/^Quelle est la plus haute montagne/, 'Le mont Ventoux', 'L\'aiguille du Midi', 'Le pic du Midi de Bigorre'], [/^Quel est le lac|^Quel est le plus grand lac/, 'Le lac Léman', 'Le lac Tchad', 'Le lac Supérieur'], [/^Quelle est la plus grande lune/, 'Europe', 'Io', 'Callisto'],
  [/^Quel est le plus grand oiseau/, 'Le condor', 'L\'albatros', 'L\'émeu'], [/^Quel est le plus grand poisson/, 'L\'espadon', 'Le thon rouge', 'La raie manta'], [/^Quel est le plus grand lézard/, 'L\'iguane vert', 'Le caméléon', 'Le gecko'], [/^Quel est le plus grand félin/, 'Le lion', 'Le jaguar', 'Le puma'], [/^Quel animal (a une trompe|construit|dort|est connu|est le roi)/, 'Le panda', 'Le hérisson', 'Le kangourou'], [/^Quel monstre/, 'Le Cyclope', 'Le Sphinx', 'Cerbère', 'L\'Hydre'], [/^Quel héros/, 'Ulysse', 'Thésée', 'Persée', 'Jason'],
];
// quelques nombres dont les voisins ne feraient pas de bonnes fausses réponses
const IMPOSES = {
  'À quelle température l\'eau gèle-t-elle ?': ['−10 °C', '4 °C', '10 °C'], 'Que vaut le chiffre romain L ?': ['5', '100', '500'], 'Que vaut le chiffre romain D ?': ['50', '100', '1 000'], 'Quel est le seul nombre premier pair ?': ['4', '6', '12'],
  'Quelle est la formule chimique de l\'eau ?': ['CO2', 'O2', 'NaCl'], 'Quel carton entraîne l\'expulsion au football ?': ['Le carton jaune', 'Le carton blanc', 'Le carton noir'], 'Quelle pièce des échecs se déplace en L ?': ['Le fou', 'La tour', 'La dame'], 'Quelle pièce est la plus importante aux échecs ?': ['La dame', 'Le fou', 'La tour'],
  'Que devient la chenille ?': ['Une abeille', 'Un ver luisant', 'Une libellule'], 'Que mange-t-on à la Chandeleur ?': ['Une galette', 'Des bugnes', 'Une bûche'], 'Quel paquebot a coulé après avoir heurté un iceberg en 1912 ?': ['Le France', 'Le Lusitania', 'Le Normandie'],
};

const N2 = [...QCM, ...QCM_HARD].filter((q) => q.length === 2), famille = (q) => FAMILLES.find(([m]) => m.test(q));
const MEMBRES = new Map(FAMILLES.map((f) => [f, [...new Set([...N2.filter((q) => famille(q[0]) === f).map((q) => q[1]), ...f.slice(1)])]]));
const fr = (n) => n.toLocaleString('fr-FR').replace(/\s/g, ' '), NOMBRE = /^(\d[\d\s]*?)( °C| ans?| degrés)?$/;
// trois nombres voisins, jamais le bon ; une année reste une année
function voisins(n, an, calcul) {
  const e = calcul && n >= 100 ? [-50, -40, -20, -10, 10, 20, 40, 50] : an ? [2, 3, 4, 5, 6, 8, 9, 11, 12, 15].flatMap((d) => [d, -d]) : n <= 12 ? [-3, -2, -1, 1, 2, 3, 4] : n < 100 ? [-12, -10, -6, -4, -2, 2, 4, 6, 10, 12] : n % 50 === 0 ? [-n * 0.9, -n / 2, n, n * 4, n * 9] : [-24, -20, -12, -10, 10, 12, 20, 24];
  return shuffle([...new Set(e.map((d) => n + d).filter((v) => v >= 0 && Number.isInteger(v)))]).slice(0, 3);
}
const proches = (a, b) => a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase());      // « Le franc » et « Le franc suisse »

// trois fausses réponses crédibles, ou null s'il n'y en a pas
function leurres(q) {
  if (q.length > 4) return { bonne: q[1], faux: q.slice(2) }; if (IMPOSES[q[0]]) return { bonne: q[1].replace(/\s/g, ' '), faux: IMPOSES[q[0]] };
  const m = q[1].match(NOMBRE); if (m) { const n = Number(m[1].replace(/\s/g, '')), an = /^En quelle année/.test(q[0]), u = m[2] || '', f = (v) => (an ? String(v) : fr(v)) + (v === 1 ? u.replace(/s$/, '') : u); return { bonne: f(n), faux: voisins(n, an, /^Combien (font|vaut)/.test(q[0])).map(f) }; }
  const f = famille(q[0]); if (!f) return null; const l = []; for (const x of shuffle(MEMBRES.get(f))) if (l.length < 3 && x !== q[1] && !proches(x, q[1]) && !l.some((y) => proches(x, y))) l.push(x); return l.length === 3 ? { bonne: q[1], faux: l } : null;
}
// quatre réponses dans tous les cas : si rien ne convient, des réponses d'autres questions
const AUTRES = N2.filter((q) => !famille(q[0]) && !NOMBRE.test(q[1]) && q[1].length < 24).map((q) => q[1]);
const quatre = (q) => leurres(q) || { bonne: q[1], faux: shuffle(AUTRES.filter((x) => !proches(x, q[1]))).slice(0, 3) };

const COURTE = (q) => q[0].length < 95, bon = (q) => COURTE(q) && !!leurres(q);
module.exports = { FACILES: QCM.filter(bon), DURES: QCM_HARD.filter(bon), TOUTES: { FACILES: QCM, DURES: QCM_HARD }, leurres, quatre, _test: { FAMILLES, MEMBRES, voisins, IMPOSES } };
