import { GRID, seasonAt, terrainHeight } from './geography';

export const FIELD_WIDTH = 752;
export const FIELD_HEIGHT = 512;
export const TEXEL = (GRID.maxX - GRID.minX) / FIELD_WIDTH;

export interface GroundSamples {
  /** Altitude du terrain au centre de chaque texel. */
  heights: Float32Array;
  /** Saison locale : `warm` puis `snow`, pour chaque texel. */
  seasons: Float32Array;
}

/** Relève le terrain et les saisons pour `bakeGroundField`. Sans Three.js : s'exécute dans le Web Worker. */
export function sampleGround(): GroundSamples {
  const heights = new Float32Array(FIELD_WIDTH * FIELD_HEIGHT);
  const seasons = new Float32Array(FIELD_WIDTH * FIELD_HEIGHT * 2);
  for (let row = 0; row < FIELD_HEIGHT; row++) {
    for (let column = 0; column < FIELD_WIDTH; column++) {
      const i = row * FIELD_WIDTH + column;
      const x = GRID.minX + (column + 0.5) * TEXEL;
      const z = GRID.minZ + (row + 0.5) * TEXEL;
      const season = seasonAt(x, z);
      heights[i] = terrainHeight(x, z);
      seasons[i * 2] = season.warm;
      seasons[i * 2 + 1] = season.snow;
    }
  }
  return { heights, seasons };
}
