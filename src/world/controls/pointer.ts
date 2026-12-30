/** Au-delà, un appui devient un glissement et n'est plus un clic. Même seuil que les objets cliquables. */
const CLICK_SLOP = 6;
const PAIR_SLOP = 8;

export type DragKind = 'move' | 'turn';

/** Gestes reconnus. Positions et écarts en pixels, relatifs à la surface. */
export interface GestureHandlers {
  accepts(): boolean;
  /** Un doigt ou un bouton se pose : la surface est tenue. */
  touch(): void;
  /** Début d'un glissement, ou reprise après un changement de doigts. */
  grab(x: number, y: number): void;
  drag(kind: DragKind, x: number, y: number, dx: number, dy: number, time: number): void;
  pinch(x: number, y: number, scale: number, twist: number, time: number): void;
  tilt(dy: number, time: number): void;
  release(time: number): void;
  wheel(x: number, y: number, amount: number): void;
}

interface Spot {
  x: number;
  y: number;
}

interface Press {
  kind: DragKind;
  startX: number;
  startY: number;
  dragging: boolean;
}

interface Pair {
  startA: Spot;
  startB: Spot;
  span: number;
  angle: number;
  middleY: number;
  mode: 'undecided' | 'pinch' | 'tilt';
}

/** Souris, stylet et doigts sur la surface 3D. Rend la fonction de nettoyage. */
export function listenToPointer(surface: HTMLElement, handlers: GestureHandlers): () => void {
  const spots = new Map<number, Spot>();
  let press: Press | null = null;
  let pair: Pair | null = null;
  let moved = false;
  let swallowClick = false;

  const locate = (event: MouseEvent): Spot => {
    const box = surface.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const cursor = (value: string) => {
    surface.style.cursor = value;
  };

  const startPair = () => {
    const [a, b] = [...spots.values()] as [Spot, Spot];
    pair = {
      startA: { ...a },
      startB: { ...b },
      span: Math.hypot(b.x - a.x, b.y - a.y),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      middleY: (a.y + b.y) / 2,
      mode: 'undecided',
    };
    press = null;
    moved = true;
  };

  const movePair = (current: Pair, time: number) => {
    const [a, b] = [...spots.values()] as [Spot, Spot];
    const span = Math.max(20, Math.hypot(b.x - a.x, b.y - a.y));
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const middleX = (a.x + b.x) / 2;
    const middleY = (a.y + b.y) / 2;
    if (current.mode === 'undecided') {
      const ax = a.x - current.startA.x;
      const ay = a.y - current.startA.y;
      const bx = b.x - current.startB.x;
      const by = b.y - current.startB.y;
      if (Math.max(Math.hypot(ax, ay), Math.hypot(bx, by)) < PAIR_SLOP) return;
      // Deux doigts côte à côte qui montent ou descendent ensemble inclinent la vue.
      const together = ay * by > 0 && Math.min(Math.abs(ay), Math.abs(by)) > Math.max(Math.abs(ax), Math.abs(bx));
      const sideBySide = Math.abs(Math.sin(current.angle)) < 0.75;
      current.mode = together && sideBySide && Math.abs(span - current.span) < Math.abs(ay + by) * 0.3 ? 'tilt' : 'pinch';
      handlers.grab(middleX, middleY);
    } else if (current.mode === 'tilt') {
      handlers.tilt(middleY - current.middleY, time);
    } else {
      const twist = Math.atan2(Math.sin(angle - current.angle), Math.cos(angle - current.angle));
      handlers.pinch(middleX, middleY, span / Math.max(20, current.span), twist, time);
    }
    current.span = span;
    current.angle = angle;
    current.middleY = middleY;
  };

  const onDown = (event: PointerEvent) => {
    if (!handlers.accepts() || spots.size >= 2 || spots.has(event.pointerId)) return;
    if (spots.size === 0) {
      moved = false;
      swallowClick = false;
    }
    const spot = locate(event);
    spots.set(event.pointerId, spot);
    try {
      surface.setPointerCapture(event.pointerId);
    } catch {
      // Le pointeur a déjà disparu : le geste se terminera sans capture.
    }
    handlers.touch();
    if (spots.size === 2) {
      startPair();
      return;
    }
    const turning = event.button !== 0 || event.ctrlKey || event.shiftKey;
    press = { kind: turning ? 'turn' : 'move', startX: spot.x, startY: spot.y, dragging: false };
  };

  const onMove = (event: PointerEvent) => {
    const spot = spots.get(event.pointerId);
    if (!spot) return;
    const next = locate(event);
    const dx = next.x - spot.x;
    const dy = next.y - spot.y;
    if (dx === 0 && dy === 0) return;
    spot.x = next.x;
    spot.y = next.y;
    if (pair) {
      movePair(pair, event.timeStamp);
      return;
    }
    if (!press) return;
    if (press.dragging) {
      handlers.drag(press.kind, spot.x, spot.y, dx, dy, event.timeStamp);
    } else if (Math.hypot(spot.x - press.startX, spot.y - press.startY) > CLICK_SLOP) {
      // Le glissement part d'ici : la carte ne saute pas de la distance du seuil.
      press.dragging = true;
      moved = true;
      cursor('grabbing');
      handlers.grab(spot.x, spot.y);
    }
  };

  const finish = (time: number, thrown: boolean) => {
    press = null;
    pair = null;
    cursor('');
    swallowClick = moved;
    if (moved) handlers.release(thrown ? time : Infinity);
  };

  const onUp = (event: PointerEvent) => {
    if (!spots.delete(event.pointerId)) return;
    const [rest] = spots.values();
    if (rest) {
      // Un doigt reste posé : il reprend la main là où il se trouve.
      pair = null;
      press = { kind: 'move', startX: rest.x, startY: rest.y, dragging: true };
      handlers.grab(rest.x, rest.y);
    } else {
      finish(event.timeStamp, event.type === 'pointerup');
    }
  };

  const cancel = () => {
    if (spots.size === 0) return;
    spots.clear();
    finish(0, false);
  };

  const onClick = (event: MouseEvent) => {
    if (swallowClick && event.target === surface) event.stopImmediatePropagation();
    swallowClick = false;
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (!handlers.accepts()) return;
    const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 400 : 1;
    // Pincer sur un pavé tactile arrive comme une molette avec Ctrl, en très petits pas.
    const amount = event.ctrlKey ? event.deltaY * unit * 0.01 : event.deltaY * unit * 0.0014;
    const { x, y } = locate(event);
    handlers.wheel(x, y, Math.max(-0.35, Math.min(0.35, amount)));
  };

  const onMenu = (event: Event) => event.preventDefault();

  surface.style.touchAction = 'none';
  surface.addEventListener('pointerdown', onDown);
  surface.addEventListener('pointermove', onMove);
  surface.addEventListener('pointerup', onUp);
  surface.addEventListener('pointercancel', onUp);
  surface.addEventListener('wheel', onWheel, { passive: false });
  surface.addEventListener('contextmenu', onMenu);
  window.addEventListener('click', onClick, true);
  window.addEventListener('blur', cancel);

  return () => {
    cancel();
    surface.removeEventListener('pointerdown', onDown);
    surface.removeEventListener('pointermove', onMove);
    surface.removeEventListener('pointerup', onUp);
    surface.removeEventListener('pointercancel', onUp);
    surface.removeEventListener('wheel', onWheel);
    surface.removeEventListener('contextmenu', onMenu);
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('blur', cancel);
  };
}
