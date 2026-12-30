/** Cadrages et réglages de mouvement, repris de la direction artistique. Angles en radians. */
export const DEG = Math.PI / 180;

export const AERIAL = {
  fov: 28,
  minDistance: 45,
  maxDistance: 520,
  minPitch: 25 * DEG,
  maxPitch: 65 * DEG,
  maxYaw: 75 * DEG,
  /** Territoire que la cible peut parcourir. */
  reachX: 165,
  reachZ: 108,
} as const;

export const WALK = {
  fov: 45,
  /** Hauteur visée sur le visiteur, et point visé en avant de lui. */
  eye: 1.7,
  ahead: 2,
  /** 7,5 u derrière et 3,2 u au-dessus du sol. */
  distance: Math.hypot(7.5, 1.5),
  pitch: Math.atan2(1.5, 7.5),
  minDistance: 5,
  maxDistance: 11,
  /** Recul conservé même quand un obstacle s'interpose, si le décor le permet. */
  shortest: 3.5,
  minPitch: -5 * DEG,
  maxPitch: 35 * DEG,
} as const;

export const NUDGE = { zoom: 0.8, yaw: 15 * DEG, pitch: 6 * DEG } as const;

export const DURATION = { overview: 1.6, framing: 1.4, descent: 1.8, ascent: 1.5, fade: 0.3 } as const;
