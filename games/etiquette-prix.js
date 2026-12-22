// Prix de L'Étiquette. Chaque ligne : emoji | chose à estimer | prix | précision (facultative)
// Deux sortes de prix :
//  · vie courante : ordre de grandeur en France vers 2025 (ça varie selon le magasin et la marque)
//  · faits datés : records d'enchères, prix de lancement, rachats, transferts, amendes…
const COURANT = 'Prix courant en France vers 2025, environ';
const parse = (unit, note, text) => text.trim().split('\n').map((l) => {
  const [emoji, label, price, own] = l.split('|').map((x) => x.trim());
  return [label, Number(price), unit, emoji, own || note];
});

const COURSES = parse('€', COURANT, `
🥐 | Un croissant en boulangerie | 1.3
🍫 | Un pain au chocolat en boulangerie | 1.4
🥖 | Une baguette tradition | 1.3
🥪 | Un sandwich jambon-beurre en boulangerie | 4.5
🍰 | Un éclair au chocolat en boulangerie | 3.2
🥧 | Une galette des rois pour 6 en boulangerie | 25
🎂 | Un gâteau d'anniversaire de pâtissier pour 8 | 40
🍬 | Six macarons chez un bon pâtissier | 13
🥚 | Une boîte de 12 œufs plein air | 3.8
🥛 | Un litre de lait demi-écrémé | 1.1
🧈 | Une plaquette de beurre de 250 g | 2.6
🧀 | Un camembert au supermarché | 2.5
🧀 | Un kilo de comté affiné 12 mois | 24
🧀 | Un kilo de parmesan | 25
🍝 | Un paquet de 500 g de spaghettis de marque | 1.4
🍚 | Un kilo de riz basmati | 3
🌾 | Un kilo de farine de blé | 1.1
🫒 | Un litre d'huile d'olive vierge extra | 10
🍅 | Un kilo de tomates en été | 2.8
🥔 | Un filet de 5 kg de pommes de terre | 6
🥕 | Un kilo de carottes | 1.6
🥑 | Un avocat à l'unité | 1.2
🍌 | Un kilo de bananes | 1.9
🍓 | Une barquette de 500 g de fraises françaises | 5
🍒 | Un kilo de cerises | 8
🍉 | Une pastèque entière | 5
🍈 | Un melon charentais | 2.8
🍗 | Un poulet fermier entier | 13
🍗 | Un poulet rôti sur le marché | 12
🥩 | Un kilo d'entrecôte chez le boucher | 38
🥩 | Un kilo de steak haché | 14
🍖 | Un gigot d'agneau de 2 kg | 45
🐟 | Un kilo de pavés de saumon | 28
🦪 | Une douzaine d'huîtres au marché | 11
🦞 | Un homard breton d'un kilo | 45
🐟 | Une boîte de thon de 140 g | 1.9
🍕 | Une pizza surgelée | 3.8
🍫 | Un pot de pâte à tartiner de 750 g | 5.5
🍯 | Un pot de 500 g de miel français | 10
🥣 | Une boîte de céréales au chocolat | 3.5
🥔 | Un paquet de chips de 150 g | 1.9
🍫 | Une tablette de chocolat noir de marque | 2.6
🍦 | Un pot de crème glacée américaine de 460 ml | 6.5
🍬 | Un paquet de bonbons gélifiés de 300 g | 2.3
🍭 | Un paquet de chewing-gums | 1.7
💧 | Un pack de 6 grandes bouteilles d'eau de source | 1.8
🥤 | Une bouteille de 1,75 L de cola de marque | 2.4
🧃 | Un litre de jus d'orange pressé frais | 4
☕ | Un paquet de 250 g de café moulu | 4.5
☕ | Une boîte de 10 capsules de café | 3.8
🥡 | 100 g de foie gras de canard | 14
🍄 | 100 g de truffe noire fraîche | 100 | Ordre de grandeur en saison : autour de 1 000 € le kilo au détail
🌸 | Un gramme de safran | 30
🐟 | 30 g de caviar d'élevage | 60
🌿 | Une gousse de vanille de Madagascar | 3
🐌 | Une douzaine d'escargots de Bourgogne surgelés | 7
`);

const SORTIES = parse('€', COURANT, `
☕ | Un expresso en terrasse à Paris | 2.8
🥤 | Un verre de soda en terrasse | 4
🍺 | Une pinte de bière dans un bar parisien | 8
🍹 | Un mojito dans un bar | 11
🥂 | Une coupe de champagne au restaurant | 13
🥙 | Un kebab avec des frites et une boisson | 10
🌮 | Un tacos français taille moyenne | 8
🍔 | Un menu burger dans un fast-food | 11.5
🍔 | Un burger-frites dans une brasserie | 18
🍕 | Une pizza margherita au restaurant | 12
🍣 | Un plateau de 24 sushis à emporter | 25
🍜 | Un bol de ramen au restaurant | 14
🥞 | Une crêpe au sucre dans la rue | 3.5
🍨 | Un cornet de glace deux boules | 5
🥗 | Un plat du jour dans une brasserie | 16
🥩 | Un steak-frites au bistrot | 21
🧀 | Une fondue savoyarde par personne | 24
🦪 | Un plateau de fruits de mer pour deux | 90
⭐ | Un menu dégustation dans un restaurant trois étoiles | 400
💧 | Une bouteille d'eau dans un aéroport | 3
🍿 | Un grand pop-corn au cinéma | 7
🎬 | Une place de cinéma plein tarif dans un grand complexe | 14
🎳 | Une partie de bowling le samedi soir | 9
🔐 | Un escape game par personne à quatre | 28
🎤 | Une heure de karaoké privé pour six | 60
🏎️ | Une session de karting de 10 minutes | 20
🏊 | Une entrée à la piscine municipale | 4
🏊 | Une journée dans un parc aquatique | 35
🎢 | Une journée dans un grand parc d'attractions français | 60
🦁 | Une entrée adulte au zoo | 25
🐠 | Une entrée adulte dans un grand aquarium | 25
🎠 | Un tour de manège pour enfant | 3
🎪 | Une place au cirque | 30
🎭 | Une place de théâtre à Paris | 40
😂 | Une place pour voir un humoriste connu | 45
🎤 | Un concert d'une star au Stade de France, bonne place | 130
🎧 | Une journée dans un grand festival de musique | 75
💃 | Une entrée en boîte de nuit avec une boisson | 18
🍾 | Une bouteille de vodka servie en boîte de nuit | 130
🎿 | Un forfait de ski d'une journée dans une grande station | 60
🏌️ | Un parcours de golf 18 trous | 65
🐎 | Une heure de balade à cheval | 28
🪂 | Un saut en parachute en tandem | 290
🪂 | Un baptême de parapente | 95
🤿 | Un baptême de plongée | 65
🎈 | Un vol en montgolfière | 220
🚁 | Un tour en hélicoptère de 20 minutes | 160
🛥️ | Une heure de jet-ski | 100
💆 | Un massage d'une heure dans un institut | 80
🧖 | Une journée au spa | 60
🧗 | Une séance dans une salle d'escalade | 16
`);

const MAISON = parse('€', COURANT, `
🧻 | Un paquet de 12 rouleaux de papier toilette | 6
🧺 | Un bidon de lessive pour 40 lavages | 11
🧴 | Un flacon de gel douche de marque | 3.5
🧴 | Un shampoing de supermarché | 4
🪥 | Une brosse à dents électrique milieu de gamme | 60
🦷 | Un tube de dentifrice | 2.8
🪒 | Un paquet de 4 recharges de rasoir de marque | 14
🩹 | Une boîte de 20 pansements | 3.5
💊 | Une boîte de paracétamol sans ordonnance | 2.2
☀️ | Un flacon de crème solaire indice 50 | 13
💄 | Un rouge à lèvres de luxe | 45
🌸 | Un flacon de 50 ml d'un parfum de grande marque | 90
🕯️ | Une bougie parfumée de luxe | 65
🔋 | Un paquet de 4 piles AA | 5
💡 | Une ampoule LED | 4
🔨 | Un marteau | 12
🪛 | Une perceuse-visseuse sans fil | 80
🎨 | Un pot de 10 litres de peinture blanche | 55
🔑 | Un double de clé simple | 7
🚪 | L'intervention d'un serrurier pour une porte claquée | 130
🚿 | Une heure de plombier | 65
🤖 | Un aspirateur robot milieu de gamme | 300
🧹 | Un aspirateur-balai sans fil haut de gamme | 550
🧺 | Un lave-linge | 450
🍽️ | Un lave-vaisselle | 450
🧊 | Un réfrigérateur-congélateur | 550
🍞 | Un grille-pain | 35
☕ | Une machine à café à grains automatique | 400
🍟 | Une friteuse à air | 110
🍳 | Une poêle antiadhésive | 25
🍲 | Une cocotte en fonte de grande marque | 280
🔪 | Un bon couteau de chef | 70
🛏️ | Un matelas deux places de bonne qualité | 600
🛋️ | Un canapé trois places | 700
🪑 | Un fauteuil de bureau ergonomique | 220
🪴 | Une grande plante verte d'intérieur | 45
💐 | Un bouquet de 12 roses chez le fleuriste | 35
🎄 | Un sapin de Noël Nordmann d'1,50 m | 35
🔥 | Un stère de bois de chauffage | 90
🍖 | Un barbecue au gaz | 300
🏊 | Une piscine enterrée de 8 × 4 m, installée | 30000
☀️ | Une installation de panneaux solaires de 3 kW | 8000
🔥 | Une pompe à chaleur air-eau, installée | 13000
🍳 | Une cuisine équipée moyenne, posée | 8000
`);

const PERSO = parse('€', COURANT, `
👕 | Un tee-shirt basique | 10
👖 | Un jean de grande marque américaine | 110
👟 | Une paire de baskets de marque | 120
👠 | Une paire d'escarpins à semelle rouge | 750
🧥 | Un manteau d'hiver en grande enseigne | 100
🧥 | Une doudoune de luxe | 1400
👔 | Un costume en grande enseigne | 200
👔 | Un costume sur mesure chez un bon tailleur | 1200
👰 | Une robe de mariée en boutique | 1700
💍 | Une bague de fiançailles avec un petit diamant | 2000
⌚ | Une montre à quartz japonaise toute simple | 25
🕶️ | Une paire de lunettes de soleil de marque | 150
👓 | Une paire de lunettes de vue avec verres progressifs | 500
👜 | Un petit sac à main en toile monogrammée de luxe | 1600
🧳 | Une valise cabine rigide | 80
🧣 | Un carré de soie de grand luxe | 500
⚽ | Un maillot officiel d'une équipe de foot | 100
🎾 | Une raquette de tennis de bon niveau | 160
🎿 | Une paire de skis avec fixations | 450
🏄 | Une planche de surf en mousse pour débuter | 200
🚲 | Un vélo de ville classique | 350
🚲 | Un vélo électrique milieu de gamme | 1700
🚴 | Un vélo de course de niveau professionnel | 12000
🛴 | Une trottinette électrique | 400
🛹 | Un skateboard complet | 80
🏋️ | Un mois d'abonnement dans une salle de sport à bas prix | 25
💇 | Une coupe homme chez le coiffeur | 25
💇 | Une coupe et couleur femme chez le coiffeur | 95
💅 | Une pose de vernis semi-permanent | 35
🖋️ | Un petit tatouage | 100
🖋️ | Une grande manchette tatouée sur tout le bras | 2000
🦷 | Un détartrage chez le dentiste, hors remboursement | 29
🦷 | Un implant dentaire avec sa couronne | 2000
👁️ | Une opération laser de la myopie, les deux yeux | 2700
💇 | Une greffe de cheveux en France | 5000
🧠 | Une séance chez un psychologue | 60
🐶 | Un chiot de race chez un éleveur | 1500
🐱 | L'adoption d'un chat à la SPA | 150
🐶 | L'adoption d'un chien adulte à la SPA | 250
🐱 | Une consultation chez le vétérinaire | 45
🐕 | Un sac de 12 kg de croquettes pour chien | 50
🐹 | Un hamster en animalerie | 15
🐴 | Un mois de pension pour un cheval | 400
👶 | Un paquet de 40 couches de marque | 13
👶 | Une poussette trois en un | 500
👶 | Une heure de baby-sitting | 12
📚 | Une heure de cours particulier de maths | 28
💒 | Un mariage moyen avec 100 invités | 15000
⚰️ | Des obsèques avec inhumation | 4800
`);

const LOISIRS = parse('€', COURANT, `
📖 | Un roman en livre de poche | 8.5
📖 | Un roman grand format qui vient de sortir | 21
📚 | Un tome de manga | 7.3
📚 | Une bande dessinée cartonnée | 14
🗞️ | Un grand quotidien national en kiosque | 3.5
📰 | Un magazine people | 3
🧩 | Un puzzle de 1 000 pièces | 16
🎲 | Un grand jeu de société classique | 30
♟️ | Un échiquier en bois | 40
🧱 | Une énorme boîte de briques à construire Star Wars de 7 500 pièces | 850
🃏 | Un paquet de 10 cartes Pokémon | 6
🧸 | Un ours en peluche moyen | 25
🎮 | Un jeu vidéo neuf sur console | 70
🎮 | Une manette de console de dernière génération | 70
🎧 | Un casque audio sans fil haut de gamme | 330
📺 | Un téléviseur 55 pouces d'entrée de gamme | 400
💻 | Un ordinateur portable pour étudiant | 600
🖥️ | Un PC de gamer performant | 1800
📱 | Une réparation d'écran de smartphone récent | 250
💾 | Une clé USB de 64 Go | 9
🖨️ | Une cartouche d'encre d'imprimante | 20
📷 | Un appareil photo hybride pour débuter | 800
📸 | Une recharge de 20 photos instantanées | 17
🚁 | Un petit drone avec caméra | 300
🎸 | Une guitare classique pour débuter | 130
🎹 | Un piano droit neuf | 5000
🎹 | Un grand piano de concert de prestige | 200000
🥁 | Une batterie acoustique pour débuter | 500
🎻 | Un violon d'étude | 250
💿 | Un disque vinyle neuf | 28
🎵 | Un mois d'abonnement à une plateforme de musique | 12
🏕️ | Une tente pour deux personnes | 60
🏕️ | Une nuit en camping pour deux avec une tente | 25
🎈 | La location d'un château gonflable pour la journée | 180
🎧 | Un DJ pour une soirée de mariage | 1000
📷 | Un photographe de mariage pour la journée | 1600
`);

const TRANSPORT = parse('€', COURANT, `
⛽ | Un plein de 50 litres de sans-plomb | 87
🛞 | Un pneu de citadine monté | 90
🚗 | Une vidange chez un garagiste | 110
🔍 | Un contrôle technique de voiture | 85
🚗 | Vingt heures de conduite au permis B | 1200
🏍️ | Un permis moto A2 complet | 900
⛵ | Un permis bateau côtier | 380
✈️ | Une licence de pilote privé d'avion | 12000
🚗 | Une petite citadine neuve d'entrée de gamme | 18000
🚗 | Une petite voiture d'occasion de 10 ans | 6000
🛵 | Un scooter 125 neuf | 3500
🏍️ | Une moto sportive de 1 000 cm³ neuve | 20000
🚐 | Un fourgon aménagé neuf | 65000
🏠 | Un grand camping-car neuf | 85000
🚜 | Un tracteur agricole neuf de 150 chevaux | 130000
🚌 | Un autocar neuf | 280000
🚒 | Un camion de pompiers équipé | 300000
🚑 | Une ambulance neuve équipée | 90000
🛥️ | Un petit bateau à moteur de 5 mètres neuf | 25000
🚁 | Un petit hélicoptère biplace neuf | 400000
🚕 | Une course de taxi Paris–aéroport d'Orly, rive gauche | 36 | Forfait fixé par arrêté en 2025
🚕 | Une course de taxi Paris–aéroport CDG, rive droite | 56 | Forfait fixé par arrêté en 2025
🚗 | Une location de voiture de luxe pour une journée | 900
🚚 | Une location de camion de 20 m³ pour une journée | 110
🅿️ | Une journée dans un parking au centre de Paris | 40
🅿️ | L'achat d'une place de parking à Paris | 25000
🛣️ | Le péage Paris–Lyon en voiture | 40
🛣️ | Le péage Paris–Marseille en voiture | 67
🚄 | Un aller Paris–Marseille en train, réservé tard | 110
🚄 | Un aller Paris–Londres en train, réservé tard | 220
✈️ | Un aller-retour Paris–New York en classe économique | 550
✈️ | Un aller-retour Paris–New York en classe affaires | 3000
✈️ | Un aller-retour Paris–Tokyo en classe économique | 1000
🏨 | Une nuit dans un hôtel très économique | 55
🏨 | Une nuit dans un palace parisien | 1700
🏠 | Une semaine de location à la mer pour 6 en août | 1300
🚢 | Une croisière d'une semaine en Méditerranée | 800
📦 | Le déménagement d'un trois-pièces par des professionnels | 1300
🏠 | Un mètre carré à Paris | 9500
🏠 | Un mois de loyer pour un studio à Paris | 900
🏰 | Un petit château à rénover en France | 600000
`);

const OFFICIEL = parse('€', 'Montant officiel ou réglementé', `
📱 | L'amende pour téléphone tenu en main au volant | 135 | Amende forfaitaire, plus 3 points en moins
🚬 | L'amende pour un mégot jeté par terre | 135 | Amende forfaitaire
🚗 | L'amende pour oubli de ceinture de sécurité | 135 | Amende forfaitaire, plus 3 points en moins
📢 | L'amende pour un coup de klaxon abusif | 35 | Amende forfaitaire
🔊 | L'amende pour tapage nocturne | 68 | Amende forfaitaire
🚗 | L'amende pour petit excès de vitesse (moins de 20 km/h) hors agglomération | 68 | Amende forfaitaire (135 € en ville)
🌿 | L'amende forfaitaire pour usage de cannabis | 200
🚘 | L'amende forfaitaire pour conduite sans assurance | 750 | Amende forfaitaire délictuelle
🚘 | L'amende pour conduite sans permis (forfaitaire) | 800 | Amende forfaitaire délictuelle
🪪 | Refaire son permis de conduire perdu ou volé | 25 | Timbre fiscal
🛂 | Un passeport pour un enfant de moins de 15 ans | 17 | Timbre fiscal
🛂 | Un passeport pour un ado de 15 à 17 ans | 42 | Timbre fiscal
🩺 | Une consultation chez un généraliste (2025) | 30 | Tarif de base depuis décembre 2024
🎰 | Une grille de Loto | 2.2 | Prix d'une grille simple
🍀 | Une grille d'EuroMillions | 2.5 | Prix d'une grille simple
🏦 | Le plafond du Livret A | 22950 | Plafond des versements pour un particulier
🏦 | Le plafond du Livret d'épargne populaire | 10000 | Plafond depuis octobre 2023
🏦 | Le plafond du Livret jeune | 1600 | Plafond des versements
📈 | Le plafond de versement d'un PEA classique | 150000
📚 | Le chèque remis au gagnant du prix Goncourt | 10 | Seulement 10 € ! Mais les ventes du livre explosent
🚴 | La prime du vainqueur du Tour de France | 500000 | Il la partage traditionnellement avec son équipe
🥇 | La prime d'une médaille d'or française aux JO de Paris 2024 | 80000 | Versée par l'État
`);

const MONOPOLY = parse('billets de Monopoly', 'Plateau classique français', `
🎩 | La rue de la Paix au Monopoly | 400 | La case la plus chère du plateau
🎩 | L'avenue des Champs-Élysées au Monopoly | 350
🎩 | Le boulevard de Belleville au Monopoly | 60 | La case la moins chère, avec la rue Lecourbe
🚂 | Une gare au Monopoly | 200
`);

const TECH_EUR = parse('€', 'Prix de lancement', `
🎮 | La PlayStation 3 à sa sortie en France (2007) | 599
🎮 | La PlayStation 4 à sa sortie en France (2013) | 399
🎮 | La PlayStation 5 avec lecteur à sa sortie en France (2020) | 499
🎮 | La Wii à sa sortie en France (2006) | 249
🎮 | La Xbox One à sa sortie en France (2013) | 499
🎮 | La Nintendo Switch 2 seule à sa sortie en France (2025) | 469
📱 | L'iPhone X à sa sortie en France (2017) | 1159 | Le modèle 64 Go
`);

const TECH_USD = parse('$', 'Prix de lancement aux États-Unis', `
🎮 | La première PlayStation à sa sortie aux États-Unis (1995) | 299
🎮 | La PlayStation 2 à sa sortie aux États-Unis (2000) | 299
🎮 | La GameCube à sa sortie aux États-Unis (2001) | 199
🎮 | La Dreamcast à sa sortie aux États-Unis (1999) | 199
🎵 | Le premier iPod (2001) | 399
📱 | Le premier iPad (2010) | 499
🖥️ | Le premier Macintosh (1984) | 2495
🖥️ | L'Apple I, premier ordinateur d'Apple (1976) | 666.66 | Oui, 666,66 $ : Steve Wozniak aimait les chiffres répétés
🖥️ | L'ordinateur Apple Lisa (1983) | 9995
🖥️ | Le premier IBM PC, version de base (1981) | 1565
📞 | Le premier téléphone portable vendu, le Motorola DynaTAC (1984) | 3995 | Environ 30 minutes d'autonomie en appel
⌚ | La première Apple Watch, modèle de base (2015) | 349
🥽 | Le casque Apple Vision Pro (2024) | 3499
👓 | Les Google Glass, version « Explorer » (2013) | 1500
📖 | La première liseuse Kindle (2007) | 399
🚗 | La Ford T à son lancement (1908) | 850 | Son prix a ensuite chuté sous les 300 $
✔️ | Le logo de Nike, payé à l'étudiante qui l'a dessiné (1971) | 35 | Carolyn Davidson a reçu des actions Nike plus tard
🎬 | Le tournage du film Paranormal Activity | 15000 | Il a rapporté près de 200 millions de dollars
`);

const RECORDS = parse('millions de $', 'Prix de vente, frais compris, environ', `
🎨 | Le portrait de Marilyn « Shot Sage Blue » d'Andy Warhol (vente 2022) | 195
🎨 | « Les Femmes d'Alger (version O) » de Picasso (vente 2015) | 179.4
🎨 | Le « Nu couché » de Modigliani (vente 2015) | 170.4
🗿 | La sculpture « L'Homme au doigt » de Giacometti (vente 2015) | 141.3
🎨 | Une version du « Cri » de Munch (vente 2012) | 119.9
🎨 | Un tableau des « Meules » de Monet (vente 2019) | 110.7
🎨 | Un crâne peint par Basquiat en 1982 (vente 2017) | 110.5
🐰 | Le lapin en acier de Jeff Koons (vente 2019) | 91.1
🎨 | Le tableau à la piscine de David Hockney (vente 2018) | 90.3
🎨 | Le « Portrait du docteur Gachet » de Van Gogh (vente 1990) | 82.5
🖼️ | L'œuvre numérique « Everydays » de Beeple en NFT (2021) | 69.3
🍌 | La banane scotchée au mur de Maurizio Cattelan (vente 2024) | 6.2 | L'acheteur l'a mangée !
📜 | Un carnet de Léonard de Vinci acheté par Bill Gates (1994) | 30.8 | Le Codex Leicester
📜 | Un exemplaire original de la Constitution américaine (vente 2021) | 43.2
🦖 | Le squelette de T. rex « Stan » (vente 2020) | 31.8
🦕 | Le squelette de stégosaure « Apex » (vente 2024) | 44.6
💎 | Le diamant rose « Pink Star » (vente 2017) | 71.2
💎 | Le diamant bleu « Oppenheimer Blue » (vente 2016) | 57.5
⌚ | La montre Rolex Daytona de Paul Newman (vente 2017) | 17.8
⌚ | La montre Patek Philippe Grandmaster Chime en acier (vente 2019) | 31
🦸 | La première BD de Superman, « Action Comics » n° 1 (vente 2024) | 6
⚾ | Une carte de baseball Mickey Mantle de 1952 (vente 2022) | 12.6
⚾ | Le maillot de Babe Ruth de 1932 (vente 2024) | 24.1
🏀 | Un maillot de Michael Jordan de la finale 1998 (vente 2022) | 10.1
✉️ | Le timbre « One-Cent Magenta » de Guyane (vente 2014) | 9.5
🪙 | La pièce d'or « Double Eagle » de 1933 (vente 2021) | 18.9
👠 | Les souliers rouges du Magicien d'Oz (vente 2024) | 32.5
👗 | La robe de Marilyn Monroe pour « Happy Birthday Mr President » (vente 2016) | 4.8
🎸 | La guitare de Kurt Cobain au concert MTV Unplugged (vente 2020) | 6
🎮 | Une cartouche neuve de Super Mario 64 sous blister (vente 2021) | 1.56
💿 | L'album du Wu-Tang Clan pressé à un seul exemplaire (2015) | 2
🍽️ | Un déjeuner avec Warren Buffett (vente caritative 2022) | 19
🏈 | Trente secondes de publicité au Super Bowl (2025) | 8
🚀 | Le voyage du premier touriste de l'espace, Dennis Tito (2001) | 20
🗺️ | L'Alaska, acheté à la Russie par les États-Unis (1867) | 7.2 | Soit environ 2 centimes l'acre
🗺️ | La Louisiane, vendue par Napoléon aux États-Unis (1803) | 15
🎬 | Le budget du film Titanic (1997) | 200
🎬 | Le budget du premier Avatar (2009) | 237
🎬 | Le budget d'Avengers : Endgame (2019) | 356
🎬 | Le budget de Toy Story (1995) | 30
🎬 | Le budget du premier Star Wars (1977) | 11
🎬 | Le budget de Jurassic Park (1993) | 63
🎬 | Le budget de Matrix (1999) | 63
🎬 | Le budget du Roi lion en dessin animé (1994) | 45
🎬 | Le budget de Joker (2019) | 55
🎬 | Le budget de Get Out (2017) | 4.5
📺 | Le rachat de Twitch par Amazon (2014) | 970
`);

const MILLIONS_EUR = parse('millions d\'€', 'Environ', `
⚽ | Le transfert de Neymar au PSG (2017) | 222 | Le transfert le plus cher de l'histoire
⚽ | Le transfert de Kylian Mbappé au PSG (2017-2018) | 180
⚽ | Le transfert d'Antoine Griezmann à Barcelone (2019) | 120
⚽ | Le transfert de Paul Pogba à Manchester United (2016) | 105
⚽ | Le transfert de Cristiano Ronaldo au Real Madrid (2009) | 94
⚽ | Le transfert de Zinédine Zidane au Real Madrid (2001) | 77
🚗 | La Mercedes 300 SLR « Uhlenhaut », voiture la plus chère du monde (2022) | 135
👜 | Le tout premier sac Birkin, celui de Jane Birkin (vente 2025) | 8.6
🎩 | Un chapeau de Napoléon (vente 2023) | 1.9
🌉 | La construction du viaduc de Millau | 400
⛪ | La restauration de Notre-Dame de Paris après l'incendie | 700
🎬 | Le budget du film Intouchables (2011) | 9.5
`);

const MILLIARDS = parse('milliards de $', 'Montant annoncé, environ', `
📸 | Le rachat d'Instagram par Facebook (2012) | 1
💬 | Le rachat de WhatsApp par Facebook (annonce de 2014) | 19
▶️ | Le rachat de YouTube par Google (2006) | 1.65
🐦 | Le rachat de Twitter par Elon Musk (2022) | 44
💼 | Le rachat de LinkedIn par Microsoft (2016) | 26.2
⛏️ | Le rachat du studio de Minecraft par Microsoft (2014) | 2.5
🎮 | Le rachat d'Activision Blizzard par Microsoft (annonce de 2022) | 68.7
💡 | Le rachat de Pixar par Disney (2006) | 7.4
🦸 | Le rachat de Marvel par Disney (annonce de 2009) | 4
⚔️ | Le rachat de Lucasfilm (Star Wars) par Disney (2012) | 4
📞 | Le rachat de Skype par Microsoft (2011) | 8.5
🏙️ | La construction du Burj Khalifa à Dubaï | 1.5
🔭 | Le télescope spatial James Webb | 10
`);

const TOUT = { COURSES, SORTIES, MAISON, PERSO, LOISIRS, TRANSPORT, OFFICIEL, MONOPOLY, TECH_EUR, TECH_USD, RECORDS, MILLIONS_EUR, MILLIARDS };
module.exports = Object.values(TOUT).flat();
module.exports.groupes = TOUT;
