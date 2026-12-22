// Builds PvE par palier de niveau et calculateur de talents.
import {
  BRACKETS, blockedReason, bracketOf, decodeBuild, encodeBuild, FIRST_TALENT_LEVEL, MAX_LEVEL, orderFromRanks,
  pointsAt, preferredPurpose, rankKey, replay, spentIn, totalPoints,
} from '../lib/talents.js';
import { effectiveLevel, state } from '../state.js';
import { englishName, h, hideTooltip, hover, label } from '../ui.js';

const PURPOSES = {
  dungeon: 'Donjon', raid: 'Raid', tank: 'Tank', healing: 'Soigneur', variant: 'Variante', local: 'Perso',
};
const ICONS = 'https://wowforevertalent.com/assets/icons/';

/**
 * Les trois arbres avec ces rangs. gained : talents à mettre en avant (clés « arbre:indice »). edit(arbre, indice, 1
 * ou -1) : appelé au clic et au clic droit ; sans lui, les arbres ne se modifient pas.
 */
export function talentTrees(trees, ranks, { gained = new Set(), edit } = {}) {
  const full = totalPoints(ranks) >= pointsAt(MAX_LEVEL);
  const node = (talent, t, i) => {
    const rank = ranks.get(rankKey(t, i)) || 0;
    const reason = blockedReason(trees, ranks, t, i);
    const classes = ['talent', rank && 'taken', rank === talent.max && 'full',
      !rank && (reason || full) && 'locked', gained.has(rankKey(t, i)) && 'gained'];
    const initials = label(talent).split(/\s+/).map((w) => w[0]).join('').slice(0, 3);
    const button = h('button', {
      class: classes.filter(Boolean).join(' '),
      style: `grid-row:${talent.row + 1};grid-column:${talent.col + 1}`,
      'aria-label': `${label(talent)}, rang ${rank} sur ${talent.max}`,
      onclick: edit && (() => edit(t, i, 1)),
      oncontextmenu: edit && ((e) => {
        e.preventDefault();
        edit(t, i, -1);
      }),
    }, h('span', { class: 'initials' }, initials),
    talent.icon && h('img', {
      src: `${ICONS}${talent.icon}.jpg`, alt: '', loading: 'lazy', onerror: (e) => e.target.remove(),
    }),
    h('b', {}, `${rank}/${talent.max}`));
    // Description officielle en français ; à défaut, le texte anglais de la bêta, signalé comme tel.
    const describe = (n) => talent.textFr?.[n] || talent.text?.[n];
    const shown = Math.max(rank, 1) - 1;
    return hover(button, () => [
      h('strong', {}, label(talent)),
      englishName(talent),
      h('div', {}, `Rang ${rank}/${talent.max}`),
      talent.text
        ? h('div', {}, describe(shown))
        : h('div', { class: 'muted' }, 'Description non disponible.'),
      talent.text && !talent.textFr?.[shown] && h('div', { class: 'muted' },
        'Pas encore en français : texte anglais de la bêta, qui peut différer du jeu actuel.'),
      talent.text && rank > 0 && rank < talent.max && h('div', { class: 'muted' }, `Rang suivant : ${describe(rank)}`),
      rank === 0 && reason && h('div', { class: 'warn' }, reason),
    ]);
  };
  return h('div', { class: 'trees' }, trees.map((tree, t) =>
    h('section', { class: 'tree' },
      h('h3', {}, label(tree), h('span', {}, String(spentIn(ranks, t)))),
      h('div', { class: 'tree-grid' }, tree.talents.map((talent, i) => node(talent, t, i))))));
}

export function talentView({ data, spec, slug, setLevel }) {
  const { trees, layout } = data;
  const level = effectiveLevel();
  const bracket = bracketOf(level);
  const builds = spec.builds.filter((b) => bracketOf(b.level) === bracket);
  const hasRaidBuild = builds.some((b) => b.purpose === 'raid');
  const purpose = state.content === 'raid' && hasRaidBuild ? 'raid' : preferredPurpose(spec.role);

  const query = () => new URLSearchParams(location.hash.split('?')[1]);
  const show = (patch) => {
    const params = new URLSearchParams({ spec: spec.name, ...patch });
    history.replaceState(null, '', `#/${slug}/talents?${params}`);
    draw();
  };
  const root = h('div', {});

  /** Ce que montre la page : un build publié, ou un build personnel porté par l'adresse. */
  function current() {
    const code = query().get('code');
    const custom = code && decodeBuild(trees, layout, code);
    if (custom) return { ranks: custom };
    const wanted = query().get('build');
    // Au changement de palier, on reste sur le même type de build.
    const build = builds.find((b) => b.id === wanted)
      || builds.find((b) => wanted && b.purpose === wanted.split('-')[0])
      || builds.find((b) => b.purpose === purpose)
      || builds[0];
    return {
      build,
      ranks: (build && decodeBuild(trees, layout, build.code)) || new Map(),
      badCode: Boolean(code),
    };
  }

  function edit(ranks, tree, index, delta) {
    const order = orderFromRanks(trees, ranks);
    if (delta > 0) {
      if (order.length >= pointsAt(MAX_LEVEL) || blockedReason(trees, ranks, tree, index)) return;
      order.push([tree, index]);
    } else {
      // On retire le point seulement si le reste du build tient toujours.
      const key = rankKey(tree, index);
      if (!ranks.get(key)) return;
      const next = new Map(ranks).set(key, ranks.get(key) - 1);
      if (!orderFromRanks(trees, next)) return;
      order.splice(order.findLastIndex(([t, i]) => t === tree && i === index), 1);
    }
    show({ code: encodeBuild(trees, layout, replay(trees, order).ranks) });
  }

  /** Différences avec le palier précédent du même type de build. */
  function changes(build, ranks) {
    const previous = build?.source === 'foreverdb'
      && spec.builds.find((b) => b.purpose === build.purpose && b.level === build.level - 10);
    if (!previous) return null;
    const before = decodeBuild(trees, layout, previous.code);
    const names = (key) => {
      const [t, i] = key.split(':').map(Number);
      return label(trees[t].talents[i]);
    };
    const keys = new Set([...ranks.keys(), ...before.keys()]);
    const delta = [...keys].map((key) => [key, (ranks.get(key) || 0) - (before.get(key) || 0)]);
    return {
      level: previous.level,
      added: delta.filter(([, n]) => n > 0).map(([key, n]) => ({ key, text: `${names(key)} +${n}` })),
      removed: delta.filter(([, n]) => n < 0).map(([key, n]) => `${names(key)} ${n}`),
    };
  }

  function pointOrder(build) {
    if (!build?.order) return null;
    const seen = new Map();
    return h('details', { class: 'order' },
      h('summary', {}, 'Ordre des points, niveau par niveau'),
      h('ol', { class: 'steps' }, build.order.map(([t, i], n) => {
        const key = rankKey(t, i);
        seen.set(key, (seen.get(key) || 0) + 1);
        return h('li', {},
          h('span', {}, `Niv. ${FIRST_TALENT_LEVEL + n}`),
          `${label(trees[t].talents[i])} (${seen.get(key)}/${trees[t].talents[i].max})`);
      })));
  }

  function draw() {
    hideTooltip();
    const { build, ranks, badCode } = current();
    const diff = changes(build, ranks);
    const gained = new Set(diff?.added.map((a) => a.key));
    const points = totalPoints(ranks);
    const code = build ? build.code : encodeBuild(trees, layout, ranks);

    const list = h('div', { class: 'build-list' },
      h('div', { class: 'segmented brackets', role: 'group', 'aria-label': 'Palier de niveau' },
        BRACKETS.map((b) => h('button', {
          'aria-pressed': String(b === bracket), title: `Builds niveau ${b}`,
          onclick: () => {
            // Choisir un palier revient aux builds publiés, du même type si possible.
            const params = new URLSearchParams({ spec: spec.name, ...(build && { build: build.id }) });
            history.replaceState(null, '', `#/${slug}/talents?${params}`);
            setLevel(b);
          },
        }, String(b)))),
      builds.map((b) => h('button', {
        class: 'build', 'aria-pressed': String(b === build), onclick: () => show({ build: b.id }),
      }, b.titleFr || b.title, h('small', {}, `${PURPOSES[b.purpose]} · niveau ${b.level}`))),
      h('button', { class: 'build', onclick: () => show({ code: `${layout}.` }) }, '+ Build vierge'));

    const detail = build
      ? [
        h('h3', {}, build.titleFr || build.title),
        build.note && h('p', {}, build.note),
        diff && diff.added.length > 0 && h('p', {},
          h('span', { class: 'new' }, `Nouveaux points depuis le niveau ${diff.level} : `),
          diff.added.map((a) => a.text).join(', ')),
        diff && diff.removed.length > 0 && h('p', { class: 'warn' },
          `Ce palier demande de redistribuer des talents : ${diff.removed.join(', ')}.`),
      ]
      : [h('p', { class: 'muted' },
        'Build personnel : clique sur les talents. Les builds publiés sont dans la liste.')];

    root.replaceChildren(
      ...[
        badCode && h('p', { class: 'warn' }, 'Le code de cette adresse ne correspond pas aux arbres actuels.'),
        state.content === 'raid' && !hasRaidBuild && h('p', { class: 'lead' },
          'Aucun build propre au raid n\'est publié : voici les builds PvE de niveau 60.'),
        h('div', { class: 'talent-layout' },
          list,
          h('div', {},
            h('p', { class: 'distribution' },
              `${trees.map((_, t) => spentIn(ranks, t)).join(' / ')} — ${points} point${points > 1 ? 's' : ''}`,
              points > 0 && ` (niveau ${FIRST_TALENT_LEVEL + points - 1})`),
            h('div', { class: 'build-detail' }, detail),
            talentTrees(trees, ranks, { gained, edit: (tree, index, delta) => edit(ranks, tree, index, delta) }),
            pointOrder(build),
            h('p', { class: 'muted' },
              'Clic pour ajouter un point, clic droit pour le retirer ; l\'adresse de la page permet de partager. ',
              'Code du build (format ForeverDB) : ', h('code', {}, code)))),
        h('p', { class: 'muted' },
          'Builds « Donjon », « Tank » et « Soigneur » : ForeverDB. « Variante » : build de la communauté établi ' +
          'pendant la bêta (wowforever-helper), encore jouable mais pas forcément à jour.'),
      ].filter(Boolean));
  }

  draw();
  return [root];
}
