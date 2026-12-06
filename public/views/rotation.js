// Rotations mono-cible (boss) et multi-cibles (groupes) du palier de niveau.
import { BRACKETS, bracketOf, decodeBuild, preferredPurpose, rankKey } from '../lib/talents.js';
import { effectiveLevel } from '../state.js';
import { h, label } from '../ui.js';

const USES = {
  utility: 'Utilitaire', elite: 'Élite et boss', interrupt: 'Interruption', elite_or_group: 'Élite ou groupe',
  group: 'En groupe', boss: 'Boss', opener: 'Ouverture', near: 'À proximité', frozen: 'Cible gelée',
};

const chosen = new Map();

/** Talents que le build conseillé du palier ne prend pas (désignés par leur nom anglais, comme les étapes). */
function untakenTalents(data, spec, rotation, level) {
  const purpose = rotation.alt ? 'dungeon' : preferredPurpose(spec.role);
  const build = level >= BRACKETS[0]
    && spec.builds.find((b) => b.purpose === purpose && b.level === bracketOf(level));
  if (!build) return new Set();
  const ranks = decodeBuild(data.trees, data.layout, build.code);
  return new Set(data.trees.flatMap((tree, t) =>
    tree.talents.filter((_, i) => !ranks.get(rankKey(t, i))).map((talent) => talent.name)));
}

function steps(title, list, untaken, avoided = new Set()) {
  if (!list.length) return null;
  return h('section', { class: 'slot' },
    h('h3', {}, title),
    h('ol', { class: 'rotation' }, list.map((s, i) =>
      h('li', {},
        h('span', { class: 'rank' }, String(i + 1)),
        h('div', { class: 'item-main' },
          h('strong', {}, label(s),
            s.talent && h('em', { class: 'tag' }, 'Talent'),
            s.once && h('em', { class: 'tag' }, 'Une fois'),
            USES[s.use] && h('em', { class: 'tag use' }, USES[s.use]),
            s.talent && untaken.has(s.name) && h('em', { class: 'tag use' }, 'Absent du build conseillé'),
            avoided.has(s.name) && h('em', { class: 'tag use' }, 'Le simulateur fait mieux sans')),
          h('small', {}, s.noteFr || s.note))))));
}

export function rotationView({ data, spec, render }) {
  const level = effectiveLevel();
  const options = spec.rotations;
  if (!options.length) return [h('p', {}, 'Pas encore de rotation publiée pour cette spécialisation.')];
  const rotation = options.find((r) => r.name === chosen.get(spec.name)) || options[0];
  // La fiche la plus haute qui ne dépasse pas le niveau choisi.
  const card = rotation.cards.findLast((c) => c.level <= level) || rotation.cards[0];
  // Les chiffres du simulateur portent sur le style de jeu principal.
  const bracket = !rotation.alt
    && spec.coach?.brackets.find((b) => level >= b.levels[0] && level <= b.levels[1]);
  const tips = (!rotation.alt && spec.coach?.tips.filter((t) => level >= t.levels[0] && level <= t.levels[1])) || [];
  const avoid = bracket ? bracket.avoid : [];
  const untaken = untakenTalents(data, spec, rotation, level);

  return [
    options.length > 1 && h('div', { class: 'segmented', role: 'group', 'aria-label': 'Style de jeu' },
      options.map((r) => h('button', {
        'aria-pressed': String(r === rotation),
        onclick: () => {
          chosen.set(spec.name, r.name);
          render();
        },
      }, label(r)))),
    h('p', { class: 'lead' },
      `Fiche du niveau ${card.level} · `,
      card.source === 'sim' ? 'priorités du simulateur DPS de ForeverDB.' : 'guide de classe de ForeverDB.'),
    rotation.alt && h('p', { class: 'muted' },
      'Variante de style de jeu : l\'équipement et les builds de ce site restent ceux de la spécialisation.'),
    bracket?.sim && h('p', {},
      h('strong', {}, `DPS simulé : ${bracket.sim.dps.toLocaleString('fr-FR')}`),
      h('span', { class: 'muted' },
        ` — combat de ${bracket.sim.seconds} s sur une cible, build recommandé et meilleur équipement du palier ` +
        '(estimation provisoire de ForeverDB).')),
    h('div', { class: 'slots wide' },
      steps('Mono-cible (boss)', card.single, untaken, new Set(avoid.map((a) => a.name))),
      steps('Multi-cibles (groupes)', card.aoe, untaken)),
    avoid.length > 0 && h('section', {},
      h('h2', {}, 'À éviter selon le simulateur'),
      h('ul', {}, avoid.map((a) => h('li', {}, a.fr || a.text)))),
    tips.length > 0 && h('section', {},
      h('h2', {}, 'Conseils'),
      h('ul', {}, tips.map((t) => h('li', {}, t.fr || t.text)))),
  ];
}
