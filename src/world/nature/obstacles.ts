import type { Obstacle } from '../../types';
import { TREES } from './placement';

export const natureObstacles = (): Obstacle[] => TREES.map(({ x, z, scale }) => ({ x, z, radius: 0.45, height: 6 * scale }));
