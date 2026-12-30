import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Box3, BoxGeometry, Matrix4, Vector3, type BatchedMesh, type Intersection, type Object3D, type Raycaster } from 'three';
import { SORTED_EVENTS } from '../../data/events';
import { closestRoadPoint, EVENT_SCALE, terrainHeight } from '../../lib/geography';
import { clamp, damp } from '../../lib/math';
import { paper } from '../../lib/paperMaterial';
import { frameDelta, runtime, wake } from '../../lib/runtime';
import { useAppStore } from '../../store/appStore';
import type { YearEvent } from '../../types';
import { createBatch, mergeParts, placeMatrix, type BatchPart } from '../buildings/cluster';
import { Kit } from '../buildings/kit';
import { hitMaterial, pickBox } from '../props/picking';
import { EVENT_MODELS, variationOf } from './models';
import { lowerPlinth, PLINTH, selectionRing, upperPlinth } from './models/shared';

const LIFT = 0.25;
/** Amortissement qui couvre l'essentiel du trajet en 200 ms. */
const LIFT_SPEED = 14;
/** La façade suit le chemin d'accès, sans jamais tourner le dos à la vue par défaut. */
const MAX_TURN = 0.75;

interface Landmark {
  event: YearEvent;
  position: [x: number, y: number, z: number];
  yaw: number;
  scale: number;
  lift: number;
  /** Numéros des maquettes dans le lot. */
  model: number;
  float: number | null;
  ring: number;
  phase: number;
  box: Box3;
  height: number;
}

function draw(build: (kit: Kit) => void, wobble = 0.03) {
  const kit = new Kit();
  build(kit);
  return kit.finish(wobble);
}

function createLandmarks(): { batch: BatchedMesh; landmarks: Landmark[] } {
  const parts: BatchPart[] = [];
  const plinths: BatchPart[] = [];
  const push = (geometry: BatchPart['geometry'], matrix: Matrix4): number => parts.push({ geometry, matrix }) - 1;
  const landmarks = SORTED_EVENTS.map((event, i): Landmark => {
    const { positionX: x, positionZ: z } = event;
    const model = EVENT_MODELS[event.visualType];
    const variation = variationOf(event);
    const scale = EVENT_SCALE[event.importance];
    const y = terrainHeight(x, z);
    const { point } = closestRoadPoint(x, z);
    const yaw = clamp(Math.atan2(point.x - x, point.z - z), -MAX_TURN, MAX_TURN);
    const matrix = placeMatrix([x, y, z], yaw, scale);
    plinths.push({ geometry: draw(lowerPlinth, 0), matrix });
    const top = push(draw((kit) => { upperPlinth(kit); model.draw(kit, variation); }), matrix);
    const floating = model.float && draw((kit) => model.float!(kit, variation));
    const ring = push(draw(selectionRing, 0), matrix);
    const reach = PLINTH.inner * scale;
    return {
      event, yaw, scale, model: top, ring,
      position: [x, y, z],
      lift: 0,
      float: floating && floating.getAttribute('position').count > 0 ? push(floating, matrix) : null,
      phase: i * 1.7,
      height: model.height,
      box: new Box3(new Vector3(x - reach, y, z - reach), new Vector3(x + reach, y + model.height * scale, z + reach)),
    };
  });
  // Les niveaux bas restent au sol : une seule maquette pour tous.
  if (plinths.length > 0) push(mergeParts(plinths), new Matrix4());
  const batch = createBatch(parts, paper.solid);
  batch.castShadow = batch.receiveShadow = true;
  landmarks.forEach(({ ring }) => batch.setVisibleAt(ring, false));
  return { batch, landmarks };
}

/**
 * Lieux d'événements, tous issus de `data/events` : un seul appel de dessin quel
 * que soit leur nombre. Chaque lieu garde un objet nommé, invisible, qui reçoit
 * le pointeur sur une surface d'au moins 44 px.
 */
export function EventLandmarks() {
  const gl = useThree((state) => state.gl);
  const { batch, landmarks } = useMemo(createLandmarks, []);
  const selected = useAppStore((state) => state.selectedEventId);

  useEffect(() => {
    landmarks.forEach(({ event, ring }) => batch.setVisibleAt(ring, event.id === selected));
    wake(0.4);
  }, [batch, landmarks, selected]);

  const targets = useMemo(
    () =>
      landmarks.map(({ event, position, height, scale, box }) => ({
        id: event.id,
        position,
        geometry: new BoxGeometry(PLINTH.inner * 2, height, PLINTH.inner * 2).translate(0, height / 2, 0).scale(scale, scale, scale),
        raycast(this: Object3D, raycaster: Raycaster, intersects: Intersection[]): void {
          const found = raycaster.camera && pickBox(raycaster.ray, raycaster.camera, gl.domElement.clientHeight || 1, box);
          if (found) intersects.push({ ...found, object: this });
        },
      })),
    [gl, landmarks],
  );

  useFrame(({ clock }, delta) => {
    const dt = frameDelta(delta);
    const { hoveredEventId, selectedEventId, nearbyEventId } = useAppStore.getState();
    for (const landmark of landmarks) {
      const { event, position: [x, y, z], yaw, scale } = landmark;
      const goal = event.id === hoveredEventId || event.id === selectedEventId || event.id === nearbyEventId ? LIFT : 0;
      const moving = Math.abs(landmark.lift - goal) > 0.001;
      if (moving) {
        landmark.lift = damp(landmark.lift, goal, LIFT_SPEED, dt);
        if (Math.abs(landmark.lift - goal) <= 0.001) landmark.lift = goal;
        else wake(0.1);
        batch.setMatrixAt(landmark.model, placeMatrix([x, y + landmark.lift * scale, z], yaw, scale));
      }
      if (landmark.float !== null && (moving || runtime.ambient > 0.01)) {
        const sway = Math.sin(clock.elapsedTime * 0.9 + landmark.phase) * runtime.ambient;
        batch.setMatrixAt(landmark.float, placeMatrix([x, y + (landmark.lift + 0.12 + sway * 0.12) * scale, z], yaw + sway * 0.03, scale));
      }
    }
  });

  return (
    <>
      <primitive object={batch} />
      {targets.map(({ id, position, geometry, raycast }) => (
        <mesh
          key={id}
          name={`evenement-${id}`}
          position={position}
          geometry={geometry}
          material={hitMaterial}
          raycast={raycast}
          onClick={(pointer: ThreeEvent<MouseEvent>) => {
            if (pointer.delta > 8) return;
            pointer.stopPropagation();
            useAppStore.getState().selectEvent(id);
          }}
          onPointerOver={(pointer) => {
            pointer.stopPropagation();
            useAppStore.getState().hoverEvent(id);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            if (useAppStore.getState().hoveredEventId === id) useAppStore.getState().hoverEvent(null);
            document.body.style.cursor = '';
          }}
        />
      ))}
    </>
  );
}
