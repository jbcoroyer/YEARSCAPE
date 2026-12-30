import { damp } from '../../lib/math';
import { paperUniforms } from '../../lib/paperMaterial';
import { openLength } from './clearance';

interface Point {
  x: number;
  y: number;
  z: number;
}

/** Hauteurs du visiteur qui doivent rester visibles : jambes, buste, bonnet. */
const MARKS = [0.5, 1.1, 1.75];
/** Le feuillage estimé est élargi : mieux vaut ouvrir pour une feuille qui frôle que laisser cacher. */
const MARGIN = 0.5;
const HOLD = 0.45;

/** Ouvre le feuillage devant le visiteur quand la caméra n'a pas trouvé de vue dégagée. */
export class FoliageCut {
  private size = 0;
  private hold = 0;

  /** `allowed` : promenade établie, hors bascule. Rend vrai tant que l'ouverture change. */
  update(dt: number, eye: Point, subject: Point, allowed: boolean): boolean {
    // Un bref délai évite de refermer et rouvrir entre deux arbres voisins.
    this.hold = allowed && this.isHidden(eye, subject) ? HOLD : Math.max(0, this.hold - dt);
    const goal = allowed && this.hold > 0 ? 1 : 0;
    this.size = damp(this.size, goal, goal ? 14 : 9, dt);
    if (Math.abs(this.size - goal) < 0.01) this.size = goal;
    paperUniforms.uCutSize.value = this.size;
    paperUniforms.uCutCenter.value.set(subject.x, subject.y + 1, subject.z);
    return this.size !== goal || (this.hold > 0 && this.hold < HOLD);
  }

  private isHidden(eye: Point, subject: Point): boolean {
    return MARKS.some((mark) => {
      const y = subject.y + mark;
      const dx = eye.x - subject.x;
      const dy = eye.y - y;
      const dz = eye.z - subject.z;
      const length = Math.hypot(dx, dy, dz);
      return openLength({ x: subject.x, y, z: subject.z, yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / length), length }, MARGIN) < length - 0.05;
    });
  }
}
