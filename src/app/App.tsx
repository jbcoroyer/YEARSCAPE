import { lazy, memo, Suspense } from 'react';
import { EventCard } from '../components/events/EventCard';
import { Hud } from '../components/ui/Hud';
import { WebGLFallback } from '../components/ui/WebGLFallback';
import { useWebGLSupport } from '../hooks/useWebGLSupport';
import { useAppStore } from '../store/appStore';
import { HomeScreen } from './HomeScreen';
import { SceneBoundary } from './SceneBoundary';

const Scene = lazy(() => import('../world/Scene'));

const World = memo(function World() {
  return (
    <Suspense fallback={null}>
      <Scene />
    </Suspense>
  );
});

export function App() {
  const supported = useWebGLSupport();
  if (!supported) return <WebGLFallback reason="unsupported" />;
  return (
    <SceneBoundary fallback={<WebGLFallback reason="failed" />}>
      <Experience />
    </SceneBoundary>
  );
}

function Experience() {
  const exploring = useAppStore((state) => state.phase === 'explore');
  const mode = useAppStore((state) => state.mode);
  const cardOpen = useAppStore((state) => state.selectedEventId !== null);
  return (
    <main className="app" data-mode={mode} data-card={cardOpen ? 'open' : 'closed'}>
      <World />
      {exploring && <EventCard />}
      {exploring && <Hud />}
      <HomeScreen />
    </main>
  );
}
