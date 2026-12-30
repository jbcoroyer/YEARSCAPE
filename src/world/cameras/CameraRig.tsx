import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type { PerspectiveCamera } from 'three';
import { Navigator } from './Navigator';

/** Caméra, commandes et déplacement du visiteur : tout avance ici, avant le reste de la scène. */
export function CameraRig() {
  const surface = useThree((state) => state.gl.domElement);
  const size = useThree((state) => state.size);
  const [navigator] = useState(Navigator.start);

  useEffect(() => navigator.resize(size.width, size.height), [navigator, size]);
  useEffect(() => navigator.connect(surface), [navigator, surface]);

  useFrame(({ camera }, delta) => navigator.update(camera as PerspectiveCamera, delta), -20);
  return null;
}
