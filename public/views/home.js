// Accueil : mes persos, raids à venir, classes et donjons.
import { state } from '../state.js';
import { CLASS_INFO, h, label as nameOf, load, ROLES } from '../ui.js';
import { guild } from '../guild.js';
import { dungeonCard, myDungeons } from './dungeons.js';
import { raidCard } from './raids.js';
import { rosterSection } from './roster.js';

export async function homeView() {
  const index = await load('index');
  const dungeons = myDungeons(index);
  const near = dungeons.filter((d) => state.level >= d.min && state.level <= d.max);
  const about = h('p', { class: 'muted' },
    `Équipement, talents, rotations et butin pour les donjons et les raids. Données du client ${index.build}, ` +
    `${index.updated}.`);
  // Mes persos d'abord. Tant qu'il n'y en a pas, le site se présente, puis propose d'en ajouter un.
  const top = state.chars.length
    ? [h('h1', {}, 'Mes persos'), rosterSection(index), h('h2', {}, 'Le PvE de WoW Forever'), about]
    : [h('h1', {}, 'Le PvE de WoW Forever'), about, h('h2', {}, 'Mes persos'), rosterSection(index)];
  return [
    ...top,
    h('div', { class: 'cards' }, h('a', { class: 'card guild', href: '#/guilde' },
      h('strong', {}, guild.state ? guild.state.name : 'Guilde'),
      h('small', {}, guild.state
        ? `${guild.state.members.length} personnages · ${guild.state.tickets.filter((t) => ['open', 'accepted'].includes(t.status)).length} demandes de craft en cours`
        : 'Entre le code de ta guilde : roster, artisans et demandes de craft.')),
    h('a', { class: 'card', href: '#/leveling' },
      h('strong', {}, 'Leveling'),
      h('small', {}, 'Route du mage gnome (Alliance) : où aller, quoi faire et quel donjon lancer à ton niveau.'))),
    h('h2', {}, 'Raids'),
    h('div', { class: 'cards' }, index.raids.map(raidCard)),
    h('h2', {}, 'Choisis ta spécialisation'),
    h('div', { class: 'class-grid' }, index.classes.map((c) => {
      const [label, color] = CLASS_INFO[c.slug];
      return h('article', { style: `--class:${color}` },
        h('h3', {}, label),
        c.specs.map((s) => h('a', { href: `#/${c.slug}/gear?spec=${encodeURIComponent(s.name)}` },
          nameOf(s), h('small', {}, ROLES[s.role] || s.role))));
    })),
    h('h2', {}, `Donjons à ton niveau (${state.level})`),
    near.length
      ? h('div', { class: 'cards' }, near.map((d) => dungeonCard(d, state.level)))
      : h('p', {}, 'Aucun donjon à ce niveau.'),
    h('p', {}, h('a', { href: '#/dungeons' }, `Voir les ${dungeons.length} donjons →`)),
  ];
}
