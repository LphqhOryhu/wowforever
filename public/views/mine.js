// Mon équipement : import des objets portés, puis les prochains objets à aller chercher, avec leur gain en %.
import { assign, MACROS, parseIds, parseStats, STAT_LABELS, upgradePlan } from '../lib/character.js';
import { SLOTS, scoreItem, STAT_NAMES, weightsProfile } from '../lib/gear.js';
import { effectiveLevel, setState, state } from '../state.js';
import { guild, myMember } from '../guild.js';
import { craftOf } from '../lib/guild-rules.js';
import { fmt, h, itemLink, sortedSources, sourceTag } from '../ui.js';
import { ticketBox } from './ticket.js';

let draft = '';

/** Somme des statistiques des objets, de la plus forte à la plus faible (armure comprise). */
function totals(items) {
  const sum = new Map();
  for (const item of items) {
    for (const [stat, value] of Object.entries(item.stats)) sum.set(stat, (sum.get(stat) || 0) + value);
    if (item.armor) sum.set('armor', (sum.get('armor') || 0) + item.armor);
  }
  return [...sum].sort((a, b) => b[1] - a[1]);
}
const percent = (v) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
const slotLabel = (key) => SLOTS.find((s) => s.key === key).label;

/**
 * L'équipement reconnu d'un personnage et ses prochaines améliorations.
 * ids : numéros des objets portés ; level et content (« dungeon » ou « raid ») fixent ce qui est accessible.
 * requester : personnage de la guilde qui reçoit les objets, pour proposer d'ouvrir une demande de craft.
 */
export function planView({ data, spec, ids, level, content, placed, requester }) {
  const { slots, unknown } = assign(data, ids);
  const known = Object.values(slots).flat();
  const w = spec.weights[weightsProfile(content === 'raid' ? 60 : level)];
  // placed : numéro d'objet -> { slot du site, nom }, quand la source dit où l'objet est porté.
  const opaque = {};
  for (const id of unknown) if (placed?.get(id)) opaque[placed.get(id).key] = (opaque[placed.get(id).key] || 0) + 1;
  const plan = upgradePlan(data, spec.name, slots, {
    level, side: state.side, content, sources: state.sources, seenOnly: state.seenOnly,
  }, opaque);

  const tickets = Boolean(requester && guild.state);
  const row = (u) => {
    const source = sortedSources(u.item, content)[0];
    const old = u.replaces && data.items[u.replaces];
    return h('li', {},
      h('b', { class: 'gain', title: u.slotPct === null ? '' : `${percent(u.slotPct)} de mieux que l'objet remplacé` },
        `+${percent(u.pct)}`),
      h('div', { class: 'item-main' },
        itemLink(u.item),
        h('small', {}, `${slotLabel(u.key)} · `, old ? ['remplace ', itemLink(old)] : 'emplacement vide ou objet inconnu'),
        h('small', {}, source ? source.text : 'Provenance inconnue', source && sourceTag(source.label)),
        tickets && craftOf(u.item) && ticketBox(u.item, requester),
        u.alternatives.length > 0 && h('small', {}, 'Autres choix : ',
          u.alternatives.flatMap((a, i) => [i > 0 && ', ', itemLink(a)]))));
  };

  return [
    h('p', { class: 'lead' },
      `${known.length} objet${known.length > 1 ? 's' : ''} reconnu${known.length > 1 ? 's' : ''}, au niveau ${level} ` +
      `(${content === 'raid' ? 'raid' : 'donjons'}). Ton score d'équipement : ${fmt(plan.total)}.`),
    unknown.length > 0 && h('p', { class: 'warn' },
      `${unknown.length} objet${unknown.length > 1 ? 's' : ''} non reconnu${unknown.length > 1 ? 's' : ''} ` +
      `(${unknown.map((id) => placed?.get(id)?.name || id).join(', ')}) : absent${unknown.length > 1 ? 's' : ''} ` +
      'des données de cette classe. ' + (placed
        ? 'Leur emplacement n\'est pas comparé et leur score manque au total, donc les % sont un peu surestimés.'
        : 'Leur emplacement peut apparaître vide.')),
    plan.upgrades.length
      ? h('section', { class: 'slot' },
        h('h3', {}, 'Prochains objets, du plus utile au moins utile'),
        h('p', { class: 'muted' },
          `Chaque pourcentage est la hausse de ton score d'équipement si tu prends cet objet. Tout prendre : ` +
          `${percent(plan.pct)}. Estimation avec les poids de statistiques de ForeverDB, pas une simulation.`),
        h('ol', { class: 'upgrades' }, plan.upgrades.slice(0, 15).map(row)))
      : h('p', {}, 'Aucun objet de la liste ne dépasse ton équipement avec ces filtres.'),
    tickets && plan.crafts.length > 0 && h('section', { class: 'slot' },
      h('h3', {}, 'À demander à un artisan de la guilde'),
      h('p', { class: 'muted' }, 'Le meilleur objet fabricable pour chaque emplacement, du plus utile au moins utile.'),
      h('ol', { class: 'upgrades' }, plan.crafts.slice(0, 8).map(row))),
    h('p', { class: 'muted' }, 'Statistiques de ton équipement : ',
      totals(known.map((id) => data.items[id])).map(([stat, value]) => `${STAT_NAMES[stat] || stat} ${value}`)
        .join(' · '),
      '. Seulement les objets : sans enchantements, talents, bonus ni statistiques de base.'),
    h('details', {},
      h('summary', {}, 'Mon équipement reconnu'),
      h('ul', {}, Object.entries(slots).flatMap(([key, list]) => list.map((id) =>
        h('li', {}, `${slotLabel(key)} : `, itemLink(data.items[id]),
          h('small', {}, ` ${fmt(scoreItem(data.items[id], w, data.token))}`)))))),
  ];
}

export function mineView({ data, spec, slug, render }) {
  const ids = state.gear[slug] || [];

  const box = h('textarea', {
    rows: 3, 'aria-label': 'Objets portés', placeholder: 'Colle ici les numéros ou les liens de tes objets',
    oninput: (e) => (draft = e.target.value),
  });
  box.value = draft;
  const importer = h('div', {},
    h('ol', {},
      h('li', {}, 'En jeu, colle ces trois lignes dans le chat, une à la fois, avec Entrée après chacune. ',
        'La troisième remplit la zone de saisie avec tes objets et tes statistiques.',
        MACROS.map((line) => h('div', {}, h('code', {}, line), ' ',
          h('button', { class: 'build', onclick: () => navigator.clipboard?.writeText(line) }, 'Copier')))),
      h('li', {}, 'Sélectionne tout le texte (Ctrl+A), copie-le (Ctrl+C), puis colle-le ci-dessous (Ctrl+V). ',
        'Des liens d\'objets ou des numéros pris ailleurs fonctionnent aussi, sans les statistiques.')),
    box,
    h('p', {},
      h('button', {
        class: 'build',
        onclick: () => {
          setState({
            gear: { ...state.gear, [slug]: parseIds(draft) },
            stats: { ...state.stats, [slug]: parseStats(draft) },
          });
          draft = '';
          render();
        },
      }, 'Importer'), ' ',
      ids.length > 0 && h('button', {
        class: 'build',
        onclick: () => {
          const gear = { ...state.gear };
          delete gear[slug];
          setState({ gear });
          render();
        },
      }, 'Effacer mon équipement')));

  if (!ids.length) {
    return [
      h('p', { class: 'lead' }, 'Importe ton équipement pour savoir quels objets chercher en priorité et ce qu\'ils t\'apportent.'),
      h('p', { class: 'muted' }, 'Tu peux aussi chercher ton personnage dans « Mes persos », en haut de la page.'),
      importer,
    ];
  }

  return [
    state.stats[slug] && h('p', {}, h('strong', {}, 'Tes statistiques en jeu : '),
      STAT_LABELS.map((name, i) => `${name} ${Math.round(state.stats[slug][i] * 10) / 10}`).join(' · ')),
    ...planView({ data, spec, ids, level: effectiveLevel(), content: state.content, requester: myMember()?.id }),
    h('details', {}, h('summary', {}, 'Importer à nouveau'), importer),
  ];
}
