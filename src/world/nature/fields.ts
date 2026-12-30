import { BoxGeometry, Color, CylinderGeometry } from 'three';
import { FIELDS } from '../../data/landscape';
import { nearestTrack, padDistance, terrainHeight, waterDistance } from '../../lib/geography';
import { createRandom } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import type { PaperBuilder } from '../../lib/paperBuilder';
import type { FieldZone, Obstacle, Point2 } from '../../types';
import { addSheet, type Outline } from './shapes';

const FURROW = 1.2;

export const toWorld = (field: FieldZone, x: number, z: number): Point2 => {
  const cos = Math.cos(field.rotation);
  const sin = Math.sin(field.rotation);
  return { x: field.x + x * cos + z * sin, z: field.z - x * sin + z * cos };
};

const groundOf = (field: FieldZone): number => terrainHeight(field.x, field.z);

/** Une bande s'interrompt devant un chemin, une rive, un plateau ou une marche du terrain. */
function isTillable(field: FieldZone, x: number, z: number): boolean {
  const p = toWorld(field, x, z);
  const hit = nearestTrack(p.x, p.z);
  if (hit && hit.distance < hit.track.halfWidth + (hit.track.kind === 'road' ? 1.6 : 0.7)) return false;
  return padDistance(p.x, p.z) > 0.4 && waterDistance(p.x, p.z) > 1.5 && Math.abs(terrainHeight(p.x, p.z) - groundOf(field)) < 0.01;
}

interface Row {
  z: number;
  from: number;
  to: number;
  index: number;
}

/** Sillons parallèles, aux bouts irréguliers, coupés autour des obstacles. */
function rowsOf(field: FieldZone, seed: number): Row[] {
  const random = createRandom(seed);
  const count = Math.floor(field.depth / FURROW);
  const rows: Row[] = [];
  for (let index = 0; index < count; index++) {
    const z = (index - (count - 1) / 2) * FURROW;
    const left = -field.width / 2 + random() * 0.9;
    const right = field.width / 2 - random() * 0.9;
    let start: number | null = null;
    for (let x = left; x <= right + 0.49; x += 0.5) {
      const open = x <= right && isTillable(field, x, z - 0.6) && isTillable(field, x, z + 0.6);
      if (open && start === null) start = x;
      if (!open && start !== null) {
        if (x - 0.5 - start > 2) rows.push({ z, from: start, to: x - 0.5, index });
        start = null;
      }
    }
    if (start !== null && right - start > 2) rows.push({ z, from: start, to: right, index });
  }
  return rows;
}

const EDGE = new Color(PAPER.tranche);

/** Bande de carton posée à plat : dessus teinté, tranches kraft, pas de dessous. */
function bed(builder: PaperBuilder, row: Row, width: number, height: number, color: string): void {
  const face = new Color(color);
  const geometry = new BoxGeometry(row.to - row.from, height, width);
  // Ordre des faces de BoxGeometry : +x, -x, +y, -y, +z, -z. On retire le dessous.
  geometry.setIndex(Array.from(geometry.index!.array).filter((_, i) => i < 18 || i >= 24));
  geometry.clearGroups();
  geometry.addGroup(0, 12, 1);
  geometry.addGroup(12, 6, 0);
  geometry.addGroup(18, 12, 1);
  builder.add(geometry, { p: [(row.from + row.to) / 2, height / 2 - 0.02, row.z] }, (group) => (group === 0 ? face : EDGE));
}

/** Rang dressé : une feuille au bord haut taillé en épis ou en feuilles. */
function standing(builder: PaperBuilder, row: Row, height: number, tooth: number, color: string, seed: number): void {
  const random = createRandom(seed);
  const outline: Outline = [[row.from + 0.2, 0], [row.to - 0.2, 0]];
  const count = Math.max(2, Math.round((row.to - row.from - 0.4) / tooth));
  const step = (row.to - row.from - 0.4) / count;
  for (let i = 0; i < count; i++) {
    const right = row.to - 0.2 - i * step;
    outline.push([right, height * (0.62 + random() * 0.08)], [right - step * (0.4 + random() * 0.2), height * (0.9 + random() * 0.2)]);
  }
  outline.push([row.from + 0.2, height * 0.64]);
  addSheet(builder, outline, { thickness: 0.12, color, edge: '#E6CD97', shade: [0.78, 1.06], openBelow: true, single: true }, { p: [0, 0.1, row.z], r: [(random() - 0.5) * 0.12, 0, 0] });
}

/** Sillon plié : deux pentes de papier, un côté au soleil, l'autre à l'ombre. */
function ridge(builder: PaperBuilder, row: Row, height: number, color: string): void {
  const profile: Outline = [[-0.52, 0], [0.52, 0], [0.12, height], [-0.12, height]];
  addSheet(builder, profile, { thickness: row.to - row.from, color: PAPER.tranche, edge: color, openBelow: true }, { p: [(row.from + row.to) / 2, 0.08, row.z], r: [0, Math.PI / 2, 0] });
}

const BALE_SITES: Record<string, Array<[x: number, z: number, turn: number]>> = {
  'ble-1': [[-7, -3.5, 0.3], [-2.5, 1.2, 1.2], [3.8, -2.8, 0.5], [7.2, 3, 1.9], [-6.5, 3.8, 2.4]],
  'ble-2': [[-7, 5.6, 0.7], [-1.8, 6.6, 1.7], [4.6, 5.4, 0.2]],
  'ble-3': [[8, 3.6, 0.9], [10.4, -1.5, 2.1], [6.4, -4.4, 0.1]],
};

const balesOf = (field: FieldZone) => (BALE_SITES[field.id] ?? []).filter(([x, z]) => isTillable(field, x, z));

function bale(builder: PaperBuilder, x: number, z: number, turn: number): void {
  const straw = new Color(PAPER.paille);
  const shade = new Color('#C9A966');
  const wrap = new Color('#D3B475');
  builder.at({ p: [x, 0.86, z], r: [0, turn, Math.PI / 2] }, () => {
    builder.add(new CylinderGeometry(0.85, 0.85, 1.3, 10), {}, (group) => (group === 0 ? wrap : straw));
    for (const side of [1, -1]) {
      builder.add(new CylinderGeometry(0.56, 0.56, 0.07, 9, 1, false), { p: [0, side * 0.66, 0] }, (group) => (group === 0 ? EDGE : shade));
      builder.add(new CylinderGeometry(0.27, 0.27, 0.13, 7, 1, false), { p: [0, side * 0.67, 0] }, (group) => (group === 0 ? EDGE : straw));
    }
    builder.add(new CylinderGeometry(0.88, 0.88, 0.1, 10, 1, true), { p: [0, 0.3, 0] }, () => EDGE);
    builder.add(new CylinderGeometry(0.88, 0.88, 0.1, 10, 1, true), { p: [0, -0.3, 0] }, () => EDGE);
  });
}

function addField(builder: PaperBuilder, field: FieldZone, seed: number): void {
  const rows = rowsOf(field, seed);
  builder.at({ p: [field.x, groundOf(field), field.z], r: [0, field.rotation, 0] }, () => {
    for (const row of rows) {
      const even = row.index % 2 === 0;
      if (field.crop === 'wheat') {
        // Une partie du champ est moissonnée : chaume ras et bottes. Le reste est debout.
        const harvested = field.id === 'ble-1' || (field.id === 'ble-2' && row.z > 3);
        const limit = field.id === 'ble-3' ? 4.5 : Infinity;
        bed(builder, row, FURROW * 0.96, even ? 0.26 : 0.14, even ? (harvested ? '#D9BE86' : PAPER.paille) : harvested ? '#CDB079' : '#D2AF6A');
        if (!harvested) {
          const cut = { ...row, to: Math.min(row.to, limit) };
          if (cut.to - cut.from > 2) standing(builder, cut, even ? 0.95 : 0.8, 0.8, even ? PAPER.paille : '#D3AE62', seed + row.index * 3);
        }
      }
      if (field.crop === 'ploughed') {
        bed(builder, row, FURROW, 0.12, '#B59A74');
        ridge(builder, row, 0.34, even ? '#CDB48E' : '#C0A47B');
        if (row.index % 3 === 1) sprouts(builder, row);
      }
      if (field.crop === 'hedged') {
        const third = row.index % 4;
        bed(builder, row, FURROW * 0.98, even ? 0.24 : 0.14, third === 0 ? '#8F9A66' : third === 2 ? PAPER.sauge : '#B4B98A');
        if (even) standing(builder, row, 0.6, 1.05, third === 0 ? PAPER.olive : '#8E9C74', seed + row.index);
      }
      if (field.crop === 'orchard') bed(builder, row, FURROW * 0.98, even ? 0.22 : 0.13, even ? '#A9B376' : '#B6BC84');
    }
    for (const [x, z, turn] of balesOf(field)) bale(builder, x, z, turn);
  });
}

/** Jeunes pousses : petits plis verts sur la crête du sillon. */
function sprouts(builder: PaperBuilder, row: Row): void {
  for (let x = row.from + 0.9; x < row.to - 0.6; x += 2.1) {
    addSheet(builder, [[-0.05, 0], [0.05, 0], [0.24, 0.3], [0, 0.16], [-0.24, 0.32]], { thickness: 0.05, color: '#94A266', openBelow: true, single: true, shade: [0.9, 1.1] }, { p: [x, 0.33, row.z], r: [0, x * 1.7, 0] });
  }
}

export function addFields(builder: PaperBuilder): void {
  FIELDS.forEach((field, i) => addField(builder, field, 300 + i * 40));
}

/** Verger : six rangs de quatre arbres, légèrement décalés à la main. */
export function orchardSpots(): Point2[] {
  const spots: Point2[] = [];
  const random = createRandom(64);
  for (const field of FIELDS) {
    if (field.crop !== 'orchard') continue;
    for (let i = 0; i < 6; i++) {
      for (let k = 0; k < 4; k++) {
        const x = (i - 2.5) * 4.3 + (random() - 0.5) * 0.5;
        const z = (k - 1.5) * 4.1 + (random() - 0.5) * 0.5;
        if (isTillable(field, x, z)) spots.push(toWorld(field, x, z));
      }
    }
  }
  return spots;
}

export const fieldObstacles = (): Obstacle[] =>
  FIELDS.flatMap((field) => balesOf(field).map(([x, z]) => ({ ...toWorld(field, x, z), radius: 0.95, height: 1.7 })));
