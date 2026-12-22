// Montée des métiers de fabrication : paliers, étapes qui restent et pièces utiles à un personnage.
// Les parcours eux-mêmes sont dans lib/craft-paths.js.
import { PROFESSION_FR } from './character.js';
import { CRAFT_PATHS } from './craft-paths.js';
import { rankSlot, SLOTS, sourcesFor } from './gear.js';
import { MAX_SKILL } from './guild-rules.js';

/** Paliers d'un métier : compétence maximale, et ce que le maître demande pour passer au palier. */
export const RANKS = [
  { name: 'Apprenti', max: 75, level: 1, skill: 0 },
  { name: 'Compagnon', max: 150, level: 10, skill: 50 },
  { name: 'Expert', max: 225, level: 20, skill: 125 },
  { name: 'Artisan', max: MAX_SKILL, level: 35, skill: 200 },
];
/** La compétence qu'un personnage de ce niveau peut atteindre. */
export const skillCap = (level) => RANKS.findLast((r) => level >= r.level).max;
/** Le palier où l'on s'entraîne à cette compétence. */
export const rankAt = (skill) => RANKS.find((r) => skill <= r.max) || RANKS.at(-1);

/** Compétence où un parcours commence une pièce : le maître l'enseigne donc déjà, même si ForeverDB dit plus haut. */
const TAUGHT_AT = new Map();
for (const { steps } of Object.values(CRAFT_PATHS)) {
  for (const s of steps) if (s.item) TAUGHT_AT.set(s.item, Math.min(s.from, TAUGHT_AT.get(s.item) ?? Infinity));
}
const skillFor = (item, source) => Math.min(source.skill, TAUGHT_AT.get(item.id) ?? Infinity);

/**
 * Rendez-vous des métiers pendant la montée, comme les tâches de classe (lib/class-path.js). `rank` et `capped` (le
 * plafond du palier d'avant) servent quand on connaît la compétence du perso (lib/route.js) ; sinon, le niveau décide.
 */
export const CRAFT_TASKS = Object.entries(CRAFT_PATHS).flatMap(([profession, { task, trainers, specs, specAt }]) => {
  const common = { side: 'h', professions: [profession] };
  const name = PROFESSION_FR[profession];
  const visit = (key, at, from, to) => {
    const rank = RANKS[at];
    const capped = RANKS[at - 1].max;
    const master = `deviens ${rank.name} chez ${trainers.h[rank.name]}.`;
    return {
      ...common, id: `${task}-${key}`, from, to, rank, capped, text: `${name} : à ${rank.skill} de compétence, ${master}`,
      cappedText: `${name} : tu es au plafond (${capped}). Pour continuer, ${master}`,
    };
  };
  return [visit('expert', 2, 20, 24), visit('artisan', 3, 35, 39), ...(specs ? [{
    ...common, id: `${task}-specialite`, from: 40, to: 45,
    text: `${name} : à ${specAt} de compétence, choisis ta spécialisation. Elles sont dans « Métiers ».`,
  }] : [])];
});

// Fabrications par point de compétence, à peu près, quand une étape ne sert qu'à monter.
const CRAFTS_PER_POINT = 1.5;
const totalOf = (steps, value) => steps.reduce((sum, s) => sum + value(s), 0);
const eachOf = (s, name) => s.mats.find(([x]) => x === name)?.[1] || 0;

/**
 * Ce qu'il reste à fabriquer de `skill` à `target` : les étapes, avec le nombre de fabrications qui reste. Une étape à
 * garder est comptée, dans les guides, pour tout ce qui l'utilise jusqu'à 300 : on n'en demande que ce qui sert avant
 * `target`, sans descendre sous ce qu'il faut pour monter.
 */
export function stepsLeft(steps, skill, target) {
  const need = new Map();
  const left = steps.filter((s) => s.to > skill && s.from < target).reverse().map((s) => {
    const [from, to] = [Math.max(s.from, skill), Math.min(s.to, target)];
    const stocked = s.keep && totalOf(steps, (x) => (x.makes === s.makes ? x.count : 0))
      === totalOf(steps, (x) => x.count * eachOf(x, s.makes));
    const count = stocked
      ? Math.min(s.count, Math.max(Math.ceil(CRAFTS_PER_POINT * (s.to - s.from)), need.get(s.makes) || 0)) : s.count;
    const crafts = Math.max(1, Math.ceil((count * (to - from)) / (s.to - s.from)));
    if (s.keep) need.set(s.makes, Math.max(0, (need.get(s.makes) || 0) - crafts));
    for (const [name, each] of s.mats) need.set(name, (need.get(name) || 0) + each * crafts);
    return { ...s, from, to, left: crafts };
  });
  return left.reverse();
}

/** Matériaux à réunir pour ces étapes [[nom, nombre]] ; ce qu'une étape produit sert aux suivantes. */
export function materialsFor(steps) {
  const stock = new Map();
  const need = new Map();
  for (const s of steps) {
    for (const [name, each] of s.mats) {
      const wanted = each * s.left;
      const used = Math.min(wanted, stock.get(name) || 0);
      stock.set(name, (stock.get(name) || 0) - used);
      if (wanted > used) need.set(name, (need.get(name) || 0) + wanted - used);
    }
    if (s.keep) stock.set(s.makes, (stock.get(s.makes) || 0) + s.left);
  }
  return [...need].sort((a, b) => b[1] - a[1]);
}

/**
 * Ce qu'un artisan peut fabriquer d'utile à un personnage : pour chaque emplacement, sa meilleure pièce avec ce métier
 * et cette compétence. `rank` : sa place face à tout ce qui est accessible au même niveau (1 : rien ne fait mieux).
 * sources, reachable : options de rankSlot.
 */
export function craftPicks(data, { profession, skill, ...options }) {
  const picks = [];
  for (const { key, label } of SLOTS) {
    const all = rankSlot(data, key, { ...options, content: 'dungeon' });
    const recipe = (r) => sourcesFor(r.item, options.side)
      .find((s) => s.profession === profession && skillFor(r.item, s) <= skill);
    const at = all.findIndex(recipe);
    if (at < 0) continue;
    const source = recipe(all[at]);
    picks.push({ ...all[at], key, slot: label, rank: at + 1, source, skill: skillFor(all[at].item, source) });
  }
  return picks.sort((a, b) => a.rank - b.rank || b.score - a.score);
}
