import { useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, type InstancedMesh } from 'three';
import { PAPER } from '../../lib/palette';
import { PaperBuilder } from '../../lib/paperBuilder';
import { paper } from '../../lib/paperMaterial';
import { TREES } from './placement';

/** PROVISOIRE : un seul modèle d'arbre. */
export function Nature() {
  const mesh = useRef<InstancedMesh>(null);
  const geometry = useMemo(
    () =>
      new PaperBuilder()
        .roll(0.2, 0.28, 1.6, PAPER.carton, { sides: 6 })
        .roll(0, 2, 3, PAPER.foret, { p: [0, 1.2, 0], sides: 14, pleats: 0.14 })
        .roll(0, 1.4, 2.8, PAPER.foret, { p: [0, 3.2, 0], sides: 14, pleats: 0.14 })
        .build(),
    [],
  );
  useLayoutEffect(() => {
    const dummy = new Object3D();
    TREES.forEach((tree, i) => {
      dummy.position.set(tree.x, tree.y, tree.z);
      dummy.rotation.y = tree.rotation;
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      mesh.current?.setMatrixAt(i, dummy.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current?.computeBoundingSphere();
  }, []);
  return <instancedMesh ref={mesh} args={[geometry, paper.props, TREES.length]} castShadow receiveShadow />;
}
