import { FIELDS } from '../../data/landscape';
import { MONTHS } from '../../data/months';
import type { MonthSector, Point2 } from '../../types';
import { clamp, noise2, smoothstep } from '../math';
import { WALK_MAX_Y } from './config';
import { layerAt, smoothHeight, terrainHeight, waterDistance } from './relief';
import { closestRoadPoint, groundHeight, nearestTrack } from './tracks';
import { cliffDistance, edgeDistance, fieldDistance, padDistance } from './zones';

/**
 * Géographie du monde, sans aucune dépendance au rendu. Tout ce qui pose, dessine
 * ou déplace quelque chose dans le paysage interroge ce module.
 */
export * from './config';
export { COLUMNS, ROWS } from './grid';
export {
  footingHeight, isWater, lakeOutline, layerAt, layerFields, RIVER, slopeAt, smoothHeight, STREAM, terrainHeight, waterDistance,
  waterSurface, WATERWAYS, type Waterway,
} from './relief';
export { closestRoadPoint, groundHeight, nearestTrack, PATHS, ROAD, TRACKS, type Track, type TrackHit, type TrackPoint } from './tracks';
export { cliffDistance, edgeDistance, EVENT_SCALE, eventRadius, fieldDistance, padDistance } from './zones';

/** Vrai si le promeneur peut se tenir là, sans tenir compte des obstacles posés sur le sol. */
export function isWalkable(x: number, z: number): boolean {
  if (edgeDistance(x, z) < 1.5) return false;
  const hit = nearestTrack(x, z);
  if (hit && hit.distance <= hit.track.halfWidth) return true;
  return waterDistance(x, z) > 0.4 && layerAt(x, z) >= 0 && terrainHeight(x, z) <= WALK_MAX_Y;
}

/**
 * Vrai si l'on peut passer d'un point à l'autre en un pas. Une plaque de 0,5 se
 * franchit, une plaque de 1,5 arrête : on la contourne par la route ou un chemin.
 * La règle est symétrique, le promeneur ne peut donc jamais se piéger en descendant.
 */
export function canStep(fromX: number, fromZ: number, toX: number, toZ: number): boolean {
  return isWalkable(toX, toZ) && Math.abs(groundHeight(toX, toZ) - groundHeight(fromX, fromZ)) <= 0.8;
}

/** Vrai si une maquette d'événement peut être posée à cet endroit. */
export function isBuildable(x: number, z: number): boolean {
  return edgeDistance(x, z) > 7 && waterDistance(x, z) > 5 && (nearestTrack(x, z, 'road')?.distance ?? Infinity) > 5.9;
}

export interface MonthSign extends Point2 {
  month: number;
  y: number;
  /** Rotation Y qui tourne la face +Z de la borne vers le visiteur arrivant de janvier. */
  rotation: number;
}

/** Bornes des mois, à 4 unités à droite de l'axe de la route dans le sens de la marche. */
export const MONTH_SIGNS: MonthSign[] = MONTHS.map((sector) => {
  const { point, heading } = closestRoadPoint(sector.x, sector.z);
  const x = point.x - Math.cos(heading) * 4;
  const z = point.z + Math.sin(heading) * 4;
  return { month: sector.month, x, z, y: terrainHeight(x, z), rotation: heading + Math.PI };
});

/** Vrai si l'emplacement est libre pour un élément naturel ou un petit objet de rayon `radius`. */
export function isFree(x: number, z: number, radius: number, options: { fields?: boolean } = {}): boolean {
  if (edgeDistance(x, z) < radius + 0.8 || waterDistance(x, z) < radius + 0.6 || padDistance(x, z) < radius) return false;
  const hit = nearestTrack(x, z);
  if (hit && hit.distance < hit.track.halfWidth + radius + (hit.track.kind === 'road' ? 1 : 0.2)) return false;
  if (options.fields !== true && FIELDS.some((field) => fieldDistance(field, x, z) < radius)) return false;
  return !MONTH_SIGNS.some((sign) => Math.hypot(sign.x - x, sign.z - z) < radius + 3);
}

export function monthAt(x: number, z: number): MonthSector {
  let nearest = MONTHS[0]!;
  let best = Infinity;
  for (const sector of MONTHS) {
    const d = (sector.x - x) ** 2 + (sector.z - z) ** 2;
    if (d < best) {
      best = d;
      nearest = sector;
    }
  }
  return nearest;
}

/**
 * Saison locale : `snow` et `warm` (moissons, automne) dans [0, 1], en transition
 * douce. Une teinte ne traverse jamais la Grande Falaise.
 */
export function seasonAt(x: number, z: number): { snow: number; warm: number } {
  const wobble = noise2(x * 0.05, z * 0.05) * 10;
  const near = (month: number, radius: number) => {
    const sector = MONTHS[month - 1]!;
    return 1 - smoothstep(radius - 12, radius + 13, Math.hypot(x - sector.x, z - sector.z) + wobble);
  };
  const december = near(12, 34);
  const august = near(8, 34);
  const september = near(9, 30);
  // La falaise ne compte que près de ces trois mois : ailleurs, on s'épargne sa distance.
  const plateau = december + august + september > 0 && cliffDistance(x, z).distance > 0 ? 1 : 0;
  return {
    snow: clamp(Math.max(near(1, 28) * 0.5, december * 0.85 * plateau, smoothstep(27, 36, smoothHeight(x, z))), 0, 1),
    warm: clamp(Math.max(august * 0.6 * (1 - plateau), september * 0.25 * (1 - plateau), near(10, 38)), 0, 1),
  };
}
