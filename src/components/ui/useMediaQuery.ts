import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Vrai sur un appareil tactile, et dès le premier toucher sur un ordinateur hybride. */
export function useTouchInput(): boolean {
  const coarse = useMediaQuery('(pointer: coarse)');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (coarse || touched) return;
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === 'touch') setTouched(true);
    };
    window.addEventListener('pointerdown', onPointer);
    return () => window.removeEventListener('pointerdown', onPointer);
  }, [coarse, touched]);

  return coarse || touched;
}

export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
