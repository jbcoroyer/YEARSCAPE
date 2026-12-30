import { useEffect, useState } from 'react';

function detectWebGL(): boolean {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

/** Supposé vrai jusqu'au test, lancé après le premier affichage : créer un contexte peut figer la page. */
export function useWebGLSupport(): boolean {
  const [supported, setSupported] = useState(() => typeof WebGL2RenderingContext !== 'undefined');

  useEffect(() => {
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => setSupported(detectWebGL()));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);

  return supported;
}
