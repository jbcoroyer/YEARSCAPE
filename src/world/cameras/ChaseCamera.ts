import { angleDelta, clamp, damp, dampAngle, smoothstep } from '../../lib/math';
import { besideTrunks, floorAt, isRestful, openLength, rampAt, restingLength, solidLength, wallLength, type Arm } from './clearance';
import type { Orbit } from './orbit';
import { DEG, WALK } from './settings';

interface Subject {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
}

/** Inclinaisons essayées quand le recul est gêné : passer sous un feuillage, ou au-dessus d'un talus. */
const DETOURS = [0, -9 * DEG, 12 * DEG, 24 * DEG, 38 * DEG, 54 * DEG];
/** Anticipation des obstacles, en secondes : la caméra s'avance avant de les toucher. */
const FORESIGHT = 0.35;
/** En dessous de ce recul, la caméra pivote d'elle-même vers le côté dégagé. */
const ROOMY = 5;
/** Une plaque se survole : inutile de coller la caméra au visiteur pour l'éviter. */
const CLOSEST = 2.6;
const SWERVES = [0.3, 0.6, 1, 1.5];
const WALK_SPEED = 6;
const TURN = 10;
const FACE = 4.5;

/** Caméra à la troisième personne : elle suit avec un léger retard et garde toujours un recul dégagé. */
export class ChaseCamera {
  readonly orbit: Orbit = { x: 0, y: 0, z: 0, distance: 9, yaw: 0, pitch: 0.2 };
  yaw = 0;
  private pitch: number = WALK.pitch;
  private distance: number = WALK.distance;
  private reach: number = WALK.distance;
  private reachSpeed = 0;
  /** Élévation ajoutée pour passer au-dessus d'une plaque. */
  private lift = 0;
  /** Pas de côté pour contourner un tronc. */
  private readonly aside = { x: 0, z: 0 };
  private detour = 0;
  private detourGoal = 0;
  private turning = TURN;
  private sinceLook = 10;
  private sinceWalk = 10;
  private side = 1;
  private readonly goal = { yaw: 0, pitch: WALK.pitch as number, distance: WALK.distance as number };
  private readonly pivot = { x: 0, y: 0, z: 0 };

  snap(subject: Subject, yaw = subject.heading + Math.PI): void {
    this.yaw = this.goal.yaw = yaw;
    this.pitch = this.goal.pitch = WALK.pitch;
    this.distance = this.goal.distance;
    this.sinceLook = 10;
    Object.assign(this.pivot, { x: subject.x, y: subject.y, z: subject.z });
    this.detour = this.detourGoal = this.chooseDetour();
    this.reach = restingLength(this.arm(), 0.7, WALK.shortest, CLOSEST);
    this.reachSpeed = 0;
    this.aside.x = this.aside.z = 0;
    this.lift = this.liftOver(rampAt);
    this.writeOrbit();
  }

  isFarFrom(subject: Subject): boolean {
    return Math.hypot(this.pivot.x - subject.x, this.pivot.z - subject.z) > 8;
  }

  look(yaw: number, pitch: number): void {
    this.turning = 18;
    this.sinceLook = 0;
    this.goal.yaw += yaw;
    this.goal.pitch = clamp(this.goal.pitch + pitch, WALK.minPitch, WALK.maxPitch);
  }

  nudge(yaw: number, pitch: number): void {
    this.look(yaw, pitch);
    this.turning = TURN;
  }

  zoom(factor: number): void {
    this.goal.distance = clamp(this.goal.distance * factor, WALK.minDistance, WALK.maxDistance);
  }

  /** Tourne la caméra pour regarder un point, sans déplacer le visiteur. */
  face(x: number, z: number): void {
    this.goal.yaw = this.yaw + angleDelta(this.yaw, Math.atan2(this.pivot.x - x, this.pivot.z - z));
    this.turning = FACE;
    this.sinceLook = 0;
  }

  /** Fait avancer la caméra ; rend vrai tant qu'elle bouge. */
  update(dt: number, subject: Subject): boolean {
    const { pivot, goal } = this;
    this.sinceLook += dt;

    // Pendant la marche, la caméra revient derrière le visiteur. Jamais vers celui qui s'approche d'elle :
    // le sinus s'annule face à l'écran comme de dos.
    const pace = Math.min(1.3, subject.speed / WALK_SPEED);
    if (pace > 0.05) {
      const offset = angleDelta(goal.yaw + Math.PI, subject.heading);
      const patience = smoothstep(0.7, 1.9, this.sinceLook);
      goal.yaw += Math.sin(offset) * 1.05 * pace * patience * dt;
      if (this.sinceLook > 1.9) this.turning = TURN;
    }
    // Elle se décale si le visiteur est caché, jamais contre un regard que l'on vient de choisir. À l'arrêt,
    // elle n'a que deux secondes pour le faire : cernée d'arbres, elle ne doit pas chercher sans fin.
    this.sinceWalk = pace > 0.05 ? 0 : this.sinceWalk + dt;
    if (this.sinceWalk === 0 && this.sinceLook > 0.6) goal.yaw += this.swerve(ROOMY) * dt;
    else if (this.sinceWalk < 2 && this.sinceLook > 1.9) goal.yaw += this.swerve(CLOSEST) * dt;

    const before = { x: pivot.x, z: pivot.z, yaw: this.yaw };
    this.yaw = dampAngle(this.yaw, goal.yaw, this.turning, dt);
    this.pitch = damp(this.pitch, goal.pitch, this.turning, dt);
    this.distance = damp(this.distance, goal.distance, 8, dt);
    pivot.x = damp(pivot.x, subject.x, 10, dt);
    pivot.y = damp(pivot.y, subject.y, 6, dt);
    pivot.z = damp(pivot.z, subject.z, 10, dt);

    this.detourGoal = this.chooseDetour();
    this.detour = damp(this.detour, this.detourGoal, this.reach < WALK.shortest ? 7 : 4, dt);
    let comfortable = restingLength(this.arm(), 0.7, WALK.shortest, CLOSEST);
    const lead = FORESIGHT / dt;
    const next = this.arm();
    next.x += (pivot.x - before.x) * lead;
    next.z += (pivot.z - before.z) * lead;
    next.yaw += clamp((this.yaw - before.yaw) * lead, -0.6, 0.6);
    comfortable = Math.min(comfortable, Math.max(WALK.shortest, solidLength(next, 0.4)));
    comfortable = Math.max(comfortable, Math.min(CLOSEST, wallLength(this.arm(), 0.7)));
    this.followReach(comfortable, dt);
    // Dernier recours, immédiat : la caméra n'entre jamais dans un bâtiment.
    const limit = wallLength(this.arm(), 0.15);
    if (this.reach > limit) {
      this.reach = limit;
      this.reachSpeed = Math.min(0, this.reachSpeed);
    }
    const tip = this.tip();
    const aside = besideTrunks(tip.x, tip.y + this.lift, tip.z);
    this.aside.x = damp(this.aside.x, aside.x, 14, dt);
    this.aside.z = damp(this.aside.z, aside.z, 14, dt);
    // Le sol, lui, la soulève : elle passe par-dessus la plaque au lieu de sauter devant.
    const lift = this.liftOver(rampAt);
    this.lift = Math.max(this.liftOver(floorAt), damp(this.lift, lift, lift > this.lift ? 18 : 5, dt));

    const gap =
      Math.abs(pivot.x - subject.x) +
      Math.abs(pivot.y - subject.y) +
      Math.abs(pivot.z - subject.z) +
      Math.abs(angleDelta(this.yaw, goal.yaw)) * 5 +
      Math.abs(this.pitch - goal.pitch) * 5 +
      Math.abs(this.distance - goal.distance) +
      Math.abs(this.detour - this.detourGoal) * 5 +
      Math.abs(this.reachSpeed) +
      Math.abs(this.lift - lift) +
      Math.abs(this.aside.x - aside.x) +
      Math.abs(this.aside.z - aside.z) +
      Math.max(0, comfortable - this.reach);
    this.writeOrbit();
    return gap > 0.004;
  }

  private arm(detour = this.detour): Arm {
    const { x, y, z } = this.pivot;
    return { x, y: y + WALK.eye, z, yaw: this.yaw, pitch: this.pitch + detour, length: this.distance };
  }

  /** Bout du bras, avant élévation et contournement. */
  private tip(): { x: number; y: number; z: number } {
    const { x, y, z, yaw, pitch } = this.arm();
    const flat = Math.cos(pitch) * this.reach;
    return { x: x + Math.sin(yaw) * flat, y: y + Math.sin(pitch) * this.reach, z: z + Math.cos(yaw) * flat };
  }

  /** Élévation nécessaire là où se trouve la caméra pour rester au-dessus de `level`. */
  private liftOver(level: (x: number, z: number) => number): number {
    const tip = this.tip();
    return Math.max(0, level(tip.x + this.aside.x, tip.z + this.aside.z) - tip.y);
  }

  /** Ressort sans rebond, intégré exactement : le recul démarre et s'arrête en douceur, à toute fréquence. */
  private followReach(target: number, dt: number): void {
    // Un arbre qui passe devant l'objectif se traverse vite, dans un sens comme dans l'autre.
    const stiffness = target < this.reach ? 9 : isRestful(this.arm(), this.reach) ? 3.2 : 13;
    const offset = this.reach - target;
    const drive = this.reachSpeed + stiffness * offset;
    const decay = Math.exp(-stiffness * dt);
    this.reach = target + (offset + drive * dt) * decay;
    this.reachSpeed = (this.reachSpeed - stiffness * drive * dt) * decay;
  }

  /** Vitesse de rotation qui éloigne le bras d'une paroi longée ; nulle quand le recul suffit. */
  private swerve(room: number): number {
    const arm = this.arm();
    const free = openLength(arm, 0.7);
    const wanted = Math.min(room, this.distance);
    if (free >= wanted) return 0;
    const { yaw } = arm;
    for (const angle of SWERVES) {
      arm.yaw = yaw + angle;
      const right = openLength(arm, 0.7);
      arm.yaw = yaw - angle;
      const left = openLength(arm, 0.7);
      if (Math.max(left, right) <= free + 1) continue;
      // Le côté choisi est gardé tant que l'autre n'est pas franchement meilleur.
      if ((right - left) * this.side < -0.8) this.side = -this.side;
      return this.side * (0.4 + 2.4 * (1 - free / wanted));
    }
    return 0;
  }

  /** Garde l'inclinaison voulue si le recul suffit, sinon la plus proche qui le retrouve. */
  private chooseDetour(): number {
    const { distance } = this;
    if (openLength(this.arm(0), 0.7) >= distance - 0.01) return 0;
    let best = 0;
    let bestScore = -Infinity;
    for (const detour of DETOURS) {
      if (this.pitch + detour < WALK.minPitch) continue;
      const free = openLength(this.arm(detour), 0.7);
      const cramped = Math.max(0, WALK.shortest - free) * 3;
      const score = free - cramped - Math.abs(detour) * 6 + (detour === this.detourGoal ? 0.6 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = detour;
      }
    }
    return best;
  }

  private writeOrbit(): void {
    const { orbit, pivot, yaw } = this;
    const tip = this.tip();
    // Le point visé se rapproche du visiteur avec la caméra : il reste entier dans l'image.
    const ahead = WALK.ahead * clamp(this.reach / WALK.distance, 0.3, 1);
    orbit.x = pivot.x - Math.sin(yaw) * ahead;
    orbit.y = pivot.y + WALK.eye;
    orbit.z = pivot.z - Math.cos(yaw) * ahead;
    const dx = tip.x + this.aside.x - orbit.x;
    const dz = tip.z + this.aside.z - orbit.z;
    const flat = Math.hypot(dx, dz);
    const rise = tip.y + this.lift - orbit.y;
    orbit.distance = Math.hypot(flat, rise);
    orbit.yaw = yaw + angleDelta(yaw, Math.atan2(dx, dz));
    orbit.pitch = Math.atan2(rise, flat);
  }
}
