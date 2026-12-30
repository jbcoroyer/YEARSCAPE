import { useMemo } from 'react';
import { groundMaterial } from './material';
import { buildPlates } from './plates';

export function Terrain() {
  const plates = useMemo(buildPlates, []);
  return (
    <>
      <mesh geometry={plates.low} material={groundMaterial} receiveShadow />
      <mesh geometry={plates.high} material={groundMaterial} receiveShadow castShadow />
    </>
  );
}
