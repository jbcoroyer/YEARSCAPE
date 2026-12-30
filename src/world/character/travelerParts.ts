import type { BufferGeometry } from 'three';
import { PAPER } from '../../lib/palette';
import { disc, PaperBuilder, polygon, rect } from '../../lib/paperBuilder';

/** Hauteurs des articulations, en unités. Le visiteur mesure 1,7 u. */
export const HIP = 0.7;
export const SHOULDER = 1.22;

const SHEET = 0.06;
/** Une feuille et l'air qui la sépare de la suivante. */
const LAYER = 0.09;

/** Manteau en trois épaisseurs, écharpe, tête sans visage et sac à dos. Origine aux pieds, face vers +Z. */
export function createBody(): BufferGeometry {
  const coat = polygon([[-0.3, 0.5], [0.3, 0.5], [0.25, 0.92], [0.22, 1.28], [0.1, 1.36], [-0.1, 1.36], [-0.22, 1.28], [-0.25, 0.92]]);
  const back = polygon([[-0.33, 0.47], [-0.02, 0.5], [0.0, 0.62], [0.03, 0.49], [0.34, 0.47], [0.27, 0.95], [0.235, 1.26], [-0.235, 1.26], [-0.27, 0.95]]);
  const left = polygon([[-0.28, 0.53], [-0.03, 0.55], [-0.05, 1.3], [-0.19, 1.24], [-0.23, 0.92]]);
  const right = polygon([[0.0, 0.54], [0.28, 0.53], [0.23, 0.92], [0.19, 1.24], [0.03, 1.3]]);
  const hair = polygon([[-0.17, 1.44], [0.17, 1.44], [0.19, 1.56], [0.14, 1.67], [0.02, 1.71], [-0.12, 1.68], [-0.19, 1.57]]);
  const hat = polygon([[-0.2, 1.57], [0.2, 1.57], [0.17, 1.67], [0.08, 1.73], [-0.07, 1.73], [-0.17, 1.67]]);

  return new PaperBuilder()
    .sheet(back, SHEET, PAPER.foretNuit, { p: [0, 0, -LAYER] })
    .sheet(coat, SHEET, PAPER.foret)
    .sheet(left, SHEET, PAPER.foret, { p: [0, 0, LAYER] })
    .sheet(right, SHEET, PAPER.olive, { p: [0, 0, LAYER * 1.1] })
    .sheet(disc(0.025, 6), 0.03, PAPER.kraft, { p: [0.05, 1.08, LAYER * 1.6] })
    .sheet(disc(0.025, 6), 0.03, PAPER.kraft, { p: [0.05, 0.92, LAYER * 1.6] })
    .sheet(disc(0.025, 6), 0.03, PAPER.kraft, { p: [0.05, 0.76, LAYER * 1.6] })
    // Tête, chevelure et bonnet
    .sheet(disc(0.17, 11), SHEET, PAPER.beige, { p: [0, 1.53, LAYER * 0.4] })
    .sheet(hair, SHEET, PAPER.cartonFonce, { p: [0, 0, -LAYER * 0.6] })
    .sheet(hat, SHEET, PAPER.ocre, { p: [0, 0.01, LAYER * 1.1] })
    .sheet(hat, SHEET, PAPER.ocre, { p: [0, 0.02, -LAYER * 1.35], s: [1.06, 1, 1] })
    .sheet(disc(0.055, 7), 0.1, PAPER.ivoire, { p: [0, 1.77, 0] })
    // Écharpe nouée, un pan devant et un pan derrière l'épaule
    .box(0.36, 0.11, 0.3, PAPER.paille, { p: [0, 1.29, 0], r: [0, 0, 0.04] })
    .sheet(polygon([[-0.05, 0], [0.06, 0], [0.08, -0.3], [-0.03, -0.33]]), 0.035, PAPER.paille, { p: [-0.09, 1.31, LAYER * 1.95], r: [0, 0, -0.08] })
    // Sac à dos : corps, rabat, poche, bretelles et tapis roulé
    .box(0.4, 0.5, 0.19, PAPER.brique, { p: [0, 0.76, -0.25] })
    .sheet(polygon([[-0.22, 0], [0.22, 0], [0.22, 0.2], [0.15, 0.27], [-0.15, 0.27], [-0.22, 0.2]]), 0.04, PAPER.brique, { p: [0, 1.02, -0.375] })
    .sheet(rect(0.24, 0.17), 0.05, PAPER.brique, { p: [0, 0.79, -0.375] })
    .sheet(rect(0.045, 0.12), 0.025, PAPER.kraft, { p: [0, 0.95, -0.415] })
    .box(0.055, 0.52, 0.03, PAPER.kraft, { p: [-0.16, 0.76, LAYER * 1.7] })
    .box(0.055, 0.52, 0.03, PAPER.kraft, { p: [0.16, 0.76, LAYER * 1.7] })
    .roll(0.075, 0.075, 0.46, PAPER.ivoire, { p: [0.23, 1.35, -0.26], r: [0, 0, Math.PI / 2], sides: 9 })
    .build();
}

/** Bras articulé à l'épaule : manche et main. */
export function createArm(): BufferGeometry {
  return new PaperBuilder()
    .sheet(polygon([[-0.07, 0.04], [0.07, 0.04], [0.085, -0.46], [-0.065, -0.46]]), SHEET, PAPER.foret)
    .sheet(rect(0.17, 0.07, 0.01, -0.5), SHEET + 0.03, PAPER.olive)
    .sheet(disc(0.06, 7), 0.05, PAPER.beige, { p: [0.01, -0.55, 0] })
    .build();
}

/** Jambe articulée à la hanche : pantalon et chaussure posée au sol. */
export function createLeg(): BufferGeometry {
  return new PaperBuilder()
    .sheet(polygon([[-0.1, 0.04], [0.1, 0.04], [0.085, -0.6], [-0.085, -0.6]]), SHEET + 0.02, PAPER.carton)
    .box(0.17, 0.13, 0.27, PAPER.cartonFonce, { p: [0, -HIP, 0.05] })
    .build();
}
