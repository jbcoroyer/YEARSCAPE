import { MONTHS } from '../../data/months';
import { useAppStore } from '../../store/appStore';

/** PROVISOIRE : toutes les actions sont branchées, sans mise en forme. */
export function Hud() {
  const mode = useAppStore((state) => state.mode);
  const currentMonth = useAppStore((state) => state.currentMonth);
  const { toggleMode, goToOverview, goToMonth } = useAppStore.getState();
  return (
    <nav className="hud" aria-label="Navigation">
      <button type="button" onClick={toggleMode}>
        {mode === 'aerial' ? 'Se promener' : 'Prendre de la hauteur'}
      </button>
      <button type="button" onClick={goToOverview}>Vue générale</button>
      {MONTHS.map((sector) => (
        <button
          key={sector.month}
          type="button"
          aria-label={sector.name}
          aria-current={currentMonth === sector.month}
          onClick={() => goToMonth(sector.month)}
        >
          {sector.short}
        </button>
      ))}
    </nav>
  );
}
