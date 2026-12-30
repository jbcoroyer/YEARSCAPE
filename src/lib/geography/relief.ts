import { EXTRA_PATHS, FIELDS } from '../../data/landscape';
import type { Point2 } from '../../types';
import { clamp, fbm2, lerp, noise2, smoothstep } from '../math';
import {
  HILLS, LAKES, LAYERS, MOUNTAINS, RIVER_WAYPOINTS, ROAD_WAYPOINTS, STREAM_WAYPOINTS, WALK_MAX_Y, WATER_Y, type Waypoint,
} from './config';
import { COLUMNS, createGrid, distanceField, ramp, ROWS, sampleCurve, sampleGrid, smoothValues, toPoints, TRACK_STEP, type Point3 } from './grid';
import { cliffDistance, edgeDistance, fieldDistance, PADS } from './zones';

/** Cours d'eau : la surface est à `points[i].y`, large de deux fois `halfWidths[i]`. */
export interface Waterway {
  id: string;
  points: Array<Point2 & { y: number; s: number }>;
  halfWidths: number[];
}

// --- Construction du champ de hauteur ----------------------------------------

/** Massif allongé, au sommet décentré vers le nord et flanqué d'épaulements : jamais un cône. */
function mountainHeight(mountain: (typeof MOUNTAINS)[number], ground: number, x: number, z: number): number {
  const { height, radius, angle, shoulders } = mountain;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const warp = noise2(x * 0.07, z * 0.07) * 0.16 + noise2(x * 0.17 + 9, z * 0.17) * 0.07;
  let result = ground;
  for (const [along, across, share, size] of [[0, 0, 1, 1] as const, ...shoulders]) {
    const dx = x - (mountain.x + cos * along - sin * across);
    const dz = z - (mountain.z + sin * along + cos * across);
    const u = (dx * cos + dz * sin) / (radius * 1.2 * size);
    const v = (dz * cos - dx * sin) / (radius * 0.82 * size);
    // Versant sud plus long que le versant nord.
    const d = Math.hypot(u, v < 0 ? v * 1.35 : v) + warp;
    if (d < 1) result = Math.max(result, lerp(ground, height * share, (1 - d) ** 1.2));
  }
  return result;
}

function baseHeight(x: number, z: number): number {
  const wave = fbm2(x * 0.022 + 5, z * 0.022 - 3);
  const plain = 1.5 + wave * 0.9;
  const terrace = ramp([[-150, 9], [-128, 8], [-100, 6.3], [-62, 5.8], [-26, 5], [12, 4], [48, 2.6], [84, 2.2], [146, 3]], x) + wave * 0.9;
  let height = lerp(plain, terrace, 1 - smoothstep(34, 60, z));

  // Gradin sauvage du nord-est, d'où tombe la cascade.
  const ledge = smoothstep(50, 62, x) * smoothstep(54, 59, -z + noise2(x * 0.08, 4) * 2);
  height = lerp(height, 10 + clamp(-z - 58, 0, 40) * 0.18 + wave, ledge);

  const cliff = cliffDistance(x, z);
  const plateau = ramp([[-160, 12.5], [-110, 15], [-78, 17], [-44, 19.6], [-16, 21.6], [12, 23.2]], x) + wave * 0.7;
  const jag = noise2(x * 0.11, z * 0.11) * Math.min(cliff.softness, 3) * 0.8;
  height = lerp(height, Math.max(height, plateau), smoothstep(-cliff.softness, cliff.softness, cliff.distance + jag));

  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z) / (hill.radius * (1 + noise2(x * 0.06, z * 0.06) * 0.18));
    if (d < 1) height = Math.max(height, lerp(height, hill.height, 0.5 + 0.5 * Math.cos(d * Math.PI)));
  }
  for (const mountain of MOUNTAINS) height = Math.max(height, mountainHeight(mountain, height, x, z));
  return Math.max(height, 0.4);
}

export const roadLine = sampleCurve(toPoints(ROAD_WAYPOINTS), TRACK_STEP);
const roadProfile = smoothValues(roadLine.map((point) => point.y), 12);
export const roadField = distanceField(roadLine, 13);

const offRoad = (i: number) => smoothstep(4, 10, roadField.distance[i]!);

const level = createGrid((x, z, i) => {
  const base = baseHeight(x, z);
  const nearest = roadField.nearest[i]!;
  return nearest < 0 ? base : lerp(roadProfile[nearest]!, base, offRoad(i));
});

/** Altitude ramenée au dessus de plaque le plus proche. */
const snap = (y: number): number =>
  LAYERS.reduce((best, layer) => (Math.abs(layer.y - y) < Math.abs(best - y) ? layer.y : best), 0);

const padHeights = PADS.map((pad) => snap(clamp(sampleGrid(level, pad.x, pad.z), 0.5, WALK_MAX_Y - 2)));
const fieldHeights = FIELDS.map((field) => snap(clamp(sampleGrid(level, field.x, field.z), 0.5, 12)));

const padded = createGrid((x, z, i) => {
  let value = level[i]!;
  FIELDS.forEach((field, k) => {
    const weight = 1 - smoothstep(1, 7, fieldDistance(field, x, z));
    if (weight > 0) value = lerp(value, fieldHeights[k]!, weight * offRoad(i));
  });
  PADS.forEach((pad, k) => {
    const d = Math.hypot(x - pad.x, z - pad.z);
    const weight = 1 - smoothstep(pad.radius + 1, pad.radius + 8, d);
    if (weight > 0) value = lerp(value, padHeights[k]!, weight * offRoad(i));
  });
  return value;
});

// Chemins : du centre de chaque plateau au point de route le plus proche, avec une légère courbe.
export const pathLines: Array<{ id: string; line: Point3[] }> = PADS.map((pad, k) => {
  let nearest = roadLine[0]!;
  for (const point of roadLine) {
    if (Math.hypot(point.x - pad.x, point.z - pad.z) < Math.hypot(nearest.x - pad.x, nearest.z - pad.z)) nearest = point;
  }
  const dx = nearest.x - pad.x;
  const dz = nearest.z - pad.z;
  const length = Math.hypot(dx, dz);
  const bend = clamp(length * 0.12, 0, 4) * (k % 2 === 0 ? 1 : -1);
  const end = sampleGrid(level, nearest.x, nearest.z);
  const along = (t: number, side: number): Point3 => ({
    x: pad.x + dx * t - (dz / length) * side,
    z: pad.z + dz * t + (dx / length) * side,
    y: lerp(padHeights[k]!, end, smoothstep(0.15, 1, t)),
  });
  return {
    id: pad.id,
    line: sampleCurve([along(0, 0), along(0.18, bend * 0.6), along(0.4, bend), along(0.7, -bend * 0.4), along(1, 0)], TRACK_STEP),
  };
});
for (const { id, waypoints } of EXTRA_PATHS) {
  const line = sampleCurve(waypoints.map((point) => ({ ...point, y: 0 })), TRACK_STEP);
  const profile = smoothValues(line.map((point) => sampleGrid(padded, point.x, point.z)), 14);
  pathLines.push({ id, line: line.map((point, i) => ({ ...point, y: profile[i]! })) });
}

for (const { line } of pathLines) {
  const { distance, nearest } = distanceField(line, 7);
  for (let i = 0; i < padded.length; i++) {
    if (nearest[i]! < 0) continue;
    padded[i] = lerp(padded[i]!, line[nearest[i]!]!.y, (1 - smoothstep(1.4, 6, distance[i]!)) * offRoad(i));
  }
}

function createWaterway(id: string, waypoints: Waypoint[], halfWidth: (z: number) => number): Waterway {
  const line = sampleCurve(toPoints(waypoints), TRACK_STEP);
  const ys = smoothValues(line.map((point) => point.y), 6);
  return {
    id,
    points: line.map((point, i) => ({ x: point.x, z: point.z, y: ys[i]!, s: i * TRACK_STEP })),
    halfWidths: line.map((point) => halfWidth(point.z)),
  };
}

export const RIVER: Waterway = createWaterway('riviere', RIVER_WAYPOINTS, (z) => lerp(3.5, 5, smoothstep(72, 84, z)));
export const STREAM: Waterway = createWaterway('ruisseau', STREAM_WAYPOINTS, () => 1.25);
export const WATERWAYS: Waterway[] = [RIVER, STREAM];

/** Contour irrégulier d'un lac : rayon relatif dans la direction `angle`. */
export const lakeOutline = (index: number, angle: number): number =>
  1 + noise2(Math.cos(angle) * 1.7 + index * 9 + 7, Math.sin(angle) * 1.7) * 0.16;

const waterDistanceGrid = new Float32Array(COLUMNS * ROWS).fill(1000);
const waterSurfaceGrid = new Float32Array(COLUMNS * ROWS).fill(WATER_Y);
for (const waterway of WATERWAYS) {
  const { distance, nearest } = distanceField(waterway.points, 16);
  for (let i = 0; i < distance.length; i++) {
    if (nearest[i]! < 0) continue;
    const d = distance[i]! - waterway.halfWidths[nearest[i]!]!;
    if (d < waterDistanceGrid[i]!) {
      waterDistanceGrid[i] = d;
      waterSurfaceGrid[i] = waterway.points[nearest[i]!]!.y;
    }
  }
}
LAKES.forEach((lake, index) => {
  createGrid((x, z, i) => {
    const angle = Math.atan2((z - lake.z) / lake.radiusZ, (x - lake.x) / lake.radiusX);
    const r = Math.hypot((x - lake.x) / lake.radiusX, (z - lake.z) / lake.radiusZ);
    const d = (r - lakeOutline(index, angle)) * lake.radiusZ;
    if (d < waterDistanceGrid[i]!) {
      waterDistanceGrid[i] = d;
      if (d < 3) waterSurfaceGrid[i] = WATER_Y;
    }
    return 0;
  });
});

const heightGrid = createGrid((_x, _z, i) => {
  const d = waterDistanceGrid[i]!;
  let value = padded[i]!;
  if (d > 14) return value;
  const surface = waterSurfaceGrid[i]!;
  // La rive dépasse toujours l'eau, puis le lit est creusé sous la surface.
  value = Math.max(value, surface + 0.9 - Math.max(0, d - 2.5) * 0.5);
  return Math.min(value, surface - 1.6 + Math.max(0, d + 0.9) * 2.2);
});

/** Relief local : sert à décaler davantage les plaques là où la pente est forte. */
const slopeGrid = createGrid((x, z) => {
  const h = (dx: number, dz: number) => sampleGrid(heightGrid, x + dx, z + dz);
  return Math.hypot(h(1, 0) - h(-1, 0), h(0, 1) - h(0, -1)) / 2;
});

/** Décalage propre à chaque plaque : deux feuilles voisines ne sont jamais découpées à l'identique. */
const layerWobble = (layer: number, x: number, z: number, slope: number) =>
  noise2(x * 0.16 + layer * 7.3, z * 0.16 - layer * 3.1) * Math.min(slope * 0.45, LAYERS[layer]!.thickness * 0.42);

const layerThreshold = (layer: number): number => LAYERS[layer]!.y - LAYERS[layer]!.thickness * 0.5;

/** Champ d'une plaque : le carton est présent là où la valeur est positive ou nulle. */
export const layerFields: Float32Array[] = LAYERS.map((_, k) =>
  createGrid((x, z, i) =>
    Math.min(heightGrid[i]! + layerWobble(k, x, z, slopeGrid[i]!) - layerThreshold(k), edgeDistance(x, z)),
  ),
);

// --- Interrogation -----------------------------------------------------------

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

