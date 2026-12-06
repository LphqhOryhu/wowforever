// Ce qui ne sert qu'à un camp quand ForeverDB ne l'indique pas. « a » : Alliance, « h » : Horde.
// Les 9 classes se jouent dans les deux camps : aucune n'est concernée.

// Capitales : [camp, identifiant de carte, noms anglais]. Leurs marchands ne servent qu'à leur camp.
const CAPITALS = [
  ['a', 1453, 'Stormwind', 'Stormwind City'], ['a', 1455, 'Ironforge'], ['a', 1457, 'Darnassus'],
  ['h', 1454, 'Orgrimmar'], ['h', 1456, 'Thunder Bluff'], ['h', 1458, 'Undercity'],
];
export const capitalByMap = new Map(CAPITALS.map(([side, map]) => [map, side]));
const capitalByName = new Map(CAPITALS.flatMap(([side, , ...names]) => names.map((name) => [name, side])));

// Donjons dont l'entrée est dans une capitale.
export const CITY_DUNGEONS = {
  34: 'a', // La Prison, dans Hurlevent
  389: 'h', // Gouffre de Ragefeu, dans Orgrimmar
  // The Hall of Thanes, dans Forgefer : d'après des guides, la Horde peut l'atteindre en traversant la ville.
  3065: 'a',
};

// Marchands de recettes d'enchantement réservés à un camp, hors capitales.
const VENDORS = { Alynsia: 'a', 'Daniel Stitchsong': 'a', Dalria: 'a', Nioma: 'a' };

/** Camp d'un marchand cité par son nom et sa zone ; undefined s'il est neutre ou inconnu. */
export const vendorSide = (name, zone) => VENDORS[name] || capitalByName.get(zone);

// Objets non équipables en deux exemplaires : chaque tête d'Onyxia lance la quête d'un camp (7490 Horde,
// 7495 Alliance).
export const ITEM_SIDES = { 18422: 'h', 18423: 'a' };
