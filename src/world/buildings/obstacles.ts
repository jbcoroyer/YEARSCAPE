import { SITES } from '../../data/landscape';
import type { Obstacle } from '../../types';

/** PROVISOIRE : un disque par site. */
export const buildingObstacles = (): Obstacle[] =>
  SITES.filter((site) => site.grounded !== false && site.kind !== 'viewpoint').map(({ x, z, radius }) => ({
    x,
    z,
    radius: radius * 0.35,
    height: 5,
  }));
