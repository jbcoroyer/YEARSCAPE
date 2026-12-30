import { Color, type BufferGeometry } from 'three';
import { WORLD } from '../../lib/geography';
import { lerp } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { cutTile, edgeGrid, forEachTile, tileBounds } from './contours';
import { fillPiece } from './plates';
import { SheetMesh } from './sheetMesh';

/** Cartons du socle, de haut en bas : épaisseur, débord et teinte. */
const BOARDS: Array<{ thickness: number; overhang: number; color: Color }> = [
  { thickness: 0.9, overhang: 0.1, color: new Color(PAPER.carton) },
  { thickness: 0.9, overhang: 0.35, color: new Color(PAPER.tranche) },
  { thickness: 0.8, overhang: 0.05, color: new Color(PAPER.kraft) },
  { thickness: 1, overhang: 0.4, color: new Color(PAPER.carton) },
  { thickness: 0.5, overhang: 0.15, color: new Color(PAPER.beige) },
  { thickness: 1, overhang: 1.1, color: new Color(PAPER.kraft) },
];
const TOP = -0.9;

export function addBase(mesh: SheetMesh): void {
  mesh.bare = 1;
  let top = TOP;
  for (const { thickness, overhang, color } of BOARDS) {
    const bottom = top - thickness;
    const y = top;
    const field = edgeGrid.map((distance) => distance + overhang);
    forEachTile((tile) => {
      const [min, max] = tileBounds(field, tile);
      if (max < 0 || min > 0) return;
      const { pieces, cuts } = cutTile(field, tile, 0.12);
      for (const piece of pieces) fillPiece(mesh, piece, () => y, () => color);
      for (const cut of cuts) {
        for (let i = 0; i < cut.length - 1; i++) {
          const p = cut[i]!;
          const q = cut[i + 1]!;
          mesh.quad([p.x, bottom, p.z], [p.x, y, p.z], [q.x, y, q.z], [q.x, bottom, q.z], color);
        }
      }
    });
    top = bottom;
  }
  mesh.bare = 0;
}

/**
 * Ombre douce de la maquette sur la table, en dégradé opaque : sa teinte de
 * bord est celle de la table. Elle s'étire vers le nord-est, à l'opposé du soleil.
 */
export function buildTableShadow(): BufferGeometry {
  const mesh = new SheetMesh();
  const table = new Color(PAPER.creme);
  const shade = table.clone().lerp(new Color('#5A5440'), 0.34);
  const corner = 16;
  const rings = [-3, 1, 4, 8, 13, 19, 27, 36];
  const count = 72;
  const ring = (spread: number) =>
    Array.from({ length: count + 1 }, (_, i): [number, number, number] => {
      // Décalé d'un demi-pas : aucun point ne tombe entre deux coins.
      const angle = (((i % count) + 0.5) / count) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const reach = Math.max(0, spread);
      const stretch = 1 + 0.45 * (cos * 0.64 - sin * 0.77);
      const radius = corner + Math.min(spread, 0) + reach * stretch;
      return [Math.sign(cos) * (WORLD.halfX - corner) + cos * radius, WORLD.baseY + 0.03, Math.sign(sin) * (WORLD.halfZ - corner) + sin * radius];
    });
  const tone = (spread: number) => {
    const t = Math.min(1, Math.max(0, spread) / rings[rings.length - 1]!);
    return shade.clone().lerp(table, lerp(t, 1 - (1 - t) ** 3, 0.8));
  };
  for (let k = 0; k < rings.length - 1; k++) {
    const inner = ring(rings[k]!);
    const outer = ring(rings[k + 1]!);
    for (let i = 0; i < count; i++) {
      mesh.quad(inner[i]!, inner[i + 1]!, outer[i + 1]!, outer[i]!, tone(rings[k]!), tone(rings[k + 1]!));
    }
  }
  return mesh.build();
}
