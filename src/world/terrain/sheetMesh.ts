import { BufferAttribute, BufferGeometry, Color } from 'three';

export type Vec3 = readonly [x: number, y: number, z: number];

/** Accumule des feuilles à facettes nettes dans une seule géométrie indexée. */
export class SheetMesh {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private bares: number[] = [];
  private others: number[] = [];
  private indices: number[] = [];

  /** Part des saisons que le papier ne reçoit pas : 0 pour un pré, 1 pour l'eau. */
  bare = 0;

  get triangles(): number {
    return this.indices.length / 3;
  }

  /** `other` : la tranche pour un dessus de plaque, le dessus pour une tranche. De loin, les deux se fondent. */
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, color: Color, other: Color = color): number {
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.colors.push(color.r, color.g, color.b);
    this.bares.push(this.bare);
    this.others.push(other.r, other.g, other.b);
    return this.positions.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /**
   * Quadrilatère a, b, c, d, face visible dans le sens direct. `end` colore les
   * deux derniers sommets. `other` : teinte de la face voisine, voir `vertex`.
   */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: Color, end: Color = color, other: Color = color, otherEnd: Color = end): void {
    // Normale par les diagonales : juste même quand un côté est réduit à un point.
    const ux = c[0] - a[0];
    const uy = c[1] - a[1];
    const uz = c[2] - a[2];
    const vx = d[0] - b[0];
    const vy = d[1] - b[1];
    const vz = d[2] - b[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) return;
    nx /= length;
    ny /= length;
    nz /= length;
    const first = this.vertex(...a, nx, ny, nz, color, other);
    this.vertex(...b, nx, ny, nz, color, other);
    this.vertex(...c, nx, ny, nz, end, otherEnd);
    this.vertex(...d, nx, ny, nz, end, otherEnd);
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.setAttribute('bare', new BufferAttribute(new Float32Array(this.bares), 1));
    geometry.setAttribute('other', new BufferAttribute(new Float32Array(this.others), 3));
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.indices), 1));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}
