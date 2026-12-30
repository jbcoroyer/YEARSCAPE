import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Color, Fog } from 'three';
import { damp, lerp } from '../lib/math';
import { PAPER } from '../lib/palette';
import { paperUniforms } from '../lib/paperMaterial';
import { frameDelta, isAwake, remainingWake, runtime, setFrameRequester, wake } from '../lib/runtime';
import { useAppStore } from '../store/appStore';

const UNFOLD_SECONDS = 2.8;
const SLOW_FRAME = 1 / 38;
const MIN_QUALITY = 0.6;

/**
 * Seul chef d'orchestre du rendu à la demande : la boucle tourne tant que
 * quelqu'un a appelé `wake()`, puis s'arrête complètement. Le décor se déplie
 * une fois `built`.
 */
export function FrameLoop({ built }: { built: boolean }) {
  const { invalidate, scene, setDpr } = useThree();
  const unfold = useRef(0);
  const quality = useRef({ value: 1, applied: 1, average: 1 / 60, streak: 0 });

  useEffect(() => {
    setFrameRequester(() => invalidate());
    scene.background = new Color(PAPER.creme);
    scene.fog = new Fog(PAPER.creme, 700, 1700);
    paperUniforms.uUnfold.value = 0;
    return useAppStore.subscribe((state, previous) => {
      if (state !== previous) wake(0.6);
    });
  }, [invalidate, scene]);

  useEffect(() => {
    if (!built) return;
    wake(UNFOLD_SECONDS + 1);
    useAppStore.getState().setSceneReady();
  }, [built]);

  useFrame((_, rawDelta) => {
    const dt = frameDelta(rawDelta);

    if (built && unfold.current < 1) {
      unfold.current = Math.min(1, unfold.current + dt / UNFOLD_SECONDS);
      paperUniforms.uUnfold.value = unfold.current;
      wake(0.8);
    }

    // Les animations d'ambiance ralentissent avant l'arrêt au lieu de se figer.
    runtime.ambient = damp(runtime.ambient, Math.min(1, remainingWake() / 0.6), 5, dt);

    if (scene.fog instanceof Fog) {
      scene.fog.near = Math.max(40, runtime.viewDistance * 0.95);
      scene.fog.far = scene.fog.near + 160 + runtime.viewDistance * 0.75;
    }

    const q = quality.current;
    const fullDpr = Math.min(window.devicePixelRatio, 1.75);
    if (isAwake()) {
      if (rawDelta < 0.25) {
        q.average = lerp(q.average, rawDelta, 0.1);
        q.streak = q.average > SLOW_FRAME ? q.streak + 1 : 0;
      }
      if (q.streak > 18 && q.value > MIN_QUALITY) {
        q.value = Math.max(MIN_QUALITY, q.value - 0.15);
        q.streak = 0;
      }
      if (q.applied !== q.value) setDpr(fullDpr * (q.applied = q.value));
      invalidate();
    } else if (q.applied !== 1) {
      // Image fixe : retour à la pleine définition.
      setDpr(fullDpr * (q.applied = 1));
    }
  }, -10);

  return null;
}
