import { MONTH_SIGNS } from '../../lib/geography';
import type { Obstacle } from '../../types';
import { clusterObstacles } from '../buildings/cluster';
import { ROADSIDE_CLUSTERS } from './placement';

export const propObstacles = (): Obstacle[] => [
  ...MONTH_SIGNS.map(({ x, z }) => ({ x, z, radius: 0.85, height: 2.6 })),
  ...clusterObstacles(ROADSIDE_CLUSTERS),
];
