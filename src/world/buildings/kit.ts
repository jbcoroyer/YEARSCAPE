import { BufferGeometry, Color, Euler, Float32BufferAttribute, Quaternion, ShapeGeometry, ShapeUtils, Vector3, type Shape } from 'three';
import { createRandom, noise2, TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { PaperBuilder, polygon, rect, type Placement } from '../../lib/paperBuilder';

export type Vec3 = [number, number, number];
export type Profile = Array<[number, number]>;

/** Mélange de deux papiers de la palette : ombres dessinées, encres diluées, teintes voisines. */
export const mix = (a: string, b: string, t: number): string => `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
/** Trait d'encre à 35 % sur un papier donné. */
export const ink = (color: string, strength = 0.35): string => mix(color, PAPER.encre, strength);

export const GLASS = mix(PAPER.eau, PAPER.encre, 0.42);
const EDGE = new Color(PAPER.tranche);

const triangles = (positions: number[], faces: number): BufferGeometry => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.addGroup(0, faces * 3, 0);
  geometry.addGroup(faces * 3, positions.length / 3 - faces * 3, 1);
  return geometry;
};

const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): number[] => [...a, ...b, ...c, ...a, ...c, ...d];

/** Feuille collée : une face et quatre tranches. Le dos, invisible, n'est pas construit. */
const PANEL = triangles(
  [
    ...quad([-0.5, 0, 1], [0.5, 0, 1], [0.5, 1, 1], [-0.5, 1, 1]),
    ...quad([0.5, 0, 1], [0.5, 0, 0], [0.5, 1, 0], [0.5, 1, 1]),
    ...quad([-0.5, 0, 0], [-0.5, 0, 1], [-0.5, 1, 1], [-0.5, 1, 0]),
    ...quad([-0.5, 1, 1], [0.5, 1, 1], [0.5, 1, 0], [-0.5, 1, 0]),
    ...quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 1], [-0.5, 0, 1]),
  ],
  2,
);
const MARK = triangles(quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0]), 2);
/** Baguette carrée le long de +Z, sans bouts. */
const STICK = triangles(
  [
    ...quad([-0.5, 0.5, 0], [-0.5, 0.5, 1], [0.5, 0.5, 1], [0.5, 0.5, 0]),
    ...quad([0.5, -0.5, 0], [0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, -0.5, 1]),
    ...quad([-0.5, -0.5, 1], [-0.5, 0.5, 1], [-0.5, 0.5, 0], [-0.5, -0.5, 0]),
    ...quad([0.5, -0.5, 0], [0.5, -0.5, 1], [-0.5, -0.5, 1], [-0.5, -0.5, 0]),
  ],
  8,
);
const FORWARD = new Vector3(0, 0, 1);

export interface WindowOptions {
  w?: number;
  h?: number;
  lit?: boolean;
  frame?: string;
  /** Couleur des volets ; l'un d'eux reste entrouvert si `ajar`. */
  shutters?: string;
  ajar?: boolean;
}

/**
 * Modules communs à toutes les maquettes. Une façade se dessine dans le plan XY,
 * tournée vers +Z ; tout ce qui est « collé » y ajoute une épaisseur vers +Z.
 */
export class Kit extends PaperBuilder {
  /** Feuille rectangulaire collée sur un fond : base centrée, dos à z = 0. */
  panel(w: number, h: number, depth: number, color: string, { p, r }: Placement = {}): this {
    const face = new Color(color);
    return this.add(PANEL, { p, r, s: [w, h, depth] }, (group) => (group === 0 ? face : EDGE));
  }

  /** Aplat sans épaisseur : vitre, trait d'encre, tuile suggérée. */
  mark(w: number, h: number, color: string, { p, r }: Placement = {}): this {
    const face = new Color(color);
    return this.add(MARK, { p, r, s: [w, h, 1] }, () => face);
  }

  /** Feuille découpée collée sur un fond : une face vers +Z et ses tranches, sans dos. */
  relief(shape: Shape, depth: number, color: string, placement: Placement & { edge?: string } = {}): this {
    const outline = shape.getPoints(6);
    if (ShapeUtils.isClockWise(outline)) outline.reverse();
    const sides: number[] = [];
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!;
      if (a.distanceTo(b) > 1e-4) sides.push(...quad([a.x, a.y, 0], [b.x, b.y, 0], [b.x, b.y, depth], [a.x, a.y, depth]));
    });
    const face = new Color(color);
    const edge = placement.edge ? new Color(placement.edge) : EDGE;
    this.add(new ShapeGeometry(shape, 6).translate(0, 0, depth), placement, () => face);
    return this.add(triangles(sides, 0), placement, () => edge);
  }

  /** `relief` posé à plat : la face regarde le ciel. */
  tile(shape: Shape, depth: number, color: string, { p }: Placement = {}): this {
    return this.relief(shape, depth, color, { p, r: [-Math.PI / 2, 0, 0] });
  }

  /** Baguette entre deux points. */
  stick(from: Vec3, to: Vec3, thickness: number, color: string): this {
    const a = new Vector3(...from);
    const direction = new Vector3(...to).sub(a);
    const length = direction.length();
    const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(FORWARD, direction.normalize()));
    const face = new Color(color);
    return this.add(STICK, { p: from, r: [x, y, z], s: [thickness, thickness, length] }, () => face);
  }

  window(x: number, y: number, options: WindowOptions = {}): this {
    const { w = 0.9, h = 1.2, lit = false, frame = PAPER.ivoire, shutters, ajar = false } = options;
    this.panel(w + 0.26, h + 0.26, 0.08, frame, { p: [x, y - 0.13, 0] });
    this.mark(w, h, lit ? PAPER.paille : GLASS, { p: [x, y, 0.12] });
    this.mark(0.08, h, frame, { p: [x, y, 0.16] });
    this.mark(w, 0.08, frame, { p: [x, y + h * 0.56, 0.16] });
    this.panel(w + 0.44, 0.1, 0.24, PAPER.kraft, { p: [x, y - 0.22, 0] });
    if (shutters) {
      const leaf = w * 0.5;
      this.panel(leaf, h + 0.1, 0.08, shutters, { p: [x - w / 2 - 0.13 - leaf / 2, y - 0.05, 0.02] });
      this.at({ p: [x + w / 2 + 0.13, y - 0.05, 0.04], r: [0, ajar ? -0.75 : 0, 0] }, () => {
        this.panel(leaf, h + 0.1, 0.08, shutters, { p: [leaf / 2, 0, 0] });
        this.mark(leaf * 0.6, 0.06, ink(shutters), { p: [leaf / 2, h * 0.7, 0.12] });
      });
      this.mark(leaf * 0.6, 0.06, ink(shutters), { p: [x - w / 2 - 0.13 - leaf / 2, h * 0.7 + y, 0.14] });
    }
    return this;
  }

  door(x: number, color: string, { w = 1.1, h = 2.1, double = false, y = 0 } = {}): this {
    this.panel(w + 0.34, h + 0.2, 0.08, PAPER.ivoire, { p: [x, y, 0] });
    this.panel(w, h, 0.06, color, { p: [x, y, 0.1] });
    if (double) this.mark(0.06, h, ink(color, 0.5), { p: [x, y, 0.2] });
    else this.mark(w * 0.52, h * 0.26, PAPER.paille, { p: [x, y + h * 0.6, 0.2] });
    this.mark(0.1, 0.1, PAPER.paille, { p: [x + w * 0.32, y + h * 0.44, 0.2] });
    this.panel(w + 0.7, 0.18, 0.75, PAPER.beige, { p: [x, y - 0.02, 0] });
    return this;
  }

  /**
   * Toit plié en une bande : `profile` va de gauche à droite, faîtes et égouts
   * compris. Il déborde de `over` aux deux bouts et devant la façade.
   */
  foldedRoof(profile: Profile, depth: number, color: string, options: { over?: number; thickness?: number; seed?: number; tiles?: boolean } = {}): this {
    const { over = 0.45, thickness = 0.26, seed = 1, tiles = true } = options;
    const random = createRandom(seed);
    const long = depth + over * 2;
    for (let i = 0; i < profile.length - 1; i++) {
      const [ax, ay] = profile[i]!;
      const [bx, by] = profile[i + 1]!;
      const before = i === 0 ? over : 0;
      const after = i === profile.length - 2 ? over : 0;
      const length = Math.hypot(bx - ax, by - ay) + before + after;
      const tint = i % 2 === 0 ? color : mix(color, PAPER.encre, 0.07);
      this.at({ p: [ax, ay, 0], r: [0, 0, Math.atan2(by - ay, bx - ax)] }, () => {
        this.slab(rect(length, long, length / 2 - before, -long / 2), thickness, tint);
        if (!tiles || length < 1.6) return;
        const rows = Math.max(1, Math.round(length / 1.5));
        for (let row = 0; row < rows; row++) {
          const x = -before + ((row + 0.6) / rows) * length;
          let z = -long / 2 + 0.4 + random() * 1.2;
          while (z < long / 2 - 1) {
            const dash = 0.7 + random() * 0.9;
            this.mark(0.07, Math.min(dash, long / 2 - z - 0.2), ink(tint, 0.3), { p: [x, thickness + 0.04, z + dash], r: [-Math.PI / 2, 0, 0] });
            z += dash + 0.8 + random() * 2.2;
          }
        }
      });
    }
    return this;
  }

  /**
   * Boîte à murs épais coiffée d'un toit plié. Pignons découpés face à ±Z et posés
   * devant les longs pans : la tranche des façades se voit aux quatre angles.
   */
  shell(profile: Profile, depth: number, wall: string, roof: string, options: { over?: number; seed?: number; tiles?: boolean; base?: string } = {}): this {
    const left = profile[0]!;
    const right = profile[profile.length - 1]!;
    const gable = polygon([[left[0], 0], [right[0], 0], ...[...profile].reverse()]);
    this.relief(gable, 0.22, wall, { p: [0, 0, depth / 2 - 0.22] });
    this.relief(gable, 0.22, wall, { p: [0, 0, -depth / 2 + 0.22], r: [0, Math.PI, 0], s: [-1, 1, 1] });
    const inner = depth - 0.44;
    this.panel(inner, right[1], 0.2, mix(wall, PAPER.encre, 0.05), { p: [right[0] - 0.24, 0, 0], r: [0, Math.PI / 2, 0] });
    this.panel(inner, left[1], 0.2, mix(wall, PAPER.encre, 0.05), { p: [left[0] + 0.24, 0, 0], r: [0, -Math.PI / 2, 0] });
    const width = right[0] - left[0];
    // Le soubassement descend sous le sol : la maquette ne flotte jamais sur une plaque inégale.
    this.box(width + 0.3, 0.95, depth + 0.3, options.base ?? PAPER.roche, { p: [(left[0] + right[0]) / 2, -0.6, 0] });
    return this.foldedRoof(profile, depth, roof, options);
  }

  chimney(x: number, y: number, z: number, height: number, color: string = PAPER.kraft, size = 0.7): this {
    this.box(size, height, size, color, { p: [x, y, z] });
    this.box(size + 0.24, 0.18, size + 0.24, PAPER.ivoire, { p: [x, y + height, z] });
    this.box(size * 0.5, 0.3, size * 0.5, PAPER.carton, { p: [x, y + height + 0.18, z] });
    this.mark(size * 0.6, 0.06, ink(color), { p: [x, y + height * 0.7, z + size / 2 + 0.04] });
    this.mark(size * 0.4, 0.06, ink(color), { p: [x + 0.1, y + height * 0.5, z + size / 2 + 0.04] });
    return this;
  }

  /** Enseigne en drapeau, perpendiculaire à la façade. */
  hangingSign(x: number, y: number, color: string, shape: Shape): this {
    this.stick([x, y + 0.5, 0], [x, y + 0.5, 1.25], 0.09, PAPER.cartonFonce);
    return this.sheet(shape, 0.1, color, { p: [x, y - 0.1, 0.75], r: [0, Math.PI / 2, 0] });
  }

  /** Fanions visibles des deux côtés, le long d'un fil qui pend. */
  garland(from: Vec3, to: Vec3, count: number, sag: number, colors: string[], size = 0.5): this {
    const at = (t: number): Vec3 => [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
      from[2] + (to[2] - from[2]) * t,
    ];
    const yaw = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
    const flag = polygon([[-size * 0.42, 0], [0, -size], [size * 0.42, 0]]);
    const steps = Math.max(3, Math.ceil(count / 2));
    for (let i = 0; i < steps; i++) this.stick(at(i / steps), at((i + 1) / steps), 0.05, PAPER.carton);
    for (let i = 0; i < count; i++) {
      this.twoSided(flag, colors[i % colors.length]!, { p: at((i + 0.5) / count), r: [0, yaw, 0] });
    }
    return this;
  }

  /** Papier fin vu des deux côtés, pour fanions et rubans. */
  twoSided(shape: Shape, color: string, { p, r = [0, 0, 0] }: Placement = {}): this {
    const face = new Color(color);
    const back = new Color(color).multiplyScalar(0.9);
    return this.at({ p, r }, () => {
      this.add(new ShapeGeometry(shape, 4), { p: [0, 0, 0.02] }, () => face);
      this.add(new ShapeGeometry(shape, 4), { p: [0, 0, -0.02], s: [1, 1, -1] }, () => back);
    });
  }

  /** Silhouette humaine en trois couches, sans visage. */
  person(placement: Placement, coat: string, scarf: string): this {
    return this.at(placement, () => {
      this.sheet(polygon([[-0.3, 0], [-0.06, 0], [0, 0.5], [0.06, 0], [0.3, 0], [0.27, 0.8], [0.34, 1.2], [0.18, 1.42], [-0.18, 1.42], [-0.34, 1.2], [-0.27, 0.8]]), 0.1, coat);
      this.sheet(polygon([[-0.2, 1.3], [0.2, 1.3], [0.16, 1.48], [-0.16, 1.48]]), 0.18, scarf);
      this.sheet(polygon(ring(0.2, 7, 1.66)), 0.1, PAPER.beige);
    });
  }

  /** Volume en fuseaux de papier ; `color(gore, row)` permet rayures et bandes. */
  gores(profile: Profile, sides: number, color: (gore: number, row: number) => string, placement: Placement = {}): this {
    return this.at(placement, () => {
      for (let g = 0; g < sides; g++) {
        const a = (g / sides) * TAU;
        const b = ((g + 1) / sides) * TAU;
        for (let row = 0; row < profile.length - 1; row++) {
          const [r0, y0] = profile[row]!;
          const [r1, y1] = profile[row + 1]!;
          const face = new Color(color(g, row));
          const at = (radius: number, y: number, angle: number): Vec3 => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
          const [p, q, s, t] = [at(r0, y0, a), at(r0, y0, b), at(r1, y1, b), at(r1, y1, a)];
          const faces = r1 < 1e-3 ? [...p, ...q, ...s] : r0 < 1e-3 ? [...p, ...s, ...t] : quad(p, q, s, t);
          this.add(triangles(faces, faces.length / 9), {}, () => face);
        }
      }
    });
  }

  /** Termine la maquette : chaque pli est décalé de un à trois centimètres, comme coupé à la main. */
  finish(wobble = 0.035): BufferGeometry {
    const geometry = this.build();
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      if (y < 0.05) continue;
      position.setXYZ(
        i,
        x + noise2(y * 0.45 + 3, z * 0.5 + x * 0.2) * wobble,
        y + noise2(x * 0.4 - 8, z * 0.4 + 5) * wobble,
        z + noise2(x * 0.5 + 17, y * 0.45 - z * 0.2) * wobble,
      );
    }
    return geometry;
  }
}

/** Points d'un polygone régulier, pour têtes, disques et cadrans. */
export function ring(radius: number, sides: number, y = 0, x = 0): Profile {
  return Array.from({ length: sides }, (_, i): [number, number] => {
    const a = ((i + 0.5) / sides) * TAU + Math.PI / 2;
    return [x + Math.cos(a) * radius, y + Math.sin(a) * radius];
  });
}
