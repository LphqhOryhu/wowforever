// Simulateur tank du druide : KPI de l'équipement porté, puis variation de chaque KPI objet par objet.
import { rankSlot, SLOTS } from '../lib/gear.js';
import { KPIS, tankKpis } from '../lib/tank.js';
import { setState, state } from '../state.js';
import { h, itemLink, select, sortedSources, sourceTag } from '../ui.js';

// Macro à lancer nu, en forme humanoïde, sans buff : PV, armure et esquive du personnage déshabillé.
export const NAKED_MACRO = '/run local _,a=UnitArmor("player") print(UnitHealthMax("player")..";"..a..";"..' +
  'string.format("%.2f",GetDodgeChance()))';

const ATTACKERS = [['same', 'Monstre de ton niveau'], ['elite', 'Élite (+2 niveaux)'], ['boss', 'Boss de raid (niveau 63)']];
const attackerLevel = (kind, level) => ({ same: level, elite: level + 2, boss: 63 }[kind] ?? level);

const fmtKpi = (key, value, signed = false) => {
  const [, , unit, digits] = KPIS.find((k) => k[0] === key);
  const text = value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${signed && value > 0 ? '+' : ''}${text}${unit}`;
};
// Couleur d'une variation : verte si elle améliore le KPI, orange sinon.
const tone = (key, delta) => {
  const [, , , digits, sense] = KPIS.find((k) => k[0] === key);
  if (Math.abs(delta) < 0.5 * 10 ** -digits) return 'muted';
  return delta * sense > 0 ? 'new' : 'warn';
};

// Emplacements comparés : l'objet porté remplacé, ou les deux pour une paire (on garde le meilleur échange).
const SWAP_SLOTS = SLOTS.map((s) => s.key);

/**
 * data : la classe ; slots : objets portés par emplacement ; options : { level, side, content, sources, seenOnly }.
 */
export function tankView({ data, spec, slots, options, redraw }) {
  const settings = { attacker: 'same', sort: 'ehp', slot: 'chest', base: {}, ...state.tank };
  const save = (patch) => {
    setState({ tank: { ...settings, ...patch } });
    redraw();
  };
  const level = options.content === 'raid' ? 60 : options.level;
  const kpiOptions = { attackerLevel: attackerLevel(settings.attacker, level), base: settings.base };
  const worn = Object.values(slots).flat().map((id) => data.items[id]).filter(Boolean);
  const now = tankKpis(worn, kpiOptions);
  const naked = tankKpis([], kpiOptions);

  // Les objets de l'emplacement choisi, avec la variation des KPI si on les met à la place de ce qu'on porte.
  const slotKey = settings.slot;
  const owned = (slots[slotKey] || []).map((id) => data.items[id]).filter(Boolean);
  // Une arme à deux mains remplace les deux mains, et inversement.
  const removedWith = (key) => {
    if (key === '2h') return [...(slots.mh || []), ...(slots.oh || [])].map((id) => data.items[id]);
    if (key === 'mh' || key === 'oh') return (slots['2h'] || []).map((id) => data.items[id]);
    return [];
  };
  const sense = KPIS.find((k) => k[0] === settings.sort)[4];
  const others = removedWith(slotKey);
  const candidates = rankSlot(data, slotKey, { ...options, spec: spec.name, lookahead: 0 })
    .filter((r) => !owned.includes(r.item))
    .map((r) => {
      // Pour une paire, on remplace celui des deux qui fait le plus progresser le KPI de tri.
      const swaps = (owned.length ? owned : [null]).map((from) => {
        const gear = worn.filter((i) => i !== from && !others.includes(i));
        const after = tankKpis([...gear, r.item], kpiOptions);
        return Object.fromEntries(Object.keys(now).map((k) => [k, after[k] - now[k]]));
      });
      swaps.sort((a, b) => sense * (b[settings.sort] - a[settings.sort]));
      return { item: r.item, delta: swaps[0] };
    })
    .sort((a, b) => sense * (b.delta[settings.sort] - a.delta[settings.sort]))
    .slice(0, 12);
  const shown = KPIS.filter(([key]) => ['ehp', 'taken', 'avoidance', 'hp', 'armor', 'ap', 'hit'].includes(key));

  const baseInput = (key, label) => h('label', {}, h('span', {}, label),
    h('input', {
      type: 'number', min: 0, step: 'any', value: settings.base[key] ?? '', placeholder: '0',
      onchange: (e) => save({ base: { ...settings.base, [key]: Number(e.target.value) || 0 } }),
    }));

  return [
    h('h2', {}, 'Simulateur tank : les objets seuls'),
    h('p', { class: 'muted' },
      'Indicateurs calculés sur les seules statistiques des objets, personnage nu : sans talent, forme d\'ours, sort, ' +
      'buff, enchantement ni effet « Équipé » ou « Utiliser ». Formules de WoW Classic, non confirmées sur Forever ; ' +
      'scores convertis aux valeurs du niveau 60 (12 d\'esquive = 1 %, 10 de toucher = 1 %, 14 de critique = 1 %).'),
    h('div', { class: 'controls' },
      select('Attaquant', settings.attacker, ATTACKERS, (v) => save({ attacker: v })),
      h('span', { class: 'muted' }, `niveau ${kpiOptions.attackerLevel}`)),
    h('details', {},
      h('summary', {}, 'Base nue (facultatif)'),
      h('p', { class: 'muted' },
        'Sans base, les indicateurs ne comptent que les objets. Pour partir de ton personnage, déshabille-le, quitte ' +
        'les formes et retire tes buffs, puis colle cette ligne dans le chat : elle affiche PV ; armure ; esquive %.'),
      h('p', {}, h('code', {}, NAKED_MACRO), ' ',
        h('button', { class: 'build', onclick: () => navigator.clipboard?.writeText(NAKED_MACRO) }, 'Copier')),
      h('div', { class: 'controls' },
        baseInput('hp', 'PV nu'), baseInput('armor', 'Armure nue'), baseInput('dodge', 'Esquive nue (%)'))),
    h('div', { class: 'kpis' }, KPIS.map(([key, name, , , , help]) => h('div', { class: 'kpi', title: help },
      h('span', {}, name),
      h('b', {}, fmtKpi(key, now[key])),
      h('small', {}, `objets : ${fmtKpi(key, now[key] - naked[key], true)}`)))),
    h('h3', {}, 'Variation des indicateurs, objet par objet'),
    h('div', { class: 'controls' },
      select('Emplacement', slotKey, SWAP_SLOTS.map((k) => [k, SLOTS.find((s) => s.key === k).label]),
        (v) => save({ slot: v })),
      select('Trier par', settings.sort, KPIS.map(([key, name]) => [key, name]), (v) => save({ sort: v }))),
    h('p', { class: 'muted' }, owned.length
      ? ['Tu portes ', owned.flatMap((item, i) => [i > 0 && ' et ', itemLink(item)]),
        '. Chaque ligne montre ce qui change si tu le remplaces par cet objet.']
      : 'Emplacement vide : chaque ligne montre ce que l\'objet ajoute.'),
    candidates.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'deltas' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Objet'), shown.map(([key, name]) =>
          h('th', { class: key === settings.sort ? 'sorted' : '' }, name)))),
        h('tbody', {}, candidates.map(({ item, delta }) => {
          const source = sortedSources(item, options.content)[0];
          return h('tr', {},
            h('td', {}, itemLink(item, { colored: true }),
              h('small', {}, source ? source.text : 'Provenance inconnue', source && sourceTag(source.label))),
            shown.map(([key]) => h('td', { class: tone(key, delta[key]) }, fmtKpi(key, delta[key], true))));
        }))))
      : h('p', { class: 'muted' }, 'Aucun objet accessible pour cet emplacement avec ces filtres.'),
  ];
}
