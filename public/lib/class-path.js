// Ce qui dépend de la classe pendant la montée : sorts appris par niveau, tâches à ne pas rater et chaînes de quêtes.
// Relevé à la main sur des guides de joueurs (page « Sources »). Le mage est dans lib/leveling.js, avec sa route.
import { COMBAT, ITEMS, SPELLS } from './leveling.js';

/**
 * Par classe : `trainer` (qui enseigne), `spells` [niveau, sorts nouveaux], `tasks` (à cocher, visibles de `from` à
 * `to`), `chains` (suites de quêtes, avec leurs étapes), `needs` (donjon utile à une étape d'une de ces chaînes) et
 * `items` (pièces à prévoir hors donjon). `race`, `side`, `spec` : à qui l'entrée s'adresse. Les identifiants sont
 * gardés avec les cases cochées, ne les renomme pas.
 */
export const CLASS_PATHS = {
  mage: { trainer: 'maître mage', spells: SPELLS, combat: COMBAT, items: ITEMS },

  druid: {
    trainer: 'maître druide',
    spells: [
      [1, "Colère, Toucher guérisseur, Marque du fauve"],
      [4, "Éclat lunaire, Récupération"],
      [6, "Épines"],
      [8, "Sarments"],
      [10, "Forme d'ours, Mutiler, Grondement, Rugissement démoralisant, Téléportation : Reflet-de-Lune"],
      [12, "Enrager, Rétablissement, Ressusciter"],
      [14, "Sonner, Guérison du poison"],
      [16, "Balayage, Forme aquatique"],
      [18, "Lucioles, Hibernation"],
      [20, "Forme de félin et ses attaques, Renaissance"],
      [22, "Apaiser les animaux"],
      [24, "Griffure, Morsure féroce, Délivrance de la malédiction"],
      [26, "Célérité, Abolir le poison"],
      [28, "Rugissement provocateur, Dérobade"],
      [30, "Forme de voyage, Tranquillité"],
      [32, "Ravage, Pistage des humanoïdes"],
      [36, "Régénération frénétique, Traquenard"],
      [40, "Forme d'ours redoutable, Innervation, Grâce féline, Ouragan"],
      [44, "Écorce"],
      [50, "Don du fauve"],
    ],
    tasks: [
      { id: 'dr-ours', from: 10, to: 13, text: "Forme d'ours : la quête Écouter l'appel part de ton maître druide et " +
        "passe par Reflet-de-Lune. Côté Horde, elle se rend chez Turak Runetotem, aux Pitons-du-Tonnerre. Sans elle, " +
        "tu ne tankes pas." },
      { id: 'dr-poison', from: 14, to: 17, text: "Guérison du poison : une quête chez ton maître druide, qui donne " +
        "aussi un sac médecine." },
      { id: 'dr-eau', from: 16, to: 21, text: "Forme aquatique : courte chaîne à Reflet-de-Lune, avec une ceinture " +
        "et une idole à la clé." },
      { id: 'dr-felin', from: 20, to: 24, text: "Forme de félin : une quête aussi, dans un tertre d'esprits félins. " +
        "Utile pour avancer en solo, même en tank." },
      { id: 'dr-voyage', from: 30, to: 34, text: "Forme de voyage : +40 % de vitesse dehors. Elle s'achète chez ton " +
        "maître druide, sans quête." },
      { id: 'dr-regen', from: 36, to: 38, text: "Régénération frénétique chez ton maître druide : ton soin " +
        "d'urgence de tank, toutes les 3 minutes." },
      { id: 'dr-redoutable', from: 40, to: 43, text: "Forme d'ours redoutable chez ton maître druide : bien plus " +
        "d'armure et de vie. À prendre avant ton prochain donjon." },
      { id: 'dr-sagesse', from: 40, to: 45, text: "Quête de classe La sagesse des gardiens, chez ton maître druide." },
      { id: 'dr-temple', from: 50, to: 55, text: "Quête de classe du Temple englouti : elle demande la liane putride " +
        "et laisse le choix entre trois récompenses." },
    ],
  },

  paladin: {
    trainer: 'maître paladin',
    spells: [
      [1, "Lumière sacrée, Sceau de piété, Aura de dévotion"],
      [4, "Bénédiction de puissance, Jugement"],
      [6, "Frappe sacrée, Protection divine, Sceau du Croisé"],
      [8, "Marteau de la justice, Purification"],
      [10, "Fureur vertueuse, Sceau de fureur, Imposition des mains, Bénédiction de protection"],
      [12, "Rédemption"],
      [14, "Bénédiction de sagesse"],
      [16, "Aura de vindicte"],
      [18, "Bénédiction de liberté"],
      [20, "Consécration, Bénédiction des rois, Voix de la vérité, Exorcisme, Éclair lumineux"],
      [22, "Aura de concentration, Sceau de justice"],
      [24, "Renvoi des morts-vivants"],
      [28, "Aura de résistance à l'Ombre"],
      [30, "Sceau de lumière, Intervention divine"],
      [32, "Aura de résistance au Givre"],
      [34, "Bouclier divin"],
      [36, "Aura de résistance au Feu"],
      [38, "Sceau de sagesse"],
      [40, "Marteau du vertueux, Invocation d'un cheval de guerre"],
      [42, "Épuration"],
      [44, "Marteau de courroux"],
      [46, "Bénédiction de sacrifice"],
      [50, "Colère divine"],
      [52, "Bénédiction de puissance supérieure"],
      [54, "Bénédiction de sagesse supérieure"],
      [60, "Bénédiction des rois supérieure, Invocation de destrier"],
    ],
    tasks: [
      { id: 'pa-fureur', from: 10, to: 12, spec: 'Protection', text: "Fureur vertueuse et Sceau de fureur : c'est ce " +
        "qui te fait tanker. Garde un bouclier équipé, il absorbe à chaque coup." },
      { id: 'pa-redemption', from: 12, to: 24, race: ['undead'], text: "Rédemption, si tu ne l'as pas : la quête Une " +
        "leçon de divinité, chez Danitha Morr, au donjon de Bandarion (22,0 / 44,6), à l'ouest de Tirisfal." },
      { id: 'pa-consecration', from: 20, to: 24, spec: 'Protection', text: "Consécration et Bénédiction des rois " +
        "chez ton maître paladin : la première tient les groupes, la seconde sert à tout le monde." },
      { id: 'pa-rang26', from: 26, to: 29, spec: 'Protection',
        text: "Sceau de fureur rang 3 au niveau 26 : passe chez ton maître paladin, c'est ta menace." },
      { id: 'pa-plaques', from: 40, to: 43, text: "Au niveau 40, tu portes les plaques : revois tout ton " +
        "équipement." },
      { id: 'pa-monture', from: 40, to: 43, race: ['undead'], text: "Monture de classe : ta chaîne part elle aussi " +
        "du donjon de Bandarion. Fais-la avant de payer une monture." },
      { id: 'pa-monture-a', from: 40, to: 43, side: 'a', text: "Monture de classe : la quête Le Tome de noblesse, " +
        "chez Duthorian Rall, à Hurlevent." },
    ],
    chains: [
      { id: 'aconit', from: 18, to: 29, race: ['undead'], title: "Wolfsbane, ton épée de classe", intro: "Épée à " +
        "deux mains bleue, +9 Endurance et +10 Intelligence. Elle ne sert pas à tanker, mais elle accélère tout le " +
        "solo jusqu'à 30.",
      steps: [
        ['pa-w1', "Niveau 18 : parle à Danitha Morr, au donjon de Bandarion (22,0 / 44,6), puis à Trevan Rol, dans " +
          "la crypte du Sépulcre."],
        ['pa-w2', "Libère Lumina Windsinger, sur l'île de Fenris, en forêt des Pins argentés."],
        ['pa-w3', "Niveau 20 : Trevan Rol te demande trois matériaux (A Moon-Kissed Blade). Le bois tombe sur les " +
          "gobelins charpentiers des Mortemines."],
        ['pa-w4', "Le lingot d'argent enchanté est sur une table, dans la salle d'Arugal, au bout du Donjon " +
          "d'Ombrecroc."],
        ['pa-w5', "En Orneval, prends d'abord Seeking the Kor Gem chez Ulric Frostveil, sinon la gemme ne tombe pas. " +
          "Elle vient des nagas des Profondeurs de Brassenoire."],
        ['pa-w6', "Ott, le forgeron de Moulin-de-Tarren, en fait la Lame de sélénargent."],
        ['pa-w7', "Frappe Old Fire-Eye avec cette lame, au sud du Sépulcre près des portes de Gilnéas. Élite de " +
          "niveau 25, faisable seul vers 25. Rends la quête chez Lumina."],
      ] },
    ],
    needs: [
      { dungeon: 33, step: 'pa-w4', race: ['undead'], text: "Pour Wolfsbane : le lingot d'argent enchanté est dans " +
        "la salle d'Arugal." },
      { dungeon: 48, step: 'pa-w5', race: ['undead'], text: "Pour Wolfsbane : la gemme tombe sur les nagas, une fois " +
        "la quête d'Ulric Frostveil prise." },
    ],
  },

  shaman: {
    trainer: 'maître chaman',
    spells: [
      [1, "Éclair, Arme Croque-roc, Vague de soins"],
      [4, "Horion de terre, Totem de Peau de pierre"],
      [6, "Totem de lien terrestre"],
      [8, "Bouclier de foudre, Totem de Griffes de pierre"],
      [10, "Totem incendiaire, Horion de flammes, Arme Langue de feu, Totem de Force de la Terre"],
      [12, "Nova de feu, Expiation, Esprit ancestral"],
      [16, "Guérison du poison"],
      [18, "Totem de Séisme"],
      [20, "Loup fantôme, Horion de givre, Arme de givre, Appel des éléments, Rappel totémique, Totem guérisseur"],
      [22, "Totem de Purification du poison, Guérison des maladies, Respiration aquatique"],
      [24, "Totem de résistance au Givre"],
      [26, "Totem Fontaine de mana, Totem de Magma, Double vue"],
      [28, "Totem Langue de feu, Totem de résistance au Feu, Marche sur l'eau"],
      [30, "Arme Furie-des-vents, Réincarnation, Rappel astral, Totem de Glèbe"],
      [32, "Totem Furie-des-vents, Chaîne d'éclairs"],
      [34, "Totem Sentinelle"],
      [36, "Totem de Mur des vents"],
      [38, "Totem de Purification des maladies"],
      [40, "Appel des esprits, Salve de guérison"],
      [42, "Totem de Grâce aérienne"],
    ],
    tasks: [
      { id: 'ch-terre', from: 4, to: 6, text: "Totem de terre : la première quête de classe, donnée dans ta zone de " +
        "départ." },
      { id: 'ch-feu', from: 10, to: 18, text: "Totem de feu, si tu ne l'as pas : L'Appel du feu, chez ton maître " +
        "chaman, puis Kranal Fiss, au nord des Tarides (56 / 20)." },
      { id: 'ch-loup', from: 20, to: 22, text: "Loup fantôme chez ton maître chaman : tu te déplaces enfin plus " +
        "vite." },
      { id: 'ch-air', from: 30, to: 33, side: 'h', text: "Totem d'air : L'Appel de l'air, chez ton maître chaman, " +
        "puis Prate Cloudseer, à Mille pointes (53 / 42)." },
      { id: 'ch-furie', from: 30, to: 33, spec: 'Enhancement', text: "Arme Furie-des-vents au niveau 30, Totem " +
        "Furie-des-vents au niveau 32 : tes deux plus gros gains de la montée." },
      { id: 'ch-mailles', from: 40, to: 43, text: "Au niveau 40, tu portes les mailles : revois ton équipement." },
    ],
    chains: [
      { id: 'eau', from: 18, to: 26, side: 'h', title: "Totem d'eau", intro: "La plus longue chaîne de classe avant " +
        "30 : elle s'ouvre au niveau 20 et rapporte 9 590 XP. Garde les trajets pour quand tu passes dans le coin.",
      steps: [
        ['ch-e1', "Niveau 20 : prends L'Appel de l'eau chez Xanis Flameweaver (Pitons-du-Tonnerre), Narm Skychaser " +
          "(Mulgore) ou Searn Firewarder (Orgrimmar)."],
        ['ch-e2', "Islen Waterseer, sur la côte au sud de Cabestan (65,8 / 43,8)."],
        ['ch-e3', "Brine, au sud des Tarides (43,4 / 77,4) : elle te donne trois outres. Remplis la première dans la " +
          "zone."],
        ['ch-e4', "Deuxième outre au puits de Moulin-de-Tarren (62,2 / 20,6), troisième en Orneval."],
        ['ch-e5', "Retourne voir Brine, puis Islen : elle t'envoie purifier une manifestation de l'eau en forêt des " +
          "Pins argentés."],
        ['ch-e6', "Rapporte l'éclat d'eau à Islen : tu apprends le Totem guérisseur."],
      ] },
      { id: 'cyclone', from: 30, to: 40, title: "Rage du cyclone, ta masse de classe", spec: 'Enhancement',
        intro: "Masse à deux mains, +16 Force et +15 Endurance, avec un bonus sur Courroux naturel. Elle demande le " +
          "Totem d'air et un groupe à deux moments.",
      steps: [
        ['ch-m1', "Elemental Aid, une fois L'Appel de l'air rendu : tue Charlga Trancheflanc au bout du Kraal de " +
          "Tranchebauge et ramasse la note déchirée."],
        ['ch-m2', "Cinq totems tordus dans chacune de ces zones : Âprefange, Désolace, marais des Chagrins, Terres " +
          "ingrates."],
        ['ch-m3', "Heed My Call, aux bassins de vapeur de Mille pointes : des vagues d'élémentaires, puis un élite " +
          "de niveau 38 à 40. Compte trois à cinq joueurs."],
        ['ch-m4', "Rends l'œil à Bath'rah the Windwatcher, montagnes d'Alterac, et choisis Rage du cyclone."],
      ] },
    ],
    needs: [
      { dungeon: 47, step: 'ch-m1', spec: 'Enhancement', text: "Pour ta masse de classe, dès le niveau 30 : la note " +
        "est sur Charlga Trancheflanc." },
    ],
  },

  warlock: {
    trainer: 'maître démoniste',
    spells: [
      [1, "Trait de l'ombre, Immolation, Peau de démon, Invocation d'un diablotin"],
      [4, "Corruption, Malédiction de faiblesse"],
      [6, "Connexion"],
      [8, "Peur, Plaie d'agonie"],
      [10, "Siphon d'âme, Création de Pierre de soins, Invocation d'un marcheur du Vide (quête)"],
      [12, "Captation de vie"],
      [14, "Drain de vie, Malédiction de témérité"],
      [16, "Respiration interminable"],
      [18, "Douleur brûlante, Création de pierre d'âme"],
      [20, "Pluie de feu, Armure démoniaque, Malédiction des éléments, Rituel d'invocation, succube ou incube (quête)"],
      [22, "Oeil de Kilrogg"],
      [24, "Drain de mana, Détection des démons"],
      [26, "Malédiction des langages, Détection de l'invisibilité"],
      [28, "Bannir, Création de Pierre de feu"],
      [30, "Flammes infernales, Subjugation de démon, Invocation d'un chasseur corrompu (quête)"],
      [32, "Gardien de l'ombre"],
      [36, "Création de Pierre de sort"],
      [40, "Hurlement de terreur, Invocation d'un palefroi corrompu (quête)"],
      [42, "Voile mortel"],
      [48, "Feu de l'âme"],
      [50, "Inferno (quête)"],
      [60, "Plaie funeste, Portail d'invocation"],
    ],
    tasks: [
      { id: 'de-fragments', from: 10, to: 19, text: "Finis tes combats avec Siphon d'âme : garde toujours quelques " +
        "fragments pour tes démons et ta pierre de soins." },
      { id: 'de-vide', from: 10, to: 14, race: ['orc', 'troll'], text: "Marcheur du Vide : Gan'rul Bloodeye, dans la " +
        "Faille de l'ombre, à Orgrimmar (48,2 / 45,6). C'est lui qui encaisse pour toi." },
      { id: 'de-vide-r', from: 10, to: 14, race: ['undead'], text: "Marcheur du Vide : Carendin Halgar, au Temple des " +
        "damnés, à Fossoyeuse (85,0 / 25,6). C'est lui qui encaisse pour toi." },
      { id: 'de-incube', from: 20, to: 29, race: ['orc', 'troll'], text: "Succube ou incube, si tu ne l'as pas : " +
        "l'incube est la suite la plus courte. Cazul, à Orgrimmar (47,2 / 46,6), puis l'Écharpe flétrie au lac " +
        "Tombeciel, en Orneval (66,6 / 82,0). Tu gagnes aussi un sac de 14 emplacements pour tes fragments." },
      { id: 'de-succube-r', from: 20, to: 29, race: ['undead'], text: "Succube ou incube, si tu ne l'as pas : Carendin " +
        "Halgar, au Temple des damnés, à Fossoyeuse (85,0 / 25,6). Tu gagnes aussi un sac de 14 emplacements pour tes " +
        "fragments." },
      { id: 'de-rituel', from: 20, to: 29, text: "Rituel d'invocation chez ton maître démoniste : tu fais venir ton " +
        "groupe devant le donjon." },
      { id: 'de-palefroi', from: 40, to: 42, side: 'h', text: "Palefroi corrompu : ta monture vient d'une quête, sans " +
        "payer la formation. Commence chez ton maître démoniste, puis Strahad Farsan, à Cabestan (62,6 / 35,4)." },
      { id: 'de-temple', from: 50, to: 55, text: "Quête de classe du Temple englouti : Démonet, à Gangrebois (41,4 / " +
        "45,0). Tu reçois un bâton, un bijou et une robe." },
      { id: 'de-destrier', from: 60, to: 60, text: "Destrier de l'effroi : Mor'zul Bloodbringer, aux Steppes ardentes " +
        "(12,6 / 31,6). Douze quêtes, et un groupe complet pour le rituel final, à Hache-tripes." },
    ],
    chains: [
      { id: 'soranruk', from: 20, to: 32, title: "Orbe de Soran'ruk", intro: "Une main gauche ou un bâton de classe, " +
        "pour deux donjons que tu fais de toute façon. La quête se partage entre démonistes.",
      steps: [
        ['de-o1', "Prends la quête chez Doan Karhan, au nord-est de Camp Taurajo, dans les Tarides (49,2 / 57,2)."],
        ['de-o2', "Profondeurs de Brassenoire : 3 fragments de Soran'ruk sur les Acolytes du crépuscule."],
        ['de-o3', "Donjon d'Ombrecroc : le grand fragment, sur les Ténébreux."],
        ['de-o4', "Rapporte les quatre à Doan, puis choisis l'orbe (main gauche) ou le bâton (deux mains)."],
      ] },
      { id: 'corrompu', from: 28, to: 38, side: 'h', title: "Chasseur corrompu", intro: "Le démon contre les lanceurs " +
        "de sorts. Sa quête s'ouvre au niveau 30 : garde les trajets pour quand tu passes dans le coin.",
      steps: [
        ['de-c1', "Niveau 30 : ton maître démoniste, puis Strahad Farsan, à Cabestan (62,6 / 35,4)."],
        ['de-c2', "Jorah Annison, à Fossoyeuse (76,0 / 37,6)."],
        ['de-c3', "Le Tome moisi, sur la côte ouest d'Austrivage, et le Manuscrit en lambeaux, sur les centaures de " +
          "Mille pointes."],
        ['de-c4', "3 Bâtonnets de canalisation, sur les gardiens et veilleurs Dragonmaw, aux Paluns."],
        ['de-c5', "Rapporte le tout à Strahad, puis bats le chasseur corrompu. Tu reçois aussi une Boîte d'âmes."],
      ] },
    ],
    needs: [
      { dungeon: 48, step: 'de-o2', text: "Pour l'Orbe de Soran'ruk : 3 fragments sur les Acolytes du crépuscule." },
      { dungeon: 33, step: 'de-o3', text: "Pour l'Orbe de Soran'ruk : le grand fragment est sur les Ténébreux." },
    ],
  },

  hunter: {
    trainer: 'maître chasseur',
    spells: [
      [1, "Tir automatique, Attaque du raptor, Pistage des bêtes"],
      [4, "Morsure de serpent, Aspect du singe"],
      [6, "Tir des arcanes, Marque du chasseur"],
      [8, "Trait de choc"],
      [10, "Apprivoise une bête et tout ce qui touche au familier, Aspect du faucon"],
      [12, "Guérison du familier, Trait provocateur, Coupure d'ailes"],
      [14, "Effrayer une bête, Œil d'aigle, Œil de la bête"],
      [16, "Piège d'Immolation, Morsure de la mangouste"],
      [18, "Flèches multiples, Pistage des morts-vivants"],
      [20, "Aspect du guépard, Piège givrant, Désengagement, Visée"],
      [22, "Piqûre de scorpide"],
      [24, "Connaissance des bêtes, Pistage des camouflés"],
      [26, "Tir rapide, Pistage des élémentaires"],
      [28, "Piège de givre"],
      [30, "Feindre la mort, Aspect de la bête, Lacérer"],
      [32, "Fusée éclairante, Pistage des démons"],
      [34, "Piège explosif"],
      [36, "Morsure de vipère"],
      [40, "Aspect de la meute, Salve, Pistage des géants"],
      [46, "Aspect de la nature"],
      [50, "Pistage des draconiens"],
      [60, "Tir tranquillisant"],
    ],
    tasks: [
      { id: 'ha-familier', from: 10, to: 13, text: "Quête du familier, si ce n'est pas fait : ton maître chasseur te " +
        "fait dompter trois bêtes, puis t'apprend le Dressage. Les Éolides ont leur version sur l'île de Zéphras." },
      { id: 'ha-soin', from: 12, to: 14, text: "Guérison du familier au niveau 12 : c'est lui qui tient les " +
        "monstres, garde-le en vie." },
      { id: 'ha-double', from: 20, to: 23, text: "Niveau 20 : Aspect du guépard pour les trajets, et tu peux porter " +
        "une arme dans chaque main." },
      { id: 'ha-mort', from: 30, to: 32, text: "Feindre la mort chez ton maître chasseur : ta sortie de secours en " +
        "donjon." },
      { id: 'ha-mailles', from: 40, to: 43, text: "Au niveau 40, tu portes les mailles : revois ton équipement." },
      { id: 'ha-arc', from: 60, to: 60, text: "Une rencontre : la chaîne de l'arc épique Rhok'delar, dont les pièces " +
        "viennent du Cœur du Magma." },
    ],
  },
};

/** Les classes sans fiche ne montrent que ce qui vaut pour tout le monde. */
export const classPath = (cls) => ({
  trainer: 'maître de classe', spells: [], tasks: [], chains: [], needs: [], items: [], ...CLASS_PATHS[cls],
});
