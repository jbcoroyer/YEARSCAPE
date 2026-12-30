/** Commandes expliquées par l'aide et les indications. À tenir à jour avec `world/controls`. */
export interface Command {
  action: string;
  /** Façons équivalentes de faire l'action. Les touches du clavier sont dans `keys`. */
  gestures?: string[];
  keys?: string[];
}

interface CommandSet {
  hint: string;
  commands: Command[];
}

type ByInput = Record<'pointer' | 'touch', CommandSet>;

export const AERIAL: ByInput = {
  pointer: {
    hint: 'Glissez pour vous déplacer, molette pour approcher, clic droit pour tourner.',
    commands: [
      { action: 'Se déplacer', gestures: ['glisser'], keys: ['ZQSD', 'WASD', 'Flèches'] },
      { action: 'Approcher, reculer', gestures: ['molette'], keys: ['+', '-'] },
      { action: 'Tourner', gestures: ['clic droit, glisser de côté'], keys: ['Maj + ← →'] },
      { action: 'Incliner', gestures: ['clic droit, glisser de haut en bas'], keys: ['Maj + ↑ ↓'] },
      { action: 'Ouvrir un événement, aller à un mois', gestures: ['clic'] },
    ],
  },
  touch: {
    hint: 'Un doigt pour se déplacer, deux pour approcher et tourner.',
    commands: [
      { action: 'Se déplacer', gestures: ['glisser un doigt'] },
      { action: 'Approcher, reculer', gestures: ['pincer'] },
      { action: 'Tourner', gestures: ['pivoter deux doigts'] },
      { action: 'Incliner', gestures: ['glisser deux doigts vers le haut ou le bas'] },
      { action: 'Ouvrir un événement, aller à un mois', gestures: ['toucher'] },
    ],
  },
};

export const WALK: ByInput = {
  pointer: {
    hint: 'Marchez avec ZQSD, WASD ou les flèches. Glissez pour regarder autour.',
    commands: [
      { action: 'Marcher', keys: ['ZQSD', 'WASD', 'Flèches'] },
      { action: 'Courir', keys: ['Maj en marchant'] },
      { action: 'Regarder autour', gestures: ['glisser'] },
      { action: 'Approcher, reculer', gestures: ['molette'], keys: ['+', '-'] },
      { action: 'Ouvrir l’événement proche', gestures: ['clic'], keys: ['E'] },
    ],
  },
  touch: {
    hint: 'Poussez la manette pour marcher, glissez ailleurs pour regarder.',
    commands: [
      { action: 'Marcher', gestures: ['pousser la manette'] },
      { action: 'Regarder autour', gestures: ['glisser un doigt hors de la manette'] },
      { action: 'Approcher, reculer', gestures: ['pincer'] },
      { action: 'Ouvrir un événement', gestures: ['toucher'] },
    ],
  },
};
