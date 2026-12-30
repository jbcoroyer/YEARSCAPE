import type { FieldZone, ForestZone, Point2, Site } from '../types';

/**
 * Composition du paysage, hors événements, d'après le plan de la direction
 * artistique. Le terrain s'aplanit sous chaque site et sous chaque champ, et un
 * chemin relie automatiquement chaque site à la route.
 */
export const SITES: Site[] = [
  { id: 'porte-annee', kind: 'gate', x: -160, z: 87, radius: 5, grounded: false },
  { id: 'hameau', kind: 'hamlet', x: -92, z: 68, radius: 9 },
  { id: 'moulin', kind: 'windmill', x: -44, z: 57, radius: 5 },
  { id: 'village', kind: 'village', x: 119, z: 93, radius: 14 },
  { id: 'kiosque', kind: 'kiosk', x: 124, z: 38, radius: 6 },
  { id: 'ponton', kind: 'pontoon', x: 91, z: -2, radius: 4 },
  { id: 'silos', kind: 'silos', x: -8, z: -14, radius: 7 },
  { id: 'usine', kind: 'factory', x: -62, z: -18, radius: 10 },
  { id: 'entrepots', kind: 'warehouse', x: -34, z: -12, radius: 8 },
  { id: 'hangar', kind: 'hangar', x: -86, z: -16, radius: 7 },
  { id: 'grand-arbre', kind: 'greatTree', x: -128, z: -24, radius: 7 },
  { id: 'rocher-strates', kind: 'strataRock', x: -68, z: -90, radius: 7 },
  { id: 'lanterne', kind: 'lantern', x: 22, z: -88, radius: 5 },
  { id: 'belvedere-annee', kind: 'viewpoint', x: 14, z: -58, radius: 3 },
  { id: 'belvedere-colline', kind: 'viewpoint', x: -36, z: 42, radius: 4 },
  { id: 'belvedere-ponton', kind: 'viewpoint', x: 92, z: -11, radius: 2, grounded: false },
  { id: 'belvedere-pont', kind: 'viewpoint', x: 4, z: 76, radius: 2, grounded: false },
];

/** Distance au centre où s'arrête le chemin d'un site dont le repère occupe le milieu. */
export const PATH_STOPS: Record<string, number> = { 'grand-arbre': 3, 'rocher-strates': 5.5 };

/** Sentiers qui ne partent pas d'un site. Le seul accès au quart nord-est, qui reste sauvage. */
export const EXTRA_PATHS: Array<{ id: string; waypoints: Point2[] }> = [
  {
    id: 'sentier-cascade',
    waypoints: [{ x: 146, z: 30 }, { x: 149, z: 10 }, { x: 138, z: -10 }, { x: 137, z: -30 }, { x: 126, z: -46 }, { x: 108, z: -48 }],
  },
];

/**
 * Platelages sur l'eau : praticables, mais dessinés par `world/buildings` et non
 * comme un chemin ou un pont. Rampe de la berge (`start`) à `level`, puis à plat
 * jusqu'à `end`, 1,3 u au-dessus de l'eau. À accorder avec `deckY` du ponton.
 */
export const DECKS: Array<{ id: string; start: Point2; level: Point2; end: Point2 }> = [
  { id: 'platelage-ponton', start: { x: 91, z: -4.6 }, level: { x: 91, z: -8 }, end: { x: 91, z: -12 } },
];

export const FIELDS: FieldZone[] = [
  { id: 'parcelle-fevrier-1', crop: 'hedged', x: -112, z: 96, width: 18, depth: 14, rotation: 0.12 },
  { id: 'parcelle-fevrier-2', crop: 'hedged', x: -68, z: 66, width: 18, depth: 13, rotation: -0.15 },
  { id: 'semis-1', crop: 'ploughed', x: -46, z: 98, width: 24, depth: 16, rotation: 0.1 },
  { id: 'semis-2', crop: 'ploughed', x: -16, z: 53, width: 18, depth: 13, rotation: -0.18 },
  { id: 'verger', crop: 'orchard', x: 50, z: 68, width: 26, depth: 17, rotation: 0.06 },
  { id: 'ble-1', crop: 'wheat', x: -14, z: 31, width: 20, depth: 13, rotation: 0.1 },
  { id: 'ble-2', crop: 'wheat', x: 22, z: -9, width: 20, depth: 18, rotation: -0.08 },
  { id: 'ble-3', crop: 'wheat', x: 20, z: -34, width: 26, depth: 14, rotation: 0.14 },
];

/** `density` va de 0 (lisière) à 1 (couvert serré). Entre les bois, le vide est voulu. */
export const FORESTS: ForestZone[] = [
  { id: 'clairiere', kind: 'bare', x: -160, z: 66, radius: 13, density: 0.45 },
  { id: 'colline-etang', kind: 'mixed', x: -154, z: 34, radius: 19, density: 0.7 },
  { id: 'bosquet-bocage', kind: 'broadleaf', x: -112, z: 60, radius: 9, density: 0.6 },
  { id: 'lisiere-buttes', kind: 'broadleaf', x: -72, z: 45, radius: 12, density: 0.75 },
  { id: 'colline-milieu', kind: 'mixed', x: -46, z: 34, radius: 14, density: 0.65 },
  { id: 'rive-mars', kind: 'broadleaf', x: 18, z: 58, radius: 10, density: 0.6 },
  { id: 'butte-avril', kind: 'broadleaf', x: 28, z: 109, radius: 11, density: 0.65 },
  { id: 'colline-verger', kind: 'mixed', x: 86, z: 48, radius: 16, density: 0.75 },
  { id: 'bois-village', kind: 'broadleaf', x: 154, z: 88, radius: 16, density: 0.8 },
  { id: 'epaule-lac', kind: 'mixed', x: 164, z: -14, radius: 16, density: 0.7 },
  { id: 'versant-nord-est', kind: 'fir', x: 150, z: -62, radius: 19, density: 0.7 },
  { id: 'pied-cascade', kind: 'fir', x: 68, z: -58, radius: 14, density: 0.75 },
  { id: 'pied-falaise', kind: 'broadleaf', x: -14, z: -36, radius: 12, density: 0.65 },
  { id: 'boucle-rousse', kind: 'autumn', x: -122, z: -30, radius: 17, density: 0.9 },
  { id: 'foret-rousse-ouest', kind: 'autumn', x: -168, z: -44, radius: 15, density: 0.85 },
  { id: 'foret-rousse-sud', kind: 'autumn', x: -160, z: 4, radius: 13, density: 0.7 },
  { id: 'pied-n3', kind: 'fir', x: -124, z: -82, radius: 15, density: 0.65 },
  { id: 'sapiniere', kind: 'fir', x: -24, z: -86, radius: 13, density: 0.8 },
  { id: 'sapiniere-est', kind: 'fir', x: 34, z: -100, radius: 14, density: 0.85 },
];
