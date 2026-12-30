import { Color, Matrix4, Vector3, type BufferGeometry, type PerspectiveCamera } from 'three';
import { MONTH_SIGNS } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import { polygon } from '../../lib/paperBuilder';
import { mix, type Kit } from '../buildings/kit';
import { digitCell, LabelSheets, MONTH_TINTS, setCell, steleCell, tagCell } from './labels';
import { unitsPerPixel } from './picking';

/** Stèle de 2,6 u : âme de carton, feuille à la teinte du secteur, feuille d'ivoire. Imprimée des deux côtés. */
const FACE = { w: 1.18, h: 1.77, y: 1.42, z: 0.24 };

export function monthStele(kit: Kit, month: number): void {
  const tint = MONTH_TINTS[month - 1]!;
  const outline = (w: number, bottom: number, top: number, cut: number) =>
    polygon([[-w / 2, bottom], [w / 2, bottom], [w / 2, top - cut], [w / 2 - cut, top], [-w / 2 + cut * 1.6, top], [-w / 2, top - cut * 1.4]]);
  kit.box(1.9, 0.5, 0.95, PAPER.roche, { p: [0, -0.3, 0] });
  kit.box(1.64, 0.16, 0.74, mix(PAPER.beige, PAPER.ivoire, 0.3), { p: [0, 0.2, 0] });
  kit.sheet(outline(1.5, 0.2, 2.6, 0.24), 0.18, PAPER.kraft);
  for (const side of [0, Math.PI]) {
    kit.at({ r: [0, side, 0] }, () => {
      kit.relief(outline(1.4, 0.34, 2.52, 0.22), 0.06, tint, { p: [0, 0, 0.09] });
      kit.relief(outline(1.28, 0.44, 2.42, 0.1), 0.05, PAPER.ivoire, { p: [0, 0, 0.15] });
    });
  }
}

/** Textes collés sur les deux faces des bornes. */
export function addSteleLabels(sheets: LabelSheets): void {
  for (const { month, x, y, z, rotation } of MONTH_SIGNS) {
    for (const turn of [0, Math.PI]) {
      const matrix = new Matrix4().makeRotationY(rotation + turn).setPosition(x, y, z).multiply(new Matrix4().makeTranslation(0, FACE.y, FACE.z));
      sheets.add(matrix, FACE.w, FACE.h, steleCell(month));
    }
  }
}

// --- Étiquettes de la vue aérienne -------------------------------------------

/** En dessous, la borne elle-même se lit ; au-dessus, seul le chiffre reste. */
const NEAR = 48;
const FAR = 330;
const TAG = { name: { w: 88, h: 24 }, digit: { w: 26, h: 26 } };
/** Les étiquettes sont dessinées au tiers du trajet vers l'œil : ni arbre ni colline ne les coupe. */
const TOWARDS_EYE = 0.35;
const SUN = new Vector3(-171, 201, 143).normalize();

export interface MonthTag {
  month: number;
  anchor: Vector3;
  /** Centre et demi-dimensions courants, dans le plan de l'écran. */
  center: Vector3;
  halfW: number;
  halfH: number;
  visible: boolean;
  named: boolean;
}

export interface TagInput {
  camera: PerspectiveCamera;
  viewportHeight: number;
  /** 0 = cachées, 1 = en place. */
  grow: number;
  distance: number;
  hovered: number | null;
  current: number | null;
}

const right = new Vector3();
const up = new Vector3();
const forward = new Vector3();
const at = new Vector3();

/** Trois feuilles par mois : piquet, tranche kraft, face imprimée. Une seule géométrie, réécrite quand la caméra bouge. */
export class MonthTags {
  readonly geometry: BufferGeometry;
  readonly tags: MonthTag[];

  constructor() {
    const sheets = new LabelSheets();
    const identity = new Matrix4();
    const stake = new Color(PAPER.carton);
    const edge = new Color(PAPER.tranche);
    this.tags = MONTH_SIGNS.map(({ month, x, y, z }) => {
      sheets.add(identity, 1, 1, undefined, stake).add(identity, 1, 1, undefined, edge).add(identity, 1, 1, digitCell(month));
      return { month, anchor: new Vector3(x, y + 2.7, z), center: new Vector3(), halfW: 0, halfH: 0, visible: false, named: false };
    });
    this.geometry = sheets.build();
    // Éclairage constant : la normale regarde toujours le soleil, l'étiquette reste ivoire sous tous les angles.
    const normal = this.geometry.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, SUN.x, SUN.y, SUN.z);
  }

  update({ camera, viewportHeight, grow, distance, hovered, current }: TagInput): void {
    camera.matrixWorld.extractBasis(right, up, forward);
    const position = this.geometry.getAttribute('position');
    const write = (sheet: number, x0: number, x1: number, y0: number, y1: number, lift: number) => {
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], corner) => {
        position.setXYZ(
          sheet * 4 + corner,
          at.x + right.x * x! + up.x * y! + forward.x * lift,
          at.y + right.y * x! + up.y * y! + forward.y * lift,
          at.z + right.z * x! + up.z * y! + forward.z * lift,
        );
      });
    };
    this.tags.forEach((tag, i) => {
      const active = tag.month === hovered || tag.month === current;
      const named = distance < FAR || active;
      if (named !== tag.named) {
        tag.named = named;
        setCell(this.geometry, i * 3 + 2, named ? tagCell(tag.month) : digitCell(tag.month));
      }
      at.copy(tag.anchor).lerp(camera.position, TOWARDS_EYE);
      const depth = -(at.clone().sub(camera.position).dot(forward));
      const px = unitsPerPixel(camera, depth, viewportHeight) * grow * (active ? 1.14 : 1);
      const { w, h } = named ? TAG.name : TAG.digit;
      tag.visible = grow > 0.02 && depth > 1;
      const scale = tag.visible ? px : 0;
      tag.halfW = (w / 2) * scale;
      tag.halfH = (h / 2) * scale;
      const foot = 13 * scale;
      write(i * 3, -0.9 * scale, 0.9 * scale, 0, foot + scale, 0);
      write(i * 3 + 1, -tag.halfW - scale * 0.6, tag.halfW + scale * 1.6, foot - scale * 1.8, foot + h * scale + scale * 0.6, scale * 0.3);
      write(i * 3 + 2, -tag.halfW, tag.halfW, foot, foot + h * scale, scale * 0.6);
      tag.center.copy(at).addScaledVector(up, foot + tag.halfH);
    });
    position.needsUpdate = true;
  }

  static targetGrow(distance: number, walkBlend: number): number {
    return walkBlend > 0.05 || distance < NEAR ? 0 : 1;
  }
}
