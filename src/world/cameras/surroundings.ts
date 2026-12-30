import { SORTED_EVENTS } from '../../data/events';
import { eventRadius, monthAt } from '../../lib/geography';
import { runtime } from '../../lib/runtime';
import { getMonth } from '../../data/months';
import { useAppStore } from '../../store/appStore';
import type { AerialView } from './AerialView';

/** Avantage qu'un secteur voisin doit prendre avant de devenir le mois courant : évite le clignotement. */
const HYSTERESIS = 7;
const NEARBY = 5;
/** Au-delà, la vue embrasse plusieurs mois : aucun n'est mis en avant. */
const MONTH_DISTANCE = 230;

function monthFrom(x: number, z: number, current: number | null): number {
  const nearest = monthAt(x, z);
  if (current === null || current === nearest.month) return nearest.month;
  const sector = getMonth(current);
  const gain = Math.hypot(sector.x - x, sector.z - z) - Math.hypot(nearest.x - x, nearest.z - z);
  return gain > HYSTERESIS ? nearest.month : current;
}

/** Tient à jour le mois traversé et l'événement à portée. Le magasin n'est écrit que s'ils changent. */
export function trackSurroundings(walking: boolean, aerial: AerialView, explored: boolean): void {
  const state = useAppStore.getState();
  if (state.phase !== 'explore') return;
  if (!walking) {
    if (!explored) return;
    const { x, z, distance } = aerial.pose;
    state.setCurrentMonth(distance > MONTH_DISTANCE ? null : monthFrom(x, z, state.currentMonth));
    return;
  }
  if (runtime.walkBlend < 1) return;
  const { x, z } = runtime.player;
  state.setCurrentMonth(monthFrom(x, z, state.currentMonth));
  let nearby: string | null = null;
  let best = Infinity;
  for (const event of SORTED_EVENTS) {
    const margin = event.id === state.nearbyEventId ? NEARBY + 1.5 : NEARBY;
    const d = Math.hypot(event.positionX - x, event.positionZ - z) - eventRadius(event);
    if (d < margin && d < best) {
      best = d;
      nearby = event.id;
    }
  }
  state.setNearbyEvent(nearby);
}
