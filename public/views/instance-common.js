// Commun aux pages de donjon et de raid : « mon personnage » et lignes de butin.
import { rankIndex } from '../lib/gear.js';
import { setState, state } from '../state.js';
import { CLASS_INFO, fmtChance, h, itemLink, label, load, select, sourceTag } from '../ui.js';

/** Charge la classe choisie et calcule le rang de chaque objet pour ce personnage. */
export async function loadMe(level, content) {
  const data = await load(state.me.cls);
  const spec = data.specs.find((s) => s.name === state.me.spec) || data.specs[0];
  const ranks = rankIndex(data, { spec: spec.name, level, side: state.side, content });
  const usableAt = new Map();
  for (const pool of Object.values(data.pools)) {
    for (const [id, at] of pool) usableAt.set(id, Math.min(at, usableAt.get(id) ?? at));
  }
  return { spec, ranks, usableAt, level };
}

/** Sélecteurs de classe et de spécialisation (la faction se règle en haut de page). */
export function meControls(index, me, onchange) {
  const update = (patch) => {
    setState(patch);
    onchange();
  };
  const cls = index.classes.find((c) => c.slug === state.me.cls) || index.classes[0];
  return [
    select('Ma classe', cls.slug, index.classes.map((c) => [c.slug, CLASS_INFO[c.slug][0]]),
      (slug) => update({ me: { cls: slug, spec: null } })),
    select('Spécialisation', me.spec.name, cls.specs.map((s) => [s.name, label(s)]),
      (spec) => update({ me: { cls: cls.slug, spec } })),
  ];
}

export const TOP = 5;
export const isTop = (me, id) => (me.ranks.get(id)?.rank ?? Infinity) < TOP;

function badge(me, id) {
  const found = me.ranks.get(id);
  if (found) {
    return h('b', {
      class: `badge${found.rank < TOP ? ' gold' : ''}`,
      title: `N° ${found.rank + 1} pour l'emplacement « ${found.slot} » au niveau ${me.level}`,
    }, `#${found.rank + 1}`);
  }
  const at = me.usableAt.get(id);
  if (at > me.level) return h('b', { class: 'badge', title: 'Utilisable plus tard' }, `niv. ${at}`);
  return h('b', { class: 'badge', title: 'Pas utile à cette spécialisation' }, '—');
}

/** Chance de tomber, en disant si elle a été mesurée sur Forever ou reprise de WoW Classic. */
function chance(entry) {
  if (!entry.pct) return null;
  if (entry.classicRate) {
    return h('span', { class: 'classic-rate', title: 'Taux de WoW Classic, pas encore mesuré sur Forever' },
      `${fmtChance(entry.pct)} (taux Classic)`);
  }
  return h('span', { title: entry.kills && `Mesuré sur ${entry.kills} butins dans Forever` }, fmtChance(entry.pct));
}

/** Une ligne de butin : rang pour mon personnage, nom, chance de tomber. */
export function lootRow(items, me, entry, note) {
  const item = items[entry.id];
  return h('li', { class: isTop(me, entry.id) ? 'top' : '' },
    item.equip ? badge(me, entry.id) : h('b', { class: 'badge' }),
    h('div', { class: 'item-main' },
      itemLink({ ...item, stats: item.stats || {} }, { colored: true }),
      note && h('small', {}, note)),
    h('span', { class: 'chance' }, chance(entry), sourceTag(entry.label)));
}
