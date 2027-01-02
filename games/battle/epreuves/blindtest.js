// 🎵 Blind test. Les extraits officiels des plateformes sont interdits dans un jeu : on n'en utilise donc aucun. Trois sources, toutes permises :
//   · l'orchestre de l'émission : airs du domaine public, joués par la télé (banques/airs.js) ou enregistrés par de vrais orchestres (banques/enregistrements.js) ;
//   · vos fichiers : des musiques choisies sur l'ordinateur de la télé. Elles ne quittent pas l'ordinateur, le serveur n'en reçoit que les titres ;
//   · le DJ : la personne qui anime lance les vrais tubes depuis sa propre application de musique.
const { shuffle, sample } = require('../../_utils'), AIRS = require('../banques/airs'), ENREG = require('../banques/enregistrements'), { SONGS } = require('../../fredonnette')._test, Q = require('./_quiz');
const N = 8, base = { type: 'choix', temps: 20000, pose: 2200, verrou: 1300, devoile: 8500 }, TUBES = SONGS.filter((s) => s[2] !== 'enfant');
const partition = ({ m, ref, cle, mode, mes, bpm, style, h, lev }) => ({ m, ref, cle, mode, mes, bpm, style, h, lev });
const un = (l) => l[Math.floor(Math.random() * l.length)];
function deLorchestre(a) { const [question, bonne, leurres] = un(a.questions); return { ...base, niveau: a.niveau, question, ...Q.choix(bonne, leurres), media: a.url ? { url: a.url, debut: a.debut || 0, vol: a.vol || 1 } : { air: partition(a) }, titre: [a.titre, a.auteur].filter(Boolean).join(' · '), info: a.info, source: a.url ? `Enregistrement : ${a.credit}` : undefined }; }
// quatre réponses : des leurres du même genre, jamais deux fois le même nom
function duo(titre, artiste, voisins) {
  const titres = [...new Set(voisins.map((v) => v[0]))].filter((t) => t && t !== titre), artistes = [...new Set(voisins.map((v) => v[1]))].filter((a) => a && a !== artiste && !/^(comptine|tout le monde|noël)/i.test(a));
  return artiste && artistes.length >= 3 && Math.random() < 0.45 ? { question: 'Qui chante ce titre ?', ...Q.choix(artiste, sample(artistes, 3)) } : { question: 'Quel est ce titre ?', ...Q.choix(titre, sample(titres, 3)) };
}
function desFichiers(l, n) { const voisins = l.length >= 8 ? l.map((m) => [m.titre, m.artiste]) : TUBES; return sample(l, n).map((m) => ({ ...base, niveau: 'moyen', ...duo(m.titre, m.artiste, voisins), media: { local: m.i }, titre: [m.titre, m.artiste].filter(Boolean).join(' · ') })); }
function duDj(l) { return l.map(([titre, artiste, type]) => ({ ...base, niveau: 'moyen', attendre: true, temps: 25000, ...duo(titre, artiste, TUBES.filter((s) => s[2] === type)), media: { dj: true }, titre: `${titre} · ${artiste}`, prive: { dj: titre, par: artiste } })); }
module.exports = {
  id: 'blindtest', nom: 'Blind test', icone: '🎵', couleur: '#ff3f8e', minutes: 4.5, accroche: 'Tendez l\'oreille : la musique démarre !',
  regles: ['Un extrait est joué par la télé.', 'Touchez la bonne réponse parmi les quatre.', 'Plus vous êtes rapides, plus vous marquez.'], consigne: 'Écoutez, puis touchez la bonne réponse',
  creer(api, e) {
    const { g } = api; if (g.dj && g.animateur && api.oral()) { e.liste = duDj(api.frais(TUBES, N)); return; }
    const l = g.musiques.length ? desFichiers(g.musiques, Math.min(N, g.musiques.length)) : [], reste = N - l.length, reels = Math.min(ENREG.length, Math.ceil(reste / 2));
    e.liste = shuffle([...l, ...api.frais(ENREG, reels).map(deLorchestre), ...api.frais(AIRS, reste - reels).map(deLorchestre)]);
  },
  demarrer(api, e) { Q.lancer(api, e, e.liste); }, action: Q.action, absence: Q.absence, vue: Q.vue, precharge: Q.precharge,
  // enregistrement ou fichier illisible : l'orchestre de la télé joue un autre air à la place (il n'a besoin de rien)
  remplacer(api, e, cle) { Q.remplacer(e, cle, () => deLorchestre(api.frais(AIRS, 1)[0])); }, _test: { deLorchestre, desFichiers, duDj, TUBES },
};
