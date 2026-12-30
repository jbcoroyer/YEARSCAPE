import { TAU } from '../../lib/math';
import { PAPER } from '../../lib/palette';
import { disc, polygon, rect } from '../../lib/paperBuilder';
import { ink, mix, ring, type Kit, type Profile, type Vec3 } from './kit';

const arch = (outer: number, inner: number, base: number, steps = 9): Profile => {
  const point = (radius: number, i: number): [number, number] => {
    const a = (i / steps) * Math.PI;
    return [Math.cos(a) * radius, base + Math.sin(a) * radius * 0.86];
  };
  return [
    [outer, 0],
    ...Array.from({ length: steps + 1 }, (_, i) => point(outer, i)),
    [-outer, 0],
    [-inner, 0],
    ...Array.from({ length: steps + 1 }, (_, i) => point(inner, steps - i)),
    [inner, 0],
  ];
};

/** Porte de l'année : trois arches décalées au-dessus de la route, chiffres sur le tympan. */
export const GATE = { halfSpan: 4.6, plate: { y: 7.1, z: 0.78, w: 5.2, h: 1.5 } };
export function gate(kit: Kit): void {
  const span = GATE.halfSpan;
  kit.sheet(polygon(arch(span + 0.75, span - 0.55, 3.6)), 0.4, PAPER.sauge, { p: [0, -0.3, 0] });
  for (const side of [-1, 1]) {
    kit.sheet(polygon(arch(span + 0.4, span - 0.4, 3.3)), 0.24, PAPER.ivoire, { p: [0, -0.3, side * 0.42] });
    for (const x of [-span, span]) {
      kit.box(1.7, 1.5, 1.7, PAPER.beige, { p: [x, -0.5, 0] });
      kit.box(1.4, 0.24, 1.4, PAPER.kraft, { p: [x, 1, 0] });
    }
  }
  const { y, w, h } = GATE.plate;
  kit.sheet(polygon([[-w / 2 - 0.35, y - 0.2], [w / 2 + 0.35, y - 0.2], [w / 2 + 0.15, y + h + 0.1], [0, y + h + 0.55], [-w / 2 - 0.15, y + h + 0.1]]), 1.3, PAPER.creme);
  // Soleil levant découpé derrière le fronton.
  kit.sheet(polygon(Array.from({ length: 23 }, (_, i): [number, number] => {
    const a = (i / 22) * Math.PI;
    const r = i % 2 === 0 ? 1.5 : 2.1;
    return [Math.cos(a) * r, y + h + Math.sin(a) * r * 0.9];
  })), 0.18, PAPER.paille);
}

const SAIL_HUB: Vec3 = [0, 9.6, 2.35];
export const WINDMILL = { hub: SAIL_HUB };

/** Moulin de 13 u, ailes à part car elles tournent. */
export function windmill(kit: Kit): void {
  kit.roll(3.2, 3.4, 0.9, PAPER.roche, { p: [0, -0.5, 0], sides: 8 });
  kit.gores([[2.75, 0.3], [2.3, 4.2], [1.75, 8.6]], 8, (g, row) => mix(PAPER.ivoire, row ? PAPER.creme : PAPER.beige, g % 2 ? 0.2 : 0.65), { r: [0, Math.PI / 8, 0] });
  for (const [y, r] of [[4.1, 3.1], [8.5, 2.05]] as const) kit.roll(r, r, 0.2, PAPER.kraft, { p: [0, y, 0], sides: 8, r: [0, Math.PI / 8, 0] });
  // Galerie : lisse et poteaux.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const b = ((i + 1) / 8) * TAU + Math.PI / 8;
    const at = (angle: number, y: number): Vec3 => [Math.sin(angle) * 2.95, y, Math.cos(angle) * 2.95];
    kit.stick(at(a, 4.2), at(a, 5.05), 0.1, PAPER.carton).stick(at(a, 5.05), at(b, 5.05), 0.1, PAPER.carton);
    kit.stick([Math.sin(a) * 2.45, 3.1, Math.cos(a) * 2.45], at(a, 4.1), 0.12, PAPER.cartonFonce);
  }
  // Calotte pliée, tournée vers +Z comme les ailes.
  kit.gores([[2.15, 8.7], [1.95, 9.6], [1.1, 11], [0, 11.6]], 8, (g) => (g % 2 ? PAPER.ocre : mix(PAPER.ocre, PAPER.encre, 0.1)), { r: [0, Math.PI / 8, 0] });
  kit.stick([0, 9.6, 1], SAIL_HUB, 0.36, PAPER.cartonFonce);
  kit.at({ p: [0, 0, 2.5], r: [-0.1, 0, 0] }, () => {
    kit.door(0, PAPER.foret, { y: 0.35, w: 1.1, h: 2.1 });
    kit.window(0, 5.1, { w: 0.7, h: 1, lit: true });
  });
  for (const side of [-1, 1]) {
    kit.at({ p: [side * 2.4, 2.2, 0], r: [0, (side * Math.PI) / 2, 0] }, () => kit.window(0, 0, { w: 0.7, h: 1, lit: side < 0 }));
  }
}

export function windmillSails(kit: Kit): void {
  for (let i = 0; i < 4; i++) {
    kit.at({ r: [0, 0, (i * Math.PI) / 2 + 0.35] }, () => {
      kit.box(0.2, 5.6, 0.16, PAPER.cartonFonce);
      kit.sheet(rect(1.25, 4.1, 0.55, 1.3), 0.08, PAPER.ivoire, { p: [0, 0, 0.06] });
      for (let k = 0; k < 5; k++) kit.mark(1.2, 0.07, PAPER.carton, { p: [0.55, 1.65 + k * 0.8, 0.14] });
      kit.mark(0.07, 4.1, PAPER.carton, { p: [0.62, 1.3, 0.14] });
    });
  }
  kit.sheet(disc(0.42, 8), 0.34, PAPER.ocre, { p: [0, 0, 0.06] });
}

/** Kiosque de fête, 7 u, huit pans et toit à deux plis. */
export function kiosk(kit: Kit): void {
  const turn = { r: [0, Math.PI / 8, 0] as Vec3 };
  kit.roll(4.3, 4.5, 0.7, PAPER.beige, { p: [0, -0.4, 0], sides: 8, ...turn });
  kit.roll(3.8, 3.9, 0.4, PAPER.creme, { p: [0, 0.3, 0], sides: 8, ...turn });
  const at = (i: number, r: number, y: number): Vec3 => {
    const a = (i / 8) * TAU + Math.PI / 8;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  for (let i = 0; i < 8; i++) {
    kit.stick(at(i, 3.4, 0.6), at(i, 3.4, 4.2), 0.22, PAPER.ivoire);
    kit.stick(at(i, 3.4, 4.05), at(i + 1, 3.4, 4.05), 0.26, PAPER.kraft);
    if (i !== 7) {
      kit.stick(at(i, 3.4, 1.55), at(i + 1, 3.4, 1.55), 0.13, PAPER.kraft);
      kit.stick(at(i, 3.4, 0.95), at(i + 1, 3.4, 0.95), 0.09, PAPER.kraft);
    }
    kit.garland(at(i, 3.65, 4), at(i + 1, 3.65, 4), 4, 0.3, [PAPER.paille, PAPER.ivoire, PAPER.sauge], 0.46);
  }
  kit.gores([[4.3, 4], [2.4, 5.5], [0.9, 5.9]], 8, (g) => (g % 2 ? PAPER.sauge : PAPER.ivoire), turn);
  kit.gores([[1.05, 5.7], [0.95, 6.3], [1.35, 6.25], [0, 7.4]], 8, (g, row) => (row === 0 ? PAPER.creme : g % 2 ? PAPER.sauge : PAPER.ivoire), turn);
  kit.stick([0, 7.3, 0], [0, 8.2, 0], 0.1, PAPER.cartonFonce);
  kit.twoSided(polygon([[0, 0], [0.95, 0.22], [0, 0.45]]), PAPER.paille, { p: [0.05, 7.7, 0] });
  kit.box(1.8, 0.35, 1, PAPER.beige, { p: [0, -0.1, 4.2], r: [0, 0, 0] });
}

/** Hauteur du platelage : une rampe quitte la berge puis file à plat au-dessus de l'eau. `z` local, négatif vers le lac. */
const deckY = (z: number, bank: number, water: number): number => {
  const t = Math.min(1, Math.max(0, (-z - 2.6) / 3.4));
  return bank + 0.14 + (water + 1.3 - bank - 0.14) * t;
};

/** Ponton de 11 u et cabane sur pilotis. `bank` et `water` sont relatifs à l'origine du site. */
export function pontoon(kit: Kit, bank: number, water: number): void {
  const half = 1.25;
  for (let i = 0; i < 17; i++) {
    const z = -2.2 - i * 0.6;
    const wobble = Math.sin(i * 2.7) * 0.1;
    const slope = Math.atan2(deckY(z - 0.3, bank, water) - deckY(z + 0.3, bank, water), 0.6);
    kit.box(half * 2 + 0.3, 0.12, 0.52, i % 3 === 1 ? PAPER.beige : PAPER.kraft, { p: [wobble, deckY(z, bank, water) - 0.12, z], r: [slope, 0, 0] });
  }
  for (const z of [-4.4, -7, -9.4, -11.6]) {
    for (const x of [-half, half]) kit.box(0.24, deckY(z, bank, water) - water + 2.1, 0.24, PAPER.carton, { p: [x * 1.05, water - 1.4, z] });
  }
  for (const x of [-half, half]) {
    if (x < 0) kit.stick([x * 1.05, deckY(-9.4, bank, water) + 0.6, -9.4], [x * 1.05, deckY(-11.6, bank, water) + 0.6, -11.6], 0.08, PAPER.carton);
    kit.stick([x, deckY(-2.4, bank, water) - 0.2, -2.4], [x, deckY(-6, bank, water) - 0.2, -6], 0.16, PAPER.cartonFonce);
    kit.stick([x, deckY(-6, bank, water) - 0.2, -6], [x, deckY(-12, bank, water) - 0.2, -12], 0.16, PAPER.cartonFonce);
  }
  // Cabane de pêche, porte ouverte vers la rive.
  kit.at({ p: [-3.4, bank, -0.2], r: [0, 0.16, 0] }, () => {
    kit.shell([[-1.6, 2.5], [0, 4], [1.6, 2.5]], 3.4, PAPER.sauge, PAPER.carton, { over: 0.4, seed: 23 });
    kit.at({ p: [0, 0, 1.7] }, () => {
      kit.door(-0.35, PAPER.eau, { y: 0.3, w: 0.95, h: 1.9 });
      kit.window(0.95, 1.2, { w: 0.6, h: 0.8, lit: true });
    });
    kit.at({ p: [1.6, 0, 0], r: [0, Math.PI / 2, 0] }, () => {
      kit.window(0.4, 1.1, { w: 0.9, h: 0.9, lit: true });
      // Rames posées contre le mur.
      for (const x of [-1, -0.7]) kit.at({ p: [x, 0, 0.18], r: [-0.06, 0, 0.05] }, () => kit.panel(0.09, 2.2, 0.06, PAPER.kraft).panel(0.26, 0.6, 0.06, PAPER.ivoire, { p: [0, 1.7, 0.02] }));
    });
    kit.at({ p: [0, 0, -1.7], r: [0, Math.PI, 0] }, () => kit.window(0, 1.2, { w: 1.1, h: 0.9 }));
  });
}

/** Barque pliée ; coque d'environ 3 u. */
export function boat(kit: Kit, color: string): void {
  const outline = (w: number, l: number): Profile => [[0, -l], [w, -l * 0.45], [w, l * 0.4], [w * 0.7, l], [-w * 0.7, l], [-w, l * 0.4], [-w, -l * 0.45]];
  const outer = outline(0.7, 1.6);
  const inner = outline(0.5, 1.3);
  outer.forEach((a, i) => {
    const b = outer[(i + 1) % outer.length]!;
    kit.stick([a[0], 0.38, a[1]], [b[0], 0.38, b[1]], 0.1, PAPER.tranche);
  });
  kit.gores([[0.55, 0], [0.98, 0.36]], 7, (g) => (g % 2 ? color : mix(color, PAPER.encre, 0.1)), { s: [0.8, 1, 1.6] });
  kit.tile(polygon(inner.map(([x, z]) => [x, -z])), 0.05, PAPER.beige, { p: [0, 0.12, 0] });
  for (const z of [-0.4, 0.6]) kit.box(1.15, 0.08, 0.28, PAPER.kraft, { p: [0, 0.3, z] });
}

/** Lanterne du belvédère, 12 u : dernier repère de l'année. */
export function lantern(kit: Kit): void {
  [[3.1, 0.8, PAPER.roche, -0.4], [2.5, 0.5, PAPER.beige, 0.4], [1.95, 0.4, PAPER.creme, 0.9]].forEach(([r, h, color, y]) => {
    kit.roll(r as number, (r as number) + 0.1, h as number, color as string, { p: [0, y as number, 0], sides: 6 });
  });
  kit.gores([[1.5, 1.3], [1.05, 5.6]], 6, (g) => (g % 2 ? PAPER.ivoire : PAPER.creme));
  for (const y of [2.6, 4.2]) kit.roll(1.42 - (y - 2.6) * 0.1, 1.46 - (y - 2.6) * 0.1, 0.18, PAPER.kraft, { p: [0, y, 0], sides: 6 });
  kit.roll(1.95, 1.5, 0.35, PAPER.kraft, { p: [0, 5.6, 0], sides: 6 });
  // Chambre lumineuse : papier paille tendu sur six montants.
  kit.gores([[1.35, 5.95], [1.6, 7.3], [1.35, 8.8]], 6, (g, row) => mix(PAPER.paille, PAPER.ivoire, (g + row) % 2 ? 0.45 : 0.1));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const at = (r: number, y: number): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    kit.stick(at(1.42, 5.9), at(1.68, 7.3), 0.16, PAPER.cartonFonce).stick(at(1.68, 7.3), at(1.42, 8.85), 0.16, PAPER.cartonFonce);
  }
  kit.gores([[2.2, 8.7], [1.3, 9.7], [0.45, 10.6], [0, 10.7]], 6, (g) => (g % 2 ? PAPER.foret : mix(PAPER.foret, PAPER.encre, 0.18)));
  kit.stick([0, 10.6, 0], [0, 12, 0], 0.12, PAPER.cartonFonce);
  kit.sheet(polygon([[0, -0.5], [0.4, 0], [0, 0.5], [-0.4, 0]]), 0.1, PAPER.paille, { p: [0, 11.9, 0] });
  kit.at({ p: [0, 0, 1.28] , r: [-0.1, 0, 0] }, () => kit.door(0, PAPER.cartonFonce, { y: 1.35, w: 0.85, h: 1.7 }));
  for (const x of [-0.45, 0.45]) kit.mark(0.5, 0.06, ink(PAPER.ivoire), { p: [x, 4.9, 1.2] });
}

/** Belvédère : garde-corps en arc face à la vue, table d'orientation. `radius` : profondeur de la terrasse. */
export function viewpointTerrace(kit: Kit, radius: number): void {
  kit.tile(polygon(ring(radius, 12).map(([x, y]) => [x, y])), 0.16, PAPER.beige, { p: [0, 0, 0] });
  const posts = 7;
  const at = (i: number, y: number): Vec3 => {
    const a = ((i / (posts - 1)) - 0.5) * 2.3;
    return [Math.sin(a) * (radius - 0.25), y, Math.cos(a) * (radius - 0.25)];
  };
  for (let i = 0; i < posts; i++) {
    kit.stick(at(i, -0.3), at(i, 1.1), 0.16, PAPER.carton);
    if (i < posts - 1) kit.stick(at(i, 1.05), at(i + 1, 1.05), 0.13, PAPER.kraft).stick(at(i, 0.6), at(i + 1, 0.6), 0.08, PAPER.kraft);
  }
  kit.at({ p: [radius * 0.45, 0, radius * 0.45] }, () => {
    kit.roll(0.16, 0.26, 0.95, PAPER.carton, { sides: 6 });
    kit.at({ p: [0, 0.95, 0], r: [0.3, 0, 0] }, () => {
      kit.slab(disc(0.55, 8), 0.1, PAPER.ivoire);
      for (let i = 0; i < 3; i++) kit.mark(0.04, 0.4, ink(PAPER.ivoire, 0.6), { p: [0, 0.14, 0.05], r: [-Math.PI / 2, 0, i * 0.9 - 0.9] });
    });
  });
}
