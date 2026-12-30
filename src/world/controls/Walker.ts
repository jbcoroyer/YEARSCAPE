import { canStep, groundHeight } from '../../lib/geography';
import { angleDelta, clamp, damp, dampAngle } from '../../lib/math';
import { obstacleAt } from '../../lib/obstacles';
import { runtime } from '../../lib/runtime';

export const BODY_RADIUS = 0.4;
const WALK_SPEED = 6;
const RUN_SPEED = 10;
const STRIDE = 0.12;
const SHOULDER_ROOM = 0.32;
/** Écarts essayés pour longer ce qui bloque, du plus petit au plus grand. */
const DEFLECTIONS = [0.2, 0.42, 0.65, 0.9, 1.15, 1.38];

export interface WalkInput {
  /** Vers la droite de l'écran, puis vers le fond, dans [-1, 1]. */
  x: number;
  y: number;
  run: boolean;
}

function isOpen(fromX: number, fromZ: number, toX: number, toZ: number, dirX: number, dirZ: number): boolean {
  const obstacle = obstacleAt(toX, toZ, BODY_RADIUS);
  // Un visiteur posé contre un obstacle peut toujours s'en éloigner.
  if (obstacle && Math.hypot(obstacle.x - toX, obstacle.z - toZ) <= Math.hypot(obstacle.x - fromX, obstacle.z - fromZ)) return false;
  return (
    canStep(fromX, fromZ, toX, toZ) &&
    canStep(toX, toZ, toX + dirX * SHOULDER_ROOM, toZ + dirZ * SHOULDER_ROOM) &&
    keepsRoom(fromX, fromZ, toX, toZ, -dirZ, dirX) &&
    keepsRoom(fromX, fromZ, toX, toZ, dirZ, -dirX)
  );
}

/** Place libre sur le côté avant une paroi ou un vide, au plus `SHOULDER_ROOM`. */
function roomBeside(x: number, z: number, dirX: number, dirZ: number): number {
  for (let room = SHOULDER_ROOM; room > 0.01; room -= SHOULDER_ROOM / 4) {
    if (canStep(x, z, x + dirX * room, z + dirZ * room)) return room;
  }
  return 0;
}

/** Longer une paroi est permis, s'en rapprocher encore non : l'épaule n'entre jamais dans le papier. */
function keepsRoom(fromX: number, fromZ: number, toX: number, toZ: number, dirX: number, dirZ: number): boolean {
  const room = roomBeside(toX, toZ, dirX, dirZ);
  return room >= SHOULDER_ROOM || room >= roomBeside(fromX, fromZ, dirX, dirZ);
}

/** Déplacement du visiteur : vitesse lissée, relief suivi, glissement le long des obstacles. */
export class Walker {
  private vx = 0;
  private vz = 0;
  private side = 1;
  /** Direction réellement suivie, lissée : le cap ne répond pas aux à-coups d'une paroi irrégulière. */
  private courseX = 0;
  private courseZ = 0;

  stop(): void {
    this.vx = this.vz = this.courseX = this.courseZ = 0;
    runtime.player.speed = 0;
  }

  /** `yaw` est l'azimut de la caméra. Rend vrai tant que le visiteur bouge. */
  update(dt: number, input: WalkInput, yaw: number): boolean {
    const { player } = runtime;
    const amount = Math.min(1, Math.hypot(input.x, input.y));
    const active = amount > 0.08;
    const pace = active ? (input.run ? RUN_SPEED : WALK_SPEED) : 0;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const goalX = (cos * input.x - sin * input.y) * pace;
    const goalZ = (-sin * input.x - cos * input.y) * pace;
    const grip = active ? 9 : 14;
    this.vx = damp(this.vx, goalX, grip, dt);
    this.vz = damp(this.vz, goalZ, grip, dt);
    if (!active && Math.hypot(this.vx, this.vz) < 0.15) this.vx = this.vz = 0;

    const speed = Math.hypot(this.vx, this.vz);
    const { x, z } = player;
    const steps = Math.ceil((speed * dt) / STRIDE);
    for (let i = 0; i < steps; i++) if (!this.step((speed * dt) / steps, this.vx / speed, this.vz / speed)) break;
    const movedX = player.x - x;
    const movedZ = player.z - z;
    const moved = Math.hypot(movedX, movedZ) / dt;

    if (moved > 0.3) {
      const slides = moved < speed * 0.97;
      this.courseX = damp(this.courseX, movedX / dt, slides ? 9 : 24, dt);
      this.courseZ = damp(this.courseZ, movedZ / dt, slides ? 9 : 24, dt);
      player.heading = dampAngle(player.heading, Math.atan2(this.courseX, this.courseZ), slides ? 10 : 18, dt);
      // Longer un mur use la vitesse : on repart dans la direction réellement suivie.
      if (slides) {
        this.vx = movedX / dt;
        this.vz = movedZ / dt;
      }
    } else if (active) {
      this.courseX = this.courseZ = 0;
      player.heading = dampAngle(player.heading, Math.atan2(goalX, goalZ), 18, dt);
      if (speed > 1) this.vx = this.vz = 0;
    }
    const facing = active ? Math.abs(angleDelta(player.heading, moved > 0.3 ? Math.atan2(movedX, movedZ) : Math.atan2(goalX, goalZ))) : 0;

    player.speed = damp(player.speed, moved, 14, dt);
    if (player.speed < 0.02 && moved === 0) player.speed = 0;
    const ground = this.footing(moved > 0.3 ? movedX / (moved * dt) : 0, moved > 0.3 ? movedZ / (moved * dt) : 0);
    player.y = damp(player.y, ground, 20, dt);
    if (Math.abs(player.y - ground) < 0.002) player.y = ground;
    return player.speed > 0 || player.y !== ground || facing > 0.02;
  }

  /** Le pied se lève juste avant la marche, au lieu de la traverser. */
  private footing(dirX: number, dirZ: number): number {
    const { x, z } = runtime.player;
    const here = groundHeight(x, z);
    if (dirX === 0 && dirZ === 0) return here;
    const next = groundHeight(x + dirX * 0.3, z + dirZ * 0.3);
    return here + clamp(next - here, 0, next - here > 0.8 ? 0 : 0.8);
  }

  private step(length: number, dirX: number, dirZ: number): boolean {
    const { player } = runtime;
    const attempt = (angle: number, commit: boolean): boolean => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const ux = dirX * cos + dirZ * sin;
      const uz = dirZ * cos - dirX * sin;
      const x = player.x + ux * length * cos;
      const z = player.z + uz * length * cos;
      if (!isOpen(player.x, player.z, x, z, ux, uz)) return false;
      if (commit) {
        player.x = x;
        player.z = z;
      }
      return true;
    };
    if (attempt(0, true)) return true;
    let blocked = 0;
    for (const angle of DEFLECTIONS) {
      for (const side of [this.side, -this.side]) {
        if (!attempt(angle * side, false)) continue;
        // Affiner l'écart : des paliers fixes feraient osciller le cap le long d'une paroi.
        let low = blocked;
        let high = angle;
        for (let i = 0; i < 4; i++) {
          const middle = (low + high) / 2;
          if (attempt(middle * side, false)) high = middle;
          else low = middle;
        }
        this.side = side;
        return attempt(high * side, true);
      }
      blocked = angle;
    }
    return false;
  }
}
