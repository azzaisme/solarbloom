import * as pc from 'playcanvas';
import { PALETTE } from './Palette';

/**
 * #981 (script 46, "The hilltop comes back"): glow-worms in the grass on Observatory Hill. Once the hilltop is green
 * they light up at dusk and through the night: small green-gold lights down in the grass, each pulsing slowly on its
 * own beat, fading in as the light goes and out again at dawn. "There are glow-worms in the grass. Right here."
 * Placed from a seed, so they lie in the same places every time.
 */
export const GLOW_WORMS = {
  /** how many to a square of the patch */
  perTile: 2.4,
  /** how big each light is (world units), and how far up off the ground */
  size: 0.085,
  up: 0.05,
  /** seconds to fade in or out */
  fade: 2.5,
  /** a pulse every this many seconds, give or take */
  beat: 3.2,
} as const;

interface Worm {
  e: pc.Entity;
  phase: number;
  beat: number;
}

/** A small seeded random, 0 … 1. */
function rnd(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class GlowWorms {
  private readonly root: pc.Entity;
  private worms: Worm[] = [];
  private t = 0;
  /** how lit they are now, 0 … 1 (fading toward `want`) */
  level = 0;
  /** lit (dusk or night, the hilltop green) */
  want = false;
  reducedMotion = false;
  private readonly mat: pc.StandardMaterial;

  /**
   * `cells`: the patch's squares, each with its ground's top (world). The worms lie scattered over them, the same
   * every time.
   */
  constructor(parent: pc.Entity, cells: { x: number; y: number; z: number }[]) {
    this.root = new pc.Entity('glow-worms');
    parent.addChild(this.root);
    this.mat = new pc.StandardMaterial();
    this.mat.diffuse = new pc.Color(0, 0, 0);
    this.mat.emissive = new pc.Color().fromString(PALETTE.glowWorm);
    this.mat.emissiveIntensity = 3.2;
    this.mat.useLighting = false;
    this.mat.update();
    const r = rnd(4600 + cells.length);
    const n = Math.round(cells.length * GLOW_WORMS.perTile);
    for (let i = 0; i < n; i++) {
      const c = cells[Math.floor(r() * cells.length)];
      const e = new pc.Entity('glow-worm');
      e.addComponent('render', { type: 'sphere', material: this.mat, castShadows: false, receiveShadows: false });
      e.setPosition(c.x + 0.1 + r() * 0.8, c.y + GLOW_WORMS.up, c.z + 0.1 + r() * 0.8);
      e.setLocalScale(0.001, 0.001, 0.001);
      this.root.addChild(e);
      this.worms.push({ e, phase: r() * Math.PI * 2, beat: GLOW_WORMS.beat * (0.7 + r() * 0.6) });
    }
    this.root.enabled = false;
  }

  /** How many there are, for tests. */
  get count(): number {
    return this.worms.length;
  }

  /** Where each one lies (world), for tests and the scene camera. */
  positions(): pc.Vec3[] {
    return this.worms.map((w) => w.e.getPosition());
  }

  /** Snaps lit or out at once (a load, a scene that needs them lit already). */
  set(on: boolean) {
    this.want = on;
    this.level = on ? 1 : 0;
    this.draw();
  }

  update(dt: number) {
    this.t += dt;
    const step = this.reducedMotion ? 1 : dt / GLOW_WORMS.fade;
    this.level = this.want ? Math.min(1, this.level + step) : Math.max(0, this.level - step);
    this.draw();
  }

  private draw() {
    this.root.enabled = this.level > 0;
    if (!this.root.enabled) return;
    for (const w of this.worms) {
      // a slow swell and fade, each on its own beat (held steady with reduced motion)
      const pulse = this.reducedMotion ? 0.85 : 0.55 + 0.45 * Math.max(0, Math.sin((this.t / w.beat) * Math.PI * 2 + w.phase));
      const s = GLOW_WORMS.size * this.level * pulse;
      w.e.setLocalScale(s, s, s);
    }
  }
}
