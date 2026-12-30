import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { placeTraveler } from '../lib/startingPoint';
import { useAppStore } from '../store/appStore';
import { FrameLoop } from './FrameLoop';
import { StudioLight } from './StudioLight';
import { World } from './World';
import { CameraRig } from './cameras/CameraRig';

/** Toute la 3D. Importé par `Scene` une fois les données du monde prêtes. */
export default function Maquette() {
  useState(placeTraveler);
  return (
    <Canvas
      className="scene"
      frameloop="demand"
      flat
      shadows="percentage"
      dpr={[1, 1.75]}
      camera={{ fov: 28, near: 0.5, far: 1600, position: [0, 240, 330] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={(event) => {
        if (event.type === 'click') useAppStore.getState().hoverEvent(null);
      }}
      aria-label="Maquette en papier de l’année 2026"
      role="img"
    >
      <FrameLoop />
      <StudioLight />
      <CameraRig />
      <World />
    </Canvas>
  );
}
