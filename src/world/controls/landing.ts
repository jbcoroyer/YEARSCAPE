import { canStep, closestRoadPoint, eventRadius, isWalkable, nearestTrack, TRACKS } from '../../lib/geography';
import { angleDelta } from '../../lib/math';
import { obstacleAt } from '../../lib/obstacles';
import type { Point2, YearEvent } from '../../types';

export interface Landing extends Point2 {
  heading: number;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const isFree = (x: number, z: number, radius: number) => isWalkable(x, z) && !obstacleAt(x, z, radius);

/** Assez de place pour se tenir debout et faire un pas dans chaque direction. */
const isStandable = (x: number, z: number): boolean =>
  isFree(x, z, 0.5) && SIDES.every(([dx, dz]) => canStep(x, z, x + dx * 0.6, z + dz * 0.6));

/** Vrai si l'on peut rejoindre une route ou un chemin à pied : une corniche isolée serait un piège. */
function isConnected(startX: number, startZ: number): boolean {
  const seen = new Set([0]);
  const queue: Array<[number, number]> = [[0, 0]];
  for (let k = 0; k < queue.length && k < 1600; k++) {
    const [i, j] = queue[k]!;
    const x = startX + i;
    const z = startZ + j;
    const hit = nearestTrack(x, z);
    if (hit && hit.distance <= hit.track.halfWidth) return true;
    for (const [di, dj] of SIDES) {
      const key = (i + di) * 1000 + j + dj;
      if (seen.has(key)) continue;
      const midX = x + di / 2;
      const midZ = z + dj / 2;
      if (!isFree(midX, midZ, 0.4) || !isFree(x + di, z + dj, 0.4)) continue;
      if (!canStep(x, z, midX, midZ) || !canStep(midX, midZ, x + di, z + dj)) continue;
      seen.add(key);
      queue.push([i + di, j + dj]);
    }
  }
  return false;
}

/** Point accessible le plus proche. */
function nearestSpot(x: number, z: number): Point2 {
  let doubts = 0;
  for (let radius = 0; radius <= 30 && doubts < 6; radius += 1.5) {
    const count = Math.max(1, Math.round((Math.PI * 2 * radius) / 2));
    for (let i = 0; i < count && doubts < 6; i++) {
      const angle = (i / count) * Math.PI * 2;
      const spot = { x: x + Math.sin(angle) * radius, z: z + Math.cos(angle) * radius };
      if (!isStandable(spot.x, spot.z)) continue;
      if (isConnected(spot.x, spot.z)) return spot;
      doubts++;
    }
  }
  let best: Point2 = closestRoadPoint(x, z).point;
  let bestDistance = Infinity;
  for (const track of TRACKS) {
    for (const point of track.points) {
      const d = Math.hypot(point.x - x, point.z - z);
      if (d < bestDistance && isStandable(point.x, point.z)) {
        best = point;
        bestDistance = d;
      }
    }
  }
  return { x: best.x, z: best.z };
}

/**
 * Arrivée au plus près du centre de l'écran. Le visiteur regarde dans le sens de
 * la caméra, tourné vers la route voisine sans dépasser un quart de tour environ.
 */
export function landNear(x: number, z: number, cameraYaw: number): Landing {
  const spot = nearestSpot(x, z);
  const view = cameraYaw + Math.PI;
  const { point, heading: along } = closestRoadPoint(spot.x, spot.z);
  if (Math.hypot(point.x - spot.x, point.z - spot.z) > 12) return { ...spot, heading: view };
  const forward = angleDelta(view, along);
  const backward = angleDelta(view, along + Math.PI);
  const turn = Math.abs(forward) <= Math.abs(backward) ? forward : backward;
  return { ...spot, heading: view + Math.max(-1.1, Math.min(1.1, turn)) };
}

/** Arrivée sur la route, dans le sens de l'année. */
export function landOnRoad(x: number, z: number): Landing {
  const { index, heading } = closestRoadPoint(x, z);
  const { points } = TRACKS[0]!;
  for (let k = 0; k < 40; k++) {
    for (const i of [index - k, index + k]) {
      const point = points[i];
      if (point && isStandable(point.x, point.z)) return { x: point.x, z: point.z, heading };
    }
  }
  return { ...nearestSpot(x, z), heading };
}

/** Arrivée devant un événement, de préférence du côté d'où la caméra le regarde déjà. */
export function landAtEvent(event: YearEvent, cameraYaw: number): Landing {
  const base = Math.max(6, eventRadius(event) + 1);
  const candidates: Array<{ x: number; z: number; angle: number; cost: number }> = [];
  for (let ring = 0; ring < 5; ring++) {
    for (let i = -9; i < 9; i++) {
      const angle = cameraYaw + (i / 9) * Math.PI;
      const radius = base + ring * 1.2;
      const cost = Math.abs(i) * 0.35 + ring * 0.5;
      candidates.push({ x: event.positionX + Math.sin(angle) * radius, z: event.positionZ + Math.cos(angle) * radius, angle, cost });
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);
  for (const { x, z, angle } of candidates) {
    if (isStandable(x, z) && isConnected(x, z)) return { x, z, heading: angle + Math.PI };
  }
  const spot = nearestSpot(event.positionX, event.positionZ);
  return { ...spot, heading: Math.atan2(event.positionX - spot.x, event.positionZ - spot.z) };
}
