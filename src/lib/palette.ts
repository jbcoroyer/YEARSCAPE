/** Palette de papiers, reprise de la direction artistique. Seule source de couleurs du monde 3D. */
export const PAPER = {
  ivoire: '#F6F0E1',
  creme: '#EDE3CF',
  route: '#E4D6B8',
  beige: '#DCCBA8',
  /** Tranche de carton : obligatoire sur toutes les feuilles découpées. */
  tranche: '#CDB48A',
  kraft: '#C7A87B',
  carton: '#A9845A',
  cartonFonce: '#7C5D40',
  encre: '#3B3329',
  prairieClaire: '#B9BF86',
  prairie: '#9DAA6B',
  sauge: '#A7B196',
  olive: '#7D8250',
  foret: '#55694A',
  foretNuit: '#3F5040',
  paille: '#DFC079',
  ocre: '#C9994F',
  rouille: '#B97A45',
  petale: '#DDB5A0',
  eau: '#7391A0',
  eauClaire: '#A9BCC0',
  roche: '#B5AB99',
  rocheOmbre: '#8C8375',
  /** Réservé aux événements, à la sélection et au sac du visiteur. */
  brique: '#A8452C',
} as const;

export type PaperColor = keyof typeof PAPER;
