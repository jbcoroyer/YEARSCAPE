import type { BufferGeometry } from 'three';
import { createRandom } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { PaperBuilder, type Placement } from '../../lib/paperBuilder';
import { addSheet, chunk, halfOutline, joinFoliage, limb, shrink, type Outline } from './shapes';

/**
 * Essences de la maquette. Chaque arbre est fait de trois silhouettes différentes
 * croisées sur un tronc plat. Le modèle proche garde exactement les mêmes
 * silhouettes et y colle des feuilles en relief : le passage de l'un à l'autre
 * ne change pas le contour.
 */
export type TreeKind =
  | 'oak'
  | 'elm'
  | 'poplar'
  | 'maple'
  | 'beech'
  | 'fir'
  | 'spruce'
  | 'snowFir'
  | 'bare'
  | 'blossom';

interface TreeModel {
  far: () => BufferGeometry;
  near: () => BufferGeometry;
  /** Rayon et hauteur du feuillage à l'échelle 1. */
  crown: number;
  height: number;
  /** Hauteur libre sous les premières branches. */
  clearance: number;
}

const SHEET = 0.2;
const RELIEF = 0.26;
const THIRD = Math.PI / 3;

interface LeafyOptions {
  vanes: Outline[];
  colors: string[];
  /** Feuilles collées en relief, plus claires. */
  accents: string[];
  trunk: { height: number; width: number; forks: Outline[]; color?: string };
  /** Écartement des feuilles autour du tronc. */
  spread?: number;
  edge?: string;
}

function trunkRoll(builder: PaperBuilder, height: number, width: number, color: string): void {
  builder.roll(width * 0.36, width * 0.62, height + 0.4, color, { p: [0, -0.4, 0], sides: 4, open: true });
}

/** Décalage de chaque feuille hors de l'axe : vues de haut, elles se chevauchent au lieu de rayonner. */
const OFFSETS = [0.34, -0.42, 0.38];

const vaneSpot = (i: number, spread: number, side = 0, out = 0): Placement => {
  const angle = i * THIRD;
  const offset = OFFSETS[i % 3]! * spread + side * out;
  return { p: [Math.sin(angle) * offset, 0, Math.cos(angle) * offset], r: [0, angle, 0] };
};

/** Petite masse de feuilles à coller sur une moitié de silhouette, plus haut ou plus bas selon `seed`. */
function leafCluster(outline: Outline, side: 1 | -1, seed: number): Outline {
  const half = halfOutline(outline, side, 0.4);
  const xs = half.map(([x]) => x);
  const ys = half.map(([, y]) => y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  const random = createRandom(seed);
  const cx = Math.min(...xs) + width * (side === 1 ? 0.44 : 0.56);
  const cy = Math.min(...ys) + height * (0.38 + random() * 0.24);
  return chunk(width * 0.36, height * (0.24 + random() * 0.08), 6, seed, 0.16).map(([x, y]): [number, number] => [cx + x, cy + y]);
}

function leafy({ vanes, colors, accents, trunk, spread = 1, edge = PAPER.tranche }: LeafyOptions): Pick<TreeModel, 'far' | 'near'> {
  const bark = trunk.color ?? PAPER.carton;
  const assemble = (near: boolean): BufferGeometry => {
    const wood = new PaperBuilder();
    const leaves = new PaperBuilder();
    trunkRoll(wood, trunk.height, trunk.width, bark);
    vanes.forEach((outline, i) => {
      addSheet(leaves, outline, { thickness: SHEET, color: colors[i % colors.length]!, edge, shade: [0.96, 1.18], openBelow: !near, single: !near }, vaneSpot(i, spread));
      if (!near) return;
      for (const side of [1, -1] as const) {
        for (const face of [1, -1] as const) {
          const patch = leafCluster(outline, side, i * 7 + side * 2 + face + 11);
          const color = accents[(i + (side + face) / 2 + 4) % accents.length]!;
          // Une feuille collée ne montre que sa face avant ; `r` la retourne au dos.
          const flat = face === 1 ? patch : patch.map(([x, y]): [number, number] => [-x, y]).reverse();
          leaves.at(vaneSpot(i, spread, face, RELIEF), () =>
            addSheet(leaves, flat, { thickness: 0.12, color, edge, shade: [1, 1.18], glued: true }, { r: [0, face === 1 ? 0 : Math.PI, 0] }),
          );
        }
      }
    });
    if (near) {
      trunk.forks.forEach((fork, i) => {
        addSheet(wood, fork, { thickness: 0.16, color: bark, shade: [0.85, 1] }, { r: [0, THIRD / 2 + i * THIRD * 1.5, 0] });
      });
    }
    return joinFoliage(wood, leaves);
  };
  return { far: () => assemble(false), near: () => assemble(true) };
}

// --- Feuillus ----------------------------------------------------------------

const oakVanes: Outline[] = [
  [[-1.2, 2.9], [1.3, 2.6], [2.9, 3.7], [3.3, 5.5], [2.4, 7.3], [0.6, 8.5], [-1.6, 8.0], [-3.0, 6.4], [-3.0, 4.2]],
  [[-1.5, 2.7], [1.0, 2.8], [2.8, 4.0], [3.1, 6.0], [1.7, 7.9], [-0.5, 8.4], [-2.5, 7.4], [-3.3, 5.3], [-2.7, 3.7]],
  [[-1.0, 2.6], [1.5, 2.9], [3.1, 4.5], [2.8, 6.6], [1.1, 8.3], [-1.0, 8.2], [-2.8, 6.8], [-3.2, 4.8], [-2.4, 3.4]],
];

const elmVanes: Outline[] = [
  [[-1.0, 2.5], [1.6, 2.3], [3.4, 3.2], [3.5, 4.6], [2.3, 5.3], [2.4, 6.7], [0.9, 7.9], [-1.1, 7.6], [-2.2, 6.2], [-3.3, 5.0], [-3.1, 3.3]],
  [[-1.5, 2.3], [1.2, 2.5], [3.0, 3.6], [2.9, 5.0], [1.9, 6.0], [1.5, 7.4], [-0.3, 7.9], [-2.0, 7.0], [-2.3, 5.6], [-3.4, 4.6], [-3.1, 3.1]],
  [[-1.2, 2.4], [1.4, 2.4], [3.2, 3.4], [3.1, 4.9], [2.1, 5.7], [1.8, 7.2], [0.2, 7.8], [-1.7, 7.2], [-2.1, 5.8], [-3.0, 4.9], [-2.8, 3.3]],
];

/** Les feuilles secondaires sont plus basses : la cime n'est pas un point unique. */
const settle = (vanes: Outline[]): Outline[] => {
  const base = Math.min(...vanes[0]!.map(([, y]) => y));
  return vanes.map((outline, i) => outline.map(([x, y]): [number, number] => [x, base + (y - base) * [1, 0.88, 0.78][i]!]));
};

const poplarVanes: Outline[] = [
  [[-0.6, 1.6], [0.7, 1.4], [1.45, 3.4], [1.35, 6.2], [0.75, 8.9], [0.05, 10.6], [-0.8, 8.8], [-1.5, 6.0], [-1.3, 3.2]],
  [[-0.7, 1.4], [0.6, 1.6], [1.5, 3.9], [1.2, 7.0], [0.4, 9.7], [-0.1, 10.5], [-0.9, 8.2], [-1.4, 5.4], [-1.35, 3.0]],
  [[-0.5, 1.5], [0.7, 1.5], [1.4, 3.1], [1.5, 5.6], [0.9, 8.3], [0.0, 10.5], [-0.6, 9.3], [-1.3, 6.8], [-1.45, 3.7]],
];

const mapleVanes: Outline[] = [
  [[-0.9, 2.5], [1.0, 2.3], [2.8, 3.6], [3.0, 5.2], [2.0, 7.0], [0.3, 8.6], [-1.6, 7.3], [-2.9, 5.5], [-2.7, 3.5]],
  [[-1.1, 2.3], [0.9, 2.5], [2.6, 3.4], [3.1, 4.9], [2.2, 6.6], [0.5, 8.1], [-0.4, 8.5], [-2.1, 6.9], [-3.0, 4.8], [-2.4, 3.2]],
  [[-0.8, 2.4], [1.2, 2.4], [2.9, 4.1], [2.6, 6.0], [1.2, 7.8], [-0.1, 8.5], [-1.8, 7.1], [-2.8, 5.0], [-2.3, 3.3]],
];

const beechVanes: Outline[] = [
  [[-1.3, 3.1], [1.1, 2.9], [2.5, 4.2], [2.8, 6.2], [2.3, 8.2], [0.9, 9.6], [-1.1, 9.4], [-2.4, 7.9], [-2.7, 5.7], [-2.3, 4.0]],
  [[-1.0, 2.9], [1.4, 3.1], [2.6, 4.9], [2.6, 7.2], [1.5, 9.0], [-0.4, 9.7], [-2.0, 8.6], [-2.8, 6.6], [-2.5, 4.4]],
  [[-1.2, 3.0], [1.2, 3.0], [2.7, 4.5], [2.5, 6.9], [1.2, 9.2], [-0.7, 9.5], [-2.2, 8.2], [-2.7, 6.1], [-2.1, 3.9]],
];

const blossomVanes: Outline[] = [
  [[-0.7, 1.6], [0.8, 1.5], [1.9, 2.2], [2.0, 3.3], [1.1, 4.3], [-0.4, 4.6], [-1.6, 4.0], [-2.1, 2.9]],
  [[-0.8, 1.5], [0.7, 1.6], [1.8, 2.5], [1.7, 3.7], [0.5, 4.6], [-1.0, 4.4], [-1.9, 3.4], [-1.8, 2.2]],
  [[-0.6, 1.5], [0.9, 1.6], [2.0, 2.7], [1.5, 4.0], [0.1, 4.6], [-1.3, 4.2], [-2.0, 3.1], [-1.7, 2.1]],
];

const broadForks: Outline[] = [
  limb(0, 1.7, 1.5, 3.9, 0.34, 0.16),
  limb(0, 2.1, -1.4, 4.2, 0.3, 0.14),
  limb(0, 1.4, 1.3, 3.4, 0.28, 0.14),
];

// --- Conifères ---------------------------------------------------------------

/** Silhouette dentelée : `tiers` donne, de bas en haut, la pointe et le creux de chaque étage. */
function firVane(tip: number, base: number, tiers: Array<[out: number, outY: number, inner: number, innerY: number]>, lean: number): Outline {
  const right: Outline = [];
  const left: Outline = [];
  tiers.forEach(([out, outY, inner, innerY], i) => {
    const sway = i % 2 === 0 ? lean : -lean;
    right.push([out * (1 + sway), outY + sway], [inner, innerY]);
    left.push([-out * (1 - sway), outY - sway], [-inner, innerY]);
  });
  right.pop();
  left.pop();
  return [[0, base], ...right, [0, tip], ...left.reverse()];
}

const firVanes: Outline[] = [
  firVane(10.2, 1.9, [[2.5, 1.4, 1.35, 4.2], [2.0, 3.7, 0.95, 6.6], [1.35, 6.1, 0, 0]], 0.05),
  firVane(10.0, 1.8, [[2.4, 1.6, 1.25, 4.4], [1.9, 3.9, 0.9, 6.8], [1.3, 6.3, 0, 0]], -0.06),
  firVane(10.1, 2.0, [[2.55, 1.5, 1.3, 4.1], [1.95, 3.6, 1.0, 6.5], [1.4, 6.0, 0, 0]], 0.03),
];

const spruceVanes: Outline[] = [
  firVane(12.2, 1.5, [[1.95, 1.0, 1.05, 4.6], [1.55, 4.0, 0.75, 7.7], [1.05, 7.1, 0, 0]], -0.05),
  firVane(12.0, 1.4, [[1.85, 1.2, 1.0, 4.8], [1.5, 4.2, 0.7, 7.9], [1.0, 7.4, 0, 0]], 0.06),
  firVane(12.1, 1.6, [[1.9, 1.1, 1.1, 4.5], [1.6, 3.9, 0.8, 7.6], [1.1, 7.0, 0, 0]], -0.03),
];

const snowVanes: Outline[] = [
  firVane(8.6, 1.4, [[2.5, 1.0, 1.3, 3.5], [1.9, 3.0, 0.9, 5.6], [1.25, 5.1, 0, 0]], 0.06),
  firVane(8.4, 1.3, [[2.4, 1.2, 1.2, 3.7], [1.85, 3.2, 0.85, 5.8], [1.2, 5.3, 0, 0]], -0.05),
  firVane(8.5, 1.5, [[2.45, 1.1, 1.25, 3.6], [1.95, 2.9, 0.95, 5.5], [1.3, 5.0, 0, 0]], 0.04),
];

/**
 * Sépare une silhouette enneigée en un cœur vert et des bandes ivoire le long
 * des pentes, dans le même plan : la neige ne coûte presque rien au loin.
 */
function splitSnow(outline: Outline, depth: number): { core: Outline; bands: Outline[] } {
  const peak = outline.reduce((best, [, y], i) => (y > outline[best]![1] ? i : best), 0);
  const inset = ([x, y]: [number, number], amount: number): [number, number] => [x - Math.sign(x) * Math.min(Math.abs(x), amount * 0.75), y - amount * 0.5];
  const top = outline[peak]!;
  const core: Outline = [outline[0]!];
  const bands: Outline[] = [];
  for (let i = 1; i < peak; i += 2) {
    const low = outline[i]!;
    const high = outline[i + 1]!;
    const innerLow = inset(low, depth * 0.8);
    const innerHigh: [number, number] = i + 1 === peak ? [0, top[1] - depth * 1.6] : inset(high, depth * 0.7);
    core.push(low, innerLow, innerHigh);
    if (i + 1 < peak) core.push(high);
    bands.push([low, high, innerHigh, innerLow]);
  }
  for (let i = peak; i < outline.length - 1; i += 2) {
    const high = outline[i]!;
    const low = outline[i + 1]!;
    const innerLow = inset(low, depth * 0.8);
    const innerHigh: [number, number] = i === peak ? [0, top[1] - depth * 1.6] : inset(high, depth * 0.7);
    if (i > peak) core.push(high, innerHigh);
    core.push(innerLow, low);
    bands.push([high, low, innerLow, innerHigh]);
  }
  return { core, bands };
}

function conifer(vanes: Outline[], colors: string[], accents: string[], trunkHeight: number, snow: boolean): Pick<TreeModel, 'far' | 'near'> {
  const assemble = (near: boolean): BufferGeometry => {
    const wood = new PaperBuilder();
    const leaves = new PaperBuilder();
    trunkRoll(wood, trunkHeight, 0.5, PAPER.carton);
    vanes.forEach((outline, i) => {
      const cut = { thickness: SHEET, openBelow: !near, single: !near };
      const spot = vaneSpot(i, 0.35);
      const green = colors[i % colors.length]!;
      if (snow) {
        const { core, bands } = splitSnow(outline, 0.72);
        if (near) addSheet(leaves, outline, { ...cut, color: green, edge: PAPER.ivoire, shade: [0.94, 1.18] }, spot);
        else {
          addSheet(leaves, core, { ...cut, color: green, shade: [0.94, 1.18], rimless: true }, spot);
          addSheet(leaves, outline, { ...cut, color: green, edge: PAPER.ivoire, hollow: true }, spot);
        }
        for (const strip of bands) {
          addSheet(leaves, strip, { ...cut, thickness: near ? SHEET + 0.14 : SHEET, color: PAPER.ivoire, edge: PAPER.beige, rimless: !near }, spot);
        }
        return;
      }
      addSheet(leaves, outline, { ...cut, color: green, shade: [0.94, 1.18] }, spot);
      if (!near) return;
      for (const side of [1, -1] as const) {
        for (const face of [1, -1] as const) {
          const patch = shrink(halfOutline(outline, side, 0.28), 0.72, i * 5 + side + face * 2 + 9, 0.05);
          const flat = face === 1 ? patch : patch.map(([x, y]): [number, number] => [-x, y]).reverse();
          leaves.at(vaneSpot(i, 0.35, face, 0.2), () =>
            addSheet(leaves, flat, { thickness: 0.07, color: accents[(i + (face + 1) / 2) % accents.length]!, shade: [1, 1.18], glued: true }, { r: [0, face === 1 ? 0 : Math.PI, 0] }),
          );
        }
      }
    });
    return joinFoliage(wood, leaves);
  };
  return { far: () => assemble(false), near: () => assemble(true) };
}

// --- Arbres nus --------------------------------------------------------------

const bareLimbs: Outline[][] = [
  [limb(0, -0.4, 0.05, 3.2, 0.5, 0.3), limb(0, 2.7, 1.5, 5.4, 0.28, 0.1), limb(0, 2.9, -0.9, 6.5, 0.26, 0.08), limb(0.75, 4.0, 2.3, 4.7, 0.18, 0.07)],
  [limb(0, 1.9, -1.7, 4.4, 0.26, 0.09), limb(0, 2.8, 0.8, 6.9, 0.26, 0.08), limb(-0.9, 3.2, -1.1, 5.2, 0.17, 0.07)],
  [limb(0, 2.3, 1.7, 4.0, 0.25, 0.08), limb(0, 2.6, -1.2, 5.6, 0.25, 0.08), limb(-0.6, 4.1, -2.0, 5.0, 0.16, 0.06)],
];

function bareTree(near: boolean): BufferGeometry {
  const builder = new PaperBuilder();
  bareLimbs.forEach((limbs, i) => {
    limbs.forEach((outline, k) => {
      addSheet(
        builder,
        outline,
        { thickness: k === 0 && i === 0 ? 0.3 : 0.16, single: !near, openBelow: !near, color: PAPER.carton, edge: i === 0 && k === 0 ? PAPER.tranche : PAPER.ivoire, shade: [0.9, 1.08] },
        { r: [0, i * THIRD, 0] },
      );
      if (!near || k === 0) return;
      // Brindilles collées au bout des branches.
      const [, b, c] = outline as [[number, number], [number, number], [number, number], [number, number]];
      const tip: [number, number] = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
      const lean = Math.sign(tip[0]) || 1;
      const start: [number, number] = [tip[0] * 0.8, tip[1] - 0.7];
      addSheet(builder, limb(start[0], start[1], tip[0] + lean * 0.7, tip[1] - 0.05, 0.12, 0.05), { thickness: 0.1, color: PAPER.kraft, edge: PAPER.ivoire }, { r: [0, i * THIRD, 0], p: [0, 0, 0] });
    });
  });
  return builder.build();
}

export const TREE_MODELS: Record<TreeKind, TreeModel> = {
  oak: {
    ...leafy({
      vanes: settle(oakVanes),
      colors: ['#677C56', '#5C714E', '#72865F'],
      accents: ['#7F9264', '#6C815A', '#8A986A'],
      trunk: { height: 5.2, width: 0.62, forks: broadForks },
    }),
    crown: 3.2,
    height: 8.5,
    clearance: 2.6,
  },
  elm: {
    ...leafy({
      vanes: settle(elmVanes),
      colors: ['#848A57', PAPER.olive, '#8C925E'],
      accents: ['#999E69', '#8A905B', '#A3A672'],
      trunk: { height: 5, width: 0.56, forks: broadForks },
    }),
    crown: 3.3,
    height: 7.9,
    clearance: 2.3,
  },
  poplar: {
    ...leafy({
      vanes: poplarVanes,
      colors: ['#74865E', '#687B56', '#7C8D66'],
      accents: ['#8C9B72', '#7C8D66'],
      trunk: { height: 4.2, width: 0.4, forks: [] },
      spread: 0.45,
    }),
    crown: 1.5,
    height: 10.6,
    clearance: 1.4,
  },
  maple: {
    ...leafy({
      vanes: settle(mapleVanes),
      colors: [PAPER.ocre, '#C08F45', '#D0A458'],
      accents: ['#D9B066', PAPER.ocre, '#CF9C4C'],
      trunk: { height: 5, width: 0.56, forks: broadForks, color: PAPER.cartonFonce },
    }),
    crown: 3,
    height: 8.6,
    clearance: 2.3,
  },
  beech: {
    ...leafy({
      vanes: settle(beechVanes),
      colors: [PAPER.rouille, '#AE7241', '#C0854C'],
      accents: ['#C98F52', PAPER.rouille, '#C58647'],
      trunk: { height: 5.8, width: 0.6, forks: broadForks, color: PAPER.cartonFonce },
    }),
    crown: 2.8,
    height: 9.7,
    clearance: 2.9,
  },
  fir: {
    ...conifer(firVanes, ['#5B7050', PAPER.foret, '#647958'], ['#6E8362', '#637859'], 3.4, false),
    crown: 2.5,
    height: 10.2,
    clearance: 1.4,
  },
  spruce: {
    ...conifer(spruceVanes, ['#50664E', '#485B47', '#5A7056'], ['#637A60', '#566E55'], 3.4, false),
    crown: 1.9,
    height: 12.2,
    clearance: 1,
  },
  snowFir: {
    ...conifer(snowVanes, [PAPER.foret, '#4D6146', '#5D7151'], [], 2.8, true),
    crown: 2.5,
    height: 8.6,
    clearance: 1,
  },
  bare: { far: () => bareTree(false), near: () => bareTree(true), crown: 2.1, height: 6.9, clearance: 2.4 },
  blossom: {
    ...leafy({
      vanes: settle(blossomVanes),
      colors: [PAPER.petale, '#D5AB97', '#E3C0AE'],
      accents: ['#EBD3C4', '#E3C0AE', '#EEDFD0'],
      trunk: { height: 3, width: 0.36, forks: [limb(0, 0.9, 0.9, 2.3, 0.2, 0.1), limb(0, 1.1, -0.9, 2.4, 0.2, 0.1)] },
    }),
    crown: 2,
    height: 4.6,
    clearance: 1.5,
  },
};
