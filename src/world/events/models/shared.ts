import { TAU } from '../../../lib/math';
import { PAPER } from '../../../lib/palette';
import { polygon } from '../../../lib/paperBuilder';
import { ring, type Kit, type Profile, type Vec3 } from '../../buildings/kit';

/** Dessus du socle : tout ce qui est posé dessus part de cette hauteur. */
export const TOP = 0.42;
export const PLINTH = { outer: 5.3, inner: 4.5 };

/** Variante stable d'une maquette, tirée de l'identifiant de l'événement. */
export interface Variation {
  seed: number;
  /** Entier entre 0 et 11 : prendre `pick % n` pour choisir entre n variantes. */
  pick: number;
}

export interface EventModel {
  /** Partie qui se soulève au survol. `y = 0` est le sol, le socle s'arrête à `TOP`. */
  draw: (kit: Kit, variation: Variation) => void;
  /** Partie suspendue, animée doucement quand la scène est éveillée. */
  float?: (kit: Kit, variation: Variation) => void;
  /** Hauteur utile de la zone cliquable. */
  height: number;
}

export const around = (radius: number, angle: number, y = TOP): Vec3 => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];

/** Niveau bas du socle, posé au sol : il ne bouge pas. */
export function lowerPlinth(kit: Kit): void {
  kit.relief(polygon(ring(PLINTH.outer, 18)), 0.76, PAPER.beige, { p: [0, -0.6, 0], r: [-Math.PI / 2, 0, 0] });
}

/** Niveau haut : assez épais pour rester engagé dans le premier quand la maquette se soulève. */
export function upperPlinth(kit: Kit): void {
  kit.relief(polygon(ring(PLINTH.inner, 16)), TOP + 0.2, PAPER.route, { p: [0, -0.2, 0], r: [-Math.PI / 2, 0, 0] });
}

/** Liseré de sélection : anneau brique de 0,2 u autour du socle. */
export function selectionRing(kit: Kit): void {
  const sides = 18;
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map((k) => ((k + 0.5) / sides) * TAU);
    kit.stick(around(PLINTH.outer + 0.12, a!, 0.12), around(PLINTH.outer + 0.12, b!, 0.12), 0.26, PAPER.brique);
  }
}

/** Fanion sur sa hampe, visible des deux côtés. */
export function flag(kit: Kit, x: number, z: number, from: number, to: number, color: string, length = 1.7, yaw = 0.3): void {
  kit.stick([x, from, z], [x, to, z], 0.12, PAPER.cartonFonce);
  const h = length * 0.55;
  const shape: Profile = [[0, 0], [length * 0.5, 0.08], [length, -0.02], [length * 0.74, h / 2], [length, h + 0.02], [length * 0.5, h + 0.1], [0, h]];
  kit.sheet(polygon(shape), 0.07, color, { p: [x, to - h - 0.05, z], r: [0, yaw, 0], edge: color });
}

/** Tuiles rayonnantes d'une place : douze coins de papier, deux teintes. */
export function paving(kit: Kit, radius: number, colors: [string, string]): void {
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const b = ((i + 1) / count) * TAU;
    kit.tile(
      polygon([[Math.cos(a) * 1.1, Math.sin(a) * 1.1], [Math.cos(a) * radius, Math.sin(a) * radius], [Math.cos(b) * radius, Math.sin(b) * radius], [Math.cos(b) * 1.1, Math.sin(b) * 1.1]]),
      i % 2 ? 0.06 : 0.1,
      colors[i % 2]!,
      { p: [0, TOP, 0] },
    );
  }
}
