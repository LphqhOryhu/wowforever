// Crédits et licences des données.
import { h, load } from '../ui.js';

const row = (name, href, text, links = []) =>
  h('li', {}, h('a', { href }, name), ` — ${text} `,
    links.map(([label, url]) => [' ', h('a', { href: url }, label)]));

export async function sourcesView() {
  const index = await load('index');
  return [
    h('h1', {}, 'Sources et licences'),
    h('ul', { class: 'sources' },
      row('Data from ForeverDB.net', 'https://foreverdb.net',
        `objets, provenances, poids des statistiques, arbres de talents, builds PvE, rotations, enchantements, ` +
        `consommables, donjons et raids (build ${index.build}). Addon publié sous GPL-3.0 avec attribution ; les ` +
        'données dérivées de ce site suivent la même licence.',
        [['Licence', 'data/foreverdb-LICENSE.txt'], ['Mentions', 'data/foreverdb-NOTICE.txt'], ['GPL-3.0', 'data/GPL-3.0.txt']]),
      row('Talents Forever', 'https://talentsforever.com/',
        'fiches de talents reprises par wowforevertalent.com, sous licence',
        [['Creative Commons Attribution 4.0', 'https://creativecommons.org/licenses/by/4.0/']]),
      row('wowforevertalent.com', 'https://wowforevertalent.com/sources/',
        'descriptions et icônes des talents. La licence ci-dessus ne couvre pas les textes et images du jeu, qui ' +
        'appartiennent à Blizzard Entertainment.'),
      row('wowforever-helper', 'https://github.com/alsh0083/wowforever-helper', 'variantes de builds de la bêta (MIT).',
        [['Licence', 'data/wowforever-helper-LICENSE.txt']]),
      row('wago.tools', 'https://wago.tools/',
        'noms et textes officiels en français, tirés des tables du client WoW Forever et, pour une partie des ' +
        'objets, de WoW Classic Era. Ils appartiennent à Blizzard Entertainment.'),
    ),
    h('p', { class: 'muted' },
      'Les noms, textes et icônes du jeu appartiennent à Blizzard Entertainment. Les données marquées « Classic » ' +
      'viennent de WoW Classic et ne sont pas confirmées sur Forever. Les explications de rotation, les titres de ' +
      'builds et les textes de raid rédigés par ForeverDB sont traduits pour ce site.'),
  ];
}
