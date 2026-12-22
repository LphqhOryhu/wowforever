// Armurerie : recherche d'un personnage, personnages épinglés et prochaines améliorations de chacun.
// Les persos du joueur sont ailleurs : views/roster.js (accueil) et views/perso.js (fiche).
import { addMember, codeHeaders, guild, loadGuild } from '../guild.js';
import { setState, state } from '../state.js';
import { CLASS_INFO, h, label, load, ROLES, select } from '../ui.js';
import { addWornItems, ARMORY_SLOTS } from '../lib/character.js';
import { memberId, toCharacter } from '../lib/guild-rules.js';
import { cleanChar, mergeChars, raceKey } from '../lib/roster.js';
import { planView } from './mine.js';

// Page affichée pour un personnage : son équipement noté, ou les améliorations possibles.
let persoPage = 'gear';

const MODES = [['normal', 'Normal'], ['pvp', 'JcJ'], ['rp', 'RP'], ['pvp_rp', 'RP-JcJ']];
const REGIONS = [['us', 'Amériques'], ['eu', 'Europe']];
const STATS = [
  ['health', 'Vie'], ['strength', 'Force'], ['agility', 'Agilité'], ['stamina', 'Endurance'],
  ['intellect', 'Intelligence'], ['spirit', 'Esprit'], ['attackPower', 'Puissance d\'attaque'],
  ['spellPower', 'Puissance des sorts'], ['healing', 'Soins'], ['meleeCrit', 'Critique mêlée', '%'],
  ['rangedCrit', 'Critique distance', '%'], ['spellCrit', 'Critique sorts', '%'], ['armor', 'Armure'],
  ['defense', 'Défense'], ['dodge', 'Esquive', '%'], ['parry', 'Parade', '%'], ['block', 'Blocage', '%'],
];

const idOf = memberId;
const recent = new Map();
// Niveau visé par personnage, le temps de la visite : son niveau actuel par défaut.
const targets = new Map();
let message = '';
let search = { region: 'us', mode: 'normal', name: '' };

async function lookup({ region, mode, name }) {
  const res = await fetch(`/lookup/character?${new URLSearchParams({ region, mode, name })}`, { headers: codeHeaders() });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Recherche impossible.');
  return body;
}

/** Rend un personnage consultable par son adresse (utilisé par la page Guilde). */
export const showCharacter = (c) => recent.set(idOf(c), c);
export const characterLink = (c) => `#/persos/${encodeURIComponent(idOf(c))}`;

const pinned = (id) => state.pins.find((c) => idOf(c) === id);
const savePins = (pins) => setState({ pins });
const link = (c) => `#/persos/${encodeURIComponent(idOf(c))}`;
const when = (ms) => new Date(ms).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
const summary = (c) => `${c.race} ${CLASS_INFO[c.cls]?.[0] ?? c.cls}, niveau ${c.level} · ${c.side === 'h' ? 'Horde' : 'Alliance'}` +
  `${c.guild ? ` · <${c.guild}>` : ''}${c.source === 'game' ? ' · importé en jeu' : ` · GearScore ${c.gearscore}`}`;

function card(c, actions) {
  return h('article', { style: `--class:${CLASS_INFO[c.cls]?.[1] ?? '#fff'}` },
    h('h3', {}, h('a', { href: link(c) }, c.name)),
    h('p', { class: 'muted' }, summary(c)),
    h('p', { class: 'muted' }, `${c.region.toUpperCase()} · ${MODES.find(([k]) => k === c.mode)?.[1] ?? c.mode} · données du ${when(c.fetchedAt)}`),
    h('p', {}, actions));
}

function listView() {
  const out = h('div', {});
  const form = h('form', {
    class: 'controls',
    onsubmit: async (e) => {
      e.preventDefault();
      out.replaceChildren(h('p', { class: 'muted' }, 'Recherche en cours…'));
      try {
        // La région choisie d'abord, puis l'autre : on ne sait pas toujours où le personnage a été créé.
        const regions = [search.region, ...REGIONS.map(([k]) => k).filter((k) => k !== search.region)];
        let page;
        let error;
        for (const region of regions) {
          try {
            page = await lookup({ ...search, region });
            break;
          } catch (err) {
            error ||= err;
          }
        }
        if (!page) throw new Error(`${error.message} Cherché en Amériques et en Europe.`);
        const c = toCharacter(page);
        recent.set(idOf(c), c);
        out.replaceChildren(h('div', { class: 'class-grid' }, card(c, [
          h('a', { class: 'chip', href: link(c) }, 'Voir ses améliorations'),
          h('button', {
            class: 'build',
            onclick: () => {
              savePins([...state.pins.filter((p) => idOf(p) !== idOf(c)), c]);
              location.hash = link(c);
            },
          }, 'Épingler'),
        ])));
      } catch (err) {
        out.replaceChildren(h('p', { class: 'warn' }, err.message));
      }
    },
  },
  select('Région', search.region, REGIONS, (v) => (search.region = v)),
  select('Mode', search.mode, MODES, (v) => (search.mode = v)),
  h('label', {}, h('span', {}, 'Nom du personnage'),
    h('input', {
      type: 'text', required: true, maxlength: 24, value: search.name, autocomplete: 'off',
      oninput: (e) => (search.name = e.target.value),
    })),
  h('button', { class: 'build', type: 'submit' }, 'Rechercher'));

  return [
    h('h1', {}, 'Armurerie'),
    h('p', { class: 'muted' },
      'La recherche lit la fiche publique du personnage sur armorywowforever.com : son nom est envoyé à ce site. ' +
      'Épingle un personnage pour le retrouver ici.'),
    form,
    out,
    h('h2', {}, 'Personnages épinglés'),
    state.pins.length
      ? h('div', { class: 'class-grid' }, state.pins.map((c) => card(c, [
        h('a', { class: 'chip', href: link(c) }, 'Voir ses améliorations'),
        h('button', {
          class: 'build',
          onclick: () => {
            savePins(state.pins.filter((p) => idOf(p) !== idOf(c)));
            dispatchEvent(new HashChangeEvent('hashchange'));
          },
        }, 'Retirer'),
      ])))
      : h('p', { class: 'muted' }, 'Aucun personnage épinglé.'),
  ];
}

async function detailView(id) {
  const root = h('div', {});
  let ticket = 0;

  async function draw() {
    const mine = ++ticket;
    const char = pinned(id) || recent.get(id);
    if (!char) {
      root.replaceChildren(h('p', { class: 'warn' }, 'Personnage inconnu : cherche-le d\'abord.'));
      return;
    }
    const [data, index, worn] = await Promise.all([load(char.cls), load('index'),
      load('worn-items').catch(() => null), loadGuild()]);
    if (mine !== ticket) return;
    addWornItems(data, worn, char.items.map((i) => i.id));
    const spec = data.specs.find((s) => s.name === char.spec) || data.specs[0];
    const isPinned = Boolean(pinned(id));
    const current = Math.max(10, char.level);
    const level = Math.max(current, targets.get(id) ?? current);
    const content = level < 60 ? 'dungeon' : state.content;
    const remember = (patch) => {
      Object.assign(char, patch);
      if (isPinned) savePins(state.pins.map((p) => (idOf(p) === id ? char : p)));
    };
    // La faction du personnage décide des provenances affichées.
    if (state.side !== char.side) {
      setState({ side: char.side });
      dispatchEvent(new Event('factionsync'));
    }

    const stats = STATS.filter(([key]) => char.stats[key] > 0)
      .map(([key, name, unit]) => `${name} ${Math.round(char.stats[key] * 10) / 10}${unit ? ' %' : ''}`);
    root.replaceChildren(...[
      h('p', { class: 'muted' }, summary(char), ` · données du ${when(char.fetchedAt)}`),
      h('div', { class: 'controls' },
        select('Spécialisation', spec.name, data.specs.map((s) => [s.name, `${label(s)} (${ROLES[s.role] || s.role})`]),
          (name) => {
            remember({ spec: name });
            draw();
          }),
        current < 60 && h('label', { class: 'level' },
          h('span', {}, 'Niveau visé ', h('output', {}, String(level))),
          h('input', {
            type: 'range', min: current, max: 60, value: level, 'aria-label': 'Niveau visé',
            oninput: (e) => (e.target.previousElementSibling.lastChild.textContent = e.target.value),
            onchange: (e) => {
              targets.set(id, Number(e.target.value));
              draw();
            },
          })),
        level >= 60 && h('div', { class: 'segmented', role: 'group', 'aria-label': 'Contenu' },
          [['dungeon', 'Donjons'], ['raid', 'Raid']].map(([value, text]) => h('button', {
            'aria-pressed': String(content === value),
            onclick: () => {
              setState({ content: value });
              draw();
            },
          }, text))),
        h('button', {
          class: 'build',
          onclick: async (e) => {
            e.target.disabled = true;
            try {
              const fresh = toCharacter(await lookup(char), char.spec);
              remember(fresh);
              recent.set(id, char);
              message = '';
            } catch (err) {
              message = err.message;
            }
            draw();
          },
        }, 'Actualiser'),
        h('button', {
          class: 'build',
          onclick: () => {
            savePins(isPinned ? state.pins.filter((p) => idOf(p) !== id) : [...state.pins, char]);
            draw();
          },
        }, isPinned ? 'Retirer des épinglés' : 'Épingler'),
        h('button', {
          class: 'build',
          onclick: () => {
            const mine = cleanChar({
              ...char, spec: spec.name, race: raceKey(char.race), at: char.fetchedAt, stats: null, professions: [],
              slots: char.items.filter((i) => ARMORY_SLOTS[i.slot]).map((i) => [i.id, ARMORY_SLOTS[i.slot]]),
            }, index.classes);
            const chars = mergeChars(state.chars, [mine]);
            setState({ chars });
            location.hash = `#/perso/${chars.find((c) => c.name === mine.name && c.cls === mine.cls).id}`;
          },
        }, 'Ajouter à mes persos')),
      message && h('p', { class: 'warn' }, message),
      guild.state && !guild.state.members.some((m) => m.id === id) && h('p', { class: 'muted' },
        'Ce personnage n\'est pas dans la guilde : ajoute-le pour demander aux artisans les objets fabricables. ',
        h('button', {
          class: 'build',
          onclick: async (e) => {
            e.target.disabled = true;
            try {
              await addMember(char);
              message = '';
            } catch (err) {
              message = err.message;
            }
            draw();
          },
        }, 'Ajouter à la guilde')),
      stats.length > 0 && h('p', {}, h('strong', {}, 'Statistiques en jeu : '), stats.join(' · ')),
      h('div', { class: 'tabs' }, [['gear', 'Mon équipement'], ['upgrades', 'Améliorations']].map(([value, text]) =>
        h('a', {
          href: '#', 'aria-current': persoPage === value ? 'page' : undefined,
          onclick: (e) => {
            e.preventDefault();
            persoPage = value;
            draw();
          },
        }, text))),
      ...planView({
        data, index, spec, level, content, redraw: draw, page: persoPage,
        // Une demande de craft se fait pour un personnage de la guilde.
        requester: guild.state?.members.some((m) => m.id === id) ? id : null,
        // Chemise et tabard ne comptent pas ; les autres objets sont rangés selon l'emplacement de l'armurerie.
        ids: char.items.filter((i) => ARMORY_SLOTS[i.slot]).map((i) => i.id),
        placed: new Map(char.items.filter((i) => ARMORY_SLOTS[i.slot])
          .map((i) => [i.id, { key: ARMORY_SLOTS[i.slot], name: i.name }])),
      }),
    ].filter(Boolean));
  }

  await draw();
  const [region, mode, name] = decodeURIComponent(id).split('~');
  return [
    h('p', {}, h('a', { href: '#/persos' }, '← Armurerie')),
    h('h1', {}, (pinned(id) || recent.get(id))?.name ?? name.replace(/-/g, ' ')),
    root,
    h('p', { class: 'muted' }, `Fiche ${region.toUpperCase()} · ${mode}.`),
  ];
}

export function persosView(sub) {
  return sub ? detailView(decodeURIComponent(sub)) : listView();
}
