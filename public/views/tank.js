// Simulateur tank du druide : indice tank sur 100, KPI de l'équipement porté, équipement idéal selon l'indice et
// variation de chaque KPI objet par objet. Statistiques des objets seules, personnage nu.
import { rankSlot, SLOTS } from '../lib/gear.js';
import { componentRatio, COMPONENTS, defaultBase, enemyDps, KPIS, tankIndex, tankKpis } from '../lib/tank.js';
import { setState, state } from '../state.js';
import { h, itemLink, label, select, sortedSources, sourceTag } from '../ui.js';
import { assign, parseIds } from '../lib/character.js';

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
const ratioText = (key, kpis, maxima) => {
  const r = componentRatio(key, kpis, maxima[key]);
  return r === null ? '—' : `${Math.round(100 * r)}/100`;
};
const grade = (pct) => (pct >= 90 ? 'good' : pct >= 60 ? 'mid' : 'low');

// Lignes de l'équipement à tester : [emplacement, rang dans la paire].
const TEST_ROWS = [
  ['head'], ['neck'], ['shoulder'], ['back'], ['chest'], ['wrist'], ['hands'], ['waist'], ['legs'], ['feet'],
  ['finger', 0], ['finger', 1], ['trinket', 0], ['trinket', 1], ['2h'], ['mh'], ['oh'], ['ranged'],
];
const rowName = (slot, n) => (n === undefined ? slotName(slot)
  : `${{ finger: 'Anneau', trinket: 'Bijou' }[slot]} ${n + 1}`);
let pasted = '';

/**
 * Tester un équipement : on choisit un objet par emplacement (ou on colle des numéros d'objets), puis on compare
 * son indice et ses KPI à ceux de l'équipement porté.
 */
function testView({ data, choices, worn, ideal, index, kpiOptions, test, save }) {
  const toIds = (gear) => Object.fromEntries(Object.entries(gear).map(([k, list]) => [k, list.map((i) => i.id)]));
  const set = (next) => save({ test: next });
  const items = Object.values(test).flat().map((id) => data.items[id]).filter(Boolean);
  const wornItems = Object.values(worn).flat();
  const mine = tankKpis(wornItems, kpiOptions);
  const tested = tankKpis(items, kpiOptions);

  const pick = (slot, n, value) => {
    const next = { ...test };
    const list = [...(next[slot] || [])];
    if (n === undefined) next[slot] = value ? [value] : [];
    else {
      list[n] = value;
      next[slot] = list.filter(Boolean);
    }
    // Une arme à deux mains exclut main droite et main gauche, et inversement.
    if (value && slot === '2h') { delete next.mh; delete next.oh; }
    if (value && (slot === 'mh' || slot === 'oh')) delete next['2h'];
    set(next);
  };
  const row = ([slot, n]) => {
    const current = (test[slot] || [])[n ?? 0];
    const options = [...(choices[slot] || [])];
    // Un objet collé hors de la liste (autre niveau, autre provenance) reste choisissable.
    if (current && !options.some((i) => i.id === current) && data.items[current]) options.unshift(data.items[current]);
    return h('label', {}, h('span', {}, rowName(slot, n)),
      h('select', { onchange: (e) => pick(slot, n, Number(e.target.value) || null) },
        h('option', { value: '' }, '—'),
        options.map((item) => h('option', { value: item.id, selected: item.id === current }, label(item)))));
  };

  return [
    h('h3', {}, 'Tester un équipement'),
    h('p', { class: 'muted' },
      'Choisis un objet par emplacement, ou pars de ton équipement ou de l\'équipement idéal et change ce que tu ' +
      'veux. Les listes donnent les objets accessibles à ce niveau avec tes filtres ; des numéros collés peuvent ' +
      'ajouter d\'autres objets (un objet d\'un niveau plus haut peut alors faire dépasser 100).'),
    h('p', {},
      h('button', { class: 'build', onclick: () => set(toIds(worn)) }, 'Partir de mon équipement'), ' ',
      h('button', { class: 'build', onclick: () => set(toIds(ideal)) }, 'Partir de l\'équipement idéal'), ' ',
      h('button', { class: 'build', onclick: () => set({}) }, 'Tout vider')),
    h('div', { class: 'controls test-gear' }, TEST_ROWS.map(row)),
    h('div', { class: 'controls' },
      h('label', {}, h('span', {}, 'Numéros ou liens d\'objets'),
        h('input', {
          type: 'text', value: pasted, placeholder: '11755 13177 …', oninput: (e) => (pasted = e.target.value),
        })),
      h('button', {
        class: 'build',
        onclick: () => {
          const { slots } = assign(data, parseIds(pasted));
          pasted = '';
          const next = { ...test, ...slots };
          if (slots['2h']) { delete next.mh; delete next.oh; }
          if (slots.mh || slots.oh) delete next['2h'];
          set(next);
        },
      }, 'Placer ces objets')),
    ...(items.length === 0 ? [] : [
      h('section', { class: 'report' },
        h('div', { class: `score ${grade(index.scoreOf(items))}` },
          h('b', {}, String(Math.round(index.scoreOf(items)))), h('span', {}, '/100')),
        h('div', {},
          h('h3', {}, 'Indice de l\'équipement testé'),
          h('p', {}, `Ton équipement : ${Math.round(index.score)}/100. Écart : `,
            h('b', { class: tone('index', index.scoreOf(items) - index.score) },
              fmtKpi('index', index.scoreOf(items) - index.score, true))),
          h('p', {}, COMPONENTS.flatMap(([k, name], i) => [i > 0 && ' · ', `${name} : `,
            h('b', {}, ratioText(k, tested, index.maxima))])))),
      h('div', { class: 'table-wrap' }, h('table', { class: 'deltas' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Indicateur'), h('th', {}, 'Mon équipement'),
          h('th', {}, 'Équipement testé'), h('th', {}, 'Écart'))),
        h('tbody', {}, KPIS.map(([k, name, , , , help]) => h('tr', { title: help },
          h('td', {}, name), h('td', {}, fmtKpi(k, mine[k])), h('td', {}, fmtKpi(k, tested[k])),
          h('td', { class: tone(k, tested[k] - mine[k]) }, fmtKpi(k, tested[k] - mine[k], true))))))),
    ]),
  ];
}

// L'indice demande de chercher l'équipement idéal : on garde le dernier calcul tant que rien ne change.
let cache = { key: null };

/**
 * Réglages du simulateur et indice tank de l'équipement porté.
 * data : la classe ; slots : numéros des objets portés par emplacement ;
 * options : { level, side, content, sources, seenOnly }.
 */
export function tankSetup({ data, spec, slots, options }) {
  const weights0 = Object.fromEntries(COMPONENTS.map(([key, , w]) => [key, w]));
  const settings = { attacker: 'elite', sort: 'index', slot: 'chest', base: {}, ...state.tank };
  // Un tri sur un indicateur qui n'existe plus revient à l'indice.
  if (!KPIS.some(([k]) => k === settings.sort)) settings.sort = 'index';
  const weights = { ...weights0, ...settings.weights };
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
  return {
    weights0, settings, weights, level, enemyLevel, base, dps, kpiOptions, worn, wornItems, choices, index: cache.index,
  };
}

/**
 * Le simulateur : réglages de l'ennemi, des poids et de la base nue, KPI, équipement idéal, test d'un équipement et
 * variation des KPI objet par objet. La note sur 100 de l'indice est celle du bilan, plus haut.
 */
export function tankView({ data, spec, slots, options, redraw }) {
  const {
    weights0, settings, weights, level, enemyLevel, base, dps, kpiOptions, worn, wornItems, choices, index,
  } = tankSetup({ data, spec, slots, options });
  const save = (patch) => {
    setState({ tank: { ...settings, ...patch } });
    redraw();
  };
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
    ['survival', 'dealt', 'incoming', 'hp', 'taken', 'avoidance', 'armor', 'regen'].includes(k)).map(([k, n]) => [k, n])];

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
    h('section', {},
      h('div', {},
        h('h3', {}, `Indice tank : ${Math.round(index.score)}/100`),
        h('p', { class: 'muted' },
          `100 : le meilleur équipement accessible au niveau ${level} selon cet indice (liste plus bas). Chaque ` +
          'composante est rapportée au maximum qu\'on peut atteindre sur elle seule, puis pondérée. Statistiques des ' +
          'objets seules, personnage nu : sans talent, forme d\'ours, sort, buff, enchantement ni effet « Équipé » ou ' +
          '« Utiliser ». Formules de WoW Classic, non confirmées sur Forever.'),
        h('p', {}, COMPONENTS.flatMap(([k, name], i) => [i > 0 && ' · ',
          `${name} ${Math.round((100 * (weights[k] || 0)) / total)} % : `,
          h('b', {}, ratioText(k, now, index.maxima))])))),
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
    ...testView({
      data, choices, worn, ideal, index, kpiOptions, test: settings.test || {}, save,
    }),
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
