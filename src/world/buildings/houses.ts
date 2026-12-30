import { createRandom } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { disc, polygon, rect } from '../../lib/paperBuilder';
import { ink, mix, ring, type Kit, type Profile } from './kit';

export interface HouseStyle {
  /** Largeur de façade, profondeur, nombre d'étages. */
  w: number;
  d: number;
  floors: number;
  wall: string;
  roof: string;
  shutters?: string;
  /** Pignon sur rue, long pan sur rue ou combles brisés. */
  shape: 'gable' | 'long' | 'gambrel';
  rise: number;
  chimney?: boolean;
  /** Appentis à droite. */
  lean?: boolean;
  awning?: boolean;
  sign?: 'pain' | 'livre' | 'lune';
  dormers?: number;
}

const FLOOR = 2.8;
const DOORS = [PAPER.cartonFonce, PAPER.foret, PAPER.olive, PAPER.eau];

/** Cinq maisons types ; les hameaux et le village les recolorent. */
export const HOUSES = {
  pignon: { w: 5.2, d: 6, floors: 2, shape: 'gable', rise: 2.6, chimney: true, wall: PAPER.ivoire, roof: PAPER.ocre, shutters: PAPER.sauge },
  longere: { w: 8, d: 4.8, floors: 1, shape: 'long', rise: 2.5, dormers: 2, chimney: true, wall: PAPER.beige, roof: PAPER.carton, shutters: PAPER.olive },
  haute: { w: 4.2, d: 4.8, floors: 3, shape: 'gable', rise: 2.8, wall: PAPER.creme, roof: PAPER.kraft, sign: 'livre', shutters: PAPER.eau },
  appentis: { w: 4.8, d: 5, floors: 2, shape: 'long', rise: 2.2, lean: true, wall: PAPER.ivoire, roof: PAPER.kraft, chimney: true, shutters: PAPER.paille },
  brisee: { w: 5.6, d: 5, floors: 1, shape: 'gambrel', rise: 3.6, wall: PAPER.creme, roof: PAPER.ocre, awning: true, sign: 'pain' },
} satisfies Record<string, HouseStyle>;

const signShape = {
  pain: polygon(ring(0.42, 7)),
  livre: polygon([[-0.45, -0.3], [0, -0.42], [0.45, -0.3], [0.45, 0.35], [0, 0.22], [-0.45, 0.35]]),
  lune: polygon([[0.3, 0.45], [-0.2, 0.36], [-0.42, 0], [-0.2, -0.36], [0.3, -0.45], [0, -0.15], [0, 0.15]]),
};

function facade(kit: Kit, width: number, style: HouseStyle, random: () => number, withDoor: boolean): void {
  const columns = Math.max(1, Math.floor((width - 0.6) / 1.9));
  const step = width / (columns + 0.25);
  const doorColumn = withDoor ? Math.floor(random() * columns) : -1;
  for (let floor = 0; floor < style.floors; floor++) {
    for (let column = 0; column < columns; column++) {
      const x = (column - (columns - 1) / 2) * step;
      if (floor === 0 && column === doorColumn) kit.door(x, DOORS[Math.floor(random() * DOORS.length)]!, { y: 0.3 });
      else if (withDoor || random() > 0.3) {
        kit.window(x, floor * FLOOR + 1.15, {
          w: 0.8,
          h: floor === 0 ? 1.15 : 1.05,
          lit: random() < 0.35,
          ajar: random() < 0.4,
          ...(style.shutters && step > 1.75 ? { shutters: style.shutters } : {}),
        });
      }
    }
    if (floor > 0) kit.panel(width + 0.06, 0.1, 0.05, PAPER.kraft, { p: [0, floor * FLOOR + 0.35, 0] });
  }
  // Trois briques dessinées à l'encre : on suggère l'appareil, on ne le répète pas.
  for (let i = 0; i < 3; i++) {
    kit.mark(0.4, 0.07, ink(style.wall, 0.25), { p: [(random() - 0.5) * (width - 0.8), 0.5 + random() * style.floors * FLOOR * 0.9, 0.04] });
  }
}

/** Maison posée sur y = 0, façade vers +Z. */
export function house(kit: Kit, style: HouseStyle, seed: number): void {
  const random = createRandom(seed);
  const { w, d, shape, rise, wall, roof } = style;
  const h = style.floors * FLOOR + 0.35;
  const tilt = random() < 0.2 ? 0.018 : 0;

  // Le faîte suit la profondeur, sauf pour les maisons en long.
  const across = shape === 'long' ? d : w;
  const along = shape === 'long' ? w : d;
  const profile: Profile =
    shape === 'gambrel'
      ? [[-across / 2, h], [-across * 0.36, h + rise * 0.66], [0, h + rise], [across * 0.36, h + rise * 0.66], [across / 2, h]]
      : [[-across / 2, h], [0, h + rise], [across / 2, h]];

  kit.at({ r: [0, shape === 'long' ? Math.PI / 2 : 0, tilt] }, () => {
    kit.shell(profile, along, wall, roof, { seed: seed + 3 });
    kit.box(0.34, 0.22, along + 1, mix(roof, PAPER.encre, 0.18), { p: [0, h + rise + 0.12, 0] });
  });

  kit.at({ p: [0, 0, d / 2] }, () => {
    facade(kit, w, style, random, true);
    if (shape !== 'long') {
      if (style.floors < 3) kit.window(0, h + 0.25, { w: 0.8, h: 0.95, lit: true });
      else kit.relief(polygon(ring(0.42, 8, h + 0.75)), 0.08, PAPER.ivoire).mark(0.5, 0.5, PAPER.paille, { p: [0, h + 0.5, 0.13] });
    }
    if (style.sign) kit.hangingSign(w / 2 - 0.35, 2.75, PAPER.ocre, signShape[style.sign]);
    if (style.awning) {
      const strips = 6;
      for (let i = 0; i < strips; i++) {
        const x = ((i + 0.5) / strips - 0.5) * w * 0.86;
        kit.at({ p: [x, 2.98, 0], r: [0.42, 0, 0] }, () => {
          kit.slab(rect((w * 0.86) / strips, 1.3, 0, -1.3), 0.07, i % 2 === 0 ? PAPER.ivoire : PAPER.sauge);
        });
      }
    }
  });
  kit.at({ p: [0, 0, -d / 2], r: [0, Math.PI, 0] }, () => facade(kit, w, style, random, false));
  kit.at({ p: [-w / 2, 0, 0], r: [0, -Math.PI / 2, 0] }, () => facade(kit, d - 0.8, style, random, false));
  if (!style.lean) kit.at({ p: [w / 2, 0, 0], r: [0, Math.PI / 2, 0] }, () => facade(kit, d - 0.8, style, random, false));

  if (style.chimney) kit.chimney(w * 0.24, h + rise * 0.35, -d * 0.16, rise * 0.65 + 1, mix(PAPER.kraft, wall, 0.35));

  for (let i = 0; i < (style.dormers ?? 0); i++) {
    const x = ((i + 0.5) / style.dormers! - 0.5) * w * 0.78;
    kit.at({ p: [x, h + 0.1, d / 2 - 0.95] }, () => {
      const top: Profile = [[-0.75, 1.15], [0, 1.75], [0.75, 1.15]];
      kit.relief(polygon([[-0.75, 0], [0.75, 0], ...[...top].reverse()]), 0.2, wall, { p: [0, 0, 0.5] });
      kit.box(1.4, 1.15, 1.2, mix(wall, PAPER.encre, 0.06), { p: [0, 0, -0.1] });
      kit.foldedRoof(top, 1.5, roof, { over: 0.2, thickness: 0.16, tiles: false });
      kit.at({ p: [0, 0, 0.7] }, () => kit.window(0, 0.25, { w: 0.66, h: 0.72, lit: i === 0 }));
    });
  }

  if (style.lean) {
    const lw = 2.3;
    kit.at({ p: [w / 2 + lw / 2 - 0.05, 0, -0.5] }, () => {
      kit.shell([[-lw / 2, 3], [lw / 2, 2.1]], d - 1.4, mix(wall, PAPER.beige, 0.6), PAPER.carton, { over: 0.25, seed: seed + 9 });
      kit.at({ p: [0, 0, (d - 1.4) / 2] }, () => {
        kit.panel(1.5, 1.8, 0.08, PAPER.carton, { p: [0, 0.3, 0] });
        for (const x of [-0.4, 0, 0.4]) kit.mark(0.05, 1.7, ink(PAPER.carton), { p: [x, 0.35, 0.12] });
      });
    });
  }
}

/** Beffroi de 15 u : le repère du village. */
export function belfry(kit: Kit): void {
  const side = 3.8;
  const shaft = 8.4;
  kit.box(side + 1.4, 0.7, side + 1.4, PAPER.roche, { p: [0, -0.3, 0] });
  kit.box(side + 0.7, 0.5, side + 0.7, PAPER.beige, { p: [0, 0.4, 0] });
  for (let face = 0; face < 4; face++) {
    kit.at({ r: [0, (face * Math.PI) / 2, 0] }, () => {
      kit.panel(side, shaft, side / 2, face % 2 === 0 ? PAPER.ivoire : PAPER.creme, { p: [0, 0.6, 0] });
      kit.at({ p: [0, 0.6, side / 2] }, () => {
        if (face === 0 || face === 2) kit.door(0, PAPER.foret, { y: 0.3, w: 1.2, h: 2.4 });
        else kit.window(0, 1.6, { lit: true });
        kit.window(0.5 * (face % 2 === 0 ? 1 : -1), 4.1, { w: 0.6, h: 1.2, lit: face === 0 });
        for (const x of [-1, 1]) kit.panel(0.42, shaft - 0.4, 0.1, PAPER.beige, { p: [(x * (side - 0.42)) / 2, 0.1, 0] });
        // Cadran : disque, repères et deux aiguilles.
        kit.relief(disc(1.15, 14), 0.12, PAPER.kraft, { p: [0, 6.9, 0] });
        kit.relief(disc(0.95, 14), 0.08, PAPER.ivoire, { p: [0, 6.9, 0.14] });
        for (let h = 0; h < 4; h++) kit.at({ p: [0, 6.9, 0.27], r: [0, 0, (h * Math.PI) / 2] }, () => kit.mark(0.09, 0.18, PAPER.encre, { p: [0, 0.68, 0] }));
        kit.mark(0.1, 0.68, PAPER.encre, { p: [0, 6.9, 0.27] });
        kit.mark(0.12, 0.48, PAPER.encre, { p: [0, 6.9, 0.31], r: [0, 0, -2] });
      });
    });
  }
  const top = shaft + 0.6;
  kit.box(side + 0.8, 0.3, side + 0.8, PAPER.kraft, { p: [0, top, 0] });
  // Chambre de la cloche, ouverte sur les quatre côtés.
  for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box(0.6, 2.1, 0.6, PAPER.ivoire, { p: [x * 1.45, top + 0.3, z * 1.45] });
  kit.gores([[0, 1.5], [0.32, 1.35], [0.5, 0.7], [0.78, 0.1]].reverse() as Profile, 8, (g) => (g % 2 ? PAPER.ocre : mix(PAPER.ocre, PAPER.encre, 0.12)), { p: [0, top + 0.5, 0] });
  kit.stick([-1.6, top + 2.1, 0], [1.6, top + 2.1, 0], 0.16, PAPER.cartonFonce);
  kit.box(side + 0.5, 0.26, side + 0.5, PAPER.kraft, { p: [0, top + 2.4, 0] });
  kit.gores([[3.15, 0], [2.2, 0.9], [0, 4]], 4, (g) => (g % 2 ? PAPER.ocre : mix(PAPER.ocre, PAPER.encre, 0.1)), { p: [0, top + 2.6, 0], r: [0, Math.PI / 4, 0] });
  kit.stick([0, top + 6.3, 0], [0, top + 7.4, 0], 0.09, PAPER.cartonFonce);
  kit.sheet(polygon([[-0.7, 0], [0.5, -0.05], [0.7, 0.2], [0.35, 0.35], [-0.2, 0.25], [-0.6, 0.45]]), 0.08, PAPER.kraft, { p: [0, top + 6.9, 0] });
}

/** Puits à margelle, pour le hameau. */
export function well(kit: Kit): void {
  kit.roll(0.95, 1.05, 1.1, PAPER.roche, { p: [0, -0.2, 0], sides: 9 });
  kit.tile(disc(0.72, 9), 0.05, GLASS_DARK, { p: [0, 0.9, 0] });
  for (const x of [-0.95, 0.95]) kit.box(0.16, 2.3, 0.16, PAPER.cartonFonce, { p: [x, 0, 0] });
  kit.foldedRoof([[-0.7, 2.2], [0, 2.8], [0.7, 2.2]], 1.9, PAPER.kraft, { over: 0.25, thickness: 0.12, tiles: false });
  kit.stick([-0.95, 1.8, 0], [0.95, 1.8, 0], 0.14, PAPER.carton);
}

const GLASS_DARK = mix(PAPER.eau, PAPER.encre, 0.35);
