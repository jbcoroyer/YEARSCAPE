import type { ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import { SORTED_EVENTS } from '../../data/events';
import { EVENT_SCALE, terrainHeight } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import { disc, PaperBuilder } from '../../lib/paperBuilder';
import { paper } from '../../lib/paperMaterial';
import { useAppStore } from '../../store/appStore';

/** PROVISOIRE : même maquette pour tous les `visualType`, avec survol et clic déjà branchés. */
export function EventLandmarks() {
  const selected = useAppStore((state) => state.selectedEventId);
  const hovered = useAppStore((state) => state.hoveredEventId);
  const geometry = useMemo(
    () =>
      new PaperBuilder()
        .slab(disc(5, 20), 0.2, PAPER.ivoire)
        .box(4, 3, 3, PAPER.creme)
        .roll(0, 3.2, 2.4, PAPER.brique, { p: [0, 3, 0], r: [0, Math.PI / 4, 0], sides: 4 })
        .build(),
    [],
  );
  return SORTED_EVENTS.map((event) => {
    const active = selected === event.id ? 1.18 : hovered === event.id ? 1.07 : 1;
    return (
      <mesh
        key={event.id}
        name={`evenement-${event.id}`}
        position={[event.positionX, terrainHeight(event.positionX, event.positionZ), event.positionZ]}
        scale={EVENT_SCALE[event.importance] * active}
        geometry={geometry}
        material={paper.solid}
        castShadow
        receiveShadow
        onClick={(pointer: ThreeEvent<MouseEvent>) => {
          if (pointer.delta > 6) return;
          pointer.stopPropagation();
          useAppStore.getState().selectEvent(event.id);
        }}
        onPointerOver={(pointer) => {
          pointer.stopPropagation();
          useAppStore.getState().hoverEvent(event.id);
        }}
        onPointerOut={() => useAppStore.getState().hoverEvent(null)}
      />
    );
  });
}
