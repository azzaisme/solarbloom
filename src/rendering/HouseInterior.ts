import * as pc from 'playcanvas';
import { SLAB_TOP } from '../core/Picking';
import type { Decoration } from '../core/Decor';
import { curtainWindow, faceOf, alongOf, wallKind, wallSpan, type WallPiece, type WallRoom } from '../core/WallDecor';
import { spotY, WALL, WALL_PIECE } from '../data/wallDecor';
import { drawWallPiece, wallFrame, type WallPlace, type WallSink } from './WallArt';
import { PicBuilder, picLoaded, picMaterial } from './WallPics';
import { HOUSE_INSIDE } from '../data/oldcity';
import type { Sim } from '../gameplay/Sim';
import { MeshBuilder } from './ChunkRenderer';
import { drawDecor } from './DecorArt';
import { decorSize } from '../data/cozy';
import { FoliageBuilder, foliageMaterial } from './Foliage';
import { ceilingBeams, drawCeilingBeam, drawInnerWall, drawInnerWallCap, drawCoals, drawFlameTongue, drawRoom, pieceSpot, FIRE_BASE, FIRE_TONGUES, fireX, FIREPLACE, INNER_WALL, innerWallPieces, NOOK_LAMP, pieceSinks, type HouseSink, type InnerWallPiece } from './HouseArt';
import { HouseTexBuilder, houseTexHasRelief, houseTexLoaded, houseTexMaterial, type HouseTexKey } from './HouseTex';
import { floorLookAt, houseFloor } from '../data/houseInside';
import { color, glow, PALETTE } from './Materials';
import { LIGHTING } from '../data/lights';
import { MODELS, ModelBatch } from './Models';
import { vertexColourMaterial } from './Shapes';
import type { Lod, TreeGeo } from './TreeGen';
import type { VPrim } from './Shapes';

/**
 * #782: the inside of Bloombot's house, drawn where its layer stands (high over the park, out of sight from outside)
 * and shown only while Bloombot is in it: the room of its level, its furniture, the keepsakes on the shelf, the
 * decorations placed inside, and a warm lamp that lights it day and night. Rebuilt only when one of those changes.
 */
export class HouseInterior {
  private root: pc.Entity;
  private parts: pc.Entity[] = [];
  private buffers: pc.VertexBuffer[] = [];
  private lamp: pc.Entity;
  /** #860: a light of its own in each room beyond the main one (the kitchen, the bedroom), so its walls aren't dark */
  private roomLamps: pc.Entity[] = [];
  /** #859: the Home's fire, a warm flickering light in its corner (brighter as the day goes), and the reading nook's lamp */
  private fire: pc.Entity;
  /** #859: the flames, a tongue each (FIRE_TONGUES), sharing one mesh; shown at the Home */
  private tongues: pc.Entity[] = [];
  private tongueMesh?: pc.Mesh;
  /** #859: the coals under the logs (rebuilt with the room), self-lit like the flames */
  private coals?: pc.Entity;
  private nookLamp: pc.Entity;
  private flicker = 0;
  private key = '';
  /** #860: the inner walls' stretches, each its own entity so it can sink for the camera */
  private walls: { piece: InnerWallPiece; body: pc.Entity; cap?: pc.Entity; h: number; hung?: { e: pc.Entity; top: number }[] }[] = [];
  /** #843: the pieces hung on the outer walls (they never sink), and every clock's hands and string of bulbs */
  private hung: pc.Entity[] = [];
  private clocks: { pivot: pc.Entity; hour: pc.Entity; minute: pc.Entity }[] = [];
  private bulbs: { e: pc.Entity; light?: pc.Entity }[] = [];
  private lastT = 0;

  constructor(
    private sim: Sim,
    parent: pc.Entity,
    private device: pc.GraphicsDevice,
    /** the decorations placed inside (the game's Cozy) */
    private decor: () => Decoration[],
    /** keepsakes found so far (they stand on the shelf) */
    private keepsakes: () => number,
    /** #843: the pieces hung on its walls, and a photo frame's photo (its small copy) by id */
    private hanging: () => WallPiece[] = () => [],
    private photo: (id: string | undefined) => string | undefined = () => undefined,
  ) {
    this.root = new pc.Entity('house-inside');
    this.root.enabled = false;
    parent.addChild(this.root);
    this.lamp = new pc.Entity('house-lamp');
    this.lamp.addComponent('light', { type: 'omni', color: color(PALETTE.house.lamp), intensity: 1.4, range: 9, castShadows: false });
    this.root.addChild(this.lamp);
    this.fire = new pc.Entity('house-fire');
    this.fire.addComponent('light', { type: 'omni', color: color(PALETTE.house.fire), intensity: FIRE_LIGHT.day, range: FIRE_LIGHT.range, castShadows: false });
    this.root.addChild(this.fire);
    this.nookLamp = new pc.Entity('house-nook-lamp');
    this.nookLamp.addComponent('light', { type: 'omni', color: color(PALETTE.house.lamp), intensity: 0.9, range: 3.2, castShadows: false });
    this.root.addChild(this.nookLamp);
  }

  get visible(): boolean {
    return this.root.enabled;
  }

  /**
   * Shows the room (rebuilt first when something in it changed) or hides it. #860: `view` (Bloombot's spot in the
   * room's cells and the camera's in the world) sinks each inner wall standing between them.
   */
  update(show: boolean, view?: { bot: { x: number; z: number }; cam: pc.Vec3 }) {
    const h = this.sim.house;
    if (!show || !h.hasInside()) {
      this.root.enabled = false;
      return;
    }
    const decor = this.decor();
    // #875: and where each piece of furniture stands, and how it is turned (the player can move them)
    const layout = h.furniture().map((f) => `${f.id}@${f.x},${f.z},${f.rot}`).join(',');
    const hung = this.hanging().filter((p) => h.isInside(p.roofId));
    const key = `${h.level}|${this.keepsakes()}|${decor.map((d) => `${d.key}:${d.kind}:${d.rot}`).join(',')}|${layout}|${hung.map((p) => `${p.key}:${p.kind}:${p.photo ?? ''}`).join(',')}|${MODELS ? 1 : 0}`;
    if (key !== this.key) this.rebuild(decor, key, hung);
    this.root.enabled = true;
    this.sinkWalls(view);
    this.burn();
    this.tick();
  }

  /**
   * #859: the fire flickers (a few slow waves, never a strobe), and lights its corner more as the daylight goes: by
   * night it is the room's warmest light.
   */
  private burn() {
    if (!this.fire.enabled) return;
    const t = performance.now() / 1000;
    this.flicker = 0.5 * Math.sin(t * 7.3) + 0.3 * Math.sin(t * 12.9 + 1.7) + 0.2 * Math.sin(t * 3.1 + 0.4);
    this.fire.light!.intensity = this.fireIntensity() * (1 + FIRE_LIGHT.flicker * this.flicker);
    // each tongue rises and falls on its own wave, out of step with the others, and all leap with the light
    FIRE_TONGUES.forEach((g, i) => {
      const e = this.tongues[i];
      if (!e) return;
      const wave = Math.sin(t * g.rate + g.phase);
      const k = 1 + FIRE_LIGHT.tongue * wave + FIRE_LIGHT.tongue * 0.8 * this.flicker;
      e.setLocalScale(g.w * (1 - 0.08 * Math.sin(t * g.rate * 0.7 + g.phase)), g.h * k, g.w);
      e.setLocalEulerAngles(g.lean + 3 * Math.sin(t * g.rate * 0.5 + g.phase * 2), 0, 0);
    });
  }

  /** #859: each tongue of flame now: its height (m), for tests and the review. */
  flames(): number[] {
    return this.tongues.filter((e) => e.enabled).map((e) => e.getLocalScale().y);
  }

  /** #859: the flames over the fireplace's logs (made once, then moved with the room; hidden with no fireplace). */
  private placeFlames(fp: { x: number; z: number; d: number } | undefined, ox: number, y: number, oz: number) {
    if (fp) {
      const cb = new MeshBuilder();
      drawCoals({ add: (type, hex, p, s, glow) => cb.add(type, hex, p, s, glow) }, ox + fireX(fp.x), y, oz + fp.z + fp.d / 2);
      const m = cb.build(this.device);
      if (m) {
        this.coals = new pc.Entity('house-coals');
        this.coals.addComponent('render', { meshInstances: [new pc.MeshInstance(m, fireMaterial())], castShadows: false, receiveShadows: false });
        this.root.addChild(this.coals);
        this.parts.push(this.coals);
      }
    }
    if (fp && !this.tongueMesh) {
      const mb = new MeshBuilder();
      drawFlameTongue({ add: (type, hex, p, s, glow) => mb.add(type, hex, p, s, glow) });
      this.tongueMesh = mb.build(this.device);
      for (const g of FIRE_TONGUES) {
        const e = new pc.Entity('house-flame');
        e.addComponent('render', { meshInstances: [new pc.MeshInstance(this.tongueMesh!, fireMaterial())], castShadows: false, receiveShadows: false });
        e.setLocalScale(g.w, g.h, g.w);
        e.setLocalEulerAngles(g.lean, 0, 0);
        this.root.addChild(e);
        this.tongues.push(e);
      }
    }
    FIRE_TONGUES.forEach((g, i) => {
      const e = this.tongues[i];
      if (!e) return;
      e.enabled = !!fp;
      if (fp) e.setPosition(ox + fireX(fp.x) + g.dx, y + FIRE_BASE, oz + fp.z + fp.d / 2 + g.dz);
    });
  }

  /** #859: the fire's light now, before its flicker: from FIRE_LIGHT.day by day to FIRE_LIGHT.night in the dark. */
  fireIntensity(): number {
    const dark = 1 - (this.sim.clock?.daylight() ?? 1);
    return FIRE_LIGHT.day + (FIRE_LIGHT.night - FIRE_LIGHT.day) * Math.max(0, Math.min(1, dark));
  }

  /** #859: the fire's light (tests and the review): on, where it is (cells), how far it reaches, how bright now. */
  fireLight(): { on: boolean; x: number; z: number; range: number; intensity: number } | undefined {
    if (!this.fire.enabled) return undefined;
    const [ox, , oz] = HOUSE_INSIDE.origin;
    const p = this.fire.getPosition();
    return { on: this.root.enabled, x: p.x - ox, z: p.z - oz, range: this.fire.light!.range, intensity: this.fire.light!.intensity };
  }

  /** #860: each inner wall eases toward its height: low while it stands between the camera and Bloombot, else tall. */
  private sinkWalls(view?: { bot: { x: number; z: number }; cam: pc.Vec3 }) {
    const now = performance.now();
    const dt = this.lastT ? Math.min(0.1, (now - this.lastT) / 1000) : 1;
    this.lastT = now;
    const [ox, , oz] = HOUSE_INSIDE.origin;
    const y = this.floorY();
    const k = 1 - Math.exp(-10 * dt);
    for (const w of this.walls) {
      // a stretch of inner wall and its doorway's lintel sink as the whole wall does (a wall is one piece)
      const low = !!view && pieceSinks(w.piece, [view.bot.x, view.bot.z], [view.cam.x - ox, view.cam.z - oz]);
      const goal = low ? INNER_WALL.low : HOUSE_INSIDE.wall;
      w.h += (goal - w.h) * k;
      if (Math.abs(goal - w.h) < 0.002) w.h = goal;
      // #843: a piece hung on this wall goes out of sight with it as it sinks (never left hanging in the air)
      for (const g of w.hung ?? []) g.e.enabled = w.h >= g.top - 0.01;
      if (w.piece.lintel || w.piece.beam) {
        w.body.enabled = w.h > INNER_WALL.doorTop + 0.05;
        continue;
      }
      w.body.setLocalScale(1, w.h, 1);
      w.cap?.setLocalPosition(0, y + w.h, 0);
    }
  }

  /**
   * #854: how tall the wall is now at a place along a face (m): an inner wall's stretch as it has sunk for the camera,
   * any other wall its full height. What the pointer can aim at on it.
   */
  wallHeightAt(side: 'n' | 'e' | 's' | 'w', line: number, along: number): number {
    const ns = side === 'n' || side === 's';
    const w = this.walls.find(({ piece: { line: [x0, z0, x1, z1], lintel, beam } }) => !lintel && !beam && (ns ? z0 === line && z1 === line && along >= x0 && along <= x1 : x0 === line && x1 === line && along >= z0 && along <= z1));
    return w ? w.h : HOUSE_INSIDE.wall;
  }

  /**
   * #860: each stretch of inner wall now: where it stands (cells), the whole wall it is part of and how tall it is
   * (tests and the review).
   */
  wallsNow(): { line: [number, number, number, number]; wall: [number, number, number, number]; h: number }[] {
    return this.walls.filter((w) => !w.piece.lintel && !w.piece.beam).map((w) => ({ line: w.piece.line, wall: w.piece.wall ?? w.piece.line, h: w.h }));
  }

  /** Each doorway's lintel now: the wall it is part of, the height it follows and whether it shows (tests and the review). */
  lintelsNow(): { wall: [number, number, number, number]; h: number; shown: boolean }[] {
    return this.walls.filter((w) => w.piece.lintel).map((w) => ({ wall: w.piece.wall ?? w.piece.line, h: w.h, shown: w.body.enabled }));
  }

  /** #860: is a stretch of inner wall standing tall now (for tests and the review)? */
  wallHeights(): number[] {
    return this.walls.filter((w) => !w.piece.lintel && !w.piece.beam).map((w) => w.h);
  }

  /** #861: is each ceiling beam shown now (for tests and the review)? */
  beamsShown(): boolean[] {
    return this.walls.filter((w) => w.piece.beam).map((w) => w.body.enabled);
  }

  /**
   * #843: hangs the pieces on the walls, a group to each stretch of inner wall and spot (so a group sinks out of sight
   * with its wall) and one for the outer walls' spots, which never sink: the camera stands inside the room, above it,
   * so an outer wall near it is behind it and out of view.
   */
  private hang(hung: WallPiece[]) {
    const h = this.sim.house;
    const room: WallRoom = { level: h.level, room: h.room(), furniture: h.furniture(), walls: h.walls(), rooms: h.rooms() };
    const [ox, , oz] = HOUSE_INSIDE.origin;
    const y = this.floorY();
    type Wall = HouseInterior['walls'][number];
    const groups = new Map<string, { wall?: Wall; top: number; pieces: { p: WallPiece; place: WallPlace }[] }>();
    for (const p of hung) {
      const def = WALL_PIECE[p.kind];
      const k = wallKind(room, p.x, p.z, p.side);
      if (!def || (k !== 'outer' && k !== 'inner')) continue;
      const { side, line } = faceOf(p);
      const along = def.window ? curtainWindow(room, p) : alongOf(p) + 0.5;
      if (along === undefined) continue;
      const ns = side === 'n' || side === 's';
      const wall =
        k === 'inner'
          ? this.walls.find(({ piece: { line: [x0, z0, x1, z1], lintel, beam } }) => !lintel && !beam && (ns ? z0 === line && z1 === line && along > x0 && along < x1 : x0 === line && x1 === line && along > z0 && along < z1))
          : undefined;
      const top = def.window ? WALL.curtain.top : spotY(p.high) + def.h / 2;
      // one group per stretch of inner wall (it sinks as one), and one per face of the outer walls
      const gk = `${wall ? this.walls.indexOf(wall) : `outer-${side}${line}`}|${p.high ? 1 : 0}`;
      const g = groups.get(gk) ?? { wall, top: 0, pieces: [] };
      g.top = Math.max(g.top, top);
      g.pieces.push({ p, place: { side, line, along, high: p.high, inner: k === 'inner', bottom: def.window ? wallSpan(room, p.kind, p)?.y0 : undefined } });
      groups.set(gk, g);
    }
    for (const g of groups.values()) {
      const root = new pc.Entity('house-hung');
      this.root.addChild(root);
      this.parts.push(root);
      const b = new MeshBuilder();
      const tb = new HouseTexBuilder();
      const pb = new PicBuilder();
      const bulbs = new MeshBuilder();
      /** where each string of lights shines from: the middle of its loop, out in the room (BULBS.out) */
      const lit: [number, number, number][] = [];
      const sink: WallSink = {
        add: (type, hex, p, sc, glow) => b.add(type, hex, p, sc, glow),
        tex: (name, hex, p, sc) => tb.box(name, hex, p, sc),
        pic: (img, p, w, hh, r, n, shape) => {
          if (drawing) (this.picsAt.get(drawing) ?? this.picsAt.set(drawing, []).get(drawing)!).push(img);
          pb.add(img, p, w, hh, r, n, shape);
        },
        bulb: (p, r) => {
          bulbs.add('sphere', PALETTE.walls.bulb, p, r * 2, 1);
        },
        hands: (p, n, r, len) => {
          this.clocks.push(this.clockHands(root, p, n, r, len));
        },
      };
      let drawing = '';
      for (const { p, place } of g.pieces) {
        drawing = p.key;
        drawWallPiece(sink, p.kind, [ox, y, oz], place, p.x * 7 + p.z * 13 + (p.high ? 5 : 0), this.photo(p.photo));
        drawing = '';
        if (WALL_PIECE[p.kind]?.glows) lit.push(wallFrame([ox, y, oz], place).at(0, spotY(place.high) - BULBS.below, BULBS.out));
        this.hungAt.push({ key: p.key, e: root });
      }
      const list: pc.MeshInstance[] = [];
      const m = b.build(this.device);
      if (m) list.push(new pc.MeshInstance(m, vertexColourMaterial()));
      for (const t of tb.build(this.device)) list.push(new pc.MeshInstance(t.mesh, houseTexMaterial(this.device, t.name)));
      for (const t of pb.build(this.device)) list.push(new pc.MeshInstance(t.mesh, picMaterial(this.device, t.img)));
      if (list.length) root.addComponent('render', { meshInstances: list, castShadows: false, receiveShadows: true });
      const bm = bulbs.build(this.device);
      if (bm) {
        const e = new pc.Entity('house-bulbs');
        e.addComponent('render', { meshInstances: [new pc.MeshInstance(bm, bulbMaterial())], castShadows: false, receiveShadows: false });
        root.addChild(e);
        this.bulbs.push({ e });
        for (const at of lit) {
          if (this.bulbs.filter((q) => q.light).length >= BULBS.max) break;
          const light = new pc.Entity('house-bulbs-light');
          light.addComponent('light', { type: 'omni', color: color(PALETTE.walls.bulb), intensity: 0, range: BULBS.range, castShadows: false });
          light.setPosition(at[0], at[1], at[2]);
          root.addChild(light);
          this.bulbs.push({ e, light });
        }
      }
      if (g.wall) (g.wall.hung ??= []).push({ e: root, top: g.top });
      else this.hung.push(root);
    }
  }

  /** #857: the pictures drawn on each hung piece (a painting's name, or a photo's small copy), by its key */
  private picsAt = new Map<string, string[]>();
  /** #936: the look each square of the floor was drawn in (`x,z` → look), and every texture the room's meshes wear */
  private floorLooks = new Map<string, number>();
  private texKeys = new Set<HouseTexKey>();

  /**
   * #857: the pictures drawn on a hung piece now (a painting's name, or a photo's data URL) and whether each one's
   * image has loaded onto its material (tests and the review).
   */
  picsOn(key: string): { img: string; loaded: boolean }[] {
    return (this.picsAt.get(key) ?? []).map((img) => ({ img, loaded: picLoaded(img) }));
  }

  /** #843: which pieces hang where in the room now, and whether each is in sight (tests and the review). */
  private hungAt: { key: string; e: pc.Entity }[] = [];
  hungNow(): { key: string; shown: boolean }[] {
    return this.hungAt.map(({ key, e }) => ({ key, shown: this.root.enabled && e.enabled }));
  }

  /**
   * #843: the box (world) round what is drawn on the wall with a piece (its group: the pieces on the same stretch of
   * wall at the same spot), for tests and the review.
   */
  hungBox(key: string): { min: number[]; max: number[] } | undefined {
    const e = this.hungAt.find((h) => h.key === key)?.e;
    const mis = e?.render?.meshInstances;
    if (!mis?.length) return undefined;
    const box = new pc.BoundingBox();
    box.copy(mis[0].aabb);
    for (const mi of mis.slice(1)) box.add(mi.aabb);
    const lo = box.getMin();
    const hi = box.getMax();
    return { min: [lo.x, lo.y, lo.z], max: [hi.x, hi.y, hi.z] };
  }

  /** #843: a clock's two hands, turning about the middle of its face (`n` the way it looks, `r` its right). */
  private clockHands(parent: pc.Entity, p: [number, number, number], n: [number, number, number], r: [number, number, number], len: number) {
    const pivot = new pc.Entity('clock-hands');
    // its own x along the face's right, y up, z out of the face
    const m = new pc.Mat4();
    m.data.set([r[0], r[1], r[2], 0, 0, 1, 0, 0, n[0], n[1], n[2], 0, 0, 0, 0, 1]);
    parent.addChild(pivot);
    pivot.setPosition(p[0], p[1], p[2]);
    pivot.setRotation(new pc.Quat().setFromMat4(m));
    const hand = (l: number, w: number, z: number) => {
      const arm = new pc.Entity('clock-hand');
      const e = new pc.Entity('clock-hand-bar');
      e.addComponent('render', { type: 'box', material: handMaterial(), castShadows: false, receiveShadows: false });
      e.setLocalScale(w, l, 0.006);
      e.setLocalPosition(0, l / 2 - 0.01, z);
      arm.addChild(e);
      pivot.addChild(arm);
      return arm;
    };
    return { pivot, hour: hand(len * 0.6, 0.022, 0), minute: hand(len * 0.92, 0.014, 0.004) };
  }

  /** #843: the clocks keep the garden's time; the string lights glow as the daylight goes. */
  private tick() {
    const c = this.sim.clock;
    if (this.clocks.length && c) {
      const hr = c.hour();
      const mn = c.minute();
      for (const k of this.clocks) {
        k.hour.setLocalEulerAngles(0, 0, -(((hr % 12) + mn / 60) / 12) * 360);
        k.minute.setLocalEulerAngles(0, 0, -(mn / 60) * 360);
      }
    }
    if (this.bulbs.length) {
      const dark = Math.max(0, Math.min(1, 1 - (c?.daylight() ?? 1)));
      const m = bulbMaterial();
      const glow = BULBS.day + (BULBS.night - BULBS.day) * dark;
      if (Math.abs(m.emissiveIntensity - glow) > 0.01) {
        m.emissiveIntensity = glow;
        m.update();
      }
      for (const b of this.bulbs) {
        if (!b.light) continue;
        b.light.enabled = dark > 0.3;
        b.light.light!.intensity = BULBS.light * dark;
      }
    }
  }

  /** #856: how many of the string lights' lights are on now (they light the room after dark; tests and the review). */
  bulbLightsOn(): number {
    return this.bulbs.filter((b) => b.light?.enabled).length;
  }

  /** #843: how brightly the string lights' bulbs glow now (tests and the review). */
  bulbGlow(): number {
    return bulbMaterial().emissiveIntensity;
  }

  /** #843: every clock's hands now (degrees clockwise from twelve: hour, minute), for tests and the review. */
  clockHandsNow(): [number, number][] {
    return this.clocks.map((k) => [(((-k.hour.getLocalEulerAngles().z % 360) + 360) % 360), (((-k.minute.getLocalEulerAngles().z % 360) + 360) % 360)]);
  }

  /** The floor's top in the world (where Bloombot's feet and the decorations stand). */
  /**
   * #936: the floor as drawn (its finish, the look on each square, whether each look is the one floorLookAt picks and
   * how many side-by-side squares share a look) and whether each texture the room wears has loaded its maps (tests and
   * the review).
   */
  insideNow() {
    const h = this.sim.house;
    const f = houseFloor(h.level);
    const room = h.room();
    const looks: number[][] = [];
    const wrong: string[] = [];
    let same = 0;
    for (let z = 0; z < room; z++) {
      looks.push([]);
      for (let x = 0; x < room; x++) {
        const l = this.floorLooks.get(`${x},${z}`) ?? -1;
        looks[z].push(l);
        if (l !== floorLookAt(f, x, z)) wrong.push(`${x},${z}`);
        if (x && looks[z][x - 1] === l) same++;
        if (z && looks[z - 1][x] === l) same++;
      }
    }
    const loaded: Record<string, { colour: boolean; normal: boolean; wantsNormal: boolean }> = {};
    for (const k of this.texKeys) loaded[k] = { ...houseTexLoaded(k), wantsNormal: houseTexHasRelief(k) };
    return {
      floor: f.id,
      name: f.name,
      room,
      squares: this.floorLooks.size,
      looks,
      wrong,
      sameAsNeighbour: same,
      looksUsed: new Set(this.floorLooks.values()).size,
      loaded,
    };
  }

  floorY(): number {
    return HOUSE_INSIDE.origin[1] + HOUSE_INSIDE.height + SLAB_TOP;
  }

  private rebuild(decor: Decoration[], key: string, hung: WallPiece[] = []) {
    for (const e of this.parts) e.destroy();
    this.hung = [];
    this.hungAt = [];
    this.picsAt.clear();
    this.floorLooks.clear();
    this.texKeys.clear();
    this.clocks = [];
    this.bulbs = [];
    for (const vb of this.buffers) vb.destroy();
    this.parts = [];
    this.buffers = [];
    this.walls = [];
    this.key = key;
    const h = this.sim.house;
    const room = h.room();
    const [ox, , oz] = HOUSE_INSIDE.origin;
    const y = this.floorY();
    const b = new MeshBuilder();
    const tb = new HouseTexBuilder();
    drawRoom(sinkOf(b, tb, (x, z, look) => this.floorLooks.set(`${x},${z}`, look)), {
      origin: [ox, y, oz],
      room,
      wall: HOUSE_INSIDE.wall,
      level: h.level,
      door: h.doorInside(),
      furniture: h.furniture(),
      walls: h.walls(),
      rooms: h.rooms(),
      keepsakes: this.keepsakes(),
    });
    const fb = new FoliageBuilder();
    const batch = MODELS ? new ModelBatch(MODELS, false) : undefined;
    const host = {
      add: (type: VPrim, hex: string, p: [number, number, number], sc: [number, number, number] | number, glow?: number) => b.add(type, hex, p, sc, glow),
      foliage: (g: TreeGeo, x: number, yy: number, z: number, rot: number, scale: number) => fb.add(g, x, yy, z, rot, scale),
      model: (name: string, x: number, yy: number, z: number, rot: number, sc: number) => !!batch?.add(name, x, yy, z, rot, sc),
      lod: 2 as Lod,
    };
    // #849: a big piece about the middle of its footprint; the seed keeps each houseplant its own
    for (const d of decor) {
      const [w, dd] = decorSize(d.kind, d.rot);
      drawDecor(host, d.kind, ox + d.x + w / 2, y, oz + d.z + dd / 2, d.rot, false, d.x * 31 + d.z);
    }
    const mesh = (name: string, m: pc.Mesh | undefined, material: pc.Material, tex?: HouseTexBuilder) => {
      // #861: with the painted pieces (wood, weave, coir) drawn in the same entity, each texture its own mesh
      const list = m ? [new pc.MeshInstance(m, material)] : [];
      for (const t of tex?.build(this.device) ?? []) {
        list.push(new pc.MeshInstance(t.mesh, houseTexMaterial(this.device, t.name)));
        this.texKeys.add(t.name);
      }
      if (!list.length) return undefined;
      const e = new pc.Entity(name);
      e.addComponent('render', { meshInstances: list, castShadows: false, receiveShadows: true });
      this.root.addChild(e);
      this.parts.push(e);
      return e;
    };
    mesh('house-room', b.build(this.device), vertexColourMaterial(), tb);
    // #860: each stretch of inner wall its own entity: drawn a unit high and stretched to its height each frame
    for (const w of h.walls())
      for (const piece of innerWallPieces(w)) {
        const wb = new MeshBuilder();
        const wt = new HouseTexBuilder();
        drawInnerWall(sinkOf(wb, wt), piece, [ox, piece.lintel ? y : 0, oz]);
        const body = mesh('house-wall', wb.build(this.device), vertexColourMaterial(), wt);
        if (!body) continue;
        if (!piece.lintel) body.setLocalPosition(0, y, 0);
        let cap: pc.Entity | undefined;
        if (!piece.lintel) {
          const cb = new MeshBuilder();
          const ct = new HouseTexBuilder();
          drawInnerWallCap(sinkOf(cb, ct), piece, [ox, 0, oz]);
          cap = mesh('house-wall-cap', cb.build(this.device), vertexColourMaterial(), ct);
        }
        this.walls.push({ piece, body, cap, h: HOUSE_INSIDE.wall });
      }
    // #861: the ceiling's beams, each its own entity so one between the camera and Bloombot can go out of sight
    for (const piece of ceilingBeams(h.level, room)) {
      const bb = new MeshBuilder();
      const bt = new HouseTexBuilder();
      drawCeilingBeam(sinkOf(bb, bt), piece, [ox, y, oz]);
      const body = mesh('house-beam', bb.build(this.device), vertexColourMaterial(), bt);
      if (body) this.walls.push({ piece, body, h: HOUSE_INSIDE.wall });
    }
    this.hang(hung);
    mesh('house-plants', fb.build(this.device), foliageMaterial());
    if (batch?.count) {
      const bounds = new pc.BoundingBox(new pc.Vec3(ox + room / 2, y + 1, oz + room / 2), new pc.Vec3(room / 2 + 1, 2, room / 2 + 1));
      const { entity, buffers } = batch.build(this.device, bounds, false);
      if (entity) {
        this.root.addChild(entity);
        this.parts.push(entity);
      }
      this.buffers = buffers;
    }
    this.lamp.setPosition(ox + room / 2, y + HOUSE_INSIDE.wall - 0.4, oz + room / 2);
    this.lamp.light!.range = room * 1.1;
    const extra = h.rooms().slice(1);
    while (this.roomLamps.length < extra.length) {
      const e = new pc.Entity('house-room-lamp');
      e.addComponent('light', { type: 'omni', color: color(PALETTE.house.lamp), intensity: 1.1, range: 6, castShadows: false });
      this.root.addChild(e);
      this.roomLamps.push(e);
    }
    this.roomLamps.forEach((e, i) => {
      const r = extra[i];
      e.enabled = !!r;
      if (!r) return;
      e.setPosition(ox + r.x + r.w / 2, y + HOUSE_INSIDE.wall - 0.4, oz + r.z + r.d / 2);
      e.light!.range = Math.max(r.w, r.d) * 1.3;
    });
    // #859: the fire's light just in front of its flames, and the nook lamp's under its shade (both only at the Home)
    const fp = h.furniture().find((f) => f.id === 'fireplace');
    this.fire.enabled = !!fp;
    if (fp) this.fire.setPosition(ox + fp.x + FIREPLACE.glow[0] + 0.25, y + FIREPLACE.glow[1], oz + fp.z + fp.d / 2);
    this.placeFlames(fp, ox, y, oz);
    const nook = h.furniture().find((f) => f.id === 'nook');
    this.nookLamp.enabled = !!nook;
    if (nook) {
      const [lx, lz] = pieceSpot(nook, NOOK_LAMP[0], NOOK_LAMP[2]); // #875: wherever the nook stands, however turned
      this.nookLamp.setPosition(ox + lx, y + NOOK_LAMP[1] - 0.1, oz + lz);
    }
    this.lastT = 0; // the next update puts each wall straight at its height (no wall pops up and sinks again)
  }
}

/**
 * #859: the fire's light: by day and by night (before the flicker, a share either way), and how far it reaches (m);
 * `tongue`: how far each flame's height swings on its own wave (a share of its height).
 */
export const FIRE_LIGHT = { day: 1.2, night: 2.6, flicker: 0.12, range: 5, tongue: 0.16 };

/**
 * #859: the fire's own material: unlit, each vertex in its own colour (the flames' orange-red and gold, the coals' red),
 * so the night's blue light never turns them pink or grey and no glow washes them out to white.
 */
let fireMat: pc.StandardMaterial | undefined;
export function fireMaterial(): pc.StandardMaterial {
  if (fireMat) return fireMat;
  const m = new pc.StandardMaterial();
  m.useLighting = false;
  m.diffuse = new pc.Color(0, 0, 0);
  m.emissive = new pc.Color(1, 1, 1);
  m.emissiveVertexColor = true;
  m.emissiveVertexColorChannel = 'rgb';
  m.update();
  return (fireMat = m);
}

/** #861: a sink drawing plain pieces into the vertex-coloured mesh and painted ones (wood, weave, coir; #936 the floor, plaster and grime) apart. */
function sinkOf(b: MeshBuilder, t: HouseTexBuilder, drawn?: (x: number, z: number, look: number) => void): HouseSink {
  return {
    add: (type, hex, p, s, glow) => b.add(type, hex, p, s, glow),
    tri: (hex, a, c, d, n) => b.tri(hex, a, c, d, n),
    tex: (name, hex, p, s, uv) => t.box(name, hex, p, s, uv),
    floor: (f, look, x0, z0, y, rx, rz) => {
      t.floor(f, look, x0, z0, y, rx, rz);
      drawn?.(rx, rz, look);
    },
    grime: (a, c, n, y, u0, k) => t.grime(a, c, n, y, u0, k),
  };
}

/**
 * #843: the string lights' bulbs: how brightly they glow by day and at night, and their light on the wall at night.
 * At night they glow as brightly as a lit lamp in the garden (LIGHTING.bulb, into the bloom range), so they halo.
 */
export const BULBS = {
  day: 0.35,
  night: glow(LIGHTING.bulb.glow[1]),
  /** each string's real light at night: how strong, how far it reaches (a warm pool on the wall and the floor round it) */
  light: 2.4,
  range: 4.5,
  /** where it shines from: this far out from the wall into the room, and below the spot's middle (m) */
  out: 0.4,
  below: 0.05,
  /** strings that cast light at once (the rest still glow) */
  max: 8,
};

let bulbMat: pc.StandardMaterial | undefined;
/** #843: the bulbs' material: warm glass that glows brighter as the daylight goes (HouseInterior.tick). */
export function bulbMaterial(): pc.StandardMaterial {
  if (bulbMat) return bulbMat;
  const m = new pc.StandardMaterial();
  m.diffuse = color(PALETTE.walls.bulb);
  m.emissive = color(PALETTE.walls.bulb);
  m.emissiveIntensity = BULBS.day;
  m.update();
  return (bulbMat = m);
}

let handMat: pc.StandardMaterial | undefined;
function handMaterial(): pc.StandardMaterial {
  if (handMat) return handMat;
  const m = new pc.StandardMaterial();
  m.diffuse = color(PALETTE.walls.clockHand);
  m.update();
  return (handMat = m);
}
