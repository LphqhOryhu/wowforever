// Page Guilde : demandes de craft, roster (ajout par recherche) et métiers des artisans.
import { addMember, addMemberFromGame, call, guild, loadGuild, myMember, setGuild } from '../guild.js';
import { MACROS, parseExport } from '../lib/character.js';
import { CRAFTS, canCraft, MAX_SKILL, ticketsForMe } from '../lib/guild-rules.js';
import { CLASS_INFO, h, itemUrl, label, load, select } from '../ui.js';
import { characterLink, showCharacter } from './persos.js';
import { shopView } from './shop.js';

const TABS = [['demandes', 'Demandes'], ['boutique', 'Boutique'], ['artisans', 'Artisans'], ['roster', 'Roster'], ['metiers', 'Métiers']];
const MODES = [['normal', 'Normal'], ['pvp', 'JcJ'], ['rp', 'RP'], ['pvp_rp', 'RP-JcJ']];
const REGIONS = [['us', 'Amériques'], ['eu', 'Europe']];
const STATUS = { open: 'En attente', accepted: 'Acceptée', done: 'Terminée', cancelled: 'Annulée' };
const FILTERS = [['moi', 'Pour moi'], ['miennes', 'Mes demandes'], ['ouvertes', 'Toutes les ouvertes'], ['finies', 'Terminées']];

let filter = 'moi';
let filterCraft = '';
let search = { region: 'us', mode: 'normal', name: '' };
let gameText = '';
let confirming = '';
let notice = '';

const nameOf = (id) => guild.state.members.find((m) => m.id === id)?.name ?? 'personnage retiré';
const professions = (m) => (m.professions.length
  ? m.professions.map((p) => `${CRAFTS[p.profession]} ${p.skill}`).join(', ')
  : 'aucun métier');

function gate(render) {
  let code = guild.code;
  return [
    h('h1', {}, 'Guilde'),
    h('p', { class: 'lead' }, 'Entre le code de ta guilde pour voir le roster et les demandes de craft.'),
    guild.error && h('p', { class: 'warn' }, guild.error),
    h('form', {
      class: 'controls',
      onsubmit: async (e) => {
        e.preventDefault();
        setGuild({ code: code.trim() });
        await loadGuild(true);
        render();
      },
    }, h('label', {}, 'Code de la guilde',
      h('input', { type: 'text', required: true, value: guild.code, autocomplete: 'off', oninput: (e) => (code = e.target.value) })),
    h('button', { class: 'build', type: 'submit' }, 'Entrer')),
    h('p', { class: 'muted' }, 'Le code est affiché dans la fenêtre du serveur au lancement (npm start). Un officier le transmet aux membres.'),
  ];
}

// ------------------------------------------------------------------ demandes

function ticketCard(t, act) {
  const me = myMember();
  const live = ['open', 'accepted'].includes(t.status);
  const mine = me && t.crafter === me.id;
  const buttons = [];
  if (me && t.status === 'open' && (!t.target || t.target === me.id) && (!t.item.profession || canCraft(me, t.item))) {
    buttons.push(['accepted', 'Accepter']);
  }
  if (mine && t.status === 'accepted') buttons.push(['done', 'Terminé'], ['open', 'Rendre']);
  if (me && live && (t.requester === me.id || mine)) buttons.push(['cancelled', 'Annuler']);
  const who = t.crafter ? `fabriquée par ${nameOf(t.crafter)}`
    : t.target ? `adressée à ${nameOf(t.target)}` : 'ouverte à tous les artisans';
  return h('li', { class: `ticket-card ${t.status}` },
    h('div', { class: 'item-main' },
      h('a', { class: 'item', href: itemUrl(t.item.id), target: '_blank', rel: 'noopener' }, t.item.fr || t.item.name),
      h('small', {}, `${nameOf(t.requester)} demande · ${who}`,
        t.item.profession && ` · ${CRAFTS[t.item.profession]} ${t.item.skill}`),
      t.materials && h('small', {}, `Matériaux fournis : ${t.materials}`),
      t.tip && h('small', {}, `Pourboire : ${t.tip}`),
      t.note && h('small', {}, `« ${t.note} »`)),
    h('em', { class: `tag ${t.status === 'done' ? 'new' : ''}` }, STATUS[t.status]),
    buttons.map(([status, text]) => h('button', { class: 'build', onclick: () => act(t, status) }, text)));
}

function ticketsTab(render) {
  const me = myMember();
  const all = [...guild.state.tickets].sort((a, b) => b.updatedAt - a.updatedAt);
  const open = (t) => ['open', 'accepted'].includes(t.status);
  const lists = {
    moi: me ? ticketsForMe(all, me) : [],
    miennes: all.filter((t) => me && t.requester === me.id),
    ouvertes: all.filter(open),
    finies: all.filter((t) => !open(t)),
  };
  const act = async (t, status) => {
    try {
      await call('/guild/tickets/update', { id: t.id, actor: me.id, status });
      notice = '';
    } catch (e) {
      notice = e.message;
    }
    await loadGuild(true);
    render();
  };
  return [
    !me && h('p', { class: 'warn' }, 'Choisis « Je suis » en haut de la page pour accepter ou créer des demandes.'),
    h('div', { class: 'segmented', role: 'group', 'aria-label': 'Filtre' }, FILTERS.map(([key, text]) =>
      h('button', {
        'aria-pressed': String(filter === key),
        onclick: () => {
          filter = key;
          render();
        },
      }, `${text} (${lists[key].length})`))),
    notice && h('p', { class: 'warn' }, notice),
    lists[filter].length
      ? h('ul', { class: 'tickets' }, lists[filter].map((t) => ticketCard(t, act)))
      : h('p', { class: 'muted' }, filter === 'moi'
        ? 'Aucune demande à ta portée. Les demandes arrivent quand un membre demande un objet que ton métier permet de fabriquer.'
        : 'Aucune demande.'),
    h('p', { class: 'muted' }, 'Pour demander une pièce : ouvre « Mes persos » ou « Mon équipement » de ton personnage, ' +
      'puis « Demander à un artisan » sur une amélioration fabricable.'),
  ];
}

// ------------------------------------------------------------------ roster

function rosterTab(render) {
  const out = h('p', { class: 'muted' });
  const form = h('form', {
    class: 'controls',
    onsubmit: async (e) => {
      e.preventDefault();
      out.className = 'muted';
      out.textContent = 'Recherche en cours…';
      try {
        const member = await addMember(search);
        notice = `${member.name} ajouté à la guilde.`;
        search.name = '';
        render();
      } catch (err) {
        out.className = 'warn';
        out.textContent = err.message;
      }
    },
  },
  select('Région', search.region, REGIONS, (v) => (search.region = v)),
  select('Mode', search.mode, MODES, (v) => (search.mode = v)),
  h('label', {}, h('span', {}, 'Nom du personnage'),
    h('input', { type: 'text', required: true, maxlength: 24, value: search.name, autocomplete: 'off', oninput: (e) => (search.name = e.target.value) })),
  h('button', { class: 'build', type: 'submit' }, 'Chercher et ajouter'));

  // Ajout depuis l'import en jeu : l'armurerie bloque souvent les recherches automatiques.
  const gameOut = h('p', { class: 'muted' });
  const box = h('textarea', {
    rows: 3, 'aria-label': 'Texte de l\'import en jeu', placeholder: 'Colle ici le texte donné par les quatre lignes',
    oninput: (e) => (gameText = e.target.value),
  });
  box.value = gameText;
  const gameForm = h('div', {},
    h('ol', {},
      h('li', {}, 'En jeu, colle ces quatre lignes dans le chat, une à la fois, avec Entrée après chacune.',
        MACROS.map((line) => h('div', {}, h('code', {}, line), ' ',
          h('button', { class: 'build', onclick: () => navigator.clipboard?.writeText(line) }, 'Copier')))),
      h('li', {}, 'Copie le texte qui apparaît dans la zone de saisie (Ctrl+A, Ctrl+C) et colle-le ci-dessous.')),
    box,
    h('div', { class: 'controls' },
      select('Région', search.region, REGIONS, (v) => (search.region = v)),
      select('Mode', search.mode, MODES, (v) => (search.mode = v)),
      h('button', {
        class: 'build',
        onclick: async () => {
          const got = parseExport(gameText);
          gameOut.className = 'muted';
          gameOut.textContent = 'Ajout en cours…';
          try {
            const member = await addMemberFromGame(search.region, search.mode, got);
            notice = `${member.name} ajouté à la guilde depuis le jeu.`;
            gameText = '';
            render();
          } catch (err) {
            gameOut.className = 'warn';
            gameOut.textContent = err.message;
          }
        },
      }, 'Ajouter depuis le jeu')),
    gameOut);

  const members = [...guild.state.members].sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  return [
    h('h3', {}, 'Ajouter depuis le jeu'),
    h('p', { class: 'muted' }, 'Le plus sûr : nom, classe, niveau, équipement et métiers lus en jeu. Les métiers ' +
      'd\'artisanat sont repris dans la fiche de guilde. Pour actualiser un personnage, refais simplement l\'import.'),
    gameForm,
    h('details', {},
      h('summary', {}, 'Chercher sur l\'armurerie'),
      h('p', { class: 'muted' }, 'La recherche lit la fiche publique du personnage sur armorywowforever.com : son nom ' +
        'est envoyé à ce site. Ce site bloque souvent les recherches automatiques (protection anti-robot).'),
      form, out),
    notice && h('p', { class: 'new' }, notice),
    h('div', { class: 'class-grid' }, members.map((m) => h('article', { style: `--class:${CLASS_INFO[m.cls]?.[1] ?? '#fff'}` },
      h('h3', {}, h('a', { href: characterLink(m), onclick: () => showCharacter(m) }, m.name)),
      h('p', { class: 'muted' }, `${m.race} ${CLASS_INFO[m.cls]?.[0] ?? m.cls}, niveau ${m.level} · ${m.side === 'h' ? 'Horde' : 'Alliance'}` +
        (m.source === 'game' ? ' · importé en jeu' : ` · GearScore ${m.gearscore}`)),
      h('p', { class: 'muted' }, professions(m)),
      h('p', {},
        h('a', { class: 'chip', href: characterLink(m), onclick: () => showCharacter(m) }, 'Ses améliorations'),
        // Un personnage importé en jeu s'actualise en refaisant l'import ; les autres, par l'armurerie.
        m.source !== 'game' && [h('button', {
          class: 'build',
          onclick: async () => {
            try {
              await addMember(m);
              notice = `${m.name} actualisé.`;
            } catch (err) {
              notice = err.message;
            }
            render();
          },
        }, 'Actualiser'), ' '],
        h('button', {
          class: 'build',
          onclick: async () => {
            if (confirming !== m.id) {
              confirming = m.id;
              render();
              return;
            }
            confirming = '';
            await call('/guild/members/remove', { id: m.id });
            if (guild.me === m.id) setGuild({ me: '' });
            await loadGuild(true);
            render();
          },
        }, confirming === m.id ? 'Confirmer le retrait' : 'Retirer'))))),
    members.length === 0 && h('p', { class: 'muted' }, 'Le roster est vide : ajoute un premier personnage avec la recherche.'),
  ];
}

// ------------------------------------------------------------------ artisans

/** Les recettes d'un métier à la portée d'un membre : niveau suffisant, et pas réservées à l'autre camp. */
const reachable = (catalogue, member, profession, skill) =>
  catalogue.filter((c) => c.profession === profession && c.skill <= skill && (!c.side || c.side === member.side));

function recipeList(member, list) {
  const status = h('small', { class: 'muted' });
  const rows = list.map((c) => {
    const box = h('input', {
      type: 'checkbox', checked: (member.recipes || []).includes(c.id),
      onchange: async () => {
        const known = member.recipes || [];
        const next = box.checked ? [...known, c.id] : known.filter((id) => id !== c.id);
        try {
          await call('/guild/recipes', { id: member.id, recipes: next });
          member.recipes = next;
          status.textContent = '';
        } catch (e) {
          box.checked = !box.checked;
          status.className = 'warn';
          status.textContent = e.message;
        }
      },
    });
    return h('li', {}, h('label', {}, box, ' ', h('a', { class: 'item', href: itemUrl(c.id), target: '_blank', rel: 'noopener' },
      c.fr || c.name), h('small', { class: 'muted' }, ` · niveau ${c.skill}`)));
  });
  return [status, h('ul', { class: 'recipes' }, rows)];
}

function artisansTab(render, catalogue) {
  const members = [...guild.state.members];
  const skill = (m) => (filterCraft ? (m.professions.find((p) => p.profession === filterCraft)?.skill ?? 0)
    : Math.max(0, ...m.professions.map((p) => p.skill)));
  const shown = members.filter((m) => (filterCraft ? skill(m) > 0 : true))
    .sort((a, b) => skill(b) - skill(a) || a.name.localeCompare(b.name));
  return [
    select('Métier', filterCraft, [['', 'Tous les métiers'], ...Object.entries(CRAFTS)], (v) => {
      filterCraft = v;
      render();
    }),
    h('p', { class: 'muted' }, 'Le site connaît le niveau de métier de chacun, pas ses recettes : coche celles qu\'un artisan ' +
      'connaît (appris en jeu) pour qu\'il soit proposé en premier dans les demandes. Les recettes listées sont celles ' +
      'des objets d\'équipement de toutes les classes, à la portée de son niveau.'),
    shown.length ? h('div', { class: 'class-grid' }, shown.map((m) => h('article', { style: `--class:${CLASS_INFO[m.cls]?.[1] ?? '#fff'}` },
      h('h3', {}, h('a', { href: characterLink(m), onclick: () => showCharacter(m) }, m.name)),
      h('p', { class: 'muted' }, `${CLASS_INFO[m.cls]?.[0] ?? m.cls}, niveau ${m.level} · ${m.side === 'h' ? 'Horde' : 'Alliance'}`),
      m.professions.length === 0 && h('p', { class: 'muted' }, 'Aucun métier renseigné (onglet Métiers).'),
      m.professions.filter((p) => !filterCraft || p.profession === filterCraft)
        .sort((a, b) => b.skill - a.skill).map((p) => {
          const list = reachable(catalogue, m, p.profession, p.skill);
          const known = list.filter((c) => (m.recipes || []).includes(c.id)).length;
          const body = h('div', {});
          return h('details', {
            ontoggle: (e) => {
              if (e.target.open && !body.children.length) body.replaceChildren(...recipeList(m, list));
            },
          },
          h('summary', {}, `${CRAFTS[p.profession]} `, h('progress', { max: MAX_SKILL, value: p.skill }), ` ${p.skill}/${MAX_SKILL}`,
            h('small', { class: 'muted' }, ` · ${known} recette${known > 1 ? 's' : ''} connue${known > 1 ? 's' : ''} sur ${list.length} accessibles`)),
          body);
        })))) : h('p', { class: 'muted' }, 'Personne dans la guilde n\'a ce métier : renseigne-le dans l\'onglet Métiers.'),
  ];
}

// ------------------------------------------------------------------ métiers

function craftsTab(render) {
  const members = [...guild.state.members].sort((a, b) => a.name.localeCompare(b.name));
  if (!members.length) return [h('p', { class: 'muted' }, 'Ajoute d\'abord des personnages dans le roster.')];
  let id = guild.me && members.some((m) => m.id === guild.me) ? guild.me : members[0].id;
  const panel = h('div', {});
  const draw = () => {
    const member = members.find((m) => m.id === id);
    const values = Object.fromEntries(member.professions.map((p) => [p.profession, p.skill]));
    const status = h('small', { class: 'muted' });
    panel.replaceChildren(
      h('p', { class: 'muted' }, `Niveau du métier de ${member.name}, de 1 à ${MAX_SKILL} ; laisse vide s'il ne l'a pas.`),
      h('div', { class: 'controls' }, Object.entries(CRAFTS).map(([key, name]) =>
        h('label', {}, name,
          h('input', {
            type: 'text', inputmode: 'numeric', maxlength: 3, value: values[key] ?? '', 'aria-label': name,
            oninput: (e) => (values[key] = e.target.value.trim() === '' ? undefined : Number(e.target.value)),
          })))),
      h('p', {}, h('button', {
        class: 'build',
        onclick: async () => {
          try {
            await call('/guild/professions', {
              id, professions: Object.entries(values).filter(([, v]) => v !== undefined).map(([profession, skill]) => ({ profession, skill })),
            });
            await loadGuild(true);
            status.className = 'new';
            status.textContent = 'Enregistré.';
          } catch (e) {
            status.className = 'warn';
            status.textContent = e.message;
          }
        },
      }, 'Enregistrer'), ' ', status));
  };
  draw();
  return [
    select('Personnage', id, members.map((m) => [m.id, m.name]), (v) => {
      id = v;
      draw();
    }),
    panel,
    h('p', { class: 'muted' }, 'Le site ne sait pas quelles recettes un personnage connaît : seul le niveau du métier est vérifié. ' +
      'L\'artisan confirme en acceptant la demande.'),
  ];
}

// ------------------------------------------------------------------ page

export async function guildView(tab) {
  const root = h('div', {});
  // Quand l'actualisation automatique apporte du nouveau, la liste des demandes se redessine, sauf pendant une saisie.
  const onUpdate = () => {
    if (!root.isConnected) return removeEventListener('guildupdate', onUpdate);
    const typing = document.activeElement?.matches?.('input, textarea, select');
    if ((tab ?? 'demandes') === 'demandes' && !typing) draw();
  };
  addEventListener('guildupdate', onUpdate);
  async function draw() {
    await loadGuild();
    if (!guild.state) {
      root.replaceChildren(...gate(draw).filter(Boolean));
      return;
    }
    const current = TABS.some(([k]) => k === tab) ? tab : 'demandes';
    const open = guild.state.tickets.filter((t) => ['open', 'accepted'].includes(t.status)).length;
    const catalogue = ['artisans', 'boutique'].includes(current) ? await load('crafts').catch(() => []) : [];
    const body = {
      demandes: ticketsTab, boutique: () => shopView(catalogue), artisans: (render) => artisansTab(render, catalogue),
      roster: rosterTab, metiers: craftsTab,
    }[current](draw);
    root.replaceChildren(...[
      h('h1', {}, guild.state.name),
      h('p', { class: 'muted' }, `${guild.state.members.length} personnage${guild.state.members.length > 1 ? 's' : ''} · ` +
        `${open} demande${open > 1 ? 's' : ''} en cours`),
      h('div', { class: 'controls' },
        select('Je suis', guild.me, [['', '— choisis ton personnage —'],
          ...guild.state.members.map((m) => [m.id, m.name])], (me) => {
          setGuild({ me });
          draw();
        }),
        h('button', {
          class: 'build',
          onclick: () => {
            setGuild({ code: '', me: '' });
            guild.state = null;
            draw();
          },
        }, 'Quitter la guilde')),
      h('div', { class: 'tabs' }, TABS.map(([k, text]) =>
        h('a', { href: `#/guilde/${k}`, 'aria-current': k === current ? 'page' : undefined }, text))),
      ...body,
    ].filter(Boolean));
  }
  await draw();
  return [root];
}
