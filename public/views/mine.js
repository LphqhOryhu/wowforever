// Mon équipement : import des objets portés, puis les prochains objets à aller chercher, avec leur gain en %.
import { assign, gearReport, MACROS, parseExport, PROFESSION_FR, shoppingList, STAT_LABELS, upgradePlan } from '../lib/character.js';
import { SLOTS, scoreItem, STAT_NAMES, weightsProfile } from '../lib/gear.js';
import { effectiveLevel, setState, state } from '../state.js';
import { call, guild, loadGuild, myMember } from '../guild.js';
import { craftOf, CRAFTS } from '../lib/guild-rules.js';
import { fmt, h, itemLink, sortedSources, sourceTag } from '../ui.js';
import { ticketBox } from './ticket.js';
import { tankSetup, tankView } from './tank.js';
import { COMPONENTS, componentRatio, tankKpis, tankReport, tankUpgrades } from '../lib/tank.js';

let draft = '';
let notice = '';

/** Ce que le dernier import en jeu a donné pour cette classe : nom, niveau, métiers, emplacement des objets. */
const profileOf = (slug) => state.profiles?.[slug] || null;
const professionsText = (list) => list.map((p) => `${PROFESSION_FR[p.profession] || p.profession} ${p.skill}`).join(' · ');

/** Fiche importée : ce qui a été lu, et l'envoi des métiers d'artisanat à la fiche de guilde du même nom. */
function profileView(slug, render) {
  const profile = profileOf(slug);
  if (!profile) return null;
  const member = profile.name && guild.state?.members.find((m) => m.name.toLowerCase() === profile.name.toLowerCase());
  const crafts = profile.professions.filter((p) => CRAFTS[p.profession]);
  return h('section', { class: 'profile' },
    h('p', {}, h('strong', {}, profile.name || 'Personnage importé'),
      profile.level ? ` · niveau ${profile.level}` : '',
      profile.professions.length ? ` · ${professionsText(profile.professions)}` : '',
      h('small', {}, ` · importé le ${new Date(profile.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`)),
    !profile.level && h('p', { class: 'warn' },
      'Niveau et métiers absents : ce texte vient de l\'ancienne macro ou de liens collés. Refais l\'import avec les ' +
      'quatre lignes ci-dessous pour les avoir.'),
    member && crafts.length > 0 && h('p', {},
      h('button', {
        class: 'build',
        onclick: async (e) => {
          e.target.disabled = true;
          try {
            await call('/guild/professions', { id: member.id, professions: crafts });
            await loadGuild(true);
            notice = `Métiers de ${member.name} mis à jour dans la guilde.`;
          } catch (err) {
            notice = err.message;
          }
          render();
        },
      }, `Mettre à jour les métiers de ${member.name} dans la guilde`),
      h('small', {}, ` (${professionsText(crafts)})`)),
    guild.state && profile.name && !member && h('p', { class: 'muted' },
      `${profile.name} n'est pas dans la guilde : pour l'ajouter, colle le même texte dans Guilde › Roster › ` +
      '« Ajouter depuis le jeu ».'),
    notice && h('p', { class: 'muted' }, notice));
}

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

const REPORT_LABELS = {
  finger: ['Anneau 1', 'Anneau 2'], trinket: ['Bijou 1', 'Bijou 2'], weapons: 'Armes', ranged: 'Distance / relique',
};
const reportLabel = (row) => {
  const name = REPORT_LABELS[row.key];
  if (Array.isArray(name)) return name[row.pair];
  return name || slotLabel(row.key).replace(/ \(2\)$/, '');
};
// Couleur d'une note sur 100 : vert dès 90, orange sous 60.
const grade = (pct) => (pct >= 90 ? 'good' : pct >= 60 ? 'mid' : 'low');
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Nom d'une instance (donjon ou raid) d'après son identifiant. */
function instanceLabel(index, inst) {
  const d = index?.dungeons.find((x) => x.id === inst);
  if (d) return { text: d.fr || d.name, href: `#/dungeons/${d.id}` };
  const r = index?.raids.find((x) => x.instance === inst);
  return r ? { text: r.fr || r.name, href: `#/raids/${r.key}` } : { text: `Instance ${inst}` };
}

/** Texte du bilan quand il suit l'indice tank : ce que veut dire 100 et la note de chaque composante. */
function tankIntro(tank, level, content) {
  const now = tankKpis(tank.wornItems, tank.kpiOptions);
  const total = COMPONENTS.reduce((sum, [k]) => sum + (tank.weights[k] || 0), 0) || 1;
  return [
    h('p', { class: 'muted' },
      `Indice tank : 100 = le meilleur équipement accessible au niveau ${level} ` +
      `(${content === 'raid' ? 'raid compris' : 'hors raid'}), face à l'ennemi choisi dans le simulateur.`),
    h('div', { class: 'chips' }, COMPONENTS.map(([k, name]) => {
      const r = componentRatio(k, now, tank.index.maxima[k]);
      const pct = r === null ? null : Math.round(100 * r);
      return h('span', {
        class: `chip ${pct === null ? '' : grade(pct)}`,
        title: `Poids ${Math.round((100 * (tank.weights[k] || 0)) / total)} %`,
      }, name.replace(/ \(menace\)$/, ''), ' ', h('b', {}, pct === null ? '—' : String(pct)));
    })),
  ];
}

/** Bilan : note sur 100, note de chaque emplacement et ce qu'il reste à aller chercher. */
function reportView({ data, report, level, content, index, tank, sourceOf, requester, page }) {
  const tile = (row) => {
    const own = row.own.map((id) => data.items[id]);
    const better = row.targets.map((t) => t.item);
    return h('div', { class: `tile ${row.unknown ? 'unknown' : grade(row.pct)}` },
      h('div', { class: 'tile-head' },
        h('span', {}, reportLabel(row)),
        h('b', {}, row.unknown ? '?' : `${row.pct}`)),
      h('div', { class: 'bar' }, h('i', { style: `width:${row.unknown ? 0 : row.pct}%` })),
      own.length
        ? h('small', {}, own.flatMap((item, i) => [i > 0 && ' + ', itemLink(item)]))
        : h('small', {}, row.unknown ? 'Objet inconnu des données' : 'Vide'),
      better.length > 0 && h('small', { class: 'next' }, '→ ', better.flatMap((item, i) => [i > 0 && ' + ', itemLink(item)])));
  };
  const list = shoppingList(report, sourceOf);
  const entry = (e, extra) => h('li', {},
    h('div', { class: 'item-main' },
      itemLink(e.item, { colored: true }),
      h('small', {}, `${reportLabel(e.row)} · ${e.row.pct}/100 aujourd'hui`, extra ? ` · ${extra}` : '',
        e.source && sourceTag(e.source.label)),
      requester && guild.state && craftOf(e.item) && ticketBox(e.item, requester)));
  // Boss qui le laisse tomber, ou nom de la quête de donjon.
  const where = (source) => (source.k === 'Q'
    ? `quête « ${source.text.split(' : ').slice(1).join(' : ').replace(/ dès le niveau.*$/, '')} »`
    : source.text.split(',')[0]);
  const matName = (id) => data.reagents?.[id] ? (data.reagents[id].fr || data.reagents[id].name) : `Objet ${id}`;

  if (page === 'gear') {
    return [
    h('section', { class: 'report' },
      h('div', { class: `score ${grade(report.score)}` },
        h('b', {}, String(report.score)), h('span', {}, '/100')),
      h('div', {},
        h('h2', {}, 'Bilan de ton équipement'),
        tank ? tankIntro(tank, level, content) : h('p', { class: 'muted' },
          `Proximité avec le meilleur équipement accessible au niveau ${level} (${content === 'raid' ? 'raid compris' : 'hors raid'}), ` +
          'pour ta spécialisation et ta faction, avec les provenances choisies. Chaque emplacement compte selon sa ' +
          'valeur : une arme pèse plus qu\'un cou. Estimation par poids de statistiques, pas une simulation.'),
        !tank && !report.rows.some((r) => r.key === 'trinket') && h('p', { class: 'muted' },
          'Les bijoux ne sont pas notés : leurs effets « Équipé » et « Utiliser » ne sont pas chiffrés.'),
        report.weakest.length > 0 && h('p', {}, h('strong', {}, 'Points faibles : '),
          report.weakest.flatMap((r, i) => [i > 0 && ' · ', `${reportLabel(r)} ${r.pct}/100`])))),
    h('div', { class: 'tiles' }, report.rows.map(tile)),
    ];
  }
  return [
    list.count > 0 && h('section', {},
      h('h2', {}, `Où trouver l'équipement idéal : ${plural(list.count, 'objet')}`),
      h('p', { class: 'muted' }, 'Les objets qui manquent pour atteindre 100, rangés par lieu.'),
      h('div', { class: 'slots' },
        list.instances.map(({ inst, entries }) => {
          const place = instanceLabel(index, inst);
          return h('section', { class: 'slot' },
            h('h3', {}, place.href ? h('a', { href: place.href }, place.text) : place.text,
              ` · ${plural(entries.length, 'objet')}`),
            h('ul', { class: 'upgrades' }, entries.map((e) => entry(e, where(e.source)))));
        }),
        list.crafts.length > 0 && h('section', { class: 'slot' },
          h('h3', {}, `Artisanat · ${plural(list.crafts.length, 'objet')}`),
          h('ul', { class: 'upgrades' }, list.crafts.map((e) =>
            entry(e, `${CRAFTS[e.source.profession] || e.source.profession} ${e.source.skill}`))),
          list.mats.length > 0 && [
            h('p', { class: 'muted' }, 'Matériaux pour tout fabriquer :'),
            h('ul', { class: 'mats' }, list.mats.map(([id, count]) =>
              h('li', {}, h('b', {}, `${count} ×`), ' ', matName(id))))]),
        list.others.length > 0 && h('section', { class: 'slot' },
          h('h3', {}, `Quêtes, marchands et autres · ${plural(list.others.length, 'objet')}`),
          h('ul', { class: 'upgrades' }, list.others.map((e) => entry(e, e.source?.text || 'Provenance inconnue')))))),
  ];
}

/** Objets portés absents des données de la classe. */
function unknownWarning(unknown, placed) {
  if (!unknown.length) return null;
  const s = unknown.length > 1 ? 's' : '';
  return h('p', { class: 'warn' },
    `${unknown.length} objet${s} non reconnu${s} (${unknown.map((id) => placed?.get(id)?.name || id).join(', ')}) : ` +
    `absent${s} des données de cette classe. ` + (placed
      ? 'Leur emplacement n\'est pas comparé et leur score manque au total, donc les % sont un peu surestimés.'
      : 'Leur emplacement peut apparaître vide.'));
}

/**
 * L'équipement reconnu d'un personnage et ses prochaines améliorations.
 * ids : numéros des objets portés ; level et content (« dungeon » ou « raid ») fixent ce qui est accessible.
 * requester : personnage de la guilde qui reçoit les objets, pour proposer d'ouvrir une demande de craft.
 */
export function planView({ data, spec, ids, level, content, placed, requester, index, redraw, page = 'gear', upgradesHref }) {
  const { slots, unknown } = assign(data, ids);
  const known = Object.values(slots).flat();
  const w = spec.weights[weightsProfile(content === 'raid' ? 60 : level)];
  // placed : numéro d'objet -> { slot du site, nom }, quand la source dit où l'objet est porté.
  const opaque = {};
  for (const id of unknown) if (placed?.get(id)) opaque[placed.get(id).key] = (opaque[placed.get(id).key] || 0) + 1;
  const plan = upgradePlan(data, spec.name, slots, {
    level, side: state.side, content, sources: state.sources, seenOnly: state.seenOnly,
  }, opaque);

  const filters = { level, side: state.side, content, sources: state.sources, seenOnly: state.seenOnly };
  // Druide tank : le bilan suit l'indice tank du simulateur, pas les poids de statistiques.
  const tank = data.token === 'DRUID' && spec.role === 'Tank' && redraw
    ? tankSetup({ data, spec, slots, options: filters }) : null;
  const report = tank
    ? tankReport(tank.index, tank.worn, tank.index.ideal.gear, opaque)
    : gearReport(data, spec.name, slots, filters, opaque);

  const tickets = Boolean(requester && guild.state);
  const row = (u) => {
    const source = sortedSources(u.item, content)[0];
    const old = u.replaces && data.items[u.replaces];
    return h('li', {},
      u.points !== undefined
        ? h('b', { class: 'gain', title: 'Points d\'indice tank gagnés' }, `+${fmt(u.points)} pts`)
        : h('b', { class: 'gain', title: u.slotPct === null ? '' : `${percent(u.slotPct)} de mieux que l'objet remplacé` },
          `+${percent(u.pct)}`),
      h('div', { class: 'item-main' },
        itemLink(u.item),
        h('small', {}, `${slotLabel(u.key)} · `, old ? ['remplace ', itemLink(old)] : 'emplacement vide ou objet inconnu'),
        h('small', {}, source ? source.text : 'Provenance inconnue', source && sourceTag(source.label)),
        tickets && craftOf(u.item) && ticketBox(u.item, requester),
        u.alternatives.length > 0 && h('small', {}, 'Autres choix : ',
          u.alternatives.flatMap((a, i) => [i > 0 && ', ', itemLink(a)]))));
  };

  const shared = {
    data, report, level, content, index, tank, requester: tickets && requester,
    sourceOf: (item) => sortedSources(item, content)[0],
  };

  if (page === 'upgrades') {
    // Druide tank : classement par gain d'indice tank ; sinon par poids de statistiques.
    const upgrades = tank
      ? tankUpgrades(tank.index, tank.worn, tank.choices, opaque).map((u) => ({ ...u, points: u.gain }))
      : plan.upgrades;
    return [
      h('h2', {}, `Meilleures améliorations au niveau ${level}`),
      h('p', { class: 'muted' }, tank
        ? 'Pour chaque emplacement, l\'objet accessible qui fait le plus monter ton indice tank, puis deux autres ' +
          'choix. Du plus gros gain au plus petit ; « pts » : points sur 100.'
        : `Pour chaque emplacement, l'objet accessible qui fait le plus monter ton score d'équipement (poids de ` +
          `statistiques de ForeverDB). Tout prendre : ${percent(plan.pct)}.`),
      ...(tank ? tankView({ data, spec, slots, redraw, options: filters, part: 'enemy' }) : []),
      unknownWarning(unknown, placed),
      upgrades.length
        ? h('section', { class: 'slot' }, h('ol', { class: 'upgrades' }, upgrades.slice(0, 15).map(row)))
        : h('p', {}, 'Aucun objet accessible ne dépasse ton équipement avec ces filtres.'),
      !tank && tickets && plan.crafts.length > 0 && h('section', { class: 'slot' },
        h('h3', {}, 'À demander à un artisan de la guilde'),
        h('p', { class: 'muted' }, 'Le meilleur objet fabricable pour chaque emplacement, du plus utile au moins utile.'),
        h('ol', { class: 'upgrades' }, plan.crafts.slice(0, 8).map(row))),
      ...reportView({ ...shared, page: 'upgrades' }),
      ...(tank ? tankView({ data, spec, slots, redraw, options: filters, part: 'tools' }) : []),
    ];
  }

  return [
    ...reportView({ ...shared, page: 'gear' }),
    upgradesHref && h('p', {}, h('a', { class: 'build', href: upgradesHref }, 'Voir les améliorations possibles →')),
    unknownWarning(unknown, placed),
    // Pour le druide tank : indicateurs calculés sur les seules statistiques des objets.
    ...(tank ? tankView({ data, spec, slots, redraw, options: filters }) : []),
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

/** Onglet « Améliorations » : les meilleurs objets accessibles pour l'équipement importé. */
export const upgradesView = (ctx) => mineView(ctx, 'upgrades');

export function mineView({ data, index, spec, slug, render }, page = 'gear') {
  const ids = state.gear[slug] || [];

  const box = h('textarea', {
    rows: 3, 'aria-label': 'Objets portés', placeholder: 'Colle ici les numéros ou les liens de tes objets',
    oninput: (e) => (draft = e.target.value),
  });
  box.value = draft;
  const importer = h('div', {},
    h('ol', {},
      h('li', {}, 'En jeu, colle ces quatre lignes dans le chat, une à la fois, avec Entrée après chacune. ',
        'La dernière remplit la zone de saisie avec tes objets, tes statistiques, ton niveau et tes métiers.',
        MACROS.map((line) => h('div', {}, h('code', {}, line), ' ',
          h('button', { class: 'build', onclick: () => navigator.clipboard?.writeText(line) }, 'Copier')))),
      h('li', {}, 'Sélectionne tout le texte (Ctrl+A), copie-le (Ctrl+C), puis colle-le ci-dessous (Ctrl+V). ',
        'Des liens d\'objets ou des numéros pris ailleurs fonctionnent aussi, sans les statistiques.')),
    box,
    h('p', {},
      h('button', {
        class: 'build',
        onclick: () => {
          const got = parseExport(draft);
          if (!got.ids.length) {
            notice = 'Aucun objet trouvé dans le texte collé.';
            render();
            return;
          }
          setState({
            gear: { ...state.gear, [slug]: got.ids },
            stats: { ...state.stats, [slug]: got.stats },
            profiles: {
              ...state.profiles,
              [slug]: {
                name: got.name, level: got.level, professions: got.professions, at: Date.now(),
                slots: got.placed ? [...got.placed].map(([id, p]) => [id, p.key]) : null,
              },
            },
            // Le niveau du personnage règle le curseur ; sous 60, on regarde les donjons.
            ...(got.level ? { level: got.level, content: got.level < 60 ? 'dungeon' : state.content } : {}),
          });
          notice = '';
          draft = '';
          render();
        },
      }, 'Importer'), ' ',
      ids.length > 0 && h('button', {
        class: 'build',
        onclick: () => {
          const gear = { ...state.gear };
          delete gear[slug];
          const profiles = { ...state.profiles };
          delete profiles[slug];
          setState({ gear, profiles });
          render();
        },
      }, 'Effacer mon équipement')));

  if (!ids.length && page === 'upgrades') {
    return [
      h('p', { class: 'lead' }, 'Importe d\'abord ton équipement : les améliorations se calculent à partir de lui.'),
      h('p', {}, h('a', { class: 'build', href: `#/${slug}/mine?spec=${encodeURIComponent(spec.name)}` },
        'Importer mon équipement')),
    ];
  }
  if (!ids.length) {
    return [
      h('p', { class: 'lead' }, 'Importe ton équipement pour savoir quels objets chercher en priorité et ce qu\'ils t\'apportent.'),
      h('p', { class: 'muted' }, 'L\'import en jeu donne aussi ton niveau et tes métiers. La recherche dans « Mes ' +
        'persos » passe par l\'armurerie, qui bloque souvent les recherches automatiques.'),
      notice && h('p', { class: 'warn' }, notice),
      importer,
    ];
  }

  const slots = profileOf(slug)?.slots;
  const placed = slots ? new Map(slots.map(([id, key]) => [id, { key, name: `Objet ${id}` }])) : undefined;
  const plan = planView({
    data, index, spec, ids, placed, level: effectiveLevel(), content: state.content, requester: myMember()?.id, redraw: render,
    page, upgradesHref: `#/${slug}/upgrades?spec=${encodeURIComponent(spec.name)}`,
  });
  if (page === 'upgrades') return plan;
  return [
    profileView(slug, render),
    state.stats[slug] && h('p', {}, h('strong', {}, 'Tes statistiques en jeu : '),
      STAT_LABELS.map((name, i) => `${name} ${Math.round(state.stats[slug][i] * 10) / 10}`).join(' · ')),
    ...plan,
    h('details', {}, h('summary', {}, 'Importer à nouveau'), importer),
  ];
}
