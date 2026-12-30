import { BatchedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Obstacle } from '../../types';
import { Kit, type Vec3 } from './kit';

/** Disque d'emprise en repère local : `[x, z, rayon, hauteur]`. */
export type Footprint = [x: number, z: number, radius: number, height: number];

/** Élément posé dans un groupe. `x`, `y`, `z` et `yaw` sont relatifs à l'origine du groupe. */
export interface Piece {
  x: number;
  z: number;
  y?: number;
  yaw?: number;
  scale?: number;
  draw: (kit: Kit) => void;
  footprint?: Footprint[];
  /** Petit objet : dessiné sans ombre portée, l'ombre de contact suffit. */
  detail?: boolean;
}

/** Ensemble d'éléments fusionnés en une maquette, dont l'origine est au sol. */
export interface Cluster {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pieces: Piece[];
}

const UP = new Vector3(0, 1, 0);

/** Emprise d'un rectangle, couverte par une rangée de disques. */
export function boxFootprint(w: number, d: number, height: number): Footprint[] {
  const short = Math.min(w, d);
  const long = Math.max(w, d);
  const radius = short * 0.56;
  const count = Math.max(1, Math.ceil((long - short) / (short * 0.6)) + 1);
  return Array.from({ length: count }, (_, i): Footprint => {
    const at = count === 1 ? 0 : (i / (count - 1) - 0.5) * (long - short);
    return w >= d ? [at, 0, radius, height] : [0, at, radius, height];
  });
}

/** Passe un point du repère local au repère parent, avec la convention de rotation de Three.js. */
export function toParent(frame: { x: number; z: number; yaw?: number; scale?: number }, x: number, z: number): { x: number; z: number } {
  const { yaw = 0, scale = 1 } = frame;
  const cos = Math.cos(yaw) * scale;
  const sin = Math.sin(yaw) * scale;
  return { x: frame.x + x * cos + z * sin, z: frame.z - x * sin + z * cos };
}

export const clusterObstacles = (clusters: Cluster[]): Obstacle[] =>
  clusters.flatMap((cluster) =>
    cluster.pieces.flatMap((piece) =>
      (piece.footprint ?? []).map(([x, z, radius, height]) => {
        const local = toParent(piece, x, z);
        return { ...toParent(cluster, local.x, local.z), radius: radius * (piece.scale ?? 1), height };
      }),
    ),
  );

export function clusterGeometry(cluster: Cluster, detail: boolean): BufferGeometry | null {
  const pieces = cluster.pieces.filter((piece) => Boolean(piece.detail) === detail);
  if (pieces.length === 0) return null;
  const kit = new Kit();
  for (const { x, y = 0, z, yaw = 0, scale = 1, draw } of pieces) {
    kit.at({ p: [x, y, z], r: [0, yaw, 0], s: scale }, () => draw(kit));
  }
  return kit.finish();
}

export const placeMatrix = (position: Vec3, yaw: number, scale = 1): Matrix4 =>
  new Matrix4().compose(new Vector3(...position), new Quaternion().setFromAxisAngle(UP, yaw), new Vector3(scale, scale, scale));

export interface BatchPart {
  geometry: BufferGeometry;
  matrix: Matrix4;
}

/**
 * Fond en une seule géométrie des maquettes qui ne bougent jamais. À préférer au lot
 * pour les petits objets répétés : sans `WEBGL_multi_draw`, chacun y coûterait un
 * appel, et un second dans la passe d'ombre.
 */
export function mergeParts(parts: BatchPart[]): BufferGeometry {
  const merged = mergeGeometries(parts.map(({ geometry, matrix }) => geometry.applyMatrix4(matrix)));
  parts.forEach(({ geometry }) => geometry.dispose());
  return merged;
}

/**
 * Toutes les maquettes d'un domaine en un seul appel de dessin. Chacune garde sa
 * matrice (déploiement depuis le sol, animation) et son élimination hors champ.
 * Sans `WEBGL_multi_draw` (Firefox), Three.js fait un appel par maquette visible :
 * c'est pourquoi on y met des groupes et non chaque objet.
 */
export function createBatch(parts: BatchPart[], material: Material): BatchedMesh {
  const vertices = parts.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count, 0);
  const batch = new BatchedMesh(parts.length, vertices, 0, material);
  for (const { geometry, matrix } of parts) {
    batch.setMatrixAt(batch.addInstance(batch.addGeometry(geometry)), matrix);
    geometry.dispose();
  }
  batch.sortObjects = false;
  batch.frustumCulled = false;
  return batch;
}
