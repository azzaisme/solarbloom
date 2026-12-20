import { SHOWERS } from '../data/weather';
import { clearWaterLife, setWaterLife, type LifeSpot } from './WaterLife';

/** WaterLife's source key for the stream (one at a time: a save has one shower falling at most). */
export const STREAM_SOURCE = 'shower-stream';

/** How the stream comes and goes (seconds of the shower): it runs in as the rain starts, and dries as it stops. */
export const STREAM = {
  /** grows to full over this long from the shower's start */
  fillSeconds: 2,
  /** dries away over the shower's last this-many seconds */
  drySeconds: 8,
  /** across, at full (world units: a thin stream, narrower than the flume's own flow) */
  width: 0.55,
  /** lifted this far over the ground (clear of the turf, as the flume's water sits on its bed) */
  lift: 0.045,
  /**
   * (conductor, 17 Dec: it read thin and pale against the grass) white water every this-many tiles along it, so it
   * reads at a glance: the same churning foam as the pond's, a little narrower than the stream
   */
  foamEvery: 1.25,
  foamSize: 0.8,
};

/**
 * #981 (owner's pick A): the thin stream a story's shower runs down the spillway into the basin (data/weather
 * SHOWERS). Drawn as E28 water: WaterLife's flowing sheets (the stone flume's own water, `sheet`), one along each
 * stretch of the stream's course, and a little foam where it meets the pond. It follows `sim.weather.shower()` every
 * frame: it grows in as the rain starts, dries away over the shower's last seconds, and is gone the moment the shower
 * is (so a reload, a skip in time or anything else can never leave it running). Reduced motion: the water's own clock
 * stands still (WaterSurface), as it does for every other water.
 */
export class ShowerStream {
  /** the shower drawn now, how full (0 … 1), and the course it runs (cells), for tests and review */
  shown?: { id: string; k: number; sheets: number; course: readonly (readonly [number, number])[] };
  private lastK = -1;
  private lastId?: string;

  constructor(
    private readonly weather: { shower(): { id: string; left: number } | undefined },
    /** the drawn ground's top at a world point (the camera's own ground) */
    private readonly groundAt: (x: number, z: number) => number | undefined,
    private readonly island: () => boolean,
  ) {}

  update() {
    const sh = this.weather.shower();
    const def = sh && SHOWERS[sh.id];
    if (!sh || !def) {
      if (this.lastId !== undefined) clearWaterLife(STREAM_SOURCE);
      this.lastId = undefined;
      this.lastK = -1;
      this.shown = undefined;
      return;
    }
    const since = def.seconds - sh.left;
    const k = Math.max(0, Math.min(1, since / STREAM.fillSeconds, sh.left / STREAM.drySeconds));
    // rebuilt as it fills or dries (in small steps), or when the shower changes
    if (sh.id === this.lastId && Math.abs(k - this.lastK) < 0.02 && !(k === 1 && this.lastK !== 1)) return;
    this.lastId = sh.id;
    this.lastK = k;
    const course = this.island() ? def.stream.island : def.stream.standard;
    const spots = streamSpots(course, k, this.groundAt);
    if (spots.length) setWaterLife(STREAM_SOURCE, spots);
    else clearWaterLife(STREAM_SOURCE);
    this.shown = { id: sh.id, k, sheets: spots.filter((s) => s.kind === 'sheet').length, course };
  }

  /** Gone (a new game, the world rebuilt). */
  clear() {
    clearWaterLife(STREAM_SOURCE);
    this.lastId = undefined;
    this.lastK = -1;
    this.shown = undefined;
  }
}

/**
 * The stream along a course (cell coordinates; a cell's middle is +0.5), `k` full: a flat flowing sheet from each
 * point to the next, as wide as it is full, and foam at its end. Nothing while it is dry (k 0).
 */
export function streamSpots(course: readonly (readonly [number, number])[], k: number, groundAt: (x: number, z: number) => number | undefined): LifeSpot[] {
  if (k <= 0.001 || course.length < 2) return [];
  const out: LifeSpot[] = [];
  for (let i = 0; i + 1 < course.length; i++) {
    const [ax, az] = course[i];
    const [bx, bz] = course[i + 1];
    const x = ax + 0.5;
    const z = az + 0.5;
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const y = Math.max(groundAt(x, z) ?? 0, groundAt(bx + 0.5, bz + 0.5) ?? 0) + STREAM.lift;
    out.push({
      kind: 'sheet',
      x,
      z,
      y,
      // a sheet's local +x is world (cos yaw, -sin yaw)
      yaw: Math.atan2(-dz, dx),
      size: STREAM.width * k,
      range: 0.012,
      reach: len,
      phase: i,
      edge: 0,
      t0: -1e6,
      d: 0,
    });
  }
  // white water along it, every STREAM.foamEvery tiles (the turns and the falls catch it), then where it meets the pond
  const sheets = out.slice();
  for (const sh of sheets) {
    for (let d = STREAM.foamEvery / 2; d < (sh.reach ?? 0); d += STREAM.foamEvery)
      out.push({ ...sh, kind: 'foam', x: sh.x + Math.cos(sh.yaw) * d, z: sh.z - Math.sin(sh.yaw) * d, size: STREAM.foamSize * k, reach: undefined, range: 0, phase: sh.phase + d });
  }
  const [ex, ez] = course[course.length - 1];
  const last = sheets.at(-1);
  if (last) out.push({ ...last, kind: 'foam', x: ex + 0.5, z: ez + 0.5, size: STREAM.width * 1.4 * k, reach: undefined, range: 0 });
  return out;
}
