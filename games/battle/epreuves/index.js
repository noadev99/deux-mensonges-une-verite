// Les épreuves de la Battle. Pour en ajouter une : créer un fichier ici, puis l'inscrire dans la liste.
// Une épreuve fournit : id, nom, icone, couleur, minutes, accroche, regles (3 lignes), consigne,
//   creer(api, e)            prépare la manche (les questions…) pendant l'annonce
//   demarrer(api, e)         lance la première étape ; api.etape(nom, ms, suite) enchaîne, api.marquer(equipe, pts) compte, api.finir() termine
//   action(api, e, equipe, type, v)   un téléphone d'équipe a touché quelque chose
//   animer(api, e, type, v)           la personne qui anime a touché quelque chose (facultatif)
//   absence(api, e)                   un téléphone a disparu (facultatif)
//   vue(api, e, qui)         ce que voit 'tele', 'animateur', 'public' ou l'équipe : jamais la réponse avant l'heure
const liste = [require('./blindtest'), require('./image'), require('./prix'), require('./mime'), require('./memoire'), require('./populaire'), require('./proche'), require('./buzzer'), require('./fredonne'), require('./imitateur'), require('./finale')];
module.exports = Object.fromEntries(liste.map((e) => [e.id, e]));
