/**
 * Plan du territoire, repris de la direction artistique. 1 unité = 1 mètre à
 * l'échelle du visiteur (1,7 u). x va vers l'est, z vers le sud, y vers le haut.
 */

/** Demi-dimensions de la maquette, coupée net sur ses quatre côtés. */
export const WORLD = { halfX: 180, halfZ: 120, baseY: -6 } as const;

/** Grille de calcul : déborde de la maquette pour que les contours se referment. */
export const GRID = { minX: -188, maxX: 188, minZ: -128, maxZ: 128, step: 1 } as const;

export const WATER_Y = -0.6;
/** Au-delà, le relief n'est plus accessible à pied. */
export const WALK_MAX_Y = 26;

export const ROAD_HALF_WIDTH = 2.5;
export const PATH_HALF_WIDTH = 1.1;

export interface Layer {
  /** Altitude du dessus de la plaque. */
  y: number;
  thickness: number;
}

/**
 * Plaques de carton empilées : 0,5 u en bas, 1,5 u sur les collines et le plateau,
 * 3 u en montagne. Les plaques de 1,5 u montent jusqu'à 24 (et non 18) pour que
 * tout le plateau reste praticable à pied.
 */
export const LAYERS: Layer[] = [
  ...Array.from({ length: 13 }, (_, i) => ({ y: i * 0.5, thickness: 0.5 })),
  ...Array.from({ length: 12 }, (_, i) => ({ y: 7.5 + i * 1.5, thickness: 1.5 })),
  ...Array.from({ length: 8 }, (_, i) => ({ y: 27 + i * 3, thickness: 3 })),
];

/** `[x, z, y]` */
export type Waypoint = [x: number, z: number, y: number];

/** Route principale : le fil de l'année, du rivage de janvier au belvédère de décembre. */
export const ROAD_WAYPOINTS: Waypoint[] = [
  [-168, 92, 1], [-145, 78, 1], [-116, 76, 1.5], [-88, 86, 2], [-58, 84, 2], [-28, 72, 1.5], [5, 76, 2],
  [38, 86, 1.5], [72, 88, 1.5], [105, 76, 2], [134, 58, 2.5], [146, 30, 3], [124, 14, 3], [84, 14, 2],
  [48, 8, 2.5], [12, 14, 4], [-26, 16, 5], [-62, 4, 6], [-100, 2, 6.5], [-128, -1, 8], [-148, -13, 9.5],
  [-153, -32, 11], [-138, -48, 13], [-110, -54, 15], [-78, -68, 17], [-44, -76, 20], [-16, -70, 22], [10, -78, 24],
];

export const RIVER_WAYPOINTS: Waypoint[] = [
  [112, -84, 14], [96, -66, 9], [94, -46, 2], [92, -24, WATER_Y], [70, -14, WATER_Y], [52, -2, WATER_Y], [44, 14, WATER_Y],
  [34, 34, WATER_Y], [12, 50, WATER_Y], [4, 68, WATER_Y], [4, 86, WATER_Y], [-6, 104, WATER_Y], [-4, 121, WATER_Y], [-3, 130, WATER_Y],
];

export const STREAM_WAYPOINTS: Waypoint[] = [
  [-128, -84, 20], [-112, -66, 14], [-112, -54, 12], [-106, -34, 7], [-102, -14, 4.5], [-100, 4, 3.5], [-108, 22, 1], [-112, 38, WATER_Y],
];

export const LAKES = [
  { id: 'lac', x: 100, z: -22, radiusX: 28, radiusZ: 16 },
  { id: 'etang', x: -112, z: 42, radiusX: 12, radiusZ: 12 },
];

/** Bord de la Grande Falaise, d'ouest en est, prolongé aux deux bouts. Le plateau est au nord. */
export const CLIFF_LINE: Array<[x: number, z: number, softness: number]> = [
  [-200, -34, 26], [-128, -36, 24], [-92, -42, 5], [-60, -40, 2.4], [-30, -46, 2.2], [0, -54, 2.2], [28, -58, 2.4],
  [44, -72, 4], [54, -96, 9], [56, -140, 9],
];

export const HILLS = [
  { id: 'colline-milieu', x: -36, z: 42, height: 12, radius: 22 },
  { id: 'colline-verger', x: 78, z: 46, height: 10, radius: 22 },
  { id: 'colline-etang', x: -152, z: 36, height: 9, radius: 24 },
  { id: 'butte-ouest', x: -70, z: 44, height: 7, radius: 16 },
  { id: 'butte-avril', x: 30, z: 110, height: 6, radius: 16 },
  { id: 'butte-est', x: 165, z: 96, height: 8, radius: 16 },
  { id: 'epaule-lac', x: 160, z: -20, height: 14, radius: 22 },
];

/** `shoulders` : épaulements `[le long de l'axe, en travers, part de la hauteur, taille]`. */
export const MOUNTAINS: Array<{
  id: string;
  x: number;
  z: number;
  height: number;
  radius: number;
  angle: number;
  shoulders: Array<readonly [along: number, across: number, share: number, size: number]>;
}> = [
  { id: 'N1', x: 128, z: -101, height: 50, radius: 34, angle: 0.18, shoulders: [[-20, 8, 0.62, 0.55], [22, 10, 0.55, 0.5]] },
  { id: 'N2', x: 72, z: -107, height: 40, radius: 28, angle: -0.22, shoulders: [[16, 9, 0.6, 0.5]] },
  { id: 'N3', x: -150, z: -96, height: 35, radius: 30, angle: -0.12, shoulders: [[19, 7, 0.68, 0.5], [-18, 12, 0.6, 0.45]] },
  { id: 'N4', x: -30, z: -116, height: 37, radius: 24, angle: 0.1, shoulders: [[-17, 4, 0.72, 0.5]] },
  { id: 'N5', x: 162, z: -66, height: 28, radius: 24, angle: 1.15, shoulders: [[14, 5, 0.65, 0.5]] },
];
