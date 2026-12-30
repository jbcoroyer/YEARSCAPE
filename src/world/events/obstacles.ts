import { SORTED_EVENTS } from '../../data/events';
import { EVENT_SCALE } from '../../lib/geography';
import type { Obstacle } from '../../types';
import { PLINTH } from './models/shared';

/** Seul le niveau haut du socle arrête le visiteur : il peut monter sur le niveau bas. */
export const eventObstacles = (): Obstacle[] =>
  SORTED_EVENTS.map((event) => ({
    x: event.positionX,
    z: event.positionZ,
    radius: PLINTH.inner * EVENT_SCALE[event.importance],
    height: 5,
  }));
