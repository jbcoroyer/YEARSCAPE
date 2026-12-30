export type ViewMode = 'aerial' | 'walk';
export type Phase = 'home' | 'explore';

/** Maquette qui matérialise un événement dans le paysage. */
export type EventVisualType =
  | 'stand'
  | 'building'
  | 'factory'
  | 'group'
  | 'plaza'
  | 'symbol'
  | 'farm'
  | 'stage'
  | 'balloon';

/** 1 = discret, 2 = courant, 3 = temps fort (agrandit la maquette). */
export type EventImportance = 1 | 2 | 3;

export type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface EventMedia {
  /** Chemin relatif à `public/`, par exemple `events/mon-image.jpg`. */
  src: string;
  /** Texte alternatif (image) ou titre (vidéo). */
  alt: string;
}

export interface EventFigure {
  /** Valeur affichée telle quelle : « 120 », « 3 jours », « +12 % ». */
  value: string;
  label: string;
}

export interface EventTestimonial {
  quote: string;
  author: string;
  role?: string;
}

export interface YearEvent {
  id: string;
  /** Date ISO `AAAA-MM-JJ`. */
  date: string;
  month: MonthNumber;
  title: string;
  category: string;
  shortDescription: string;
  description: string;
  /** Est-ouest : négatif à gauche de la carte, positif à droite. */
  positionX: number;
  /** Nord-sud : négatif au fond de la carte, positif vers l'avant. */
  positionZ: number;
  visualType: EventVisualType;
  importance: EventImportance;
  images?: EventMedia[];
  videos?: EventMedia[];
  /** Chiffres ou résultats marquants. */
  figures?: EventFigure[];
  anecdotes?: string[];
  testimonials?: EventTestimonial[];
  tags?: string[];
  /** Vrai pour les contenus fictifs : la fiche affiche « Exemple à remplacer ». */
  isExample?: boolean;
}

export interface MonthSector {
  month: MonthNumber;
  name: string;
  short: string;
  /** Lieu-dit évoqué par la géographie du secteur. */
  place: string;
  /** Centre du secteur, sur la route. */
  x: number;
  z: number;
}

export interface Point2 {
  x: number;
  z: number;
}

export type SiteKind =
  | 'gate'
  | 'hamlet'
  | 'windmill'
  | 'village'
  | 'kiosk'
  | 'pontoon'
  | 'silos'
  | 'factory'
  | 'warehouse'
  | 'hangar'
  | 'lantern'
  | 'viewpoint'
  /** Repères naturels : construits par le domaine « nature ». */
  | 'greatTree'
  | 'strataRock';

export interface Site extends Point2 {
  id: string;
  kind: SiteKind;
  /** Rayon du plateau aplani et dégagé. */
  radius: number;
  /** Faux pour un repère posé sur la route, un pont ou l'eau : ni plateau, ni chemin. */
  grounded?: boolean;
}

export interface FieldZone extends Point2 {
  id: string;
  crop: 'wheat' | 'hedged' | 'ploughed' | 'orchard';
  width: number;
  depth: number;
  /** Rotation autour de Y, en radians, au sens de Three.js. */
  rotation: number;
}

export interface ForestZone extends Point2 {
  id: string;
  kind: 'fir' | 'broadleaf' | 'mixed' | 'autumn' | 'bare';
  radius: number;
  density: number;
}

/** Objet posé au sol : produit une ombre de contact et arrête le promeneur. */
export interface Obstacle extends Point2 {
  radius: number;
  height: number;
  /** Faux pour les objets que l'on traverse (herbes, buissons). Vrai par défaut. */
  solid?: boolean;
}
