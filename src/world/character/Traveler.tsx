import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Mesh } from 'three';
import { PAPER } from '../../lib/palette';
import { disc, PaperBuilder, polygon } from '../../lib/paperBuilder';
import { paper } from '../../lib/paperMaterial';
import { runtime } from '../../lib/runtime';

/** PROVISOIRE : silhouette fixe, placée d'après `runtime.player`. */
export function Traveler() {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(
    () =>
      new PaperBuilder()
        .sheet(polygon([[-0.35, 0], [0.35, 0], [0.22, 1.25], [-0.22, 1.25]]), 0.12, PAPER.eau)
        .sheet(disc(0.22, 12), 0.12, PAPER.beige, { p: [0, 1.48, 0] })
        .box(0.36, 0.45, 0.16, PAPER.brique, { p: [0, 0.7, -0.14] })
        .build(),
    [],
  );
  useFrame(() => {
    const { x, y, z, heading } = runtime.player;
    mesh.current?.position.set(x, y, z);
    if (mesh.current) mesh.current.rotation.y = heading;
  });
  return <mesh ref={mesh} name="visiteur" geometry={geometry} material={paper.moving} />;
}
