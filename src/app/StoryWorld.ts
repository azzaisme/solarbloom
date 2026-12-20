import type * as pc from 'playcanvas';
import { GROUND } from '../core/GameState';
import { BASIN } from '../data/scenesMain';
import { REGIONS } from '../data/oldcity';
import { FERN_FRAME, TOCK_FLOWER } from '../data/scenes';
import type { Sim } from '../gameplay/Sim';
import { MakerWorkshop } from '../rendering/MakerWorkshop';
import { BasinFog } from '../rendering/BasinFog';
import { BasinWater } from '../rendering/BasinWater';
import { ColdFrame } from '../rendering/ColdFrame';
import type { CritterModels } from '../rendering/CritterModels';
import { GlowWorms } from '../rendering/GlowWorms';
import { GreenhouseBees } from '../rendering/GreenhouseBees';
import type { VentOpening } from '../rendering/GreenhouseVents';
import { IvyPosts } from '../rendering/IvyPosts';
import { PlazaFlower } from '../rendering/PlazaFlower';
import { PostGlow } from '../rendering/PostGlow';
import { SLAB_TOP } from '../rendering/SceneBuilder';
import { AtlasYard, yardSolid } from '../rendering/AtlasYard';
import { SpireTowers } from '../rendering/SpireTowers';
import { ROOF_TOWER } from '../data/spireTowers';
import { ATLAS_YARD } from '../data/scenes';
import type { SceneDef } from '../story/SceneTypes';

/** #981: the Keeper whose patch the glow-worms live in (Vega's hilltop, script 46). */
const GLOW_KEEPER = 'vega';

/** The page whose post glows after scene 24 (the start of the fog's story, in his voice). */
export const BASIN_PAGE = 'p-cistern-1';

export interface StoryWorldHost {
  sim: Sim;
  parent: pc.Entity;
  device: pc.GraphicsDevice;
  eye(): pc.Vec3 | undefined;
  /** a main scene has played (or was skipped), in the save */
  played(id: string): boolean;
  reducedMotion(): boolean;
  /** the Great Bloom's own show, played on scene 53's beats (Game draws it) */
  bloom?: BloomShow;
  /** #981: the animals' models (the bees at Fern's cold frame and at the Great Greenhouse) */
  critters?: CritterModels;
  /** #981: the Great Greenhouse's open side panes (none while they are shut, or it isn't drawn) */
  greenhouseOpenings?: () => VentOpening[];
}

/** #982: what the Great Bloom shows, beat by beat, in scene 53 (and again in its replay). */
export interface BloomShow {
  /** the risen causeway still drawn under the sea (true) until its beat, or as it is (false) */
  hold(on: boolean): void;
  /** the first sun through the Star Lens, one bright point on the water */
  lens(): void;
  /** light running out from the fountain in every direction */
  light(): void;
  /** the flock's heart over the island */
  birds(): void;
  /** the causeway comes up out of the bay */
  causeway(): void;
}

/**
 * #982: the bits of the world the main story's scenes change, kept in step with the save. Each one's look comes
 * from the game's state (which scenes have played, which pages are read), so loading a save shows the world as it
 * should be; a scene's world cue only shows the change happening (StoryScenes `cue`), and `settle` snaps it once the
 * scene is over, however it ended.
 *
 * - Cistern Basin's fog lies over the dry bowl until scene 37 (the basin fills) has played; then shallow water stands
 *   over its floor (the owner's pick), rising on that scene's beat.
 * - Ivy climbs the park's four old lamp posts in scene 38 (the garden climbs), and stays.
 * - Scene 24's page post glows from that scene until the page is read.
 * - #981: the flower in the middle of Clock Plaza opens through scene 30 (the plaza comes back: Tock bent over it) and
 *   stays open; it is there too once Tock is a friend (scene 32, where Tock shows it off), whichever comes first.
 * - #981: Fern's cold frame stands beside Fern, one pane cracked. In scene 42 (the nursery beds come back) a bee flies
 *   in through the crack and the tomatoes inside set fruit; the bee lives in there after, and the fruit stays. Both
 *   are there too once Fern is a friend, whichever comes first. The frame is solid (nobody walks through it).
 * - #981: once the Great Greenhouse is awake, bees go in at its open side panes (MachineVisuals swings them open).
 * - #981: once Observatory Hill's hilltop is green, glow-worms light up in its grass from dusk until dawn (script 46).
 * - #981: Spire Heights' towers stand round Spire Square once the region is out of the clouds (scripts 49–51): their
 *   balcony planters bare until Atlas has the 20 Clay, then planted; their lifts still until the Solar Spire wakes,
 *   then running, with swallows round the top floors (rendering/SpireTowers).
 * - #981: Atlas's yard on the avenue: the kerb, the fallen block and the old bench (rendering/AtlasYard); the block and
 *   the bench are solid.
 */
export class StoryWorld {
  readonly fog: BasinFog;
  readonly glow: PostGlow;
  /** scene 53's last look: the maker's workshop across the bay (always there; seen only from afar) */
  readonly workshop: MakerWorkshop;
  readonly water: BasinWater;
  readonly ivy: IvyPosts;
  readonly flower: PlazaFlower;
  readonly coldFrame: ColdFrame;
  readonly greenhouseBees: GreenhouseBees;
  /** #981: the glow-worms in the hilltop's grass (Vega's patch) */
  readonly glowWorms: GlowWorms;
  private glowAge = Infinity;
  /** #981: Spire Heights' towers, and Atlas's yard */
  readonly towers: SpireTowers;
  readonly yard: AtlasYard;
  private towersAge = Infinity;
  /** the greenhouse's open panes, looked up twice a second */
  private openings: VentOpening[] = [];
  private openingsAge = Infinity;
  /** a cue played this session ahead of the save catching up (the scene is still on screen) */
  private cued = new Set<string>();

  constructor(private host: StoryWorldHost) {
    this.fog = new BasinFog(host.parent, host.device, BASIN);
    this.workshop = new MakerWorkshop(host.sim, host.parent, host.device);
    this.fog.eye = () => host.eye();
    this.fog.groundAt = (x, z) => this.groundAt(x, z);
    this.water = new BasinWater(host.sim, host.parent, host.device, BASIN);
    this.ivy = new IvyPosts(host.sim, host.parent, host.device, host.sim.parkLamps.standing());
    const f = { x: TOCK_FLOWER.x + 0.5, z: TOCK_FLOWER.z + 0.5 };
    this.flower = new PlazaFlower(host.parent, host.device, { ...f, y: this.groundAt(f.x, f.z) ?? 0 });
    const c = { x: FERN_FRAME.x + 0.5, z: FERN_FRAME.z + 0.5 };
    this.coldFrame = new ColdFrame(host.parent, host.device, { ...c, y: this.groundAt(c.x, c.z) ?? 0 }, host.critters);
    this.greenhouseBees = new GreenhouseBees(host.parent, host.critters);
    const hill = REGIONS.find((r) => r.keeper === GLOW_KEEPER)!.patch;
    const cells: { x: number; y: number; z: number }[] = [];
    for (let z = hill.z; z < hill.z + hill.d; z++)
      for (let x = hill.x; x < hill.x + hill.w; x++) {
        const y = this.groundAt(x + 0.5, z + 0.5);
        if (y !== undefined) cells.push({ x, y, z });
      }
    this.glowWorms = new GlowWorms(host.parent, cells);
    const ground = host.sim.state.layers.find((l) => l.kind === 'ground');
    this.towers = new SpireTowers(host.parent, host.device, (t) => this.groundAt(t.x + 0.5, t.z + 0.5) ?? 0, (t) => !ground?.towerSkip?.includes(t.id));
    this.yard = new AtlasYard(host.parent, host.device, (x, z) => this.groundAt(x, z) ?? 0);
    this.glow = new PostGlow(host.parent, host.device);
    this.glow.eye = () => host.eye();
    this.settleAll();
  }

  /** the ground's top at world (x, z), on the ground layer (undefined over water and blocked cells) */
  private groundAt(x: number, z: number): number | undefined {
    const g = this.host.sim.grid;
    const t = g.get(GROUND, Math.floor(x), Math.floor(z));
    if (!t) return undefined;
    return g.tileWorld(t)[1] + SLAB_TOP;
  }

  /** whether the fog should lie over the bowl now */
  fogWanted(): boolean {
    if (this.cued.has('basin-fills') || this.host.played('fog-basin-fills')) return false;
    return this.host.sim.areas.fog('cistern') !== 'hidden';
  }

  /** whether the basin's floor should stand in water now (once it has filled) */
  waterWanted(): boolean {
    return this.cued.has('basin-fills') || this.host.played('fog-basin-fills');
  }

  /** whether ivy should be up the lamp posts now (once the garden has climbed) */
  ivyWanted(): boolean {
    return this.cued.has('ivy') || this.host.played('garden-climbs');
  }

  /** whether the plaza's flower should stand (open) in the middle of Clock Plaza now */
  flowerWanted(): boolean {
    return this.cued.has('flower-opens') || this.host.played('patch-tock') || this.host.sim.keepers.isFriend(TOCK_FLOWER.keeper);
  }

  /** whether the tomatoes in Fern's cold frame have set (the bee came in when the nursery beds turned green) */
  fruitWanted(): boolean {
    return this.cued.has('bee-in') || this.host.played('patch-fern') || this.host.sim.keepers.isFriend(FERN_FRAME.keeper);
  }

  /** #981: is the hilltop green (Vega's patch: every square of it restored, or its scene played)? */
  hilltopGreen(): boolean {
    if (this.host.played('patch-vega')) return true;
    const p = this.host.sim.keepers.patch(GLOW_KEEPER);
    return p.total > 0 && p.restored >= p.total;
  }

  /** #981: whether the glow-worms should be lit now: the hilltop green, and dusk or night */
  glowWormsWanted(): boolean {
    return this.host.sim.clock.dusky() && this.hilltopGreen();
  }

  /** #981: Spire Heights' towers stand out of the clouds once the region is (they're seen from Atlas's yard below) */
  towersShown(): boolean {
    return this.host.sim.areas.fog('spireHeights') !== 'hidden';
  }

  /** #981: the towers' balcony planters are planted once Atlas has the 20 Clay (their first request is in) */
  plantersWanted(): boolean {
    const step = this.host.sim.keepers.step(ATLAS_YARD.keeper);
    return step !== 'asleep' && step !== 'request1';
  }

  /** #981: the towers' lifts run once the Solar Spire is awake (its reward, `lifts`) */
  liftsWanted(): boolean {
    return !!this.host.sim.state.salvage?.rewards?.includes('lifts');
  }

  /** #981: is this cell solid with something the story stands there (Fern's cold frame, Atlas's block and bench)? Nobody walks through it. */
  solidAt(roofId: string, cx: number, cz: number): boolean {
    return roofId === GROUND && ((cx === FERN_FRAME.x && cz === FERN_FRAME.z) || yardSolid(cx, cz));
  }

  /** the page post that should glow now, if any */
  glowWanted(): string | undefined {
    const seen = this.cued.has('page-glow') || this.host.played('fog-dry-basin');
    return seen && !this.host.sim.journal.found(BASIN_PAGE) ? BASIN_PAGE : undefined;
  }

  private glowAt(page: string) {
    const spot = REGIONS.flatMap((r) => r.pages).find((p) => p.id === page);
    if (!spot) return undefined;
    const y = this.groundAt(spot.x + 0.5, spot.z + 0.5) ?? 0;
    return { x: spot.x + 0.5, y, z: spot.z + 0.5 };
  }

  /** Snaps everything to how it should be now (a load, a scene over). */
  settleAll() {
    this.fog.set(this.fogWanted());
    this.water.set(this.waterWanted());
    this.ivy.set(this.ivyWanted());
    // (one still opening finishes opening by itself: the scene ending never pops it open)
    if (this.flowerWanted() !== this.flower.shown || (this.flower.level < 1 && !this.flower.opening)) this.flower.set(this.flowerWanted());
    // (the bee still on its way in finishes coming in by itself, and the fruit sets after it)
    if (!this.coldFrame.setting && (this.fruitWanted() ? 1 : 0) !== this.coldFrame.level) this.coldFrame.set(this.fruitWanted() ? 1 : 0);
    const page = this.glowWanted();
    this.glow.show(page, page ? this.glowAt(page) : undefined);
    this.glowWorms.set(this.glowWormsWanted());
    this.towers.root.enabled = this.towersShown();
    this.towers.setPlanted(this.plantersWanted());
    this.towers.setRunning(this.liftsWanted());
  }

  /** A scene's world cue: show the change happening. In a replay the old look comes back first, then it plays. */
  cue(cue: string, _scene: SceneDef, replay: boolean) {
    if (cue === 'basin-fills') {
      if (replay) {
        this.fog.set(true);
        this.water.set(false);
      } else this.cued.add(cue);
      this.fog.clear();
      this.water.rise();
    } else if (cue === 'ivy') {
      if (replay) this.ivy.set(false);
      else this.cued.add(cue);
      this.ivy.grow();
    } else if (cue === 'flower-opens') {
      // a bud, opening slowly through the scene (watched again: from a bud again); one already open stays open
      if (replay || !this.flower.shown) this.flower.set(true, 0);
      if (!replay) this.cued.add(cue);
      this.flower.open();
    } else if (cue === 'swallows-down') {
      // #981: the Glass Tower's swallows come down to wheel in front of its lift as Atlas names them (scene 51)
      this.towers.swoop(ROOF_TOWER.id);
    } else if (cue === 'bee-in') {
      // the bee flies in through the cracked pane, and the tomatoes set (watched again: from flowers again)
      if (!replay) this.cued.add(cue);
      this.coldFrame.beeIn();
    } else if (cue === 'lens-light') {
      this.host.bloom?.hold(true);
      this.host.bloom?.lens();
    } else if (cue === 'bloom-light') this.host.bloom?.light();
    else if (cue === 'bird-heart') this.host.bloom?.birds();
    else if (cue === 'causeway') {
      this.host.bloom?.hold(false);
      this.host.bloom?.causeway();
    } else if (cue === 'page-glow') {
      if (!replay) this.cued.add(cue);
      const page = replay ? BASIN_PAGE : this.glowWanted();
      if (page && !this.host.sim.journal.found(page)) this.glow.show(page, this.glowAt(page));
    }
  }

  /** A scene with cues ended: the save now says how the world looks. */
  settle(_scene: SceneDef) {
    this.cued.clear();
    this.host.bloom?.hold(false);
    this.settleAll();
  }

  update(dt: number) {
    const rm = this.host.reducedMotion();
    this.fog.reducedMotion = rm;
    this.glow.reducedMotion = rm;
    this.water.reducedMotion = rm;
    this.ivy.reducedMotion = rm;
    this.flower.reducedMotion = rm;
    this.coldFrame.reducedMotion = rm;
    this.greenhouseBees.reducedMotion = rm;
    // the flower comes with Tock's friendship, if that comes before the plaza turns green
    if (!this.flower.shown && this.flowerWanted()) this.flower.set(true);
    // the tomatoes come with Fern's friendship too, if that comes before the beds turn green
    if (this.coldFrame.level === 0 && !this.coldFrame.setting && this.fruitWanted()) this.coldFrame.set(1);
    // the fog arrives with the region coming into view, and the glow goes once the page is read
    if (this.fog.thickness === 0 && this.fogWanted()) this.fog.set(true);
    if (this.glow.page && this.host.sim.journal.found(this.glow.page)) this.glow.show(undefined);
    this.fog.update(dt);
    this.water.update(dt);
    this.ivy.update(dt);
    this.flower.update(dt);
    this.coldFrame.update(dt);
    this.openingsAge += dt;
    if (this.openingsAge > 0.5) {
      this.openingsAge = 0;
      this.openings = this.host.greenhouseOpenings?.() ?? [];
    }
    this.greenhouseBees.update(dt, this.openings, this.host.eye());
    this.glowWorms.reducedMotion = rm;
    this.glowAge += dt;
    if (this.glowAge > 0.5) {
      this.glowAge = 0;
      this.glowWorms.want = this.glowWormsWanted();
    }
    this.glowWorms.update(dt);
    // #981: the towers come out of the clouds with their region; the planters grow in as Atlas takes the Clay; the
    // lifts start and the swallows fly in as the Spire wakes
    this.towers.reducedMotion = rm;
    this.towersAge += dt;
    if (this.towersAge > 0.5) {
      this.towersAge = 0;
      this.towers.root.enabled = this.towersShown();
      const planted = this.plantersWanted();
      if (planted !== this.towers.planting > 0) this.towers.setPlanted(planted, true);
      const lifts = this.liftsWanted();
      if (lifts !== this.towers.liftsRunning) this.towers.setRunning(lifts, true);
    }
    this.towers.update(dt);
    this.glow.update(dt);
  }
}
