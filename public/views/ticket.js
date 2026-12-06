// Demande de craft à un artisan de la guilde, depuis une ligne d'amélioration.
import { call, guild, loadGuild } from '../guild.js';
import { CRAFTS, craftOf, craftersFor, knowsRecipe, skillOf } from '../lib/guild-rules.js';
import { h, select } from '../ui.js';

/** Formulaire repliable pour demander cet objet ; requester est l'identifiant du personnage qui le reçoit. */
export function ticketBox(item, requester) {
  const craft = craftOf(item);
  const pending = guild.state.tickets.find((t) =>
    t.requester === requester && t.item.id === item.id && ['open', 'accepted'].includes(t.status));
  if (pending) return h('small', { class: 'muted' }, 'Demande en cours pour cet objet.');

  // Les artisans qui connaissent la recette passent en premier, puis le métier le plus élevé.
  const crafters = craftersFor(guild.state.members.filter((m) => m.id !== requester), craft, item.id);
  const describe = (c) => `${c.name} (${CRAFTS[craft.profession]} ${skillOf(c, craft)}` +
    `${knowsRecipe(c, item.id) ? ', recette connue' : ''})`;
  // Le meilleur artisan est proposé d'office : il suffit d'envoyer, ou de changer pour « Tous les artisans ».
  let target = crafters[0]?.id ?? '';
  let note = '';
  let materials = '';
  let tip = '';
  const status = h('small', { class: 'muted' });
  const send = h('button', {
    class: 'build',
    onclick: async () => {
      send.disabled = true;
      try {
        await call('/guild/tickets', {
          requester, crafter: target || null, note, materials, tip,
          item: { id: item.id, name: item.name, fr: item.fr, ...craft },
        });
        await loadGuild(true);
        status.className = 'new';
        status.textContent = 'Demande envoyée : elle apparaît dans l\'onglet Demandes de la page Guilde.';
      } catch (e) {
        send.disabled = false;
        status.className = 'warn';
        status.textContent = e.message;
      }
    },
  }, 'Envoyer la demande');

  return h('details', { class: 'ticket' },
    h('summary', {}, crafters.length
      ? `Demander à ${crafters[0].name}${crafters.length > 1 ? ` ou à un autre artisan (${crafters.length})` : ''}`
      : 'Demander à la guilde (aucun artisan connu pour ce métier)'),
    h('p', { class: 'muted' }, `${CRAFTS[craft.profession]} ${craft.skill} requis. ` +
      (crafters.length && !knowsRecipe(crafters[0], item.id)
        ? 'Aucun artisan n\'a déclaré connaître la recette : l\'artisan confirmera en acceptant.'
        : 'L\'artisan doit connaître la recette.')),
    select('Artisan', target, [['', 'Tous les artisans'], ...crafters.map((c) => [c.id, describe(c)])],
      (value) => (target = value)),
    h('label', {}, 'Matériaux que tu fournis (facultatif)',
      h('input', {
        type: 'text', maxlength: 200, placeholder: 'ex. 12 barres de cuivre, 2 fils de soie',
        oninput: (e) => (materials = e.target.value),
      })),
    h('label', {}, 'Pourboire (facultatif)',
      h('input', { type: 'text', maxlength: 60, placeholder: 'ex. 5 po', oninput: (e) => (tip = e.target.value) })),
    h('label', {}, 'Message (facultatif)',
      h('input', { type: 'text', maxlength: 300, oninput: (e) => (note = e.target.value) })),
    h('p', {}, send, ' ', status));
}
