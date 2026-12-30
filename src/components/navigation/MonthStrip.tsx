import { useEffect, useRef, type CSSProperties } from 'react';
import { getEventDate } from '../../data/eventLabels';
import { getEvent, getEventsOfMonth } from '../../data/events';
import { getMonth, MONTHS } from '../../data/months';
import { useAppStore } from '../../store/appStore';
import { prefersReducedMotion } from '../ui/useMediaQuery';

const COUNTS = MONTHS.map(({ month }) => getEventsOfMonth(month).length);

const describe = (month: number): string => {
  const { name, place } = getMonth(month);
  const count = COUNTS[month - 1] ?? 0;
  return `${name}, ${place.toLowerCase()}, ${count === 0 ? 'aucun événement' : count === 1 ? '1 événement' : `${count} événements`}`;
};

/** La route de l'année, à plat : un trait, douze repères, et une marque brique par événement. */
export function MonthStrip() {
  const visited = useAppStore((state) => state.currentMonth);
  const selectedMonth = useAppStore((state) => getEvent(state.selectedEventId)?.month ?? null);
  const active = selectedMonth ?? visited;
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const strip = list.current;
    const item = active === null ? null : strip?.children[active - 1];
    if (!strip || !(item instanceof HTMLElement) || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({
      left: item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [active]);

  return (
    <nav className="months" aria-label="Les douze mois">
      <div className="paper">
        <ol className="months-list" ref={list}>
          {MONTHS.map(({ month, short }) => (
            <li key={month}>
              <button
                type="button"
                className="month"
                data-month={month}
                aria-label={describe(month)}
                aria-current={active === month ? 'location' : undefined}
                onClick={() => useAppStore.getState().goToMonth(month)}
              >
                <span className="month-name">{short}</span>
                <span className="month-marks" aria-hidden="true">
                  {Array.from({ length: COUNTS[month - 1] ?? 0 }, (_, index) => (
                    <i key={index} />
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {active !== null && <MonthSlip month={active} hidden={selectedMonth !== null} />}
    </nav>
  );
}

/** Languette sous la frise : où l'on est, et ce qu'on peut y découvrir. */
function MonthSlip({ month, hidden }: { month: number; hidden: boolean }) {
  const aerial = useAppStore((state) => state.mode === 'aerial');
  const { selectEvent, hoverEvent } = useAppStore.getState();
  const { name, place } = getMonth(month);
  // La languette reste dans la page quand une fiche est ouverte : le focus peut y revenir.
  return (
    <div className="paper slip" hidden={hidden} style={{ '--at': (month - 0.5) / 12 } as CSSProperties}>
      <p className="slip-place">
        <strong>{name}</strong> {place}
      </p>
      {aerial && (
        <ul>
          {getEventsOfMonth(month).map((event) => (
            <li key={event.id}>
              <button
                type="button"
                className="slip-event"
                onClick={() => selectEvent(event.id)}
                onPointerEnter={() => hoverEvent(event.id)}
                onPointerLeave={() => hoverEvent(null)}
                onFocus={() => hoverEvent(event.id)}
                onBlur={() => hoverEvent(null)}
              >
                <span className="slip-title">{event.title}</span>
                <span className="slip-date">{getEventDate(event).label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
