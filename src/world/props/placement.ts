import { MONTHS } from '../../data/months';
import { edgeDistance, footingHeight, MONTH_SIGNS, nearestTrack, padDistance, PATHS, ROAD, terrainHeight, waterDistance } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import type { Cluster, Piece } from '../buildings/cluster';
import { boat } from '../buildings/landmarks';
import { beehives, bench, cart, crates, fence, ladder, lamp, logPile, planter, scarecrow, SIGN_BOARD, signpost } from './furniture';
import type { SignKey } from './labels';

interface RoadSpot {
  x: number;
  z: number;
  /** Cap de la route, puis cap qui regarde la route depuis le bas-côté. */
  heading: number;
  inward: number;
}

/** Point du bas-côté à `s` mètres de janvier ; `side` = 1 à droite du visiteur. */
function roadside(s: number, side: number, offset: number): RoadSpot {
  const i = Math.min(ROAD.points.length - 2, Math.max(1, Math.round(s * 2)));
  const point = ROAD.points[i]!;
  const next = ROAD.points[i + 1]!;
  const previous = ROAD.points[i - 1]!;
  const heading = Math.atan2(next.x - previous.x, next.z - previous.z);
  return {
    x: point.x - Math.cos(heading) * offset * side,
    z: point.z + Math.sin(heading) * offset * side,
    heading,
    inward: heading + (side * Math.PI) / 2,
  };
}

const LANDSCAPE_GAP = { path: 1.7, sign: 2.2, water: 1.2, pad: 0.4 };

/** Le bas-côté est-il libre : ni chemin, ni pont, ni borne, ni plateau d'événement ? */
function isClear(x: number, z: number, radius: number): boolean {
  if (edgeDistance(x, z) < radius + 1.5 || waterDistance(x, z) < radius + LANDSCAPE_GAP.water || padDistance(x, z) < radius + LANDSCAPE_GAP.pad) return false;
  const path = nearestTrack(x, z, 'path');
  if (path && path.distance < LANDSCAPE_GAP.path + radius) return false;
  return !MONTH_SIGNS.some((sign) => Math.hypot(sign.x - x, sign.z - z) < LANDSCAPE_GAP.sign + radius);
}

/** Dénivelé sous un objet : le relief est en strates, un pied ne doit pas chevaucher une marche. */
function drop(x: number, z: number, radius: number): number {
  const heights = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => terrainHeight(x + dx! * radius, z + dz! * radius));
  return Math.max(...heights) - Math.min(...heights);
}

const placed: Array<{ x: number; z: number; piece: Piece }> = [];

function add(x: number, z: number, yaw: number, radius: number, height: number, draw: Piece['draw']): boolean {
  if (!isClear(x, z, radius) || drop(x, z, radius) > 0.2 || placed.some((other) => Math.hypot(other.x - x, other.z - z) < radius + 1.4)) return false;
  placed.push({ x, z, piece: { x, y: footingHeight(x, z, Math.min(radius, 0.8)), z, yaw, draw, detail: true, footprint: [[0, 0, radius, height]] } });
  return true;
}

function addBeside(s: number, side: number, offset: number, radius: number, height: number, draw: Piece['draw'], turn = 0): void {
  const spot = roadside(s, side, offset);
  add(spot.x, spot.z, spot.inward + turn, radius, height, draw);
}

/** Abscisse, sur la route, du centre de chaque mois. */
const monthS = MONTHS.map(({ x, z }) => {
  let best = 0;
  ROAD.points.forEach((point, i) => {
    const current = ROAD.points[best]!;
    if (Math.hypot(point.x - x, point.z - z) < Math.hypot(current.x - x, current.z - z)) best = i;
  });
  return best / 2;
});
const at = (month: number, shift: number): number => monthS[month - 1]! + shift;

// --- Poteaux indicateurs, à l'entrée des chemins -----------------------------

export interface SignLabel {
  key: SignKey;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export const SIGN_LABELS: SignLabel[] = [];

const DESTINATIONS: Record<string, SignKey> = {
  hameau: 'Le hameau', moulin: 'Le moulin', village: 'Le village', kiosque: 'Le kiosque', ponton: 'Le ponton', silos: 'Les silos',
  usine: 'Les ateliers', entrepots: 'Les entrepôts', hangar: 'Le hangar', 'grand-arbre': 'Le grand arbre', 'rocher-strates': 'Le rocher',
  lanterne: 'La lanterne', 'belvedere-annee': 'Le belvédère', 'belvedere-colline': 'Point de vue', 'sentier-cascade': 'La cascade',
};

for (const path of PATHS) {
  const key = DESTINATIONS[path.id];
  if (!key) continue;
  // Un chemin de site va du lieu à la route ; le sentier de la cascade, lui, part de la route.
  const points = key === 'La cascade' ? path.points : [...path.points].reverse();
  const i = points.findIndex((point) => (nearestTrack(point.x, point.z, 'road')?.distance ?? 99) > 4.4);
  if (i < 0) continue;
  // Premier emplacement plat, à l'écart de l'eau, et assez loin des bornes pour ne pas les masquer.
  const spots = [0, 3, 6, 9, 12].flatMap((shift) => {
    const near = points[i + shift];
    const far = points[Math.min(points.length - 1, i + shift + 12)];
    if (!near || !far || near === far) return [];
    const yaw = Math.atan2(-(far.z - near.z), far.x - near.x);
    return [1, -1].map((side) => ({ x: near.x + Math.sin(yaw) * 1.75 * side, z: near.z + Math.cos(yaw) * 1.75 * side, yaw }));
  });
  const spot = spots.find(({ x, z }) =>
    waterDistance(x, z) >= 1 && drop(x, z, 0.4) < 0.2 && MONTH_SIGNS.every((sign) => Math.hypot(sign.x - x, sign.z - z) > 4.5));
  if (!spot) continue;
  const { x, z, yaw } = spot;
  const y = terrainHeight(x, z);
  placed.push({ x, z, piece: { x, y, z, yaw: 0, draw: (kit) => signpost(kit, [yaw]), detail: true, footprint: [[0, 0, 0.25, 2.5]] } });
  SIGN_LABELS.push({ key, x, y: y + SIGN_BOARD.y, z, yaw });
}

// --- Bas-côtés, secteur par secteur : un rythme, jamais un semis régulier -----

/** Suite de travées qui épousent la route ; s'interrompt d'elle-même devant un chemin ou une borne. */
function fenceRun(from: number, to: number, side: number, offset: number, color: string = PAPER.kraft): void {
  for (let s = from; s < to; s += 2.2) {
    const a = roadside(s, side, offset);
    const b = roadside(s + 2.2, side, offset);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (!isClear(middle.x, middle.z, 0.9) || placed.some((o) => Math.hypot(o.x - middle.x, o.z - middle.z) < 1.5 && o.piece.scale === undefined)) continue;
    const y = Math.min(terrainHeight(a.x, a.z), terrainHeight(b.x, b.z));
    if (Math.abs(terrainHeight(a.x, a.z) - terrainHeight(b.x, b.z)) > 0.2 || drop(middle.x, middle.z, 0.9) > 0.2) continue;
    placed.push({
      x: middle.x,
      z: middle.z,
      piece: {
        x: a.x, y, z: a.z, yaw: Math.atan2(-(b.z - a.z), b.x - a.x), scale: length / 2.2, detail: true,
        draw: (kit) => fence(kit, Math.round(s * 10), color, true),
        footprint: [[0.4, 0, 0.35, 1], [1.1, 0, 0.35, 1], [1.8, 0, 0.35, 1]],
      },
    });
  }
}

const lamps = (month: number, shifts: number[], side: number): void => {
  shifts.forEach((shift, i) => addBeside(at(month, shift), i % 2 ? -side : side, 3.35, 0.25, 4, lamp));
};

lamps(1, [-8, 10], -1);
lamps(5, [-24, -12, 8, 20, 32], -1);
lamps(7, [-16, 12], -1);
lamps(9, [-26, -12, 8, 22], 1);
lamps(12, [-52, -38, -24, -11, -3], -1);

addBeside(at(1, 18), 1, 4, 0.8, 1, bench);
addBeside(at(4, 16), -1, 3.9, 0.8, 1, bench);
addBeside(at(5, 2), 1, 3.9, 0.8, 1, bench);
addBeside(at(6, 14), 1, 4, 0.8, 1, bench);
addBeside(at(7, 5), 1, 3.9, 0.8, 1, bench);
addBeside(at(10, 12), -1, 4, 0.8, 1, bench);
addBeside(at(11, 16), 1, 4, 0.8, 1, bench);
addBeside(at(12, -17), 1, 3.9, 0.8, 1, bench);
for (const [i, shift] of [-18, -5, 14, 26].entries()) addBeside(at(5, shift), i % 2 ? 1 : -1, 3.7, 0.75, 1, (kit) => planter(kit, 80 + i));

// Pont d'avril : banc tourné vers la rivière et le moulin, au nord.
for (const s of [190, 191.5, 193, 172, 170]) {
  const spot = roadside(s, -1, 4.6);
  if (add(spot.x, spot.z, Math.PI, 0.8, 1, bench)) break;
}

fenceRun(at(2, -26), at(2, -6), -1, 3.9);
fenceRun(at(2, 8), at(2, 26), 1, 3.9);
fenceRun(at(3, 8), at(3, 24), 1, 3.9);
fenceRun(at(4, 6), at(4, 26), 1, 3.9);
fenceRun(at(6, -26), at(6, -8), 1, 3.9, PAPER.ivoire);
fenceRun(at(8, 6), at(8, 24), 1, 3.9);
fenceRun(at(10, 20), at(10, 34), 1, 3.9);
fenceRun(at(11, -32), at(11, -8), -1, 3.9);
fenceRun(at(11, 8), at(11, 30), 1, 3.9);

addBeside(at(3, 14), -1, 5.4, 1.2, 1.6, cart, 0.5);
addBeside(at(8, -12), 1, 5.2, 1.2, 1.6, cart, -0.7);
addBeside(at(9, 15), -1, 4.6, 1, 1, (kit) => crates(kit, 91));
addBeside(at(10, -14), 1, 4.6, 1, 1.3, logPile, 0.3);
addBeside(at(10, 6), -1, 4.8, 1, 1.3, logPile, -0.4);

add(-44, 94, 0.4, 0.4, 2, scarecrow);
add(34.6, 72.5, 0.5, 1.4, 1, beehives);
add(60, 57.5, 0.2, 0.4, 2, ladder);

/** Barques tirées au sec sur la rive de juillet. */
for (const [x, z, yaw] of [[76, -4, 0.7], [79.5, -5, 0.35]] as const) add(x, z, yaw, 1.1, 0.6, (kit) => boat(kit, x < 78 ? PAPER.eauClaire : PAPER.ivoire));

/** Un groupe par secteur : dessiné d'un bloc, éliminé d'un bloc quand il sort du champ. */
export const ROADSIDE_CLUSTERS: Cluster[] = MONTHS.map((sector) => {
  const y = terrainHeight(sector.x, sector.z);
  const pieces = placed
    .filter(({ x, z }) => {
      const distance = (month: (typeof MONTHS)[number]) => Math.hypot(month.x - x, month.z - z);
      return MONTHS.every((other) => distance(sector) <= distance(other));
    })
    .map(({ piece }) => ({ ...piece, x: piece.x - sector.x, y: piece.y! - y, z: piece.z - sector.z }));
  return { id: `bas-cote-${sector.month}`, x: sector.x, y, z: sector.z, yaw: 0, pieces };
}).filter((cluster) => cluster.pieces.length > 0);
