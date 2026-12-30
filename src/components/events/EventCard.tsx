import { useEffect } from 'react';
import { getEvent, SORTED_EVENTS } from '../../data/events';
import { useAppStore } from '../../store/appStore';

/** PROVISOIRE : contenu minimal, navigation et fermeture fonctionnelles. */
export function EventCard() {
  const event = getEvent(useAppStore((state) => state.selectedEventId));
  const { selectEvent } = useAppStore.getState();

  useEffect(() => {
    const onKey = (key: KeyboardEvent) => {
      if (key.key === 'Escape') selectEvent(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectEvent]);

  if (!event) return null;
  const index = SORTED_EVENTS.indexOf(event);
  const go = (step: number) => selectEvent(SORTED_EVENTS[(index + step + SORTED_EVENTS.length) % SORTED_EVENTS.length]!.id);
  return (
    <aside className="event-card" data-testid="fiche-evenement" aria-label={event.title}>
      {event.isExample && <p>Exemple à remplacer</p>}
      <h2>{event.title}</h2>
      <p>{event.shortDescription}</p>
      <button type="button" onClick={() => go(-1)}>Précédent</button>
      <button type="button" onClick={() => go(1)}>Suivant</button>
      <button type="button" onClick={() => selectEvent(null)}>Fermer</button>
    </aside>
  );
}
