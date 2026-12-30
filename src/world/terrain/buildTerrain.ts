import { DataUtils } from 'three';
import { COLUMNS, ROWS, smoothHeight } from '../../lib/geography';
import { createGrid } from '../../lib/geography/grid';
import { addBase, buildTableShadow } from './base';
import { buildBridges } from './bridges';
import { addClouds } from './clouds';
import { buildPlates } from './plates';
import { SheetMesh, type SheetArrays } from './sheetMesh';
import { addTracks } from './tracks';
import { addWater } from './water';

/** Tout le terrain en données pures, qu'un Web Worker peut transmettre. */
export interface TerrainData {
  high: SheetArrays;
  low: SheetArrays;
  sheets: SheetArrays;
  bridges: SheetArrays;
  tableShadow: SheetArrays;
  /** Pente du relief continu en x puis z, en demi-flottants, pour chaque nœud de la grille. */
  slopes: Uint16Array<ArrayBuffer>;
}

/** Tout ce qui se pose sur les plaques sans porter d'ombre : un seul appel de rendu. */
function buildSheets(): SheetArrays {
  const mesh = new SheetMesh();
  addTracks(mesh);
  addWater(mesh);
  addBase(mesh);
  addClouds(mesh);
  return mesh.build();
}

function sampleSlopes(): Uint16Array<ArrayBuffer> {
  const slopes = new Uint16Array(COLUMNS * ROWS * 2);
  createGrid((x, z, i) => {
    slopes[i * 2] = DataUtils.toHalfFloat((smoothHeight(x + 1, z) - smoothHeight(x - 1, z)) / 2);
    slopes[i * 2 + 1] = DataUtils.toHalfFloat((smoothHeight(x, z + 1) - smoothHeight(x, z - 1)) / 2);
    return 0;
  });
  return slopes;
}

export function buildTerrain(): TerrainData {
  return { ...buildPlates(), sheets: buildSheets(), bridges: buildBridges(), tableShadow: buildTableShadow(), slopes: sampleSlopes() };
}

/** Tampons à transférer plutôt qu'à copier. */
export const terrainBuffers = ({ slopes, ...meshes }: TerrainData): ArrayBuffer[] =>
  [slopes, ...Object.values(meshes).flatMap((mesh) => Object.values(mesh) as Array<Float32Array | Uint32Array>)].map((array) => array.buffer as ArrayBuffer);
