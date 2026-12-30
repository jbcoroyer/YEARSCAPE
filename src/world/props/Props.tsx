import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Box3, BoxGeometry, Color, Matrix4, Vector3, type Intersection, type Mesh, type Object3D, type PerspectiveCamera, type Raycaster } from 'three';
import { MONTH_SIGNS } from '../../lib/geography';
import { damp } from '../../lib/math';
import { paper } from '../../lib/paperMaterial';
import { frameDelta, runtime, wake } from '../../lib/runtime';
import { useAppStore } from '../../store/appStore';
import { createBatch, placeMatrix } from '../buildings/cluster';
import { Kit } from '../buildings/kit';
import { GATE } from '../buildings/landmarks';
import { SITE_CLUSTERS } from '../buildings/layout';
import { SIGN_BOARD } from './furniture';
import { createLabelMaterial, GATE_CELL, LabelSheets, signCell } from './labels';
import { addSteleLabels, monthStele, MonthTags } from './monthSigns';
import { SIGN_LABELS } from './placement';
import { hitMaterial, pickBox } from './picking';

const HIT_SIZE = { w: 2, h: 2.8 };
const hitGeometry = new BoxGeometry(HIT_SIZE.w, HIT_SIZE.h, HIT_SIZE.w).translate(0, HIT_SIZE.h / 2, 0);

function createSteles() {
  const batch = createBatch(
    MONTH_SIGNS.map(({ month, x, y, z, rotation }) => {
      const kit = new Kit();
      monthStele(kit, month);
      return { geometry: kit.finish(0.015), matrix: placeMatrix([x, y, z], rotation) };
    }),
    paper.solid,
  );
  batch.castShadow = batch.receiveShadow = true;
  return batch;
}

function createPrintedSheets() {
  const sheets = new LabelSheets();
  addSteleLabels(sheets);
  const { w, h } = SIGN_BOARD;
  for (const { key, x, y, z, yaw } of SIGN_LABELS) {
    for (const back of [0, Math.PI]) {
      const matrix = new Matrix4()
        .makeRotationY(yaw)
        .setPosition(x, y, z)
        .multiply(new Matrix4().makeTranslation(w / 2 - 0.12, h / 2, 0.16))
        .multiply(new Matrix4().makeRotationY(back))
        .multiply(new Matrix4().makeTranslation(0, 0, 0.1));
      sheets.add(matrix, w - 0.1, h - 0.06, signCell(key));
    }
  }
  const gate = SITE_CLUSTERS.find((cluster) => cluster.id === 'porte-annee');
  if (gate) {
    const { y, z, w: width, h: height } = GATE.plate;
    for (const back of [0, Math.PI]) {
      const matrix = placeMatrix([gate.x, gate.y, gate.z], gate.yaw + back).multiply(new Matrix4().makeTranslation(0, y + height / 2, z));
      sheets.add(matrix, width, height, GATE_CELL, new Color(1, 1, 1));
    }
  }
  return sheets.build();
}

const offset = new Vector3();
const hit = new Vector3();

/** Bornes des douze mois, panneaux et étiquettes : trois appels de dessin. Cliquer une borne mène à son secteur. */
export function Props() {
  const gl = useThree((state) => state.gl);
  const steles = useMemo(createSteles, []);
  const printed = useMemo(createPrintedSheets, []);
  const material = useMemo(createLabelMaterial, []);
  const tags = useMemo(() => new MonthTags(), []);
  const tagMesh = useRef<Mesh>(null);
  const state = useRef({ grow: 0, hovered: null as number | null });

  const targets = useMemo(
    () =>
      MONTH_SIGNS.map((sign, i) => {
        const box = new Box3(new Vector3(sign.x - 1, sign.y, sign.z - 1), new Vector3(sign.x + 1, sign.y + HIT_SIZE.h, sign.z + 1));
        const tag = tags.tags[i]!;
        return {
          ...sign,
          name: `borne-${sign.month}`,
          raycast(this: Object3D, raycaster: Raycaster, intersects: Intersection[]): void {
            const { ray, camera } = raycaster;
            if (!camera) return;
            const viewportHeight = gl.domElement.clientHeight || 1;
            if (tag.visible) {
              camera.getWorldDirection(offset);
              const t = hit.subVectors(tag.center, ray.origin).dot(offset) / ray.direction.dot(offset);
              ray.at(t, hit).sub(tag.center);
              const pad = Math.max(0, tag.halfH * 0.5);
              const x = Math.abs(hit.dot(offset.setFromMatrixColumn(camera.matrixWorld, 0)));
              const y = Math.abs(hit.dot(offset.setFromMatrixColumn(camera.matrixWorld, 1)));
              if (x < tag.halfW + pad && y < tag.halfH + pad) {
                intersects.push({ distance: t, point: ray.at(t, new Vector3()), object: this });
                return;
              }
            }
            const found = pickBox(ray, camera, viewportHeight, box);
            // À distance comparable, un événement passe avant une borne.
            if (found) intersects.push({ distance: found.distance + 2, point: found.point, object: this });
          },
        };
      }),
    [gl, tags],
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera, size }, delta) => {
    const { phase, currentMonth } = useAppStore.getState();
    const current = state.current;
    const goal = phase === 'home' ? 0 : MonthTags.targetGrow(runtime.viewDistance, runtime.walkBlend);
    current.grow = damp(current.grow, goal, 9, frameDelta(delta));
    if (Math.abs(current.grow - goal) < 0.01) current.grow = goal;
    else wake(0.1);
    if (tagMesh.current) tagMesh.current.visible = current.grow > 0;
    tags.update({
      camera: camera as PerspectiveCamera,
      viewportHeight: size.height,
      grow: current.grow,
      distance: runtime.viewDistance,
      hovered: current.hovered,
      current: currentMonth,
    });
  });

  const hover = (month: number | null) => {
    if (state.current.hovered === month) return;
    state.current.hovered = month;
    document.body.style.cursor = month === null ? '' : 'pointer';
    wake(0.2);
  };

  return (
    <>
      <primitive object={steles} />
      <mesh geometry={printed} material={material} receiveShadow />
      <mesh ref={tagMesh} geometry={tags.geometry} material={material} frustumCulled={false} />
      {targets.map(({ month, name, x, y, z, raycast }) => (
        <mesh
          key={month}
          name={name}
          position={[x, y, z]}
          geometry={hitGeometry}
          material={hitMaterial}
          raycast={raycast}
          onClick={(event: ThreeEvent<MouseEvent>) => {
            if (event.delta > 8) return;
            event.stopPropagation();
            useAppStore.getState().goToMonth(month);
          }}
          onPointerOver={(event) => {
            event.stopPropagation();
            hover(month);
          }}
          onPointerOut={() => hover(null)}
        />
      ))}
    </>
  );
}
