import type { ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import { MONTH_SIGNS } from '../../lib/geography';
import { PAPER } from '../../lib/palette';
import { PaperBuilder } from '../../lib/paperBuilder';
import { paper } from '../../lib/paperMaterial';
import { useAppStore } from '../../store/appStore';

/** PROVISOIRE : bornes des mois sans texte, déjà cliquables. */
export function Props() {
  const geometry = useMemo(
    () => new PaperBuilder().box(1.5, 2.6, 0.3, PAPER.ivoire).build(),
    [],
  );
  return MONTH_SIGNS.map((sign) => (
    <mesh
      key={sign.month}
      position={[sign.x, sign.y, sign.z]}
      geometry={geometry}
      material={paper.solid}
      rotation-y={sign.rotation}
      castShadow
      onClick={(event: ThreeEvent<MouseEvent>) => {
        if (event.delta > 6) return;
        event.stopPropagation();
        useAppStore.getState().goToMonth(sign.month);
      }}
    />
  ));
}
