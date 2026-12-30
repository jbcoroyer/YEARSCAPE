import { Color, type MeshLambertMaterial } from 'three';
import { PAPER } from '../../lib/palette';
import { createPaperMaterial } from '../../lib/paperMaterial';

/** Insère du code après un repère, et échoue bruyamment si le papier commun a changé. */
function insertAfter(source: string, anchor: string, code: string): string {
  if (!source.includes(anchor)) throw new Error(`Matériau du terrain : repère introuvable, « ${anchor} »`);
  return source.replace(anchor, `${anchor}\n${code}`);
}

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
  const line = { value: new Color(PAPER.carton) };
  material.customProgramCacheKey = () => `${paperKey}|terrain`;
  material.onBeforeCompile = (shader, renderer) => {
    paperCompile.call(material, shader, renderer);
    shader.uniforms.uPlyColor = line;
    shader.vertexShader = insertAfter(shader.vertexShader, 'uniform float uUnfold;', 'attribute float bare;\nvarying float vBare;');
    shader.vertexShader = insertAfter(shader.vertexShader, '#include <project_vertex>', 'vBare = bare;');
    let fragment = insertAfter(shader.fragmentShader, 'uniform sampler2D uField;', 'uniform vec3 uPlyColor;\nvarying float vBare;');
    fragment = insertAfter(fragment, 'float flatness = smoothstep(0.5, 0.9, pn.y);', 'field.ba *= 1.0 - vBare;');
    shader.fragmentShader = fragment.replace(
      '#include <normal_fragment_begin>',
      `if (vPaperPosition.y > 6.0 && vBare < 0.5 && abs(vPaperNormal.y) < 0.5) {
        // Plaques de 1,5 u jusqu'à 24, puis de 3 u : quatre plis par plaque.
        float ply = vPaperPosition.y / (vPaperPosition.y > 24.0 ? 0.75 : 0.375);
        float pixel = fwidth(ply);
        float offset = abs(fract(ply + 0.5) - 0.5);
        float inner = step(0.5, mod(floor(ply + 0.5), 4.0));
        float ink = 1.0 - smoothstep(0.07, 0.07 + max(pixel, 0.02), offset);
        diffuseColor.rgb = mix(diffuseColor.rgb, uPlyColor * diffuseColor.rgb * 1.6, ink * inner * 0.6 * (1.0 - smoothstep(0.1, 0.3, pixel)));
      }
      #include <normal_fragment_begin>`,
    );
  };
  return material;
}

export const groundMaterial = createGroundMaterial();
