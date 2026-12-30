import { Color, ShapeUtils, Vector2, type BufferGeometry } from 'three';
import { COLUMNS, LAYERS, layerFields, slopeAt } from '../../lib/geography';
import { sampleGrid } from '../../lib/geography/grid';
import type { Point2 } from '../../types';
import { cutTile, forEachTile, tileBounds, type Piece } from './contours';
import { SheetMesh } from './sheetMesh';
import { edgeTint, sheetTint, underTint } from './tint';

/** La plaque la plus basse descend sous l'eau, jusqu'au fond de la maquette. */
const LOWEST = -0.95;
/** Première plaque épaisse : à partir d'elle, le relief porte une ombre. */
const FIRST_THICK = LAYERS.findIndex((layer) => layer.thickness > 1);
const LIP = 1.1;

/** Remplit une pièce découpée, face vers le haut. */
export function fillPiece(mesh: SheetMesh, piece: Piece, height: (p: Point2) => number, tint: (p: Point2) => Color): void {
  const outline = piece.outline.map(({ x, z }) => new Vector2(x, z));
  const holes = piece.holes.map((hole) => hole.map(({ x, z }) => new Vector2(x, z)));
  const vertices = [piece.outline, ...piece.holes].flat().map((p) => mesh.vertex(p.x, height(p), p.z, 0, 1, 0, tint(p)));
  for (const [a, b, c] of ShapeUtils.triangulateShape(outline, holes) as Array<[number, number, number]>) {
    mesh.triangle(vertices[a]!, vertices[c]!, vertices[b]!);
  }
}

function addCut(mesh: SheetMesh, layer: number, line: Point2[]): void {
  const { y, thickness } = LAYERS[layer]!;
  const bottom = layer === 0 ? LOWEST : y - thickness;
  const below = layerFields[layer - 1];
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i]!;
    const q = line[i + 1]!;
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length < 1e-4) continue;
    const x = (p.x + q.x) / 2;
    const z = (p.z + q.z) / 2;
    const slope = slopeAt(x, z);
    const left = edgeTint(p.x, p.z, layer, y);
    const right = edgeTint(q.x, q.z, layer, y);
    mesh.quad([p.x, bottom, p.z], [p.x, y, p.z], [q.x, y, q.z], [q.x, bottom, q.z], left, right);

    // En paroi, une strate peut dépasser celle du dessous : on lui donne un dessous.
    if (!below || slope < 0.6) continue;
    const support = Math.min(sampleGrid(below, p.x, p.z), sampleGrid(below, q.x, q.z), sampleGrid(below, x, z));
    if (support > slope * 0.45) continue;
    const inX = (-(q.z - p.z) / length) * LIP;
    const inZ = ((q.x - p.x) / length) * LIP;
    mesh.quad([p.x, bottom, p.z], [q.x, bottom, q.z], [q.x + inX, bottom, q.z + inZ], [p.x + inX, bottom, p.z + inZ], underTint);
  }
}

/**
 * Empile les plaques de carton de `layerFields`. Le dessus d'une plaque n'est
 * découpé que là où la suivante ne le cache pas entièrement. Les plaques hautes
 * passent en premier dans l'index : le GPU écarte ce qu'elles recouvrent.
 */
export function buildPlates(): { low: BufferGeometry; high: BufferGeometry } {
  const low = new SheetMesh();
  const high = new SheetMesh();
  for (let layer = LAYERS.length - 1; layer >= 0; layer--) {
    const field = layerFields[layer]!;
    const above = layerFields[layer + 1];
    const { y } = LAYERS[layer]!;
    const mesh = layer >= FIRST_THICK ? high : low;
    const tolerance = y < 6.5 ? 0.24 : y < 25 ? 0.3 : 0.42;
    const tints = new Map<number, Color>();
    const tint = ({ x, z }: Point2) => {
      const key = Math.round(x * 50) * COLUMNS * 100 + Math.round(z * 50);
      let color = tints.get(key);
      if (!color) tints.set(key, (color = sheetTint(x, z, layer, y)));
      return color;
    };
    forEachTile((tile) => {
      if (tileBounds(field, tile)[1] < 0) return;
      const { pieces, cuts } = cutTile(field, tile, tolerance);
      for (const cut of cuts) addCut(mesh, layer, cut);
      if (above && tileBounds(above, tile)[0] > 0) return;
      for (const piece of pieces) fillPiece(mesh, piece, () => y, tint);
    });
  }
  return { low: low.build(), high: high.build() };
}
