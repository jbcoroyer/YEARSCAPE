import type { ForestZone, Point2 } from '../../types';
import type { TreeKind } from './trees';

/**
 * Partition du paysage végétal. Les grands bois viennent de `data/landscape` ;
 * ici, chacun reçoit son caractère, et les secteurs leurs accents : arbres
 * isolés, haies, alignements de rive. Tout ce qui n'est pas cité reste vide.
 */

/** Essences d'un bois : chaque bosquet en choisit une dominante, qui se mêle un peu aux autres. */
export const FOREST_MIX: Record<ForestZone['kind'], Array<[kind: TreeKind, share: number]>> = {
  broadleaf: [['oak', 0.6], ['elm', 0.4]],
  mixed: [['oak', 0.4], ['fir', 0.38], ['elm', 0.22]],
  fir: [['fir', 0.55], ['spruce', 0.45]],
  autumn: [['maple', 0.62], ['beech', 0.38]],
  bare: [['bare', 1]],
};

/** Exceptions au mélange par défaut. */
export const FOREST_OVERRIDES: Record<string, Array<[kind: TreeKind, share: number]>> = {
  'rive-mars': [['poplar', 0.6], ['elm', 0.4]],
  sapiniere: [['snowFir', 1]],
  'sapiniere-est': [['snowFir', 0.75], ['spruce', 0.25]],
  'pied-falaise': [['elm', 0.55], ['oak', 0.45]],
  'colline-verger': [['elm', 0.5], ['oak', 0.5]],
};

export interface Grove extends Point2 {
  kind: TreeKind;
  count: number;
  radius: number;
  scale?: number;
}

/** Petits groupes et arbres isolés, posés à la main secteur par secteur. */
export const GROVES: Grove[] = [
  // Janvier : la clairière givrée, quelques silhouettes nues autour de la route.
  { kind: 'bare', x: -150, z: 100, count: 5, radius: 6 },
  { kind: 'bare', x: -126, z: 66, count: 4, radius: 5 },
  { kind: 'snowFir', x: -171, z: 74, count: 4, radius: 4.5, scale: 0.85 },
  { kind: 'snowFir', x: -140, z: 107, count: 5, radius: 5, scale: 0.8 },
  // Février : arbres de haie.
  { kind: 'elm', x: -101, z: 105, count: 4, radius: 5, scale: 0.8 },
  { kind: 'oak', x: -56, z: 73, count: 3, radius: 4, scale: 0.85 },
  { kind: 'poplar', x: -84, z: 108, count: 5, radius: 6 },
  // Mars : presque rien, un bouquet au bout des semis.
  { kind: 'poplar', x: -24, z: 106, count: 6, radius: 5 },
  // Avril : lisière du verger.
  { kind: 'blossom', x: 70, z: 76, count: 4, radius: 4, scale: 1.05 },
  { kind: 'blossom', x: 62, z: 100, count: 5, radius: 4.5 },
  { kind: 'blossom', x: 30, z: 96, count: 3, radius: 3 },
  // Mai : jardins du village.
  { kind: 'elm', x: 104, z: 108, count: 7, radius: 7, scale: 0.9 },
  { kind: 'oak', x: 137, z: 84, count: 4, radius: 5, scale: 0.9 },
  { kind: 'blossom', x: 112, z: 68, count: 3, radius: 3.5 },
  // Juin : deux chênes isolés, le reste est prairie.
  { kind: 'oak', x: 139, z: 47, count: 1, radius: 0.5, scale: 1.25 },
  { kind: 'oak', x: 172, z: 30, count: 3, radius: 4 },
  // Juillet : peupliers de rive.
  { kind: 'poplar', x: 74, z: 1, count: 5, radius: 5 },
  { kind: 'poplar', x: 116, z: 0, count: 4, radius: 5 },
  { kind: 'elm', x: 131, z: -14, count: 4, radius: 5 },
  // Août : un seul bouquet d'ombre dans les moissons.
  { kind: 'oak', x: 2, z: -2, count: 3, radius: 3, scale: 1.05 },
  { kind: 'poplar', x: 36, z: 22, count: 5, radius: 5 },
  // Septembre : écrans d'arbres entre les ateliers.
  { kind: 'elm', x: -48, z: -20, count: 4, radius: 3.5, scale: 0.85 },
  { kind: 'oak', x: -76, z: -28, count: 6, radius: 5 },
  { kind: 'poplar', x: -44, z: 10, count: 4, radius: 5, scale: 0.9 },
  { kind: 'maple', x: -90, z: 12, count: 5, radius: 5, scale: 0.9 },
  { kind: 'maple', x: -114, z: 10, count: 6, radius: 6 },
  // Octobre : la rousseur déborde de part et d'autre de la route.
  { kind: 'beech', x: -140, z: -58, count: 8, radius: 7 },
  { kind: 'maple', x: -138, z: -12, count: 6, radius: 5 },
  // Novembre : trois arbres seuls sur la lande.
  { kind: 'bare', x: -98, z: -66, count: 2, radius: 3, scale: 1.05 },
  { kind: 'bare', x: -54, z: -58, count: 2, radius: 3 },
  // Décembre et versants.
  { kind: 'snowFir', x: 2, z: -66, count: 4, radius: 4, scale: 0.9 },
  { kind: 'snowFir', x: 30, z: -74, count: 5, radius: 5, scale: 0.9 },
  { kind: 'spruce', x: 112, z: -72, count: 7, radius: 6 },
  { kind: 'spruce', x: 82, z: -80, count: 6, radius: 6 },
  { kind: 'fir', x: 120, z: -52, count: 6, radius: 5 },
];

/** Points de vue : aucun arbre devant le regard. `heading` = 0 regarde vers +Z. */
export const SIGHTLINES: Array<Point2 & { heading: number; reach: number }> = [
  { x: 14, z: -58, heading: 0, reach: 30 },
  { x: -36, z: 42, heading: Math.PI, reach: 34 },
  { x: 92, z: -11, heading: Math.PI, reach: 60 },
  { x: 4, z: 76, heading: Math.PI, reach: 30 },
];

/** Amas de rochers : pieds de falaise, éboulis, lande et berges. */
export const BOULDERS: Array<Point2 & { count: number; radius: number; scale: number }> = [
  { x: -60, z: -34, count: 7, radius: 8, scale: 1.1 },
  { x: -26, z: -39, count: 6, radius: 7, scale: 1.2 },
  { x: 8, z: -46, count: 7, radius: 8, scale: 1.2 },
  { x: 40, z: -52, count: 6, radius: 8, scale: 1.3 },
  { x: 84, z: -44, count: 8, radius: 8, scale: 1.3 },
  { x: 104, z: -50, count: 7, radius: 7, scale: 1.2 },
  { x: 92, z: -70, count: 6, radius: 8, scale: 1.1 },
  { x: -76, z: -80, count: 7, radius: 9, scale: 1.3 },
  { x: -58, z: -80, count: 6, radius: 8, scale: 1 },
  { x: -94, z: -72, count: 6, radius: 8, scale: 1.1 },
  { x: -104, z: -88, count: 7, radius: 9, scale: 1.4 },
  { x: -36, z: -92, count: 5, radius: 7, scale: 1.2 },
  { x: -150, z: -68, count: 7, radius: 9, scale: 1.4 },
  { x: 128, z: -66, count: 8, radius: 10, scale: 1.5 },
  { x: 142, z: -36, count: 5, radius: 7, scale: 1.1 },
  { x: 168, z: 4, count: 5, radius: 7, scale: 1 },
  { x: -106, z: -40, count: 5, radius: 6, scale: 0.9 },
  { x: -124, z: 30, count: 4, radius: 5, scale: 0.8 },
  { x: -164, z: 48, count: 4, radius: 6, scale: 0.9 },
  { x: 76, z: 34, count: 4, radius: 6, scale: 0.8 },
  { x: 128, z: -30, count: 5, radius: 6, scale: 0.9 },
];

/** Tapis de graminées et de fleurs, là où l'on se promène ; `flowers` en part de fleurs. */
export const MEADOWS: Array<Point2 & { radius: number; count: number; flowers: number }> = [
  { x: 146, z: 30, radius: 26, count: 210, flowers: 0.3 },
  { x: 160, z: 62, radius: 16, count: 70, flowers: 0.25 },
  { x: 38, z: 86, radius: 20, count: 90, flowers: 0.35 },
  { x: 105, z: 76, radius: 20, count: 80, flowers: 0.35 },
  { x: 84, z: 14, radius: 22, count: 110, flowers: 0.15 },
  { x: 40, z: 4, radius: 16, count: 60, flowers: 0.1 },
  { x: -28, z: 72, radius: 16, count: 60, flowers: 0.2 },
  { x: -88, z: 86, radius: 22, count: 100, flowers: 0.05 },
  { x: -145, z: 78, radius: 24, count: 100, flowers: 0 },
  { x: -62, z: 4, radius: 22, count: 90, flowers: 0.05 },
  { x: -36, z: 42, radius: 16, count: 60, flowers: 0.2 },
  { x: -148, z: -18, radius: 24, count: 100, flowers: 0 },
  { x: -124, z: -44, radius: 18, count: 70, flowers: 0 },
  { x: -78, z: -68, radius: 26, count: 190, flowers: 0 },
  { x: -44, z: -76, radius: 14, count: 50, flowers: 0 },
  { x: 132, z: -20, radius: 18, count: 70, flowers: 0.15 },
];
