// 🧠 Les objets de Mémoire flash. Le dessin de chacun est dans public/battle/objets.js (mêmes identifiants).
// [id, avec « le / la », au pluriel avec « de », féminin]
const O = (id, le, de, f = false) => ({ id, le, un: le.replace(/^la /, 'une ').replace(/^le /, 'un ').replace(/^l'/, f ? 'une ' : 'un '), de, f });
const OBJETS = [
  O('ballon', 'le ballon', 'de ballons'), O('bouteille', 'la bouteille', 'de bouteilles', true), O('tasse', 'la tasse', 'de tasses', true), O('livre', 'le livre', 'de livres'), O('chapeau', 'le chapeau', 'de chapeaux'),
  O('parapluie', 'le parapluie', 'de parapluies'), O('vase', 'le vase', 'de vases'), O('lampe', 'la lampe', 'de lampes', true), O('reveil', 'le réveil', 'de réveils'), O('bougie', 'la bougie', 'de bougies', true),
  O('cadeau', 'le cadeau', 'de cadeaux'), O('voiture', 'la voiture', 'de voitures', true), O('cle', 'la clé', 'de clés', true), O('chaussette', 'la chaussette', 'de chaussettes', true), O('valise', 'la valise', 'de valises', true),
  O('arrosoir', 'l\'arrosoir', 'd\'arrosoirs'), O('theiere', 'la théière', 'de théières', true), O('poisson', 'le poisson', 'de poissons'), O('canard', 'le canard', 'de canards'), O('etoile', 'l\'étoile', 'd\'étoiles', true),
  O('fusee', 'la fusée', 'de fusées', true), O('guitare', 'la guitare', 'de guitares', true), O('robot', 'le robot', 'de robots'), O('nounours', 'le nounours', 'de nounours'), O('cloche', 'la cloche', 'de cloches', true),
  O('couronne', 'la couronne', 'de couronnes', true), O('champignon', 'le champignon', 'de champignons'), O('seau', 'le seau', 'de seaux'),
];
// [id, masculin, féminin, pluriel, teinte]
const COULEURS = [['rouge', 'rouge', 'rouge', 'rouges', '#e8344a'], ['bleu', 'bleu', 'bleue', 'bleus', '#2f7df0'], ['vert', 'vert', 'verte', 'verts', '#22b866'], ['jaune', 'jaune', 'jaune', 'jaunes', '#ffc928'], ['rose', 'rose', 'rose', 'roses', '#ff7fc0'], ['violet', 'violet', 'violette', 'violets', '#8b4fe0'], ['orange', 'orange', 'orange', 'orange', '#ff8a1f']];
module.exports = { OBJETS, COULEURS };
