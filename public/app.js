// Routage par l'ancre de l'adresse.
import { CLASS_INFO, h, hideTooltip, load } from './ui.js';
import { setState, state } from './state.js';
import { homeView } from './views/home.js';
import { classView } from './views/class.js';
import { dungeonListView, dungeonView } from './views/dungeons.js';
import { raidListView, raidView } from './views/raids.js';
import { levelingView } from './views/leveling.js';
import { sourcesView } from './views/sources.js';
import { persosView } from './views/persos.js';
import { persoView } from './views/perso.js';
import { loadArmory } from './armory.js';
import { guildView } from './views/guild.js';
import { guild, loadGuild, myMember, serverless } from './guild.js';
import { ticketsForMe } from './lib/guild-rules.js';

const app = document.getElementById('app');
const nav = document.getElementById('site-nav');

/** Pages qui demandent le serveur du site, absentes de la version statique. */
function serverOnlyView() {
  return [
    h('h1', {}, 'Disponible sur le site de la guilde'),
    h('p', {}, 'La guilde partagée et la recherche sur l\'armurerie demandent le serveur du site (npm start), ' +
      'que cette version statique n\'a pas. Pour tes propres personnages, passe par ',
    h('a', { href: '#/' }, 'Mes persos'), ' : l\'import en jeu y fonctionne sans serveur.'),
  ];
}

function resolve(page, sub, tab, query) {
  if (Object.hasOwn(CLASS_INFO, page)) return classView(page, sub, query);
  if (page === 'dungeons') return sub ? dungeonView(sub) : dungeonListView();
  if (page === 'raids') return sub ? raidView(sub) : raidListView();
  if (serverless && (page === 'guilde' || page === 'persos')) return serverOnlyView();
  if (page === 'guilde') return guildView(sub);
  if (page === 'perso') return persoView(sub, tab, query);
  if (page === 'persos') return persosView(sub);
  if (page === 'leveling') return levelingView();
  if (page === 'sources') return sourcesView();
  return homeView();
}

let navIndex = null;
let navPage = '';

/** Nombre de demandes de craft qui attendent le personnage choisi dans « Je suis ». */
function waiting() {
  const me = myMember();
  return me && guild.state ? ticketsForMe(guild.state.tickets, me).length : 0;
}

function drawNav(index, page) {
  navIndex = index;
  navPage = page;
  const link = (href, text, current, color) =>
    h('a', { href, style: color && `--class:${color}`, 'aria-current': current ? 'page' : undefined }, text);
  const todo = waiting();
  nav.replaceChildren(...[
    link('#/', 'Mes persos', page === '' || page === 'perso'),
    !serverless && h('a', {
      href: '#/guilde', 'aria-current': page === 'guilde' ? 'page' : undefined,
      title: todo ? `${todo} demande${todo > 1 ? 's' : ''} de craft à traiter` : undefined,
    }, 'Guilde', todo > 0 && h('b', { class: 'badge-count' }, todo)),
    !serverless && link('#/persos', 'Armurerie', page === 'persos'),
    h('span', { class: 'separator' }),
    link('#/dungeons', 'Donjons', page === 'dungeons'),
    link('#/raids', 'Raids', page === 'raids'),
    link('#/leveling', 'Leveling', page === 'leveling'),
    h('span', { class: 'separator' }),
    ...index.classes.map((c) => {
      const [label, color] = CLASS_INFO[c.slug];
      return link(`#/${c.slug}/gear`, label, c.slug === page, color);
    }),
  ].filter(Boolean));
}

// Faction du joueur : réglée en haut de page, elle masque partout ce qui est réservé à l'autre camp.
const factionButtons = [['a', 'Alliance'], ['h', 'Horde']].map(([side, name]) =>
  h('button', {
    'data-side': side,
    onclick: () => {
      if (state.side === side) return;
      setState({ side });
      route();
    },
  }, name));
document.getElementById('faction').append(...factionButtons);

const syncFaction = () =>
  factionButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.side === state.side)));
// Une page peut régler la faction (celle d'un personnage consulté).
addEventListener('factionsync', syncFaction);

let navigation = 0;
let lastPlace = null;
async function route() {
  const ticket = ++navigation;
  hideTooltip();
  syncFaction();
  const [pathPart, queryPart] = location.hash.slice(2).split('?');
  const [page = '', sub, tab] = pathPart.split('/');
  try {
    const index = await load('index');
    await Promise.all([loadGuild().catch(() => {}), (page === '' || page === 'perso') && loadArmory()]);
    const view = await resolve(page, sub, tab, new URLSearchParams(queryPart));
    if (ticket !== navigation) return;
    app.replaceChildren(...view.filter(Boolean));
    drawNav(index, page);
    // Une nouvelle page s'affiche depuis le haut ; changer de spécialisation ou d'onglet garde la position, sauf dans
    // la fiche d'un perso, où chaque onglet est une page à lui.
    const place = page === 'perso' ? pathPart : page;
    if (lastPlace !== null && lastPlace !== place) scrollTo(0, 0);
    lastPlace = place;
  } catch (e) {
    console.error(e);
    app.replaceChildren(h('p', { class: 'warn' }, e.message));
  }
}

// Actualisation de la guilde toutes les 30 s, onglet visible : la pastille du menu et la liste des demandes suivent.
const signature = () => (guild.state
  ? guild.state.tickets.map((t) => `${t.id}:${t.status}:${t.updatedAt}`).join() + `|${guild.state.members.length}`
  : '');
setInterval(async () => {
  if (document.hidden || !guild.code || serverless) return;
  const before = signature();
  await loadGuild(true);
  if (signature() === before) return;
  if (navIndex) drawNav(navIndex, navPage);
  dispatchEvent(new Event('guildupdate'));
}, 30_000);

addEventListener('hashchange', route);
route();
