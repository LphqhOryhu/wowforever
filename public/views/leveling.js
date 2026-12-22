// Leveling : route du mage gnome (Alliance), niveau par niveau. Le contenu est celui de views/roadmap.js.
import { clampLevel } from '../lib/leveling.js';
import { routeFor } from '../lib/route.js';
import { encodeBuild, MAX_LEVEL } from '../lib/talents.js';
import { setState, state } from '../state.js';
import { h, hideTooltip, load } from '../ui.js';
import { paintHero, roadmapBody } from './roadmap.js';

const CHAR = {
  cls: 'mage', spec: 'Frost', race: 'gnome', side: 'a',
  professions: [{ profession: 'Herbalism' }, { profession: 'Mining' }],
};

export async function levelingView() {
  if (state.side === 'h') {
    return [
      h('h1', {}, 'Route de leveling'),
      h('p', { class: 'lead' }, 'La route de la Horde suit ta race, ta classe et tes métiers : elle est dans la fiche ' +
        'de ton perso.'),
      h('p', {}, state.chars.length
        ? h('a', { href: '#/' }, 'Choisis un de tes persos')
        : h('a', { href: '#/perso/nouveau' }, 'Ajoute ton perso')),
      h('p', { class: 'muted' }, 'Côté Alliance, cette page montre la route du mage gnome : change de camp en haut.'),
    ];
  }
  const [index, data] = await Promise.all([load('index'), load('mage')]);
  const spec = data.specs.find((s) => s.name === CHAR.spec);
  const route = routeFor(CHAR);
  let level = clampLevel(state.leveling.level);
  const done = new Set(Array.isArray(state.leveling.done) ? state.leveling.done : []);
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
    type: 'number', id: 'leveling-level', min: 1, max: MAX_LEVEL, value: level, inputmode: 'numeric',
    autocomplete: 'off',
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

  function draw() {
    hideTooltip();
    paintHero(hero, place, route, CHAR, level);
    if (document.activeElement !== number) number.value = level;
    slider.value = level;
    body.replaceChildren(...roadmapBody({
      route, char: CHAR, data, spec, index, level, done, save, redraw: draw,
      goto: (from) => {
        setLevel(from);
        hero.scrollIntoView({ block: 'start' });
      },
      talents: {
        href: ({ ranks }) =>
          `#/mage/talents?spec=${spec.name}&code=${encodeURIComponent(encodeBuild(data.trees, data.layout, ranks))}`,
      },
    }));
  }

  hero.append(h('div', { class: 'leveling-top' }, controls, place));
  draw();
  return [
    h('h1', {}, 'Route du mage gnome'),
    h('p', { class: 'muted' }, 'Leveling de 1 à 60 côté Alliance, en Givre, avec herboristerie et minage. Tape ton ' +
      'niveau : la page dit où aller, quoi faire, quel donjon lancer et quel équipement viser. Niveau et cases ' +
      'cochées restent dans ce navigateur. Pour une autre classe ou la Horde, ',
    h('a', { href: '#/perso/nouveau' }, 'ajoute ton perso'), '.'),
    hero, body,
  ];
}
