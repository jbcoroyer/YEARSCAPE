import { getPreparedWorld } from '../preparedWorld';
import { buildRelief, layerThreshold, type Waterway } from './buildRelief';
import { LAYERS, WATER_Y } from './config';
import { sampleGrid } from './grid';
import { edgeDistance } from './zones';

export { lakeOutline, type Waterway } from './buildRelief';

/** Relief reçu du Web Worker ; calculé sur place dans le Worker lui-même, dans les scripts, ou si le Worker a échoué. */
export const relief = getPreparedWorld()?.relief ?? buildRelief();

export const { roadLine, roadField, pathLines, layerFields, river: RIVER, stream: STREAM } = relief;
export const WATERWAYS: Waterway[] = [RIVER, STREAM];
const { heightGrid, slopeGrid, waterDistanceGrid, waterSurfaceGrid } = relief;

/** Relief continu, avant empilement des plaques. */
export const smoothHeight = (x: number, z: number): number => sampleGrid(heightGrid, x, z);

/** Pente du relief continu : 0 à plat, plus de 1,5 sur une falaise. */
export const slopeAt = (x: number, z: number): number => sampleGrid(slopeGrid, x, z);

/** Indice de la plaque visible, -1 au fond de l'eau ou hors de la maquette. */
export function layerAt(x: number, z: number): number {
  if (edgeDistance(x, z) < 0) return -1;
  const height = smoothHeight(x, z);
  let k = 0;
  while (k < LAYERS.length && layerThreshold(k) <= height) k++;
  // Le décalage des plaques ne dépasse jamais une demi-épaisseur : trois essais suffisent.
  for (let candidate = Math.min(k, LAYERS.length - 1); candidate >= Math.max(0, k - 2); candidate--) {
    if (sampleGrid(layerFields[candidate]!, x, z) >= 0) return candidate;
  }
  return k - 3 >= 0 ? k - 3 : -1;
}

/** Distance signée à l'eau la plus proche, négative dans l'eau. Fiable jusqu'à une quinzaine d'unités. */
export const waterDistance = (x: number, z: number): number => sampleGrid(waterDistanceGrid, x, z);

/** Altitude de la surface de l'eau la plus proche. */
export const waterSurface = (x: number, z: number): number => sampleGrid(waterSurfaceGrid, x, z);

export const isWater = (x: number, z: number): boolean => waterDistance(x, z) < 0;

/** Altitude du terrain seul : dessus de plaque, ou surface de l'eau. Ignore routes et ponts. */
export function terrainHeight(x: number, z: number): number {
  const ground = LAYERS[layerAt(x, z)]?.y ?? WATER_Y;
  return isWater(x, z) ? Math.max(waterSurface(x, z), ground) : ground;
}

/** Altitude la plus basse sous une emprise : un objet posé là ne flotte jamais. */
export function footingHeight(x: number, z: number, radius: number): number {
  let lowest = terrainHeight(x, z);
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * Math.PI * 2;
    lowest = Math.min(lowest, terrainHeight(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius));
  }
  return lowest;
}

