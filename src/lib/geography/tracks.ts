import { DECKS, PATH_STOPS } from '../../data/landscape';
import type { Point2 } from '../../types';
import { clamp, lerp } from '../math';
import { PATH_HALF_WIDTH, ROAD_HALF_WIDTH } from './config';
import { sampleCurve, sampleNearest, smoothValues, TRACK_STEP, type Point3 } from './grid';
import { pathLines, roadField, roadLine, terrainHeight, waterDistance, waterSurface } from './relief';

export interface TrackPoint extends Point2 {
  /** Altitude de la chaussée. */
  y: number;
  /** Distance parcourue depuis le début. */
  s: number;
  /** Vrai au-dessus de l'eau : un pont est nécessaire. */
  bridge: boolean;
}

export interface Track {
  id: string;
  kind: 'road' | 'path';
  halfWidth: number;
  length: number;
  points: TrackPoint[];
}

export interface TrackHit extends Point2 {
  track: Track;
  index: number;
  distance: number;
  y: number;
  bridge: boolean;
}

function createTrack(id: string, kind: Track['kind'], line: Point3[], halfWidth: number): Track {
  // Les culées des ponts dépassent un peu sur la terre ferme.
  const bridge = line.map(({ x, z }) => waterDistance(x, z) < 1.2);
  const crest = line.map((point, i) => {
    const next = line[Math.min(i + 1, line.length - 1)]!;
    const previous = line[Math.max(i - 1, 0)]!;
    const length = Math.hypot(next.x - previous.x, next.z - previous.z) || 1;
    const nx = (-(next.z - previous.z) / length) * halfWidth;
    const nz = ((next.x - previous.x) / length) * halfWidth;
    if (bridge[i]) return point.y;
    // Un chemin arrive à la hauteur exacte de la chaussée qu'il rejoint.
    const roadIndex = kind === 'path' ? sampleNearest(roadField.nearest, point.x, point.z) : -1;
    const road = roadIndex >= 0 ? ROAD.points[roadIndex] : undefined;
    if (road && Math.hypot(road.x - point.x, road.z - point.z) < ROAD_HALF_WIDTH + 0.8) return road.y;
    return Math.max(point.y, ...[-1, -0.5, 0, 0.5, 1].map((side) => terrainHeight(point.x + nx * side, point.z + nz * side)));
  });
  for (let i = 0; i < line.length; i++) {
    if (!bridge[i]) continue;
    let from = i;
    let to = i;
    while (from > 0 && bridge[from]) from--;
    while (to < line.length - 1 && bridge[to]) to++;
    crest[i] = Math.max(lerp(crest[from]!, crest[to]!, (i - from) / Math.max(1, to - from)), waterSurface(line[i]!.x, line[i]!.z) + 1.4);
  }
  // Un maximum glissant suivi d'une moyenne plus étroite reste toujours au-dessus du terrain.
  const reach = kind === 'road' ? 16 : 6;
  const envelope = crest.map((_, i) => Math.max(...crest.slice(Math.max(0, i - reach), i + reach + 1)));
  const smooth = smoothValues(envelope, reach / 2, 2).map((y) => y + (kind === 'road' ? 0.12 : 0.08));
  if (kind === 'path') {
    // L'enveloppe d'un chemin en pente déborde sur la route : on la rabat, sans jamais passer sous le terrain.
    line.forEach((point, i) => {
      const index = bridge[i] ? -1 : sampleNearest(roadField.nearest, point.x, point.z);
      if (index < 0) return;
      const distance = (at: TrackPoint) => Math.hypot(at.x - point.x, at.z - point.z);
      const road = ROAD.points.slice(Math.max(0, index - 3), index + 4).reduce((best, at) => (distance(at) < distance(best) ? at : best));
      if (road.bridge) return;
      const away = distance(road) - ROAD_HALF_WIDTH;
      const ceiling = road.y + Math.max(0, away) * 0.5;
      if (smooth[i]! > ceiling) smooth[i] = away <= 0.2 ? road.y : Math.max(ceiling, crest[i]! + 0.08);
    });
  }
  return {
    id,
    kind,
    halfWidth,
    length: (line.length - 1) * TRACK_STEP,
    points: line.map((point, i) => ({
      x: point.x,
      z: point.z,
      y: smooth[i]!,
      s: i * TRACK_STEP,
      bridge: bridge[i]!,
    })),
  };
}

/** Route principale : le fil de l'année, de janvier à décembre. */
export const ROAD: Track = createTrack('route', 'road', roadLine, ROAD_HALF_WIDTH);

/** Chemins secondaires, un par événement et par site ; `id` reprend celui du lieu desservi. */
export const PATHS: Track[] = pathLines.map(({ id, line }) => {
  const center = line[0]!;
  const stop = PATH_STOPS[id] ?? 0;
  const start = line.findIndex((point) => Math.hypot(point.x - center.x, point.z - center.z) >= stop);
  return createTrack(id, 'path', line.slice(Math.max(0, start)), PATH_HALF_WIDTH);
});

/** Voies dessinées par le terrain : route et chemins, ponts compris. */
export const TRACKS: Track[] = [ROAD, ...PATHS];

const DECK_TRACKS: Track[] = DECKS.map(({ id, start, level, end }) => {
  const bank = terrainHeight(start.x, start.z) + 0.14;
  const flat = waterSurface(end.x, end.z) + 1.3;
  const line = sampleCurve([{ ...start, y: bank }, { ...level, y: flat }, { ...end, y: flat }], TRACK_STEP);
  return {
    id,
    kind: 'path',
    halfWidth: PATH_HALF_WIDTH,
    length: (line.length - 1) * TRACK_STEP,
    points: line.map((point, i) => ({ ...point, s: i * TRACK_STEP, bridge: true })),
  };
});

const BUCKET = 6;
const bucketKey = (x: number, z: number) => Math.floor(x / BUCKET) * 1000 + Math.floor(z / BUCKET);
const buckets = new Map<number, Array<{ track: Track; index: number }>>();
for (const track of [...TRACKS, ...DECK_TRACKS]) {
  track.points.forEach((point, index) => {
    const key = bucketKey(point.x, point.z);
    const bucket = buckets.get(key);
    if (bucket) bucket.push({ track, index });
    else buckets.set(key, [{ track, index }]);
  });
}

/** Voie la plus proche dans un rayon d'environ 6 unités, sinon `null`. */
export function nearestTrack(x: number, z: number, kind?: Track['kind']): TrackHit | null {
  let best: { track: Track; index: number } | null = null;
  let bestDistance = Infinity;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (const entry of buckets.get(bucketKey(x + i * BUCKET, z + j * BUCKET)) ?? []) {
        if (kind && entry.track.kind !== kind) continue;
        const point = entry.track.points[entry.index]!;
        const d = Math.hypot(point.x - x, point.z - z);
        if (d < bestDistance) {
          best = entry;
          bestDistance = d;
        }
      }
    }
  }
  if (!best) return null;

  // Projection sur le segment voisin : l'altitude varie sans à-coups pendant la marche.
  const { points } = best.track;
  const point = points[best.index]!;
  let hit = { x: point.x, z: point.z, y: point.y, distance: bestDistance };
  for (const other of [points[best.index - 1], points[best.index + 1]]) {
    if (!other) continue;
    const dx = other.x - point.x;
    const dz = other.z - point.z;
    const t = clamp(((x - point.x) * dx + (z - point.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const px = point.x + dx * t;
    const pz = point.z + dz * t;
    const d = Math.hypot(px - x, pz - z);
    if (d < hit.distance) hit = { x: px, z: pz, y: lerp(point.y, other.y, t), distance: d };
  }
  return { ...hit, track: best.track, index: best.index, bridge: point.bridge };
}

/** Point de route le plus proche, sans limite de distance. */
export function closestRoadPoint(x: number, z: number): { point: TrackPoint; index: number; heading: number } {
  let index = 0;
  let best = Infinity;
  ROAD.points.forEach((point, i) => {
    const d = (point.x - x) ** 2 + (point.z - z) ** 2;
    if (d < best) {
      best = d;
      index = i;
    }
  });
  const next = ROAD.points[Math.min(index + 1, ROAD.points.length - 1)]!;
  const previous = ROAD.points[Math.max(index - 1, 0)]!;
  return { point: ROAD.points[index]!, index, heading: Math.atan2(next.x - previous.x, next.z - previous.z) };
}

/** Altitude à laquelle marche le promeneur : terrain, route, chemin ou pont. */
export function groundHeight(x: number, z: number): number {
  const terrain = terrainHeight(x, z);
  const hit = nearestTrack(x, z);
  return hit && hit.distance <= hit.track.halfWidth + 0.15 ? Math.max(hit.y, terrain) : terrain;
}

