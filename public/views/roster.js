// « Mes persos » : la liste sur l'accueil, l'ajout d'un personnage et l'arrivée par un lien.
import { armory } from '../armory.js';
import { adopt, unlinked } from '../lib/armory.js';
import { parseExport, PROFESSION_FR } from '../lib/character.js';
import { MAX_SKILL } from '../lib/guild-rules.js';
import { cleanChar, decodeChar, MAIN_PROFESSIONS, mergeChars, RACES, shareHash, withImport } from '../lib/roster.js';
import { dungeonsAt, routeFor, stepAt } from '../lib/route.js';
import { MAX_LEVEL } from '../lib/talents.js';
import { setState, state } from '../state.js';
import { CLASS_INFO, h, label, load, ROLES, select } from '../ui.js';
import { importHelp } from './import-help.js';
import { landscape } from './landscape.js';

// Partie du paysage montrée sur une vignette : le panneau et le personnage.
const VIGNETTE = [476, 60, 500, 240];

export const specOf = (char, index) =>
  index.classes.find((c) => c.slug === char.cls).specs.find((s) => s.name === char.spec);

/** Le nom du personnage, ou à défaut ce qu'il est : « Druide tank », « Chaman Amélioration ». */
export function charTitle(char, index) {
  const spec = specOf(char, index);
  return char.name || `${CLASS_INFO[char.cls][0]} ${spec.role === 'Tank' ? 'tank' : label(spec)}`;
}

export const charLine = (char, index) => [
  RACES[char.race]?.[0], char.name && CLASS_INFO[char.cls][0], label(specOf(char, index)),
].filter(Boolean).join(' · ');

/** Ses métiers et leur compétence. all : avec la cuisine, le secourisme et la pêche. */
export const professionLine = (char, all = false) => char.professions
  .filter((p) => all || MAIN_PROFESSIONS.includes(p.profession))
  .map((p) => `${PROFESSION_FR[p.profession]}${p.skill ? ` ${p.skill}` : ''}`).join(', ');

/** Le personnage devant la zone où il doit aller. */
export function vignette(char) {
  const { scene } = stepAt(routeFor(char), char.level);
  const { el, skyTop, skyBottom } = landscape(scene, char.level, { cls: char.cls, view: VIGNETTE });
  return h('div', { class: 'char-scene', style: `--sky-top:${skyTop};--sky-bottom:${skyBottom}` }, el);
}

function charCard(char, index) {
  const route = routeFor(char);
  const { now, next } = dungeonsAt(route, char.level);
  const name = (d) => label(index.dungeons.find((x) => x.id === d.id));
  // Les donjons conseillés du moment ; à défaut, un facultatif.
  const advised = now.filter((d) => !d.optional);
  const run = (advised.length ? advised : now).slice(0, 2);
  return h('a', {
    class: 'char-card', href: `#/perso/${char.id}`, style: `--class:${CLASS_INFO[char.cls][1]}`,
  },
  vignette(char),
  h('div', {},
    h('strong', {}, charTitle(char, index)),
    h('small', {}, `Niveau ${char.level} · ${charLine(char, index)}`),
    char.professions.length > 0 && h('small', {}, professionLine(char)),
    h('span', {}, stepAt(route, char.level).zone),
    h('small', {}, run.length ? `À lancer : ${run.map(name).join(', ')}`
      : next ? `Prochain donjon : ${name(next)}, au niveau ${next.from}` : 'Prêt pour les raids')));
}

/** Copie un texte, ou le montre sélectionné quand le navigateur refuse l'accès au presse-papiers. */
async function copy(text, out) {
  try {
    await navigator.clipboard.writeText(text);
    out.replaceChildren('Lien copié. Ouvre-le dans le navigateur où tu veux retrouver tes persos.');
  } catch {
    const box = h('input', { type: 'text', readonly: true, value: text, 'aria-label': 'Lien de tes persos' });
    out.replaceChildren('Copie ce lien : ', box);
    box.select();
  }
}

/** Les persos suivis sur l'armurerie et pas encore dans la liste : un clic les relie, et leur équipement arrive. */
function armoryOffer(index) {
  const found = unlinked(state.chars, armory.chars);
  if (!found.length) return null;
  const names = found.map((a) => `${a.name} (${CLASS_INFO[a.cls][0]} niveau ${a.level})`).join(', ');
  return h('div', { class: 'notice' }, h('span', {}, `Sur l'armurerie : ${names}.`),
    h('button', {
      class: 'build primary',
      onclick: () => {
        setState({ chars: adopt(state.chars, found, index.classes) });
        dispatchEvent(new HashChangeEvent('hashchange'));
      },
    }, `Récupérer ${found.length > 1 ? 'leur' : 'son'} équipement`));
}

/** La section « Mes persos » de l'accueil. */
export function rosterSection(index) {
  const out = h('span', { role: 'status' });
  const add = h('a', { class: 'char-card char-add', href: '#/perso/nouveau' },
    h('strong', {}, '+ Ajouter un perso'),
    h('small', {}, state.chars.length
      ? 'Sa fiche, sa route et ses talents en une minute.'
      : 'Sa classe, son niveau et ses métiers suffisent : tu as sa route, son équipement à viser, ses métiers et ses ' +
        'talents.'));
  return h('section', {},
    armoryOffer(index),
    h('div', { class: 'char-grid' }, state.chars.map((c) => charCard(c, index)), add),
    state.chars.length > 0 && h('p', { class: 'muted' }, 'Tes persos restent dans ce navigateur. ',
      h('button', {
        class: 'build', onclick: () => copy(location.href.split('#')[0] + shareHash(state.chars), out),
      }, 'Copier le lien de mes persos'), ' ', out));
}

/** Les champs d'un personnage. onsave(personnage) reçoit la fiche validée. La classe ne se change qu'à la création. */
export function charForm({ index, char, submit, onsave, oncancel, isNew = false }) {
  const draft = { ...char };
  const main = char.professions.filter((p) => MAIN_PROFESSIONS.includes(p.profession)).map((p) => ({ ...p }));
  const others = char.professions.filter((p) => !MAIN_PROFESSIONS.includes(p.profession));
  const jobs = [main[0] || { profession: '' }, main[1] || { profession: '' }];

  const number = (text, value, max, onchange, attrs = {}) => h('label', {}, text, h('input', {
    type: 'number', min: 1, max, value: value ?? '', inputmode: 'numeric', oninput: (e) => onchange(e.target.value),
    ...attrs,
  }));
  const root = h('form', {
    class: 'char-form',
    onsubmit: (e) => {
      e.preventDefault();
      const professions = [...jobs.filter((j) => j.profession), ...others];
      onsave(cleanChar({ ...draft, professions }, index.classes));
    },
  });

  function draw() {
    const cls = index.classes.find((c) => c.slug === draft.cls);
    root.replaceChildren(...[
      h('div', { class: 'controls' },
        isNew && select('Classe', draft.cls, index.classes.map((c) => [c.slug, CLASS_INFO[c.slug][0]]), (value) => {
          draft.cls = value;
          draft.spec = index.classes.find((c) => c.slug === value).specs[0].name;
          draw();
        }),
        select('Spécialisation', draft.spec, cls.specs.map((s) => [s.name, `${label(s)} (${ROLES[s.role] || s.role})`]),
          (value) => (draft.spec = value)),
        select('Race', draft.race, Object.entries(RACES).map(([key, [name]]) => [key, name]), (value) => {
          draft.race = value;
          draw();
        }),
        RACES[draft.race]?.[1] === null
          && select('Camp', draft.side, [['a', 'Alliance'], ['h', 'Horde']], (value) => (draft.side = value)),
        number('Niveau', draft.level, MAX_LEVEL, (value) => (draft.level = value), { required: true }),
        h('label', {}, 'Nom (facultatif)', h('input', {
          type: 'text', maxlength: 32, value: draft.name, autocomplete: 'off',
          oninput: (e) => (draft.name = e.target.value.trim()),
        }))),
      h('div', { class: 'controls' }, jobs.flatMap((job, i) => [
        select(`Métier ${i + 1}`, job.profession,
          [['', 'Aucun'], ...MAIN_PROFESSIONS.map((p) => [p, PROFESSION_FR[p]])], (value) => (job.profession = value)),
        number('Compétence', job.skill, MAX_SKILL, (value) => (job.skill = value), { placeholder: '1 à 300' }),
      ])),
      h('p', {},
        h('button', { class: 'build primary', type: 'submit' }, submit), ' ',
        oncancel && h('button', { class: 'build', type: 'button', onclick: oncancel }, 'Annuler')),
    ].filter(Boolean));
  }
  draw();
  return root;
}

/** Zone où coller le texte de /fgg. onread(export lu) peut lever une erreur, montrée sous la zone. */
export function importBox(onread) {
  const out = h('p', { class: 'warn', role: 'status' });
  const box = h('textarea', { rows: 3, 'aria-label': 'Texte copié en jeu', placeholder: 'Colle ici le texte de /fgg' });
  return h('div', {},
    ...importHelp(),
    box,
    h('p', {}, h('button', {
      class: 'build primary',
      onclick: () => {
        try {
          out.textContent = '';
          onread(parseExport(box.value));
        } catch (e) {
          out.textContent = e.message;
        }
      },
    }, 'Importer')),
    out);
}

const saved = (char) => {
  setState({ chars: [...state.chars, char] });
  location.hash = `#/perso/${char.id}`;
};

export async function newCharView() {
  const index = await load('index');
  const start = cleanChar({ cls: 'warrior', race: 'orc', level: 1 }, index.classes);
  const form = h('div', {});
  const show = (char, note) => form.replaceChildren(
    note ? h('p', {}, note) : '',
    charForm({ index, char, isNew: true, submit: 'Ajouter ce perso', onsave: saved }));
  show(start);
  return [
    h('p', {}, h('a', { href: '#/' }, '← Mes persos')),
    h('h1', {}, 'Ajouter un perso'),
    h('p', { class: 'muted' }, 'Remplis sa fiche, ou lis-la depuis le jeu : tu auras en plus son équipement. Tout ' +
      'reste dans ton navigateur.'),
    h('details', { class: 'panel' },
      h('summary', {}, 'Lire la fiche depuis le jeu'),
      h('div', { class: 'panel-body' }, importBox((got) => {
        if (!got.cls) throw new Error('La classe manque dans ce texte : prends celui de /fgg ou des quatre lignes.');
        const char = withImport(cleanChar({ cls: got.cls, race: 'orc' }, index.classes), got, Date.now());
        show(cleanChar(char, index.classes), 'Fiche lue. Choisis la spécialisation, puis ajoute le perso.');
        form.scrollIntoView({ block: 'center' });
      }))),
    form,
  ];
}

/** Arrivée par « Copier le lien de mes persos » : rien n'est ajouté avant le clic. */
export async function importCharsView(query) {
  const index = await load('index');
  const chars = query.getAll('p').slice(0, 50).map((text) => decodeChar(text, index.classes)).filter(Boolean);
  if (!chars.length) {
    return [h('h1', {}, 'Mes persos'), h('p', { class: 'warn' }, 'Ce lien ne contient aucun personnage lisible.'),
      h('p', {}, h('a', { href: '#/' }, 'Retour à l\'accueil'))];
  }
  const merged = mergeChars(state.chars, chars);
  const added = merged.length - state.chars.length;
  const updated = chars.length - added;
  return [
    h('h1', {}, chars.length > 1 ? `Ajouter ${chars.length} persos` : 'Ajouter un perso'),
    h('p', { class: 'muted' }, 'Ce lien contient les persos ci-dessous. Ils seront gardés dans ce navigateur, sans rien ' +
      'envoyer.',
    updated === 1 && ' Un est déjà dans ta liste : il sera mis à jour.',
    updated > 1 && ` ${updated} sont déjà dans ta liste : ils seront mis à jour.`),
    h('p', {}, h('button', {
      class: 'build primary',
      onclick: () => {
        setState({ chars: merged });
        location.hash = '#/';
      },
    }, updated === chars.length ? 'Mettre à jour mes persos' : `Ajouter ${chars.length > 1 ? 'ces persos' : 'ce perso'}`)),
    h('div', { class: 'char-grid' }, chars.map((c) => {
      const card = charCard(c, index);
      card.removeAttribute('href');
      return card;
    })),
  ];
}
