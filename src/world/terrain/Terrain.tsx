import { useMemo } from 'react';
import { Color, Float32BufferAttribute, PlaneGeometry } from 'three';
import { GRID, edgeDistance, groundHeight, isWater, nearestTrack } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import { paper } from '../../lib/paperMaterial';

/** PROVISOIRE : nappe déformée. À remplacer par les plaques découpées de `layerFields`. */
export function Terrain() {
  const geometry = useMemo(() => {
    const width = GRID.maxX - GRID.minX;
    const depth = GRID.maxZ - GRID.minZ;
    const plane = new PlaneGeometry(width, depth, width / 2, depth / 2).rotateX(-Math.PI / 2);
    const position = plane.getAttribute('position');
    const colors: number[] = [];
    const color = new Color();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const hit = nearestTrack(x, z);
      const y = edgeDistance(x, z) < 0 ? -6 : groundHeight(x, z);
      position.setY(i, y);
      if (y <= -6) color.set(PAPER.carton);
      else if (hit && hit.distance < hit.track.halfWidth) color.set(PAPER.route);
      else if (isWater(x, z)) color.set(PAPER.eau);
      else color.set(y > 26 ? PAPER.roche : y > 7 ? PAPER.sauge : PAPER.prairie);
      colors.push(color.r, color.g, color.b);
    }
    plane.setAttribute('color', new Float32BufferAttribute(colors, 3));
    plane.computeVertexNormals();
    return plane;
  }, []);
  return <mesh geometry={geometry} material={paper.ground} receiveShadow castShadow />;
}
