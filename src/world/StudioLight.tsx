import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { DirectionalLight } from 'three';
import { PAPER } from '../lib/palette';
import { paperUniforms } from '../lib/paperMaterial';

/**
 * Ciel doux et soleil de studio, réglés par la direction artistique. La carte
 * d'ombres est calculée une seule fois, décor complet : ce qui bouge porte une ombre plaquée.
 */
export function StudioLight({ built }: { built: boolean }) {
  const sun = useRef<DirectionalLight>(null);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    if (built) gl.shadowMap.needsUpdate = true;
  }, [gl, built]);

  useFrame(() => {
    // Les ombres apparaissent une fois le décor déplié.
    if (sun.current) sun.current.shadow.intensity = Math.max(0, (paperUniforms.uUnfold.value - 0.9) * 10);
  });

  return (
    <>
      <hemisphereLight args={['#E6E9EE', '#CDB991', 2.25]} />
      <directionalLight
        ref={sun}
        color="#FFF0D6"
        intensity={1.95}
        position={[-171, 201, 143]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-215}
        shadow-camera-right={215}
        shadow-camera-top={170}
        shadow-camera-bottom={-170}
        shadow-camera-near={20}
        shadow-camera-far={620}
        shadow-bias={-0.0004}
        shadow-normalBias={0.35}
      />
      <mesh rotation-x={-Math.PI / 2} position-y={-6.05}>
        <planeGeometry args={[6000, 6000]} />
        <meshBasicMaterial color={PAPER.creme} />
      </mesh>
    </>
  );
}
