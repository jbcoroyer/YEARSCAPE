import { useEffect, useLayoutEffect, useRef } from 'react';
import { getEvent, SORTED_EVENTS } from '../../data/events';
import { useAppStore } from '../../store/appStore';
import type { YearEvent } from '../../types';
import { Icon } from '../ui/Icon';
import { usePresence } from '../ui/usePresence';
import { EventContent } from './EventContent';

const EXIT_MS = 220;
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

const neighbour = (event: YearEvent, step: number): YearEvent => {
  const index = SORTED_EVENTS.indexOf(event) + step + SORTED_EVENTS.length;
  return SORTED_EVENTS[index % SORTED_EVENTS.length] ?? event;
};

const focusIfVisible = (element: HTMLElement | null): boolean => {
  if (!element?.isConnected || element.offsetParent === null) return false;
  element.focus({ preventScroll: true });
  return document.activeElement === element;
};

export function EventCard() {
  const selected = getEvent(useAppStore((state) => state.selectedEventId)) ?? null;
  const { shown: event, leaving } = usePresence(selected, EXIT_MS);
  const card = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  /** Mois de la fiche qui se ferme, si le focus s'y trouvait. */
  const leftFrom = useRef<number | null>(null);
  const open = selected !== null;

  // Le focus se relève au moment du changement d'état : pendant le rendu, l'élément actif est déjà masqué.
  useEffect(
    () =>
      useAppStore.subscribe((state, before) => {
        const active = document.activeElement;
        if (state.selectedEventId && !before.selectedEventId) {
          opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
        }
        if (!state.selectedEventId && before.selectedEventId) {
          leftFrom.current = card.current?.contains(active) ? (getEvent(before.selectedEventId)?.month ?? null) : null;
        }
      }),
    [],
  );

  useLayoutEffect(() => {
    if (!open) {
      const month = leftFrom.current;
      leftFrom.current = null;
      if (month !== null && !focusIfVisible(opener.current)) {
        focusIfVisible(document.querySelector<HTMLElement>(`[data-month="${month}"]`));
      }
      return;
    }
    // Un clic dans le paysage laisse le clavier à l'exploration ; une ouverture au clavier mène à la fiche.
    if (opener.current) scroller.current?.focus({ preventScroll: true });
    const onKey = (key: KeyboardEvent) => {
      if (key.key === 'Escape' && !useAppStore.getState().helpOpen) useAppStore.getState().selectEvent(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useLayoutEffect(() => {
    if (selected && scroller.current) scroller.current.scrollTop = 0;
  }, [selected]);

  if (!event) return null;
  const previous = neighbour(event, -1);
  const next = neighbour(event, 1);
  const { selectEvent } = useAppStore.getState();
  return (
    <aside
      ref={card}
      className="card"
      data-testid="fiche-evenement"
      data-leaving={leaving || undefined}
      inert={leaving}
      aria-labelledby="titre-fiche"
      onKeyDown={(key) => {
        // Ces touches servent à lire la fiche, pas à marcher. `keyup` continue vers la navigation.
        if (SCROLL_KEYS.has(key.key)) key.stopPropagation();
      }}
    >
      <p className="card-tab">{event.category}</p>
      <div className="paper card-sheet">
        <button type="button" className="icon-button card-close" aria-label="Fermer la fiche" onClick={() => selectEvent(null)}>
          <Icon name="close" />
        </button>
        <div ref={scroller} className="card-scroll" tabIndex={0} role="group" aria-labelledby="titre-fiche">
          <EventContent key={event.id} event={event} titleId="titre-fiche" />
        </div>
        <nav className="card-nav" aria-label="Autres événements">
          <button type="button" aria-describedby="fiche-precedente" onClick={() => selectEvent(previous.id)}>
            <span className="card-nav-way">
              <Icon name="back" size={18} /> Précédent
            </span>
            <span className="card-nav-title" id="fiche-precedente" aria-hidden="true">
              {previous.title}
            </span>
          </button>
          <button type="button" aria-describedby="fiche-suivante" onClick={() => selectEvent(next.id)}>
            <span className="card-nav-way">
              Suivant <Icon name="arrow" size={18} />
            </span>
            <span className="card-nav-title" id="fiche-suivante" aria-hidden="true">
              {next.title}
            </span>
          </button>
        </nav>
      </div>
      <p className="visually-hidden" role="status">
        {leaving ? '' : `Fiche : ${event.title}`}
      </p>
    </aside>
  );
}
