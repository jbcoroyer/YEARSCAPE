import { SORTED_EVENTS } from '../../data/events';

/** PROVISOIRE */
export function WebGLFallback() {
  return (
    <main className="fallback">
      <h1>IDENA 2026</h1>
      <p>Votre navigateur ne peut pas afficher le paysage en 3D. Voici l’année sous forme de liste.</p>
      <ul>
        {SORTED_EVENTS.map((event) => (
          <li key={event.id}>
            {event.date} : {event.title}. {event.shortDescription}
          </li>
        ))}
      </ul>
    </main>
  );
}
