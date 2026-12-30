import type { ViewMode } from '../../types';
import { useAppStore } from '../../store/appStore';
import { Icon, type IconName } from './Icon';

const MODES: { mode: ViewMode; label: string; icon: IconName }[] = [
  { mode: 'aerial', label: 'Maquette', icon: 'model' },
  { mode: 'walk', label: 'Promenade', icon: 'walk' },
];

export function ModeSwitch() {
  const current = useAppStore((state) => state.mode);
  return (
    <div className="modes" role="group" aria-label="Mode d’exploration">
      {MODES.map(({ mode, label, icon }) => (
        <button
          key={mode}
          type="button"
          className="paper mode"
          aria-pressed={current === mode}
          aria-disabled={current === mode}
          onClick={() => useAppStore.getState().setMode(mode)}
        >
          <Icon name={icon} />
          {label}
        </button>
      ))}
    </div>
  );
}
