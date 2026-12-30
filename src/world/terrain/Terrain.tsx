import { useMemo } from 'react';
import { BufferAttribute, BufferGeometry } from 'three';
import { paper } from '../../lib/paperMaterial';
import { groundMaterial } from './material';
import type { SheetArrays } from './sheetMesh';
import { terrain } from './terrainData';

function toGeometry({ position, normal, color, bare, other, index }: SheetArrays): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.setAttribute('bare', new BufferAttribute(bare, 1));
  geometry.setAttribute('other', new BufferAttribute(other, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

export function Terrain() {
  const { high, low, sheets, bridges, tableShadow } = useMemo(
    () => ({
      high: toGeometry(terrain.high),
      low: toGeometry(terrain.low),
      sheets: toGeometry(terrain.sheets),
      bridges: toGeometry(terrain.bridges),
      tableShadow: toGeometry(terrain.tableShadow),
    }),
    [],
  );
  return (
    <>
      <mesh geometry={high} material={groundMaterial} receiveShadow castShadow />
      <mesh geometry={low} material={groundMaterial} receiveShadow />
      <mesh geometry={sheets} material={groundMaterial} receiveShadow />
      <mesh geometry={bridges} material={groundMaterial} receiveShadow castShadow />
      <mesh geometry={tableShadow} material={paper.lit} />
    </>
  );
}
