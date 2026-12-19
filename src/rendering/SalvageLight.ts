import * as pc from 'playcanvas';
import type { Discovery } from './Discoveries';
import type { PileDef } from '../data/oldcity';
import { SALVAGE } from '../data/salvage';
import { worldLightLayers } from './WaterSurface';
import { LampGlow } from './LampGlow';
import { MODELS, oldCityModel } from './Models';
import { hash01 } from './Surfaces';

/** The highlight has to follow the same yaw and shrinking footprint as the batched prop. */
export function pileTransform(pile: PileDef, left: number) {
  const own = pile.model.startsWith('salvage-');
  const base = own ? (pile.size === 'large' ? 1.05 : pile.size === 'medium' ? 0.85 : 0.65)
    : pile.size === 'large' ? 1.45 : pile.size === 'medium' ? 1.15 : 0.9;
  return {
    scale: base * (0.45 + 0.55 * Math.max(0, left) / SALVAGE.units[pile.size]),
    yaw: hash01(pile.x, pile.z, 213) * Math.PI * 2,
  };
}

const honey = new pc.Color(1, .79, .31);
const pollen = new pc.Color(.83, 1, .48);
const spark = new pc.Color(.58, .95, 1);

/** One depth-tested light pass over the actual target. Never tint a batch shared with other props. */
function glintMaterial() {
  const mat = new pc.ShaderMaterial({
    uniqueName: 'salvage-glint',
    attributes: { position: pc.SEMANTIC_POSITION, normal: pc.SEMANTIC_NORMAL },
    vertexGLSL: `
      attribute vec3 position;
      attribute vec3 normal;
      uniform mat4 matrix_model;
      uniform mat4 matrix_viewProjection;
      uniform mat3 matrix_normal;
      uniform vec3 view_position;
      uniform vec3 centre;
      varying float facing;
      varying float across;
      void main() {
        vec4 p = matrix_model * vec4(position,1.);
        vec3 n = normalize(matrix_normal * normal);
        facing = abs(dot(n, normalize(view_position - p.xyz)));
        across = dot(p.xyz - centre, vec3(.86,.47,.2));
        gl_Position = matrix_viewProjection * p;
        gl_Position.z -= .00008 * gl_Position.w;
      }`,
    fragmentGLSL: `
      precision highp float;
      varying float facing;
      varying float across;
      uniform float amount;
      uniform float sweep;
      void main() {
        float edge = pow(1. - clamp(facing,0.,1.), 2.);
        float d = across - sweep;
        float flash = exp(-d*d*120.) * (.12 + .52*edge);
        gl_FragColor = vec4(vec3(1.,.57,.135) * amount * (.018 + .36*edge + flash), 0.);
      }`,
  });
  mat.blendType = pc.BLEND_ADDITIVE;
  mat.depthWrite = false;
  mat.update();
  return mat;
}

class Sheen {
  readonly root = new pc.Entity('salvage-light');
  private surface?: pc.Entity;
  private material = glintMaterial();
  private centre = new Float32Array(3);

  constructor(parent: pc.Entity) {
    parent.addChild(this.root);

    this.root.on('destroy', () => this.material.destroy());
  }

  update(name: string, { scale, yaw }: ReturnType<typeof pileTransform>, world: pc.Vec3, time: number, strength: number, still: boolean) {
    this.root.enabled = true;
    this.root.setPosition(world);
    if (this.surface && this.surface.name !== 'model-' + name) {
      this.surface.destroy();
      this.surface = undefined;
    }
    if (!this.surface) {
      this.surface = MODELS?.instantiateMerged(name, false);
      if (this.surface) {
        for (const r of this.surface.findComponents('render') as pc.RenderComponent[])
          for (const m of r.meshInstances) m.material = this.material;
        this.root.addChild(this.surface);
      }
    }
    const t = still ? 0 : time;
    if (this.surface) {
      this.surface.setLocalScale(scale, scale, scale);
      this.surface.setLocalEulerAngles(0, yaw * 180 / Math.PI, 0);
      this.centre[0] = world.x;
      this.centre[1] = world.y;
      this.centre[2] = world.z;
      this.material.setParameter('centre', this.centre);
      this.material.setParameter('amount', strength);
      this.material.setParameter('sweep', still ? 2 : (t % 4.8) * .95 - 2.1);
    }
  }
}

const profiles = {
  pile: [.5, .55], fountain: [1.13, .66], landmark: [1, 1.1], rest: [.52, .51],
  keeper: [.51, .91], machine: [.54, .8], gate: [.68, .86], park: [.42, .14], spot: [.42, .14],
} as const;

/** All motes share a single depth-tested batch. Limit the extra geometry passes to close props. */
export class DiscoveryLights {
  readonly root = new pc.Entity('discovery-lights');
  private lights: LampGlow;
  private point = new pc.Vec3();
  private pools: pc.Entity[] = [];
  private lit = 0;
  private sheens: Sheen[] = [];
  private used = 0;
  private count = 0;

  constructor(parent: pc.Entity, device: pc.GraphicsDevice) {
    parent.addChild(this.root);
    this.lights = new LampGlow(this.root, device);
  }

  add(target: Discovery, left: number, world: pc.Vec3, dx: number, dz: number, time: number, strength: number, still: boolean, primary: boolean, dark = 0) {
    const { pile, kind } = target;
    const [width, height] = profiles[kind];
    const seed = hash01(Math.floor(target.x), Math.floor(target.z), 123);
    const t = still ? 0 : time + (primary ? 0 : seed * 6);
    let radius = Math.max(width, (target.size ?? 1) * .48);
    let top: number = height;
    let yaw = seed * Math.PI * 2;
    if (pile) {
      const transform = pileTransform(pile, left);
      yaw = transform.yaw;
      const name = pile.dig || pile.model === 'rubble-pile' ? undefined : oldCityModel(pile.model);
      const bounds = name ? MODELS?.bounds(name) : undefined;
      radius = transform.scale * ((bounds?.r ?? .49) + .08);
      top = transform.scale * (bounds?.y1 ?? .59);
      // Give the first three discoveries (goal first, then nearest) a warm
      // reflected light. This also catches batched scrap without a GLB sheen.
      if (dark > .05 && this.lit < 3) {
        if (this.lit === this.pools.length) {
          const lamp = new pc.Entity('salvage-reflection');
          lamp.addComponent('light', { type: 'omni', range: 1.24, castShadows: false,
            color: new pc.Color(1, .73, .34), falloffMode: pc.LIGHTFALLOFF_LINEAR,
            affectSpecularity: false, layers: worldLightLayers() });
          this.root.addChild(lamp);
          this.pools.push(lamp);
        }
        const lamp = this.pools[this.lit++];
        const near = .24 / Math.max(1, Math.hypot(dx, dz));
        lamp.setPosition(world.x + dx * near, world.y + top + .13, world.z + dz * near);
        lamp.light!.intensity = Math.min(1, strength) * (dark - .05) * 3.4;
      }
      if (name && this.used < 3 && Math.hypot(dx, dz) < 4.5 + 1.5 * dark) {
        const sheen = this.sheens[this.used++] ??= new Sheen(this.root);
        sheen.update(name, transform, world, t, strength * (1 + dark * .65), still);
      }
    }
    // Independent pauses, low passes and a little curiosity about the approaching robot.
    const pull = Math.max(0, 1 - Math.hypot(dx, dz) / 2.6);
    for (let i = 0; i < (primary ? 8 : 5); i++) {
      const phase = i * 2.4 + (primary ? 0 : seed * 5);
      const a = phase + t * (.47 + .037 * i) + .23 * Math.sin(phase + t);
      const rest = Math.pow(Math.max(0, Math.sin(t * .73 + phase)), 4);
      const r = radius * (1.12 - .67 * rest);
      const seek = pull * .44 * Math.max(0, Math.sin(t * 1.13 + i)) * (1 - rest);
      const y = top + .03 + (.17 + .21 * Math.sin(phase + t * 1.4)) * (1 - rest);
      this.point.set(world.x + Math.cos(a) * r + seek * dx, world.y + Math.max(.07, y), world.z + Math.sin(a) * r + seek * dz);
      const pulse = .7 + .3 * Math.sin(phase + 2.2 * t);
      this.lights.add(this.point, .13 + .055 * pulse, honey, 2.4 * pulse * strength);
    }
    // Cool electrical flickers for salvage, slow green pollen for living supplies.
    const organic = pile ? ['seeds', 'biomass', 'timber', 'food'].includes(pile.material)
      : kind === 'park' || kind === 'spot' || kind === 'rest' || kind === 'keeper';
    const water = kind === 'fountain';
    for (let i = 0; i < 4; i++) {
      const f = (t * (organic ? .34 : .88) + i * .269) % 1;
      const a = i * 2.4 + yaw;
      const r = radius * (.77 + .4 * f);
      this.point.set(world.x + r * Math.cos(a), world.y + top * .8 + f * (organic ? .56 : .28), world.z + r * Math.sin(a));
      const flash = still || organic || water ? 1 : Math.pow(Math.max(0, Math.sin(t * 3.1 + i)), 5);
      this.lights.add(this.point, organic ? .102 : .14, organic ? pollen : spark, 2 * strength * Math.sin(f * Math.PI) * flash);
    }
    // A passing reflection at the waterline or casing, following the footprint.
    if (!pile && !organic) {
      const a = yaw + t * 1.25;
      this.point.set(world.x + radius * Math.cos(a), world.y + top * .74, world.z + radius * Math.sin(a));
      this.lights.add(this.point, .22, water ? spark : honey, strength * (1.1 + .75 * Math.sin(t * 2)));
    }
    this.count++;
  }

  commit() {
    for (let i = this.used; i < this.sheens.length; i++) this.sheens[i].root.enabled = false;
    for (let i = this.lit; i < this.pools.length; i++) this.pools[i].light!.intensity = 0;
    this.lit = 0;
    this.used = 0;
    this.lights.commit();
    this.root.enabled = this.count > 0;
    this.count = 0;
  }
}
