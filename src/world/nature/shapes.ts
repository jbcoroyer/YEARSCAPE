import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom, TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import type { PaperBuilder, Placement } from '../../lib/paperBuilder';

/** Contour découpé, sens antihoraire. */
export type Outline = Array<[number, number]>;

interface CutOptions {
  /** Supprime les tranches tournées vers le sol, invisibles de loin. */
  openBelow?: boolean;
  /** Supprime la face arrière, pour une feuille collée sur une autre. */
  glued?: boolean;
  /** Une seule face au milieu de la tranche : même silhouette, moitié moins de triangles. */
  single?: boolean;
  /** Supprime toute la tranche : la feuille est bordée par d'autres. */
  rimless?: boolean;
  /** Ne garde que la tranche, pour ceinturer un assemblage de feuilles. */
  hollow?: boolean;
}

/** Triangles d'un contour, tous en sens antihoraire. */
function triangulate(contour: Vector2[]): Array<[number, number, number]> {
  return (ShapeUtils.triangulateShape(contour, []) as Array<[number, number, number]>).map(([a, b, c]) => {
    const p = contour[a]!;
    const q = contour[b]!;
    const r = contour[c]!;
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) >= 0 ? [a, b, c] : [a, c, b];
  });
}

/** Feuille épaisse dans le plan XY. Groupe 0 : faces, groupe 1 : tranche. */
export function cutSheet(outline: Outline, thickness: number, { openBelow = false, glued = false, single = false, rimless = false, hollow = false }: CutOptions = {}): BufferGeometry {
  const contour = outline.map(([x, y]) => new Vector2(x, y));
  const half = thickness / 2;
  const positions: number[] = [];
  const push = (index: number, z: number) => positions.push(contour[index]!.x, contour[index]!.y, z);
  for (const [a, b, c] of hollow ? [] : triangulate(contour)) {
    const front = single ? 0 : half;
    push(a, front);
    push(b, front);
    push(c, front);
    if (glued || single) continue;
    push(a, -half);
    push(c, -half);
    push(b, -half);
  }
  const faces = positions.length / 3;
  for (let i = 0; i < contour.length && !rimless; i++) {
    const j = (i + 1) % contour.length;
    const dx = contour[j]!.x - contour[i]!.x;
    const dy = contour[j]!.y - contour[i]!.y;
    if (openBelow && dx > 0.35 * Math.hypot(dx, dy)) continue;
    push(i, half);
    push(i, -half);
    push(j, -half);
    push(i, half);
    push(j, -half);
    push(j, half);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.addGroup(0, faces, 0);
  geometry.addGroup(faces, positions.length / 3 - faces, 1);
  return geometry;
}

const EDGE = new Color(PAPER.tranche);

export interface SheetStyle extends CutOptions {
  thickness: number;
  color: string;
  edge?: string;
  /** Luminosité au bas et au haut de la feuille : le pied d'un feuillage est dans l'ombre. */
  shade?: [bottom: number, top: number];
}

/** Ajoute une feuille découpée, légèrement assombrie vers le bas. */
export function addSheet(builder: PaperBuilder, outline: Outline, style: SheetStyle, placement: Placement = {}): void {
  const { color, edge, thickness, shade = [1, 1] } = style;
  const ys = outline.map(([, y]) => y);
  const low = Math.min(...ys);
  const span = Math.max(...ys) - low || 1;
  const face = new Color(color);
  const rim = edge ? new Color(edge) : EDGE;
  builder.add(cutSheet(outline, thickness, style), placement, (group, y) => {
    if (group === 1) return rim;
    return face.clone().multiplyScalar(shade[0] + (shade[1] - shade[0]) * ((y - low) / span));
  });
}

/** Moitié d'un contour, à droite (`side` = 1) ou à gauche (-1) de l'axe, à partir de `from`. */
export function halfOutline(outline: Outline, side: 1 | -1, from: number): Outline {
  const result: Outline = [];
  outline.forEach(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length]!;
    const inside = x * side >= from;
    if (inside) result.push([x, y]);
    if (inside !== nx * side >= from) {
      const t = (from * side - x) / (nx - x);
      result.push([from * side, y + (ny - y) * t]);
    }
  });
  return result;
}

/** Contour réduit autour de son centre, avec de petites irrégularités de découpe. */
export function shrink(outline: Outline, factor: number, seed: number, wobble = 0.08): Outline {
  const random = createRandom(seed);
  const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const cy = outline.reduce((sum, [, y]) => sum + y, 0) / outline.length;
  return outline.map(([x, y]) => {
    const k = factor * (1 + (random() - 0.5) * 2 * wobble);
    return [cx + (x - cx) * k, cy + (y - cy) * k];
  });
}

/** Polygone irrégulier de `sides` côtés, comme taillé en quelques coups de cutter. */
export function chunk(radiusX: number, radiusY: number, sides: number, seed: number, wobble = 0.14): Outline {
  const random = createRandom(seed);
  const start = random() * TAU;
  return Array.from({ length: sides }, (_, i): [number, number] => {
    const angle = start + ((i + (random() - 0.5) * 0.5) / sides) * TAU;
    const k = 1 + (random() - 0.5) * 2 * wobble;
    return [Math.cos(angle) * radiusX * k, Math.sin(angle) * radiusY * k];
  });
}

/** Bande effilée d'un point à un autre : branche ou racine. */
export function limb(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): Outline {
  const length = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / length / 2;
  const ny = (x1 - x0) / length / 2;
  return [
    [x0 - nx * w0, y0 - ny * w0],
    [x1 - nx * w1, y1 - ny * w1],
    [x1 + nx * w1, y1 + ny * w1],
    [x0 + nx * w0, y0 + ny * w0],
  ];
}

export interface PlateStyle {
  top: string;
  side: string;
  /** Vrai si le dessous se voit : plaque en surplomb. */
  bottom?: boolean;
}

/** Plaque horizontale posée à `y`, sans dessous sauf demande. Contour dans le plan XZ. */
export function addPlate(builder: PaperBuilder, outline: Outline, y: number, thickness: number, style: PlateStyle, placement: Placement = {}): void {
  const contour = outline.map(([x, z]) => new Vector2(x, z));
  const positions: number[] = [];
  const push = (index: number, height: number) => positions.push(contour[index]!.x, height, contour[index]!.y);
  const clockwise = ShapeUtils.area(contour) < 0;
  for (const [a, b, c] of triangulate(contour)) {
    push(a, y + thickness);
    push(c, y + thickness);
    push(b, y + thickness);
    if (!style.bottom) continue;
    push(a, y);
    push(b, y);
    push(c, y);
  }
  const faces = positions.length / 3;
  for (let k = 0; k < contour.length; k++) {
    const next = (k + 1) % contour.length;
    const [i, j] = clockwise ? [next, k] : [k, next];
    push(i, y);
    push(i, y + thickness);
    push(j, y + thickness);
    push(i, y);
    push(j, y + thickness);
    push(j, y);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.addGroup(0, faces, 0);
  geometry.addGroup(faces, positions.length / 3 - faces, 1);
  const top = new Color(style.top);
  const side = new Color(style.side);
  builder.add(geometry, placement, (group) => (group === 0 ? top : side));
}

/**
 * Réunit bois et feuillage en une géométrie, donc un seul appel de rendu.
 * L'attribut `foliage` (1 sur les feuilles, 0 ailleurs) les garde distincts pour le matériau.
 */
export function joinFoliage(wood: PaperBuilder, leaves: PaperBuilder): BufferGeometry {
  const parts = [wood.build(), leaves.build()];
  parts.forEach((part, isLeaf) => {
    const { count } = part.getAttribute('position');
    part.setAttribute('foliage', new Float32BufferAttribute(new Float32Array(count).fill(isLeaf), 1));
  });
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}
