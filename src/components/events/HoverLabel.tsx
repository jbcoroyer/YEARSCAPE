import { useEffect, useRef } from 'react';
import { getEventDate } from '../../data/eventLabels';
import { getEvent } from '../../data/events';
import { useAppStore } from '../../store/appStore';

/** Étiquette qui suit le pointeur au-dessus d'un événement du paysage. */
export function HoverLabel() {
  const event = useAppStore((state) =>
    state.hoveredEventId === state.selectedEventId ? undefined : getEvent(state.hoveredEventId),
  );
  const label = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const follow = (pointer: PointerEvent) => {
      const element = label.current;
      if (!element) return;
      const overWorld = pointer.target instanceof HTMLCanvasElement;
      element.toggleAttribute('data-over-world', overWorld);
      if (!overWorld) return;
      element.toggleAttribute('data-flip', pointer.clientX > window.innerWidth - 280);
      element.style.translate = `${pointer.clientX}px ${pointer.clientY}px`;
    };
    window.addEventListener('pointermove', follow, { passive: true });
    return () => window.removeEventListener('pointermove', follow);
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-hovering-event', event !== undefined);
    return () => document.documentElement.removeAttribute('data-hovering-event');
  }, [event]);

  return (
    <div ref={label} className="hover-label" aria-hidden="true">
      {event && (
        <div className="paper hover-paper">
          <strong>{event.title}</strong>
          <span>{getEventDate(event).label}</span>
        </div>
      )}
    </div>
  );
}
