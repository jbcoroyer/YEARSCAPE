import type { EventVisualType, YearEvent } from '../../../types';
import { balloon, group, plaza, stage, stand } from './gatherings';
import { building, factory, farm, symbol, workshop } from './places';
import type { EventModel, Variation } from './shared';

/** Une maquette par `visualType`. TypeScript signale ici tout type ajouté sans maquette. */
export const EVENT_MODELS: Record<EventVisualType, EventModel> = {
  stand, building, factory, group, plaza, symbol, farm, stage, balloon, workshop,
};

/** Variation tirée de l'identifiant : elle ne change ni avec l'ordre, ni avec le contenu des autres événements. */
export function variationOf(event: YearEvent): Variation {
  let hash = 2166136261;
  for (const character of event.id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  // Brassage final : deux identifiants voisins (« outil-1 », « outil-2 ») doivent diverger.
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 2246822507);
  const seed = (hash ^ (hash >>> 13)) >>> 0;
  return { seed, pick: seed % 12 };
}
