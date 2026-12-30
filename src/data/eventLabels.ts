import type { EventShare, EventStatus, YearEvent } from '../types';

export const STATUS_LABELS: Record<EventStatus, string> = {
  done: 'Réalisé en 2026',
  ongoing: 'En cours',
  planned2027: 'Préparé pour 2027',
  unconfirmed: 'À confirmer',
};

export const SHARE_LABELS: Record<EventShare, string> = {
  personal: 'Réalisation personnelle',
  collective: 'Réalisation collective',
  contribution: 'Contribution',
};

const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * Seule façon d'afficher la date d'un événement. `dateTime` alimente la balise
 * `<time>` ; il est absent quand seule une période est connue, pour ne jamais
 * annoncer une fausse date précise.
 */
export function getEventDate(event: YearEvent): { label: string; dateTime?: string } {
  if (event.period) return { label: event.period };
  return { label: DATE_FORMAT.format(new Date(`${event.date}T00:00:00Z`)), dateTime: event.date };
}
