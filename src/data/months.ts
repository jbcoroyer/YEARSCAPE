import type { MonthSector } from '../types';

export const YEAR = 2026;

/** Les douze secteurs, dans l'ordre de la route. Chaque centre est un point de passage de `ROAD_WAYPOINTS`. */
export const MONTHS: MonthSector[] = [
  { month: 1, name: 'Janvier', short: 'Janv.', place: 'La clairière givrée', x: -145, z: 78 },
  { month: 2, name: 'Février', short: 'Févr.', place: 'Le bocage', x: -88, z: 86 },
  { month: 3, name: 'Mars', short: 'Mars', place: 'Les semis', x: -28, z: 72 },
  { month: 4, name: 'Avril', short: 'Avril', place: 'Le verger en fleurs', x: 38, z: 86 },
  { month: 5, name: 'Mai', short: 'Mai', place: 'Le village', x: 105, z: 76 },
  { month: 6, name: 'Juin', short: 'Juin', place: 'La grande prairie', x: 146, z: 30 },
  { month: 7, name: 'Juillet', short: 'Juil.', place: 'La rive du lac', x: 84, z: 14 },
  { month: 8, name: 'Août', short: 'Août', place: 'Les moissons', x: 12, z: 14 },
  { month: 9, name: 'Septembre', short: 'Sept.', place: 'Les ateliers', x: -62, z: 4 },
  { month: 10, name: 'Octobre', short: 'Oct.', place: 'La forêt rousse', x: -153, z: -32 },
  { month: 11, name: 'Novembre', short: 'Nov.', place: 'La lande', x: -78, z: -68 },
  { month: 12, name: 'Décembre', short: 'Déc.', place: 'Le belvédère', x: 10, z: -78 },
];

export const getMonth = (month: number): MonthSector => MONTHS[month - 1] ?? MONTHS[0]!;
