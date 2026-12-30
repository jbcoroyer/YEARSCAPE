/** Pictogrammes au trait, sur une grille de 24, avec la couleur du texte. */
const PATHS = {
  arrow: 'M4 12.2h15M13.4 6.2l6 6-6 5.8',
  back: 'M20 12.2H5M10.6 6.2l-6 6 6 5.8',
  close: 'M6 6.2 18.2 18M18 6 6 18.2',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  turnLeft: 'M5.2 9.6C7.4 5.4 13 4.3 16.7 7.4c3.6 3 3.5 8.3.1 11.2M4.6 4.6l.5 5.2 5.1-.5',
  turnRight: 'M18.8 9.6C16.6 5.4 11 4.3 7.3 7.4c-3.6 3-3.5 8.3-.1 11.2M19.4 4.6l-.5 5.2-5.1-.5',
  overview: 'M3.4 18.6 9.2 8.8l3.8 6 2.4-3.4 5.2 7.2zM3.6 7.6V4h3.6M20.4 7.6V4h-3.6',
  model: 'M12 4.2 21 9l-9 4.8L3 9zM3.4 13l8.6 4.6 8.6-4.6M3.4 16.9l8.6 4.4 8.6-4.4',
  walk: 'M12.8 3.2a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4M12 9l-.9 5.6 3.3 2.7.8 3.6M11 14.8l-1.4 3.4-2.7 2.6M12 9l-3.5 1.7-.9 3.2M12.3 9.2l2.1 2.7 2.8.8',
  done: 'M12 3.6a8.4 8.4 0 1 1 0 16.8 8.4 8.4 0 0 1 0-16.8M8 12.3l2.9 2.9 5.3-6',
  ongoing: 'M12 3.6a8.4 8.4 0 1 1 0 16.8 8.4 8.4 0 0 1 0-16.8M12 7v5.2l3.4 2.2',
  planned2027: 'M3.4 19.8h17.2M10 19.6c-3-3.2 5.6-4 2.4-8M14.6 19.6c2-3.4 1.6-5.6-.8-8M8.2 11.4h9.4M12.8 8.6V4l4 1.6-4 1.6',
  unconfirmed: 'M9 9.2c.2-4.2 6.4-4 6.2-.2-.1 2.6-3.1 2.6-3.1 5.4M12 18.2v.3',
  personal: 'M12 4.4a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6M5.4 20c.3-4.6 2.8-6.6 6.6-6.6s6.3 2 6.6 6.6z',
  collective:
    'M12 5.4a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6M7 19.6c.2-4.2 1.9-6 5-6s4.8 1.8 5 6zM5.4 7.6a2.2 2.2 0 1 0 1 4.2M18.6 7.6a2.2 2.2 0 1 1-1 4.2M2.4 18c.1-2.4.9-3.8 2.6-4.2M21.6 18c-.1-2.4-.9-3.8-2.6-4.2',
  contribution: 'M4 10.2h5.2c-1.6-3.6 5.2-3.6 3.6 0H18v4.2c3.4-1.4 3.4 4.6 0 3.2v2.6H4z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
