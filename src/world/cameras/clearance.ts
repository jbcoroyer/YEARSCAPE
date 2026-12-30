import { edgeDistance, groundHeight, terrainHeight } from '../../lib/geography';
import type { Obstacle } from '../../types';
import { buildingObstacles } from '../buildings/obstacles';
import { eventObstacles } from '../events/obstacles';
import { natureObstacles } from '../nature/obstacles';
import { propObstacles } from '../props/obstacles';

interface Occluder {
  x: number;
  z: number;
  radius: number;
  bottom: number;
  top: number;
  /** Tronc d'un arbre : le feuillage gêne la vue, la caméra évite les deux. Nul pour un volume plein. */
  trunk: number;
}

const CELL = 6;
const STEP = 0.45;
let cells: Map<number, Occluder[]> | null = null;

/** Un obstacle fin et haut est un arbre : c'est son feuillage qui gêne la caméra, pas son tronc. */
function toOccluder({ x, z, radius, height }: Obstacle): Occluder | null {
  const base = terrainHeight(x, z);
  if (radius < 0.9 && height > 4.5) return { x, z, radius: height * 0.26, bottom: base + height * 0.34, top: base + height, trunk: radius };
  return radius < 0.3 ? null : { x, z, radius, bottom: base - 1, top: base + height, trunk: 0 };
}

function buildIndex(): Map<number, Occluder[]> {
  const index = new Map<number, Occluder[]>();
  for (const obstacle of [...buildingObstacles(), ...eventObstacles(), ...propObstacles(), ...natureObstacles()]) {
    const occluder = obstacle.solid === false ? null : toOccluder(obstacle);
    if (!occluder) continue;
    const reach = occluder.radius + 1;
    for (let i = Math.floor((occluder.x - reach) / CELL); i <= Math.floor((occluder.x + reach) / CELL); i++) {
      for (let j = Math.floor((occluder.z - reach) / CELL); j <= Math.floor((occluder.z + reach) / CELL); j++) {
        const key = i * 1000 + j;
        const cell = index.get(key);
        if (cell) cell.push(occluder);
        else index.set(key, [occluder]);
      }
    }
  }
  return index;
}

/** Rien, un volume plein (sol, bâtiment) ou un feuillage. */
const CLEAR = 0;
const LEAVES = 1;
const SOLID = 2;

function contact(x: number, y: number, z: number, margin: number): number {
  if (edgeDistance(x, z) > 0 && y < groundHeight(x, z) + 0.3 + margin * 0.5) return SOLID;
  cells ??= buildIndex();
  let result = CLEAR;
  for (const o of cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? []) {
    if (y > o.top + margin || Math.hypot(o.x - x, o.z - z) > o.radius + margin || y < o.bottom - margin) continue;
    if (o.trunk === 0) return SOLID;
    result = LEAVES;
  }
  return result;
}

export interface Arm {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  length: number;
}

/** Longueur du bras de caméra avant le premier contact d'au moins `level`, au plus `arm.length`. */
function lengthBefore(arm: Arm, margin: number, level: number): number {
  const dx = Math.sin(arm.yaw) * Math.cos(arm.pitch);
  const dy = Math.sin(arm.pitch);
  const dz = Math.cos(arm.yaw) * Math.cos(arm.pitch);
  const blockedAt = (d: number) => contact(arm.x + dx * d, arm.y + dy * d, arm.z + dz * d, Math.min(margin, d * 0.2)) >= level;
  let free = 0;
  while (free < arm.length) {
    const next = Math.min(arm.length, free + STEP);
    if (blockedAt(next)) {
      let blocked = next;
      for (let i = 0; i < 5; i++) {
        const middle = (free + blocked) / 2;
        if (blockedAt(middle)) blocked = middle;
        else free = middle;
      }
      return Math.max(0.15, free);
    }
    free = next;
  }
  return arm.length;
}

/** Recul maximal sans entrer dans le sol ni dans un bâtiment. */
export const solidLength = (arm: Arm, margin: number): number => lengthBefore(arm, margin, SOLID);

/** Vrai si la caméra peut s'arrêter à ce recul : ni dans un feuillage, ni contre un tronc. */
export function isRestful(arm: Arm, length: number): boolean {
  const flat = Math.cos(arm.pitch) * length;
  const x = arm.x + Math.sin(arm.yaw) * flat;
  const y = arm.y + Math.sin(arm.pitch) * length;
  const z = arm.z + Math.cos(arm.yaw) * flat;
  if (contact(x, y, z, 0.4) !== CLEAR) return false;
  for (const o of cells?.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? []) {
    if (o.trunk > 0 && y < o.top && Math.hypot(o.x - x, o.z - z) < o.trunk + 0.6) return false;
  }
  return true;
}

/**
 * Recul confortable : vue dégagée jusqu'au visiteur. Dans un bois serré où c'est
 * impossible, le premier endroit libre à `shortest` au moins, entre les arbres.
 */
export function restingLength(arm: Arm, margin: number, shortest: number): number {
  const open = lengthBefore(arm, margin, LEAVES);
  if (open >= Math.min(shortest, arm.length)) return open;
  const solid = solidLength(arm, margin);
  for (let d = shortest; d <= solid; d += STEP) if (isRestful(arm, d)) return d;
  return Math.min(solid, shortest);
}
