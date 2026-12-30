import { PAPER } from '../../lib/palette';
import { DURATION } from './settings';

/** Fondu crème qui remplace les trajets quand l'utilisateur préfère moins de mouvement. */
export class Curtain {
  private readonly element = document.createElement('div');
  private readonly pending: Array<() => void> = [];
  private opacity = 0;

  constructor(parent: HTMLElement) {
    const { style } = this.element;
    Object.assign(style, { position: 'absolute', inset: '0', background: PAPER.creme, opacity: '0', pointerEvents: 'none' });
    this.element.setAttribute('aria-hidden', 'true');
    parent.append(this.element);
  }

  /** Exécute `change` une fois l'image couverte. */
  cover(change: () => void): void {
    this.pending.push(change);
  }

  update(dt: number): boolean {
    if (this.pending.length === 0 && this.opacity === 0) return false;
    const step = dt / (DURATION.fade / 2);
    if (this.pending.length > 0) {
      this.opacity = Math.min(1, this.opacity + step);
      if (this.opacity === 1) this.pending.splice(0).forEach((change) => change());
    } else {
      this.opacity = Math.max(0, this.opacity - step);
    }
    this.element.style.opacity = this.opacity.toFixed(3);
    return true;
  }

  dispose(): void {
    this.element.remove();
  }
}
