import { Color, ShapeUtils, Vector2 } from 'three';
import type { Point2 } from '../../types';
import { PAPER } from '../../lib/palette';
import type { SheetMesh, Vec3 } from './sheetMesh';

export type Point3 = Point2 & { y: number };

/** Point d'une ligne avec sa perpendiculaire unitaire, à droite dans le sens de la marche. */
export interface Station extends Point3 {
  nx: number;
  nz: number;
}

export function stationsOf(points: Point3[]): Station[] {
  return points.map((point, i) => {
    const next = points[Math.min(i + 1, points.length - 1)]!;
    const previous = points[Math.max(i - 1, 0)]!;
    const length = Math.hypot(next.x - previous.x, next.z - previous.z) || 1;
    return { x: point.x, y: point.y, z: point.z, nx: -(next.z - previous.z) / length, nz: (next.x - previous.x) / length };
  });
}

export const beside = ({ x, y, z, nx, nz }: Station, side: number, lift = 0): Vec3 => [x + nx * side, y + lift, z + nz * side];

type Side = number | ((index: number) => number);
const valueAt = (side: Side, index: number) => (typeof side === 'number' ? side : side(index));

/** Bande de papier à plat entre deux décalages, `from` < `to`. */
export function layRibbon(mesh: SheetMesh, line: Station[], from: Side, to: Side, lift: number, color: Color | ((index: number) => Color)): void {
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i]!;
    const q = line[i + 1]!;
    mesh.quad(
      beside(p, valueAt(from, i), lift),
      beside(p, valueAt(to, i), lift),
      beside(q, valueAt(to, i + 1), lift),
      beside(q, valueAt(from, i + 1), lift),
      typeof color === 'function' ? color(i) : color,
    );
  }
}

/** Repère d'une planche : abscisse, hauteur et profondeur vers le monde. */
export type Frame = (along: number, up: number, depth: number) => Vec3;

const EDGE = new Color(PAPER.tranche);

/** Planche découpée, contour en sens direct dans le plan (abscisse, hauteur), tranche kraft. */
export function addBoard(mesh: SheetMesh, outline: Array<[number, number]>, frame: Frame, thickness: number, color: Color, holes: Array<Array<[number, number]>> = []): void {
  const contour = outline.map(([u, v]) => new Vector2(u, v));
  const cuts = holes.map((hole) => hole.map(([u, v]) => new Vector2(u, v)));
  const all = [outline, ...holes].flat();
  const triangles = ShapeUtils.triangulateShape(contour, cuts) as Array<[number, number, number]>;
  const half = thickness / 2;
  for (const facing of [1, -1]) {
    const ids = all.map(([u, v]) => {
      const front = frame(u, v, half);
      const back = frame(u, v, -half);
      const n = front.map((value, k) => ((value - back[k]!) / thickness) * facing) as [number, number, number];
      return mesh.vertex(...(facing > 0 ? front : back), ...n, color);
    });
    for (const [a, b, c] of triangles) mesh.triangle(ids[a]!, ids[facing > 0 ? b : c]!, ids[facing > 0 ? c : b]!);
  }
  for (const loop of [outline, ...holes.map((hole) => [...hole].reverse())]) {
    loop.forEach(([u, v], i) => {
      const [s, t] = loop[(i + 1) % loop.length]!;
      mesh.quad(frame(u, v, -half), frame(s, t, -half), frame(s, t, half), frame(u, v, half), EDGE);
    });
  }
}
