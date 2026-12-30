import { lazy, Suspense } from 'react';
import { HomeScreen } from './HomeScreen';
import { EventCard } from '../components/events/EventCard';
import { WebGLFallback } from '../components/ui/WebGLFallback';
import { Hud } from '../components/ui/Hud';
import { useWebGLSupport } from '../hooks/useWebGLSupport';
import { useAppStore } from '../store/appStore';

const Scene = lazy(() => import('../world/Scene'));

export function App() {
  const phase = useAppStore((state) => state.phase);
  const supported = useWebGLSupport();
  if (!supported) return <WebGLFallback />;
  return (
    <>
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
      {phase === 'home' ? <HomeScreen /> : <Hud />}
      {phase === 'explore' && <EventCard />}
    </>
  );
}
