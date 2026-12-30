import { SORTED_EVENTS } from '../../data/events';
import { eventRadius } from '../../lib/geography';
import type { Obstacle } from '../../types';

export const eventObstacles = (): Obstacle[] =>
  SORTED_EVENTS.map((event) => ({ x: event.positionX, z: event.positionZ, radius: eventRadius(event) * 0.5, height: 4 }));
