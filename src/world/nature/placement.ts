import { SORTED_EVENTS } from '../../data/events';
import { FIELDS, FORESTS, SITES } from '../../data/landscape';
import {
  edgeDistance, eventRadius, footingHeight, isFree, nearestTrack, padDistance, RIVER, seasonAt, slopeAt, smoothHeight, terrainHeight,
  WALK_MAX_Y, WATERWAYS, waterDistance, waterSurface,
} from '../../lib/geography';
import { clamp, createRandom, lerp, noise2, smoothstep, TAU } from '../../lib/math';
import type { ForestZone, Point2 } from '../../types';
import { BOULDERS, FOREST_MIX, FOREST_OVERRIDES, GROVES, MEADOWS, SIGHTLINES } from './composition';
import { orchardSpots, toWorld } from './fields';
import { TREE_MODELS, type TreeKind } from './trees';

export interface Plant extends Point2 {
  y: number;
  /** Échelle générale, puis étirement vertical. */
  scale: number;
  stretch: number;
  rotation: number;
  /** Écart de teinte dans [-1, 1], traduit en quelques pour cent. */
  tint: number;
}

export interface Tree extends Plant {
  kind: TreeKind;
}

export interface Vegetation {
  trees: Tree[];
  bushes: Plant[];
  rocks: Plant[];
  grass: Plant[];
  flowers: Plant[];
  reeds: Plant[];
}

/** Grille de voisinage : refuse un pied trop proche d'un autre. */
class Spacing {
  private cells = new Map<number, Array<Point2 & { r: number }>>();
  constructor(private readonly cell = 6) {}
  private key = (i: number, j: number) => i * 1000 + j;

  isClear(x: number, z: number, r: number): boolean {
    const i = Math.floor(x / this.cell);
    const j = Math.floor(z / this.cell);
    for (let a = i - 1; a <= i + 1; a++) {
      for (let b = j - 1; b <= j + 1; b++) {
        for (const other of this.cells.get(this.key(a, b)) ?? []) {
          if (Math.hypot(other.x - x, other.z - z) < r + other.r) return false;
        }
      }
    }
    return true;
  }

  add(x: number, z: number, r: number): void {
    const key = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
    const cell = this.cells.get(key);
    if (cell) cell.push({ x, z, r });
    else this.cells.set(key, [{ x, z, r }]);
  }
}

/** Rayon sans feuillage autour d'un événement, au moins. */
const EVENT_CLEARING = 8;

/** Portée de l'écran que fait un arbre, par unité de hauteur, sous la plongée d'une fiche. */
const SHADE = 1.1;

/**
 * `swing` : de combien la vue peut tourner autour du sud sans qu'un arbre cache le lieu.
 * `y` : altitude du lieu, là où un arbre planté plus haut sur la pente compte davantage.
 */
const places = [
  ...SORTED_EVENTS.map((event) => ({ x: event.positionX, z: event.positionZ, radius: eventRadius(event), swing: TAU / 8, y: terrainHeight(event.positionX, event.positionZ) })),
  ...SITES.map(({ x, z, radius }) => ({ x, z, radius, swing: 0, y: null })),
];

const crowdsEvent = (x: number, z: number, reach: number): boolean =>
  SORTED_EVENTS.some((event) => Math.hypot(x - event.positionX, z - event.positionZ) < Math.max(EVENT_CLEARING, eventRadius(event) + 0.4) + reach);

/** Vrai si l'arbre masquerait un lieu vu du sud, ou un point de vue. */
function blocksView(x: number, z: number, height: number): boolean {
  for (const place of places) {
    const dx = x - place.x;
    const dz = z - place.z;
    const yaw = clamp(Math.atan2(dx, dz), -place.swing, place.swing);
    const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const aside = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
    const reach = place.y === null ? height * 0.9 : (terrainHeight(x, z) - place.y + height) * SHADE;
    if (ahead > 0 && ahead < place.radius + reach && aside < place.radius * 0.8) return true;
  }
  return SIGHTLINES.some((view) => {
    const dx = x - view.x;
    const dz = z - view.z;
    const ahead = dx * Math.sin(view.heading) + dz * Math.cos(view.heading);
    const aside = Math.abs(dx * Math.cos(view.heading) - dz * Math.sin(view.heading));
    return ahead > -3 && ahead < view.reach && aside < 5 + ahead * 0.32;
  });
}

const DIRECTIONS = Array.from({ length: 8 }, (_, k) => ({ x: Math.cos((k / 8) * TAU), z: Math.sin((k / 8) * TAU) }));

/** Vrai si toute l'emprise repose sur une seule plaque. */
function isLevel(x: number, z: number, radius: number): boolean {
  const ground = terrainHeight(x, z);
  return DIRECTIONS.every((to) => terrainHeight(x + to.x * radius, z + to.z * radius) === ground);
}

/** Pied à plat le plus proche : à moins de `reach`, on quitte la tranche pour la terrasse voisine. */
function levelSpot(x: number, z: number, radius: number, reach: number): Point2 | null {
  if (isLevel(x, z, radius)) return { x, z };
  for (let step = 0.5; step <= reach; step += 0.5) {
    for (const to of DIRECTIONS) {
      const spot = { x: x + to.x * step, z: z + to.z * step };
      if (isLevel(spot.x, spot.z, radius)) return spot;
    }
  }
  return null;
}

/** Un arbre tient ici si sa couronne est dégagée et la vue libre. Son pied est déjà à plat. */
function treeFits(kind: TreeKind, x: number, z: number, scale: number, inField: boolean): boolean {
  const { crown, clearance, height } = TREE_MODELS[kind];
  const reach = crown * scale;
  if (!isFree(x, z, 1.1, { fields: inField }) || padDistance(x, z) < reach + 0.4 || crowdsEvent(x, z, reach)) return false;
  const hit = nearestTrack(x, z);
  if (hit && hit.distance < (hit.track.kind === 'road' ? 2.8 : 1.4) + reach * 0.85) return false;
  const y = terrainHeight(x, z);
  if (waterDistance(x, z) < 1.8 || edgeDistance(x, z) < reach || y > WALK_MAX_Y) return false;
  for (const to of DIRECTIONS) {
    const ground = terrainHeight(x + to.x * reach * 0.85, z + to.z * reach * 0.85);
    if (ground > y + clearance * scale || ground < y - 6) return false;
  }
  return !blocksView(x, z, height * scale);
}

function pick(mix: Array<[TreeKind, number]>, value: number): TreeKind {
  let rest = value;
  for (const [kind, share] of mix) {
    rest -= share;
    if (rest <= 0) return kind;
  }
  return mix[0]![0];
}

function plant(random: () => number, x: number, z: number, y: number, scale: number): Plant {
  return { x, z, y, scale, stretch: 0.93 + random() * 0.16, rotation: random() * TAU, tint: random() * 2 - 1 };
}

interface Clump extends Point2 {
  radius: number;
  kind: TreeKind;
  /** Direction de la courbe de niveau et allongement du bosquet le long de celle-ci. */
  along: Point2;
  stretch: number;
}

const inClump = ({ x, z, along, stretch }: Clump, angle: number, distance: number): Point2 => {
  const u = Math.cos(angle) * distance * stretch;
  const v = (Math.sin(angle) * distance) / stretch;
  return { x: x + along.x * u - along.z * v, z: z + along.z * u + along.x * v };
};

/** Part du bosquet où un arbre peut tenir : ni paroi, ni roche nue des sommets. */
function rootedShare(clump: Clump): number {
  let rooted = 0;
  for (let k = 0; k < 12; k++) {
    const p = inClump(clump, k * 2.4, clump.radius * Math.sqrt((k + 0.5) / 12));
    if (terrainHeight(p.x, p.z) <= WALK_MAX_Y && slopeAt(p.x, p.z) < 0.9) rooted++;
  }
  return rooted / 12;
}

/**
 * Bosquets d'un bois : leur union dessine le contour, les creux font les clairières.
 * En pente, ils s'étirent le long des terrasses et les conifères y remplacent les feuillus.
 */
function clumpsOf(forest: ForestZone, random: () => number): Clump[] {
  const mix = FOREST_OVERRIDES[forest.id] ?? FOREST_MIX[forest.kind];
  const clumps: Clump[] = [];
  const goal = Math.round((forest.radius ** 2 / 34) * (0.45 + forest.density));
  const gap = lerp(1.45, 0.85, forest.density);
  for (let i = 0; i < goal * 12 && clumps.length < goal; i++) {
    const angle = random() * TAU;
    const distance = Math.sqrt(random()) * forest.radius * 0.92;
    const radius = lerp(4, 6.4, random()) * (0.8 + forest.density * 0.3);
    const dominant = pick(mix, random());
    // Les bois s'étirent d'est en ouest, comme les courbes du relief.
    const x = forest.x + Math.cos(angle) * distance * 1.12;
    const z = forest.z + Math.sin(angle) * distance * 0.9;
    // Là où parois et sommets réduisent la place, les derniers bosquets se serrent.
    const room = gap * lerp(0.72, 0.5, i / (goal * 12));
    if (clumps.some((other) => Math.hypot(other.x - x, other.z - z) < (other.radius + radius) * room)) continue;
    const riseX = (smoothHeight(x + 5, z) - smoothHeight(x - 5, z)) / 10;
    const riseZ = (smoothHeight(x, z + 5) - smoothHeight(x, z - 5)) / 10;
    const steepness = Math.hypot(riseX, riseZ);
    const clump: Clump = {
      x,
      z,
      radius,
      kind: steepness > 0.35 && mix.some(([kind]) => kind === 'fir') ? 'fir' : dominant,
      along: steepness > 0.05 ? { x: -riseZ / steepness, z: riseX / steepness } : { x: 1, z: 0 },
      stretch: 1 + clamp(steepness - 0.1, 0, 0.6),
    };
    if (rootedShare(clump) >= 0.6) clumps.push(clump);
  }
  return clumps;
}

function composeVegetation(): Vegetation {
  // Un tirage par bois ou par famille : retoucher un secteur ne rebat pas les autres.
  let random = createRandom(2026);
  const spacing = new Spacing();
  const low = new Spacing(4);
  const result: Vegetation = { trees: [], bushes: [], rocks: [], grass: [], flowers: [], reeds: [] };

  const addTree = (kind: TreeKind, nearX: number, nearZ: number, scale: number, tight = 1, inField = false): boolean => {
    const spot = levelSpot(nearX, nearZ, 0.65 * scale, inField ? 0 : 2);
    if (!spot) return false;
    const { x, z } = spot;
    const actual: TreeKind = (kind === 'fir' || kind === 'spruce') && seasonAt(x, z).snow > 0.42 ? 'snowFir' : kind;
    const radius = TREE_MODELS[actual].crown * scale * 0.62 * tight;
    if (!spacing.isClear(x, z, radius) || !treeFits(actual, x, z, scale, inField)) return false;
    spacing.add(x, z, radius);
    low.add(x, z, 0.7);
    result.trees.push({ kind: actual, ...plant(random, x, z, terrainHeight(x, z), scale) });
    return true;
  };

  const addBush = (nearX: number, nearZ: number, scale: number, inField = false): boolean => {
    const spot = levelSpot(nearX, nearZ, 0.8 * scale, inField ? 0.5 : 1.5);
    if (!spot) return false;
    const { x, z } = spot;
    const hit = nearestTrack(x, z);
    if (!isFree(x, z, 0.8 * scale, { fields: inField }) || (hit && hit.distance < hit.track.halfWidth + 0.7 + scale)) return false;
    const y = terrainHeight(x, z);
    if (y > WALK_MAX_Y || !low.isClear(x, z, 0.75 * scale)) return false;
    low.add(x, z, 0.75 * scale);
    result.bushes.push(plant(random, x, z, y, scale));
    return true;
  };

  // Verger d'abord : ses rangs sont réguliers et prioritaires.
  for (const { x, z } of orchardSpots()) addTree('blossom', x, z, 0.92 + random() * 0.16, 0.8, true);

  GROVES.forEach((grove, k) => {
    random = createRandom(3000 + k);
    let placed = 0;
    for (let i = 0; i < grove.count * 30 && placed < grove.count; i++) {
      const angle = random() * TAU;
      const distance = Math.sqrt(random()) * grove.radius;
      const scale = (grove.scale ?? 1) * (0.84 + random() * 0.26);
      if (addTree(grove.kind, grove.x + Math.cos(angle) * distance, grove.z + Math.sin(angle) * distance, scale, 0.9)) placed++;
    }
    for (let i = 0; i < Math.ceil(grove.count / 3); i++) {
      const angle = random() * TAU;
      const distance = grove.radius * (0.7 + random() * 0.6);
      if (grove.count > 1) addBush(grove.x + Math.cos(angle) * distance, grove.z + Math.sin(angle) * distance, 0.7 + random() * 0.6);
    }
  });

  FORESTS.forEach((forest, k) => {
    random = createRandom(4000 + k);
    const mix = FOREST_OVERRIDES[forest.id] ?? FOREST_MIX[forest.kind];
    for (const clump of clumpsOf(forest, random)) {
      const attempts = Math.round(clump.radius ** 2 * 1.3);
      for (let i = 0; i < attempts; i++) {
        const angle = random() * TAU;
        const t = Math.sqrt(random());
        const { x, z } = inClump(clump, angle, t * clump.radius);
        // Grands et serrés au cœur, petits et espacés en lisière.
        const core = 1 - smoothstep(0.35, 1, t);
        const scale = lerp(0.72, 1.12, core) * (0.9 + random() * 0.2);
        addTree(random() < 0.8 ? clump.kind : pick(mix, random()), x, z, scale, lerp(1.25, 0.9, core * forest.density));
      }
      if (forest.kind === 'bare') continue;
      for (let i = 0; i < clump.radius * 0.28; i++) {
        const angle = random() * TAU;
        const t = clump.radius * (0.92 + random() * 0.35);
        const { x, z } = inClump(clump, angle, t);
        addBush(x, z, 0.65 + random() * 0.75);
      }
    }
  });

  addHedges((random = createRandom(5001)), addBush);
  addRiverside((random = createRandom(5002)), addTree);
  addRocks(createRandom(5003), low, result.rocks);
  addMeadows(createRandom(5004), low, result);
  addReeds(createRandom(5005), low, result.reeds);
  return result;
}

/** Bocage de février : une haie autour de chaque parcelle, ouverte aux entrées. */
function addHedges(random: () => number, addBush: (x: number, z: number, scale: number, inField?: boolean) => boolean): void {
  for (const field of FIELDS) {
    if (field.crop !== 'hedged') continue;
    const w = field.width / 2 + 1.3;
    const d = field.depth / 2 + 1.3;
    const corners: Array<[number, number]> = [[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]];
    for (let side = 0; side < 4; side++) {
      const [ax, az] = corners[side]!;
      const [bx, bz] = corners[side + 1]!;
      const length = Math.hypot(bx - ax, bz - az);
      const opening = 0.3 + random() * 0.4;
      for (let s = 0.4; s < length; s += 1.75) {
        if (Math.abs(s / length - opening) * length < 1.6) continue;
        const t = s / length;
        const p = toWorld(field, lerp(ax, bx, t) + (random() - 0.5) * 0.3, lerp(az, bz, t) + (random() - 0.5) * 0.3);
        addBush(p.x, p.z, 1.05 + random() * 0.3, true);
      }
    }
  }
}

/** Peupliers et ormes en petits rideaux le long de la rivière, séparés par de grands vides. */
function addRiverside(random: () => number, addTree: (kind: TreeKind, x: number, z: number, scale: number, tight?: number) => boolean): void {
  const { points, halfWidths } = RIVER;
  for (let i = 260; i < points.length - 60; i += 74) {
    const side = random() < 0.5 ? 1 : -1;
    const kind: TreeKind = random() < 0.65 ? 'poplar' : 'elm';
    for (let k = 0; k < 5; k++) {
      const at = points[Math.min(points.length - 2, i + k * 7)]!;
      const next = points[Math.min(points.length - 1, i + k * 7 + 1)]!;
      const length = Math.hypot(next.x - at.x, next.z - at.z) || 1;
      const offset = side * (halfWidths[i]! + 3 + random() * 1.6);
      addTree(kind, at.x - ((next.z - at.z) / length) * offset, at.z + ((next.x - at.x) / length) * offset, 0.8 + random() * 0.25);
    }
  }
}

function addRocks(random: () => number, low: Spacing, rocks: Plant[]): void {
  const add = (nearX: number, nearZ: number, scale: number, shore = false) => {
    // Une plaque qui traverse un bloc le tranche net : seuls les galets de rive s'y encastrent.
    const spot = shore ? { x: nearX, z: nearZ } : levelSpot(nearX, nearZ, scale, 2);
    if (!spot) return;
    const { x, z } = spot;
    const hit = nearestTrack(x, z);
    if (padDistance(x, z) < scale || (hit && hit.distance < hit.track.halfWidth + 0.5 + scale * 1.2)) return;
    if (!shore && !isFree(x, z, scale)) return;
    const y = footingHeight(x, z, scale * 1.1);
    if (terrainHeight(x, z) - y > scale * 0.7 || !low.isClear(x, z, scale * 0.95)) return;
    low.add(x, z, scale * 0.95);
    rocks.push({ ...plant(random, x, z, y, scale), stretch: 0.8 + random() * 0.5 });
  };
  for (const pile of BOULDERS) {
    for (let i = 0; i < pile.count * 2; i++) {
      const angle = random() * TAU;
      const distance = random() * pile.radius;
      // Les gros blocs au centre, les éclats autour.
      const size = pile.scale * lerp(1.5, 0.45, clamp(distance / pile.radius + random() * 0.3, 0, 1));
      add(pile.x + Math.cos(angle) * distance, pile.z + Math.sin(angle) * distance, size);
    }
  }
  // Galets du ruisseau et du haut de la rivière.
  for (const { points, halfWidths, id } of WATERWAYS) {
    const last = id === 'riviere' ? 110 : points.length;
    for (let i = 8; i < last; i += 9) {
      if (random() < 0.45) continue;
      const at = points[i]!;
      const angle = random() * TAU;
      const distance = halfWidths[i]! + 0.9 + random() * 0.9;
      const x = at.x + Math.cos(angle) * distance;
      const z = at.z + Math.sin(angle) * distance;
      if (waterDistance(x, z) > 0.5) add(x, z, 0.35 + random() * 0.4, true);
    }
  }
}

function addMeadows(random: () => number, low: Spacing, { grass, flowers }: Vegetation): void {
  for (const meadow of MEADOWS) {
    for (let i = 0; i < meadow.count * 3.6; i++) {
      const angle = random() * TAU;
      const distance = Math.sqrt(random()) * meadow.radius;
      const x = meadow.x + Math.cos(angle) * distance;
      const z = meadow.z + Math.sin(angle) * distance;
      // Des nappes d'herbe et des pelouses nues, jamais un tapis.
      if (noise2(x * 0.16 + 31, z * 0.16) < -0.02) continue;
      if (!isFree(x, z, 0.15) || !low.isClear(x, z, 0.35)) continue;
      const y = terrainHeight(x, z);
      if (y - footingHeight(x, z, 0.3) > 0.01) continue;
      const isFlower = noise2(x * 0.22 - 9, z * 0.22 + 4) > 0.55 - meadow.flowers * 1.6 && meadow.flowers > 0;
      (isFlower ? flowers : grass).push(plant(random, x, z, y, 0.75 + random() * 0.6));
    }
  }
}

/** Roseaux au bord des eaux calmes : lac, étang et bas de la rivière. */
function addReeds(random: () => number, low: Spacing, reeds: Plant[]): void {
  const zones: Array<Point2 & { rx: number; rz: number; count: number }> = [
    { x: 100, z: -22, rx: 34, rz: 22, count: 9000 },
    { x: -112, z: 42, rx: 17, rz: 17, count: 4500 },
    { x: 24, z: 42, rx: 22, rz: 20, count: 3600 },
  ];
  for (const zone of zones) {
    for (let i = 0; i < zone.count; i++) {
      const x = zone.x + (random() * 2 - 1) * zone.rx;
      const z = zone.z + (random() * 2 - 1) * zone.rz;
      const shore = waterDistance(x, z);
      if (shore < 0.35 || shore > 1.7 || waterSurface(x, z) > 0) continue;
      if (noise2(x * 0.13 + 5, z * 0.13 - 8) < 0.05 || padDistance(x, z) < 1) continue;
      const hit = nearestTrack(x, z);
      if (hit && hit.distance < hit.track.halfWidth + 1) continue;
      if (blocksView(x, z, 0) || !low.isClear(x, z, 0.3)) continue;
      low.add(x, z, 0.3);
      reeds.push(plant(random, x, z, footingHeight(x, z, 0.3), 0.75 + random() * 0.4));
    }
  }
}

/** Végétation du monde, identique à chaque visite. */
export const VEGETATION: Vegetation = composeVegetation();
