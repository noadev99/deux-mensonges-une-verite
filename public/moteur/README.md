# Moteur graphique commun

| Fichier | Rôle |
| --- | --- |
| `rendu.js` | Dessin de l'image : étalonnage, ombres de contact, halo, rayons de soleil, écran partagé, qualité automatique |
| `matieres.js` | Matières générées par le code (bois, métal, tissu, herbe, roche, sable…) : relief, rugosité, usure |
| `nature.js` | Nuages, gazon, arbres, rochers, cascades, îles |

Les scènes `public/{rondins,golf,kart,duel,prix,samourai}/moteur/scene.js` l'utilisent ; plage, Funambule, Démineur et la salle passent par celle des Rondins.
Chaque jeu garde ses lumières, sa caméra et son `style` (contraste, couleurs, halo, vignette).

## Qualité
0 performance · 1 élevé · 2 élevé avec effets d'image · 3 ultra. L'appareil est chronométré au chargement, puis surveillé pendant la partie :
on réduit d'abord la finesse de l'image, ensuite le niveau. `?qualite=0` à `?qualite=3` force un niveau.

## Donner une matière
`mat.userData.matiere = 'bois'` ou `{ matiere: 'bois', relief: 0.9, usure: 0.5 }` ; `null` : ne pas y toucher.

## Jeux de cartes : `public/salle/`
`lieux.js` contient un décor par jeu (clé = identifiant du jeu), `ecran.js` place les personnages et la caméra, `public/js/salle.js` branche le tout.
La salle ne reçoit que des informations déjà affichées à tous. Nouveau jeu : ajouter son lieu dans `LIEUX`, sinon il aura le décor du salon.
Les Infiltrés ont leur propre scène dans `public/infiltres/` (table ronde et vraies cartes), branchée par `PROPRES` dans `public/js/salle.js` ; leur décor reste dans `lieux.js`.
Les révélations sont datées par le serveur (`show` dans l'état du jeu) : pendant ce temps, aucun écran n'écrit le résultat.
