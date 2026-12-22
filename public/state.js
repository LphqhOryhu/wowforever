// Réglages du joueur, gardés dans le navigateur.
import { DEFAULT_SOURCES } from './lib/gear.js';
import { FIRST_TALENT_LEVEL, MAX_LEVEL } from './lib/talents.js';

const KEY = 'forever-gg-pve';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

const stored = read();
export const state = {
  content: stored.content === 'raid' ? 'raid' : 'dungeon',
  level: Math.min(MAX_LEVEL, Math.max(FIRST_TALENT_LEVEL, Number(stored.level) || 20)),
  side: stored.side === 'h' ? 'h' : 'a',
  sources: new Set(stored.sources || DEFAULT_SOURCES),
  seenOnly: Boolean(stored.seenOnly),
  me: stored.me || { cls: 'warrior', spec: null },
  // Objets portés importés, par classe : { warrior: [numéros d'objets] }.
  gear: stored.gear && typeof stored.gear === 'object' ? stored.gear : {},
  // Personnages épinglés sur la page « Armurerie ».
  pins: Array.isArray(stored.pins) ? stored.pins : [],
  // Statistiques du personnage relevées en jeu, par classe.
  stats: stored.stats && typeof stored.stats === 'object' ? stored.stats : {},
  // Simulateur tank : base nue relevée en jeu, niveau de l'attaquant et tri des objets.
  tank: stored.tank && typeof stored.tank === 'object' ? stored.tank : {},
  // Dernier import en jeu, par classe : nom, niveau, métiers et emplacement des objets.
  profiles: stored.profiles && typeof stored.profiles === 'object' ? stored.profiles : {},
  // « Mes persos » : les personnages du joueur (voir lib/roster.js).
  chars: Array.isArray(stored.chars) ? stored.chars.filter((c) => typeof c?.id === 'string') : [],
  // Page Leveling : niveau saisi et tâches cochées.
  leveling: stored.leveling && typeof stored.leveling === 'object' ? stored.leveling : {},
};

/** En raid, tout se calcule au niveau 60. */
export const effectiveLevel = () => (state.content === 'raid' ? MAX_LEVEL : state.level);

export function setState(patch) {
  Object.assign(state, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, sources: [...state.sources] }));
  } catch {
    // Navigation privée ou stockage plein : les réglages ne dureront que le temps de la visite.
  }
}
