import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { Matrix4 } from 'three';
import { paper } from '../../lib/paperMaterial';
import { frameDelta, runtime } from '../../lib/runtime';
import { ROADSIDE_CLUSTERS } from '../props/placement';
import { clusterGeometry, createBatch, placeMatrix, type BatchPart } from './cluster';
import { Kit } from './kit';
import { WINDMILL, windmillSails } from './landmarks';
import { SITE_CLUSTERS } from './layout';

/** Tours par seconde des ailes : à peine perceptible, et seulement quand la scène est déjà éveillée. */
const SAIL_SPEED = 0.35;
const SAIL_RANGE = 260;

function createScenery() {
  const clusters = [...SITE_CLUSTERS, ...ROADSIDE_CLUSTERS];
  const parts = (detail: boolean): BatchPart[] =>
    clusters.flatMap((cluster) => {
      const geometry = clusterGeometry(cluster, detail);
      return geometry ? [{ geometry, matrix: placeMatrix([cluster.x, cluster.y, cluster.z], cluster.yaw) }] : [];
    });

  const large = createBatch(parts(false), paper.solid);
  large.castShadow = large.receiveShadow = true;

  // Les ailes tournent : elles vont avec les éléments sans ombre portée, l'ombre étant figée.
  const mill = SITE_CLUSTERS.find((cluster) => cluster.id === 'moulin');
  const kit = new Kit();
  windmillSails(kit);
  const [hx, hy, hz] = WINDMILL.hub;
  const hub = mill ? placeMatrix([mill.x, mill.y, mill.z], mill.yaw).multiply(new Matrix4().makeTranslation(hx, hy, hz - 1.2)) : new Matrix4();
  const details = parts(true);
  const small = createBatch(mill ? [...details, { geometry: kit.finish(0.02), matrix: hub }] : details, paper.solid);
  small.receiveShadow = true;
  return { large, small, hub, sails: mill ? details.length : -1 };
}

const turn = new Matrix4();

/** Lieux bâtis et mobilier : deux appels de dessin, plus un dans la passe d'ombre. */
export function Buildings() {
  const scenery = useMemo(createScenery, []);
  const state = useMemo(() => ({ angle: 0 }), []);

  useFrame(({ camera }, delta) => {
    if (scenery.sails < 0 || runtime.ambient < 0.01) return;
    const { elements } = scenery.hub;
    if (Math.hypot(camera.position.x - elements[12]!, camera.position.z - elements[14]!) > SAIL_RANGE) return;
    state.angle += frameDelta(delta) * SAIL_SPEED * runtime.ambient;
    scenery.small.setMatrixAt(scenery.sails, turn.makeRotationZ(-state.angle).premultiply(scenery.hub));
  });

  return (
    <>
      <primitive object={scenery.large} />
      <primitive object={scenery.small} />
    </>
  );
}
