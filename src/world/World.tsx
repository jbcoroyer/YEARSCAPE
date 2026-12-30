import { useState } from 'react';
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

function prepareWorld(): true {
  const obstacles = [...buildingObstacles(), ...eventObstacles(), ...propObstacles(), ...natureObstacles()];
  setObstacles(obstacles);
  bakeGroundField(obstacles);
  if (import.meta.env.DEV) {
    exposeDebug();
    validateEvents(EVENTS, isBuildable).forEach((problem) => console.warn(problem));
  }
  return true;
}

export function World() {
  useState(prepareWorld);
  return (
    <>
      <Terrain />
      <Nature />
      <Buildings />
      <Props />
      <EventLandmarks />
      <Traveler />
    </>
  );
}
