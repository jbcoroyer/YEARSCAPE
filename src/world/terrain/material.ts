import { Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat, Vector4, type MeshLambertMaterial } from 'three';
import { COLUMNS, GRID, ROWS, smoothHeight } from '../../lib/geography';
import { createGrid } from '../../lib/geography/grid';
import { PAPER } from '../../lib/palette';
import { createPaperMaterial } from '../../lib/paperMaterial';

/** Insère du code après un repère, et échoue bruyamment si le papier commun a changé. */
function insertAfter(source: string, anchor: string, code: string): string {
  if (!source.includes(anchor)) throw new Error(`Matériau du terrain : repère introuvable, « ${anchor} »`);
  return source.replace(anchor, `${anchor}\n${code}`);
}

/** Pente du relief continu en x et z : dit au matériau où les plaques se serrent. */
function createSlopeTexture(): DataTexture {
  const data = new Uint16Array(COLUMNS * ROWS * 2);
  createGrid((x, z, i) => {
    data[i * 2] = DataUtils.toHalfFloat((smoothHeight(x + 1, z) - smoothHeight(x - 1, z)) / 2);
    data[i * 2 + 1] = DataUtils.toHalfFloat((smoothHeight(x, z + 1) - smoothHeight(x, z - 1)) / 2);
    return 0;
  });
  const texture = new DataTexture(data, COLUMNS, ROWS, RGFormat, HalfFloatType);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Marches trop serrées pour l'écran : leur période en pixels se déduit de la
 * pente et de l'épaisseur des plaques. Sous quelques pixels, tranche et dessus
 * prennent leur moyenne, pondérée par ce que chacun occupe à l'image.
 */
const BLEND_STEPS = `
  vec2 stepSlope = texture2D(uSlope, (vPaperPosition.xz - uSlopeRect.xy) * uSlopeRect.zw).rg;
  float steepness = max(length(stepSlope), 0.001);
  float sheet = vPaperPosition.y > 24.05 ? 3.0 : (vPaperPosition.y > 6.05 ? 1.5 : 0.5);
  float pixelSize = vViewPosition.z * abs(dFdy(vViewPosition.y / vViewPosition.z));
  float period = sheet * (0.6 / steepness + 0.8) / pixelSize;
  float blend = (1.0 - smoothstep(2.5, 5.5, period)) * smoothstep(0.35, 0.75, steepness) * step(vBare, 0.01);
  float riser = steepness * 0.8 / (steepness * 0.8 + 0.6);
  bool onTop = abs(vPaperNormal.y) > 0.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, onTop ? mix(diffuseColor.rgb, vOther, riser) : mix(vOther, diffuseColor.rgb, riser), blend);`;

/** Somme non normalisée : l'éclairage étant linéaire, elle donne la lumière moyenne des deux faces. */
const BLEND_NORMAL = `
  vec3 stepNormal = vec3(-stepSlope.x / steepness * riser, 1.0 - riser, -stepSlope.y / steepness * riser);
  normal = mix(normal, (viewMatrix * vec4(stepNormal, 0.0)).xyz, blend);`;

/**
 * Remplace `paper.ground` sur le terrain : même papier, mêmes ombres de contact,
 * mêmes saisons. S'y ajoutent trois lignes de carton contrecollé sur les tranches
 * de 1,5 u et plus, dessinées ici pour ne pas multiplier par sept les triangles
 * des parois. Elles s'effacent dès qu'elles approchent la taille d'un pixel.
 * L'attribut `bare` protège l'eau et les voies de la neige et des moissons.
 */
function createGroundMaterial(): MeshLambertMaterial {
  const material = createPaperMaterial({ ground: true });
  const paperCompile = material.onBeforeCompile;
  const paperKey = material.customProgramCacheKey();
  const uniforms = {
    uPlyColor: { value: new Color(PAPER.carton) },
    uSlope: { value: createSlopeTexture() },
    uSlopeRect: { value: new Vector4(GRID.minX - GRID.step / 2, GRID.minZ - GRID.step / 2, 1 / (COLUMNS * GRID.step), 1 / (ROWS * GRID.step)) },
  };
  material.customProgramCacheKey = () => `${paperKey}|terrain`;
  material.onBeforeCompile = (shader, renderer) => {
    paperCompile.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = insertAfter(shader.vertexShader, 'uniform float uUnfold;', 'attribute float bare;\nattribute vec3 other;\nvarying float vBare;\nvarying vec3 vOther;');
    shader.vertexShader = insertAfter(shader.vertexShader, '#include <project_vertex>', 'vBare = bare;\nvOther = other;');
    let fragment = insertAfter(shader.fragmentShader, 'uniform sampler2D uField;', 'uniform vec3 uPlyColor;\nuniform sampler2D uSlope;\nuniform vec4 uSlopeRect;\nvarying float vBare;\nvarying vec3 vOther;');
    fragment = insertAfter(fragment, '#include <color_fragment>', BLEND_STEPS);
    fragment = insertAfter(fragment, 'float flatness = smoothstep(0.5, 0.9, pn.y);', 'flatness = mix(flatness, 1.0 - riser, blend);\nfield.ba *= 1.0 - vBare;');
    fragment = insertAfter(fragment, '#include <normal_fragment_maps>', BLEND_NORMAL);
    shader.fragmentShader = fragment.replace(
      '#include <normal_fragment_begin>',
      `if (vPaperPosition.y > 6.0 && vBare < 0.5 && abs(vPaperNormal.y) < 0.5) {
        // Plaques de 1,5 u jusqu'à 24, puis de 3 u : quatre plis par plaque.
        float ply = vPaperPosition.y / (vPaperPosition.y > 24.0 ? 0.75 : 0.375);
        float pixel = fwidth(ply);
        float offset = abs(fract(ply + 0.5) - 0.5);
        float inner = step(0.5, mod(floor(ply + 0.5), 4.0));
        float ink = 1.0 - smoothstep(0.07, 0.07 + max(pixel, 0.02), offset);
        diffuseColor.rgb = mix(diffuseColor.rgb, uPlyColor * diffuseColor.rgb * 1.6, ink * inner * 0.6 * (1.0 - blend) * (1.0 - smoothstep(0.1, 0.3, pixel)));
      }
      #include <normal_fragment_begin>`,
    );
  };
  return material;
}

export const groundMaterial = createGroundMaterial();
