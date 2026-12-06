// Raids : date d'ouverture, préparation, accès, boss et butin connu.
import { openTo } from '../lib/gear.js';
import { MAX_LEVEL } from '../lib/talents.js';
import { state } from '../state.js';
import { daysUntil, h, hideTooltip, label, load, longDate, ROLE_TAGS } from '../ui.js';
import { loadMe, lootRow, meControls } from './instance-common.js';

const SOURCES = { Blizzard: 'Blizzard', 'Standard advice': 'Conseil habituel', 'Classic data': 'Donnée Classic' };

export function countdown(opens) {
  const days = daysUntil(opens);
  if (days > 1) return `Ouverture dans ${days} jours, le ${longDate(opens)}`;
  if (days === 1) return `Ouverture demain, le ${longDate(opens)}`;
  if (days === 0) return 'Ouverture aujourd\'hui';
  return `Ouvert depuis le ${longDate(opens)}`;
}

const composition = (roles) =>
  `${roles.tank} tank${roles.tank > 1 ? 's' : ''}, ${roles.healer} soigneurs, ${roles.dps} DPS`;

export const raidCard = (r) =>
  h('a', { class: 'card raid', href: `#/raids/${r.key}` },
    h('strong', {}, label(r)),
    h('small', {}, `${r.size} joueurs · ${r.bosses} boss`),
    h('small', {}, composition(r.roles)),
    h('small', { class: 'gold' }, countdown(r.opens)));

export async function raidListView() {
  const index = await load('index');
  return [
    h('h1', {}, 'Raids'),
    h('p', { class: 'muted' }, 'Les trois premiers raids de WoW Forever. Niveau 60 requis, verrouillage hebdomadaire.'),
    h('div', { class: 'cards' }, index.raids.map(raidCard)),
  ];
}

function attunement(attune) {
  const chain = attune.chains?.[state.side === 'h' ? 'horde' : 'alliance'];
  return h('section', {},
    h('h2', {}, `Accès : ${attune.fr || attune.n}`),
    h('p', {}, attune.noteFr || attune.note),
    chain && h('ol', { class: 'chain' }, chain.steps.map((s) =>
      h('li', {}, h('strong', {}, s.fr || s.n), h('small', {}, s.whereFr || s.where)))));
}

function tips(boss) {
  if (!boss.tips) return null;
  return h('ul', { class: 'casts' }, Object.entries(boss.tips).flatMap(([role, list]) =>
    list.map((text) => h('li', {}, h('em', { class: `tag role-${role}` }, ROLE_TAGS[role] || role), ` ${text}`))));
}

export async function raidView(key) {
  const [index, data] = await Promise.all([load('index'), load('raids')]);
  const raid = data.raids.find((r) => r.key === key);
  if (!raid) return [h('p', { class: 'warn' }, 'Raid inconnu.'), h('a', { href: '#/raids' }, 'Tous les raids')];

  const root = h('div', {});
  let ticket = 0;
  async function draw() {
    const mine = ++ticket;
    const me = await loadMe(MAX_LEVEL, 'raid');
    if (mine !== ticket) return;
    hideTooltip();
    const hasDetails = raid.bosses.some((b) => b.loot.length || b.tips);
    root.replaceChildren(...[
      h('div', { class: 'controls' }, meControls(index, me, draw)),
      raid.attune && attunement(raid.attune),
      h('section', {},
        h('h2', {}, 'Préparation'),
        h('ul', {}, raid.prep.map((p) =>
          h('li', {}, p.fr || p.text, h('em', { class: 'tag' }, SOURCES[p.source] || p.source))))),
      h('section', {},
        h('h2', {}, `Boss (${raid.bosses.length})`),
        raid.bossNote && h('p', { class: 'muted' }, raid.bossNoteFr || raid.bossNote),
        hasDetails
          ? h('div', { class: 'slots wide' }, raid.bosses.map((b, n) => {
            const loot = b.loot.filter((l) => openTo(data.items[l.id], state.side));
            return h('section', { class: 'slot' },
              h('h3', {}, `${n + 1}. ${label(b)}`),
              b.abilities && h('p', { class: 'muted' }, `Capacités : ${b.abilities.join(', ')}`),
              tips(b),
              loot.length > 0 && h('ul', { class: 'loot' }, loot.map((l) => lootRow(data.items, me, l))));
          }))
          : [
            h('ol', { class: 'chain' }, raid.bosses.map((b) => h('li', {}, label(b)))),
            h('p', {}, 'Ni stratégie ni butin connus pour l\'instant. Après l\'ouverture, relance « npm run update » ' +
              'pour récupérer ce que la source aura publié.'),
          ]),
    ].filter(Boolean));
  }

  await draw();
  return [
    h('p', {}, h('a', { href: '#/raids' }, '← Tous les raids')),
    h('h1', {}, label(raid)),
    h('p', { class: 'lead' }, countdown(raid.opens)),
    h('p', { class: 'muted' }, `${raid.size} joueurs · ${composition(raid.roles)} · niveau ${raid.level}`),
    root,
  ];
}
