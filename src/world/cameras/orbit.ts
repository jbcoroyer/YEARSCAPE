import type { PerspectiveCamera } from 'three';
import { angleDelta, clamp, lerp, smoothstep } from '../../lib/math';
import { AERIAL, WALK } from './settings';

/** Caméra décrite par sa cible. `yaw` = 0 la place au sud, positif vers l'est ; `pitch` est l'inclinaison vers le bas. */
export interface Orbit {
  x: number;
  y: number;
  z: number;
  distance: number;
  yaw: number;
  pitch: number;
}

/**
 * Trajectoire de moindre à-coup entre deux valeurs, qui reprend la vitesse de
 * départ : on peut l'interrompre et la relancer sans rupture. `u` va de 0 à 1.
 */
export function minimumJerk(from: number, to: number, velocity: number, duration: number, u: number): number {
  const d = to - from;
  const v = velocity * duration;
  const u3 = u * u * u;
  return from + v * u + (10 * d - 6 * v) * u3 + (8 * v - 15 * d) * u3 * u + (6 * d - 3 * v) * u3 * u * u;
}

/** Part de la bascule consacrée aux angles : ils changent surtout près du sol. */
export const angleShare = (k: number): number => smoothstep(0.3, 1, k);

/**
 * Mélange la vue maquette et la promenade. La distance varie en logarithme et la
 * cible en proportion de la distance : le point d'arrivée reste stable à l'écran.
 */
export function mixOrbits(out: Orbit, aerial: Orbit, walk: Orbit, k: number): void {
  const distance = Math.exp(lerp(Math.log(aerial.distance), Math.log(walk.distance), k));
  const reach = aerial.distance - walk.distance;
  const w = Math.abs(reach) < 1 ? k : clamp((aerial.distance - distance) / reach, 0, 1);
  const s = angleShare(k);
  out.x = lerp(aerial.x, walk.x, w);
  out.y = lerp(aerial.y, walk.y, w);
  out.z = lerp(aerial.z, walk.z, w);
  out.distance = distance;
  out.yaw = aerial.yaw + angleDelta(aerial.yaw, walk.yaw) * s;
  out.pitch = lerp(aerial.pitch, walk.pitch, s);
}

export interface Lens {
  k: number;
  width: number;
  height: number;
  /** Décalage du sujet, en part d'écran, pour dégager la fiche. */
  shiftX: number;
  shiftY: number;
}

export function applyOrbit(camera: PerspectiveCamera, orbit: Orbit, lens: Lens): void {
  const flat = Math.cos(orbit.pitch) * orbit.distance;
  camera.position.set(
    orbit.x + Math.sin(orbit.yaw) * flat,
    orbit.y + Math.sin(orbit.pitch) * orbit.distance,
    orbit.z + Math.cos(orbit.yaw) * flat,
  );
  camera.lookAt(orbit.x, orbit.y, orbit.z);
  camera.updateMatrixWorld();

  const { width, height, shiftX, shiftY } = lens;
  camera.fov = lerp(AERIAL.fov, WALK.fov, angleShare(lens.k));
  camera.near = clamp(orbit.distance * 0.06, 0.4, 30);
  camera.far = Math.max(1600, orbit.distance + 900);
  camera.aspect = width / height;
  if (shiftX !== 0 || shiftY !== 0) camera.setViewOffset(width, height, shiftX * width, shiftY * height, width, height);
  else if (camera.view?.enabled) camera.clearViewOffset();
  else camera.updateProjectionMatrix();
}

/** Point du plan `y = orbit.y` situé sous un pointeur, en coordonnées normalisées de l'écran (décalage compris). */
export function groundUnder(orbit: Orbit, ndcX: number, ndcY: number, aspect: number): { x: number; z: number } {
  const tan = Math.tan((AERIAL.fov * Math.PI) / 360);
  const right = ndcX * tan * aspect;
  const up = ndcY * tan;
  const sin = Math.sin(orbit.pitch);
  const cos = Math.cos(orbit.pitch);
  const drop = Math.max(0.06, sin - up * cos);
  const t = (sin * orbit.distance) / drop;
  // Composante horizontale du rayon, vers le fond de l'image, puis vers la droite.
  const forward = (cos + up * sin) * t - cos * orbit.distance;
  const side = right * t;
  return {
    x: orbit.x - Math.sin(orbit.yaw) * forward + Math.cos(orbit.yaw) * side,
    z: orbit.z - Math.cos(orbit.yaw) * forward - Math.sin(orbit.yaw) * side,
  };
}
