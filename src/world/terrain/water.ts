import { Color } from 'three';
import { edgeDistance, LAKES, lakeOutline, RIVER, STREAM, WATER_Y, waterSurface, type Waterway } from '../../lib/geography';
import { createGrid, distanceField } from '../../lib/geography/grid';
import { createRandom, lerp, noise2, smoothstep, TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { cutTile, edgeGrid, forEachTile, tileBounds } from './contours';
import { fillPiece } from './plates';
import { layRibbon, stationsOf, type Point3 } from './ribbon';
import type { SheetMesh } from './sheetMesh';

const IVORY = new Color(PAPER.ivoire);
const WATER = new Color(PAPER.eau);
const CURRENT = new Color(PAPER.eauClaire);
const EDGE = new Color(PAPER.tranche);

/** La feuille ivoire glisse sous la rive ; la bleue s'arrête avant et laisse voir le liseré. */
const UNDER_BANK = 0.6;
const HEM = 0.6;
/** Sur une pente, la rive est en escalier : la feuille ivoire y déborderait en dents de scie. */
const UNDER_STEPS = 0.1;
const SHEET_GAP = 0.08;
const BAND_LIFT = SHEET_GAP + 0.06;

/** Première position où un cours d'eau atteint le niveau du lac ou de l'étang. */
const mouthOf = ({ points }: Waterway): number => points.findIndex(({ x, z }) => waterSurface(x, z) <= WATER_Y + 0.01);

/** Distance à l'eau dormante : lacs, puis rivière en aval du lac. */
function calmDistance(): Float32Array {
  const start = mouthOf(RIVER);
  const { distance, nearest } = distanceField(RIVER.points.slice(start), 12);
  return createGrid((x, z, i) => {
    let d = nearest[i]! < 0 ? 100 : distance[i]! - RIVER.halfWidths[start + nearest[i]!]!;
    LAKES.forEach((lake, index) => {
      if (Math.abs(x - lake.x) > lake.radiusX + 12 || Math.abs(z - lake.z) > lake.radiusZ + 12) return;
      const angle = Math.atan2((z - lake.z) / lake.radiusZ, (x - lake.x) / lake.radiusX);
      const r = Math.hypot((x - lake.x) / lake.radiusX, (z - lake.z) / lake.radiusZ);
      d = Math.min(d, (r - lakeOutline(index, angle)) * lake.radiusZ);
    });
    return d;
  });
}

function addCalmWater(mesh: SheetMesh): void {
  const distance = calmDistance();
  const edges = edgeGrid();
  const layers = [
    { reach: UNDER_BANK, y: WATER_Y, color: IVORY },
    { reach: -HEM, y: WATER_Y + SHEET_GAP, color: WATER },
  ];
  for (const { reach, y, color } of layers) {
    const field = distance.map((d, i) => Math.min(reach - d, edges[i]!));
    forEachTile((tile) => {
      if (tileBounds(field, tile)[1] < 0) return;
      const { pieces, cuts } = cutTile(field, tile, 0.2);
      for (const piece of pieces) fillPiece(mesh, piece, () => y, () => color);
      // La coupe de la maquette montre la tranche de l'eau ; ailleurs, la rive la cache.
      for (const cut of cuts) {
        for (let i = 0; i < cut.length - 1; i++) {
          const p = cut[i]!;
          const q = cut[i + 1]!;
          if (edgeDistance(p.x, p.z) > 0.6 || edgeDistance(q.x, q.z) > 0.6) continue;
          mesh.quad([p.x, -1, p.z], [p.x, y, p.z], [q.x, y, q.z], [q.x, -1, q.z], color === WATER ? WATER : EDGE);
        }
      }
    });
  }
}

/** Le courant descend par plis : un palier, une chute, un palier. */
function foldedProfile(waterway: Waterway, rise: number): Point3[] {
  const mouth = mouthOf(waterway);
  return waterway.points.slice(0, mouth + 3).map(({ x, z, y }, i) => {
    const level = Math.floor(y / rise);
    const folded = rise * (level + smoothstep(0.32, 0.68, y / rise - level));
    // La dernière chute plonge juste sous la surface dormante.
    return { x, z, y: lerp(folded, WATER_Y - 0.12, smoothstep(mouth - 5, mouth + 1, i)) };
  });
}

function addSlopingWater(mesh: SheetMesh, waterway: Waterway, rise: number): Point3[] {
  const profile = foldedProfile(waterway, rise);
  const line = stationsOf(profile);
  const half = waterway.halfWidths[0]!;
  const hem = Math.min(HEM, half * 0.3);
  layRibbon(mesh, line, -half - UNDER_STEPS, half + UNDER_STEPS, 0, IVORY);
  layRibbon(mesh, line, -half + hem, half - hem, SHEET_GAP, WATER);
  return profile;
}

/** Trois bandes superposées, de la crête du gradin jusqu'au lac. */
function addCascade(mesh: SheetMesh, profile: Point3[]): void {
  const strips = [
    { from: 9.6, to: -9, side: -1.45, width: 1.5, lift: 0.18 },
    { from: 8.6, to: -9, side: 1.5, width: 1.25, lift: 0.18 },
    { from: 9.1, to: -9, side: 0.15, width: 1.1, lift: 0.3 },
  ];
  strips.forEach(({ from, to, side, width, lift }, k) => {
    const line = stationsOf(profile.filter(({ y }) => y <= from && y >= to));
    const edge = (sign: number) => (i: number) => side + sign * (width / 2) * (0.85 + 0.25 * noise2(i * 0.3 + k * 9, sign * 5));
    layRibbon(mesh, line, edge(-1), edge(1), lift, k === 2 ? IVORY : CURRENT);
  });
}

/** Bande de courant : une lanière ondulée, effilée aux deux bouts. */
function addCurrent(mesh: SheetMesh, points: Point3[], width: number, phase: number): void {
  const last = points.length - 1;
  const middle = (i: number) => Math.sin(i * 0.55 + phase) * 0.28;
  const half = (i: number) => (width / 2) * Math.min(1, 0.15 + Math.min(i, last - i) * 0.45);
  layRibbon(mesh, stationsOf(points), (i) => middle(i) - half(i), (i) => middle(i) + half(i), BAND_LIFT, CURRENT);
}

function addCurrents(mesh: SheetMesh): void {
  const random = createRandom(715);
  const start = RIVER.points.findIndex(({ z, x }) => z > -12 && x < 68);
  for (let at = start; at < RIVER.points.length - 30; ) {
    const length = 7 + Math.floor(random() * 8);
    const side = (random() - 0.5) * 3.2;
    const line = stationsOf(RIVER.points.slice(at, at + length * 2).filter((p, i) => i % 2 === 0 && edgeDistance(p.x, p.z) > 2));
    if (line.length > 4) addCurrent(mesh, line.map((p) => ({ x: p.x + p.nx * side, y: WATER_Y, z: p.z + p.nz * side })), 0.4, random() * TAU);
    at += Math.floor(length * (0.9 + random() * 0.6));
  }
  LAKES.forEach((lake, index) => {
    const rings = index === 0 ? [0.84, 0.66, 0.48, 0.28] : [0.72, 0.42];
    rings.forEach((ring) => {
      const arcs = ring > 0.6 ? 3 : 2;
      for (let k = 0; k < arcs; k++) {
        const from = ((k + random() * 0.5) / arcs) * TAU;
        const sweep = (0.3 + random() * 0.3) * (TAU / arcs);
        const count = Math.max(6, Math.round((sweep * ring * lake.radiusX) / 1.3));
        const line = Array.from({ length: count }, (_, i) => {
          const angle = from + (sweep * i) / (count - 1);
          const r = ring * lakeOutline(index, angle);
          return { x: lake.x + Math.cos(angle) * lake.radiusX * r, y: WATER_Y, z: lake.z + Math.sin(angle) * lake.radiusZ * r };
        });
        addCurrent(mesh, line, 0.4, random() * TAU);
      }
    });
  });
}

export function addWater(mesh: SheetMesh): void {
  mesh.bare = 1;
  addCalmWater(mesh);
  addCascade(mesh, addSlopingWater(mesh, RIVER, 1.4));
  addSlopingWater(mesh, STREAM, 0.75);
  addCurrents(mesh);
  mesh.bare = 0;
}
