import { useEffect, useRef } from 'react';
import { getEvent } from '../../data/events';
import { useAppStore } from '../../store/appStore';

/** En promenade, invite à ouvrir l'événement que le visiteur vient d'atteindre. */
export function NearbyPrompt({ touch }: { touch: boolean }) {
  const event = useAppStore((state) => (state.mode === 'walk' ? getEvent(state.nearbyEventId) : undefined));
  // Masquée plutôt que démontée quand sa fiche est ouverte : le focus doit pouvoir y revenir.
  const alreadyOpen = useAppStore((state) => state.nearbyEventId === state.selectedEventId);
  const button = useRef<HTMLButtonElement>(null);
  const id = event?.id;

  useEffect(() => {
    if (!id) return;
    const onKey = (key: KeyboardEvent) => {
      if (key.key.toLowerCase() !== 'e' || key.repeat || key.ctrlKey || key.metaKey || key.altKey) return;
      // La fiche prend le focus parce qu'elle s'ouvre au clavier, puis le rend ici.
      button.current?.focus({ preventScroll: true });
      useAppStore.getState().selectEvent(id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id]);

  return (
    <div className="nearby" role="status">
      {event && (
        <button
          ref={button}
          type="button"
          className="paper nearby-button"
          hidden={alreadyOpen}
          onClick={() => useAppStore.getState().selectEvent(event.id)}
        >
          {!touch && <kbd>E</kbd>}
          <span>
            Découvrir <strong>{event.title}</strong>
          </span>
        </button>
      )}
    </div>
  );
}
