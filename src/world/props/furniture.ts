import { createRandom } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { disc, polygon, rect } from '../../lib/paperBuilder';
import { ink, mix, type Kit } from '../buildings/kit';

/** Banc de 1,8 u, assis face à +Z. */
export function bench(kit: Kit, color: string = PAPER.kraft): void {
  for (const x of [-0.7, 0.7]) kit.sheet(polygon([[-0.3, 0], [-0.16, 0], [-0.08, 0.36], [0.14, 0.36], [0.2, 0], [0.32, 0], [0.26, 0.48], [-0.16, 0.48], [-0.34, 1], [-0.44, 1]]), 0.12, PAPER.cartonFonce, { p: [x, 0, 0], r: [0, -Math.PI / 2, 0] });
  kit.box(1.8, 0.08, 0.24, color, { p: [0, 0.48, 0.13] }).box(1.8, 0.08, 0.22, color, { p: [0, 0.48, -0.13] });
  kit.at({ p: [0, 0.6, -0.27], r: [-0.28, 0, 0] }, () => {
    kit.box(1.8, 0.18, 0.07, color).box(1.8, 0.18, 0.07, color, { p: [0, 0.27, 0] });
  });
}

/** Lampadaire de 4 u, potence vers +Z. */
export function lamp(kit: Kit): void {
  kit.box(0.46, 0.35, 0.46, PAPER.carton, { p: [0, -0.1, 0] });
  kit.stick([0, 0.2, 0], [0, 3.9, 0], 0.15, PAPER.cartonFonce);
  kit.sheet(polygon([[0, 3], [0.14, 3.5], [0.5, 3.78], [1.05, 3.84], [1.05, 3.96], [0, 3.96]]), 0.1, PAPER.cartonFonce, { r: [0, -Math.PI / 2, 0] });
  kit.gores([[0.2, 3], [0.34, 3.15], [0.27, 3.62]], 6, (g) => (g % 2 ? PAPER.paille : mix(PAPER.paille, PAPER.ivoire, 0.5)), { p: [0, 0, 0.92] });
  kit.gores([[0.44, 3.58], [0, 3.86]], 6, (g) => (g % 2 ? PAPER.carton : PAPER.cartonFonce), { p: [0, 0, 0.92] });
}

/** Travée de clôture de 2,2 u le long de +X ; `last` ajoute le poteau de fin. */
export function fence(kit: Kit, seed: number, color: string = PAPER.kraft, last = false): void {
  const random = createRandom(seed);
  const post = (x: number) => kit.box(0.2, 1.35 + random() * 0.14, 0.14, PAPER.carton, { p: [x, -0.25, 0], r: [0, 0, (random() - 0.5) * 0.08] });
  post(0);
  if (last) post(2.2);
  for (const y of [0.42, 0.82]) kit.stick([-0.1, y + random() * 0.06, 0.1], [2.3, y + (random() - 0.5) * 0.1, 0.1], 0.13, color);
}

/** Poteau indicateur : `boards` planches orientées, pointe vers leur +X. Le texte se colle à part. */
export const SIGN_BOARD = { w: 2, h: 0.44, y: 2.05, gap: 0.55 };
export function signpost(kit: Kit, boards: number[]): void {
  const { w, h, y, gap } = SIGN_BOARD;
  kit.box(0.2, y + boards.length * gap + 0.25, 0.2, PAPER.carton, { p: [0, -0.2, 0] });
  boards.forEach((yaw, i) => {
    kit.at({ p: [0, y + i * gap, 0], r: [0, yaw, 0] }, () => {
      kit.sheet(polygon([[-0.35, -0.03], [w + 0.05, -0.03], [w + 0.36, h / 2], [w + 0.05, h + 0.03], [-0.35, h + 0.03]]), 0.1, PAPER.ivoire, { p: [0, 0, 0.16] });
    });
  });
}

export function crates(kit: Kit, seed: number): void {
  const random = createRandom(seed);
  const crate = (x: number, y: number, z: number, s: number) => {
    kit.at({ p: [x, y, z], r: [0, (random() - 0.5) * 0.7, 0] }, () => {
      const color = random() < 0.5 ? PAPER.kraft : PAPER.beige;
      kit.box(s, s * 0.8, s, color);
      for (const side of [0, 1]) kit.at({ r: [0, (side * Math.PI) / 2, 0] }, () => kit.mark(s * 0.9, 0.08, ink(color, 0.45), { p: [0, s * 0.38, s / 2 + 0.03] }));
    });
  };
  crate(0, 0, 0, 1.05);
  crate(1.2, 0, 0.15, 0.9);
  crate(0.45, 0.84, 0, 0.75);
}

/** Palettes et rouleaux de papier : la production d'un monde de papier. */
export function paperRolls(kit: Kit): void {
  kit.box(2.2, 0.2, 1.5, PAPER.carton);
  for (const [x, y] of [[-0.55, 0.62], [0.5, 0.62], [0, 1.36]] as const) {
    kit.at({ p: [x, y, -0.65], r: [Math.PI / 2, 0, 0] }, () => {
      kit.roll(0.46, 0.46, 1.3, PAPER.ivoire, { sides: 9 });
      kit.mark(0.34, 0.34, PAPER.carton, { p: [0, 1.34, 0.17], r: [-Math.PI / 2, 0, 0] });
    });
  }
}

export function logPile(kit: Kit): void {
  for (const [x, y] of [[-0.62, 0.3], [0, 0.3], [0.62, 0.3], [-0.31, 0.82], [0.31, 0.82], [0, 1.32]] as const) {
    kit.at({ p: [x, y, -1], r: [Math.PI / 2, 0, 0] }, () => kit.roll(0.3, 0.3, 2, PAPER.carton, { sides: 7 }).tile(disc(0.2, 7), 0.02, PAPER.beige, { p: [0, 2.02, 0] }));
  }
  for (const x of [-1.05, 1.05]) kit.box(0.14, 1.2, 0.14, PAPER.cartonFonce, { p: [x, 0, 0.4] });
}

/** Charrette à deux roues, chargée de paille. */
export function cart(kit: Kit): void {
  kit.box(1.5, 0.14, 2.4, PAPER.kraft, { p: [0, 0.75, 0] });
  for (const x of [-0.75, 0.75]) {
    kit.box(0.1, 0.5, 2.4, PAPER.kraft, { p: [x, 0.85, 0] });
    kit.sheet(disc(0.62, 10), 0.14, PAPER.carton, { p: [x * 1.2, 0.6, -0.2], r: [0, Math.PI / 2, 0] });
    kit.sheet(disc(0.2, 6), 0.24, PAPER.ocre, { p: [x * 1.2, 0.6, -0.2], r: [0, Math.PI / 2, 0] });
    kit.stick([x * 0.7, 0.8, 1.1], [x * 0.45, 0.15, 2.7], 0.1, PAPER.cartonFonce);
  }
  kit.gores([[0.95, 0], [0.8, 0.5], [0, 0.85]], 8, (g) => (g % 2 ? PAPER.paille : mix(PAPER.paille, PAPER.ocre, 0.35)), { p: [0, 0.9, 0], s: [0.8, 1, 1.15] });
}

/** Bac planté : la note végétale du village, sans rouge. */
export function planter(kit: Kit, seed: number): void {
  const random = createRandom(seed);
  kit.box(1.5, 0.5, 0.6, PAPER.beige).box(1.62, 0.1, 0.72, PAPER.kraft, { p: [0, 0.46, 0] });
  for (let i = 0; i < 4; i++) {
    const h = 0.5 + random() * 0.4;
    kit.sheet(polygon([[-0.28, 0], [0.28, 0], [0.36, h * 0.6], [0, h], [-0.34, h * 0.65]]), 0.1, i % 2 ? PAPER.olive : PAPER.foret, { p: [-0.54 + i * 0.36, 0.52, (i % 2) * 0.16 - 0.08], r: [0, (random() - 0.5) * 1.2, 0] });
  }
  for (let i = 0; i < 3; i++) kit.sheet(disc(0.13, 5), 0.06, i % 2 ? PAPER.paille : PAPER.petale, { p: [-0.45 + i * 0.45, 1 + random() * 0.25, 0.2] });
}

export function mailbox(kit: Kit): void {
  kit.box(0.14, 1.1, 0.14, PAPER.carton, { p: [0, -0.1, 0] });
  kit.box(0.46, 0.36, 0.7, PAPER.eau, { p: [0, 1, 0] });
  kit.foldedRoof([[-0.26, 1.34], [0, 1.52], [0.26, 1.34]], 0.7, PAPER.ivoire, { over: 0.06, thickness: 0.06, tiles: false });
  kit.mark(0.3, 0.05, PAPER.encre, { p: [0, 1.2, 0.38] });
}

/** Ruches du verger, en papier plié. */
export function beehives(kit: Kit): void {
  [PAPER.paille, PAPER.ivoire, PAPER.eauClaire].forEach((color, i) => {
    kit.at({ p: [(i - 1) * 1.25, 0, (i % 2) * 0.35], r: [0, (i - 1) * 0.12, 0] }, () => {
      kit.box(0.9, 0.2, 0.8, PAPER.carton).box(0.76, 0.42, 0.68, color, { p: [0, 0.22, 0] }).box(0.76, 0.32, 0.68, mix(color, PAPER.kraft, 0.25), { p: [0, 0.66, 0] });
      kit.foldedRoof([[-0.44, 0.98], [0, 1.16], [0.44, 0.98]], 0.72, PAPER.kraft, { over: 0.08, thickness: 0.07, tiles: false });
      kit.mark(0.4, 0.07, PAPER.encre, { p: [0, 0.3, 0.37] });
    });
  });
}

export function ladder(kit: Kit): void {
  kit.at({ r: [-0.22, 0, 0] }, () => {
    for (const x of [-0.28, 0.28]) kit.stick([x, 0, 0], [x * 0.7, 3, 0], 0.09, PAPER.kraft);
    for (let i = 1; i < 7; i++) kit.box(0.5, 0.07, 0.08, PAPER.carton, { p: [0, i * 0.42, 0] });
  });
}

/** Épouvantail des semis. */
export function scarecrow(kit: Kit): void {
  kit.stick([0, -0.2, 0], [0, 2.3, 0], 0.12, PAPER.carton).stick([-0.95, 1.55, 0], [0.95, 1.6, 0], 0.1, PAPER.carton);
  kit.sheet(polygon([[-0.42, 0.65], [0.38, 0.6], [0.34, 1.4], [0.9, 1.45], [0.88, 1.75], [-0.88, 1.7], [-0.9, 1.4], [-0.34, 1.4]]), 0.1, PAPER.eau, { p: [0, 0, 0.08] });
  kit.sheet(disc(0.26, 7), 0.12, PAPER.beige, { p: [0, 2, 0.06] });
  kit.sheet(polygon([[-0.5, 2.14], [0.5, 2.2], [0.24, 2.26], [0.18, 2.6], [-0.2, 2.56], [-0.24, 2.22]]), 0.16, PAPER.paille, { p: [0, 0, 0.06] });
}

/** Mât de fête : deux d'entre eux portent une guirlande tendue par le placement. */
export function mast(kit: Kit, height: number): void {
  kit.box(0.44, 0.3, 0.44, PAPER.beige, { p: [0, -0.1, 0] });
  kit.stick([0, 0, 0], [0, height, 0], 0.15, PAPER.kraft);
  kit.sheet(rect(0.3, 0.3, 0, -0.15), 0.14, PAPER.paille, { p: [0, height, 0], r: [0, 0, Math.PI / 4] });
}
