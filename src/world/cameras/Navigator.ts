import type { PerspectiveCamera } from 'three';
import { getEvent } from '../../data/events';
import { SITES } from '../../data/landscape';
import { getMonth } from '../../data/months';
import { closestRoadPoint, eventRadius, groundHeight } from '../../lib/geography';
import { clamp, damp, lerp } from '../../lib/math';
import { frameDelta, remainingWake, runtime, wake } from '../../lib/runtime';
import { useAppStore, type CameraRequest } from '../../store/appStore';
import type { YearEvent } from '../../types';
import { createKeyboard, type Keyboard } from '../controls/keyboard';
import { landAtEvent, landNear, landOnRoad, type Landing } from '../controls/landing';
import { listenToPointer, type DragKind, type GestureHandlers } from '../controls/pointer';
import { Walker } from '../controls/Walker';
import { AerialView } from './AerialView';
import { CardClearance } from './CardClearance';
import { ChaseCamera } from './ChaseCamera';
import { Curtain } from './Curtain';
import { FoliageCut } from './FoliageCut';
import { eventFraming, homeFraming, monthFraming, overviewFraming, visitorFraming, type Framing } from './framing';
import { applyOrbit, minimumJerk, mixOrbits, type Lens, type Orbit } from './orbit';
import { DEG, DURATION, NUDGE } from './settings';
import { trackSurroundings } from './surroundings';

type State = ReturnType<typeof useAppStore.getState>;

/** Le visiteur marche dès que la descente est presque finie, sans attendre la dernière image. */
const WALKABLE_BLEND = 0.8;
const NEAR_EVENT = 34;
const VIEWPOINTS = SITES.filter((site) => site.kind === 'viewpoint');

/**
 * Assemble les deux vues, la bascule et les commandes. Tout est muté dans la
 * boucle de rendu : React n'intervient jamais pendant un mouvement.
 */
export class Navigator implements GestureHandlers {
  private readonly aerial = new AerialView();
  private readonly chase = new ChaseCamera();
  private readonly walker = new Walker();
  private readonly card = new CardClearance();
  private readonly cut = new FoliageCut();
  private readonly orbit: Orbit = { x: 0, y: 0, z: 0, distance: 455, yaw: 0, pitch: 0.6 };
  private readonly lens: Lens = { k: 0, width: 1, height: 1, shiftX: 0, shiftY: 0 };
  /** 0 = maquette, 1 = promenade. */
  private blend = { value: 0, velocity: 0, from: 0, to: 0, start: 0, duration: 1, elapsed: 1 };
  /** Voyage du visiteur vers un lieu éloigné : la caméra remonte, le suit, redescend. */
  private journey: Landing | null = null;
  private keyboard: Keyboard | null = null;
  private curtain: Curtain | null = null;
  private held: { x: number; z: number } | null = null;
  private trail: Array<Framing & { time: number }> = [];
  /** Vue générale affichée et intacte : elle se recadre avec la fenêtre. */
  private untouched = true;
  private panorama = 0;
  private asleep = true;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** Branche les commandes sur la surface de rendu. Rend la fonction de nettoyage. */
  connect(surface: HTMLElement): () => void {
    const exploring = () => useAppStore.getState().phase === 'explore';
    this.keyboard = createKeyboard(exploring, () => {
      this.aerial.interrupt();
      wake(0.4);
    });
    this.curtain = new Curtain(surface.parentElement ?? document.body);
    const releasePointer = listenToPointer(surface, this);
    const unsubscribe = useAppStore.subscribe((state, previous) => this.onState(state, previous));
    wake(0.5);
    return () => {
      unsubscribe();
      releasePointer();
      this.keyboard?.dispose();
      this.curtain?.dispose();
    };
  }

  resize(width: number, height: number): void {
    if (width === 0 || height === 0) return;
    this.lens.width = width;
    this.lens.height = height;
    const overview = overviewFraming(this.aspect);
    this.aerial.overviewDistance = overview.distance;
    if (this.untouched && !this.aerial.flying) {
      this.aerial.place(useAppStore.getState().phase === 'home' ? homeFraming(this.aspect) : overview);
    }
    this.card.watch(useAppStore.getState().selectedEventId !== null);
    wake(0.3);
  }

  private get aspect(): number {
    return this.lens.width / this.lens.height;
  }

  // --- Demandes de l'interface -------------------------------------------------

  private onState(state: State, previous: State): void {
    const asked = state.cameraRequest !== previous.cameraRequest ? state.cameraRequest?.request : undefined;
    const switched = state.mode !== previous.mode;
    if (state.selectedEventId !== previous.selectedEventId) this.card.watch(state.selectedEventId !== null);
    if (switched || state.phase !== previous.phase || state.helpOpen !== previous.helpOpen) this.keyboard?.release();

    if (this.calm.matches) {
      if (switched || state.phase !== previous.phase || (asked && asked.kind !== 'nudge')) {
        this.curtain?.cover(() => this.apply(state, previous, asked, switched, true));
        wake(1);
        return;
      }
    }
    this.apply(state, previous, asked, switched, false);
  }

  private apply(state: State, previous: State, asked: CameraRequest | undefined, switched: boolean, instant: boolean): void {
    if (switched) {
      if (state.mode === 'walk') this.descend(getEvent(state.selectedEventId), instant);
      else this.ascend(instant);
    }
    if (state.phase === 'home' && previous.phase === 'explore') this.frame(homeFraming(this.aspect), DURATION.overview, instant, true);
    if (asked) this.answer(asked, state.mode === 'walk', instant);
  }

  private answer(request: CameraRequest, walking: boolean, instant: boolean): void {
    if (request.kind === 'nudge') {
      this.nudge(request.zoom ?? 0, request.yaw ?? 0, request.pitch ?? 0, walking);
    } else if (request.kind === 'overview') {
      this.frame(overviewFraming(this.aspect), DURATION.overview, instant, true);
    } else if (request.kind === 'month') {
      const { x, z } = getMonth(request.month);
      if (walking) this.travel(landOnRoad(x, z), instant);
      else this.frame(monthFraming(request.month, this.aspect), DURATION.framing, instant);
    } else {
      const event = getEvent(request.id);
      if (!event) return;
      const { player } = runtime;
      if (!walking) this.frame(eventFraming(event, this.aspect), DURATION.framing, instant);
      else if (!this.journey && Math.hypot(event.positionX - player.x, event.positionZ - player.z) < NEAR_EVENT) {
        this.chase.face(event.positionX, event.positionZ);
      } else this.travel(landAtEvent(event, this.aerial.pose.yaw), instant);
    }
  }

  private frame(framing: Framing, seconds: number, instant: boolean, overview = false): void {
    this.untouched = overview;
    this.held = null;
    if (instant) this.aerial.place(framing);
    else this.aerial.flyTo(framing, seconds);
  }

  private nudge(zoom: number, yaw: number, pitch: number, walking: boolean): void {
    if (walking) {
      if (zoom) this.chase.zoom(NUDGE.zoom ** zoom);
      if (yaw || pitch) this.chase.nudge(yaw * NUDGE.yaw, pitch * NUDGE.pitch);
      return;
    }
    this.untouched = false;
    this.aerial.interrupt();
    if (zoom) this.aerial.zoom(NUDGE.zoom ** zoom);
    if (yaw || pitch) this.aerial.turn(yaw * NUDGE.yaw, pitch * NUDGE.pitch, false);
  }

  // --- Bascule entre les modes -------------------------------------------------

  private descend(event: YearEvent | undefined, instant: boolean): void {
    // Une bascule inversée en cours de route retrouve le visiteur là où il était.
    if (this.blend.value === 0) this.settleVisitor(this.chooseLanding(event));
    this.blendTo(1, DURATION.descent, instant);
  }

  private ascend(instant: boolean): void {
    this.journey = null;
    this.walker.stop();
    if (this.blend.value === 1) {
      const { x, z } = runtime.player;
      this.aerial.place(visitorFraming(x, z, this.chase.yaw, this.aspect));
      this.untouched = false;
    }
    this.blendTo(0, DURATION.ascent, instant);
  }

  /** Garde le visiteur en place quand rien n'indique une autre envie, sinon le pose où l'on regarde. */
  private chooseLanding(event: YearEvent | undefined): Landing {
    const { player } = runtime;
    const { x, z, distance, yaw } = this.aerial.pose;
    if (event) {
      const toward = Math.atan2(event.positionX - player.x, event.positionZ - player.z);
      const near = Math.hypot(event.positionX - player.x, event.positionZ - player.z) < eventRadius(event) + 6;
      return near ? { x: player.x, z: player.z, heading: toward } : landAtEvent(event, yaw);
    }
    const here = { x: player.x, z: player.z, heading: player.heading };
    return this.untouched || Math.hypot(x - player.x, z - player.z) < distance * 0.1 ? here : landNear(x, z, yaw);
  }

  private settleVisitor({ x, z, heading }: Landing): void {
    Object.assign(runtime.player, { x, z, y: groundHeight(x, z), heading, speed: 0 });
    this.walker.stop();
    this.chase.snap(runtime.player);
  }

  /** Emmène le visiteur ailleurs sans quitter la promenade. */
  private travel(landing: Landing, instant: boolean): void {
    if (instant) {
      this.settleVisitor(landing);
      this.blendTo(1, 0, true);
      return;
    }
    const { x, z } = runtime.player;
    this.walker.stop();
    if (this.blend.value === 1) this.aerial.place(visitorFraming(x, z, this.chase.yaw, this.aspect, 85));
    this.aerial.flyTo(visitorFraming(landing.x, landing.z, this.aerial.pose.yaw * 0.5, this.aspect, 95), 1.6);
    this.untouched = false;
    this.journey = landing;
    this.blendTo(0, 1.2, false);
  }

  private blendTo(to: 0 | 1, seconds: number, instant: boolean): void {
    const { blend } = this;
    if (instant) {
      Object.assign(blend, { value: to, velocity: 0, from: to, to, elapsed: 1, duration: 1 });
      return;
    }
    const share = Math.sqrt(Math.abs(to - blend.value));
    Object.assign(blend, { from: blend.value, to, start: blend.velocity, elapsed: 0, duration: Math.max(0.5, seconds * share) });
  }

  private updateBlend(dt: number): boolean {
    const { blend } = this;
    if (blend.elapsed >= blend.duration) return false;
    blend.elapsed = Math.min(blend.duration, blend.elapsed + dt);
    const before = blend.value;
    const u = blend.elapsed / blend.duration;
    blend.value = u === 1 ? blend.to : clamp(minimumJerk(blend.from, blend.to, blend.start, blend.duration, u), 0.0001, 0.9999);
    blend.velocity = u === 1 ? 0 : (blend.value - before) / dt;
    if (blend.value === 0 && this.journey) {
      this.settleVisitor(this.journey);
      this.journey = null;
      this.blendTo(1, DURATION.descent, false);
    }
    return true;
  }

  // --- Gestes ------------------------------------------------------------------

  accepts(): boolean {
    return useAppStore.getState().phase === 'explore';
  }

  private get walking(): boolean {
    return useAppStore.getState().mode === 'walk';
  }

  private ndc(x: number, y: number): [number, number, number] {
    const { width, height, shiftX, shiftY } = this.lens;
    return [(x / width + shiftX) * 2 - 1, 1 - (y / height + shiftY) * 2, this.aspect];
  }

  touch(): void {
    if (!this.walking) this.aerial.hold();
    wake(0.4);
  }

  grab(x: number, y: number): void {
    this.trail = [];
    if (!this.walking) {
      this.untouched = false;
      this.held = this.aerial.pointAt(...this.ndc(x, y));
    }
    wake(0.4);
  }

  drag(kind: DragKind, x: number, y: number, dx: number, dy: number, time: number): void {
    if (this.walking) this.chase.look(-dx * 0.26 * DEG, dy * 0.2 * DEG);
    else if (kind === 'turn') this.aerial.turn(-dx * 0.24 * DEG, dy * 0.2 * DEG);
    else if (this.held) this.held = this.aerial.carry(this.held, ...this.ndc(x, y));
    this.record(time);
  }

  pinch(x: number, y: number, scale: number, twist: number, time: number): void {
    if (this.walking) this.chase.zoom(1 / scale);
    else if (this.held) {
      this.aerial.zoom(1 / scale, true);
      this.aerial.turn(twist, 0);
      this.held = this.aerial.carry(this.held, ...this.ndc(x, y));
    }
    this.record(time);
  }

  tilt(dy: number, time: number): void {
    if (this.walking) this.chase.look(0, dy * 0.2 * DEG);
    else this.aerial.turn(0, dy * 0.22 * DEG);
    this.record(time);
  }

  private record(time: number): void {
    if (!this.walking) this.trail.push({ ...this.aerial.goalSnapshot(), time });
    if (this.trail.length > 24) this.trail.shift();
    wake(0.4);
  }

  /** Transmet l'élan du geste, mesuré sur ses derniers instants. */
  release(time: number): void {
    this.held = null;
    const recent = this.trail.filter((sample) => time - sample.time < 90);
    const first = recent[0];
    const last = recent[recent.length - 1];
    this.trail = [];
    if (this.walking || this.calm.matches || !first || !last || last.time - first.time < 12) return;
    const seconds = Math.max(0.03, (time - first.time) / 1000);
    this.aerial.release({
      x: (last.x - first.x) / seconds,
      z: (last.z - first.z) / seconds,
      yaw: (last.yaw - first.yaw) / seconds,
      pitch: (last.pitch - first.pitch) / seconds,
    });
    wake(0.4);
  }

  wheel(x: number, y: number, amount: number): void {
    if (this.walking) this.chase.zoom(Math.exp(amount));
    else {
      this.aerial.hold();
      this.untouched = false;
      const ndc = this.ndc(x, y);
      const point = this.aerial.pointAt(...ndc);
      this.aerial.zoom(Math.exp(amount));
      this.aerial.carry(point, ...ndc);
      // Un cran de molette est brusque : la caméra le rejoint plus doucement qu'un doigt.
      this.aerial.zoom(1);
    }
    wake(0.4);
  }

  // --- Boucle ------------------------------------------------------------------

  update(camera: PerspectiveCamera, rawDelta: number): void {
    // Après un repos, le temps écoulé ne correspond à aucun mouvement.
    const dt = Math.max(0.001, this.asleep && rawDelta > 0.05 ? 1 / 60 : frameDelta(rawDelta));
    const { blend, keyboard } = this;
    const { player, touch } = runtime;

    let moving = this.curtain?.update(dt) ?? false;
    moving = this.updateBlend(dt) || moving;
    if (keyboard?.active) {
      this.steer(keyboard, dt);
      moving = true;
    }

    moving = this.aerial.update(dt) || moving;
    if (this.walking || blend.value > 0) {
      if (this.chase.isFarFrom(player)) this.chase.snap(player);
      const free = this.walking && !this.journey && blend.to === 1 && blend.value >= WALKABLE_BLEND;
      const input = {
        x: free ? clamp((keyboard?.x ?? 0) + touch.x, -1, 1) : 0,
        y: free ? clamp((keyboard?.y ?? 0) + touch.y, -1, 1) : 0,
        run: keyboard?.shift ?? false,
      };
      const length = Math.hypot(input.x, input.y);
      if (length > 1) {
        input.x /= length;
        input.y /= length;
      }
      moving = this.walker.update(dt, input, this.chase.yaw) || moving;
      moving = this.chase.update(dt, player) || moving;
    }

    mixOrbits(this.orbit, this.aerial.orbit, this.chase.orbit, blend.value);
    if (blend.value === 1) Object.assign(this.orbit, this.chase.orbit);
    const { lens, card } = this;
    moving = card.update(dt, lens.width, lens.height, this.calm.matches) || moving;
    lens.k = blend.value;
    lens.shiftX = card.x;
    lens.shiftY = card.y;
    applyOrbit(camera, this.orbit, lens);
    moving = this.cut.update(dt, camera.position, player, blend.value === 1 && blend.to === 1) || moving;

    moving = this.updateHaze(dt) || moving;
    runtime.walkBlend = blend.value;
    trackSurroundings(this.walking, this.aerial, !this.untouched && !this.aerial.flying && blend.value === 0);

    if (moving) wake(0.5);
    this.asleep = !moving && remainingWake() < 0.05;
  }

  private steer(keyboard: Keyboard, dt: number): void {
    const { x, y, zoom, shift } = keyboard;
    if (zoom) {
      if (this.walking) this.chase.zoom(Math.exp(-zoom * 1.3 * dt));
      else this.aerial.zoom(Math.exp(-zoom * 1.3 * dt));
    }
    if (this.walking) return;
    this.untouched = false;
    this.aerial.interrupt();
    if (shift) this.aerial.turn(x * 55 * DEG * dt, y * 30 * DEG * dt, false);
    else if (x || y) {
      const step = (this.aerial.pose.distance * 0.55 * dt) / Math.hypot(x, y);
      this.aerial.pan(x * step, y * step);
    }
  }

  /** Brume réglée sur la distance de vue ; elle s'ouvre aux points de vue. */
  private updateHaze(dt: number): boolean {
    const { player } = runtime;
    const open = this.walking && VIEWPOINTS.some((site) => Math.hypot(site.x - player.x, site.z - player.z) < site.radius + 4) ? 1 : 0;
    this.panorama = damp(this.panorama, open, 2, dt);
    const settled = Math.abs(this.panorama - open) < 0.003;
    if (settled) this.panorama = open;
    runtime.viewDistance = lerp(this.orbit.distance, Math.max(this.orbit.distance, 170), this.panorama * this.blend.value);
    return !settled;
  }

  /** Première image : visiteur sur la route de janvier, caméra derrière l'accueil. */
  static start(): Navigator {
    const navigator = new Navigator();
    const { player } = runtime;
    player.heading = closestRoadPoint(player.x, player.z).heading;
    navigator.chase.snap(player);
    navigator.aerial.place(homeFraming(1.6));
    return navigator;
  }
}

