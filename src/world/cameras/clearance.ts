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

/** Un arbre gêne la vue par son feuillage, pas par son tronc. Sans `canopy`, un obstacle fin et haut en est un. */
function toOccluder({ x, z, radius, height, canopy }: Obstacle): Occluder | null {
  const base = terrainHeight(x, z);
  const top = base + height;
  const crown =
    canopy === undefined && radius < 0.9 && height > 4.5 ? { radius: Math.min(2.6, height * 0.33), clearance: Math.min(2, height * 0.2) } : canopy;
  if (crown) return { x, z, radius: crown.radius, bottom: base + crown.clearance, top, trunk: radius };
  // Un arbre nu n'est qu'un tronc à contourner.
  if (canopy === null) return { x, z, radius: 0, bottom: top, top, trunk: radius };
  return radius < 0.3 ? null : { x, z, radius, bottom: base - 1, top, trunk: 0 };
}

function buildIndex(): Map<number, Occluder[]> {
  const index = new Map<number, Occluder[]>();
  for (const obstacle of [...buildingObstacles(), ...eventObstacles(), ...propObstacles(), ...natureObstacles()]) {
    const occluder = obstacle.solid === false && !obstacle.canopy ? null : toOccluder(obstacle);
    if (!occluder) continue;
    const reach = Math.max(occluder.radius + 1, 1.8);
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

/** Du plus léger au plus dur : rien, un feuillage, le sol, un bâtiment. */
const CLEAR = 0;
const LEAVES = 1;
const GROUND = 2;
const WALL = 3;

function contact(x: number, y: number, z: number, margin: number): number {
  cells ??= buildIndex();
  let result = edgeDistance(x, z) > 0 && y < groundHeight(x, z) + 0.3 + margin * 0.5 ? GROUND : CLEAR;
  for (const o of cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? []) {
    if (y > o.top + margin || Math.hypot(o.x - x, o.z - z) > o.radius + margin || y < o.bottom - margin) continue;
    if (o.trunk === 0) return WALL;
    result = Math.max(result, LEAVES);
  }
  return result;
}

/** Hauteur sous laquelle la caméra toucherait le sol. */
export const floorAt = (x: number, z: number): number => (edgeDistance(x, z) > 0 ? groundHeight(x, z) + 0.35 : -Infinity);

/** Même hauteur, élargie en pente autour des plaques : la caméra s'élève avant d'en toucher le bord. */
export function rampAt(x: number, z: number): number {
  let height = floorAt(x, z);
  for (let ring = 1; ring <= 5; ring++) {
    const radius = ring * 0.5;
    for (let i = 0; i < 10; i++) {
      const angle = ((i + ring * 0.5) / 10) * Math.PI * 2;
      height = Math.max(height, floorAt(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius) - radius * 1.6);
    }
  }
  return height;
}

const BERTH = 0.8;
const TRUNK_REACH = 1.8;

/** Écart à donner à la caméra pour contourner les troncs proches, au lieu de passer au travers. */
export function besideTrunks(x: number, y: number, z: number): { x: number; z: number } {
  const offset = { x: 0, z: 0 };
  cells ??= buildIndex();
  for (const o of cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? []) {
    const distance = Math.hypot(x - o.x, z - o.z);
    if (o.trunk === 0 || y > o.top || distance > TRUNK_REACH || distance < 1e-4) continue;
    const push = (BERTH * (1 - distance / TRUNK_REACH)) / distance;
    offset.x += (x - o.x) * push;
    offset.z += (z - o.z) * push;
  }
  return offset;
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

/** Recul maximal avec le visiteur bien en vue : ni sol, ni bâtiment, ni feuillage entre les deux. */
export const openLength = (arm: Arm, margin: number): number => lengthBefore(arm, margin, LEAVES);

/** Recul maximal sans entrer dans le sol ni dans un bâtiment. */
export const solidLength = (arm: Arm, margin: number): number => lengthBefore(arm, margin, GROUND);

/** Recul maximal sans entrer dans un bâtiment. */
export const wallLength = (arm: Arm, margin: number): number => lengthBefore(arm, margin, WALL);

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
 * Recul confortable : le visiteur bien en vue, à `shortest` au moins. Dans un bois
 * trop serré, le premier endroit libre au-delà ; `FoliageCut` ouvre alors le feuillage.
 */
export function restingLength(arm: Arm, margin: number, shortest: number): number {
  const open = openLength(arm, margin);
  if (open >= Math.min(shortest, arm.length)) return open;
  const solid = solidLength(arm, margin);
  for (let d = shortest; d <= solid; d += STEP) if (isRestful(arm, d)) return d;
  return Math.min(solid, shortest);
}
