import { buildTerrain, terrainBuffers } from '../world/terrain/buildTerrain';
import { relief } from './geography/relief';
import { sampleGround } from './groundSamples';
import type { PreparedWorld } from './preparedWorld';

const world: PreparedWorld = { relief, ground: sampleGround(), terrain: buildTerrain() };

const buffers = [
  relief.roadField.distance, relief.roadField.nearest, relief.waterDistanceGrid, relief.waterSurfaceGrid,
  relief.heightGrid, relief.slopeGrid, ...relief.layerFields, world.ground.heights, world.ground.seasons,
].map((array) => array.buffer as ArrayBuffer);

self.postMessage(world, { transfer: [...buffers, ...terrainBuffers(world.terrain)] });
