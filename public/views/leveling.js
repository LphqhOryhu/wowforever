// Leveling : route du mage gnome (Alliance), niveau par niveau. Les données sont dans lib/leveling.js.
import {
  bigGains, clampLevel, COMBAT, dungeonsAt, extrasAt, GATHERING_TRAINERS, gatheringAt, isWinterVeil, itemsAt, lastAt,
  nextAt, nextStep, REMINDERS, SLEEPING_BAG, SLEEPING_BAG_LEVEL, SPELLS, stepAt, STEPS, DUNGEONS, talentAt, talentOrder,
} from '../lib/leveling.js';
import { encodeBuild, FIRST_TALENT_LEVEL, MAX_LEVEL, replay } from '../lib/talents.js';
import { setState, state } from '../state.js';
import { fmt, h, hideTooltip, itemLink, itemUrl, label, load, sortedSources } from '../ui.js';
import { landscape } from './landscape.js';

const SPEC = 'Frost';
const span = (x) => (x.from === x.to ? String(x.from) : `${x.from} à ${x.to}`);
const inLevels = (n) => `Dans ${n} niveau${n > 1 ? 'x' : ''}`;

/** Les pages du site partent du niveau 10 : un lien depuis la route règle la classe et le niveau du mage. */
const asMage = (level) => () => setState({
  me: { cls: 'mage', spec: SPEC }, level: Math.max(FIRST_TALENT_LEVEL, level),
  content: level < MAX_LEVEL ? 'dungeon' : state.content,
});

export async function levelingView() {
  if (state.side === 'h') {
    return [
      h('h1', {}, 'Route du mage gnome'),
      h('p', { class: 'warn' }, 'Cette route de leveling est écrite pour l\'Alliance : elle est masquée pour ton camp.'),
      h('p', { class: 'muted' }, 'Change de faction en haut de la page pour la consulter.'),
    ];
  }
  const [index, data] = await Promise.all([load('index'), load('mage')]);
  const names = new Map(index.dungeons.map((d) => [d.id, label(d)]));
  const saved = state.leveling;
  let level = clampLevel(saved.level);
  const done = new Set(Array.isArray(saved.done) ? saved.done : []);
  const save = () => setState({ leveling: { level, done: [...done] } });

  const hero = h('div', { class: 'leveling-hero' });
  const place = h('div', { class: 'leveling-place', 'aria-live': 'polite' });
  const body = h('div', {});

  function setLevel(value) {
    level = clampLevel(value);
    save();
    draw();
  }
  const number = h('input', {
    type: 'number', id: 'leveling-level', min: 1, max: MAX_LEVEL, value: level, inputmode: 'numeric', autocomplete: 'off',
    oninput: (e) => e.target.value !== '' && setLevel(e.target.value),
    onfocus: (e) => e.target.select(),
    onblur: (e) => (e.target.value = level),
    onkeydown: (e) => e.key === 'Enter' && e.target.blur(),
  });
  const slider = h('input', {
    type: 'range', min: 1, max: MAX_LEVEL, value: level, 'aria-label': 'Choisir le niveau avec le curseur',
    oninput: (e) => setLevel(e.target.value),
  });
  const controls = h('div', { class: 'leveling-controls' },
    h('label', { for: 'leveling-level' }, 'Ton niveau'),
    h('div', {}, number,
      h('button', { class: 'build plus', 'aria-label': 'Un niveau de plus', onclick: () => setLevel(level + 1) }, '+1'),
      h('button', { class: 'build', 'aria-label': 'Un niveau de moins', onclick: () => setLevel(level - 1) }, '-1')),
    slider);

  /** Liste à cocher ; chaque case est gardée dans le navigateur. */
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

  function todoSection(step) {
    const count = h('span', { class: 'muted' });
    const recount = () => {
      const n = step.todo.filter(([id]) => done.has(id)).length;
      count.textContent = n === step.todo.length ? 'Étape terminée' : `${n} sur ${step.todo.length} fait${n > 1 ? 's' : ''}`;
    };
    recount();
    const next = nextStep(level);
    return h('section', {},
      h('h2', {}, 'À faire maintenant'),
      checklist(step.todo, recount),
      h('p', { class: 'todo-foot' }, count, h('button', {
        class: 'build',
        onclick: () => {
          step.todo.forEach(([id]) => done.delete(id));
          save();
          draw();
        },
      }, 'Tout décocher')),
      step.warn && h('p', { class: 'warn' }, step.warn),
      next && h('p', {}, `Au niveau ${next.from}, tu passes à : ${next.zone}.`));
  }

  function mageSection() {
    const [at, spells] = lastAt(SPELLS, level);
    const next = nextAt(SPELLS, level);
    const point = talentAt(data.trees, level);
    const talent = point && data.trees[point.tree].talents[point.index];
    const spent = talentOrder(data.trees).slice(0, Math.max(0, level - FIRST_TALENT_LEVEL + 1));
    const code = encodeBuild(data.trees, data.layout, replay(data.trees, spent).ranks);
    const gathering = gatheringAt(level);
    return h('section', {},
      h('h2', {}, 'Sorts et talents'),
      h('dl', { class: 'facts' },
        h('dt', {}, `À avoir appris (niveau ${at})`), h('dd', {}, spells),
        next && [h('dt', {}, `Prochain passage au maître mage : niveau ${next[0]}`), h('dd', {}, next[1])],
        h('dt', {}, talent ? `Point de talent du niveau ${level}` : 'Talents'),
        h('dd', {}, talent
          ? [`${label(talent)} ${point.rank}/${talent.max} · `,
            h('a', { href: `#/mage/talents?spec=${SPEC}&code=${encodeURIComponent(code)}`, onclick: asMage(level) },
              'voir le build à ce niveau')]
          : 'Premier point au niveau 10, dans Éclair de givre amélioré.'),
        h('dt', {}, 'En combat'), h('dd', {}, lastAt(COMBAT, level)[1])),
      h('h2', {}, 'Herbo et minage'),
      h('dl', { class: 'facts' },
        h('dt', {}, 'À cueillir'), h('dd', {}, gathering.herbs),
        h('dt', {}, 'À miner'), h('dd', {}, gathering.ores, h('small', {}, ' (entre parenthèses, la compétence requise)')),
        h('dt', {}, 'Composants rares'), h('dd', {}, gathering.scarce),
        h('dt', {}, 'Maîtres à revoir à 50, 125 et 200'), h('dd', {}, GATHERING_TRAINERS)));
  }

  function dungeonCard(d) {
    const now = level >= d.from && level <= d.to;
    return h('article', { class: now && !d.optional ? 'fit' : '' },
      h('em', { class: 'tag' }, now ? (d.optional ? 'Facultatif' : 'C\'est le moment') : inLevels(d.from - level)),
      h('h3', {}, h('a', { href: `#/dungeons/${d.id}`, onclick: asMage(level) }, names.get(d.id)), d.note && ` (${d.note})`),
      d.xp && h('p', { class: 'leveling-xp' }, h('b', {}, d.xp.toLocaleString('fr-FR')), ' XP de quêtes'),
      h('p', { class: 'muted' }, d.quests && `${d.quests} quêtes, `, `niveaux ${span(d)} conseillés. `, d.entrance),
      h('ul', {}, d.pickup.map((text) => h('li', {}, text))),
      h('p', {}, h('a', { href: `#/dungeons/${d.id}`, onclick: asMage(level) }, 'Butin classé pour ton mage →')));
  }

  function gainRow({ item, slot, gain }) {
    const [source] = sortedSources(item, 'dungeon').filter((s) => s.k !== 'm');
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
    const dungeons = dungeonsAt(level);
    const shown = dungeons.now.length ? dungeons.now : [dungeons.next].filter(Boolean);
    const after = dungeons.now.length > 0 && dungeons.next;
    const gains = bigGains(data, { level, side: state.side, sources: state.sources, seenOnly: state.seenOnly, spec: SPEC });
    const { now, next } = itemsAt(level);
    return h('section', {},
      h('h2', {}, 'Donjon et équipement'),
      h('div', { class: 'slots' },
        shown.map(dungeonCard),
        h('section', { class: 'slot' },
          h('h3', {}, 'Plus gros gains du moment'),
          gains.length ? h('ul', { class: 'upgrades' }, gains.map(gainRow)) : h('p', {}, 'Rien qui vaille un détour.'),
          h('p', { class: 'muted' }, 'Calculés par le site pour un mage Givre : les objets devenus accessibles depuis 5 ' +
            'niveaux, hors butin aléatoire et chances infimes.'),
          h('p', {}, h('a', { href: `#/mage/gear?spec=${SPEC}`, onclick: asMage(level) }, 'Tout l\'équipement du mage →'))),
        h('section', { class: 'slot' },
          h('h3', {}, 'Quêtes de classe et artisanat'),
          now.length ? h('ul', { class: 'upgrades' }, now.map(itemRow)) : h('p', {}, 'Rien à prévoir à ce niveau.'),
          next && h('p', { class: 'muted' },
            `Ensuite : ${data.items[next.id] ? label(data.items[next.id]) : next.name}, au niveau ${next.from}.`))),
      after && h('p', {}, `Donjon suivant : ${names.get(after.id)}, dès le niveau ${after.from}.`));
  }

  function sideSection() {
    const { now, next } = extrasAt(level);
    const status = h('em', { class: 'tag' });
    const refresh = () => {
      const finished = SLEEPING_BAG.every(([id]) => done.has(id));
      status.textContent = finished ? 'Terminé' : level >= SLEEPING_BAG_LEVEL ? 'C\'est ouvert' : inLevels(SLEEPING_BAG_LEVEL - level);
    };
    refresh();
    return h('div', { class: 'leveling-columns' },
      h('section', {},
        h('h2', {}, 'À côté de la route'),
        now.length
          ? checklist(now.map((x) => [x.id, x.text, x.name]))
          : h('p', {}, 'Rien de spécial à ce niveau.'),
        next.length > 0 && h('p', {}, `Bientôt : ${next.map((x) => `${x.name} (niveau ${x.from})`).join(', ')}.`)),
      h('section', {},
        h('h2', {}, 'Sac de couchage douillet ', status),
        h('p', {}, 'Une minute allongé donne +1 % d\'XP, jusqu\'à +3 % pendant une heure. Le bonus reste si tu meurs, et ' +
          'un seul sac suffit pour tout le groupe.'),
        h('p', {}, 'Fais les trois premières étapes tôt pour le sac de 12 places, puis le reste entre 20 et 25. Aucun ' +
          'combat, 10 950 XP en tout.'),
        checklist(SLEEPING_BAG, refresh)));
  }

  function routeSection(step) {
    return h('section', {},
      h('h2', {}, 'Toute la route, de 1 à 60'),
      h('ol', { class: 'route' }, STEPS.map((s) => {
        const list = DUNGEONS.filter((d) => d.from >= s.from && d.from <= s.to && !d.optional).map((d) => names.get(d.id));
        return h('li', {}, h('button', {
          'aria-current': s === step ? 'step' : undefined,
          onclick: () => {
            setLevel(s.from);
            hero.scrollIntoView({ block: 'start' });
          },
        }, h('b', {}, span(s)),
        h('span', {}, s.zone, list.length > 0 && h('small', {}, `Donjon${list.length > 1 ? 's' : ''} : ${list.join(', ')}`)),
        h('i', {}, h('u', { style: `left:${((s.from - 1) / MAX_LEVEL) * 100}%;width:${((s.to - s.from + 1) / MAX_LEVEL) * 100}%` }))));
      })));
  }

  const reminderSection = () => h('section', {},
    h('h2', {}, 'À garder en tête'),
    h('div', { class: 'cards' }, REMINDERS.filter((r) => !r.veil || isWinterVeil()).map((r) =>
      h('article', {}, h('strong', {}, r.name), h('div', {}, r.text)))));

  function draw() {
    hideTooltip();
    const step = stepAt(level);
    const { el, skyTop, skyBottom } = landscape(step.scene, level);
    hero.style.setProperty('--sky-top', skyTop);
    hero.style.setProperty('--sky-bottom', skyBottom);
    hero.querySelector('svg')?.remove();
    hero.prepend(el);
    if (document.activeElement !== number) number.value = level;
    slider.value = level;
    place.replaceChildren(
      h('p', {}, level === MAX_LEVEL ? 'Tu es arrivé' : 'Va ici'),
      h('h2', {}, step.zone),
      h('p', {}, step.base),
      h('p', {}, step.via));
    body.replaceChildren(
      h('div', { class: 'leveling-columns' }, todoSection(step), mageSection()),
      instanceSection(), sideSection(), routeSection(step), reminderSection());
  }

  hero.append(h('div', { class: 'leveling-top' }, controls, place));
  draw();
  return [
    h('h1', {}, 'Route du mage gnome'),
    h('p', { class: 'muted' }, 'Leveling de 1 à 60 côté Alliance, en Givre, avec herboristerie et minage. Tape ton niveau : ' +
      'la page dit où aller, quoi faire, quel donjon lancer et quel équipement viser. Niveau et cases cochées restent ' +
      'dans ce navigateur.'),
    hero, body,
    h('p', { class: 'muted' }, 'Zones, quêtes et XP relevées sur des guides de joueurs, à un ou deux niveaux près : voir ',
      h('a', { href: '#/sources' }, 'les sources'), '. Les noms restés en anglais n\'ont pas de version française confirmée.'),
  ];
}
