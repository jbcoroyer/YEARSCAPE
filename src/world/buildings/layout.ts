import { DECKS, SITES } from '../../data/landscape';
import { closestRoadPoint, groundHeight, terrainHeight, waterSurface } from '../../lib/geography';
import { TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { polygon } from '../../lib/paperBuilder';
import type { Site, SiteKind } from '../../types';
import { bench, crates, lamp, logPile, mailbox, mast, paperRolls, planter } from '../props/furniture';
import { boxFootprint, type Cluster, type Footprint, type Piece } from './cluster';
import { belfry, house, HOUSES, well, type HouseStyle } from './houses';
import { factory, hangar, silos, warehouse } from './industry';
import { mix, ring } from './kit';
import { boat, gate, GATE, kiosk, lantern, pontoon, viewpointTerrace, windmill } from './landmarks';

const pillar = (radius: number, height: number): Footprint[] => [[0, 0, radius, height]];

function houseAt(x: number, z: number, yaw: number, style: HouseStyle, seed: number): Piece {
  const footprint = boxFootprint(style.w + (style.lean ? 1.6 : 0), style.d, 6);
  return { x, z, yaw, draw: (kit) => house(kit, style, seed), footprint: footprint.map(([fx, fz, r, h]) => [fx + (style.lean ? 0.9 : 0), fz, r, h]) };
}

const small = (x: number, z: number, yaw: number, draw: Piece['draw'], radius = 0.6, height = 1): Piece => ({
  x, z, yaw, draw, detail: true, footprint: radius > 0 ? pillar(radius, height) : [],
});

/** Lanternes de la place, en degrés : la première laisse passer le chemin, qui arrive vers 20°. */
const SQUARE_LAMPS = [42, 118, 206, 330];

function village(): Piece[] {
  const { pignon, longere, haute, appentis, brisee } = HOUSES;
  const row: Array<[degrees: number, style: HouseStyle, seed: number]> = [
    [54, haute, 11],
    [95, brisee, 12],
    [139, { ...longere, wall: PAPER.ivoire, roof: PAPER.ocre, shutters: PAPER.eau }, 13],
    [184, { ...pignon, wall: PAPER.creme, roof: PAPER.kraft }, 14],
    [229, { ...appentis, roof: PAPER.ocre }, 15],
    [271, { ...haute, wall: PAPER.beige, roof: PAPER.rouille, floors: 2, sign: 'lune', shutters: PAPER.olive }, 16],
    [311, { ...pignon, shutters: PAPER.paille, roof: PAPER.carton, w: 4.8 }, 17],
  ];
  const houses = row.map(([degrees, style, seed]) => {
    const a = (degrees * Math.PI) / 180;
    return houseAt(Math.sin(a) * 10.4, Math.cos(a) * 10.4, a + Math.PI + ((seed % 3) - 1) * 0.05, style, seed);
  });
  const around = (degrees: number, radius: number): [number, number, number] => {
    const a = (degrees * Math.PI) / 180;
    return [Math.sin(a) * radius, Math.cos(a) * radius, a];
  };
  const furniture = SQUARE_LAMPS.map((degrees) => {
    const [x, z, a] = around(degrees, 6);
    return small(x, z, a + Math.PI, lamp, 0.25, 4);
  });
  for (const degrees of [76, 162, 250]) {
    const [x, z, a] = around(degrees, 5.4);
    furniture.push(small(x, z, a + Math.PI, bench, 0.75));
  }
  [98, 185, 292].forEach((degrees, i) => {
    const [x, z, a] = around(degrees, 5.9);
    furniture.push(small(x, z, a + Math.PI, (kit) => planter(kit, 60 + i), 0.7));
  });
  return [
    { x: 0, z: 0, draw: (kit) => kit.tile(polygon(ring(7, 14)), 0.14, PAPER.beige).tile(polygon(ring(5, 12)), 0.05, PAPER.route, { p: [0, 0.14, 0] }) },
    { x: 0, z: -0.8, draw: belfry, footprint: pillar(2.6, 14) },
    {
      x: 0, z: -0.8, detail: true,
      draw: (kit) => {
        for (const degrees of SQUARE_LAMPS) {
          const [x, z] = around(degrees, 6);
          const a = Math.atan2(x, z + 0.8);
          kit.garland([Math.sin(a) * 2, 6.2, Math.cos(a) * 2], [x, 4, z + 0.8], 8, 0.55, [PAPER.ivoire, PAPER.paille, PAPER.sauge, PAPER.petale]);
        }
      },
    },
    ...houses,
    ...furniture,
  ];
}

const KIOSK_MASTS = [0.9, 2.3, 3.9, 5.4].map((a) => ({ x: Math.sin(a) * 7.6, z: Math.cos(a) * 7.6 }));

/** Composition de chaque lieu, en repère local : +Z regarde la route, le chemin arrive au centre. */
const COMPOSE: Partial<Record<SiteKind, (site: Site, y: number) => Piece[]>> = {
  gate: () => [{ x: 0, z: 0, draw: gate, footprint: [[-GATE.halfSpan, 0, 0.95, 8], [GATE.halfSpan, 0, 0.95, 8]] }],
  hamlet: () => [
    houseAt(-4.9, -3.4, 0.42, HOUSES.longere, 21),
    houseAt(3.3, -4.9, -0.14, HOUSES.pignon, 22),
    houseAt(6, 2.7, -1.25, { ...HOUSES.brisee, sign: undefined, awning: false, roof: PAPER.kraft, wall: PAPER.beige }, 23),
    { x: -3, z: 2.6, draw: well, detail: true, footprint: pillar(1.15, 2) },
    small(-0.5, 6.2, -0.3, mailbox, 0.3),
    small(-7.4, 1.6, 1.1, logPile, 1.05, 1.2),
    small(-1.6, -1.6, 0.3, bench, 0.75),
  ],
  windmill: () => [
    { x: 0, z: -1.2, draw: windmill, footprint: pillar(3.3, 11) },
    small(3.6, 1.6, 0.5, (kit) => crates(kit, 31), 1, 1),
  ],
  village,
  kiosk: () => [
    { x: 0, z: 0, draw: kiosk, footprint: pillar(4.3, 6) },
    ...KIOSK_MASTS.map(({ x, z }) => small(x, z, 0, (kit) => mast(kit, 4.6), 0.25, 4)),
    {
      x: 0, z: 0, detail: true,
      draw: (kit) => {
        for (const { x, z } of KIOSK_MASTS) kit.garland([x * 0.3, 5.7, z * 0.3], [x, 4.5, z], 9, 0.5, [PAPER.ivoire, PAPER.paille, PAPER.sauge]);
      },
    },
  ],
  pontoon: (site, y) => {
    const deck = DECKS.find(({ id }) => id === `platelage-${site.id}`)!;
    const { start, level, end } = deck;
    const water = waterSurface(end.x, end.z) - y;
    const flat = groundHeight(end.x, end.z) - y;
    const profile = { start: start.z - site.z, level: level.z - site.z, end: end.z - site.z, bank: groundHeight(start.x, start.z) - y, flat, water };
    return [
      { x: 0, z: 0, draw: (kit) => pontoon(kit, profile), footprint: [[-3.4, -0.2, 2, 4]] },
      { x: 0.45, y: flat, z: profile.end - 0.4, yaw: Math.PI, draw: bench, detail: true, footprint: pillar(0.7, 1) },
      { x: 3.6, y: water, z: -8.4, yaw: 0.5, draw: (kit) => boat(kit, PAPER.ivoire), detail: true },
      { x: -3.4, y: water, z: -9.4, yaw: -0.35, draw: (kit) => boat(kit, PAPER.sauge), detail: true },
      small(-0.9 - 0.8, 2.6, 0, (kit) => crates(kit, 33), 0.9),
    ];
  },
  silos: () => [
    { x: 0.2, z: -2.7, draw: silos, footprint: [[-4.3, 0, 2.3, 9], [0, 0, 2.4, 10], [4.2, 0, 2.2, 8], [-1.9, 3.6, 1.5, 3], [2.4, 3, 1.1, 1]] },
    small(6, 2.4, 0.6, (kit) => crates(kit, 35), 1),
  ],
  factory: () => [
    { x: 0, z: -4.2, scale: 0.92, draw: factory, footprint: boxFootprint(18.6, 7.8, 8) },
    small(-5.6, 1.4, 0.15, paperRolls, 1.1, 1.6),
    small(-8.2, 1.2, -0.2, (kit) => crates(kit, 37), 1),
    small(5.4, 1.7, -0.1, bench, 0.75),
    small(3.1, 2.5, 0, lamp, 0.25, 4),
  ],
  warehouse: () => [
    { x: -2, z: -4.1, draw: (kit) => warehouse(kit, { w: 9.4, d: 5.4, wall: PAPER.creme, roof: mix(PAPER.kraft, PAPER.carton, 0.45), bays: 3, seed: 51 }), footprint: boxFootprint(9.4, 5.6, 5) },
    { x: 5.7, z: -1.1, yaw: -0.42, scale: 0.85, draw: (kit) => warehouse(kit, { w: 6.4, d: 5, wall: PAPER.beige, roof: PAPER.sauge, bays: 2, seed: 52 }), footprint: boxFootprint(6.4, 5.2, 5) },
    small(-5.5, 1, 0.2, (kit) => crates(kit, 38), 1),
    small(-3.2, 1, -0.1, paperRolls, 1.1, 1.6),
  ],
  hangar: () => [
    { x: 0, z: -3.7, scale: 0.84, draw: hangar, footprint: boxFootprint(8.7, 8.2, 5) },
    small(-4.6, 0.6, 0.3, (kit) => crates(kit, 39), 1),
    small(4.9, 0.4, 1.4, logPile, 1.05, 1.3),
  ],
  lantern: () => [
    { x: 0, z: -0.9, draw: lantern, footprint: pillar(3, 11) },
    small(-3.4, 2.5, 0.9, bench, 0.75),
    small(3.3, 2.4, -0.7, (kit) => planter(kit, 71), 0.7),
  ],
};

/** Terrasses des points de vue sur terre : cap du regard et garde-corps. Les deux autres sont sur le ponton et près du pont. */
const VIEWS: Record<string, { yaw: number; radius: number; rail: boolean }> = {
  'belvedere-annee': { yaw: 0.08, radius: 2.9, rail: true },
  'belvedere-colline': { yaw: Math.PI, radius: 2.6, rail: false },
};

function viewpoint(radius: number, rail: boolean): Piece[] {
  const railing: Footprint[] = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 4 - 0.5) * 2.3;
    return [Math.sin(a) * (radius - 0.25), Math.cos(a) * (radius - 0.25), 0.4, 1];
  });
  return [
    { x: 0, z: 0, detail: true, draw: (kit) => (rail ? viewpointTerrace(kit, radius) : kit.tile(polygon(ring(radius, 11)), 0.16, PAPER.beige)), footprint: rail ? railing : [] },
    // Le banc s'écarte de l'arrivée du chemin, qui vient de l'arrière gauche ou de l'avant gauche.
    rail ? small(1.5, -1.1, 0.05, bench, 0.75) : small(0, -1.9, 0.05, bench, 0.75),
    ...(rail ? [] : [small(2, 0.2, -0.3, (kit) => planter(kit, 72), 0.7)]),
  ];
}

function siteCluster(site: Site): Cluster | null {
  const { id, kind, x, z } = site;
  const y = kind === 'gate' ? closestRoadPoint(x, z).point.y - 0.1 : terrainHeight(x, z);
  if (kind === 'viewpoint') {
    const view = VIEWS[id];
    return view ? { id, x, y, z, yaw: view.yaw, pieces: viewpoint(view.radius, view.rail) } : null;
  }
  const pieces = COMPOSE[kind]?.(site, y);
  if (!pieces) return null;
  const { point, heading } = closestRoadPoint(x, z);
  const yaw = kind === 'gate' ? heading : kind === 'pontoon' ? 0 : Math.atan2(point.x - x, point.z - z);
  return { id, x, y, z, yaw: ((yaw + TAU) % TAU), pieces };
}

/** Tous les lieux bâtis du paysage, hors événements et hors repères naturels. */
export const SITE_CLUSTERS: Cluster[] = SITES.map(siteCluster).filter((cluster) => cluster !== null);
