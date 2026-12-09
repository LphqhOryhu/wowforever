// Liste des donjons et fiche d'un donjon : boss, mécaniques, butin classé pour mon personnage.
import { openTo } from '../lib/gear.js';
import { FIRST_TALENT_LEVEL, MAX_LEVEL } from '../lib/talents.js';
import { state } from '../state.js';
import { check, h, hideTooltip, label, load, ROLE_TAGS } from '../ui.js';
import { isTop, loadMe, lootRow, meControls, TOP } from './instance-common.js';

let allLoot = false;
let topOnly = false;
const chosenLevels = new Map();

export const levelRange = (d) => `${d.min}-${d.max}`;

export function dungeonCard(d, level) {
  return h('a', { class: `card${level >= d.min && level <= d.max ? ' fit' : ''}`, href: `#/dungeons/${d.id}` },
    h('strong', {}, label(d), d.forever && h('em', { class: 'tag new' }, 'Nouveau')),
    h('small', {}, `Niveaux ${levelRange(d)} · ${d.bosses} boss`, d.zone && ` · ${d.zoneFr || d.zone}`));
}

const campName = (side) => (side === 'a' ? 'de l’Alliance' : 'de la Horde');

/** Les donjons ouverts à mon camp ; ceux d'une capitale ennemie sont écartés. */
export const myDungeons = (index) => index.dungeons.filter((d) => openTo(d, state.side));

export async function dungeonListView() {
  const index = await load('index');
  const dungeons = myDungeons(index);
  const hidden = index.dungeons.filter((d) => !openTo(d, state.side));
  return [
    h('h1', {}, 'Donjons'),
    h('p', { class: 'muted' }, `Encadrés : les donjons à ton niveau (${state.level}).`,
      hidden.length > 0 && ` Masqué${hidden.length > 1 ? 's' : ''}, car dans une capitale ${campName(hidden[0].side)} : ` +
        `${hidden.map(label).join(', ')}.`),
    h('div', { class: 'cards' }, dungeons.map((d) => dungeonCard(d, state.level))),
  ];
}

/** Traduit les consignes de boss relevées dans les journaux de combat (texte d'origine si la forme est inconnue). */
export function describeCue(cue) {
  const m = /^(Hits the group|Hits a random player|Interrupt it|Dispel it|Hits the tank for about (\d+)); first at (\d+) s(?:, then every (\d+) s)?$/.exec(cue);
  if (!m) return cue;
  const [, what, damage, first, every] = m;
  const verb = damage ? `Frappe le tank (environ ${damage})` : {
    'Hits the group': 'Touche le groupe', 'Hits a random player': 'Touche un joueur au hasard',
    'Interrupt it': 'À interrompre', 'Dispel it': 'À dissiper',
  }[what];
  return `${verb} · première fois à ${first} s${every ? `, puis toutes les ${every} s` : ''}`;
}

function casts(list) {
  if (!list.length) return null;
  return h('ul', { class: 'casts' }, list.map((c) =>
    h('li', {},
      c.roles.map((r) => h('em', { class: `tag role-${r}` }, ROLE_TAGS[r] || r)),
      h('strong', {}, ` ${label(c)} `),
      h('span', {}, describeCue(c.cue)))));
}

export async function dungeonView(id) {
  const [index, data] = await Promise.all([load('index'), load('dungeons')]);
  const dungeon = data.instances.find((d) => d.id === Number(id));
  if (!dungeon) return [h('p', { class: 'warn' }, 'Donjon inconnu.'), h('a', { href: '#/dungeons' }, 'Tous les donjons')];
  if (!openTo(dungeon, state.side)) {
    return [
      h('p', {}, h('a', { href: '#/dungeons' }, '← Tous les donjons')),
      h('h1', {}, label(dungeon)),
      h('p', { class: 'warn' }, `Ce donjon est dans une capitale ${campName(dungeon.side)} : il est masqué pour ton camp.`),
      h('p', { class: 'muted' }, 'Change de faction en haut de la page pour le consulter.'),
    ];
  }

  // Le niveau choisi sur la fiche survit à un changement de faction.
  const levelKey = `${dungeon.id}:${state.level}`;
  let level = chosenLevels.get(levelKey) ??
    Math.min(Math.max(state.level, dungeon.min), Math.min(dungeon.max, MAX_LEVEL));
  const root = h('div', {});
  let ticket = 0;

  async function draw() {
    const mine = ++ticket;
    const me = await loadMe(level, 'dungeon');
    if (mine !== ticket) return;
    hideTooltip();
    const visible = (list) => list.filter((l) => (allLoot || l.core !== undefined || l.quest) && (!topOnly || isTop(me, l.id)));
    const sorted = (list) => [...list].sort((a, b) =>
      (me.ranks.get(a.id)?.rank ?? 999) - (me.ranks.get(b.id)?.rank ?? 999));
    const levelOutput = h('output', {}, String(level));
    const quests = visible(dungeon.quests).filter((q) => openTo(q, state.side));

    // replaceChildren afficherait « null » ou « false » : on retire d'abord les blocs absents.
    root.replaceChildren(...[
      h('div', { class: 'controls' },
        meControls(index, me, draw),
        h('label', { class: 'level' }, h('span', {}, 'Niveau ', levelOutput),
          h('input', {
            type: 'range', min: FIRST_TALENT_LEVEL, max: MAX_LEVEL, value: level, 'aria-label': 'Niveau',
            oninput: (e) => (levelOutput.textContent = e.target.value),
            onchange: (e) => {
              level = Number(e.target.value);
              chosenLevels.set(levelKey, level);
              draw();
            },
          })),
        check('Seulement mon top 5', topOnly, (on) => {
          topOnly = on;
          draw();
        }),
        check('Tout le butin, aléatoire compris', allLoot, (on) => {
          allLoot = on;
          draw();
        })),
      h('p', { class: 'muted' },
        `#n : rang de l'objet pour ton personnage au niveau ${level}, parmi toutes les provenances hors raid ` +
        `(doré : top ${TOP}). « — » : sans intérêt pour la spécialisation. Pourcentage : chance de tomber mesurée ` +
        'sur Forever, sauf mention « taux Classic ». « Vu en jeu » concerne l\'objet, pas le taux.'),
      h('div', { class: 'slots wide' }, dungeon.bosses.map((boss, n) => {
        const loot = visible(boss.loot);
        return h('section', { class: 'slot' },
          h('h3', {}, dungeon.orderKnown === false ? label(boss) : `${n + 1}. ${label(boss)}`,
            boss.optional && h('em', { class: 'tag', title: 'Rare ou boss à invoquer : absent de certaines parties' },
              'Facultatif')),
          casts(boss.casts),
          loot.length
            ? h('ul', { class: 'loot' }, sorted(loot).map((l) => lootRow(data.items, me, l)))
            : h('p', { class: 'muted' }, topOnly ? 'Rien de ton top 5.' : 'Aucun butin principal recensé.'));
      })),
      quests.length > 0 && h('section', {},
        h('h2', {}, 'Récompenses des quêtes de donjon'),
        h('ul', { class: 'loot columns' }, sorted(quests).map((q) =>
          lootRow(data.items, me, q, `${q.quest}${q.level ? ` · dès le niveau ${q.level}` : ''}`)))),
    ].filter(Boolean));
  }

  await draw();
  return [
    h('p', {}, h('a', { href: '#/dungeons' }, '← Tous les donjons')),
    h('h1', {}, label(dungeon), dungeon.forever && h('em', { class: 'tag new' }, 'Nouveau')),
    h('p', { class: 'muted' },
      `Niveaux ${levelRange(dungeon)} · ${dungeon.bosses.length} boss`,
      dungeon.zone && ` · ${dungeon.zoneFr || dungeon.zone}`,
      ' · Les mécaniques viennent des journaux de combat de joueurs et ne couvrent pas tous les boss. Les titres ' +
      'de quêtes restent en anglais.'),
    dungeon.manual && h('p', { class: 'warn' },
      'ForeverDB ne publie pas encore ce donjon : le butin de chaque boss a été relevé à la main sur des sites de ' +
      'guides (manual/dungeons.json), sans chance de tomber.' +
      (dungeon.orderKnown === false ? ' L\'ordre des boss n\'est pas confirmé.' : '')),
    root,
  ];
}
