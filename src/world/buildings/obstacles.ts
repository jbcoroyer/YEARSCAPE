import type { Obstacle } from '../../types';
import { clusterObstacles } from './cluster';
import { SITE_CLUSTERS } from './layout';

export const buildingObstacles = (): Obstacle[] => clusterObstacles(SITE_CLUSTERS);
