import type { WebGLRenderer } from 'three';
import * as geography from './geography';
import { isAwake, runtime, wake } from './runtime';
import { useAppStore } from '../store/appStore';

/** Accès console et tests automatisés, en développement seulement : `window.__yearscape`. Compteurs : `renderer.info.render`. */
export function exposeDebug(renderer: WebGLRenderer): void {
  Object.assign(window, { __yearscape: { store: useAppStore, runtime, isAwake, wake, geography, renderer } });
}
