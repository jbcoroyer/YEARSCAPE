import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CircleGeometry, type Group, type Mesh, MeshBasicMaterial } from 'three';
import { groundHeight } from '../../lib/geography';
import { damp, TAU } from '../../lib/math';
import { paper } from '../../lib/paperMaterial';
import { frameDelta, runtime } from '../../lib/runtime';
import { createArm, createBody, createLeg, HIP, SHOULDER } from './travelerParts';

const DEG = Math.PI / 180;
const LEG_SWING = 28 * DEG;
const ARM_SWING = 18 * DEG;
const LEAN = 3 * DEG;
const BOB = 0.05;
const WALK_SPEED = 6;

/** Le visiteur : des feuilles articulées, animées selon la distance réellement parcourue. */
export function Traveler() {
  const root = useRef<Group>(null);
  const figure = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const leftArm = useRef<Mesh>(null);
  const rightArm = useRef<Mesh>(null);
  const leftLeg = useRef<Mesh>(null);
  const rightLeg = useRef<Mesh>(null);
  const gait = useRef({ phase: 0, amount: 0 });

  const parts = useMemo(
    () => ({
      body: createBody(),
      arm: createArm(),
      leg: createLeg(),
      shadow: new CircleGeometry(0.5, 20).rotateX(-Math.PI / 2).scale(1, 1, 0.8),
      // Même teinte que les ombres de contact du sol, qui ne suivent pas ce qui bouge.
      shade: new MeshBasicMaterial({ color: '#5A5440', transparent: true, opacity: 0.28, depthWrite: false }),
    }),
    [],
  );

  useFrame((_, delta) => {
    const dt = frameDelta(delta);
    const { x, y, z, heading, speed } = runtime.player;
    const state = gait.current;
    state.amount = speed === 0 ? 0 : damp(state.amount, Math.min(1.15, speed / WALK_SPEED), 16, dt);
    // Une foulée réaliste serait frénétique à cette allure : le pas s'allonge avec la vitesse.
    state.phase = speed === 0 ? 0 : (state.phase + dt * TAU * (0.9 + 0.23 * speed)) % TAU;
    const swing = Math.sin(state.phase) * state.amount;

    root.current?.position.set(x, y, z);
    if (figure.current) {
      figure.current.rotation.set(LEAN * state.amount, heading, 0, 'YXZ');
      figure.current.position.y = Math.abs(Math.cos(state.phase)) * BOB * state.amount;
    }
    if (leftLeg.current) leftLeg.current.rotation.x = swing * LEG_SWING;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing * LEG_SWING;
    if (leftArm.current) leftArm.current.rotation.x = -swing * ARM_SWING;
    if (rightArm.current) rightArm.current.rotation.x = swing * ARM_SWING;
    if (shadow.current) shadow.current.position.y = groundHeight(x, z) - y + 0.05;
  });

  return (
    <group ref={root} name="visiteur">
      <mesh ref={shadow} geometry={parts.shadow} material={parts.shade} />
      <group ref={figure}>
        <mesh geometry={parts.body} material={paper.moving} />
        <mesh ref={leftArm} geometry={parts.arm} material={paper.moving} position={[0.31, SHOULDER, -0.01]} rotation-z={0.13} />
        <mesh ref={rightArm} geometry={parts.arm} material={paper.moving} position={[-0.31, SHOULDER, -0.01]} rotation-z={-0.13} scale-x={-1} />
        <mesh ref={leftLeg} geometry={parts.leg} material={paper.moving} position={[0.125, HIP, 0]} />
        <mesh ref={rightLeg} geometry={parts.leg} material={paper.moving} position={[-0.125, HIP, 0]} />
      </group>
    </group>
  );
}
