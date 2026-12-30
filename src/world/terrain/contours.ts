import type { Point2 } from '../../types';
import { COLUMNS, edgeDistance, GRID, ROWS } from '../../lib/geography';
import { createGrid } from '../../lib/geography/grid';

/**
 * Découpe des feuilles. Chaque champ est tracé à son contour 0 au pas de 1 u,
 * exactement comme le lit la fonction de hauteur, puis simplifié en segments
 * francs. Le découpage se fait par carreaux : deux carreaux voisins partagent
 * les mêmes points de bord, la feuille reste donc sans fente.
 */
export const TILE = 12;

const nodeX = (column: number) => GRID.minX + column * GRID.step;
const nodeZ = (row: number) => GRID.minZ + row * GRID.step;

export interface Piece {
  outline: Point2[];
  holes: Point2[][];
}

export interface TileCut {
  pieces: Piece[];
  /** Lignes de coupe, papier à gauche dans le plan (x, z). */
  cuts: Point2[][];
}

export interface TileRange {
  c0: number;
  c1: number;
  r0: number;
  r1: number;
}

export function forEachTile(visit: (tile: TileRange) => void): void {
  for (let r0 = 0; r0 < ROWS - 1; r0 += TILE) {
    for (let c0 = 0; c0 < COLUMNS - 1; c0 += TILE) {
      visit({ c0, c1: Math.min(c0 + TILE, COLUMNS - 1), r0, r1: Math.min(r0 + TILE, ROWS - 1) });
    }
  }
}

let edges: Float32Array | undefined;

/** Distance au bord coupé de la maquette, calculée une fois pour toutes les feuilles. */
export const edgeGrid = (): Float32Array => (edges ??= createGrid(edgeDistance));

/** Plus petite et plus grande valeur d'un champ sur un carreau, bords compris. */
export function tileBounds(field: Float32Array, { c0, c1, r0, r1 }: TileRange): [min: number, max: number] {
  let min = Infinity;
  let max = -Infinity;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const value = field[r * COLUMNS + c]!;
      if (value < min) min = value;
      if (value > max) max = value;
    }
  }
  return [min, max];
}

/** Simplification de Douglas-Peucker : les extrémités ne bougent jamais. */
export function simplify<T extends Point2>(points: T[], tolerance: number): T[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [from, to] = stack.pop()!;
    const a = points[from]!;
    const b = points[to]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const squared = dx * dx + dz * dz;
    let worst = -1;
    let distance = tolerance;
    for (let i = from + 1; i < to; i++) {
      const p = points[i]!;
      const t = squared > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / squared)) : 0;
      const d = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
      if (d > distance) {
        distance = d;
        worst = i;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([from, worst], [worst, to]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

function simplifyLoop(points: Point2[], tolerance: number): Point2[] {
  const a = points[0]!;
  let far = 0;
  points.forEach((p, i) => {
    if (Math.hypot(p.x - a.x, p.z - a.z) > Math.hypot(points[far]!.x - a.x, points[far]!.z - a.z)) far = i;
  });
  if (far === 0) return [];
  const first = simplify(points.slice(0, far + 1), tolerance);
  const second = simplify([...points.slice(far), a], tolerance);
  return [...first, ...second.slice(1, -1)];
}

export const signedArea = (loop: Point2[]): number =>
  loop.reduce((sum, p, i) => {
    const q = loop[(i + 1) % loop.length]!;
    return sum + (p.x * q.z - q.x * p.z) / 2;
  }, 0);

export function contains(loop: Point2[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!;
    const b = loop[j]!;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Suite de points d'une ligne de coupe, avec la clé des arêtes de grille traversées. */
interface Chain {
  points: Point2[];
  closed: boolean;
}

function traceChains(field: Float32Array, { c0, c1, r0, r1 }: TileRange): Chain[] {
  const next = new Map<number, number>();
  const ends = new Set<number>();
  const crossing = new Map<number, Point2>();
  const horizontal = (c: number, r: number) => (r * COLUMNS + c) * 2;
  const vertical = (c: number, r: number) => (r * COLUMNS + c) * 2 + 1;
  const cross = (key: number, ca: number, ra: number, cb: number, rb: number): number => {
    if (!crossing.has(key)) {
      const a = field[ra * COLUMNS + ca]!;
      const b = field[rb * COLUMNS + cb]!;
      // Jamais tout à fait sur un nœud : deux coupes ne partagent donc pas de sommet.
      const t = Math.min(0.995, Math.max(0.005, a / (a - b)));
      crossing.set(key, { x: nodeX(ca) + (cb - ca) * t * GRID.step, z: nodeZ(ra) + (rb - ra) * t * GRID.step });
    }
    return key;
  };
  const link = (from: number, to: number) => {
    next.set(from, to);
    ends.add(to);
  };

  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      const a = field[r * COLUMNS + c]! >= 0;
      const b = field[r * COLUMNS + c + 1]! >= 0;
      const d = field[(r + 1) * COLUMNS + c + 1]! >= 0;
      const e = field[(r + 1) * COLUMNS + c]! >= 0;
      if (a === b && b === d && d === e) continue;
      // Parcours direct du carré a, b, d, e : la coupe va d'une sortie du papier à une entrée, papier à gauche.
      const exits: number[] = [];
      const entries: number[] = [];
      const visit = (from: boolean, to: boolean, key: () => number) => {
        if (from && !to) exits.push(key());
        else if (!from && to) entries.push(key());
      };
      visit(a, b, () => cross(horizontal(c, r), c, r, c + 1, r));
      visit(b, d, () => cross(vertical(c + 1, r), c + 1, r, c + 1, r + 1));
      visit(d, e, () => cross(horizontal(c, r + 1), c, r + 1, c + 1, r + 1));
      visit(e, a, () => cross(vertical(c, r), c, r, c, r + 1));
      if (exits.length === 1) {
        link(exits[0]!, entries[0]!);
        continue;
      }
      // Selle : le centre de la maille décide si les deux coins de papier se touchent.
      const middle =
        field[r * COLUMNS + c]! + field[r * COLUMNS + c + 1]! + field[(r + 1) * COLUMNS + c]! + field[(r + 1) * COLUMNS + c + 1]!;
      const straight = a === middle >= 0;
      link(exits[0]!, entries[straight ? 0 : 1]!);
      link(exits[1]!, entries[straight ? 1 : 0]!);
    }
  }

  const chains: Chain[] = [];
  const follow = (start: number, closed: boolean) => {
    const points: Point2[] = [];
    let key: number | undefined = start;
    while (key !== undefined && !(closed && points.length > 0 && key === start)) {
      points.push(crossing.get(key)!);
      const following: number | undefined = next.get(key);
      next.delete(key);
      key = following;
    }
    chains.push({ points, closed });
  };
  for (const start of [...next.keys()]) if (!ends.has(start)) follow(start, false);
  for (const start of [...next.keys()]) if (next.has(start)) follow(start, true);
  return chains;
}

/** Découpe la partie d'une feuille contenue dans un carreau. `min` : plus petite valeur du champ, si elle est connue. */
export function cutTile(field: Float32Array, tile: TileRange, tolerance: number, min = -1): TileCut {
  const x0 = nodeX(tile.c0);
  const x1 = nodeX(tile.c1);
  const z0 = nodeZ(tile.r0);
  const z1 = nodeZ(tile.r1);
  const corners: Point2[] = [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
  if (min >= 0) return { pieces: [{ outline: corners, holes: [] }], cuts: [] };
  const cornerInside = field[tile.r0 * COLUMNS + tile.c0]! >= 0;
  const chains = traceChains(field, tile);
  const width = x1 - x0;
  const depth = z1 - z0;
  const perimeter = 2 * (width + depth);
  const cornerAt = [0, width, width + depth, 2 * width + depth];
  /** Abscisse le long du bord du carreau, dans le sens direct. */
  const along = ({ x, z }: Point2): number => {
    if (Math.abs(z - z0) < 1e-6) return x - x0;
    if (Math.abs(x - x1) < 1e-6) return width + (z - z0);
    if (Math.abs(z - z1) < 1e-6) return width + depth + (x1 - x);
    return 2 * width + depth + (z1 - z);
  };

  const open: Array<{ points: Point2[]; start: number; end: number; used: boolean }> = [];
  const loops: Point2[][] = [];
  for (const chain of chains) {
    if (chain.closed) {
      const loop = simplifyLoop(chain.points, tolerance);
      if (loop.length >= 3 && Math.abs(signedArea(loop)) > 1.2) loops.push(loop);
    } else {
      const points = simplify(chain.points, tolerance);
      open.push({ points, start: along(points[0]!), end: along(points[points.length - 1]!), used: false });
    }
  }

  const pieces: Piece[] = [];
  for (const first of open) {
    if (first.used) continue;
    const outline: Point2[] = [];
    let chain = first;
    do {
      chain.used = true;
      outline.push(...chain.points);
      const from = chain.end;
      const ahead = (value: number) => (value - from + perimeter) % perimeter;
      let following = first;
      let nearest = Infinity;
      for (const candidate of open) {
        const distance = ahead(candidate.start);
        if (distance < nearest) {
          nearest = distance;
          following = candidate;
        }
      }
      cornerAt
        .map((at, i) => ({ distance: ahead(at), corner: corners[i]! }))
        .filter(({ distance }) => distance < nearest)
        .sort((p, q) => p.distance - q.distance)
        .forEach(({ corner }) => outline.push(corner));
      chain = following;
    } while (!chain.used);
    pieces.push({ outline, holes: [] });
  }
  if (open.length === 0 && cornerInside) pieces.push({ outline: corners, holes: [] });
  for (const loop of loops) if (signedArea(loop) > 0) pieces.push({ outline: loop, holes: [] });
  for (const loop of loops) {
    if (signedArea(loop) > 0) continue;
    const { x, z } = loop[0]!;
    pieces.find((piece) => contains(piece.outline, x, z))?.holes.push(loop);
  }
  return { pieces, cuts: [...open.map(({ points }) => points), ...loops.map((loop) => [...loop, loop[0]!])] };
}
