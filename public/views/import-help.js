// Comment obtenir en jeu le texte à importer : l'addon ForeverGG (une commande), ou quatre lignes à coller.
import { MACROS } from '../lib/character.js';
import { h } from '../ui.js';

export function importHelp() {
  return [
    h('ol', {},
      h('li', {}, h('strong', {}, 'Le plus simple : '),
        h('a', { href: 'data/ForeverGG.zip', download: '' }, 'télécharge l\'addon ForeverGG'),
        ', décompresse-le dans le dossier Interface\\AddOns du jeu, puis tape ', h('code', {}, '/fgg'),
        ' en jeu. Une fenêtre affiche le texte déjà sélectionné : Ctrl+C. Si le jeu dit l\'addon périmé, coche ' +
        '« Charger les addons périmés » dans la liste des addons.'),
      h('li', {}, 'Colle le texte ci-dessous (Ctrl+V).')),
    h('details', {},
      h('summary', {}, 'Sans addon : quatre lignes à coller dans le chat'),
      h('p', { class: 'muted' }, 'Colle-les une à une, avec Entrée après chacune. La dernière remplit la zone de ' +
        'saisie : sélectionne tout (Ctrl+A) et copie (Ctrl+C).'),
      MACROS.map((line) => h('div', {}, h('code', {}, line), ' ',
        h('button', { class: 'build', onclick: () => navigator.clipboard?.writeText(line) }, 'Copier')))),
    h('p', { class: 'muted' }, 'Des liens d\'objets ou des numéros pris ailleurs fonctionnent aussi, sans niveau ni métiers.'),
  ];
}
