// Crédits et licences des données.
import { h, load } from '../ui.js';

const row = (name, href, text, links = []) =>
  h('li', {}, h('a', { href }, name), ` — ${text} `,
    links.map(([label, url]) => [' ', h('a', { href: url }, label)]));

const LEVELING_GUIDES = [
  ['ByteTavern (route Alliance)', 'https://bytetavern.com/wow-forever-alliance-leveling-route/'],
  ['ByteTavern (route Horde)', 'https://bytetavern.com/wow-forever-leveling-guide/'],
  ['ForeverDB (zones et quêtes)', 'https://foreverdb.net/guide/leveling'],
  ['ConquestCapped (donjons)', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-dungeon-leveling/'],
  ['ConquestCapped (quêtes de mage)', 'https://conquestcapped.com/guides/fr/wow-forever/mage-class-quests/'],
  ['ConquestCapped (quêtes de classe)', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-class-quests/'],
  ['ConquestCapped (armes de classe)', 'https://conquestcapped.com/guides/wow-forever/wow-forever-class-weapon-quests/'],
  ['ConquestCapped (sorts du druide)', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-druid-abilities/'],
  ['du paladin', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-paladin-abilities/'],
  ['du chaman', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-shaman-abilities/'],
  ['du chasseur', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-hunter-abilities/'],
  ['du démoniste', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-warlock-abilities/'],
  ['Mamytwink (quêtes de druide)', 'https://www.mamytwink.com/guides/quetes-de-druide-wow-forever-guide-complet'],
  ['Gfinity (Wolfsbane)', 'https://www.gfinityesports.com/article/world-of-warcraft-forever-how-to-get-wolfsbane-undead-paladin-weapon'],
  ['Kingboost (Wolfsbane)', 'https://kingboost.net/blog/wow-forever/wow-forever-best-paladin-guide/'],
  ['Talents Forever (totem d\'eau)', 'https://talentsforever.com/quests/call-of-water'],
  ['Daily Respawn (totems)', 'https://dailyrespawn.com/article/how-to-get-all-four-totems-as-a-horde-shaman-in-wow-forever-earth-fire-water-air'],
  ['wowtbc.gg (travail du cuir)', 'https://wowtbc.gg/warcraftforever/professions/leatherworking/'],
  ['wowtbc.gg (couture)', 'https://wowtbc.gg/warcraftforever/professions/tailoring/'],
  ['wowtbc.gg (forge)', 'https://wowtbc.gg/warcraftforever/professions/blacksmithing/'],
  ['Classic WoW Forever (alchimie)', 'https://classicwowforever.com/professions/alchemy/leveling/'],
  ['ConquestCapped (couture)', 'https://conquestcapped.com/guides/wow-forever/wow-forever-tailoring/'],
  ['ConquestCapped (forge)', 'https://conquestcapped.com/guides/wow-forever/wow-forever-blacksmithing/'],
  ['Mamytwink (quêtes de démoniste)', 'https://www.mamytwink.com/guides/quetes-de-demoniste-wow-forever-guide-complet'],
  ['ConquestCapped (travail du cuir)', 'https://conquestcapped.com/guides/wow-forever/wow-forever-leatherworking/'],
  ['Mobalytics (travail du cuir)', 'https://mobalytics.gg/wow-forever/guides/leatherworking-profession-guide'],
  ['ConquestCapped (livres)', 'https://conquestcapped.com/guides/wow-forever/wow-forever-library-books/'],
  ['ConquestCapped (herboristerie)', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-herbalism/'],
  ['ConquestCapped (minage)', 'https://conquestcapped.com/guides/fr/wow-forever/wow-forever-mining/'],
  ['Sheep Happens (équipement)', 'https://sheephappens.app/en/gear/'],
  ['stillsixty (talents)', 'https://www.stillsixty.com/leveling/mage'],
  ['wow-forever.gg (départ gnome)', 'https://wow-forever.gg/guides/leveling/gnome/'],
  ['wow-forever.gg (Héritage)', 'https://wow-forever.gg/guides/systems/legacy/'],
  ['games.gg (Dun Morogh)', 'https://games.gg/world-of-warcraft/guides/wow-forever-dun-morogh/'],
  ['Kami Labs (sac de couchage)', 'https://kami-labs.fr/wow-forever/wow-forever-sac-de-couchage-douillet/'],
  ['FrostyBoost (sac de couchage)', 'https://frostyboost.com/fr/blog/guides/wow-forever-cozy-sleeping-bag'],
  ['WoW Handbook (sacs gratuits)', 'https://wowhandbook.com/leveling/bags/'],
  ['WoW Gold Farms (composants rares)', 'https://wowgoldfarms.com/guides/forever/bountiful-harvest-wow-forever/'],
  ['Leprestore (Voile d\'hiver)', 'https://leprestore.com/guides/world-of-warcraft-forever/wow-forever-winter-veil-guide/'],
];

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
    h('h2', {}, 'Leveling et fiches des persos'),
    h('p', {}, 'Zones, quêtes, XP, coordonnées, sorts, métiers et à-côtés relevés à la main, sans reprendre de texte, ' +
      'sur ces guides (décembre 2026) : ',
      LEVELING_GUIDES.map(([name, url], n) => [n > 0 && ', ', h('a', { href: url }, name)]), '.'),
    h('p', {}, 'Équipement, niveau et métiers des persos suivis : ', h('a', { href: 'https://develop.battle.net/' },
      'API Battle.net de Blizzard'), '.'),
    h('p', { class: 'muted' },
      'Les noms, textes et icônes du jeu appartiennent à Blizzard Entertainment. Les données marquées « Classic » ' +
      'viennent de WoW Classic et ne sont pas confirmées sur Forever. Les explications de rotation, les titres de ' +
      'builds et les textes de raid rédigés par ForeverDB sont traduits pour ce site.'),
  ];
}
