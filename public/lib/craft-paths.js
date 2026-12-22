// Parcours des métiers de fabrication, de 1 à 300, relevés à la main sur des guides de joueurs (page « Sources »).
// Les matériaux des pièces d'équipement sont vérifiés sur les recettes du client (test/persos.test.mjs).

// --- Travail du cuir ---

const LEATHER_TRAINERS = {
  h: {
    Apprenti: "Mak, aux Pitons-du-Tonnerre (42,2 / 43,2), ou le maître de ta zone de départ",
    Compagnon: "Tarn, aux Pitons-du-Tonnerre (42,4 / 43,0), Karolek, à Orgrimmar (62,8 / 44,4), ou Arthur Moore, à " +
      "Fossoyeuse (70,4 / 57,4)",
    Expert: "Una, aux Pitons-du-Tonnerre (41,4 / 42,6)",
    Artisan: "Hahrana Ironhide, au Camp Mojache, en Féralas (74,4 / 43,0)",
  },
  a: { Artisan: "Drakk Stonehand, au Nid-de-l'Aigle, dans les Hinterlands" },
};

const LIGHT = "Cuir léger";
const MEDIUM = "Cuir moyen";
const HEAVY = "Cuir lourd";
const THICK = "Cuir épais";
const RUGGED = "Cuir robuste";
const COARSE = "Bobine de fil grossier";
const FINE = "Bobine de fil raffiné";
const SILK = "Bobine de soie";
const HEAVY_SILK = "Bobine de soie lourde";
const RUNE = "Fil runique";
const BELT = "Ceinture élégante en cuir";
const MEDIUM_HIDE = "Peau moyenne traitée";
const HEAVY_HIDE = "Peau lourde traitée";
const TURTLE = "Écaille de tortue";

const LEATHER_STEPS = [
  { from: 1, to: 37, makes: LIGHT, count: 88, keep: true, mats: [["Morceaux de cuir abîmé", 3]] },
  { from: 37, to: 46, item: 7276, makes: "Cape en cuir cousu main", count: 11, mats: [[LIGHT, 2], [COARSE, 1]] },
  { from: 46, to: 57, item: 4239, makes: "Gants en cuir estampé", count: 11, mats: [[LIGHT, 3], [COARSE, 2]] },
  { from: 57, to: 77, item: 4246, makes: BELT, count: 20, keep: true, mats: [[LIGHT, 6], [COARSE, 2]] },
  { from: 77, to: 98, makes: MEDIUM_HIDE, count: 25, keep: true, mats: [["Peau moyenne", 1], ["Sel", 1]] },
  { from: 98, to: 100, item: 4246, makes: BELT, count: 5, keep: true, mats: [[LIGHT, 6], [COARSE, 2]] },
  { from: 100, to: 125, item: 4249, makes: "Ceinture noire en cuir", count: 25,
    mats: [[BELT, 1], [MEDIUM_HIDE, 1], [FINE, 2], ["Teinture grise", 1]] },
  { from: 125, to: 129, makes: HEAVY, count: 6, keep: true, mats: [[MEDIUM, 5]] },
  { from: 129, to: 138, makes: HEAVY_HIDE, count: 10, keep: true, mats: [["Peau lourde", 1], ["Sel", 3]] },
  { from: 138, to: 149, item: 3719, makes: "Cape d'homme des collines", count: 12, mats: [[HEAVY, 5], [FINE, 2]] },
  { from: 149, to: 155, item: 4247, makes: "Gants d'homme des collines en cuir", count: 9,
    mats: [[MEDIUM, 14], [FINE, 4]] },
  { from: 155, to: 170, item: 7374, makes: "Armure en cuir mat", count: 15,
    mats: [[HEAVY, 10], ["Huile des ténèbres", 1], [FINE, 2]] },
  { from: 170, to: 175, item: 5966, makes: "Gants de gardien", count: 5,
    mats: [[HEAVY, 4], [HEAVY_HIDE, 1], [SILK, 1]] },
  { from: 175, to: 176, makes: THICK, count: 1, keep: true, mats: [[HEAVY, 6]] },
  { from: 176, to: 181, item: 5966, makes: "Gants de gardien", count: 5,
    mats: [[HEAVY, 4], [HEAVY_HIDE, 1], [SILK, 1]] },
  { from: 181, to: 201, item: 8176, makes: "Bandeau de la nuit", count: 20, mats: [[THICK, 5], [SILK, 2]] },
  { from: 201, to: 215, item: 8189, makes: "Cuirasse en écailles de tortue", count: 19,
    mats: [[THICK, 6], [TURTLE, 12], [HEAVY_SILK, 1]] },
  { from: 215, to: 225, item: 8193, makes: "Pantalon de la nuit", count: 10, mats: [[THICK, 14], [SILK, 4]] },
  { from: 225, to: 226, makes: "Renfort d'armure robuste", count: 1, mats: [[RUGGED, 5]] },
  { from: 226, to: 236, item: 8185, makes: "Jambières en écailles de tortue", count: 12,
    mats: [[THICK, 14], [TURTLE, 28], [HEAVY_SILK, 1]] },
  { from: 236, to: 265, item: 15083, makes: "Gantelets corrompus en cuir", count: 34, pattern: true,
    mats: [[RUGGED, 8], ["Teinture noire", 1], [RUNE, 1]] },
  { from: 265, to: 295, item: 15094, makes: "Bandeau runique en cuir", count: 35, pattern: true,
    mats: [[RUGGED, 14], ["Étoffe runique", 10], [RUNE, 1]] },
  { from: 295, to: 300, item: 252599, makes: "Gilet en écailles de scorpide souples", count: 11, pattern: true,
    mats: [[RUGGED, 20], ["Écaille de scorpide épaisse", 10], [RUNE, 1]] },
];

const LEATHER_SPECS = [
  { name: "Tribal", h: "Se'Jib, en Strangleronce (36,5 / 34,1)", text: "Harnais et jambières de l'ours de guerre, " +
    "diablosaure : Force, Agilité et puissance d'attaque. C'est celle d'un druide tank ou félin." },
  { name: "Élémentaire", h: "Brumn Winterhoof, en Arathi (28,2 / 45,0)",
    text: "Pièces tempétueuses : critique et esquive, plus la résistance au Feu." },
  { name: "Écailles de dragon", h: "Thorkaf Dragoneye, dans les Terres ingrates (62,5 / 57,5)",
    text: "Mailles en écailles de dragon, donc surtout pour un chaman ou un chasseur au niveau 40." },
];

// --- Couture ---

const LINEN = "Rouleau d'étoffe en lin";
const WOOL = "Rouleau d'étoffe de laine";
const SILK_BOLT = "Rouleau d'étoffe de soie";
const MAGEWEAVE = "Rouleau de tisse-mage";
const RUNECLOTH = "Rouleau d'étoffe runique";
const RED = "Teinture rouge";

const TAILOR_STEPS = [
  { from: 1, to: 45, makes: LINEN, count: 136, keep: true, mats: [["Étoffe de lin", 2]] },
  { from: 45, to: 55, item: 7026, makes: "Ceinture en lin", count: 11, mats: [[LINEN, 1], [COARSE, 1]] },
  { from: 55, to: 82, makes: WOOL, count: 98, keep: true, mats: [["Étoffe de laine", 3]] },
  { from: 82, to: 98, item: 4312, makes: "Bottes en lin à semelle souple", count: 25,
    mats: [[LINEN, 5], [LIGHT, 2], [FINE, 1]] },
  { from: 98, to: 100, item: 4314, makes: "Épaulières à double couture en laine", count: 2,
    mats: [[WOOL, 3], [FINE, 2]] },
  { from: 100, to: 119, makes: SILK_BOLT, count: 177, keep: true, mats: [["Étoffe de soie", 4]] },
  { from: 119, to: 137, item: 4318, makes: "Gants de méditation", count: 23,
    mats: [[WOOL, 4], [FINE, 3], ["Élixir de Sagesse", 1]] },
  { from: 137, to: 140, makes: "Petit sac en soie", count: 3, mats: [[SILK_BOLT, 3], [HEAVY, 2], [FINE, 3]] },
  { from: 140, to: 149, makes: MAGEWEAVE, count: 41, keep: true, mats: [["Étoffe de tisse-mage", 5]] },
  { from: 149, to: 158, item: 7052, makes: "Ceinture azur en soie", count: 9,
    mats: [[SILK_BOLT, 4], ["Eau élémentaire", 1], ["Teinture bleue", 2], [FINE, 2], ["Boucle en fer", 1]] },
  { from: 158, to: 163, item: 4326, makes: "Longue cape en soie", count: 5,
    mats: [[SILK_BOLT, 4], ["Potion de mana", 1], [SILK, 1]] },
  { from: 163, to: 188, item: 7062, makes: "Culotte cramoisie en soie", count: 28,
    mats: [[SILK_BOLT, 4], [RED, 2], [SILK, 2]] },
  { from: 188, to: 200, item: 10003, makes: "Gants noirs en tisse-mage", count: 13,
    mats: [[MAGEWEAVE, 2], [HEAVY_SILK, 2]] },
  { from: 200, to: 205, item: 10024, makes: "Bandeau noir en tisse-mage", count: 5,
    mats: [[MAGEWEAVE, 3], [HEAVY_SILK, 2]] },
  { from: 205, to: 215, makes: RUNECLOTH, count: 671, keep: true, mats: [["Étoffe runique", 5]] },
  { from: 215, to: 236, item: 13856, makes: "Ceinture en étoffe runique", count: 25, mats: [[RUNECLOTH, 3], [RUNE, 1]] },
  { from: 236, to: 260, item: 13863, makes: "Gants en étoffe runique", count: 32, pattern: true,
    mats: [[RUNECLOTH, 4], [RUGGED, 4], [RUNE, 1]] },
  { from: 260, to: 300, item: 14130, makes: "Turban en tisse-sorcier", count: 78, pattern: true,
    mats: [[RUNECLOTH, 6], ["Poussière de rêve", 4], ["Rubis étoilé", 1], [RUNE, 1]] },
];

// --- Forge ---

const BRONZE = "Barre de bronze";
const IRON = "Barre de fer";
const MITHRIL = "Barre de mithril";
const THORIUM = "Barre de thorium";
const ROUGH = "Silex à aiguiser brut";
const HEAVY_GRIND = "Silex à aiguiser lourd";
const SOLID_GRIND = "Silex à aiguiser solide";
const FLUX = "Catalyseur léger";
const GREEN = "Teinture verte";
const RUBY = "Rubis étoilé";
const SWORD = { item: 2850, makes: "Épée courte en bronze", mats: [[BRONZE, 5], [FLUX, 4], [MEDIUM, 2]] };
const MACE = { item: 7945, makes: "Grande masse noire",
  mats: [[MITHRIL, 16], ["Perle noire", 1], ["Oeil ténébreux", 4], [SOLID_GRIND, 1], [THICK, 2]] };

const SMITH_STEPS = [
  { from: 1, to: 28, makes: "Pierre à aiguiser brute", count: 31, mats: [["Pierre brute", 1]] },
  { from: 28, to: 70, makes: ROUGH, count: 75, keep: true, mats: [["Pierre brute", 2]] },
  { from: 70, to: 75, item: 3473, makes: "Pantalon runique en cuivre", count: 5,
    mats: [["Barre de cuivre", 8], [COARSE, 3], [ROUGH, 3]] },
  { from: 75, to: 80, makes: "Bâtonnet en argent", count: 5, mats: [["Barre d'argent", 1], [ROUGH, 2]] },
  { from: 80, to: 95, item: 2865, makes: "Jambières grossières en bronze", count: 15, mats: [[BRONZE, 6]] },
  { from: 95, to: 100, ...SWORD, count: 5 },
  { from: 100, to: 110, makes: HEAVY_GRIND, count: 15, keep: true, mats: [["Pierre lourde", 3]] },
  { from: 110, to: 125, ...SWORD, count: 15 },
  { from: 125, to: 128, makes: "Boucle en fer", count: 5, mats: [[IRON, 1]],
    gift: { Tailoring: "Fais-en 9 : la couture en demande pour la Ceinture azur en soie, à partir de 149." } },
  { from: 128, to: 140, ...SWORD, count: 19 },
  { from: 140, to: 155, item: 3842, makes: "Jambières en fer émeraude", count: 15,
    mats: [[IRON, 8], [HEAVY_GRIND, 1], [GREEN, 1]] },
  { from: 155, to: 175, item: 3835, makes: "Brassards en fer émeraude", count: 24, mats: [[IRON, 6], [GREEN, 1]] },
  { from: 175, to: 185, makes: SOLID_GRIND, count: 173, keep: true, mats: [["Pierre solide", 4]] },
  { from: 185, to: 217, item: 7941, makes: "Hache lourde en mithril", count: 34,
    mats: [[MITHRIL, 12], ["Citrine", 2], [SOLID_GRIND, 1], [HEAVY, 4]] },
  { from: 217, to: 225, ...MACE, count: 8 },
  { from: 225, to: 233, makes: "Pierre à aiguiser dense", count: 10, mats: [["Pierre dense", 1]] },
  { from: 233, to: 243, ...MACE, count: 17 },
  { from: 243, to: 259, item: 7959, makes: "Corruptrice", count: 19,
    mats: [[MITHRIL, 28], ["Ichor de non-mort", 10], ["Barre de vrai-argent", 10], [SOLID_GRIND, 6], [THICK, 6]] },
  { from: 259, to: 273, item: 12425, makes: "Brassards impériaux en plaques", count: 17, pattern: true,
    mats: [[THORIUM, 20], [RUBY, 1]] },
  { from: 273, to: 291, makes: "Bottes impériales en plaques", count: 18, pattern: true,
    mats: [[THORIUM, 34], [RUBY, 1], ["Aigue-marine", 1]] },
  { from: 291, to: 300, item: 12429, makes: "Jambières impériales en plaques", count: 9, pattern: true,
    mats: [[THORIUM, 44], [RUBY, 2]] },
];

// --- Alchimie ---

const VIAL = "Fiole vide";
const LEADED = "Fiole plombée";
const CRYSTAL = "Fiole de cristal";

const ALCHEMY_STEPS = [
  { from: 1, to: 55, makes: "Élixir de défense mineure", count: 54,
    mats: [["Feuillargent", 1], ["Pacifique", 1], [VIAL, 1]] },
  { from: 55, to: 65, makes: "Potion de mana mineure", count: 10, mats: [["Mage royal", 1], ["Pacifique", 1], [VIAL, 1]] },
  { from: 65, to: 90, makes: "Élixir de Robustesse mineure", count: 27,
    mats: [["Terrestrine", 2], ["Pacifique", 1], [VIAL, 1]] },
  { from: 90, to: 120, makes: "Élixir de Sagesse", count: 30, mats: [["Mage royal", 1], ["Églantine", 2], [VIAL, 1]],
    gift: { Tailoring: "Gardes-en 23 : la couture en demande pour les Gants de méditation, à partir de 119." } },
  { from: 120, to: 160, makes: "Potion de mana inférieure", count: 44,
    mats: [["Mage royal", 1], ["Étouffante", 1], [VIAL, 1]] },
  { from: 160, to: 195, makes: "Potion de mana", count: 39, mats: [["Étouffante", 1], ["Sang-royal", 1], [LEADED, 1]],
    gift: { Tailoring: "Gardes-en 5 : la couture en demande pour la Longue cape en soie, à partir de 158." } },
  { from: 195, to: 205, makes: "Élixir d'Agilité", count: 10, mats: [["Étouffante", 1], ["Dorépine", 1], [LEADED, 1]] },
  { from: 205, to: 240, makes: "Potion de mana supérieure", count: 43,
    mats: [["Moustache de Khadgar", 1], ["Dorépine", 1], [LEADED, 1]] },
  { from: 240, to: 260, makes: "Draught of Detect Undead", count: 24, mats: [["Larmes d'Arthas", 1], [CRYSTAL, 1]] },
  { from: 260, to: 300, makes: "Potion de mana excellente", count: 54, pattern: true,
    mats: [["Soleillette", 1], ["Aveuglette", 1], [CRYSTAL, 1]] },
];

/**
 * Par métier : `task` (début des identifiants de ses rendez-vous, gardés avec les cases cochées), `trainers` par camp et
 * par palier, `steps`, `supply` (métiers de récolte qui fournissent les matériaux), `buy` (ce qui s'achète), `notes`
 * [nom, texte, camp], et `specs` avec `specAt` (compétence) quand il y a une spécialisation.
 *
 * Une étape : `item` (numéro, pour une pièce d'équipement), `makes`, `count` fabrications, `mats` pour une seule.
 * `keep` : à garder pour une étape suivante. `pattern` : le plan s'achète ou se trouve, le reste s'apprend chez le
 * maître. `gift` : ce qu'il faut en garder si un perso du même camp a cet autre métier.
 */
export const CRAFT_PATHS = {
  Leatherworking: {
    task: 'm', trainers: LEATHER_TRAINERS, steps: LEATHER_STEPS, supply: ['Skinning'],
    buy: "Le fil, la soie et les teintures s'achètent chez le fournisseur du métier.",
    specs: LEATHER_SPECS, specAt: 225, specIntro: "Une seule au choix, et chaque quête ferme les deux autres.",
    notes: [
      ["Chevalet de tannage (Tanning Rack)", "Compétence 125. Posé près d'un feu de camp, il donne la même XP reposée " +
        "qu'une tente et ouvre des recettes. Le plan tombe sur Tranchegriffe le Boucher, au Donjon d'Ombrecroc, " +
        "environ une fois sur 13."],
      ["Sac à composants en cuir", "Le patron vient de la quête Beasts of Thunder Ridge, côté Horde.", 'h'],
    ],
  },
  Tailoring: {
    task: 'm-couture', steps: TAILOR_STEPS, supply: [],
    trainers: {
      h: {
        Apprenti: "Snang, à Orgrimmar (62,4 / 49,8), Victor Ward, à Fossoyeuse (70,2 / 29,6), ou Vhan, aux " +
          "Pitons-du-Tonnerre (43,4 / 43,6)",
        Compagnon: "Magar, à Orgrimmar (63,2 / 50,6), Rhiannon Davis, à Fossoyeuse (70,2 / 30,2), ou Tepa, aux " +
          "Pitons-du-Tonnerre (43,8 / 44,4)",
        Expert: "Josef Gregorian, à Fossoyeuse (70,4 / 30,4)",
        Artisan: "Daryl Stack, à Moulin-de-Tarren (63,4 / 20,8)",
      },
      a: {},
    },
    buy: "Le fil et les teintures s'achètent chez le fournisseur du métier.",
    notes: [
      ["L'étoffe", "Elle tombe sur les humanoïdes : tous tes persos du même camp peuvent t'en envoyer."],
      ["Les sacs", "Ceux en laine ont 10 emplacements, ceux en soie 12. Une fois montés, équipe tes autres persos."],
    ],
  },
  Blacksmithing: {
    task: 'm-forge', steps: SMITH_STEPS, supply: ['Mining', 'Skinning'],
    trainers: {
      h: {
        Apprenti: "Ug'thok, à Orgrimmar (80,4 / 23,4), Basil Frye, à Fossoyeuse (59,2 / 29,4), ou Thrag Stonehoof, aux " +
          "Pitons-du-Tonnerre (39,0 / 57,8)",
        Compagnon: "Snarl, à Orgrimmar (79,2 / 22,4), James Van Brunt, à Fossoyeuse (61,2 / 29,2), ou Karn Stonehoof, " +
          "aux Pitons-du-Tonnerre (38,8 / 54,0)",
        Expert: "Saru Steelfury, à Orgrimmar (82,2 / 23,0)",
        Artisan: "Brikk Keencraft, à Baie-du-Butin (29,0 / 75,4)",
      },
      a: { Artisan: "Brikk Keencraft, à Baie-du-Butin (29,0 / 75,4)" },
    },
    buy: "Le catalyseur et les teintures s'achètent chez le fournisseur du métier.",
    specs: [
      { name: "Fabricant d'armures", h: "Okothos Ironrager, à Orgrimmar", text: "Pour un tank. Prépare 4 Heaumes ornés " +
        "en mithril, 2 paires de Bottes ornées en mithril et 1 Cuirasse ornée en mithril." },
      { name: "Fabricant d'armes", h: "Borgosh Corebender, à Orgrimmar", text: "Prépare 4 Épées d'acier lunaire, 4 " +
        "Gigantesques haches en fer, 2 Haches lourdes en mithril et 2 Grandes masses noires." },
    ],
    specAt: 200, specIntro: "Le choix ne change rien à la montée du métier.",
    notes: [
      ["Au feu de camp", "Une meule dès 20 de compétence et une enclume dès 140, à poser pour le groupe."],
    ],
  },
  Alchemy: {
    task: 'm-alchimie', steps: ALCHEMY_STEPS, supply: ['Herbalism'],
    trainers: {
      h: {
        Apprenti: "Whuut, à Orgrimmar (55,9 / 33,5), Dr. Martin Felben, à Fossoyeuse (46,4 / 74,2), ou Kray, aux " +
          "Pitons-du-Tonnerre (46,9 / 34,1)",
        Compagnon: "Yelmak, à Orgrimmar (56,5 / 33,5), Doctor Marsh, à Fossoyeuse (51,5 / 74,7), ou Bena Winterhoof, " +
          "aux Pitons-du-Tonnerre (46,8 / 33,5)",
        Expert: "Doctor Herbert Halsey, à Fossoyeuse (48,0 / 72,9)",
        Artisan: "Rogvar, au marais des Chagrins (48,4 / 55,5)",
      },
      a: {},
    },
    buy: "Les fioles s'achètent chez le fournisseur du métier.",
    notes: [
      ["Les potions de soins", "Dans Forever, elles se font en Secourisme, plus en Alchimie."],
      ["Potion de mana excellente", "La recette s'achète 1 pièce d'or et 20 d'argent chez Algernon, à Fossoyeuse.", 'h'],
    ],
  },
};
