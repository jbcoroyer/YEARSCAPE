import { lazy, Suspense, useEffect, useRef } from 'react';
import { YEAR } from '../../data/months';
import { useAppStore } from '../../store/appStore';
import { HoverLabel } from '../events/HoverLabel';
import { NearbyPrompt } from '../events/NearbyPrompt';
import { MonthStrip } from '../navigation/MonthStrip';
import { AERIAL, WALK } from './commands';
import { HelpDialog } from './HelpDialog';
import { ModeSwitch } from './ModeSwitch';
import { Tools } from './Tools';
import { useTouchInput } from './useMediaQuery';

const Joystick = lazy(() => import('./Joystick'));

export function Hud() {
  const mode = useAppStore((state) => state.mode);
  const touch = useTouchInput();
  const root = useRef<HTMLDivElement>(null);

  // Le bouton d'accueil vient de disparaître : la tabulation repart du début de l'interface.
  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  const { hint } = (mode === 'walk' ? WALK : AERIAL)[touch ? 'touch' : 'pointer'];
  return (
    <div className="hud" ref={root} tabIndex={-1} role="group" aria-label={`Exploration de l’année ${YEAR}`}>
      <h1 className="paper brand">
        IDENA <span>{YEAR}</span>
      </h1>
      <ModeSwitch />
      <MonthStrip />
      <Tools />
      <p className="paper hint" key={`${mode}-${touch}`}>
        {hint}
      </p>
      <NearbyPrompt touch={touch} />
      {touch && mode === 'walk' && (
        <Suspense fallback={null}>
          <Joystick />
        </Suspense>
      )}
      {!touch && <HoverLabel />}
      <HelpDialog touch={touch} />
    </div>
  );
}
