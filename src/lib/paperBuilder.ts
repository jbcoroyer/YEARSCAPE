import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Matrix4,
  Path,
  Quaternion,
  Shape,
  Vector3,
} from 'three';
import { createRandom, TAU } from './math';
import { PAPER } from './palette';

export interface Placement {
  /** Position */
  p?: [number, number, number];
  /** Rotation d'Euler */
  r?: [number, number, number];
  s?: number | [number, number, number];
}

interface SheetOptions extends Placement {
  /** Couleur de la tranche. Kraft clair par défaut : ne la changer que pour une raison précise. */
  edge?: string;
}

const EDGE = new Color(PAPER.tranche);

/**
 * Assemble des feuilles, plis et rouleaux de papier en une seule géométrie à
 * couleurs de sommets. Une maquette = un appel de rendu, quel que soit le détail.
 */
export class PaperBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private stack: Matrix4[] = [new Matrix4()];

  /** Exécute `build` dans un repère local. */
  at(placement: Placement, build: () => void): this {
    this.stack.push(this.top().clone().multiply(toMatrix(placement)));
    build();
    this.stack.pop();
    return this;
  }

  private top(): Matrix4 {
    return this.stack[this.stack.length - 1]!;
  }

  /** `colorOf` reçoit le groupe de matériaux (0 = face, 1 = tranche) et la position locale. */
  add(source: BufferGeometry, placement: Placement, colorOf: (group: number, y: number) => Color): this {
    const geometry = source.index ? source.toNonIndexed() : source;
    const matrix = this.top().clone().multiply(toMatrix(placement));
    const position = geometry.getAttribute('position');
    const groups = geometry.groups;
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const normal = new Vector3();
    const flipped = matrix.determinant() < 0;

    for (let i = 0; i < position.count; i += 3) {
      const group = groups.find((g) => i >= g.start && i < g.start + g.count)?.materialIndex ?? 0;
      const ys = [position.getY(i), position.getY(i + 1), position.getY(i + 2)];
      a.fromBufferAttribute(position, i).applyMatrix4(matrix);
      b.fromBufferAttribute(position, i + 1).applyMatrix4(matrix);
      c.fromBufferAttribute(position, i + 2).applyMatrix4(matrix);
      if (flipped) {
        const swap = b.clone();
        b.copy(c);
        c.copy(swap);
        ys.reverse();
      }
      normal.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      [a, b, c].forEach((vertex, k) => {
        this.positions.push(vertex.x, vertex.y, vertex.z);
        this.normals.push(normal.x, normal.y, normal.z);
        const color = colorOf(group, ys[k]!);
        this.colors.push(color.r, color.g, color.b);
      });
    }
    source.dispose();
    if (geometry !== source) geometry.dispose();
    return this;
  }

  /** Feuille découpée, centrée dans son épaisseur, dans le plan XY. */
  sheet(shape: Shape, thickness: number, color: string, options: SheetOptions = {}): this {
    const geometry = new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 8 });
    geometry.translate(0, 0, -thickness / 2);
    const face = new Color(color);
    const edge = options.edge ? new Color(options.edge) : EDGE;
    return this.add(geometry, options, (group) => (group === 0 ? face : edge));
  }

  /** Feuille posée à plat ; le dessous est à y = 0. */
  slab(shape: Shape, thickness: number, color: string, options: SheetOptions = {}): this {
    return this.at(options, () => {
      this.sheet(shape, thickness, color, {
        p: [0, thickness / 2, 0],
        r: [-Math.PI / 2, 0, 0],
        ...(options.edge ? { edge: options.edge } : {}),
      });
    });
  }

  /** Boîte pliée, posée sur y = 0. */
  box(w: number, h: number, d: number, color: string, placement: Placement = {}): this {
    const base = new Color(color);
    const low = base.clone().multiplyScalar(0.86);
    const geometry = new BoxGeometry(w, h, d);
    geometry.clearGroups();
    geometry.translate(0, h / 2, 0);
    return this.add(geometry, placement, (_, y) => (y > h * 0.5 ? base : low));
  }

  /** Papier roulé ou cône plié. `pleats` > 0 alterne les plis comme un accordéon. */
  roll(
    radiusTop: number,
    radiusBottom: number,
    height: number,
    color: string,
    placement: Placement & { sides?: number; open?: boolean; pleats?: number } = {},
  ): this {
    const { sides = 12, open = false, pleats = 0 } = placement;
    const geometry = new CylinderGeometry(radiusTop, radiusBottom, height, sides, 1, open);
    geometry.clearGroups();
    geometry.translate(0, height / 2, 0);
    if (pleats > 0) {
      const position = geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const z = position.getZ(i);
        if (Math.hypot(x, z) < 1e-4) continue;
        const step = Math.round((Math.atan2(z, x) / TAU) * sides);
        const k = step % 2 === 0 ? 1 : 1 - pleats;
        position.setX(i, x * k);
        position.setZ(i, z * k);
      }
    }
    const base = new Color(color);
    const low = base.clone().multiplyScalar(0.8);
    return this.add(geometry, placement, (_, y) => (y > height * 0.5 ? base : low));
  }

  /** Volume « papier alvéolé » : des demi-silhouettes identiques en éventail autour d'un axe. */
  fan(profile: Array<[number, number]>, vanes: number, thickness: number, colors: string[], placement: Placement = {}): this {
    const shape = polygon(profile);
    return this.at(placement, () => {
      for (let i = 0; i < vanes; i++) {
        this.sheet(shape, thickness, colors[i % colors.length]!, { r: [0, (i / vanes) * TAU, 0] });
      }
    });
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}

function toMatrix({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Placement): Matrix4 {
  const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s);
  return new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), scale);
}

// --- Formes de découpe -------------------------------------------------------

export function polygon(points: Array<[number, number]>): Shape {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return shape;
}

export const rect = (w: number, h: number, x = 0, y = 0): Shape =>
  polygon([
    [x - w / 2, y],
    [x + w / 2, y],
    [x + w / 2, y + h],
    [x - w / 2, y + h],
  ]);

export function hole(shape: Shape, w: number, h: number, x: number, y: number, arched = false): Shape {
  const path = new Path();
  path.moveTo(x - w / 2, y);
  path.lineTo(x - w / 2, y + h);
  if (arched) path.absarc(x, y + h, w / 2, Math.PI, 0, true);
  path.lineTo(x + w / 2, y + h);
  path.lineTo(x + w / 2, y);
  path.closePath();
  shape.holes.push(path);
  return shape;
}

export function disc(radius: number, sides = 24): Shape {
  return polygon(
    Array.from({ length: sides }, (_, i): [number, number] => {
      const a = (i / sides) * TAU;
      return [Math.cos(a) * radius, Math.sin(a) * radius];
    }),
  );
}

/** Disque à bord festonné, comme découpé aux ciseaux cranteurs. */
export function scalloped(radius: number, lobes: number, depth = 0.08, detail = 5): Shape {
  const count = lobes * detail;
  return polygon(
    Array.from({ length: count }, (_, i): [number, number] => {
      const a = (i / count) * TAU;
      const r = radius * (1 - depth + depth * Math.abs(Math.sin((a * lobes) / 2)));
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
  );
}

/** Contour organique légèrement irrégulier. */
export function blob(radiusX: number, radiusY: number, seed: number, wobble = 0.1, sides = 20): Shape {
  const random = createRandom(seed);
  const phases = [random() * TAU, random() * TAU, random() * TAU];
  return polygon(
    Array.from({ length: sides }, (_, i): [number, number] => {
      const a = (i / sides) * TAU;
      const k =
        1 +
        wobble *
          (Math.sin(a * 2 + phases[0]!) * 0.5 + Math.sin(a * 3 + phases[1]!) * 0.35 + Math.sin(a * 5 + phases[2]!) * 0.25);
      return [Math.cos(a) * radiusX * k, Math.sin(a) * radiusY * k];
    }),
  );
}

export function star(outer: number, inner: number, points: number): Shape {
  return polygon(
    Array.from({ length: points * 2 }, (_, i): [number, number] => {
      const a = (i / (points * 2)) * TAU + Math.PI / 2;
      const r = i % 2 === 0 ? outer : inner;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
  );
}
