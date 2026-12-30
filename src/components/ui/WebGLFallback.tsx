import { getEventsOfMonth } from '../../data/events';
import { MONTHS, YEAR } from '../../data/months';
import { EventContent } from '../events/EventContent';

const MESSAGES = {
  unsupported: {
    text: 'Votre navigateur ne peut pas afficher le paysage en 3D. Voici la même année, à lire mois par mois.',
    advice:
      'Pour voir le paysage, activez l’accélération matérielle dans les réglages du navigateur, ou ouvrez cette page dans une version récente de Chrome, Edge, Firefox ou Safari.',
  },
  failed: {
    text: 'Le paysage en 3D n’a pas pu s’afficher. Voici la même année, à lire mois par mois.',
    advice: 'Une coupure de réseau ou un manque de mémoire peut en être la cause.',
  },
};

/** Sans WebGL (navigateur ancien, accélération coupée) ou si le monde échoue, l'année se lit comme un petit livre. */
export function WebGLFallback({ reason }: { reason: keyof typeof MESSAGES }) {
  const { text, advice } = MESSAGES[reason];
  return (
    <main className="fallback">
      <header>
        <h1 className="home-title">
          IDENA <span>{YEAR}</span>
        </h1>
        <p className="fallback-text">{text}</p>
        <p className="fallback-advice">{advice}</p>
        <button type="button" className="paper fallback-retry" onClick={() => window.location.reload()}>
          Réessayer
        </button>
      </header>
      <ol className="fallback-months">
        {MONTHS.filter(({ month }) => getEventsOfMonth(month).length > 0).map(({ month, name, place }) => (
          <li key={month}>
            <h2>
              {name} <span>{place}</span>
            </h2>
            {getEventsOfMonth(month).map((event) => (
              <details key={event.id} className="paper fallback-event">
                <summary>
                  <strong>{event.title}</strong>
                  <span>{event.shortDescription}</span>
                </summary>
                <EventContent event={event} />
              </details>
            ))}
          </li>
        ))}
      </ol>
    </main>
  );
}
