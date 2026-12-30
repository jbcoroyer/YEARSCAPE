import { getMonth } from '../../data/months';
import { ROAD } from '../../lib/geography';
import { clamp, lerp } from '../../lib/math';
import type { YearEvent } from '../../types';
import { AERIAL, DEG } from './settings';

/** Cadrage de la maquette, sans l'altitude : elle suit le relief. */
export interface Framing {
  x: number;
  z: number;
  distance: number;
  yaw: number;
  pitch: number;
}

const DEFAULT_YAW = 6 * DEG;
const MARGIN = 0.95;

/** Un écran étroit recule pour garder le même sujet entier. */
const narrow = (aspect: number): number => Math.sqrt(Math.max(1, 1.3 / aspect));

/** Vrai si toute la route tient dans l'image depuis ce cadrage. */
function showsRoad(framing: Framing, aspect: number): boolean {
  const tan = Math.tan((AERIAL.fov * DEG) / 2);
  const sinYaw = Math.sin(framing.yaw);
  const cosYaw = Math.cos(framing.yaw);
  const sin = Math.sin(framing.pitch);
  const cos = Math.cos(framing.pitch);
  for (let i = 0; i < ROAD.points.length; i += 12) {
    const point = ROAD.points[i]!;
    const dx = point.x - framing.x;
    const dz = point.z - framing.z;
    const toward = dx * sinYaw + dz * cosYaw;
    const depth = framing.distance - toward * cos - point.y * sin;
    const across = dx * cosYaw - dz * sinYaw;
    const up = point.y * cos - toward * sin;
    if (Math.abs(across) > depth * tan * aspect * MARGIN || Math.abs(up) > depth * tan * MARGIN) return false;
  }
  return true;
}

/** Vue générale : ne coupe jamais la route, quel que soit le format de l'écran. */
export function overviewFraming(aspect: number): Framing {
  const framing: Framing = {
    x: 0,
    z: 4,
    distance: 455,
    yaw: DEFAULT_YAW,
    pitch: lerp(52, 37, clamp((aspect - 0.5) / 0.7, 0, 1)) * DEG,
  };
  while (framing.distance < 2400 && !showsRoad(framing, aspect)) framing.distance *= 1.02;
  return framing;
}

/** Derrière l'accueil : un peu plus loin et de côté, pour que l'entrée soit une avancée. */
export function homeFraming(aspect: number): Framing {
  const overview = overviewFraming(aspect);
  return { ...overview, distance: overview.distance * 1.14, yaw: overview.yaw + 9 * DEG, pitch: overview.pitch - 4 * DEG };
}

export function monthFraming(month: number, aspect: number): Framing {
  const { x, z } = getMonth(month);
  return { x, z, distance: 120 * narrow(aspect), yaw: DEFAULT_YAW, pitch: 34 * DEG };
}

export function eventFraming(event: YearEvent, aspect: number): Framing {
  return { x: event.positionX, z: event.positionZ, distance: 60 * narrow(aspect), yaw: DEFAULT_YAW, pitch: 32 * DEG };
}

/** Au-dessus du visiteur, en gardant l'orientation tant qu'elle ne fait pas perdre le nord. */
export function visitorFraming(x: number, z: number, yaw: number, aspect: number, distance = 120): Framing {
  const north = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  return { x, z, distance: distance * narrow(aspect), yaw: clamp(north, -45 * DEG, 45 * DEG), pitch: 34 * DEG };
}
