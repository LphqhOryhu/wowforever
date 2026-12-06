// Équipement BiS en donjon (avant raid) ou en raid, et « où farmer ».
import { farmPlan, rankSlot, SLOTS, SOURCE_GROUPS, STAT_NAMES, weightsProfile } from '../lib/gear.js';
import { effectiveLevel, setState, state } from '../state.js';
import { check, fmt, h, itemLink, label, sortedSources, sourceTag } from '../ui.js';

let filtersOpen = false;

function itemRow({ item, score, usableAt, later }, rank, best) {
  const sources = sortedSources(item, state.content);
  const source = sources[0];
  return h('li', { class: later ? 'later' : rank === 0 ? 'top' : '' },
    h('span', { class: 'rank' }, later ? `Niv. ${usableAt}` : String(rank + 1)),
    h('div', { class: 'item-main' },
      itemLink(item),
      h('small', {}, source ? source.text : 'Provenance inconnue', source && sourceTag(source.label),
        sources.length > 1 && ` +${sources.length - 1}`)),
    h('span', { class: 'score', title: 'Score pondéré selon la spécialisation' }, fmt(score),
      h('i', { style: `width:${Math.max(4, Math.min(100, (score / best) * 100))}%` })),
  );
}

/** Raids dont la source ne connaît encore aucun butin. */
const unknownLoot = (raids) =>
  raids.raids.filter((r) => !r.bosses.some((b) => b.loot.length)).map(label).join(', ');

/** Instances qui donnent le plus d'objets du top 3 du joueur. */
function farmPanel(data, index, options, level, unknown) {
  const raid = state.content === 'raid';
  const instances = new Map(index.dungeons.map((d) => [d.id, { ...d, href: `#/dungeons/${d.id}` }]));
  if (raid) {
    for (const r of index.raids) {
      if (r.instance) instances.set(r.instance, { name: r.name, fr: r.fr, href: `#/raids/${r.key}`, raid: true });
    }
  }
  const plan = farmPlan(data, options)
    .filter((e) => instances.has(e.inst) && (instances.get(e.inst).min ?? 0) <= level + 2)
    .slice(0, 6);
  return h('section', { class: 'farm' },
    h('h2', {}, raid ? 'Où trouver ton équipement' : 'Quels donjons farmer'),
    h('p', { class: 'muted' },
      'Instances qui donnent des objets de ton top 3 par emplacement (butin de boss et quêtes de donjon). ',
      raid && unknown && `Butin pas encore connu : ${unknown}.`),
    plan.length
      ? h('div', { class: 'slots' }, plan.map(({ inst, picks }) => {
        const target = instances.get(inst);
        return h('article', { class: 'slot' },
          h('h3', {}, h('a', { href: target.href }, label(target)),
            h('small', {}, target.raid ? ' · raid' : ` · niv. ${target.min}-${target.max}`)),
          h('ul', { class: 'picks' }, picks.sort((a, b) => a.rank - b.rank).map((p) =>
            h('li', {},
              h('b', { class: p.rank === 0 ? 'gold' : '' }, `#${p.rank + 1}`),
              h('div', { class: 'item-main' }, itemLink(p.item), h('small', {}, `${p.slot} · ${p.source.text}`))))));
      }))
      : h('p', {}, 'Aucun objet de ton top 3 ne vient d\'une instance accessible à ce niveau avec ces filtres.'));
}

export function gearView({ data, index, raids, spec, render }) {
  const level = effectiveLevel();
  const raid = state.content === 'raid';
  const unknown = unknownLoot(raids);
  const options = {
    spec: spec.name, level, side: state.side, content: state.content,
    sources: state.sources, seenOnly: state.seenOnly,
  };
  const update = (patch) => {
    setState(patch);
    render();
  };

  const filters = h('details', {
    class: 'filter-box', open: filtersOpen, ontoggle: (e) => (filtersOpen = e.target.open),
  },
  h('summary', {}, 'Provenances prises en compte'),
  h('div', { class: 'filters' },
    SOURCE_GROUPS.filter(([k]) => raid || k !== 'r').map(([k, text]) =>
      check(text, state.sources.has(k), (on) => {
        const sources = new Set(state.sources);
        on ? sources.add(k) : sources.delete(k);
        update({ sources });
      })),
    check('Seulement les objets vus en jeu', state.seenOnly, (seenOnly) => update({ seenOnly }))));

  let weapons = 0;
  const slots = SLOTS.map((slot) => {
    const ranked = rankSlot(data, slot.key, { ...options, lookahead: raid ? 0 : 3 });
    const now = ranked.filter((r) => !r.later).slice(0, 5);
    const next = ranked.find((r) => r.later && r.score > (now[0]?.score ?? 0));
    if (!now.length && !next) return null;
    if (slot.weapon) weapons++;
    const best = Math.max(now[0]?.score ?? 0, next?.score ?? 0) || 1;
    return h('section', { class: 'slot' },
      h('h3', {}, slot.label),
      h('ol', {}, now.map((r, i) => itemRow(r, i, best)), next && itemRow(next, -1, best)));
  }).filter(Boolean);

  const profile = weightsProfile(level);
  const weights = Object.entries(spec.weights[profile]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);

  return [
    h('p', { class: 'lead' }, raid
      ? 'BiS de raid au niveau 60 : toutes les provenances PvE, butin de raid connu compris.' +
        (unknown ? ` Il manque encore celui de : ${unknown}.` : '')
      : `BiS pour les donjons au niveau ${level}, sans le butin de raid${level === 60 ? ' (équipement « pré-raid »)' : ''}.`),
    filters,
    h('p', { class: 'muted' },
      `Poids des statistiques (ForeverDB, profil ${profile === 'raid' ? 'raid' : 'avant le niveau 60'}) : `,
      weights.map(([s, v]) => `${STAT_NAMES[s] || s} ${v.toLocaleString('fr-FR')}`).join(' · '),
      '. Le classement est une estimation calculée avec ces poids, pas une simulation.',
      weapons > 1 && ' Compare toi-même une arme à deux mains à la paire main droite + main gauche.'),
    farmPanel(data, index, options, level, unknown),
    h('h2', {}, 'Meilleur équipement par emplacement'),
    slots.length ? h('div', { class: 'slots' }, slots) : h('p', {}, 'Aucun objet avec ces filtres.'),
  ];
}
