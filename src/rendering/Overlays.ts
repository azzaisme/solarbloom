import * as pc from 'playcanvas';
import { HOUSE_INSIDE } from '../data/oldcity';
import type { WallPlace } from './WallArt';
import type { TileData } from '../core/types';
import type { Sim } from '../gameplay/Sim';
import { mat, PALETTE } from './Materials';
import { group, shape } from './Shapes';
import { SLAB_TOP } from './SceneBuilder';
import { glowMaterial, glowTileMesh } from './TileFx';
import { pavingOverlayLift } from './PavingSurface';
import { Hologram, type HoloShape } from './Hologram';
import { PathPreview } from './PathPreview';
import type { SurfaceStyle } from './GroundSurface';
import { faceTileMarker, FLAT_MARKER, markerSlope, markerShimmerMesh, tileMarkerMesh, type MarkerView, type TileMarkerKind } from './TileMarker';

export type OverlayTone = 'hover' | 'ok' | 'bad' | 'info' | 'mega';
const TONE: Record<OverlayTone, string> = { hover: PALETTE.signal.hover, ok: PALETTE.signal.ok, bad: PALETTE.signal.bad, info: PALETTE.signal.info, mega: PALETTE.gold };
const TONES = Object.keys(TONE) as OverlayTone[];
type FrameTone = Exclude<OverlayTone, 'mega'> | 'restore';
const FRAME: Record<FrameTone, TileMarkerKind> = { hover: 'hover', ok: 'valid', bad: 'invalid', info: 'selected', restore: 'restore' };

/** #849: a footprint's size: squares a side, or [across, deep]. */
export type FootSize = number | [number, number];
const footDims = (s: FootSize): [number, number] => (typeof s === 'number' ? [s, s] : s);

/**
 * Hover frame, placement ghost and radius tiles. (E24 #609: the old first-tile arrow is retired; rendering/Waymark marks the goal.) Look 3.14: the frame and the radius / pulse-preview tiles are
 * glowing tile outlines with a soft inner fill (shared meshes, one shared material per tone and use).
 */
export class Overlays {
  private frame: pc.Entity;
  private frameSlope = FLAT_MARKER;
  private frameMi: pc.MeshInstance;
  private frameTone: FrameTone = 'hover';
  private frameAt?: { roofId: string; x: number; z: number };
  private frameMat = glowMaterial(PALETTE.pure.white, 1.25);
  private shimmerMat = glowMaterial(PALETTE.pure.white, 2.6);
  private shimmer: pc.Entity;
  reducedMotion = false;
  private device: pc.GraphicsDevice;
  /** Radius tiles breathe separately from the primary marker. */
  private radiusMats = {} as Record<OverlayTone, pc.StandardMaterial>;
  private radiusTone?: OverlayTone;
  megaCharge = 0;
  private radiusMis: pc.MeshInstance[] = [];
  private ghost: pc.Entity;
  private ghostBox: pc.Entity;
  private radius: pc.Entity[] = [];
  private radiusRoot: pc.Entity;
  private time = 0;
  private frameSize = 1;
  /** #849: the frame's depth (z), when the footprint isn't square */
  private frameDepth = 1;
  private gridLines: pc.Entity;
  /** E19: the build hologram (replaces the plain ghost box when given a shape). */
  readonly holo: Hologram;
  /** #916: laid ground's placement preview: the joined-up shape it would make, see-through, in its style */
  readonly path: PathPreview;
  /** #916: the surface already laid on a cell (the game hands in ChunkRenderer.styleFor), so the preview joins it */
  pathStyleOf?: (t: TileData | undefined) => SurfaceStyle | undefined;

  constructor(
    private sim: Sim,
    parent: pc.Entity,
  ) {
    const root = group(parent, 'overlays');
    this.device = pc.AppBase.getApplication()!.graphicsDevice;
    for (const t of TONES) {
      this.radiusMats[t] = glowMaterial(TONE[t]);
    }
    this.frame = group(root, 'frame');
    this.frameMi = new pc.MeshInstance(tileMarkerMesh(this.device, 'hover'), this.frameMat);
    this.frame.addComponent('render', { meshInstances: [this.frameMi], castShadows: false, receiveShadows: false });
    this.shimmer = group(this.frame, 'restore-glints');
    this.shimmer.addComponent('render', { meshInstances: [new pc.MeshInstance(markerShimmerMesh(this.device, 'restore'), this.shimmerMat)], castShadows: false, receiveShadows: false });
    this.shimmer.enabled = false;
    this.frame.enabled = false;
    this.ghost = group(root, 'ghost');
    this.ghostBox = shape(this.ghost, 'box', mat(TONE.ok, { opacity: 0.5, unlit: true }), { receive: false });
    this.ghost.enabled = false;
    this.holo = new Hologram(this.device, root);
    this.path = new PathPreview(this.device, root, sim.grid, (t) => this.pathStyleOf?.(t));
    // Faint tile boundaries, shown only while building.
    this.gridLines = group(root, 'buildGrid');
    const lineMat = mat(PALETTE.signal.gridLine, { opacity: 0.45, unlit: true });
    for (const r of sim.grid.rooftops) {
      if (!r.unlocked || r.preview) continue;
      const y = r.origin[1] + r.height + SLAB_TOP + 0.012;
      for (let i = 0; i <= r.width; i++) shape(this.gridLines, 'box', lineMat, { pos: [r.origin[0] + i, y, r.origin[2] + r.depth / 2], scale: [0.04, 0.01, r.depth], receive: false });
      for (let i = 0; i <= r.depth; i++) shape(this.gridLines, 'box', lineMat, { pos: [r.origin[0] + r.width / 2, y, r.origin[2] + i], scale: [r.width, 0.01, 0.04], receive: false });
    }
    this.gridLines.enabled = false;
    this.radiusRoot = group(root, 'radius');
  }

  private fillRadiusPool(count: number) {
    const tileMesh = glowTileMesh(this.device, 1);
    while (this.radius.length < count) {
      const e = group(this.radiusRoot, 'radiusTile');
      const mi = new pc.MeshInstance(tileMesh, this.radiusMats.info);
      e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
      e.enabled = false;
      this.radius.push(e);
      this.radiusMis.push(mi);
    }
  }

  private footprintCenter(roofId: string, x: number, z: number, size: FootSize): pc.Vec3 {
    const r = this.sim.grid.roof(roofId)!;
    const [w, d] = footDims(size);
    // E21.24: on its terrace
    return new pc.Vec3(r.origin[0] + x + w / 2, r.origin[1] + r.height + SLAB_TOP + 0.02 + this.sim.grid.groundOffset(roofId, x, z), r.origin[2] + z + d / 2);
  }

  /** `size`: squares a side, or (#849) [across, deep] for a footprint that isn't square. */
  showFrame(roofId: string, x: number, z: number, size: FootSize, tone: FrameTone) {
    const [w, d] = footDims(size);
    if (this.frameTone !== tone || this.frameSize !== w || this.frameDepth !== d) {
      this.frameTone = tone;
      this.frameMat.emissiveIntensity = tone === 'restore' ? 2.4 : 1.25;
      this.frameSize = w;
      this.frameDepth = d;
      this.frameMi.mesh = tileMarkerMesh(this.device, FRAME[tone], w, d);
    }
    const p = this.footprintCenter(roofId, x, z, size);
    let lift = 0;
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < d; dz++) {
        lift = Math.max(lift, pavingOverlayLift(this.sim.grid, this.sim.grid.peek(roofId, x + dx, z + dz)));
      }
    }
    this.frameSlope = w === 1 && d === 1 ? markerSlope(this.sim.grid, roofId, x, z) : FLAT_MARKER;
    this.frame.setPosition(p.x, p.y + lift + 0.024 + this.frameSlope.lift, p.z);
    faceTileMarker(this.frame, undefined, this.frameSlope);
    this.frameAt = { roofId, x, z };
    this.shimmer.enabled = tone === 'restore' && !this.reducedMotion;
    this.frame.enabled = true;
  }

  framesTile(tile: TileData): boolean {
    const at = this.frameAt;
    return !!at && this.frame.enabled && tile.roofId === at.roofId && tile.x >= at.x && tile.z >= at.z
      && tile.x < at.x + this.frameSize && tile.z < at.z + this.frameDepth;
  }

  showGrid(on: boolean) {
    this.gridLines.enabled = on;
  }

  hideFrame() {
    this.frame.enabled = false;
  }

  showGhost(roofId: string, x: number, z: number, size: FootSize, ok: boolean, height = 0.5, shape?: HoloShape) {
    const p = this.footprintCenter(roofId, x, z, size);
    const [w, d] = footDims(size);
    if (shape) {
      // E19: a hologram of the real thing, projected from bloombot's eyes
      this.ghost.enabled = false;
      this.holo.show(shape, p.x, p.y, p.z, w, ok ? 'ok' : 'bad', d);
      this.showFrame(roofId, x, z, size, ok ? 'ok' : 'bad');
      return;
    }
    this.holo.hide();
    this.ghost.setPosition(p.x, p.y + height / 2, p.z);
    this.ghostBox.setLocalScale(w - (w === d ? w * 0.08 : 0.08), height, d - (w === d ? d * 0.08 : 0.08));
    this.ghostBox.render!.material = mat(ok ? TONE.ok : TONE.bad, { opacity: 0.5, unlit: true });
    this.ghost.enabled = true;
    this.showFrame(roofId, x, z, size, ok ? 'ok' : 'bad');
  }

  /** #854: a wall piece's hologram, hung where it would go on its wall (no frame on the floor: it takes no square). */
  showWallGhost(kind: string, place: WallPlace, ok: boolean, photo?: string) {
    this.ghost.enabled = false;
    this.hideFrame();
    const l = this.sim.grid.layer(HOUSE_INSIDE.layer);
    const y = (l?.origin[1] ?? HOUSE_INSIDE.origin[1]) + (l?.height ?? HOUSE_INSIDE.height) + SLAB_TOP;
    this.holo.showWall(kind, [HOUSE_INSIDE.origin[0], y, HOUSE_INSIDE.origin[2]], place, ok ? 'ok' : 'bad', photo);
  }

  hideGhost() {
    this.ghost.enabled = false;
    this.holo.hide();
    this.path.hide();
  }

  /**
   * #916: laid ground's preview in place of the green square: `ok` squares as the joined-up path they would make
   * (see-through, in `style`, rounding and filling with what is laid beside them), `bad` ones faintly red, with the
   * hover frame round the square aimed at when it is just one.
   */
  showPath(ok: readonly TileData[], bad: readonly TileData[], style: SurfaceStyle) {
    this.ghost.enabled = false;
    this.holo.hide();
    this.hideDragTiles();
    this.path.show(ok, bad, style);
  }

  showRadius(tiles: TileData[], tone: OverlayTone = 'info') {
    if (tiles.length > this.radius.length) this.fillRadiusPool(tiles.length);
    const m = this.radiusMats[tone];
    const retone = this.radiusTone !== tone;
    this.radiusTone = tone;
    this.radius.forEach((e, i) => {
      const t = tiles[i];
      if (!t) {
        e.enabled = false;
        return;
      }
      const [x, y, z] = this.sim.grid.tileWorld(t);
      const slope = markerSlope(this.sim.grid, t.roofId, t.x, t.z);
      e.setPosition(x, y + SLAB_TOP + pavingOverlayLift(this.sim.grid, t) + 0.028 + slope.lift, z);
      faceTileMarker(e, undefined, slope);
      if (retone || !e.enabled) this.radiusMis[i].material = m;
      e.enabled = true;
    });
  }

  /** VFX 1: the outline of an area (a Mega Pulse's): glowing edges where its tiles meet ground outside it */
  private edges: pc.Entity[] = [];

  /**
   * VFX 1: shows the perimeter of `tiles` (one outline round the whole area) instead of a frame on every tile: a
   * glowing edge wherever a tile in it borders one that isn't. Replaces any radius tiles shown.
   */
  showOutline(tiles: TileData[], tone: OverlayTone = 'mega') {
    for (const e of this.radius) e.enabled = false;
    const key = (roofId: string, x: number, z: number) => `${roofId}|${x}|${z}`;
    const inside = new Set(tiles.map((t) => key(t.roofId, t.x, t.z)));
    const m = this.radiusMats[tone];
    this.radiusTone = tone;
    let n = 0;
    for (const t of tiles) {
      const [x, y0, z] = this.sim.grid.tileWorld(t);
      const slope = markerSlope(this.sim.grid, t.roofId, t.x, t.z);
      const y = y0 + SLAB_TOP + pavingOverlayLift(this.sim.grid, t) + 0.03 + slope.lift;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (inside.has(key(t.roofId, t.x + dx, t.z + dz))) continue;
        let e = this.edges[n];
        if (!e) {
          e = shape(this.radiusRoot, 'box', m, { receive: false });
          e.render!.castShadows = false;
          this.edges.push(e);
        }
        e.render!.meshInstances[0].material = m;
        e.setPosition(x + dx * 0.5, y + (dx * slope.dx + dz * slope.dz) * 0.5, z + dz * 0.5);
        // a little over a tile long, so the corners meet
        faceTileMarker(e, undefined, slope, dx ? 0.07 : 1.07, dx ? 1.07 : 0.07, 0.014);
        e.enabled = true;
        n++;
      }
    }
    for (let i = n; i < this.edges.length; i++) this.edges[i].enabled = false;
  }

  hideRadius() {
    for (const e of this.radius) e.enabled = false;
    for (const e of this.edges) e.enabled = false;
  }

  /** Build mode's drag: the squares a drag will lay (green) and the ones it can't (red), each its own tile glow. */
  private drag: { e: pc.Entity; mi: pc.MeshInstance }[] = [];
  private dragMats = { ok: glowMaterial(TONE.ok, 1.1), bad: glowMaterial(TONE.bad, 1.1) };

  /**
   * Shows a drag's squares: `ok` ones in the placing green, `bad` ones in red. They stay until `hideDrag` (the
   * radius tiles and the frame are separate, and keep working beside them).
   */
  showDrag(ok: readonly TileData[], bad: readonly TileData[]) {
    const n = ok.length + bad.length;
    const mesh = glowTileMesh(this.device, 1);
    while (this.drag.length < n) {
      const e = group(this.radiusRoot, 'dragTile');
      const mi = new pc.MeshInstance(mesh, this.dragMats.ok);
      e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
      e.enabled = false;
      this.drag.push({ e, mi });
    }
    this.drag.forEach(({ e, mi }, i) => {
      const t = i < ok.length ? ok[i] : bad[i - ok.length];
      if (!t) {
        e.enabled = false;
        return;
      }
      const [x, y, z] = this.sim.grid.tileWorld(t);
      const slope = markerSlope(this.sim.grid, t.roofId, t.x, t.z);
      e.setPosition(x, y + SLAB_TOP + pavingOverlayLift(this.sim.grid, t) + 0.03 + slope.lift, z);
      faceTileMarker(e, undefined, slope);
      mi.material = i < ok.length ? this.dragMats.ok : this.dragMats.bad;
      e.enabled = true;
    });
  }

  hideDrag() {
    this.hideDragTiles();
    this.path.hide();
  }

  private hideDragTiles() {
    for (const d of this.drag) d.e.enabled = false;
  }

  /** How many drag squares are showing (tests and the review shots read it): glow squares, or a path's preview. */
  get dragShown(): number {
    return this.drag.filter((d) => d.e.enabled).length + this.path.shown;
  }

  update(dt: number, view?: MarkerView, night = 0, findingSalvage = false) {
    this.time += dt;
    this.holo.update(dt);
    if (this.frame.enabled) {
      if (view && this.frameTone === 'restore') faceTileMarker(this.frame, view, this.frameSlope);
      if (this.frameTone === 'restore') this.frameMat.emissiveIntensity = 2.4 - 1.36 * night;
      // Keep Pulse available while the gold light leads the eye to salvage.
      // Never dim placement, refusal or high-contrast feedback.
      const presence = findingSalvage && this.frameTone === 'restore' ? 1 - .64 * Math.min(1, Math.max(0, night)) : 1;
      this.frameMat.opacity = this.frameTone === 'info' && !this.reducedMotion ? 0.91 + 0.09 * Math.sin(this.time * 3.2) : presence;
      this.frameMat.update();
      this.shimmer.enabled = this.frameTone === 'restore' && !this.reducedMotion;
      if (this.shimmer.enabled) {
        this.shimmer.setLocalPosition(0, 0.02 + 0.021 * Math.sin(this.time * 2.2), 0);
        this.shimmerMat.opacity = presence * (0.65 + 0.22 * Math.sin(this.time * 2.2));
        this.shimmerMat.update();
      }
    }
    if (this.radiusTone && (this.radius[0]?.enabled || this.edges[0]?.enabled)) {
      // The preview tiles breathe softly together, a little out of step with the hover frame.
      const m = this.radiusMats[this.radiusTone];
      m.opacity = this.radiusTone === 'mega' ? 0.4 + 0.6 * this.megaCharge : this.reducedMotion ? 0.69 : 0.62 + 0.18 * Math.sin(this.time * 3.2);
      m.update();
    }
  }
}
