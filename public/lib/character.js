// Import de l'équipement d'un personnage et calcul des prochaines améliorations.
// Le gain est mesuré avec les mêmes poids de statistiques que le classement (scoreItem) : une estimation,
// pas une simulation de DPS.
import { rankSlot, scoreItem, weightsProfile } from './gear.js';
import { craftOf } from './guild-rules.js';

/**
 * Lignes à taper dans le chat en jeu, l'une après l'autre (255 caractères au plus chacune). La dernière met le
 * résultat dans la zone de saisie, prêt à copier :
 * « objets ; statistiques ; niveau ; compétences ; nom ; CLASSE|Faction|Race ». Les objets sont dans l'ordre des emplacements du jeu
 * (1 à 19, 0 pour un emplacement vide) ; les compétences sont « nom=rang » séparées par des virgules.
 */
export const MACROS = [
  '/run I={} for i=1,19 do local l=GetInventoryItemLink("player",i) I[i]=l and l:match("item:(%d+)") or 0 end ' +
    'C=select(2,UnitClass("player")).."|"..UnitFactionGroup("player").."|"..UnitRace("player")',
  // UnitStat rend d'abord la valeur de base, puis la valeur avec l'équipement : on garde la seconde.
  '/run S={} for i=1,5 do local _,v=UnitStat("player",i) S[i]=v end S[6]=GetCritChance() S[7]=GetSpellCritChance(2) ' +
    'local a,b,c=UnitAttackPower("player") S[8]=a+b+c S[9]=GetSpellBonusDamage(2) S[10]=GetSpellBonusHealing()',
  '/run ExpandSkillHeader(0) P={} for i=1,GetNumSkillLines() do local n,h,_,r=GetSkillLineInfo(i) ' +
    'if not h then P[#P+1]=n.."="..r end end',
  '/run local e=ChatFrame1EditBox e:Show() e:SetMaxLetters(0) e:SetText(table.concat(I," ")..";"..' +
    'table.concat(S,",")..";"..UnitLevel("player")..";"..table.concat(P,",")..";"..UnitName("player")..";"..C) e:HighlightText()',
];

// Ordre des valeurs de la deuxième ligne de la macro.
export const STAT_LABELS = ['Force', 'Agilité', 'Endurance', 'Intelligence', 'Esprit', 'Critique (mêlée)',
  'Critique (sorts)', "Puissance d'attaque", 'Dégâts des sorts', 'Soins'];

/** Statistiques du personnage après le premier « ; » du texte collé, ou null. */
export function parseStats(text) {
  const values = (text.split(';')[1] || '').split(',').map(Number);
  return values.length === STAT_LABELS.length && values.every(Number.isFinite) ? values : null;
}

// Emplacements du jeu (GetInventoryItemLink) -> emplacements du site ; chemise (4) et tabard (19) ne comptent pas.
export const GAME_SLOTS = {
  1: 'head', 2: 'neck', 3: 'shoulder', 5: 'chest', 6: 'waist', 7: 'legs', 8: 'feet', 9: 'wrist', 10: 'hands',
  11: 'finger', 12: 'finger', 13: 'trinket', 14: 'trinket', 15: 'back', 16: 'mh', 17: 'oh', 18: 'ranged',
};

// Emplacements du jeu -> noms d'emplacement de l'armurerie, pour ranger les objets d'un membre de la guilde.
const ARMORY_NAMES = {
  1: 'HEAD', 2: 'NECK', 3: 'SHOULDER', 5: 'CHEST', 6: 'WAIST', 7: 'LEGS', 8: 'FEET', 9: 'WRIST', 10: 'HANDS',
  11: 'FINGER_1', 12: 'FINGER_2', 13: 'TRINKET_1', 14: 'TRINKET_2', 15: 'BACK', 16: 'MAIN_HAND', 17: 'OFF_HAND',
  18: 'RANGED',
};
const CLASS_TOKENS = ['warrior', 'paladin', 'hunter', 'rogue', 'priest', 'shaman', 'mage', 'warlock', 'druid'];

/**
 * Objets du texte collé : liens « item:123:… », ou numéros. Une liste de 19 numéros (export en jeu) est lue
 * emplacement par emplacement : on rend aussi l'emplacement de chaque objet, sans la chemise ni le tabard.
 */
export function parseGear(text) {
  text = text.split(';')[0];
  const links = [...text.matchAll(/item:(\d+)/g)].map((m) => Number(m[1]));
  if (links.length) return { ids: links, placed: null, items: null };
  const numbers = [...text.matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (numbers.length !== 19) return { ids: numbers.filter((id) => id > 0), placed: null, items: null };
  const placed = new Map();
  const items = [];
  numbers.forEach((id, i) => {
    if (id > 0 && GAME_SLOTS[i + 1]) {
      placed.set(id, { key: GAME_SLOTS[i + 1], name: `Objet ${id}` });
      items.push({ id, slot: ARMORY_NAMES[i + 1] });
    }
  });
  return { ids: [...placed.keys()], placed, items };
}

/** Numéros d'objets d'un texte collé (voir parseGear). */
export const parseIds = (text) => parseGear(text).ids;

/** Métiers, en anglais et en français (noms du jeu) -> nom anglais des données. */
const PROFESSION_NAMES = {
  Blacksmithing: 'Blacksmithing', Forge: 'Blacksmithing',
  Leatherworking: 'Leatherworking', 'Travail du cuir': 'Leatherworking',
  Tailoring: 'Tailoring', Couture: 'Tailoring',
  Engineering: 'Engineering', 'Ingénierie': 'Engineering',
  Enchanting: 'Enchanting', Enchantement: 'Enchanting',
  Alchemy: 'Alchemy', Alchimie: 'Alchemy',
  Herbalism: 'Herbalism', Herboristerie: 'Herbalism',
  Mining: 'Mining', Minage: 'Mining',
  Skinning: 'Skinning', 'Dépeçage': 'Skinning',
  Cooking: 'Cooking', Cuisine: 'Cooking',
  'First Aid': 'First Aid', Secourisme: 'First Aid',
  Fishing: 'Fishing', 'Pêche': 'Fishing',
};
/** Nom français de chaque métier. */
export const PROFESSION_FR = {
  Blacksmithing: 'Forge', Leatherworking: 'Travail du cuir', Tailoring: 'Couture', Engineering: 'Ingénierie',
  Enchanting: 'Enchantement', Alchemy: 'Alchimie', Herbalism: 'Herboristerie', Mining: 'Minage',
  Skinning: 'Dépeçage', Cooking: 'Cuisine', 'First Aid': 'Secourisme', Fishing: 'Pêche',
};

/**
 * Tout ce que l'export en jeu donne : objets (et leur emplacement), statistiques, niveau, métiers et nom.
 * Les champs absents (ancienne macro, liens collés à la main) valent null ou une liste vide.
 */
export function parseExport(text) {
  const parts = text.trim().split(';');
  const { ids, placed, items } = parseGear(text);
  const level = Number(parts[2]);
  const professions = [];
  for (const entry of (parts[3] || '').split(',')) {
    const at = entry.lastIndexOf('=');
    const key = PROFESSION_NAMES[entry.slice(0, at).trim()];
    const skill = Number(entry.slice(at + 1));
    if (at > 0 && key && Number.isInteger(skill) && skill > 0 && !professions.some((p) => p.profession === key)) {
      professions.push({ profession: key, skill });
    }
  }
  const name = (parts[4] || '').trim();
  const [token, faction, race] = (parts[5] || '').split('|').map((x) => x.trim());
  const cls = token?.toLowerCase();
  return {
    ids, placed, items, stats: parseStats(text),
    cls: CLASS_TOKENS.includes(cls) ? cls : null,
    side: faction === 'Horde' ? 'h' : faction === 'Alliance' ? 'a' : null,
    race: race && race.length <= 24 ? race : null,
    level: Number.isInteger(level) && level >= 1 && level <= 60 ? level : null,
    professions,
    name: /^\p{L}[\p{L} '-]{1,23}$/u.test(name) ? name : null,
  };
}

// Type d'emplacement du jeu (InventoryType) -> emplacement du site.
const INV_SLOT = {
  1: 'head', 2: 'neck', 3: 'shoulder', 5: 'chest', 20: 'chest', 6: 'waist', 7: 'legs', 8: 'feet', 9: 'wrist',
  10: 'hands', 11: 'finger', 12: 'trinket', 16: 'back', 13: 'weapon', 21: 'mh', 22: 'oh', 14: 'oh', 23: 'oh',
  17: '2h', 15: 'ranged', 25: 'ranged', 26: 'ranged', 28: 'ranged',
};
const PAIRS = new Set(['finger', 'trinket']);

/**
 * Complète data.items avec les objets portés absents des données de la classe (data/worn-items.json : sans
 * provenance connue, JcJ, ou relevés à la main). Ils sont notés d'après leurs seules caractéristiques et ne sont
 * jamais proposés comme amélioration : les propositions viennent de data.pools. Renvoie le nombre d'objets ajoutés.
 */
export function addWornItems(data, worn, ids) {
  let added = 0;
  for (const id of ids) {
    const w = worn?.[id];
    if (data.items[id] || !w) continue;
    data.items[id] = {
      id, name: w.n, fr: w.f, inv: w.i, stats: w.s || {}, dps: w.d || 0, armor: w.a || 0, wand: w.w, sources: [],
      wornOnly: true,
    };
    added++;
  }
  return added;
}

/**
 * Prépare les objets d'un perso pour les calculs. own : ce que Blizzard dit de ses objets (roster.js, « worn »). Un objet
 * à bonus aléatoire n'a pas de statistiques dans les données du site : la version portée est rangée à part, sous un
 * numéro négatif, pour ne pas changer l'objet de base des classements. Rend les numéros à utiliser, dans le même ordre.
 */
export function dress(data, worn, ids, own) {
  addWornItems(data, { ...own, ...worn }, ids);
  return ids.map((id) => {
    const mine = own?.[id];
    const base = data.items[id];
    if (!mine?.s || !base || Object.keys(base.stats).length) return id;
    data.items[-id] = {
      ...base, id: -id, name: mine.n, fr: mine.n, stats: mine.s, armor: mine.a ?? base.armor, dps: mine.d ?? base.dps,
      random: undefined, wornOnly: true,
    };
    return -id;
  });
}

/** Range les objets portés par emplacement ; les objets inconnus ou en trop sont renvoyés à part. */
export function assign(data, ids) {
  const slots = {};
  const unknown = [];
  for (const id of ids) {
    let key = INV_SLOT[data.items[id]?.inv];
    if (key === 'weapon') key = slots.mh?.length ? 'oh' : 'mh';
    if (!key || (slots[key]?.length ?? 0) >= (PAIRS.has(key) ? 2 : 1)) {
      unknown.push(id);
      continue;
    }
    (slots[key] ||= []).push(id);
  }
  return { slots, unknown };
}

// Emplacements de l'armurerie -> emplacements du site (chemise et tabard ne comptent pas).
export const ARMORY_SLOTS = {
  HEAD: 'head', NECK: 'neck', SHOULDER: 'shoulder', BACK: 'back', CHEST: 'chest', WRIST: 'wrist', HANDS: 'hands',
  WAIST: 'waist', LEGS: 'legs', FEET: 'feet', FINGER_1: 'finger', FINGER_2: 'finger', TRINKET_1: 'trinket',
  TRINKET_2: 'trinket', MAIN_HAND: 'mh', OFF_HAND: 'oh', RANGED: 'ranged',
};

const ARMOUR = ['head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet', 'finger',
  'trinket', 'ranged'];

/**
 * Pour chaque emplacement, le meilleur objet qui dépasse celui qu'on porte, classé par gain.
 * options : { level, side, content, sources, seenOnly }. pct : gain en % du score de tout l'équipement.
 */
export function upgradePlan(data, specName, slots, options, opaque = {}) {
  const spec = data.specs.find((s) => s.name === specName);
  const level = options.content === 'raid' ? 60 : options.level;
  const w = spec.weights[weightsProfile(level)];
  const scoreOf = (id) => scoreItem(data.items[id], w, data.token);
  const total = Object.values(slots).flat().reduce((sum, id) => sum + scoreOf(id), 0) || 1;
  const weapons = slots['2h']?.length ? ['2h'] : ['mh', 'oh'];
  const upgrades = [];
  const crafts = [];
  for (const key of [...ARMOUR, ...weapons]) {
    const own = slots[key] || [];
    // Un objet porté mais inconnu ne peut pas être comparé : on ne propose rien pour cet emplacement. Une main
    // droite inconnue peut être une arme à deux mains : la main gauche vide ne veut alors rien dire.
    if (opaque[key] || (key === 'oh' && opaque.mh && !own.length)) continue;
    // On remplace le plus faible des objets portés, ou l'on remplit un emplacement vide.
    const worst = own.length < (PAIRS.has(key) ? 2 : 1)
      ? { id: null, score: 0 }
      : own.map((id) => ({ id, score: scoreOf(id) })).sort((a, b) => a.score - b.score)[0];
    const better = rankSlot(data, key, { ...options, spec: specName, lookahead: 0 })
      .filter((r) => !own.includes(r.item.id) && r.score > worst.score + 1e-9);
    if (!better.length) continue;
    const upgrade = (r, alternatives = []) => {
      const gain = r.score - worst.score;
      return {
        key, item: r.item, replaces: worst.id, empty: worst.id === null, gain, pct: (100 * gain) / total,
        slotPct: worst.score > 0 ? (100 * gain) / worst.score : null, alternatives,
      };
    };
    upgrades.push(upgrade(better[0], better.slice(1, 3).map((r) => r.item)));
    // Le meilleur objet qu'un artisan peut fabriquer pour cet emplacement, même si un autre le dépasse.
    const crafted = better.find((r) => craftOf(r.item));
    if (crafted) crafts.push(upgrade(crafted));
  }
  upgrades.sort((a, b) => b.gain - a.gain);
  crafts.sort((a, b) => b.gain - a.gain);
  return { total, upgrades, crafts, pct: upgrades.reduce((sum, u) => sum + u.pct, 0) };
}

// Emplacements du bilan : les anneaux et les bijoux comptent deux fois, les armes forment un seul ensemble.
const REPORT_SLOTS = [
  ['head'], ['neck'], ['shoulder'], ['back'], ['chest'], ['wrist'], ['hands'], ['waist'], ['legs'], ['feet'],
  ['finger', 0], ['finger', 1], ['trinket', 0], ['trinket', 1], ['weapons'], ['ranged'],
];

/**
 * Bilan d'équipement : pour chaque emplacement, la part du meilleur objet accessible que l'on porte (sur 100),
 * et le score global, pondéré par la valeur de chaque emplacement (un cou compte moins qu'une arme).
 * options : { level, side, content, sources, seenOnly }. opaque : emplacements portés mais inconnus.
 * Les emplacements où rien ne se classe (bijoux souvent, faute d'effets chiffrés) ne comptent pas.
 */
export function gearReport(data, specName, slots, options, opaque = {}) {
  const spec = data.specs.find((s) => s.name === specName);
  const level = options.content === 'raid' ? 60 : options.level;
  const w = spec.weights[weightsProfile(level)];
  const scoreOf = (id) => scoreItem(data.items[id], w, data.token);
  const ranked = (key) => rankSlot(data, key, { ...options, spec: specName, lookahead: 0 });

  // Armes : l'ensemble porté (deux mains, ou main droite et main gauche) face au meilleur des deux ensembles.
  const best2h = ranked('2h')[0];
  const bestMh = ranked('mh')[0];
  const bestOh = ranked('oh')[0];
  const pairScore = (bestMh?.score || 0) + (bestOh?.score || 0);
  const weaponTargets = (best2h?.score || 0) >= pairScore
    ? [{ key: '2h', best: best2h }].filter((t) => t.best)
    : [{ key: 'mh', best: bestMh }, { key: 'oh', best: bestOh }].filter((t) => t.best);
  const wears2h = Boolean(slots['2h']?.length);

  const rows = [];
  for (const [key, n] of REPORT_SLOTS) {
    if (key === 'weapons') {
      const own = wears2h ? slots['2h'] : [...(slots.mh || []), ...(slots.oh || [])];
      const best = weaponTargets.reduce((sum, t) => sum + t.best.score, 0);
      if (!best) continue;
      const unknown = opaque.mh || opaque.oh || opaque['2h'];
      const owned = own.reduce((sum, id) => sum + scoreOf(id), 0);
      rows.push({
        key, own, best, owned: Math.min(owned, best), unknown: Boolean(unknown),
        targets: weaponTargets.filter((t) => !own.includes(t.best.item.id)).map((t) => t.best),
        bestItems: weaponTargets.map((t) => t.best),
      });
      continue;
    }
    const list = ranked(key);
    // Pour une paire, le n-ième meilleur objet face au n-ième objet porté (du meilleur au moins bon).
    const index = n ?? 0;
    const best = list[index];
    if (!best || best.score <= 0) continue;
    const own = (slots[key] || []).map((id) => ({ id, score: scoreOf(id) })).sort((a, b) => b.score - a.score);
    const mine = own[index];
    // Objet à chercher. Pour une paire, les k meilleurs objets déjà portés occupent les k premières lignes ; les
    // suivantes reçoivent, dans l'ordre, ceux du top 2 qui manquent.
    const ownIds = own.map((o) => o.id);
    const missing = list.slice(0, 2).filter((r) => !ownIds.includes(r.item.id));
    const target = n === undefined ? (ownIds.includes(best.item.id) ? null : best) : missing[n - (2 - missing.length)];
    rows.push({
      key, pair: n, own: mine ? [mine.id] : [], best: best.score, owned: Math.min(mine?.score || 0, best.score),
      // Porté mais inconnu des données : on ne peut pas le comparer.
      unknown: Boolean(opaque[key]) && index >= own.length,
      targets: target && !(mine && mine.score >= target.score) ? [target] : [],
      bestItems: [best],
    });
  }
  for (const r of rows) r.pct = Math.round((100 * r.owned) / r.best);
  const counted = rows.filter((r) => !r.unknown);
  const best = counted.reduce((sum, r) => sum + r.best, 0);
  const owned = counted.reduce((sum, r) => sum + r.owned, 0);
  return {
    score: best ? Math.round((100 * owned) / best) : 0,
    rows,
    weakest: counted.filter((r) => r.pct < 100).sort((a, b) => a.pct - b.pct).slice(0, 3),
    weaponKeys: weaponTargets.map((t) => t.key),
  };
}

/**
 * Ce qu'il reste à aller chercher, rangé par provenance principale : donjons (par instance), artisanat (avec le
 * total des matériaux), quêtes et le reste. sourceOf(item) donne la provenance principale.
 */
export function shoppingList(report, sourceOf) {
  const seen = new Set();
  const instances = new Map();
  const crafts = [];
  const others = [];
  const mats = new Map();
  for (const row of report.rows) {
    for (const target of row.targets) {
      const item = target.item;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const source = sourceOf(item);
      const entry = { item, row, source };
      if (source?.inst) {
        const list = instances.get(source.inst) || [];
        list.push(entry);
        instances.set(source.inst, list);
      } else if (source?.profession) {
        crafts.push(entry);
        for (const [id, count] of source.mats || []) mats.set(id, (mats.get(id) || 0) + count);
      } else {
        others.push(entry);
      }
    }
  }
  return {
    // Les instances qui donnent le plus d'objets à chercher d'abord.
    instances: [...instances].map(([inst, entries]) => ({ inst, entries }))
      .sort((a, b) => b.entries.length - a.entries.length),
    crafts,
    others,
    mats: [...mats].sort((a, b) => b[1] - a[1]),
    count: seen.size,
  };
}
