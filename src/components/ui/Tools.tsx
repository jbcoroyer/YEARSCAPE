import { useAppStore } from '../../store/appStore';
import { Icon, type IconName } from './Icon';

const NUDGES: { label: string; icon: IconName; nudge: { zoom?: number; yaw?: number } }[] = [
  { label: 'Tourner vers la gauche', icon: 'turnLeft', nudge: { yaw: -1 } },
  { label: 'Tourner vers la droite', icon: 'turnRight', nudge: { yaw: 1 } },
  { label: 'Prendre du recul', icon: 'minus', nudge: { zoom: -1 } },
  { label: 'Approcher', icon: 'plus', nudge: { zoom: 1 } },
];

export function Tools() {
  const { nudgeCamera, goToOverview, setHelpOpen } = useAppStore.getState();
  return (
    <div className="tools">
      <div className="paper tool-group camera-tools" role="group" aria-label="Cadrage">
        {NUDGES.map(({ label, icon, nudge }) => (
          <button key={icon} type="button" className="tool" aria-label={label} title={label} onClick={() => nudgeCamera(nudge)}>
            <Icon name={icon} size={20} />
          </button>
        ))}
      </div>
      <div className="paper tool-group">
        <button type="button" className="tool tool-overview" onClick={goToOverview}>
          <Icon name="overview" />
          <span>Vue générale</span>
        </button>
        <button
          type="button"
          className="tool tool-help"
          aria-label="Aide"
          aria-haspopup="dialog"
          title="Aide"
          onClick={() => setHelpOpen(true)}
        >
          ?
        </button>
      </div>
    </div>
  );
}
