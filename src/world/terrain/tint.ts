import { Color } from 'three';
import { MONTHS } from '../../data/months';
import { cliffDistance, slopeAt, smoothHeight } from '../../lib/geography';
import { clamp, noise2, smoothstep } from '../../lib/math';
import { PAPER, type PaperColor } from '../../lib/palette';

const tone = (color: PaperColor) => new Color(PAPER[color]);
const mix = (a: PaperColor, b: PaperColor, t: number) => tone(a).lerp(tone(b), t);

/** Papier du sol, mois par mois. Neige et moissons s'ajoutent dans le matériau, d'après `seasonAt`. */
const MONTH_TINTS: Color[] = [
  tone('sauge'),
  mix('sauge', 'olive', 0.3),
  mix('prairieClaire', 'beige', 0.3),
  tone('prairie'),
  mix('prairie', 'prairieClaire', 0.45),
  tone('prairieClaire'),
  mix('prairie', 'sauge', 0.15),
  mix('prairie', 'prairieClaire', 0.5),
  mix('prairie', 'beige', 0.28),
  mix('prairie', 'olive', 0.5),
  mix('sauge', 'roche', 0.3),
  mix('sauge', 'foret', 0.12),
];

const OLIVE = tone('olive');
const LIGHT = tone('prairieClaire');
const ROCK = tone('roche');
const ROCK_SHADE = tone('rocheOmbre');
const EDGE = tone('tranche');

const LEDGE = tone('beige');
const CARTON = mix('carton', 'tranche', 0.4);

/** Suites de strates : jamais deux fois le même ordre sur quatre plaques. */
const CLIFF_STRATA: Color[] = [
  tone('tranche'), CARTON, tone('beige'), tone('roche'), tone('tranche'), tone('beige'),
  CARTON, tone('kraft'), tone('roche'), tone('beige'), tone('tranche'), CARTON,
];
const PEAK_STRATA: Color[] = [
  tone('roche'), tone('beige'), mix('rocheOmbre', 'roche', 0.4), tone('tranche'),
  tone('roche'), tone('beige'), tone('roche'), mix('rocheOmbre', 'roche', 0.5),
];

/** Raideur moyenne des alentours : une paroi se lit d'un seul tenant, sans changer de couleur à chaque facette. */
const steepness = (x: number, z: number): number =>
  (slopeAt(x, z) + slopeAt(x + 3, z) + slopeAt(x - 3, z) + slopeAt(x, z + 3) + slopeAt(x, z - 3)) / 5;

/**
 * Teinte d'une feuille. Les mois se fondent sur 25 u environ, sans jamais
 * traverser la Grande Falaise ; le relief éclaircit les sommets et fonce les pieds.
 */
export function sheetTint(x: number, z: number, layer: number, y: number): Color {
  const onPlateau = cliffDistance(x, z).distance > 0;
  const wobble = noise2(x * 0.04, z * 0.04) * 9;
  const result = new Color(0, 0, 0);
  let nearest = Infinity;
  const distances = MONTHS.map((sector) => {
    const wrongSide = (sector.month >= 11) !== onPlateau && sector.month !== 10;
    const d = Math.hypot(sector.x - x, sector.z - z) + wobble * (sector.month % 2 === 0 ? 1 : -1) + (wrongSide ? 400 : 0);
    nearest = Math.min(nearest, d);
    return d;
  });
  let total = 0;
  distances.forEach((d, i) => {
    const weight = Math.exp(-(d - nearest) / 11);
    total += weight;
    result.r += MONTH_TINTS[i]!.r * weight;
    result.g += MONTH_TINTS[i]!.g * weight;
    result.b += MONTH_TINTS[i]!.b * weight;
  });
  result.multiplyScalar(1 / total);

  if (!onPlateau && y > 2.5 && y < 13) {
    // Une colline s'éclaircit vers son sommet ; son pied reste dans l'olive.
    const around = (smoothHeight(x + 14, z) + smoothHeight(x - 14, z) + smoothHeight(x, z + 14) + smoothHeight(x, z - 14)) / 4;
    const crest = clamp((y - around) / 5, -1, 1);
    if (crest > 0) result.lerp(LIGHT, crest * 0.6);
    else result.lerp(OLIVE, -crest * 0.35);
  }
  const rock = smoothstep(23, 30, y + noise2(x * 0.09, z * 0.09) * 3);
  if (rock > 0) result.lerp(layer % 2 === 0 ? ROCK : EDGE, rock * 0.85);
  if (y > 6.5) result.lerp(LEDGE, smoothstep(0.9, 1.6, steepness(x, z)) * 0.8);
  // Deux feuilles voisines ne sortent jamais du même paquet.
  return result.multiplyScalar(1 + ((layer * 7) % 5 - 2) * 0.014);
}

/** Tranche d'une plaque : kraft clair, sauf en paroi où les strates se révèlent. */
export function edgeTint(x: number, z: number, layer: number, y: number): Color {
  if (y < 6.5) return EDGE.clone();
  const strata = y > 25 ? PEAK_STRATA : CLIFF_STRATA;
  const reveal = y > 25 ? 1 : smoothstep(0.75, 1.25, steepness(x, z));
  return EDGE.clone().lerp(strata[layer % strata.length]!, reveal);
}

/** Dessous d'une strate en surplomb. */
export const underTint = ROCK_SHADE;
