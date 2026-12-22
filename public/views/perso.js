// Fiche d'un de mes persos : une barre latérale et cinq onglets (stuff et infos, roadmap, améliorations, métiers,
// talents). La liste et le formulaire sont dans views/roster.js.
import { armory } from '../armory.js';
import { guild, loadGuild } from '../guild.js';
import { unlinked, withArmory } from '../lib/armory.js';
import { addWornItems, assign, gearReport, STAT_LABELS } from '../lib/character.js';
import { aimedSources, reachableFor } from '../lib/gear.js';
import { craftOf } from '../lib/guild-rules.js';
import { withImport } from '../lib/roster.js';
import { hasProfession, pointOf, routeFor, talentPlan } from '../lib/route.js';
import { clampLevel } from '../lib/leveling.js';
import { encodeBuild, FIRST_TALENT_LEVEL, MAX_LEVEL, pointsAt, spentIn } from '../lib/talents.js';
import { setState, state } from '../state.js';
import { CLASS_INFO, fmt, h, hideTooltip, label, load, sortedSources } from '../ui.js';
import { craftsOf, craftTab } from './craft.js';
import { planView, reportView } from './mine.js';
import { follow, paintHero, roadmapBody } from './roadmap.js';
import {
  charForm, charLine, charTitle, importBox, importCharsView, newCharView, professionLine, vignette,
} from './roster.js';
import { talentTrees } from './talents.js';

const when = (ms) => new Date(ms).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
const find = (id) => state.chars.find((c) => c.id === id);
const update = (id, patch) => setState({ chars: state.chars.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

/** La fiche ne propose que ce qu'on peut aller chercher : ni butin aléatoire, ni donjon encore fermé à ce niveau. */
const limitsAt = (index, level) => ({ sources: aimedSources(state.sources), reachable: reachableFor(index, level) });

/** Ce que planView attend de l'équipement d'un personnage. */
const placedOf = (char) =>
  (char.slots ? new Map(char.slots.map(([id, key]) => [id, { key, name: `Objet ${id}` }])) : undefined);
const requesterOf = (char) =>
  char.name && guild.state?.members.find((m) => m.name.toLowerCase() === char.name.toLowerCase())?.id;

// --- Stuff et infos ---

let editing = false;

function gearTab(ctx) {
  const { char, data, spec, index, save, redraw, tabHref } = ctx;
  const onread = (got) => {
    save(withImport(char, got, Date.now()));
  };
  // Un import déjà fait dans l'onglet « Mon équipement » de la classe peut servir ici.
  const earlier = !char.ids.length && state.gear[char.cls]?.length > 0 && state.gear[char.cls];
  const takeEarlier = () => {
    const profile = state.profiles[char.cls];
    save({
      ids: earlier, slots: profile?.slots ?? null, stats: state.stats[char.cls] ?? null, at: profile?.at ?? Date.now(),
      name: char.name || profile?.name || '', level: profile?.level || char.level,
      professions: profile?.professions?.length ? profile.professions : char.professions,
    });
  };

  const facts = editing
    ? h('section', { class: 'slot' }, h('h3', {}, 'Modifier la fiche'),
      charForm({
        index, char, submit: 'Enregistrer',
        onsave: (next) => {
          editing = false;
          save(next);
        },
        oncancel: () => {
          editing = false;
          redraw();
        },
      }), deleteButton(char))
    : h('section', { class: 'char-facts' },
      h('dl', { class: 'facts' },
        h('dt', {}, 'Personnage'),
        h('dd', {}, `${charLine(char, index)} · ${char.side === 'h' ? 'Horde' : 'Alliance'} · niveau ${char.level}`),
        h('dt', {}, 'Métiers'), h('dd', {}, professionLine(char, true) || 'Aucun pour l\'instant'),
        char.stats && [h('dt', {}, 'Statistiques en jeu'),
          h('dd', {}, STAT_LABELS.map((name, i) => `${name} ${fmt(char.stats[i])}`).join(' · '))],
        char.at && (char.from === 'armory'
          ? [h('dt', {}, 'Équipement lu sur l\'armurerie de Blizzard'),
            h('dd', {}, `Tel qu'à ta déconnexion du ${when(char.at)}. Il se met à jour tout seul.`)]
          : [h('dt', {}, 'Équipement lu en jeu'), h('dd', {}, `Le ${when(char.at)}`)])),
      h('p', {}, h('button', {
        class: 'build',
        onclick: () => {
          editing = true;
          redraw();
        },
      }, 'Modifier la fiche')));

  // Persos suivis sur l'armurerie, de la même classe, que personne ne suit encore dans ce navigateur.
  const offers = unlinked(state.chars, armory.chars).filter((a) => a.cls === char.cls);
  const link = offers.length > 0 && h('div', { class: 'notice' }, h('span', {}, 'Sur l\'armurerie, c\'est lui ?'),
    offers.map((a) => h('button', { class: 'build primary', onclick: () => save(withArmory(char, a)) },
      `${a.name}, niveau ${a.level}`)));

  if (!char.ids.length) {
    return [
      h('h1', {}, 'Stuff et infos'), facts, link,
      h('h2', {}, 'Son équipement'),
      h('p', {}, 'Importe-le depuis le jeu : il est noté sur 100, emplacement par emplacement, et « Améliorations » ' +
        'compare chaque objet à ce que tu portes.'),
      earlier && h('p', {}, h('button', { class: 'build', onclick: takeEarlier },
        'Reprendre l\'équipement importé dans « Mon équipement »')),
      importBox(onread),
      h('p', {}, h('a', { href: tabHref('ameliorations') }, 'En attendant, voir l\'équipement à viser à ton niveau →')),
    ];
  }
  return [
    h('h1', {}, 'Stuff et infos'), facts, link,
    ...planView({
      data, index, spec, ids: char.ids, placed: placedOf(char), level: char.level, content: contentAt(char.level),
      requester: requesterOf(char), redraw, page: 'gear', upgradesHref: tabHref('ameliorations'),
      limits: limitsAt(index, char.level),
    }),
    h('details', {}, h('summary', {}, 'Importer à nouveau'), importBox(onread)),
  ];
}

/** La suppression demande un second clic. */
function deleteButton(char) {
  const button = h('button', {
    class: 'build danger', type: 'button',
    onclick: () => {
      if (!button.dataset.sure) {
        button.dataset.sure = '1';
        button.textContent = 'Confirmer : supprimer ce perso et ses cases cochées';
        return;
      }
      setState({ chars: state.chars.filter((c) => c.id !== char.id) });
      editing = false;
      location.hash = '#/';
    },
  }, 'Supprimer ce perso');
  return h('p', {}, button);
}

// --- Roadmap ---

/** Étape consultée sans toucher au niveau du personnage : { id, level }. */
let peek = null;

/** Ce que les autres persos changent à sa récolte. */
function tipsFor(char, index) {
  if (!hasProfession(char, 'Skinning') || hasProfession(char, 'Leatherworking')) return [];
  const tanner = state.chars.find((c) =>
    c.id !== char.id && c.side === char.side && hasProfession(c, 'Leatherworking'));
  if (!tanner) return [];
  return [`Envoie ton cuir à ${tanner.name || `ton ${charTitle(tanner, index)}`} : il est travailleur du cuir.`];
}

function roadmapTab({ char, data, spec, index, redraw, tabHref }) {
  const level = peek?.id === char.id ? peek.level : char.level;
  const route = routeFor(char);
  const done = new Set(char.done);
  const hero = h('div', { class: 'leveling-hero' });
  const place = h('div', { class: 'leveling-place' });
  hero.append(place);
  paintHero(hero, place, route, char, level);
  return [
    h('h1', {}, 'Roadmap'),
    level !== char.level && h('p', { class: 'notice' }, `Aperçu au niveau ${level}. `, h('button', {
      class: 'build',
      onclick: () => {
        peek = null;
        redraw();
      },
    }, `Revenir au niveau ${char.level}`)),
    hero,
    ...roadmapBody({
      route, char, data, spec, index, level, done, redraw,
      // Cocher une case ne redessine rien : la liste garde sa place à l'écran.
      save: () => update(char.id, { done: [...done] }),
      goto: (from) => {
        peek = { id: char.id, level: from };
        redraw();
        scrollTo(0, 0);
      },
      talents: { href: () => tabHref('talents') },
      tips: tipsFor(char, index),
    }),
  ];
}

// --- Améliorations ---

const MAKERS = {
  Leatherworking: 'travailleur du cuir', Blacksmithing: 'forgeron', Tailoring: 'tailleur', Engineering: 'ingénieur',
  Enchanting: 'enchanteur',
};

/** Mes persos du même camp qui ont le métier d'une des pièces à chercher : lui-même d'abord. */
function makersNote(char, index, report) {
  const wanted = new Set(report.rows.flatMap((r) => r.targets).map((t) => craftOf(t.item)?.profession));
  const makers = [char, ...state.chars.filter((c) => c.id !== char.id && c.side === char.side)]
    .flatMap((c) => c.professions.filter((p) => wanted.has(p.profession)).map((p) => [c, MAKERS[p.profession]]));
  return makers.map(([c, maker]) => h('p', {}, c.id === char.id
    ? ['Tu es ', maker, ' : ', h('a', { href: `#/perso/${c.id}/metiers` }, 'vois ce que tu peux fabriquer'), '.']
    : [`${c.name || `Ton ${charTitle(c, index)}`} est ${maker} : `, h('a', { href: `#/perso/${c.id}/metiers` },
      'vois ce qu\'il peut te fabriquer'), '.']));
}

// Niveau visé par personnage, le temps de la visite.
const targets = new Map();
const contentAt = (level) => (level < MAX_LEVEL ? 'dungeon' : state.content);

function upgradesTab({ char, data, spec, index, redraw, tabHref }) {
  const level = Math.max(char.level, targets.get(char.id) ?? 0);
  const content = contentAt(level);
  const limits = limitsAt(index, level);
  const controls = h('div', { class: 'controls' },
    char.level < MAX_LEVEL && h('label', { class: 'level' },
      h('span', {}, 'Niveau visé ', h('output', {}, String(level))),
      h('input', {
        type: 'range', min: char.level, max: MAX_LEVEL, value: level, 'aria-label': 'Niveau visé',
        oninput: (e) => (e.target.previousElementSibling.lastChild.textContent = e.target.value),
        onchange: (e) => {
          targets.set(char.id, Number(e.target.value));
          redraw();
        },
      })),
    level >= MAX_LEVEL && h('div', { class: 'segmented', role: 'group', 'aria-label': 'Contenu' },
      [['dungeon', 'Donjons'], ['raid', 'Raid']].map(([value, text]) => h('button', {
        'aria-pressed': String(content === value),
        onclick: () => {
          setState({ content: value });
          redraw();
        },
      }, text))));

  const report = gearReport(data, spec.name, char.ids.length ? assign(data, char.ids).slots : {}, {
    level, side: char.side, content, seenOnly: state.seenOnly, ...limits,
  });
  const makers = makersNote(char, index, report);
  if (char.ids.length) {
    return [h('h1', {}, 'Améliorations'), controls, makers, ...planView({
      data, index, spec, ids: char.ids, placed: placedOf(char), level, content, requester: requesterOf(char), redraw,
      page: 'upgrades', limits,
    })];
  }
  return [
    h('h1', {}, 'Améliorations'),
    h('p', { class: 'lead' }, 'Voici le meilleur équipement que tu peux aller chercher à ce niveau : pas de butin au ' +
      'hasard, ni de donjon encore fermé. ', h('a', { href: tabHref('') }, 'Importe le tien'),
    ' pour savoir quoi remplacer d\'abord, et avec quel gain.'),
    controls, makers,
    ...reportView({
      data, report, level, content, index, page: 'upgrades', bare: true,
      sourceOf: (item) => sortedSources(item, content, limits.reachable)[0],
    }),
  ];
}

// --- Talents ---

function talentsTab({ char, data, spec }) {
  const { trees, layout } = data;
  const { level } = char;
  const { guided, order, spent, ranks, respec } = talentPlan(data, spec, level);
  const next = order.slice(spent.length, spent.length + 5).map((_, i) => pointOf(trees, order, spent.length + i));
  const line = (p) => `${label(p.talent)} ${p.rank}/${p.talent.max}`;
  const last = spent.length ? pointOf(trees, order, spent.length - 1) : null;
  const page = (path, params = {}) => `#/${char.cls}/${path}?${new URLSearchParams({ spec: spec.name, ...params })}`;
  return [
    h('h1', {}, 'Talents'),
    h('p', { class: 'distribution' }, `${trees.map((_, t) => spentIn(ranks, t)).join(' / ')} · ${pointsAt(level)} ` +
      `point${pointsAt(level) > 1 ? 's' : ''} au niveau ${level}`),
    h('div', { class: 'talent-next' },
      last && h('div', {}, h('small', {}, `Niveau ${level}, le dernier pris`), h('strong', {}, line(last))),
      next.map((p, i) => h('div', { class: i === 0 ? 'now' : '' },
        h('small', {}, `Niveau ${FIRST_TALENT_LEVEL + spent.length + i}`), h('strong', {}, line(p))))),
    respec && h('p', { class: 'warn' }, `Au niveau ${respec}, le build publié redistribue des points : prévois de ` +
      'payer une réinitialisation chez ton maître.'),
    talentTrees(trees, ranks, { gained: new Set(next.map((p) => p.key)) }),
    h('p', { class: 'muted' }, 'En pointillés, les prochains talents. ', guided
      ? 'Ordre de la route de leveling du mage Givre.'
      : 'Ordre calculé par le site à partir des builds publiés pour les niveaux 20, 30, 40, 50 et 60 : à chaque ' +
        'niveau, le talent le plus profond accessible.'),
    h('details', { class: 'order' }, h('summary', {}, 'Tous les points, niveau par niveau'),
      h('ol', { class: 'steps' }, order.map((_, n) => h('li', { class: n < spent.length ? 'muted' : '' },
        h('span', {}, `Niv. ${FIRST_TALENT_LEVEL + n}`), line(pointOf(trees, order, n)))))),
    h('p', {},
      h('a', { class: 'chip', href: page('talents', { code: encodeBuild(trees, layout, ranks) }) },
        'Ouvrir dans le calculateur'),
      h('a', { class: 'chip', href: page('talents') }, 'Tous les builds'),
      h('a', { class: 'chip', href: page('rotation') }, 'Sa rotation')),
  ];
}

// --- Fiche ---

const TABS = [
  ['', 'Stuff et infos', gearTab], ['roadmap', 'Roadmap', roadmapTab], ['ameliorations', 'Améliorations', upgradesTab],
  ['metiers', 'Métiers', craftTab], ['talents', 'Talents', talentsTab],
];

async function sheetView(id, wanted) {
  const first = find(id);
  if (!first) {
    return [h('h1', {}, 'Perso introuvable'), h('p', {}, 'Il n\'est pas dans ce navigateur. ', h('a', { href: '#/' },
      'Voir mes persos'))];
  }
  const [data, index, worn] = await Promise.all([load(first.cls), load('index'), load('worn-items').catch(() => null),
    loadGuild()]);
  addWornItems(data, worn, first.ids);
  // Un métier de récolte n'a pas d'onglet : sa part est dans la roadmap.
  const tabs = TABS.filter(([key]) => key !== 'metiers' || craftsOf(first).length > 0);
  const [tab, , view] = tabs.find(([key]) => key === (wanted ?? '')) || tabs[0];
  const tabHref = (key) => `#/perso/${id}${key ? `/${key}` : ''}`;

  const main = h('div', { class: 'sheet-main' });
  const head = h('div', { class: 'sheet-head' });
  const number = h('input', {
    type: 'number', min: 1, max: MAX_LEVEL, inputmode: 'numeric', autocomplete: 'off',
    'aria-label': 'Niveau du personnage',
    oninput: (e) => e.target.value !== '' && save({ level: clampLevel(e.target.value) }),
    onfocus: (e) => e.target.select(),
    onblur: (e) => (e.target.value = find(id)?.level ?? ''),
    onkeydown: (e) => e.key === 'Enter' && e.target.blur(),
  });
  const step = (delta, text, name) => h('button', {
    class: 'build', 'aria-label': name, onclick: () => save({ level: clampLevel(find(id).level + delta) }),
  }, text);

  /** Enregistre et redessine. Le nombre d'onglets peut changer avec les métiers : la page entière est alors refaite. */
  function save(patch) {
    const before = craftsOf(find(id)).length;
    if (patch.level) peek = null;
    update(id, patch);
    addWornItems(data, worn, find(id).ids);
    if (Boolean(craftsOf(find(id)).length) !== Boolean(before)) dispatchEvent(new HashChangeEvent('hashchange'));
    else draw();
  }

  let ticket = 0;
  async function draw() {
    const mine = ++ticket;
    hideTooltip();
    const char = find(id);
    if (!char) return;
    // Provenances, liens et classements du site suivent le personnage ouvert.
    follow(char);
    dispatchEvent(new Event('factionsync'));
    head.replaceChildren(vignette(char), h('div', {},
      h('strong', {}, charTitle(char, index)),
      h('small', {}, charLine(char, index)),
      h('small', {}, professionLine(char))));
    if (document.activeElement !== number) number.value = char.level;
    const spec = data.specs.find((s) => s.name === char.spec) || data.specs[0];
    let nodes;
    try {
      nodes = await view({ char, data, spec, index, save, redraw: draw, tabHref });
    } catch (e) {
      console.error(e);
      nodes = [h('p', { class: 'warn' }, e.message)];
    }
    if (mine === ticket) main.replaceChildren(...nodes.flat(Infinity).filter(Boolean));
  }

  const others = state.chars.filter((c) => c.id !== id);
  const nav = h('nav', { class: 'sheet-nav', 'aria-label': 'Fiche du personnage' }, tabs.map(([key, text]) =>
    h('a', { href: tabHref(key), 'aria-current': key === tab ? 'page' : undefined }, text)));
  const side = h('aside', { class: 'sheet-side' },
    head,
    h('div', { class: 'sheet-level' }, h('span', {}, 'Niveau'), step(-1, '-', 'Un niveau de moins'), number,
      step(1, '+', 'Un niveau de plus')),
    nav,
    others.length > 0 && h('div', { class: 'sheet-others' }, h('small', {}, 'Tes autres persos'),
      others.map((c) => h('a', {
        href: `#/perso/${c.id}${tab && (tab !== 'metiers' || craftsOf(c).length) ? `/${tab}` : ''}`,
        style: `--class:${CLASS_INFO[c.cls][1]}`,
      }, charTitle(c, index), h('small', {}, String(c.level))))));

  await draw();
  // Sur téléphone, les onglets défilent : on amène celui qui est ouvert au milieu, une fois la page affichée.
  requestAnimationFrame(() => {
    const open = nav.querySelector('[aria-current]');
    nav.scrollLeft = open.offsetLeft - (nav.clientWidth - open.offsetWidth) / 2;
  });
  return [h('div', { class: 'sheet', style: `--class:${CLASS_INFO[first.cls][1]}` }, side, main)];
}

export function persoView(sub, tab, query) {
  editing = false;
  if (sub === 'nouveau') return newCharView();
  if (sub === 'importer') return importCharsView(query);
  return sheetView(sub, tab);
}
