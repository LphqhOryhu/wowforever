// Import de l'équipement d'un personnage et calcul des prochaines améliorations.
// Le gain est mesuré avec les mêmes poids de statistiques que le classement (scoreItem) : une estimation,
// pas une simulation de DPS.
import { rankSlot, scoreItem, weightsProfile } from './gear.js';
import { craftOf } from './guild-rules.js';

/**
 * Lignes à taper dans le chat en jeu, l'une après l'autre (255 caractères au plus chacune). La dernière met le
 * résultat « objets;statistiques » dans la zone de saisie, prêt à copier.
 */
export const MACROS = [
  '/run I={} for i=1,19 do local l=GetInventoryItemLink("player",i) if l then I[#I+1]=l:match("item:(%d+)") end end',
  '/run S={} for i=1,5 do S[#S+1]=UnitStat("player",i) end S[#S+1]=GetCritChance() S[#S+1]=GetSpellCritChance(2) ' +
    'local a,b,c=UnitAttackPower("player") S[#S+1]=a+b+c S[#S+1]=GetSpellBonusDamage(2) S[#S+1]=GetSpellBonusHealing()',
  '/run local e=ChatFrame1EditBox e:Show() e:SetText(table.concat(I," ")..";"..table.concat(S,",")) e:HighlightText()',
];

// Ordre des valeurs de la deuxième ligne de la macro.
export const STAT_LABELS = ['Force', 'Agilité', 'Endurance', 'Intelligence', 'Esprit', 'Critique (mêlée)',
  'Critique (sorts)', "Puissance d'attaque", 'Dégâts des sorts', 'Soins'];

/** Statistiques du personnage après le « ; » du texte collé, ou null. */
export function parseStats(text) {
  const values = (text.split(';')[1] || '').split(',').map(Number);
  return values.length === STAT_LABELS.length && values.every(Number.isFinite) ? values : null;
}

/** Numéros d'objets d'un texte collé : liens « item:123:… » ou simples nombres. */
export function parseIds(text) {
  text = text.split(';')[0];
  const links = [...text.matchAll(/item:(\d+)/g)].map((m) => Number(m[1]));
  const found = links.length ? links : [...text.matchAll(/\d+/g)].map((m) => Number(m[0]));
  return found.filter((id) => id > 0);
}

// Type d'emplacement du jeu (InventoryType) -> emplacement du site.
const INV_SLOT = {
  1: 'head', 2: 'neck', 3: 'shoulder', 5: 'chest', 20: 'chest', 6: 'waist', 7: 'legs', 8: 'feet', 9: 'wrist',
  10: 'hands', 11: 'finger', 12: 'trinket', 16: 'back', 13: 'weapon', 21: 'mh', 22: 'oh', 14: 'oh', 23: 'oh',
  17: '2h', 15: 'ranged', 25: 'ranged', 26: 'ranged', 28: 'ranged',
};
const PAIRS = new Set(['finger', 'trinket']);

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
