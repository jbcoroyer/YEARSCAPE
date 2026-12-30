import { createRandom, TAU } from '../../../lib/math';
import { PAPER } from '../../../lib/palette';
import { polygon, rect } from '../../../lib/paperBuilder';
import { sawtooth, slidingDoor } from '../../buildings/industry';
import { ink, mix, ring, type Kit, type Profile } from '../../buildings/kit';
import { crates, planter } from '../../props/furniture';
import { around, TOP, type EventModel } from './shared';

/** Inauguration : bâtiment à fronton découpé, noué d'un ruban brique comme un cadeau. */
export const building: EventModel = {
  height: 7.6,
  draw(kit, { pick }) {
    const w = 5.4;
    const d = 4.2;
    const h = 5.7;
    const wall = [PAPER.ivoire, PAPER.creme, PAPER.beige][pick % 3]!;
    const steps: Profile = pick % 2
      ? [[-w / 2, 0], [w / 2, 0], [w / 2, h + 0.5], [w * 0.3, h + 0.5], [w * 0.3, h + 1.2], [-w * 0.3, h + 1.2], [-w * 0.3, h + 0.5], [-w / 2, h + 0.5]]
      : [[-w / 2, 0], [w / 2, 0], [w / 2, h + 0.4], [w * 0.22, h + 1.35], [-w * 0.22, h + 1.35], [-w / 2, h + 0.4]];
    kit.at({ p: [0, TOP, -0.5] }, () => {
      kit.box(w + 0.4, 0.3, d + 0.4, PAPER.roche);
      kit.box(w - 0.1, h, d - 0.3, mix(wall, PAPER.kraft, 0.25));
      kit.box(w + 0.2, 0.22, d + 0.1, PAPER.kraft, { p: [0, h, -0.05] });
      kit.sheet(polygon(steps), 0.26, wall, { p: [0, 0, d / 2] });
      kit.at({ p: [0, 0, d / 2 + 0.13] }, () => {
        kit.door(0, PAPER.foret, { w: 1.7, h: 2.2, double: true, y: 0.12 });
        for (const x of [-1.85, 1.85]) kit.window(x, 1, { w: 0.95, h: 1.35, lit: x > 0 });
        for (const x of [-1.85, 0, 1.85]) kit.window(x, 3.85, { w: x === 0 ? 1.1 : 0.95, h: 1.25, lit: x <= 0 });
        kit.relief(polygon(ring(0.38, 8, h + 0.55)), 0.1, PAPER.paille);
      });
      for (const side of [-1, 1]) {
        kit.at({ p: [side * (w / 2 - 0.05), 0, 0], r: [0, (side * Math.PI) / 2, 0] }, () => {
          for (const x of [-0.95, 0.85]) kit.window(x, 1.1, { w: 0.8, h: 1.2, lit: x * side > 0 }).window(x, 3.85, { w: 0.8, h: 1.2, lit: x * side < 0 });
        });
      }
      kit.at({ p: [0, 0, -(d - 0.3) / 2], r: [0, Math.PI, 0] }, () => {
        for (const x of [-1.6, 0, 1.6]) kit.window(x, 3.85, { w: 0.85, h: 1.2, lit: x === 0 }).window(x, 1.1, { w: 0.85, h: 1.2 });
      });
      // Le ruban ceinture la façade, passe sur le toit et se noue au-dessus de la porte.
      const band = 2.95;
      kit.box(w + 0.26, 0.42, d + 0.42, PAPER.brique, { p: [0, band, 0.02] });
      kit.box(0.5, 0.12, d, PAPER.brique, { p: [0, h + 0.2, -0.1] });
      kit.box(0.5, h, 0.1, PAPER.brique, { p: [0, 0.2, -d / 2 + 0.05] });
      kit.at({ p: [0, band + 0.22, d / 2 + 0.36] }, () => {
        const loop: Profile = [[0.1, 0], [0.7, 0.5], [1.45, 0.55], [1.5, -0.1], [0.75, -0.25]];
        kit.sheet(polygon(loop), 0.2, PAPER.brique, { r: [0, -0.25, 0], edge: mix(PAPER.brique, PAPER.encre, 0.2) });
        kit.sheet(polygon(loop.map(([x, y]): [number, number] => [-x, y]).reverse()), 0.2, PAPER.brique, { r: [0, 0.25, 0], edge: mix(PAPER.brique, PAPER.encre, 0.2) });
        for (const side of [-1, 1]) kit.sheet(polygon([[0, 0], [side * 0.36, 0.02], [side * 0.92, -0.95], [side * 0.62, -0.86], [side * 0.42, -1.1]]), 0.1, PAPER.brique);
        kit.sheet(polygon(ring(0.27, 6)), 0.34, mix(PAPER.brique, PAPER.encre, 0.14));
      });
    });
    for (const x of [-3.1, 3.1]) kit.at({ p: [x, TOP, 2.2], r: [0, x < 0 ? 0.5 : -0.5, 0] }, () => planter(kit, pick + 3 + x));
  },
};

/** Projet industriel : petit atelier en dents de scie et grue de carton levant une charge brique. */
export const factory: EventModel = {
  height: 8.2,
  draw(kit, { seed, pick }) {
    const wall = pick % 2 ? PAPER.creme : PAPER.beige;
    kit.at({ p: [-0.8, TOP, -0.9] }, () => {
      sawtooth(kit, { teeth: 3, bay: 1.95, h: 2.7, rise: 1.5, d: 3.9, wall, roof: PAPER.kraft, seed });
      kit.at({ p: [0, 0, 1.95] }, () => {
        slidingDoor(kit, -1.4, 1.5, 1.9, PAPER.foret, 0.5);
        kit.window(1.75, 0.95, { w: 1.2, h: 1.05, lit: true });
        kit.panel(5.8, 0.18, 0.1, PAPER.ocre, { p: [0, 2.42, 0] });
      });
      kit.at({ p: [0, 0, -1.95], r: [0, Math.PI, 0] }, () => {
        for (const x of [-1.8, 0, 1.8]) kit.window(x, 1, { w: 0.95, h: 1, lit: x === 0 });
      });
      kit.at({ p: [-2.93, 0, 0], r: [0, -Math.PI / 2, 0] }, () => kit.window(0, 1, { w: 1.3, h: 1, lit: true }));
    });
    // Grue : mât en treillis dessiné, flèche haubanée, contrepoids.
    kit.at({ p: [3.25, TOP, 0.6], r: [0, 0.5, 0] }, () => {
      kit.box(1.2, 0.35, 1.2, PAPER.carton);
      kit.box(0.5, 6.3, 0.5, PAPER.paille, { p: [0, 0.3, 0] });
      for (let i = 0; i < 6; i++) {
        for (let face = 0; face < 4; face++) {
          kit.at({ r: [0, (face * Math.PI) / 2, 0] }, () => kit.at({ p: [0, 0.75 + i, 0.29], r: [0, 0, i % 2 ? 0.75 : -0.75] }, () => kit.mark(0.07, 0.62, ink(PAPER.paille, 0.6), { p: [0, -0.3, 0] })));
        }
      }
      kit.box(5.4, 0.34, 0.36, PAPER.paille, { p: [-1.3, 6.5, 0] });
      kit.box(0.9, 0.75, 0.6, PAPER.carton, { p: [1.25, 6, 0] });
      kit.box(0.62, 0.9, 0.62, PAPER.ivoire, { p: [0, 6.5, 0] });
      kit.stick([0, 7.6, 0], [-3.6, 6.8, 0], 0.07, PAPER.cartonFonce).stick([0, 7.6, 0], [1.3, 6.8, 0], 0.07, PAPER.cartonFonce);
      kit.stick([-3.3, 6.5, 0], [-3.3, 5.3, 0], 0.07, PAPER.cartonFonce);
      kit.box(1.25, 0.95, 1.05, PAPER.brique, { p: [-3.3, 4.2, 0], r: [0, 0.4, 0] });
      kit.stick([-3.3, 5.35, 0], [-3.75, 5.1, 0.2], 0.05, PAPER.cartonFonce).stick([-3.3, 5.35, 0], [-2.85, 5.1, -0.2], 0.05, PAPER.cartonFonce);
    });
    kit.at({ p: [1.6, TOP, 2.9], r: [0, 0.4, 0], s: 0.8 }, () => crates(kit, seed));
  },
};

/** Visite de terrain : grange à toit brisé, grand vantail brique, silo et bottes. */
export const farm: EventModel = {
  height: 6.8,
  draw(kit, { seed, pick }) {
    const side = pick % 2 ? 1 : -1;
    const w = 4.7;
    const d = 4.4;
    kit.at({ p: [side * 0.75, TOP, -0.8] }, () => {
      kit.shell([[-w / 2, 2.6], [-w * 0.37, 4.3], [0, 5.3], [w * 0.37, 4.3], [w / 2, 2.6]], d, PAPER.creme, pick % 3 ? PAPER.kraft : PAPER.carton, { seed, over: 0.4 });
      // Le grand portail s'ouvre aux deux pignons : la ferme se reconnaît de la route comme de la vue d'ensemble.
      const length = Math.hypot(1, 2.3);
      for (const turn of [0, Math.PI]) {
        kit.at({ p: [0, 0, turn ? -d / 2 : d / 2], r: [0, turn, 0] }, () => {
          kit.panel(2.5, 2.7, 0.08, PAPER.ivoire, { p: [0, 0.25, 0] });
          kit.panel(2.2, 2.5, 0.08, PAPER.brique, { p: [0, 0.27, 0.1] });
          for (const x of [-0.55, 0.55]) {
            for (const way of [-1, 1]) kit.at({ p: [x, 1.52, 0.23 + way * 0.02], r: [0, 0, way * Math.atan2(1, 2.3)] }, () => kit.mark(0.11, length, PAPER.ivoire, { p: [0, -length / 2, 0] }));
          }
          kit.mark(0.12, 2.5, PAPER.ivoire, { p: [0, 0.27, 0.27] });
          kit.window(0, 3.55, { w: 0.85, h: 0.85, lit: turn === 0 });
          for (const x of [-1.75, 1.75]) kit.window(x, 1.2, { w: 0.55, h: 0.8 });
        });
      }
      for (const x of [-1, 1]) kit.at({ p: [(x * w) / 2, 0, 0], r: [0, (x * Math.PI) / 2, 0] }, () => kit.window(-1, 1.1, { w: 0.8, h: 0.9 }).window(0.9, 1.1, { w: 0.8, h: 0.9, lit: true }));
      kit.gores([[0.36, 0], [0.36, 0.55]], 4, () => PAPER.ivoire, { p: [0, 5.35, 0] }).gores([[0.55, 0], [0, 0.5]], 4, () => PAPER.ocre, { p: [0, 5.9, 0] });
    });
    kit.at({ p: [side * -3, TOP, -1] }, () => {
      kit.gores([[1.05, 0], [1.05, 4.6]], 9, (g) => (g % 2 ? PAPER.ivoire : mix(PAPER.ivoire, PAPER.kraft, 0.3)));
      for (const y of [0.9, 2.2, 3.5]) kit.roll(1.13, 1.13, 0.16, PAPER.kraft, { p: [0, y, 0], sides: 9 });
      kit.gores([[1.25, 4.55], [0.6, 5.35], [0, 5.65]], 9, (g) => (g % 2 ? PAPER.sauge : mix(PAPER.sauge, PAPER.encre, 0.12)));
    });
    // Bottes rondes : rouleaux de papier paille, spirale à l'encre.
    for (const [x, z, y, yaw] of [[-2.6, 2, 0, 0.5], [-1.5, 2.7, 0, 0.9], [-2.1, 2.25, 0.98, 0.7]] as const) {
      kit.at({ p: [x * -side, TOP + 0.55 + y, z], r: [0, yaw * side, 0] }, () => {
        kit.at({ p: [0, 0, -0.45], r: [Math.PI / 2, 0, 0] }, () => kit.roll(0.56, 0.56, 0.9, PAPER.paille, { sides: 9 }));
        kit.relief(polygon(ring(0.34, 7)), 0.03, mix(PAPER.paille, PAPER.ocre, 0.5), { p: [0, 0, 0.46] });
      });
    }
    kit.at({ p: [side * 3, TOP, 2.2], r: [0, -side * 0.6, 0] }, () => {
      for (const x of [-1.1, 0, 1.1]) kit.box(0.17, 1.15, 0.14, PAPER.carton, { p: [x, 0, 0] });
      for (const y of [0.4, 0.85]) kit.stick([-1.2, y, 0.1], [1.2, y + 0.04, 0.1], 0.13, PAPER.kraft);
    });
  },
};

/** Réussite collective : arbre de papier blanc noué de rubans, ou cerf-volant sur son mât. */
export const symbol: EventModel = {
  height: 7.8,
  draw(kit, { seed, pick }) {
    const random = createRandom(seed);
    kit.tile(polygon(ring(3.1, 11)), 0.22, PAPER.sauge, { p: [0, TOP, 0] });
    if (pick % 2) {
      kit.roll(0.9, 1.25, 0.7, PAPER.roche, { p: [0, TOP, 0], sides: 7 });
      kit.stick([0, TOP + 0.5, 0], [0.5, 6.2, 0], 0.2, PAPER.kraft);
      for (let i = 0; i < 3; i++) kit.stick(around(2.6, i * 2.1 + 0.4), [0.3, 4.1, 0], 0.05, PAPER.carton);
      return;
    }
    // Tronc à deux feuilles croisées, puis trois silhouettes en éventail.
    const trunk = polygon([[-0.75, 0], [-0.3, 0.7], [-0.26, 2.4], [-1.35, 3.7], [-1.1, 3.85], [0, 3], [1, 4], [1.25, 3.8], [0.27, 2.3], [0.3, 0.7], [0.75, 0]]);
    for (const turn of [0.2, 0.2 + Math.PI / 2]) kit.sheet(trunk, 0.26, PAPER.carton, { p: [0, TOP + 0.15, 0], r: [0, turn, 0] });
    const crown: Profile = [[-0.9, 2.5], [0.9, 2.4], [2.3, 3.1], [2.9, 4.5], [2.35, 5.9], [1, 6.8], [-0.7, 6.95], [-2.2, 6.1], [-2.85, 4.6], [-2.2, 3.1]];
    for (let i = 0; i < 4; i++) {
      kit.sheet(polygon(crown.map(([x, y]): [number, number] => [x * (0.94 + random() * 0.12), y + (random() - 0.5) * 0.25])), 0.2, i % 2 ? PAPER.creme : PAPER.ivoire, { p: [0, TOP + 0.2, 0], r: [0, (i / 4) * Math.PI + 0.2, 0] });
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.35;
      const y = 3.6 + (i % 3) * 0.95;
      const r = i % 3 === 2 ? 2.35 : 2.75;
      const drop = 1.3 + random() * 0.8;
      kit.at({ p: [Math.sin(a) * r, TOP + y, Math.cos(a) * r], r: [0, a, 0] }, () => {
        kit.twoSided(polygon([[-0.15, 0.1], [0.15, 0.1], [0.22, -drop * 0.6], [0.12, -drop], [0, -drop + 0.22], [-0.16, -drop], [-0.06, -drop * 0.5]]), PAPER.brique);
        kit.sheet(polygon([[-0.45, 0.28], [0, 0.06], [0.45, 0.28], [0.45, -0.12], [0, 0.04], [-0.45, -0.12]]), 0.12, PAPER.brique, { p: [0, 0.08, 0.05], edge: mix(PAPER.brique, PAPER.encre, 0.15) });
      });
    }
  },
  float(kit, { pick }) {
    if (pick % 2 === 0) return;
    kit.at({ p: [0.6, 6.4, 0.1], r: [-0.25, 0.25, -0.3] }, () => {
      const [w, up, down] = [1.7, 1.45, 2.3];
      kit.sheet(polygon([[0, up], [-w, 0], [0, -down]]), 0.1, PAPER.brique);
      kit.sheet(polygon([[0, up], [0, -down], [w, 0]]), 0.1, mix(PAPER.brique, PAPER.encre, 0.14));
      kit.stick([-w, 0, 0.1], [w, 0, 0.1], 0.09, PAPER.kraft).stick([0, up, 0.1], [0, -down, 0.1], 0.09, PAPER.kraft);
      for (let i = 0; i < 4; i++) {
        const x = Math.sin(i * 1.4) * 0.3;
        kit.stick([Math.sin((i - 1) * 1.4) * (i ? 0.3 : 0), -down - i * 0.55, 0], [x, -down - (i + 1) * 0.55, 0], 0.05, PAPER.carton);
        kit.sheet(polygon([[-0.4, 0.2], [0, 0.04], [0.4, 0.2], [0.4, -0.2], [0, -0.04], [-0.4, -0.2]]), 0.08, i % 2 ? PAPER.ivoire : PAPER.paille, { p: [x, -down - (i + 1) * 0.55, 0] });
      }
    });
  },
};

/** Établi : plateau, tiroirs et pieds de tréteau. */
function workbench(kit: Kit): void {
  kit.box(4, 0.2, 1.7, PAPER.kraft, { p: [0, 1.15, 0] });
  for (const x of [-1.6, 1.6]) {
    kit.sheet(polygon([[-0.7, 0], [-0.45, 0], [-0.12, 1.15], [0.12, 1.15], [0.45, 0], [0.7, 0], [0.3, 1.16], [-0.3, 1.16]]), 0.16, PAPER.carton, { p: [x, 0, 0], r: [0, Math.PI / 2, 0] });
  }
  kit.box(1.4, 0.36, 1.4, PAPER.beige, { p: [0.4, 0.8, 0] });
  kit.mark(0.3, 0.07, PAPER.cartonFonce, { p: [0.4, 0.94, 0.74] });
}

/**
 * Atelier de création : établi sous une feuille pliée qui s'ouvre comme un livre.
 * Deux variantes : la maquette d'un stand, ou un grand tableau de fiches.
 */
export const workshop: EventModel = {
  height: 6.6,
  draw(kit, { seed, pick }) {
    const random = createRandom(seed);
    const accent = [PAPER.eauClaire, PAPER.sauge, PAPER.paille][pick % 3]!;
    kit.box(6.6, 0.12, 5, PAPER.beige, { p: [0, TOP, -0.2] });
    kit.at({ p: [0, TOP + 0.1, -0.2] }, () => {
      // Toit : deux grandes pages, l'arrière plus haute, portées par des équerres.
      for (const x of [-3, 3]) {
        kit.stick([x, 0, -2], [x, 4.4, -2], 0.22, PAPER.cartonFonce).stick([x, 0, 1.9], [x, 3.5, 1.9], 0.2, PAPER.cartonFonce);
        kit.stick([x, 3.4, 1.9], [x, 4.95, -0.6], 0.16, PAPER.carton);
      }
      kit.at({ p: [0, 5.2, -0.6], r: [0.52, 0, 0] }, () => {
        kit.slab(rect(7, 3.2, 0, -3.2), 0.14, PAPER.ivoire);
        for (let i = 0; i < 6; i++) kit.mark(0.05, 2.9, mix(PAPER.ivoire, PAPER.eau, 0.5), { p: [-2.9 + i * 1.16, 0.18, 3.05], r: [-Math.PI / 2, 0, 0] });
        for (let i = 0; i < 3; i++) kit.mark(6.6, 0.05, mix(PAPER.ivoire, PAPER.eau, 0.5), { p: [0, 0.2, 0.7 + i * 0.95], r: [-Math.PI / 2, 0, 0] });
      });
      kit.at({ p: [0, 5.2, -0.6], r: [-0.75, 0, 0] }, () => kit.slab(rect(7, 2.1), 0.14, accent));
      // Mur du fond : plans épinglés.
      kit.box(6.2, 3.3, 0.18, PAPER.creme, { p: [0, 0, -2.05] });
      kit.at({ p: [0, 0, -2.14], r: [0, Math.PI, 0] }, () => {
        kit.panel(2.2, 1.5, 0.06, PAPER.eauClaire, { p: [-1.4, 1.1, 0] }).panel(1.4, 1.9, 0.06, PAPER.ivoire, { p: [1.3, 0.9, 0] });
        for (let i = 0; i < 3; i++) kit.mark(1.6 - i * 0.3, 0.06, PAPER.ivoire, { p: [-1.4, 1.45 + i * 0.35, 0.1] });
      });
      const plan = (x: number, y: number, w: number, h: number, color: string) => {
        kit.panel(w, h, 0.05, color, { p: [x, y, -1.95], r: [0, 0, (random() - 0.5) * 0.08] });
        const line = color === PAPER.eau ? PAPER.ivoire : ink(color, 0.45);
        kit.mark(w * 0.6, h * 0.45, line, { p: [x, y + h * 0.3, -1.86] }).mark(w * 0.52, h * 0.36, color, { p: [x, y + h * 0.345, -1.82] });
        kit.mark(w * 0.7, 0.05, line, { p: [x, y + h * 0.14, -1.86] });
      };
      if (pick % 2) {
        // Tableau de fiches en trois colonnes, sur pieds, devant l'établi.
        plan(-2.2, 1.35, 1.3, 1.2, PAPER.eau);
        kit.at({ p: [0.6, 0, -1.35] }, () => {
          for (const x of [-1.9, 1.9]) kit.stick([x, 0, 0], [x, 3.1, 0], 0.16, PAPER.cartonFonce);
          kit.box(4, 2.3, 0.16, PAPER.kraft, { p: [0, 0.75, 0] });
          for (let column = 0; column < 3; column++) {
            const x = -1.28 + column * 1.28;
            kit.panel(1.14, 2.08, 0.04, PAPER.ivoire, { p: [x, 0.86, 0.09] });
            for (let row = 0; row < 3 - (column === 2 ? 1 : 0); row++) {
              const color = [PAPER.paille, PAPER.sauge, PAPER.eauClaire, PAPER.petale][Math.floor(random() * 4)]!;
              kit.panel(0.86, 0.5, 0.06, color, { p: [x + (random() - 0.5) * 0.08, 2.32 - row * 0.64, 0.14], r: [0, 0, (random() - 0.5) * 0.12] });
              kit.mark(0.5, 0.06, ink(color, 0.5), { p: [x, 2.56 - row * 0.64, 0.24] });
            }
          }
        });
        kit.at({ p: [-0.5, 0, 1.15], s: 0.88 }, () => {
          workbench(kit);
          for (let i = 0; i < 3; i++) kit.box(0.62, 0.05, 0.86, i % 2 ? PAPER.ivoire : accent, { p: [-1.2 + i * 0.85, 1.35, 0.05], r: [0, (random() - 0.5) * 0.6, 0] });
          paperTools(kit, 1.45);
        });
      } else {
        plan(-1.95, 1.3, 1.7, 1.5, PAPER.eau);
        plan(0.05, 1.55, 1.3, 1.1, PAPER.ivoire);
        plan(1.95, 1.25, 1.5, 1.6, PAPER.paille);
        // Maquette de stand sur l'établi : le même pavillon, en réduction.
        kit.at({ p: [0, 0, 0.75] }, () => {
          workbench(kit);
          kit.at({ p: [-0.45, 1.35, 0], r: [0, 0.25, 0] }, () => {
            kit.box(2, 0.08, 1.3, PAPER.ivoire);
            kit.box(1.9, 0.95, 0.09, PAPER.creme, { p: [0, 0.08, -0.55] }).box(0.09, 0.95, 1.1, accent, { p: [-0.9, 0.08, 0] });
            kit.box(0.8, 0.36, 0.26, PAPER.beige, { p: [0.25, 0.08, 0.25] });
            for (const x of [-0.35, 0.4]) kit.panel(0.5, 0.45, 0.03, x < 0 ? PAPER.eau : PAPER.sauge, { p: [x, 0.38, -0.5] });
            for (let i = 0; i < 5; i++) kit.at({ p: [-0.76 + i * 0.4, 1.12, -0.6], r: [0.16, 0, 0] }, () => kit.slab(rect(0.4, 0.85, 0, -0.85), 0.05, i % 2 ? PAPER.ivoire : PAPER.paille));
            kit.person({ p: [0.7, 0.08, 0.42], r: [0, 0.4, 0], s: 0.34 }, PAPER.foret, PAPER.paille);
          });
          paperTools(kit, 1.5);
        });
      }
    });
    // Le seul élément brique : un crayon géant planté comme une enseigne.
    kit.at({ p: [3.55, TOP, 1.9], r: [0, 0.3, -0.12] }, () => {
      kit.box(0.7, 0.3, 0.7, PAPER.roche);
      kit.gores([[0.3, 1.2], [0.3, 5]], 6, (g) => (g % 2 ? PAPER.brique : mix(PAPER.brique, PAPER.encre, 0.15)));
      kit.gores([[0.02, 0.2], [0.13, 0.55], [0.3, 1.2]], 6, (_, row) => (row ? PAPER.beige : PAPER.encre));
      kit.gores([[0.32, 5], [0.32, 5.25], [0.27, 5.3], [0.27, 5.65], [0, 5.72]], 6, (_, row) => (row < 2 ? PAPER.paille : PAPER.petale));
    });
    kit.person({ p: [-2.35, TOP + 0.12, 2.35], r: [0, 2.6, 0], s: 1.3 }, PAPER.eau, PAPER.paille);
  },
};

/** Équerre, rouleaux de plans et pot à crayons, sur le bout droit de l'établi. */
function paperTools(kit: Kit, x: number): void {
  kit.tile(polygon([[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.4]]), 0.05, PAPER.ocre, { p: [x - 0.35, 1.35, 0.35] });
  kit.roll(0.17, 0.15, 0.36, PAPER.ivoire, { p: [x + 0.12, 1.35, -0.4], sides: 6 });
  for (const [dx, color] of [[-0.06, PAPER.foret], [0.06, PAPER.ocre]] as const) kit.stick([x + 0.12 + dx, 1.45, -0.4], [x + 0.12 + dx * 3, 2.05, -0.42], 0.07, color);
  for (const z of [-0.1, 0.12]) kit.at({ p: [x - 0.1, 1.47, z], r: [0, 0, Math.PI / 2] }, () => kit.roll(0.1, 0.1, 0.9, PAPER.ivoire, { sides: 6, p: [0, -0.45, 0] }));
}
