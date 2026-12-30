import { getEventDate, SHARE_LABELS, STATUS_LABELS } from '../../data/eventLabels';
import type { YearEvent } from '../../types';
import { Icon } from '../ui/Icon';
import { EventVignette } from './EventVignette';
import { mediaUrl, PhotoGallery } from './PhotoGallery';

const paragraphs = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

function Prose({ text }: { text: string }) {
  return paragraphs(text).map((part, index) => <p key={index}>{part}</p>);
}

/** Tout ce qu'une fiche peut contenir, du titre aux témoignages. Chaque partie absente disparaît sans laisser de vide. */
export function EventContent({ event, titleId }: { event: YearEvent; titleId?: string }) {
  const { label, dateTime } = getEventDate(event);
  const { images = [], videos = [], figures = [], anecdotes = [], testimonials = [], tags = [] } = event;
  const structured = Boolean(event.context || event.contribution || event.outcome);
  return (
    <article className="event">
      <div className="event-heading">
        <p className="event-date">{dateTime ? <time dateTime={dateTime}>{label}</time> : label}</p>
        {event.isExample && <p className="event-example">Exemple à remplacer</p>}
      </div>
      <h2 id={titleId}>{event.title}</h2>
      {(event.status || event.share) && (
        <ul className="event-facts" aria-label="Statut et part">
          {event.status && (
            <li>
              <Icon name={event.status} /> {STATUS_LABELS[event.status]}
            </li>
          )}
          {event.share && (
            <li>
              <Icon name={event.share} /> {SHARE_LABELS[event.share]}
            </li>
          )}
        </ul>
      )}
      {images.length > 0 ? <PhotoGallery images={images} /> : <EventVignette event={event} />}
      <p className="event-lead">{event.shortDescription}</p>

      {event.context && (
        <section>
          <h3>Contexte</h3>
          <Prose text={event.context} />
        </section>
      )}
      {event.contribution && (
        <section className="event-contribution">
          <h3>Ma contribution</h3>
          <Prose text={event.contribution} />
        </section>
      )}
      {event.outcome && (
        <section>
          <h3>Résultat</h3>
          <Prose text={event.outcome} />
        </section>
      )}
      {event.description && (
        <section>
          {structured && <h3>L’histoire</h3>}
          <Prose text={event.description} />
        </section>
      )}
      {figures.length > 0 && (
        <dl className="event-figures">
          {figures.map((figure) => (
            <div key={figure.label}>
              <dt>{figure.label}</dt>
              <dd>{figure.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {videos.map((video) => (
        <figure key={video.src} className="event-video">
          <video controls playsInline preload="metadata" src={mediaUrl(video.src)} aria-label={video.alt} />
          <figcaption>{video.alt}</figcaption>
        </figure>
      ))}
      {anecdotes.length > 0 && (
        <aside className="event-anecdotes">
          <h3>{anecdotes.length > 1 ? 'Anecdotes' : 'Anecdote'}</h3>
          {anecdotes.map((anecdote) => (
            <p key={anecdote}>{anecdote}</p>
          ))}
        </aside>
      )}
      {testimonials.map(({ quote, author, role }) => (
        <figure key={quote} className="event-quote">
          <blockquote>{`«\u00a0${quote}\u00a0»`}</blockquote>
          <figcaption>
            {author}
            {role && <span>, {role}</span>}
          </figcaption>
        </figure>
      ))}
      {tags.length > 0 && (
        <p className="event-tags">
          <span className="visually-hidden">Mots-clés : </span>
          {tags.join(', ')}
        </p>
      )}
    </article>
  );
}
