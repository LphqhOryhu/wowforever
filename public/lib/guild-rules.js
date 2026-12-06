// Règles communes à la page et au serveur : personnages de la guilde, métiers d'artisanat, qui peut fabriquer quoi.

/** Métiers qui fabriquent de l'équipement (clé anglaise des données -> nom affiché). */
export const CRAFTS = {
  Blacksmithing: 'Forge', Leatherworking: 'Travail du cuir', Tailoring: 'Couture', Engineering: 'Ingénierie',
  Enchanting: 'Enchantement',
};
export const MAX_SKILL = 300;

/** Identifiant d'un personnage : région, mode et nom (espaces remplacés par des tirets). */
export const memberId = (c) => `${c.region}~${c.mode}~${c.name.replace(/\s+/g, '-')}`;

/** Ce que l'on garde d'une fiche de l'armurerie : peu de données, pour que les listes restent légères. */
export const toCharacter = (page, spec = null) => ({
  region: page.region, mode: page.mode, name: page.name, cls: page.className.toLowerCase(), race: page.race,
  level: page.level, side: page.faction === 'HORDE' ? 'h' : 'a', guild: page.guild, gearscore: page.gearscore,
  stats: page.stats, items: page.items.map(({ id, slot, name }) => ({ id, slot, name })), fetchedAt: page.fetchedAt,
  spec,
});

/** Le métier et le niveau demandés pour fabriquer cet objet, ou undefined s'il ne se fabrique pas. */
export function craftOf(item) {
  const source = (item.sources || []).find((s) => s.profession);
  return source && { profession: source.profession, skill: source.skill };
}

/** Un artisan a le métier au niveau voulu (il peut quand même ne pas connaître la recette). */
export const canCraft = (member, craft) =>
  Boolean(craft) && (member.professions || []).some((p) => p.profession === craft.profession && p.skill >= craft.skill);

export const isLive = (ticket) => ticket.status === 'open' || ticket.status === 'accepted';

/** Les demandes qui attendent ce membre : à accepter (ouvertes, à sa portée, pas les siennes) ou déjà acceptées par lui. */
export const ticketsForMe = (tickets, me) => tickets.filter((t) => isLive(t) && (t.crafter === me.id || (
  !t.crafter && t.requester !== me.id && (!t.target || t.target === me.id) && (!t.item.profession || canCraft(me, t.item)))));

/** L'artisan a déclaré connaître la recette de cet objet (le site ne peut pas le vérifier en jeu). */
export const knowsRecipe = (member, itemId) => (member.recipes || []).includes(itemId);

/**
 * Les artisans de la liste qui peuvent fabriquer cet objet : ceux qui connaissent la recette d'abord
 * (si itemId est donné), puis le métier le plus élevé.
 */
export const craftersFor = (members, craft, itemId) =>
  members.filter((m) => canCraft(m, craft)).sort((a, b) =>
    (itemId ? knowsRecipe(b, itemId) - knowsRecipe(a, itemId) : 0) || skillOf(b, craft) - skillOf(a, craft));

export const skillOf = (member, craft) => (member.professions || []).find((p) => p.profession === craft.profession)?.skill ?? 0;
