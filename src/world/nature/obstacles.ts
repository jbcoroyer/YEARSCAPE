import type { Obstacle } from '../../types';
import { fieldObstacles } from './fields';
import { landmarkObstacles } from './landmarks';
import { VEGETATION } from './placement';
import { TREE_MODELS } from './trees';

export const natureObstacles = (): Obstacle[] => [
  ...VEGETATION.trees.map(({ x, z, scale, stretch, kind }) => {
    const { crown, clearance, height } = TREE_MODELS[kind];
    return {
      x,
      z,
      radius: 0.4 * scale,
      height: height * scale,
      canopy: kind === 'bare' ? null : { radius: crown * scale, clearance: clearance * scale * stretch },
    };
  }),
  ...VEGETATION.bushes.map(({ x, z, scale }) => ({ x, z, radius: 0.7 * scale, height: scale, solid: false })),
  // Un éclat s'enjambe, un bloc arrête.
  ...VEGETATION.rocks.map(({ x, z, scale }) => ({ x, z, radius: 0.85 * scale, height: scale, solid: scale > 0.55 })),
  ...fieldObstacles(),
  ...landmarkObstacles(),
];
