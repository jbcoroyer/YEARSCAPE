import { Color, type BufferGeometry } from 'three';
import { TRACKS, terrainHeight, waterSurface, type TrackPoint } from '../../lib/geography';
import { clamp, lerp } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { addBoard, beside, layRibbon, stationsOf, type Frame, type Station } from './ribbon';
import { SheetMesh } from './sheetMesh';

const FACE = new Color(PAPER.kraft);
const DECK = new Color(PAPER.beige);
const UNDER = new Color(PAPER.cartonFonce);
const DECK_DROP = 0.12;
const DECK_THICKNESS = 0.4;
const RAIL_HEIGHT = 1.05;
const SHEET = 0.24;

/** Suites de points au-dessus de l'eau, prolongées d'un mètre sur chaque rive. */
function bridgeRuns(points: TrackPoint[]): TrackPoint[][] {
  const runs: TrackPoint[][] = [];
  let start = -1;
  points.forEach((point, i) => {
    if (point.bridge && start < 0) start = i;
    if (start < 0 || (point.bridge && i < points.length - 1)) return;
    runs.push(points.slice(Math.max(0, start - 2), i + 2));
    start = -1;
  });
  return runs;
}

/** Repère qui suit la courbe du tablier : `up` se compte depuis la chaussée. */
function alongDeck(line: Station[], step: number, side: number): Frame {
  return (along, up, depth) => {
    const at = clamp(along / step, 0, line.length - 1.0001);
    const i = Math.floor(at);
    const a = beside(line[i]!, side + depth, up);
    const b = beside(line[i + 1]!, side + depth, up);
    return [lerp(a[0], b[0], at - i), lerp(a[1], b[1], at - i), lerp(a[2], b[2], at - i)];
  };
}

function addBridge(mesh: SheetMesh, points: TrackPoint[], halfWidth: number): void {
  const line = stationsOf(points);
  const step = 0.5;
  const length = (points.length - 1) * step;
  const half = halfWidth + 0.6;
  const middle = points[Math.floor(points.length / 2)]!;
  const water = waterSurface(middle.x, middle.z) - middle.y;

  layRibbon(mesh, line, -half, half, -DECK_DROP, DECK);
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i]!;
    const q = line[i + 1]!;
    const low = -DECK_DROP - DECK_THICKNESS;
    mesh.quad(beside(p, -half, low), beside(q, -half, low), beside(q, half, low), beside(p, half, low), UNDER);
  }

  // Une seule feuille par côté : arches en bas, garde-corps ajouré en haut.
  const arches = length > 9 ? 2 : 1;
  const abutment = 1.2;
  const pier = 0.8;
  const span = (length - abutment * 2 - pier * (arches - 1)) / arches;
  const crown = -DECK_DROP - DECK_THICKNESS - 0.22;
  const spring = Math.max(water + 0.15, crown - span * 0.6);
  const foot = water - 1.2;
  for (const side of [half, -half]) {
    const ends = [0, line.length - 1].map((i) => {
      const [x, y, z] = beside(line[i]!, side);
      return Math.min(foot, terrainHeight(x, z) - y - 0.3);
    });
    const outline: Array<[number, number]> = [[0, ends[0]!]];
    for (let k = 0; k < arches; k++) {
      const from = abutment + k * (span + pier);
      outline.push([from, k === 0 ? ends[0]! : foot]);
      for (let j = 0; j <= 8; j++) {
        const angle = Math.PI * (1 - j / 8);
        outline.push([from + (span / 2) * (1 + Math.cos(angle)), spring + (crown - spring) * Math.sin(angle)]);
      }
      outline.push([from + span, k === arches - 1 ? ends[1]! : foot]);
    }
    outline.push([length, ends[1]!], [length, RAIL_HEIGHT], [0, RAIL_HEIGHT]);

    const bays = Math.max(3, Math.round((length - 0.4) / 1.15));
    const bay = (length - 0.4) / bays;
    const holes = Array.from({ length: bays }, (_, k): Array<[number, number]> => {
      const a = 0.2 + k * bay + 0.11;
      const b = a + bay - 0.22;
      return [[a, 0.2], [a, RAIL_HEIGHT - 0.2], [b, RAIL_HEIGHT - 0.2], [b, 0.2]];
    });
    const frame = alongDeck(line, step, side);
    addBoard(mesh, outline, frame, SHEET, FACE, holes);
    for (const at of [0.25, length - 0.25]) {
      addBoard(mesh, [[at - 0.25, -0.5], [at + 0.25, -0.5], [at + 0.25, 1.35], [at, 1.55], [at - 0.25, 1.35]], frame, 0.5, FACE);
    }
  }
}

export function buildBridges(): BufferGeometry {
  const mesh = new SheetMesh();
  mesh.bare = 0.8;
  for (const track of TRACKS) for (const run of bridgeRuns(track.points)) addBridge(mesh, run, track.halfWidth);
  return mesh.build();
}
