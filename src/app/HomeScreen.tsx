import { useEffect, useState, type CSSProperties } from 'react';
import { Icon } from '../components/ui/Icon';
import { usePresence } from '../components/ui/usePresence';
import { MONTHS, YEAR } from '../data/months';
import { useAppStore } from '../store/appStore';

const VEIL_MS = 1600;

/** Le monde est déjà là, sous un voile de papier. Entrer, c'est lever le voile. */
export function HomeScreen() {
  const atHome = useAppStore((state) => state.phase === 'home');
  const ready = useAppStore((state) => state.sceneReady);
  const [asked, setAsked] = useState(false);
  const { shown, leaving } = usePresence(atHome ? 'home' : null, VEIL_MS);

  useEffect(() => {
    if (!asked || !ready) return;
    setAsked(false);
    useAppStore.getState().startExploring();
  }, [asked, ready]);

  if (!shown) return null;
  return (
    <section className="home" data-leaving={leaving || undefined} inert={leaving}>
      <div className="home-text">
        <h1 className="home-title">
          IDENA <span>{YEAR}</span>
        </h1>
        <p className="home-promise">Une année à parcourir.</p>
        <button type="button" className="paper home-enter" onClick={() => setAsked(true)} aria-disabled={asked} data-asked={asked || undefined}>
          Explorer le paysage
          <Icon name="arrow" />
        </button>
        <div className="home-wait" data-ready={ready || undefined}>
          <span className="home-road" aria-hidden="true">
            {MONTHS.map(({ month }) => (
              <i key={month} style={{ '--step': month } as CSSProperties} />
            ))}
          </span>
          <p role="status">
            {ready ? '' : asked ? 'Encore un instant, vous entrez dès qu’il est prêt.' : 'Le paysage se déplie…'}
          </p>
        </div>
      </div>
    </section>
  );
}
