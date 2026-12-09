// Simulateur tank du druide : indice tank sur 100, KPI de l'équipement porté, équipement idéal selon l'indice et
// variation de chaque KPI objet par objet. Statistiques des objets seules, personnage nu.
import { rankSlot, SLOTS } from '../lib/gear.js';
import { COMPONENTS, defaultBase, enemyDps, KPIS, tankIndex, tankKpis } from '../lib/tank.js';
import { setState, state } from '../state.js';
import { h, itemLink, select, sortedSources, sourceTag } from '../ui.js';

// Macro à lancer nu, en forme humanoïde, sans buff : PV ; armure ; esquive % ; puissance d'attaque.
export const NAKED_MACRO = '/run local _,a=UnitArmor("player") local b,p,n=UnitAttackPower("player") ' +
  'print(UnitHealthMax("player")..";"..a..";"..string.format("%.2f",GetDodgeChance())..";"..(b+p+n))';

const ENEMIES = [['same', 'Normal de ton niveau'], ['elite', 'Élite (+2 niveaux)'], ['boss', 'Boss de raid (niveau 63)']];
const attackerLevel = (kind, level) => ({ same: level, elite: level + 2, boss: 63 }[kind] ?? level);
const slotName = (key) => SLOTS.find((s) => s.key === key).label;

const kpiInfo = (key) => KPIS.find((k) => k[0] === key) || ['index', 'Indice tank', ' pts', 1, 1];
const fmtKpi = (key, value, signed = false) => {
  const [, , unit, digits] = kpiInfo(key);
  const text = value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${signed && value > 0 ? '+' : ''}${text}${unit}`;
};
// Couleur d'une variation : verte si elle améliore le KPI, orange sinon.
const tone = (key, delta) => {
  const [, , , digits, sense] = kpiInfo(key);
  if (Math.abs(delta) < 0.5 * 10 ** -digits) return 'muted';
  return delta * sense > 0 ? 'new' : 'warn';
};
const grade = (pct) => (pct >= 90 ? 'good' : pct >= 60 ? 'mid' : 'low');

// L'indice demande de chercher l'équipement idéal : on garde le dernier calcul tant que rien ne change.
let cache = { key: null };

/**
 * data : la classe ; slots : numéros des objets portés par emplacement ;
 * options : { level, side, content, sources, seenOnly } ; redraw : redessine la page.
 */
export function tankView({ data, spec, slots, options, redraw }) {
  const weights0 = Object.fromEntries(COMPONENTS.map(([key, , w]) => [key, w]));
  const settings = { attacker: 'elite', sort: 'index', slot: 'chest', base: {}, ...state.tank };
  const weights = { ...weights0, ...settings.weights };
  const save = (patch) => {
    setState({ tank: { ...settings, ...patch } });
    redraw();
  };
  const level = options.content === 'raid' ? 60 : options.level;
  const enemyLevel = attackerLevel(settings.attacker, level);
  const base = { ...defaultBase(level), ...Object.fromEntries(Object.entries(settings.base).filter(([, v]) => v > 0)) };
  const dps = settings.dps > 0 ? settings.dps : enemyDps(settings.attacker, enemyLevel);
  const kpiOptions = { attackerLevel: enemyLevel, playerLevel: level, base, dps };

  const worn = Object.fromEntries(Object.entries(slots).map(([k, ids]) => [k, ids.map((id) => data.items[id]).filter(Boolean)]));
  const wornItems = Object.values(worn).flat();
  const choices = Object.fromEntries(SLOTS.map((s) => [s.key,
    rankSlot(data, s.key, { ...options, spec: spec.name, lookahead: 0 }).map((r) => r.item)]));

  const key = JSON.stringify([data.token, level, options.side, options.content, [...(options.sources || [])],
    options.seenOnly, slots, kpiOptions, weights]);
  if (cache.key !== key) cache = { key, index: tankIndex(choices, worn, kpiOptions, weights) };
  const index = cache.index;
  const now = tankKpis(wornItems, kpiOptions);
  const ideal = index.ideal.gear;
  const idealKpis = tankKpis(Object.values(ideal).flat(), kpiOptions);

  // Variation des KPI et de l'indice quand on met un objet à la place de ce qu'on porte dans l'emplacement choisi.
  const slotKey = settings.slot;
  const owned = worn[slotKey] || [];
  const removedWith = (k) => {
    if (k === '2h') return [...(worn.mh || []), ...(worn.oh || [])];
    if (k === 'mh' || k === 'oh') return worn['2h'] || [];
    return [];
  };
  const sense = kpiInfo(settings.sort)[4];
  const others = removedWith(slotKey);
  const deltaOf = (item) => {
    // Pour une paire, on remplace celui des deux qui fait le plus progresser le KPI de tri.
    const swaps = (owned.length ? owned : [null]).map((from) => {
      const gear = [...wornItems.filter((i) => i !== from && !others.includes(i)), item];
      const after = tankKpis(gear, kpiOptions);
      const delta = Object.fromEntries(Object.keys(now).map((k) => [k, after[k] - now[k]]));
      delta.index = index.scoreOf(gear) - index.score;
      return delta;
    });
    return swaps.sort((a, b) => sense * (b[settings.sort] - a[settings.sort]))[0];
  };
  const candidates = (choices[slotKey] || []).filter((item) => !owned.includes(item))
    .map((item) => ({ item, delta: deltaOf(item) }))
    .sort((a, b) => sense * (b.delta[settings.sort] - a.delta[settings.sort]))
    .slice(0, 12);
  const columns = [['index', 'Indice'], ...KPIS.filter(([k]) =>
    ['survival', 'threat', 'hp', 'taken', 'avoidance', 'armor', 'regen'].includes(k)).map(([k, n]) => [k, n])];

  const number = (label, value, placeholder, onchange) => h('label', {}, h('span', {}, label),
    h('input', { type: 'number', min: 0, step: 'any', value: value ?? '', placeholder, onchange: (e) => onchange(Number(e.target.value) || 0) }));
  const total = COMPONENTS.reduce((sum, [k]) => sum + (weights[k] || 0), 0) || 1;
  const source = (item) => sortedSources(item, options.content)[0];
  const sourceLine = (item) => {
    const s = source(item);
    return h('small', {}, s ? s.text : 'Provenance inconnue', s && sourceTag(s.label));
  };

  return [
    h('h2', {}, 'Simulateur tank'),
    h('section', { class: 'report' },
      h('div', { class: `score ${grade(index.score)}` }, h('b', {}, String(Math.round(index.score))), h('span', {}, '/100')),
      h('div', {},
        h('h3', {}, 'Indice tank'),
        h('p', { class: 'muted' },
          `100 : le meilleur équipement accessible au niveau ${level} selon cet indice (liste plus bas). Chaque ` +
          'composante est rapportée au maximum qu\'on peut atteindre sur elle seule, puis pondérée. Statistiques des ' +
          'objets seules, personnage nu : sans talent, forme d\'ours, sort, buff, enchantement ni effet « Équipé » ou ' +
          '« Utiliser ». Formules de WoW Classic, non confirmées sur Forever.'),
        h('p', {}, COMPONENTS.flatMap(([k, name], i) => [i > 0 && ' · ',
          `${name} ${Math.round((100 * (weights[k] || 0)) / total)} % : `,
          h('b', {}, index.maxima[k] > 0 ? `${Math.round((100 * now[k]) / index.maxima[k])}/100` : '—')])))),
    h('div', { class: 'controls' },
      select('Ennemi', settings.attacker, ENEMIES, (v) => save({ attacker: v, dps: 0 })),
      number(`Ses dégâts bruts / s (niveau ${enemyLevel})`, settings.dps || undefined, String(Math.round(dps)),
        (v) => save({ dps: v }))),
    h('details', {},
      h('summary', {}, 'Poids de l\'indice'),
      h('div', { class: 'controls' }, COMPONENTS.map(([k, name]) =>
        number(name, weights[k], String(weights0[k]), (v) => save({ weights: { ...weights, [k]: v } })))),
      h('p', {}, h('button', { class: 'build', onclick: () => save({ weights: weights0 }) }, 'Poids par défaut'))),
    h('details', {},
      h('summary', {}, 'Base nue'),
      h('p', { class: 'muted' },
        `Sans saisie, le site estime ton personnage nu : ${base.hp} PV et ${base.ap} de puissance d'attaque au niveau ` +
        `${level}, 0 d'armure et d'esquive. Pour partir de tes vrais chiffres, déshabille-toi, quitte les formes, ` +
        'retire tes buffs et colle cette ligne dans le chat : elle affiche PV ; armure ; esquive % ; puissance d\'attaque.'),
      h('p', {}, h('code', {}, NAKED_MACRO), ' ',
        h('button', { class: 'build', onclick: () => navigator.clipboard?.writeText(NAKED_MACRO) }, 'Copier')),
      h('div', { class: 'controls' },
        ...[['hp', 'PV nu'], ['armor', 'Armure nue'], ['dodge', 'Esquive nue (%)'], ['ap', 'Puissance d\'attaque nue']]
          .map(([k, label]) => number(label, settings.base[k] || undefined, String(defaultBase(level)[k]),
            (v) => save({ base: { ...settings.base, [k]: v } }))))),
    h('h3', {}, 'Ton équipement face à l\'équipement idéal'),
    h('div', { class: 'kpis' }, KPIS.map(([k, name, , , , help]) => h('div', { class: 'kpi', title: help },
      h('span', {}, name),
      h('b', {}, fmtKpi(k, now[k])),
      h('small', { class: tone(k, idealKpis[k] - now[k]) },
        `idéal : ${fmtKpi(k, idealKpis[k])}`)))),
    h('h3', {}, 'Équipement idéal selon l\'indice'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'deltas' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Emplacement'), h('th', {}, 'Objet idéal'), h('th', {}, 'Tu portes'))),
      h('tbody', {}, Object.entries(ideal).filter(([, list]) => list.length).map(([k, list]) => h('tr', {},
        h('td', {}, slotName(k)),
        h('td', {}, list.map((item) => h('div', {}, itemLink(item, { colored: true }), sourceLine(item)))),
        h('td', {}, (worn[k] || []).length
          ? worn[k].map((item) => h('div', { class: list.includes(item) ? 'new' : '' }, itemLink(item)))
          : h('span', { class: 'muted' }, '—'))))))),
    h('h3', {}, 'Variation des indicateurs, objet par objet'),
    h('div', { class: 'controls' },
      select('Emplacement', slotKey, SLOTS.map((s) => [s.key, s.label]), (v) => save({ slot: v })),
      select('Trier par', settings.sort, [['index', 'Indice tank'], ...KPIS.map(([k, name]) => [k, name])],
        (v) => save({ sort: v }))),
    h('p', { class: 'muted' }, owned.length
      ? ['Tu portes ', owned.flatMap((item, i) => [i > 0 && ' et ', itemLink(item)]),
        '. Chaque ligne montre ce qui change si tu le remplaces par cet objet. Indice : points sur 100.']
      : 'Emplacement vide : chaque ligne montre ce que l\'objet ajoute. Indice : points sur 100.'),
    candidates.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'deltas' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Objet'), columns.map(([k, name]) =>
          h('th', { class: k === settings.sort ? 'sorted' : '' }, name)))),
        h('tbody', {}, candidates.map(({ item, delta }) => h('tr', {},
          h('td', {}, itemLink(item, { colored: true }), sourceLine(item)),
          columns.map(([k]) => h('td', { class: tone(k, delta[k]) }, fmtKpi(k, delta[k], true))))))))
      : h('p', { class: 'muted' }, 'Aucun objet accessible pour cet emplacement avec ces filtres.'),
  ];
}
