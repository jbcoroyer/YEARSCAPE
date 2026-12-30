import { getPreparedWorld } from '../../lib/preparedWorld';
import { buildTerrain, type TerrainData } from './buildTerrain';

/** Terrain reçu du Web Worker ; construit sur place, à l'identique, si le Worker a échoué. */
export const terrain: TerrainData = getPreparedWorld()?.terrain ?? buildTerrain();
