// Métiers de fabrication d'un personnage : paliers, montée de la compétence, et ce qu'il peut fabriquer d'utile, pour
// lui et pour les autres persos du même camp.
import { addWornItems, assign, PROFESSION_FR } from '../lib/character.js';
import {
  craftPicks, LEATHER_SPECS, LEATHER_STEPS, LEATHER_TRAINERS, materialsFor, rankAt, RANKS, skillCap, stepsLeft,
} from '../lib/crafting.js';
import { aimedSources, reachableFor, scoreItem, weightsProfile } from '../lib/gear.js';
import { CRAFTS, MAX_SKILL } from '../lib/guild-rules.js';
import { hasProfession } from '../lib/route.js';
import { MAX_LEVEL } from '../lib/talents.js';
import { state } from '../state.js';
import { CLASS_INFO, h, itemLink, label, load } from '../ui.js';
import { charTitle, specOf } from './roster.js';

/** L'alchimie fabrique, mais pas d'équipement : seuls ses paliers sont montrés. */
const isCraft = (profession) => Boolean(CRAFTS[profession]) || profession === 'Alchemy';
export const craftsOf = (char) => char.professions.filter((p) => isCraft(p.profession));

// Un objet au-delà de ce rang n'aide pas vraiment un autre personnage.
const WORTH = 3;
const PREVIEW_LEVELS = 5;

/** Score de ce que le personnage porte, par emplacement (le plus faible des deux pour les anneaux et les bijoux). */
async function wornScores(char, data) {
  if (!char.ids.length) return {};
  addWornItems(data, await load('worn-items').catch(() => null), char.ids);
  const spec = data.specs.find((s) => s.name === char.spec);
  const w = spec.weights[weightsProfile(char.level)];
  return Object.fromEntries(Object.entries(assign(data, char.ids).slots).map(([key, ids]) =>
    [key, Math.min(...ids.map((id) => scoreItem(data.items[id], w, data.token)))]));
}

/** Les pièces de ce métier qui servent à ce personnage, mieux que ce qu'il porte. */
async function picksFor(char, index, profession, skill, level = char.level) {
  const data = await load(char.cls);
  const worn = await wornScores(char, data);
  const picks = craftPicks(data, {
    profession, skill, spec: char.spec, level, side: char.side, sources: aimedSources(state.sources).add('c'),
    reachable: reachableFor(index, level),
  });
  return { data, picks: picks.filter((p) => p.score > (worn[p.key] ?? 0)) };
}

const materials = (mats, reagents) =>
  (mats || []).map(([id, n]) => `${n} ${label(reagents[id] || { name: `objet ${id}` })}`).join(', ');

const pickRow = (p, data) => h('li', {},
  h('b', { class: `rank-tag${p.rank === 1 ? ' best' : ''}` }, p.rank === 1 ? 'Le mieux' : `${p.rank}e choix`),
  h('div', { class: 'item-main' },
    itemLink(p.item, { colored: true }),
    h('small', {}, `${p.slot} · compétence ${p.source.skill} · niveau ${p.usableAt}`),
    h('small', {}, materials(p.source.mats, data.reagents))));

function rankSection(char, job, save) {
  const { profession, skill } = job;
  const cap = skillCap(char.level);
  const now = skill && rankAt(skill);
  const next = RANKS.find((r) => r.max > (now ? now.max : 0) && r.skill > 0);
  const trainers = profession === 'Leatherworking' ? LEATHER_TRAINERS[char.side] : {};
  const wait = next && [
    skill && skill < next.skill && `encore ${next.skill - skill} points`,
    char.level < next.level && `encore ${next.level - char.level} niveau${next.level - char.level > 1 ? 'x' : ''}`,
  ].filter(Boolean).join(' et ');
  return h('div', { class: 'craft-head' },
    h('label', { class: 'craft-skill' }, 'Ta compétence',
      h('input', {
        type: 'number', min: 1, max: MAX_SKILL, value: skill ?? '', placeholder: '?', inputmode: 'numeric',
        onchange: (e) => {
          const typed = Math.round(Number(e.target.value));
          const next = e.target.value === '' ? null : Math.min(MAX_SKILL, Math.max(1, typed || 1));
          save({ professions: char.professions.map((p) => (p === job ? { ...p, skill: next } : p)) });
        },
      })),
    h('dl', { class: 'facts' },
      h('dt', {}, skill ? `${now.name}, jusqu'à ${now.max}` : 'Indique ta compétence'),
      h('dd', {}, skill
        ? `À ton niveau, tu peux monter jusqu'à ${cap}.`
        : `Tu sauras quoi fabriquer pour la monter. À ton niveau, le plafond est ${cap}.`),
      skill && next && now.max < MAX_SKILL && [
        h('dt', {}, `Palier suivant : ${next.name}`),
        h('dd', {}, `À ${next.skill} de compétence et au niveau ${next.level}`,
          trainers[next.name] && `, chez ${trainers[next.name]}`, '. ',
          wait ? `Il te faut ${wait}.` : 'Tu peux y aller maintenant.')]));
}

/** Une étape du parcours : ce qu'on fabrique, combien, et avec quoi. */
const stepRow = (s, crafts) => h('li', {},
  h('b', {}, `${s.from} à ${s.to}`),
  h('div', { class: 'item-main' },
    h('span', {}, `${s.left ?? s.count} × `, s.item && crafts.has(s.item)
      ? itemLink(crafts.get(s.item)) : h('strong', {}, s.makes),
    s.keep && h('em', { class: 'tag' }, 'À garder'), s.pattern && h('em', { class: 'tag use' }, 'Patron à trouver')),
    h('small', {}, `Pour un : ${s.mats.map(([name, n]) => `${n} ${name.toLowerCase()}`).join(', ')}`)));

function leatherPath(char, skill, crafts) {
  const cap = skillCap(char.level);
  const from = skill ?? 1;
  const list = (steps) => h('ol', { class: 'craft-steps' }, steps.map((s) => stepRow(s, crafts)));
  const left = stepsLeft(LEATHER_STEPS, from, cap);
  const done = LEATHER_STEPS.filter((s) => s.to <= from);
  const later = stepsLeft(LEATHER_STEPS, Math.max(from, cap), MAX_SKILL);
  const nextRank = RANKS.find((r) => r.max > cap);
  return h('section', {},
    h('h2', {}, left.length ? `De ${from} à ${cap}` : `Compétence au plafond de ton niveau (${cap})`),
    left.length > 0 && [
      h('details', { class: 'panel', open: skill !== null },
        h('summary', {}, 'Tout ce qu\'il faut réunir'),
        h('div', { class: 'panel-body' },
          h('ul', { class: 'mats' }, materialsFor(left).map(([name, n]) =>
            h('li', {}, h('b', {}, `${n.toLocaleString('fr-FR')} ×`), ` ${name}`))),
          hasProfession(char, 'Skinning') && h('p', { class: 'muted' }, 'Tu dépeces : le cuir ne te coûte que du ' +
            'temps. Il reste le fil, la soie et les teintures, chez le fournisseur du métier.'))),
      list(left),
    ],
    later.length > 0 && h('details', { class: 'panel' },
      h('summary', {}, nextRank ? `La suite, à partir du niveau ${nextRank.level}` : 'La suite'),
      h('div', { class: 'panel-body' }, list(later))),
    done.length > 0 && h('details', { class: 'panel' }, h('summary', {}, 'Étapes derrière toi'),
      h('div', { class: 'panel-body' }, list(done))),
    h('p', { class: 'muted' }, 'Parcours d\'un guide de joueurs, dont les matériaux sont vérifiés sur les recettes du ' +
      'client. Les nombres sont des moyennes : une recette passée au jaune ne monte pas à chaque fois.'));
}

const leatherNotes = (char, skill) => h('section', {},
  h('h2', {}, 'À savoir'),
  h('ul', {},
    h('li', {}, h('strong', {}, 'Chevalet de tannage (Tanning Rack). '), 'Compétence 125. Posé près d\'un feu de ' +
      'camp, il donne la même XP reposée qu\'une tente et ouvre des recettes. Le plan tombe sur Tranchegriffe le ' +
      'Boucher, au Donjon d\'Ombrecroc, environ une fois sur 13.'),
    char.side === 'h' && h('li', {}, h('strong', {}, 'Sac à composants en cuir. '), 'Le patron vient de la quête ' +
      'Beasts of Thunder Ridge, côté Horde.')),
  h('details', { class: 'panel', open: (skill ?? 0) >= 200 },
    h('summary', {}, 'À 225 et au niveau 40 : la spécialisation'),
    h('div', { class: 'panel-body' },
      h('p', {}, 'Une seule au choix, et chaque quête ferme les deux autres.'),
      h('dl', { class: 'facts' }, LEATHER_SPECS.map((s) => [
        h('dt', {}, s.name), h('dd', {}, s.text, char.side === 'h' && h('small', {}, ` Chez ${s.h}.`))])))));

/** Les pièces utiles : `mine` pour lui, `others` pour les autres persos de son camp. */
async function piecesSection(char, job, index) {
  const { profession } = job;
  if (!CRAFTS[profession]) return {};
  const cap = skillCap(char.level);
  const skill = job.skill ?? cap;
  const mine = await picksFor(char, index, profession, skill);
  const later = Math.min(MAX_LEVEL, char.level + PREVIEW_LEVELS);
  const soon = await picksFor(char, index, profession, Math.max(skill, Math.min(skillCap(later), skill + 50)), later);
  const coming = soon.picks
    .filter((p) => p.rank <= WORTH && (p.usableAt > char.level || p.source.skill > skill)).slice(0, 5);
  const others = await Promise.all(state.chars
    .filter((c) => c.id !== char.id && c.side === char.side)
    .map(async (c) => ({ char: c, ...await picksFor(c, index, profession, skill) })));
  const useful = others.map((o) => ({ ...o, picks: o.picks.filter((p) => p.rank <= WORTH).slice(0, 5) }))
    .filter((o) => o.picks.length);
  const mineSections = [
    h('section', {},
      h('h2', {}, 'À fabriquer pour toi'),
      h('p', { class: 'muted' },
        `Une pièce par emplacement, au niveau ${char.level} et avec ${skill} de compétence`,
        !job.skill && ' (le plafond de ton niveau, faute de connaître la tienne)',
        '. « Le mieux » : aucun objet qu\'on peut aller chercher à ce niveau ne la dépasse, donjons compris.',
        char.ids.length > 0 && ' Seules celles qui dépassent ce que tu portes sont là.'),
      mine.picks.length
        ? h('div', { class: 'slot' }, h('ul', { class: 'upgrades' },
          mine.picks.slice(0, 8).map((p) => pickRow(p, mine.data))))
        : h('p', {}, 'Rien d\'utile pour ta spécialisation à ce niveau.')),
    coming.length > 0 && h('section', {},
      h('h2', {}, `À préparer d'ici le niveau ${later}`),
      h('div', { class: 'slot' }, h('ul', { class: 'upgrades' }, coming.map((p) => pickRow(p, soon.data))))),
  ];
  return {
    mine: mineSections,
    others: useful.length > 0 && h('section', {},
      h('h2', {}, 'Pour tes autres persos'),
      h('p', { class: 'muted' }, 'Même camp, à leur niveau : ce que tu peux leur envoyer par courrier et qui entre ' +
        'dans les trois meilleurs choix de l\'emplacement.'),
      h('div', { class: 'slots' }, useful.map((o) => h('section', { class: 'slot' },
        h('h3', {}, h('a', { href: `#/perso/${o.char.id}`, style: `color:${CLASS_INFO[o.char.cls][1]}` },
          charTitle(o.char, index)), ` · niveau ${o.char.level} · ${label(specOf(o.char, index))}`),
        h('ul', { class: 'upgrades' }, o.picks.map((p) => pickRow(p, o.data))))))),
  };
}

/** L'onglet « Métiers ». */
export async function craftTab({ char, index, save }) {
  const crafts = new Map((await load('crafts')).map((c) => [c.id, c]));
  const jobs = await Promise.all(craftsOf(char).map(async (job) => {
    const leather = job.profession === 'Leatherworking';
    const pieces = await piecesSection(char, job, index);
    return h('section', { class: 'craft' },
      h('h1', {}, PROFESSION_FR[job.profession]),
      rankSection(char, job, save),
      leather
        ? h('div', { class: 'craft-columns' }, leatherPath(char, job.skill, crafts), h('div', {}, pieces.mine))
        : pieces.mine,
      pieces.others,
      leather && leatherNotes(char, job.skill),
      !leather && h('p', { class: 'muted' }, 'Le parcours détaillé, étape par étape, n\'est écrit que pour le ' +
        'travail du cuir.'));
  }));
  return jobs;
}
