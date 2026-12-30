import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3, type PerspectiveCamera } from 'three';
import { getEvent } from '../../data/events';
import { getMonth } from '../../data/months';
import { closestRoadPoint, groundHeight } from '../../lib/geography';
import { damp, easeInOut } from '../../lib/math';
import { frameDelta, runtime, wake } from '../../lib/runtime';
import { useAppStore } from '../../store/appStore';

const OVERVIEW = { x: 0, z: 4, distance: 455 };

/** PROVISOIRE : cadrages et bascule fonctionnels, sans manipulation à la souris ni marche. */
export function CameraRig() {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const goal = useRef({ ...OVERVIEW });
  const current = useRef({ ...OVERVIEW });
  const blend = useRef(0);

  useEffect(
    () =>
      useAppStore.subscribe((state, previous) => {
        const request = state.cameraRequest?.request;
        if (request && state.cameraRequest !== previous.cameraRequest) {
          if (request.kind === 'overview') goal.current = { ...OVERVIEW };
          if (request.kind === 'month') goal.current = { ...getMonth(request.month), distance: 120 };
          const event = request.kind === 'event' ? getEvent(request.id) : undefined;
          if (event) goal.current = { x: event.positionX, z: event.positionZ, distance: 60 };
        }
        if (state.mode === 'walk' && previous.mode === 'aerial') {
          const { point, heading } = closestRoadPoint(current.current.x, current.current.z);
          Object.assign(runtime.player, { x: point.x, z: point.z, y: groundHeight(point.x, point.z), heading });
        }
        wake(2.6);
      }),
    [],
  );

  useFrame((_, delta) => {
    const dt = frameDelta(delta);
    const walking = useAppStore.getState().mode === 'walk';
    blend.current = Math.min(1, Math.max(0, blend.current + (walking ? dt : -dt) / 2.2));
    const t = easeInOut(blend.current);
    runtime.walkBlend = t;

    const at = current.current;
    at.x = damp(at.x, goal.current.x, 2.6, dt);
    at.z = damp(at.z, goal.current.z, 2.6, dt);
    at.distance = damp(at.distance, goal.current.distance, 2.6, dt);
    const { player } = runtime;
    const above = new Vector3(at.x, at.distance * 0.6, at.z + at.distance * 0.8);
    const behind = new Vector3(player.x - Math.sin(player.heading) * 9, player.y + 4.2, player.z - Math.cos(player.heading) * 9);
    camera.position.lerpVectors(above, behind, t);
    camera.lookAt(new Vector3(at.x, 2, at.z).lerp(new Vector3(player.x, player.y + 1.7, player.z), t));
    camera.fov = 28 + 17 * t;
    camera.updateProjectionMatrix();
    runtime.viewDistance = at.distance + (7.5 - at.distance) * t;
  }, -20);

  return null;
}
