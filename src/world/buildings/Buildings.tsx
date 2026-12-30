import { useMemo } from 'react';
import { SITES } from '../../data/landscape';
import { terrainHeight } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import { PaperBuilder } from '../../lib/paperBuilder';
import { paper } from '../../lib/paperMaterial';

/** PROVISOIRE : une boîte pliée par site. Les repères `greatTree` et `strataRock` reviennent à la nature. */
export function Buildings() {
  const geometry = useMemo(() => {
    const builder = new PaperBuilder();
    for (const site of SITES) {
      if (site.grounded === false || site.kind === 'viewpoint') continue;
      const size = site.radius * 0.5;
      builder.at({ p: [site.x, terrainHeight(site.x, site.z), site.z] }, () => {
        builder.box(size, 3, size, PAPER.creme).roll(0, size * 0.85, 2, PAPER.ocre, { p: [0, 3, 0], r: [0, Math.PI / 4, 0], sides: 4 });
      });
    }
    return builder.build();
  }, []);
  return <mesh geometry={geometry} material={paper.solid} castShadow receiveShadow />;
}
