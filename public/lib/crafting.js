// Montée des métiers de fabrication : paliers, parcours du travail du cuir et pièces utiles à un personnage.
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

/** Maîtres du travail du cuir, par camp et par palier. */
export const LEATHER_TRAINERS = {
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

/**
 * Parcours du travail du cuir : `item` (numéro, quand c'est une pièce d'équipement) ou `makes` (matériau), `count`
 * fabrications, `mats` pour une seule. `keep` : à garder pour une étape suivante. `pattern` : le patron s'achète ou se
 * trouve, le reste s'apprend chez le maître.
 */
export const LEATHER_STEPS = [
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
  { from: 170, to: 175, item: 5966, makes: "Gants de gardien", count: 5, mats: [[HEAVY, 4], [HEAVY_HIDE, 1], [SILK,
    1]] },
  { from: 175, to: 176, makes: THICK, count: 1, keep: true, mats: [[HEAVY, 6]] },
  { from: 176, to: 181, item: 5966, makes: "Gants de gardien", count: 5, mats: [[HEAVY, 4], [HEAVY_HIDE, 1], [SILK,
    1]] },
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

/** Spécialisations du travail du cuir, au choix à 225 de compétence et au niveau 40. */
export const LEATHER_SPECS = [
  { name: "Tribal", h: "Se'Jib, en Strangleronce (36,5 / 34,1)", text: "Harnais et jambières de l'ours de guerre, " +
    "diablosaure : Force, Agilité et puissance d'attaque. C'est celle d'un druide tank ou félin." },
  { name: "Élémentaire", h: "Brumn Winterhoof, en Arathi (28,2 / 45,0)",
    text: "Pièces tempétueuses : critique et esquive, plus la résistance au Feu." },
  { name: "Écailles de dragon", h: "Thorkaf Dragoneye, dans les Terres ingrates (62,5 / 57,5)",
    text: "Mailles en écailles de dragon, donc surtout pour un chaman ou un chasseur au niveau 40." },
];

const LEATHERWORKING = ['Leatherworking'];

/** Rendez-vous du métier pendant la montée, comme les tâches de classe (lib/class-path.js). */
export const CRAFT_TASKS = [
  { id: 'm-expert', from: 20, to: 24, side: 'h', professions: LEATHERWORKING, text: "Travail du cuir : à 125 de " +
    `compétence, deviens Expert chez ${LEATHER_TRAINERS.h.Expert}.` },
  { id: 'm-artisan', from: 35, to: 39, side: 'h', professions: LEATHERWORKING, text: "Travail du cuir : à 200 de " +
    `compétence, deviens Artisan chez ${LEATHER_TRAINERS.h.Artisan}.` },
  { id: 'm-specialite', from: 40, to: 45, side: 'h', professions: LEATHERWORKING, text: "Travail du cuir : à 225 de " +
    "compétence, choisis ta spécialisation. Les trois sont dans « Métiers »." },
];

/** Ce qu'il reste à fabriquer de `skill` à `target` : les étapes, avec le nombre de fabrications qui reste. */
export function stepsLeft(steps, skill, target) {
  return steps.filter((s) => s.to > skill && s.from < target).map((s) => {
    const [from, to] = [Math.max(s.from, skill), Math.min(s.to, target)];
    return { ...s, from, to, left: Math.max(1, Math.ceil((s.count * (to - from)) / (s.to - s.from))) };
  });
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
    const recipe = (r) => sourcesFor(r.item, options.side).find((s) => s.profession === profession && s.skill <= skill);
    const at = all.findIndex(recipe);
    if (at < 0) continue;
    picks.push({ ...all[at], key, slot: label, rank: at + 1, source: recipe(all[at]) });
  }
  return picks.sort((a, b) => a.rank - b.rank || b.score - a.score);
}
