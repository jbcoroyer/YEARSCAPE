import { lazy } from 'react';
import { prepareWorld } from '../lib/preparedWorld';

const Maquette = lazy(async () => {
  // Le calcul du monde et le téléchargement du moteur avancent ensemble ; la géographie n'est importée qu'ensuite.
  await Promise.all([prepareWorld(), import('@react-three/fiber')]);
  return import('./Maquette');
});

/** Point d'entrée 3D, chargé à la demande. Suspendu tant que le monde n'est pas prêt. */
export default function Scene() {
  return <Maquette />;
}
