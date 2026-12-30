import type { Obstacle } from '../types';

const CELL = 4;
const cells = new Map<number, Obstacle[]>();
const key = (x: number, z: number) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);

/** Enregistre tous les obstacles du monde. Appelé une fois, à la construction de la scène. */
export function setObstacles(obstacles: Obstacle[]): void {
  cells.clear();
  for (const obstacle of obstacles) {
    if (obstacle.solid === false) continue;
    const reach = obstacle.radius + 0.5;
    for (let x = Math.floor((obstacle.x - reach) / CELL); x <= Math.floor((obstacle.x + reach) / CELL); x++) {
      for (let z = Math.floor((obstacle.z - reach) / CELL); z <= Math.floor((obstacle.z + reach) / CELL); z++) {
        const k = x * 1000 + z;
        const cell = cells.get(k);
        if (cell) cell.push(obstacle);
        else cells.set(k, [obstacle]);
      }
    }
  }
}

/** Obstacle solide qui touche un cercle de rayon `radius` (0,5 au plus), sinon `null`. */
export function obstacleAt(x: number, z: number, radius: number): Obstacle | null {
  for (const obstacle of cells.get(key(x, z)) ?? []) {
    if (Math.hypot(obstacle.x - x, obstacle.z - z) < obstacle.radius + radius) return obstacle;
  }
  return null;
}
