import { YEAR } from '../data/months';
import { useAppStore } from '../store/appStore';

/** PROVISOIRE */
export function HomeScreen() {
  const ready = useAppStore((state) => state.sceneReady);
  return (
    <main className="home">
      <h1>
        IDENA <span>{YEAR}</span>
      </h1>
      <p>Une année à parcourir.</p>
      <button type="button" disabled={!ready} onClick={() => useAppStore.getState().startExploring()}>
        Explorer le paysage
      </button>
    </main>
  );
}
