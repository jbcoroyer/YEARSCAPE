import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import type { Obstacle } from '../types';
import { GRID, seasonAt, terrainHeight } from './geography';
import { paperUniforms } from './paperMaterial';

const WIDTH = 752;
const HEIGHT = 512;
const TEXEL = (GRID.maxX - GRID.minX) / WIDTH;

/** Flou en boîte séparable, à coût constant quel que soit le rayon. */
function boxBlur(source: Float32Array, radius: number): Float32Array {
  const pass = (input: Float32Array, length: number, lines: number, stride: number, lineStride: number) => {
    const output = new Float32Array(input.length);
    for (let line = 0; line < lines; line++) {
      const start = line * lineStride;
      const read = (i: number) => input[start + Math.min(length - 1, Math.max(0, i)) * stride]!;
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += read(i);
      for (let i = 0; i < length; i++) {
        output[start + i * stride] = sum / (radius * 2 + 1);
        sum += read(i + radius + 1) - read(i - radius);
      }
    }
    return output;
  };
  return pass(pass(source, WIDTH, HEIGHT, 1, WIDTH), HEIGHT, WIDTH, WIDTH, 1);
}

/**
 * Précalcule l'ombre de contact et l'occlusion douce de tout le monde dans une
 * petite texture : aucun coût par image, contrairement à un post-traitement.
 */
export function bakeGroundField(obstacles: Obstacle[]): void {
  const heights = new Float32Array(WIDTH * HEIGHT);
  const contacts = new Float32Array(WIDTH * HEIGHT);
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < WIDTH; column++) {
      heights[row * WIDTH + column] = terrainHeight(GRID.minX + (column + 0.5) * TEXEL, GRID.minZ + (row + 0.5) * TEXEL);
    }
  }
  for (const { x, z, radius, height } of obstacles) {
    const reach = radius + 1;
    const c0 = Math.max(0, Math.floor((x - reach - GRID.minX) / TEXEL));
    const c1 = Math.min(WIDTH - 1, Math.ceil((x + reach - GRID.minX) / TEXEL));
    const r0 = Math.max(0, Math.floor((z - reach - GRID.minZ) / TEXEL));
    const r1 = Math.min(HEIGHT - 1, Math.ceil((z + reach - GRID.minZ) / TEXEL));
    for (let row = r0; row <= r1; row++) {
      for (let column = c0; column <= c1; column++) {
        const d = Math.hypot(GRID.minX + (column + 0.5) * TEXEL - x, GRID.minZ + (row + 0.5) * TEXEL - z);
        const i = row * WIDTH + column;
        contacts[i] = Math.max(contacts[i]!, Math.min(height, 1.6) * Math.min(1, Math.max(0, (reach - d) / 1)));
      }
    }
  }

  const occupied = heights.map((h, i) => h + contacts[i]!);
  const tight = boxBlur(boxBlur(occupied, 1), 1);
  const wide = boxBlur(boxBlur(occupied, 7), 5);
  const data = new Uint16Array(WIDTH * HEIGHT * 4);
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < WIDTH; column++) {
      const i = row * WIDTH + column;
      const season = seasonAt(GRID.minX + (column + 0.5) * TEXEL, GRID.minZ + (row + 0.5) * TEXEL);
      data[i * 4] = DataUtils.toHalfFloat(tight[i]!);
      data[i * 4 + 1] = DataUtils.toHalfFloat(wide[i]!);
      data[i * 4 + 2] = DataUtils.toHalfFloat(season.warm);
      data[i * 4 + 3] = DataUtils.toHalfFloat(season.snow);
    }
  }

  const texture = new DataTexture(data, WIDTH, HEIGHT, RGBAFormat, HalfFloatType);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  paperUniforms.uField.value = texture;
  paperUniforms.uFieldRect.value.set(GRID.minX, GRID.minZ, 1 / (WIDTH * TEXEL), 1 / (HEIGHT * TEXEL));
}
