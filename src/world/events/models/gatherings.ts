import { createRandom, TAU } from '../../../lib/math';
import { PAPER } from '../../../lib/palette';
import { disc, polygon, rect } from '../../../lib/paperBuilder';
import { ink, mix, ring, type Profile, type Vec3 } from '../../buildings/kit';
import { bench, planter } from '../../props/furniture';
import { around, flag, paving, TOP, type EventModel } from './shared';

const COATS = [PAPER.foret, PAPER.eau, PAPER.ocre, PAPER.olive, PAPER.carton, PAPER.sauge];
const SCARVES = [PAPER.paille, PAPER.ivoire, PAPER.petale];

/** Salon professionnel : pavillon à auvent rayé, comptoir garni, deux fanions brique. */
export const stand: EventModel = {
  height: 6.4,
  draw(kit, { seed, pick }) {
    const random = createRandom(seed);
    const stripe = [PAPER.paille, PAPER.sauge, PAPER.ocre][pick % 3]!;
    const w = 6.2;
    const back = -1.9;
    const front = 1.5;
    kit.box(w + 0.5, 0.12, 4.2, PAPER.kraft, { p: [0, TOP, -0.2] });
    kit.at({ p: [0, TOP + 0.1, 0] }, () => {
      kit.box(w, 3.5, 0.22, PAPER.creme, { p: [0, 0, back] });
      for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) {
        kit.box(0.2, 3.1, 0.2, PAPER.ivoire, { p: [x, 0, front] });
        kit.panel(1.5, 2.4, 0.12, PAPER.beige, { p: [x, 0, -1.1], r: [0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0] });
      }
      // Auvent : bandes pliées en deux pans, lambrequin en festons.
      const strips = 9;
      const sw = (w + 0.9) / strips;
      for (let i = 0; i < strips; i++) {
        const x = (i - (strips - 1) / 2) * sw;
        const color = i % 2 ? stripe : PAPER.ivoire;
        kit.at({ p: [x, 4.35, -0.9], r: [0.36, 0, 0] }, () => kit.slab(rect(sw, 3.1, 0, -3.1), 0.1, color));
        kit.at({ p: [x, 4.35, -0.9], r: [-0.62, 0, 0] }, () => kit.slab(rect(sw, 1.5), 0.1, mix(color, PAPER.encre, 0.05)));
        kit.sheet(polygon([[-sw / 2, 0], [sw / 2, 0], [sw / 2, -0.32], [sw * 0.22, -0.55], [-sw * 0.22, -0.55], [-sw / 2, -0.32]]), 0.07, color, { p: [x, 3.3, 2.02] });
      }
      // Comptoir et présentoirs. Aucun nom, aucun logo : des formes de papier.
      kit.box(3.9, 1.05, 0.8, PAPER.beige, { p: [-0.7, 0, 1.2] }).box(4.2, 0.12, 1.05, PAPER.carton, { p: [-0.7, 1.05, 1.2] });
      for (let i = 0; i < 4; i++) kit.panel(0.78, 0.7, 0.05, i % 2 ? PAPER.creme : stripe, { p: [-2.05 + i * 0.9, 0.16, 1.6] });
      for (let i = 0; i < 4; i++) {
        const x = -2.2 + i * 0.95;
        if (random() < 0.5) kit.box(0.42, 0.32 + random() * 0.3, 0.36, [PAPER.ivoire, PAPER.sauge, PAPER.kraft][i % 3]!, { p: [x, 1.17, 1.15], r: [0, random(), 0] });
        else kit.gores([[0.24, 0], [0.2, 0.3], [0, 0.62]], 6, (g) => (g % 2 ? PAPER.ocre : PAPER.paille), { p: [x, 1.17, 1.15] });
      }
      for (const [x, color] of [[-1.9, PAPER.sauge], [0, PAPER.ivoire], [1.9, PAPER.eauClaire]] as const) {
        kit.panel(1.4, 1.5, 0.08, color, { p: [x, 1.25, back + 0.1] });
        kit.mark(0.9, 0.09, ink(color), { p: [x, 1.6, back + 0.23] }).mark(0.6, 0.09, ink(color), { p: [x - 0.15, 1.85, back + 0.23] });
        kit.relief(polygon(ring(0.26, 6, 2.3, x)), 0.05, stripe, { p: [0, 0, back + 0.18] });
      }
      // Chevalet d'accueil à droite du comptoir.
      kit.at({ p: [2.35, 0, 1.75], r: [-0.16, -0.25, 0] }, () => {
        kit.sheet(rect(0.95, 1.45), 0.1, PAPER.ivoire);
        for (let i = 0; i < 3; i++) kit.mark(0.6 - i * 0.12, 0.07, ink(PAPER.ivoire, 0.5), { p: [0, 1.05 - i * 0.24, 0.1] });
      });
    });
    kit.at({ p: [0, 0, back + 0.4] }, () => {
      kit.box(w, 3, 0.1, mix(PAPER.creme, PAPER.kraft, 0.3), { p: [0, TOP, -0.55] });
    });
    // Dos du stand, vu depuis la route : porte, affiches de formes simples et lambrequin rayé.
    kit.at({ p: [0, TOP, back - 0.2], r: [0, Math.PI, 0] }, () => {
      kit.door(0, PAPER.foret, { w: 1.1, h: 2.2, y: 0.1 });
      [-1.95, 1.95].forEach((x, i) => {
        const paperColor = i ? PAPER.eauClaire : PAPER.ivoire;
        kit.panel(1.6, 2, 0.08, paperColor, { p: [x, 0.75, 0] });
        kit.relief(polygon(ring(0.42, 9, 2, x)), 0.05, stripe, { p: [0, 0, 0.12] });
        kit.mark(1.05, 0.1, ink(paperColor), { p: [x, 1.25, 0.12] }).mark(0.7, 0.1, ink(paperColor), { p: [x - 0.17, 1.02, 0.12] });
      });
      for (let i = 0; i < 9; i++) {
        const sw = (w + 0.4) / 9;
        kit.relief(polygon([[-sw / 2, 0], [-sw / 2, -0.32], [-sw * 0.22, -0.55], [sw * 0.22, -0.55], [sw / 2, -0.32], [sw / 2, 0]]), 0.07, i % 2 ? stripe : PAPER.ivoire, { p: [(i - 4) * sw, 3.35, 0.05] });
      }
    });
    flag(kit, -w / 2 - 0.1, -1.7, TOP, 6.5, PAPER.brique, 1.7, 0.2);
    flag(kit, w / 2 + 0.1, -1.7, TOP, 6.1, PAPER.brique, 1.5, 0.2);
  },
};

/** Rencontre : silhouettes en cercle autour d'une table nappée de brique, sous des guirlandes. */
export const group: EventModel = {
  height: 5.6,
  draw(kit, { seed, pick }) {
    const random = createRandom(seed);
    const people = 5 + (pick % 2);
    const mastAt: Vec3 = [0, TOP, 0];
    kit.tile(polygon(ring(3.9, 14)), 0.06, PAPER.sauge, { p: [0, TOP, 0] });
    // Table ronde : nappe à plis, plateau, quelques papiers.
    kit.gores([[1.36, 0.1], [1.14, 1.12]], 14, (g) => (g % 2 ? PAPER.brique : mix(PAPER.brique, PAPER.encre, 0.14)), { p: mastAt });
    kit.tile(polygon(ring(1.24, 14)), 0.12, PAPER.brique, { p: [0, TOP + 1.08, 0] });
    for (let i = 0; i < 5; i++) {
      const [x, , z] = around(0.72, i * 1.3 + random());
      kit.at({ p: [x, TOP + 1.2, z], r: [0, random() * 3, 0] }, () => kit.box(0.44, 0.06, 0.32, i % 2 ? PAPER.ivoire : PAPER.paille));
    }
    for (let i = 0; i < people; i++) {
      const a = (i / people) * TAU + 0.5;
      const [x, , z] = around(2.35 + random() * 0.15, a);
      kit.person({ p: [x, TOP + 0.06, z], r: [0, a + Math.PI + (random() - 0.5) * 0.5, 0], s: 1.42 + random() * 0.2 }, COATS[(i + pick) % COATS.length]!, SCARVES[i % 3]!);
    }
    // Mât central et trois poteaux : la guirlande dessine un toit ouvert.
    kit.stick([0, TOP + 1.1, 0], [0, 5.9, 0], 0.16, PAPER.cartonFonce);
    kit.sheet(polygon(ring(0.36, 6)), 0.18, PAPER.paille, { p: [0, 5.95, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.18;
      const [x, , z] = around(3.95, a);
      kit.stick([x, TOP - 0.1, z], [x, 3.7, z], 0.14, PAPER.kraft);
      kit.garland([0, 5.7, 0], [x, 3.65, z], 7, 0.35, [PAPER.ivoire, PAPER.paille, PAPER.sauge], 0.52);
    }
  },
};

/** Événement d'entreprise : place ronde pavée, mât enrubanné, guirlandes et bancs. */
export const plaza: EventModel = {
  height: 7.4,
  draw(kit, { seed, pick }) {
    const random = createRandom(seed);
    paving(kit, 4.25, pick % 2 ? [PAPER.creme, PAPER.kraft] : [PAPER.ivoire, PAPER.beige]);
    // Fontaine de papier au pied du mât.
    kit.roll(1.25, 1.35, 0.55, PAPER.beige, { p: [0, TOP, 0], sides: 10 });
    kit.tile(polygon(ring(1.05, 10)), 0.04, PAPER.eau, { p: [0, TOP + 0.55, 0] });
    kit.roll(0.5, 0.65, 0.5, PAPER.ivoire, { p: [0, TOP + 0.5, 0], sides: 8 });
    kit.stick([0, TOP + 0.9, 0], [0, 7.3, 0], 0.2, PAPER.kraft);
    // Couronne de fête, seule tache brique : un disque plié et ses longs rubans.
    kit.gores([[1.05, 0], [0.7, 0.34], [0, 0.5]], 10, (g) => (g % 2 ? PAPER.brique : mix(PAPER.brique, PAPER.encre, 0.12)), { p: [0, 6.3, 0] });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const drop = 1.1 + random() * 0.7;
      kit.at({ p: [Math.sin(a) * 0.98, 6.32, Math.cos(a) * 0.98], r: [0, a, 0] }, () => kit.twoSided(polygon([[-0.13, 0], [0.13, 0], [0.2, -drop], [0.02, -drop + 0.2], [-0.16, -drop]]), PAPER.brique));
    }
    const posts = 6;
    for (let i = 0; i < posts; i++) {
      const a = ((i + 0.5) / posts) * TAU;
      const [x, , z] = around(4, a);
      kit.box(0.4, 0.3, 0.4, PAPER.beige, { p: [x, TOP, z] });
      kit.stick([x, TOP, z], [x, 3.5, z], 0.16, PAPER.cartonFonce);
      kit.gores([[0.12, 0], [0.26, 0.16], [0.2, 0.5], [0, 0.62]], 6, (g) => (g % 2 ? PAPER.paille : PAPER.ivoire), { p: [x, 3.45, z] });
      kit.garland([0, 6.2, 0], [x, 3.55, z], 7, 0.6, [PAPER.ivoire, PAPER.paille, PAPER.eauClaire, PAPER.sauge], 0.46);
    }
    for (const i of [1, 3, 5]) {
      const a = (i / posts) * TAU;
      const [x, y, z] = around(3.05, a, TOP + 0.08);
      kit.at({ p: [x, y, z], r: [0, a + Math.PI, 0] }, () => (i === 3 ? planter(kit, seed) : bench(kit)));
    }
    kit.person({ p: [1.7, TOP + 0.08, 1.9], r: [0, -2.4, 0], s: 1.25 }, COATS[pick % 6]!, PAPER.paille);
    kit.person({ p: [2.35, TOP + 0.08, 1.3], r: [0, -1.3, 0], s: 1.2 }, COATS[(pick + 2) % 6]!, PAPER.ivoire);
  },
};

const archShape = (outer: number, inner: number): Profile => {
  const steps = 10;
  const arc = (r: number, i: number): [number, number] => [Math.cos((i / steps) * Math.PI) * r, Math.sin((i / steps) * Math.PI) * r];
  return [...Array.from({ length: steps + 1 }, (_, i) => arc(outer, i)), ...Array.from({ length: steps + 1 }, (_, i) => arc(inner, steps - i))];
};

/** Prise de parole : conque d'arches emboîtées, estrade et tapis brique. */
export const stage: EventModel = {
  height: 6.2,
  draw(kit, { pick }) {
    const palette = pick % 2 ? [PAPER.sauge, PAPER.ivoire, PAPER.paille, PAPER.creme] : [PAPER.ocre, PAPER.ivoire, PAPER.eauClaire, PAPER.creme];
    kit.at({ p: [0, TOP, -0.7] }, () => {
      kit.slab(polygon([[-4, 2], [-2.6, 2.75], [2.6, 2.75], [4, 2], [4, -0.6], [3.2, -1.5], [-3.2, -1.5], [-4, -0.6]]), 0.7, PAPER.kraft);
      for (let i = 0; i < 5; i++) kit.mark(0.05, 3.6, ink(PAPER.kraft, 0.22), { p: [-2.6 + i * 1.3, 0.74, 1.35], r: [-Math.PI / 2, 0, 0] });
      // Quatre arches décroissantes : la profondeur vient de l'emboîtement, sans rideau ni théâtre.
      [3.9, 3.3, 2.7].forEach((outer, i) => {
        kit.sheet(polygon(archShape(outer, outer - 0.85)), 0.34, palette[i]!, { p: [0, 0.68, -0.1 - i * 0.6], s: [1, 1.12, 1] });
      });
      kit.sheet(polygon(archShape(2.2, 0.02)), 0.16, palette[3]!, { p: [0, 0.68, -1.75], s: [1, 1.12, 1] });
      for (let i = 1; i < 6; i++) kit.at({ p: [0, 0.75, -1.64], r: [0, 0, (i / 6) * Math.PI - Math.PI / 2] }, () => kit.mark(0.09, 1.7, ink(PAPER.creme, 0.24), { p: [0, 0.35, 0] }));
      // Pupitre et deux lanternes.
      kit.at({ p: [-0.95, 0.7, 0.75], r: [0, 0.2, 0] }, () => {
        kit.sheet(polygon([[-0.28, 0], [0.28, 0], [0.42, 1.15], [-0.42, 1.15]]), 0.3, PAPER.carton);
        kit.at({ p: [0, 1.15, 0], r: [0.35, 0, 0] }, () => kit.slab(rect(1, 0.6, 0, -0.3), 0.08, PAPER.ivoire));
      });
      for (const x of [-3.45, 3.45]) {
        kit.stick([x, 0.6, 1.3], [x, 3, 1.3], 0.12, PAPER.cartonFonce);
        kit.gores([[0.14, 0], [0.34, 0.25], [0.3, 0.7], [0, 0.95]], 6, (g) => (g % 2 ? PAPER.paille : PAPER.ivoire), { p: [x, 2.9, 1.3] });
      }
    });
    // Tapis : de la scène jusqu'au bord du socle.
    kit.box(1.5, 0.08, 2.1, PAPER.brique, { p: [0.35, TOP + 0.7, 0.55] });
    kit.box(1.5, 0.36, 0.5, PAPER.brique, { p: [0.35, TOP, 2.25] });
    kit.box(1.5, 0.07, 1.7, PAPER.brique, { p: [0.35, TOP, 3.2] });
    // Côté coulisses : le même tapis mène à une porte éclairée, pour qui arrive par la route.
    kit.at({ p: [0, TOP + 0.7, -2.54], r: [0, Math.PI, 0] }, () => {
      kit.panel(1.5, 1.95, 0.08, PAPER.kraft).panel(1.2, 1.75, 0.06, PAPER.paille, { p: [0, 0, 0.09] }).mark(0.07, 1.75, PAPER.kraft, { p: [0, 0, 0.18] });
      kit.box(1.5, 0.08, 0.95, PAPER.brique, { p: [0, 0, 0.5] });
    });
    kit.box(1.5, 0.36, 0.5, PAPER.brique, { p: [0, TOP, -3.7] });
    kit.sheet(polygon([[-0.5, 0], [0.5, 0], [0.3, 0.42], [0.62, 0.9], [0, 0.68], [-0.62, 0.9], [-0.3, 0.42]]), 0.22, PAPER.paille, { p: [0, 5.35, -0.8] });
    // Bancs du public, de part et d'autre du tapis.
    for (const [x, z] of [[-1.7, 3], [2.5, 2.9]] as const) kit.at({ p: [x, TOP, z], r: [0, Math.PI + (x < 0 ? 0.12 : -0.12), 0] }, () => bench(kit));
    kit.person({ p: [-1.05, TOP + 0.7, -0.55], r: [0, 0.15, 0], s: 1.3 }, PAPER.foret, PAPER.paille);
  },
};

/** Lancement : une boîte de papier s'ouvre, un ballon plié s'en élève. */
export const balloon: EventModel = {
  height: 9.4,
  draw(kit) {
    const s = 2.7;
    const h = 1.55;
    kit.at({ p: [0, TOP, 0], r: [0, 0.35, 0] }, () => {
      for (let i = 0; i < 4; i++) {
        kit.at({ r: [0, (i * Math.PI) / 2, 0] }, () => {
          kit.sheet(rect(s, h), 0.16, i % 2 ? PAPER.kraft : mix(PAPER.kraft, PAPER.ivoire, 0.22), { p: [0, 0, s / 2 - 0.08] });
          kit.mark(s * 0.5, 0.08, ink(PAPER.kraft), { p: [0, h * 0.3, s / 2 + 0.04] });
          // Rabat ouvert vers l'extérieur.
          kit.at({ p: [0, h, s / 2 - 0.04], r: [1.02 + i * 0.09, 0, 0] }, () => kit.sheet(polygon([[-s / 2, 0], [s / 2, 0], [s / 2 - 0.3, 1.25], [-s / 2 + 0.3, 1.25]]), 0.12, i % 2 ? PAPER.beige : PAPER.ivoire));
        });
      }
      kit.tile(rect(s - 0.3, s - 0.3, 0, -(s - 0.3) / 2), 0.05, PAPER.carton, { p: [0, 0.1, 0] });
      // Copeaux et étoiles de papier qui débordent de la boîte.
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        kit.sheet(polygon(ring(0.3, 5)), 0.08, [PAPER.paille, PAPER.sauge, PAPER.ivoire, PAPER.eauClaire][i % 4]!, { p: [Math.sin(a) * 0.8, 1.25 + (i % 3) * 0.18, Math.cos(a) * 0.8], r: [i, i * 1.7, 0] });
      }
    });
    kit.stick([0, TOP + 0.4, 0], [0, 3.35, 0], 0.07, PAPER.cartonFonce);
  },
  float(kit, { pick }) {
    const second = [PAPER.paille, PAPER.sauge, PAPER.eauClaire][pick % 3]!;
    kit.box(0.95, 0.72, 0.95, PAPER.kraft, { p: [0, 3.3, 0] }).box(1.1, 0.13, 1.1, PAPER.carton, { p: [0, 3.96, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      kit.stick(around(0.62, a, 4), around(0.95, a, 5.05), 0.06, PAPER.cartonFonce);
    }
    const profile: Profile = [[0.85, 4.95], [1.5, 5.75], [2.1, 6.75], [2.22, 7.25], [2.1, 7.95], [1.45, 8.85], [0.5, 9.3], [0, 9.36]];
    kit.gores(profile, 12, (g, row) => {
      if (row === 2 || row === 3) return g % 2 ? PAPER.brique : mix(PAPER.brique, PAPER.encre, 0.12);
      return g % 2 ? PAPER.ivoire : second;
    });
    kit.sheet(disc(0.3, 6), 0.3, PAPER.kraft, { p: [0, 9.4, 0] });
  },
};
