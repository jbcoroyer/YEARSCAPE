import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { PerspectiveCamera } from 'three';
import { PaperBuilder } from '../../lib/paperBuilder';
import { paper } from '../../lib/paperMaterial';
import { runtime } from '../../lib/runtime';
import { addFields } from './fields';
import { Foliage, type Stand } from './foliage';
import { addGreatTree, addStrataRock } from './landmarks';
import { VEGETATION } from './placement';
import { joinFoliage } from './shapes';
import { TREE_MODELS, type TreeKind } from './trees';
import { bushGeometry, flowerGeometry, grassGeometry, reedGeometry, rockGeometry } from './undergrowth';

const createStands = (): Stand[] => [
  ...(Object.keys(TREE_MODELS) as TreeKind[]).map((kind) => ({
    name: `arbres-${kind}`,
    plants: VEGETATION.trees.filter((tree) => tree.kind === kind),
    far: TREE_MODELS[kind].far(),
    near: TREE_MODELS[kind].near(),
    material: kind === 'bare' ? paper.props : paper.foliage,
    castShadow: true,
  })),
  { name: 'buissons', plants: VEGETATION.bushes, far: bushGeometry(false), near: bushGeometry(true), material: paper.props, castShadow: true },
  { name: 'rochers', plants: VEGETATION.rocks, far: rockGeometry(false), near: rockGeometry(true), material: paper.solid, castShadow: true },
  { name: 'roseaux', plants: VEGETATION.reeds, far: reedGeometry(), material: paper.props, reach: 50 },
  { name: 'herbes', plants: VEGETATION.grass, far: grassGeometry(), material: paper.solid, reach: 32 },
  { name: 'fleurs', plants: VEGETATION.flowers, far: flowerGeometry(), material: paper.props, reach: 26 },
];

/** Fin du brouillard, d'après la formule commune de `FrameLoop`. */
const fogEnd = (): number => Math.max(40, runtime.viewDistance * 0.95) + 160 + runtime.viewDistance * 0.75;

/** Forêts, sous-bois, rochers, champs et repères naturels. */
export function Nature() {
  const foliage = useMemo(() => new Foliage(createStands()), []);
  const cultivated = useMemo(() => {
    const builder = new PaperBuilder();
    addFields(builder);
    const leaves = new PaperBuilder();
    addGreatTree(builder, leaves);
    addStrataRock(builder);
    return joinFoliage(builder, leaves);
  }, []);

  useEffect(
    () => () => {
      foliage.dispose();
      cultivated.dispose();
    },
    [foliage, cultivated],
  );

  useFrame(({ camera, gl }) => {
    if (gl.shadowMap.needsUpdate) foliage.showAll();
    else foliage.update(camera as PerspectiveCamera, fogEnd());
  });

  return (
    <group name="nature">
      <primitive object={foliage.group} />
      <mesh name="champs-et-reperes" geometry={cultivated} material={paper.foliage} castShadow receiveShadow />
    </group>
  );
}
