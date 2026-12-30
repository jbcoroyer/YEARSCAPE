import { Box3, MeshBasicMaterial, PerspectiveCamera, Ray, Vector3, type Camera } from 'three';
import { terrainHeight } from '../../lib/geography';
import { obstacleAt } from '../../lib/obstacles';

/** Une cible mesure toujours au moins 44 px à l'écran, même vue de très loin. */
const HALF_TARGET = 22;

/** Zone cliquable : présente pour le pointeur et les tests, jamais dessinée. */
export const hitMaterial = new MeshBasicMaterial({ visible: false });

/** Unités du monde par pixel à la distance `distance`. */
export const unitsPerPixel = (camera: Camera, distance: number, viewportHeight: number): number =>
  camera instanceof PerspectiveCamera ? (2 * distance * Math.tan((camera.fov * Math.PI) / 360)) / viewportHeight : 0.1;

const center = new Vector3();
const size = new Vector3();
const closest = new Vector3();
const point = new Vector3();
const grown = new Box3();
const step = new Vector3();

/** Relief ou décor entre l'œil et la cible : on ne clique pas à travers une falaise. */
function isHidden(from: Vector3, to: Vector3, ownRadius: number): boolean {
  const distance = from.distanceTo(to);
  const steps = Math.min(140, Math.floor(distance - ownRadius));
  step.subVectors(to, from).normalize();
  for (let i = 1; i <= steps; i++) {
    const back = ownRadius + i;
    const x = to.x - step.x * back;
    const y = to.y - step.y * back;
    const z = to.z - step.z * back;
    if (y > 56) return false;
    const ground = terrainHeight(x, z);
    if (y < ground) return true;
    const obstacle = obstacleAt(x, z, 0);
    if (obstacle && obstacle.radius > 1.2 && y < ground + obstacle.height * 0.8) return true;
  }
  return false;
}

/**
 * Distance de clic sur `box`, élargie jusqu'à la taille d'un doigt, sinon `null`.
 * Dans la marge, une pénalité laisse gagner la cible la plus proche du pointeur.
 */
export function pickBox(ray: Ray, camera: Camera, viewportHeight: number, box: Box3): { distance: number; point: Vector3 } | null {
  box.getCenter(center);
  box.getSize(size);
  const distance = ray.origin.distanceTo(center);
  const reach = HALF_TARGET * unitsPerPixel(camera, distance, viewportHeight);
  grown.copy(box).expandByVector(
    size.set(Math.max(0, reach - size.x / 2), Math.max(0, reach - size.y / 2), Math.max(0, reach - size.z / 2)),
  );
  if (!ray.intersectBox(grown, point)) return null;
  if (isHidden(ray.origin, center, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2)) return null;
  const miss = ray.closestPointToPoint(center, closest).distanceTo(center);
  return { distance: distance + miss, point: point.clone() };
}
