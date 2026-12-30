type Action = 'forward' | 'back' | 'left' | 'right' | 'closer' | 'farther';

/** Par caractère : ZQSD et WASD marchent ensemble, quelle que soit la disposition du clavier. */
const BY_KEY: Record<string, Action> = {
  z: 'forward', w: 'forward', arrowup: 'forward',
  s: 'back', arrowdown: 'back',
  q: 'left', a: 'left', arrowleft: 'left',
  d: 'right', arrowright: 'right',
  '+': 'closer', '=': 'closer', '-': 'farther', _: 'farther',
};
/** Par position, pour les alphabets non latins. */
const BY_CODE: Record<string, Action> = {
  KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right', NumpadAdd: 'closer', NumpadSubtract: 'farther',
};

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export interface Keyboard {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  readonly shift: boolean;
  readonly active: boolean;
  release(): void;
  dispose(): void;
}

/**
 * Touches enfoncées, suivies par touche physique : un changement de majuscule
 * entre l'appui et le relâchement ne laisse rien de collé.
 */
export function createKeyboard(accepts: () => boolean, onPress: () => void): Keyboard {
  const pressed = new Map<string, Action>();
  let shift = false;
  const has = (action: Action): number => {
    for (const value of pressed.values()) if (value === action) return 1;
    return 0;
  };
  const release = () => {
    pressed.clear();
    shift = false;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    shift = event.shiftKey;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    const action = BY_KEY[event.key.toLowerCase()] ?? BY_CODE[event.code];
    if (!action || !accepts()) return;
    event.preventDefault();
    // Après une perte de focus ou une bascule, une touche restée tenue doit être enfoncée à nouveau.
    if (event.repeat) return;
    pressed.set(event.code || event.key, action);
    onPress();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    shift = event.shiftKey;
    // macOS n'annonce pas le relâchement des touches tenues avec Cmd.
    if (event.key === 'Meta') release();
    else pressed.delete(event.code || event.key);
  };
  const onHidden = () => {
    if (document.hidden) release();
  };

  window.addEventListener('keydown', onKeyDown);
  // En capture : une fiche peut arrêter la propagation sans laisser de touche enfoncée.
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', onHidden);

  return {
    get x() {
      return has('right') - has('left');
    },
    get y() {
      return has('forward') - has('back');
    },
    get zoom() {
      return has('closer') - has('farther');
    },
    get shift() {
      return shift;
    },
    get active() {
      return pressed.size > 0;
    },
    release,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onHidden);
    },
  };
}
