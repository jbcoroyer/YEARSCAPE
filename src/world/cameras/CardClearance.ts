import { clamp, damp } from '../../lib/math';

const MEASURES = [0.05, 0.5];

/** Décale le sujet vers la partie de l'image que la fiche laisse libre, à droite comme en bas d'écran. */
export class CardClearance {
  x = 0;
  y = 0;
  private goalX = 0;
  private goalY = 0;
  private elapsed = Infinity;
  private open = false;

  watch(open: boolean): void {
    this.open = open;
    this.elapsed = open ? 0 : Infinity;
    if (!open) this.goalX = this.goalY = 0;
  }

  update(dt: number, width: number, height: number, instant: boolean): boolean {
    const before = this.elapsed;
    this.elapsed += dt;
    // La fiche s'affiche après la sélection, puis glisse en place : deux lectures suffisent.
    if (this.open && MEASURES.some((at) => before < at && this.elapsed >= at)) this.measure(width, height);
    this.x = instant ? this.goalX : damp(this.x, this.goalX, 5, dt);
    this.y = instant ? this.goalY : damp(this.y, this.goalY, 5, dt);
    if (Math.abs(this.x - this.goalX) + Math.abs(this.y - this.goalY) < 0.0004) {
      this.x = this.goalX;
      this.y = this.goalY;
      return this.open && this.elapsed < MEASURES[1]!;
    }
    return true;
  }

  private measure(width: number, height: number): void {
    const box = document.querySelector('[data-testid="fiche-evenement"]')?.getBoundingClientRect();
    this.goalX = this.goalY = 0;
    if (!box || box.width === 0) return;
    if (box.width > width * 0.6) this.goalY = clamp(0.5 - box.top / 2 / height, 0, 0.3);
    else if (box.left > width - box.right) this.goalX = clamp(0.5 - box.left / 2 / width, 0, 0.2);
    else this.goalX = -clamp(box.right / 2 / width, 0, 0.2);
  }
}
