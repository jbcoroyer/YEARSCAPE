import { createRandom } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { disc, polygon } from '../../lib/paperBuilder';
import { GLASS, ink, mix, ring, type Kit, type Profile } from './kit';

/** Porte coulissante sur rail, à demi ouverte. */
export function slidingDoor(kit: Kit, x: number, w: number, h: number, color: string, slide = 0.45): void {
  kit.mark(w, h, mix(PAPER.cartonFonce, PAPER.encre, 0.35), { p: [x, 0.25, 0.04] });
  kit.panel(w * 1.9, 0.18, 0.3, PAPER.cartonFonce, { p: [x + w * 0.35, h + 0.3, 0] });
  const at = x + w * slide;
  kit.panel(w, h, 0.12, color, { p: [at, 0.25, 0.12] });
  for (const side of [-1, 1]) {
    kit.at({ p: [at, 0.25 + h / 2, 0.28], r: [0, 0, side * Math.atan2(w - 0.3, h - 0.3)] }, () => {
      const length = Math.hypot(w - 0.3, h - 0.3);
      kit.mark(0.14, length, PAPER.ivoire, { p: [0, -length / 2, side * 0.02] });
    });
  }
  for (const y of [0.3, h - 0.02]) kit.panel(w, 0.18, 0.06, PAPER.kraft, { p: [at, y, 0.24] });
}

/** Rampe de vitrage : montants de papier devant une feuille bleutée ou éclairée. */
export function glazing(kit: Kit, w: number, h: number, bays: number, lit: (bay: number) => boolean): void {
  kit.panel(w, h, 0.06, PAPER.ivoire);
  const step = (w - 0.2) / bays;
  for (let i = 0; i < bays; i++) {
    kit.mark(step - 0.16, h - 0.3, lit(i) ? PAPER.paille : GLASS, { p: [-w / 2 + 0.1 + step * (i + 0.5), 0.15, 0.11] });
  }
}

/** Atelier en dents de scie, dents alignées sur la façade. Partagé avec les événements industriels. */
export function sawtooth(
  kit: Kit,
  { teeth, bay, h, rise, d, wall, roof, seed }: { teeth: number; bay: number; h: number; rise: number; d: number; wall: string; roof: string; seed: number },
): void {
  const width = teeth * bay;
  const left = -width / 2;
  const outline: Profile = [];
  for (let i = 0; i < teeth; i++) outline.push([left + i * bay, h], [left + i * bay + 0.25, h + rise], [left + (i + 1) * bay, h]);
  const front = polygon([[left, 0], [-left, 0], ...[...outline].reverse().filter((p, i, all) => i === 0 || p[0] !== all[i - 1]![0])]);
  kit.relief(front, 0.22, wall, { p: [0, 0, d / 2 - 0.22] });
  kit.relief(front, 0.22, wall, { p: [0, 0, -d / 2 + 0.22], r: [0, Math.PI, 0], s: [-1, 1, 1] });
  for (const side of [-1, 1]) kit.panel(d - 0.44, h, 0.2, mix(wall, PAPER.encre, 0.06), { p: [side * (width / 2 - 0.22), 0, 0], r: [0, (side * Math.PI) / 2, 0] });
  kit.box(width + 0.3, 0.95, d + 0.3, PAPER.roche, { p: [0, -0.6, 0] });
  const random = createRandom(seed);
  for (let i = 0; i < teeth; i++) {
    const x = left + i * bay;
    kit.foldedRoof([[x + 0.2, h + rise], [x + bay - 0.02, h + 0.05]], d, i % 2 ? roof : mix(roof, PAPER.ivoire, 0.14), { over: 0.3, thickness: 0.22, seed: seed + i });
    kit.at({ p: [x + 0.12, h + 0.05, 0], r: [0, -Math.PI / 2, 0] }, () => glazing(kit, d - 0.5, rise - 0.25, Math.max(3, Math.round(d / 1.6)), () => random() < 0.5));
  }
}

/** Fumée de papier piquée sur un fil : trois feuilles, aucune animation. */
function paperSmoke(kit: Kit, y: number): void {
  kit.stick([0, y - 0.2, 0], [0.9, y + 2.6, 0], 0.05, PAPER.kraft);
  [[0.15, 0.5, 0.55], [0.5, 1.4, 0.8], [1, 2.5, 1.05]].forEach(([x, dy, r], i) => {
    kit.sheet(polygon(ring(r!, 7 + (i % 2), 0).map(([px, py]) => [px * 1.35, py * 0.8])), 0.12, i % 2 ? PAPER.creme : PAPER.ivoire, { p: [x!, y + dy!, i * 0.14 - 0.14], r: [0, 0.35, 0.15 * i] });
  });
}

/** Usine de septembre : quatre dents, aile de bureaux et cheminée de 11 u. */
export function factory(kit: Kit): void {
  const d = 7.6;
  kit.at({ p: [-1.2, 0, 0] }, () => {
    sawtooth(kit, { teeth: 4, bay: 3.6, h: 4.6, rise: 2.5, d, wall: PAPER.creme, roof: PAPER.kraft, seed: 41 });
    kit.at({ p: [0, 0, d / 2] }, () => {
      slidingDoor(kit, -3.4, 2.6, 3, PAPER.foret);
      for (let i = 0; i < 3; i++) kit.window(1.4 + i * 1.9, 1.5, { w: 1.3, h: 1.7, lit: i !== 1 });
      kit.panel(14.4, 0.22, 0.12, PAPER.ocre, { p: [0, 4.1, 0] });
      kit.panel(1.1, 0.7, 0.1, PAPER.paille, { p: [-6, 2.4, 0] });
      for (const y of [2.6, 2.8, 2.95]) kit.mark(0.7, 0.06, ink(PAPER.paille), { p: [-6, y, 0.14] });
    });
    kit.at({ p: [0, 0, -d / 2], r: [0, Math.PI, 0] }, () => {
      for (let i = 0; i < 5; i++) if (i !== 2) kit.window(-5.4 + i * 2.7, 1.6, { w: 1.3, h: 1.5, lit: i === 1 });
    });
    kit.at({ p: [-7.2, 0, 0], r: [0, -Math.PI / 2, 0] }, () => {
      for (const x of [-1.8, 0.6]) kit.window(x, 1.6, { w: 1.2, h: 1.5, lit: x < 0 });
    });
  });
  // Aile basse à droite, avec son quai.
  kit.at({ p: [7.9, 0, 0.5] }, () => {
    kit.shell([[-1.9, 4.1], [1.9, 3.1]], 5.6, PAPER.beige, PAPER.carton, { over: 0.35, seed: 8 });
    kit.at({ p: [0, 0, 2.8] }, () => {
      kit.door(-0.9, PAPER.cartonFonce, { y: 0.3 });
      kit.window(0.85, 1.3, { w: 1, h: 1.1, lit: true, frame: PAPER.creme });
    });
    kit.at({ p: [1.9, 0, 0], r: [0, Math.PI / 2, 0] }, () => {
      for (const x of [-1.5, 1.3]) kit.window(x, 1.1, { w: 0.9, h: 1, lit: x > 0 });
    });
  });
  kit.at({ p: [5.1, 0, -2.2] }, () => {
    kit.box(1.7, 1.6, 1.7, PAPER.beige, { p: [0, 4.4, 0] });
    kit.gores([[0.78, 0], [0.62, 5]], 8, (g) => (g % 2 ? PAPER.beige : mix(PAPER.beige, PAPER.carton, 0.25)), { p: [0, 6, 0] });
    for (const y of [7.2, 9.2]) kit.roll(0.84, 0.86, 0.26, PAPER.kraft, { p: [0, y, 0], sides: 8 });
    kit.roll(0.86, 0.74, 0.4, PAPER.ivoire, { p: [0, 10.9, 0], sides: 8 });
    paperSmoke(kit, 11.3);
  });
}

/** Entrepôt bas à quais ; `bays` portes sur la façade. */
export function warehouse(kit: Kit, { w, d, wall, roof, bays, seed }: { w: number; d: number; wall: string; roof: string; bays: number; seed: number }): void {
  const h = 3.8;
  kit.at({ r: [0, Math.PI / 2, 0] }, () => kit.shell([[-d / 2, h], [0, h + 1.7], [d / 2, h]], w, wall, roof, { seed }));
  kit.at({ p: [0, 0, d / 2] }, () => {
    for (let i = 0; i < bays; i++) {
      const x = ((i + 0.5) / bays - 0.5) * (w - 0.8);
      if (i === 1) slidingDoor(kit, x - 0.4, 1.9, 2.5, PAPER.olive, 0.3);
      else {
        kit.panel(2.2, 2.5, 0.08, PAPER.ivoire, { p: [x, 0.3, 0] });
        kit.panel(1.9, 2.3, 0.06, mix(PAPER.kraft, PAPER.ivoire, 0.2), { p: [x, 0.3, 0.1] });
        for (let k = 1; k < 5; k++) kit.mark(1.9, 0.05, ink(PAPER.kraft), { p: [x, 0.3 + k * 0.46, 0.2] });
      }
    }
    kit.box(w - 0.4, 0.5, 1.2, PAPER.beige, { p: [0, -0.2, 0.65] });
  });
  kit.at({ p: [0, 0, -d / 2], r: [0, Math.PI, 0] }, () => {
    for (let i = 0; i < bays; i++) kit.window(((i + 0.5) / bays - 0.5) * (w - 1), 2.1, { w: 1.2, h: 0.7, lit: i % 2 === 0 });
  });
  for (const side of [-1, 1]) {
    kit.at({ p: [(side * w) / 2, 0, 0], r: [0, (side * Math.PI) / 2, 0] }, () => {
      kit.window(0, 1.4, { w: 1.1, h: 1.3, lit: side > 0 });
      kit.relief(polygon(ring(0.45, 8, 4.35)), 0.08, PAPER.ivoire).relief(polygon(ring(0.28, 8, 4.35)), 0.05, GLASS, { p: [0, 0, 0.1] });
    });
  }
  // Deux aérateurs sur le faîte.
  for (const x of [-w * 0.22, w * 0.2]) {
    kit.box(1, 0.6, 0.8, PAPER.creme, { p: [x, h + 1.7, 0] });
    kit.foldedRoof([[x - 0.6, h + 2.25], [x, h + 2.6], [x + 0.6, h + 2.25]], 0.8, PAPER.carton, { over: 0.15, thickness: 0.1, tiles: false });
  }
}

/** Hangar voûté : une bande pliée en sept facettes. */
export function hangar(kit: Kit): void {
  const w = 8.6;
  const d = 8;
  const profile: Profile = Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI * (1 - i / 7);
    return [(Math.cos(a) * w) / 2, 1.5 + Math.sin(a) * 4.1];
  });
  kit.shell(profile, d, PAPER.beige, PAPER.sauge, { over: 0.35, seed: 5 });
  kit.at({ p: [0, 0, d / 2] }, () => {
    slidingDoor(kit, -1.1, 3, 3.2, PAPER.ocre, 0.6);
    kit.relief(polygon(ring(0.55, 8, 4.45)), 0.1, PAPER.ivoire).relief(polygon(ring(0.36, 8, 4.45)), 0.05, PAPER.paille, { p: [0, 0, 0.12] });
    for (let k = 0; k < 4; k++) kit.mark(0.06, 1 + k * 0.1, ink(PAPER.beige, 0.25), { p: [-3.6 + k * 0.28, 0.5, 0.04] });
  });
  kit.at({ p: [0, 0, -d / 2], r: [0, Math.PI, 0] }, () => {
    kit.window(-1.7, 1.5, { w: 1.2, h: 1.3 }).window(1.7, 1.5, { w: 1.2, h: 1.3, lit: true });
  });
}

/** Trois silos cerclés de kraft, reliés par une passerelle : le repère d'août. */
export function silos(kit: Kit): void {
  const towers = [
    { x: -4.3, r: 1.95, h: 8.6, color: PAPER.creme },
    { x: 0, r: 2.1, h: 9.8, color: PAPER.ivoire },
    { x: 4.2, r: 1.85, h: 7.6, color: PAPER.beige },
  ];
  for (const { x, r, h, color } of towers) {
    kit.at({ p: [x, 0, 0] }, () => {
      kit.roll(r + 0.35, r + 0.4, 0.9, PAPER.roche, { p: [0, -0.5, 0], sides: 10 });
      kit.gores([[r, 0.3], [r, h]], 10, (g) => (g % 2 ? color : mix(color, PAPER.kraft, 0.28)));
      for (const k of [0.14, 0.4, 0.66, 0.92]) kit.roll(r + 0.09, r + 0.09, 0.2, PAPER.kraft, { p: [0, h * k, 0], sides: 10 });
      kit.gores([[r + 0.4, h - 0.05], [r * 0.45, h + 1.45], [0, h + 1.9]], 10, (g) => (g % 2 ? PAPER.ocre : mix(PAPER.ocre, PAPER.encre, 0.1)));
      // Échelle dessinée et trappe.
      kit.at({ p: [0, 0, r * 0.955] }, () => {
        kit.panel(0.9, 1.3, 0.1, PAPER.carton, { p: [0, 0.4, 0] });
        for (let y = 2; y < h - 0.6; y += 0.55) kit.mark(0.5, 0.07, PAPER.cartonFonce, { p: [0, y, 0.12] });
        for (const s of [-0.28, 0.28]) kit.mark(0.06, h - 2.4, PAPER.cartonFonce, { p: [s, 1.9, 0.16] });
      });
    });
  }
  kit.box(5.2, 0.16, 0.9, PAPER.kraft, { p: [-2.1, 8.7, -0.4] });
  kit.stick([2, 9.3, 0], [4.2, 8.6, 0], 0.4, PAPER.carton);
  // Cabane de pesée au pied des silos.
  kit.at({ p: [-1.9, 0, 3.6], r: [0, 0.12, 0] }, () => {
    kit.shell([[-1.3, 2.3], [0, 3.1], [1.3, 2.3]], 2.2, PAPER.beige, PAPER.carton, { over: 0.25, seed: 14, tiles: false });
    kit.at({ p: [0, 0, 1.1] }, () => kit.window(0, 0.9, { w: 1, h: 0.9, lit: true }));
  });
  kit.tile(disc(1.2, 9), 0.12, PAPER.paille, { p: [2.4, 0, 3] });
  kit.gores([[1.1, 0], [0.7, 0.55], [0, 0.95]], 9, (g) => (g % 2 ? PAPER.paille : mix(PAPER.paille, PAPER.ocre, 0.3)), { p: [2.4, 0.1, 3] });
}
