// Avant de partir : enchantements, consommables et buffs.
import { openTo, weightsProfile } from '../lib/gear.js';
import { effectiveLevel, state } from '../state.js';
import { CLASS_INFO, h, label as nameOf, sourceTag } from '../ui.js';

const ENCHANT_SLOTS = [
  ['head', 'Tête'], ['neck', 'Cou'], ['shoulder', 'Épaules'], ['back', 'Dos'], ['chest', 'Torse'],
  ['wrist', 'Poignets'], ['hands', 'Mains'], ['waist', 'Taille'], ['legs', 'Jambes'], ['feet', 'Pieds'],
  ['finger', 'Anneaux'], ['w1h', 'Arme à une main'], ['w2h', 'Arme à deux mains'], ['shield', 'Bouclier'],
  ['held', 'Main gauche (tenu)'], ['rng', 'Arme à distance'],
];

/** Écarte les emplacements que la spécialisation n'utilise pas. */
function usable(slot, data, spec) {
  if (slot === 'shield') return data.shields && spec.style !== '2h' && spec.style !== 'dw';
  if (slot === 'held') return spec.role === 'Healer' || spec.role === 'Caster DPS';
  if (slot === 'w2h') return spec.style !== 'shield';
  if (slot === 'w1h') return spec.style !== '2h';
  if (slot === 'rng') return data.token === 'HUNTER';
  return true;
}

function enchantRow(e) {
  // Un marchand réservé à l'autre camp n'est pas cité.
  const source = openTo({ side: e.vendorSide }, state.side) ? e.source : e.otherSource;
  return h('div', { class: 'enchant' },
    h('strong', { title: e.name }, nameOf(e)), ' ', h('span', {}, e.effectFr || e.effect),
    h('small', {}, source, sourceTag(e.label)));
}

export function prepView({ data, raids, spec }) {
  const level = effectiveLevel();
  const ladder = spec.enchants[weightsProfile(level)];
  const enchants = ENCHANT_SLOTS.flatMap(([slot, label]) => {
    if (!usable(slot, data, spec)) return [];
    const options = (ladder[slot] || []).filter((e) => e.level <= level).slice(0, 3);
    if (!options.length) return [];
    return h('tr', {},
      h('th', { scope: 'row' }, label),
      h('td', {},
        enchantRow(options[0]),
        options.length > 1 && h('details', {}, h('summary', {}, 'Alternatives'), options.slice(1).map(enchantRow))));
  });

  const bracket = spec.coach?.brackets.find((b) => level >= b.levels[0] && level <= b.levels[1]);
  // Les buffs de tank et de soigneur n'ont pas de chiffre : ils passent en tête, à garder actifs.
  const ranked = bracket?.prepull || [];
  const consumables = ranked.filter((c) => (c.level ?? 0) <= level)
    .sort((a, b) => (b.value ?? Infinity) - (a.value ?? Infinity));
  const tooHigh = ranked.length - consumables.length;

  return [
    state.content === 'raid' && h('section', {},
      h('h2', {}, 'Préparer le raid'),
      h('ul', {}, raids.prep.map((p) => h('li', {}, p.fr || p.text))),
      h('p', {}, raids.raids.map((r) => h('a', { class: 'chip', href: `#/raids/${r.key}` }, nameOf(r))))),
    h('h2', {}, `Consommables et buffs (niveau ${level})`),
    consumables.length
      ? h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Consommable ou buff'), h('th', {}, 'Apport simulé'))),
        h('tbody', {}, consumables.map((c) => h('tr', {},
          h('td', {}, nameOf(c),
            c.from && h('small', {}, ` · buff de groupe (${CLASS_INFO[c.from]?.[0] || c.from})`),
            c.kind === 'pet' && h('small', {}, ' · familier')),
          h('td', { class: 'num' }, c.value === undefined
            ? 'À garder actif'
            : `+${(c.value * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % DPS`)))))
      : h('p', { class: 'muted' },
        level < 20
          ? 'Les classements de consommables commencent au niveau 20.'
          : 'ForeverDB ne publie pas de classement utilisable pour cette spécialisation à ce niveau.'),
    tooHigh > 0 && h('p', { class: 'muted' },
      `Masqué : ${tooHigh} consommable${tooHigh > 1 ? 's' : ''} du classement dont le niveau requis dépasse ${level}.`),
    h('h2', {}, `Enchantements (niveau ${level})`),
    enchants.length
      ? h('table', {}, h('tbody', {}, enchants))
      : h('p', { class: 'muted' }, 'Aucun enchantement recensé à ce niveau.'),
    h('p', { class: 'muted' }, 'Classements ForeverDB. Les noms de vendeurs et les titres de quêtes restent en anglais.'),
  ];
}
