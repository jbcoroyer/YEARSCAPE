import { Color } from 'three';
import { createRandom } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { addBoard, type Frame } from './ribbon';
import type { SheetMesh } from './sheetMesh';

/** Nuages suspendus au-dessus des montagnes, jamais au-dessus de la route : `[x, y, z, largeur]`. */
const CLOUDS: Array<[x: number, y: number, z: number, width: number]> = [
  [-152, 58, -92, 30],
  [-108, 62, -98, 20],
  [-46, 58, -101, 27],
  [40, 61, -101, 21],
  [88, 58, -90, 31],
  [150, 59, -88, 24],
];
const THREAD_LENGTH = 70;

/** Une feuille verticale prend peu de lumière : on compense pour qu'elle s'affiche ivoire. */
const FRONT = new Color(PAPER.ivoire).multiply(new Color(1.2, 1.22, 1.32));
const BACK = new Color(PAPER.ivoire).lerp(new Color(PAPER.beige), 0.35).multiply(new Color(1.1, 1.12, 1.2));
const THREAD = new Color(PAPER.kraft);

/** Base droite et bosses à facettes, comme découpées au cutter. */
function cloudOutline(random: () => number, width: number, height: number): Array<[number, number]> {
  const lobes = 3 + Math.floor(random() * 2);
  const peak = 0.3 + random() * 0.4;
  const outline: Array<[number, number]> = [[-width / 2, 0], [width / 2, 0]];
  for (let k = lobes - 1; k >= 0; k--) {
    const center = -width / 2 + ((k + 0.5) / lobes) * width;
    const reach = (width / lobes / 2) * 1.02;
    const rise = height * (1 - 0.62 * Math.min(1, Math.abs((k + 0.5) / lobes - peak) * 2)) * (0.9 + random() * 0.2);
    for (const angle of [0.32, 0.9, 1.5, 2.15, 2.8]) {
      outline.push([center + Math.cos(angle) * reach, rise * (0.45 + 0.55 * Math.sin(angle))]);
    }
  }
  return outline;
}

export function addClouds(mesh: SheetMesh): void {
  mesh.bare = 1;
  const random = createRandom(58);
  for (const [x, y, z, width] of CLOUDS) {
    const turn = (random() - 0.5) * 0.3;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const height = width * (0.3 + random() * 0.06);
    const sheet = (shiftX: number, shiftY: number, back: number): Frame => (u, v, depth) => {
      const d = depth - back;
      return [x + (u + shiftX) * cos + d * sin, y + v + shiftY, z - (u + shiftX) * sin + d * cos];
    };
    addBoard(mesh, cloudOutline(random, width, height), sheet(0, 0, 0), 0.4, FRONT);
    addBoard(mesh, cloudOutline(random, width * 0.82, height * 1.05), sheet(width * (random() < 0.5 ? -0.16 : 0.16), height * 0.24, 1.3), 0.4, BACK);
    addBoard(mesh, [[-0.09, height * 0.5], [0.09, height * 0.5], [0.09, THREAD_LENGTH], [-0.09, THREAD_LENGTH]], sheet(0, 0, 0.6), 0.18, THREAD);
  }
  mesh.bare = 0;
}
