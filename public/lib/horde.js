// Route de leveling de la Horde, du niveau 1 au niveau 60 : zones, tâches, donjons, sacs, livres et à-côtés.
// Relevée à la main sur des guides de joueurs (page « Sources »), à un ou deux niveaux près. Les noms de donjons
// viennent des données du site. Mêmes formes que lib/leveling.js, qui porte la route de l'Alliance.

const CAMPING = ['h-camp', "Vers le niveau 5, la quête The Great Outdoors donne le feu de camp de base. Apprends " +
  "aussi la Cuisine et le Secourisme, tôt et sans te presser."];

/** Départs, selon la race. Ils vont jusqu'au niveau 10, ou 11 sur l'île de Zéphras. */
const STARTS = {
  tauren: [
    { from: 1, to: 5, scene: 'meadow', zone: 'Camp Narache', en: 'Camp Narache, Mulgore',
      base: "Base : le Camp Narache, au sud de Mulgore.", via: "C'est ta zone de départ.",
      todo: [
        ['t-1', "Enchaîne les quêtes du Camp Narache."],
        ['t-2', "Vers le niveau 5, prends la route du nord jusqu'à Sabot-de-Sang."],
      ] },
    { from: 6, to: 10, scene: 'meadow', zone: 'Mulgore', en: 'Bloodhoof Village, Mulgore',
      base: "Base : Sabot-de-Sang. 37 quêtes Horde dans la zone.",
        via: "Depuis le Camp Narache, suis la route du nord.",
      todo: [
        ['t-3', "Prends toutes les quêtes de Sabot-de-Sang et lie ta pierre de foyer à l'auberge."],
        ['t-4', "Monte aux Pitons-du-Tonnerre : point de vol, maîtres de métier et hôtel des ventes."],
        CAMPING,
      ] },
  ],
  undead: [
    { from: 1, to: 5, scene: 'night', zone: 'Le Glas', en: 'Deathknell, Tirisfal Glades',
      base: "Base : le Glas, à l'ouest des clairières de Tirisfal.", via: "C'est ta zone de départ.",
      todo: [
        ['r-1', "Enchaîne les quêtes du Glas."],
        ['r-2', "Vers le niveau 5, suis la route de l'est jusqu'à Brill."],
      ] },
    { from: 6, to: 10, scene: 'night', zone: 'Clairières de Tirisfal', en: 'Brill, Tirisfal Glades',
      base: "Base : Brill. 44 quêtes Horde dans la zone.", via: "Depuis le Glas, suis la route de l'est.",
      todo: [
        ['r-3', "Prends toutes les quêtes de Brill et lie ta pierre de foyer à l'auberge."],
        ['r-4', "Passe à Fossoyeuse : point de vol, maîtres de métier et hôtel des ventes."],
        CAMPING,
      ] },
  ],
  skyborne: [
    { from: 1, to: 11, scene: 'sky', zone: 'Île de Zéphras', en: 'Zephras Isle',
      base: "Bases : Valanaar, Falaath, Shen'dar et Thendal.",
        via: "C'est ta zone de départ, jusqu'au niveau 12.",
      todo: [
        ['z-1', "Passe d'un village à l'autre et finis leurs quêtes avant de partir."],
        ['z-2', "Apprends tes deux métiers dès que tu croises leurs maîtres."],
        CAMPING,
      ] },
  ],
  orc: [
    { from: 1, to: 5, scene: 'red', zone: 'Vallée des Épreuves', en: 'Valley of Trials, Durotar',
      base: "Base : la vallée des Épreuves, au sud de Durotar.", via: "C'est ta zone de départ.",
      todo: [
        ['o-1', "Enchaîne les quêtes de la vallée."],
        ['o-2', "Vers le niveau 5, pars vers Sen'jin, puis Tranchecolline."],
      ] },
    { from: 6, to: 10, scene: 'red', zone: 'Durotar', en: 'Razor Hill, Durotar',
      base: "Bases : Sen'jin et Tranchecolline. 40 quêtes Horde dans la zone.",
        via: "Depuis la vallée, suis la route.",
      todo: [
        ['o-3', "Prends toutes les quêtes de Sen'jin et de Tranchecolline."],
        ['o-4', "Passe à Orgrimmar : point de vol, maîtres de métier et hôtel des ventes."],
        CAMPING,
      ] },
  ],
};
STARTS.troll = STARTS.orc;

const ARRIVAL = {
  tauren: "Depuis Mulgore, sors par l'est.",
  skyborne: "Descends du plateau au nord des Pitons-du-Tonnerre, traverse la ville, puis pars à l'est.",
  undead: "Zeppelin de Fossoyeuse à Orgrimmar, puis traverse Durotar vers l'ouest.",
};

/** Les Tarides : premier grand passage pour presque tous, second pour les Réprouvés. */
const barrens = (race, from, to) => ({
  from, to, scene: 'wheat', zone: 'Les Tarides', en: 'The Barrens',
  base: "Bases : la Croisée, puis Cabestan et le Camp Taurajo. 88 quêtes Horde, la zone la plus fournie du début.",
  via: ARRIVAL[race] || "Depuis Durotar, traverse le pont vers l'ouest.",
  todo: [
    ...(race === 'skyborne' ? [['z-3', "Finis ce qu'il te reste sur l'île de Zéphras avant de rejoindre la Horde. La " +
      "quête Exploring the Horde t'enverra ensuite chez Sylvanas, à Fossoyeuse."]] : []),
    ['h-tar1', "Prends les trois points de vol : la Croisée, Cabestan et le Camp Taurajo."],
    ['h-tar2', "Boucle les quêtes de la Croisée, puis celles de Cabestan et du Camp Taurajo."],
    ['h-rfc', "Ramasse les quêtes du Gouffre de Ragefeu dans les trois capitales, puis fais-le vers 15 ou 16."],
    ['h-wc1', "En passant à l'oasis Luxuriante (46,0 / 35,7), prends les quêtes de Nalpak et d'Ebru pour les " +
      "Cavernes des Lamentations."],
  ],
});

const silverpine = (race, from, to) => ({
  from, to, scene: 'lake', zone: 'Forêt des Pins argentés', en: 'Silverpine Forest',
  base: "Base : le Sépulcre. 41 quêtes Horde dans la zone.",
  via: race === 'undead' ? "Depuis Tirisfal, prends la route du sud."
    : "Zeppelin d'Orgrimmar à Fossoyeuse, puis la route du sud.",
  todo: [
    ['h-pin1', "Prends le point de vol du Sépulcre et fais les quêtes du village."],
    ['h-lor', "Ramasse les quêtes des Ruines de Lordaeron à Fossoyeuse, à Brill et dans la forêt, puis fais le " +
      "donjon avant le niveau 20 : c'est le plus rentable de cette tranche."],
    ...(race === 'undead' ? [] : [['h-pin2', "Au retour, garde les quêtes des Tarides de niveau 18 à 20 : elles sont " +
      "sur le chemin des Serres-Rocheuses."]]),
  ],
});

/** Du niveau 19 au niveau 60, tout le monde suit la même route. */
const COMMON = [
  { from: 19, to: 21, scene: 'highland', zone: 'Les Serres-Rocheuses', en: 'Stonetalon Mountains',
    base: "Base : la retraite de Roche-Soleil. 46 quêtes Horde dans la zone.", via: "Par l'ouest des Tarides.",
    todo: [
      ['h-ser1', "Prends le point de vol de la retraite de Roche-Soleil."],
      ['h-ser2', "En chemin, finis les quêtes des Tarides de niveau 18 à 20."],
      ['h-wc2', "Fais les Cavernes des Lamentations avec leurs sept quêtes."],
    ] },
  { from: 22, to: 24, scene: 'hyjal', zone: 'Orneval', en: 'Ashenvale',
    base: "Bases : le poste de Bois-brisé, puis l'avant-poste de Zoram'gar. 66 quêtes Horde.",
    via: "Par le nord des Tarides.",
    todo: [
      ['h-orn1', "Prends les deux points de vol : Bois-brisé et Zoram'gar."],
      ['h-orn2', "À Zoram'gar, fais la quête de Je'neu Sancrea : elle ouvre celles des Profondeurs de Brassenoire."],
      ['h-omb', "Si tu passes près du Sépulcre, prends les quêtes du Donjon d'Ombrecroc."],
    ] },
  { from: 25, to: 27, scene: 'red', zone: 'Mille pointes', en: 'Thousand Needles',
    base: "Base : le poste de Librevent. 60 quêtes Horde dans la zone.",
    via: "Par le sud des Tarides, puis le grand élévateur.",
    todo: [
      ['h-mil1', "Prends le point de vol du poste de Librevent."],
      ['h-mil2', "Fais les quêtes du poste, puis celles des Salines."],
      ['h-mil3', "Le Kraal de Tranchebauge est juste au nord : ramasse ses quêtes en ville avant d'y aller."],
    ] },
  { from: 28, to: 31, scene: 'meadow', zone: 'Hautebrande et Alterac', en: 'Hillsbrad Foothills, Alterac Mountains',
    base: "Base : Moulin-de-Tarren. 51 quêtes Horde rien qu'à Hautebrande.",
    via: "Vole au Sépulcre ou à Fossoyeuse, puis pars vers l'est.",
    todo: [
      ['h-hau1', "Prends le point de vol de Moulin-de-Tarren."],
      ['h-hau2', "Pousse jusqu'à Trépas-d'Orgrim, en Arathi : Zaruk donne Dragonmaw Rumors, qui ouvre une quête " +
        "d'Excavations."],
      ['h-cle', "Niveau 30 : la chaîne de Magus Wordeen, à Moulin-de-Tarren, donne la clé des égouts de Dalaran."],
      ['h-dal', "Prends aussi les quêtes de Dalaran chez Melisara, à Moulin-de-Tarren, et chez Dr. Martin Felben, à " +
        "Fossoyeuse."],
    ],
    warn: "Dehors, les gardes de Dalaran attaquent la Horde depuis la mi-octobre. Le donjon, lui, reste ouvert." },
  { from: 32, to: 35, scene: 'jungle', zone: 'Vallée de Strangleronce', en: 'Stranglethorn Vale',
    base: "Bases : le campement Grom'gol, puis Baie-du-Butin.",
      via: "Zeppelin d'Orgrimmar ou de Fossoyeuse à Grom'gol.",
    todo: [
      ['h-str1', "Prends les deux points de vol : Grom'gol et Baie-du-Butin."],
      ['h-str2', "S'il te reste Dalaran à faire, c'est le dernier bon moment."],
      ['h-str3', "À Grom'gol, commence Foes Beneath the Waves et la chaîne de Kin'weelay : elles mènent à la cité " +
        "Submergée."],
      ['h-str4', "À Baie-du-Butin, prends Sel-augures véreux chez Krazek, pour le même donjon."],
      ['h-str5', "Reste ici tant que tu as des quêtes à ton niveau."],
    ] },
  { from: 36, to: 37, scene: 'moor', zone: 'Hautes-terres arathies', en: 'Arathi Highlands',
    base: "Base : Trépas-d'Orgrim.", via: "En vol depuis Moulin-de-Tarren, ou à pied par l'est de Hautebrande.",
    todo: [
      ['h-ara1', "Prends le point de vol de Trépas-d'Orgrim et fais les quêtes de la base."],
      ['h-mon1', "Ramasse les quêtes du Monastère écarlate à Fossoyeuse et aux Pitons-du-Tonnerre, puis fais toutes " +
        "les ailes."],
      ['h-or', "Mets 100 po de côté : c'est le prix de la monte au niveau 40."],
    ] },
  { from: 38, to: 40, scene: 'plague', zone: "Désolace, puis Shen'dralas", en: "Desolace, Shen'dralas",
    base: "Base : Proie-de-l'Ombre. Shen'dralas n'a ni ville ni point de vol.",
    via: "Par le sud-ouest des Serres-Rocheuses.",
    todo: [
      ['h-des1', "Prends le point de vol de Proie-de-l'Ombre."],
      ['h-des2', "Monte à Amical auprès d'un clan centaure : la chaîne descend par Valley of Bones jusqu'à " +
        "Shen'dralas."],
      ['h-monte', "Niveau 40 : apprends la monte, première monture comprise."],
      ['h-des3', "Fais la cité Submergée et les Souilles de Tranchebauge avant de quitter la tranche."],
    ] },
  { from: 41, to: 43, scene: 'river', zone: 'Rives Claires', en: 'Riverglades',
    base: "Base : Rog'mar. Une des zones les plus fournies en quêtes.",
    via: "Bateau de Steamwheedle Port, en Tanaris, à Powderfuse Port.",
    todo: [
      ['h-riv1', "Prends le point de vol de Rog'mar."],
      ['h-riv2', "Kreza Darkthorn et Krom'rosh, à Rog'mar : leurs quêtes mènent au Bastion Krol'dok."],
    ] },
  { from: 44, to: 45, scene: 'marsh', zone: "Âprefange et Terres ingrates", en: 'Dustwallow Marsh, Badlands',
    base: "Bases : Mur-de-Fougères, puis Kargath.",
    via: "Âprefange par le sud des Tarides. Les Terres ingrates à pied depuis Arathi, par Les Paluns et le Loch " +
      "Modan.",
    todo: [
      ['h-apr1', "Prends les deux points de vol. En Âprefange, la Horde a plus de quêtes que l'Alliance."],
      ['h-uld', "Uldaman : passe voir Rigglefuzz, Theldurin et Jarkal, dans les Terres ingrates, avant d'entrer."],
    ],
    warn: "En panne de quêtes ? Pierrêche, dans le marais des Chagrins." },
  { from: 46, to: 48, scene: 'desert', zone: 'Tanaris et Féralas', en: 'Tanaris, Feralas',
    base: "Bases : Gadgetzan, puis le Camp Mojache.", via: "Tanaris par le sud de Mille pointes, Féralas par l'ouest.",
    todo: [
      ['h-tan1', "Prends les deux points de vol : Gadgetzan et le Camp Mojache."],
      ['h-zf', "Prends les quêtes de Zul'Farrak dans Tanaris, puis fais le donjon."],
    ] },
  { from: 49, to: 50, scene: 'highland', zone: 'Hinterlands et Gorge des Vents brûlants',
    en: 'The Hinterlands, Searing Gorge', base: "Bases : le village des Vengebroches, puis Kargath.",
    via: "Les Hinterlands depuis Hautebrande, la gorge depuis les Terres ingrates.",
    todo: [
      ['h-hin1', "Prends le point de vol des Vengebroches, sur la côte est."],
      ['h-mar', "Prends les quêtes de Maraudon à Désolace et à Orgrimmar, puis fais le donjon."],
    ] },
  { from: 51, to: 52, scene: 'crater', zone: "Un'Goro et Azshara", en: "Un'Goro Crater, Azshara",
    base: "Bases : le refuge des Marshal, puis Valormok.",
    via: "Un'Goro par le sud-ouest de Tanaris, Azshara par l'est d'Orneval.",
    todo: [
      ['h-ung1', "Prends les deux points de vol."],
      ['h-alc', "Prison d'Alcaz, au large du marécage d'Âprefange."],
    ] },
  { from: 53, to: 54, scene: 'fel', zone: 'Gangrebois, Steppes ardentes, Terres foudroyées',
    en: 'Felwood, Burning Steppes, Blasted Lands', base: "Bases : le poste de la Vénéneuse, puis la corniche des " +
      "Flammes.",
    via: "Commence par Gangrebois, au nord d'Orneval.",
    todo: [
      ['h-gru', "Gangrebois : monte à Neutre auprès des Grumegueules, deux quêtes de donjon l'exigent à 55."],
      ['h-roc', "Kargath et Steppes ardentes : ramasse les quêtes de Rochenoire, puis fais les Profondeurs."],
    ] },
  { from: 55, to: 56, scene: 'plague', zone: "Maleterres ou Berceau-de-l'Hiver", en: 'Plaguelands, Winterspring',
    base: "Bases : The Bulwark pour les Maleterres, Long-guet pour Berceau-de-l'Hiver.",
    via: "Maleterres par l'est de Tirisfal, Berceau-de-l'Hiver par le tunnel des Grumegueules.",
    todo: [
      ['h-cho', "Choisis une seule des deux zones : Maleterres pour Stratholme et Scholomance, Berceau-de-l'Hiver " +
        "pour être près d'Hyjal."],
      ['h-noi', "Azshara : prends les quêtes d'Ogtinc et d'Ekkal, puis fais le Repaire des Noiregueules."],
    ] },
  { from: 57, to: 59, scene: 'hyjal', zone: 'Mont Hyjal', en: 'Mount Hyjal',
    base: "102 quêtes relevées, toutes de niveau 56 à 60.", via: "Long-guet, puis plein sud par Darkwhisper Gorge.",
    todo: [
      ['h-hyj', "Active les points de vol dès que tu les croises."],
      ['h-pic', "Ramasse les quêtes du pic Rochenoire à Kargath et aux Steppes ardentes, puis fais le Bas du pic."],
    ],
    warn: "La gorge est gardée par des élites de niveau 59 à 60." },
  { from: 60, to: 60, scene: 'forge', zone: 'Niveau 60, bravo', en: 'Fin du leveling',
    base: "La montée est finie.", via: "",
    todo: [
      ['h-raid', "Raids ouverts : le Repaire d'Onyxia, le Sommet d'Hyjal et Les profondeurs des Saisons."],
    ] },
];

/** La route d'une race de la Horde. Les Réprouvés font les Pins argentés avant les Tarides, les autres l'inverse. */
export function hordeSteps(race) {
  const start = STARTS[race] || STARTS.orc;
  const next = start.at(-1).to + 1;
  const middle = race === 'undead'
    ? [silverpine(race, next, 15), barrens(race, 16, 18)]
    : [barrens(race, next, 15), silverpine(race, 16, 18)];
  return [...start, ...middle, ...COMMON];
}

/** Donjons conseillés, comme DUNGEONS de lib/leveling.js. `about` : XP additionnée quête par quête, à vérifier. */
export const HORDE_DUNGEONS = [
  { id: 389, from: 15, to: 16, quests: 5, xp: 12750, entrance: "Entrée dans la Faille de l'Ombre, à Orgrimmar.",
    pickup: [
    "Pitons-du-Tonnerre : Rahauro donne deux quêtes",
    "Orgrimmar : Thrall (Hidden Enemies), puis Slaying the Beast dans la Faille de l'Ombre",
    "Fossoyeuse : Varimathras (The Power to Destroy...)"] },
  { id: 2999, from: 16, to: 18, quests: 6, xp: 28150,
    entrance: "Entrée dans les ruines, au-dessus de Fossoyeuse.", pickup: [
      "Fossoyeuse : Morbin Lightbane (Light's Justice) et Theodore Griffs (The New Plague, après A Deadly Recipe)",
      "Brill : Deathguard Kristof (The Wrath of Rath'mael, après Rearguard Patrol)",
      "Pins argentés : Tabitha Heartweaver (A Frightened Request)",
      "Les deux autres se prennent à l'intérieur"] },
  { id: 43, from: 19, to: 22, quests: 7, xp: 25150, entrance: "Entrée à l'oasis Luxuriante, dans les Tarides.",
    pickup: [
    "Juste au-dessus de l'entrée (46,0 / 35,7) : Nalpak et Ebru",
    "Cabestan : Mebok Mizzyrix (Smart Drinks, après Raptor Horns) et Bigglefuzz (Trouble at the Docks)",
    "Pitons-du-Tonnerre : Nara Crin-Sauvage (Leaders of the Fang) et l'apothicaire Zamah (Serpentbloom)",
    "La dernière se ramasse à l'intérieur (The Glowing Shard)"] },
  { id: 33, from: 23, to: 25, quests: 3, xp: 19800, optional: true,
    entrance: "Entrée au sud de la forêt des Pins argentés.", pickup: [
      "Le Sépulcre : Hadrec (Deathstalkers in Shadowfang) et Dalar (Arugal Must Die)",
      "Fossoyeuse : Bel'dugur (The Book of Ur)"] },
  { id: 48, from: 25, to: 27, quests: 5, xp: 23750, optional: true,
    entrance: "Entrée sur la grève de Zoram, en Orneval.", pickup: [
      "Avant-poste de Zoram'gar : Je'neu Sancrea (The Essence of Aku'Mai, puis Amongst the Ruins)",
      "Les autres se prennent à l'intérieur"] },
  { id: 2998, from: 28, to: 30, quests: 4, xp: 15850,
    entrance: "Entrée au-dessus de l'excavation de Whelgar, Les Paluns.", pickup: [
      "Orgrimmar : Borstan (Changing Tastes)",
      "Trépas-d'Orgrim, en Arathi : Zaruk (Dragonmaw Rumors), qui ouvre Open the Maw devant l'entrée",
      "La dernière se ramasse sur le Gardien des reliques"] },
  { id: 47, from: 29, to: 33, quests: 4, xp: 27700, optional: true, about: true,
    entrance: "Entrée au sud des Tarides, près de Mille pointes.", pickup: [
      "Pitons-du-Tonnerre : Auld Stonespire (A Vengeful Fate)",
      "Fossoyeuse : Faranell (Going, Going, Guano)",
      "Cabestan : Mebok Mizzyrix (Blueleaf Tubers)",
      "À l'intérieur : Willix the Importer, une escorte"] },
  { id: 2959, from: 30, to: 33, quests: 4, xp: 37600,
    entrance: "Entrée par les égouts de Dalaran : la porte de la Horde serait côté Pins argentés, à vérifier sur " +
      "place. Il te faut la clé, donnée par la chaîne de Magus Wordeen à Moulin-de-Tarren.", pickup: [
      "Moulin-de-Tarren : Melisara (The Grave Knight)",
      "Fossoyeuse : Dr. Martin Felben (Source of Power)",
      "Devant les égouts : l'image de l'archimage Modera (Heart of Disruption) et Rexxie Copperclutch"] },
  { id: 90, from: 32, to: 34, quests: 5, xp: 27600, optional: true, entrance: "Entrée à l'ouest de Dun Morogh.",
    pickup: [
    "Orgrimmar : Nogg (Rig Wars)",
    "Le reste se prend à l'intérieur, dont l'anneau crasseux"] },
  { id: 189, from: 34, to: 38, quests: 5, xp: 29750, entrance: "Entrée au nord-est des clairières de Tirisfal.",
    pickup: [
    "Fossoyeuse : Varimathras (Into the Scarlet Monastery) et Faranell (Hearts of Zeal, après Going, Going, Guano)",
    "Pitons-du-Tonnerre : Sage Truthseeker (Compendium of the Fallen)",
    "À l'intérieur, aile du Cimetière : Vorrel Sengutz"] },
  { id: 2970, from: 38, to: 40, quests: 5, xp: 47650,
    entrance: "Entrée sous l'eau, à l'ouest de Grom'gol, au large de Strangleronce.", pickup: [
      "Baie-du-Butin : Krazek (Sel-augures véreux)",
      "Grom'gol : Kin'weelay (La cité Submergée, au bout de sa chaîne)",
      "Grom'gol : The Only Good Brinescale, après Foes Beneath the Waves"] },
  { id: 129, from: 38, to: 41, quests: 7, xp: 48800, about: true,
    entrance: "Entrée au sud des Tarides, près de Mille pointes.", pickup: [
      "Fossoyeuse : Varimathras (Une alliance impie) et Andrew Brownell (L'anéantissement)",
      "Mulgore : Sutara Plainstalker (L'œil du Porte-froid)",
      "Près de l'entrée : Myriam Chantelune (L'hôte du mal)",
      "À l'intérieur : Belnistrasz (L'extinction de l'idole)"] },
  { id: 3039, from: 41, to: 44, quests: 5, xp: 37350, about: true, entrance: "Entrée dans les Rives Claires.",
    pickup: [
    "Rog'mar : Kreza Darkthorn (Ingrédients clés) et Krom'rosh (Œil de Mugg)",
    "Une se ramasse à l'intérieur (Moulage krol'dok)"] },
  { id: 70, from: 43, to: 46, quests: 9, xp: 35600, about: true, entrance: "Entrée au nord des Terres ingrates.",
    pickup: [
    "Terres ingrates : Rigglefuzz, Theldurin et Jarkal",
    "Fossoyeuse : Patrick Garrett (Des Trésors à recouvrer)",
    "Orgrimmar : Dran Droffers (Réparer le Collier)"] },
  { id: 209, from: 46, to: 48, quests: 8, xp: 46500, about: true, entrance: "Entrée au nord de Tanaris.", pickup: [
    "Tanaris : Tran'rek, Trenton Martelume et Bilgewhizzle",
    "Âprefange : Tabetha (La tiare des abysses)",
    "Mille pointes : Wizzle Brassbolts (Gahz'rilla)",
    "Fossoyeuse : Owen Thadd (Un cours d'écriture)"] },
  { id: 349, from: 48, to: 50, quests: 10, xp: 63700, about: true, entrance: "Entrée à Désolace.", pickup: [
    "Désolace : le Paria centaure, Willow, Cavindra, Vark Balafre-Glorieuse et Selendra",
    "Orgrimmar : Uthel'nay (Fragments d'Ombréclat)"] },
  { id: 2994, from: 50, to: 53, quests: 5, xp: 36200, about: true,
    entrance: "Entrée sur l'île d'Alcaz, au large du marécage d'Âprefange.", pickup: [
      "Les donneurs de quêtes ne sont pas encore tous confirmés : vérifie-les avant de partir"] },
  { id: 109, from: 51, to: 53, quests: 5, xp: 31350, about: true, optional: true,
    entrance: "Entrée au bassin des larmes, marais des Chagrins.", pickup: [
      "Hinterlands : un exilé atal'ai (Jammal'an le Prophète)",
      "Tanaris : Marvon Chercherivet et Yeh'kinya",
      "Pierrêche : Fel'zerul"] },
  { id: 230, from: 53, to: 56, quests: 17, xp: 114150, about: true, entrance: "Entrée au mont Rochenoire.", pickup: [
    "Kargath : Goretooth, Vivian Lagrave et les avis de recherche",
    "Steppes ardentes : Maxwort Uberbrille, Cyrus Therepentous et Yuka Fermevanne",
    "Orgrimmar : Thrall, pour la chaîne de la princesse"] },
  { id: 2974, from: 55, to: 58, quests: 8, xp: 89360, about: true,
    entrance: "Entrée derrière la porte des furbolgs, au nord d'Azshara.", pickup: [
      "Azshara : Ogtinc, Ekkal et Jediga",
      "Deux quêtes demandent d'être Neutre auprès des Grumegueules"] },
  { id: 229, from: 57, to: 60, quests: 16, xp: 122600, about: true, note: "Bas du pic",
    entrance: "Entrée au mont Rochenoire.", pickup: [
      "Kargath : Goretooth et Galamav",
      "Steppes ardentes : Kibler, John le Loqueteux et Brikolette Toutevapeur",
      "Les autres se prennent à l'intérieur"] },
  { id: 3001, from: 58, to: 60, entrance: "Entrée sur les hauteurs du cratère d'Un'Goro.", pickup: [
    "Donjon de fin de leveling, surtout pour l'équipement"] },
];

/** À-côtés de la Horde : sacs gratuits surtout. `race` et `professions` limitent à qui l'entrée s'adresse. */
export const HORDE_EXTRAS = [
  { id: 'v-orgri', from: 1, to: 60, veil: true, name: "Cadeaux du 25 décembre", text: "Sous le sapin d'Orgrimmar, " +
    "jusqu'au 2 janvier. Deux dès le niveau 1, un de plus au niveau 10, un compagnon au niveau 20. Chaque perso a " +
    "les siens." },
  { id: 'hb-brill', from: 4, to: 12, race: ['undead'], name: "Sac gratuit de 6 places", text: "Brill : Bartholomew " +
    "(58,5 / 51,4) veut six branches sèches, ramassées au sud-ouest (57,1 / 53,2), à livrer à Eleanor Shackleton " +
    "(57,3 / 55,5)." },
  { id: 'hb-zeph', from: 4, to: 12, race: ['skyborne'], name: "Sac gratuit de 6 places",
    text: "Zéphras : Indari Sunseam (44,7 / 44,5) veut dix peaux de prideclaw." },
  { id: 'hb-duro', from: 4, to: 12, race: ['orc', 'troll'], name: "Sac gratuit de 6 places",
    text: "Durotar : Furl Scornbrow (49,9 / 40,4) veut huit chutes de toile." },
  { id: 'hb-cab', from: 9, to: 20, name: "Sac gratuit de 8 places", text: "Cabestan : Wrenix the Wretched (63,1 / " +
    "36,3) veut cinq lots de pièces, pris au camp de pirates plus au sud (61,8 / 46,2)." },
  { id: 'hb-dev', from: 13, to: 24, name: "Sac gratuit de 10 places",
    text: "Cavernes des Lamentations : Nalpak (46,0 / 35,7) veut vingt peaux de déviant, à ramasser dans le donjon." },
  { id: 'hb-soie', from: 23, to: 38, name: "Sac gratuit de 12 places", text: "Nord-ouest de Mulgore : Yorn Grimtotem " +
    "(32,5 / 20,1) veut trois fils de soie cristallisée, sur les araignées du cimetière. Tu peux aussi choisir un " +
    "sac à composants de 10 places." },
  { id: 'hb-disques', from: 43, to: 50, name: "Autre sac de 14 places",
    text: "Uldaman : la suite des Disques de platine, à terminer aux Pitons-du-Tonnerre." },
  { id: 'hb-hyjal', from: 57, to: 60, name: "Sac de 18 places", text: "Hyjal : Dala Fairmaw (21,0 / 78,5) le vend 15 " +
    "perles tribales Mort-bois, une fois Honoré auprès de Barkskin Burrow." },
];

/** Livres de bibliothèque à portée de la Horde ; `from` : niveau auquel le détour devient raisonnable. */
export const HORDE_LIBRARY = {
  turnIn: "Rends-les à Owen Thadd, quartier de la Magie à Fossoyeuse (74,0 / 32,4). Au dixième tu choisis un " +
    "collier, au vingtième, dès le niveau 20, un anneau.",
  books: [
    { id: 'hl-brill', from: 6, text: "Brill, chez l'alchimiste, étagère près de Johaan (59,5 / 52,3)." },
    { id: 'hl-orgri', from: 8, text: "Orgrimmar, vallée des Esprits, tablette devant le Darkbriar Lodge (38,7 / " +
      "78,4)." },
    { id: 'hl-cab', from: 10, text: "Cabestan, à côté de Gazlowe (62,7 / 36,3)." },
    { id: 'hl-sep', from: 10, text: "Le Sépulcre, sur une table dans la tombe (43,4 / 41,2)." },
    { id: 'hl-boue', from: 14, text: "Tarides, Sludge Fen, salle de contrôle de la plateforme (56,3 / 8,8)." },
    { id: 'hl-ambre', from: 16, text: "Pins argentés, Moulin d'Ambre, étagère de la grande salle (63,5 / 63,1)." },
    { id: 'hl-brume', from: 17, text: "Cavernes des Lamentations, avant le donjon (52,8 / 54,7)." },
    { id: 'hl-totem', from: 19, text: "Serres-Rocheuses, poste Grimtotem, sur un tonneau (74,4 / 85,7)." },
    { id: 'hl-whel', from: 26, text: "Les Paluns, urne au plus bas du site de Whelgar (33,6 / 47,9)." },
    { id: 'hl-pic', from: 30, text: "Mille pointes, Darkcloud Pinnacle (34,0 / 40,0). Monte depuis 31,0 / 37,0." },
    { id: 'hl-stv', from: 33, text: "Strangleronce, mine de Crystalvein, plateforme de droite (41,5 / 50,8)." },
    { id: 'hl-ara', from: 36, text: "Arathi, devant une tente de Witherbark (73,0 / 65,0). Des trolls autour." },
    { id: 'hl-alt', from: 38, text: "Alterac, Gallows' Corner (48,5 / 57,6). Un ogre de niveau 40 dans la pièce." },
    { id: 'hl-deso', from: 38, text: "Désolace, forteresse de Thunder Axe (55,1 / 26,2). Salle pleine de lanceurs de " +
      "sorts." },
    { id: 'hl-apre', from: 40, text: "Âprefange, bord est du camp de murlocs de Witch Hill (57,0 / 21,0)." },
    { id: 'hl-ing', from: 41, text: "Terres ingrates, crypte au-dessus du camp de nains (57,0 / 39,0)." },
  ],
};

/** Sac de couchage douillet, dans l'ordre le plus court pour la Horde : le début se fait dans les Tarides. */
export const HORDE_SLEEPING_BAG = [
  ['d-1', "Tarides, au sud du Camp Taurajo (46 / 74) : clique sur les restes du camp brûlé."],
  ['d-2', "Marche de l'Ouest, ferme d'Alexston (37 / 50) : trouve le second camp. Contourne la colline des " +
    "Sentinelles."],
  ['d-3', "Serres-Rocheuses (40,6 / 52,4) : clique sur la litière de poche. Tu reçois le sac de 12 places. Prends " +
    "Décaniller."],
  ['d-4', "Serres-Rocheuses (39,6 / 49,8) : saute jusqu'au monticule de terre, au nord. Prends Travail humide."],
  ['d-5', "Loch Modan, sur le barrage (49,4 / 12,9) : clique sur la figurine d'aigle. Prends Le poing de l'aigle."],
  ['d-6', "Mur de Thoradin, côté Hautebrande (87,3 / 49,6) : grimpe par la charrette, clique sur le sac de messager, " +
    "puis ouvre la besace juste dessous."],
];
