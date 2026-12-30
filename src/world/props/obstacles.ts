import { MONTH_SIGNS } from '../../lib/geography';
import type { Obstacle } from '../../types';

export const propObstacles = (): Obstacle[] => MONTH_SIGNS.map(({ x, z }) => ({ x, z, radius: 0.5, height: 3 }));
