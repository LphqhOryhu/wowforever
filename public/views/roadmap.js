// La route d'un personnage à l'écran : où aller, quoi faire, quel donjon lancer. Sert à la page Leveling et à la fiche
// d'un perso. Les données viennent de lib/route.js.
import { reachableFor } from '../lib/gear.js';
import { bigGains, isWinterVeil, lastAt, nextAt } from '../lib/leveling.js';
import {
  chainsAt, dungeonsAt, extrasAt, GATHERERS, gatheringAt, hasProfession, itemsAt, nextStep, pointOf, skinningFor,
  stepAt, talentPlan, tasksAt,
} from '../lib/route.js';
import { FIRST_TALENT_LEVEL, MAX_LEVEL } from '../lib/talents.js';
import { setState, state } from '../state.js';
import { CLASS_INFO, fmt, h, itemLink, itemUrl, label, sortedSources } from '../ui.js';
import { landscape } from './landscape.js';

const span = (x) => (x.from === x.to ? String(x.from) : `${x.from} à ${x.to}`);
const inLevels = (n) => `Dans ${n} niveau${n > 1 ? 'x' : ''}`;
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

/**
 * Règle le site sur ce personnage : les pages Donjons et Classes classent alors le butin pour lui. Elles partent du
 * niveau 10.
 */
export const follow = (char, level = char.level) => setState({
  me: { cls: char.cls, spec: char.spec }, side: char.side, level: Math.max(FIRST_TALENT_LEVEL, level),
  content: level < MAX_LEVEL ? 'dungeon' : state.content,
});

/** Peint la bannière : le paysage de l'étape, et où aller. */
export function paintHero(hero, place, route, char, level) {
  const step = stepAt(route, level);
  const { el, skyTop, skyBottom } = landscape(step.scene, level, { cls: char.cls });
  hero.style.setProperty('--sky-top', skyTop);
  hero.style.setProperty('--sky-bottom', skyBottom);
  hero.querySelector('svg')?.remove();
  hero.prepend(el);
  place.replaceChildren(
    h('p', {}, level === MAX_LEVEL ? 'Tu es arrivé' : 'Va ici'),
    h('h2', {}, step.zone),
    h('p', {}, step.base),
    h('p', {}, step.via));
}

/** Les sorts de la fiche de rotation du niveau, sans les talents que le personnage n'a pas encore. */
function rotationNames(data, spec, ranks, level) {
  const card = (spec.rotations[0]?.cards || []).findLast((c) => c.level <= level);
  const taken = new Set([...ranks.keys()].map((key) => {
    const [tree, index] = key.split(':').map(Number);
    return data.trees[tree].talents[index].name;
  }));
  return card ? card.single.filter((s) => !s.talent || taken.has(s.name)).slice(0, 6).map(label) : [];
}

/**
 * Tout ce qui suit la bannière.
 * done : Set des cases cochées, gardé par save(). level : niveau montré (celui du personnage, ou une étape
 * consultée). goto(niveau) : appelé au clic sur une étape. talents : { href } de la page des talents. tips : conseils
 * liés aux autres persos.
 */
export function roadmapBody({ route, char, data, spec, index, level, done, save, goto, redraw, talents, tips = [] }) {
  const names = new Map(index.dungeons.map((d) => [d.id, label(d)]));
  const step = stepAt(route, level);
  const who = `${CLASS_INFO[char.cls][0]} ${label(spec)}`;
  const link = (path) => `${path}?spec=${encodeURIComponent(spec.name)}`;
  const settle = () => follow(char, level);
  const reachable = reachableFor(index, level);

  /** Liste à cocher : [identifiant, texte, titre]. */
  const checklist = (tasks, onchange) => h('ul', { class: 'todo' }, tasks.map(([id, text, title]) =>
    h('li', {}, h('label', {},
      h('input', {
        type: 'checkbox', checked: done.has(id),
        onchange: (e) => {
          e.target.checked ? done.add(id) : done.delete(id);
          save();
          onchange?.();
        },
      }),
      h('span', {}, title && h('strong', {}, title), text)))));

  function todoSection() {
    const tasks = [...step.todo, ...tasksAt(route, level).map((t) => [t.id, t.text])];
    const count = h('span', { class: 'muted' });
    const recount = () => {
      const n = tasks.filter(([id]) => done.has(id)).length;
      count.textContent = n === tasks.length ? 'Étape terminée' : `${n} sur ${tasks.length} fait${n > 1 ? 's' : ''}`;
    };
    recount();
    const next = nextStep(route, level);
    return h('section', {},
      h('h2', {}, 'À faire maintenant'),
      checklist(tasks, recount),
      h('p', { class: 'todo-foot' }, count, h('button', {
        class: 'build',
        onclick: () => {
          tasks.forEach(([id]) => done.delete(id));
          save();
          redraw();
        },
      }, 'Tout décocher')),
      step.warn && h('p', { class: 'warn' }, step.warn),
      next && h('p', {}, `Au niveau ${next.from}, tu passes à : ${next.zone}.`));
  }

  function classSection() {
    const spells = lastAt(route.spells, level);
    const next = nextAt(route.spells, level);
    const plan = talentPlan(data, spec, level);
    const point = plan.spent.length ? pointOf(data.trees, plan.order, plan.spent.length - 1) : null;
    const first = pointOf(data.trees, plan.order, 0);
    const combat = route.combat
      ? lastAt(route.combat, level)[1]
      : rotationNames(data, spec, plan.ranks, level).join(', ');
    return h('section', {},
      h('h2', {}, 'Sorts et talents'),
      h('dl', { class: 'facts' },
        spells && [h('dt', {}, `À avoir appris (niveau ${spells[0]})`), h('dd', {}, spells[1])],
        next && [h('dt', {}, `Prochain passage chez ton ${route.trainer} : niveau ${next[0]}`), h('dd', {}, next[1])],
        h('dt', {}, point ? `Point de talent du niveau ${level}` : 'Talents'),
        h('dd', {}, point
          ? [`${label(point.talent)} ${point.rank}/${point.talent.max} · `,
            h('a', { href: talents.href(plan), onclick: settle }, 'voir le build à ce niveau')]
          : `Premier point au niveau 10, dans ${label(first.talent)}.`),
        combat && [h('dt', {}, 'En combat'), h('dd', {}, combat, !route.combat && [' · ',
          h('a', { href: link(`#/${char.cls}/rotation`), onclick: settle }, 'rotation complète')])]));
  }

  function gatheringSection() {
    if (!route.gathering) return null;
    const row = gatheringAt(level);
    const plants = hasProfession(char, 'Herbalism') || hasProfession(char, 'Mining');
    return h('section', {},
      h('h2', {}, 'Récolte'),
      h('dl', { class: 'facts' },
        Object.entries(GATHERERS).filter(([key]) => hasProfession(char, key)).map(([key, [title, field]]) => [
          h('dt', {}, title),
          h('dd', {}, row[field], key === 'Skinning' && h('small', {}, `. Il te faut ${skinningFor(level)} de ` +
            'compétence pour un monstre de ton niveau (règle de Classic).'))]),
        plants && [h('dt', {}, 'Composants rares'), h('dd', {}, row.scarce)],
        h('dt', {}, 'Maîtres à revoir à 50, 125 et 200'), h('dd', {}, route.trainers)),
      plants && h('p', { class: 'muted' }, 'Entre parenthèses, la compétence requise.'),
      tips.map((text) => h('p', {}, text)));
  }

  function dungeonCard(d) {
    const now = level >= d.from && level <= d.to;
    // Un donjon facultatif ne l'est plus quand une quête de classe y passe.
    const need = route.needs.find((n) => n.dungeon === d.id && !done.has(n.step));
    const optional = d.optional && !need;
    return h('article', { class: now && !optional ? 'fit' : '' },
      h('em', { class: 'tag' }, now ? (optional ? 'Facultatif' : 'C\'est le moment') : inLevels(d.from - level)),
      h('h3', {}, h('a', { href: `#/dungeons/${d.id}`, onclick: settle }, names.get(d.id)), d.note && ` (${d.note})`),
      d.xp && h('p', { class: 'leveling-xp' },
        d.about && 'Environ ', h('b', {}, d.xp.toLocaleString('fr-FR')), ' XP de quêtes'),
      h('p', { class: 'muted' },
        d.quests && `${plural(d.quests, 'quête')}, `, `niveaux ${span(d)} conseillés. `, d.entrance),
      need && h('p', {}, h('strong', {}, need.text)),
      h('ul', {}, d.pickup.map((text) => h('li', {}, text))),
      h('p', {}, h('a', { href: `#/dungeons/${d.id}`, onclick: settle }, 'Butin classé pour ton perso →')));
  }

  function gainRow({ item, slot, gain }) {
    const [source] = sortedSources(item, 'dungeon', reachable).filter((s) => s.k !== 'm');
    return h('li', {},
      h('b', { class: 'gain', title: 'Points de score gagnés sur le meilleur objet accessible 5 niveaux plus tôt' },
        `+${fmt(gain)}`),
      h('div', { class: 'item-main' }, itemLink(item, { colored: true }),
        h('small', {}, `${slot} · ${source ? source.text : 'provenance inconnue'}`)));
  }

  function itemRow(entry) {
    const known = data.items[entry.id];
    return h('li', {},
      h('div', { class: 'item-main' },
        h('span', {}, known
          ? itemLink(known, { colored: true })
          : h('a', { class: 'item', href: itemUrl(entry.id), target: '_blank', rel: 'noopener' }, entry.name),
        entry.must && h('em', { class: 'tag new' }, 'À ne pas rater')),
        entry.stats && !known && h('small', {}, entry.stats),
        h('small', {}, `${entry.how} ${entry.why}`)));
  }

  function instanceSection() {
    const dungeons = dungeonsAt(route, level);
    const shown = dungeons.now.length ? dungeons.now : [dungeons.next].filter(Boolean);
    const after = dungeons.now.length > 0 && dungeons.next;
    const gains = bigGains(data, {
      level, side: char.side, sources: state.sources, seenOnly: state.seenOnly, reachable, spec: spec.name,
    });
    const { now, next } = itemsAt(route, level);
    return h('section', {},
      h('h2', {}, 'Donjon et équipement'),
      h('div', { class: 'slots' },
        shown.map(dungeonCard),
        h('section', { class: 'slot' },
          h('h3', {}, 'Plus gros gains du moment'),
          gains.length ? h('ul', { class: 'upgrades' }, gains.map(gainRow)) : h('p', {}, 'Rien qui vaille un détour.'),
          h('p', { class: 'muted' }, `Calculés par le site pour un ${who} : les objets devenus accessibles depuis 5 ` +
            'niveaux, hors butin aléatoire, chances infimes et donjons pas encore ouverts.'),
          h('p', {}, h('a', { href: link(`#/${char.cls}/gear`), onclick: settle },
            'Tout l\'équipement de ta spécialisation →'))),
        route.items.length > 0 && h('section', { class: 'slot' },
          h('h3', {}, 'Quêtes de classe et artisanat'),
          now.length ? h('ul', { class: 'upgrades' }, now.map(itemRow)) : h('p', {}, 'Rien à prévoir à ce niveau.'),
          next && h('p', { class: 'muted' },
            `Ensuite : ${data.items[next.id] ? label(data.items[next.id]) : next.name}, au niveau ${next.from}.`))),
      after && h('p', {}, `Donjon suivant : ${names.get(after.id)}, dès le niveau ${after.from}.`));
  }

  /** Une suite de quêtes, avec ses étapes à cocher. Repliée une fois finie. */
  function chainSection(chain) {
    const status = h('em', { class: 'tag' });
    const finished = () => chain.steps.every(([id]) => done.has(id));
    const refresh = () => {
      status.textContent = finished() ? 'Terminé'
        : level >= chain.from ? 'C\'est ouvert' : inLevels(chain.from - level);
    };
    refresh();
    return h('details', { class: 'chain-card', open: !finished() },
      h('summary', {}, h('h2', {}, chain.title, ' ', status)),
      h('p', {}, chain.intro),
      checklist(chain.steps, refresh));
  }

  function librarySection() {
    if (!route.library) return null;
    const books = route.library.books.filter((b) => level >= b.from);
    if (!books.length) return null;
    const title = h('span', {});
    const refresh = () => {
      const found = books.filter((b) => done.has(b.id)).length;
      title.textContent = `Livres de bibliothèque : ${found} sur ${books.length} à ta portée`;
    };
    refresh();
    return h('details', { class: 'chain-card' },
      h('summary', {}, h('h2', {}, title)),
      h('p', {}, route.library.turnIn),
      checklist(books.map((b) => [b.id, b.text]), refresh));
  }

  function sideSection() {
    const { now, next } = extrasAt(route, level);
    const chains = chainsAt(route, level);
    const extras = h('section', {},
      h('h2', {}, 'À côté de la route'),
      now.length ? checklist(now.map((x) => [x.id, x.text, x.name])) : h('p', {}, 'Rien de spécial à ce niveau.'),
      next.length > 0 && h('p', {}, `Bientôt : ${next.map((x) => `${x.name} (niveau ${x.from})`).join(', ')}.`));
    return h('div', { class: 'leveling-columns' },
      h('div', {}, extras, librarySection()),
      h('div', {}, chains.map(chainSection)));
  }

  const routeSection = () => h('section', {},
    h('h2', {}, 'Toute la route, de 1 à 60'),
    h('ol', { class: 'route' }, route.steps.map((s) => {
      const list = route.dungeons
        .filter((d) => d.from >= s.from && d.from <= s.to && !d.optional).map((d) => names.get(d.id));
      const [left, width] = [s.from - 1, s.to - s.from + 1].map((n) => `${(n / MAX_LEVEL) * 100}%`);
      return h('li', {}, h('button', {
        'aria-current': s === step ? 'step' : undefined, onclick: () => goto(s.from),
      }, h('b', {}, span(s)),
      h('span', {}, s.zone,
        list.length > 0 && h('small', {}, `${list.length > 1 ? 'Donjons' : 'Donjon'} : ${list.join(', ')}`)),
      h('i', {}, h('u', { style: `left:${left};width:${width}` }))));
    })));

  const reminderSection = () => h('section', {},
    h('h2', {}, 'À garder en tête'),
    h('div', { class: 'cards' }, route.reminders.filter((r) => !r.veil || isWinterVeil()).map((r) =>
      h('article', {}, h('strong', {}, r.name), h('div', {}, r.text)))));

  return [
    h('div', { class: 'leveling-columns' }, todoSection(), h('div', {}, classSection(), gatheringSection())),
    instanceSection(), sideSection(), routeSection(), reminderSection(),
    h('p', { class: 'muted' }, 'Zones, quêtes et XP relevées sur des guides de joueurs, à un ou deux niveaux près : ' +
      'voir ', h('a', { href: '#/sources' }, 'les sources'), '. Les noms restés en anglais n\'ont pas de version ' +
      'française confirmée.'),
  ];
}
