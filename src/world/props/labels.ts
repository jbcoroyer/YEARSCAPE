import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { MONTHS, YEAR } from '../../data/months';
import { PAPER } from '../../lib/palette';
import { createLabelTexture, createPaperMaterial } from '../../lib/paperMaterial';
import { wake } from '../../lib/runtime';

/**
 * Une seule planche de 1024 px pour tous les textes du paysage : douze bornes,
 * leurs étiquettes de vue aérienne, les poteaux indicateurs et la porte de l'année.
 */
const SIZE = 1024;

export type SignKey =
  | 'Le hameau' | 'Le moulin' | 'Le village' | 'Le kiosque' | 'Le ponton' | 'Les silos' | 'Les ateliers' | 'Les entrepôts'
  | 'Le hangar' | 'Le grand arbre' | 'Le rocher' | 'La lanterne' | 'Le belvédère' | 'Point de vue' | 'La cascade';

const SIGNS: SignKey[] = [
  'Le hameau', 'Le moulin', 'Le village', 'Le kiosque', 'Le ponton', 'Les silos', 'Les ateliers', 'Les entrepôts',
  'Le hangar', 'Le grand arbre', 'Le rocher', 'La lanterne', 'Le belvédère', 'Point de vue', 'La cascade',
];

/** Teinte de secteur : même code sur la borne et sur l'étiquette. */
export const MONTH_TINTS: string[] = [
  PAPER.sauge, PAPER.olive, PAPER.prairieClaire, PAPER.petale, PAPER.ocre, PAPER.prairie,
  PAPER.eau, PAPER.paille, PAPER.kraft, PAPER.rouille, PAPER.roche, PAPER.foret,
];

export interface Cell { x: number; y: number; w: number; h: number }

export const steleCell = (month: number): Cell => ({ x: ((month - 1) % 7) * 144, y: month > 7 ? 216 : 0, w: 144, h: 216 });
export const tagCell = (month: number): Cell => ({ x: ((month - 1) % 4) * 256, y: 432 + Math.floor((month - 1) / 4) * 64, w: 256, h: 64 });
export const digitCell = (month: number): Cell => ({ x: (month - 1) * 72, y: 624, w: 72, h: 72 });
export const signCell = (key: SignKey): Cell => ({ x: (SIGNS.indexOf(key) % 4) * 256, y: 700 + Math.floor(SIGNS.indexOf(key) / 4) * 60, w: 256, h: 56 });
export const GATE_CELL: Cell = { x: 722, y: 224, w: 300, h: 86 };
const BLANK: Cell = { x: 1000, y: 1000, w: 8, h: 8 };

const TITLE = '"Young Serif", Georgia, serif';

function draw(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, SIZE, SIZE);
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';

  /** Texte centré, réduit s'il déborde. */
  const text = (value: string, x: number, y: number, size: number, width: number) => {
    context.font = `400 ${size}px ${TITLE}`;
    const measured = context.measureText(value).width;
    if (measured > width) context.font = `400 ${Math.floor((size * width) / measured)}px ${TITLE}`;
    context.fillText(value, x, y);
  };

  for (const { month, name } of MONTHS) {
    const tint = MONTH_TINTS[month - 1]!;
    const stele = steleCell(month);
    context.fillStyle = PAPER.ivoire;
    context.fillRect(stele.x, stele.y, stele.w, stele.h);
    context.fillStyle = tint;
    context.fillRect(stele.x, stele.y + 176, stele.w, 26);
    context.fillStyle = PAPER.encre;
    text(String(month), stele.x + 72, stele.y + 106, 112, 128);
    text(name, stele.x + 72, stele.y + 154, 34, 130);

    const tag = tagCell(month);
    context.fillStyle = PAPER.ivoire;
    context.fillRect(tag.x, tag.y, tag.w, tag.h);
    context.fillStyle = tint;
    context.fillRect(tag.x, tag.y, 14, tag.h);
    context.fillStyle = PAPER.encre;
    text(name, tag.x + 134, tag.y + 45, 43, 218);

    const digit = digitCell(month);
    context.fillStyle = PAPER.ivoire;
    context.fillRect(digit.x, digit.y, digit.w, digit.h);
    context.fillStyle = tint;
    context.fillRect(digit.x, digit.y + 61, digit.w, 11);
    context.fillStyle = PAPER.encre;
    text(String(month), digit.x + 36, digit.y + 49, 48, 62);
  }

  for (const key of SIGNS) {
    const sign = signCell(key);
    context.fillStyle = PAPER.ivoire;
    context.fillRect(sign.x, sign.y, sign.w, sign.h);
    context.fillStyle = PAPER.encre;
    text(key, sign.x + 128, sign.y + 40, 38, 238);
  }

  context.fillStyle = PAPER.creme;
  context.fillRect(GATE_CELL.x, GATE_CELL.y, GATE_CELL.w, GATE_CELL.h);
  context.fillStyle = PAPER.encre;
  text(String(YEAR), GATE_CELL.x + GATE_CELL.w / 2, GATE_CELL.y + 72, 84, 280);
}

function createAtlas(): CanvasTexture {
  const texture = createLabelTexture(SIZE, SIZE, draw);
  // La police arrive parfois après le premier dessin : on repeint alors la planche.
  void document.fonts.load(`400 40px ${TITLE}`, 'Août 2026').then((faces) => {
    const context = (texture.image as HTMLCanvasElement).getContext('2d');
    if (!context || faces.length === 0) return;
    draw(context);
    texture.needsUpdate = true;
    wake(0.2);
  });
  return texture;
}

/** Papier imprimé : le seul matériau à texture du domaine. */
export const createLabelMaterial = () => createPaperMaterial({ map: createAtlas(), unfold: true });

const WHITE = new Color(1, 1, 1);

/** Géométrie de feuilles imprimées, à quatre sommets chacune. */
export class LabelSheets {
  readonly positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  /** Ajoute une feuille `w × h` centrée sur l'origine de `matrix`, face à +Z. Sans `cell`, elle est unie. */
  add(matrix: Matrix4, w: number, h: number, cell: Cell = BLANK, color: Color = WHITE): this {
    const first = this.positions.length / 3;
    const normal = new Vector3(0, 0, 1).transformDirection(matrix);
    // Un demi-pixel de marge évite que la case voisine bave sur les bords.
    const inset = 1.5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const p = new Vector3((sx * w) / 2, (sy * h) / 2, 0).applyMatrix4(matrix);
      this.positions.push(p.x, p.y, p.z);
      this.normals.push(normal.x, normal.y, normal.z);
      const u = sx < 0 ? cell.x + inset : cell.x + cell.w - inset;
      const v = sy < 0 ? cell.y + cell.h - inset : cell.y + inset;
      this.uvs.push(u / SIZE, 1 - v / SIZE);
      this.colors.push(color.r, color.g, color.b);
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Remplace la case imprimée d'une feuille déjà construite. */
export function setCell(geometry: BufferGeometry, sheet: number, cell: Cell): void {
  const uv = geometry.getAttribute('uv');
  const x0 = (cell.x + 1.5) / SIZE;
  const x1 = (cell.x + cell.w - 1.5) / SIZE;
  const y0 = 1 - (cell.y + cell.h - 1.5) / SIZE;
  const y1 = 1 - (cell.y + 1.5) / SIZE;
  const i = sheet * 4;
  uv.setXY(i, x0, y0);
  uv.setXY(i + 1, x1, y0);
  uv.setXY(i + 2, x1, y1);
  uv.setXY(i + 3, x0, y1);
  uv.needsUpdate = true;
}
