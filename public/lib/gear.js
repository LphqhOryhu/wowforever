// Classement PvE des objets par emplacement. Adapté de l'addon ForeverDB (Auto.lua et GearFinder.lua),
// Copyright (C) 2026 ForeverDB.net, GPL-3.0 : Data from ForeverDB.net (https://foreverdb.net).

export const SLOTS = [
  { key: 'head', label: 'Tête', pools: ['head'] },
  { key: 'neck', label: 'Cou', pools: ['neck'] },
  { key: 'shoulder', label: 'Épaules', pools: ['shoulder'] },
  { key: 'back', label: 'Dos', pools: ['back'] },
  { key: 'chest', label: 'Torse', pools: ['chest'] },
  { key: 'wrist', label: 'Poignets', pools: ['wrist'] },
  { key: 'hands', label: 'Mains', pools: ['hands'] },
  { key: 'waist', label: 'Taille', pools: ['waist'] },
  { key: 'legs', label: 'Jambes', pools: ['legs'] },
  { key: 'feet', label: 'Pieds', pools: ['feet'] },
  { key: 'finger', label: 'Anneaux (2)', pools: ['finger'] },
  { key: 'trinket', label: 'Bijoux (2)', pools: ['trinket'] },
  { key: '2h', label: 'Arme à deux mains', pools: ['2h'], weapon: true },
  { key: 'mh', label: 'Main droite', pools: ['mh'], weapon: true },
  { key: 'oh', label: 'Main gauche', pools: ['oh'], weapon: true },
  { key: 'ranged', label: 'Distance / relique', pools: ['ranged'], weapon: true },
];

// Provenances PvE (lettres de groupe de ForeverDB). Le JcJ est retiré à la génération des données.
export const SOURCE_GROUPS = [
  ['d', 'Boss de donjon'], ['Q', 'Quêtes de donjon'], ['r', 'Raids'], ['q', 'Quêtes'], ['c', 'Artisanat'],
  ['v', 'Vendeurs'], ['w', 'Butin mondial'], ['R', 'Rares'], ['e', 'Réputation'], ['x', 'Conteneurs'],
  ['u', 'Provenance inconnue'],
];
export const DEFAULT_SOURCES = SOURCE_GROUPS.map(([k]) => k).filter((k) => k !== 'u');

export const STAT_NAMES = {
  3: 'Agilité', 4: 'Force', 5: 'Intelligence', 6: 'Esprit', 7: 'Endurance', 12: 'Défense', 13: 'Esquive',
  14: 'Parade', 15: 'Blocage', 31: 'Toucher', 32: 'Critique', 36: 'Hâte', 37: 'Expertise', 38: "Puissance d'attaque",
  39: "Puissance d'attaque à distance", 41: 'Soins', 42: 'Dégâts des sorts', 43: 'Mana / 5 s',
  45: 'Puissance des sorts', 47: 'Pénétration des sorts', 48: 'Valeur de blocage', 50: 'Armure bonus',
  84: 'Dégâts Sacré', 85: 'Dégâts Feu', 86: 'Dégâts Nature', 87: 'Dégâts Givre', 88: 'Dégâts Ombre',
  89: 'Dégâts Arcanes', dps: "DPS de l'arme", armor: 'Armure', wand: 'DPS de la baguette',
};

const RANGED_INV = new Set([15, 25, 26]);
const HEAL = 41;
const SPELL_DAMAGE = [42, 45, 84, 85, 86, 87, 88, 89];

/** Vrai si une chose (donjon, objet, provenance) sert à ce camp : « a » Alliance, « h » Horde. */
export const openTo = (thing, side) => !thing.side || thing.side === side;

/** Les provenances ouvertes à la faction du joueur. */
export const sourcesFor = (item, side) => (item.sources || []).filter((s) => openTo(s, side));

/** Chance de tomber (en %) écrite à la fin d'une provenance, ou null. */
export function dropChance(source) {
  const m = /\(([\d,]+) %\)$/.exec(source.text);
  return m && Number(m[1].replace(',', '.'));
}

// Provenances qu'on ne peut pas viser : monstres au hasard, butin mondial, conteneurs, divers, inconnue.
const RANDOM = 'mwxou';
/** Les provenances cochées qu'on peut viser. */
export const aimedSources = (sources) => new Set([...(sources || DEFAULT_SOURCES)].filter((k) => !RANDOM.includes(k)));

/**
 * Dit si un personnage de ce niveau peut aller chercher un objet à cette provenance : pas de hasard, une instance déjà
 * ouverte (au niveau 60 pour un raid) et au moins 1 % de chances de tomber. index : data/index.json. Sert d'option
 * « reachable » à rankSlot.
 */
export function reachableFor(index, level) {
  const opens = new Map([...index.dungeons.map((d) => [d.id, d.min]), ...index.raids.map((r) => [r.instance, 60])]);
  return (source) => !RANDOM.includes(source.k) && (dropChance(source) ?? 100) >= 1
    && (!source.inst || (opens.get(source.inst) ?? 0) <= level);
}

/** Poids utilisés : « montée de niveau » avant 60, « raid » au niveau 60 (réglage par défaut de ForeverDB). */
export const weightsProfile = (level) => (level < 60 ? 'lvl' : 'raid');

// À quoi les poids d'une spé utilisent un effet « équipé » : m mêlée, r distance, p tir, s sorts.
function usesOf(w, cls) {
  const spell = (w[45] || 0) + (w[42] || 0) + (w[41] || 0);
  const phys = (w[4] || 0) + (w[3] || 0) + (w[38] || 0) + (w[39] || 0) + (w.dps ? 1 : 0);
  if (cls === 'HUNTER' && 2 * (w[39] || 0) >= (w[38] || 0)) return 'rp';
  if (phys === 0) return 's';
  if (spell === 0 || w.dps) return 'mp';
  return 'mps';
}

export function scoreItem(item, w, cls) {
  let total = 0;
  for (const [stat, value] of Object.entries(item.stats)) if (w[stat]) total += w[stat] * value;
  const ranged = RANGED_INV.has(item.inv);
  if (item.dps > 0 && w.dps && ranged === (cls === 'HUNTER')) total += w.dps * item.dps;
  else if (item.wand && w.wand) total += w.wand * item.dps;
  if (w.armor) total += w.armor * item.armor;
  const x = item.extra;
  if (x) {
    if (x.hit && item.stats[31] === undefined && w[31]) total += w[31] * x.hit;
    const uses = usesOf(w, cls);
    for (const [stat, value, on] of x.pct || []) {
      if (w[stat] && [...on].some((c) => uses.includes(c))) total += w[stat] * value;
    }
    for (const [stat, value] of Object.entries(x.set || {})) if (w[stat]) total += w[stat] * value;
  }
  return total;
}

const healingOnly = (item) =>
  item.stats[HEAL] !== undefined && SPELL_DAMAGE.every((s) => item.stats[s] === undefined);

const armourOnly = (item) => item.armor > 0 && !(item.dps > 0) && Object.keys(item.stats).length === 0;

/**
 * Objets d'un emplacement, du meilleur au moins bon.
 * data : le JSON d'une classe. options : { spec, level, side ('a'|'h'), content ('dungeon'|'raid'),
 * lookahead, sources (Set des provenances actives), seenOnly, reachable (voir reachableFor) }. En raid, le niveau est
 * 60 ; hors raid, le butin de raid est écarté.
 */
export function rankSlot(data, slotKey, options) {
  const { spec, side, content = 'dungeon', lookahead = 0, sources, seenOnly = false, reachable } = options;
  const level = content === 'raid' ? 60 : options.level;
  const specData = data.specs.find((s) => s.name === spec);
  const slot = SLOTS.find((s) => s.key === slotKey);
  if (!specData || !slot) return [];
  const profile = weightsProfile(level);
  const w = specData.weights[profile];
  const minScore = data.minScore[profile] ?? 1;
  const allowed = new Set(sources || DEFAULT_SOURCES);
  if (content !== 'raid') allowed.delete('r');
  const dualWieldAt = data.dualWieldAt ?? 99;
  const { style, role } = specData;
  const out = [];
  const seen = new Set();
  for (const pool of slot.pools) {
    if (pool === '2h' && (style === 'shield' || (style === 'dw' && level >= dualWieldAt))) continue;
    if (pool === 'mh' && style === '2h') continue;
    if (pool === 'oh' && style === '2h') continue;
    for (const [id, usableAt] of data.pools[pool] || []) {
      if (usableAt > level + lookahead || seen.has(id)) continue;
      seen.add(id);
      const base = data.items[id];
      if (!base) continue;
      const inv = base.inv;
      if (pool === 'oh') {
        if (style === 'shield' && inv !== 14) continue;
        if (style === 'dw' && inv !== 13 && inv !== 22) continue;
        // Une arme en main gauche demande la maîtrise de l'ambidextrie.
        if ((inv === 13 || inv === 22) && level < dualWieldAt) continue;
      }
      if (data.token === 'HUNTER' && inv === 25) continue;
      if (role !== 'Healer' && healingOnly(base)) continue;
      // Un personnage de la Horde reçoit le jumeau Horde d'un objet de l'Alliance (et ses provenances).
      const item = (side === 'h' && base.side === 'a' && data.items[base.twin]) || base;
      if (item.side && item.side !== side && !item.twin) continue;
      // Un objet qu'on n'obtient que dans le camp adverse ne sert à rien.
      const open = sourcesFor(item, side);
      if (item.sources?.length && !open.length) continue;
      if (reachable && open.length && !open.some(reachable)) continue;
      if (seenOnly && !item.seen) continue;
      if (![...(item.sideGroups?.[side] ?? item.groups)].some((g) => allowed.has(g))) continue;
      const score = scoreItem(base, w, data.token);
      if (score >= minScore || (score > 0 && armourOnly(base))) {
        out.push({ item, usableAt, score, later: usableAt > level });
      }
    }
  }
  return out.sort((a, b) => b.score - a.score || a.item.id - b.item.id);
}

/**
 * Où farmer : les instances qui donnent au moins un objet du top 3 d'un emplacement.
 * Un 1er choix vaut 3 points, un 2e 2 points, un 3e 1 point.
 */
export function farmPlan(data, options) {
  const byInstance = new Map();
  for (const slot of SLOTS) {
    rankSlot(data, slot.key, { ...options, lookahead: 0 }).slice(0, 3).forEach(({ item }, rank) => {
      for (const source of sourcesFor(item, options.side)) {
        if (!source.inst) continue;
        let entry = byInstance.get(source.inst);
        if (!entry) byInstance.set(source.inst, (entry = { inst: source.inst, points: 0, picks: [] }));
        // Une arme peut figurer dans deux emplacements : on ne la compte qu'une fois.
        if (entry.picks.some((p) => p.item.id === item.id)) continue;
        entry.points += 3 - rank;
        entry.picks.push({ slot: slot.label, rank, item, source });
      }
    });
  }
  return [...byInstance.values()].sort((a, b) => b.points - a.points || b.picks.length - a.picks.length);
}

/** Meilleur rang de chaque objet parmi tous les emplacements, toutes provenances PvE confondues. */
export function rankIndex(data, options) {
  const index = new Map();
  for (const slot of SLOTS) {
    rankSlot(data, slot.key, { ...options, lookahead: 0, sources: null, seenOnly: false })
      .forEach(({ item, score }, n) => {
        const known = index.get(item.id);
        if (!known || n < known.rank) index.set(item.id, { rank: n, score, slot: slot.label });
      });
  }
  return index;
}
