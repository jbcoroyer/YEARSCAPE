import { EXTRA_PATHS, FIELDS } from '../../data/landscape';
import type { Point2 } from '../../types';
import { clamp, createRandom, fbm2, lerp, noise2, smoothstep, TAU } from '../math';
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

/** Graines retenues pour la silhouette, et pour laisser les lieux à leur hauteur. */
const MASSIF_SEEDS = [1427, 2736, 1813, 2285, 246];
const HILL_SEEDS = [7923, 6269, 7020, 7956, 6709, 5684, 6657];

/** Versant d'un relief : direction, longueur, et étagement propre de ses parois. */
interface Facet {
  dx: number;
  dz: number;
  run: number;
  /** Nombre de parois et décalage de la première. */
  steps: number;
  phase: number;
}

function createFacets(random: () => number, count: number, angle: number, radius: number, stretch: number, northCut: number): Facet[] {
  return Array.from({ length: count }, (_, k) => {
    const direction = angle + ((k + (random() - 0.5) * 0.5) / count) * TAU;
    const along = Math.abs(Math.cos(direction - angle));
    // Le versant nord est court : le sommet se décentre vers le nord.
    const north = Math.max(0, -Math.sin(direction)) * northCut;
    const run = radius * lerp(1 / stretch, stretch, along ** 1.5) * (1 - north) * (0.86 + random() * 0.28);
    return { dx: Math.cos(direction), dz: Math.sin(direction), run, steps: 1.7 + random() * 1.3, phase: random() };
  });
}

/** Escalier adouci : `sharpness` 0 donne une pente régulière, 1 des parois séparées par des replats. */
function stairs(t: number, { steps, phase }: Facet, sharpness: number): number {
  const climb = (at: number) => {
    const level = Math.floor(at);
    return lerp(at, level + smoothstep(0.32, 0.68, at - level), sharpness);
  };
  const base = climb(phase);
  return (climb(t * steps + phase) - base) / (climb(steps + phase) - base);
}

/**
 * Relief taillé à facettes, dans [0, 1]. Les parois ne tombent pas à la même
 * hauteur d'un versant à l'autre : les contours ne sont donc jamais concentriques.
 */
function carve(facets: Facet[], dx: number, dz: number, sharpness: number): number {
  let lowest = 1;
  for (const facet of facets) {
    const t = 1 - (dx * facet.dx + dz * facet.dz) / facet.run;
    if (t <= 0) return 0;
    if (t < 1) lowest = Math.min(lowest, stairs(t, facet, sharpness));
  }
  return lowest;
}

/** Nombre de crans de glissement entre le pied et le sommet d'un relief. */
const SLIDES = 8;

/** Trajet du centre des plaques, du pied au sommet : vers un bout de l'axe et vers le nord. */
function createSlides(random: () => number, angle: number, along: number, north: number): Point2[] {
  const slides: Point2[] = [{ x: 0, z: 0 }];
  const side = random() < 0.5 ? -1 : 1;
  for (let k = 1; k <= SLIDES; k++) {
    const u = side * (k === 3 ? -0.4 : 1) * along * (0.6 + random() * 0.8);
    const v = north * (0.6 + random() * 0.8);
    const previous = slides[k - 1]!;
    slides.push({ x: previous.x + Math.cos(angle) * u, z: previous.z + Math.sin(angle) * u - v });
  }
  return slides;
}

/** Part de hauteur la plus élevée dont la plaque, une fois glissée, recouvre encore le point. */
function carveSliding(facets: Facet[], slides: Point2[], dx: number, dz: number, sharpness: number): number {
  const samples = SLIDES * 3;
  let above = 0;
  for (let i = samples; i >= 0; i--) {
    const level = i / samples;
    const k = Math.min(SLIDES - 1, Math.floor(i / 3));
    const t = i / 3 - k;
    const slideX = lerp(slides[k]!.x, slides[k + 1]!.x, t);
    const slideZ = lerp(slides[k]!.z, slides[k + 1]!.z, t);
    const margin = carve(facets, dx - slideX, dz - slideZ, sharpness) - level;
    if (margin >= 0) {
      // Interpolation avec le niveau du dessus, pour garder un champ continu.
      return i === samples ? 1 : level + (margin / Math.max(margin - above, 1e-6)) / samples;
    }
    above = margin;
  }
  return 0;
}

const massifs = MOUNTAINS.map((mountain, m) => {
  const random = createRandom(MASSIF_SEEDS[m]!);
  const cos = Math.cos(mountain.angle);
  const sin = Math.sin(mountain.angle);
  return {
    height: mountain.height,
    slides: createSlides(random, mountain.angle, 1.5, 1.2),
    peaks: [[0, 0, 1, 1] as const, ...mountain.shoulders].map(([along, across, share, size], k) => ({
      x: mountain.x + cos * along - sin * across,
      z: mountain.z + sin * along + cos * across,
      share,
      // Au-delà, le relief est nul : plus long versant possible, angle des facettes, puis glissement des plaques.
      reach: mountain.radius * size * 1.15 * 1.38 * 1.14 * 1.3 + 30,
      facets: createFacets(random, k === 0 ? 7 : 6, mountain.angle + (k === 0 ? 0 : 0.3 - random() * 0.6), mountain.radius * size * 1.15, k === 0 ? 1.38 : 1.2, 0.34),
    })),
  };
});

function mountainHeight({ height, slides, peaks }: (typeof massifs)[number], ground: number, x: number, z: number): number {
  const wx = x + noise2(x * 0.09, z * 0.09) * 3 + noise2(x * 0.23 + 9, z * 0.23) * 1.1;
  const wz = z + noise2(x * 0.09 + 40, z * 0.09) * 3;
  let result = ground;
  for (const peak of peaks) {
    if (Math.hypot(wx - peak.x, wz - peak.z) > peak.reach) continue;
    const share = carveSliding(peak.facets, slides, wx - peak.x, wz - peak.z, 0.8) ** 1.15;
    // Le sommet est coupé à plat : une vraie plaque, pas une tourelle.
    if (share > 0) result = Math.max(result, Math.min(lerp(ground, height * peak.share * 1.2, share), height * peak.share));
  }
  return result;
}

const hills = HILLS.map((hill, k) => {
  const random = createRandom(HILL_SEEDS[k]!);
  const angle = 0.35 + k * 1.1;
  const slides = createSlides(random, angle, 0.5, 0.35);
  // Le sommet reste au centre annoncé, où passent chemins et points de vue ; c'est le pied qui s'étale au sud.
  const top = slides[SLIDES]!;
  return {
    ...hill,
    slides: slides.map(({ x, z }) => ({ x: x - top.x, z: z - top.z })),
    facets: createFacets(random, 8, angle, hill.radius * 1.08, 1.22, 0.08),
  };
});

function hillShare({ x: hillX, z: hillZ, facets, slides }: (typeof hills)[number], x: number, z: number): number {
  const wx = x + noise2(x * 0.08, z * 0.08) * 3;
  const wz = z + noise2(x * 0.08 + 30, z * 0.08) * 3;
  if (Math.hypot(wx - hillX, wz - hillZ) > 48) return 0;
  return carveSliding(facets, slides, wx - hillX, wz - hillZ, 0.35);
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

  for (const hill of hills) {
    const share = hillShare(hill, x, z);
    if (share > 0) height = Math.max(height, Math.min(lerp(height, hill.height * 1.1, smoothstep(0, 1, share)), hill.height));
  }
  for (const massif of massifs) height = Math.max(height, mountainHeight(massif, height, x, z));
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

const layerThreshold = (layer: number): number => LAYERS[layer]!.y - LAYERS[layer]!.thickness * 0.5;

/** Relief local : sert à décaler davantage les plaques là où la pente est forte. */
const slopeGrid = createGrid((x, z) => {
  const h = (dx: number, dz: number) => sampleGrid(heightGrid, x + dx, z + dz);
  return Math.hypot(h(1, 0) - h(-1, 0), h(0, 1) - h(0, -1)) / 2;
});

/** Décalage propre à chaque plaque : deux feuilles voisines ne sont jamais découpées à l'identique. */
const layerWobble = (layer: number, x: number, z: number, slope: number) =>
  noise2(x * 0.16 + layer * 7.3, z * 0.16 - layer * 3.1) * Math.min(slope * 0.45, LAYERS[layer]!.thickness * 0.42);

/** Champ d'une plaque : le carton est présent là où la valeur est positive ou nulle. */
export const layerFields: Float32Array[] = LAYERS.map((_, k) =>
  createGrid((x, z, i) =>
    Math.min(heightGrid[i]! + layerWobble(k, x, z, slopeGrid[i]!) - layerThreshold(k), edgeDistance(x, z)),
  ),
);

/** Aire, en u², sous laquelle un morceau de plaque isolé en montagne n'est qu'un éclat de carton. */
const SPLINTER_AREA = 40;

/** Retire d'une plaque découpée ses morceaux isolés trop petits. */
function shaveSplinters(field: Float32Array): void {
  const seen = new Uint8Array(field.length);
  for (let start = 0; start < field.length; start++) {
    if (seen[start] || field[start]! < 0) continue;
    const island = [start];
    seen[start] = 1;
    for (let i = 0; i < island.length; i++) {
      for (const next of [island[i]! - 1, island[i]! + 1, island[i]! - COLUMNS, island[i]! + COLUMNS]) {
        if (seen[next] || !(field[next]! >= 0)) continue;
        seen[next] = 1;
        island.push(next);
      }
    }
    if (island.length < SPLINTER_AREA) for (const i of island) field[i] = -0.7;
  }
}
LAYERS.forEach((layer, k) => {
  if (layer.y > WALK_MAX_Y) shaveSplinters(layerFields[k]!);
});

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

