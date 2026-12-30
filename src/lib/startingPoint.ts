import { getMonth } from '../data/months';
import { closestRoadPoint } from './geography';
import { runtime } from './runtime';

/** Pose le promeneur au début de l'année, sur la route de janvier. */
export function placeTraveler(): void {
  const january = getMonth(1);
  const { point, heading } = closestRoadPoint(january.x, january.z);
  Object.assign(runtime.player, { x: point.x, y: point.y, z: point.z, heading, speed: 0 });
}
