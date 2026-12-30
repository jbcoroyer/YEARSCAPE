import { useMemo } from 'react';
import { paper } from '../../lib/paperMaterial';
import { addBase, buildTableShadow } from './base';
import { buildBridges } from './bridges';
import { addClouds } from './clouds';
import { groundMaterial } from './material';
import { buildPlates } from './plates';
import { SheetMesh } from './sheetMesh';
import { addTracks } from './tracks';
import { addWater } from './water';

/** Tout ce qui se pose sur les plaques sans porter d'ombre : un seul appel de rendu. */
function buildSheets() {
  const mesh = new SheetMesh();
  addTracks(mesh);
  addWater(mesh);
  addBase(mesh);
  addClouds(mesh);
  return mesh.build();
}

export function Terrain() {
  const { plates, sheets, bridges, tableShadow } = useMemo(
    () => ({ plates: buildPlates(), sheets: buildSheets(), bridges: buildBridges(), tableShadow: buildTableShadow() }),
    [],
  );
  return (
    <>
      <mesh geometry={plates.high} material={groundMaterial} receiveShadow castShadow />
      <mesh geometry={plates.low} material={groundMaterial} receiveShadow />
      <mesh geometry={sheets} material={groundMaterial} receiveShadow />
      <mesh geometry={bridges} material={groundMaterial} receiveShadow castShadow />
      <mesh geometry={tableShadow} material={paper.lit} />
    </>
  );
}
