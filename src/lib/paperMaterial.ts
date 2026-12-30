import {
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  FrontSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RedFormat,
  RepeatWrapping,
  RGFormat,
  UnsignedByteType,
  Vector3,
  Vector4,
  type Texture,
} from 'three';
import { clamp, createRandom, noise2 } from './math';
import { PAPER } from './palette';

/** Grain de papier raccordable : fibres et granulation (R), moutonnement large (G). */
function createGrainTexture(): DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 2);
  const fibres = new Float32Array(size * size);
  const random = createRandom(2026);

  for (let i = 0; i < 1500; i++) {
    let x = random() * size;
    let y = random() * size;
    let angle = random() * Math.PI * 2;
    const strength = (random() - 0.45) * 0.42;
    const length = 6 + random() * 22;
    for (let s = 0; s < length; s++) {
      const index = (Math.floor(y + size) % size) * size + (Math.floor(x + size) % size);
      fibres[index] = fibres[index]! + strength;
      angle += (random() - 0.5) * 0.35;
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const fine = noise2(x / 2, y / 2, size / 2) * 0.3 + noise2(x / 8, y / 8, size / 8) * 0.22;
      const cloud = noise2(x / 32, y / 32, size / 32) * 0.6 + noise2(x / 16 + 40, y / 16, size / 16) * 0.4;
      data[i * 2] = clamp(0.5 + (fine + fibres[i]! + (random() - 0.5) * 0.25) * 0.5, 0, 1) * 255;
      data[i * 2 + 1] = clamp(0.5 + cloud * 0.5, 0, 1) * 255;
    }
  }

  const texture = new DataTexture(data, size, size, RGFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const emptyField = new DataTexture(new Uint8Array([0]), 1, 1, RedFormat);
emptyField.needsUpdate = true;

/** Uniformes communs à tous les papiers : une seule écriture par image suffit pour tout le monde. */
export const paperUniforms = {
  uGrain: { value: createGrainTexture() as Texture },
  /** Champ des hauteurs floutées (R serré, G large) et saisons (B chaud, A neige). */
  uField: { value: emptyField as Texture },
  /** minX, minZ, 1/largeur, 1/profondeur */
  uFieldRect: { value: new Vector4(0, 0, 1, 1) },
  /** 0 : tout est replié, 1 : tout est déployé (livre en relief). */
  uUnfold: { value: 1 },
  uUnfoldOrigin: { value: new Vector3(-145, 0, 78) },
  uWarm: { value: new Color(PAPER.paille) },
  uSnow: { value: new Color(PAPER.ivoire) },
  /** Centre de la découpe du feuillage, en coordonnées du monde : le buste du visiteur. */
  uCutCenter: { value: new Vector3() },
  /** Ouverture de la découpe : 0 la supprime, 1 dégage le visiteur entier. Écrite par la navigation. */
  uCutSize: { value: 0 },
  uCutEdge: { value: new Color(PAPER.tranche) },
};

interface PaperOptions {
  /** Sol : reçoit l'ombre de contact précalculée et la teinte des saisons. */
  ground?: boolean;
  /** Se déploie à l'ouverture, comme un livre en relief. */
  unfold?: boolean;
  /** Grain attaché à l'objet plutôt qu'au monde, pour les objets mobiles. */
  localGrain?: boolean;
  doubleSide?: boolean;
  /**
   * Découpe ce qui cache le visiteur en promenade, là où l'attribut de sommet `foliage` (float) vaut 1.
   * Le reste de la géométrie, à 0 ou sans cet attribut, demeure entier.
   */
  cutout?: boolean;
  map?: Texture;
  vertexColors?: boolean;
  color?: string;
}

const CUTOUT_PARS = `
        varying float vFoliage;
        uniform vec3 uCutCenter;
        uniform float uCutSize;
        uniform vec3 uCutEdge;

        // Octogone irrégulier, d'environ 2 u sur 2,8 u : 1 sur son contour, moins à l'intérieur.
        float cutOutline(vec2 p) {
          vec4 a = p.x * vec4(0.947, 0.487, -0.047, -0.563) + p.y * vec4(0.1, 0.58, 0.665, 0.525);
          vec4 b = p.x * vec4(-1.019, -0.551, 0.027, 0.619) + p.y * vec4(-0.053, -0.571, -0.781, -0.558);
          vec4 m = max(a, b);
          return max(max(m.x, m.y), max(m.z, m.w));
        }`;

const CUTOUT = `
        if (uCutSize > 0.0 && vFoliage > 0.5) {
          // Tracé dans le plan du visiteur, face à la caméra : le contour le suit et ne scintille pas.
          // La marge dégage aussi les branches où il se tient ; le feuillage derrière lui reste entier.
          vec3 center = (viewMatrix * vec4(uCutCenter, 1.0)).xyz;
          if (vViewPosition.z < 0.6 - center.z) {
            float outline = cutOutline(vViewPosition.xy * (center.z / vViewPosition.z) - center.xy);
            if (outline < uCutSize) discard;
            if (outline < uCutSize * 1.05) diffuseColor.rgb = uCutEdge;
          }
        }`;

export function createPaperMaterial(options: PaperOptions = {}): MeshLambertMaterial {
  const { ground, unfold, localGrain, doubleSide, map, vertexColors = true, color } = options;
  const material = new MeshLambertMaterial({
    vertexColors,
    side: doubleSide ? DoubleSide : FrontSide,
    ...(map ? { map } : {}),
    ...(color ? { color } : {}),
  });

  const defines = [
    ground && '#define PAPER_GROUND',
    unfold && '#define PAPER_UNFOLD',
    localGrain && '#define PAPER_LOCAL',
    options.cutout && '#define PAPER_CUTOUT',
  ]
    .filter(Boolean)
    .join('\n');

  material.customProgramCacheKey = () => `paper|${defines}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paperUniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${defines}
        varying vec3 vPaperPosition;
        varying vec3 vPaperNormal;
        uniform float uUnfold;
        uniform vec3 uUnfoldOrigin;`,
      )
      .replace(
        '#include <project_vertex>',
        `mat4 paperMatrix = modelMatrix;
        #ifdef USE_INSTANCING
          paperMatrix = modelMatrix * instanceMatrix;
        #endif
        #ifdef PAPER_UNFOLD
          if (uUnfold < 1.0) {
            float far = distance(paperMatrix[3].xz, uUnfoldOrigin.xz) / 340.0;
            float k = clamp((uUnfold * 1.35 - far) / 0.35, 0.0, 1.0);
            float inv = k - 1.0;
            float pop = 1.0 + 2.2 * inv * inv * inv + 1.2 * inv * inv;
            transformed.y *= max(pop, 0.001);
          }
        #endif
        #include <project_vertex>
        #ifdef PAPER_LOCAL
          vPaperPosition = position;
          vPaperNormal = objectNormal;
        #else
          vPaperPosition = (paperMatrix * vec4(transformed, 1.0)).xyz;
          vPaperNormal = mat3(paperMatrix) * objectNormal;
        #endif`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${defines}
        varying vec3 vPaperPosition;
        varying vec3 vPaperNormal;
        uniform sampler2D uGrain;
        uniform sampler2D uField;
        uniform vec4 uFieldRect;
        uniform vec3 uWarm;
        uniform vec3 uSnow;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 pn = abs(normalize(vPaperNormal));
          vec2 grainUv = pn.y > 0.6 ? vPaperPosition.xz : (pn.x > pn.z ? vPaperPosition.zy : vPaperPosition.xy);
          // Un motif tous les 6 u au sol, tous les 2 u sur les objets.
          #ifdef PAPER_GROUND
            vec2 fineUv = grainUv / 6.0;
          #else
            vec2 fineUv = grainUv / 2.0;
          #endif
          vec2 fine = texture2D(uGrain, fineUv).rg;
          float lit = texture2D(uGrain, fineUv + 0.006).r;
          float cloud = texture2D(uGrain, grainUv * 0.013).g;

          #ifdef PAPER_GROUND
            vec4 field = texture2D(uField, (vPaperPosition.xz - uFieldRect.xy) * uFieldRect.zw);
            float flatness = smoothstep(0.5, 0.9, pn.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, uWarm, field.b * 0.62 * mix(0.45, 1.0, flatness));
            diffuseColor.rgb = mix(diffuseColor.rgb, uSnow, field.a * mix(0.3, 0.9, flatness));
            float contact = clamp((field.r - vPaperPosition.y) * 0.75, 0.0, 1.0);
            float ambient = clamp((field.g - vPaperPosition.y) * 0.2, 0.0, 1.0);
            float shade = 1.0 - (1.0 - contact * 0.42) * (1.0 - ambient * 0.42);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.40, 0.34), shade);
          #endif

          diffuseColor.rgb *= 0.97 + (fine.r - 0.5) * 0.08 + (fine.r - lit) * 0.2 + (cloud - 0.5) * 0.06;
        }`,
      );

    if (options.cutout) {
      const add = (source: string, anchor: string, code: string) => source.replace(anchor, `${anchor}\n${code}`);
      shader.vertexShader = add(shader.vertexShader, 'uniform float uUnfold;', 'attribute float foliage;\nvarying float vFoliage;');
      shader.vertexShader = add(shader.vertexShader, '#include <project_vertex>', 'vFoliage = foliage;');
      shader.fragmentShader = add(shader.fragmentShader, 'uniform sampler2D uField;', CUTOUT_PARS);
      shader.fragmentShader = add(shader.fragmentShader, '#include <color_fragment>', CUTOUT);
    }
  };
  return material;
}

/** Matériaux partagés. Ne pas en créer d'autres sans raison : chaque variante coûte un programme GPU. */
export const paper = {
  ground: createPaperMaterial({ ground: true }),
  props: createPaperMaterial({ unfold: true, doubleSide: true }),
  solid: createPaperMaterial({ unfold: true }),
  /** Arbres et buissons : comme `props`, mais leur feuillage s'ouvre devant le visiteur. */
  foliage: createPaperMaterial({ unfold: true, doubleSide: true, cutout: true }),
  moving: createPaperMaterial({ localGrain: true, doubleSide: true }),
  /** Papier éclairé de l'intérieur : fenêtres et lanternes en `paille`. */
  lit: new MeshBasicMaterial({ vertexColors: true }),
};

export function createLabelTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = 'srgb';
  texture.anisotropy = 8;
  return texture;
}
