import { SITES } from '../../data/landscape';
import { terrainHeight } from '../../lib/geography';
import { createRandom, TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import type { PaperBuilder, Placement } from '../../lib/paperBuilder';
import type { Obstacle, Site, SiteKind } from '../../types';
import { addPlate, addSheet, chunk, limb, shrink, type Outline } from './shapes';

const site = (kind: SiteKind): Site | undefined => SITES.find((candidate) => candidate.kind === kind);

// --- Grand arbre d'octobre, 17 u ---------------------------------------------

/** Masses de feuillage : position, rayon, hauteur, teinte. */
const CLUSTERS: Array<[x: number, y: number, z: number, rx: number, ry: number, tone: number]> = [
  [0.2, 14.4, -0.2, 4.2, 3.3, 0],
  [-4.2, 11.6, 0.8, 3.6, 2.8, 1],
  [4.4, 11.2, -0.6, 3.7, 2.8, 2],
  [0.6, 11.0, 4.0, 3.5, 2.6, 0],
  [-0.8, 11.6, -4.1, 3.5, 2.7, 2],
  [-4.8, 8.2, -2.4, 2.5, 1.9, 2],
  [5.0, 8.0, 2.6, 2.6, 1.9, 1],
];

/** Plus dorées que la forêt voisine : le grand arbre se repère de loin. */
const TONES: Array<[face: string, side: string, accent: string]> = [
  [PAPER.paille, '#D3B06B', '#E8CF98'],
  ['#D2A75C', '#C79B50', '#E0BE7E'],
  ['#D9B569', '#CBA259', '#E6CA90'],
];

export function addGreatTree(builder: PaperBuilder, leaves: PaperBuilder): void {
  const place = site('greatTree');
  if (!place) return;
  const root: Placement = { p: [place.x, terrainHeight(place.x, place.z), place.z], r: [0, 0.35, 0] };
  builder.at(root, () => {
    // Tronc : quatre feuilles épaisses à contreforts, croisées.
    const trunk = (flare: number, lean: number): Outline => [
      [-flare, -0.3], [flare * 0.92, -0.3], [1.0, 1.1], [0.72, 3.4], [0.78 + lean, 6.4], [0.5 + lean, 9.6], [-0.4 + lean, 9.6], [-0.7 + lean, 6.2], [-0.74, 3.2], [-1.05, 1.0],
    ];
    [2.2, 1.9, 2.3, 1.8].forEach((flare, i) => {
      addSheet(builder, trunk(flare, i % 2 ? 0.1 : -0.1), { thickness: 0.34, color: i % 2 ? PAPER.carton : '#9A7850', shade: [0.82, 1.06] }, { r: [0, (i * Math.PI) / 4, 0] });
    });

    // Charpentes : une branche plate vers chaque masse de feuillage.
    CLUSTERS.slice(1).forEach(([x, y, z]) => {
      const reach = Math.hypot(x, z);
      const start = y > 9 ? 5.4 : 3.8;
      addSheet(builder, limb(0.2, start, reach, y - 0.4, 0.78, 0.34), { thickness: 0.3, color: PAPER.carton, shade: [0.86, 1.04] }, { r: [0, Math.atan2(-z, x), 0] });
    });

    // Feuilles tombées au pied, posées à plat.
    const random = createRandom(77);
    for (let i = 0; i < 34; i++) {
      const angle = random() * TAU;
      const distance = 2.2 + Math.sqrt(random()) * 4.4;
      const color = [PAPER.ocre, PAPER.rouille, PAPER.paille][i % 3]!;
      addPlate(builder, chunk(0.2 + random() * 0.14, 0.13 + random() * 0.08, 5, i + 200, 0.15), 0.02 + (i % 4) * 0.02, 0.04, { top: color, side: PAPER.tranche }, {
        p: [Math.cos(angle) * distance, 0, Math.sin(angle) * distance],
        r: [0, random() * TAU, 0],
      });
    }
  });
  leaves.at(root, () => {
    CLUSTERS.forEach(([x, y, z, rx, ry, tone], k) => {
      const [face, side, accent] = TONES[tone]!;
      leaves.at({ p: [x, y, z], r: [0, k * 0.7, 0] }, () => {
        for (let vane = 0; vane < 3; vane++) {
          const outline = chunk(rx, ry, 9, k * 9 + vane + 3, 0.1);
          leaves.at({ r: [0, (vane * Math.PI) / 3, 0] }, () => {
            addSheet(leaves, outline, { thickness: 0.24, color: vane === 1 ? side : face, shade: [0.76, 1.08] });
            for (const wing of [1, -1] as const) {
              for (const front of [1, -1] as const) {
                const leaf = shrink(chunk(rx * 0.36, ry * 0.52, 6, k * 5 + vane + wing + front + 20, 0.12), 1, 1, 0);
                addSheet(leaves, leaf, { thickness: 0.14, color: accent, shade: [0.84, 1.08], glued: true }, { p: [wing * rx * 0.52, ry * 0.08 * front, front * 0.32], r: [0, front === 1 ? 0 : Math.PI, 0] });
              }
            }
          });
        }
      });
    });
  });
}

// --- Rocher en strates de novembre, 10 u -------------------------------------

/** Plaques de bas en haut : `[rayon x, rayon z, épaisseur, décalage x, décalage z]`. Le profil se creuse puis surplombe. */
const STRATA: Array<[rx: number, rz: number, thickness: number, x: number, z: number]> = [
  [5.0, 3.9, 0.9, 0, 0],
  [4.4, 3.4, 1.2, -0.2, -0.1],
  [3.5, 2.8, 1.0, -0.5, 0.1],
  [2.8, 2.2, 1.3, -0.3, 0],
  [2.5, 2.0, 0.9, 0.1, 0.1],
  [3.3, 2.4, 1.1, 0.5, 0],
  [4.1, 2.8, 1.2, 0.8, -0.1],
  [3.6, 2.5, 0.9, 1.1, -0.2],
  [2.6, 1.8, 1.0, 1.4, -0.3],
  [1.5, 1.1, 0.7, 1.7, -0.3],
];
const SIDES = [PAPER.rocheOmbre, PAPER.beige, PAPER.carton, PAPER.tranche, PAPER.roche, PAPER.carton, PAPER.beige, PAPER.rocheOmbre, PAPER.tranche, PAPER.roche];

export function addStrataRock(builder: PaperBuilder): void {
  const place = site('strataRock');
  if (!place) return;
  builder.at({ p: [place.x, terrainHeight(place.x, place.z), place.z], r: [0, -0.3, 0] }, () => {
    let y = -0.3;
    STRATA.forEach(([rx, rz, thickness, x, z], i) => {
      const above = STRATA[i + 1];
      addPlate(builder, chunk(rx, rz, 11, 60 + i * 3, 0.09), y, thickness, { top: above ? PAPER.roche : '#C3BAA8', side: SIDES[i]!, bottom: i > 3 }, { p: [x, 0, z] });
      // Un feuillet plus fin, en retrait, sépare deux strates : le carton contrecollé.
      if (i > 0 && i % 2 === 0) {
        addPlate(builder, chunk(rx * 1.035, rz * 1.035, 11, 60 + i * 3, 0.09), y + thickness * 0.38, thickness * 0.2, { top: PAPER.roche, side: PAPER.ivoire, bottom: true }, { p: [x, 0, z] });
      }
      y += thickness;
    });
    // Aiguille voisine et éboulis.
    let small = -0.3;
    [[1.5, 1.2, 0.9], [1.2, 1.0, 0.8], [0.85, 0.75, 0.9], [1.1, 0.85, 0.6], [0.7, 0.5, 0.5]].forEach(([rx, rz, thickness], i) => {
      addPlate(builder, chunk(rx!, rz!, 7, 90 + i, 0.12), small, thickness!, { top: PAPER.roche, side: SIDES[(i * 3 + 1) % 10]!, bottom: i > 2 }, { p: [-5.0 + i * 0.08, 0, 2.6] });
      small += thickness!;
    });
  });
}

/** Un disque par masse au sol, assez pour arrêter le promeneur sans le gêner. */
export function landmarkObstacles(): Obstacle[] {
  const obstacles: Obstacle[] = [];
  const tree = site('greatTree');
  if (tree) {
    const canopy = {
      radius: Math.max(...CLUSTERS.map(([x, , z, rx]) => Math.hypot(x, z) + rx)),
      clearance: Math.min(...CLUSTERS.map(([, y, , , ry]) => y - ry)),
    };
    obstacles.push({ x: tree.x, z: tree.z, radius: 1.5, height: Math.max(...CLUSTERS.map(([, y, , , ry]) => y + ry)), canopy });
  }
  const rock = site('strataRock');
  if (rock) {
    const at = (x: number, z: number, radius: number, height: number) => {
      const cos = Math.cos(-0.3);
      const sin = Math.sin(-0.3);
      obstacles.push({ x: rock.x + x * cos + z * sin, z: rock.z - x * sin + z * cos, radius, height });
    };
    at(-1.7, 0, 3.3, 9);
    at(1.8, 0, 3.2, 9);
    at(-5, 2.6, 1.3, 4);
  }
  return obstacles;
}
