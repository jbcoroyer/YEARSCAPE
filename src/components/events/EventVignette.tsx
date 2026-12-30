import type { ReactNode } from 'react';
import { PAPER, type PaperColor } from '../../lib/palette';
import type { EventVisualType, YearEvent } from '../../types';

/** Feuille découpée : la face, et sa tranche de carton qui dépasse. */
function Cut({ d, color, edge = 1.6 }: { d: string; color: PaperColor; edge?: number }) {
  return (
    <>
      <path d={d} fill={PAPER.tranche} transform={`translate(${edge} ${edge * 0.7})`} />
      <path d={d} fill={PAPER[color]} />
    </>
  );
}

const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const person = (x: number, y: number) => `M${x - 4} ${y}l1.6-14h4.8l1.6 14zM${x - 2.6} ${y - 18}l2.6-2.4 2.6 2.4-.6 3.2h-4z`;

/** Silhouettes posées sur un sol en y = 64, dans une boîte de 90 de large. Un seul élément brique par lieu. */
const SHAPES: Record<EventVisualType, ReactNode> = {
  stand: (
    <>
      <Cut d={box(18, 30, 54, 34)} color="ivoire" />
      <Cut d={box(24, 48, 42, 16)} color="beige" />
      <Cut d="M12 32 20 14h50l8 18-6 5-7-5-7 5-6-5-7 5-7-5-7 5-6-5-7 5z" color="ocre" />
      <path d="M33 14h9l-3 21-7-4zM52 14h9l7 18-6 4z" fill={PAPER.ivoire} />
      <path d="M44.4 14V-2h1.4v16" fill={PAPER.cartonFonce} />
      <Cut d="M46-2 60 2.600 46 7z" color="brique" edge={1} />
    </>
  ),
  building: (
    <>
      <Cut d={box(16, 12, 36, 52)} color="creme" />
      <Cut d={box(52, 28, 26, 36)} color="beige" />
      <Cut d="M12 13 18 5h32l6 8z" color="carton" />
      <path d="M22 20h7v8h-7zM38 20h7v8h-7zM22 34h7v8h-7zM38 34h7v8h-7zM58 35h6v8h-6zM68 35h6v8h-6z" fill={PAPER.paille} />
      <Cut d={box(29, 49, 10, 15)} color="brique" edge={0.8} />
    </>
  ),
  factory: (
    <>
      <Cut d="M8 64V32l16-11v11l16-11v11l16-11v43z" color="beige" />
      <path d="M13 40h9v7h-9zM29 40h9v7h-9z" fill={PAPER.paille} />
      <path d="M70 64V4h3v60zM58 5h28v2.600H58zM82 7h1v14h-1z" fill={PAPER.kraft} />
      <Cut d={box(78, 21, 9, 7)} color="carton" edge={0.8} />
      <Cut d={box(43, 46, 9, 18)} color="brique" edge={0.8} />
    </>
  ),
  group: (
    <>
      <Cut d="M8 64 14 58h62l6 6z" color="beige" />
      <Cut d={person(18, 60)} color="foret" />
      <Cut d={person(33, 56)} color="ocre" />
      <Cut d={person(58, 56)} color="eau" />
      <Cut d={person(73, 60)} color="olive" />
      <Cut d="M28 47h34l3 4H25zM43 51h4v11h-4z" color="kraft" />
      <Cut d="M38 47l2-7h10l2 7z" color="brique" edge={0.8} />
    </>
  ),
  plaza: (
    <>
      <Cut d="M4 64 10 57h70l6 7z" color="beige" />
      <Cut d="M26 57V26q19-22 38 0v31H54V34q-9-11-18 0v23z" color="ivoire" />
      <path d="M6 57V24h1.600v33zM82 57V24h1.600v33z" fill={PAPER.cartonFonce} />
      <path d="M7 25q10 10 20 4M63 29q10 6 20-4" fill="none" stroke={PAPER.carton} />
      <path d="M44.300 12V-4h1.400v16" fill={PAPER.cartonFonce} />
      <Cut d="M45.600-4 60 .600 45.600 5z" color="brique" edge={1} />
    </>
  ),
  symbol: (
    <>
      <Cut d="M41 64l2-34h5l2 34z" color="carton" />
      <Cut d="M45-6 62 2l8 15-4 16-14 9-18-2-12-12 2-17L32-2z" color="prairie" />
      <Cut d="M45 2 58 9l3 13-10 10-14-2-7-10 5-12z" color="prairieClaire" edge={1} />
      <Cut d="M43 14h5l7 20-6-2-3 6-3-12-5 9-1-6-5 1z" color="brique" edge={0.8} />
    </>
  ),
  farm: (
    <>
      <Cut d="M12 64V34l22-16 22 16v30z" color="kraft" />
      <Cut d="M8 36 34 15l26 21-3 4-23-18-23 18z" color="carton" />
      <Cut d="M64 64V22q8-9 16 0v42z" color="ivoire" />
      <path d="M64 34h16v1.600H64zM64 48h16v1.600H64z" fill={PAPER.kraft} />
      <Cut d={box(26, 44, 16, 20)} color="brique" edge={0.8} />
      <path d="M26 44l16 20M42 44 26 64" stroke={PAPER.ivoire} strokeWidth="1.200" />
    </>
  ),
  stage: (
    <>
      <Cut d={box(14, 14, 62, 42)} color="creme" />
      <Cut d="M8 64v-9h74v9z" color="kraft" />
      <path d="M14 14q31 18 62 0" fill="none" stroke={PAPER.carton} />
      <path d="M22 18l7 2-5 6zM58 21l7-2-2 7z" fill={PAPER.ocre} />
      <path d="M33 21l7 1-4 6zM47 22l7-1-3 7z" fill={PAPER.sauge} />
      <Cut d="M40 55V39h11v16z" color="brique" edge={0.8} />
    </>
  ),
  balloon: (
    <>
      <path d="M34 26l8 22M56 26l-8 22" stroke={PAPER.cartonFonce} />
      <Cut d="M45-14 60-9l8 13-3 14-12 12H37L25 18 22 4l8-13z" color="ivoire" />
      <path d="M45-14 51-9l3 13-2 14-3 12h-8l-3-12-2-14 3-13z" fill={PAPER.brique} />
      <Cut d="M40 47h10l-1.400 9h-7.200z" color="kraft" />
    </>
  ),
  workshop: (
    <>
      <Cut d="M10 64V32h50v32z" color="creme" />
      <Cut d="M5 34 14 20h43l8 14z" color="ocre" />
      <path d="M16 40h24v15H16z" fill={PAPER.paille} />
      <path d="M27.400 40h1.200v15h-1.200zM16 47h24v1.200H16z" fill={PAPER.cartonFonce} />
      <Cut d={box(46, 42, 10, 22)} color="brique" edge={0.8} />
      <Cut d="M68 64V12l5-9 5 9v52z" color="paille" />
      <path d="M71.200 6.200 73 3l1.800 3.200z" fill={PAPER.encre} />
      <path d="M68 58h10v6H68z" fill={PAPER.petale} />
    </>
  ),
};

type Season = readonly [PaperColor, PaperColor, PaperColor];
const WINTER: Season = ['roche', 'ivoire', 'sauge'];
const SPRING: Season = ['sauge', 'prairieClaire', 'prairie'];
const SUMMER: Season = ['sauge', 'paille', 'prairie'];
const AUTUMN: Season = ['roche', 'ocre', 'olive'];
const seasonOf = (month: number): Season => [WINTER, SPRING, SUMMER, AUTUMN][Math.floor((month % 12) / 3)] ?? SPRING;

/** Paysage découpé pour les fiches sans photo : le lieu, tel qu'on le trouve sur la route. */
export function EventVignette({ event }: { event: YearEvent }) {
  const [far, middle, near] = seasonOf(event.month);
  return (
    <svg className="vignette" viewBox="0 0 344 138" aria-hidden="true" focusable="false">
      <Cut d="M0 138V74l34-22 30 14 42-34 38 28 30-16 44 26 40-22 46 28 40-14v76z" color={far} edge={-2.6} />
      <Cut d="M0 138v-34l48-12 60-4 66 6 74-4 60 4 36-6v50z" color={middle} edge={-2.6} />
      <g transform="translate(196 32)">{SHAPES[event.visualType]}</g>
      <Cut d="M60 104V84h3v20zM61 64l11 9 3 12-8 9H54l-7-9 3-12z" color="foret" />
      <Cut d="M88 106V92h2.600v14zM89 76l8 7 2 9-6 6H84l-5-6 2-9z" color="olive" />
      <Cut d="M0 138v-26l52-6 70 8 84-14 74 8 64-6v36z" color={near} edge={-2.6} />
      <path d="M150 138q30-14 58-15t44-20h9q-6 18-40 23t-34 12z" fill={PAPER.route} />
    </svg>
  );
}
