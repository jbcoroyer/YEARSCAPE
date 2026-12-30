import type { YearEvent } from '../types';

/** Signale les erreurs de saisie courantes. Renvoie des messages lisibles, sans rien bloquer. */
export function validateEvents(
  events: YearEvent[],
  isBuildable: (x: number, z: number) => boolean,
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();

  for (const event of events) {
    const where = `Événement « ${event.id} »`;
    if (seen.has(event.id)) problems.push(`${where} : identifiant déjà utilisé.`);
    seen.add(event.id);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || Number.isNaN(Date.parse(event.date))) {
      problems.push(`${where} : date « ${event.date} » invalide, format attendu AAAA-MM-JJ.`);
    } else if (Number(event.date.slice(5, 7)) !== event.month) {
      problems.push(`${where} : le mois ${event.month} ne correspond pas à la date ${event.date}.`);
    }
    if (event.period !== undefined && event.period.trim() === '') {
      problems.push(`${where} : période vide. Retirez le champ, ou écrivez la période à afficher.`);
    }
    if (!isBuildable(event.positionX, event.positionZ)) {
      problems.push(
        `${where} : la position (${event.positionX}, ${event.positionZ}) tombe dans l'eau, sur la route ou hors du territoire.`,
      );
    }
  }

  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i]!;
      const b = events[j]!;
      if (Math.hypot(a.positionX - b.positionX, a.positionZ - b.positionZ) < 10) {
        problems.push(`Événements « ${a.id} » et « ${b.id} » : maquettes trop proches (moins de 10 unités).`);
      }
    }
  }
  return problems;
}
