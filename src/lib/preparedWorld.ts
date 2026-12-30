import type { TerrainData } from '../world/terrain/buildTerrain';
import type { Relief } from './geography/buildRelief';
import type { GroundSamples } from './groundSamples';

/** Résultat du calcul lourd du monde : des données pures, sans objet Three.js. */
export interface PreparedWorld {
  relief: Relief;
  ground: GroundSamples;
  terrain: TerrainData;
}

let prepared: PreparedWorld | null = null;

export const getPreparedWorld = (): PreparedWorld | null => prepared;

/**
 * Calcule le monde hors du fil principal. À attendre avant le premier import de
 * `lib/geography`, qui s'en sert ensuite de façon synchrone. Si le Worker est
 * indisponible, la géographie se calcule sur place : plus lent, mais identique.
 */
export async function prepareWorld(): Promise<void> {
  if (prepared) return;
  prepared = await new Promise<PreparedWorld | null>((resolve) => {
    try {
      const worker = new Worker(new URL('./prepareWorld.worker.ts', import.meta.url), { type: 'module' });
      const finish = (result: PreparedWorld | null) => {
        worker.terminate();
        resolve(result);
      };
      worker.onmessage = (event: MessageEvent<PreparedWorld>) => finish(event.data);
      worker.onerror = worker.onmessageerror = () => finish(null);
    } catch {
      resolve(null);
    }
  });
}
