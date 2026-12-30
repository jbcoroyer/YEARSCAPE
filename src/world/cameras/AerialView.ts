import { smoothHeight } from '../../lib/geography';
import { clamp, damp, smoothstep } from '../../lib/math';
import type { Framing } from './framing';
import { groundUnder, minimumJerk, type Orbit } from './orbit';
import { AERIAL } from './settings';

const KEYS = ['x', 'z', 'distance', 'yaw', 'pitch'] as const;
const still = (): Framing => ({ x: 0, z: 0, distance: 0, yaw: 0, pitch: 0 });

const SOFT = 11;
const DIRECT = 22;
const GLIDE = 0.32;
/** Espace gardé au-dessus du relief sous la caméra : la cime d'un arbre. */
const HEADROOM = 12;

interface Flight {
  from: Framing;
  to: Framing;
  velocity: Framing;
  duration: number;
  elapsed: number;
  /** Recul supplémentaire au milieu des longs trajets, en logarithme de distance. */
  arc: number;
}

/**
 * Vue maquette. L'utilisateur déplace un objectif, la caméra le rejoint en
 * douceur ; un cadrage animé prend le relais et rend la main au moindre geste.
 */
export class AerialView {
  readonly pose: Framing = still();
  readonly orbit: Orbit = { x: 0, y: 0, z: 0, distance: 455, yaw: 0, pitch: 0.6 };
  /** Distance de la vue générale : borne le recul et recentre la carte quand on s'éloigne. */
  overviewDistance = 455;
  private readonly goal: Framing = still();
  private readonly velocity: Framing = still();
  private readonly glide: Framing = still();
  private flight: Flight | null = null;
  private stiffness = SOFT;
  private height = 0;

  get flying(): boolean {
    return this.flight !== null;
  }

  place(framing: Framing): void {
    this.flight = null;
    Object.assign(this.pose, framing);
    Object.assign(this.goal, framing);
    Object.assign(this.velocity, still());
    Object.assign(this.glide, still());
    this.height = this.focusHeight();
    this.writeOrbit();
  }

  flyTo(framing: Framing, seconds: number): void {
    const { pose, velocity } = this;
    const travel = Math.hypot(framing.x - pose.x, framing.z - pose.z);
    const wide = Math.max(pose.distance, framing.distance);
    const arc = Math.max(0, Math.min(0.5 * Math.log(1 + travel / (wide * 1.2)), Math.log(this.overviewDistance / wide)));
    this.flight = {
      from: { ...pose, distance: Math.log(pose.distance) },
      to: { ...framing, distance: Math.log(framing.distance) },
      velocity: { ...velocity, distance: velocity.distance / pose.distance },
      duration: seconds + 0.6 * smoothstep(120, 320, travel),
      elapsed: 0,
      arc,
    };
    Object.assign(this.glide, still());
  }

  /** Rend la main sans à-coup : la caméra finit sur son élan. */
  interrupt(): void {
    if (!this.flight) return;
    this.flight = null;
    this.stiffness = SOFT;
    for (const key of KEYS) this.goal[key] = this.pose[key] + this.velocity[key] / SOFT;
    this.limit();
  }

  /** Arrête l'élan laissé par le geste précédent. */
  hold(): void {
    this.interrupt();
    Object.assign(this.glide, still());
  }

  release(glide: Partial<Framing>): void {
    const top = this.goal.distance * 2.2;
    const speed = Math.hypot(glide.x ?? 0, glide.z ?? 0);
    const scale = speed > top ? top / speed : 1;
    this.glide.x = (glide.x ?? 0) * scale;
    this.glide.z = (glide.z ?? 0) * scale;
    this.glide.yaw = clamp(glide.yaw ?? 0, -2.5, 2.5);
    this.glide.pitch = clamp(glide.pitch ?? 0, -1.5, 1.5);
    // La caméra, plus souple dès qu'on la lâche, garde la vitesse qu'elle avait sous le doigt.
    for (const key of KEYS) this.goal[key] = this.pose[key] + (this.goal[key] - this.pose[key]) * (this.stiffness / SOFT);
    this.stiffness = SOFT;
  }

  pointAt(ndcX: number, ndcY: number, aspect: number): { x: number; z: number } {
    return groundUnder({ ...this.goal, y: this.height }, ndcX, ndcY, aspect);
  }

  /** Déplace la carte pour que `point` se trouve sous le pointeur. Rend le point réellement tenu. */
  carry(point: { x: number; z: number }, ndcX: number, ndcY: number, aspect: number): { x: number; z: number } {
    this.stiffness = DIRECT;
    const under = this.pointAt(ndcX, ndcY, aspect);
    this.goal.x += point.x - under.x;
    this.goal.z += point.z - under.z;
    return this.limit() ? this.pointAt(ndcX, ndcY, aspect) : point;
  }

  turn(yaw: number, pitch: number, direct = true): void {
    this.stiffness = direct ? DIRECT : SOFT;
    this.goal.yaw += yaw;
    this.goal.pitch += pitch;
    this.limit();
  }

  /** `factor` < 1 rapproche. */
  zoom(factor: number, direct = false): void {
    this.stiffness = direct ? DIRECT : SOFT;
    this.goal.distance *= factor;
    this.limit();
  }

  /** Déplacement au clavier, dans le repère de l'écran, en unités par seconde. */
  pan(right: number, forward: number): void {
    const sin = Math.sin(this.goal.yaw);
    const cos = Math.cos(this.goal.yaw);
    this.stiffness = SOFT;
    this.goal.x += cos * right - sin * forward;
    this.goal.z += -sin * right - cos * forward;
    this.limit();
  }

  goalSnapshot(): Framing {
    return { ...this.goal };
  }

  private limit(): boolean {
    const { goal } = this;
    const { x, z } = goal;
    const farthest = Math.max(AERIAL.maxDistance, this.overviewDistance * 1.15);
    goal.distance = clamp(goal.distance, AERIAL.minDistance, farthest);
    goal.yaw = clamp(goal.yaw, -AERIAL.maxYaw, AERIAL.maxYaw);
    goal.pitch = clamp(goal.pitch, AERIAL.minPitch, AERIAL.maxPitch);
    const freedom = 1 - 0.8 * smoothstep(180, this.overviewDistance, goal.distance);
    goal.x = clamp(goal.x, -AERIAL.reachX * freedom, AERIAL.reachX * freedom);
    goal.z = clamp(goal.z, 4 - AERIAL.reachZ * freedom, 4 + AERIAL.reachZ * freedom);
    return goal.x !== x || goal.z !== z;
  }

  /** Fait avancer la vue ; rend vrai tant qu'elle bouge. */
  update(dt: number): boolean {
    const { pose, goal, velocity, glide } = this;
    const before = { ...pose };
    let moving = true;

    if (this.flight) {
      const { from, to, velocity: start, duration, arc } = this.flight;
      this.flight.elapsed += dt;
      const u = Math.min(1, this.flight.elapsed / duration);
      for (const key of KEYS) pose[key] = minimumJerk(from[key], to[key], start[key], duration, u);
      pose.distance = Math.exp(pose.distance + arc * 16 * u * u * (1 - u) * (1 - u));
      if (u === 1) {
        this.flight = null;
        this.stiffness = SOFT;
        Object.assign(goal, pose);
      }
    } else {
      const decay = Math.exp(-dt / GLIDE);
      for (const key of ['x', 'z', 'yaw', 'pitch'] as const) {
        goal[key] += glide[key] * GLIDE * (1 - decay);
        glide[key] *= decay;
      }
      this.limit();
      for (const key of KEYS) pose[key] = damp(pose[key], goal[key], this.stiffness, dt);
      const speed = Math.hypot(glide.x, glide.z) / goal.distance + Math.abs(glide.yaw) + Math.abs(glide.pitch);
      const gap =
        (Math.abs(goal.x - pose.x) + Math.abs(goal.z - pose.z) + Math.abs(goal.distance - pose.distance)) / goal.distance +
        Math.abs(goal.yaw - pose.yaw) +
        Math.abs(goal.pitch - pose.pitch);
      if (speed < 0.004 && gap < 0.0004) {
        Object.assign(pose, goal);
        Object.assign(glide, still());
        moving = false;
      }
    }

    for (const key of KEYS) velocity[key] = (pose[key] - before[key]) / dt;

    const height = this.focusHeight();
    this.height = damp(this.height, height, 5, dt);
    if (Math.abs(height - this.height) < pose.distance * 0.0001) this.height = height;
    else moving = true;
    this.writeOrbit();
    return moving;
  }

  /** Relief moyen autour de la cible, effacé avec la distance : la vue générale ne monte ni ne descend. */
  private focusHeight(): number {
    const { x, z, distance } = this.pose;
    const near = 1 - smoothstep(160, 420, distance);
    if (near === 0) return 0;
    const r = 4 + distance * 0.07;
    const mean =
      (smoothHeight(x, z) * 2 + smoothHeight(x + r, z) + smoothHeight(x - r, z) + smoothHeight(x, z + r) + smoothHeight(x, z - r)) / 6;
    return (Math.max(0, mean) + 1.5) * near;
  }

  private writeOrbit(): void {
    const { orbit, pose } = this;
    Object.assign(orbit, pose);
    orbit.y = this.height;
    // Près d'une montagne, la vue se redresse au lieu d'entrer dans le relief.
    const flat = Math.cos(pose.pitch) * pose.distance;
    const relief = smoothHeight(pose.x + Math.sin(pose.yaw) * flat, pose.z + Math.cos(pose.yaw) * flat);
    const rise = Math.min(0.95, (relief + HEADROOM - orbit.y) / pose.distance);
    orbit.pitch = Math.max(pose.pitch, Math.asin(Math.max(0, rise)));
  }
}
