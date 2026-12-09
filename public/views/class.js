// Page d'une classe : spécialisation, contenu (donjon ou raid), niveau, puis les onglets.
import { effectiveLevel, setState, state } from '../state.js';
import { loadGuild } from '../guild.js';
import { FIRST_TALENT_LEVEL, MAX_LEVEL } from '../lib/talents.js';
import { CLASS_INFO, h, hideTooltip, label as nameOf, load, ROLES } from '../ui.js';
import { gearView } from './gear.js';
import { mineView, upgradesView } from './mine.js';
import { talentView } from './talents.js';
import { rotationView } from './rotation.js';
import { prepView } from './prep.js';

const TABS = {
  gear: ['Équipement BiS', gearView],
  mine: ['Mon équipement', mineView],
  upgrades: ['Améliorations', upgradesView],
  talents: ['Talents', talentView],
  rotation: ['Rotation', rotationView],
  prep: ['Enchantements et consommables', prepView],
};

export async function classView(slug, tab, query) {
  // La guilde sert aux demandes de craft de « Mon équipement » ; sans code d'accès, elle reste simplement absente.
  // worn-items : objets portés absents des données de la classe, pour « Mon équipement » et « Améliorations ».
  const mine = tab === 'mine' || tab === 'upgrades';
  const [data, index, raids, worn] = await Promise.all([load(slug), load('index'), load('raids'),
    mine ? load('worn-items').catch(() => null) : null, loadGuild()]);
  const [label, color] = CLASS_INFO[slug];
  const remembered = state.me.cls === slug ? state.me.spec : null;
  const spec = data.specs.find((s) => s.name === query.get('spec'))
    || data.specs.find((s) => s.name === remembered)
    || data.specs[0];
  setState({ me: { cls: slug, spec: spec.name } });
  const current = Object.hasOwn(TABS, tab) ? tab : 'gear';
  const link = (t, s) => `#/${slug}/${t}?spec=${encodeURIComponent(s)}`;

  const body = h('div', {});
  const output = h('output', {});
  const slider = h('input', {
    type: 'range', min: FIRST_TALENT_LEVEL, max: MAX_LEVEL, value: effectiveLevel(), 'aria-label': 'Niveau',
    oninput: (e) => {
      setState({ level: Number(e.target.value) });
      render();
    },
  });
  const contentButton = (value, text) =>
    h('button', {
      'data-content': value,
      onclick: () => {
        setState({ content: value });
        render();
      },
    }, text);
  const contentSwitch = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Contenu' },
    contentButton('dungeon', 'Donjons'), contentButton('raid', 'Raid'));

  function render() {
    hideTooltip();
    slider.disabled = state.content === 'raid';
    slider.value = effectiveLevel();
    output.textContent = String(effectiveLevel());
    contentSwitch.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.content === state.content)));
    const ctx = {
      data, index, raids, worn, spec, slug, render,
      /** Choisir un niveau précis ramène au contenu « Donjons » quand ce niveau est inférieur à 60. */
      setLevel(level) {
        setState({ level, content: level < MAX_LEVEL ? 'dungeon' : state.content });
        render();
      },
    };
    body.replaceChildren(...TABS[current][1](ctx).filter(Boolean));
  }

  const header = h('div', { class: 'class-head', style: `--class:${color}` },
    h('h1', {}, label),
    h('div', { class: 'specs' }, data.specs.map((s) =>
      h('a', { href: link(current, s.name), 'aria-current': s.name === spec.name ? 'page' : undefined },
        nameOf(s), h('small', {}, ROLES[s.role] || s.role)))),
    h('div', { class: 'controls' },
      contentSwitch,
      h('label', { class: 'level' }, h('span', {}, 'Niveau ', output), slider)),
    h('div', { class: 'tabs' }, Object.entries(TABS).map(([k, [text]]) =>
      h('a', { href: link(k, spec.name), 'aria-current': k === current ? 'page' : undefined }, text))),
  );

  render();
  return [header, body];
}
