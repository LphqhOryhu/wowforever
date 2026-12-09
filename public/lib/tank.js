// Simulateur tank du druide : indicateurs (KPI) calculés sur les seules statistiques des objets, personnage nu,
// sans talent, forme, sort, buff ni effet « Équipé » ou « Utiliser ».
//
// Formules de WoW Classic 1.12, que Forever n'a pas confirmées. Les objets de Forever expriment l'esquive, le
// toucher et le critique en score : la conversion retenue est celle du niveau 60, que les objets confirment
// (un objet « +1 % d'esquive » de Classic a 12 en esquive dans Forever). La défense reste en points.

export const CONVERSION = {
  dodge: 12, // score d'esquive pour 1 %
  hit: 10, // score de toucher pour 1 %
  crit: 14, // score de critique pour 1 %
  expertise: 2.5, // score d'expertise par point d'expertise
  defense: 0.04, // % d'esquive, de raté et de critique subi par point de défense
  agility: 20, // agilité pour 1 % d'esquive et 1 % de critique (druide, niveau 60)
  stamina: 10, // PV par point d'endurance
  strength: 2, // puissance d'attaque par point de force (druide)
};

const STAT = { agility: 3, strength: 4, stamina: 7, defense: 12, dodge: 13, hit: 31, crit: 32, expertise: 37, ap: 38, bonusArmor: 50 };

/** Part des dégâts physiques arrêtée par l'armure, face à un attaquant de ce niveau (75 % au plus). */
export function armorReduction(armor, attackerLevel) {
  if (armor <= 0) return 0;
  const k = attackerLevel < 60 ? 400 + 85 * attackerLevel : 467.5 * attackerLevel - 22167.5;
  return Math.min(0.75, armor / (armor + k));
}

/**
 * Total des statistiques d'une liste d'objets, plus une base nue facultative : { hp, armor, dodge } relevés sur le
 * personnage déshabillé (l'esquive nue comprend déjà son agilité de base).
 */
export function totals(items, base = {}) {
  const t = { hp: base.hp || 0, armor: base.armor || 0, baseDodge: base.dodge || 0 };
  for (const key of ['agility', 'strength', 'stamina', 'defense', 'dodge', 'hit', 'crit', 'expertise', 'ap']) t[key] = 0;
  for (const item of items) {
    if (!item) continue;
    const s = item.stats || {};
    for (const [key, id] of Object.entries(STAT)) {
      if (key === 'bonusArmor') t.armor += s[id] || 0;
      else t[key] += s[id] || 0;
    }
    t.armor += item.armor || 0;
  }
  t.hp += t.stamina * CONVERSION.stamina;
  return t;
}

/**
 * Les KPI d'un tank pour un équipement (liste d'objets), face à un attaquant de niveau attackerLevel.
 * Pourcentages en points (5 = 5 %).
 */
export function tankKpis(items, { attackerLevel, base } = {}) {
  const t = totals(items, base);
  const reduction = armorReduction(t.armor, attackerLevel);
  const dodge = t.baseDodge + t.agility / CONVERSION.agility + t.dodge / CONVERSION.dodge + t.defense * CONVERSION.defense;
  const miss = t.defense * CONVERSION.defense;
  const avoidance = Math.min(100, dodge + miss);
  return {
    hp: t.hp,
    armor: t.armor,
    reduction: 100 * reduction,
    // Vie effective : dégâts physiques bruts encaissables, armure comprise.
    ehp: t.hp / (1 - reduction),
    dodge,
    miss,
    avoidance,
    critTaken: t.defense * CONVERSION.defense, // critiques subis en moins
    // Sur 100 de dégâts bruts d'un attaquant, ce qui passe l'évitement puis l'armure.
    taken: 100 * (1 - avoidance / 100) * (1 - reduction),
    ap: t.strength * CONVERSION.strength + t.ap,
    hit: t.hit / CONVERSION.hit,
    crit: t.agility / CONVERSION.agility + t.crit / CONVERSION.crit,
    expertise: t.expertise / CONVERSION.expertise,
  };
}

// Ordre d'affichage, nom, unité, nombre de décimales et sens (+1 : plus c'est haut mieux c'est).
export const KPIS = [
  ['ehp', 'Vie effective', '', 0, 1, 'PV / (1 − réduction de l\'armure)'],
  ['taken', 'Dégâts subis', ' %', 1, -1, 'Part de 100 dégâts bruts qui passe l\'évitement puis l\'armure'],
  ['avoidance', 'Évitement', ' %', 2, 1, 'Esquive + raté'],
  ['reduction', 'Réduction par l\'armure', ' %', 1, 1, 'Formule de Classic, selon le niveau de l\'attaquant'],
  ['hp', 'Points de vie', '', 0, 1, '10 par point d\'endurance'],
  ['armor', 'Armure', '', 0, 1, 'Armure des objets, sans la forme d\'ours'],
  ['dodge', 'Esquive', ' %', 2, 1, 'Agilité / 20, score d\'esquive / 12, défense × 0,04'],
  ['critTaken', 'Critiques subis en moins', ' %', 2, 1, 'Défense × 0,04'],
  ['ap', 'Puissance d\'attaque', '', 0, 1, 'Force × 2 + puissance d\'attaque'],
  ['hit', 'Toucher', ' %', 2, 1, 'Score de toucher / 10'],
  ['crit', 'Critique', ' %', 2, 1, 'Agilité / 20 + score de critique / 14'],
  ['expertise', 'Expertise', '', 1, 1, 'Score d\'expertise / 2,5'],
];

/** Variation de chaque KPI quand on remplace un objet par un autre dans l'équipement. */
export function kpiDelta(items, from, to, options) {
  const before = tankKpis(items, options);
  const swapped = items.filter((i) => i !== from);
  if (to) swapped.push(to);
  const after = tankKpis(swapped, options);
  return Object.fromEntries(Object.keys(before).map((k) => [k, after[k] - before[k]]));
}
