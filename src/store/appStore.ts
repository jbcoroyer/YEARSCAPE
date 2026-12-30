import { create } from 'zustand';
import type { Phase, ViewMode } from '../types';

export type CameraRequest =
  | { kind: 'overview' }
  | { kind: 'month'; month: number }
  | { kind: 'event'; id: string }
  | { kind: 'nudge'; zoom?: number; yaw?: number; pitch?: number };

interface AppState {
  phase: Phase;
  mode: ViewMode;
  sceneReady: boolean;
  selectedEventId: string | null;
  hoveredEventId: string | null;
  /** Événement à portée du promeneur. */
  nearbyEventId: string | null;
  currentMonth: number | null;
  helpOpen: boolean;
  /** Dernière demande faite à la caméra ; `serial` distingue deux demandes identiques. */
  cameraRequest: { request: CameraRequest; serial: number } | null;

  setSceneReady: () => void;
  startExploring: () => void;
  backHome: () => void;
  setMode: (mode: ViewMode) => void;
  toggleMode: () => void;
  selectEvent: (id: string | null) => void;
  hoverEvent: (id: string | null) => void;
  setNearbyEvent: (id: string | null) => void;
  setCurrentMonth: (month: number | null) => void;
  goToMonth: (month: number) => void;
  goToOverview: () => void;
  nudgeCamera: (nudge: { zoom?: number; yaw?: number; pitch?: number }) => void;
  setHelpOpen: (open: boolean) => void;
}

let serial = 0;
const ask = (request: CameraRequest) => ({ cameraRequest: { request, serial: ++serial } });

export const useAppStore = create<AppState>()((set, get) => ({
  phase: 'home',
  mode: 'aerial',
  sceneReady: false,
  selectedEventId: null,
  hoveredEventId: null,
  nearbyEventId: null,
  currentMonth: null,
  helpOpen: false,
  cameraRequest: null,

  setSceneReady: () => set({ sceneReady: true }),
  startExploring: () => set({ phase: 'explore', ...ask({ kind: 'overview' }) }),
  backHome: () =>
    set({ phase: 'home', mode: 'aerial', selectedEventId: null, hoveredEventId: null, helpOpen: false, currentMonth: null }),
  setMode: (mode) => {
    if (get().mode !== mode) set({ mode, hoveredEventId: null, nearbyEventId: null });
  },
  toggleMode: () => get().setMode(get().mode === 'aerial' ? 'walk' : 'aerial'),
  selectEvent: (id) => {
    if (id === get().selectedEventId) return;
    if (id === null) set({ selectedEventId: null });
    else set({ selectedEventId: id, helpOpen: false, ...ask({ kind: 'event', id }) });
  },
  hoverEvent: (id) => {
    if (get().hoveredEventId !== id) set({ hoveredEventId: id });
  },
  setNearbyEvent: (id) => {
    if (get().nearbyEventId !== id) set({ nearbyEventId: id });
  },
  setCurrentMonth: (month) => {
    if (get().currentMonth !== month) set({ currentMonth: month });
  },
  goToMonth: (month) => set({ currentMonth: month, selectedEventId: null, ...ask({ kind: 'month', month }) }),
  goToOverview: () => set({ mode: 'aerial', selectedEventId: null, currentMonth: null, ...ask({ kind: 'overview' }) }),
  nudgeCamera: (nudge) => set(ask({ kind: 'nudge', ...nudge })),
  setHelpOpen: (open) => set({ helpOpen: open }),
}));
