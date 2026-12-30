import { SORTED_EVENTS } from '../../data/events';
import { SITES } from '../../data/landscape';
import type { FieldZone, Point2, YearEvent } from '../../types';
import { clamp, lerp, noise2 } from '../math';
import { CLIFF_LINE, WORLD } from './config';

/** Distance au bord coupé de la maquette, positive à l'intérieur. Coins adoucis, découpe à peine irrégulière. */
export function edgeDistance(x: number, z: number): number {
  const corner = 16;
  const qx = Math.abs(x) - (WORLD.halfX - corner);
  const qz = Math.abs(z) - (WORLD.halfZ - corner);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  return corner - outside - 1.5 + noise2(x * 0.045 + 3, z * 0.045 + 9) * 1.5;
}

/** Échelle de la maquette selon l'importance. */
export const EVENT_SCALE = { 1: 0.85, 2: 1, 3: 1.25 } as const;

/** Rayon dégagé autour de la maquette d'un événement ; à l'échelle 1, elle tient dans 6 unités. */
export const eventRadius = (event: YearEvent): number => 6 * EVENT_SCALE[event.importance];

export interface Pad extends Point2 {
  id: string;
  radius: number;
}

/** Plateaux aplanis : événements puis sites. */
export const PADS: Pad[] = [
  ...SORTED_EVENTS.map((event) => ({ id: event.id, x: event.positionX, z: event.positionZ, radius: eventRadius(event) })),
  ...SITES.filter((site) => site.grounded !== false).map(({ id, x, z, radius }) => ({ id, x, z, radius })),
];

/** Distance signée au bord d'un champ, négative à l'intérieur. */
export function fieldDistance(field: FieldZone, x: number, z: number): number {
  const cos = Math.cos(field.rotation);
  const sin = Math.sin(field.rotation);
  const dx = x - field.x;
  const dz = z - field.z;
  const qx = Math.abs(dx * cos - dz * sin) - field.width / 2;
  const qz = Math.abs(dx * sin + dz * cos) - field.depth / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

/** Distance au bord du plateau le plus proche (événement ou site), négative à l'intérieur. */
export function padDistance(x: number, z: number): number {
  let nearest = Infinity;
  for (const pad of PADS) nearest = Math.min(nearest, Math.hypot(x - pad.x, z - pad.z) - pad.radius);
  return nearest;
}

/** Distance signée au bord de la falaise : positive sur le plateau, au nord. */
export function cliffDistance(x: number, z: number): { distance: number; softness: number } {
  let best = Infinity;
  let sign = 1;
  let softness = 1;
  for (let i = 0; i < CLIFF_LINE.length - 1; i++) {
    const [ax, az, aSoft] = CLIFF_LINE[i]!;
    const [bx, bz, bSoft] = CLIFF_LINE[i + 1]!;
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const ox = x - (ax + dx * t);
    const oz = z - (az + dz * t);
    const d = Math.hypot(ox, oz);
    if (d < best) {
      best = d;
      sign = dx * oz - dz * ox < 0 ? 1 : -1;
      softness = lerp(aSoft, bSoft, t);
    }
  }
  return { distance: best * sign, softness };
}

