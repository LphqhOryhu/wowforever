// Route de leveling de l'Alliance, du niveau 1 au niveau 60, écrite pour un mage gnome herboriste et mineur.
// Zones, tâches, donjons conseillés et à-côtés sont relevés à la main sur des guides de joueurs (page « Sources »).
// Les noms de donjons, d'objets et de talents, eux, viennent des données du site. La route de la Horde est dans
// lib/horde.js ; lib/route.js assemble celle d'un personnage donné.
import { dropChance, rankSlot, SLOTS, sourcesFor } from './gear.js';
import { MAX_LEVEL } from './talents.js';

/**
 * Étapes de la route. `scene` : décor de la bannière (views/landscape.js). `todo` : [identifiant, texte] ; les
 * identifiants sont gardés dans le navigateur avec les cases cochées, ne les renomme pas.
 */
export const STEPS = [
  { from: 1, to: 5, scene: 'snow', zone: 'Vallée des Frigères', en: 'Coldridge Valley',
    base: "Base : Courbenclume, au sud-ouest de Dun Morogh.", via: "C'est ta zone de départ.",
    todo: [
      ['dep1', "Enchaîne les quêtes autour de Courbenclume."],
      ['sac', "Fais Grund et Gozwin (Grund Drokda) : la quête donne un sac gratuit."],
      ['dep2', "Vers le niveau 5 ou 6, prends le tunnel vers Kharanos."],
    ] },
  { from: 6, to: 7, scene: 'snow', zone: 'Kharanos', en: 'Kharanos, Dun Morogh',
    base: "Base : l'auberge de Kharanos (47,4 / 52,5), au pied de Forgefer.",
    via: "Sors de la Vallée des Frigères par le tunnel, puis suis la route.",
    todo: [
      ['sac', "Avant de partir : Grund et Gozwin, dans la Vallée des Frigères. La quête donne un sac gratuit."],
      ['senir', "Rends ton rapport à Senir Whitebeard (46,7 / 53,8) et lie ta pierre de foyer à l'auberge."],
      ['mage6', "Maître mage : Magis Sparkmantle (47,5 / 52,1). Apprends tes sorts de niveau 6."],
      ['khar', "Prends toutes les quêtes du village et du dépôt de Steelgrill (50,0 / 49,1)."],
      ['camp', "Eric Brighthammer (46,7 / 53,9) : prends Introduction au camping pour l'herboristerie, à rendre à " +
        "Forgefer. Celle du minage s'ouvre dès le niveau 4."],
      ['forge6', "Détour par Forgefer : point de vol (55,9 / 47,8), puis hôtel des ventes pour vendre ta récolte et " +
        "acheter ta première baguette."],
      ['antre', "Niveau 7 : L'antre Gris (40 / 48) pour les wendigos, puis la caisse de munitions (44,1 / 57,0)."],
    ],
    warn: "À éviter seul : Vagash (62,6 / 46,0) et Old Icebeard (38,5 / 54,2), deux élites de niveau 11." },
  { from: 8, to: 9, scene: 'snow', zone: 'Ouest de Dun Morogh', en: 'Brewnall Village, Frostmane Hold',
    base: "Base : Brewnall (30,2 / 45,6), avec retours à Kharanos.", via: "Depuis Kharanos, pars vers l'ouest.",
    todo: [
      ['mage8', "Repasse voir Magis Sparkmantle : Métamorphose arrive au niveau 8."],
      ['pin', "Misty Pine Refuge (57,7 / 45,0) : Father Gavin a quatre quêtes ajoutées par Forever."],
      ['brew', "Brewnall : prends les quêtes de Rejold Barleybrew."],
      ['lepre', "Dans la même boucle : Shimmer Ridge (41 / 42) et les gnomes lépreux (27,6 / 36,4)."],
      ['frost', "Niveau 9 : Le repaire des Frostmane (24 / 51). La grotte est pleine, attire un troll à la fois."],
      ['rapport', "Monte à Forgefer rendre ton rapport à Barin Redstone."],
    ] },
  { from: 10, to: 12, scene: 'snow', zone: 'Est de Dun Morogh, puis Loch Modan', en: "Gol'Bolar Quarry, Loch Modan",
    base: "Base : Forgefer, puis Thelsamar.", via: "Depuis Kharanos, suis la route de l'est.",
    todo: [
      ['mage10', "Passe au maître mage : Nova de givre et ton premier point de talent."],
      ['bink', "Quête de classe : Parler à Bink (salle des Mystères, Forgefer), puis Le Bidulotron de youplala. La " +
        "caisse à outils est dans une hutte près de Gnomeregan (27,7 / 36,4)."],
      ['golb', "Carrière de Gol'Bolar (69,0 / 56,2) : prends toutes les quêtes."],
      ['pilote', "Vers la porte est : Pilot Hammerfoot (83,9 / 39,2), puis tue Mangeclaw (78,3 / 37,8)."],
      ['thel', "Entre à Loch Modan et prends le point de vol de Thelsamar (33,9 / 50,9)."],
    ],
    warn: "Protection du troupeau (Vagash, élite) : seulement à deux." },
  { from: 13, to: 15, scene: 'lake', zone: 'Loch Modan', en: 'Loch Modan',
    base: "Base : Thelsamar. 48 quêtes Alliance dans la zone.",
    via: "Par la porte est de Dun Morogh, ou en vol depuis Forgefer.",
    todo: [
      ['loch1', "Fais les quêtes de Thelsamar, puis la tour de garde du sud (23,2 / 73,7)."],
      ['thanes', "Dès 13 ou 14 : ramasse les quêtes de la salle des Thanes, puis lance le donjon."],
      ['lin', "Mets 10 étoffes de lin de côté pour ta robe de niveau 15."],
      ['robe15', "Niveau 15 : commence la robe de classe chez ton maître mage. Elle passe par Hurlevent, puis " +
        "revient à Loch Modan."],
    ],
    warn: "Grawmug est une quête de groupe : garde-la pour le niveau 17." },
  { from: 16, to: 18, scene: 'wheat', zone: "Marche de l'Ouest", en: 'Westfall',
    base: "Base : colline des Sentinelles. 54 quêtes Alliance.",
    via: "Tram de Forgefer à Hurlevent, puis plein ouest.",
    todo: [
      ['west1', "Prends le point de vol de la colline des Sentinelles."],
      ['defias', "Suis la chaîne La Confrérie défias chez Gryan Roidemantel : elle mène aux Mortemines."],
      ['shoni', "À Hurlevent, prends Assaut souterrain chez Shoni la Silencieuse."],
      ['dodo', "En option : commence le Sac de couchage douillet. Les six étapes sont plus bas."],
    ] },
  { from: 19, to: 22, scene: 'red', zone: 'Les Carmines', en: 'Redridge Mountains',
    base: "Base : Comté-du-Lac. 42 quêtes Alliance.", via: "À l'est de la forêt d'Elwynn.",
    todo: [
      ['carm1', "Prends le point de vol de Comté-du-Lac."],
      ['mines', "Boucle les Mortemines si ce n'est pas encore fait."],
      ['mage20', "Niveau 20 : gros passage au maître mage, avec Transfert, Blizzard, Évocation et les " +
        "téléportations."],
      ['livre', "Repasse voir Garion Wendell, à la tour des mages de Hurlevent, avec tes livres de bibliothèque."],
      ['berton', "Niveau 22 : prends Ce qui se passait ailleurs… (Garde Berton) pour la Prison."],
    ] },
  { from: 23, to: 25, scene: 'night', zone: 'Bois de la Pénombre', en: 'Duskwood',
    base: "Base : Sombre-comté. 76 quêtes Alliance.", via: "Au sud-ouest des Carmines.",
    todo: [
      ['pen1', "Prends le point de vol de Sombre-comté."],
      ['crime', "Prends Crime et Châtiments (Conseiller Millstipe) pour la Prison."],
      ['thelw', "À Hurlevent, prends les quêtes de Gardien Thelwater et de Nikova Raskol."],
      ['prison', "Fais la Prison vers 24 ou 25."],
    ] },
  { from: 26, to: 29, scene: 'marsh', zone: 'Les Paluns', en: 'Wetlands',
    base: "Base : Port de Menethil. 67 quêtes Alliance.", via: "Vole à Thelsamar, puis monte au nord.",
    todo: [
      ['astral', "Avant de quitter le sud : récupère le traité d'Ur (tour d'Ilgalar, Les Carmines) et 8 soies " +
        "d'araignée (Bois de la Pénombre) pour ta robe de niveau 26."],
      ['pal1', "Prends le point de vol de Port de Menethil."],
      ['rethiel', "Termine la chaîne de Rethiel le Gouverneur vert : elle ouvre la suite d'Excavations."],
      ['fouilles', "À Menethil, prends les quêtes de James Halloran et de Caitlin Grassman, puis fais Excavations."],
    ] },
  { from: 30, to: 32, scene: 'meadow', zone: 'Contreforts de Hautebrande', en: 'Hillsbrad Foothills',
    base: "Base : Austrivage. Seulement 17 quêtes Alliance.", via: "Bateau depuis Port de Menethil.",
    todo: [
      ['aus1', "Prends le point de vol d'Austrivage et l'harmonisation pour Dalaran."],
      ['gnom', "Ramasse les quêtes de Gnomeregan à Forgefer avant d'y aller."],
      ['dala', "Prends les deux quêtes de Dalaran à Hurlevent (Andromath et Shylamiir)."],
      ['dibbs', "Prends les quêtes du Maître des traditions Dibbs : elles servent pour la cité Submergée."],
    ] },
  { from: 33, to: 36, scene: 'jungle', zone: 'Vallée de Strangleronce', en: 'Stranglethorn Vale',
    base: "Base : Baie-du-Butin. 146 quêtes Alliance, la zone la plus fournie de ta route.",
    via: "Vole à Sombre-comté, puis descends plein sud.",
    todo: [
      ['stv1', "Prends le point de vol de Baie-du-Butin."],
      ['krazek', "Prends Sel-augures véreux chez Krazek, à Baie-du-Butin, pour la cité Submergée."],
      ['doan', "Niveau 34 : bibliothèque du Monastère écarlate, pour le Bâtonnet d'illusion et le livre de ta " +
        "baguette de classe."],
      ['celeste1', "Niveau 35 : ton maître mage t'envoie chez Tabetha. Accepte, c'est le début du Bâton céleste."],
      ['stv2', "Reste ici tant que tu as des quêtes à ton niveau."],
    ] },
  { from: 37, to: 39, scene: 'moor', zone: 'Hautes-terres arathies et Désolace', en: 'Arathi Highlands, Desolace',
    base: "Bases : Refuge de l'Ornière, puis Combe de Nijel. 91 quêtes Alliance à deux.",
    via: "Arathi : vole à Port de Menethil et traverse le grand pont. Désolace : bateau pour Auberdine, puis les " +
      "Serres-Rocheuses.",
    todo: [
      ['totem', "Arathi : 10 bâtons totems de Witherbark et un jade, pour ta baguette de classe."],
      ['tirth', "Salines, dans Mille pointes : Magus Tirth, même chaîne."],
      ['rituel', "Bibliothèque du Monastère écarlate, en groupe : le livre Rituels du Pouvoir."],
      ['liche', "Souilles de Tranchebauge au niveau 38 : Amnennar donne le meilleur bâton de Givre et une robe."],
      ['orbe', "Désolace : l'orbe infernal, à Mannoroc, pour le Bâton céleste."],
      ['or', "Garde 100 po : c'est le prix de la monte au niveau 40."],
    ] },
  { from: 40, to: 43, scene: 'river', zone: 'Rives Claires', en: 'Riverglades',
    base: "Base : Farholde Keep. 109 quêtes Alliance.",
    via: "Vole à Comté-du-Lac, puis monte au nord et tourne à l'est.",
    todo: [
      ['monture', "Apprends la monte : 100 po, première monture comprise."],
      ['riv1', "Prends le point de vol de Farholde Keep."],
      ['ashe', "Ashe Amberhall, Sergeant Riftan et Demar Brant : leurs quêtes mènent au Bastion Krol'dok."],
      ['uld', "Niveau 43 : Uldaman, pour l'XP et la source d'énergie du Bâton céleste."],
    ],
    warn: "En panne de quêtes ? Shen'dralas, au sud de Désolace, ou les Terres ingrates." },
  { from: 44, to: 47, scene: 'desert', zone: 'Tanaris et Féralas', en: 'Tanaris, Feralas',
    base: "Bases : Gadgetzan, puis Feathermoon. 142 quêtes Alliance à deux.",
    via: "Bateau de Powderfuse Port, dans les Rives Claires, jusqu'à Tanaris.",
    todo: [
      ['tan1', "Prends le point de vol de Gadgetzan."],
      ['celeste2', "Finis le Bâton céleste chez Tabetha : 12 éruptions de mana à tuer contre la montre."],
      ['zfq', "Prends les quêtes de Zul'Farrak dans Tanaris, puis fais le donjon vers 46."],
      ['fer', "Passe à Féralas quand Tanaris se vide."],
    ] },
  { from: 48, to: 49, scene: 'highland', zone: 'Hinterlands et Gorge des Vents brûlants',
    en: 'The Hinterlands, Searing Gorge',
    base: "Bases : Nid-de-l'Aigle et Halte du Thorium. 51 quêtes Alliance à deux.",
    via: "Les Hinterlands depuis Austrivage, la gorge par le mont Rochenoire.",
    todo: [
      ['hin1', "Prends les deux points de vol."],
      ['mara', "Prends les quêtes de Maraudon à Désolace, puis fais le donjon."],
      ['hin2', "Peu de quêtes ici : complète avec Tanaris ou Féralas."],
    ],
    warn: "Au niveau 48, tu as fait la moitié de l'XP totale jusqu'à 60." },
  { from: 50, to: 52, scene: 'crater', zone: "Un'Goro et Azshara", en: "Un'Goro Crater, Azshara",
    base: "Bases : Refuge des Marshal et Halte de Talrendis. 95 quêtes Alliance à deux.",
    via: "Un'Goro par la rampe au sud-ouest de Tanaris, Azshara à l'est d'Astranaar.",
    todo: [
      ['xylem', "Azshara : l'archimage Xylem lance la quête de ta dague de niveau 52."],
      ['morphaz', "Temple englouti : l'éclat de Morphaz, pour la même quête."],
      ['alcaz', "Prison d'Alcaz, au large du marécage d'Âprefange."],
    ] },
  { from: 53, to: 54, scene: 'fel', zone: 'Gangrebois, Steppes ardentes, Terres foudroyées',
    en: 'Felwood, Burning Steppes, Blasted Lands',
    base: "Bases : Talonbranch, Veille de Morgan, Rempart-du-Néant. 131 quêtes Alliance à trois.",
    via: "Commence par Gangrebois, 76 quêtes à lui seul.",
    todo: [
      ['grum', "Gangrebois : monte à Neutre auprès des Grumegueules, deux quêtes de donjon l'exigent à 55."],
      ['ragnar', "Kharanos : Ragnar Thunderbrew donne Hurley Blackbreath, pour Rochenoire."],
      ['brdq', "Steppes ardentes : ramasse les quêtes de Rochenoire, puis fais les Profondeurs."],
    ] },
  { from: 55, to: 56, scene: 'plague', zone: "Maleterres ou Berceau-de-l'Hiver", en: 'Plaguelands, Winterspring',
    base: "Bases : camp du Noroît pour les Maleterres, Long-guet pour Berceau-de-l'Hiver.",
    via: "Maleterres au nord d'Austrivage, Berceau-de-l'Hiver par le tunnel des Grumegueules.",
    todo: [
      ['choix', "Choisis une seule des deux zones : Maleterres pour Stratholme et Scholomance, Berceau-de-l'Hiver " +
        "pour être près d'Hyjal."],
      ['ogtinc', "Azshara : prends les quêtes d'Ogtinc et d'Ekkal."],
      ['noire', "Fais le Repaire des Noiregueules."],
    ] },
  { from: 57, to: 59, scene: 'hyjal', zone: 'Mont Hyjal', en: 'Mount Hyjal',
    base: "Base : Tainted Foothills. 91 quêtes Alliance.",
    via: "Long-guet, puis plein sud par Darkwhisper Gorge.",
    todo: [
      ['hyj1', "Active les deux points de vol : Tainted Foothills et Summit of Eternity."],
      ['sebelia', "Fais la chaîne de courrier de Sebelia : un sac de 18 emplacements gratuit."],
      ['lbrs', "Ramasse les quêtes du pic Rochenoire aux Steppes ardentes, puis fais le Bas du pic."],
    ],
    warn: "La gorge est gardée par des élites de niveau 59 à 60." },
  { from: 60, to: 60, scene: 'forge', zone: 'Niveau 60, bravo', en: 'Fin du leveling',
    base: "La montée est finie.", via: "",
    todo: [
      ['eau', "Hache-tripes : prends la quête de Lorekeeper Lydros avant de tuer Hydrospawn. Elle donne le dernier " +
        "rang d'Invocation d'eau."],
      ['cochon', "Azshara : l'archimage Xylem donne la métamorphose en cochon."],
      ['raid', "Raids ouverts : le Repaire d'Onyxia, le Sommet d'Hyjal et Les profondeurs des Saisons."],
    ] },
];

/** Tâches de la route qui ne concernent que le mage : quêtes de classe, sorts et équipement en tissu. */
export const MAGE_TASKS = new Set(['mage6', 'mage8', 'mage10', 'bink', 'lin', 'robe15', 'mage20', 'astral', 'doan',
  'celeste1', 'totem', 'tirth', 'rituel', 'liche', 'orbe', 'celeste2', 'xylem', 'morphaz', 'eau', 'cochon']);

/** Débuts des races qui ne partent pas de Dun Morogh, à la place des étapes 1 à 12. */
export const OTHER_STARTS = {
  human: { from: 1, to: 12, scene: 'meadow', zone: "Forêt d'Elwynn", en: 'Elwynn Forest',
    base: "Base : Comté-de-l'Or, aux portes de Hurlevent.", via: "C'est ta zone de départ.",
    todo: [
      ['e-1', "Enchaîne les quêtes de ta zone de départ, puis celles de Comté-de-l'Or."],
      ['e-2', "Passe à Hurlevent : point de vol, maîtres de métier et hôtel des ventes."],
      ['e-3', "Vers le niveau 12, prends le tram pour Forgefer, puis la route du Loch Modan."],
    ] },
  nightelf: { from: 1, to: 12, scene: 'hyjal', zone: 'Teldrassil', en: 'Teldrassil',
    base: "Base : Dolanaar, puis Darnassus.", via: "C'est ta zone de départ.",
    todo: [
      ['n-1', "Enchaîne les quêtes de ta zone de départ, puis celles de Dolanaar."],
      ['n-2', "Passe à Darnassus : maîtres de métier et hôtel des ventes."],
      ['n-3', "Vers le niveau 12, prends le bateau et rejoins le Loch Modan par Port de Menethil."],
    ] },
  skyborne: { from: 1, to: 12, scene: 'sky', zone: 'Île de Zéphras', en: 'Zephras Isle',
    base: "Bases : les villages de l'île.", via: "C'est ta zone de départ.",
    todo: [
      ['za-1', "Passe d'un village à l'autre et finis leurs quêtes avant de partir."],
      ['za-2', "Vers le niveau 12, rejoins l'Alliance, puis le Loch Modan."],
    ] },
};

/**
 * Donjons de la route : `id` de carte du site, tranche conseillée pour un seul passage, nombre de quêtes et leur XP
 * totale, donneurs de quêtes. `optional` : passable pour l'XP.
 */
export const DUNGEONS = [
  { id: 3065, from: 13, to: 16, quests: 5, xp: 13300, entrance: "Entrée sous Forgefer.", pickup: [
    "Précieux héritages : Thom Filch, Forgefer",
    "Les morts sans repos : Afadra Dunwall, Forgefer",
    "Incursion dans le Vieux Forgefer : Terre-voyant Farsen, carrière de Gol'Bolar (64,8 / 58,4)",
    "Les deux autres se prennent à l'intérieur"] },
  { id: 36, from: 18, to: 21, quests: 5, xp: 15550, entrance: "Entrée à Ruisselune, Marche de l'Ouest.", pickup: [
    "La Confrérie défias : Gryan Roidemantel, colline des Sentinelles",
    "Assaut souterrain : Shoni la Silencieuse, Hurlevent",
    "Destruction dans les Mortemines : Alba Fairmoon, Marche de l'Ouest",
    "Les masques rouges en soie : Éclaireur Riell, Marche de l'Ouest"] },
  { id: 34, from: 24, to: 26, quests: 6, xp: 30450, entrance: "Entrée dans le quartier des mages, Hurlevent.",
    pickup: [
    "Écraser la rébellion : Gardien Thelwater, Hurlevent",
    "La couleur du Sang : Nikova Raskol, Hurlevent",
    "Crime et Châtiments : Conseiller Millstipe, Bois de la Pénombre",
    "Ce qui se passait ailleurs… : Garde Berton, Les Carmines"] },
  { id: 2998, from: 27, to: 29, quests: 7, xp: 27000,
    entrance: "Entrée au-dessus de l'excavation de Whelgar, Les Paluns.", pickup: [
      "Horreurs dans les hautes-terres : Rethiel le Gouverneur vert, Les Paluns",
      "À la recherche de Lame-chantante : Dorin Lame-chantante, Les Carmines",
      "Perdu dans les fourrés : Caitlin Grassman, Port de Menethil",
      "Cuir des hautes-terres : James Halloran, Port de Menethil"] },
  { id: 90, from: 30, to: 33, quests: 11, xp: 54000, entrance: "Entrée à l'ouest de Dun Morogh.", pickup: [
    "Forgefer : Overspark, Cléventail, Castpipe et Mekkanivelle",
    "Excavateurs gyrodrilmatiques : Shoni la Silencieuse, Hurlevent",
    "Encore plus de Lueur verte ! : Ozzie Virevolt, Dun Morogh",
    "Plusieurs autres se prennent à l'intérieur"] },
  { id: 2959, from: 30, to: 33, quests: 4, xp: 37600,
    entrance: "Entrée par les égouts de Dalaran, montagnes d'Alterac. Il faut l'harmonisation, obtenue à Austrivage.",
    pickup: [
      "Puissance accablante : Grand sorcier Andromath, Hurlevent",
      "Un échantillon vert : Shylamiir, Hurlevent",
      "Cœur de la perturbation et Arcanes affamées : image de l'archimage Modera, devant les égouts"] },
  { id: 189, from: 34, to: 38, quests: 3, xp: 20350, optional: true,
    entrance: "Entrée au nord-est des clairières de Tirisfal, en territoire Horde.", pickup: [
      "Peu d'XP, mais la bibliothèque donne le Bâtonnet d'illusion et le livre de ta baguette de classe"] },
  { id: 2970, from: 38, to: 40, quests: 5, xp: 48250,
    entrance: "Entrée sous l'eau, à l'ouest de Grom'gol, au large de Strangleronce.", pickup: [
      "Sel-augures véreux : Krazek, Baie-du-Butin",
      "Deux quêtes chez le Maître des traditions Dibbs, Austrivage",
      "Les secrets des anciens Gurubashi : Archimage Timear, Dalaran"] },
  { id: 129, from: 38, to: 41, quests: 5, xp: 35550,
    entrance: "Entrée au sud des Tarides, près de Mille pointes. Long trajet, mais du très bon butin de Givre.",
    pickup: [
      "Apportez la Lumière : Archevêque Benedictus, Hurlevent",
      "L'œil du Porte-froid : Archimage Lan'dalock, montagnes d'Alterac"] },
  { id: 3039, from: 41, to: 44, quests: 9, xp: 61500, entrance: "Entrée dans les Rives Claires.", pickup: [
    "Un petit service, puis Tome du Crépuscule : Ashe Amberhall, Rives Claires",
    "Souvenirs du Crépuscule et L'essence rémanente : Sergeant Riftan, Rives Claires",
    "Œil de Mugg : Commander Demar Brant, Farholde Keep",
    "La vengeance des Bien-nés : Ranath Nightstride, auberge de Dalaran"] },
  { id: 70, from: 43, to: 46, quests: 12, xp: 48950, entrance: "Entrée au nord des Terres ingrates.", pickup: [
    "L'Énergie d'Uldaman : ta quête de classe, chez Tabetha",
    "Rigglefuzz et Theldurin l'Égaré : Terres ingrates",
    "Prospecteur Ironband et Ghak Touchesoins : Loch Modan",
    "Krom Rudebras et Talvash del Kissel : Forgefer"] },
  { id: 209, from: 46, to: 48, quests: 8, xp: 46500, entrance: "Entrée au nord de Tanaris.", pickup: [
    "Tran'rek, Trenton Martelume et Bilgewhizzle : Tanaris",
    "La tiare des abysses : Tabetha, marécage d'Âprefange",
    "Gahz'rilla : Wizzle Brassbolts, Mille pointes",
    "Un cours d'écriture : Garion Wendell, Hurlevent"] },
  { id: 349, from: 48, to: 50, quests: 9, xp: 51800, entrance: "Entrée à Désolace.", pickup: [
    "Cavindra, Willow, Talendria, Gardien Marandis et le Paria centaure : Désolace",
    "Fragments d'Ombréclat : Archimage Tervosh, marécage d'Âprefange"] },
  { id: 2994, from: 50, to: 53, quests: 5, xp: 46900,
    entrance: "Entrée sur l'île d'Alcaz, au large du marécage d'Âprefange.", pickup: [
      "Les donneurs de quêtes ne sont pas encore tous confirmés : vérifie-les avant de partir"] },
  { id: 109, from: 51, to: 53, quests: 4, xp: 25450, optional: true,
    entrance: "Entrée au bassin des larmes, marais des Chagrins.", pickup: [
      "Moyen pour l'XP, mais l'éclat de Morphaz sert à ta dague de classe"] },
  { id: 230, from: 53, to: 56, quests: 15, xp: 92650, entrance: "Entrée au mont Rochenoire.", pickup: [
    "Hurley Blackbreath : Ragnar Thunderbrew, Kharanos",
    "Le Cœur de la montagne : Maxwort Uberbrille, Steppes ardentes",
    "Un goût de flammes : Cyrus Therepentous, Steppes ardentes",
    "Du beau matériel : Oralius, Steppes ardentes"] },
  { id: 2974, from: 55, to: 58, quests: 8, xp: 86060,
    entrance: "Entrée derrière la porte des furbolgs, au nord d'Azshara.", pickup: [
      "Les griffes qui pourfendent, les défenses qui étripent : Ogtinc, Azshara",
      "Bourses noiregueules : Ekkal, Azshara",
      "Deux quêtes demandent d'être Neutre auprès des Grumegueules"] },
  { id: 229, from: 57, to: 60, quests: 16, xp: 123100, note: "Bas du pic",
    entrance: "Entrée au mont Rochenoire.", pickup: [
      "Aux Steppes ardentes : Kibler, Maxwell, Helendis Ruissecorne, Mayara Luisaile, John le Loqueteux, Brikolette " +
      "Toutevapeur",
      "Les autres se prennent à l'intérieur"] },
  { id: 3001, from: 58, to: 60, entrance: "Entrée sur les hauteurs du cratère d'Un'Goro.", pickup: [
    "Donjon de fin de leveling, surtout pour l'équipement"] },
];

/**
 * Pièces à prévoir hors donjon : quêtes de classe et artisanat. `name` et `stats` ne servent que si le site ne connaît
 * pas l'objet. `must` : à ne pas rater.
 */
export const ITEMS = [
  { id: 11287, from: 5, to: 12, must: true, how: "Un enchanteur la fabrique, sinon regarde l'hôtel des ventes.",
    why: "Elle finit les monstres sans dépenser de mana." },
  { id: 9514, from: 10, to: 12, name: 'Bâton des arcanes',
    stats: "+1 Intelligence, +1 Esprit, jusqu'à +2 puissance des sorts",
    how: "Quête de Bink, à Forgefer.", why: "À prendre parce que la quête est sur ta route." },
  { id: 11288, from: 13, to: 16, must: true, how: "Fabriquée par un enchanteur, ou à l'hôtel des ventes.",
    why: "Deepblaze, récompense d'Incursion dans le Vieux Forgefer (salle des Thanes), la vaut." },
  { id: 7509, from: 15, to: 21, how: "Quête de classe : Jennea Cannon à Hurlevent, 6 gemmes chargées de la faille " +
    "dans les caisses de la Ligue des mineurs à Loch Modan, 10 étoffes de lin, puis Wynne Larson à Hurlevent.",
    why: "Gratuite, mais une robe soyeuse de couturier fait mieux si tu peux te l'offrir." },
  { id: 11289, from: 26, to: 34, how: "Fabriquée par un enchanteur.",
    why: "Utile si tu n'as pas eu de baguette en donjon." },
  { id: 9516, from: 26, to: 37, how: "Quête de classe : Andromath à Hurlevent, traité d'Ur, 8 soies d'araignée, puis " +
    "Wynne Larson.", why: "Solide si tu n'as pas mieux." },
  { id: 281635, from: 30, to: 39, how: "Rends 20 livres de bibliothèque à Garion Wendell. La quête s'ouvre au niveau " +
    "20, l'anneau s'équipe au niveau 30.", why: "Un des deux meilleurs anneaux jusqu'à 40." },
  { id: 7514, from: 35, to: 42, must: true, how: "Quête de classe de Tabetha, marécage d'Âprefange. Elle s'ouvre à " +
    "30, ses objectifs sont de niveau 38.", why: "La meilleure baguette de Givre jusqu'à Uldaman et Zul'Farrak." },
  { id: 9517, from: 40, to: 47, name: 'Bâton céleste', stats: "+8 Intelligence, jusqu'à +46 puissance des sorts",
    how: "Quête de classe de Tabetha, ouverte à 35 : orbe infernal à Désolace, source d'énergie à Uldaman, puis 12 " +
      "éruptions de mana.", why: "Sûr, sans tirage au sort. Le bâton d'Amnennar et celui de Doan font mieux." },
  { id: 20035, from: 52, to: 60, name: 'Glacial Spike', stats: "+4 Intelligence, jusqu'à +60 puissance des sorts",
    how: "Quête de l'archimage Xylem en Azshara, ouverte à 50. Elle passe par le Temple englouti.",
    why: "Une bonne dague garantie si les donjons ne t'ont rien donné." },
];

/** Sorts nouveaux, au niveau où le maître mage les enseigne. */
export const SPELLS = [
  [1, "Boule de feu, Armure de givre, Intelligence des arcanes"],
  [4, "Éclair de givre, Invocation d'eau"],
  [6, "Trait de feu, Invocation de nourriture, Boule de feu rang 2, Compréhension de parchemin"],
  [8, "Métamorphose, Éclair de givre rang 2, Projectiles des arcanes"],
  [10, "Nova de givre"],
  [12, "Chute lente"],
  [14, "Explosion des arcanes"],
  [16, "Choc de flammes"],
  [18, "Délivrance de la malédiction mineure"],
  [20, "Transfert, Blizzard, Évocation, Bouclier de mana, téléportations vers les capitales"],
  [22, "Brûlure"],
  [24, "Contresort"],
  [26, "Cône de froid"],
  [28, "Agate de mana, Javelot de glace rang 2, Blizzard rang 2"],
  [30, "Armure de glace, Téléportation : Darnassus"],
  [34, "Armure du mage"],
  [38, "Jade de mana"],
  [40, "Éclair de givrefeu, portails, double spécialisation"],
  [50, "Téléportation : Dalaran"],
  [60, "Éclair de givre rang 11"],
];

/** Ordre des talents de Givre : [arbre, nom anglais, nombre de points], un point par niveau à partir de 10. */
const TALENT_RUNS = [
  ['Frost', 'Improved Frostbolt', 5], ['Frost', 'Frostbite', 3], ['Frost', 'Improved Frost Nova', 2],
  ['Frost', 'Ice Lance', 1], ['Frost', 'Ice Shards', 4], ['Frost', 'Shatter', 3], ['Frost', 'Ice Shards', 1],
  ['Frost', 'Ice Block', 1], ['Frost', 'Fingers of Frost', 2], ['Frost', 'Frost Channeling', 3],
  ['Frost', 'Cold Snap', 1], ['Frost', 'Permafrost', 3], ['Frost', 'Improved Blizzard', 1], ['Frost', 'Ice Barrier', 1],
  ['Frost', 'Improved Blizzard', 2], ['Frost', 'Arctic Reach', 2], ['Frost', 'Improved Cone of Cold', 3],
  ['Frost', 'Precision', 3], ['Frost', 'Frost Warding', 2], ['Arcane', 'Arcane Resilience', 3],
  ['Arcane', 'Wand Specialization', 2], ['Arcane', 'Arcane Concentration', 3],
];

export const COMBAT = [
  [1, "Boule de feu à distance, puis encore une au contact."],
  [4, "Éclair de givre à distance maximale, Trait de feu au contact dès le niveau 6, baguette pour finir."],
  [10, "Éclair de givre, Nova de givre quand il arrive, recule et relance. Baguette pour finir. Un monstre de trop ? " +
    "Métamorphose."],
  [20, "Éclair de givre, Nova de givre, puis Javelot de glace sur la cible gelée. Transfert pour reprendre de la " +
    "distance."],
  [30, "Éclair de givre en boucle, Javelot de glace à chaque Doigts de givre. Nova de givre et Transfert pour garder " +
    "la distance."],
];

/** Récolte : cuirs, plantes, minerais et composants rares, avec la compétence requise entre parenthèses. */
export const GATHERING = [
  { from: 1, to: 12, hides: "Cuir abîmé et cuir léger", herbs: "Pacifique (1), Feuillargent (1), Terrestrine (15)",
    ores: "Cuivre (1)",
    scarce: "Vise le lichen à volants, sur la Terrestrine : environ 10 pièces d'argent l'unité fin novembre 2026. La " +
      "pyrite du cuivre ne vaut guère plus que le prix marchand." },
  { from: 13, to: 18, hides: "Cuir léger, puis cuir moyen vers 16",
    herbs: "Terrestrine (15), Mage royal (50), Églantine (70)", ores: "Cuivre (1), étain (65)",
    scarce: "Lichen à volants sur ces trois plantes. Pyrite sur le cuivre et l'étain." },
  { from: 19, to: 22, hides: "Cuir moyen", herbs: "Mage royal (50), Églantine (70), Étouffante (85, sous l'eau)",
    ores: "Étain (65), argent (75)",
    scarce: "Lichen à volants sur le Mage royal et l'Églantine. Pyrite sur l'étain et l'argent." },
  { from: 23, to: 29, hides: "Cuir moyen, puis cuir lourd vers 26",
    herbs: "Doulourante (100), Aciérite sauvage (115), Tombeline (120), Sang-royal (125)",
    ores: "Étain (65), argent (75), fer (125)",
    scarce: "Lichen à volants sur la Doulourante et le Sang-royal. Pyrite sur les trois minerais." },
  { from: 30, to: 36, hides: "Cuir lourd", herbs: "Sang-royal (125), Vietérule (150), Pâlerette (160)",
    ores: "Fer (125), or (155)",
    scarce: "Lichen à volants sur le Sang-royal, pyrite sur le fer, bauxite sur l'or." },
  { from: 37, to: 43, hides: "Cuir épais", herbs: "Dorépine (170), Moustache de Khadgar (185)",
    ores: "Or (155), mithril (175)",
    scarce: "Chaperose côté plantes. Bauxite sur l'or et le mithril." },
  { from: 44, to: 49, hides: "Cuir épais, puis cuir robuste vers 47",
    herbs: "Fleur de feu (205), Lotus pourpre (210), Soleillette (230)",
    ores: "Mithril (175), vrai-argent et sombrefer (230)", scarce: "Chaperose côté plantes. Bauxite sur le mithril." },
  { from: 50, to: 54, hides: "Cuir robuste", herbs: "Gromsang (250), Sansam doré (260), Feuillerêve (270)",
    ores: "Petit filon de thorium (245), riche filon (275)",
    scarce: "Stranglevigne côté plantes, pechblende côté minerai." },
  { from: 55, to: 60, hides: "Cuir robuste", herbs: "Sauge-argent des montagnes (280), Fleur de peste (285), Calot " +
    "de glace (290)",
    ores: "Riche filon de thorium (275), thorium lourd (300)",
    scarce: "Stranglevigne côté plantes, pechblende côté minerai." },
];
export const GATHERING_TRAINERS = {
  a: "Forgefer : Reyna Branchepierre (55,6 / 58,8) et Geofram Rochorteil (50,4 / 26,5). Thelsamar : Kali Touchesoins " +
    "(36,5 / 48,4) et Brock Cherchepierre (37,1 / 47,3).",
  h: "Les Pitons-du-Tonnerre, Orgrimmar et Fossoyeuse ont tous les maîtres de récolte.",
};

/**
 * À-côtés à cocher, visibles de `from` à `to`. `veil` : seulement pendant le Voile d'hiver. `side`, `cls`, `race` : à
 * qui l'entrée s'adresse (tout le monde sinon). `gathering` : nombre de métiers de récolte qu'il faut avoir.
 */
export const EXTRAS = [
  { id: 'v-cadeaux', side: 'a', from: 1, to: 60, veil: true, name: "Cadeaux du 25 décembre", text: "Sous le sapin de " +
    "Forgefer, jusqu'au 2 janvier. Deux dès le niveau 1, un de plus au niveau 10, un compagnon au niveau 20." },
  { id: 'v-biscuits', side: 'a', from: 6, to: 60, veil: true, name: "Biscuits du Voile d'hiver", text: "À Forgefer, " +
    "si la quête Treats for Greatfather Winter t'est proposée : 5 biscuits en pain d'épice et 1 lait glacé. La " +
    "recette coûte 25 pièces de cuivre chez Wulmort Jinglepocket." },
  { id: 'x-parch', side: 'a', cls: ['mage'], from: 6, to: 14, name: "Tes parchemins de mage", text: "Avec " +
    "Compréhension de parchemin, garde ceux aux noms bizarres en majuscules. Une fois lus : familier qui donne de " +
    "l'Intelligence, recharge de mana ou bonus d'arme." },
  { id: 'x-cuisine', side: 'a', from: 6, to: 15, name: 'Cuisine',
    text: "Gremlock Pilsnor, à Kharanos (47,7 / 52,3). C'est aussi ce qui permet d'allumer un feu de camp." },
  { id: 'l-forge', side: 'a', from: 6, to: 15, name: "Livre de Forgefer",
    text: "Salle des Explorateurs, sur la grande table centrale (76,3 / 10,8)." },
  { id: 'x-reactif', gathering: 1, from: 6, to: 20, name: "Sac de composants", text: "Un cinquième emplacement, " +
    "réservé aux composants : tes récoltes ne prennent plus de place. La version en lin a 6 places, à acheter à " +
    "l'hôtel des ventes." },
  { id: 'h-5', gathering: 1, from: 6, to: 44, name: "Héritage : Récolte généreuse", text: "Monte-la à 5/5 : +100 % " +
    "de composants rares, et la rangée suivante s'ouvre. Ton premier perso de chaque classe rapporte un point au " +
    "niveau 25." },
  { id: 'b-blanchy', side: 'a', from: 9, to: 20, name: "Sac gratuit de 8 places",
    text: "Marche de l'Ouest : Verna Furlbrow (59,9 / 19,4) demande de l'avoine ramassée dans les champs." },
  { id: 'l-thel', side: 'a', from: 10, to: 18, name: "Livre de Thelsamar",
    text: "Loch Modan, à l'étage de l'auberge (35,6 / 48,9)." },
  { id: 'x-garion', side: 'a', cls: ['mage'], from: 13, to: 20, name: "Rends ton premier livre", text: "Garion " +
    "Wendell, tour des mages de Hurlevent (49,0 / 86,4). Tu débloques Étudier : un paquet de parchemins par heure." },
  { id: 'x-ville', side: 'a', from: 13, to: 20, name: "Quêtes de ville à Hurlevent",
    text: "Trois nouvelles quêtes rapportent 2 250 XP sans combat." },
  { id: 'l-azora', side: 'a', from: 13, to: 20, name: "Livre de la tour d'Azora",
    text: "Forêt d'Elwynn, à mi-hauteur de la tour (65,4 / 70,1)." },
  { id: 'b-vyrin', side: 'a', from: 15, to: 22, name: "Sac gratuit de 10 places", text: "Loch Modan : Vyrin " +
    "Swiftwind (81,7 / 64,1) veut la tête d'Ol' Sooty (37,9 / 63,4), un élite. Vas-y à plusieurs." },
  { id: 'l-mogrosh', side: 'a', from: 15, to: 22, name: "Livre de Mo'grosh",
    text: "Loch Modan, grotte des ogres, chemin de gauche (77,5 / 14,1). Deux ogres gardent le passage." },
  { id: 'l-ruis', side: 'a', from: 16, to: 22, name: "Livre de Ruisselune",
    text: "Marche de l'Ouest, première maison à gauche (45,4 / 70,5)." },
  { id: 'b-nuit', side: 'a', from: 18, to: 28, name: "Autre sac gratuit de 10 places",
    text: "Bois de la Pénombre : la chaîne The Night Watch, chez Commander Althea Ebonlocke (73,5 / 46,8)." },
  { id: 'b-sida', side: 'a', from: 24, to: 31, name: "Encore un sac de 10 places", text: "Les Paluns : Sida (11,8 / " +
    "58,0) a perdu le sien. Tue les limons d'Ironbeard's Tomb (44,6 / 25,5) jusqu'à le trouver." },
  { id: 'h-suite', from: 25, to: 59, name: "Héritage : les points suivants", text: "Passe à Thrill of Adventure : " +
    "chaque coup fatal en extérieur rend de la vie et du mana. L'herboristerie et le minage ne rapportent aucun " +
    "point." },
  { id: 'l-whel', side: 'a', from: 26, to: 31, name: "Livre de Whelgar",
    text: "Les Paluns, dans l'urne au plus bas du site de fouilles (33,6 / 47,9)." },
  { id: 'x-dix', side: 'a', from: 26, to: 39, name: "10 livres rendus",
    text: "Garion Wendell te laisse choisir un collier. À 20 livres, c'est l'anneau." },
  { id: 'l-crypte', side: 'a', from: 28, to: 34, name: "Livre de la crypte", text: "Bois de la Pénombre, au fond de " +
    "la crypte de Raven Hill (16,7 / 28,5). Elle est pleine de monstres de haut niveau." },
  { id: 'l-stv', side: 'a', from: 33, to: 39, name: "Livre de Strangleronce",
    text: "Plateforme en bois à droite de la mine de Crystalvein (41,5 / 50,8)." },
  { id: 'b-cortello', from: 35, to: 49, name: "Sac gratuit de 14 places", text: "Cortello's Riddle, une énigme qui " +
    "part de Strangleronce : marais des Chagrins (22,9 / 48,2), Âprefange (31,1 / 66,1), puis trésor sous l'eau aux " +
    "Hinterlands (80,8 / 46,8)." },
  { id: 'l-arathi', side: 'a', from: 37, to: 41, name: "Livre d'Arathi",
    text: "Devant une tente près du village de Witherbark (73,0 / 65,0). Des trolls autour." },
  { id: 'l-deso', side: 'a', from: 37, to: 41, name: "Livre de Désolace",
    text: "Forteresse de Thunder Axe, anneau intérieur (55,1 / 26,2). Salle pleine de lanceurs de sorts." },
  { id: 'b-disques', side: 'a', from: 43, to: 50, name: "Autre sac de 14 places",
    text: "Uldaman : la suite des Disques de platine, à terminer à Forgefer." },
  { id: 'h-45', from: 45, to: 50, name: "Héritage : point du niveau 45",
    text: "Un de plus pour ton premier perso de cette classe. Le suivant arrive au niveau 60." },
];

/** Sac de couchage douillet : ouvert au niveau 14, six étapes. */
export const SLEEPING_BAG_LEVEL = 14;
export const SLEEPING_BAG = [
  ['d-1', "Marche de l'Ouest, ferme d'Alexston (37 / 50) : clique sur les restes calcinés près de la charrette."],
  ['d-2', "Tarides, au sud du camp Taurajo (46 / 74) : rends la note et prends Tort-tue. Contourne les gardes de la " +
    "Horde."],
  ['d-3', "Serres-Rocheuses (40,6 / 52,4) : clique sur la litière de poche. Tu reçois le sac de 12 places. Prends " +
    "Décaniller."],
  ['d-4', "Serres-Rocheuses (39,6 / 49,8) : saute jusqu'au monticule de terre, au nord. Prends Travail humide."],
  ['d-5', "Loch Modan, sur le barrage (49,4 / 12,9) : clique sur la figurine d'aigle. Prends Le poing de l'aigle."],
  ['d-6', "Mur de Thoradin, côté Hautebrande (87,3 / 49,6) : grimpe par la charrette, clique sur le sac de messager, " +
    "puis ouvre la besace juste dessous."],
];

export const REMINDERS = [
  { veil: true, name: "Voile d'hiver jusqu'au 2 janvier", text: "Fais /kiss à un fêtard (Winter Reveler) dans une " +
    "auberge, une fois par heure : tu peux recevoir +20 Esprit." },
  { name: "Un donjon, un seul passage", text: "Fais-le une fois avec toutes ses quêtes. Les monstres n'y donnent " +
    "qu'environ 60 % de l'XP de Classic." },
  { name: "Les quêtes de donjon ne se partagent pas", text: "Prends-les toi-même avant d'entrer." },
  { name: "Pas de gros niveau dans le groupe", text: "Un joueur plus de 12 niveaux au-dessus des monstres met tout " +
    "le monde à 0 XP." },
  { name: "Déconnecte-toi à l'auberge", text: "L'XP reposée double l'XP des monstres. Avec plusieurs persos, joue " +
    "celui qui en a le plus." },
  { cls: ['mage', 'priest', 'warlock'], name: "Baguette : arrête-toi d'abord",
    text: "Il faut une demi-seconde immobile avant le premier tir." },
  { name: "Mange un plat cuisiné", text: "La plupart des nouvelles recettes donnent +5 % d'XP sur les monstres " +
    "pendant 15 minutes." },
  { name: "Assieds-toi aux feux de camp", text: "Une minute près d'un feu garni par des joueurs donne ses bonus pour " +
    "une heure. Une tente remonte ton XP reposée jusqu'à 5 % d'un niveau." },
  { cls: ['mage'], name: "Bougie d'encens", text: "Elle ne se cumule pas avec ton Intelligence des arcanes." },
  { professions: ['Herbalism', 'Mining'], name: "Herbes ou minerais, pas les deux", text: "Un seul pistage à la " +
    "fois, et il se coupe quand tu meurs. L'addon Forever Dual Gathering alterne entre les deux." },
  { name: "Buffs mondiaux en capitale", text: "Ils tombent dans toutes les capitales, même pour un petit niveau qui " +
    "s'y trouve." },
  { side: 'a', name: "Ne traîne pas dans les zones vides", text: "Le marais des Chagrins et le marécage d'Âprefange " +
    "offrent peu de quêtes Alliance." },
];

export const clampLevel = (level) => Math.min(MAX_LEVEL, Math.max(1, Math.round(Number(level)) || 1));

/** Le Voile d'hiver dure du 15 décembre au 2 janvier. */
export const isWinterVeil = (date = new Date()) =>
  (date.getMonth() === 11 && date.getDate() >= 15) || (date.getMonth() === 0 && date.getDate() <= 2);

/** Dernier palier atteint et palier suivant d'une liste [niveau, texte]. */
export const lastAt = (list, level) => list.findLast(([at]) => at <= level);
export const nextAt = (list, level) => list.find(([at]) => at > level);

/** L'ordre des talents, un [arbre, indice] par niveau à partir du niveau 10, pour les arbres de la classe. */
export function talentOrder(trees) {
  return TALENT_RUNS.flatMap(([treeName, talentName, points]) => {
    const tree = trees.findIndex((t) => t.name === treeName);
    const index = trees[tree]?.talents.findIndex((t) => t.name === talentName) ?? -1;
    if (index < 0) throw new Error(`Talent inconnu : ${treeName} / ${talentName}`);
    return Array(points).fill([tree, index]);
  });
}

// Provenances qu'on peut viser : ni butin mondial, ni rares, ni conteneurs.
const TARGETABLE = ['d', 'Q', 'q', 'c', 'v', 'e'];

/** Faux si l'objet ne vient que de provenances qu'on ne peut pas viser, ou d'un butin à moins de 1 %. */
const obtainable = (item, { side, reachable = () => true }) => sourcesFor(item, side).some((s) =>
  TARGETABLE.includes(s.k) && (dropChance(s) ?? 100) >= 1 && reachable(s));

/** Le meilleur objet de chaque emplacement. Les armes n'en font qu'un : deux mains, ou main droite et main gauche. */
function bestBySlot(data, options) {
  const best = new Map();
  for (const slot of SLOTS) {
    const top = rankSlot(data, slot.key, options).find((r) => obtainable(r.item, options));
    if (top) best.set(slot.key, { slot: slot.label, item: top.item, score: top.score });
  }
  const [two, main, off] = ['2h', 'mh', 'oh'].map((key) => best.get(key));
  for (const key of ['2h', 'mh', 'oh']) best.delete(key);
  const pair = main ? main.score + (off?.score ?? 0) : 0;
  const weapon = pair > (two?.score ?? 0) ? { ...main, score: pair } : two;
  if (weapon) best.set('weapon', { ...weapon, slot: 'Arme' });
  return best;
}

/** En dessous de ce gain, un objet ne vaut pas un détour. */
const MIN_GAIN = 3;

/**
 * Les plus gros gains d'équipement du moment : les objets devenus les meilleurs de leur emplacement dans les
 * `span` derniers niveaux, du plus gros écart au plus petit. Le calcul est celui des pages d'équipement. reachable :
 * voir reachableFor, pour s'en tenir aux donjons déjà ouverts.
 */
export function bigGains(data, {
  level, side, sources, seenOnly = false, reachable, spec = 'Frost', span = 5, count = 4,
}) {
  // Au niveau 60, le classement passe aux poids de raid : on compare au niveau 59 pour garder la même échelle.
  const at = Math.min(level, MAX_LEVEL - 1);
  const allowed = new Set(TARGETABLE.filter((k) => !sources || sources.has(k)));
  const options = { spec, side, content: 'dungeon', sources: allowed, seenOnly, reachable };
  const before = bestBySlot(data, { ...options, level: Math.max(1, at - span) });
  return [...bestBySlot(data, { ...options, level: at })]
    .map(([key, now]) => ({ key, ...now, gain: now.score - (before.get(key)?.score ?? 0) }))
    .filter((x) => x.gain >= MIN_GAIN && before.get(x.key)?.item.id !== x.item.id)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, count);
}
