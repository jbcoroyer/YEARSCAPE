import type { Point2 } from '../../types';
import { clamp, lerp, smoothstep } from '../math';
import { GRID, type Waypoint } from './config';

export const COLUMNS = Math.round((GRID.maxX - GRID.minX) / GRID.step) + 1;
export const ROWS = Math.round((GRID.maxZ - GRID.minZ) / GRID.step) + 1;

/** Distance entre deux points d'une voie ou d'un cours d'eau. */
export const TRACK_STEP = 0.5;
const nodeX = (column: number) => GRID.minX + column * GRID.step;
const nodeZ = (row: number) => GRID.minZ + row * GRID.step;

export function createGrid(value: (x: number, z: number, index: number) => number): Float32Array {
  const grid = new Float32Array(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const index = row * COLUMNS + column;
      grid[index] = value(nodeX(column), nodeZ(row), index);
    }
  }
  return grid;
}

export function sampleGrid(grid: Float32Array, x: number, z: number): number {
  const gx = clamp((x - GRID.minX) / GRID.step, 0, COLUMNS - 1.001);
  const gz = clamp((z - GRID.minZ) / GRID.step, 0, ROWS - 1.001);
  const column = Math.floor(gx);
  const row = Math.floor(gz);
  const i = row * COLUMNS + column;
  const u = gx - column;
  return lerp(lerp(grid[i]!, grid[i + 1]!, u), lerp(grid[i + COLUMNS]!, grid[i + COLUMNS + 1]!, u), gz - row);
}

export type Point3 = Point2 & { y: number };

/** Spline de Catmull-Rom, rééchantillonnée à pas constant. L'altitude varie linéairement entre deux points. */
export function sampleCurve(waypoints: Point3[], step: number): Point3[] {
  const dense: Point3[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const p1 = waypoints[i]!;
    const p2 = waypoints[i + 1]!;
    const p0 = waypoints[i - 1] ?? { x: 2 * p1.x - p2.x, z: 2 * p1.z - p2.z };
    const p3 = waypoints[i + 2] ?? { x: 2 * p2.x - p1.x, z: 2 * p2.z - p1.z };
    const segments = 60;
    for (let k = 0; k < segments; k++) {
      const t = k / segments;
      const at = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      dense.push({ x: at(p0.x, p1.x, p2.x, p3.x), z: at(p0.z, p1.z, p2.z, p3.z), y: lerp(p1.y, p2.y, t) });
    }
  }
  dense.push(waypoints[waypoints.length - 1]!);

  const result: Point3[] = [dense[0]!];
  let carry = 0;
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1]!;
    const b = dense[i]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    let at = step - carry;
    while (at <= length) {
      const t = at / length;
      result.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t) });
      at += step;
    }
    carry = length - (at - step);
  }
  return result;
}

export const toPoints = (waypoints: Waypoint[]): Point3[] => waypoints.map(([x, z, y]) => ({ x, z, y }));

export function smoothValues(values: number[], radius: number, passes = 2): number[] {
  let current = values;
  for (let pass = 0; pass < passes; pass++) {
    const source = current;
    current = source.map((_, i) => {
      let sum = 0;
      let count = 0;
      for (let k = Math.max(0, i - radius); k <= Math.min(source.length - 1, i + radius); k++) {
        sum += source[k]!;
        count++;
      }
      return sum / count;
    });
  }
  return current;
}

/** Distance de chaque nœud à une ligne, et indice du point le plus proche, dans la limite de `reach`. */
export function distanceField(points: Point2[], reach: number) {
  const distance = new Float32Array(COLUMNS * ROWS).fill(Infinity);
  const nearest = new Int32Array(COLUMNS * ROWS).fill(-1);
  points.forEach((point, index) => {
    const c0 = Math.max(0, Math.floor((point.x - reach - GRID.minX) / GRID.step));
    const c1 = Math.min(COLUMNS - 1, Math.ceil((point.x + reach - GRID.minX) / GRID.step));
    const r0 = Math.max(0, Math.floor((point.z - reach - GRID.minZ) / GRID.step));
    const r1 = Math.min(ROWS - 1, Math.ceil((point.z + reach - GRID.minZ) / GRID.step));
    for (let row = r0; row <= r1; row++) {
      for (let column = c0; column <= c1; column++) {
        const i = row * COLUMNS + column;
        const dx = nodeX(column) - point.x;
        const dz = nodeZ(row) - point.z;
        // Tri rapide sans racine : la plupart des nœuds sont déjà plus près d'un autre point.
        if (dx * dx + dz * dz > distance[i]! * distance[i]! * 1.0001) continue;
        const d = Math.hypot(dx, dz);
        if (d < distance[i]!) {
          distance[i] = d;
          nearest[i] = index;
        }
      }
    }
  });
  return { distance, nearest };
}

/** Interpolation dans une table `[abscisse, valeur]` triée. */
export function ramp(table: Array<[number, number]>, at: number): number {
  const next = table.findIndex(([key]) => key >= at);
  if (next < 0) return table[table.length - 1]![1];
  if (next === 0) return table[0]![1];
  const [a, va] = table[next - 1]!;
  const [b, vb] = table[next]!;
  return lerp(va, vb, smoothstep(a, b, at));
}


/** Valeur du nœud le plus proche, pour les grilles d'indices qui ne s'interpolent pas. */
export const sampleNearest = (grid: Int32Array, x: number, z: number): number =>
  grid[clamp(Math.round((z - GRID.minZ) / GRID.step), 0, ROWS - 1) * COLUMNS + clamp(Math.round((x - GRID.minX) / GRID.step), 0, COLUMNS - 1)]!;
