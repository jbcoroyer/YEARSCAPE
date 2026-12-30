import { closestRoadPoint } from './geography';

/**
 * État qui change à chaque image. Il est muté dans `useFrame` et lu directement :
 * il ne passe jamais par React. L'état d'interface, lui, vit dans `store/appStore`.
 */
const start = closestRoadPoint(-145, 78);

export const runtime = {
  /** Promeneur. `heading` = 0 regarde vers +Z. */
  player: { x: start.point.x, y: start.point.y, z: start.point.z, heading: start.heading, speed: 0 },
  /** 0 = maquette, 1 = promenade ; entre les deux pendant la transition. */
  walkBlend: 0,
  /** Distance de la caméra à sa cible : règle le brouillard. Utiliser 170 aux points de vue. */
  viewDistance: 455,
  /** Commande tactile dans [-1, 1], écrite par la manette de l'interface. `y` = 1 avance. */
  touch: { x: 0, y: 0 },
  /** Énergie des animations d'ambiance, 0 = scène au repos. */
  ambient: 0,
};

let awakeUntil = 0;
let requestFrame: () => void = () => {};

export const setFrameRequester = (request: () => void): void => {
  requestFrame = request;
};

export const isAwake = (): boolean => performance.now() < awakeUntil;
export const remainingWake = (): number => Math.max(0, awakeUntil - performance.now()) / 1000;

/** Relance le rendu pour `seconds`. À appeler dès que quelque chose bouge ou va bouger. */
export function wake(seconds = 0.5): void {
  awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000);
  requestFrame();
}

/** Durée d'image bornée : après une pause du rendu, le premier delta peut valoir plusieurs secondes. */
export const frameDelta = (delta: number): number => Math.min(delta, 0.1);
