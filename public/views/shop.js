// Boutique de la guilde : les objets que ses artisans peuvent fabriquer, à commander en un clic.
import { guild, myMember } from '../guild.js';
import { CRAFTS, craftersFor, knowsRecipe, skillOf } from '../lib/guild-rules.js';
import { STAT_NAMES } from '../lib/gear.js';
import { state } from '../state.js';
import { CLASS_INFO, h, itemUrl, select } from '../ui.js';
import { ticketBox } from './ticket.js';

// Type d'emplacement du client (InventoryType) -> nom affiché.
const INV = {
  1: 'Tête', 2: 'Cou', 3: 'Épaules', 5: 'Torse', 20: 'Torse', 6: 'Taille', 7: 'Jambes', 8: 'Pieds', 9: 'Poignets',
  10: 'Mains', 11: 'Anneau', 12: 'Bijou', 16: 'Dos', 13: 'Arme à une main', 21: 'Main droite', 22: 'Main gauche',
  14: 'Bouclier', 17: 'Arme à deux mains', 15: 'Arc', 25: 'Armes de jet', 26: 'Distance', 23: 'Tenu en main gauche',
};
const SORTS =[['skill', 'Niveau de métier'], ['name', 'Nom'], ['crafters', 'Nombre d\'artisans']];
const PAGE = 36;

const shop = { q: '', craft: '', slot: '', mine: false, all: false, sort: 'skill', limit: PAGE };

const nameOf = (c) => c.fr || c.name;
const statLine = (c) => [
  c.armor && `${c.armor} armure`,
  c.dps && `${c.dps} DPS`,
  ...Object.entries(c.stats || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, v]) => `+${v} ${STAT_NAMES[id] || id}`),
].filter(Boolean).join(' · ');
// Pour réutiliser le formulaire de demande, qui lit la fabrication dans les provenances de l'objet.
const asItem = (c) => ({ id: c.id, name: c.name, fr: c.fr, sources: [{ profession: c.profession, skill: c.skill }] });

function productCard(c, crafters, me) {
  const craft = { profession: c.profession, skill: c.skill };
  const chips = crafters.slice(0, 3).map((m) => h('span', { class: 'chip', title: `${m.name} · ${CRAFTS[c.profession]} ${skillOf(m, craft)}` },
    `${m.name} ${skillOf(m, craft)}${knowsRecipe(m, c.id) ? ' ✓' : ''}`));
  return h('article', { class: 'product' },
    h('div', { class: 'product-head' },
      h('span', { class: `icon q${c.quality ?? 1}`, 'aria-hidden': 'true' }, '◆'),
      h('div', {},
        h('a', { class: `item q${c.quality ?? 1}`, href: itemUrl(c.id), target: '_blank', rel: 'noopener' }, nameOf(c)),
        h('small', { class: 'muted' }, [INV[c.inv], `${CRAFTS[c.profession]} ${c.skill}`].filter(Boolean).join(' · ')))),
    statLine(c) && h('small', {}, statLine(c)),
    h('p', { class: 'makers' }, crafters.length
      ? [`${crafters.length} artisan${crafters.length > 1 ? 's' : ''} : `, ...chips, crafters.length > 3 && ` +${crafters.length - 3}`]
      : h('span', { class: 'muted' }, 'Aucun artisan dans la guilde pour l\'instant')),
    me && crafters.some((m) => m.id !== me.id) ? ticketBox(asItem(c), me.id)
      : h('small', { class: 'muted' }, me ? 'Personne d\'autre ne peut le fabriquer.' : 'Choisis « Je suis » pour commander.'));
}

/** La boutique : filtres en haut, fiches produit en dessous. catalogue : public/data/crafts.json. */
export function shopView(catalogue) {
  const me = myMember();
  const side = me?.side ?? state.side;
  const members = guild.state.members;
  const bySkill = new Map(catalogue.map((c) => [c.id, craftersFor(members, { profession: c.profession, skill: c.skill }, c.id)]));
  const results = h('div', {});

  const draw = () => {
    const needle = shop.q.trim().toLowerCase();
    const list = catalogue.filter((c) => (!c.side || c.side === side)
      && (shop.all || bySkill.get(c.id).length)
      && (!shop.craft || c.profession === shop.craft)
      && (!shop.slot || String(INV[c.inv]) === shop.slot)
      && (!shop.mine || !me || c.classes.includes(me.cls))
      && (!needle || nameOf(c).toLowerCase().includes(needle) || c.name.toLowerCase().includes(needle)))
      .sort((a, b) => (shop.sort === 'name' ? nameOf(a).localeCompare(nameOf(b), 'fr')
        : shop.sort === 'crafters' ? bySkill.get(b.id).length - bySkill.get(a.id).length : a.skill - b.skill)
        || nameOf(a).localeCompare(nameOf(b), 'fr'));
    results.replaceChildren(
      h('p', { class: 'muted' }, `${list.length} objet${list.length > 1 ? 's' : ''}`),
      list.length
        ? h('div', { class: 'shop-grid' }, list.slice(0, shop.limit).map((c) => productCard(c, bySkill.get(c.id), me)))
        : h('p', { class: 'muted' }, members.some((m) => m.professions.length)
          ? 'Aucun objet ne correspond à ces filtres.'
          : 'Aucun métier renseigné : ajoute-les dans l\'onglet Métiers pour remplir la boutique.'),
      list.length > shop.limit && h('p', {}, h('button', {
        class: 'build',
        onclick: () => {
          shop.limit += PAGE;
          draw();
        },
      }, `Afficher plus (${list.length - shop.limit} restants)`)));
  };
  const change = (key) => (value) => {
    shop[key] = value;
    shop.limit = PAGE;
    draw();
  };
  const slots = [...new Set(Object.values(INV))];
  const toggle = (key, text) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', checked: shop[key], onchange: (e) => change(key)(e.target.checked) }), text);

  draw();
  return [
    h('div', { class: 'controls' },
      h('label', {}, 'Rechercher',
        h('input', { type: 'text', value: shop.q, placeholder: 'Nom de l\'objet', oninput: (e) => change('q')(e.target.value) })),
      select('Métier', shop.craft, [['', 'Tous'], ...Object.entries(CRAFTS)], change('craft')),
      select('Emplacement', shop.slot, [['', 'Tous'], ...slots.map((s) => [s, s])], change('slot')),
      select('Trier par', shop.sort, SORTS, change('sort')),
      me && toggle('mine', `Utilisable par ${CLASS_INFO[me.cls]?.[0] ?? me.cls}`),
      toggle('all', 'Montrer aussi ce que personne ne fabrique')),
    h('p', { class: 'muted' }, 'Les objets viennent des artisans de la guilde et de leur niveau de métier ; ✓ signale une recette ' +
      'déclarée connue. L\'artisan confirme en acceptant la commande.'),
    results,
  ];
}
