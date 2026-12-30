import { FORESTS } from '../../data/landscape';
import { footingHeight, isFree } from '../../lib/geography';
import { createRandom, TAU } from '../../lib/math';

export interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
}

/** PROVISOIRE : semis simple dans les zones de forêt. */
export const TREES: TreePlacement[] = (() => {
  const random = createRandom(12);
  const trees: TreePlacement[] = [];
  for (const forest of FORESTS) {
    for (let i = 0; i < forest.radius * forest.density * 4; i++) {
      const angle = random() * TAU;
      const distance = Math.sqrt(random()) * forest.radius;
      const x = forest.x + Math.cos(angle) * distance;
      const z = forest.z + Math.sin(angle) * distance;
      if (isFree(x, z, 1)) trees.push({ x, z, y: footingHeight(x, z, 0.5), scale: 0.85 + random() * 0.4, rotation: random() * TAU });
    }
  }
  return trees;
})();
