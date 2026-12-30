import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { createRandom, TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { PaperBuilder } from '../../lib/paperBuilder';
import { addPlate, addSheet, chunk, limb, type Outline } from './shapes';

/** Buisson : feuilles bosselées de hauteurs différentes, serrées les unes contre les autres. */
export function bushGeometry(near: boolean): BufferGeometry {
  const builder = new PaperBuilder();
  const sheets: Array<[outline: Outline, color: string, p: [number, number, number], turn: number]> = [
    [[[-1.1, -0.2], [1.05, -0.2], [1.25, 0.5], [0.65, 1.05], [-0.1, 1.38], [-1.2, 0.5]], '#868C5A', [0, 0, -0.16], 0.1],
    [[[-0.95, -0.2], [1.0, -0.2], [1.1, 0.35], [0.5, 1.12], [-0.7, 0.9], [-1.05, 0.3]], '#949B69', [0.16, 0, 0.05], 1.4],
  ];
  if (near) {
    sheets.push(
      [[[-0.7, -0.2], [0.75, -0.2], [0.85, 0.3], [0.4, 0.82], [-0.1, 0.66], [-0.55, 0.76], [-0.85, 0.25]], '#A3AA78', [0.1, 0, 0.4], 0.3],
      [[[-0.75, -0.2], [0.65, -0.2], [0.8, 0.35], [0.25, 0.9], [-0.35, 0.7], [-0.85, 0.3]], '#9BA270', [-0.12, 0, -0.55], -0.2],
      [[[-0.6, -0.2], [0.6, -0.2], [0.7, 0.4], [0.05, 0.98], [-0.65, 0.45]], '#8C9360', [-0.35, 0, 0.1], 0.85],
      [[[-0.4, -0.2], [0.42, -0.2], [0.5, 0.15], [0.05, 0.48], [-0.45, 0.2]], '#B1B78A', [0.45, 0, 0.72], 0.55],
    );
  }
  sheets.forEach(([outline, color, p, turn]) => {
    addSheet(builder, outline, { thickness: 0.1, color, shade: [0.78, 1.08], openBelow: true, single: !near }, { p, r: [0, turn, 0] });
  });
  return builder.build();
}

/** Touffe de lames taillées en pointe, penchées vers l'extérieur. Chaque lame a ses deux faces. */
function blades(count: number, seed: number, height: [number, number], width: number, spread: number, base: string, tip: string): BufferGeometry {
  const random = createRandom(seed);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const low = new Color(base).multiplyScalar(0.85);
  const high = new Color(tip);
  for (let i = 0; i < count; i++) {
    const angle = ((i + random() * 0.6) / count) * TAU;
    const h = height[0] + (height[1] - height[0]) * random();
    const lean = spread * (0.4 + random() * 0.8);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const root = 0.06 + random() * 0.14;
    const at = (radial: number, side: number, y: number) => [cos * radial - sin * side, y, sin * radial + cos * side] as const;
    const left = [at(root, -width / 2, -0.12), low] as const;
    const right = [at(root, width / 2, -0.12), low] as const;
    const top = [at(root + lean, 0, h), high] as const;
    // Normale presque verticale : la lame prend la lumière du pré et s'y fond au lieu de scintiller.
    const tilt = Math.hypot(0.4, 1);
    for (const [vertex, color] of [left, top, right, left, right, top]) {
      positions.push(...vertex);
      normals.push((cos * 0.4) / tilt, 1 / tilt, (sin * 0.4) / tilt);
      colors.push(color.r, color.g, color.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

export const grassGeometry = (): BufferGeometry => blades(7, 4, [0.4, 0.95], 0.16, 0.42, PAPER.olive, '#BDC088');

/** Roseaux : longues lames et deux épis de carton. */
export function reedGeometry(): BufferGeometry {
  const builder = new PaperBuilder();
  const leaves = blades(6, 9, [1.2, 2], 0.15, 0.5, '#6F7D55', '#A9AF78');
  const source = leaves.getAttribute('color');
  let vertex = 0;
  builder.add(leaves, {}, () => new Color().fromBufferAttribute(source, vertex++));
  for (const [x, z, h, turn] of [[0.12, 0.05, 2.15, 0.4], [-0.18, 0.12, 1.75, 1.7]] as const) {
    builder.at({ p: [x, 0, z], r: [0, turn, 0.05] }, () => {
      addSheet(builder, limb(0, -0.1, 0, h, 0.05, 0.04), { thickness: 0.05, color: '#8A9160' });
      addSheet(builder, [[-0.09, h - 0.45], [0.09, h - 0.45], [0.09, h], [-0.09, h]], { thickness: 0.12, color: PAPER.cartonFonce, edge: PAPER.carton });
    });
  }
  return builder.build();
}

/** Petites fleurs de papier crème : trois tiges et leurs corolles à six pans. */
export function flowerGeometry(): BufferGeometry {
  const builder = new PaperBuilder();
  const stems: Array<[x: number, z: number, h: number, color: string]> = [
    [0, 0, 0.72, PAPER.ivoire],
    [0.34, 0.16, 0.52, PAPER.paille],
    [-0.24, 0.3, 0.6, PAPER.ivoire],
    [0.06, -0.36, 0.46, PAPER.ivoire],
  ];
  stems.forEach(([x, z, h, color], i) => {
    builder.at({ p: [x, 0, z], r: [0.16, i * 1.9, 0] }, () => {
      addSheet(builder, limb(0, -0.1, 0, h, 0.045, 0.035), { thickness: 0.03, color: PAPER.olive, single: true, rimless: true });
      // La corolle regarde vers le ciel et un peu vers l'extérieur.
      addSheet(builder, chunk(0.15, 0.15, 7, i + 3, 0.2), { thickness: 0.03, color, single: true, rimless: true }, { p: [0, h, 0.02], r: [-0.95, 0, 0] });
      addSheet(builder, chunk(0.055, 0.055, 4, i + 9, 0.1), { thickness: 0.03, color: PAPER.ocre, single: true, rimless: true }, { p: [0, h + 0.03, 0.045], r: [-0.95, 0, 0] });
    });
  });
  return builder.build();
}

/** Rocher : trois plaques empilées aux contours différents. */
export function rockGeometry(near: boolean): BufferGeometry {
  const builder = new PaperBuilder();
  type Plate = [rx: number, rz: number, y: number, h: number, x: number, z: number, side: string, top: string];
  const base: Plate = [1.15, 0.9, -0.35, 0.72, 0, 0, PAPER.rocheOmbre, PAPER.roche];
  // De loin, les deux plaques du haut n'en font qu'une, de même hauteur.
  const plates: Plate[] = near
    ? [base, [0.95, 0.72, 0.37, 0.34, -0.1, 0.04, PAPER.tranche, '#BEB4A2'], [0.62, 0.48, 0.71, 0.36, 0.1, -0.08, '#A0927B', '#C6BDAC']]
    : [base, [0.8, 0.62, 0.37, 0.66, 0, -0.02, '#B5966A', '#C2B9A7']];
  plates.forEach(([rx, rz, y, h, x, z, side, top], i) => addPlate(builder, chunk(rx, rz, near ? 6 - (i >> 1) : 5, 31 + i * 5, 0.14), y, h, { top, side }, { p: [x, 0, z] }));
  return builder.build();
}
