import * as pc from 'playcanvas';
import type { ItemId } from '../core/types';
import { ITEM_DEFS } from '../data/items';
import type { Grid } from '../core/Grid';
import { pavingOverlayLift } from './PavingSurface';
import { loosePart } from './SalvageArt';

export function pickupFloor(grid: Grid, layer: string, x: number, z: number) {
  const roof = grid.roof(layer);
  if (!roof) return undefined;
  const lx = x - roof.origin[0],
    lz = z - roof.origin[2];
  const tile = grid.get(layer, Math.floor(lx), Math.floor(lz));
  if (!tile || tile.blocked || tile.occupantId || tile.feature === 'water') return undefined;
  return grid.surfaceY(layer, lx, lz) + pavingOverlayLift(grid, tile);
}

type Floor = (x: number, z: number) => number | undefined;
interface Part {
  entity: pc.Entity;
  kind: string;
  height: number;
}
interface Flight {
  part: Part;
  source: pc.Vec3;
  lastTarget: pc.Vec3;
  end: pc.Vec3;
  age: number;
  impact: number;
  lift: number;
  yaw: number;
  spin: number;
}
interface Toss {
  part: Part;
  start: pc.Vec3;
  end: pc.Vec3;
  duration: number;
  age: number;
  side: number;
  height: number;
  impact: () => void;
}

const capacity = 16,
  gravity = 10.8,
  bounce = 0.21,
  pull = 0.65;
const scrap = ['gears', 'copper', 'steel'] as const;

// The simulation already awarded these items. Only their visual doubles travel.
export class PickupMotion {
  readonly target = new pc.Vec3();
  readonly active: Flight[] = [];
  private outbound: Toss[] = [];
  private idle: Part[] = [];
  private material = new pc.StandardMaterial();
  constructor(
    private root: pc.Entity,
    private device: pc.GraphicsDevice,
    private spark: (p: pc.Vec3, count: number) => void,
  ) {
    const m = this.material;
    m.diffuseVertexColor = true;
    m.useMetalness = true;
    m.metalness = 0.12;
    m.gloss = 0.38;
    m.update();
    root.once('destroy', () => m.destroy());
  }
  private take(kind: ItemId): Part {
    const slot = this.idle.findIndex((p) => p.kind === kind);
    if (slot >= 0) return this.idle.splice(slot, 1)[0];
    if (this.idle.length + this.active.length + this.outbound.length >= capacity) this.idle.shift()!.entity.destroy();
    const g = loosePart(kind, ITEM_DEFS[kind].colour);
    const mesh = new pc.Mesh(this.device);
    mesh.setPositions(g.pos.filter((_, i) => i % 4 !== 3));
    mesh.setNormals(g.nrm);
    mesh.setColors32(g.col);
    mesh.setIndices(g.idx);
    mesh.update();
    const entity = new pc.Entity('Pickup ' + kind);
    entity.enabled = false;
    entity.addComponent('render', {
      meshInstances: [new pc.MeshInstance(mesh, this.material)],
      castShadows: true,
      receiveShadows: true,
    });
    this.root.addChild(entity);
    return { entity, kind, height: mesh.aabb.halfExtents.y - mesh.aabb.center.y };
  }
  collect(source: pc.Vec3, id: ItemId, count: number, floor?: Floor) {
    const dir = Math.atan2(this.target.z - source.z, this.target.x - source.x);
    for (let i = 0; i < count && this.active.length + this.outbound.length < capacity; i++) {
      // Spread the landing sites around the find, keeping the player's feet clear.
      let end: pc.Vec3 | undefined;
      for (let j = 0; j < 12; j++) {
        const angle = dir + [-1.1, 0.73, -0.47, 1.44][i] + j * 2.4;
        const r = (i % 2 ? 0.89 : 0.74) + 0.12 * (j % 3);
        const x = source.x + r * Math.cos(angle),
          z = source.z + r * Math.sin(angle);
        const y = floor ? floor(x, z) : source.y - 0.17;
        if (
          y === undefined ||
          y > source.y + 0.15 ||
          y < source.y - 1.2 ||
          Math.hypot(x - this.target.x, z - this.target.z) < 0.38
        )
          continue;
        if (this.active.some((f) => Math.hypot(f.end.x - x, f.end.z - z) < 0.31)) continue;
        end = new pc.Vec3(x, y, z);
        break;
      }
      if (!end) continue;
      const part = this.take(id === 'scrap' ? scrap[i % scrap.length] : id);
      end.y += part.height + 0.003;
      const speed = 3.65 + 0.28 * Math.sin(i * 2);
      const impact = (speed + Math.sqrt(speed * speed + 2 * gravity * (source.y - end.y))) / gravity;
      this.active.push({
        part,
        source,
        lastTarget: this.target.clone(),
        end,
        age: -i * 0.085,
        impact,
        lift: impact + bounce + 0.4 + i * 0.06,
        yaw: Math.random() * 360,
        spin: i % 2 ? -1 : 1,
      });
    }
  }
  /** Handoffs travel in a fan. Reserve half the pool for player pickups. */
  deliver(start: pc.Vec3, end: pc.Vec3, id: ItemId, count: number, impact: () => void) {
    const distance = start.distance(end);
    if (distance > 8) return 0;
    let arrival = 0;
    const duration = 0.52 + 0.075 * distance;
    for (
      let i = 0;
      i < count && this.outbound.length < capacity / 2 && this.active.length + this.outbound.length < capacity;
      i++
    ) {
      const part = this.take(id === 'scrap' ? scrap[i % scrap.length] : id);
      arrival = duration + 0.14 * i;
      this.outbound.push({
        part,
        start: start.clone(),
        end: end.clone(),
        duration,
        age: -0.14 * i,
        side: (i % 2 ? -1 : 1) * (0.12 + i * 0.065),
        height: 0.36 + 0.09 * distance + i * 0.09,
        impact,
      });
    }
    return arrival;
  }

  private updateDeliveries(dt: number, cancel: boolean) {
    for (let i = this.outbound.length - 1; i >= 0; i--) {
      const f = this.outbound[i],
        e = f.part.entity;
      f.age += dt;
      if (cancel || f.age >= f.duration) {
        e.enabled = false;
        this.idle.push(f.part);
        this.outbound.splice(i, 1);
        if (!cancel) f.impact();
        continue;
      }
      if (f.age < 0) continue;
      const t = f.age / f.duration,
        arc = 4 * t * (1 - t);
      const dx = f.end.x - f.start.x,
        dz = f.end.z - f.start.z;
      const curl = (f.side * arc) / Math.max(0.1, Math.hypot(dx, dz));
      e.enabled = true;
      e.setPosition(
        f.start.x + dx * t - dz * curl,
        pc.math.lerp(f.start.y, f.end.y, t) + arc * f.height,
        f.start.z + dz * t + dx * curl,
      );
      e.setEulerAngles(360 * t, 90 + 180 * t, f.side * 200 * arc);
      const scale = Math.min(1, t * 6, (1 - t) * 6);
      e.setLocalScale(scale, scale, scale);
    }
  }

  update(dt: number, cancel: boolean) {
    this.updateDeliveries(dt, cancel);
    for (let i = this.active.length - 1; i >= 0; i--) {
      const f = this.active[i],
        e = f.part.entity;
      const t = (f.age += dt);
      // Test discontinuity per frame. A continuous sprint can cover many tiles during the bounce.
      const interrupted = cancel || f.lastTarget.distance(this.target) > 5;
      f.lastTarget.copy(this.target);
      if (interrupted || t >= f.lift + pull) {
        if (!interrupted) this.spark(this.target, 4);
        e.enabled = false;
        this.idle.push(f.part);
        this.active.splice(i, 1);
        continue;
      }
      if (t < 0) continue;
      e.enabled = true;
      let scale = 1;
      if (t < f.lift) {
        const u = Math.min(1, t / f.impact);
        const b = Math.max(0, Math.min(1, (t - f.impact) / bounce));
        const h = 0.5 * gravity * (t < f.impact ? t * (f.impact - t) : bounce * bounce * b * (1 - b));
        const travel = 0.93 * u + 0.07 * b * (2 - b);
        e.setPosition(
          pc.math.lerp(f.source.x, f.end.x, travel),
          pc.math.lerp(f.source.y, f.end.y, u) + h,
          pc.math.lerp(f.source.z, f.end.z, travel),
        );
        e.setEulerAngles(
          f.spin * (360 * u + 18 * Math.sin(Math.PI * b)),
          f.yaw + 140 * travel,
          40 * Math.sin(Math.PI * u),
        );
        scale = Math.min(1, 0.36 + t * 6);
        if (t >= f.impact && t - dt < f.impact) this.spark(e.getPosition(), 3);
      } else {
        // Leave the resting position fixed until lift-off, then steer at the live pack.
        const u = (t - f.lift) / pull,
          k = u * u,
          arc = Math.sin(Math.PI * u);
        const dx = this.target.x - f.end.x,
          dz = this.target.z - f.end.z;
        const curl = (f.spin * arc * 0.18) / Math.max(0.35, Math.hypot(dx, dz));
        e.setPosition(
          f.end.x + dx * k - dz * curl,
          pc.math.lerp(f.end.y, this.target.y, k) + 0.46 * arc,
          f.end.z + dz * k + dx * curl,
        );
        e.setEulerAngles(f.spin * 100 * u, f.yaw + 140 + 300 * k, 42 * arc);
        scale = Math.min(1, (1 - u) * 3.5);
        if (Math.floor((t - f.lift) * 14) !== Math.floor((t - dt - f.lift) * 14)) this.spark(e.getPosition(), 1);
      }
      e.setLocalScale(scale, scale, scale);
    }
  }
}
