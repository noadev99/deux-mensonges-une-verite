# 🗣️ Voix des personnages

Tout est enregistré **à l'avance** : pendant une partie, aucun modèle ne tourne et rien n'est envoyé à un service extérieur.

| Fichier | Rôle |
|---|---|
| `voix/repliques.json` | personnages, émotions et textes : **le seul fichier à modifier** |
| `outils/voix/generer.sh` | enregistre ce qui manque (sur un Mac Apple Silicon) |
| `voix/references/` | la voix de base et le jeu de chaque personnage par émotion : **à conserver**, sinon les voix changeraient |
| `public/voix/<jeu>/<personnage>/<évènement>-<n>.<empreinte>.mp3` | la bibliothèque |
| `public/voix/catalogue.json` | son index, fabriqué par l'outil |
| `public/js/voix.js` | le lecteur commun : priorités, horloge, sous-titres, réglages, secours |

## Ajouter une réplique
1. L'écrire dans `voix/repliques.json` : `["Le texte", "émotion"]`, ou un dialogue `{"dialogue": [["paillette", "…", "joie"], ["pepin", "…", "moquerie"]]}`.
2. Lancer `./outils/voix/generer.sh`. Seules les répliques nouvelles ou modifiées sont enregistrées, puis réécoutées par un modèle de transcription ; les ratées sont refaites (4 prises au plus) et les douteuses listées à la fin.
3. `node --test tests/voix.test.mjs`

Un évènement qui porte le **nom d'une phase** du jeu (`vote`, `reveal`, `end`…) se déclenche tout seul ; `intro` est dit au lancement.
Pour un moment précis : `VOIX.brancher('jeu', SONS, { bruitage: 'evenement' })`, ou `VOIX.dire('evenement')`.

## Règles
- Une voix à la fois. Priorités : 3 urgent (coupe les autres), 2 annonce, 1 ambiance (jamais si quelqu'un parle, au plus toutes les 6 s). Table `PRIO` de `voix.js`.
- Le grand écran parle s'il y en a un, sinon les téléphones, tous à la même heure (`depuis` envoyé par le serveur).
- Ne jamais dire une information secrète : la voix s'entend de tous.
- Duel : aucune voix entre « Préparez-vous » et le tir.

## Modèles et licences (vérifiés le 27 décembre 2026)
| Modèle | Licence | Usage | Limites |
|---|---|---|---|
| **Qwen3-TTS 1.7B VoiceDesign** (retenu) | Apache 2.0, usage commercial permis | casting : invente une voix d'après une description | change trop la voix d'une émotion à l'autre s'il est utilisé seul |
| **Qwen3-TTS 1.7B Base** (retenu) | Apache 2.0, usage commercial permis | dit toutes les répliques avec la voix du casting | 4 à 6 Go de mémoire, trop lourd pour un téléphone ou le serveur gratuit |
| Kokoro-82M | Apache 2.0, usage commercial permis | non retenu | une seule voix française (femme, note B-), pas d'émotions |
| Chatterbox Multilingual | MIT | non retenu | il faut l'enregistrement d'une vraie personne comme modèle ; ajoute un filigrane |
| Whisper small (contrôle) | MIT | réécoute seulement, rien n'en reste dans le site | — |

Coût : 0 €. Les voix sont inventées : aucune personne réelle n'est imitée.
