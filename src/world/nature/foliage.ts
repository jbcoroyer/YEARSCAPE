import { Color, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3, type BufferGeometry, type Material, type PerspectiveCamera } from 'three';
import type { Plant } from './placement';

/** Un peuplement : une essence, sa géométrie lointaine et, si besoin, sa version détaillée. */
export interface Stand {
  name: string;
  plants: Plant[];
  far: BufferGeometry;
  near?: BufferGeometry;
  material: Material;
  castShadow?: boolean;
  /** Portée d'affichage, dans la même unité que `NEAR_REACH`. Illimitée par défaut. */
  reach?: number;
}

/**
 * Taille apparente : distance × tan(fov / 2). La même valeur donne le même
 * détail en promenade (fov 45) et dans la maquette (fov 28).
 */
const NEAR_REACH = 17;
/** Marge qui évite les allers-retours entre les deux niveaux de détail. */
const HYSTERESIS = 1.12;
/** Déplacement de caméra, en unités, qui déclenche un nouveau tri. */
const RESORT_DISTANCE = 2;
/** Rotation, en radians, qui déclenche un nouveau tri. La marge du champ de vision la couvre toujours. */
const RESORT_ANGLE = 0.07;

interface View {
  eye: Vector3;
  zoom: number;
  fogEnd: number;
  frustum: Frustum;
  /** Marge qui couvre le déplacement toléré entre deux tris. */
  slack: number;
}

const probe = new Sphere();

interface Level {
  mesh: InstancedMesh;
  matrices: Float32Array;
  colors: Float32Array;
}

class StandView {
  private readonly matrices: Float32Array;
  private readonly tints: Float32Array;
  private readonly isNear: Uint8Array;
  readonly far: Level;
  readonly near: Level | null;

  constructor(readonly stand: Stand) {
    const count = stand.plants.length;
    this.matrices = new Float32Array(count * 16);
    this.tints = new Float32Array(count * 3);
    this.isNear = new Uint8Array(count);
    const matrix = new Matrix4();
    const quaternion = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const color = new Color();
    stand.plants.forEach((plant, i) => {
      matrix.compose(
        new Vector3(plant.x, plant.y, plant.z),
        quaternion.setFromAxisAngle(up, plant.rotation),
        new Vector3(plant.scale, plant.scale * plant.stretch, plant.scale),
      );
      matrix.toArray(this.matrices, i * 16);
      // Luminosité ±4 %, avec un rien de chaud ou de froid.
      const light = 1 + plant.tint * 0.045;
      const warmth = Math.sin(plant.rotation * 3) * 0.02;
      color.setRGB(light + warmth, light, light - warmth).toArray(this.tints, i * 3);
    });
    this.far = this.createLevel(stand.far, count);
    this.near = stand.near ? this.createLevel(stand.near, count) : null;
  }

  private createLevel(geometry: BufferGeometry, count: number): Level {
    const mesh = new InstancedMesh(geometry, this.stand.material, count);
    const colors = new Float32Array(count * 3);
    mesh.instanceColor = new InstancedBufferAttribute(colors, 3);
    mesh.castShadow = this.stand.castShadow ?? false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.name = this.stand.name;
    mesh.count = 0;
    mesh.visible = false;
    return { mesh, matrices: mesh.instanceMatrix.array as Float32Array, colors };
  }

  private copy(level: Level, from: number, to: number): void {
    level.matrices.set(this.matrices.subarray(from * 16, from * 16 + 16), to * 16);
    level.colors.set(this.tints.subarray(from * 3, from * 3 + 3), to * 3);
  }

  /** Tous les plants en version lointaine, sauf les herbes. */
  showAll(): void {
    this.isNear.fill(0);
    let count = 0;
    if (this.stand.reach === undefined) for (; count < this.stand.plants.length; count++) this.copy(this.far, count, count);
    this.commit(this.far, count);
    if (this.near) this.commit(this.near, 0);
  }

  /** Répartit les plants entre lointain, proche et masqué. */
  sort({ eye, zoom, fogEnd, frustum, slack }: View): void {
    const { plants, reach = Infinity } = this.stand;
    let farCount = 0;
    let nearCount = 0;
    for (let i = 0; i < plants.length; i++) {
      const plant = plants[i]!;
      probe.center.set(plant.x, plant.y + 4, plant.z);
      const distance = probe.center.distanceTo(eye);
      const apparent = distance * zoom;
      probe.radius = 7 + slack + distance * RESORT_ANGLE;
      if (distance > fogEnd || apparent > reach || !frustum.intersectsSphere(probe)) continue;
      if (this.near && apparent < NEAR_REACH * (this.isNear[i] ? HYSTERESIS : 1)) {
        this.isNear[i] = 1;
        this.copy(this.near, i, nearCount++);
      } else {
        this.isNear[i] = 0;
        this.copy(this.far, i, farCount++);
      }
    }
    this.commit(this.far, farCount);
    if (this.near) this.commit(this.near, nearCount);
  }

  private commit({ mesh }: Level, count: number): void {
    mesh.count = count;
    mesh.visible = count > 0;
    if (count === 0) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  dispose(): void {
    for (const level of [this.far, this.near]) {
      level?.mesh.geometry.dispose();
      level?.mesh.dispose();
    }
  }
}

/** Toute la végétation instanciée. Le tri n'a lieu que lorsque la caméra a vraiment bougé. */
export class Foliage {
  readonly group = new Group();
  private readonly views: StandView[];
  private readonly eye = new Vector3(Infinity, 0, 0);
  private readonly gaze = new Quaternion();
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private lens = 0;
  private fogEnd = 0;

  constructor(stands: Stand[]) {
    this.views = stands.filter((stand) => stand.plants.length > 0).map((stand) => new StandView(stand));
    for (const { far, near } of this.views) {
      this.group.add(far.mesh);
      if (near) this.group.add(near.mesh);
    }
    this.showAll();
  }

  /** Tout le paysage en version lointaine : état voulu pendant le calcul unique des ombres. */
  showAll(): void {
    for (const view of this.views) view.showAll();
    this.eye.set(Infinity, 0, 0);
  }

  update(camera: PerspectiveCamera, fogEnd: number): void {
    const zoom = Math.tan((camera.fov * Math.PI) / 360);
    // De haut, un déplacement de quelques mètres ne change rien au détail visible.
    const tolerance = RESORT_DISTANCE * Math.max(1, camera.position.y / 40);
    const lens = zoom * 10 + camera.aspect;
    const still =
      this.eye.distanceTo(camera.position) < tolerance &&
      this.gaze.angleTo(camera.quaternion) < RESORT_ANGLE &&
      Math.abs(lens - this.lens) < 0.03 &&
      Math.abs(fogEnd - this.fogEnd) < 12;
    if (still) return;

    this.eye.copy(camera.position);
    this.gaze.copy(camera.quaternion);
    this.lens = lens;
    this.fogEnd = fogEnd;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const view: View = { eye: this.eye, zoom, fogEnd: fogEnd + 12, frustum: this.frustum, slack: tolerance };
    for (const stand of this.views) stand.sort(view);
  }

  dispose(): void {
    for (const view of this.views) view.dispose();
  }
}
