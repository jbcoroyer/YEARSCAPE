import { useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { EVENTS } from '../data/events';
import { validateEvents } from '../data/validateEvents';
import { isBuildable } from '../lib/geography';
import { exposeDebug } from '../lib/debug';
import { bakeGroundField } from '../lib/groundField';
import { setObstacles } from '../lib/obstacles';
import { buildingObstacles } from './buildings/obstacles';
import { Buildings } from './buildings/Buildings';
import { Traveler } from './character/Traveler';
import { eventObstacles } from './events/obstacles';
import { EventLandmarks } from './events/EventLandmarks';
import { natureObstacles } from './nature/obstacles';
import { Nature } from './nature/Nature';
import { propObstacles } from './props/obstacles';
import { Props } from './props/Props';
import { Terrain } from './terrain/Terrain';

function placeObstacles(): true {
  const obstacles = [...buildingObstacles(), ...eventObstacles(), ...propObstacles(), ...natureObstacles()];
  setObstacles(obstacles);
  bakeGroundField(obstacles);
  if (import.meta.env.DEV) {
    validateEvents(EVENTS, isBuildable).forEach((problem) => console.warn(problem));
  }
  return true;
}

const SCENERY = [Terrain, Nature, Buildings, Props, EventLandmarks, Traveler];

/**
 * Monte le décor un domaine à la fois, en rendant la main au navigateur entre
 * chacun : l'accueil reste fluide. `onBuilt` signale que tout est en place.
 */
export function World({ onBuilt }: { onBuilt: () => void }) {
  useState(placeObstacles);
  const [mounted, setMounted] = useState(0);
  const renderer = useThree((state) => state.gl);

  useEffect(() => {
    if (import.meta.env.DEV) exposeDebug(renderer);
  }, [renderer]);

  useEffect(() => {
    if (mounted === SCENERY.length) {
      onBuilt();
      return;
    }
    const timer = setTimeout(() => setMounted(mounted + 1));
    return () => clearTimeout(timer);
  }, [mounted, onBuilt]);

  return SCENERY.slice(0, mounted).map((Part, i) => <Part key={i} />);
}
