// Équipement lu sur l'armurerie de Blizzard : chargé une fois par visite, puis appliqué aux persos déjà reliés.
import { syncChars } from './lib/armory.js';
import { setState, state } from './state.js';

export const armory = { chars: [] };
let loading = null;

/** Ne rejette jamais : sans ce fichier (site lancé sans « npm run armory »), les fiches marchent comme avant. */
export async function loadArmory() {
  loading ||= fetch('data/armory.json', { cache: 'no-cache' }).then(async (res) => {
    const { chars } = res.ok ? await res.json() : {};
    armory.chars = Array.isArray(chars) ? chars : [];
  }).catch(() => {});
  await loading;
  // À chaque page : un perso ajouté ou nommé pendant la visite reçoit son équipement sans recharger.
  const next = syncChars(state.chars, armory.chars);
  if (next !== state.chars) setState({ chars: next });
}
