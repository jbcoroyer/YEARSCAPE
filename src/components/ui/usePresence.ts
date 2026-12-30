import { useEffect, useState } from 'react';

interface Presence<T> {
  /** Dernière valeur non nulle, conservée le temps de la sortie. */
  shown: T | null;
  leaving: boolean;
}

/** Garde un élément affiché pendant `exitMs` après la disparition de sa valeur, pour animer sa sortie. */
export function usePresence<T>(value: T | null, exitMs: number): Presence<T> {
  const [shown, setShown] = useState(value);
  if (value !== null && value !== shown) setShown(value);

  useEffect(() => {
    if (value !== null || shown === null) return;
    const timer = window.setTimeout(() => setShown(null), exitMs);
    return () => window.clearTimeout(timer);
  }, [value, shown, exitMs]);

  return { shown: value ?? shown, leaving: value === null && shown !== null };
}
