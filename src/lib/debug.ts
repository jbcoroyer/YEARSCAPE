import * as geography from './geography';
import { isAwake, runtime, wake } from './runtime';
import { useAppStore } from '../store/appStore';

/** Accès console et tests automatisés, en développement seulement : `window.__yearscape`. */
export function exposeDebug(): void {
  Object.assign(window, { __yearscape: { store: useAppStore, runtime, isAwake, wake, geography } });
}
