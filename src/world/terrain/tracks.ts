import { Color } from 'three';
import { PATHS, ROAD, ROAD_HALF_WIDTH, terrainHeight, nearestTrack, type Track, type TrackPoint } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import { beside, layRibbon, stationsOf, type Station } from './ribbon';
import type { SheetMesh } from './sheetMesh';

const EDGE = new Color(PAPER.tranche);
/** Longueur d'une feuille de route : le raccord se devine à un changement de ton. */
const SHEET_LENGTH = 14;
const TONES = [1, 0.978, 1.012, 0.985, 1.005, 0.97];
/** Un point sur trois : des segments francs de 1,5 u, fidèles à l'altitude de marche. */
const STRIDE = 3;

/** Joue de la voie : elle descend jusqu'au terrain, ou reste mince au-dessus de l'eau. */
function addSkirts(mesh: SheetMesh, line: Station[], bridge: boolean[], half: number, thickness: number): void {
  for (const side of [half, -half]) {
    const bottoms = line.map((p, i) => {
      const slim = p.y - thickness;
      if (bridge[i]) return slim;
      const ground = Math.min(...[0, 0.5].map((out) => terrainHeight(p.x + p.nx * (side + Math.sign(side) * out), p.z + p.nz * (side + Math.sign(side) * out))));
      return Math.min(slim, ground - 0.05);
    });
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = side > 0 ? [i, i + 1] : [i + 1, i];
      const p = line[a]!;
      const q = line[b]!;
      mesh.quad(beside(p, side, bottoms[a]! - p.y), beside(q, side, bottoms[b]! - q.y), beside(q, side), beside(p, side), EDGE);
    }
  }
}

function addTrack(mesh: SheetMesh, track: Track, points: TrackPoint[], color: Color): void {
  const kept = points.filter((_, i) => i % STRIDE === 0 || i === points.length - 1);
  if (kept.length < 2) return;
  const line = stationsOf(kept);
  const half = track.halfWidth;
  const tones = TONES.map((tone) => color.clone().multiplyScalar(tone));
  const tone = (i: number) => tones[Math.floor(kept[i]!.s / SHEET_LENGTH) % tones.length]!;
  if (track.kind === 'road') {
    layRibbon(mesh, line, -half, -half + 0.25, 0, EDGE);
    layRibbon(mesh, line, -half + 0.25, half - 0.25, 0, tone);
    layRibbon(mesh, line, half - 0.25, half, 0, EDGE);
  } else {
    layRibbon(mesh, line, -half, half, 0, tone);
  }
  addSkirts(mesh, line, kept.map((p) => p.bridge), half, track.kind === 'road' ? 0.12 : 0.08);
  for (const [station, facing] of [[line[0]!, -1], [line[line.length - 1]!, 1]] as const) {
    mesh.quad(beside(station, half * facing, -0.5), beside(station, -half * facing, -0.5), beside(station, -half * facing), beside(station, half * facing), EDGE);
  }
}

/** Un chemin s'arrête juste sous le bord de la route qu'il rejoint. */
function outsideRoad(points: TrackPoint[]): TrackPoint[] {
  const clear = points.filter(({ x, z }) => (nearestTrack(x, z, 'road')?.distance ?? Infinity) > ROAD_HALF_WIDTH - 0.35);
  return clear.map((point) => {
    const road = nearestTrack(point.x, point.z, 'road');
    return road && road.distance < ROAD_HALF_WIDTH + 0.3 && Math.abs(road.y - point.y) < 0.15 ? { ...point, y: road.y - 0.05 } : point;
  });
}

export function addTracks(mesh: SheetMesh): void {
  // Les voies restent dégagées : neige et feuilles mortes n'y laissent qu'une trace.
  mesh.bare = 0.8;
  addTrack(mesh, ROAD, ROAD.points, new Color(PAPER.route));
  for (const path of PATHS) addTrack(mesh, path, outsideRoad(path.points), new Color(PAPER.beige));
  mesh.bare = 0;
}
