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
};

interface PaperOptions {
  /** Sol : reçoit l'ombre de contact précalculée et la teinte des saisons. */
  ground?: boolean;
  /** Se déploie à l'ouverture, comme un livre en relief. */
  unfold?: boolean;
  /** Grain attaché à l'objet plutôt qu'au monde, pour les objets mobiles. */
  localGrain?: boolean;
  doubleSide?: boolean;
  map?: Texture;
  vertexColors?: boolean;
  color?: string;
}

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
  };
  return material;
}

/** Matériaux partagés. Ne pas en créer d'autres sans raison : chaque variante coûte un programme GPU. */
export const paper = {
  ground: createPaperMaterial({ ground: true }),
  props: createPaperMaterial({ unfold: true, doubleSide: true }),
  solid: createPaperMaterial({ unfold: true }),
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
