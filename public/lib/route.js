// La route d'un personnage : ce qui, dans les routes de l'Alliance et de la Horde, s'adresse à lui.
// Un personnage a : cls, spec, race, side ('a' ou 'h'), level et professions [{ profession, skill }].
import { classPath } from './class-path.js';
import { CRAFT_TASKS } from './crafting.js';
import { HORDE_DUNGEONS, HORDE_EXTRAS, HORDE_LIBRARY, HORDE_SLEEPING_BAG, hordeSteps } from './horde.js';
import {
  DUNGEONS, EXTRAS, GATHERING, GATHERING_TRAINERS, isWinterVeil, MAGE_TASKS, OTHER_STARTS, REMINDERS, SLEEPING_BAG,
  SLEEPING_BAG_LEVEL, STEPS, talentOrder,
} from './leveling.js';
import { levelingPath, pointsAt, preferredPurpose, rankKey, replay } from './talents.js';

/** Métiers de récolte, et la ligne de GATHERING qui les concerne. */
export const GATHERERS = {
  Herbalism: ['À cueillir', 'herbs'], Mining: ['À miner', 'ores'], Skinning: ['À dépecer', 'hides'],
};
const gathererCount = (char) => char.professions.filter((p) => GATHERERS[p.profession]).length;
export const hasProfession = (char, profession) => char.professions.some((p) => p.profession === profession);

/** Vrai si une entrée (tâche, à-côté, rappel) s'adresse à ce personnage. */
const meantFor = (char) => (x) =>
  (!x.side || x.side === char.side)
  && (!x.cls || x.cls.includes(char.cls))
  && (!x.spec || x.spec === char.spec)
  && (!x.race || x.race.includes(char.race))
  && (!x.gathering || gathererCount(char) >= x.gathering)
  && (!x.professions || x.professions.every((p) => hasProfession(char, p)));

/** Les étapes de l'Alliance : départ selon la race, sans les quêtes de mage pour les autres classes. */
function allianceSteps({ race, cls }) {
  const start = OTHER_STARTS[race];
  const steps = start ? [start, ...STEPS.filter((s) => s.from > start.to)] : STEPS;
  if (cls === 'mage') return steps;
  return steps.map((s) => ({ ...s, todo: s.todo.filter(([id]) => !MAGE_TASKS.has(id)) }));
}

/**
 * Un rendez-vous de métier se règle sur la compétence du perso quand on la connaît : affiché dès qu'il peut y aller, et
 * jusqu'à ce qu'elle dépasse le plafond d'avant. Sans elle, le niveau décide.
 */
const dueBySkill = (char) => (task) => {
  const skill = task.rank && char.professions.find((p) => task.professions.includes(p.profession))?.skill;
  if (!skill) return task;
  return skill >= task.rank.skill && skill <= task.capped
    && { ...task, from: task.rank.level, to: 60, text: skill === task.capped ? task.cappedText : task.text };
};

const sleepingBag = (side) => ({
  id: 'sac-de-couchage', from: SLEEPING_BAG_LEVEL, to: 60, soon: SLEEPING_BAG_LEVEL,
  title: 'Sac de couchage douillet',
  intro: 'Une minute allongé donne +1 % d\'XP, jusqu\'à +3 % pendant une heure. Le bonus reste si tu meurs, et un ' +
    'seul sac suffit pour tout le groupe. Fais les trois premières étapes tôt pour le sac de 12 places, puis le ' +
    'reste entre 20 et 25. Aucun combat, 10 950 XP en tout.',
  steps: side === 'h' ? HORDE_SLEEPING_BAG : SLEEPING_BAG,
});

/**
 * Tout ce que la route dit à ce personnage : étapes, donjons, sorts, tâches et chaînes de classe, à-côtés, livres,
 * récolte et rappels. Le niveau n'intervient qu'ensuite, avec les fonctions ci-dessous.
 */
export function routeFor(char) {
  const horde = char.side === 'h';
  const mine = meantFor(char);
  const path = classPath(char.cls);
  return {
    steps: horde ? hordeSteps(char.race) : allianceSteps(char),
    dungeons: horde ? HORDE_DUNGEONS : DUNGEONS,
    trainer: path.trainer,
    spells: path.spells,
    combat: path.combat,
    items: path.items,
    tasks: [...path.tasks, ...CRAFT_TASKS.filter(mine).map(dueBySkill(char)).filter(Boolean)].filter(mine),
    chains: [...path.chains.filter(mine), sleepingBag(char.side)],
    needs: path.needs.filter(mine),
    extras: [...(horde ? HORDE_EXTRAS : []), ...EXTRAS].filter(mine),
    library: horde ? HORDE_LIBRARY : null,
    gathering: gathererCount(char) ? GATHERING : null,
    trainers: GATHERING_TRAINERS[char.side],
    reminders: REMINDERS.filter(mine),
  };
}

const within = (level) => (x) => level >= x.from && level <= x.to;

export const stepAt = (route, level) => route.steps.find(within(level));
export const nextStep = (route, level) => route.steps.find((s) => s.from > level);
export const gatheringAt = (level) => GATHERING.find(within(level));
export const tasksAt = (route, level) => route.tasks.filter(within(level));

/** Les chaînes de quêtes ouvertes à ce niveau, ou bientôt (`soon` niveaux d'avance, quatre par défaut). */
export const chainsAt = (route, level) =>
  route.chains.filter((c) => level >= c.from - (c.soon ?? 4) && level <= c.to);

/** Les donjons du moment (les facultatifs en dernier) et le prochain conseillé. */
export function dungeonsAt(route, level) {
  return {
    now: route.dungeons.filter(within(level)).sort((a, b) => Boolean(a.optional) - Boolean(b.optional)),
    next: route.dungeons.find((d) => d.from > level && !d.optional),
  };
}

/** Les pièces à prévoir hors donjon (les incontournables d'abord) et la prochaine. */
export function itemsAt(route, level) {
  return {
    now: route.items.filter(within(level)).sort((a, b) => Boolean(b.must) - Boolean(a.must) || b.from - a.from),
    next: route.items.find((i) => i.from > level),
  };
}

export function extrasAt(route, level, date = new Date()) {
  const open = route.extras.filter((x) => !x.veil || isWinterVeil(date));
  const later = open.filter((x) => x.from > level).sort((a, b) => a.from - b.from);
  return { now: open.filter(within(level)), next: later.slice(0, 2) };
}

/**
 * Les talents d'un personnage de ce niveau : `order` (tous les points, du niveau 10 au bout du build), `spent` et
 * `ranks` à ce niveau, `respec` (le prochain niveau où il faut redistribuer ses points). Le mage Givre suit l'ordre de
 * sa route, les autres celui que donnent les builds publiés.
 */
export function talentPlan(data, spec, level) {
  const guided = data.slug === 'mage' && spec.name === 'Frost';
  const segments = guided
    ? [{ from: 0, order: talentOrder(data.trees) }]
    : levelingPath(data.trees, data.layout, spec.builds.filter((b) => b.purpose === preferredPurpose(spec.role)));
  const { order } = segments.findLast((s) => s.from <= level) || segments[0];
  const spent = order.slice(0, pointsAt(level));
  const respec = segments.slice(1).find((s) => s.from > level)?.from;
  return { guided, order, spent, ranks: replay(data.trees, spent).ranks, respec };
}

/** Le n-ième point d'un ordre : le talent, et le rang qu'il atteint. */
export function pointOf(trees, order, n) {
  const [tree, index] = order[n];
  const key = rankKey(tree, index);
  const rank = order.slice(0, n + 1).filter((p) => rankKey(...p) === key).length;
  return { tree, index, key, rank, talent: trees[tree].talents[index] };
}

/** Compétence de dépeçage demandée par un monstre de ce niveau (règle de WoW Classic). */
export const skinningFor = (level) => (level <= 10 ? 1 : level < 20 ? (level - 10) * 10 : level * 5);
