// Briques d'interface communes.
import { sourcesFor, STAT_NAMES } from './lib/gear.js';
import { state } from './state.js';

export const CLASS_INFO = {
  warrior: ['Guerrier', '#c79c6e'], paladin: ['Paladin', '#f58cba'], hunter: ['Chasseur', '#abd473'],
  rogue: ['Voleur', '#fff569'], priest: ['Prêtre', '#ffffff'], shaman: ['Chaman', '#2f8fff'],
  mage: ['Mage', '#69ccf0'], warlock: ['Démoniste', '#a99ae0'], druid: ['Druide', '#ff7d0a'],
};
export const ROLES = {
  Tank: 'Tank', Healer: 'Soigneur', 'Melee DPS': 'DPS mêlée', 'Ranged DPS': 'DPS distance', 'Caster DPS': 'DPS lanceur',
};
export const ROLE_TAGS = { tank: 'Tank', healer: 'Soigneur', dps: 'DPS' };
export const LABELS = {
  seen: ['Vu en jeu', 'Relevé par des joueurs dans WoW Forever'],
  client: ['Client', 'Lu dans les fichiers du jeu'],
  classic: ['Classic', 'Donnée de WoW Classic, non confirmée sur Forever'],
  clue: ['Indice', 'Non confirmé'],
  guide: ['Guide', 'Relevé à la main sur un site de guides, non confirmé par ForeverDB'],
};

/** Création d'éléments ; les textes passent toujours par des nœuds texte. */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'value' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const cache = new Map();
export function load(file) {
  if (!cache.has(file)) {
    const request = fetch(`data/${file}.json`).then((r) => {
      if (!r.ok) throw new Error(`data/${file}.json introuvable. Lancez « npm run update ».`);
      return r.json();
    });
    request.catch(() => cache.delete(file));
    cache.set(file, request);
  }
  return cache.get(file);
}

const tooltip = () => document.getElementById('tooltip');
export const hideTooltip = () => (tooltip().hidden = true);

function showTooltip(target, content) {
  const box = tooltip();
  box.replaceChildren(...content.filter(Boolean));
  box.hidden = false;
  const r = target.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: ht } = box;
  const left = r.right + 10 + w > innerWidth ? Math.max(8, r.left - w - 10) : r.right + 10;
  box.style.left = `${left + scrollX}px`;
  box.style.top = `${Math.max(8, Math.min(r.top, innerHeight - ht - 8)) + scrollY}px`;
}

export function hover(el, content) {
  const show = () => showTooltip(el, content());
  el.addEventListener('mouseenter', show);
  el.addEventListener('focus', show);
  el.addEventListener('mouseleave', hideTooltip);
  el.addEventListener('blur', hideTooltip);
  return el;
}

export const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
export const fmtChance = (v) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: v < 1 ? 2 : 0 })} %`;

export const sourceTag = (label) =>
  LABELS[label] && h('em', { class: `tag ${label}`, title: LABELS[label][1] }, LABELS[label][0]);

const ORDER = {
  dungeon: ['d', 'Q', 'c', 'q', 'R', 'm', 'v', 'e', 'w', 'x', 'o', 'r'],
  raid: ['r', 'd', 'Q', 'c', 'e', 'q', 'R', 'm', 'v', 'w', 'x', 'o'],
};

/**
 * Les provenances de ma faction, les plus utiles au contenu choisi d'abord. reachable : dit si une provenance est à
 * portée (voir reachableFor) ; les autres passent alors en dernier.
 */
export const sortedSources = (item, content, reachable = () => true) =>
  sourcesFor(item, state.side).sort((a, b) =>
    reachable(b) - reachable(a) || ORDER[content].indexOf(a.k) - ORDER[content].indexOf(b.k));

/** Nom français quand il existe, sinon le nom anglais. */
export const label = (thing) => thing.fr || thing.name;

/** Le nom anglais, utile pour chercher ailleurs ; rien quand il est déjà affiché. */
export const englishName = (thing) =>
  thing.fr && thing.fr !== thing.name && h('div', { class: 'muted' }, thing.name);

export function itemTooltip(item) {
  const sources = sortedSources(item, state.content);
  return [
    h('strong', { class: item.quality === undefined ? '' : `q${item.quality}` }, label(item)),
    englishName(item),
    item.dps > 0 && h('div', {}, `${fmt(item.dps)} dégâts par seconde`),
    item.armor > 0 && h('div', {}, `${item.armor} armure`),
    ...Object.entries(item.stats || {}).map(([s, v]) =>
      h('div', {}, `${v > 0 ? '+' : ''}${v} ${STAT_NAMES[s] || `stat ${s}`}`)),
    item.random && h('div', { class: 'muted' }, 'Bonus aléatoire (« of the … »)'),
    item.isNew && h('div', { class: 'new' }, 'Nouveau dans Forever'),
    ...sources.slice(0, 6).map((s) => h('div', { class: 'muted' }, s.text)),
    sources.length > 6 && h('div', { class: 'muted' }, `… et ${sources.length - 6} autres provenances`),
  ];
}

// Fiche de l'objet sur Wowhead, section Forever (même forme d'adresse que celle de l'armurerie).
// Un numéro négatif est la version portée d'un objet à bonus aléatoire (voir dress, dans lib/character.js).
export const itemUrl = (id) => `https://www.wowhead.com/forever/item=${Math.abs(id)}`;

/** Lien vers la fiche ForeverDB, avec infobulle. colored : couleur de rareté (quand elle est connue). */
export function itemLink(item, { colored = false } = {}) {
  const quality = colored && item.quality !== undefined ? ` q${item.quality}` : '';
  return hover(
    h('a', { class: `item${quality}`, href: itemUrl(item.id), target: '_blank', rel: 'noopener' }, label(item)),
    () => itemTooltip(item),
  );
}

export function select(label, value, entries, onchange) {
  return h('label', {}, label,
    h('select', { onchange: (e) => onchange(e.target.value) },
      entries.map(([v, text]) => h('option', { value: v, selected: String(value) === String(v) }, text))));
}

export const check = (text, checked, onchange) =>
  h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked, onchange: (e) => onchange(e.target.checked) }), text);

/** Jours restants avant une date AAAA-MM-JJ (0 ou moins : atteinte). */
export function daysUntil(date) {
  const [y, m, d] = date.split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - today) / 86400000);
}

export const longDate = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};
