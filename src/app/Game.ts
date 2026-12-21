import { MAKER_WORKSHOP } from '../data/makerWorkshop';
import { brokenCells } from '../core/Mainland';
import { testHooks } from './release';
import { readGamepads } from './Gamepads';
import { islandRoutes } from '../ui/IslandRoutes';
import { canal, riverWet, RIVER, onSpillway } from '../core/IslandRiver';
import { updates } from '../ui/version';
import { CHUNK } from '../core/Hash';
import { POWER } from '../data/power';
import { HOME } from '../gameplay/ProgressionSystem';
import { WORDS } from '../ui/words';
import { BLOOMBOT_PAGE, CLICK, dueIdea, hedgeFirst, markShown, startIdeas, type Idea } from '../ui/GuideLines';
import { CHARGE } from '../data/charge';
import { RESEARCH, RESEARCH_UPGRADES } from '../data/research';
import { PARK_GROWTH } from '../data/bloombot';
import { goalSpot, type GoalSpot } from '../ui/GoalSpot';
import * as pc from 'playcanvas';
import { BIRD_VOICES, Sfx } from '../audio/Sfx';
import { BotVoice } from '../audio/BotVoice';
import type { VoiceOccasion } from '../data/botVoice';
import { AudioDebugHUD } from '../audio/AudioDebugHUD';
import { sampleArea, surfaceOf, type TileSound } from '../audio/AudioMath';
import { treeSpot, treeStage, treeWorldOf } from '../rendering/TreePlacement';
import { orchardBox } from '../rendering/OldMarket';
import { DECIDUOUS, orchardGeo, treeGeo } from '../rendering/TreeGen';
import { PARK } from '../core/Areas';
import { lookAngles } from '../data/storyGestures';
import { newGarden } from './NewGarden';
import { GROUND } from '../core/GameState';
import { AREA_TYPES } from '../data/city';
import { CAT_SIGHT, SightSchedule, catSamples, cpuSeenPixels } from '../core/CatSight';
import type { Box } from '../core/Solids';
import { SightPicker } from '../rendering/SightPicker';
import { distToFootprint } from '../core/Grid';
import type { DroneRole, ItemId, LaidKind, LayerData, MachineData, MaterialId, TileData } from '../core/types';
import { MACHINES, machineIcon, machineName } from '../data/machines';
import { MATERIALS, TIERS, fountainStepNews } from '../data/salvage';
import { FIRST_PAGE, LAST_PAGE } from '../data/journal';
import { noteKey, pageVoice, type ParkNoteId } from '../data/makerVoice';
import { REPLAY_BUSY, REPLAY_GIFT } from '../data/storyScenes';
import { actForVerb } from '../data/botActs';
import { MAINLAND_CLOSED } from '../data/mainland';
import { GATHER } from '../data/farm';
import { CROPS } from '../data/crops';
import { isExtra } from '../gameplay/FarmExtras';
import { ORCHARD } from '../data/farmExtras';
import { FRUITS, isFruit } from '../data/fruit';
import { fruitShort, fruitTip } from '../ui/FruitWords';
import { BUILD_VIEW, EXPLORE } from '../rendering/CameraController';
import { recentreStep } from '../rendering/Recentre';
import { furnitureAt, HOUSE, HOUSE_GROWTH, HOUSE_INSIDE, KEEPERS, KEEPSAKES, LANDING, OLD_CITY, PARK_SET, REGIONS, type HouseFurniture } from '../data/oldcity';
import { HouseInterior } from '../rendering/HouseInterior';

/** #782: saved once the player has been told the house can be mended (presentation: `salvage.seen`). */
const HOUSE_HINT = 'house:canMend';
/** #782: seconds the house's hint waits after the gift's toast, so the two never crowd the toast queue together */
const HOUSE_HINT_WAIT = 20;
import { ISLAND_GEN, allPiles, pileById, seaCell, setPieceAt } from '../core/OldCityLayout';
import { TUNING } from '../data/tuning';
import { LOAD_WHEEL, RIPPLE } from '../data/pulse';
import { REST } from '../data/rest';
import { Resting } from './Resting';
import { UPGRADE_BY_ID } from '../data/upgrades';
import type { ChainEvent } from '../gameplay/BloomChainSystem';
import type { MegaTarget } from '../gameplay/RestorationSystem';
import { CAT_REWARD_NAMES } from '../gameplay/LuckyCatSystem';
import { Sim } from '../gameplay/Sim';
import { inSurge } from '../gameplay/PowerEnv';
import { Butterflies } from '../rendering/Butterflies';
import { Birds } from '../rendering/Birds';
import { BirdHeart } from '../rendering/BirdHeart';
import { bloomGetsHeart, heartBox, type Rect } from '../rendering/HeartFlight';
import { BIRD_HEART } from '../data/birdHeart';
import { Clouds } from '../rendering/Clouds';
import { HedgeLine } from '../rendering/HedgeLine';
import { Ruins } from '../rendering/Ruins';
import { Fauna } from '../rendering/Fauna';
import { CritterModels } from '../rendering/CritterModels';
import { createModels } from '../rendering/Models';
import { CameraController } from '../rendering/CameraController';
import { GrassContact, setLeafTier, setTreeCursor } from '../rendering/Foliage';
import { detailTextures } from '../rendering/DetailTex';
import { Pollinators } from '../rendering/Pollinators';
import { CatVisuals } from '../rendering/CatVisuals';
import { DroneVisuals } from '../rendering/DroneVisuals';
import { WATER } from '../rendering/Water';
import { WaterLevels } from '../rendering/WaterLevels';
import { FarmlandView } from '../rendering/FarmlandArt';
import { PipeVisuals } from '../rendering/PipeVisuals';
import { EdgingVisuals, edgingWarmupSamples } from '../rendering/EdgingVisuals';
import { cornerNear, dragEdges, Edging, edgeCells, edgeNear, edgeKey, type Corner, type Edge, type EdgeCheck } from '../gameplay/Edging';
import { EDGING_COST, EDGING_WORD, edgingHigh, edgingRate, edgingTitle, type EdgingHeight, type EdgingMaterial } from '../data/edging';
import { WaterOverlay } from '../rendering/WaterOverlay';
import { ChunkRenderer, MeshBuilder, SINK } from '../rendering/ChunkRenderer';
import { GiantTrees } from '../rendering/GiantTrees';
import { MACHINE_MODELS } from '../rendering/MachineVisuals';
import type { HoloShape } from '../rendering/Hologram';
import { TransitionRenderer } from '../rendering/transitions/TransitionRenderer';
import { CultivatorVisuals } from '../rendering/CultivatorVisuals';
import { CropVisuals, orchardVariant } from '../rendering/CropVisuals';
import { ProgressRings } from '../rendering/transitions/ProgressRings';
import { ShaderWarmup } from '../rendering/ShaderWarmup';
import { areaPanelHtml } from '../ui/AreaPanel';
import { regionProgress, regionProgressHtml } from '../ui/RegionProgress';
import { upgradeHighlights } from '../gameplay/UpgradeEffects';
import { GridRenderer } from '../rendering/GridRenderer';
import { InputController } from '../rendering/InputController';
import { MachineVisuals } from '../rendering/MachineVisuals';
import { PALETTE } from '../rendering/Materials';
import { Overlays } from '../rendering/Overlays';
import { Waymark } from '../rendering/Waymark';
import { Trail } from '../rendering/Trail';
import { FountainMark } from '../rendering/FountainMark';
import { trailRoute } from '../gameplay/TrailRoute';
import { WAYMARK } from '../data/waymark';
import { PowerLines } from '../rendering/PowerLines';
import { PowerOverlay } from '../rendering/PowerOverlay';
import { LightVisuals } from '../rendering/LightVisuals';
import { LIGHT, LIGHTING } from '../data/lights';
import { SceneBuilder, SLAB_TOP } from '../rendering/SceneBuilder';
import { pickupFloor } from '../rendering/PickupMotion';
import { pavingOverlayLift } from '../rendering/PavingSurface';
import { laidSurface, setRestoredPaving } from '../rendering/SurfaceStyles';
import { pavingStyleAt } from '../core/WorldPaving';
import type { SurfaceStyle } from '../rendering/GroundSurface';
import { surfaceFlatStyles, surfaceLayersUsed, surfaceWarmupSamples } from '../rendering/GroundSurface';
import { Sky } from '../rendering/Sky';
import { fogMatchingSky } from '../rendering/LookShaders';
import { CLOSE_VIEW_REACH, DAY_LIGHT, HAZE } from '../data/sky';
import { droneTapRadius, pickDrone, pickLayers } from '../core/Picking';
import { SUMMIT } from '../core/IslandRelief';
import { heightAt } from '../core/Height';
import { ChainSummary, VfxBudget } from '../ui/ChainSummary';
import { FAUNA_INFO } from '../gameplay/Ecosystem';
import { relayLinkId } from '../gameplay/RelaySystem';
import { initLowPoly } from '../rendering/Shapes';
import { LookController } from '../rendering/LookController';
import { DECK, detectTier, softwareRenderer, lowerTier, onSteamDeck, urlDeck, urlTier, type GfxSetting } from '../rendering/Quality';
import type { GfxTier } from '../data/look';
import { TileFx } from '../rendering/TileFx';
import { Tweens } from '../rendering/Tween';
import { Vfx } from '../rendering/Vfx';
import { buildItem, costWords } from '../ui/BuildCatalog';
import { decorType, edgingTool, furnitureType, Hud, laidOf, laidTool, machineTool, type LaidTool, type Settings, type Tool } from '../ui/Hud';
import { dragCells, rowDirs, type Cell, type DragShape } from '../core/BuildShape';
import { dragsAsRun } from './BuildDrag';
import { laidKindOf, laidName } from '../gameplay/LaidPaths';
import { GROUND_STYLES, groundStyle, isGroundStyle } from '../data/ground';
import { BOT } from '../gameplay/Walker';
import { ROLE_INFO, ROLES } from '../gameplay/DroneRoles';
import type { DroneStatus } from '../gameplay/DroneSystem';
import { EventBus } from './EventBus';
import { BotController } from './BotController';
import { type Action, Bindings, type Context, FIXED_KEY, keyLabel, migrateBindings } from './Bindings';
import { type Candidate, fountainFirst, holdFor, pickTarget, promptText, SLEEPING_DRONE_KIND } from './Interact';
import type { PromptModel } from '../ui/Prompt';
import { drawTime, Pause, runSimFrame, volumesFor } from './Pause';
import { Menu, type MenuHeader, type MenuItem } from '../ui/Menu';
import { type SettingKey, SettingsScreen } from '../ui/SettingsScreen';
import { settingsRows } from '../ui/SettingsRows';
import { BloombotVisuals } from '../rendering/BloombotVisuals';
import { benchBoxes, type WorldBox } from '../rendering/SeatBox';
import { Minimap } from '../ui/Minimap';
import { Turntable } from '../rendering/Turntable';
import { nextGrowth, partsAdded, pieceOf, type BotGrowth } from '../data/botParts';
import { PadFocus } from '../ui/PadFocus';
import { OldCityController } from './OldCity';
import { TideSketchbook } from '../ui/TideSketchbook';
import { KeeperVisuals } from '../rendering/KeeperVisuals';
import { ShowerStream } from '../rendering/ShowerStream';
import { StoryActors } from './StoryActors';
import { StoryPerformer, type PerformerLookAt } from './StoryPerformer';
import { StorySound } from './StorySound';
import { StoryWorld } from './StoryWorld';
import { IntroWorld } from './IntroWorld';
import { Narration } from '../audio/Narration';
import { INTRO_PANELS_ID, INTRO_SEEN_KEY, INTRO_VOICE, INTRO_WORLD_ID, isIntroScene } from '../data/scenesIntro';
import { BRIDGE_GATE } from '../data/scenesMain';
import { StoryMoves, visitFrom, type StoryMoveName } from './StoryMoves';
import { Visitors } from '../rendering/Visitors';
import { VISIT, VISITOR_LOOK, VISITORS, type Perch } from '../data/wildlife';
import type { Visit } from '../gameplay/Wildlife';
import { Cozy, type DecorGift } from '../gameplay/Cozy';
import { decorAnchor, DECOR_GEN, DECOR_OPTION, DECOR_OPTIONS, decorSize, PLOT_OPTIONS, PLOT_WORK_TUNING, type DecorOption } from '../data/cozy';
import { chunkKey } from '../core/Grid';
import { decorChunkKey, type Decoration } from '../core/Decor';
import { aimWallFacing, aimWallRay, alongOf, curtainSlot, curtainWindow, faceOf, nearestWallSide, pieceOver, slotPoint, wallKey, wallKind, wallSpan, type WallPiece, type WallSide, type WallSlot } from '../core/WallDecor';
import { isWallPiece, spotY, WALL, WALL_PIECE } from '../data/wallDecor';
import { WallPhotoPicker } from '../ui/WallPhotoPicker';
import type { WallPlace } from '../rendering/WallArt';
import type { PlotSpot } from '../core/Plots';
import { type LoadResult, type SavedSketch, SaveService, type Slot } from './SaveService';
import { tideDrawsPhoto } from './TidePhotoStory';
import { capturePhotoSketch } from '../rendering/PhotoSketch';
import { Loading, type LoadSteps } from '../ui/Loading';
import { ModelLibrary, useModels } from '../rendering/Models';
import { calmHud, parseSettings, potterPace, SETTINGS_KEY } from './Settings';
import { padStick, type PhotoDir, PhotoMode } from './PhotoMode';
import { frameRect, PHOTO_FILTERS, PHOTO_FRAMES, PHOTO_MAX_SIDE } from '../data/photo';
import { sceneNow } from './PhotoScene';
import { WorldSolids } from './WorldSolids';
import { daylightAt, gameSecondsOf } from '../gameplay/Clock';
import { GLOOMY } from '../gameplay/PowerEnv';
import { DayNight, type LightMoment } from '../rendering/DayNight';
import { NightFindVisuals } from '../rendering/NightFindVisuals';
import { NIGHT_FIND_GIVES } from '../data/time';
import { WEATHER, WEATHER_WORDS } from '../data/weather';
import { SEASON_WORDS } from '../data/seasons';
import { SnowSheets } from '../rendering/SnowSheet';
import { fallingLeafColour, seasonLookAt, seasonShading, type SeasonLookNow } from '../rendering/SeasonLook';
import { WeatherVisuals, type WeatherLook } from '../rendering/WeatherVisuals';
import { buildRadio } from '../rendering/HouseRadio';
import { downloadBlob, downloadCanvas, PhotoBar, pictureCanvas, pictureName } from '../ui/PhotoBar';
import { PhotoShot } from '../ui/PhotoShot';
import { ALBUM, albumStore, encodeJpeg, PhotoAlbum, shrinkBlob } from './PhotoAlbum';
import { actionGlyph, actionGlyphs, GlyphTracker, padName, type PadStyle } from '../ui/Glyphs';
import { ControlsTable } from '../ui/ControlsTable';
import { crateName } from '../ui/CratePanel';
import { materialIcon } from '../ui/MaterialIcons';
import { AUTOMATION } from '../data/automation';
import { giftLabel } from '../gameplay/KeeperSystem';
import { itemDef, isComponent, isMaterial } from '../data/items';
import { STASHES, VAULTS } from '../data/moveSpots';
import { pinNext } from '../ui/BackpackModel';
import { LOOK } from '../data/look';
import { setWaterFrame, waterLayer, waterMaterial, waterReflectOn } from '../rendering/WaterSurface';
import { WaterReflection } from '../rendering/WaterReflection';
import { WaterLife } from '../rendering/WaterLife';
import { StoryScenes } from './StoryScenes';
import { beginSession, crash, crashed, endSession, FrameGuard, installCrashHandlers, reportRecovery, setCrashHooks } from './Crash';

const BLOOM_NAMES = ['', 'Fresh grass', 'Wildflowers', 'In flower', 'Radiant'];
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Bloombot: the camera zoom of the close default view (G.3), and how near counts as "within reach". */
const BOT_ZOOM = 3.2;
/** E22.1: while a panel is open, these walking actions still reach the game (they close the panel they opened). */
const PANEL_TOGGLES = new Set<Action>(['backpack', 'map', 'buildMenu', 'menu']);
/** E27.2 (#680): a worked plot's art steps through this many looks as it grows back */
const PLOT_GROWTH_STEPS = 4;
/**
 * Build mode is a top-down builder (it replaces E19.2's over-the-shoulder crosshair). With something to build in
 * hand (a machine, a core, a decoration, a pipe, a footpath or road, or Remove) the camera lifts to look down on
 * the ground round bloombot (CameraController BUILD_VIEW) and the mouse pointer is free: a hologram sits on the
 * square under it, snapped to the grid, within DECOR_GEN.reach squares of bloombot, red where it can't go. Without a
 * mouse (a pad, or keys alone) the aim is a cursor square: the one in front of bloombot until the right stick moves
 * it, then wherever the stick left it, carried along as bloombot walks.
 *
 * Holding Place and moving lays a run of squares (core/BuildShape: straight, or with one corner); with Fill on, the
 * whole patch between where the hold began and ended. Letting go lays them. Pipes, footpaths, roads, one-square
 * decorations and Remove drag; machines and big pieces are placed one at a time.
 *
 * The mouse aims while it is over the world and was moved (or pressed) in the last MOUSE_AIM_MS.
 */
const MOUSE_AIM_MS = 8000;
/** squares a second the pad's right stick moves the build cursor */
const CURSOR_SPEED = 9;
/** the most squares of a drag that get their own puff when it is laid (the rest land quietly) */
const DRAG_PUFFS = 10;
/** the shortest time between two quarter turns from the mouse wheel (a trackpad sends many small wheel events) */
const WHEEL_TURN_MS = 140;
/** Show me where asked for right beside the spot: its gold arrow still stands this long (ms). */
const WAY_MARK_NEAR_MS = 2500;
/** #605: how long the gold arrow stays on Show me where's spot (unless bloombot gets there first). */
const WAY_MARK_MS = 12000;
/** #607: the least time between two guide lines (one idea at a time, each left to sink in). */
const IDEA_GAP_MS = 14000;
/** #975: how long bloombot holds his first page up to read before the Journal opens at it. */
const FIRST_PAGE_READ_MS = 1400;
/** #608: how often the piles the fountain still wants glint, and how near bloombot they must be (tiles). */
const PILE_GLINT_MS = 1800;
const PILE_GLINT_REACH = 26;
/** Bloombot: how far in the camera may come (the cursor view stops at 1.9). */
const BOT_MAX_ZOOM = 4.3; // E21.22: the close step (EXPLORE.zoomSteps[0])
const BOT_REACH = 1.6;
/** Bloombot is the game; `?cursor=1` keeps the old click-to-act play for tests that drive tiles directly. */
const botMode = () => !testHooks || typeof location === 'undefined' || new URLSearchParams(location.search).get('cursor') !== '1';
type ActResult = 'pulse' | 'build' | 'select' | 'wake' | 'none';

/** E22.2: an Interact target with what it does, where it is, and the outline to draw round it. */
interface InteractTarget extends Candidate {
  run: () => void;
  /** E21: a hold the Old City controller runs itself (salvage 0.6 s, prune 2 s) */
  ocHold?: number;
  at?: TileData;
  frame?: { roofId: string; x: number; z: number; size: number };
}

interface Pick {
  roofId: string;
  fx: number;
  fz: number;
  tile?: TileData;
}

function loadSettings(): Settings {
  const rm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY), rm);
  } catch {
    return parseSettings(null, rm);
  }
}

/** Glue between the headless Sim, PlayCanvas rendering, DOM HUD, input, audio and persistence. */
/** E19.1: the message when a build would cover a chosen plot. */
const PLOT_IN_WAY = 'A plot is here: clear the plot first (that’s free)';
/** #915: one short line about each kind of ground, for the tip over the square aimed at */
const LAID_TIP: Record<LaidKind, string> = { paving: 'Paving to walk on.', sand: 'Sand or gravel underfoot.', soil: 'Dark farm soil.', grass: 'Lawn over paving and bare ground.', road: 'A smooth road across open ground.' };
/** E19.2: a build aimed beyond bloombot's reach */
const TOO_FAR = 'Too far: walk closer';

/** E21: what dead ground is called in the Old City, by its feature */
const OLD_DEAD_NAME: Record<string, string> = { sand: 'Dead sand', paving: 'Cracked paving', road: 'Cracked road', lawn: 'Dead grass', litter: 'Dead leaf litter', clay: 'Cracked clay', water: 'Murky water' };

/** The d-pad's buttons (12–15) to the load wheel's directions; the arrow keys stand for the same buttons. */
const WHEEL_DPAD: Record<number, 'up' | 'down' | 'left' | 'right'> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const WHEEL_KEYS: Record<string, number> = { ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 };
/** #photo-2: the arrow keys and the d-pad work photo mode's panel */
const PHOTO_NAV_PAD: Record<number, PhotoDir> = WHEEL_DPAD;
const PHOTO_NAV_KEYS: Record<string, PhotoDir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const MOVE_ACTIONS = ['up', 'down', 'left', 'right'] as const;

export class Game {
  readonly app: pc.Application;
  readonly bus = new EventBus();
  /** E22.12: this game's save slot */
  readonly saver: SaveService;
  readonly sim: Sim;
  readonly tweens = new Tweens();
  readonly scene: SceneBuilder;
  /** Look 1: lighting, post-processing and graphics quality. */
  readonly look: LookController;
  readonly camera: CameraController;
  private sky!: Sky;
  /** E28.W01: the water's planar reflection (High) */
  private refracting = false;
  private waterReflection?: WaterReflection;
  /** E28.W04 (#697): life in the water (lily pads, fish, leaves, flecks, plants, outlets), drawn round the camera */
  private waterLife?: WaterLife;
  /** E23.7.1: day and night on screen (the light clock, or photo mode's own time) */
  private dayNight!: DayNight;
  /** E23.7.1.2: the title's "follow my clock" preference (new gardens), kept apart from the save's mode */
  private titleRealClock?: boolean;
  /** E23.7.1.3: glowing plants and night salvage */
  private nightFindVisuals!: NightFindVisuals;
  /** E23.7.2: rain, storms, fog and wind on screen */
  /** public for the e2e (#981: the rain a story shower brings) */
  weatherVisuals!: WeatherVisuals;
  /** #981: the thin stream a story's shower runs down Sluice's spillway (public for the e2e) */
  showerStream!: ShowerStream;
  readonly grid: GridRenderer;
  /** The city ground (streamed chunk meshes + fog). */
  readonly chunks: ChunkRenderer;
  /** Giant trees: the woodland's own and the ones the player planted (their own entities; the camera keeps clear) */
  readonly giants: GiantTrees;
  /** #466: farmland ground (dry, watered, fertilised); empty until the farm's tilled fields (#517) give it tiles */
  readonly farmland: FarmlandView;
  /** E23.4.1: water levels drawn on the water (the drained bed) */
  readonly waterLevels: WaterLevels;
  /** E23.4.2: pipe runs */
  readonly pipes: PipeVisuals;
  /** #920: brick, timber and stone edging along the edges of squares, and its placement preview. */
  readonly edgingVis: EdgingVisuals;
  /** E23.4.5: the Water view (build mode) */
  readonly waterOverlay: WaterOverlay;
  /** Look 6.12: living transitions (every tile change plays as a process). */
  readonly transitions: TransitionRenderer;
  /** Look 6.9: Cultivator tillers. */
  readonly tillers: CultivatorVisuals;
  /** E23.5.2: what grows in each planter. */
  readonly crops: CropVisuals;
  /** E23.3: the grid's cables. */
  readonly powerLines: PowerLines;
  /** E23.3.4: the Power overlay (build mode). */
  readonly powerOverlay: PowerOverlay;
  /** E23.3.5: night lights' glows, ground pools and insects. */
  readonly lightVisuals: LightVisuals;
  /** Look 6.10: progress rings on tiles mid-process (near zoom). */
  readonly rings: ProgressRings;
  private stageSoundAt = 0;
  readonly machines: MachineVisuals;
  readonly drones: DroneVisuals;
  readonly cat: CatVisuals;
  readonly butterflies: Butterflies;
  /** Look 3.16: bees, hoverflies, drifting leaves and falling blossom */
  readonly pollinators: Pollinators;
  private birds: Birds;
  /** #689: the Great Bloom's heart of birds (built when it plays, gone when it ends) */
  private birdHeart: BirdHeart;
  /** Puffy clouds between the camera and the city when zoomed out. */
  private clouds: Clouds;
  /** region unlocks: the wall of clouds around sealed areas */
  /** P7-E27: public for the dev lighting panel (it re-syncs the ring when its size changes) */
  readonly hedgeLine: HedgeLine;
  /** P7-E32 (#756): the distant ruined city round the island */
  readonly ruins: Ruins;
  /** Phase 5 E16: cosmetic fauna (koi, robots, songbirds, sleeping cats, fireflies) and the biodiversity chip. */
  readonly fauna: Fauna;
  /** the Tripo models of the animals that live about the world (Fauna, butterflies, flocks, the farm's creatures) */
  readonly critters: CritterModels;
  /**
   * Phase 5 E16: fauna caps tier (TUNING.ecosystem.caps). Hook for the graphics quality-tier selector (Look 1
   * lighting epic); until it sets this, "Fewer particles" means low and everything else high.
   */
  faunaTier?: 'low' | 'medium' | 'high';
  readonly tileFx: TileFx;
  readonly vfx: Vfx;
  readonly overlays: Overlays;
  readonly hud: Hud;
  readonly sfx: Sfx;
  /** Bloombot's chirps and noises through the game (audio/BotVoice) */
  private botVoice?: BotVoice;
  /** Phase 8: the opt-in audio debug overlay (?audiodebug or Shift+F9) */
  private audioHud: AudioDebugHUD;
  settings: Settings;

  /** simulated seconds not yet ticked (runSimFrame) */
  acc = 0;
  /** E22.11: one pause with reasons (menu, panel, blur, sleep, padLost); nothing in the world moves while set */
  readonly pause = new Pause();
  get paused(): boolean {
    return this.pause.paused;
  }
  /** Tools and tests freeze the game this way (no menu). */
  set paused(v: boolean) {
    this.pause.set('menu', v);
  }
  /** E22.11: the in-game menu and the shared Settings screen */
  menu!: Menu;
  settingsUi!: SettingsScreen;
  private padFocus?: PadFocus;
  /** Simulation milliseconds spent in the last frame, and the worst since the counter was reset (perf harness). */
  simMs = 0;
  simMsWorst = 0;
  speed = 1;
  private saveTimer = 0;
  private resetting = false;
  private pointer = { x: -1, y: -1, inside: false };
  /** when the pointer last moved over the world (bloombot's front-tile preview yields to the mouse for a moment) */
  private pointerAt = -1e9;
  /** Bloombot (#234): the player character. Off with `?cursor=1` (e2e tests that click tiles directly). */
  readonly bot?: BotController;
  /** true while the front-tile preview (not the pointer) is drawing the hover tooltip */
  private previewFromBot = false;
  private botPreviewAt = 0;
  private botPreviewKey = '';
  private keyMapShown = '';
  /** E22.3: which glyph set is on screen (the setting, the last device used, the pad's family) */
  readonly glyphs = new GlyphTracker();
  /** Bloombot (G.16): the controls map, rebindable in Settings */
  readonly bindings = new Bindings();
  /** Bloombot (G.14): the round map at the bottom left */
  private minimap?: Minimap;
  /** #629: the Bloombot page's live look at Bloombot */
  turntable?: Turntable;
  /** E24 (#609): the current goal spot (looked up twice a second) and the light that marks it in the world */
  private goal?: GoalSpot;
  private goalT = 0;
  private waymark!: Waymark;
  /** #632: Show me where's trail on the ground */
  private trail!: Trail;
  /** #958: the soft ring of light round the fountain while Bloombot carries something it still wants */
  private fountainMark!: FountainMark;
  /** E19.4.1 (#260): photo mode and its controls bar */
  private photo!: PhotoMode;
  private photoBar!: PhotoBar;
  /** #photo-2: the picture just taken (Save or Dismiss), and the album the saved ones go to */
  private photoShot!: PhotoShot;
  /** #857: which photo a photo frame shows, chosen as it is hung */
  private wallPicker!: WallPhotoPicker;
  private photoAlbum!: PhotoAlbum;
  private photoPicture?: HTMLCanvasElement;
  /** E19 (#245): plot choices and unlocks (cosmetic; never read by the sim). #843: open to the dev tools (sbDev.hang). */
  cozy!: Cozy;
  /** E19.1.2: the plot the picker is open for, and the option it's previewing there */
  private pickerPlot?: PlotSpot;
  private plotPreview?: { id: string; option: string };
  private cozyCheckAt = 0;
  private selected?: string;
  /** E21: the Old City's panels and held actions */
  private oc?: OldCityController;
  private tideSketchbook?: TideSketchbook;
  private tidePhotoIntroQueued = false;
  private tideFirstPhotoWriting = false;
  private photoShutterPending = false;
  /** E21.8: the Keepers */
  private keepers?: KeeperVisuals;
  /** #978: the actors in a story scene: Bloombot's chirps and gestures, the Keepers facing it and posing */
  actors?: StoryActors;
  /** #978: the scene runner's performer (#976's ScenePerformer) over the actors */
  performer?: StoryPerformer;
  /** E23.2.3: sitting on benches and meditating at chargers */
  private resting?: Resting;
  /** E23.2.4.2: the animals that come over while bloombot sits */
  private visitors?: Visitors;
  private inspectTimer = 0;
  /** a cinematic of the old kind (the fountain waking, a vista) */
  private cineOn = false;
  /** #982: a vista is about to start (a story scene waits for it) */
  private vistaSoon = false;
  /**
   * In a cinematic: one of the old kind, or a conversation scene (#976). Everything that waits for a cinematic
   * (Bloombot's controls, the guide's lines, the waymark, holds, the camera's own moves) waits for a scene too.
   */
  private get cinematic(): boolean {
    return this.cineOn || !!this.story?.playing;
  }
  private set cinematic(v: boolean) {
    this.cineOn = v;
  }
  /** #976: conversation scenes (triggers, the gate, the scene camera and box) */
  private story?: StoryScenes;
  /** #982: the bits of the world the main scenes change (Cistern Basin's fog, a glowing page post) */
  private storyWorld?: StoryWorld;
  /** #980: the intro's shots in the world, and the boat at the jetty */
  introWorld?: IntroWorld;
  /** #980: the maker's recorded lines */
  readonly narration: Narration;
  /**
   * #980: a new garden's intro: true plays it, false skips it (it counts as played, so the journal can show it);
   * undefined for a garden that was loaded, or started by a tool or a test (no intro).
   */
  private introAsked?: boolean;
  private specialtyToasted = new Set<string>();
  private cinematicEnd?: () => void;
  private meowTimer = 35;
  private restoreSoundIdx = 0;
  private lastRestoreSound = 0;
  private fpsAcc = { t: 0, n: 0, fps: 0 };
  private clock = 0;
  private slowFor = 0;
  private fastFor = 0;
  private maxDpr = 2;

  constructor(canvas: HTMLCanvasElement, lr: LoadResult = new SaveService().loadResult(), opts: { sfx?: Sfx; slot?: Slot; device?: 'keys' | 'pad'; realClock?: boolean; intro?: boolean } = {}) {
    if (lr.layoutBlocked) throw new Error('A compatible map is required to open this garden');
    this.sfx = opts.sfx ?? new Sfx();
    this.narration = new Narration(this.sfx.director);
    this.audioHud = new AudioDebugHUD(this.sfx);
    this.saver = new SaveService(undefined, opts.slot ?? 1);
    this.saver.headerExtra = () => ({ region: this.regionName() });
    this.startDevice = opts.device ?? 'keys';
    this.settings = loadSettings();
    this.titleRealClock = this.settings.realClock;
    const loaded = lr.state;
    this.introAsked = !loaded ? opts.intro : undefined;
    const state = loaded ?? newGarden();
    if (state.tidePhoto?.introPending && this.saver.sketches().some((page) => page.photo === 'first')) {
      state.tidePhoto.introPending = false;
    }
    this.sim = new Sim(state, this.bus);
    // #921: restored world paving draws in its area's clean style (data/restoredPaving); dead paving keeps its worn look
    const pavingGen = this.sim.grid.layer(GROUND)?.gen ?? 1;
    setRestoredPaving((t) => pavingStyleAt(t, this.sim.grid.seed, pavingGen));
    // E23.7.1.2: a new game's choice of day (the game's own, or the real clock's); Settings shows the save's
    if (!loaded && opts.realClock) this.sim.clock.real = true;
    this.settings.realClock = this.sim.clock.real;

    this.app = new pc.Application(canvas, {
      graphicsDeviceOptions: { antialias: true, alpha: true, powerPreference: 'high-performance' },
    });
    this.app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
    this.app.setCanvasResolution(pc.RESOLUTION_AUTO);
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.app.graphicsDevice.maxPixelRatio = this.maxDpr;
    window.addEventListener('resize', () => this.app.resizeCanvas());

    initLowPoly(this.app.graphicsDevice);
    this.scene = new SceneBuilder(this.app, this.tweens);
    this.scene.build();
    this.camera = new CameraController(this.app, this.tweens);
    // Look 4.7: the sky behind everything (its own layer, drawn first).
    this.sky = new Sky(this.app, this.scene.sun);
    // P7-E32 (#756): the distant ruined city, in its own layer between the sky and the world
    this.ruins = new Ruins(this.app, this.sky, this.scene.sun);
    this.camera.cam.layers = [this.sky.layer.id, this.ruins.layer.id, ...this.camera.cam.layers];
    this.look = new LookController(this.app, this.scene, this.camera);
    this.dayNight = new DayNight(this.app, this.scene, this.sky);
    // P7-E27.7: live tuning re-reads every lighting knob: the environment bake, the day/night light and the sky dome
    this.look.onApply.push(() => {
      this.scene.buildEnvironment();
      this.dayNight.reload();
      this.sky.refresh();
    });
    this.look.atmosphere.isLit = (x, z) => this.sim.grid.get(GROUND, x, z)?.ground === 'restored';
    this.syncView();
    this.grid = new GridRenderer(this.sim, this.scene.world, this.tweens, this.app.batcher ?? undefined);
    this.chunks = new ChunkRenderer(this.sim, this.scene.world, this.app.graphicsDevice);
    // #830: lying snow as a real layer over the open ground (SnowSheet), rebuilt with its chunk
    this.snowSheets = new SnowSheets(this.app.graphicsDevice, this.scene.world, {
      levelAt: (x, z) => {
        const t = this.sim.grid.peek(GROUND, x, z);
        if (!t || t.blocked || t.occupantId || t.feature === 'water' || t.feature === 'building' || this.sunkAt(x, z)) return undefined;
        return t.level ?? 0;
      },
      yAt: (px, pz) => this.groundY(px, pz),
    }, CHUNK);
    this.chunks.onChunkBuilt = (cx, cz) => this.snowSheets.dirty(`${cx},${cz}`);
    this.giants = new GiantTrees(this.sim, this.scene.world, this.app.graphicsDevice, (x, z) => this.groundY(x, z));
    this.farmland = new FarmlandView(this.scene.world, this.app.graphicsDevice);
    this.waterLevels = new WaterLevels(this.sim, this.scene.world, this.app.graphicsDevice, (tiles) => {
      for (const t of tiles) this.chunks.markTile(t);
    });
    this.pipes = new PipeVisuals(this.sim, this.scene.world, this.app.graphicsDevice);
    this.edgingVis = new EdgingVisuals(this.sim, this.scene.world, this.app.graphicsDevice);
    // #920 for #918: a raised bed's soil stands at its new height (squares whose bed height changed redraw)
    this.sim.bus.on('edging.beds', ({ cells }) => {
      for (const c of cells) {
        const t = this.sim.grid.peek(GROUND, c.x, c.z);
        if (t) this.chunks.markTile(t);
      }
    });
    this.waterOverlay = new WaterOverlay(this.sim, this.scene.world, this.app.graphicsDevice);
    this.transitions = new TransitionRenderer(this.sim);
    this.chunks.transitions = this.transitions;
    // E28.W01 (#694): the water's surface on its own layer, drawn just after the world (so the High-tier planar
    // reflection, which draws the sky and the world, leaves the water itself out)
    {
      const water = waterLayer(this.app); // made by SceneBuilder, before the lights
      this.chunks.waterLayer = water.id;
      this.camera.cam.layers = [...this.camera.cam.layers, water.id];
      this.waterReflection = new WaterReflection(this.app, this.camera.cam, [this.sky.layer.id, pc.LAYERID_WORLD]);
      // after everything has moved this frame: mirror the camera as it will render, and hand the water its frame
      this.app.on('prerender', () => this.waterFrame());
      // (the jetty's posts and the decks over the water are fed to the water by the chunks that draw them: E28.W03)
      const life = new pc.Entity('water-life');
      this.app.root.addChild(life);
      this.waterLife = new WaterLife(this.app.graphicsDevice, life, water.id);
    }
    this.cozy = new Cozy(this.sim);
    this.houseBack = this.cozy.settleHouse(); // #860 / #862: a save from before the rooms: nothing left in furniture, across a wall or in the way (said once on screen)
    this.chunks.plots = { look: (p) => this.plotLook(p), growth: (p) => this.plotGrowth(p) };
    this.chunks.decor = { inChunk: (cx, cz) => this.decorInChunk(cx, cz) }; // E19.2
    this.chainSummary = new ChainSummary(this.sim);
    // City 05.2: the park cheers up in stages as you restore it.
    this.chunks.onParkStage = (stage) => {
      const lines: Record<number, string> = {
        1: "🧹 A quarter of the way there<small>A sparrow has landed on the fountain's rim to wait for water.</small>",
        2: '🪑 Halfway there<small>Rabbits have moved in under the hedge, for the clover.</small>',
        3: '💡 Three quarters of the way there<small>The lamps are lit again and the moths have found them. A little more green and the fountain can wake.</small>',
      };
      if (lines[stage]) this.hud.toast(lines[stage], 'gold', 4);
      this.vfx.ring(new pc.Vec3(8, 0.3, 8), PALETTE.gold, 6, 1.0);
    };
    this.grid.streaming = this.city; // City 07 (#8): the city's chunks stream with the view
    this.grid.build();
    this.machines = new MachineVisuals(this.sim, this.scene.world, this.tweens, this.app.batcher ?? undefined);
    this.machines.sunAt = this.dayNight.sunAt;
    // City 07 (#8): in the city, machine models stream with the view; a landmark streaming in takes its area's state.
    this.machines.streaming = this.city;
    this.machines.landmarkState = (m) => {
      const s = this.sim;
      const id = s.areas.areaOf({ roofId: m.roofId, x: m.x, z: m.z });
      if (!id || id === PARK) return s.state.progression.coreActivated ? 'awake' : 'dormant'; // E21.6: the fountain wakes by its tiers
      if (s.areas.fog(id) === 'cleared') return 'awake';
      return s.areas.ready(id) ? 'ready' : 'dormant';
    };
    this.machines.buildAll();
    this.drones = new DroneVisuals(this.sim, this.scene.world, this.tweens, this.app);
    this.drones.onTrail = (p) => this.vfx.trail(p);
    // Drone redesign D05: the restoration beam's travelling motes and ground sparkles (pooled particles).
    this.drones.onBeamMote = (a, b, hex) => this.vfx.mote(a, b, hex);
    this.drones.onBeamSparkle = (at, hex) => this.vfx.burst(at, 2, { up: 0.9, speed: 0.6, size: 0.035, life: 0.6, gravity: 2.5, hex });
    this.drones.sync();
    this.cat = new CatVisuals(this.sim, this.scene.world, this.tweens);
    this.vfx = new Vfx(this.scene.world, this.app.graphicsDevice);
    this.vfx.onSurge = (amount, seconds) => this.look.post.surgeBloom(amount, seconds); // VFX 1: a pulse swells the glow
    this.vfx.eye = () => this.camera.entity.getPosition(); // VFX 1: ribbons of light turn to face the camera
    // VFX 1: a pulse's wave lies on the ground of the roof Bloombot is on, on top of raised paving (and isn't drawn
    // over drops or the sea)
    this.vfx.groundAt = (x, z) => {
      const r = this.sim.grid.roof(this.bot?.pose.roofId ?? GROUND);
      if (!r) return undefined;
      const t = this.sim.grid.get(r.id, Math.floor(x - r.origin[0]), Math.floor(z - r.origin[2]));
      if (!t || t.blocked || t.feature === 'water') return undefined;
      return this.sim.grid.tileWorld(t)[1] + SLAB_TOP + pavingOverlayLift(this.sim.grid, t);
    };
    this.vfx.pickupFloor = (x, z) => pickupFloor(this.sim.grid, this.bot?.pose.roofId ?? GROUND, x, z);
    this.tillers = new CultivatorVisuals(this.sim, this.scene.world, this.vfx);
    this.critters = new CritterModels(this.app);
    this.crops = new CropVisuals(this.sim, this.scene.world, this.app.graphicsDevice, this.critters);
    this.powerLines = new PowerLines(this.sim, this.scene.world, (m) => this.machines.worldOf(m as MachineData));
    this.lightVisuals = new LightVisuals(this.sim, this.scene.world, (m) => this.machines.worldOf(m as MachineData), this.app.batcher ?? undefined);
    this.powerOverlay = new PowerOverlay(this.sim, this.scene.world, (m) => this.machines.worldOf(m as MachineData), this.app.batcher ?? undefined);
    this.rings = new ProgressRings(this.sim, this.scene.world);
    this.rings.prepare(); // #596: its shader warms with the rest
    this.warmup = new ShaderWarmup(this.app, this.camera.entity.camera!);
    // #960: behind the loading screen, shaders link in parallel and no frame waits for one (until the warm-up ends)
    this.warmup.linkInParallel();
    // Look 3.19: the hand-built models load in the background; until then (or with ?models=classic) everything keeps
    // its procedural look. Once they're in, what was already drawn is rebuilt with them.
    const models = createModels(this.app, !loaded);
    this.models = models;
    models.onFailure = file => {
      this.recordAction('model failed ' + file);
      this.showModelWarning();
    };
    models.onReady = () => {
      this.chunks.markAll();
      this.machines.rebuildAll();
      this.tillers.rebuildAll();
      this.cat.rebuildAll();
    };
    this.birds = new Birds(this.scene.world, this.critters);
    this.birdHeart = new BirdHeart(this.scene.world, this.app.graphicsDevice);
    this.clouds = new Clouds(this.scene.world, this.app.graphicsDevice, this.scene.sun.up);
    this.hedgeLine = new HedgeLine(this.sim, this.scene.world, this.app.graphicsDevice);
    this.butterflies = new Butterflies(this.sim, this.scene.world, this.app.batcher!.addGroup('butterflies', true, 400).id, this.critters);
    this.pollinators = new Pollinators(this.sim, this.scene.world, this.app.batcher!.addGroup('pollinators', true, 400).id, this.critters);
    this.fauna = new Fauna(this.sim, this.scene.world, this.app.batcher ?? undefined, this.critters);
    this.nightFindVisuals = new NightFindVisuals(this.sim, this.scene.world, (x, z) => this.groundY(x, z));
    this.weatherVisuals = new WeatherVisuals(this.app, this.scene.world);
    this.showerStream = new ShowerStream({ shower: () => this.sim.weather.shower() }, (x, z) => this.groundY(x, z), () => this.sim.areas.map.gen === ISLAND_GEN);
    this.weatherVisuals.onRainHit = (x, z) => {
      const grid = this.sim.grid;
      const tile = grid.peek(GROUND, Math.floor(x), Math.floor(z));
      if (!tile || tile.blocked || tile.occupantId || tile.feature === 'water') return;
      const y = grid.surfaceY(GROUND, x, z) + pavingOverlayLift(grid, tile);
      this.vfx.scatter(new pc.Vec3(x, y, z), 'water', 3, 0.47);
    };
    this.outsideRadio = buildRadio(this.scene.world, (x, z) => this.groundY(x, z));
    // #782: the house's inside (drawn high over the park, shown while Bloombot is in it)
    this.houseInside = new HouseInterior(this.sim, this.scene.world, this.app.graphicsDevice, () => this.cozy.decorations().filter((d) => this.sim.house.isInside(d.roofId)), () => this.keepsakesFound().length, () => this.cozy.wallPieces(), (id) => this.cozy.photo(id));
    this.tileFx = new TileFx(this.sim, this.scene.world, this.app.graphicsDevice);
    this.machines.onWisp = (_m, at) => this.vfx.burst(at, 1, { up: 0.5, speed: 0.12, size: 0.035, life: 1.3, gravity: 0 }); // Phase 5 E16: running machines only
    this.machines.onActivated = (_m, at) => {
      this.vfx.ring(at, PALETTE.gold, 1.3, 0.55);
      this.vfx.burst(new pc.Vec3(at.x, at.y + 0.5, at.z), 10, { up: 2.5, size: 0.05 });
      this.sfx.powerUp();
    };
    this.overlays = new Overlays(this.sim, this.scene.world);
    this.overlays.pathStyleOf = (t) => this.chunks.styleFor(t, false); // #916: the preview joins up with what is laid (live, not a build's memo)
    this.waymark = new Waymark(this.sim, this.scene.world);
    // the waymark's Bloom Pulse as a goal is done: gold and mint sparks, glowing leaves and a chime, at the spot
    this.waymark.onPulse = (at) => {
      this.sfx.at(at, (s) => s.bloomPulse());
      const lift = new pc.Vec3(at.x, at.y + 0.3, at.z);
      this.vfx.sparkles(lift, 10, this.vfx.reducedMotion);
      if (this.vfx.reducedMotion) return;
      this.vfx.burst(lift, 14, { up: 2.6, speed: 1.5, size: 0.06, life: 1.5, gravity: 1.4, hex: PALETTE.signal.bloomPulse, glow: 1 });
      this.vfx.burst(lift, 10, { up: 2, speed: 1.1, size: 0.07, life: 1.8, gravity: 0.9, hex: PALETTE.signal.bloomPulseGreen, glow: 0.9 });
      this.vfx.burst(lift, 6, { up: 1.4, speed: 0.8, size: 0.09, life: 2.2, gravity: 0.6, hex: PALETTE.signal.waymarkLeaf, glow: 0.6 });
    };
    this.trail = new Trail(this.sim, this.scene.world);
    this.fountainMark = new FountainMark(this.sim, this.scene.world, this.app.graphicsDevice);

    this.hud = new Hud(
      this.sim,
      {
        selectTool: (t) => this.selectTool(t),
        chooseRole: (key) => {
          const [hubId, role, slot, index] = key.split('|');
          if (slot === 'drone') this.sim.roles.chooseForDrone(hubId, Number(index), role === '-' ? undefined : (role as DroneRole));
          else this.sim.roles.choose(hubId, role as DroneRole, Number(slot) || 1);
          this.renderInspect();
        },
        keyFor: (a) => this.hudKey(a),
        // E23.11: the build dock's and the build menu's buttons do what their bound input does
        buildAct: (a) => this.doAction(a),
        dock: (a) => this.doAction(a), // E23.11: the shortcut dock does what its button does
        skipCinematic: () => this.skipCinematic(),
        closeInspect: () => this.select(undefined),
        inspectAt: (id) => {
          const m = this.sim.machine(id);
          if (!m) return;
          const w = this.machines.worldOf(m);
          this.camera.glide(w[0], 0, w[2], Math.max(this.camera.zoom, 1));
          this.selectTool('inspect');
          this.select(id);
        },
        openArea: (id) => this.openArea(id),
        setAreaMode: (id, mode) => {
          if (this.sim.areas.setMode(id, mode)) {
            this.inspectTimer = 0;
            this.save();
          }
        },
        glyph: (a) => this.glyph(a),
        showWhere: () => this.showWhere(),
        replayScene: (id) => this.replayScene(id),
        // #984: the maker reads a journal page aloud (found at its post, or Listen in the Journal)
        pageVoice: {
          has: (page) => !!pageVoice(page) && this.sfx.maker.has(pageVoice(page)!),
          read: (page, done, lead) => {
            const line = pageVoice(page);
            if (!line) return false;
            this.narration.stop(); // (#980's voice, in a scene: one of him at a time)
            return this.sfx.maker.play(line, done, lead);
          },
          stop: () => this.sfx.maker.stop(),
        },
        pointTo: (at) => {
          this.syncPanelPause();
          this.pointTo({ roofId: at.roofId, cell: { x: at.x, z: at.z }, x: at.x + 0.5, z: at.z + 0.5, kind: 'spot', name: at.name });
        },
        focusTile: (x, z) => {
          if (this.cinematic) return;
          this.camera.glide(x + 0.5, 0, z + 0.5, Math.max(this.camera.zoom, 0.9));
          const t = this.sim.grid.get(GROUND, x, z);
          if (t) this.vfx.ring(this.tileVec(t), PALETTE.gold, 1.2, 0.9);
          this.selectTool?.('pulse');
        },
        wake: (id) => {
          const m = this.sim.machine(id);
          if (!m || !this.landmarkReady(m)) return;
          if (this.bot) this.botWake(m);
          else this.wakeLandmark(m);
        },
      },
      this.settings,
    );
    this.createMenu();
    // E22.10: the walking view is stripped to the place: plain words, two gauges, one objective.
    document.body.classList.add('oldcity');
    this.hud.setTool('pulse');
    this.applySettings();

    this.sim.cat.anchorView = (a) => this.anchorView(this.cat.anchorWorld(a));
    for (const c of this.sim.cat.spots()) this.cat.show(c, false);
    {
      this.camera.minZoom = 0.22; // the city overview
      this.updateCityBounds();
      this.camera.target.set(8, 0, 8);
      this.camera.glide(8, 0, 8);
      for (const id of this.sim.areas.revealed()) {
        const lm = this.sim.areas.landmark(id);
        if (lm && this.sim.areas.fog(id) === 'cleared') this.machines.setLandmarkState(lm.id, 'awake', true);
      }
    }
    if (state.progression.coreActivated) this.machines.setCoreState('awake', true);
    this.applyFountainLook(true); // E21.6

    this.wireEvents();
    this.hedgeLine.sync();
    if (botMode()) {
      const visuals = new BloombotVisuals(this.app, this.scene.world);
      visuals.reducedMotion = !!this.settings.reducedMotion;
      // #628: an act's small effects (dust, soil, bits of leaf, sparkles) where Bloombot works
      // thrown out to its sides and back toward the camera, so it shows from behind
      const push = new pc.Vec3();
      const fan = new pc.Vec3();
      visuals.onBeat = ({ effect: e, at, side, back }) => {
        if (e.kind === 'sparkles') return this.vfx.sparkles(at, e.count, true);
        push.copy(back).mulScalar(e.back ?? 0);
        fan.copy(side).mulScalar(e.fan ?? 0);
        this.vfx.burst(at, e.count, { hex: e.hex, speed: e.speed, up: e.up, size: e.size, life: e.life, gravity: e.gravity, glow: 0.15, push, fan });
      };
      // E22.1: bindings saved before the new map are reset once, with a notice.
      const st = this.settings;
      const mig = migrateBindings(st.keys || st.pad ? { v: st.bindingsV, keys: st.keys, pad: st.pad } : undefined);
      Object.assign(this, { bindings: new Bindings(mig.saved) });
      if (mig.reset) {
        this.saveBindings(false);
        setTimeout(() => this.hud.toast('The controls changed in this update, so your own keys are back to the defaults.', '', 6), 900);
      }
      const firstFrame = !this.sim.state.bot; // a new game: Bloombot starts at the Landing
      const bot = new BotController(this.sim, this.camera, visuals, this.bindings);
      if (firstFrame) this.camera.turnTo(LANDING.cameraYaw, true);
      visuals.onFootfall = (foot) => this.footfall(foot); // Phase 8 A05: footsteps on the foot plants of the walk
      this.bot = bot;
      // Bloombot's voice: its chirps come from its head
      this.botVoice = new BotVoice((set, o) => {
        let ok = false;
        const [x, y, z] = bot.world();
        this.sfx.at({ x, y: y + 0.6, z }, (q) => (ok = q.botVoice(set, o)));
        return ok;
      });
      this.sfx.onBotChirp = () => this.botVoice?.hush();
      bot.onVoice = (o) => this.botSays(o);
      // #629: the Bloombot page's live look at Bloombot
      this.turntable = new Turntable(this.app, () => this.bot?.visuals);
      this.turntable.reducedMotion = !!this.settings.reducedMotion;
      this.hud.backpack.savedSketches = () => this.saver.sketches();
      this.hud.backpack.botView = (canvas, row) => {
        const tt = this.turntable!;
        tt.show(canvas);
        if (!canvas) return;
        const now = this.botGrowth();
        tt.focus(row?.part, row && pieceOf(row), row ? partsAdded(now, nextGrowth(now, row)) : []);
      };
      this.overlays.holo.eye = (out) => visuals.eyeWorld(out);
      this.overlays.holo.sink = () => new MeshBuilder();
      // E19: solid plot options block like machines (a decoration blocks through its tile); #981: so does Fern's cold frame
      bot.walker.solid = (r, x, z) => this.cozy.solidAt(r, x, z) || !!this.storyWorld?.solidAt(r, x, z);
      bot.frozen = () => this.cinematic || this.paused || this.hud.modalOpen || !!this.wallPicker?.open || visuals.busy === 'assemble' || !!this.photo?.active || !!this.oc?.busy || performance.now() < this.firstPageOpenAt;
      // E21.22: the right stick's up and down tilts the view (it zooms only in photo mode)
      bot.onZoom = (f) => (this.photo?.active ? this.photo.zoom(f) : this.camTurn(0, -(Math.log(f) / Math.log(1.8)) * 60));
      bot.onPad = (i) => {
        // #976: a conversation scene has the buttons (B skips it; Menu still opens the menu)
        if (this.story?.playing && !this.menu.isOpen && !this.settingsUi.isOpen && this.story.pad(i)) return;
        // #photo-2: in photo mode the d-pad works the panel (Tide's lesson has no panel: its buttons keep their actions)
        if (this.photoShot?.open) return PHOTO_NAV_PAD[i] ? this.photoShot.nav(PHOTO_NAV_PAD[i]) : i === 0 ? this.photoShot.press() : i === 1 ? this.photoShot.back() : undefined;
        // #857: the photo frame's picker: the d-pad moves, A chooses, B goes back
        if (this.wallPicker?.open) return PHOTO_NAV_PAD[i] ? this.wallPicker.nav(PHOTO_NAV_PAD[i]) : i === 0 ? this.wallPicker.press() : i === 1 ? this.wallPicker.back() : undefined;
        if (this.photo?.active && !this.photo.tutorial && PHOTO_NAV_PAD[i]) return this.photo.nav(PHOTO_NAV_PAD[i]);
        // and A presses the row in hand (with none in hand it keeps its shortcut: hide bloombot)
        if (this.photo?.active && i === 0 && this.photo.pressRow()) return;
        if (this.wheelPick(i)) return; // the load wheel is up: the d-pad picks a load
        // the bumpers change the panel's tab, as they do in the backpack (the owner, 28 Nov 2026)
        const tab = this.photo?.active ? this.bindings.actionForButton(i, ['panel']) : undefined;
        if ((tab === 'prevTab' || tab === 'nextTab') && this.photo.stepTab(tab === 'nextTab' ? 1 : -1)) return;
        // photo mode gives the build buttons its own meanings, as its keys do: Remove picks a filter, and in Tide's
        // lesson (no panel) the bumpers tilt. Every other button keeps its walking action (A, X, Y…).
        const b = this.photo?.active ? this.bindings.actionForButton(i, ['build']) : undefined;
        const a = b === 'rotate' || b === 'rotateBack' || b === 'removeMode' ? b : this.resolveButton(i);
        if (a === 'pulse' && !this.photo?.active && this.beginMegaHold(i)) return;
        if (!this.photo?.active && (a === 'pulse' || a === 'place') && this.beginDrag(i)) return; // build mode: held, it lays a run
        if (a && a !== 'sprint') this.doAction(a);
      };
      // build mode: the right stick moves the build cursor (it turns the view while walking)
      bot.onAim = (rx, ry, dt) => this.moveCursor(rx, ry, dt);
      // E22.4: the rebinding screen takes the next press; that press then does nothing else.
      bot.onButton = (i) => {
        if (!this.padListener) return;
        this.padListener(i);
        this.swallowPad = i;
      };
      // Island release: the mainland is a future update (data/mainland MAINLAND.open). Heading onto the causeway,
      // bloombot turns back towards the island (BotController.turnBack) and a card says so, once per approach.
      // While the load wheel is up the arrow keys pick a load, so they don't walk bloombot too
      bot.claims = (code) => this.hud.loadWheel.isOpen && code in WHEEL_KEYS;
      bot.onMainlandClosed = () => this.hud.toast(`${MAINLAND_CLOSED.title}<small>${MAINLAND_CLOSED.detail}</small>`, 'gold', MAINLAND_CLOSED.seconds);
      this.keepers = new KeeperVisuals(this.sim, this.scene.world, this.app);
      this.keepers.reducedMotion = !!this.settings.reducedMotion;
      this.actors = new StoryActors({ sim: this.sim, bot, keepers: this.keepers, sfx: this.sfx, reducedMotion: () => !!this.settings.reducedMotion });
      this.oc = new OldCityController(this.oldCityHost());
      this.resting = new Resting({
        sim: this.sim, bot, camera: this.camera, hud: this.hud, sfx: this.sfx, keepers: this.keepers,
        glyph: (a) => this.glyph(a),
        showFail: (msg, at) => {
          const sc = at ? this.botTileScreen(at) : undefined;
          this.hud.showFail(msg, sc?.x, sc?.y);
        },
      });
      this.visitors = new Visitors(this.scene.world, this.app);
      this.createStory(bot);
      // E23.2.4.3: a kind that has never visited before goes in the log (Backpack → Collection → Visitors)
      this.sim.bus.on('wildlife.logged', (e) => {
        if (!e.first) return;
        const d = VISITORS.find((v) => v.id === e.id);
        if (d) this.hud.toast(`${d.icon} ${d.name} came to sit with you<small>New in your visitor log</small>`, '', 3);
      });
      // #830: a warm toast when a new season arrives
      this.sim.bus.on('season.changed', (e) => {
        const w = SEASON_WORDS[e.season];
        this.hud.toast(`${w.icon} ${w.arrive}<small>${w.detail}</small>`, 'gold', 6);
      });
      this.oc.holdToAct = this.settings.holdToAct !== false; // E22.2: holds can be a single press
      // E22.5: material pick-ups stack in one toast at the bottom right ("+3 Copper", then "+6 Copper")
      const pickup = (x: number, y: number, z: number, material: ItemId, n: number) => {
        const [bx, by, bz] = bot.world();
        this.vfx.pickupTarget.set(bx, by + 0.54, bz);
        this.vfx.collect(new pc.Vec3(x, y, z), material, n);
      };
      const collectTile = (x: number, z: number, material: MaterialId, n: number) => {
        this.hud.pickup(MATERIALS[material].name, n);
        pickup(x + 0.5, this.groundY(x + 0.5, z + 0.5) + 0.17, z + 0.5, material, n);
      };
      this.sim.bus.on('craft.done', ({ id, made }) => {
        const bench = this.sim.state.salvage?.bench;
        if (!bench || (!isComponent(id) && !isMaterial(id))) return;
        const x = bench.x + 0.5, z = bench.z + 0.5;
        pickup(x, this.groundY(x, z) + 0.65, z, id, made);
      });
      this.sim.bus.on('cache.opened', ({ cacheId, x, z }) => {
        const cache = VAULTS.find(v => v.id === cacheId) ?? STASHES.find(v => v.id === cacheId);
        if (!cache) return;
        const y = this.groundY(x + 0.5, z + 0.5) + 0.28;
        for (const [item, n] of Object.entries(cache.gives)) {
          if (n && (isMaterial(item) || isComponent(item))) pickup(x + 0.5, y, z + 0.5, item, Math.min(n, 2));
        }
      });
      this.sim.bus.on('machine.removed', ({ machine }) => {
        if (machine.type === 'core') return;
        const cost = machine.buildCost ?? this.sim.build.recipe(machine.type);
        const [x, y, z] = this.machines.worldOf(machine);
        for (const [item, n] of Object.entries(cost ?? {}).slice(0, 3)) {
          if (n && (isMaterial(item) || isComponent(item))) pickup(x, y + 0.28, z, item, Math.min(n, 3));
        }
      });
      this.sim.bus.on('pile.salvaged', (e) => {
        collectTile(e.x, e.z, e.material, e.got);
        if (e.pileId === 'sw-s1' && !e.left && this.settings.hints !== false && !this.settings.potter) {
          this.ideaShowing = undefined;
          this.ideaAt = performance.now();
          const move = this.glyphs.style === 'keys'
            ? (['up', 'left', 'down', 'right'] as const).map(a => this.glyph(a)).join(' ')
            : 'the left stick';
          this.hud.guide.show(`Move with ${move} to explore the shore.`);
        }
        if (e.clay) collectTile(e.x, e.z, 'clay', e.clay);
      });
      this.sim.bus.on('buried.dug', (e) => collectTile(e.x, e.z, e.material, e.n));
      this.sim.bus.on('biomass.gathered', (e) => {
        if (e.by === 'bot') collectTile(e.x, e.z, 'biomass', e.got);
      });
      // #785: picking a fruit tree shakes it: a little burst in its fruit's colour, and a few leaves drift down
      this.sim.bus.on('farm.harvested', (e) => {
        const m = this.sim.machine(e.machineId);
        if (!m) return;
        const [x, y, z] = this.machines.worldOf(m);
        if (m.type !== 'orchard' || !isFruit(e.item)) return pickup(x, y + 0.42, z, e.item, e.n);
        pickup(x, y + 0.85, z, e.item, e.n);
        const variant = orchardVariant(m);
        this.vfx.burst(new pc.Vec3(x, y + 0.85, z), this.settings.reducedMotion ? 3 : 9, { up: 1.2, speed: 0.7, size: 0.05, life: 0.9, gravity: 2.4, hex: PALETTE.orchard.ripe[e.item] });
        const g = orchardGeo({ variant, kind: e.item, fruit: 0, overgrown: false, blossom: true, bareUntil: ORCHARD.bareUntil, blossomUntil: ORCHARD.blossomUntil });
        const leaves = g.leafStarts ?? [];
        for (let i = 0; i < 5 && leaves.length; i++) {
          const v = leaves[Math.floor(Math.random() * leaves.length)];
          this.vfx.fallingLeaf(x + g.pos[v * 4], y + g.pos[v * 4 + 1], z + g.pos[v * 4 + 2], y, [g.col[v * 4], g.col[v * 4 + 1], g.col[v * 4 + 2]]);
        }
      });
      // E27.2 (#680): a plot Bloombot just picked or pruned shows it at once
      this.sim.bus.on('plot.worked', ({ plotId }) => this.redrawPlot(plotId));
      this.sim.bus.on('planter.harvested', (e) => {
        if (e.food > 0) this.hud.pickup(MATERIALS.food.name, e.food);
        const m = this.sim.machine(e.machineId);
        if (!m) return;
        const [x, y, z] = this.machines.worldOf(m);
        for (const item of ['food', 'biomass', 'seeds'] as const) {
          if (e[item]) pickup(x, y + 0.32, z, item, e[item]);
        }
      });
      const focus = new PadFocus(this.hud.root);
      this.padFocus = focus;
      bot.padCapture = (i) => {
        if (this.swallowPad === i) {
          this.swallowPad = undefined;
          return true;
        }
        return !this.padListener && focus.button(i);
      };
      bot.onTurn = (deg) => this.camTurn(deg, 0);
      // E21.22: the exploration camera (pitch the player's, 0.15 s smoothing, never below the ground)
      this.camera.explore = true;
      this.camera.clearFooting = this.sim.areas.map.gen === ISLAND_GEN;
      this.chunks.fadeTo = 0.3; // E21.22: buildings between the camera and bloombot fade to 30%
      this.camera.ground = (x, z) => this.groundY(x, z);
      // giant trees: round their trunks, under their leaves; #957: and short of walls, hedges, forcefields, buildings and rubble
      const solids = new WorldSolids(this.sim, (x, z) => this.groundY(x, z), (x, z) => this.hedgeLine.solids.top(x, z));
      this.camera.blockers = { trunks: (x, z, r) => this.giants.blockers.trunks(x, z, r), ceiling: (x, z) => Math.min(solids.ceiling(x, z), this.giants.blockers.ceiling(x, z)), solid: (x, z) => solids.top(x, z) };
      this.glyphs.deckBuild = !!desktopApi()?.deck;
      bot.lastInput = this.startDevice; // E22.12: the title's first input picked the glyph set
      this.hud.setKeyMap('keys', this.bindings);
      // G.17: phones and tablets are not supported for now (bloombot needs keys or a gamepad).
      const touchOnly = typeof matchMedia !== 'undefined' && !matchMedia('(any-pointer: fine)').matches && navigator.maxTouchPoints > 0;
      if (touchOnly) setTimeout(() => this.hud.toast('Solarbloom needs a keyboard or a gamepad for now<small>Phones and tablets will work again later. Plug in a controller to play.</small>', 'gold', 12), 900);
      this.minimap = new Minimap(this.sim, this.hud.root, (id) => {
        const m = this.sim.state.machines.find((q) => q.id === id);
        return !!m && this.landmarkReady(m);
      });
      const [bx, , bz] = bot.world();
      this.camera.maxZoom = BOT_MAX_ZOOM;
      this.camera.target.set(bx, 0, bz);
      this.camera.glide(bx, 0, bz, BOT_ZOOM);
    }
    this.createPhotoMode();
    new InputController(canvas, {
      hover: (x, y) => this.onHover(x, y),
      leave: () => this.onLeave(),
      click: (x, y, b) => this.onClick(x, y, b),
      press: (b) => this.buildPress(b) || (this.resolveKey(`Mouse${b}`) === 'pulse' && this.beginMegaHold(`Mouse${b}`)),
      release: (b) => {
        this.endMegaHold(`Mouse${b}`);
        this.endDrag(`Mouse${b}`);
      },
      cancelPress: () => {
        if (typeof this.megaHold?.input === 'string' && this.megaHold.input.startsWith('Mouse')) this.clearMegaHold();
        if (typeof this.drag?.input === 'string' && this.drag.input.startsWith('Mouse')) this.cancelDrag();
      },
      pan: (dx, dy, x, y) => {
        this.lastPanAt = performance.now();
        this.camera.pan(dx, dy, x, y);
      },
      // Bloombot: while the camera follows it, zoom about the middle of the view (bloombot), not the cursor.
      // Bloombot: a right-button drag turns the view around bloombot (a third of a degree per pixel).
      orbit: (dx, dy, button) => {
        if (!this.bot || this.cinematic || !this.bindings.keys.look.includes(`Mouse${button}`)) return false;
        this.camTurn(-dx * 0.35, dy * 0.25); // E21.22: dragging with the look button turns and tilts the view
        return true;
      },
      // Third person: the captured mouse turns and tilts the view directly (no button held).
      look: (dx, dy) => this.mouseLook(dx, dy),
      // Third person: a press on the world while the mouse is free captures it (and does nothing else).
      capture: () => this.captureMouse(),
      // Desktop default: holding the look button (right mouse) captures the mouse just while it is held
      holdLook: (b) => this.holdLook(b),
      // Bloombot: the camera's distance is fixed; the wheel turns what you're building (E19.2).
      // E22.1: in build mode the wheel turns the piece (and the camera's zoom waits); otherwise it zooms.
      zoom: (f, x, y) => (this.photo?.active ? this.photo.zoom(f) : this.bot ? this.wheel(f) : this.camera.zoomBy(f, x, y)),
      // A quick, strong pinch-out snaps to the city overview (one gesture from anywhere).
      pinchEnd: (f, ms) => {
        if (this.city && !this.cinematic && f < 0.6 && ms < 450) this.camera.glide(this.camera.target.x, 0, this.camera.target.z, this.camera.minZoom);
      },
    });
    this.wireKeys();
    const unlock = () => {
      this.sfx.unlock();
      this.narration.gesture(); // #980: a line the browser held back joins in
    };
    // Unlock before the first input handler can play a cue.
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchend', unlock, { capture: true, passive: true });
    // The Steam Deck build may start its sound straight away (no key or mouse press there: the controller is the only
    // input, and a pad button isn't a browser "gesture"). In a browser the first pad button press tries too.
    if (desktopApi()) unlock();
    // E22.11: a window without focus pauses the game (setting, on by default). E23.1: a hidden page always does,
    // and the time away is never counted or caught up.
    const pauseOnBlur = () => this.settings.pauseOnBlur !== false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.saveNow();
        // E23.1: a hidden page always waits, like a closed game; nothing is owed or paid back on return
        this.pause.set('hidden');
        if (pauseOnBlur()) this.pause.set('blur');
      } else {
        this.pause.clear('hidden');
        if (document.hasFocus()) this.pause.clear('blur');
        this.sfx.resume(); // #673: a browser may have put the sound to sleep while the page was hidden
      }
    });
    window.addEventListener('blur', () => pauseOnBlur() && this.pause.set('blur'));
    window.addEventListener('focus', () => this.pause.clear('blur'));
    // The pad in use disconnected: open the menu (resuming clears it). The Deck going to sleep pauses too.
    window.addEventListener('gamepaddisconnected', () => {
      if (this.bot?.lastInput !== 'pad' || this.menu.isOpen) return;
      this.openMenu();
      this.pause.set('padLost');
      this.menu.note('The controller was disconnected');
    });
    desktopApi()?.onPower?.((s) => this.pause.set('sleep', s === 'suspend'));
    this.recordAction('garden opening');
    this.sim.bus.on('pile.salvaged', () => this.recordAction('salvaged'));
    this.sim.bus.on('machine.built', () => this.recordAction('built'));
    window.addEventListener('resize', () => this.recordAction('resize'));
    this.pause.onChange = (p) => {
      this.recordAction(p ? 'paused ' + this.pause.list().join(',') : 'resumed');
      if (p) this.cancelInteraction();
      document.body.classList.toggle('paused', p);
      // model animations (bloombot, the Keepers) run on the engine's own clock: it stops too
      this.app.timeScale = p ? 0 : 1;
      this.narration.pause(p); // #980: his voice waits with the game
    };
    // #673: the sound only changes when the player is away (page hidden, device asleep), not for a pause or a menu
    this.pause.onReasons = () => this.applyVolumes();
    window.addEventListener('beforeunload', () => {
      if (this.saveNow()) endSession();
    });
    // Stability: what escapes a frame saves the garden and keeps a report (Crash.ts)
    setCrashHooks({
      save: () => this.crashSave(),
      log: () => [...this.sim.log.entries.slice(-30).map((e) => JSON.stringify(e)), ...this.recentActions],
      counts: () => ({
        ...this.guard.counts,
        flashesLive: this.tileFx.flashPool.live,
        flashesPeak: this.tileFx.flashPool.peak,
        flashesSkipped: this.tileFx.flashPool.skipped,
      }),
      halt: () => {
        this.app.timeScale = 0;
        this.sfx.director.ctx?.suspend().catch(() => {});
      },
    });
    installCrashHandlers();
    beginSession();

    this.app.on('update', (dt: number) => this.update(dt));
    this.app.on('frameend', () => this.measureCatsAfterFrame()); // E23.12.3: what the player could see on that frame
    // On software WebGL a single hidden draw can stall model loading for seconds.
    // Keep ticking the camera and streaming until the shader warmup needs real draws.
    if (softwareRenderer(this.app.graphicsDevice)) this.app.autoRender = false;
    this.app.start();
    // E23.1.1: a garden from an earlier version starts fresh, said calmly once, when the world is on screen. From the
    // title the new-garden question already said it (and cleared the slot); this is for a start with no title (?slot=)
    if (lr.scrapped) this.openingNotes.push(() => this.hud.toast('Starting fresh 🌱<small>Your garden was from an earlier version, so a new one begins here.</small>', '', 7));
    // Stability: the newest save couldn't be read, so the one before it opened
    if (lr.fromPrevious) this.openingNotes.push(() => this.hud.toast("Welcome back 🌱<small>Your newest save couldn't be read, so your garden opened from the one before it, a few minutes earlier. The newer copy is kept as a backup.</small>", '', 9));
    else if (lr.backedUpAs) this.openingNotes.push(() => this.hud.toast("A new garden has started 🌱<small>This version couldn't open your old garden, so it's been tucked away safely as a backup.</small>", '', 8));
    else if (loaded) setTimeout(() => this.hud.toast('Welcome back. Your garden is just as you left it 🌱', '', 2.6), 400);
  }

  // ───────────────────────── settings / persistence ─────────────────────────

  /** Look 1.11: the graphics tier in effect (from the URL, the setting, or Auto). */
  gfxTier: GfxTier = 'high';
  /** Auto's current tier: detected once, then stepped down by adaptQuality when frames stay slow. */
  private autoTier?: GfxTier;

  private setGraphics(v: GfxSetting) {
    if (v === 'auto') this.autoTier = undefined; // detect afresh
    this.setSetting('gfx', v);
  }

  /** Steam Deck (#243): is the Deck preset in effect (chosen, forced by the URL, or Auto on a Deck)? */
  deck = false;
  private resolveDeck(): boolean {
    if (urlTier()) return false;
    if (urlDeck()) return true;
    const s = this.settings.gfx ?? 'auto';
    return s === 'deck' || (s === 'auto' && onSteamDeck(this.app.graphicsDevice));
  }

  private resolveTier(): GfxTier {
    const forced = urlTier();
    if (forced) return forced;
    if (this.deck) return DECK.tier;
    const s = this.settings.gfx ?? 'auto';
    if (s === 'deck') return DECK.tier;
    if (s !== 'auto') return s;
    this.autoTier ??= detectTier(this.app.graphicsDevice);
    return this.autoTier;
  }

  private brookScan = 0;
  /**
   * Puts the brook's 3D emitter at the clean (restored) water around the view, weighted toward the closest
   * tiles; how much water there is sets its level. No clean water nearby: the brook fades out.
   */
  private placeBrook() {
    const f = this.camera.target;
    const R = 14;
    const island = this.sim.areas.map.gen === ISLAND_GEN;
    let w = 0, x = 0, y = 0, z = 0;
    for (let tz = Math.floor(f.z - R); tz <= f.z + R; tz++) {
      for (let tx = Math.floor(f.x - R); tx <= f.x + R; tx++) {
        const t = this.sim.grid.get(GROUND, tx, tz);
        if (!t || t.occupantId) continue;
        const spill = island && onSpillway(tx, tz);
        const spring = island && tx === -3 && tz >= RIVER.spring && tz < RIVER.lip;
        const channel = island && t.feature === 'water' && canal(tx, tz);
        if (spill || spring || channel) {
          if (!riverWet(this.sim, tx, tz)) continue;
        } else if (t.feature !== 'water' || t.blocked || t.ground !== 'restored') continue;
        const d = Math.hypot(tx + 0.5 - f.x, tz + 0.5 - f.z);
        if (d >= R) continue;
        const flow = spill || spring || channel ? (this.sim.water.flow?.depth(tx, tz) ?? 0) : 1; // (#985: the sea in through the Sea Lock is no brook)
        const k = (1 - d / R) ** 2 * flow;
        if (island) y += k * this.sim.grid.surfaceY(GROUND, tx + .5, tz + .5);
        w += k;
        x += k * (tx + 0.5);
        z += k * (tz + 0.5);
      }
    }
    if (w > 0) this.sfx.setBrook(Math.min(1, w / 3), x / w, y / w, z / w);
    else this.sfx.setBrook(0, 0, 0, 0);
    this.placeSea();
  }

  /**
   * E21.12: the Old City's sea is heard from the nearest open water (the bay south of the park, and all round the
   * island): louder near the shore, from its direction.
   */
  private placeSea() {
    const f = this.camera.target;
    let best = Infinity;
    let bx = 0;
    let bz = 0;
    for (let a = 0; a < 16; a++) {
      const dx = Math.sin((a * Math.PI) / 8);
      const dz = Math.cos((a * Math.PI) / 8);
      for (let r = 2; r < 60; r += 2) {
        const x = Math.floor(f.x + dx * r);
        const z = Math.floor(f.z + dz * r);
        if (!seaCell(x, z, this.sim.areas.map.gen)) continue;
        if (r < best) [best, bx, bz] = [r, x + 0.5, z + 0.5];
        break;
      }
    }
    if (best < Infinity) this.sfx.setSea(Math.max(0.15, 1 - best / 60), bx, 0, bz);
    else this.sfx.setSea(0, 0, 0, 0);
  }

  /**
   * 3D birds: up to BIRD_VOICES grown trees (stage 2+) nearest the view, at least 4 tiles apart so the voices
   * spread round the listener, each placed in its crown and louder the bigger the tree.
   */
  private placeBirds() {
    const f = this.camera.target;
    const R = 16;
    const found: { x: number; y: number; z: number; d: number; amount: number }[] = [];
    const h = this.sim.grid.layer(GROUND)?.height ?? 0;
    for (let tz = Math.floor(f.z - R); tz <= f.z + R; tz++) {
      for (let tx = Math.floor(f.x - R); tx <= f.x + R; tx++) {
        const t = this.sim.grid.get(GROUND, tx, tz);
        if (!t || t.feature === 'water') continue;
        const stage = this.sim.trees.stage(t); // E23.4.4: a faded tree sheds like its stage
        if (!stage || stage < 2) continue;
        const area = this.sim.areas.areaOf(t);
        const spot = area ? treeSpot(t, this.sim.areas.info(area).type, treeWorldOf(this.sim)) : undefined;
        if (!spot) continue;
        const d = Math.hypot(tx + 0.5 - f.x, tz + 0.5 - f.z);
        if (d >= R) continue;
        found.push({ x: tx + 0.5, y: h + 1.4 * spot.scale * (stage / 4), z: tz + 0.5, d, amount: (stage - 1) / 3 });
      }
    }
    found.sort((a, b) => a.d - b.d);
    const picked: typeof found = [];
    for (const c of found) {
      if (picked.length >= BIRD_VOICES) break;
      if (picked.every((q) => Math.hypot(q.x - c.x, q.z - c.z) >= 4)) picked.push(c);
    }
    this.sfx.setBirds(picked);
  }

  /**
   * Phase 8 A04: what the soundscape hears, a few times a second: the ground within 12 tiles of the listener's
   * attention (bloombot, or the view's focus), sampled for life, vegetation, canopy and clean water, plus the time
   * of day, the wind and the world's overall progress. The beds follow it (SoundscapeDirector).
   */
  private senseSoundscape() {
    const g = this.sim.grid;
    const bot = this.bot;
    const roof = bot?.pose.roofId ?? GROUND;
    const cx = bot ? bot.pose.x : this.camera.target.x;
    const cz = bot ? bot.pose.z : this.camera.target.z;
    const get = (x: number, z: number): TileSound | undefined => {
      const t = g.get(roof, x, z);
      if (!t) return undefined;
      if (t.feature === 'water') return t.ground === 'restored' ? { ground: 'restored', bloom: 0, water: true } : { ground: 'polluted', bloom: 0 };
      if (t.feature === 'building' || (t.blocked && !t.unblocked)) return { ground: t.ground, bloom: 0, solid: true };
      return { ground: t.ground, bloom: t.bloom, tree: this.sim.trees.stage(t) ?? 0 };
    };
    const [fx, fy, fz] = bot ? bot.world() : [this.camera.target.x, 0, this.camera.target.z];
    const restored = this.sim.progression.restoredCount(HOME);
    this.sfx.setSense({
      area: sampleArea(get, cx, cz, 12),
      daylight: this.dayNight.light,
      wind: this.weatherVisuals?.wind ?? 0,
      world: Math.min(1, restored / 48),
      // the player's own restoring: a pulse that landed (drones green a few tiles by themselves from the start)
      restoredOnce: (this.sim.state.stats.pulses ?? 0) > 0,
      focus: { x: fx, y: fy, z: fz },
    });
  }

  /** Phase 8 A05: one of bloombot's footfalls, on the surface under it. */
  private footfall(foot: pc.Vec3) {
    const bot = this.bot;
    if (!bot || this.cinematic) return;
    const p = bot.pose;
    const t = this.sim.grid.get(p.roofId, Math.floor(p.x), Math.floor(p.z));
    const wading = bot.walker.wading(p);
    // a deck (a jetty, a plank bridge): walkable paving or planks with water on two opposite sides
    const wet = (dx: number, dz: number) => this.sim.grid.get(p.roofId, Math.floor(p.x) + dx, Math.floor(p.z) + dz)?.feature === 'water';
    const bridge = !!t && t.feature !== 'water' && ((wet(1, 0) && wet(-1, 0)) || (wet(0, 1) && wet(0, -1)));
    const surface = surfaceOf(t?.feature, t?.ground, { wading, bridge });
    const [x, y, z] = bot.world();
    if (!this.vfx.reducedMotion) {
      const grid = this.sim.grid;
      const cell = grid.worldToCell(p.roofId, foot.x, foot.z);
      const under = grid.peek(p.roofId, cell.x, cell.z) ?? t;
      const wetFoot = under?.feature === 'water' && !bridge;
      const dry = wetFoot && (this.sim.water.bared(under) >= 0.5 ||
        (this.sim.areas.map.gen === ISLAND_GEN && canal(cell.x, cell.z) && !riverWet(this.sim, cell.x, cell.z)));
      const texture = dry ? 'dirt' : surfaceOf(under?.feature, under?.ground, { bridge });
      const height = y + 0.012 + (wading ? 0.07 : 0) - (wetFoot ? WATER.drop : 0);
      const snow = !wetFoot && this.seasonNow.snow > 0.35 && !this.sim.house.isInside(p.roofId);
      this.vfx.step(new pc.Vec3(foot.x, height, foot.z), snow ? 'snow' : texture, p.facing, bot.speed / 2.6);
    }
    this.sfx.footstep(surface, { x, y, z }, bot.speed / 2.6);
  }

  private setVolume(k: 'sfxVolume' | 'musicVolume' | 'masterVolume' | 'ambienceVolume' | 'uiVolume' | 'voiceVolume', v: number) {
    this.settings[k] = Math.max(0, Math.min(100, v));
    this.setSetting('sound', this.settings.sound);
  }

  private setSetting(k: keyof Settings, v: boolean | string | number | string[]) {
    this.keepSetting(k, v);
    this.applySettings();
  }

  /** Stores a setting that changes nothing on screen (the build menu's New marks): no need to apply them all again. */
  private keepSetting(k: keyof Settings, v: boolean | string | number | string[]) {
    (this.settings as unknown as Record<string, unknown>)[k] = v;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...this.settings, speed: undefined, realClock: this.titleRealClock }));
    } catch {
      /* private mode */
    }
  }

  private applySettings() {
    const s = this.settings;
    this.sim.decay.setCozyMode(s.cozyMode === true);
    this.sim.seasons.setCozyMode(s.cozyMode === true); // #830: winter's grey days don't slow the panels
    this.applyVolumes();
    this.sfx.setMuted(!s.sound);
    this.sfx.setMusic(s.music);
    this.sfx.setReduced(!!s.reducedRepetitive);
    this.hud.messageScale = Number(s.messageTime) || 1;
    document.body.classList.toggle('contrast', !!s.highContrast);
    this.look.highContrast = !!s.highContrast;
    // Look 5.11: HUD glass without live blur (cheaper on phones). Look 1's Low graphics tier can set it too.
    document.body.classList.toggle('solid-glass', !!s.lowVfx);
    const rm = s.reducedMotion;
    this.look.lowVfx = !!s.lowVfx;
    this.look.reducedMotion = rm;
    this.deck = this.resolveDeck();
    this.gfxTier = this.resolveTier();
    // Steam Deck preset: three-quarter resolution and 1024 shadows on top of its tier.
    const software = this.gfxTier === 'low' && softwareRenderer(this.app.graphicsDevice);
    this.look.shadowCap = this.deck ? DECK.shadowRes : software ? 512 : undefined;
    const dpr = this.deck ? DECK.renderScale : software ? 0.75 : Math.min(window.devicePixelRatio || 1, 2);
    if (dpr !== this.maxDpr) {
      this.maxDpr = dpr;
      this.app.graphicsDevice.maxPixelRatio = dpr;
      this.app.resizeCanvas();
    }
    this.look.setTier(this.gfxTier);
    const refract = waterReflectOn(this.gfxTier, this.deck) && !this.app.graphicsDevice.isWebGPU;
    if (refract !== this.refracting) {
      this.refracting = refract;
      if (this.look.post.frame) this.look.post.frame.rendering.sceneColorMap = refract;
      const water = waterMaterial(this.app.graphicsDevice);
      water.setDefine('SB_REFRACTION', refract ? '1' : undefined);
      water.update();
    }
    this.look.post.setGlow(s.glow ?? 1); // #633
    // E22.11: the paused world dims; it blurs too except on the Low and Deck presets (dim only).
    document.body.classList.toggle('no-blur', this.deck || this.gfxTier === 'low');
    this.hud.gfxTier = this.gfxTier;
    this.hud.gfxDeck = this.deck;
    this.hud.setUiScale(s.uiScale ?? 100);
    // Phase 5 E16's fauna caps (TUNING.ecosystem.caps) follow the graphics tier.
    this.faunaTier = this.gfxTier;
    this.tileFx.reducedMotion = this.birds.reducedMotion = this.clouds.reducedMotion = this.butterflies.reducedMotion = this.grid.reducedMotion = this.machines.reducedMotion = this.drones.reducedMotion = this.cat.reducedMotion = this.camera.reducedMotion = rm;
    if (this.chunks) this.chunks.reducedMotion = rm;
    // #978: Bloombot's gestures and the Keepers' scene poses keep their meaning as still poses
    if (this.bot) this.bot.visuals.reducedMotion = !!rm;
    if (this.keepers) this.keepers.reducedMotion = !!rm;
    // E28.W04: the water's drifting flecks go with the air's motes (reduced motion stills the rest: it stops waterTime)
    if (this.waterLife) this.waterLife.particles = !s.lowVfx && this.gfxTier !== 'low';
    if (this.overlays) this.overlays.reducedMotion = this.overlays.holo.reducedMotion = rm;
    if (this.lightVisuals) this.lightVisuals.reducedMotion = rm;
    if (this.transitions) {
      // Look 6: reduced motion keeps the timings with simpler visuals; detail follows the quality tier (Look 1's
      // setting when it lands, the "fewer effects" switch until then).
      const motionChanged = this.transitions.reducedMotion !== rm;
      this.transitions.reducedMotion = rm;
      if (this.tillers) this.tillers.reducedMotion = rm;
      const tier = (this as { gfxTier?: 'low' | 'medium' | 'high' }).gfxTier ?? (s.lowVfx ? 'low' : 'high');
      if (this.transitions.tier !== tier || motionChanged) {
        this.transitions.tier = tier;
        this.chunks?.markAll();
      }
    }
    this.vfx.density = rm ? 0.35 : s.lowVfx ? 0.45 : 1;
    this.vfx.reducedMotion = rm;
    this.cat.softSparkle = rm || s.lowVfx;
    this.machines.wispsPerSecond = s.lowVfx ? 2 : 5;
    // Look 3: surface detail, the leaf pattern and foliage density follow Look 1's graphics tier.
    detailTextures.setTier(this.gfxTier);
    setLeafTier(this.gfxTier);
    seasonShading.setTier(this.gfxTier); // #830: Low's frost is cheaper
    if (this.chunks) this.chunks.setDetail(this.deck ? DECK.detail : this.gfxTier);
    if (this.chunks && this.chunks.lowFog !== !!s.lowFog) {
      this.chunks.lowFog = !!s.lowFog;
      this.chunks.markAll();
    }
    document.body.classList.toggle('reduced', rm);
    // E19.4.2 / E20.7: the calm HUD is the default; E19.4.3: the potter-about pace. Both presentation only.
    document.body.classList.toggle('calm', calmHud(s));
    document.body.classList.toggle('potter', potterPace(s));
    document.body.classList.toggle('details', !!s.showNumbers); // E22.10: "Show details" adds figures to the gauges
    this.glyphs.setting = s.glyphs ?? 'auto'; // E22.3
    if (this.oc) this.oc.holdToAct = s.holdToAct !== false; // E22.2
    this.hud.settings = s;
    if (!s.debug) this.hud.setDebug(null);
  }

  private saving = false;
  /** Autosave: compressed, off the frame (the next idle moment). Unload uses the plain synchronous save. */
  save() {
    if (this.resetting || this.saving || crashed()) return;
    this.bot?.save();
    this.saving = true;
    const seq = ++this.saveSeq;
    const run = () =>
      void this.saver
        .serializeCompressed(this.sim.state)
        .then((data) => {
          // A newer synchronous save (unload) or a New Game wins over this one. So does the crash card's save.
          if (this.resetting || seq !== this.saveSeq || crashed()) return;
          this.keepPrevious();
          const ok = this.saver.write(data);
          if (ok) {
            this.saver.writeHeader(this.sim.state);
            this.showSaved();
          }
          this.savedOk(ok);
        })
        .catch((err) => {
          // the state wouldn't serialize: counted like any other error, and said once
          console.error('[solarbloom] autosave failed:', err);
          this.guard.counts.autosave = (this.guard.counts.autosave ?? 0) + 1;
          this.savedOk(false);
        })
        .finally(() => (this.saving = false));
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(run, { timeout: 2000 });
    else setTimeout(run, 0);
  }
  private warnedStorage = false;
  private saveSeq = 0;

  /** Says once when a save fails, and again after one has gone through since. */
  private savedOk(ok: boolean) {
    if (ok) {
      this.warnedStorage = false;
      return;
    }
    if (this.warnedStorage) return;
    this.warnedStorage = true;
    this.hud.toast("Couldn't save your garden just now<small>This browser's storage may be full or blocked. The game will keep trying.</small>", '', 6);
  }

  /** when the previous good save (`.prev`) was last moved up; 0 = not yet this session */
  private prevKeptAt = 0;
  /**
   * Stability: before a save overwrites the slot, the save there becomes `.prev`. The first time each session, that's
   * the save this session loaded (it was read fine), then at most every PREV_EVERY_MS, so `.prev` is always a few
   * minutes older than the newest save and a save written from a broken moment never replaces both.
   */
  private keepPrevious() {
    const now = performance.now();
    if (this.prevKeptAt && now - this.prevKeptAt < Game.PREV_EVERY_MS) return;
    this.prevKeptAt = now;
    this.saver.keepPrevious();
  }
  static PREV_EVERY_MS = 10 * 60_000;

  /** Immediate, uncompressed save for page unload (no time to compress). */
  saveNow(): boolean {
    if (this.resetting || crashed()) return false;
    this.bot?.save();
    this.saveSeq++;
    this.keepPrevious();
    const ok = this.saver.save(this.sim.state);
    if (ok) this.showSaved();
    this.savedOk(ok);
    return ok;
  }

  /** The crash card's save: the same as an unload, written before the card says so. */
  private crashSave(): boolean {
    if (this.resetting) return false;
    try {
      this.bot?.save();
    } catch {
      /* bloombot may be what broke: the rest of the state still saves */
    }
    this.saveSeq++;
    this.keepPrevious();
    return this.saver.save(this.sim.state);
  }

  /** E22.12: a leaf in the corner for a second whenever the game saves. */
  private showSaved() {
    const leaf = this.hud.root.querySelector<HTMLElement>('#saveLeaf');
    if (!leaf) return;
    leaf.classList.add('on');
    window.clearTimeout(this.leafTimer);
    this.leafTimer = window.setTimeout(() => leaf.classList.remove('on'), 1000);
  }
  private leafTimer = 0;
  /** #784: seconds until the next charging sparkle on Bloombot */
  private chargeSparkleIn = 0;

  /**
   * #784: the player must see Bloombot charging, whatever it charges from. Sparkles rise from Bloombot (calm ones
   * with reduced motion), the meter glows (ChargeMeter reads `chargingFrom` too), and the chip low on screen reads
   * "Charging up" with how full it is. Meditating at a Charger with no power says what it is waiting for (sunshine, or a Solar Panel to build).
   */
  private showCharging(dt: number) {
    const c = this.sim.charge;
    const from = c.chargingFrom;
    const sat = this.sim.rest.sitting;
    if (!from) {
      this.chargeSparkleIn = 0;
      const pad = sat?.kind === 'charger' ? this.sim.machine(sat.machineId) : undefined;
      const waits = pad && this.sim.chargers.waitingFor(pad);
      if (waits && c.share < 1) this.hud.guide.charging(WORDS.objective.chargerWaits[waits], c.share);
      return;
    }
    if (c.share < 1) this.hud.guide.charging(WORDS.objective.charging, c.share);
    this.chargeSparkleIn -= dt;
    if (this.chargeSparkleIn > 0 || !this.bot) return;
    const f = CHARGE.feedback;
    this.chargeSparkleIn = f.sparkleEvery;
    const [x, y, z] = this.bot.world();
    // seated, the bot sits on the seat (or the pad) above its feet
    const seat = this.bot.seat;
    const at = seat ? new pc.Vec3(seat.x, seat.y + f.lift, seat.z) : new pc.Vec3(x, y + f.lift, z);
    this.vfx.chargeSparkle(at, f.sparkles);
  }
  private models?: ModelLibrary;
  /** the device the title screen was driven with (it picks the first glyph set) */
  private startDevice: 'keys' | 'pad' = 'keys';
  private readyFrames = 0;
  /** #596: draws everything once behind the loading screen, so no shader compiles mid-play */
  private warmup!: ShaderWarmup;
  /** #561: when the ground round bloombot was first complete; the rest of the view gets at most VIEW_WAIT ms more */
  private nearDoneAt = 0;
  static VIEW_WAIT = 8000;

  /**
   * E22.12: how far the game is from a complete first view, as the loading screen's real steps: the models, the
   * world (done once this exists), the chunks round bloombot built with those models, and a few frames drawn
   * with everything in place (shaders compiled).
   */
  /** #782: the loading screen has faded (`shown`): gifts and hints wait for it, so none plays behind it unseen */
  private onScreen = false;
  private readonly recentActions: string[] = [];
  private recordAction(action: string) {
    this.recentActions.push(Math.round(performance.now()) + 'ms ' + action);
    if (this.recentActions.length > 30) this.recentActions.shift();
  }

  private modelWarning = false;
  private showModelWarning() {
    if (!this.onScreen || this.modelWarning || !this.models || !useModels()) return;
    if (this.models.failed.size) {
      this.modelWarning = true;
      this.hud.toast('Some models could not load after a retry.<small>Using simpler shapes. Reopen your garden to try again.</small>', '', 9);
    }
  }
  /**
   * #960: when the loading screen faded (`shown`), and how long after it shaders still link in parallel (ms): at
   * least 10 s, then until no chunk is waiting to be built, 30 s at most. In those first seconds the water's reflection
   * starts drawing (its own variants of the clouds, the trees, the restore transition and the water) and the far
   * ground queues again; linked on the spot, those froze the game for 2-6 s just after the fade.
   */
  private shownAt = 0;
  private dockOrigin?: number[];
  static PARALLEL_AFTER_FADE = { least: 10_000, most: 30_000 };
  /** Notes for the player that wait until the loading screen has faded (`shown`), so none expires unseen. */
  private openingNotes: (() => void)[] = [];

  /** E23.1.1: the loading screen has faded and the world is on screen: show the waiting notes. */
  shown() {
    this.onScreen = true;
    this.recordAction('garden visible');
    this.showModelWarning();
    if (this.models && useModels() && !this.models.ready && !this.modelWarning)
      this.hud.toast('Some models are still loading.<small>Simpler shapes may appear for a while.</small>', '', 7);
    this.shownAt = performance.now();
    if (this.bot) this.dockOrigin = [...this.bot.world()];
    // The goal card already says what to do first, so the first guide line waits the usual gap after the fade:
    // a player who follows the card never sees the same words twice, and one who is stuck still gets the line.
    this.ideaAt = this.shownAt;
    const notes = this.openingNotes.splice(0);
    notes.forEach((n, i) => setTimeout(n, 400 + i * 600));
  }

  loadSteps(): LoadSteps {
    const m = this.models;
    const total = Math.max(1, m?.startupCount ?? 0);
    // #567: wait for every model still arriving, however slow (a second game in the same browser is slower); stop
    // waiting only when none is needed (?models=classic) or the rest are stuck (nothing has finished for a while)
    const modelsDone = !m || !useModels() || m.waitOver();
    const loaded = this.chunks.loadedCount;
    // Third person looks out to the horizon: the ground round bloombot (two chunks out) comes first, then
    // #561: every chunk in the opening view, so nothing in sight is rebuilt (a far-detail barrel turning into a
    // near-detail sack) just after the fade. A slow machine waits at most VIEW_WAIT for the rest.
    const near = this.bot ? this.chunks.pendingNear(this.camera.target, CHUNK * 2) : this.chunks.pending;
    const all = this.chunks.pending;
    // the camera has settled on bloombot (its opening zoom is over), so the view that fades in is the view that stays
    const settled = Math.abs(this.camera.zoom - this.camera.zoomTarget) < 0.02;
    const nearDone = modelsDone && loaded > 0 && near === 0 && settled;
    if (!nearDone) this.nearDoneAt = 0;
    else if (!this.nearDoneAt) this.nearDoneAt = performance.now();
    const viewDone = nearDone && (all === 0 || performance.now() - this.nearDoneAt > Game.VIEW_WAIT);
    // the bar: the ground round bloombot fills the first 60%, the rest of the view the last 40% (never steps back)
    const view = !loaded ? 0 : nearDone ? 0.6 + 0.4 * ((loaded - all) / loaded) : 0.6 * ((loaded - near) / loaded);
    return { models: modelsDone ? 1 : Math.min(0.99, (m?.loaded.size ?? 0) / total), world: 1, view: viewDone ? 1 : Math.min(0.99, view * (modelsDone ? 1 : 0.5)), shaders: this.warmup.state === 'done' && this.readyFrames >= 4 ? 1 : Math.min(0.99, this.warmup.progress) };
  }

  /** Freezes or unfreezes the game without the menu (tools, screenshots). */
  setPaused(p: boolean) {
    this.pause.set('menu', p);
  }

  /** E22.11 / #673: the player's volumes, through every pause and menu; quiet only while the page is hidden or the device sleeps. */
  private applyVolumes() {
    const v = volumesFor(this.settings, this.pause);
    this.sfx.setVolumes(v);
  }

  // ───────────────────────── E22.11: the menu and Settings ─────────────────────────

  private createMenu() {
    this.settingsUi = new SettingsScreen(this.hud.root, {
      settings: this.settings,
      set: (k, v) => this.changeSetting(k, v),
      rows: (tab) => settingsRows(tab, { inGame: true, debug: !!this.settings.debug, autoLabel: this.autoLabel(), stats: this.hud.statsHtml(), glowOff: !LOOK.tiers[this.gfxTier].bloom, sound: this.soundStatus() }),
      controls: (body) => this.renderControls(body),
      onClose: () => {
        this.cancelListen();
        if (this.menu.isOpen) this.menu.focus('settings');
      },
    });
    this.menu = new Menu(this.hud.root, {
      desktop: !!desktopApi()?.quit,
      header: () => this.menuHeader(),
      choose: (i) => this.menuChoose(i),
      canGoHome: () => this.canGoHome(),
      // E23.11: Quit to title saves first; it asks only when that save can't be written (storage full or off)
      unsaved: () => {
        if (this.resetting) return false;
        this.bot?.save();
        return !this.saver.save(this.sim.state);
      },
    });
    this.hud.modalCheck = () => this.menu.isOpen || this.settingsUi.isOpen;
    // in-game updates (the Deck build): say once, calmly, that a newer version is ready and how it arrives
    updates.onReady((v) =>
      this.hud.toast(`🌱 A new version of Solarbloom is ready (version ${esc(v)})<small>The update installs the next time you start the game. To update now, quit to the title screen and choose Restart to update.</small>`, '', 9),
    );
  }

  /** "Auto (High)", "Auto (Steam Deck)": what Auto picked, beside it in Settings › Display. */
  private autoLabel(): string {
    return this.deck ? 'Auto (Steam Deck)' : `Auto (${this.gfxTier[0].toUpperCase()}${this.gfxTier.slice(1)})`;
  }

  /** One change from the Settings screen. */
  private changeSetting(k: SettingKey, v: boolean | number | string) {
    if (k === 'realClock') {
      // E23.7.1.2: the clock mode belongs to the save, not the settings file
      this.sim.clock.real = !!v;
      this.settings.realClock = !!v;
      return;
    }
    if (k === 'speed') {
      this.speed = Number(v) || 1;
      this.settings.speed = this.speed;
      return;
    }
    if (k === 'sfxVolume' || k === 'musicVolume' || k === 'masterVolume' || k === 'ambienceVolume' || k === 'uiVolume' || k === 'voiceVolume') return this.setVolume(k, Number(v));
    if (k === 'gfx') {
      this.setGraphics(v as GfxSetting);
      this.settingsUi.refresh(); // the Glow row says when a tier has no glow (#633)
      return;
    }
    this.setSetting(k, v);
    if (k === 'debug') {
      if (!v) this.speed = 1; // fast-forward is a developer tool only
      this.settingsUi.refresh();
    }
  }

  /** Closes every panel and menu and puts the tool away (tests, scripted runs). */
  closeAll() {
    this.closeMenu();
    this.hud.toggleTray(false);
    this.hud.toggleBackpack(false);
    this.hud.craft.close();
    this.hud.crate.close();
    this.hud.closePlotPicker();
    if (this.hud.currentTool !== 'pulse') this.selectTool('pulse');
  }

  /** E22.11: a full-screen panel pauses the game while it is open (also called the moment one closes, so the next
   *  key press already reaches the game, however slow the frame). */
  private syncPanelPause() {
    this.pause.set('panel', this.hud.backpackOpen || this.hud.craft.isOpen || this.hud.crate.isOpen || this.hud.trayOpen || this.settingsUi.isOpen || !!this.oc?.panel.isOpen);
  }

  private openMenu() {
    if (this.photo.active) this.photo.exit();
    this.hud.toggleTray(false);
    this.hud.hideTip();
    this.menu.open();
    this.pause.set('menu');
  }

  private closeMenu() {
    this.settingsUi.close();
    this.menu.close();
    this.pause.clear('menu', 'padLost');
    this.syncPanelPause();
  }

  /** Esc with nothing open, or Menu on the pad. */
  private toggleMenu() {
    if (this.menu.isOpen || this.settingsUi.isOpen) this.closeMenu();
    else this.openMenu();
  }

  /** E23.7.1.3: is a ground cell the house (its footprint or the cell at its door)? */
  private atHouse(f: { x: number; z: number }): boolean {
    const h = PARK_SET.shed;
    return (f.x >= h.x && f.x < h.x + h.size && f.z >= h.z && f.z < h.z + h.size) || (f.x === h.door[0] && f.z === h.door[1]);
  }

  /**
   * #782: what Bloombot can do inside the house: the furniture in front of it (the bed from dusk, the radio, the
   * chest, the keepsake shelf, the journal desk) and the door (going out).
   */
  private houseInsideCandidates(f: { x: number; z: number }, fd: number): InteractTarget[] {
    const s = this.sim;
    const h = s.house;
    const [dx, dz] = h.doorInside();
    const front = s.grid.get(h.layerId, f.x, f.z);
    const out: InteractTarget[] = [];
    if (f.x === dx && (f.z === dz || f.z === dz + 1)) out.push({ kind: 'door', id: 'house:exit', verb: 'Go outside', name: '', distance: fd, at: front, run: () => this.exitHouse() });
    // #860: nothing is used through a wall (the kitchen's stove from the main room's side of it)
    const b = this.bot!.pose;
    const piece = h.connected(Math.floor(b.x), Math.floor(b.z), f.x, f.z) ? h.furnitureAt(f.x, f.z) : undefined;
    if (!piece) return out;
    const frame = { roofId: h.layerId, x: piece.x, z: piece.z, size: Math.max(piece.w, piece.d) };
    const add = (t: Omit<InteractTarget, 'distance' | 'at' | 'frame'>) => out.push({ ...t, distance: fd, at: front, frame });
    if (piece.id === 'bed')
      add({ kind: 'door', id: 'house:sleep', verb: 'Sleep', name: 'until morning', refused: s.clock.canSleep() ? undefined : 'The bed is for the night: come back at dusk', run: () => this.sleep() });
    else if (piece.id === 'radio') add({ kind: 'door', id: 'house:radio', verb: piece.verb!, name: piece.name, run: () => this.listenToRadio() });
    else if (piece.id === 'chest') add({ kind: 'storage', id: 'house:chest', verb: piece.verb!, name: piece.name, run: () => this.oc?.openStorage('The chest in the house') });
    else if (piece.id === 'shelf') add({ kind: 'door', id: 'house:shelf', verb: piece.verb!, name: piece.name, run: () => this.lookAtShelf() });
    else if (piece.id === 'desk') add({ kind: 'door', id: 'house:desk', verb: piece.verb!, name: 'your journal', run: () => this.readJournal() });
    // #858 / #874: the stove opens cooking; the kitchen counter and the table are there to look at
    else if (piece.id === 'stove') add({ kind: 'door', id: 'house:stove', verb: piece.verb!, name: piece.name, run: () => this.oc?.stove() });
    // #859: the Home's fire to sit by (Charge comes back quicker), and the reading nook, where the found pages are read again
    else if (piece.id === 'fireplace') add({ kind: 'bench', id: 'house:fire', verb: piece.verb!, name: piece.name, run: () => this.resting?.sitByFire(piece) });
    else if (piece.id === 'nook') add({ kind: 'door', id: 'house:nook', verb: piece.verb!, name: piece.name, run: () => this.readJournal() });
    return out;
  }

  /** #862: decorations taken out of the house when its rooms changed, waiting for the screen to say so */
  private houseBack: Decoration[] = [];

  /** #862: says which decorations went back to the build menu (none: nothing to say). */
  private handBack(back: Decoration[]) {
    if (!back.length) return;
    const names = back.map((d) => DECOR_OPTION[d.kind]?.name ?? d.kind);
    this.hud.toast(WORDS.house.handedBack(names), '', 6);
  }

  /** #782: the keepsakes standing on the shelf (the ones the Keepers have given). */
  private keepsakesFound(): string[] {
    const st = this.sim.state;
    const have = new Set([...(st.cozy?.decorUnlocked ?? []), ...(st.salvage?.items ?? []), ...(st.salvage?.caches ?? [])]);
    return KEEPSAKES.filter((k) => have.has(k.id)).map((k) => k.name);
  }

  private lookAtShelf() {
    const ks = this.keepsakesFound();
    this.hud.toast(ks.length ? `🏺 The keepsake shelf<small>${ks.join(', ')}. Each one from a friend.</small>` : '🏺 The keepsake shelf<small>Empty for now. When a Keeper gives you a keepsake, it will stand here.</small>', '', 5);
  }

  private readJournal() {
    this.hud.backpack.open('journal');
    this.syncPanelPause();
  }

  /** #782: the radio by the ruined shed's door (it moves inside once the house is mended) */
  private outsideRadio?: pc.Entity;
  /** #782: the inside of the house */
  private houseInside!: HouseInterior;

  /** #782: per frame: the room shows while Bloombot is in it; the camera stays indoors there; the old radio goes in. */
  private updateHouse() {
    const inside = !!this.bot && this.sim.house.isInside(this.bot.pose.roofId);
    if (inside && !this.camera.isIndoors) this.camera.indoors(true); // a game saved inside comes back inside
    this.houseInside.update(inside, inside ? { bot: this.bot!.pose, cam: this.camera.entity.getPosition() } : undefined);
    if (this.outsideRadio) this.outsideRadio.enabled = !this.sim.house.hasInside();
  }

  /** #782: the camera's look before Bloombot went inside (put back when it comes out). */
  private outsideView?: ReturnType<CameraController['snapshot']>;

  /** #782: in through the door: Bloombot stands just inside it, and the view comes in close over the room. */
  enterHouse() {
    const b = this.bot;
    const h = this.sim.house;
    if (!b || !h.hasInside() || this.cinematic) return;
    this.handBack(this.cozy.settleHouse());
    const [dx, dz] = h.doorInside();
    this.outsideView = this.camera.snapshot();
    b.teleport(h.layerId, dx + 0.5, dz - 0.5);
    b.turnTo(Math.PI); // turning to face into the room (north)
    this.camera.indoors(true);
    this.houseInside.update(true);
    this.sfx.click?.();
    this.save();
  }

  /** #782: the Home (level 4) lets Bloombot go home from anywhere: not while it is home already, or in a cinematic. */
  private canGoHome(): boolean {
    const b = this.bot;
    return !!b && this.sim.house.level >= HOUSE_GROWTH.goHomeLevel && !this.cinematic && !this.sim.house.isInside(b.pose.roofId) && !this.resting?.active;
  }

  /** #782: Go home: the screen fades, and Bloombot is on its doorstep, facing the park. */
  goHome() {
    const b = this.bot;
    if (!b || !this.canGoHome()) return;
    const [x, z] = PARK_SET.shed.door;
    this.overlays.hideGhost();
    if (this.building()) this.selectTool('inspect');
    b.teleport(GROUND, x + 0.5, z + 0.6);
    b.turnTo(0); // turning to face the park
    this.camera.recentre();
    this.hud.toast(WORDS.house.home, '', 3.5);
    this.save();
  }

  /** #782: out through the door, onto the step in front of the house, facing the park. */
  exitHouse() {
    const b = this.bot;
    if (!b || !this.sim.house.isInside(b.pose.roofId)) return;
    const [x, z] = PARK_SET.shed.door;
    b.teleport(GROUND, x + 0.5, z + 0.6);
    b.turnTo(0); // turning to face the park
    this.camera.indoors(false);
    if (this.outsideView) this.camera.restore(this.outsideView);
    this.outsideView = undefined;
    this.camera.recentre();
    this.houseInside.update(false);
    this.sfx.click?.();
    this.save();
  }

  /** E23.7.1.3: sleep in the house until morning: the screen dims, the clock skips the night, charge is full. */
  private sleeping = false;
  private sleep() {
    if (this.sleeping || !this.sim.clock.canSleep()) return;
    this.sleeping = true;
    let veil = document.getElementById('sleepVeil');
    if (!veil) {
      veil = document.createElement('div');
      veil.id = 'sleepVeil';
      document.body.appendChild(veil);
    }
    const v = veil;
    const fade = this.settings.reducedMotion ? 150 : 900;
    v.style.transitionDuration = `${fade}ms`;
    requestAnimationFrame(() => v.classList.add('on'));
    setTimeout(() => {
      this.sim.clock.sleep();
      this.save();
      setTimeout(() => {
        v.classList.remove('on');
        this.sleeping = false;
      }, fade + 300);
    }, fade);
  }

  /** E23.7.1: the moment the sky and light show: the light clock (photo mode may set its own, E23.7.3). */
  private lightMoment(): LightMoment {
    const wv = this.weatherVisuals;
    // E23.7.3: photo mode may show its own time of day (the game's clock doesn't move)
    return { f: sceneNow(this.sim, this.photo).f, overcast: wv?.overcast ?? 0, flash: wv?.lightning ?? 0 };
  }

  /** E23.7.2: the weather the screen shows (photo mode may pick its own, E23.7.3). */
  private weatherLook(): WeatherLook {
    return { kind: sceneNow(this.sim, this.photo).weather, indoors: !!this.bot && this.sim.house.isInside(this.bot.pose.roofId) };
  }

  /**
   * E23.7.2.2 (#449): the forecast. An old radio on a crate by the house's door; by day, Interact listens to it and
   * it says tomorrow's weather (always the right one: the weather is fixed per game day).
   */
  /** E23.7.2.2: tomorrow's weather, from the radio. */
  private listenToRadio() {
    const k = this.sim.weather.forecast();
    this.hud.toast(WEATHER_WORDS[k].forecast, '', 5);
    this.sim.bus.emit('weather.forecast', { kind: k });
  }

  private menuHeader(): MenuHeader {
    const c = this.sim.clock;
    const time = `${String(c.hour()).padStart(2, '0')}:${String(c.minute()).padStart(2, '0')}`;
    return { name: this.saveName, region: this.regionName(), day: c.gameDay(), time, played: this.sim.time };
  }

  /** E22.12 names saves; until a slot has a name, this. */
  get saveName(): string {
    return this.saver.readHeader()?.name ?? `Garden ${this.saver.slot}`;
  }

  /** The region bloombot is in, by name. */
  private regionName(): string {
    const b = this.bot;
    const at = b ? b.world() : [this.camera.target.x, 0, this.camera.target.z];
    if (b && this.sim.house.isInside(b.pose.roofId)) return `Home: the ${this.sim.house.current()?.name.toLowerCase() ?? 'house'}`; // #782
    if (b && b.pose.roofId !== GROUND) return 'On a rooftop';
    const id = this.sim.areas.areaOf({ roofId: GROUND, x: Math.floor(at[0]), z: Math.floor(at[2]) });
    if (!id) return 'The island';
    const info = this.sim.areas.info(id);
    if (info.region) return this.sim.gates.regionById(info.region)?.name ?? 'The island'; // E21: a region by its own name
    return id === PARK ? 'The park' : AREA_TYPES[info.type].name;
  }

  private menuChoose(i: MenuItem) {
    switch (i) {
      case 'resume':
        return this.closeMenu();
      case 'backpack':
        this.closeMenu();
        this.hud.toggleBackpack(true);
        return this.syncPanelPause();
      case 'map':
        this.closeMenu();
        if (!this.overviewOn) this.toggleOverview();
        return;
      case 'home':
        this.closeMenu();
        return this.goHome();
      case 'photo':
        this.closeMenu();
        return this.photo.enter();
      case 'settings':
        return this.settingsUi.open();
      case 'save':
        // the toast says why when it fails (saveNow)
        this.menu.note(this.saveNow() ? 'Saved' : "Couldn't save just now");
        return;
      case 'title':
        return this.quitToTitle();
      case 'desktop':
        if (this.saveNow()) endSession();
        return desktopApi()?.quit?.();
    }
  }

  /** "Quit to title" saves first (nothing in the menu loses progress), then goes to the title screen. */
  async quitToTitle() {
    if (this.resetting) return;
    this.story?.abort(); // #976: a scene cut off here stays queued and plays again from its start
    if (this.saveNow()) endSession(); // a clean close (Crash.ts: the next start isn't told otherwise)
    this.resetting = true; // nothing writes after this save
    // E22.12: the loading screen covers the way out, as it covered the way in.
    await new Loading(!!this.settings.reducedMotion).show();
    setTimeout(() => (location.href = `${location.pathname}?title=1`), 60);
  }

  /** E22.4: Settings › Controls (src/ui/ControlsTable.ts). */
  private renderControls(body: HTMLElement) {
    new ControlsTable(body, {
      bindings: this.bindings,
      padStyle: () => {
        const st = this.glyphs.style;
        const set = this.settings.glyphs;
        return st !== 'keys' ? st : set === 'xbox' || set === 'ps' || set === 'deck' ? set : (this.glyphs.padType as PadStyle);
      },
      glyphSetting: () => this.settings.glyphs ?? 'auto',
      listen: (kind, done) => this.listenForBinding(kind, done),
      changed: () => this.saveBindings(),
    }).render();
  }

  /** the pad button the rebinding screen just took (it does nothing else) */
  private swallowPad?: number;
  private listenCleanup?: () => void;

  private cancelListen() {
    this.keyListener = undefined;
    this.padListener = undefined;
    this.listenCleanup?.();
    this.listenCleanup = undefined;
  }

  // ───────────────────────── tools & input ─────────────────────────

  private selectTool(t: Tool) {
    if (this.cinematic) return;
    if (!this.wallKind(t) || !WALL_PIECE[this.wallKind(t)!].photo) this.wallPhoto = undefined; // #857
    this.cancelDrag();
    this.dropWireEnd();
    this.buildKey = '';
    this.sfx.click();
    this.hud.setTool(t);
    this.overlays.hideGhost();
    this.overlays.hideRadius();
    this.overlays.showGrid(t !== 'inspect' && t !== 'pulse');
    if (t !== 'inspect') this.select(undefined);
    if (this.pointer.inside) this.onHover(this.pointer.x, this.pointer.y);
  }

  /** E19.4.1 (#260): photo mode, wired to the camera, bloombot, the HUD and the look. */
  private createPhotoMode() {
    const b = this.bot;
    const self = this;
    this.photoBar = new PhotoBar(
      (a) => this.photo.action(a),
      (a) => this.hudKey(a),
      {
        setTab: (t) => this.photo.setTab(t),
        adjust: (id, dir) => this.photo.adjust(id, dir),
        setValue: (id, v) => this.photo.setValue(id, v),
        setHour: (h) => this.photo.setHour(h),
      },
    );
    // #photo-2: the album (one per save slot, read once now), and the card that asks what to do with a new picture
    this.photoAlbum = new PhotoAlbum(albumStore(), this.saver.slot, shrinkBlob);
    this.photoAlbum.onChange = () => {
      const bp = this.hud.backpack;
      if (bp.isOpen && bp.current === 'collection') bp.show('collection');
    };
    void this.photoAlbum.load();
    this.photoShot = new PhotoShot({
      keep: async (replace) => {
        const pic = this.photoPicture;
        return !!pic && !!(await this.photoAlbum.keep({ encode: (side, quality) => encodeJpeg(pic, pic.width, pic.height, side, quality) }, replace));
      },
      exportFile: () => this.photoPicture && downloadCanvas(this.photoPicture),
      fileSaved: desktopApi() ? 'Saved in Pictures › Solarbloom' : 'File saved',
      full: () => this.photoAlbum.full,
      best: () => this.photoAlbum.best.map((p) => ({ id: p.id, url: this.photoAlbum.url(p.id) })),
      closed: (saved) => {
        this.photoPicture = undefined;
        if (saved && this.photo.active) this.photoBar.sketchNotice('Saved to Backpack → Collection.');
      },
    });
    this.wallPicker = new WallPhotoPicker({
      photos: () => [...this.photoAlbum.best, ...this.photoAlbum.others].map((p) => ({ id: p.id, url: this.photoAlbum.url(p.id) })),
      choose: (id) => this.hangPickedPhoto(id),
      closed: () => {
        this.wallPicking = undefined;
        this.buildKey = '';
      },
    });
    this.hud.backpack.album = {
      best: () => this.photoAlbum.best,
      others: () => this.photoAlbum.others,
      bestMax: ALBUM.best,
      url: (id) => this.photoAlbum.url(id),
      remove: (id) => this.photoAlbum.remove(id),
      exportFile: (id) => {
        const p = this.photoAlbum.find(id);
        if (p) downloadBlob(p.blob, pictureName(new Date(p.at), 'jpg'));
      },
    };
    // #photo-2: where bloombot faced before "Looks at you" turned it to the camera
    let facedWas: number | undefined;
    this.photo = new PhotoMode(
      {
        camera: this.camera,
        bot: b && {
          get following() {
            return b.following;
          },
          set following(v: boolean) {
            b.following = v;
          },
          setVisible: (v) => (b.visuals.root.enabled = v),
          pose: () => void b.visuals.play('cheer'),
          // #photo-2: its own clips on the spot, a held visor face, and a turn to the camera (and back on leaving)
          play: (pose) => {
            if (pose !== 'stand') b.visuals.play(pose === 'wave' ? 'interact' : pose);
          },
          setFace: (face) => (face === 'auto' ? b.visuals.clearFace() : b.visuals.setFace(face)),
          faceCamera: (on) => {
            if (on) {
              facedWas ??= b.pose.facing;
              const c = this.camera.entity.getPosition();
              const [x, , z] = b.world();
              b.turnTo(Math.atan2(c.x - x, c.z - z));
            } else if (facedWas !== undefined) {
              b.turnTo(facedWas);
              facedWas = undefined;
            }
          },
          get seated() {
            return !!self.resting?.active;
          },
        },
        setHudHidden: (hidden) => {
          document.body.classList.toggle('photo', hidden);
          if (hidden) {
            // Nothing of the game's own pointers in the picture: the hover frame, ghost, reach ring, grid, waymark.
            this.overlays.hideFrame();
            this.overlays.hideGhost();
            this.overlays.hideRadius();
            this.overlays.showGrid(false);
            this.waymark.hide();
            this.trail.clear();
            this.hud.hideTip();
          } else {
            const t = this.hud.currentTool;
            this.overlays.showGrid(t !== 'inspect' && t !== 'pulse');
            this.botPreviewKey = ''; // the front-tile preview draws again
          }
        },
        setDof: (on) => this.look.setPhotoDof(on),
        capture: () => this.savePicture(),
        render: (st) => this.photoBar.render(st),
        stick: () => padStick(),
        clockHour: () => this.sim.clock.hour() + this.sim.clock.minute() / 60,
        setFilter: (css) => ((this.app.graphicsDevice.canvas as HTMLCanvasElement).style.filter = css),
        // #photo-2: the lens's blur and the vignette (the post stack), and the brightness (the exposure, in stops)
        setLook: (l) => {
          this.look.setPhotoLens(l && { focus: l.focus, blur: l.blur }, l?.vignette || undefined);
          this.dayNight.exposureGain = l ? Math.pow(2, l.ev) : 1;
        },
        focusAt: () => this.photoFocusAt(),
        hasPost: () => this.look.post.enabled,
        hasPointer: () => this.bot?.lastInput !== 'pad',
      },
      this.bindings,
    );
    window.addEventListener('keyup', (e) => this.photo.key(e.code, false));
    window.addEventListener('blur', () => this.photo.clearKeys());
  }

  /**
   * #photo-2: "Pick a spot": how far in front of the camera the world under the pointer is: bloombot when the
   * pointer is on it, otherwise the ground there (undefined at the sky, or with the pointer off the picture).
   */
  private photoFocusAt(): number | undefined {
    if (!this.pointer.inside) return undefined;
    const cam = this.camera;
    const eye = cam.entity.getPosition();
    const fwd = cam.entity.forward;
    const depth = (x: number, y: number, z: number) => (x - eye.x) * fwd.x + (y - eye.y) * fwd.y + (z - eye.z) * fwd.z;
    const b = this.bot;
    if (b && b.visuals.root.enabled) {
      // bloombot's middle, within about its own width of the pointer's ray
      const [x, y, z] = b.world();
      const { o, d } = cam.ray(this.pointer.x, this.pointer.y);
      const t = (x - o.x) * d.x + (y + 0.45 - o.y) * d.y + (z - o.z) * d.z;
      if (t > 0 && Math.hypot(o.x + d.x * t - x, o.y + d.y * t - (y + 0.45), o.z + d.z * t - z) < 0.55) return depth(x, y + 0.45, z);
    }
    const g = cam.groundAt(this.pointer.x, this.pointer.y, 400);
    return g ? depth(g.x, g.y, g.z) : undefined;
  }

  /**
   * E19.4.1: takes the picture off the canvas, right after the next frame is drawn (the drawing buffer is only readable
   * then). The HUD is DOM over the canvas, so it is never in the picture. Where the canvas is see-through (no
   * post-processing), the haze colour fills in behind it.
   *
   * #photo-2: the picture is cut to the frame's shape. A double-size picture is drawn for the shutter alone: the
   * canvas takes twice the pixels each way (no side past PHOTO_MAX_SIDE) for two frames (the post stack's targets
   * follow on the first), the second is saved, and the canvas goes back to the screen's size.
   */
  private savePicture() {
    if (this.photoShutterPending) return;
    this.photoShutterPending = true;
    const filter = PHOTO_FILTERS[this.photo.filter].css;
    const canvas = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    const ratio = PHOTO_FRAMES[this.photo.frame].ratio;
    const scale = Math.min(this.photo.pictureScale, PHOTO_MAX_SIDE / Math.max(1, canvas.width, canvas.height));
    const big = scale > 1.01;
    const shoot = () => {
      this.photoShutterPending = false;
      // #photo-2: nothing is kept yet: the picture is shown, and the player saves it to the album or dismisses it
      // (Tide's lesson has no album step: Tide keeps that one)
      const picture = pictureCanvas(canvas, LOOK.haze.color, filter, ratio ? frameRect(canvas.width, canvas.height, ratio) : undefined);
      if (picture && this.photo.active && !this.photo.tutorial) {
        this.photo.clearKeys();
        this.photoPicture = picture;
        this.photoShot.show(picture);
      }
      if (big) {
        this.look.post.setLensScale(1);
        this.app.setCanvasResolution(pc.RESOLUTION_AUTO);
        this.app.resizeCanvas();
        this.app.renderNextFrame = true;
      }
    };
    if (big) {
      this.look.post.setLensScale(scale); // the blur is in pixels: as wide in the big picture as on screen
      this.app.setCanvasResolution(pc.RESOLUTION_FIXED, canvas.clientWidth * scale, canvas.clientHeight * scale);
      this.app.once('frameend', () => {
        this.app.once('frameend', shoot);
        this.app.renderNextFrame = true;
      });
    } else this.app.once('frameend', shoot);
    this.app.renderNextFrame = true;
    this.photoBar.sketchNotice('');
    this.photoBar.flashNow();
    this.sfx.click();

    if (this.sim.keepers.step('tide') === 'asleep' || this.tideFirstPhotoWriting) return;
    const story = this.sim.state.tidePhoto ??= { introPending: false, misses: 0 };
    const first = story.introPending;
    // a full sketchbook: Tide just doesn't draw this one (the first picture always has room: the book is empty then)
    if (!tideDrawsPhoto(story.misses, first, Math.random()) || (!first && this.saver.sketchesFull())) {
      story.misses++;
      this.save();
      return;
    }
    const tutorial = this.photo.tutorial;
    if (first) this.tideFirstPhotoWriting = true;
    story.misses = 0;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    // Queue the camera read at the shutter. Loading the pencil renderer can finish after the image is captured.
    void Promise.all([
      capturePhotoSketch(this.app, this.camera.cam, this.look.post.frame, LOOK.haze.color, filter),
      import('../rendering/SketchPencil'),
    ]).then(async ([capture, { drawPencil }]) => {
      if (this.resetting) return;
      const page: SavedSketch = {
        seed,
        title: first ? 'Our first picture' : 'From your camera',
        note: first ? 'My first page since waking. I’m glad you were there.' : 'You caught a little piece of the city. I wanted to keep it.',
        image: drawPencil(capture, seed),
        photo: first ? 'first' : 'photo',
      };
      if (!(await this.saver.keepSketch(page))) throw new Error('The Collection could not save the page.');
      if (this.resetting) return;
      if (first) story.introPending = false;
      this.save();
      if (first && tutorial && this.photo.active && this.photo.tutorial) {
        this.photo.exit();
        this.tideBook()?.showFirstPhoto(page);
        this.syncPanelPause();
      } else if (this.photo.active) {
        this.photoBar.sketchNotice('Tide drew this one for your Collection.');
      } else this.hud.toast('Tide drew your photo. Open it in Backpack → Collection.', 'gold', 4);
    }).catch(() => {
      if (this.resetting) return;
      story.misses = Math.max(story.misses, 4);
      this.save();
      // The photo still downloads. The next eligible shot can try the sketch again.
      if (this.photo.active) this.photoBar.sketchNotice('Tide couldn’t keep this sketch. Try another photo.');
      else this.hud.toast('Tide couldn’t keep this sketch. Try another photo.', '', 4);
    }).finally(() => {
      if (first) this.tideFirstPhotoWriting = false;
    });
  }

  private startTidePhotoIntro() {
    if (!this.bot || !this.sim.state.tidePhoto?.introPending || this.photo.active) return;
    this.photoBar.sketchNotice('');
    this.photo.enter(true);
    const tide = this.keepers?.headWorld('tide');
    if (!tide) return;
    const [x, y, z] = this.bot.world();
    // The chase camera already lifts its pivot above the ground. Keep the faces above the toolbar.
    const target: [number, number, number] = [(x + tide.x) / 2, y + 0.15, (z + tide.z) / 2];
    // Look across the pair so standing one tile in front of Tide doesn't hide either character.
    const side = Math.atan2(tide.z - z, x - tide.x) * 180 / Math.PI;
    const yaw = Math.cos(side * Math.PI / 180) > 0 ? side + 180 : side;
    const zoom = Math.max(2.5, Math.min(4.1, 4.5 / Math.max(1, Math.hypot(x - tide.x, z - tide.z))));
    this.camera.restore({ ...this.camera.snapshot(), target, goal: target, yaw, yawGoal: yaw, zoom, zoomGoal: zoom, pitchOffset: 0 });
  }

  private tideBook(): TideSketchbook | undefined {
    if (!this.oc) return undefined;
    return this.tideSketchbook ??= new TideSketchbook(this.oc.panel, this.saver, async (seed) => {
      const [{ captureFrog }, { drawPencil }] = await Promise.all([
        import('../rendering/SketchCapture'), import('../rendering/SketchPencil'),
      ]);
      return drawPencil(await captureFrog(this.app, seed), seed);
    });
  }

  /** E23.2.1: F / d-pad left: eat one snack (biomass or food) to recharge. */
  private eat() {
    const r = this.sim.charge.eat();
    if (typeof r === 'object') {
      this.bot?.visuals.play('interact');
      this.sfx.coin();
      this.botSays('delivered');
      return;
    }
    if (r === 'full') this.hud.showFail('Fully charged');
    else if (r === 'none') this.hud.showFail('Nothing to eat yet. Walk up to flowering ground and hold {interact} to gather Greens.');
  }

  private wireKeys() {
    window.addEventListener('keyup', (e) => {
      this.heldKeys.delete(e.code);
      if (this.holding && this.bindings.keys.interact.includes(e.code) && !this.interactHeld())
        this.updateHold(this.interactTarget(), e.timeStamp);
      this.endMegaHold(e.code);
      this.endDrag(e.code);
    });
    window.addEventListener('blur', () => {
      this.heldKeys.clear();
      this.cancelInteraction();
      this.clearMegaHold();
      this.cancelDrag();
    });
    window.addEventListener('keydown', (e) => {
      this.heldKeys.add(e.code);
      const field = (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') || e.target instanceof HTMLSelectElement;
      if (field && e.code !== FIXED_KEY) return;
      if (this.keyListener) {
        e.preventDefault();
        this.keyListener(e.code);
        return;
      }
      // #857: the photo frame's picker is up: the keys are its buttons'
      if (this.wallPicker?.open) {
        e.preventDefault();
        if (PHOTO_NAV_KEYS[e.code]) this.wallPicker.nav(PHOTO_NAV_KEYS[e.code]);
        else if (e.code === FIXED_KEY) this.wallPicker.back();
        else if (!e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) this.wallPicker.press();
        return;
      }
      if (this.bot && this.photo.active) {
        // #photo-2: the picture just taken is up: the keys are its buttons' (arrows move, Enter or Space press, Esc dismisses)
        if (this.photoShot.open) {
          e.preventDefault();
          if (PHOTO_NAV_KEYS[e.code]) this.photoShot.nav(PHOTO_NAV_KEYS[e.code]);
          else if (e.code === FIXED_KEY) this.photoShot.back();
          else if (!e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) this.photoShot.press();
          return;
        }
        // #photo-2: the arrow keys work the panel (rows up and down, a change left and right), as the d-pad does,
        // while the other movement keys pan (arrows that are the only movement keys keep panning)
        const nav = PHOTO_NAV_KEYS[e.code];
        if (nav && !this.photo.tutorial && MOVE_ACTIONS.every((m) => this.bindings.keys[m].some((c) => !c.startsWith('Arrow')))) {
          e.preventDefault();
          this.photo.nav(nav);
          return;
        }
        // and Enter presses the row in hand, as the pad's A does
        if (!e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && this.photo.pressRow()) return e.preventDefault();
        // E19.4.1: photo mode reads the same map with its own meanings (PhotoMode); held keys pan.
        this.photo.key(e.code, true);
        const a = e.code === FIXED_KEY ? 'cancel' : this.bindings.actionForCode(e.code, ['build', 'world', 'any']);
        if (a === 'backpack' || a === 'debug' || e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
        if (!a || (e.repeat && a !== 'zoomCamera' && a !== 'rotate' && a !== 'rotateBack')) return;
        if (a === 'debug') this.doAction(a);
        else this.photo.action(a);
        return;
      }
      // #976: a conversation scene has the keys (Esc skips it) unless the menu or Settings is over it
      if (this.bot && this.story?.playing && !this.menu.isOpen && !this.settingsUi.isOpen) {
        if (this.story.key(e.code, e.repeat)) {
          e.preventDefault();
          return;
        }
      }
      if (this.bot) {
        // E22.1: the epic's map (docs/E22_CONTROLS_UI.md), every action rebindable. Esc is back, or the menu.
        if (e.code === FIXED_KEY) {
          e.preventDefault();
          if (!e.repeat) this.escape();
          return;
        }
        // E22.11: in a panel the arrow keys move the focus ring, as the d-pad does.
        const dpad: Record<string, number> = { ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 };
        // (on a tab, left and right change tab; up and down still leave the tab row)
        const onTab = !!(e.target as HTMLElement)?.closest?.('[role=tablist]') && (e.code === 'ArrowLeft' || e.code === 'ArrowRight');
        // E23.6.4: a machine's panel (a hub's roles, an Assembler's recipe) takes the arrows once its focus is in it
        const inInspect = !!this.selected && !!(document.activeElement as HTMLElement | null)?.closest?.('#inspect.open');
        if ((this.panelOpen() || inInspect) && dpad[e.code] !== undefined && this.padFocus && !onTab) {
          e.preventDefault();
          this.padFocus.button(dpad[e.code]);
          return;
        }
        // and Enter presses its focused button, as A does (the panel redraws as the world runs)
        if (inInspect && (e.code === 'Enter' || e.code === 'NumpadEnter') && this.padFocus) {
          e.preventDefault();
          this.padFocus.button(0);
          return;
        }
        // the load wheel is up: the arrow keys pick a load, as the d-pad does
        if (!e.repeat && WHEEL_KEYS[e.code] !== undefined && this.wheelPick(WHEEL_KEYS[e.code])) {
          e.preventDefault();
          return;
        }
        const a = this.resolveKey(e.code);
        if (!a) return;
        if (a === 'backpack' || a === 'debug' || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
        if (e.repeat && a !== 'rotate' && a !== 'rotateBack') return;
        if (a === 'pulse' && this.beginMegaHold(e.code)) return;
        if ((a === 'pulse' || a === 'place') && this.beginDrag(e.code)) return; // build mode: held, it lays a run
        this.doAction(a);
        if (a === 'interact' && this.holding) this.holding.began = e.timeStamp;
        return;
      }
      const k = e.key.toLowerCase();
      const map: Record<string, Tool> = { '1': 'inspect', '2': 'pulse', '3': 'solar', '4': 'condenser', '5': 'pollinator', '6': 'droneHub', '7': 'motherTree', '8': 'reservoirGarden', '9': 'relay', '0': 'cultivator' };
      if (map[k]) this.selectTool(map[k]);
      else if (k === 'f') this.focusNextArea();
      else if (k === 'home') this.focusArea(PARK);
      else if (k === 'b') this.hud.toggleTray();
      else if (k === 'p') this.setPaused(!this.paused);
      else if (k === 'f3' || k === '`') {
        e.preventDefault();
        this.setSetting('debug', !this.settings.debug);
      } else if (k === 'escape') this.escape();
      else if (k === '+' || k === '=') this.camera.zoomBy(1.15);
      else if (k === '-') this.camera.zoomBy(1 / 1.15);
    });
  }

  /** The load wheel is up and a d-pad button (12–15) points at a load: pick it. True when the press was used. */
  private wheelPick(button: number): boolean {
    const dir = WHEEL_DPAD[button];
    return !!dir && !this.cinematic && !this.panelOpen() && this.hud.loadWheel.pick(dir);
  }

  /** Bloombot: one action from a key, mouse input or pad button. Movement and sprint are read by BotController. */
  private doAction(a: Action) {
    if (this.story?.playing && a !== 'menu' && a !== 'debug') return; // #976: a scene's input is its own (StoryScenes)
    this.bot?.wake(); // #671: no idle moment while it plays
    if (this.photoShot?.open) return; // #photo-2: the picture just taken has the keys and buttons
    if (this.wallPicker?.open) return; // #857: so does the photo frame's picker
    if ((this.photo.active && a !== 'debug') || a === 'photo') {
      if (!this.cinematic || this.photo.active) this.photo.action(a);
      return;
    }
    if (this.resting?.action(a)) return; // E23.2.3: sitting: Interact or Back stands, Pulse runs time faster
    switch (a) {
      case 'pulse':
      case 'place':
        return this.botAct();
      case 'interact':
        return this.botInteract();
      case 'buildMenu':
        this.hud.toggleTray();
        return this.syncPanelPause(); // E23.11: the build menu pauses like the other sheets
      case 'slotPrev':
      case 'slotNext': {
        // d-pad left / right in build mode: the piece beside the one in hand (in the build menu's list) goes in hand
        const t = this.hud.buildBar.step(a === 'slotNext' ? 1 : -1, this.hud.currentTool);
        if (t && this.building()) this.selectTool(t);
        return;
      }
      case 'viewCycle':
        return this.cycleView();
      case 'cancel':
        return this.escape(true);
      case 'menu':
        return this.toggleMenu();
      case 'eat':
        return this.eat();
      case 'loadNext':
      case 'loadPrev':
        // E23.2.2: turn the pulse load wheel
        this.sim.pulseLoad.step(a === 'loadNext' ? 1 : -1);
        return this.hud.loadWheel.show();
      case 'backpack':
        this.hud.toggleBackpack();
        return this.syncPanelPause(); // paused from this very moment
      case 'rotate':
      case 'rotateBack':
        return this.turnBuild(a === 'rotate' ? 1 : -1);
      case 'removeMode':
        return this.selectTool(this.hud.currentTool === 'remove' ? 'pulse' : 'remove');
      case 'fillMode':
        return this.toggleFill();
      case 'waterOverlay':
        return this.toggleWaterView();
      case 'powerOverlay':
        return this.togglePowerView();
      case 'map':
        return this.toggleOverview();
      case 'zoomCamera':
        return this.cycleZoom();
      case 'sprintToggle':
        if (this.bot) this.bot.sprintLatched = !this.bot.sprintLatched;
        return;
      case 'pinNext':
        return this.pinNext();
      case 'showWhere':
        if (!this.hud.objective.showWhere()) this.hud.toast(WORDS.objective.nowhere, '', 2.2);
        return;
      case 'sense':
        return this.senseNearby();
      case 'recentre':
        this.cursor = undefined; // build mode: the cursor comes back to the square in front
        return this.camera.recentre();
      case 'debug':
        return this.changeSetting('debug', !this.settings.debug);
      case 'prevTab':
      case 'nextTab':
        return this.panelTab(a === 'nextTab' ? 1 : -1);
    }
  }

  /**
   * VFX 1: R / the right stick: Bloombot senses what is nearby, the reveal ripple from where it stands (a pulse no
   * longer does this: it only heals). Its eyes widen for a moment as the ripple goes out.
   */
  private senseNearby() {
    const b = this.bot;
    if (!b || this.cinematic || this.paused || this.hud.modalOpen || this.building()) return;
    const tile = this.sim.grid.get(b.pose.roofId, Math.floor(b.pose.x), Math.floor(b.pose.z));
    if (!tile || !this.sim.pulseLoad.sense(tile)) return;
    b.visuals.setFace('surprised', 0.5);
  }

  /** LB / RB, Q / E: the tabs of the panel on top. */
  private panelTab(dir: number) {
    if (this.settingsUi.isOpen) {
      this.settingsUi.tab(dir);
      this.settingsUi.focusBody(); // #616: on the new tab's first setting
    } else if (this.hud.backpack.isOpen) this.hud.backpack.tab(dir, true);
    else if (this.hud.craft.isOpen) this.hud.craft.tab(dir, true);
    else if (this.hud.trayOpen) this.hud.buildMenu.tab(dir);
  }

  /** E22.1: the input contexts in effect now (Bindings: an open panel, build mode, or walking). */
  private contexts(): Context[] {
    if (this.panelOpen()) return ['panel', 'any'];
    return this.building() ? ['build', 'world', 'any'] : ['world', 'any'];
  }

  /** A panel or menu that takes the input is open. */
  private panelOpen(): boolean {
    const h = this.hud;
    return h.modalOpen || h.backpackOpen || h.craft.isOpen || h.crate.isOpen || h.plotPickerOpen || h.trayOpen || !!this.oc?.panel.isOpen;
  }

  /** The action a key (or mouse input) means now. With a panel open, the key that opened it closes it again. */
  private resolveKey(code: string): Action | undefined {
    const ctx = this.contexts();
    const a = this.bindings.actionForCode(code, ctx);
    if (a || ctx[0] !== 'panel') return a;
    const w = this.bindings.actionForCode(code, ['world']);
    return w && this.togglesOpenPanel(w) ? w : undefined;
  }

  /** The key or button that opened the panel on top closes it again (Tab still moves the focus elsewhere). */
  private togglesOpenPanel(a: Action): boolean {
    if (!PANEL_TOGGLES.has(a)) return false;
    const h = this.hud;
    const open: Action | undefined = this.settingsUi.isOpen || this.menu.isOpen ? 'menu' : h.backpackOpen ? 'backpack' : h.trayOpen ? 'buildMenu' : undefined;
    return a === open;
  }

  private resolveButton(i: number): Action | undefined {
    const ctx = this.contexts();
    const a = this.bindings.actionForButton(i, ctx);
    if (a || ctx[0] !== 'panel') return a;
    const w = this.bindings.actionForButton(i, ['world']);
    return w && this.togglesOpenPanel(w) ? w : undefined;
  }

  /**
   * #605 (E24): Show me where. Gold leaves drift down along the route from bloombot to the current goal spot
   * (ui/GoalSpot.ts) by a way bloombot can walk (#632), to where the waymark's light stands on it (#609; for a while
   * it shows even at the potter-about pace, which otherwise keeps the world unmarked). The camera stays with
   * bloombot. When nothing walkable gets there yet, the trail goes as close as it can and a note says why. False
   * with nowhere to go. `to`: a spot other than the goal's (the review shots use it).
   */
  private wayMark?: { pile?: GoalSpot; roofId: string; x: number; z: number; until: number; from: number };
  private showWhere(to?: GoalSpot): boolean {
    if (!this.bot || this.cinematic || this.photo.active) return false;
    const spot = to ?? goalSpot(this.sim, this.hud.objective.current);
    if (!spot) return false;
    return this.pointTo(spot);
  }

  /**
   * #620: Bloombot learned a move or got an upgrade level: a short moment once it is out walking again (after the
   * fountain's cinematic, outside panels). The first one also says where its page is; later ones don't.
   */
  private grown: string[] = [];
  /** #985: what waits for the first hedge to be pruned (see `hedgeFirst`) */
  private grownLater: string[] = [];
  private showGrowth() {
    if (this.grownLater.length && !hedgeFirst(this.sim)) this.grown.push(...this.grownLater.splice(0));
    const title = this.grown.shift();
    if (!title) return;
    const p = this.sim.state.progression;
    const first = !(p.ideas ??= []).includes(BLOOMBOT_PAGE);
    if (first) p.ideas.push(BLOOMBOT_PAGE);
    this.hud.toast(first ? `${title}<small>See what's next on its page in the backpack (${esc(this.hudKeys('backpack'))}).</small>` : title, 'gold', first ? 6 : title.includes('<small>') ? 5 : 3.5);
  }

  /** #605 / #620: mark a place and turn the camera to it (the card's goal spot, or a place the Bloombot page names). */
  private pointTo(spot: GoalSpot): boolean {
    if (!this.bot || this.cinematic || this.photo.active) return false;
    const now = performance.now();
    this.wayMark = { pile: spot.kind === 'pile' ? spot : undefined, roofId: spot.roofId, x: spot.cell.x, z: spot.cell.z, until: now + WAY_MARK_MS, from: now };
    // #632: a trail on the ground along the walkable way there; the camera stays with bloombot
    const route = trailRoute(this.sim, this.bot.walker, this.bot.pose, spot);
    // already there: a few leaves still fall between bloombot and the spot, so the key never seems to do nothing
    if (route.reached && route.points.length < 2) route.points.push({ x: spot.x, z: spot.z });
    this.trail.show(route);
    if (spot.kind === 'pile') {
      this.goalT = 0;
      this.hud.objective.routeLabel(`Follow the gold leaves to ${spot.name}.`);
    }
    if (!route.reached && route.why) this.hud.toast(`${WORDS.trail.stops}<small>${route.why}</small>`, '', 4);
    return true;
  }

  /**
   * #975: his first page, handed to bloombot as it steps off the jetty onto the sand (or, in an older save on the
   * beach that never read it, where it stands): it stops, holds the page up to read, and the Journal opens at it.
   * Never over the loading screen, a cinematic, photo mode, the menu or a panel.
   */
  private firstPageOpenAt = 0;
  private updateFirstPage() {
    const b = this.bot;
    if (!b) return;
    const away = this.cinematic || this.photo.active || this.paused || this.hud.modalOpen || this.panelOpen();
    if (this.firstPageOpenAt && performance.now() >= this.firstPageOpenAt) {
      if (away) return; // the menu opened while bloombot read: the Journal waits until it closes
      this.firstPageOpenAt = 0;
      // #982: the first page's scene shows the page and he reads it (it starts now the read is over)
      if (this.story?.pageScene(FIRST_PAGE)) return;
      this.oc?.panel.close();
      this.hud.backpack.openPage(FIRST_PAGE);
      this.syncPanelPause();
      return;
    }
    if (this.firstPageOpenAt || away) return;
    if (document.body.classList.contains('loading-on')) return;
    if (!this.sim.journal.firstPageDue(b.pose.roofId, b.pose.x, b.pose.z)) return;
    this.readFirstPage();
  }

  /**
   * #984: one of the maker's notes in the park (the fountain's tag, the workbench, the shed door): kept in the Journal,
   * which opens at it while he reads it aloud, as a page read from its post does.
   */
  private readNote(id: ParkNoteId) {
    const first = this.sim.journal.readNote(id);
    this.sfx.click();
    if (first) this.sfx.sting('page');
    this.bot?.visuals.play('interact');
    this.oc?.panel.close();
    this.hud.backpack.openPage(noteKey(id));
    this.syncPanelPause();
    this.save();
  }

  /** Bloombot holds his first page up and reads it; the page's scene (or the Journal) opens once it has. */
  private readFirstPage() {
    this.sim.journal.read(FIRST_PAGE);
    this.sfx.click();
    this.bot?.visuals.startAct('read');
    this.firstPageOpenAt = performance.now() + FIRST_PAGE_READ_MS;
    this.save();
  }

  /**
   * #607 (E24): the guide's lines, each once, when its idea comes up (GuideLines.ts). Only while bloombot is out
   * walking: never over the loading screen, a cinematic, photo mode, the menu or a panel; never with hints off or
   * at the potter-about pace; one at a time, with a gap.
   */
  private ideaCheckAt = 0;
  private ideaAt = -Infinity;
  /** the idea whose line is showing: it fades early once its moment passes, or the player has done it */
  private ideaShowing?: Idea;
  /** Leave the landing tutorial and explicit directions alone. */
  private get watching() {
    return this.bot?.watching && this.sim.fountain.tier > 0 && !this.wayMark && !this.building() && !this.settings.highContrast;
  }

  private get quietMoment() {
    return !!this.resting?.active || !!this.photo?.active || this.cinematic || !!this.sim.keepers.speaker;
  }

  /** Draw the machines at work, leaving out the extra rings, arcs and jingles. */
  private get quietEffects() {
    return this.quietMoment || potterPace(this.settings);
  }

  private updateGuideLines() {
    if (this.resting?.active) return;
    const now = performance.now();
    if (now - this.ideaCheckAt < 500) return;
    this.ideaCheckAt = now;
    const was = this.ideaShowing;
    if (was && this.hud.guide.text && (!was.comes(this.sim) || was.known(this.sim))) this.hud.guide.hide();
    if (!this.bot || this.cinematic || this.photo.active || this.paused || this.hud.modalOpen || this.panelOpen()) return;
    if (document.body.classList.contains('loading-on')) return;
    // the loading screen drops its class as it starts to fade, half a second before shown(): wait for shown()
    if (!this.onScreen) return;
    // #662: while a Keeper talks, its bubble has the floor: Bloombot's moment (a knack it just taught) and the next
    // guide line wait until it's done
    if (this.oc?.bubble.speaking()) return;
    startIdeas(this.sim); // before anything adds to the list (a save from before E24 is sorted out first)
    this.showGrowth();
    if (this.settings.hints === false || this.settings.potter) return;
    if (now - this.ideaAt < IDEA_GAP_MS) return;
    const idea = dueIdea(this.sim);
    if (!idea) return;
    if (idea.id === 'salvage' && this.settings.holdToAct !== false && !this.oc?.salvageReleasedEarly &&
        this.sim.advisor.nearestPile(['scrap', 'seeds'])?.model === 'crate') return;
    markShown(this.sim, idea.id);
    this.ideaAt = now;
    this.ideaShowing = idea;
    const line = idea.text((a) => this.guideKey(a), this.sim, this.settings.holdToAct);
    if (idea.id === 'salvage' && this.settings.holdToAct === false) return;
    this.hud.guide.show(line);
  }

  /** #607: an action's key or button in a guide line: its glyph (keys or the pad in hand), or "Click" for the left mouse button. */
  private guideKey(a: Action): string {
    if (this.glyphs.style === 'keys' && this.bindings.keys[a][0] === 'Mouse0') return CLICK;
    return this.glyph(a);
  }

  /**
   * #608: once the park's part of a fountain step is done and what it still wants isn't in the backpack, the piles
   * of those things near bloombot glint now and then, so they are easy to spot (the card says where the nearest is).
   */
  private glintAt = 0;
  private updatePileGlints() {
    if (this.quietEffects || this.watching || this.settings.reducedMotion) return;
    const now = performance.now();
    if (now - this.glintAt < PILE_GLINT_MS || !this.bot || this.cinematic || this.photo.active || this.paused) return;
    this.glintAt = now;
    const s = this.sim;
    const t = s.fountain.next();
    if (!t || !s.fountain.condition(t).done) return;
    const short = (Object.keys(t.delivery) as MaterialId[]).filter((k) => (k as string) !== 'biomass' && s.fountain.remaining(k) > s.inventory.available(k));
    if (!short.length) return;
    const p = this.bot.pose;
    for (const pile of allPiles()) {
      if (!short.includes(pile.material) || s.salvage.left(pile.id) <= 0 || s.salvage.problem(pile.id)) continue;
      if (Math.hypot(pile.x + 0.5 - p.x, pile.z + 0.5 - p.z) > PILE_GLINT_REACH + s.upgrades.glintExtra) continue;
      const tile = s.grid.get(GROUND, pile.x, pile.z);
      if (!tile) continue;
      const v = this.tileVec(tile);
      v.y += 0.6;
      this.vfx.burst(v, 3, { up: 0.9, speed: 0.35, size: 0.06, life: 1.2, gravity: -0.2, hex: PALETTE.gold, glow: 1.4 });
    }
  }

  /** #627: what Bloombot has grown into, for its parts (and #629's turntable) */
  private botGrowth(): BotGrowth {
    return { moves: this.sim.state.salvage?.abilities ?? [], levels: this.sim.state.salvage?.research?.levels ?? {}, park: this.sim.parkGrowth.step, knacks: this.sim.knacks.list() };
  }

  /** #605: is Show me where's mark still standing (asked for a moment ago, and bloombot not there yet)? */
  private wayMarked(): boolean {
    const w = this.wayMark;
    if (!w) return false;
    const p = this.bot?.pose;
    const there = !!p && p.roofId === w.roofId && Math.hypot(w.x + 0.5 - p.x, w.z + 0.5 - p.z) < 2;
    // asked for while already there: the mark still shows a moment before it goes
    const now = performance.now();
    if ((there && now - w.from > WAY_MARK_NEAR_MS) || now > w.until) this.wayMark = undefined;
    return !!this.wayMark;
  }

  /** E22.1: Pin the next request (E21's requests; until they exist there is nothing to pin). */
  private pinNext() {
    const r = pinNext(this.sim);
    this.hud.toast(r ? `${r.keeper}'s request is on your goal card now<small>${esc(r.text)}</small>` : 'No one has asked you for anything yet', '', 2.6);
  }

  /** The mouse wheel: turns the piece in build mode, otherwise zooms the camera (as bound). */
  private wheel(factor: number) {
    if (factor === 1) return;
    const now = performance.now();
    if (now - this.wheelAt < WHEEL_TURN_MS) return;
    const a = this.resolveKey('Wheel');
    if ((a === 'rotate' || a === 'rotateBack') && this.turnable()) {
      this.wheelAt = now;
      this.turnBuild(factor > 1 ? 1 : -1);
    } else if (a === 'zoomCamera' || a === 'rotate' || a === 'rotateBack') {
      // nothing in hand that turns (a path, a pipe, a machine): the wheel moves the build view in and out
      this.wheelAt = now;
      this.zoomStepBy(factor > 1 ? -1 : 1); // E21.22's zoom steps
    }
  }

  // ───────────── E21.22: the exploration camera ─────────────

  /** 0 close, 1 normal (today's), 2 far */
  private zoomStep = 1;
  /** seconds since the player last moved the camera, and how long bloombot has walked since */
  private camIdle = 99;
  private walkedFor = 0;
  private stillFor = 0;

  /** Steps the zoom (−1 closer, +1 further). */
  private zoomStepBy(step: number) {
    const next = Math.max(0, Math.min(EXPLORE.zoomSteps.length - 1, this.zoomStep + step));
    if (next === this.zoomStep) return;
    this.zoomStep = next;
    this.camIdle = 0;
    this.overviewOn = false;
    if (this.bot) this.bot.following = true;
    this.sfx.click();
  }

  /** E22.1: the pad's zoom button cycles the steps (close, normal, far, close…). */
  private cycleZoom() {
    if (!this.bot || this.cinematic) return;
    this.zoomStepBy(this.zoomStep >= EXPLORE.zoomSteps.length - 1 ? -this.zoomStep : 1);
  }

  /** The camera's speed and axes from the settings. */
  private camFactor(axis: 'x' | 'y'): number {
    const s = this.settings;
    return ((s.camSensitivity ?? 100) / 100) * ((axis === 'x' ? s.invertX : s.invertY) ? -1 : 1);
  }

  /** The player turned or tilted the view. */
  private camTurn(yawDeg: number, pitchDeg: number) {
    if (yawDeg || pitchDeg) this.resting?.holdView();
    if (yawDeg) this.camera.orbit(yawDeg * this.camFactor('x'));
    if (pitchDeg) this.camera.pitchBy(pitchDeg * this.camFactor('y'));
    this.camIdle = 0;
    this.bot?.wake();
  }

  // ───────────── Third person: the captured mouse ─────────────

  /** degrees the view turns (and tilts) per pixel of mouse movement, before the sensitivity setting */
  private static readonly MOUSE_DEG = { yaw: 0.16, pitch: 0.12 };
  /** pointer lock was refused (an embedded page, a test browser): clicks act as before */
  private lockRefused = false;
  /** shown the "click to look around" hint once */
  private lookHinted = false;

  private mouseCaptured(): boolean {
    return typeof document !== 'undefined' && !!document.pointerLockElement && document.pointerLockElement === this.app.graphicsDevice.canvas;
  }

  /**
   * Reddit feedback (Dec 2026, "if the player could freely rotate and raise and lower the angle of the camera"): by
   * default the mouse turns and tilts the camera like any third-person game ('capture'), and it lets go on its own
   * whenever a menu, panel or the build view needs the pointer, then takes the camera back when that closes. The
   * 'hold' setting keeps the cursor free and turns the view only while the look button is held (a save that switched
   * mouse look off gets that too).
   */
  private mouseMode(): 'hold' | 'capture' {
    return this.settings.mouseMode === 'hold' || this.settings.mouseLook === false ? 'hold' : 'capture';
  }

  /** May the mouse be captured now (bloombot's walking view with nothing open on top)? */
  private mayCapture(): boolean {
    // building: the pointer stays free to pick squares (the look button's drag still turns the view)
    return !!this.bot && !this.cinematic && !this.paused && !this.photo?.active && !this.overviewOn && !this.panelOpen() && !this.building();
  }

  /** Is the top-down build view up: something in hand to build, and nothing open over the world? */
  private buildView(): boolean {
    return !!this.bot && this.building() && !this.panelOpen() && !this.cinematic && !this.photo?.active && !this.overviewOn;
  }

  /** Hold to look: the look button pressed on the world captures the mouse until it is let go. */
  private holdLook(button: number): boolean {
    if (this.mouseMode() !== 'hold' || !this.bindings.keys.look.includes(`Mouse${button}`)) return false;
    return this.lockMouse();
  }

  /** A press on the free mouse ('capture' mode): capture it for looking around. True when the press was used for that. */
  private captureMouse(): boolean {
    if (this.mouseMode() !== 'capture') return false;
    return this.lockMouse();
  }

  private lockMouse(): boolean {
    if (this.lockRefused || this.mouseCaptured() || !this.mayCapture()) return false;
    const c = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    if (!c.requestPointerLock) return false;
    try {
      const r = c.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => (this.lockRefused = true));
    } catch {
      this.lockRefused = true;
      return false;
    }
    return true;
  }

  /** The captured mouse moved: the view turns and tilts at once (a mouse wants no easing). */
  private mouseLook(dx: number, dy: number) {
    if (!this.bot || this.cinematic || this.photo?.active) return;
    this.bot.lastInput = 'keys'; // looking with the mouse: prompts show keys again
    const k = Game.MOUSE_DEG;
    this.camera.look(-dx * k.yaw * this.camFactor('x'), dy * k.pitch * this.camFactor('y'));
    this.camIdle = 0;
    this.bot?.wake();
  }

  /** the mouse was let go for a menu (or Esc opened one): take the camera back when it closes */
  private relockWanted = false;
  private wasCaptured = false;

  /** Takes the mouse back after a menu. Unlike lockMouse, a refusal here (no recent click or key) is not remembered. */
  private relockMouse() {
    const c = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    if (this.lockRefused || !c.requestPointerLock) return;
    try {
      const r = c.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => {});
    } catch {
      /* the next click on the world captures it instead */
    }
  }

  /**
   * Per frame: lets go of the mouse when a panel, the menu, the map or a cinematic needs the pointer, and in
   * 'capture' mode takes it back once that has closed.
   */
  private updateMouseCapture() {
    const blocked = !this.mayCapture();
    if (this.mouseCaptured() && blocked) document.exitPointerLock?.();
    const captured = this.mouseCaptured();
    if (this.mouseMode() !== 'capture') this.relockWanted = false;
    // let go this frame because something opened (by us, or Esc that opened the menu)
    else if (this.wasCaptured && !captured && blocked) this.relockWanted = true;
    // Esc on its own (nothing opened): the player wants the pointer, so leave it free
    else if (this.wasCaptured && !captured) this.relockWanted = false;
    else if (this.relockWanted && !blocked && !captured) {
      this.relockWanted = false;
      this.relockMouse();
    }
    this.wasCaptured = captured;
    this.hud.root.classList.toggle('mouse-look', this.mouseCaptured());
    // building: the camera lifts to the top-down build view, at the distance of the zoom step in use
    const view = this.buildView();
    this.hud.root.classList.toggle('build-view', view);
    this.camera.buildGoal = view ? 1 : 0;
    this.camera.buildDist = BUILD_VIEW.dists[this.zoomStep] ?? BUILD_VIEW.dists[1];
    if (!view) {
      this.cancelDrag();
      this.dropWireEnd(); // a wire's first end lets go when the build view closes
      this.cursor = undefined; // the next build starts from the square in front again
    }
    // the camera tip waits until bloombot has walked a little and no guide line is up, so the first frame isn't three
    // notes at once
    if (!this.lookHinted && this.bot && this.walkedFor > 1.5 && !this.hud.guide.text && this.mayCapture() && !this.mouseCaptured() && this.bot.lastInput === 'keys' && typeof matchMedia !== 'undefined' && matchMedia('(any-pointer: fine)').matches) {
      this.lookHinted = true;
      // say what the player will see: the pointer hides, the camera turns, the pointer comes back
      if (this.mouseMode() === 'capture') this.hud.toast('Press the left mouse button on the world to look around.<small>Move the mouse to turn. Esc frees the pointer.</small>', '', 6);
      else this.hud.toast('Hold the right mouse button and move the mouse to turn the camera<small>Let go and your mouse pointer comes back, ready for the menus.</small>', '', 6);
    }
  }

  /**
   * Per frame: the look-ahead, and the drift back behind bloombot after 3 s of walking with no camera input (a
   * setting). On a rooftop the view eases to the far step.
   */
  private updateExploreCamera(dt: number) {
    const b = this.bot;
    if (!b || this.cinematic || this.photo?.active) return;
    this.camIdle += dt;
    const moving = b.speed > 0.05;
    // walking time survives a frame's pause at a path corner; half a second standing still resets it
    this.stillFor = moving ? 0 : this.stillFor + dt;
    this.walkedFor = moving ? this.walkedFor + dt : this.stillFor > 0.5 ? 0 : this.walkedFor;
    const f = b.pose.facing;
    this.camera.setLead(moving && b.following ? Math.sin(f) * EXPLORE.lead : 0, moving && b.following ? Math.cos(f) * EXPLORE.lead : 0);
    // Third person, as action-platformers do: running, the camera swings in behind bloombot once the player has
    // left it alone for a moment (eased, faster the further round it is). #956: steered, only while bloombot walks
    // roughly away from the camera (recentreStep): strafing, backing up and running at it leave the view alone (a
    // clicked path swings it from anywhere short of running at it), and aiming a build leaves it where it is.
    if (!this.settings.noRecentre && !this.building() && this.stillFor < 0.5 && this.camIdle >= EXPLORE.recentreAfter && this.walkedFor >= EXPLORE.recentreWalk) {
      const next = recentreStep(f, this.camera.heading, b.speed, dt, EXPLORE.recentreSpeed, b.walking);
      if (next !== undefined) this.camera.turnTo(next, true);
    }
  }

  /** G.16: the rebinding screen waits for one key or button. */
  private keyListener?: (code: string) => void;
  private padListener?: (button: number) => void;
  /**
   * E22.4: waits for one input for the rebinding screen. Keyboard column: a key, a mouse button or the wheel
   * (Esc cancels, Backspace clears). Gamepad column: a pad button (Menu or Esc cancels).
   */
  private listenForBinding(kind: 'key' | 'pad', done: (input: string | number | 'clear' | undefined) => void) {
    this.cancelListen();
    const finish = (v: string | number | 'clear' | undefined) => {
      this.cancelListen();
      done(v);
    };
    if (kind === 'key') {
      this.keyListener = (code) => finish(code === 'Escape' ? undefined : code === 'Backspace' ? 'clear' : code);
      // Mouse buttons and the wheel, from the next press (the click that chose the cell is already over).
      setTimeout(() => {
        if (!this.keyListener) return;
        const swallow = (e: Event) => {
          e.preventDefault();
          e.stopPropagation();
        };
        const md = (e: MouseEvent) => {
          swallow(e);
          window.addEventListener('click', swallow, { capture: true, once: true });
          window.addEventListener('contextmenu', swallow, { capture: true, once: true });
          finish(`Mouse${e.button}`);
        };
        const wh = (e: WheelEvent) => {
          swallow(e);
          finish('Wheel');
        };
        window.addEventListener('mousedown', md, { capture: true });
        window.addEventListener('wheel', wh, { capture: true, passive: false });
        this.listenCleanup = () => {
          window.removeEventListener('mousedown', md, { capture: true });
          window.removeEventListener('wheel', wh, { capture: true });
        };
      }, 0);
    } else {
      this.keyListener = (code) => code === 'Escape' && finish(undefined);
      this.padListener = (i) => finish(i === 9 ? undefined : i);
    }
  }

  private saveBindings(render = true) {
    const saved = this.bindings.save();
    this.settings.keys = saved.keys;
    this.settings.pad = saved.pad;
    this.settings.bindingsV = saved.v;
    this.setSetting('keys', saved.keys as unknown as string);
    if (!render) return;
    this.hud.setKeyMap(this.glyphs.style, this.bindings);
    this.botPreviewKey = '';
  }

  /** Esc / B: closes or puts away the nearest thing; with nothing to close, Esc (not B) opens the menu. */
  private escape(fromCancel = false) {
    if (this.drag) return this.cancelDrag(); // a run being dragged out: dropped, nothing laid
    if (this.wireFrom) return this.dropWireEnd(); // a wire's first end: let go, nothing placed
    if (this.settingsUi.isOpen) this.settingsUi.close();
    else if (this.menu.isOpen) this.closeMenu();
    else if (this.oc?.escape()) void 0; // E21: an Old City panel or a hold
    else if (this.resting?.active) this.resting.stand(); // E23.2.3: Back stands bloombot up before any menu
    else if (this.hud.trayOpen) this.hud.buildMenu.back(); // back a level, then the menu shuts
    else if (this.hud.plotPickerOpen) this.hud.closePlotPicker();
    else if (this.hud.backpackOpen) this.hud.backpack.back();
    else if (this.hud.craft.isOpen) this.hud.craft.close();
    else if (this.hud.crate.isOpen) this.hud.crate.close();
    else if (this.selected) this.select(undefined);
    else if (this.bot?.walking) this.bot.cancelWalk();
    else if (this.hud.currentTool !== 'pulse') this.selectTool('pulse');
    else if (!fromCancel) this.openMenu();
    this.syncPanelPause();
  }

  /** E23.4.5: the Water view is on (shown while building; it stays on for the next time you build). */
  waterView = false;
  private waterViewSeen = false;
  /** E23.4.5: V in build mode (d-pad up on a pad cycles the views, E23.11). A new concept: one short introduction, the first time only. */
  toggleWaterView() {
    if (!this.building()) return;
    this.waterView = !this.waterView;
    if (this.waterView && this.powerView) this.togglePowerView(); // one view at a time
    this.hud.buildBar.waterOn = this.waterView;
    this.hud.buildBar.render(this.hud.currentTool);
    // a new concept: one short introduction, once a save (the classic park has no salvage save: once a session)
    if (this.waterView && (this.sim.state.salvage ? this.sim.salvage.see('tip:waterView') : !this.waterViewSeen)) {
      this.waterViewSeen = true;
      this.hud.toast('💧 Water view: everything holding water glows blue<small>Arrows show which way the water flows, and each pond and tank shows how full it is.</small>', 'gold', 4.5);
    }
  }

  /** E19.2: build mode is having something in hand to build or remove (a machine, a core, a decoration, remove). */
  private building(t: Tool = this.hud.currentTool): boolean {
    return !!this.bot && t !== 'inspect' && t !== 'pulse';
  }
  /** E23.3.4: the Power view is on (shown while building; it stays on for the next time you build). */
  private powerView = false;
  private togglePowerView() {
    if (!this.building()) return;
    this.powerView = !this.powerView;
    if (this.powerView) this.waterView = this.hud.buildBar.waterOn = false; // one view at a time
    this.hud.buildBar.powerOn = this.powerView;
    this.hud.buildBar.render(this.hud.currentTool);
    // A new concept gets one short introduction, the first time only.
    if (this.powerView && !this.powerViewSeen) {
      this.powerViewSeen = true;
      this.hud.toast('⚡ Power view: machines that share power glow the same colour<small>A machine glowing red has no power yet.</small>', 'gold', 4);
    }
  }
  private powerViewSeen = false;
  /** E23.11: d-pad up in build mode: off, the Power view, the Water view, off (skipping one with nothing to show). */
  private cycleView() {
    if (!this.building()) return;
    const v = this.hud.buildBar.nextView();
    if (v === 'power' && !this.powerView) return this.togglePowerView();
    if (v === 'water' && !this.waterView) return this.toggleWaterView();
    if (v === 'off') {
      if (this.powerView) this.togglePowerView();
      if (this.waterView) this.toggleWaterView();
    }
  }
  /** where the pointer (or bloombot's cursor) is, for the Power view's highlight */
  private powerFocus?: { roofId: string; x: number; z: number };
  /** Machines on the grid that have power now: sources, batteries, poles and fed consumers (a dark one stays dark). */
  private poweredMachines(): Set<string> {
    const out = new Set<string>();
    for (const m of this.sim.state.machines) {
      const role = this.sim.power.roleOf(m);
      if (!role) continue;
      if (role.consumer && !this.sim.power.isPowered(m)) continue;
      if (role.pole && this.sim.power.isTripped(m)) continue;
      out.add(m.id);
    }
    return out;
  }
  /** the overview (M) is showing; walking, or M again, leaves it */
  private overviewOn = false;
  /** E19.2: how a decoration in hand is turned, in quarter turns (kept between placements, as in Satisfactory) */
  private buildRot = 0;
  private wheelAt = 0;

  /** Is what's in hand something that turns (a decoration)? */
  private turnable(): boolean {
    return !!this.bot && (!!decorType(this.hud.currentTool) || !!furnitureType(this.hud.currentTool)); // #875: and a piece of furniture being moved
  }

  /** E19.2: a quarter turn of the decoration in hand (wheel, + / -, or the pad's bumpers). */
  private turnBuild(step: number) {
    if (!this.turnable() || this.cinematic || this.hud.modalOpen) return;
    const wk = this.wallKind();
    if (wk) {
      // #854: a wall piece doesn't turn: the turn keys move it between the wall's low spot and its high one
      if (WALL_PIECE[wk].window) return;
      this.wallHigh = !this.wallHigh;
      this.buildKey = '';
      this.sfx.click();
      return;
    }
    this.buildRot = (this.buildRot + (step > 0 ? 1 : 3)) % 4;
    this.buildKey = '';
    this.sfx.click();
  }

  /** Bloombot: hold the camera at the close view's distance (E19.2: building no longer pulls it back). */
  private updateBotZoom() {
    const b = this.bot;
    if (!b || this.cinematic || this.resting?.active) return; // E23.2.3: sitting keeps its calm, wider view
    if (this.overviewOn && b.speed > 0.05) this.overviewOn = false; // walking leaves the overview
    if (this.overviewOn || !b.following) return; // the overview, or a camera-only fly-to, keeps its own zoom
    // E21.22: the chosen step; on a rooftop the view eases out to the far step
    const want = b.pose.roofId !== GROUND ? EXPLORE.zoomSteps[2] : EXPLORE.zoomSteps[this.zoomStep];
    if (Math.abs(this.camera.zoomTarget - want) > 1e-3) this.camera.zoomTo(want);
  }

  /** Bloombot (G.3): M or the View button: out to the city overview, and back to the close view. */
  private toggleOverview() {
    const c = this.camera;
    const out = !this.overviewOn;
    this.overviewOn = out;
    const t = this.bot ? this.bot.world() : [c.target.x, 0, c.target.z];
    c.glide(t[0], this.sim.areas.map.gen === ISLAND_GEN ? t[1] : 0, t[2], out ? c.minZoom : EXPLORE.zoomSteps[this.zoomStep]);
    if (!out && this.bot) this.bot.following = true;
  }

  /** E20.2 (#285): an action's key or pad button as plain text, as the player last used them. */
  private hudKey(a: Action): string {
    const st = this.glyphs.style;
    return st !== 'keys' ? padName(st, this.bindings.pad[a]) || '—' : keyLabel(this.bindings.keys[a][0] ?? '');
  }

  /** Every key for an action ("Left mouse or Space"), or its pad button. */
  private hudKeys(a: Action): string {
    const st = this.glyphs.style;
    if (st !== 'keys') return padName(st, this.bindings.pad[a]) || '—';
    const ks = [...new Set(this.bindings.keys[a].map(keyLabel))];
    return ks.length ? ks.slice(0, 2).join(' or ') : '—';
  }

  /** A key or button name for hints: the pointer's "Click", or bloombot's key / pad button. */
  private press(key: 'E' | 'Q', bot = this.previewFromBot): string {
    if (!bot) return 'Select'; // the internal cursor path (bots, dev tools)
    const a: Action = key === 'E' ? (this.building() && this.bot?.lastInput === 'pad' ? 'place' : 'pulse') : 'interact';
    if (this.glyphs.style !== 'keys') return `<kbd>${esc(this.hudKey(a))}</kbd>`;
    return `<kbd>${keyLabel(this.bindings.keys[a][0] ?? '')}</kbd>`;
  }

  /** The tile in front of bloombot as a pick. */
  private frontPick(): Pick | undefined {
    const b = this.bot;
    if (!b) return undefined;
    const f = b.front();
    const tile = this.sim.grid.get(b.pose.roofId, f.x, f.z);
    if (!tile) return undefined;
    return { roofId: b.pose.roofId, fx: f.x + 0.5, fz: f.z + 0.5, tile };
  }

  /** Where a tile is on screen (CSS pixels), for tooltips and fails anchored to it. */
  private botTileScreen(t: TileData): { x: number; y: number } {
    const v = this.camera.toScreen(this.tileVec(t, SLAB_TOP + 0.6));
    return { x: v.x, y: v.y };
  }

  private botAnim(r: ActResult) {
    const v = this.bot?.visuals;
    if (!v) return;
    if (r === 'pulse') {
      v.play('pulse');
      this.drones.companionReact('pulse');
      // VFX 1: the pulse's ring of light is drawn when it fires (pulse.fired, mega.released), all the way round Bloombot
    }
    else if (r === 'build') v.play('assemble');
    else if (r === 'select' || r === 'wake') v.play('interact');
  }

  /**
   * E23.6.4: a machine's panel opened from the keyboard takes the focus, so the arrows and Enter reach its choices (a
   * hub's roles, an Assembler's recipe) as the d-pad and A do; Esc closes it and the arrows walk again.
   */
  private focusPanelForKeys() {
    if (this.bot?.lastInput === 'pad') return;
    // the panel draws with the HUD's next update: try for a few frames until its first control takes the focus
    let tries = 10;
    const go = () => {
      const el = document.querySelector('#inspect.open');
      if (el?.contains(document.activeElement)) return;
      if (el?.querySelector('button:not([disabled])')) this.padFocus?.button(13);
      else if (--tries > 0) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }

  /** Bloombot (G.4): E / A: the current tool on the tile in front (Inspect pulses; build tools build). */
  private botAct() {
    if (!this.bot || this.cinematic || this.paused || this.hud.modalOpen || this.bot.visuals.busy === 'assemble') return;
    if (this.oc && !this.building() && this.oc.pulse(this.bot.front())) return; // E21.8: a pulse stirs a sleeping Keeper
    // #875: in the house, Pulse at a piece of furniture picks it up to move it
    const piece = !this.building() ? this.pieceInFront() : undefined;
    if (piece && this.sim.house.movable(piece)) return this.pickUpFurniture(piece);
    if (this.actOnWall()) return; // #854: a wall aimed at in the build view
    const aim = this.building() ? this.buildAim() : undefined; // E19.2: build mode acts where the hologram is
    const p = aim ? aim.p : this.frontPick();
    if (!p || !p.tile) return;
    if (aim && p.roofId === this.bot.pose.roofId && !this.bot.walking) this.bot.faceToward(p.fx, p.fz); // turns to build (#670: smoothly)
    this.bot.following = true;
    const tool = this.hud.currentTool === 'inspect' ? 'pulse' : this.hud.currentTool;
    const sc = aim ?? this.botTileScreen(p.tile);
    const r = this.actAt(p, sc.x, sc.y, tool, false);
    this.botAnim(r);
    if (r === 'select') this.focusPanelForKeys();
    this.botPreviewKey = '';
    this.buildKey = '';
  }

  private megaHold?: { input: string | number; tile: TileData; targets: MegaTarget[]; elapsed: number; shown: number; radius: number };
  /** VFX 1: the Mega Pulse being released: its ground (for its burst), and when it burst */
  private megaFx?: { radius: number; targets: MegaTarget[] };
  /** VFX 1: the Mega Pulse's wave across the ground, while its chain heals it (each tile washes green as it passes) */
  private megaWave?: { cx: number; cz: number; R: number; seconds: number; t0: number };
  private megaBurstAt = -1;

  /** VFX 1: a Mega Pulse goes off all round Bloombot, from the tile it stands on (or the one in front, if not that). */
  private megaAim(): TileData | undefined {
    if (!this.bot || this.building() || this.overviewOn || this.paused || this.panelOpen() || this.hud.modalOpen || this.cinematic || this.photo.active || this.resting?.active || this.bot.visuals.busy === 'assemble') return;
    const p = this.bot.pose;
    const here = this.sim.grid.get(p.roofId, Math.floor(p.x), Math.floor(p.z));
    for (const tile of [here, this.frontPick()?.tile]) if (tile && !tile.occupantId && this.sim.restoration.checkPulse(tile, true).ok) return tile;
  }

  private beginMegaHold(input: string | number): boolean {
    if (this.megaHold) return true;
    const rest = this.sim.restoration;
    if (!rest.megaReady() || !rest.pulseReady()) return false;
    const tile = this.megaAim();
    if (!tile) return false;
    const targets = rest.megaTargets(tile);
    if (!targets.length) return false;
    this.overlays.hideFrame();
    this.overlays.hideRadius();
    const [ox, , oz] = this.sim.grid.tileWorld(tile);
    const radius = Math.max(1.5, ...targets.map(({ tile: t }) => { const [x, , z] = this.sim.grid.tileWorld(t); return Math.hypot(x - ox, z - oz); }));
    this.megaHold = { input, tile, targets, elapsed: 0, shown: -1, radius };
    return true;
  }

  private clearMegaHold() {
    if (!this.megaHold) return;
    this.megaHold = undefined;
    this.overlays.megaCharge = 0;
    this.overlays.hideRadius();
    this.botPreviewKey = '';
    this.bot?.visuals.floatTo(0, LOOK.pulseFx.mega.settle);
  }

  /**
   * VFX 1: where a pulse on `t` comes from: Bloombot's feet and the point the power gathers at (its palms; its middle
   * for a Mega Pulse), when it is the one pulsing; else the tile itself (a pulse from the cursor).
   */
  /**
   * VFX 1: the ground a pulse heals, as its effects see it: the middle of all its tiles (on the ground), how far out
   * its furthest corner is, and whether a world point is on one of them.
   */
  private pulseArea(tiles: TileData[]): { centre: pc.Vec3; R: number; inside: (x: number, z: number) => boolean } {
    const at = tiles.map((nb) => this.sim.grid.tileWorld(nb));
    const mx = at.reduce((a, w) => a + w[0], 0) / at.length;
    const mz = at.reduce((a, w) => a + w[2], 0) / at.length;
    const R = Math.max(...at.map(([x, , z]) => Math.hypot(Math.abs(x - mx) + 0.5, Math.abs(z - mz) + 0.5)));
    const cells = new Set(at.map(([x, , z]) => `${Math.floor(x)},${Math.floor(z)}`));
    const inside = (x: number, z: number) => cells.has(`${Math.floor(x)},${Math.floor(z)}`);
    const y = this.vfx.groundAt?.(mx, mz) ?? this.tileVec(tiles[0]).y;
    return { centre: new pc.Vec3(mx, y + 0.02, mz), R, inside };
  }

  private pulseOrigin(t: TileData, middle = false): { feet: pc.Vec3; core: pc.Vec3 } {
    const b = this.bot;
    const [tx, , tz] = this.sim.grid.tileWorld(t);
    if (b && b.pose.roofId === t.roofId) {
      const v = b.visuals;
      const p = v.root.getPosition();
      if (Math.hypot(p.x - tx, p.z - tz) < 2.5) {
        const feet = new pc.Vec3(p.x, p.y - v.levitate + 0.02, p.z);
        return { feet, core: middle ? new pc.Vec3(p.x, p.y + 0.55, p.z) : v.palmWorld(new pc.Vec3()) };
      }
    }
    const feet = this.tileVec(t, SLAB_TOP + pavingOverlayLift(this.sim.grid, t) + 0.02);
    return { feet, core: new pc.Vec3(feet.x, feet.y + 0.6, feet.z) };
  }

  private endMegaHold(input: string | number) {
    const h = this.megaHold;
    if (!h || h.input !== input) return;
    this.clearMegaHold();
    if (this.megaAim()?.id === h.tile.id) this.botAct();
  }

  private updateMegaHold(): boolean {
    const h = this.megaHold;
    if (!h) return false;
    if (this.megaAim()?.id !== h.tile.id || !this.sim.restoration.megaReady()) {
      this.clearMegaHold();
      return false;
    }
    if (typeof h.input === 'number') {
      const button = h.input;
      const pads = [...readGamepads()].filter((pad) => pad?.connected);
      if (!pads.length) this.clearMegaHold();
      else if (!pads.some((pad) => pad?.buttons[button]?.pressed)) this.endMegaHold(button);
      if (!this.megaHold) return false;
    }
    h.elapsed += this.frameDt;
    const progress = Math.min(1, h.elapsed / TUNING.mega.holdSeconds);
    if (progress >= 1) {
      this.clearMegaHold();
      this.megaFx = { radius: h.radius, targets: h.targets };
      if (this.sim.restoration.playerPulse(h.tile.id, h.targets)) this.botAnim('pulse');
      this.megaFx = undefined;
      return false;
    }
    this.overlays.megaCharge = progress;
    // VFX 1: the power builds: Bloombot lifts off the ground, rings spin round it and light streams in to it
    const M = LOOK.pulseFx.mega;
    this.bot!.visuals.floatTo(M.lift * (1 - Math.pow(1 - progress, 2)) * (this.settings.reducedMotion ? 0.4 : 1));
    const { feet, core } = this.pulseOrigin(h.tile, true);
    this.vfx.megaCharge(feet, core, h.radius, progress, this.frameDt);
    if (progress > 0.6 && !this.settings.reducedMotion) this.camera.shake(0.004 + 0.012 * (progress - 0.6));
    // Leave the entire footprint lit briefly before firing.
    const count = Math.max(1, Math.ceil(Math.min(1, progress / 0.9) * h.targets.length));
    if (count !== h.shown) {
      h.shown = count;
      // VFX 1: one outline round the ground it will heal, growing out as the power builds (not a frame on every tile)
      this.overlays.showOutline(h.targets.slice(0, count).map(({ tile }) => tile), 'mega');
    }
    this.hud.prompt.show({ glyph: this.glyph('pulse'), text: 'for Mega Pulse', hold: true, progress });
    return true;
  }

  /**
   * E22.2 (#339): Interact acts on the one target the prompt names (Interact.ts chooses it by the epic's priority,
   * nearest first). A refused action says why; a hold starts the ring instead (unless holds are single presses).
   */
  private botInteract() {
    const b = this.bot;
    if (!b || this.cinematic || this.paused || this.hud.modalOpen) return;
    const t = this.interactTarget();
    if (!t) return;
    if (t.refused) {
      const sc = t.at ? this.botTileScreen(t.at) : undefined;
      this.hud.showFail(t.refused, sc?.x, sc?.y);
      return;
    }
    const holdsOn = this.settings.holdToAct !== false;
    const hold = holdFor(t, holdsOn);
    // keep Interact down and the next hold starts as this one finishes (scrap, greens, fruit, …)
    this.holdRepeat = holdsOn && (hold > 0 || !!t.ocHold);
    if (hold) {
      this.holding = { id: t.id, began: performance.now(), t: 0, need: hold };
      return;
    }
    t.run();
    // #628: Bloombot acts out what it did (a hold has already started its own act)
    const act = actForVerb(t.verb);
    if (act) b.visuals.startAct(act);
  }

  /** E22.2: a hold under way (Interact kept down on the same target until `need` seconds pass). */
  private holding?: { id: string; began: number; t: number; need: number };
  /** keys held down right now (for holds) */
  private heldKeys = new Set<string>();

  /** Is Interact still held (a key, or the pad button)? */
  private interactHeld(): boolean {
    if (this.bindings.keys.interact.some((k) => this.heldKeys.has(k))) return true;
    const btn = this.bindings.pad.interact;
    if (btn === undefined) return false;
    const pads = readGamepads();
    return [...pads].some((p) => p?.connected && p.buttons[btn]?.pressed);
  }

  /** Set when Interact started a hold: while it stays down, the next hold starts once this one ends. */
  private holdRepeat = false;

  /** Holding Interact keeps collecting: a finished hold is followed by the next one on whatever is in front. */
  private repeatHold(target: InteractTarget | undefined) {
    if (!this.holdRepeat) return;
    if (!this.interactHeld() || this.paused || this.settings.holdToAct === false) {
      this.holdRepeat = false;
      return;
    }
    if (this.holding || this.oc?.holdProgress() !== undefined || this.oc?.busy) return; // one still running
    if (!target || target.refused || !(holdFor(target, true) || target.ocHold)) return; // nothing to hold for yet
    this.botInteract();
  }

  private cancelInteraction() {
    this.holding = undefined;
    this.holdRepeat = false;
    this.oc?.cancelHold();
  }

  private updateHold(target: InteractTarget | undefined, releasedAt?: number) {
    if (releasedAt === undefined) this.repeatHold(target);
    const h = this.holding;
    if (!h) return;
    if (!target || target.id !== h.id || (releasedAt === undefined && !this.interactHeld()) || this.paused || document.hidden) {
      this.holding = undefined;
      return;
    }
    h.t = Math.max(0, (releasedAt ?? performance.now()) - h.began) / 1000;
    if (releasedAt !== undefined) this.holding = undefined;
    if (h.t >= h.need) {
      this.holding = undefined;
      target.run();
    }
  }

  /**
   * E22.2: everything Interact could act on now: a Lucky Cat within reach, the fog gate or rooftop lift ahead,
   * and what stands on the tile in front (or aimed at, in build mode): a landmark, a machine, a decoration, a plot.
   * E21 adds its kinds (Keepers, salvage, caches, doors, storage) here.
   */
  private interactCandidates(): InteractTarget[] {
    const b = this.bot;
    if (!b) return [];
    const out: InteractTarget[] = [];
    const [wx, , wz] = b.world();
    for (const id of this.cat.ids()) {
      const v = this.cat.targetWorld(id);
      if (!v) continue;
      const d = Math.hypot(v.x - wx, v.z - wz);
      if (d >= BOT_REACH + 0.6) continue;
      // in front of bloombot (within 70° of its facing, or right beside it): never a cat behind it
      if (d > 0.5 && (Math.sin(b.pose.facing) * (v.x - wx) + Math.cos(b.pose.facing) * (v.z - wz)) / d < Math.cos((70 * Math.PI) / 180)) continue;
      // E23.12.3 (#530): before the first find, bloombot only offers to say hello to a cat the player can see
      if (!this.sim.cat.known && !this.catVisible(id)) continue;
      out.push({
        kind: 'cat', id: `cat:${id}`, verb: 'Say hello', name: '', distance: d,
        run: () => {
          b.turnTo(Math.atan2(v.x - wx, v.z - wz));
          this.sim.cat.claim(id);
          b.visuals.play('cheer');
        },
      });
    }
    const f = b.front();
    const front = this.sim.grid.get(b.pose.roofId, f.x, f.z);
    const fd = Math.hypot(f.x + 0.5 - b.pose.x, f.z + 0.5 - b.pose.z);
    if (this.oc) out.push(...fountainFirst(this.oldCityCandidates(f, front, fd), this.sim.fountain.canGive()));
    // Facing a sealed area's fog: nothing is bought (E23.1.5). Its gate opens by pruning, repairing or waking, and
    // the prompt says what is in the way.
    const sealed = this.sealedAhead();
    if (sealed) {
      if (!out.some((c) => c.kind === 'gate'))
        out.push({ kind: 'gate', id: `seal:${sealed}`, verb: 'Look at', name: 'the hedge', distance: fd, at: front, refused: this.sim.areas.sealText(sealed).replace(/<[^>]*>/g, ''), run: () => {} });
    }
    // #989: the old drone asleep on its lamp: its prompt reaches all round the lamp (as the fountain's does round the
    // basin), so wherever Show me where's trail ends beside the lamp, Interact wakes the drone. Its lamp stands by the
    // house's door, so a door Bloombot is facing keeps its own prompt (go inside, the radio, the maker's note on it):
    // the reach round the lamp gives way to it, unless the goal card is sending the player to the drone (its trail
    // ends by the door). Facing the lamp itself always wakes the drone (the lamp's own candidate).
    let lamp = this.building() ? undefined : this.sim.drones.nearSleepingLamp(b.pose);
    if (lamp && out.some((c) => c.kind === 'door') && !this.cardSendsToDrone()) lamp = undefined;
    if (lamp) {
      const m = lamp.machine;
      out.push({
        kind: SLEEPING_DRONE_KIND, id: `m:${m.id}`, verb: 'Wake', name: 'the old drone', distance: lamp.distance, at: this.sim.grid.get(m.roofId, m.x, m.z),
        frame: { roofId: m.roofId, x: m.x, z: m.z, size: m.size },
        run: () => {
          b.turnTo(Math.atan2(m.x + m.size / 2 - b.pose.x, m.z + m.size / 2 - b.pose.z));
          this.wakeOldDrone();
        },
      });
    }
    const lift = this.liftAhead();
    if (lift) {
      const up = lift.up;
      out.push({
        kind: 'gate', id: `lift:${up?.id ?? 'down'}`, verb: up ? 'Ride up' : 'Ride down', name: up ? 'to the rooftop' : 'to the street', distance: fd, at: front,
        refused: up && (up.preview || !this.sim.grid.isPlayable(up.id)) ? this.lockedReason(up.id) : undefined,
        run: () => this.rideLift(lift),
      });
    }
    // #854: a piece on a wall: the one aimed at while building, else the one on the wall Bloombot faces
    const wp = this.building() ? this.wallAimedPiece() : this.wallPieceFaced();
    if (wp && !this.wallProblemFar(wp)) {
      const nm = DECOR_OPTION[wp.kind]?.name.toLowerCase() ?? 'piece';
      const c: (typeof out)[number] = { kind: 'decoration', id: `wall:${wp.key}`, verb: 'Pick up', name: `the ${nm}`, distance: 0.4, at: front, run: () => this.botAnim(this.pickUpWall(wp)) };
      // building, the piece aimed at on the wall is the one target (the floor under the pointer is behind it)
      if (this.building()) return [c];
      out.push(c);
    }
    const aim = this.building() ? this.buildAim() : undefined;
    const p = aim ? aim.p : this.frontPick();
    if (!p?.tile) return out;
    const tile = p.tile;
    const sc = () => aim ?? this.botTileScreen(tile);
    const dist = Math.hypot(tile.x + 0.5 - b.pose.x, tile.z + 0.5 - b.pose.z);
    const occ = this.sim.occupant(tile);
    const dec = this.cozy.decorOf(tile.occupantId);
    if (this.resting && !aim) out.push(...this.resting.candidates(tile, dist)); // E23.2.3: benches and chargers
    // E23.2.2.3: a buried find the ripple revealed: dig it up
    const buried = !aim && tile.roofId === GROUND ? this.sim.buried.known(tile.x, tile.z) : undefined;
    if (buried) {
      const room = this.sim.inventory.room(buried.material) > 0;
      out.push({
        kind: 'cache', id: buried.id, verb: 'Dig up', name: `buried ${MATERIALS[buried.material].name}`, distance: dist, at: tile,
        refused: room ? undefined : 'Backpack full',
        run: () => {
          if (this.sim.buried.dig(tile.x, tile.z) > 0) this.bot?.visuals.play('interact');
        },
      });
    }
    if (dec) {
      out.push({
        kind: 'decoration', id: `decor:${tile.occupantId}`, verb: 'Pick up', name: DECOR_OPTION[dec.kind]?.name ?? 'the decoration', distance: dist, at: tile,
        run: () => this.botAnim(this.removeDecorAt(p, sc().x, sc().y, true)),
      });
    } else if (occ && this.sim.drones.oldAsleep && occ.id === this.sim.drones.oldHomeId()) {
      // the old drone sleeps on this lamp in a new garden: Interact wakes it (#989: its all-round prompt above, unless
      // building, when the lamp aimed at still wakes it)
      if (!out.some((c) => c.id === `m:${occ.id}`)) out.push({ kind: SLEEPING_DRONE_KIND, id: `m:${occ.id}`, verb: 'Wake', name: 'the old drone', distance: dist, at: tile, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run: () => this.wakeOldDrone() });
    } else if (occ && !out.some((c) => c.id.endsWith(`:${occ.id}`))) {
      const area = occ.type === 'core' ? this.sim.areas.areaOf(occ) : undefined;
      const lmName = area === PARK ? 'the fountain' : area ? this.sim.areas.info(area).landmarkName : undefined;
      const ready = occ.type === 'core' && this.landmarkReady(occ);
      const tripped = this.sim.power.isTripped(occ); // E23.3: lightning tripped this pole; one press resets it
      out.push({
        kind: lmName ? 'landmark' : 'machine', id: `m:${occ.id}`, verb: ready ? 'Wake' : tripped ? 'Reset' : 'Look at', name: lmName ?? machineName(occ), distance: dist, at: tile,
        frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size },
        run: () => {
          if (this.sim.power.reset(occ)) return b.visuals.play('interact');
          const r = this.actAt(p, sc().x, sc().y, 'inspect', false);
          this.botAnim(r);
          if (r === 'select') this.focusPanelForKeys();
        },
      });
    } else {
      const plot = this.openablePlot(p.roofId, tile.x, tile.z);
      if (plot)
        out.push({
          kind: 'plot', id: `plot:${p.roofId}:${plot.x},${plot.z}`, verb: 'Choose what grows on', name: 'this plot', distance: dist, at: tile,
          frame: { roofId: p.roofId, x: plot.x, z: plot.z, size: plot.size },
          run: () => {
            this.select(undefined);
            b.visuals.play('interact');
            this.openPlotPicker(plot);
          },
        });
    }
    return out;
  }

  /**
   * E21 through E22.2's one prompt: a salvage pile, a Keeper, a lookout, a gate, the fountain, a sleeping landmark
   * or the store in front of bloombot. The Old City controller acts on them (and runs their holds).
   */
  private oldCityCandidates(f: { x: number; z: number }, front: TileData | undefined, fd: number): InteractTarget[] {
    const s = this.sim;
    const oc = this.oc!;
    const b = this.bot!;
    if (s.house.isInside(b.pose.roofId)) return this.houseInsideCandidates(f, fd); // #782
    if (b.pose.roofId !== GROUND) return [];
    const occ = front ? s.occupant(front) : undefined;
    const run = () => void oc.interact(f, occ);
    const out: InteractTarget[] = [];
    // E23.7.1.3: a night find in front (glowing seeds, something glinting), and the house's bed from dusk
    const nf = s.nightFinds.at(f.x, f.z);
    if (nf) {
      const g = NIGHT_FIND_GIVES[nf.kind];
      out.push({ kind: 'salvage', id: `night:${nf.id}`, verb: g.verb, name: g.name, distance: fd, at: front, refused: s.nightFinds.problem(nf.id), run: () => void s.nightFinds.take(nf.id) });
    }
    // #782: the house. Its door (the cell before it, or the wall behind it): go inside, once it has been mended. Its
    // walls: see and bring what its next level needs (before it is mended, the door does that too).
    const sh = PARK_SET.shed;
    const hs = s.house;
    const atDoor = (f.x === sh.door[0] && f.z === sh.door[1]) || (f.x === sh.door[0] && f.z === sh.door[1] - 1);
    const wall = f.x >= sh.x && f.x < sh.x + sh.size && f.z >= sh.z && f.z < sh.z + sh.size;
    const houseName = hs.current() ? `the ${hs.current()!.name.toLowerCase()}` : 'the house';
    // #984: his note on the ruined shed's door (V33): read first, from the door or any wall, until the shed is mended
    if (!hs.hasInside() && (wall || atDoor) && !s.journal.noteFound('shed'))
      out.push({ kind: 'door', id: 'note:shed', verb: 'Read', name: 'the note on the shed door', distance: fd, at: front, frame: { roofId: GROUND, x: sh.x, z: sh.z, size: sh.size }, run: () => this.readNote('shed') });
    else if (hs.hasInside() && atDoor) out.push({ kind: 'door', id: 'house:enter', verb: 'Go inside', name: houseName, distance: fd, at: front, run: () => this.enterHouse() });
    else if (hs.next() && (wall || (atDoor && !hs.hasInside() && f.z !== sh.door[1])))
      out.push({ kind: 'door', id: 'house:grow', verb: hs.hasInside() ? 'Grow' : 'Mend', name: houseName, distance: fd, at: front, frame: { roofId: GROUND, x: sh.x, z: sh.z, size: sh.size }, run: () => oc.openHouse() });
    // #783: the workbench stands outside beside the house from the start: walk up to it and Interact opens crafting.
    // The house is a home only (its radio by day, its bed from dusk).
    // #984: his note is pinned to the workbench: the first press reads it (V32), and the bench is used from then on
    if (s.bench.isAt(GROUND, f.x, f.z) && !s.journal.noteFound('workbench'))
      out.push({ kind: 'machine', id: 'craft:bench', verb: 'Read', name: 'the note on the workbench', distance: fd, at: front, frame: { roofId: GROUND, x: f.x, z: f.z, size: 1 }, run: () => this.readNote('workbench') });
    else if (s.bench.isAt(GROUND, f.x, f.z))
      out.push({
        kind: 'machine', id: 'craft:bench', verb: 'Use', name: 'the workbench', distance: fd, at: front, frame: { roofId: GROUND, x: f.x, z: f.z, size: 1 },
        run: () => {
          this.oc?.panel.close();
          this.hud.craft.open();
          this.syncPanelPause();
        },
      });
    // the house: its radio's forecast by day, its bed from dusk
    // (#782: once the house is mended they are inside it: its bed and its radio)
    if (!hs.hasInside() && this.atHouse(f) && !s.clock.canSleep()) out.push({ kind: 'door', id: 'house:radio', verb: 'Listen to', name: 'the radio', distance: fd, at: front, run: () => this.listenToRadio() });
    if (!hs.hasInside() && this.atHouse(f) && s.clock.canSleep()) out.push({ kind: 'door', id: 'house:sleep', verb: 'Sleep', name: 'until morning', distance: fd, at: front, run: () => this.sleep() });
    const pile = s.salvage.pileAt(f.x, f.z);
    if (pile) out.push({ kind: 'salvage', id: `pile:${pile.id}`, verb: pile.dig ? 'Dig' : 'Salvage', name: pile.model === 'crate' ? 'crate' : MATERIALS[pile.material].name, distance: fd, at: front, ocHold: s.upgrades.salvageHold, refused: s.salvage.problem(pile.id), run });
    const keeper = s.keepers.at(f.x, f.z);
    if (keeper && s.keepers.visible(keeper.id)) {
      const trade = keeper.id === 'tally' && s.landmarks.canTrade();
      const gift = !trade && keeper.id !== 'tide' && s.keepers.giftFor(keeper.id);
      // #985 (script section 4, audit 9): until a Keeper is woken, its prompt never names it
      const asleep = s.keepers.step(keeper.id) === 'asleep';
      const verb = asleep ? 'Look at' : trade ? 'Trade with' : gift ? 'Give a gift to' : 'Talk to';
      const name = asleep ? 'the sleeping robot' : gift ? `${keeper.name} · 1 ${giftLabel(gift).name}` : keeper.name;
      out.push({ kind: 'keeper', id: `keeper:${keeper.id}`, verb, name, distance: fd, at: front, run });
    }
    const page = s.journal.pageAt(f.x, f.z);
    if (page) out.push({ kind: 'cache', id: `page:${page}`, verb: 'Read', name: s.journal.found(page) ? 'the page again' : 'the page', distance: fd, at: front, run });
    const sp = setPieceAt(f.x, f.z);
    if (sp?.kind === 'lookout') out.push({ kind: 'gate', id: `lookout:${sp.id}`, verb: 'Look out', name: '', distance: fd, at: front, run });
    // #787: a region's works: while dark, the prompt says what's wrong and what to build where; running, what it does now
    if (sp?.kind === 'works' && s.areas.fog(sp.works.region) !== 'hidden') {
      const w = sp.works;
      const why = s.works.problem(w.region);
      out.push({ kind: 'gate', id: `works:${w.region}`, verb: 'Look at', name: w.name, distance: fd, at: front, refused: why, run: () => this.hud.toast(`${w.running}<small>${w.then}</small>`, '', 4) });
    }
    const gate = s.gates.gateAt(f.x, f.z);
    if (gate) out.push({ kind: 'gate', id: `gate:${gate.id}`, verb: gate.kind === 'hedge' ? 'Prune' : 'Repair', name: gate.kind === 'hedge' ? 'the hedge' : '', distance: fd, at: front, ocHold: gate.kind === 'hedge' ? s.upgrades.pruneHold : undefined, refused: s.gates.problem(gate), run });
    // E25 (#626): a sealed vault (the pry bar), a stash, and the trips the level II moves take (over the sea, up a wall)
    const vault = s.moves.vaultAt(f.x, f.z);
    if (vault) out.push({ kind: 'gate', id: `vault:${vault.id}`, verb: 'Pry open', name: 'the vault door', distance: fd, at: front, ocHold: s.upgrades.vaultHold, refused: s.moves.vaultProblem(vault), run });
    const stash = s.moves.stashAt(f.x, f.z);
    if (stash) out.push({ kind: 'cache', id: `stash:${stash.id}`, verb: 'Open', name: 'the stash', distance: fd, at: front, run });
    // #981: a buried box under its mound: dig it up (a held press, like a rubble pile)
    const box = s.moves.boxAt(f.x, f.z);
    if (box) out.push({ kind: 'cache', id: `box:${box.id}`, verb: 'Dig up', name: 'the buried box', distance: fd, at: front, ocHold: s.upgrades.salvageHold, run });
    const trip = oc.tripAhead(f);
    if (trip) out.push({ kind: 'gate', id: `trip:${trip.id}`, verb: trip.verb, name: trip.name, distance: fd, at: front, refused: s.moves.tripProblem(trip), run: () => oc.takeTrip(trip, f) });
    // #958: the fountain's prompt reaches all round it (within FOUNTAIN_REACH of its footprint), whichever way Bloombot
    // faces; "Bring things to" while there is something to hand in, "Look at" (its panel says what it wants) otherwise
    const fountain = s.fountain.near(b.pose);
    // #984: before it wakes, his tag hangs on the fountain's rim: the first press reads it (script section 4, V30)
    if (fountain && s.fountain.tier === 0 && !s.journal.noteFound('fountain')) {
      const m = fountain.machine;
      out.push({
        kind: 'landmark', id: `fountain:${m.id}`, verb: 'Read', name: 'the tag on the fountain', distance: fountain.distance, at: front,
        frame: { roofId: m.roofId, x: m.x, z: m.z, size: m.size },
        run: () => {
          b.turnTo(Math.atan2(m.x + m.size / 2 - b.pose.x, m.z + m.size / 2 - b.pose.z));
          this.readNote('fountain');
        },
      });
    } else if (fountain) {
      const m = fountain.machine;
      out.push({
        kind: 'landmark', id: `fountain:${m.id}`, verb: s.fountain.canGive() ? 'Bring things to' : 'Look at', name: 'the fountain', distance: fountain.distance, at: front,
        frame: { roofId: m.roofId, x: m.x, z: m.z, size: m.size },
        run: () => {
          b.turnTo(Math.atan2(m.x + m.size / 2 - b.pose.x, m.z + m.size / 2 - b.pose.z));
          oc.openFountain();
        },
      });
    }
    if (occ?.type === 'core' && s.areas.areaOf(occ) !== PARK) {
      const r = s.landmarks.regionAt(occ.x, occ.z);
      if (r && s.areas.fog(r.id) !== 'cleared') out.push({ kind: 'landmark', id: `lm:${occ.id}`, verb: 'Wake', name: `the ${r.landmark.name}`, distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run });
      else if (s.inventory.accessPoints().some((p) => p.x === occ.x && p.z === occ.z && p.roofId === occ.roofId)) out.push({ kind: 'storage', id: `store:${occ.id}`, verb: 'Open', name: 'the store', distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run });
    } else if (occ?.type === 'chest') out.push({ kind: 'storage', id: `chest:${occ.id}`, verb: 'Open', name: 'the chest', distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run });
    // E23.5.2: a planter: Harvest when ripe, otherwise Plant in or Tend it
    if (occ?.type === 'planter') {
      const lk = s.farm.look(occ);
      out.push({ kind: 'machine', id: `planter:${occ.id}`, verb: lk.ripe ? 'Harvest' : lk.crop ? 'Tend' : 'Plant in', name: lk.ripe ? CROPS[lk.crop!].name : 'the planter', distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run: () => oc.planter(occ) });
    }
    // #918: a square of laid farm soil grows food like a planter: Plant in it, Tend it, Harvest it
    const soil = !occ ? s.farm.soilBed(f.x, f.z) : undefined;
    if (soil) {
      const lk = s.farm.look(soil);
      out.push({ kind: 'machine', id: `planter:${soil.id}`, verb: lk.ripe ? 'Harvest' : lk.crop ? 'Tend' : 'Plant in', name: lk.ripe ? CROPS[lk.crop!].name : 'the soil', distance: fd, at: front, frame: { roofId: GROUND, x: soil.x, z: soil.z, size: 1 }, run: () => oc.planter(soil) });
    }
    // E23.5.3: the compost bin and the Bio Digester open their panels
    if (occ?.type === 'compostBin') out.push({ kind: 'machine', id: `bin:${occ.id}`, verb: 'Open', name: 'the compost bin', distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run: () => oc.compostBin(occ) });
    if (occ?.type === 'bioDigester') out.push({ kind: 'machine', id: `dig:${occ.id}`, verb: s.compost.fuel(occ) > 0 ? 'Look at' : 'Feed', name: 'the Bio Digester', distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run: () => oc.digester(occ) });
    // E23.5.4: hives, ponds, fruit trees, logs, worm bins and wildlife homes open their panels
    // #785: a fruit tree with ripe fruit is picked straight off the branches by holding Interact (its panel, for
    // pruning, opens while there's nothing ripe; the prompt says how the fruit is coming along)
    if (occ?.type === 'orchard' && s.farmExtras.fruitReady(occ))
      out.push({ kind: 'machine', id: `fruit:${occ.id}`, verb: 'Pick', name: `the ripe ${FRUITS[s.farmExtras.fruitOf(occ)].plural}`, distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, ocHold: ORCHARD.holdSeconds, run: () => oc.fruitHold(occ) });
    else if (occ && isExtra(occ.type)) {
      const x = s.farmExtras;
      const verb = (occ.type === 'beehive' && (x.st(occ).ready ?? 0) >= 1) || (occ.type === 'mushroomLog' && (x.st(occ).ready ?? 0) >= 1) ? 'Harvest' : 'Look at';
      const how = occ.type === 'orchard' ? `: ${fruitShort(x.fruitOf(occ), x.fruitPhase(occ), x.seasonRule(occ))}` : '';
      out.push({ kind: 'machine', id: `extra:${occ.id}`, verb, name: `the ${MACHINES[occ.type].name}${how}`, distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size }, run: () => oc.extra(occ) });
    }
    // E27.2 (#680): a plant plot in front, ready to work: gather from it or prune it. While it grows back, Interact
    // opens its picker as before (its look shows it was picked or cut back)
    const work = !pile ? s.plotWork.spotFor(front) : undefined;
    const job = work && s.plotWork.workOf(work);
    if (work && job && s.plotWork.regrowsAt(work) === undefined) {
      const verb = job.verb === 'prune' ? 'Prune' : 'Gather';
      out.push({ kind: 'salvage', id: `plotwork:${work.id}`, verb, name: job.what, distance: fd, at: front, frame: { roofId: GROUND, x: work.x, z: work.z, size: work.size }, ocHold: PLOT_WORK_TUNING.holdSeconds[job.verb], refused: s.plotWork.problem(work), run: () => oc.plotHold(work) });
    }
    // E23.5.1: flowered, restored ground in front can be clipped for biomass
    if (!pile && s.gather.canGather(front))
      out.push({ kind: 'salvage', id: `gather:${front.id}`, verb: 'Gather', name: 'Greens', distance: fd, at: front, ocHold: GATHER.holdSeconds, refused: s.gather.problem(front), run: () => oc.gatherHold(front) });
    // E23.6.4: a supply crate opens its own panel (its things, and the courier routes from it)
    if (occ?.type === 'crate')
      out.push({
        kind: 'storage', id: `crate:${occ.id}`, verb: 'Open', name: 'the crate', distance: fd, at: front, frame: { roofId: occ.roofId, x: occ.x, z: occ.z, size: occ.size },
        run: () => {
          this.oc?.panel.close();
          this.hud.crate.open(occ);
          this.syncPanelPause();
        },
      });
    return out;
  }

  private interactTarget(): InteractTarget | undefined {
    return pickTarget(this.interactCandidates());
  }

  /** E22.3: an action's button as a glyph from the set in use (a rebound action shows its new input). */
  private glyph(a: Action): string {
    return actionGlyph(this.bindings, a, this.glyphs.style);
  }

  /** The Turn line's keys: back and forward, only those that are bound (on keys R alone, never a dash for back). */
  private turnGlyph(): string {
    return actionGlyphs(this.bindings, ['rotateBack', 'rotate'], this.glyphs.style);
  }

  /** E22.2: the prompt for this frame: the Interact target (or why not), and Pulse when it also applies. */
  private promptModel(target: InteractTarget | undefined): PromptModel | undefined {
    if (this.resting?.active) return this.resting.prompt();
    const b = this.bot!;
    if (this.building()) return this.buildPrompt();
    const f = b.front();
    const t = this.sim.grid.get(b.pose.roofId, f.x, f.z);
    const chk = t && !t.occupantId ? this.sim.restoration.checkPulse(t) : undefined;
    let pulse: { glyph: string; text: string } | undefined;
    if (t && chk?.ok) {
      let text = t.ground === 'restored' ? 'Nurture' : 'Pulse';
      if (this.sim.decay.wilting(t)) text = 'Tend wilting plants';
      else if (this.sim.decay.thirsty(t)) text = 'Tend thirsty plants';
      pulse = { glyph: this.glyph('pulse'), text };
    }
    if (this.sim.restoration.megaReady() && this.megaAim()) pulse = { glyph: this.glyph('pulse'), text: pulse ? `${pulse.text} · Hold for Mega Pulse` : 'Hold for Mega Pulse' };
    // #875: a piece of the house's furniture in front: Pulse picks it up to move it
    const piece = this.pieceInFront();
    if (piece && this.sim.house.movable(piece)) pulse = { glyph: this.glyph('pulse'), text: `Move ${piece.name}` };
    if (!target) return pulse ? { glyph: pulse.glyph, text: pulse.text } : undefined;
    // Pulse already lets a friend chat without handing over the item in the backpack.
    if (target.id.startsWith('keeper:')) {
      const id = target.id.slice('keeper:'.length);
      // #985 (script section 4): a sleeping robot's prompt says how to stir it, and once stirred, what wakes it
      if (this.sim.keepers.step(id) === 'asleep') pulse = { glyph: '', text: this.sim.keepers.state(id).pulsed ? this.sim.keepers.hint(id) : 'Stand close and press {pulse} to stir them' };
      if (this.sim.keepers.step(id) === 'settled') {
        const offersChoice = id === 'tide' || (id === 'tally' && this.sim.landmarks.canTrade()) || this.sim.keepers.giftFor(id);
        pulse = offersChoice ? { glyph: this.glyph('pulse'), text: 'Chat' } : undefined;
      }
    }
    const hold = holdFor(target, this.settings.holdToAct !== false) || (target.ocHold && this.settings.holdToAct !== false ? target.ocHold : 0);
    const h = this.holding;
    return {
      glyph: this.glyph('interact'),
      text: promptText(target),
      hold: hold > 0,
      progress: h && h.id === target.id ? h.t / h.need : target.ocHold ? (this.oc?.holdProgress() ?? 0) : 0,
      refused: target.refused,
      pulse,
    };
  }

  /**
   * E23.11: the prompt in build mode (Build.dc.html, BuildPad.dc.html): "Build a Solar Panel", "Place the Bench" with
   * "Turn" and the turn buttons under it; aimed at a decoration already placed, "Pick up the Bird bath"; with Remove
   * on, "Remove the Bird bath" (or the machine or pipe there).
   */
  private buildPrompt(): PromptModel | undefined {
    const tool = this.hud.currentTool;
    const glyph = this.glyph(this.glyphs.style !== 'keys' ? 'place' : 'pulse');
    if (this.aimsAtWall(tool)) return this.wallPrompt(glyph);
    const aimP = this.buildAim().p;
    const t = aimP?.tile;
    const dec = t ? this.cozy.decorOf(t.occupantId) : undefined;
    const decName = dec ? (DECOR_OPTION[dec.kind]?.name ?? 'decoration') : undefined;
    if (tool === 'remove' && aimP && t && !dec && !t.occupantId && this.wireAimed(aimP)) return { glyph, text: 'Take the wire down' };
    // #920: edging aimed at with Remove picks up; edging in hand lays (a drag along the edges: a run, or with Fill a bed)
    const lift = tool === 'remove' && aimP ? this.edgeToLift(aimP) : undefined;
    if (lift) return { glyph, text: `Pick up the ${EDGING_WORD[this.sim.edging.get(lift)!.mat]} edging` };
    const et = edgingTool(tool);
    if (et) {
      if (this.drag?.edges?.list.length) return { glyph, text: this.fillOn ? 'Let go to edge the bed' : 'Let go to lay the run' };
      const chips = (buildItem(this.sim, tool)?.cost ?? []).map((c) => ({ text: costWords(c), ok: c.have >= c.need }));
      return { glyph, text: `Lay ${EDGING_WORD[et.mat]} edging`, chips };
    }
    if (tool === 'wire') {
      const chips = (buildItem(this.sim, tool)?.cost ?? []).map((c) => ({ text: costWords(c), ok: c.have >= c.need }));
      return { glyph, text: this.wireFrom ? 'Pick the second end' : 'Pick the first end', chips };
    }
    if (tool === 'remove') {
      const occ = t && !dec ? this.sim.occupant(t) : undefined;
      const lights = occ ? this.sim.lights.onPole(occ) : undefined;
      const name = decName ?? (lights ? (DECOR_OPTION[lights]?.name ?? 'lights') : occ && occ.type !== 'core' && !occ.starter ? machineName(occ) : t && t.roofId === GROUND && !t.occupantId && this.sim.water.pipes.has(t.x, t.z) ? 'pipe' : t && t.roofId === GROUND && !t.occupantId && t.laid ? laidName(this.sim.paths.laidAt(t.x, t.z) ?? 'road').toLowerCase() : undefined);
      return { glyph, text: name ? `Remove the ${name}` : 'Remove' };
    }
    if (this.drag && this.drag.cells.length > 1) return { glyph, text: this.fillOn ? 'Let go to fill the patch' : 'Let go to lay the run' };
    // #875: a piece of furniture in hand: put it here (and turn it); a decoration in hand aimed at a piece picks it up
    const fk = furnitureType(tool);
    const held = fk ? this.sim.house.furniture().find((f) => f.id === fk) : undefined;
    if (held) return { glyph, text: `Put ${held.name} here`, pulse: { glyph: this.turnGlyph(), text: 'Turn' } };
    const aimedPiece = t && this.sim.house.isInside(t.roofId) && !dec ? this.sim.house.furnitureAt(t.x, t.z) : undefined;
    const dk = decorType(tool);
    if (dk && decName) return { glyph, text: `Pick up the ${decName}` };
    if (dk && aimedPiece && this.sim.house.movable(aimedPiece)) return { glyph, text: `Move ${aimedPiece.name}` };
    const name = dk ? DECOR_OPTION[dk]?.name : tool === 'pipe' ? 'pipe' : laidTool(tool) ? laidName(laidOf(tool)).toLowerCase() : machineTool(tool) ? MACHINES[tool].name : undefined;
    if (!name) return undefined;
    const text = dk ? `Place the ${name}` : tool === 'pipe' ? 'Lay a pipe' : laidTool(tool) ? `Lay ${laidOf(tool) === 'road' ? 'a road' : name}` : `Build ${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name}`;
    // a decoration turns: the turn buttons (back, then forward) under it
    const turn = dk ? { glyph: this.turnGlyph(), text: 'Turn' } : undefined;
    // E23.11: the recipe as chips ("2 of 2 Timber": leaf when you have it, clay when short)
    const chips = (buildItem(this.sim, tool)?.cost ?? []).map((c) => ({ text: costWords(c), ok: c.have >= c.need }));
    return { glyph, text, pulse: turn, chips };
  }

  /** E21: what the Old City controller borrows from the game. */
  private oldCityHost() {
    return {
      sim: this.sim,
      hud: this.hud,
      bot: this.bot!,
      bindings: this.bindings,
      game: this,
      onTideWake: () => {
        this.sim.state.tidePhoto = { introPending: true, misses: 0 };
        this.tidePhotoIntroQueued = true;
        this.save();
      },
      talkToTide: (talk: () => void) => {
        const keepers = this.sim.keepers;
        const gift = keepers.giftFor('tide');
        const talkLabel = gift ? `Give Tide 1 ${giftLabel(gift).name}`
          : keepers.step('tide') === 'request1' ? 'About your request' : 'Talk with Tide';
        const firstPhoto = this.sim.state.tidePhoto?.introPending ? () => this.startTidePhotoIntro() : undefined;
        this.tideBook()?.open(talk, talkLabel, firstPhoto);
        this.syncPanelPause();
      },
      // E23.9.1: a page read from its post opens the journal at it
      openPage: (id: string) => {
        // #982: the first read of a page with a scene (the drawing): the scene shows it; read again, the journal opens
        if (this.story?.pageScene(id)) return;
        this.oc?.panel.close();
        this.hud.backpack.openPage(id);
        this.syncPanelPause();
      },
      // E22.6: the store opens as the backpack's Items grid with the store beside it
      openStorage: (title: string) => {
        this.oc?.panel.close();
        this.hud.backpack.open('items', title);
        this.syncPanelPause();
      },
      screenOf: (x: number, z: number) => {
        const t = this.sim.grid.get(this.bot!.pose.roofId, x, z);
        return t ? this.botTileScreen(t) : { x: innerWidth / 2, y: innerHeight / 2 };
      },
      sound: (name: string, material?: string) => {
        if (name === 'tier' || name === 'wake') this.fanfare();
        else if (name === 'deliver') {
          this.sfx.coin();
          this.botSays('delivered');
        }
        else if (name === 'pry' || name === 'prune') this.sfx.stage('crack');
        // a sound per material
        else if (name === 'salvage') this.sfx.stage(({ biomass: 'rustle', scrap: 'thud', seeds: 'rustle', copper: 'hum', timber: 'creak', glass: 'crack', clay: 'thud', stone: 'thud', sand: 'rustle', gears: 'grind', sunstone: 'hum' } as const)[material as 'scrap'] ?? 'thud');
        else this.sfx.click();
      },
      vista: (x: number, z: number, secs: number, done: (seen: string[]) => void) => this.vista(x, z, secs, done),
      keeperScreen: (id: string) => {
        const p = this.keepers?.headWorld(id);
        const s = p && this.camera.onScreen(p, 20);
        return s ? { x: s.x, y: s.y } : undefined;
      },
      markTile: (x: number, z: number) => {
        const t = this.sim.grid.get(GROUND, x, z);
        if (t) this.chunks.markTile(t);
      },
    };
  }

  /** G.13: the rooftop whose building stands on this ground cell. */
  private roofOver(x: number, z: number): LayerData | undefined {
    return this.sim.grid.clusterRoofs.find((l) => x >= l.origin[0] && x < l.origin[0] + l.width && z >= l.origin[2] && z < l.origin[2] + l.depth);
  }

  /**
   * G.13: a lift in front of bloombot: the wall of a building that carries a rooftop (going up), or the edge of
   * the rooftop it stands on (going down).
   */
  private liftAhead(): { up?: LayerData; down?: { x: number; z: number } } | undefined {
    const b = this.bot;
    if (!b) return undefined;
    const f = b.front();
    if (b.pose.roofId === GROUND) {
      const g = this.sim.grid.layer(GROUND)!;
      const roof = this.roofOver(f.x + g.origin[0], f.z + g.origin[2]);
      return roof ? { up: roof } : undefined;
    }
    const r = this.sim.grid.layer(b.pose.roofId)!;
    if (r.cluster && !this.sim.grid.inBounds(r.id, f.x, f.z)) {
      const g = this.sim.grid.layer(GROUND)!;
      return { down: { x: r.origin[0] + f.x - g.origin[0] + 0.5, z: r.origin[2] + f.z - g.origin[2] + 0.5 } };
    }
    return undefined;
  }

  private rideLift(lift: { up?: LayerData; down?: { x: number; z: number } }) {
    const b = this.bot!;
    if (lift.up) {
      const r = lift.up;
      if (r.preview || !this.sim.grid.isPlayable(r.id)) {
        const f = b.front();
        const t = this.sim.grid.get(GROUND, f.x, f.z);
        const sc = t ? this.botTileScreen(t) : { x: innerWidth / 2, y: innerHeight / 2 };
        this.hud.showFail(this.lockedReason(r.id), sc.x, sc.y);
        return;
      }
      const [wx, , wz] = b.world();
      const x = Math.min(r.width - 0.5, Math.max(0.5, wx - r.origin[0]));
      const z = Math.min(r.depth - 0.5, Math.max(0.5, wz - r.origin[2]));
      b.ride(r.id, x, z);
    } else if (lift.down) b.ride(GROUND, lift.down.x, lift.down.z);
    this.sfx.click();
  }

  /** G.17: a wake button sends bloombot to the landmark; it wakes it on arrival (as Q would). */
  private botWake(m: MachineData) {
    const b = this.bot!;
    const go = b.goTo(m.roofId, m.x, m.z, m.size, () => {
      if (!this.landmarkReady(m)) return;
      b.visuals.play('interact');
      this.wakeLandmark(m);
    });
    const area = this.sim.areas.areaOf(m);
    const what = area ? `the ${this.sim.areas.info(area).landmarkName}` : 'it';
    if (go) {
      this.hud.toast(`Bloombot is on its way to wake ${what}`, '', 2.2);
      const [x, y, z] = b.world();
      this.camera.glide(x, y - SLAB_TOP, z, Math.max(this.camera.zoom, BOT_ZOOM * 0.8));
    } else this.hud.toast(m.roofId !== b.pose.roofId ? `Ride the lift up to that rooftop first, then Bloombot can wake ${what}` : "Bloombot can't find a way there yet", '', 3);
  }

  /** #981: the tower roof a click on the overview lands on (on the roof, or on its tower's squares), once it can be reached */
  private towerRoofAt(roofId: string, tile: TileData): LayerData | undefined {
    const g = this.sim.grid;
    const r = g.layer(roofId);
    if (r?.tower) return g.isPlayable(r.id) ? r : undefined;
    const id = roofId === GROUND && tile.prop?.startsWith('tower:') ? tile.prop.slice(6) : undefined;
    const roof = id ? g.clusterRoofs.find((l) => l.tower === id) : undefined;
    return roof && g.isPlayable(roof.id) ? roof : undefined;
  }

  /** G.12: is this landmark awake (its area cleared), so bloombot can travel to it from the overview? */
  private landmarkWoken(m: MachineData): boolean {
    const id = this.sim.areas.areaOf(m);
    return !!id && this.sim.areas.fog(id) === 'cleared';
  }

  /** Bloombot (G.11): from the map's overview only (third person has no cursor): travel, or walk to and act. */
  private botClick(x: number, y: number) {
    const b = this.bot!;
    const catId = this.catHit(x, y);
    if (catId) {
      const v = this.cat.targetWorld(catId) ?? new pc.Vec3(b.world()[0], 0, b.world()[2]);
      const l = this.sim.grid.layer(b.pose.roofId)!;
      const claim = () => {
        this.sim.cat.claim(catId);
        b.visuals.play('cheer');
      };
      if (!b.goTo(b.pose.roofId, Math.floor(v.x - l.origin[0]), Math.floor(v.z - l.origin[2]), 1, claim)) this.hud.showFail("Bloombot can't reach that cat from here", x, y);
      return;
    }
    // E19.2: build mode builds where you aim, within reach; bloombot doesn't walk there
    if (this.building()) {
      const p = this.pick(x, y);
      if (!p?.tile) return;
      if (p.roofId !== b.pose.roofId) this.hud.showFail(TOO_FAR, x, y);
      else this.botAnim(this.actAt(p, x, y, this.hud.currentTool, false));
      this.buildKey = '';
      return;
    }
    const droneId = this.droneHit(x, y);
    if (droneId) {
      const d = this.sim.state.drones.find((q) => q.id === droneId);
      if (d) this.select(d.hubId);
      this.sfx.drone();
      return;
    }
    const p = this.pick(x, y);
    if (!p || !p.tile) {
      this.select(undefined);
      return;
    }
    if (this.oc?.click(p.tile)) return; // E21.2: a pile: walk there and salvage it
    const tool = this.hud.currentTool;
    // Another layer: reading a tile is fine from anywhere, but acting needs bloombot there (the lift, G.13).
    if (p.roofId !== b.pose.roofId || this.sim.grid.roof(p.roofId)?.preview) {
      if (this.hud.currentTool === 'inspect') this.actAt(p, x, y);
      else this.hud.showFail(this.sim.grid.roof(p.roofId)?.preview ? this.lockedReason(p.roofId) : b.pose.roofId === GROUND ? 'Ride a rooftop lift up there first' : 'Ride the lift down to the street first', x, y);
      return;
    }
    const occ = this.sim.occupant(p.tile);
    // #981: from the overview, the Glass Tower's roof (its lift runs once the Solar Spire wakes) is a travel stop too:
    // the roof itself, or the tower under it
    const towerRoof = this.overviewOn ? this.towerRoofAt(p.roofId, p.tile) : undefined;
    if (towerRoof) {
      b.teleport(towerRoof.id, towerRoof.width / 2, towerRoof.depth / 2);
      const [tx, ty, tz] = b.world();
      this.overviewOn = false;
      this.camera.glide(tx, ty - SLAB_TOP, tz, BOT_ZOOM);
      b.visuals.play('cheer');
      return;
    }
    // G.12: from the overview, a woken landmark is a travel stop: bloombot hops there and the view comes back.
    if (this.overviewOn && occ?.type === 'core' && this.landmarkWoken(occ)) {
      b.teleport(occ.roofId, occ.x + occ.size / 2, occ.z + occ.size + 0.6);
      const [tx, ty, tz] = b.world();
      this.overviewOn = false;
      this.camera.glide(tx, ty - SLAB_TOP, tz, BOT_ZOOM);
      b.visuals.play('cheer');
      return;
    }
    // E19.1.2: inspecting a plot (or clicking a chosen one) walks to it and opens its picker
    const spot = !occ ? this.cozy.spotAt(p.roofId, p.tile.x, p.tile.z) : undefined;
    const plot = spot && (tool === 'inspect' || this.cozy.shown(spot)) ? this.openablePlot(p.roofId, p.tile.x, p.tile.z) : undefined;
    if (plot) {
      const go = b.goTo(p.roofId, plot.x, plot.z, plot.size, () => {
        b.visuals.play('interact');
        this.openPlotPicker(plot);
      });
      if (!go) this.hud.showFail("Bloombot can't find a way there", x, y);
      return;
    }
    if (tool === 'inspect' && !occ) {
      this.actAt(p, x, y); // reading a tile needs no walk
      return;
    }
    // What the action covers: a machine's footprint, a build ghost's footprint, or the one tile.
    let rect = { x: p.tile.x, z: p.tile.z, size: 1 };
    if (occ) rect = { x: occ.x, z: occ.z, size: occ.size };
    else if (machineTool(tool)) {
      const a = this.sim.build.anchorFor(tool, p.fx, p.fz);
      rect = { x: a.x, z: a.z, size: MACHINES[tool].size };
    }
    const tile = p.tile;
    const go = b.goTo(p.roofId, rect.x, rect.z, rect.size, () => {
      const sc = this.botTileScreen(tile);
      this.botAnim(this.actAt(p, sc.x, sc.y, tool, false));
    });
    if (!go) this.hud.showFail("Bloombot can't find a way there", x, y);
  }

  private pointerRecent(): boolean {
    if (this.bot && !this.overviewOn) return false;
    return this.pointer.inside && performance.now() - this.pointerAt < 1500;
  }

  /** Bloombot (G.4): highlight the tile in front and preview what E would do there (yields to an active mouse). */
  private updateBotPreview() {
    if (!this.bot) return;
    // E22.3: the glyph set follows the last device used; every glyph on screen swaps in the same frame.
    if (this.bot.lastInput !== this.glyphs.device) {
      this.glyphs.device = this.bot.lastInput;
      if (this.glyphs.device === 'pad') this.glyphs.sensePad(readGamepads());
    }
    if (this.glyphs.style !== this.keyMapShown) {
      this.keyMapShown = this.glyphs.style;
      if (this.photo.active) this.photoBar.render(this.photo.state); // its key names follow the device too
      this.hud.setKeyMap(this.glyphs.style, this.bindings);
    }
    // #980: while the intro's boat and its shots are in the world (from the panels to the page), whether or not its scene
    // has the controls this frame, nothing of the game's own pointers shows: no prompt, no outline on the jetty
    const intro = !!this.introWorld?.active;
    if (this.cinematic || intro || this.photo.active || this.panelOpen() || this.wallPicker?.open) {
      this.clearMegaHold();
      this.holding = undefined;
      this.hud.prompt.show(undefined);
      // #980: the outline on the square in front of Bloombot is for playing, not for a scene's close shots
      if (this.cinematic || intro) this.overlays.hideFrame();
      if (this.wallPicker?.open) this.hud.hideTip(); // #857: the photo picker stands alone, no tooltip behind it
      return;
    }
    // the map's overview is for looking: no prompt or outline from where Bloombot stands leaks over it
    if (this.overviewOn) {
      this.holding = undefined;
      this.hud.prompt.show(undefined);
      this.overlays.hideFrame();
      this.botPreviewKey = '';
      return;
    }
    const speaker = this.sim.keepers.speaker;
    const front = this.bot.front();
    const listening = speaker && this.sim.keepers.at(front.x, front.z)?.id === speaker;
    if (this.resting?.active || ((listening || this.watching) && !this.building() && !this.holding && !this.megaHold)) {
      this.holding = undefined;
      this.hud.prompt.show(this.resting?.active ? this.resting.prompt() : listening ? undefined : this.promptModel(this.interactTarget()));
      this.overlays.hideFrame();
      this.overlays.hideRadius();
      this.overlays.hideGhost();
      this.botPreviewKey = '';
      return;
    }
    if (this.updateMegaHold()) return;
    // E22.2: one prompt, every frame (the hold ring fills smoothly); the target gets a soft outline.
    const target = this.interactTarget();
    this.updateHold(target);
    this.hud.prompt.show(this.promptModel(target));
    if (this.updateBuildPreview()) return; // E19.2: build mode aims the hologram itself
    if (this.pointerRecent()) return;
    const p = this.frontPick();
    const now = performance.now();
    const key = `${this.bot.pose.roofId}:${this.bot.front().x},${this.bot.front().z}|${p?.roofId}:${p?.tile?.x},${p?.tile?.z}|${this.hud.currentTool}|${p?.tile?.ground}|${p?.tile?.bloom}|${this.bot.lastInput}|${target?.id}`;
    if (key === this.botPreviewKey && now - this.botPreviewAt < 400) return;
    this.botPreviewKey = key;
    this.botPreviewAt = now;
    if (target?.frame || (target && (target.kind === 'gate' || target.kind === 'cat'))) {
      // The target's soft outline; the prompt says the rest (no tooltip over the world).
      this.overlays.hideGhost();
      this.overlays.hideRadius();
      const fr = target.frame ?? (target.at && { roofId: target.at.roofId, x: target.at.x, z: target.at.z, size: 1 });
      const tone = target.refused ? 'bad' : target.verb === 'Plant in' ? 'restore' : 'info';
      if (fr && target.kind !== 'cat') this.overlays.showFrame(fr.roofId, fr.x, fr.z, fr.size, tone);
      else this.overlays.hideFrame();
      this.hud.hideTip();
      return;
    }
    if (!p?.tile) {
      this.previewAt(undefined, 0, 0);
      return;
    }
    this.previewFromBot = true;
    try {
      this.previewAt(p, 0, 0);
    } finally {
      this.previewFromBot = false;
    }
    this.hud.hideTip(); // E22.2: walking, the prompt speaks; the frame and footprint stay
  }

  pick(x: number, y: number): Pick | undefined {
    const { o, d } = this.camera.ray(x, y);
    // The endless ground only once it's playable (the rooftop campaign shows it as scenery).
    // #782: inside the house only its floor; outside never the house's inside (it hangs high over the park)
    const inside = this.sim.house.isInside(this.bot?.pose.roofId);
    const layers = this.sim.grid.allLayers.filter((l) => (inside ? !!l.interior : !l.interior && (l.kind === 'raised' || l.unlocked)));
    const gen = this.sim.grid.layer(GROUND)?.gen;
    const terraced = this.sim.grid.terraced(GROUND);
    const hit = pickLayers(layers, o, d, terraced ? {
      top: gen === ISLAND_GEN ? SUMMIT : 4,
      levelHeight: OLD_CITY.levelHeight,
      heightOf: (x, z) => heightAt(x, z, gen) - (this.sunkAt(x, z) ? SINK / OLD_CITY.levelHeight : 0),
    } : undefined);
    if (!hit) return undefined;
    // Look 4.9: unrevealed areas are drawn SINK lower. A ray that lands on one at the city level carries on
    // down to the sunk ground; if it ends under the revealed terrace instead, it hit the facade (nothing).
    if (!terraced && hit.layerId === GROUND && this.city && this.sunkAt(hit.fx, hit.fz)) {
      const y = this.sim.grid.layer(GROUND)!.height + SLAB_TOP - SINK;
      const t = (y - o.y) / d.y;
      const fx = o.x + d.x * t;
      const fz = o.z + d.z * t;
      if (!this.sunkAt(fx, fz)) return undefined;
      return { roofId: GROUND, fx, fz, tile: this.sim.grid.get(GROUND, Math.floor(fx), Math.floor(fz)) };
    }
    return { roofId: hit.layerId, fx: hit.fx, fz: hit.fz, tile: this.sim.grid.get(hit.layerId, Math.floor(hit.fx), Math.floor(hit.fz)) };
  }

  /** E21.24: world y of the ground's top under a point as drawn (terraces, slopes, fog sunk; the picking e2e reads it). */
  groundY(px: number, pz: number): number {
    return this.sim.grid.surfaceY(GROUND, px, pz) - (this.city && this.sunkAt(px, pz) ? SINK : 0);
  }

  /** Look 4.9: how far unrevealed ground is drawn below the city (tests read it). */
  readonly sinkDepth = SINK;

  /** Look 4.9: a city cell drawn sunk (its area not revealed yet). */
  sunkAt(x: number, z: number): boolean {
    return this.sim.areas.map.areasInChunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK)).every((id) => this.sim.areas.fog(id) === 'hidden');
  }

  /** See-through trees: 0..1, eases in while the cursor rests on the world and out when it leaves or pans. */
  private treeFade = 0;
  private updateTreeCursor(dt: number) {
    const c = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    const w = c.clientWidth, h = c.clientHeight;
    // Bloombot (G.3): when the mouse is idle, see through to bloombot instead of the cursor.
    let ptr: { x: number; y: number; inside: boolean } = this.pointer;
    if (this.bot && !this.pointerRecent()) {
      const [bx, by, bz] = this.bot.world();
      const v = this.camera.toScreen(new pc.Vec3(bx, by + 0.45, bz));
      ptr = { x: v.x, y: v.y, inside: true };
    }
    const on = ptr.inside && !this.cinematic && performance.now() - this.lastPanAt > 120;
    this.treeFade += ((on ? 1 : 0) - this.treeFade) * Math.min(1, dt * (on ? 10 : 6));
    // See-through skyscrapers: one between the camera and the middle of the view (or the cursor) fades out.
    const keep = [{ x: w / 2, y: h / 2, depth: this.camera.dist }];
    if (on) {
      const { o, d } = this.camera.ray(ptr.x, ptr.y);
      const t = d.y < -1e-3 ? -o.y / d.y : 400;
      const f = this.camera.entity.forward;
      keep.push({ x: ptr.x, y: ptr.y, depth: d.x * t * f.x + d.y * t * f.y + d.z * t * f.z + (o.x - this.camera.entity.getPosition().x) * f.x + (o.y - this.camera.entity.getPosition().y) * f.y + (o.z - this.camera.entity.getPosition().z) * f.z });
    }
    // E21.22: and whatever stands between the camera and bloombot
    const through = this.bot ? (([x, y, z]) => new pc.Vec3(x, y + 0.45, z))(this.bot.world()) : undefined;
    // In the Old City every building can fade, so only the sight line to bloombot fades one: the view's middle and
    // the cursor would ghost whole blocks the player is just looking at.
    if (w && h && !this.cinematic) this.chunks.fadeTowers(dt, this.camera.cam, through ? [] : keep, through);
    if (this.treeFade < 0.002 || !w || !h) return setTreeCursor(0, 0, 0, 0, w || 1, h || 1);
    const { o, d } = this.camera.ray(ptr.x, ptr.y);
    // The ground under the cursor (or far away if the ray misses it) as a view depth.
    const t = d.y < -1e-3 ? -o.y / d.y : 400;
    const cam = this.camera.entity;
    const fwd = cam.forward;
    const p = cam.getPosition();
    const depth = (o.x + d.x * t - p.x) * fwd.x + (o.y + d.y * t - p.y) * fwd.y + (o.z + d.z * t - p.z) * fwd.z;
    setTreeCursor((ptr.x / w) * 2 - 1, 1 - (ptr.y / h) * 2, depth, this.treeFade, w, h);
  }

  private moodT = 0;
  private moodSet = false;

  /**
   * Look 1.7: the grade follows the restoration of the area under the camera (a cleared area is fully warm; a
   * fogged one warms as its tiles come back toward the landmark's need), so progress reads as the light returning.
   */
  private updateMood(dt: number) {
    this.moodT -= dt;
    if (this.moodT > 0) return;
    this.moodT = 0.5;
    const s = this.sim;
    const t = this.camera.target;
    const id = s.areas.areaOf({ roofId: GROUND, x: Math.floor(t.x), z: Math.floor(t.z) });
    let mood = 0;
    if (id) {
      const fog = s.areas.fog(id);
      if (fog === 'cleared') mood = 1;
      else if (fog !== 'hidden') mood = Math.min(1, s.areas.counts(id).restored / s.areas.need(id));
    }
    this.look.moodTarget = mood;
    if (!this.moodSet) this.look.snapMood();
    this.moodSet = true;
  }

  /**
   * Haze and shadow reach follow the zoom-dependent camera (its distance changes with the zoom). Look 4.5/4.7:
   * the haze reaches a little less far close up, its colour is the sky's horizon colour so the ground fades
   * into the sky, and both grey while the city is fogged.
   */
  private syncView() {
    const c = this.camera;
    const n = c.nearness();
    c.hazeStart = HAZE.start[0] + (HAZE.start[1] - HAZE.start[0]) * n;
    c.hazeEnd = HAZE.end[0] + (HAZE.end[1] - HAZE.end[0]) * n;
    if (this.bot) {
      // G.18: past the old default zoom, lower tiers pull the haze (and so the far clip) in.
      const close = Math.min(1, Math.max(0, c.zoom - 1) / 0.9);
      const reach = this.deck ? DECK.closeReach : (CLOSE_VIEW_REACH[this.gfxTier as keyof typeof CLOSE_VIEW_REACH] ?? 1);
      c.hazeEnd *= 1 - (1 - reach) * close;
    }
    // E23.7.2: fog (and rain) shorten the view
    const view = this.weatherVisuals?.view ?? 1;
    c.hazeStart *= view * view * view;
    c.hazeEnd *= view * view;
    this.app.scene.fog.start = c.fogDepth(c.dist + c.hazeStart);
    this.app.scene.fog.end = c.fogDepth(c.dist + c.hazeEnd);
    if (this.sky) {
      const [r, g, b] = this.sky.hazeColour();
      // E27.1 (#679): the engine decodes the fog colour to linear, but the sky dome's colours and the clear colour go
      // to the screen as they are, so the same haze showed darker on the fogged ground than in the sky behind it (at
      // night 51,72,124 against 110,131,171): a hard line where the far sea met the sky. By night the fog is encoded to
      // land on the sky's horizon colour as it is seen; by day the sky's horizon is given the haze as the fog shows it
      // (Sky.horizonSeen), so the distance melts into the sky at any hour without paling the day's distance.
      this.app.scene.fog.color.set(...fogMatchingSky(r, g, b, this.sky.night), 1);
      // the clear colour shows behind the sky's dome only at its rim: the same horizon colour as the dome
      const [sr, sg, sb] = this.sky.horizonSeen([r, g, b]);
      c.cam.clearColor = new pc.Color(sr, sg, sb, 1);
    }
    const sun = this.scene.sun.light;
    if (sun) sun.shadowDistance = c.shadowDistance(this.look.shadowReach());
  }

  /** Look 4.7: how clear the sky is (0 grey … 1 clear): the park's stage, then each woken area. */
  /**
   * E28.W01 (#694): once per frame, just before rendering: the planar reflection (High, not Deck, once the sea's plane
   * is known) mirrors the camera as it is now, and the water's material gets its clock, the camera, the night and the
   * sky's colours.
   */
  /** #sunsets: scratch for the sea's path of light (DayNight.pathOnWater) */
  private waterPathDir = new pc.Vec3();

  private waterFrame() {
    if (!this.camera || !this.dayNight) return;
    const seaY = this.chunks?.seaY;
    // (not while the loading screen warms shaders up, until its last frames: its water sample sits on the World layer,
    // which the reflection draws, and would read the very texture being drawn; it is out of those last frames)
    const on = waterReflectOn(this.gfxTier, this.deck) && seaY !== undefined && (this.warmup.state === 'done' || this.warmup.reflecting);
    this.waterReflection?.update(on, seaY ?? 0);
    const tex = this.waterReflection?.tex;
    const { low, high } = this.sky.reflectColours();
    setWaterFrame({
      time: this.chunks.waterTime,
      trTime: this.transitions?.time ?? 0,
      cam: this.camera.entity.getPosition(),
      focus: this.camera.target,
      // #sunsets: the sea keeps some of the day's colour while the sun sets over it
      night: (1 - this.dayNight.daylight) * (1 - DAY_LIGHT.seaWarm * Math.max(this.dayNight.sunset, this.dayNight.twilight)),
      skyLow: low,
      skyHigh: high,
      light: { toLight: this.scene.sun.up, color: this.scene.sun.light!.color, share: this.scene.sun.light!.intensity / LOOK.sun.intensity },
      path: this.dayNight.pathOnWater(this.waterPathDir),
      lamps: this.lightVisuals?.shining,
      reflect: tex && seaY !== undefined ? { tex, viewProj: this.waterReflection!.drawnViewProj, planeY: seaY } : undefined,
    });
    this.waterLife?.update({ time: this.chunks.waterTime, trTime: this.transitions?.time ?? 0, focus: this.camera.target, night: 1 - this.dayNight.daylight });
  }

  private skyClarity(): number {
    const p = this.sim.progression;
    const park = this.city ? Math.max(0, p.parkStage()) / 4 : 0;
    const k = park * 0.4 + Math.min(1, this.sim.areas.clearedCount() / 8) * 0.6;
    return k * k * (3 - 2 * k) * 0.85 + 0.15;
  }

  /** The game is in the city (the park and beyond), not the legacy rooftop layout. */
  get city(): boolean {
    return this.sim.progression.homeIsPark;
  }

  /** Pan bounds: revealed areas plus a margin (the fog beyond is visible, the far city is not). */
  private updateCityBounds() {
    const ids = this.sim.areas.revealed();
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const id of ids)
      for (const [cx, cz] of this.sim.areas.info(id).chunks) {
        x0 = Math.min(x0, cx * 16);
        x1 = Math.max(x1, cx * 16 + 16);
        z0 = Math.min(z0, cz * 16);
        z1 = Math.max(z1, cz * 16 + 16);
      }
    // #982: once the Great Bloom has raised the causeway, the view runs out along it to the maker's workshop at its end
    if (this.sim.mainland.opened) {
      const f = MAKER_WORKSHOP.footing;
      x1 = Math.max(x1, f.x + f.w - 8);
      z0 = Math.min(z0, f.z + 8);
    }
    this.camera.bounds = { minX: x0 - 8, maxX: x1 + 8, minZ: z0 - 8, maxZ: z1 + 8 };
  }

  /**
   * Look 4.11 (#155): the visible ground as the frustum's footprint (a trapezoid reaching toward the horizon)
   * and its bounding rectangle. Each screen corner's ray meets the (sunk) ground, but never further than the
   * haze reaches: past it everything is the haze colour, so nothing there needs streaming.
   */
  private groundRect() {
    const c = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const cam = this.camera;
    const reach = cam.dist + cam.hazeEnd + 8; // from the camera, along the ground
    const floor = -SINK;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    const poly: [number, number][] = [];
    for (const [sx, sy] of [[0, 0], [w, 0], [w, h], [0, h]]) {
      const { o, d } = cam.ray(sx, sy);
      const flat = Math.max(1e-6, Math.hypot(d.x, d.z));
      const cap = reach / flat;
      const t = d.y < -1e-3 ? Math.min(cap, (floor - o.y) / d.y) : cap;
      const x = o.x + d.x * t;
      const z = o.z + d.z * t;
      poly.push([x, z]);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    // Never stream an unbounded amount at extreme zoom-out.
    const cx = cam.target.x;
    const cz = cam.target.z;
    const R = 90;
    return { x0: Math.max(x0, cx - R), x1: Math.min(x1, cx + R), z0: Math.max(z0, cz - R), z1: Math.min(z1, cz + R), poly };
  }

  /**
   * Screen-space hit test for drones. Returns the nearest drone's id. Generous over open ground (like the cat),
   * but only about the drone's body when a machine or a placement footprint is under the pointer, so a drone
   * hovering beside a machine never takes the machine's tap (mouse and touch share this path).
   */
  private droneHit(x: number, y: number): string | undefined {
    const pts: { id: string; x: number; y: number }[] = [];
    for (const d of this.sim.state.drones) {
      const p = this.drones.worldPos(d.id);
      if (!p) continue;
      const sp = this.camera.onScreen(p);
      if (sp) pts.push({ id: d.id, x: sp.x, y: sp.y });
    }
    if (!pts.length) return undefined;
    return pickDrone(pts, x, y, droneTapRadius(this.camera.worldPerPixel(), this.machineOrFootprintAt(x, y)));
  }

  /** A machine (or, with a build tool, a placement footprint) under the pointer: it gets the tap over nearby drones. */
  private machineOrFootprintAt(x: number, y: number): boolean {
    const tool = this.hud.currentTool;
    if (tool !== 'inspect' && tool !== 'pulse') return true;
    const t = this.pick(x, y)?.tile;
    return !!t && !!this.sim.occupant(t);
  }

  /** E23.12.3 (#530): what the player can really see, measured on the frame (rendering/SightPicker). */
  private sightPicker?: SightPicker;
  get sight(): SightPicker {
    return (this.sightPicker ??= new SightPicker(this.app, () => this.camera.cam));
  }
  /** when the sight pick runs, and each hiding cat's last result (core/CatSight SightSchedule) */
  readonly sightSchedule = new SightSchedule(
    (id) => this.sightKey(id),
    () => performance.now(),
  );

  private nextFallingLeaf = 0;
  /** #830: lying snow as a real layer (SnowSheet) */
  snowSheets!: SnowSheets;
  /** #830: the season shading every season material reads (the e2e and perf checks read and set it) */
  readonly seasonShading = seasonShading;
  /** #830: the season's look on screen now (SeasonLook), worked out once a frame */
  private seasonNow: SeasonLookNow = seasonLookAt('spring', 0);

  /** #830: the season's look: every material that shows it (tint, blossom, autumn, bare trees, frost). */
  private updateSeasonLook() {
    const n = this.sim.seasons.now();
    const sc = sceneNow(this.sim, this.photo);
    this.seasonNow = seasonLookAt(n.season, n.progress, sc.f, sc.weather === 'snow', this.sim.seasons.snowCover());
    seasonShading.set(this.seasonNow);
    // #830: the snow layer builds up with the lying snow (none at all without it)
    this.snowSheets.low = this.gfxTier === 'low';
    this.snowSheets.update(this.seasonNow.snow, this.camera.target.x, this.camera.target.z);
  }

  private updateFallingLeaves(dt: number, wind: number, view: { x0: number; x1: number; z0: number; z1: number }) {
    if (!dt || this.vfx.reducedMotion || ChunkRenderer.still || this.camera.zoom < 0.7) return;
    this.nextFallingLeaf -= dt;
    if (this.nextFallingLeaf > 0) return;
    // #830: autumn sends many more leaves down, spring a few petals, winter's bare trees hardly any
    this.nextFallingLeaf = (1.4 + Math.random() * 1.5) / (1 + 1.8 * wind) / this.vfx.density / Math.max(0.05, this.seasonNow.leafFall);
    const world = treeWorldOf(this.sim);
    const focus = this.camera.target;
    for (let attempt = 0; attempt < 16; attempt++) {
      const x = Math.floor(focus.x + (Math.random() - 0.5) * 12);
      const z = Math.floor(focus.z + (Math.random() - 0.5) * 12);
      if (x + 0.5 < view.x0 || x + 0.5 > view.x1 || z + 0.5 < view.z0 || z + 0.5 > view.z1) continue;
      const tile = this.sim.grid.peek(GROUND, x, z);
      if (!tile || tile.blocked || tile.feature === 'water' || this.sunkAt(x, z)) continue;
      const stage = this.sim.trees.stage(tile);
      if (!stage || stage < 2 || this.transitions.fadeWindow(tile)) continue;
      const area = this.sim.areas.info(this.sim.areas.map.areaOfCell(x, z));
      const spot = treeSpot(tile, area.type, world);
      if (!spot) continue;
      const tree = treeGeo(spot.species, stage, spot.variant, 1, spot.form);
      const leaves = tree.leafStarts;
      if (!leaves?.length) continue;
      const root = leaves[Math.floor(Math.random() * leaves.length)] * 4;
      const tip = root + 8;
      if (Math.hypot(tree.pos[tip] - tree.pos[root], tree.pos[tip + 1] - tree.pos[root + 1], tree.pos[tip + 2] - tree.pos[root + 2]) < 0.02) continue;
      const c = Math.cos(spot.rot), s = Math.sin(spot.rot);
      const px = x + 0.5, pz = z + 0.5;
      const ground = this.groundY(px, pz);
      this.vfx.fallingLeaf(
        px + (tree.pos[root] * c - tree.pos[root + 2] * s) * spot.scale,
        ground + (spot.planter ? 0.16 : 0) + tree.pos[root + 1] * spot.scale,
        pz + (tree.pos[root] * s + tree.pos[root + 2] * c) * spot.scale,
        ground, fallingLeafColour(this.seasonNow, [tree.col[root], tree.col[root + 1], tree.col[root + 2]], DECIDUOUS[spot.species], Math.random(), Math.random()),
      );
      break;
    }
  }

  /**
   * E23.12.3 (#530): could the player spot this cat by eye? Enough of it is drawn in front of everything else
   * (core/CatSight): anything the player can't see through hides it, at its real shape and height, and a cat a few
   * pixels across is too small to make out. Answers from the last measure while it's fresh; otherwise "not yet"
   * (false: never a hint by mistake), and the cat is measured after the next frame. Public for the e2e.
   */
  catVisible(id: string): boolean {
    return this.sightSchedule.visible(id);
  }

  /**
   * Everything a sight result depends on that moves: the camera's eye and aim, the cat, bloombot (it can stand in
   * the way) and the screen size. Rounded so a still view keeps one key.
   */
  private sightKey(id: string): string {
    const e = this.camera.cam.entity;
    const p = e.getPosition();
    const f = e.forward;
    const c = this.cat.rootOf(id)?.getPosition();
    const b = this.bot?.world();
    const canvas = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    const r = (v: number, k = 100) => Math.round(v * k);
    return [r(p.x), r(p.y), r(p.z), r(f.x, 1000), r(f.y, 1000), r(f.z, 1000), c ? `${r(c.x)},${r(c.y)},${r(c.z)}` : '-', b ? `${r(b[0], 20)},${r(b[2], 20)}` : '-', canvas.clientWidth, canvas.clientHeight].join(' ');
  }

  /** A cat worth measuring now: the pointer near it (on its projected spot, within the tap radius and a margin), or bloombot could greet it. */
  private catSightWanted(id: string): boolean {
    const v = this.cat.targetWorld(id);
    if (!v) return false;
    const bw = this.bot?.world();
    if (bw && Math.hypot(v.x - bw[0], v.z - bw[2]) < BOT_REACH + 0.6) return true;
    if (!this.pointer.inside || (this.bot && !this.overviewOn)) return false;
    const reach = Math.max(20, 0.26 / this.camera.worldPerPixel()) + CAT_SIGHT.pointerMarginPx;
    const sc = this.camera.onScreen(v, 0);
    return !!sc && Math.hypot(sc.x - this.pointer.x, sc.y - this.pointer.y) <= reach;
  }

  /** Seen pixels for cats, measured now and together: one GPU pick for all of them, or the CPU ray march where the GPU pick can't run. */
  private measureCatPixels(ids: string[]): Map<string, number> {
    const roots = new Map<string, pc.Entity>();
    for (const id of ids) {
      const r = this.cat.rootOf(id);
      if (r) roots.set(id, r);
    }
    return (roots.size ? this.sight.measure(roots) : undefined) ?? new Map(ids.map((id) => [id, this.catSeenPixelsCpu(id)]));
  }

  /**
   * After each frame is drawn (never mid-update, when the scene is half moved): the cats worth measuring share one
   * pick (core/CatSight SightSchedule). Nothing runs while no cat is near the pointer or bloombot, while paused, or
   * once a cat has been found.
   */
  private measureCatsAfterFrame() {
    this.sightSchedule.afterFrame({ known: this.sim.cat.known, paused: this.paused, cats: this.cat.ids(), wanted: (id) => this.catSightWanted(id) }, (ids) => this.measureCatPixels(ids));
  }

  /** How many screen pixels of a cat the player can see right now, measured at once (for the e2e). */
  catSeenPixels(id: string): number {
    const px = this.measureCatPixels([id]);
    this.sightSchedule.record([id], px);
    return px.get(id) ?? 0;
  }

  /** The CPU ray march's estimate of a cat's seen pixels (core/CatSight), for where the GPU pick can't run. */
  catSeenPixelsCpu(id: string): number {
    const root = this.cat.rootOf(id);
    const v = this.cat.targetWorld(id);
    if (!root || !v) return 0;
    const cam = this.camera.cam;
    const eye = cam.entity.getPosition();
    const base = root.getPosition();
    const top = new pc.Vec3(base.x, base.y + CAT_SIGHT.catHeight, base.z);
    const a = this.camera.onScreen(new pc.Vec3(base.x, base.y, base.z), 0);
    const b = this.camera.onScreen(top, 0);
    if (!a || !b) return 0;
    const right = cam.entity.right;
    return cpuSeenPixels(
      { x: eye.x, y: eye.y, z: eye.z },
      catSamples({ x: base.x, y: base.y, z: base.z }, CAT_SIGHT.catHeight, { x: right.x, z: right.z }),
      Math.abs(a.y - b.y),
      (x, y, z) => this.solidAt(x, y, z),
    );
  }

  /**
   * E23.12.3 (#530): is a world point inside something solid the player can't see through? For the CPU line of
   * sight: the ground as drawn (terraces, sunk fog), a rooftop's block, what the ground chunks drew solid (recorded
   * as they were built: buildings, towers, trees, ruins and piles, gates, walls and rails, props, decorations,
   * pergolas; core/Solids), and machines and landmarks at their models' bounds as placed.
   */
  solidAt(x: number, y: number, z: number): boolean {
    if (y < this.groundY(x, z)) return true;
    for (const l of this.sim.grid.allLayers) {
      if (l.kind !== 'raised' || !l.unlocked || l.interior) continue; // #782: the house's inside stands apart
      const lx = x - l.origin[0];
      const lz = z - l.origin[2];
      if (lx >= 0 && lz >= 0 && lx < l.width && lz < l.depth && y < l.origin[1] + l.height + SLAB_TOP) return true;
    }
    if (this.chunks.solids.at(x, y, z)) return true;
    const t = this.sim.grid.peek(GROUND, Math.floor(x), Math.floor(z));
    if (t?.occupantId) {
      const b = this.machineBox(t.occupantId);
      if (b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1) return true;
    }
    return false;
  }

  /**
   * E23.12.3 (#530): what stands on a ground tile, from the map alone (the e2e picks its "something in the way"
   * views with it, and the debug readout names it): a building, a grown tree (stage 3+), a ruin (a salvage pile, a
   * gate's rubble, a cracked pillar or stump) or a landmark.
   */
  standingAt(x: number, z: number): 'building' | 'tree' | 'ruin' | 'landmark' | undefined {
    const t = this.sim.grid.peek(GROUND, x, z);
    if (!t) return undefined;
    if (t.feature === 'building') return 'building';
    if (t.occupantId) return this.sim.occupant(t)?.type === 'core' ? 'landmark' : undefined;
    if (t.blocked) return t.prop && (/^(pile|gate):/.test(t.prop) || t.prop === 'pillar' || t.prop === 'stump') ? 'ruin' : undefined;
    const spot = treeSpot(t, this.sim.areas.info(this.sim.areas.map.areaOfCell(x, z)).type, treeWorldOf(this.sim));
    const stage = treeStage(t, t.bloom, gameSecondsOf(this.sim.state));
    return spot && stage && stage >= 3 ? 'tree' : undefined;
  }

  /** A machine's (or landmark's) bounds as drawn, from its model's meshes (batched or not); cached a second. */
  private machineBoxes = new Map<string, { at: number; box?: Box }>();
  private machineBox(id: string): Box | undefined {
    const now = performance.now();
    const hit = this.machineBoxes.get(id);
    if (hit && now - hit.at < 1000) return hit.box;
    const v = this.machines.view(id);
    let box: Box | undefined;
    if (v) {
      for (const r of v.root.findComponents('render') as pc.RenderComponent[]) {
        if (!r.entity.enabled) continue;
        for (const mi of r.meshInstances) {
          const lo = mi.aabb.getMin();
          const hi = mi.aabb.getMax();
          if (!box) box = { x0: lo.x, y0: lo.y, z0: lo.z, x1: hi.x, y1: hi.y, z1: hi.z };
          else box = { x0: Math.min(box.x0, lo.x), y0: Math.min(box.y0, lo.y), z0: Math.min(box.z0, lo.z), x1: Math.max(box.x1, hi.x), y1: Math.max(box.y1, hi.y), z1: Math.max(box.z1, hi.z) };
        }
      }
    }
    this.machineBoxes.set(id, { at: now, box });
    return box;
  }

  /**
   * The cat under the pointer (Phase 5 E15: several can hide at once), by id. E23.12.3: before the first find, only
   * a cat the player can really see (catVisible): the cursor is never a detector for a tiny or hidden one.
   */
  private catHit(x: number, y: number): string | undefined {
    // Generous enough to tap, small enough that a tile next to the cat still gets its own click.
    const r = Math.max(20, 0.26 / this.camera.worldPerPixel());
    let best: string | undefined;
    let bestD = r;
    for (const id of this.cat.ids()) {
      const p = this.cat.targetWorld(id);
      if (!p) continue;
      const s = this.camera.onScreen(p);
      if (!s) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d <= bestD && (this.sim.cat.known || this.catVisible(id))) {
        best = id;
        bestD = d;
      }
    }
    return best;
  }

  /** Phase 5 E15 (inspect): a cat hiding within a few tiles leaves a note on the tile tooltip. */
  private pawHint(t: TileData): string {
    const s = this.sim;
    for (const c of s.cat.spots()) {
      const a = s.cat.anchor(c.anchorId);
      if (!a || a.roofId !== t.roofId) continue;
      if (!s.cat.hinted(c)) continue; // E23.12.3: never before the first find, nor before its paw prints show
      if (Math.hypot(a.pos[0] - (t.x + 0.5), a.pos[2] - (t.z + 0.5)) <= 4) return '<br><span class="ok">🐾 Faint paw prints… a cat is hiding very close.</span>';
    }
    return '';
  }

  /** On screen and clear of the HUD, off screen (reachable by panning) or covered by a HUD panel. */
  private anchorView(p: pc.Vec3): 'visible' | 'offscreen' | 'covered' {
    const s = this.camera.onScreen(p, 0);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!s || s.x < 40 || s.y < 40 || s.x > w - 40 || s.y > h - 40) return 'offscreen';
    // E20.1 (#284): in the close view, a spot far from bloombot is small and hazy: it counts as out of sight.
    if (this.bot) {
      const [bx, , bz] = this.bot.world();
      if (Math.hypot(p.x - bx, p.z - bz) > TUNING.cat.inViewTiles) return 'offscreen';
    }
    return this.hud.blockedRects().some((r) => s.x > r.left - 16 && s.x < r.right + 16 && s.y > r.top - 16 && s.y < r.bottom + 16) ? 'covered' : 'visible';
  }

  private onLeave() {
    this.pointer.inside = false;
    this.overlays.hideFrame();
    this.overlays.hideGhost();
    if (!this.selected) this.overlays.hideRadius();
    this.hud.hideTip();
  }

  private tileTitle(t: TileData): string {
    const piece = this.sim.salvage.describe(t); // E21: Old City set pieces
    if (piece) return piece.title;
    if (t.blocked) return 'Rusty vent';
    switch (t.ground) {
      case 'polluted':
        return OLD_DEAD_NAME[t.feature ?? 'lawn'] ?? 'Dead ground';
      case 'prepared':
        return 'Mossy soil';
      case 'growing':
        return 'Sprouting…';
      case 'restored':
        return BLOOM_NAMES[t.bloom] ?? 'Garden';
    }
  }

  private onHover(x: number, y: number) {
    // Third person: walking, bloombot's play has no cursor on the world (the map's overview aside): what bloombot
    // faces is what the preview shows.
    if (this.bot && !this.overviewOn) {
      // the build view is the one place bloombot's play has a pointer on the world: it picks the square to build on
      if (this.buildView()) {
        this.pointer = { x, y, inside: true };
        this.pointerAt = performance.now();
        this.bot.lastInput = 'keys'; // the mouse is in hand: prompts show keys, and the pointer aims
      }
      return;
    }
    this.pointer = { x, y, inside: true };
    this.pointerAt = performance.now();
    if (this.cinematic || this.photo.active) return;
    if (this.building()) {
      document.body.style.cursor = '';
      return; // E19.2: build mode previews from the frame loop (updateBuildPreview), wherever the pointer is
    }
    if (this.catHit(x, y)) {
      this.overlays.hideFrame();
      this.overlays.hideGhost();
      this.hud.showTip(x, y, `<b>🐱 …is that a cat?</b>Go and say hello!`);
      document.body.style.cursor = 'pointer';
      return;
    }
    if (this.droneHit(x, y)) {
      this.overlays.hideFrame();
      this.overlays.hideGhost();
      if (this.sim.drones.oldAsleep) this.hud.showTip(x, y, `<b>🛸 A sleeping drone</b>Fast asleep on the old lamp. Walk up to the lamp and press ${this.hudKey('interact')} to wake it`);
      else this.hud.showTip(x, y, `<b>🛸 Drone</b>Press ${this.hudKey('interact')} beside the drone to see what job it has and where.`);
      document.body.style.cursor = 'pointer';
      return;
    }
    document.body.style.cursor = '';
    this.previewAt(this.pick(x, y), x, y);
  }

  /** The hover preview for a tile (ghost, pulse footprint, frame and tooltip), from the pointer or bloombot. */
  /** E19: the build hologram's shape for a machine type: its model, or a footprint block. */
  private holoShape(type: MachineData['type'], size: number): HoloShape {
    const m = MACHINE_MODELS[type];
    return m ? { kind: 'model', name: m[0], scale: m[1] * (size > 1 ? 1.3 : 1) } : { kind: 'block', height: type === 'motherTree' || type === 'giantTree' ? 1.1 : size > 2 ? 1.2 : 0.45 };
  }

  private previewAt(p: Pick | undefined, x: number, y: number) {
    this.powerFocus = p ? { roofId: p.roofId, x: p.fx, z: p.fz } : undefined; // E23.3.4: the Power view highlights the network here
    if (this.hud.plotPickerOpen) return; // the picker's hologram owns the preview while it's open
    const tool = this.hud.currentTool;
    this.powerLines.hidePreview(); // the wire tool (and Remove aimed at a wire) shows it again below
    this.edgingVis.hidePreview(); // #920: edging in hand (and Remove aimed at edging) shows it again below
    if (!p || !p.tile) {
      this.overlays.hideFrame();
      this.overlays.hideGhost();
      if (!this.selected) this.overlays.hideRadius();
      this.hud.hideTip();
      return;
    }
    const roof = this.sim.grid.roof(p.roofId)!;
    if (roof.preview) {
      this.overlays.hideFrame();
      this.overlays.hideGhost();
      this.hud.showTip(x, y, `<b>🔒 ${roof.name}</b>${this.lockedReason(roof.id)}`);
      return;
    }
    const t = p.tile;
    const fk = furnitureType(tool);
    if (fk) return this.previewFurniture(p, x, y, fk);
    const dk = decorType(tool);
    const aimedPiece = dk && this.sim.house.isInside(p.roofId) && !t.occupantId ? this.sim.house.furnitureAt(t.x, t.z) : undefined;
    if (aimedPiece) return this.previewPiece(p, x, y, aimedPiece);
    if (dk) return this.previewDecor(p, x, y, dk);
    if (tool === 'remove') return this.previewRemove(p, x, y);
    if (tool === 'wire') return this.previewWire(p, x, y);
    if (tool === 'pipe') return this.previewPipe(p, x, y);
    if (laidTool(tool)) return this.previewLaid(p, x, y, tool);
    const et = edgingTool(tool);
    if (et) return this.previewEdging(p, x, y, et);
    if (machineTool(tool)) {
      const bt = tool;
      const a = this.sim.build.anchorFor(bt, p.fx, p.fz);
      const chk = { ...this.sim.build.check(bt, p.roofId, a.x, a.z) };
      const def = MACHINES[bt];
      if (chk.ok && this.cozy.plotUnder(p.roofId, a.x, a.z, def.size)) Object.assign(chk, { ok: false, spotOk: false, reason: PLOT_IN_WAY });
      if ((chk.ok || chk.spotOk) && !this.inReach(p.roofId, a.x, a.z, def.size)) Object.assign(chk, { ok: false, spotOk: false, reason: TOO_FAR });
      this.overlays.showGhost(p.roofId, a.x, a.z, def.size, chk.ok || chk.spotOk, def.size === 2 ? 0.35 : 0.5, this.bot ? this.holoShape(bt, def.size) : undefined);
      this.overlays.showRadius(this.radiusTiles({ type: bt, roofId: p.roofId, x: a.x, z: a.z, size: def.size }), chk.ok ? 'ok' : 'info');
      this.hud.showTip(
        x,
        y,
        `<b>${def.icon} ${def.name}</b>${chk.ok ? `${def.blurb}<br><span class="ok">${this.press('E')} to build</span>` : `<span class="bad">${chk.reason}</span>`}`,
      );
      return;
    }
    this.overlays.hideGhost();
    const occ = this.sim.occupant(t);
    const dec = this.cozy.decorOf(t.occupantId);
    if (dec) {
      // E19.2: a decoration: Q picks it up to move it (the remove tool removes it)
      const o = DECOR_OPTION[dec.kind];
      this.overlays.showFrame(dec.roofId, dec.x, dec.z, decorSize(dec.kind, dec.rot), 'info'); // #849: its whole footprint
      this.overlays.hideRadius();
      this.hud.showTip(x, y, `<b>${o?.icon ?? ''} ${o?.name ?? 'Decoration'}</b>${this.previewFromBot ? `<span class="ok">${this.press('Q')} to pick up and move</span>` : 'A decoration'}`);
      return;
    }
    if (occ) {
      this.overlays.showFrame(occ.roofId, occ.x, occ.z, occ.size, 'info');
      const ready = occ.type === 'core' && this.landmarkReady(occ);
      const area = occ.type === 'core' ? this.sim.areas.areaOf(occ) : undefined;
      const ct = area ? { icon: AREA_TYPES[this.sim.areas.info(area).type].icon, name: this.sim.areas.info(area).landmarkName } : undefined;
      const boost = (occ.overchargeUntil ?? 0) > this.sim.time ? '<br><span class="ok">⚡ Your pulse gave it a boost: the next flowers to spread from here go a little further</span>' : '';
      // #785: a fruit tree's tip says how its fruit is coming along (and that ripe fruit is picked by holding Interact)
      const fx = this.sim.farmExtras;
      const fruit = occ.type === 'orchard' ? fruitTip(fx.fruitOf(occ), fx.fruitPhase(occ), fx.overgrown(occ), this.sim.decay.cozyMode, fx.seasonRule(occ)) : undefined;
      this.hud.showTip(x, y, `<b>${ct?.icon ?? machineIcon(occ)} ${ct?.name ?? machineName(occ)}</b>${ready ? `<span class="ok">Ready! Press ${this.press('Q')} to wake it.</span>` : (fruit ?? `Press ${this.press('Q')} to see what it does`)}${boost}`);
      return;
    }
    if (tool === 'inspect') {
      const plot = this.cozy.spotAt(t.roofId, t.x, t.z);
      if (plot && (this.cozy.ready(plot) || this.cozy.shown(plot))) this.overlays.showFrame(t.roofId, plot.x, plot.z, plot.size, 'hover');
      else this.overlays.showFrame(t.roofId, t.x, t.z, 1, 'hover');
      this.hud.showTip(x, y, `<b>${this.tileTitle(t)}</b>${this.tileDetail(t)}${this.pawHint(t)}${this.plotLine(t.roofId, t)}`);
      return;
    }
    const chk = this.sim.restoration.checkPulse(t);
    const needsCare = this.sim.decay.thirsty(t);
    const maxed = t.ground === 'restored' && t.bloom >= TUNING.restore.maxBloom && !needsCare;
    this.overlays.showFrame(t.roofId, t.x, t.z, 1, chk.ok ? 'restore' : maxed || t.ground === 'growing' ? 'hover' : 'bad');
    let action = '';
    // Phase 4 E03.1: preview exactly which tiles this pulse will restore.
    const fp = chk.ok && t.ground !== 'restored' ? this.sim.restoration.footprint(t) : [];
    if (fp.length) this.overlays.showRadius(fp.map((f) => f.tile), 'ok');
    else if (!this.selected) this.overlays.hideRadius();
    if (this.sim.salvage.describe(t)) action = '';
    else if (chk.ok) action = `<span class="ok">${needsCare ? 'Press {pulse} to tend it' : t.ground === 'restored' ? 'Press {pulse} to help it flower' : 'Press {pulse} to bring it back to life'}</span>`;
    else if (chk.reason && !maxed) action = `<span class="bad">${chk.reason}</span>`;
    this.hud.showTip(x, y, `<b>${this.tileTitle(t)}</b>${this.tileDetail(t)}${action ? '<br>' + action : ''}${this.plotLine(t.roofId, t)}`);
  }

  // ───────────── E19.2: build mode and decorations ─────────────

  private buildKey = '';
  private buildAt = 0;

  /**
   * Does the mouse aim builds? Over the world and moved (or pressed) lately; with bloombot, only in the build view and
   * while the pad isn't what was used last. A run being dragged out with the mouse keeps aiming with it.
   */
  private mouseAims(): boolean {
    // (a mouse-held run keeps its far end where the pointer was last seen, even once it slides off the world onto
    // the build bar or out of the window)
    if (typeof this.drag?.input === 'string' && this.drag.input.startsWith('Mouse')) return true;
    if (!this.pointer.inside || performance.now() - this.pointerAt >= MOUSE_AIM_MS) return false;
    return !this.bot || (this.buildView() && this.bot.lastInput !== 'pad');
  }

  /** Where a build is aimed, and where on screen to say so: the pointer's square, or the build cursor's. */
  private buildAim(): { p?: Pick; x: number; y: number } {
    if (this.mouseAims()) return { p: this.pick(this.pointer.x, this.pointer.y), x: this.pointer.x, y: this.pointer.y };
    const p = this.cursorPick();
    const sc = p?.tile ? this.botTileScreen(p.tile) : { x: innerWidth / 2, y: innerHeight / 2 };
    return { p, x: sc.x, y: sc.y };
  }

  /**
   * The build cursor, for a pad or keys alone: where the right stick left it (squares from bloombot, so it comes
   * along as bloombot walks), or the square in front of bloombot while the stick hasn't moved it.
   */
  private cursor?: { x: number; z: number };

  private cursorPick(): Pick | undefined {
    const b = this.bot;
    if (!b) return undefined;
    if (!this.cursor) return this.frontPick();
    const fx = b.pose.x + this.cursor.x;
    const fz = b.pose.z + this.cursor.z;
    const tile = this.sim.grid.get(b.pose.roofId, Math.floor(fx), Math.floor(fz));
    return tile ? { roofId: b.pose.roofId, fx, fz, tile } : this.frontPick();
  }

  /**
   * The pad's right stick in the build view: it moves the build cursor across the ground as the screen shows it
   * (right is right, up is away), no further than bloombot's reach. True when the stick was used for that.
   */
  private moveCursor(rx: number, ry: number, dt: number): boolean {
    const b = this.bot;
    if (!b || !this.buildView() || this.hud.modalOpen) return false;
    if (!rx && !ry) return true; // (the stick is the cursor's while building, even at rest)
    if (!this.cursor) {
      const f = b.front();
      this.cursor = { x: f.x + 0.5 - b.pose.x, z: f.z + 0.5 - b.pose.z };
    }
    const yr = (this.camera.yaw * Math.PI) / 180;
    const k = CURSOR_SPEED * dt * (this.settings.camSensitivity ?? 100) / 100;
    // screen right is (cos, -sin) on the ground, screen up is (-sin, -cos)
    this.cursor.x += (rx * Math.cos(yr) - ry * Math.sin(yr)) * k;
    this.cursor.z += (-rx * Math.sin(yr) - ry * Math.cos(yr)) * k;
    const d = Math.hypot(this.cursor.x, this.cursor.z);
    const max = DECOR_GEN.reach - 0.5;
    if (d > max) {
      this.cursor.x *= max / d;
      this.cursor.z *= max / d;
    }
    b.wake();
    return true;
  }

  /** Is a footprint within bloombot's reach, on its layer? (Always, without bloombot.) */
  private inReach(roofId: string, x: number, z: number, size: number, depth = size): boolean {
    const b = this.bot;
    if (!b) return true;
    if (b.pose.roofId !== roofId) return false;
    return Math.hypot(b.pose.x - (x + size / 2), b.pose.z - (z + depth / 2)) <= DECOR_GEN.reach + (Math.max(size, depth) - 1) / 2;
  }

  /** Words for turning what's in hand, for the input used last. */
  private turnHint(): string {
    if (!this.bot) return '';
    if (this.glyphs.style !== 'keys') return `${this.hudKey('rotateBack')} / ${this.hudKey('rotate')} to turn`;
    return `${this.bindings.keys.rotate.map(keyLabel).join(' or ')} to turn`;
  }

  /** Build mode's preview, every frame: the hologram where you aim (true while building). */
  private updateBuildPreview(): boolean {
    if (!this.building() || this.cinematic || this.hud.modalOpen || this.hud.plotPickerOpen) return false;
    const b = this.bot!;
    if (this.updateDrag()) return true; // a run being dragged out shows its own squares
    if (this.updateWallPreview()) return true; // #854: a wall aimed at (a wall piece in hand, or Remove at one)
    const { p, x, y } = this.buildAim();
    const t = p?.tile;
    // #920: edging (and Remove, which can aim at edging) follows the aim within a square, to the side nearest it
    const fine = p && (edgingTool(this.hud.currentTool) || this.hud.currentTool === 'remove') ? `${Math.round(p.fx * 8)},${Math.round(p.fz * 8)}|${this.sim.edging.version}` : '';
    const key = `${this.hud.currentTool}|${fine}|${this.wireFrom}|${this.buildRot}|${p?.roofId}:${t?.x},${t?.z}|${t?.ground}|${t?.occupantId}|${Math.round(b.pose.x * 4)},${Math.round(b.pose.z * 4)}|${b.lastInput}|${Math.round(x)},${Math.round(y)}`;
    const now = performance.now();
    if (key === this.buildKey && now - this.buildAt < 400) return true;
    this.buildKey = key;
    this.buildAt = now;
    this.previewFromBot = true;
    try {
      this.previewAt(p, x, y);
    } finally {
      this.previewFromBot = false;
    }
    return true;
  }

  private previewDecor(p: Pick, x: number, y: number, kind: string) {
    const t = p.tile!;
    const o = DECOR_OPTION[kind];
    // #849: a big piece is centred on the square aimed at, its whole footprint framed
    const [ax, az] = decorAnchor(kind, this.buildRot, t.x, t.z, this.botFrom(p.roofId));
    const why = this.decorProblem(kind, p.roofId, ax, az, this.buildRot);
    this.overlays.hideRadius();
    const line = LIGHT[kind]?.line ? this.sim.lights.poleNear(p.roofId, t.x, t.z) : undefined;
    if (LIGHT[kind]?.line) {
      // a line light shows on the pole it would hang on
      this.overlays.hideGhost();
      if (line) this.overlays.showFrame(line.roofId, line.x, line.z, line.size, why ? 'bad' : 'ok');
      else this.overlays.showFrame(p.roofId, t.x, t.z, 1, 'bad');
    } else this.overlays.showGhost(p.roofId, ax, az, decorSize(kind, this.buildRot), !why, 0.4, this.bot ? { kind: 'decor', decor: kind, rot: this.buildRot } : undefined);
    const how = line ? `${this.press('E')} to hang it on this pole` : `${this.press('E')} to place${this.bot ? ` · ${this.turnHint()}` : ''}`;
    const kindNote = LIGHT[kind]?.line ? 'On the pole’s lines' : o?.solid ? 'Bloombot walks around it' : 'Bloombot can walk over it';
    this.hud.showTip(x, y, `<b>${o?.icon ?? ''} ${o?.name ?? kind}</b>${o?.blurb ?? ''} <small>${kindNote} · free</small><br>${why ? `<span class="bad">${why}</span>` : `<span class="ok">${how}</span>`}`);
  }

  // ───────────── wires placed by hand: pick one powered piece, then a second ─────────────

  /** The first end picked with the wire tool (a machine id), while the second is still to pick. */
  private wireFrom?: string;
  /** the reach ring drawn round the first end (its id), so it isn't worked out again every frame */
  private wireRing?: { id: string; tiles: TileData[] };

  /** Lets go of a wire's first end: nothing is placed. */
  private dropWireEnd() {
    this.powerLines?.hidePreview(); // (also Remove's red line over a wire, once the tool changes)
    if (!this.wireFrom) return;
    this.wireFrom = undefined;
    this.wireRing = undefined;
    this.overlays.hideRadius();
    this.buildKey = '';
  }

  /** The piece on the grid standing on the square aimed at (a panel, a battery, a relay, a charger, a powered machine). */
  private wireEndAt(p: Pick): MachineData | undefined {
    const m = p.tile ? this.sim.occupant(p.tile) : undefined;
    return this.sim.wires.wireable(m) ? m : undefined;
  }

  /** In Remove mode: the wire placed by hand that runs over the point aimed at (not on a piece: that is removed itself). */
  private wireAimed(p: Pick) {
    return this.sim.wires.near(p.roofId, p.fx, p.fz, 0.5);
  }

  /** The squares within a wire's reach of a piece, for the ring drawn round it while its other end is picked. */
  private wireReach(m: MachineData): TileData[] {
    if (this.wireRing?.id === m.id) return this.wireRing.tiles;
    const R = POWER.wire.reach;
    const cx = m.x + m.size / 2;
    const cz = m.z + m.size / 2;
    const tiles: TileData[] = [];
    for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++)
      for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
        if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > R) continue;
        const t = this.sim.grid.peek(m.roofId, x, z);
        if (t) tiles.push(t);
      }
    this.wireRing = { id: m.id, tiles };
    return tiles;
  }

  /** The wire tool's preview: the piece aimed at framed, the line from the first end to it, and what a press would do. */
  private previewWire(p: Pick, x: number, y: number) {
    const t = p.tile!;
    const m = this.wireEndAt(p);
    if (this.wireFrom && !this.sim.machine(this.wireFrom)) this.dropWireEnd(); // taken down meanwhile
    const from = this.wireFrom ? this.sim.machine(this.wireFrom) : undefined;
    this.overlays.hideGhost();
    const far = !!m && !this.inReach(m.roofId, m.x, m.z, m.size);
    const have = this.sim.inventory.available('wire');
    const left = `${have} Wire${have === 1 ? '' : 's'} at hand`;
    let ok = false;
    let line: string;
    if (!from) {
      this.overlays.hideRadius();
      ok = !!m && !far;
      line = !m ? 'Aim at a panel, a battery, a relay or a machine to start a wire from it' : far ? `<span class="bad">${TOO_FAR}</span>` : `<span class="ok">${this.press('E')} to start a wire here · ${left}</span>`;
    } else {
      this.overlays.showOutline(this.wireReach(from), 'info');
      const was = m ? this.sim.wires.between(from.id, m.id) : undefined;
      const why = m && m.id !== from.id && !was ? this.sim.wires.problem(from, m) : undefined;
      ok = !!m && !far && !why;
      if (!m) line = `Now aim at a second thing to wire the ${machineName(from).toLowerCase()} to · ${this.hudKey('cancel')} lets go`;
      else if (m.id === from.id) line = `<span class="ok">${this.press('E')} to let go of this end</span>`;
      else if (far) line = `<span class="bad">${TOO_FAR}</span>`;
      else if (was) line = `<span class="ok">${this.press('E')} to take this wire down</span>`;
      else if (why) line = `<span class="bad">${why}</span>`;
      else line = `<span class="ok">${this.press('E')} to wire it to the ${machineName(from).toLowerCase()} · ${left}</span>`;
      let to: [number, number, number];
      if (m && m.id !== from.id) to = this.powerLines.anchor(m, this.powerLines.anchor(from));
      else {
        const [wx, wy, wz] = this.sim.grid.tileWorld(t);
        to = [wx - (t.x + 0.5) + p.fx, wy + SLAB_TOP + 0.4, wz - (t.z + 0.5) + p.fz];
      }
      this.powerLines.showPreview(from, to, ok);
    }
    if (m) this.overlays.showFrame(m.roofId, m.x, m.z, m.size, ok ? 'ok' : 'bad');
    else this.overlays.showFrame(p.roofId, t.x, t.z, 1, 'hover');
    this.hud.showTip(x, y, `<b>➰ ${m ? machineName(m) : 'Wire'}</b>${line}`);
  }

  /** The wire tool's press: the first end, then the second (a wire between them, or the one already there comes down). */
  private wireAt(p: Pick, x: number, y: number): ActResult {
    const m = this.wireEndAt(p);
    const from = this.wireFrom ? this.sim.machine(this.wireFrom) : undefined;
    if (!m) {
      this.hud.showFail(from ? 'Aim at a second thing that makes, stores or uses power' : 'Aim at something that makes, stores or uses power', x, y);
      return 'none';
    }
    if (!this.inReach(m.roofId, m.x, m.z, m.size)) {
      this.hud.showFail(TOO_FAR, x, y);
      return 'none';
    }
    if (!from) {
      this.wireFrom = m.id;
      this.sfx.click();
      this.buildKey = '';
      return 'select';
    }
    if (from.id === m.id) {
      this.dropWireEnd();
      return 'none';
    }
    const r = this.sim.wires.connect(from, m);
    if ('problem' in r) {
      this.hud.showFail(r.problem, x, y);
      return 'none';
    }
    this.dropWireEnd();
    if (r.done === 'removed') this.hud.toast('Wire taken down<small>The Wire is back in your backpack.</small>', '', 2.2);
    this.sfx.click();
    return 'select'; // a quick reach, not the long build: the next wire can be picked at once
  }

  /** E23.4.2.2: the pipe tool's ghost and tip: one tile at a time; the tool stays in hand to lay the next. */
  private previewPipe(p: Pick, x: number, y: number) {
    const t = p.tile!;
    const pipes = this.sim.water.pipes;
    this.overlays.hideRadius();
    const why = pipes.layProblem(p.roofId, t.x, t.z) ?? (this.inReach(p.roofId, t.x, t.z, 1) ? undefined : TOO_FAR);
    this.overlays.showGhost(p.roofId, t.x, t.z, 1, !why, 0.12);
    const have = this.sim.inventory.available('pipe');
    const left = `${have} Pipe${have === 1 ? '' : 's'} at hand (the workbench makes them)`;
    this.hud.showTip(x, y, `<b>Pipe</b>Carries water from a pump or a reservoir to whatever stands beside it.<br>${why ? `<span class="bad">${why}</span>` : `<span class="ok">${this.press('E')} to lay · ${left}</span>`}`);
  }

  /** E23.4.2.2: lays one pipe tile (the tool stays in hand, tile by tile). */
  private layPipeAt(p: Pick, x: number, y: number): ActResult {
    const t = p.tile!;
    if (!this.inReach(p.roofId, t.x, t.z, 1)) {
      this.hud.showFail(TOO_FAR, x, y);
      return 'none';
    }
    const why = this.sim.water.pipes.layProblem(p.roofId, t.x, t.z);
    if (why) {
      this.hud.showFail(why, x, y);
      return 'none';
    }
    return this.sim.water.pipes.lay(p.roofId, t.x, t.z) ? 'build' : 'none';
  }

  /** Ground or a road in hand: the square it would cover, and why not where it can't. */
  private previewLaid(p: Pick, x: number, y: number, tool: LaidTool) {
    const t = p.tile!;
    const what = laidOf(tool);
    this.overlays.hideRadius();
    const why = this.laidProblem(what, p.roofId, t.x, t.z);
    // #916: ground in hand shows the joined-up surface it would make, not a green square
    const style = this.laidStyleInHand(tool);
    if (style) this.overlays.showPath(why ? [] : [t], why ? [t] : [], style);
    else this.overlays.showGhost(p.roofId, t.x, t.z, 1, !why, 0.08);
    const how = `${this.press('E')} to lay · hold and move to lay a run${this.fillOn ? ' (Fill is on: a whole patch)' : ''}`;
    const price = buildItem(this.sim, tool)?.cost.map((c) => c.name).join(', ');
    this.hud.showTip(x, y, `<b>${laidName(what)}</b>${LAID_TIP[laidKindOf(what)]} <small>${price ? `Costs ${price}` : 'Free'}</small><br>${why ? `<span class="bad">${why}</span>` : `<span class="ok">${how}</span>`}`);
  }

  /** Why a square of ground (or road) can't go here: the ground's rules, a chosen plot, then bloombot's reach. */
  private laidProblem(what: string, roofId: string, x: number, z: number): string | undefined {
    return this.sim.paths.layProblem(what, roofId, x, z) ?? (this.cozy.plotUnder(roofId, x, z, 1) ? PLOT_IN_WAY : undefined) ?? (this.inReach(roofId, x, z, 1) ? undefined : TOO_FAR);
  }

  /** Lays one square of ground or road; it stays in hand for the next. */
  private layPathAt(p: Pick, x: number, y: number, tool: LaidTool): ActResult {
    const t = p.tile!;
    const what = laidOf(tool);
    const why = this.laidProblem(what, p.roofId, t.x, t.z);
    if (why) {
      this.hud.showFail(why, x, y);
      return 'none';
    }
    if (!this.sim.paths.lay(what, p.roofId, t.x, t.z)) return 'none';
    this.placedNew(tool);
    this.markLaid(t.x, t.z);
    this.sfx.build();
    this.vfx.burst(this.tileVec(t, SLAB_TOP + 0.1), 6, { up: 1.0, size: 0.035, life: 0.6 });
    this.buildKey = '';
    return 'select';
  }

  /** Redraws the ground round a square whose paving changed (its neighbours draw the edge where grass meets it). */
  private markLaid(x: number, z: number) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const t = this.sim.grid.peek(GROUND, x + dx, z + dz);
        if (t) this.chunks.markTile(t);
      }
  }

  // ───────────── Build mode: drag a run, or fill a patch ─────────────

  /** Fill is on: a drag covers the whole patch between its ends (off: a run with at most one corner). */
  fillOn = false;
  /**
   * A run being dragged out: the input that holds it (a key, `Mouse0`, or a pad button), what was in hand, the
   * square it began on, the one it reaches now and the squares between (core/BuildShape).
   */
  private drag?: {
    input: string | number;
    tool: Tool;
    roofId: string;
    from: Cell;
    to: Cell;
    cells: Cell[];
    key: string;
    /** #920: a drag along the edges of squares (edging in hand, or Remove begun on edging): corner to corner */
    edges?: { from: Corner; to: Corner; list: Edge[] };
  };

  /** F / d-pad down in build mode: a drag fills the whole patch, or goes back to laying a run. */
  private toggleFill() {
    if (!this.building()) return;
    this.fillOn = !this.fillOn;
    this.hud.buildBar.fillOn = this.fillOn;
    this.hud.buildBar.render(this.hud.currentTool);
    this.buildKey = '';
    if (this.drag) this.drag.key = '';
    this.sfx.click();
    if (this.fillOn && this.sim.salvage.see('tip:fill')) this.hud.toast('Fill is on: hold {pulse} and move to cover a whole patch<small>Press {fillMode} again to go back to laying a run.</small>', 'gold', 4.5);
  }

  /** Can what is in hand be laid by dragging? (app/BuildDrag: never a piece of the house's furniture) */
  private dragTool(tool: Tool): boolean {
    return dragsAsRun(tool, this.buildRot);
  }

  /**
   * A mouse button went down on the world in the build view. The Place button begins a drag (or, for a piece that
   * doesn't drag, places it at once); any other button drops a drag in progress. True: the press was used.
   */
  private buildPress(button: number): boolean {
    if (!this.buildView()) return false;
    const a = this.resolveKey(`Mouse${button}`);
    if (a !== 'pulse' && a !== 'place') {
      if (this.wireFrom) {
        this.dropWireEnd(); // any other button lets go of a wire's first end
        return true;
      }
      if (!this.drag) return false;
      this.cancelDrag();
      return true;
    }
    this.pointerAt = performance.now(); // a press counts as using the mouse: it aims
    this.pointer.inside = true;
    if (this.bot) this.bot.lastInput = 'keys';
    if (!this.beginDrag(`Mouse${button}`)) this.botAct();
    return true;
  }

  /**
   * Place went down in the build view with something that drags in hand: the hold begins on the square aimed at.
   * False when there is nothing to drag (the press then places as a single press does).
   */
  private beginDrag(input: string | number): boolean {
    if (this.drag) return true;
    if (!this.buildView() || this.paused || this.hud.modalOpen) return false;
    const tool = this.hud.currentTool;
    if (!this.dragTool(tool)) return false;
    if (this.aimsAtWall(tool)) return false; // #854: a wall piece never drags into a run (nor Remove aimed at one)
    const p = this.buildAim().p;
    if (!p?.tile || this.sim.grid.roof(p.roofId)?.preview) return false;
    // a decoration in hand, aimed at one already placed or at a piece of the house's furniture: that press picks it up
    // (or says the piece is built in), never the start of a run
    if (decorType(tool) && this.cozy.decorOf(p.tile.occupantId)) return false;
    if (decorType(tool) && this.sim.house.isInside(p.roofId) && this.sim.house.furnitureAt(p.tile.x, p.tile.z)) return false;
    const at = { x: p.tile.x, z: p.tile.z };
    this.drag = { input, tool, roofId: p.roofId, from: at, to: at, cells: [at], key: '' };
    // #920: edging runs from grid corner to grid corner; so does Remove begun on a piece of edging
    if (edgingTool(tool) || (tool === 'remove' && this.edgeToLift(p))) {
      const c = cornerNear(p.fx, p.fz);
      this.drag.edges = { from: c, to: c, list: [] };
    }
    this.buildKey = '';
    return true;
  }

  /** Drops a drag in progress: nothing is laid. */
  private cancelDrag() {
    if (!this.drag) return;
    this.drag = undefined;
    this.overlays.hideDrag();
    this.edgingVis.hidePreview();
    this.buildKey = '';
  }

  /** The hold was let go: one square acts as a single press; more are laid (or lifted) together. */
  private endDrag(input: string | number) {
    const d = this.drag;
    if (!d || d.input !== input) return;
    this.drag = undefined;
    this.overlays.hideDrag();
    this.edgingVis.hidePreview();
    this.buildKey = '';
    if (d.tool !== this.hud.currentTool || !this.buildView()) return;
    if (d.edges) return d.edges.list.length ? this.commitEdgeDrag(d.tool, d.roofId, d.edges.list) : this.botAct();
    if (d.cells.length <= 1) return this.botAct();
    this.commitDrag(d.tool, d.roofId, d.cells, this.fillOn ? 'fill' : 'line');
  }

  /**
   * Per frame while a run is dragged out: follows the aim to its far end, and shows the squares it would lay (green)
   * and the ones it can't (red). True while more than one square is covered (it owns the preview then); with one
   * square the usual hologram shows.
   */
  private updateDrag(): boolean {
    const d = this.drag;
    if (!d) return false;
    if (d.tool !== this.hud.currentTool) {
      this.cancelDrag();
      return false;
    }
    if (typeof d.input === 'number') {
      // a pad button: polled (there is no "button up" event)
      const button = d.input;
      const pads = [...readGamepads()].filter((pad) => pad?.connected);
      if (!pads.length) this.cancelDrag();
      else if (!pads.some((pad) => pad?.buttons[button]?.pressed)) this.endDrag(button);
      if (!this.drag) return false;
    }
    if (d.edges) return this.updateEdgeDrag(d.tool, d.roofId, d.edges);
    const { p, x, y } = this.buildAim();
    if (p?.tile && p.roofId === d.roofId) d.to = { x: p.tile.x, z: p.tile.z };
    const b = this.bot!;
    const key = `${d.to.x},${d.to.z}|${this.fillOn}|${this.buildRot}|${Math.round(b.pose.x * 2)},${Math.round(b.pose.z * 2)}`;
    const now = performance.now();
    if (key === d.key && now - this.buildAt < 300) return d.cells.length > 1;
    d.key = key;
    this.buildAt = now;
    d.cells = dragCells(this.fillOn ? 'fill' : 'line', d.from, d.to);
    if (d.cells.length <= 1) {
      this.overlays.hideDrag();
      this.buildKey = '';
      return false;
    }
    const ok: TileData[] = [];
    const bad: TileData[] = [];
    let why: string | undefined;
    let budget = this.dragBudget(d.tool);
    // #925: laid ground is planned over the whole run as letting go lays it (a swap's refund pays toward it), so the
    // preview and what goes down agree: each square's other rules first, then the cost square by square
    const laid = laidTool(d.tool) ? laidOf(d.tool) : undefined;
    const costed = laid !== undefined && !!this.sim.groundCost.ofStyle(laid);
    const fine: TileData[] = [];
    for (const c of d.cells) {
      const t = this.sim.grid.get(d.roofId, c.x, c.z);
      if (!t) continue;
      const r = costed ? this.sim.groundCost.withoutCost(() => this.dragCheck(d.tool, d.roofId, c.x, c.z)) : this.dragCheck(d.tool, d.roofId, c.x, c.z);
      if (r === 'skip') continue;
      if (r === undefined && costed) fine.push(t);
      else if (r === undefined && budget > 0) {
        budget--;
        ok.push(t);
      } else {
        bad.push(t);
        why ??= r ?? this.dragShort(d.tool);
      }
    }
    const plan = costed ? this.sim.groundCost.planDrag(laid!, fine) : undefined;
    if (plan)
      fine.forEach((t, i) => {
        if (plan.ok[i]) ok.push(t);
        else {
          bad.push(t);
          why ??= this.dragShort(d.tool);
        }
      });
    const removing = d.tool === 'remove';
    // lifting shows in red (as Remove's single hologram does); laying shows what goes down in green, the rest red
    // (#916: ground in hand shows the joined-up surface it would make instead)
    const style = laidTool(d.tool) ? this.laidStyleInHand(d.tool) : undefined;
    if (style) this.overlays.showPath(ok, bad, style);
    else {
      this.overlays.showDrag(removing ? [] : ok, removing ? ok : bad);
      this.overlays.hideGhost();
    }
    this.overlays.hideFrame();
    this.overlays.hideRadius();
    const n = ok.length;
    const what = removing ? 'to lift' : 'to lay';
    const count = `${n} square${n === 1 ? '' : 's'} ${what}`;
    const rest = !removing && bad.length ? `<br><span class="bad">${bad.length} can’t go: ${why}</span>` : '';
    // #925: what the squares that go down cost before letting go, and how many of them it runs to when short
    const cost = !removing && plan?.text ? ` <small>${plan.text}</small>` : '';
    this.hud.showTip(x, y, `<b>${this.dragName(d.tool)}</b>${count}${cost}${rest}<br><span class="ok">Let go to ${removing ? 'lift them' : 'lay them'} · ${this.hudKey('cancel')} to stop</span>`);
    return true;
  }

  /** #916: the surface the ground in hand would make (undefined: a road, or a style the renderer doesn't draw yet). */
  private laidStyleInHand(tool: LaidTool): SurfaceStyle | undefined {
    const what = laidOf(tool);
    if (what === 'road' || !isGroundStyle(what)) return undefined;
    return laidSurface({ laid: groundStyle(what).type, laidStyle: what } as TileData);
  }

  /** What a drag is laying, for its tip. */
  private dragName(tool: Tool): string {
    const dk = decorType(tool);
    return tool === 'remove' ? '🧹 Remove' : tool === 'pipe' ? 'Pipe' : laidTool(tool) ? laidName(laidOf(tool)) : (DECOR_OPTION[dk ?? '']?.name ?? 'Decoration');
  }

  /** How many squares of this the pack (and the store in reach) can pay for: pipes are made; the rest are free (#925: laid ground is planned square by square: GroundCost.planDrag). */
  private dragBudget(tool: Tool): number {
    return tool === 'pipe' ? this.sim.inventory.available('pipe') : Infinity;
  }

  /** What to say for the squares a drag can't pay for. */
  private dragShort(tool: Tool): string {
    if (laidTool(tool)) {
      const c = this.sim.groundCost.ofStyle(laidOf(tool)); // #925: laid ground costs its material
      if (c) return `not enough ${MATERIALS[c.item].name}`;
    }
    return tool === 'pipe' ? 'not enough Pipes (the workbench makes them)' : 'it doesn’t fit';
  }

  /**
   * One square of a drag: undefined when it can be laid (or lifted), 'skip' when there is nothing to do there (the
   * same thing is already laid; nothing to lift), else why not.
   */
  private dragCheck(tool: Tool, roofId: string, x: number, z: number): string | undefined {
    const t = this.sim.grid.get(roofId, x, z);
    if (!t) return 'skip';
    if (tool === 'remove') {
      const has = !!this.cozy.decorOf(t.occupantId) || (roofId === GROUND && !t.occupantId && (this.sim.water.pipes.has(x, z) || !!t.laid));
      return !has ? 'skip' : this.inReach(roofId, x, z, 1) ? undefined : TOO_FAR;
    }
    if (laidTool(tool)) return roofId === GROUND && this.sim.paths.laidAt(x, z) === laidOf(tool) ? 'skip' : this.laidProblem(laidOf(tool), roofId, x, z);
    if (tool === 'pipe') {
      if (roofId === GROUND && this.sim.water.pipes.has(x, z)) return 'skip';
      return this.sim.water.pipes.layProblem(roofId, x, z) ?? (this.inReach(roofId, x, z, 1) ? undefined : TOO_FAR);
    }
    const dk = decorType(tool);
    return dk ? this.decorProblem(dk, roofId, x, z, this.buildRot) : 'skip';
  }

  /**
   * Lays (or lifts) every square of a drag that can be, from where it began: one sound, a few puffs, one build
   * gesture, and a note only if some squares were left out. Remove lifts decorations, pipes and paving, the top
   * thing on each square; a machine is only ever taken down by a single press on it.
   */
  private commitDrag(tool: Tool, roofId: string, cells: Cell[], shape: DragShape) {
    const dirs = rowDirs(shape, cells); // which way each square's rows run (#918's tilled soil)
    const dk = decorType(tool);
    let done = 0;
    let left = 0;
    let why: string | undefined;
    const puffs: TileData[] = [];
    for (const [i, c] of cells.entries()) {
      const t = this.sim.grid.get(roofId, c.x, c.z);
      if (!t) continue;
      const r = this.dragCheck(tool, roofId, c.x, c.z);
      if (r === 'skip') continue;
      let ok = r === undefined;
      if (ok) {
        if (tool === 'remove') {
          const d = this.cozy.decorOf(t.occupantId);
          if (d) {
            this.cozy.removeDecor(d.roofId, d.x, d.z);
            this.markDecor(d.roofId, d.x, d.z);
          } else if (this.sim.water.pipes.has(c.x, c.z)) ok = this.sim.water.pipes.lift(c.x, c.z);
          else {
            ok = this.sim.paths.lift(c.x, c.z);
            if (ok) this.markLaid(c.x, c.z);
          }
        } else if (laidTool(tool)) {
          ok = this.sim.paths.lay(laidOf(tool), roofId, c.x, c.z, dirs[i]);
          if (ok) {
            this.markLaid(c.x, c.z);
            this.placedNew(tool);
          }
        } else if (tool === 'pipe') ok = this.sim.water.pipes.lay(roofId, c.x, c.z);
        else if (dk) {
          ok = !this.cozy.placeDecor(dk, this.buildRot, roofId, c.x, c.z);
          if (ok) {
            this.markDecor(roofId, c.x, c.z);
            this.placedNew(tool);
          }
        }
      }
      if (ok) {
        done++;
        if (puffs.length < DRAG_PUFFS) puffs.push(t);
      } else {
        left++;
        why ??= r ?? this.dragShort(tool);
      }
    }
    this.buildKey = '';
    this.botPreviewKey = '';
    const removing = tool === 'remove';
    if (!done) {
      if (left) this.hud.showFail(why ?? 'Not enough room here');
      return;
    }
    for (const t of puffs) this.vfx.burst(this.tileVec(t, SLAB_TOP + 0.15), removing ? 4 : 5, { up: removing ? 1.0 : 1.3, size: 0.035, life: 0.6 });
    if (removing) this.sfx.click();
    else this.sfx.build();
    const b = this.bot;
    const last = cells[cells.length - 1];
    if (b && roofId === b.pose.roofId && !b.walking) b.faceToward(last.x + 0.5, last.z + 0.5);
    this.botAnim('select'); // a light gesture, so the next run can begin straight away (assembling would make it wait)
    if (left) this.hud.toast(`${done} of ${done + left} squares ${removing ? 'lifted' : 'laid'}<small>The rest were left: ${why}.</small>`, '', 3.2);
  }

  // ───────────── #920: edging along the edges of squares ─────────────

  /** The edge a press aims at: the side of the square nearest the aim (from a pad with no cursor, Bloombot's side). */
  private edgeAim(p: Pick): Edge {
    const b = this.bot;
    return edgeNear(p.fx, p.fz, b && b.pose.roofId === p.roofId ? { x: b.pose.x, z: b.pose.z } : undefined);
  }

  /** Is either square beside an edge within Bloombot's reach? */
  private edgeInReach(roofId: string, e: Edge): boolean {
    return edgeCells(e).some((c) => this.inReach(roofId, c.x, c.z, 1));
  }

  /** Why edging can't go on an edge ('skip': it's already that high), from the ground's rules then Bloombot's reach. */
  private edgingProblem(et: { mat: EdgingMaterial; h: EdgingHeight }, roofId: string, e: Edge): EdgeCheck {
    return this.sim.edging.layProblem(et.mat, et.h, roofId, e) ?? (this.edgeInReach(roofId, e) ? undefined : TOO_FAR);
  }

  /** "🧱 1 Clay for 4 edges · 7 on hand" (what a piece of edging costs, as #925's laid ground says it). */
  private edgingCostWords(et: { mat: EdgingMaterial; h: EdgingHeight }): string {
    const c = EDGING_COST[et.mat];
    return `${MATERIALS[c.item].icon} ${edgingRate(et.mat, et.h)} · ${this.sim.groundCost.available(c)} on hand`;
  }

  /** What laying `et` on an edge costs now (nothing when it's already paid for, or it can't go there). */
  private edgingCost(et: { mat: EdgingMaterial; h: EdgingHeight }, e: Edge) {
    const was = this.sim.edging.get(e);
    const to = Edging.next(was, et.mat, et.h);
    return to ? this.sim.edging.costOf(et.mat, to - (was?.h ?? 0)) : {};
  }

  /** Edging in hand: the edge it would go on, as it would stand, and why not where it can't. */
  private previewEdging(p: Pick, x: number, y: number, et: { mat: EdgingMaterial; h: EdgingHeight }) {
    this.overlays.hideGhost();
    this.overlays.hideFrame();
    this.overlays.hideRadius();
    const e = this.edgeAim(p);
    const why = this.edgingProblem(et, p.roofId, e);
    const was = this.sim.edging.get(e);
    const to = (Edging.next(was, et.mat, et.h) ?? Math.max(was?.h ?? 0, et.h)) as EdgingHeight;
    this.edgingVis.showPreview([{ edge: e, piece: { mat: et.mat, h: to }, ok: !why }]);
    const raise = !why && !!was;
    const n = Object.values(this.edgingCost(et, e))[0];
    const pay = !why && n ? ` (uses ${n} ${this.sim.edging.itemName(et.mat)})` : '';
    const bad = why === 'skip' ? `Already ${edgingHigh(et.mat, was!.h)} here` : why;
    const how = `${this.press('E')} to ${raise ? 'raise it' : 'lay'}${pay} · hold and move to lay a run${this.fillOn ? ' (Fill is on: a closed bed)' : ''}`;
    this.hud.showTip(x, y, `<b>${edgingTitle(et.mat, et.h)}</b>${et.h === 2 ? 'Too high for Bloombot to step over.' : 'Low enough for Bloombot to step over.'} <small>${this.edgingCostWords(et)}</small><br>${bad ? `<span class="bad">${bad}</span>` : `<span class="ok">${how}</span>`}`);
  }

  /** Lays edging on the edge aimed at (or raises low edging, with the two-high tool); it stays in hand for the next. */
  private layEdgingAt(p: Pick, x: number, y: number, et: { mat: EdgingMaterial; h: EdgingHeight }): ActResult {
    const e = this.edgeAim(p);
    const why = this.edgingProblem(et, p.roofId, e);
    if (why) {
      this.hud.showFail(why === 'skip' ? `Already ${edgingHigh(et.mat, this.sim.edging.get(e)!.h)} here` : why, x, y);
      return 'none';
    }
    if (!this.sim.inventory.canPay(this.edgingCost(et, e))) {
      this.hud.showFail(`You need ${this.sim.edging.itemName(et.mat)} for ${EDGING_WORD[et.mat]} edging`, x, y);
      return 'none';
    }
    if (!this.sim.edging.lay(et.mat, et.h, p.roofId, e)) return 'none';
    this.edgingPuff([e]);
    this.sfx.build();
    this.buildKey = '';
    return 'select';
  }

  /** A few puffs of dust along edging just laid or picked up. */
  private edgingPuff(edges: readonly Edge[], lifting = false) {
    const l = this.sim.grid.layer(GROUND)!;
    for (const e of edges.slice(0, DRAG_PUFFS)) {
      const [mx, mz] = e.dir === 'h' ? [e.x + 0.5, e.z] : [e.x, e.z + 0.5];
      this.vfx.burst(new pc.Vec3(l.origin[0] + mx, l.origin[1] + l.height + SLAB_TOP + 0.15, l.origin[2] + mz), lifting ? 4 : 5, { up: lifting ? 1.0 : 1.3, size: 0.035, life: 0.6 });
    }
  }

  /**
   * Remove aimed at edging: the edge it is nearest, when that's close (a quarter of a square), or, on a square with
   * nothing else to take away, the edging on its side nearest the aim (Bloombot's side, from a pad).
   */
  private edgeToLift(p: Pick): Edge | undefined {
    if (p.roofId !== GROUND || !this.sim.edging.count() || !p.tile) return undefined;
    const e = this.edgeAim(p);
    const d = e.dir === 'h' ? Math.abs(p.fz - e.z) : Math.abs(p.fx - e.x);
    if (this.sim.edging.get(e) && d <= 0.25) return e;
    const t = p.tile;
    if (t.occupantId || this.sim.water.pipes.has(t.x, t.z) || this.sim.paths.styleAt(t.x, t.z) || this.wireAimed(p)) return undefined;
    const b = this.bot;
    const toward = b && b.pose.roofId === p.roofId ? { x: b.pose.x, z: b.pose.z } : { x: p.fx, z: p.fz };
    let best: Edge | undefined;
    let bestD = Infinity;
    const sides: Edge[] = [
      { dir: 'h', x: t.x, z: t.z },
      { dir: 'h', x: t.x, z: t.z + 1 },
      { dir: 'v', x: t.x, z: t.z },
      { dir: 'v', x: t.x + 1, z: t.z },
    ];
    for (const q of sides) {
      if (!this.sim.edging.get(q)) continue;
      const [mx, mz] = q.dir === 'h' ? [q.x + 0.5, q.z] : [q.x, q.z + 0.5];
      const dd = Math.hypot(mx - p.fx, mz - p.fz) + 0.01 * Math.hypot(mx - toward.x, mz - toward.z);
      if (dd < bestD) [best, bestD] = [q, dd];
    }
    return best;
  }

  private previewLiftEdging(p: Pick, x: number, y: number, e: Edge) {
    const was = this.sim.edging.get(e)!;
    this.overlays.hideGhost();
    this.overlays.hideFrame();
    this.edgingVis.showPreview([{ edge: e, piece: was, ok: false }]);
    const far = !this.edgeInReach(p.roofId, e);
    const back = ` (its ${this.sim.edging.itemName(was.mat)} goes back into your pack)`;
    this.hud.showTip(x, y, `<b>🧹 Pick up the ${EDGING_WORD[was.mat]} edging</b>${far ? `<span class="bad">${TOO_FAR}</span>` : `${this.press('E')} to pick up ${was.h === 2 ? 'the top row' : 'it'}${back} · hold and move to pick up a run`}`);
  }

  private liftEdgingAt(p: Pick, x: number, y: number, e: Edge): ActResult {
    if (!this.edgeInReach(p.roofId, e)) {
      this.hud.showFail(TOO_FAR, x, y);
      return 'none';
    }
    if (!this.sim.edging.lift(e)) return 'none';
    this.edgingPuff([e], true);
    this.sfx.click();
    this.buildKey = '';
    return 'select';
  }

  /** One edge of a drag: undefined when it can be laid (or picked up), 'skip' when there's nothing to do, else why not. */
  private edgeDragCheck(tool: Tool, roofId: string, e: Edge): EdgeCheck {
    if (tool === 'remove') return !this.sim.edging.get(e) ? 'skip' : this.edgeInReach(roofId, e) ? undefined : TOO_FAR;
    const et = edgingTool(tool);
    return et ? this.edgingProblem(et, roofId, e) : 'skip';
  }

  /**
   * Per frame while edging is dragged out along the grid lines: the edges it would lay (green) or pick up (red), and
   * the ones it can't, as the edging would stand. False while the drag is still on its first corner (the single
   * edge's preview shows then).
   */
  private updateEdgeDrag(tool: Tool, roofId: string, d: { from: Corner; to: Corner; list: Edge[] }): boolean {
    const { p, x, y } = this.buildAim();
    if (p && p.roofId === roofId) d.to = cornerNear(p.fx, p.fz);
    d.list = dragEdges(this.fillOn ? 'fill' : 'line', d.from, d.to);
    if (!d.list.length) {
      this.edgingVis.hidePreview();
      return false;
    }
    const removing = tool === 'remove';
    const et = edgingTool(tool);
    let budget = et ? this.sim.edging.affordable(et.mat) : Infinity;
    const items: { edge: Edge; piece: { mat: EdgingMaterial; h: EdgingHeight }; ok: boolean }[] = [];
    let n = 0;
    let bad = 0;
    let why: string | undefined;
    for (const e of d.list) {
      const r = this.edgeDragCheck(tool, roofId, e);
      if (r === 'skip') continue;
      const was = this.sim.edging.get(e);
      const piece = removing ? was! : { mat: et!.mat, h: (Edging.next(was, et!.mat, et!.h) ?? et!.h) as EdgingHeight };
      const adds = removing ? 0 : piece.h - (was?.h ?? 0);
      if (r === undefined && budget >= adds) {
        budget -= adds;
        n++;
        items.push({ edge: e, piece, ok: !removing });
      } else {
        bad++;
        why ??= r ?? `not enough ${et ? this.sim.edging.itemName(et.mat) : ''}`.trim();
        if (!removing) items.push({ edge: e, piece, ok: false });
      }
    }
    this.edgingVis.showPreview(items);
    this.overlays.hideGhost();
    this.overlays.hideFrame();
    this.overlays.hideRadius();
    this.overlays.hideDrag();
    const name = removing ? '🧹 Pick up edging' : edgingTitle(et!.mat, et!.h);
    const count = `${n} edge${n === 1 ? '' : 's'} ${removing ? 'to pick up' : 'to lay'}`;
    const rest = bad ? `<br><span class="bad">${bad} can’t go: ${why}</span>` : '';
    this.hud.showTip(x, y, `<b>${name}</b>${count}${rest}<br><span class="ok">Let go to ${removing ? 'pick them up' : 'lay them'} · ${this.hudKey('cancel')} to stop</span>`);
    return true;
  }

  /** Lays (or picks up) every edge of a drag that can be: one sound, a few puffs, a note only if some were left. */
  private commitEdgeDrag(tool: Tool, roofId: string, edges: readonly Edge[]) {
    const removing = tool === 'remove';
    const et = edgingTool(tool);
    // Bloombot's reach first (the sim's own rules are checked as the whole drag goes down at once)
    let left = 0;
    let why: string | undefined;
    const reach: Edge[] = [];
    const seen = new Set<string>();
    for (const e of edges) {
      if (seen.has(edgeKey(e))) continue;
      seen.add(edgeKey(e));
      if (removing && !this.sim.edging.get(e)) continue;
      if (this.edgeInReach(roofId, e)) reach.push(e);
      else if (removing || this.sim.edging.layProblem(et!.mat, et!.h, roofId, e) !== 'skip') {
        left++;
        why ??= TOO_FAR;
      }
    }
    let puffs: Edge[] = [];
    if (removing) puffs = this.sim.edging.liftMany(reach);
    else if (et) {
      const r = this.sim.edging.layMany(et.mat, et.h, roofId, reach);
      puffs = r.done;
      left += r.left;
      why ??= r.why;
    }
    const done = puffs.length;
    this.buildKey = '';
    this.botPreviewKey = '';
    if (!done) {
      if (left) this.hud.showFail(why ?? 'Not enough room here');
      return;
    }
    this.edgingPuff(puffs, removing);
    if (removing) this.sfx.click();
    else this.sfx.build();
    const b = this.bot;
    const last = edges[edges.length - 1];
    if (b && roofId === b.pose.roofId && !b.walking) b.faceToward(last.x + 0.5, last.z + 0.5);
    this.botAnim('select'); // a light gesture, so the next run can begin straight away
    if (left) this.hud.toast(`${done} of ${done + left} edges ${removing ? 'picked up' : 'laid'}<small>The rest were left. ${why}.</small>`, '', 3.2);
  }

  private previewRemove(p: Pick, x: number, y: number) {
    const t = p.tile!;
    const d = this.cozy.decorOf(t.occupantId);
    this.overlays.hideRadius();
    const lift = this.edgeToLift(p);
    if (lift) return this.previewLiftEdging(p, x, y, lift);
    if (!d && p.roofId === GROUND && !t.occupantId && this.sim.water.pipes.has(t.x, t.z)) {
      // E23.4.2.2: a pipe tile lifts back into the pack (its Pipe)
      this.overlays.showGhost(p.roofId, t.x, t.z, 1, false, 0.12);
      this.hud.showTip(x, y, `<b>🧹 Lift the pipe</b>${this.press('E')} to lift the pipe (it goes back into your pack)`);
      return;
    }
    const wire = !d && !t.occupantId ? this.wireAimed(p) : undefined;
    if (wire) {
      // a wire placed by hand: it shows red between its ends
      const [a, b] = [this.sim.machine(wire[0])!, this.sim.machine(wire[1])!];
      this.overlays.hideGhost();
      this.overlays.showFrame(p.roofId, t.x, t.z, 1, 'bad');
      this.powerLines.showPreview(a, this.powerLines.anchor(b), false);
      const far = !this.inReach(p.roofId, t.x, t.z, 1);
      this.hud.showTip(x, y, `<b>🧹 Take the wire down</b>${machineName(a)} to ${machineName(b)}<br>${far ? `<span class="bad">${TOO_FAR}</span>` : `<span class="ok">${this.press('E')} to take down the wire (it goes back into your pack)</span>`}`);
      return;
    }
    const laid = !d && p.roofId === GROUND && !t.occupantId ? t.laid : undefined;
    if (laid) {
      // a laid square (ground or a road) lifts, and the ground under it comes back
      this.overlays.showGhost(p.roofId, t.x, t.z, 1, false, 0.08);
      const far = !this.inReach(p.roofId, t.x, t.z, 1);
      this.hud.showTip(x, y, `<b>🧹 Lift the ${laidName(this.sim.paths.laidAt(t.x, t.z) ?? 'road').toLowerCase()}</b>${far ? `<span class="bad">${TOO_FAR}</span>` : `${this.press('E')} to lift it · hold and move to lift a run`}`);
      return;
    }
    if (!d) {
      this.overlays.hideGhost();
      this.overlays.showFrame(p.roofId, t.x, t.z, 1, 'hover');
      this.hud.showTip(x, y, '<b>🧹 Remove</b>Aim at a decoration to remove or pick up a piece');
      return;
    }
    const o = DECOR_OPTION[d.kind];
    const far = !this.inReach(p.roofId, t.x, t.z, 1);
    // the decoration aimed at lights up red (#849: its whole footprint): removing it is free and instant
    this.overlays.showGhost(p.roofId, d.x, d.z, decorSize(d.kind, d.rot), false, 0.4, this.bot ? { kind: 'decor', decor: d.kind, rot: d.rot } : undefined);
    const how = far ? `<span class="bad">${TOO_FAR}</span>` : `<span class="ok">${this.press('E')} to remove${this.bot ? ` · ${this.press('Q')} to pick up and move` : ''}</span>`;
    this.hud.showTip(x, y, `<b>${o?.icon ?? ''} ${o?.name ?? d.kind}</b>${how}`);
  }

  /** Why a decoration in hand can't go here (the tile's rules, reach, and not on top of bloombot if it's solid). */
  private decorProblem(kind: string, roofId: string, x: number, z: number, rot = 0): string | undefined {
    // E23.3.5: line lights hang on a power pole's lines (aim at the pole) instead of standing on a tile
    if (LIGHT[kind]?.line) {
      const o = DECOR_OPTION[kind];
      if (o && !this.cozy.isDecorUnlocked(o)) return `Unlocks when ${this.cozy.hint(o.unlock)}`;
      const hang = this.sim.lights.canHang(kind, roofId, x, z);
      if (hang) return hang;
      const pole = this.sim.lights.poleNear(roofId, x, z)!;
      return this.inReach(roofId, pole.x, pole.z, pole.size) ? undefined : TOO_FAR;
    }
    const why = this.cozy.canDecorate(kind, roofId, x, z, rot);
    if (why) return why;
    // #849: `x`, `z` is a big piece's north-west square; reach and Bloombot's feet are measured over all of it
    const [w, d] = decorSize(kind, rot);
    if (!this.inReach(roofId, x, z, w, d)) return TOO_FAR;
    const b = this.bot;
    if (b && DECOR_OPTION[kind]?.solid && b.pose.roofId === roofId && Math.abs(b.pose.x - (x + w / 2)) < w / 2 + BOT.radius && Math.abs(b.pose.z - (z + d / 2)) < d / 2 + BOT.radius) return 'Bloombot is standing there';
    return undefined;
  }

  /** Places the decoration in hand on a tile (free); it stays in hand for the next one. */
  private placeDecorAt(p: Pick, x: number, y: number, kind: string): ActResult {
    const t = p.tile!;
    const line = !!LIGHT[kind]?.line;
    const [ax, az] = line ? [t.x, t.z] : decorAnchor(kind, this.buildRot, t.x, t.z, this.botFrom(p.roofId));
    const why = this.decorProblem(kind, p.roofId, ax, az, this.buildRot) ?? (line ? this.sim.lights.hang(kind, p.roofId, t.x, t.z) : this.cozy.placeDecor(kind, this.buildRot, p.roofId, ax, az));
    if (why) {
      this.hud.showFail(why, x, y);
      return 'none';
    }
    this.placedNew(`decor:${kind}`);
    if (line) {
      this.sfx.build();
      this.vfx.burst(this.tileVec(t, SLAB_TOP + 1.0), 8, { up: 1.2, size: 0.04, life: 0.8 });
      this.buildKey = '';
      return 'select';
    }
    this.markDecor(p.roofId, ax, az);
    this.sfx.build();
    this.vfx.burst(this.tileVec(t, SLAB_TOP + 0.2), 8, { up: 1.6, size: 0.04, life: 0.8 });
    this.buildKey = '';
    return 'select';
  }

  /** "the bed" to "The bed" */
  private static cap(s: string): string {
    return s[0].toUpperCase() + s.slice(1);
  }

  /** #875: the piece of the house's furniture right in front of Bloombot (not through a wall), if any. */
  private pieceInFront() {
    const b = this.bot;
    const h = this.sim.house;
    if (!b || !h.isInside(b.pose.roofId)) return undefined;
    const f = b.front();
    return h.connected(Math.floor(b.pose.x), Math.floor(b.pose.z), f.x, f.z) ? h.furnitureAt(f.x, f.z) : undefined;
  }

  /**
   * #875: picks a piece of the house's furniture up to move it: it goes into Bloombot's hands as a hologram, turned as
   * it stands, and stays where it is until it is put down somewhere new (Back leaves it where it was).
   */
  private pickUpFurniture(f: HouseFurniture) {
    this.buildRot = f.rot;
    this.selectTool(`furniture:${f.id}`);
    this.bot?.visuals.play('interact');
    this.hud.toast(`${Game.cap(f.name)} in hand<small>Aim at the new spot and press ${this.hudKey('pulse')}. ${this.hudKey('rotate')} turns the piece, and ${this.hudKey('cancel')} leaves everything as it was.</small>`, '', 3.2);
  }

  /** #875: where a piece in hand would stand, aimed at a square: about its middle (its north-west square). */
  private pieceAnchor(id: HouseFurniture['id'], t: { x: number; z: number }): HouseFurniture | undefined {
    const f = this.sim.house.furniture().find((p) => p.id === id);
    if (!f) return undefined;
    const at = furnitureAt(f, 0, 0, this.buildRot);
    return furnitureAt(f, t.x - Math.floor((at.w - 1) / 2), t.z - Math.floor((at.d - 1) / 2), this.buildRot);
  }

  /** #875: why the piece in hand can't go there: the house's rules, Bloombot's reach and Bloombot's own square. */
  private furnitureProblem(roofId: string, to: HouseFurniture): string | undefined {
    const h = this.sim.house;
    if (!h.isInside(roofId)) return 'Furniture stays in the house';
    const b = this.bot?.pose;
    const why = h.placeProblem(to.id, to.x, to.z, to.rot, b && h.isInside(b.roofId) ? { x: b.x, z: b.z } : undefined);
    if (why) return why;
    // #855: never in front of a piece hung on the wall there
    const hung = this.cozy.wallPieceBehind(to);
    if (hung) return `The ${(DECOR_OPTION[hung.kind]?.name ?? 'piece').toLowerCase()} on the wall is in the way: take it down first`;
    return this.inReach(roofId, to.x, to.z, to.w, to.d) ? undefined : TOO_FAR;
  }

  /** #875: the hologram of the piece in hand where it would go, green where it can, red (and why) where it can't. */
  private previewFurniture(p: Pick, x: number, y: number, id: HouseFurniture['id']) {
    const to = this.pieceAnchor(id, p.tile!);
    if (!to) return this.overlays.hideGhost();
    const why = this.furnitureProblem(p.roofId, to);
    this.overlays.hideRadius();
    this.overlays.showGhost(p.roofId, to.x, to.z, [to.w, to.d], !why, 1, this.bot ? { kind: 'furniture', piece: to } : undefined);
    this.hud.showTip(x, y, `<b>${Game.cap(to.name)}</b>${why ? `<span class="bad">${why}</span>` : `<span class="ok">${this.press('E')} to put it here · ${this.turnHint()}</span>`}`);
  }

  /** #875: a piece of the house's furniture aimed at with a decoration in hand: it can be picked up to move (or is built in). */
  private previewPiece(p: Pick, x: number, y: number, f: HouseFurniture) {
    this.overlays.hideGhost();
    this.overlays.hideRadius();
    this.overlays.showFrame(p.roofId, f.x, f.z, [f.w, f.d], this.sim.house.movable(f) ? 'info' : 'bad');
    this.hud.showTip(x, y, `<b>${Game.cap(f.name)}</b>${this.sim.house.movable(f) ? `<span class="ok">${this.press('E')} to pick up and move</span>` : `<span class="bad">${this.sim.house.placeProblem(f.id, f.x, f.z, f.rot)}</span>`}`);
  }

  /** #875: puts the piece in hand down where it is aimed: it moves there, and Bloombot's hands are free again. */
  private placeFurnitureAt(p: Pick, x: number, y: number, id: HouseFurniture['id']): ActResult {
    const to = this.pieceAnchor(id, p.tile!);
    if (!to) {
      this.selectTool('pulse');
      return 'none';
    }
    const b = this.bot?.pose;
    const h = this.sim.house;
    const why = this.furnitureProblem(p.roofId, to) ?? h.move(id, to.x, to.z, to.rot, b && h.isInside(b.roofId) ? { x: b.x, z: b.z } : undefined);
    if (why) {
      this.hud.showFail(why, x, y);
      return 'none';
    }
    this.sfx.build();
    this.vfx.burst(this.tileVec(p.tile!, SLAB_TOP + 0.3), 8, { up: 1.2, size: 0.04, life: 0.7 });
    this.selectTool('pulse');
    this.buildKey = '';
    return 'build';
  }

  /** Removes the decoration on a tile (free, instant); with `pickUp` it goes into bloombot's hands, turned as it was. */
  private removeDecorAt(p: Pick, x: number, y: number, pickUp: boolean): ActResult {
    const t = p.tile!;
    const d = this.cozy.decorOf(t.occupantId);
    // E23.4.2.2: the remove tool lifts a pipe tile (its Pipe back into the pack)
    if (!d && !pickUp && p.roofId === GROUND && !t.occupantId && this.sim.water.pipes.has(t.x, t.z)) {
      if (!this.inReach(p.roofId, t.x, t.z, 1)) {
        this.hud.showFail(TOO_FAR, x, y);
        return 'none';
      }
      return this.sim.water.pipes.lift(t.x, t.z) ? 'build' : 'none';
    }
    // a wire placed by hand, aimed at between its two ends, comes down (its Wire back into the pack)
    const wire = !d && !pickUp && !t.occupantId ? this.wireAimed(p) : undefined;
    if (wire) {
      if (!this.inReach(p.roofId, t.x, t.z, 1)) {
        this.hud.showFail(TOO_FAR, x, y);
        return 'none';
      }
      this.sim.wires.remove(wire);
      this.hud.toast('Wire taken down<small>The Wire is back in your backpack.</small>', '', 2.2);
      this.sfx.click();
      this.buildKey = '';
      return 'select'; // a quick reach, not the long build
    }
    // #920: edging aimed at comes up a course at a time, its material back in the pack
    const lift = !pickUp ? this.edgeToLift(p) : undefined;
    if (lift) return this.liftEdgingAt(p, x, y, lift);
    // E21.3: the remove tool also takes down a machine, giving its whole recipe back
    const occ = !d && !pickUp ? this.sim.occupant(t) : undefined;
    // E23.3.5: a pole with lights on its lines: the lights come down first (the pole stays)
    const poleLights = !d ? this.sim.lights.onPole(this.sim.occupant(t)) : undefined;
    if (poleLights) {
      if (!this.inReach(p.roofId, t.x, t.z, 1)) {
        this.hud.showFail(TOO_FAR, x, y);
        return 'none';
      }
      this.sim.lights.unhang(this.sim.occupant(t));
      this.sfx.click();
      if (pickUp) this.selectTool(`decor:${poleLights}`);
      this.buildKey = '';
      return 'select';
    }
    if (occ && occ.type !== 'core' && !occ.starter) {
      if (!this.inReach(p.roofId, t.x, t.z, 1)) {
        this.hud.showFail(TOO_FAR, x, y);
        return 'none';
      }
      if (this.sim.build.remove(occ.id)) {
        this.machines.remove(occ.id);
        for (const c of this.sim.grid.footprint(occ.roofId, occ.x, occ.z, occ.size)) if (c) this.chunks.markTile(c);
        this.hud.toast(`${machineName(occ)} taken down<small>Everything it was built from is back in your backpack.</small>`, '', 2.4);
        return 'build';
      }
    }
    if (!d && !pickUp && p.roofId === GROUND && !t.occupantId && t.laid) {
      if (!this.inReach(p.roofId, t.x, t.z, 1)) {
        this.hud.showFail(TOO_FAR, x, y);
        return 'none';
      }
      if (!this.sim.paths.lift(t.x, t.z)) return 'none';
      this.markLaid(t.x, t.z);
      this.sfx.click();
      this.buildKey = '';
      return 'select';
    }
    if (!d) {
      this.hud.showFail('Aim at a decoration', x, y);
      return 'none';
    }
    if (!this.inReach(p.roofId, t.x, t.z, 1)) {
      this.hud.showFail(TOO_FAR, x, y);
      return 'none';
    }
    this.cozy.removeDecor(d.roofId, d.x, d.z);
    this.markDecor(d.roofId, d.x, d.z);
    this.vfx.burst(this.tileVec(t, SLAB_TOP + 0.2), 6, { up: 1.2, size: 0.035, life: 0.6 });
    const o = DECOR_OPTION[d.kind];
    if (pickUp && o) {
      this.buildRot = d.rot;
      this.selectTool(`decor:${d.kind}`);
      this.hud.toast(`${o.icon} ${o.name} in hand<small>Aim at a spot and press ${this.hudKey('pulse')}, or ${this.hudKey('cancel')} to put it away.</small>`, '', 2.6);
    } else this.sfx.click();
    this.buildKey = '';
    return 'select';
  }

  // ───────────── #854: pieces hung on the house's walls ─────────────

  /** #854: a wall piece in hand hangs at the high spot (the turn keys move it up and down; aiming at a wall sets it) */
  private wallHigh = false;
  /** #857: the photo a photo frame picked up off a wall still shows (it goes back up with it): its id and small copy */
  private wallPhoto?: { id: string; data: string };

  /** #854: the wall piece in hand, if any. */
  private wallKind(tool: Tool = this.hud.currentTool): string | undefined {
    const dk = decorType(tool);
    return dk && isWallPiece(dk) ? dk : undefined;
  }

  /** #854: is a wall what the build view aims at now: a wall piece in hand, or Remove aimed at a piece on a wall? */
  private aimsAtWall(tool: Tool = this.hud.currentTool): boolean {
    if (!this.bot || !this.sim.house.isInside(this.bot.pose.roofId)) return false;
    if (this.wallKind(tool)) return true;
    return tool === 'remove' && !!this.wallAimedPiece();
  }

  /**
   * #854: the spot on a wall aimed at, and where on screen to say so: the wall under the pointer with the mouse (or
   * the wall by the square under it), else the wall Bloombot faces (or, once the pad's stick has moved the cursor,
   * the wall by the cursor's square). Undefined outside the house.
   */
  private wallAim(): { slot?: WallSlot; x: number; y: number } | undefined {
    const b = this.bot;
    const h = this.sim.house;
    if (!b || !h.isInside(b.pose.roofId)) return undefined;
    const r = this.cozy.wallRoom();
    const id = h.layerId;
    const [ox, , oz] = HOUSE_INSIDE.origin;
    const floor = this.houseInside.floorY();
    const screen = (s: WallSlot | undefined, fx: number, fy: number) => {
      if (!s) return { x: fx, y: fy };
      const v = this.camera.toScreen(new pc.Vec3(...this.wallPoint(s)));
      return { x: v.x, y: v.y };
    };
    if (this.mouseAims()) {
      const { o, d } = this.camera.ray(this.pointer.x, this.pointer.y);
      const hit = aimWallRay(r, [o.x - ox, o.y - floor, o.z - oz], [d.x, d.y, d.z], (side, line, along) => this.houseInside.wallHeightAt(side, line, along));
      if (hit) {
        this.wallHigh = hit.high;
        return { slot: { roofId: id, x: hit.x, z: hit.z, side: hit.side, high: hit.high }, x: this.pointer.x, y: this.pointer.y };
      }
      const p = this.pick(this.pointer.x, this.pointer.y);
      const n = p?.tile && p.roofId === id ? nearestWallSide(r, p.fx, p.fz) : undefined;
      return { slot: n && { roofId: id, ...n, high: this.wallHigh }, x: this.pointer.x, y: this.pointer.y };
    }
    // the pad or the keys: the way Bloombot faces, to a quarter of the compass
    const sx = Math.sin(b.pose.facing);
    const sz = Math.cos(b.pose.facing);
    const [dx, dz] = Math.abs(sx) > Math.abs(sz) ? [Math.sign(sx), 0] : [0, Math.sign(sz)];
    let n: { x: number; z: number; side: WallSide } | undefined;
    if (this.cursor) {
      const fx = b.pose.x + this.cursor.x;
      const fz = b.pose.z + this.cursor.z;
      n = nearestWallSide(r, fx, fz) ?? aimWallFacing(r, Math.floor(fx), Math.floor(fz), dx, dz, 0);
    } else n = aimWallFacing(r, Math.floor(b.pose.x), Math.floor(b.pose.z), dx, dz, DECOR_GEN.reach);
    const slot = n && { roofId: id, ...n, high: this.wallHigh };
    const sc = screen(slot, innerWidth / 2, innerHeight / 2);
    return { slot, ...sc };
  }

  /** #854: the middle of a spot on its wall, in the world. */
  private wallPoint(s: WallSlot, kind?: string): [number, number, number] {
    const r = this.cozy.wallRoom();
    const [ox, , oz] = HOUSE_INSIDE.origin;
    const { side, line } = faceOf(s);
    const along = kind && WALL_PIECE[kind]?.window ? (curtainWindow(r, s) ?? alongOf(s) + 0.5) : alongOf(s) + 0.5;
    const ns = side === 'n' || side === 's';
    const y = this.houseInside.floorY() + (kind && WALL_PIECE[kind]?.window ? 1.4 : spotY(s.high));
    return ns ? [ox + along, y, oz + line] : [ox + line, y, oz + along];
  }

  /** #854: how a piece hangs at a spot (for its drawing and its hologram). */
  private wallPlace(kind: string, s: WallSlot): WallPlace | undefined {
    const r = this.cozy.wallRoom();
    const k = wallKind(r, s.x, s.z, s.side);
    if (k !== 'outer' && k !== 'inner') return undefined;
    const { side, line } = faceOf(s);
    const def = WALL_PIECE[kind];
    const along = def?.window ? curtainWindow(r, s) : alongOf(s) + 0.5;
    if (along === undefined) return undefined;
    return { side, line, along, high: s.high, inner: k === 'inner', bottom: def?.window ? wallSpan(r, kind, s)?.y0 : undefined };
  }

  /**
   * #854: the piece hung where a wall is aimed at, if any. `either`: the piece at the other spot of that stretch too
   * when this spot is empty (Remove and Pick up reach whichever is there); with a piece in hand only the spot aimed
   * at counts, so a second piece can go above or below the first.
   */
  private wallAimedPiece(aim = this.wallAim(), either = true): WallPiece | undefined {
    const s = aim?.slot;
    if (!s) return undefined;
    const r = this.cozy.wallRoom();
    const pieces = this.cozy.wallPieces();
    return pieceOver(r, pieces, s) ?? (either ? pieceOver(r, pieces, { ...s, high: !s.high }) : undefined);
  }

  /** #854: the wall piece Bloombot faces, walking (the wall of its own square, the way it faces), if any. */
  private wallPieceFaced(): WallPiece | undefined {
    const b = this.bot;
    if (!b || !this.sim.house.isInside(b.pose.roofId)) return undefined;
    const r = this.cozy.wallRoom();
    const sx = Math.sin(b.pose.facing);
    const sz = Math.cos(b.pose.facing);
    const [dx, dz] = Math.abs(sx) > Math.abs(sz) ? [Math.sign(sx), 0] : [0, Math.sign(sz)];
    const n = aimWallFacing(r, Math.floor(b.pose.x), Math.floor(b.pose.z), dx, dz, 0);
    if (!n) return undefined;
    const pieces = this.cozy.wallPieces();
    const s = { roofId: this.sim.house.layerId, ...n, high: false };
    return pieceOver(r, pieces, s) ?? pieceOver(r, pieces, { ...s, high: true });
  }

  /** #854: why the piece in hand can't hang at a spot (the house's rules, and Bloombot's reach), or undefined. */
  private wallProblem(kind: string, s: WallSlot): string | undefined {
    const why = this.cozy.canHang(kind, s);
    if (why) return why;
    const b = this.bot;
    const [px, pz] = slotPoint(s);
    if (b && Math.hypot(b.pose.x - px, b.pose.z - pz) > DECOR_GEN.reach) return TOO_FAR;
    return undefined;
  }

  /** #854: the build view's preview while a wall is aimed at: the hologram on the wall, and what E does there. */
  private updateWallPreview(): boolean {
    const tool = this.hud.currentTool;
    if (!this.aimsAtWall(tool)) return false;
    const aim = this.wallAim()!;
    const kind = this.wallKind(tool);
    const key = `wall|${tool}|${this.wallHigh}|${aim.slot ? wallKey(aim.slot) : '-'}|${Math.round(aim.x)},${Math.round(aim.y)}|${this.cozy.wallPieces().length}|${this.bot?.lastInput}`;
    const now = performance.now();
    if (key === this.buildKey && now - this.buildAt < 400) return true;
    this.buildKey = key;
    this.buildAt = now;
    this.overlays.hideRadius();
    this.overlays.hideFrame();
    const r = this.cozy.wallRoom();
    const over = this.wallAimedPiece(aim, !kind);
    const E = this.press('E', true);
    const Q = this.press('Q', true);
    const name = (k: string) => DECOR_OPTION[k]?.name ?? k;
    const showPiece = (p: WallPiece, ok: boolean) => {
      const pl = this.wallPlace(p.kind, p);
      if (pl) this.overlays.showWallGhost(p.kind, pl, ok, this.cozy.photo(p.photo));
      else this.overlays.hideGhost();
    };
    if (!kind) {
      // Remove, aimed at a piece on a wall
      if (!over) return false;
      showPiece(over, false);
      const far = this.wallProblemFar(over);
      this.hud.showTip(aim.x, aim.y, `<b>${DECOR_OPTION[over.kind]?.icon ?? ''} ${name(over.kind)}</b>${far ? `<span class="bad">${far}</span>` : `<span class="ok">${E} to take down · ${Q} to pick up and move</span>`}`);
      return true;
    }
    const o = DECOR_OPTION[kind];
    const head = `<b>${o?.icon ?? ''} ${o?.name ?? kind}</b>${o?.blurb ?? ''} <small>On the wall · free</small><br>`;
    if (!aim.slot) {
      this.overlays.hideGhost();
      this.hud.showTip(aim.x, aim.y, `${head}<span class="bad">Aim at a wall</span>`);
      return true;
    }
    const s = WALL_PIECE[kind].window ? curtainSlot(r, aim.slot) : aim.slot;
    if (over && !this.wallProblemFar(over)) {
      // a piece already hangs here: E picks that one up to move it
      showPiece(over, true);
      this.hud.showTip(aim.x, aim.y, `<b>${DECOR_OPTION[over.kind]?.icon ?? ''} ${name(over.kind)}</b><span class="ok">${E} to pick up and move</span>`);
      return true;
    }
    const why = this.wallProblem(kind, s);
    const pl = this.wallPlace(kind, s);
    if (pl) this.overlays.showWallGhost(kind, pl, !why, WALL_PIECE[kind].photo ? this.wallPhoto?.data : undefined);
    else this.overlays.hideGhost();
    const move = WALL_PIECE[kind].window ? '' : ` · ${this.turnKeys()} to hang ${s.high ? 'lower' : 'higher'}`;
    const pick = WALL_PIECE[kind].photo && !this.wallPhoto ? ' and choose its photo' : '';
    this.hud.showTip(aim.x, aim.y, `${head}${why ? `<span class="bad">${why}</span>` : `<span class="ok">${E} to hang it${pick}${move}</span>`}`);
    return true;
  }

  /**
   * #854: the build prompt while a wall is aimed at: "Hang the Wall clock" with "Higher" or "Lower" under it (the turn
   * buttons move it between the wall's two spots), "Pick up the Pennant" over a piece already there, and with Remove
   * on, "Take down the Framed picture". The floor under the pointer is behind the wall, so its furniture never counts.
   */
  private wallPrompt(glyph: string): PromptModel | undefined {
    const tool = this.hud.currentTool;
    const aim = this.wallAim();
    const kind = this.wallKind(tool);
    const over = this.wallAimedPiece(aim, !kind);
    const name = (k: string) => DECOR_OPTION[k]?.name ?? k;
    if (!kind) return over ? { glyph, text: `Take down the ${name(over.kind)}`, refused: this.wallProblemFar(over) } : undefined;
    if (!aim?.slot) return { glyph, text: `Hang the ${name(kind)}`, refused: 'Aim at a wall' };
    if (over && !this.wallProblemFar(over)) return { glyph, text: `Pick up the ${name(over.kind)}` };
    const s = WALL_PIECE[kind].window ? curtainSlot(this.cozy.wallRoom(), aim.slot) : aim.slot;
    const why = this.wallProblem(kind, s);
    const move = WALL_PIECE[kind].window ? undefined : { glyph: this.turnGlyph(), text: s.high ? 'Lower' : 'Higher' };
    return { glyph, text: `Hang the ${name(kind)}`, refused: why, pulse: move };
  }

  /** #854: too far to reach a piece on a wall (or undefined). */
  private wallProblemFar(p: WallPiece): string | undefined {
    const b = this.bot;
    const [px, pz] = slotPoint(p);
    return b && Math.hypot(b.pose.x - px, b.pose.z - pz) > DECOR_GEN.reach ? TOO_FAR : undefined;
  }

  /** #854: the turn keys' names, for the input used last ("R", "LB / RB"). */
  private turnKeys(): string {
    if (this.glyphs.style !== 'keys') return `${this.hudKey('rotateBack')} / ${this.hudKey('rotate')}`;
    return this.bindings.keys.rotate.map(keyLabel).join(' or ');
  }

  /**
   * #854: Place in the build view while a wall is aimed at: the piece in hand hangs there (or the one already there
   * comes into Bloombot's hands to move), or Remove takes the piece there down. False when no wall is aimed at.
   */
  private actOnWall(): boolean {
    const tool = this.hud.currentTool;
    if (!this.building() || !this.aimsAtWall(tool)) return false;
    const aim = this.wallAim()!;
    const kind = this.wallKind(tool);
    const over = this.wallAimedPiece(aim, !kind);
    if (over && (tool === 'remove' || kind)) {
      const far = this.wallProblemFar(over);
      if (far) {
        this.hud.showFail(far, aim.x, aim.y);
        return true;
      }
      if (tool === 'remove') this.takeDownWall(over, false);
      else this.botAnim(this.pickUpWall(over));
      return true;
    }
    if (!kind) return false;
    if (!aim.slot) {
      this.hud.showFail('Aim at a wall', aim.x, aim.y);
      return true;
    }
    const s = WALL_PIECE[kind].window ? curtainSlot(this.cozy.wallRoom(), aim.slot) : aim.slot;
    const why = this.wallProblem(kind, s);
    if (why) {
      this.hud.showFail(why, aim.x, aim.y);
      return true;
    }
    if (WALL_PIECE[kind].photo && !this.wallPhoto) {
      // #857: a new photo frame: which photo it shows is chosen first (or none: its little painting)
      this.wallPicking = { kind, s };
      this.wallPicker.show();
      return true;
    }
    this.hangWallPiece(kind, s);
    return true;
  }

  /** #857: the frame waiting on the picker: its kind and where it goes. */
  private wallPicking?: { kind: string; s: WallSlot };

  /**
   * #857: the picker's choice: the frame waiting goes up with that photo's small copy (WALL.photoSide pixels along
   * its longest side, as a JPEG no bigger than WALL.photoMaxChars), or with none. Why it couldn't, or undefined.
   */
  private async hangPickedPhoto(id: string | undefined): Promise<string | undefined> {
    const w = this.wallPicking;
    if (!w) return 'Aim at a wall';
    const why = this.cozy.canHang(w.kind, w.s);
    if (why) return why;
    let photo: { id: string; data: string } | undefined;
    if (id) {
      const p = this.photoAlbum.find(id);
      if (!p) return 'That photo isn’t in your album any more';
      const data = await smallPhoto(p.blob);
      if (!data) return 'That photo couldn’t be made small enough to hang';
      photo = { id, data };
    }
    return this.hangWallPiece(w.kind, w.s, photo) ? undefined : (this.cozy.canHang(w.kind, w.s) ?? 'Won’t go up there');
  }

  /** #854: hangs the piece in hand at a spot (free; it stays in hand for the next one). */
  private hangWallPiece(kind: string, s: WallSlot, photo?: { id: string; data: string }): boolean {
    const keep = photo ?? (WALL_PIECE[kind].photo ? this.wallPhoto : undefined);
    const why = this.cozy.hang(kind, s, keep);
    if (why) {
      this.hud.showFail(why);
      return false;
    }
    this.wallPhoto = undefined;
    const b = this.bot;
    const [px, pz] = slotPoint(s);
    if (b && !b.walking) b.faceToward(px, pz);
    this.sfx.build();
    this.vfx.burst(new pc.Vec3(...this.wallPoint(s, kind)), 8, { up: 0.6, size: 0.035, life: 0.7 });
    this.botAnim('select');
    this.buildKey = '';
    return true;
  }

  /** #854: takes a piece off its wall (free; it stays made). */
  private takeDownWall(p: WallPiece, quiet: boolean) {
    this.cozy.takeDown(p.key);
    this.vfx.burst(new pc.Vec3(...this.wallPoint(p, p.kind)), 6, { up: 0.6, size: 0.03, life: 0.6 });
    if (!quiet) this.sfx.click();
    this.botAnim('select');
    this.buildKey = '';
  }

  /** #854: picks a piece off its wall into Bloombot's hands, to hang somewhere else (a photo frame keeps its photo). */
  private pickUpWall(p: WallPiece): ActResult {
    const o = DECOR_OPTION[p.kind];
    if (!o) return 'none';
    // the photo's small copy leaves the save once no frame shows it: it stays with the frame in hand
    const data = this.cozy.photo(p.photo);
    this.wallPhoto = p.photo && data ? { id: p.photo, data } : undefined;
    this.takeDownWall(p, true);
    this.wallHigh = p.high;
    this.selectTool(`decor:${p.kind}`);
    this.hud.toast(`${o.icon} ${o.name} in hand<small>Aim at a wall and press ${this.hudKey('pulse')}. ${this.hudKey('cancel')} puts it away.</small>`, '', 2.6);
    return 'select';
  }

  /** #849: where Bloombot stands, when it is on this layer (a big piece aimed from there runs on away from it). */
  private botFrom(roofId: string): { x: number; z: number } | undefined {
    const b = this.bot;
    return b && b.pose.roofId === roofId ? { x: b.pose.x, z: b.pose.z } : undefined;
  }

  /** #849: redraws the chunk a decoration is drawn by (its north-west square's). */
  private markDecor(roofId: string, x: number, z: number) {
    const t = this.sim.grid.peek(roofId, x, z);
    if (t) this.chunks.markTile(t);
  }

  /**
   * The decorations of one ground chunk, for the chunk renderer. #849: a big piece is indexed by every chunk it
   * covers (so each stamps its squares) but drawn once, by the chunk its north-west square is in.
   */
  private decorInChunk(cx: number, cz: number): Decoration[] {
    const ck = chunkKey(GROUND, cx, cz);
    const keys = this.sim.grid.decorInChunk(ck);
    if (!keys.length) return [];
    return keys.flatMap((k) => (decorChunkKey(k) === ck ? (this.cozy.decorByKey(k) ?? []) : []));
  }

  /**
   * #922 perf helper (tests/e2e/ground-perf.mjs): the ground catalogue (id, type, looks), and the ground texture
   * arrays now: layers in use, GPU bytes, and styles drawn flat for want of a layer.
   */
  groundPerf() {
    return {
      styles: GROUND_STYLES.map((s) => ({ id: s.id, type: s.type, looks: s.textures.length })),
      layers: surfaceLayersUsed(),
      flat: surfaceFlatStyles(),
    };
  }

  /**
   * E19.2 dev and perf helper: decorates restored, free ground in the revealed city, every `every`-th tile, cycling
   * through every decoration and turn (all unlocked); `null` clears them all. Returns how many stand afterwards.
   */
  fillDecor(every: number | null = 5): number {
    const cz = (this.sim.state.cozy ??= {});
    if (every === null) for (const d of this.cozy.decorations()) this.cozy.removeDecor(d.roofId, d.x, d.z);
    else {
      cz.decorUnlocked = DECOR_OPTIONS.filter((o) => !('start' in o.unlock)).map((o) => o.id);
      let i = 0;
      let n = 0;
      for (const id of this.sim.areas.revealed())
        for (const t of this.sim.areas.tiles(id)) {
          if (t.ground !== 'restored' || t.occupantId || i++ % Math.max(1, every) !== 0) continue;
          const o = DECOR_OPTIONS[n % DECOR_OPTIONS.length];
          if (!this.cozy.placeDecor(o.id, Math.floor(n / DECOR_OPTIONS.length) % 4, GROUND, t.x, t.z)) n++;
        }
    }
    this.chunks.markAll();
    return this.cozy.decorCount();
  }

  // ───────────── E19.1: plots ─────────────

  /** What the renderer draws on a plot: the option being previewed or chosen, the waiting look, or nothing. */
  private plotLook(p: PlotSpot): string | null | undefined {
    if (this.pickerPlot?.id === p.id) return null; // the picker's hologram shows the choice; the plot waits under it
    const shown = this.cozy.shown(p);
    if (shown) return shown.id;
    if (this.cozy.choice(p.id)) return undefined; // a machine stands on it
    return this.cozy.ready(p) ? null : undefined;
  }

  /**
   * E27.2 (#680): how grown back a worked plot is, for its art, in steps (so a chunk is rebuilt a few times as a plot
   * grows back, not every frame). 1 for a plot that's ready, or isn't a plant.
   */
  private plotGrowth(p: PlotSpot): number {
    if (!this.sim.plotWork.workOf(p)) return 1;
    const g = this.sim.plotWork.growth(p);
    return g >= 1 ? 1 : Math.floor(g * PLOT_GROWTH_STEPS) / PLOT_GROWTH_STEPS;
  }

  /** E27.2: the growth step each growing plot was last drawn at, by plot id */
  private plotSteps = new Map<string, number>();
  private plotGrowthAt = 0;

  /** E27.2: every couple of seconds, redraws a growing plot whose step has moved on (and one that's grown back). */
  private updatePlotGrowth() {
    const now = performance.now();
    if (now - this.plotGrowthAt < 2000) return;
    this.plotGrowthAt = now;
    const seen = new Set<string>();
    for (const id of Object.keys(this.sim.state.salvage?.clipped ?? {})) {
      const m = /^g:(-?\d+):(-?\d+)$/.exec(id);
      const p = m ? this.sim.plotWork.spotFor({ roofId: GROUND, x: Number(m[1]), z: Number(m[2]) }) : undefined;
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
    }
    for (const id of this.plotSteps.keys()) seen.add(id); // grown back since: drawn once more, as ready
    for (const id of seen) {
      const p = this.cozy.spot(id);
      if (!p) continue;
      const step = this.plotGrowth(p);
      if (this.plotSteps.get(id) === step) continue;
      const was = this.plotSteps.get(id);
      if (step >= 1) this.plotSteps.delete(id);
      else this.plotSteps.set(id, step);
      if (was !== undefined || step < 1) this.redrawPlot(id);
    }
  }

  /** E27.2: rebuilds the chunk a plot is drawn in. */
  private redrawPlot(id: string) {
    const p = this.cozy.spot(id);
    if (!p) return;
    const t = this.sim.grid.peek(GROUND, p.x, p.z);
    if (t) this.chunks.markTile(t);
    const step = this.plotGrowth(p);
    if (step < 1) this.plotSteps.set(id, step);
  }

  /** A plot at this cell that can be opened now (ready, or already chosen). */
  private openablePlot(roofId: string, x: number, z: number): PlotSpot | undefined {
    const p = this.cozy.spotAt(roofId, x, z);
    return p && (this.cozy.ready(p) || this.cozy.shown(p)) ? p : undefined;
  }

  /** A line for a tile's tooltip when it's part of a plot: what Q does there, or what the plot waits for. */
  private plotLine(roofId: string, t: TileData): string {
    const p = this.cozy.spotAt(roofId, t.x, t.z);
    if (!p || this.sim.areas.fog(p.areaId) === 'hidden') return '';
    const chosen = this.cozy.shown(p);
    const k = this.press('Q', true);
    if (chosen) return `<br><span class="ok">${chosen.icon} ${chosen.name} · ${k} to change it</span>`;
    if (this.cozy.ready(p)) return `<br><span class="ok">🌱 An empty plot · ${k} to choose what it becomes</span>`;
    if (this.cozy.choice(p.id)) return '';
    return '<br><small>🌱 A plot: turn all four squares of ground here green, then choose what grows</small>';
  }

  /** E19.1.2: opens the picker for a plot (bloombot is beside it). */
  private openPlotPicker(p: PlotSpot) {
    this.hud.hideTip();
    const info = this.sim.areas.info(p.areaId);
    const choices = this.cozy.choices(p);
    const current = this.cozy.choice(p.id)?.id;
    this.pickerPlot = p;
    this.chunks.markPlot(p);
    this.hud.openPlotPicker(
      {
        title: current ? `🌱 A plot by the ${info.landmarkName}` : '🌱 An empty plot',
        sub: `${AREA_TYPES[info.type].name} · free to choose and change any time`,
        current,
        choices: choices.map((c) => ({ id: c.option.id, name: c.option.name, icon: c.option.icon, blurb: c.option.blurb, solid: c.option.solid, unlocked: c.unlocked, fresh: c.fresh, hint: c.hint })),
      },
      {
        onPreview: (id) => this.previewPlot(p, id ?? current), // off an option: back to what's chosen
        onChoose: (id) => this.choosePlot(p, id),
        onClose: () => {
          this.previewPlot(p, undefined);
          this.pickerPlot = undefined;
          this.chunks.markPlot(p);
        },
      },
    );
    this.cozy.seen(choices.filter((c) => c.fresh).map((c) => c.option.id)); // the "new" marker shows this once
    if (current) this.previewPlot(p, current);
    this.sfx.click();
  }

  private previewPlot(p: PlotSpot, option: string | undefined) {
    const next = option ? { id: p.id, option } : undefined;
    if (this.plotPreview?.id === next?.id && this.plotPreview?.option === next?.option) return;
    this.plotPreview = next;
    // E19: the option bloombot is considering is projected over the plot as a hologram
    if (next && this.bot) {
      this.hud.hideTip();
      this.overlays.showGhost(GROUND, p.x, p.z, p.size, true, 0.5, { kind: 'plot', plot: p, option: next.option });
    } else this.overlays.hideGhost();
  }

  private choosePlot(p: PlotSpot, option: string | undefined) {
    const why = this.cozy.choose(p.id, option);
    if (why) {
      this.hud.showFail(why);
      return;
    }
    this.plotPreview = undefined;
    this.hud.closePlotPicker();
    this.chunks.markPlot(p);
    this.sfx.click();
    const o = option ? this.cozy.choice(p.id) : undefined;
    this.hud.toast(o ? `${o.icon} ${o.name} it is<small>Change your mind any time, for free.</small>` : '🌱 The plot is empty again', '', 2.4);
    if (this.bot) {
      this.bot.visuals.play(o ? 'cheer' : 'interact');
      if (o?.solid) this.bot.walker.settle(this.bot.pose); // never left standing inside it
    }
  }

  /**
   * E19.1.5: dev and perf helper. Restores every plot in the revealed city and gives each an option (all options
   * unlocked, round-robin, or `only` for every plot); `null` clears them all. Returns how many plots it set.
   */
  fillPlots(only?: string | null): number {
    const st = this.sim.state;
    const cz = (st.cozy ??= {});
    cz.unlocked = PLOT_OPTIONS.filter((o) => !('start' in o.unlock)).map((o) => o.id);
    let n = 0;
    for (const id of this.sim.areas.revealed())
      for (const p of this.cozy.spots(id)) {
        for (let j = 0; j < p.size; j++)
          for (let i = 0; i < p.size; i++) {
            const t = this.sim.grid.get(GROUND, p.x + i, p.z + j);
            if (!t || t.occupantId || t.blocked || t.ground === 'restored') continue;
            t.ground = 'restored';
            t.pollution = 0;
            t.bloom = Math.max(1, t.bloom);
            this.sim.grid.touch(t);
          }
        if (only === null) {
          this.cozy.choose(p.id, undefined);
          continue;
        }
        const opts = this.cozy.choices(p).filter((c) => c.unlocked);
        const pick = only ? opts.find((c) => c.option.id === only) : opts[n % Math.max(1, opts.length)];
        if (pick && !this.cozy.choose(p.id, pick.option.id)) n++;
      }
    this.chunks.markAll();
    return n;
  }

  /** E19.1.3: every plot option id (review shots). */
  plotOptionIds(): string[] {
    return PLOT_OPTIONS.map((o) => o.id);
  }

  /** Unlock immediately, but let visitors have the bench to themselves. */
  private gardenNews: string[] = [];
  private checkCozyUnlocks() {
    if (this.clock < this.cozyCheckAt) return;
    this.cozyCheckAt = this.clock + 1;
    for (const o of this.cozy.checkUnlocks()) this.gardenNews.push(`${o.icon} New plot option: ${o.name}<small>You can grow it now in an empty plot on green ground.</small>`);
    // #782: the fountain's first step gives the first decoration (a save already past it, once)
    const gift = this.onScreen && !hedgeFirst(this.sim) ? this.cozy.giveFirstDecor() : undefined;
    if (gift) {
      this.decorGift(gift);
      this.houseHintAfter = this.clock + HOUSE_HINT_WAIT; // the gift's toast first, the house's after it
    }
    // #862: decorations a loaded game had to take out of the house (they had nowhere to go in the new rooms)
    if (this.onScreen && this.houseBack.length) this.handBack(this.houseBack.splice(0));
    // #852: a piece for the room with each level of the house, and a Keeper's piece as each wakes (a save past them, once)
    const earned = this.onScreen ? this.cozy.giveEarnedDecor() : [];
    if (earned.length) this.houseGifts(earned);
    // #782: once, when the house can first be mended: where to go and what to press
    const hs = this.sim.house;
    if (this.onScreen && !this.quietMoment && !this.settings.potter && this.settings.hints !== false && this.clock >= this.houseHintAfter && hs.open() && hs.level === 0 && !hedgeFirst(this.sim) && !this.sim.state.salvage?.seen?.includes(HOUSE_HINT)) {
      this.sim.salvage.see(HOUSE_HINT);
      this.hud.toast(WORDS.house.canMend, 'gold', 7);
    }
    for (const o of this.cozy.checkDecorUnlocks()) this.gardenNews.push(`${o.icon} New decoration: ${o.name}<small>${o.blurb} Find it in the build menu (${this.hudKey('buildMenu')}), free to place.</small>`);
    if (this.gardenNews.length && !this.quietMoment) {
      const news = this.gardenNews.splice(0);
      this.hud.toast(news.length === 1 ? news[0] : '🌱 New ways to decorate<small>Look for the new choices in Build and on empty plots.</small>', 'gold', 4.5);
    }
    // The picker closes if bloombot wanders off.
    const pp = this.pickerPlot;
    if (pp && this.bot) {
      const [bx, , bz] = this.bot.world();
      if (Math.hypot(bx - (pp.x + pp.size / 2), bz - (pp.z + pp.size / 2)) > 4.5 || this.bot.pose.roofId !== GROUND) this.hud.closePlotPicker();
    }
  }

  /** #782: the house's hint waits until this clock time (the gift's toast has its moment first) */
  private houseHintAfter = 0;

  /**
   * #782: the first decoration arrived. One toast says what it is and how to put it down, and the build menu opens on
   * it next time, marked New until it is first placed.
   */
  private decorGift(o: DecorOption) {
    const tool: Tool = `decor:${o.id}`;
    this.hud.toast(WORDS.decor.gift(o.icon, o.name), 'gold', 8);
    this.offerDecor(tool);
  }

  /** A gift decoration: the build menu opens on it next time, and it is marked New there until it is first placed. */
  private offerDecor(tool: Tool) {
    this.hud.buildMenu.showNext(tool);
    const fresh = this.settings.buildNew ?? [];
    if (!fresh.includes(tool)) this.keepSetting('buildNew', [...fresh, tool]);
    this.save();
  }

  /** #915: ground styles Bloombot has (to spot the ones that open through play). */
  private groundOpen = new Set<string>();
  /** Marks New every ground style that has just opened (kept with this garden's save, not the settings). */
  private groundUnlocks() {
    const opened = GROUND_STYLES.filter((g) => !this.groundOpen.has(g.id) && this.sim.paths.isOpen(g.id));
    if (!opened.length) return;
    for (const g of opened) this.groundOpen.add(g.id);
    const st = this.sim.state;
    const fresh = st.groundNew ?? [];
    st.groundNew = [...fresh, ...opened.map((g) => g.id).filter((id) => !fresh.includes(id))];
  }

  /** A piece marked New in the build menu has been placed: it isn't new any more. */
  private placedNew(tool: Tool) {
    const st = this.sim.state;
    const style = tool.startsWith('ground:') ? tool.slice('ground:'.length) : undefined;
    if (style && st.groundNew?.includes(style)) {
      const left = st.groundNew.filter((id) => id !== style);
      if (left.length) st.groundNew = left;
      else delete st.groundNew;
    }
    const fresh = this.settings.buildNew;
    if (fresh?.includes(tool)) this.keepSetting('buildNew', fresh.filter((t) => t !== tool));
  }

  /**
   * #852: pieces for the room arrived made. One says what it is and who it's from; several (a save already past them)
   * share one toast. Either way the build menu opens on the first next time, marked New.
   */
  private houseGifts(gifts: DecorGift[]) {
    const [g] = gifts;
    const o = g.option;
    const toast =
      gifts.length > 1
        ? WORDS.decor.gifts(gifts.map((x) => x.option.name))
        : g.keeper
          ? WORDS.decor.keeperGift(o.icon, o.name, g.keeper)
          : WORDS.decor.houseGift(o.icon, o.name, (HOUSE[(g.level ?? 1) - 1]?.name ?? 'house').toLowerCase());
    this.hud.toast(toast, 'gold', 8);
    const tool: Tool = `decor:${o.id}`;
    this.offerDecor(tool);
  }

  /** Look 6.10: the name of the stage a tile's transition is in (inspect panel). */
  private stageName(t: TileData): string | undefined {
    const tr = t.tr;
    if (!tr) return undefined;
    const p = this.transitions.progress(t);
    if (p >= 1) return undefined;
    const S = TUNING.transitions.restoreStages;
    switch (tr.k) {
      case 'restore':
        return p < S.fracture[1] ? '💥 Slab fracturing' : p < S.heave[1] ? '🪨 Roots heaving the slab' : p < S.crumble[1] ? '🟫 Crumbling into soil' : p < S.knit[0] ? '🌱 Seedlings unfurling' : '🌿 Turf knitting';
      case 'bloom':
        return '🌸 Growing in';
      case 'moss':
        return '🍃 Moss creeping in';
      case 'soften':
        return '🧱 Softening';
      case 'unblock':
        return '🪨 Crumbling away';
    }
  }

  private tileDetail(t: TileData): string {
    const piece = this.sim.salvage.describe(t); // E21: Old City set pieces
    if (piece) return piece.detail;
    if (t.blocked) return 'Nothing grows here.';
    const zone = this.sim.production.inPollinatorZone(t);
    switch (t.ground) {
      case 'polluted': {
        const left = this.sim.cultivators.remaining(t);
        if (left !== undefined) return `🚜 The Cultivator is softening this slab${left > 10 ? '' : ': nearly there'}. Press {pulse} on the slab to hurry things along.`;
        return 'Dead and grey. Press {pulse} to bring it back to life.';
      }
      case 'prepared':
        return zone ? '🌸 Near a Pollinator Garden: flowers here will spread' : 'Mossy: one more pulse and it starts to grow';
      case 'growing':
        return `${this.stageName(t) ?? 'Roots are breaking through'}${t.growthRemainingSec > 5 ? '' : ': nearly there'}`;
      case 'restored':
        if (this.sim.decay.wilting(t)) return 'Wilting. Press {pulse} to save it or bring water nearby.';
        if (this.sim.decay.thirsty(t)) return 'Thirsty. Press {pulse} to tend it or bring water nearby.';
        return t.bloom >= TUNING.restore.fullBloom ? 'In flower.' : 'Alive again. Press {pulse} once more to help it flower.';
    }
  }

  private onClick(x: number, y: number, button: number) {
    // #photo-2: "Pick a spot": the press on the picture that sets the focus (other presses there do nothing: a drag pans)
    if (this.photo.active && this.photo.picking && this.resolveKey(`Mouse${button}`) === 'pulse') {
      this.pointer = { x, y, inside: true };
      this.photo.action('pulse');
    }
    if (this.cinematic || this.photo.active) return;
    if (this.bot) {
      // E22.1: mouse buttons are bindable: the pulse button uses the tool on the aimed tile (walking there first if
      // it's out of reach); any other bound button does its action.
      // Third person: the pulse button acts on what bloombot faces (or, building, on the hologram under the pointer: buildPress);
      // only the map's overview still takes a pointer (travel to a woken landmark).
      const a = this.resolveKey(`Mouse${button}`);
      if ((a === 'pulse' || a === 'place') && this.overviewOn) this.botClick(x, y);
      else if (a === 'pulse' || a === 'place') this.botAct();
      else if (a && a !== 'look') this.doAction(a);
      return;
    }
    if (button !== 0) return;
    const catId = this.catHit(x, y);
    if (catId) {
      this.sim.cat.claim(catId);
      return;
    }
    const droneId = this.droneHit(x, y);
    if (droneId) {
      const d = this.sim.state.drones.find((q) => q.id === droneId);
      if (d) this.select(d.hubId);
      this.sfx.drone();
      return;
    }
    const p = this.pick(x, y);
    if (!p || !p.tile) {
      this.select(undefined);
      return;
    }
    this.actAt(p, x, y);
  }

  /**
   * What a click on a tile does with a tool (the cursor path), and what bloombot does when it acts on a tile.
   * `x, y` is where on screen to show a failure. Returns what happened, for bloombot's animation.
   */
  private actAt(p: Pick, x: number, y: number, tool: Tool = this.hud.currentTool, hover = true): ActResult {
    if (!p.tile) return 'none';
    const roof = this.sim.grid.roof(p.roofId)!;
    if (roof.preview) {
      this.hud.showFail(this.lockedReason(roof.id), x, y);
      return 'none';
    }
    const t = p.tile;
    // #875: a piece of the house's furniture in hand: it goes here
    const fk = furnitureType(tool);
    if (fk) return this.placeFurnitureAt(p, x, y, fk);
    const dk = decorType(tool);
    // E23.11: a decoration in hand, aimed at one already placed: that one comes back into bloombot's hands to move
    if (dk && this.cozy.decorOf(t.occupantId)) return this.removeDecorAt(p, x, y, true);
    // #875: a decoration in hand, aimed at a piece of the house's furniture: that piece comes into Bloombot's hands to move
    const aimed = dk && this.sim.house.isInside(p.roofId) ? this.sim.house.furnitureAt(t.x, t.z) : undefined;
    if (aimed) {
      if (!this.sim.house.movable(aimed)) {
        this.hud.showFail(this.sim.house.placeProblem(aimed.id, aimed.x, aimed.z, aimed.rot) ?? 'This one stays put', x, y);
        return 'none';
      }
      this.pickUpFurniture(aimed);
      return 'select';
    }
    if (dk) return this.placeDecorAt(p, x, y, dk);
    if (tool === 'remove') return this.removeDecorAt(p, x, y, false);
    if (tool === 'wire') return this.wireAt(p, x, y);
    if (tool === 'pipe') return this.layPipeAt(p, x, y);
    if (laidTool(tool)) return this.layPathAt(p, x, y, tool);
    const et = edgingTool(tool);
    if (et) return this.layEdgingAt(p, x, y, et);
    if (machineTool(tool)) {
      const bt = tool;
      const a = this.sim.build.anchorFor(bt, p.fx, p.fz);
      if (!this.inReach(p.roofId, a.x, a.z, MACHINES[bt].size)) {
        this.hud.showFail(TOO_FAR, x, y);
        return 'none';
      }
      if (this.cozy.plotUnder(p.roofId, a.x, a.z, MACHINES[bt].size)) {
        this.hud.showFail(PLOT_IN_WAY, x, y);
        return 'none';
      }
      const m = this.sim.build.place(bt, p.roofId, a.x, a.z);
      if (m) {
        this.selectTool('pulse');
        this.select(m.id);
      }
      return m ? 'build' : 'none';
    }
    const occ = this.sim.occupant(t);
    if (occ) {
      if (occ.type === 'core' && this.landmarkReady(occ)) {
        this.wakeLandmark(occ);
        return 'wake';
      }
      this.select(occ.id);
      return 'select';
    }
    if (tool === 'inspect') {
      this.select(undefined);
      return 'none';
    }
    this.select(undefined);
    if (this.cozy.decorOf(t.occupantId)) {
      // E19.2: like a machine's tile, a decoration's isn't pulsed (Q picks it up)
      this.hud.showFail(this.bot ? `A decoration stands here: ${this.hudKey('interact')} picks it up` : 'A decoration stands here', x, y);
      return 'none';
    }
    const ok = this.sim.restoration.playerPulse(t.id);
    if (hover) this.onHover(x, y);
    return ok ? 'pulse' : 'none';
  }

  private radiusTiles(m: { type: MachineData['type']; roofId: string; x: number; z: number; size: number }): TileData[] {
    const g = this.sim.grid;
    switch (m.type) {
      case 'solar':
        return g.tilesNear(m, 1);
      case 'condenser': {
        // Its own watering reach, plus any Reservoir Garden it fills (so the link is visible).
        const R = TUNING.neighbourhood.reservoir;
        const gardens = this.sim.state.machines.filter((x) => x.type === 'reservoirGarden' && x.roofId === m.roofId && distToFootprint(x.x, x.z, m.x, m.z, m.size) <= R.condenserRange);
        return [...g.tilesNear(m, TUNING.condenser.radius), ...gardens.map((x) => g.get(x.roofId, x.x, x.z)!)];
      }
      case 'pollinator':
        return g.tilesNear(m, this.sim.upgrades.pollinatorReach(m as MachineData)); // a ghost has no levels: base reach
      case 'droneHub':
        return g.tilesNear(m, this.sim.upgrades.droneRadius(m as MachineData));
      case 'motherTree':
        return g.tilesNear(m, this.sim.upgrades.treeRadius(m as MachineData));
      case 'reservoirGarden':
        return g.tilesNear(m, TUNING.neighbourhood.reservoir.radius);
      case 'relay': {
        // Its zone, plus every relay it links to (so the network shows).
        const linked = 'id' in m ? this.sim.relays.linked(m as MachineData) : [];
        return [...g.tilesNear(m, TUNING.relay.zoneRadius), ...linked.map((o) => g.get(o.roofId, o.x, o.z)!)];
      }
      case 'cultivator': // Look 6.8: its work radius (wider with Fog Seeker)
        return g.tilesNear(m, 'id' in m ? this.sim.cultivators.radius(m as MachineData) : TUNING.cultivator.radius);
      case 'core':
        return this.sim.chains.isElder(m) ? g.tilesNear(m, this.sim.chains.canopyBurstRadius(m)) : [];
      default:
        return [];
    }
  }

  private taskKeys: string[] = [];
  /** While a Drone Hub is selected, outline each drone's current target tile. */
  private showDroneTasks() {
    const m = this.sim.machine(this.selected);
    const targets = m?.type === 'droneHub' ? this.sim.state.drones.filter((d) => d.hubId === m.id && d.targetTileId).map((d) => d.targetTileId!) : [];
    const keys = targets.map((t) => `task:${t}`);
    if (keys.join() === this.taskKeys.join()) return;
    for (const k of this.taskKeys) this.tileFx.release(k);
    this.taskKeys = keys;
    for (const t of targets) {
      const tile = this.sim.grid.byTileId(t);
      if (tile) this.tileFx.hold(`task:${t}`, tile, '#6ff3ff');
    }
  }

  private select(id: string | undefined) {
    this.selected = id;
    this.showDroneTasks();
    const m = this.sim.machine(id);
    if (!m) {
      this.hud.renderInspect(null);
      this.overlays.hideRadius();
      return;
    }
    this.overlays.showRadius(this.radiusTiles(m));
    this.renderInspect();
  }

  /** E18: what a drone of this role is doing, in words. */
  /** Is the goal card's Show me where leading to the old drone asleep on its lamp? (#989, its trail's end) */
  private cardSendsToDrone(): boolean {
    const act = this.sim.advisor.suggest()?.action;
    const home = this.sim.drones.oldHomeId();
    const lamp = home ? this.sim.machine(home) : undefined;
    return !!lamp && act?.kind === 'focus' && act.x === lamp.x && act.z === lamp.z;
  }

  /** Interact at the lamp: wake the old drone (a new garden starts with it asleep). */
  private wakeOldDrone() {
    if (this.sim.drones.wakeOld()) this.bot?.visuals.play('interact');
  }

  private droneLabel(role: DroneRole, status: DroneStatus, short?: string, lit = false): string {
    if (status === 'asleep') return `fast asleep on the old lamp: press ${this.hudKey('interact')} at the lamp to wake it`;
    if (status === 'following') return 'flying along beside Bloombot, helping with the ground nearby';
    const work: Record<DroneRole, string> = {
      restorer: 'turning dead ground green',
      gardener: 'watering the ground',
      scout: 'pushing back the fog',
      courier: 'carrying power to a machine',
      spark: 'starting a wave of flowers',
      harvester: 'gathering Greens for your chests',
    };
    const idle: Record<DroneRole, string> = {
      restorer: 'napping: nothing nearby needs it',
      gardener: 'napping: nothing nearby can grow',
      scout: 'napping: no fog left nearby',
      courier: 'napping: no machine needs power yet',
      spark: 'resting: every so often it sets the flowers spreading from a garden nearby',
      harvester: 'napping: nothing nearby has flowered yet',
    };
    // E23.3.3: the only wait is the grid: off it, or (E23.6.3) on a line with no room left for one more drone at work
    const wait = lit ? 'waiting at home: build another Solar Panel to give it more power' : 'waiting at home: its Drone Hub has no power';
    // E23.6.3: docked until its hub has what the role runs on again
    if (status === 'docked') return `waiting at home for ${short === 'water' ? 'water: a pond, canal or pipe next to its Drone Hub' : short === 'biomass' ? 'Greens: put some in a chest next to its Drone Hub' : 'power'}`;
    return status === 'working' ? work[role] : status === 'travelling' ? 'flying to a job' : status === 'napping' ? idle[role] : wait;
  }

  /**
   * E18: the hub's role picker: every role with its icon, one-line job and refit price, "Owned" or why it's locked.
   * A Fleet Hub has a second slot (half its drones); a Megahub can set each drone's role.
   */
  private rolePicker(m: MachineData): string {
    const s = this.sim;
    const r = s.roles;
    const row = (slot: number, current: DroneRole) =>
      ROLES.map((role) => {
        const st = r.check(m.id, role, slot);
        const owned = r.owns(m, role);
        const on = role === current;
        const note = on ? 'In use' : owned ? 'Owned' : st.reason && !st.reason.startsWith('Needs ') ? esc(st.reason) : `<span class="${st.ok ? '' : 'short'}">${st.price} Greens</span>`;
        return `<button class="role-btn${on ? ' on' : ''}" data-role="${m.id}|${role}|${slot}" ${on || (!owned && !st.ok) ? 'disabled' : ''} aria-pressed="${on}" title="${esc(ROLE_INFO[role].job)}"><span class="ri">${ROLE_INFO[role].icon}</span><span class="rn">${ROLE_INFO[role].name}</span><span class="rp">${note}</span></button>`;
      }).join('');
    const tier = m.tier ?? 1;
    const current = r.roleOf(m);
    let html = `<div class="roles"><p class="rh">${tier >= 2 ? 'Main job' : 'Job'}: <b>${ROLE_INFO[current].icon} ${ROLE_INFO[current].name}</b>. ${esc(ROLE_INFO[current].job)}</p><div class="role-row">${row(1, current)}</div>`;
    if (tier === 2) {
      const second = m.role2 ?? current;
      html += `<p class="rh">Job for the other half of its drones: <b>${ROLE_INFO[second].icon} ${ROLE_INFO[second].name}</b></p><div class="role-row">${row(2, second)}</div>`;
    }
    if (tier >= 3) {
      const ds = s.state.drones.filter((d) => d.hubId === m.id).slice(0, TUNING.super.megahub.drones);
      html += ds
        .map((_d, i) => {
          const mine = m.droneRoles?.[i] ?? undefined;
          const opts = ROLES.filter((x) => r.owns(m, x) || r.check(m.id, x).ok)
            .map((x) => `<button class="role-btn mini${mine === x ? ' on' : ''}" data-role="${m.id}|${x}|drone|${i}" ${mine === x ? 'disabled' : ''} title="${ROLE_INFO[x].name}">${ROLE_INFO[x].icon}</button>`)
            .join('');
          const reset = `<button class="role-btn mini" data-role="${m.id}|-|drone|${i}">↺</button>`;
          return `<p class="rh">Drone ${i + 1}: ${mine ? ROLE_INFO[mine].name : 'same job as its Drone Hub'} ${mine ? reset : ''}</p><div class="role-row">${opts}</div>`;
        })
        .join('');
    }
    html += `<p>The drones work in the lit-up area around the hub. ${esc(ROLE_INFO[current].upgrades)}.</p><p>A new job costs the Greens shown on its button, just the first time. Going back to a job the hub already knows is free.</p></div>`;
    return html;
  }

  private renderInspect() {
    const m = this.sim.machine(this.selected);
    if (!m) return this.hud.renderInspect(null);
    const s = this.sim;
    let extra = '';
    switch (m.type) {
      case 'solar': {
        // E23.1.4: in words (no rates); what it makes goes into the grid
        const shining = s.power.output(m) > 0;
        const boosted = m.boostUntil > s.time;
        extra = `<p class="stat">${shining ? 'Soaking up the sun and powering your machines' : 'Resting until the sun is up'}${boosted ? ' · flowers alongside make it shine brighter' : ''}${inSurge(s, m) ? ' · the Lucky Cat’s sunshine' : ''}</p><p>Turn the ground right next to the panel green and it shines brighter for a little while.</p>`;
        break;
      }
      case 'condenser': {
        const near = s.grid.tilesNear(m, TUNING.condenser.radius);
        const mossy = near.filter((t) => t.ground === 'prepared').length;
        const pct = Math.round(((m.charge ?? 0) / TUNING.condenser.threshold) * 100);
        extra = `<p class="stat">🌧️ ${pct}% full · ${mossy} mossy patch${mossy === 1 ? '' : 'es'} beside it</p><p>Once full, the condenser waters the mossy ground next to it and flowers spread from there.${mossy ? '' : ' Press {pulse} on the dead ground beside it and moss appears.'}</p>`;
        break;
      }
      case 'pollinator': {
        const zone = s.grid.tilesNear(m, s.upgrades.pollinatorReach(m));
        const mossy = zone.filter((t) => t.ground === 'prepared').length;
        const green = zone.filter((t) => t.ground === 'restored').length;
        extra = `<p class="stat">🌸 ${green} of ${zone.length} patches in the lit-up area are green</p><p class="stat">✨ ${mossy} mossy patch${mossy === 1 ? '' : 'es'} waiting for flowers</p><p>Turn the ground next to the garden green, and the flowers spread out over the mossy ground nearby. Build gardens, panels and the Mother Tree close together and the flowers carry on from one to the next.</p>`;
        break;
      }
      case 'droneHub': {
        const ds = s.state.drones.filter((d) => d.hubId === m.id);
        extra = ds
          .map((d, i) => {
            const role = s.roles.roleFor(d, m);
            return `<p class="stat">${ROLE_INFO[role].icon} Drone ${i + 1}${d.expiresAt ? ' (a visitor, here for a while)' : ''}: ${this.droneLabel(role, s.drones.statusOf(d), s.droneFuel.short(m, role), s.power.isPowered(m))} · ${d.jobs} jobs done</p>`;
          })
          .join('') +
          this.rolePicker(m);
        break;
      }
      case 'relay': {
        const linked = s.relays.linked(m);
        const ready = linked.filter((o) => s.relays.ready(relayLinkId(m, o))).length;
        extra = `<p class="stat">📡 Joined to ${linked.length} other Bloom Relay${linked.length === 1 ? '' : 's'} · ${ready} ready</p><p>When flowers spread to this relay, the ground around it bursts into flower and the next relay joins in. Then this relay rests for a moment.${linked.length ? '' : ' <b>Build another Bloom Relay nearby and the two join up.</b>'}</p>`;
        break;
      }
      case 'motherTree': {
        const pct = Math.round(((m.charge ?? 0) / TUNING.motherTree.threshold) * 100);
        extra = `<p class="stat">🌳 ${pct}% full</p><p>Every patch you turn green or bring into flower in the lit-up area fills the tree a little. Once the tree is full, everything around bursts into flower at once.</p>`;
        break;
      }
      case 'reservoirGarden': {
        const R = TUNING.neighbourhood.reservoir;
        const conds = s.state.machines.filter((x) => x.type === 'condenser' && x.roofId === m.roofId && distToFootprint(x.x, x.z, m.x, m.z, m.size) <= R.condenserRange).length;
        const dry = s.chains.overflowTargets(m, 99).length;
        extra = `<p class="stat">⛲ Basin ${Math.round(((m.charge ?? 0) / R.threshold) * 100)}% full · ${conds} 💧 Water Condenser${conds === 1 ? '' : 's'} filling it</p><p class="stat">🌱 ${dry} dry patch${dry === 1 ? '' : 'es'} in the lit-up area</p><p>Water Condensers right next to the garden fill the basin. When the basin is full, water spills out and the nearest dry ground grows lush.${conds ? '' : ' <b>Build a Water Condenser right next to the garden to fill the basin.</b>'}</p>`;
        break;
      }
      // E23.6.4: a supply crate, and (E23.6.5) the Assembler and what it makes
      case 'crate': {
        const a = s.automation;
        const routes = a.routes().filter((r) => r.from === m.id || r.to === m.id).length;
        extra = `<p class="stat">🧺 ${crateName(s, m.id)} · ${a.load(m.id)} of ${AUTOMATION.crate.capacity} inside${routes ? ` · ${routes} courier route${routes === 1 ? '' : 's'}` : ''}</p>`;
        break;
      }
      case 'assembler': {
        const a = s.automation;
        const { input, output } = a.io(m);
        const recipe = a.recipeOf(m);
        const why = a.assemblerProblem(m);
        // the player chooses which crate beside it is its input and which its output (each button steps to the next)
        const many = a.cratesBeside(m).length > 1;
        const ioBtn = (which: 'input' | 'output', label: string, c: MachineData) =>
          `<button class="role-btn" data-asm-io="${m.id}|${which}"${many ? '' : ' disabled'}><span class="rn">${label}</span><span class="rp">${esc(crateName(s, c.id))}</span></button>`;
        const io = input ? `<p class="rh">Crates</p><div class="role-row">${ioBtn('input', 'Takes from', input)}${ioBtn('output', 'Puts in', output!)}</div>` : '';
        const picks = s.crafting
          .itemRecipes()
          .map((r) => `<button class="role-btn${r.id === recipe ? ' on' : ''}" data-asm="${m.id}|${r.id}" aria-pressed="${r.id === recipe}"><span class="ri">${materialIcon(r.id, 22)}</span><span class="rn">${esc(itemDef(r.id).name)}</span></button>`)
          .join('');
        extra = `<p class="stat">${why ? esc(why) : `Making ${esc(itemDef(recipe!).name)}`}</p>${io}<p class="rh">What it makes</p><div class="role-row">${picks}${recipe ? `<button class="role-btn" data-asm="${m.id}|"><span class="rn">Stop</span></button>` : ''}</div>`;
        break;
      }
      case 'core': {
        // Every Core is an area landmark now (on the ground, or on a city rooftop).
        this.hud.renderInspect(this.landmarkHtml(m));
        return;
      }
    }
    if ((m.overchargeUntil ?? 0) > s.time) extra = `<p class="stat boost">⚡ Your pulse gave it a boost: the next flowers to spread from here go a little further</p>` + extra;
    this.hud.renderInspect(this.hud.machineHtml(m, extra));
  }

  // ───────────────────────── events → presentation ─────────────────────────

  private tileVec(t: TileData, up = SLAB_TOP): pc.Vec3 {
    const [x, y, z] = this.sim.grid.tileWorld(t);
    return new pc.Vec3(x, y + up, z);
  }

  private readonly walkerAt = new pc.Vec3();
  private readonly grassContact = new GrassContact();

  /** Physical responses only. Events have already committed their simulation changes. */
  private wireWorldMotion() {
    const s = this.sim, b = this.bus, fx = this.vfx;
    const nearby = (at: pc.Vec3) => !fx.reducedMotion && fx.density > 0 && at.distance(this.camera.entity.getPosition()) < 24;
    const hand = () => {
      if (!this.bot) return undefined;
      const [x, y, z] = this.bot.world();
      const angle = this.bot.pose.facing;
      return new pc.Vec3(x + Math.sin(angle) * 0.2, y + 0.49, z + Math.cos(angle) * 0.2);
    };
    const give = (end: pc.Vec3, material: MaterialId, n: number, impact: Parameters<Vfx['scatter']>[1]) => {
      const start = hand();
      if (start && nearby(end)) fx.deliver(start, end, material, n, impact);
    };
    const ground = (x: number, z: number) => new pc.Vec3(x + 0.5, this.groundY(x + 0.5, z + 0.5), z + 0.5);

    b.on('tile.planted', ({ tile }) => give(this.tileVec(tile), 'seeds', 1, 'soil'));
    for (const event of ['ground.soilLaid', 'ground.soilGone', 'buried.dug'] as const) {
      b.on(event, ({ x, z }) => {
        const p = ground(x, z);
        if (nearby(p)) fx.scatter(p, 'soil', 10);
      });
    }
    b.on('tree.grew', ({ tile, from, to }) => {
      const p = this.tileVec(tile);
      if (!nearby(p) || from >= to) return;
      // Shake a few leaves free while the new branches unfurl.
      for (let i = 0; i < Math.round(5 * fx.density); i++) {
        const a = i * 2.4, r = 0.22 + 0.23 * Math.random();
        fx.fallingLeaf(p.x + Math.cos(a) * r, p.y + 0.55 + Math.random() * 0.55, p.z + Math.sin(a) * r, p.y, [129, 179, 43]);
      }
    });
    b.on('tile.lush', ({ tile }) => {
      const p = this.tileVec(tile);
      if (nearby(p)) fx.scatter(p, 'petal', 6);
    });
    b.on('planter.ripe', ({ machineId }) => {
      const p = this.posOf(machineId);
      if (p && nearby(p)) fx.scatter(p, 'petal', 6, 0.8);
    });
    b.on('bench.mended', ({ x, z }) => give(ground(x, z), 'timber', 2, 'spark'));
    b.on('machine.removed', ({ machine }) => {
      const p = new pc.Vec3(...this.machines.worldOf(machine));
      if (nearby(p)) fx.scatter(p, 'spark', 12);
    });
    b.on('fountain.delivered', ({ material, n }) => {
      const m = s.fountain.near()?.machine;
      if (!m) return;
      const p = new pc.Vec3(...this.machines.worldOf(m));
      p.y += 0.72;
      give(p, material, n, 'spark');
      // #985 (script section 4): the dry fountain coughs a little water with each hand-in, as what was brought lands
      if (!s.state.progression.coreActivated) {
        const top = p.clone();
        top.y += 0.42; // its top spout
        this.tweens.add(0.55, () => undefined, {
          done: () => {
            this.vfx.burst(top, 14, { speed: 0.9, up: 1.6, size: 0.05, life: 0.7, gravity: 5, hex: PALETTE.water });
            this.machines.splash(m.id);
          },
        });
      }
    });
    b.on('house.delivered', ({ material, n }) => {
      const p = ground(...PARK_SET.shed.door);
      p.y += 0.38;
      give(p, material, n, 'spark');
    });
    b.on('keeper.gift', ({ keeperId, item }) => {
      const p = this.keepers?.headWorld(keeperId);
      if (!p || item === 'garden') return;
      p.y -= 0.45;
      give(p, isMaterial(item) ? item : 'food', 1, 'petal');
    });
    b.on('route.delivered', ({ id }) => {
      // Cargo is still present during the delivery event, before the courier returns.
      const d = s.state.drones.find(drone => drone.route === id);
      const route = s.automation.routes().find(r => r.id === id);
      const p = this.posOf(route?.to);
      if (!d?.cargo || !p || !nearby(p)) return;
      const start = this.drones.worldPos(d.id);
      if (!start) return;
      for (const { item, n } of d.cargo.slice(0, 2)) fx.deliver(start, p, item, n, 'spark');
    });
    b.on('drone.roleWork', ({ role, tileIds, machineIds }) => {
      for (const id of [...tileIds, ...machineIds].slice(0, 4)) {
        const p = this.posOf(id);
        if (p && nearby(p)) fx.scatter(p, role === 'spark' ? 'spark' : role === 'gardener' ? 'petal' : 'leaf', 5, 0.78);
      }
    });
    b.on('wildlife.moved', ({ machineId }) => {
      const p = this.posOf(machineId);
      if (p && nearby(p)) fx.scatter(p, 'leaf', 7);
    });
    b.on('reservoir.overflow', ({ tiles }) => {
      for (const id of tiles.slice(0, 6)) {
        const p = this.posOf(id);
        if (p && nearby(p)) fx.scatter(p, 'water', 6);
      }
    });
  }

  private wireEvents() {
    this.wireWorldMotion();
    const b = this.bus;
    const s = this.sim;
    // #915: a ground style that opens through play (a Keeper's step, a place restored, the house grown, a gift) is
    // marked New in the build menu until it is first laid
    this.groundOpen = new Set(GROUND_STYLES.filter((g) => s.paths.isOpen(g.id)).map((g) => g.id));
    for (const ev of ['keeper.step', 'keeper.friend', 'keeper.gift', 'area.cleared', 'house.level'] as const) b.on(ev, () => this.groundUnlocks());
    for (const ev of ['tile.restoring', 'tile.restored', 'tile.prepared', 'tile.softened', 'tile.nurtured', 'tile.decayChanged', 'tile.lush', 'tile.knocked', 'tile.transition'] as const) b.on(ev, ({ tile }) => this.chunks.markTile(tile));
    b.on('tile.decayChanged', ({ tile }) => this.grid.refresh(tile, false));
    // trees grow over game days: one that grew a stage grows into it on screen
    b.on('tree.grew', ({ tile, from, to }) => this.chunks.treeGrew(tile, from, to));
    // the waymark's Bloom Pulse: the game's own deeds finish the goal it stands on (never just the goal moving on)
    // a pile stays the goal until it is dug out: only its last dig blooms
    b.on('pile.salvaged', ({ x, z, left }) => {
      if (left !== 0) return;
      this.waymark.done(['pile'], { x, z });
      if (this.wayMark?.pile && this.wayMark.x === x && this.wayMark.z === z) this.wayMark = undefined;
      this.hud.objective.invalidate();
      this.goalT = 0;
    });
    b.on('gate.opened', () => this.waymark.done(['gate']));
    b.on('gate.opened', () => this.hedgeLine.sync()); // #hedge-line: its forcefield and hedge wither away (a plug too)
    b.on('fountain.delivered', () => this.waymark.done(['fountain']));
    b.on('landmark.woken', () => this.waymark.done(['landmark']));
    for (const ev of ['keeper.step', 'keeper.gift', 'keeper.friend'] as const) b.on(ev, () => this.waymark.done(['keeper']));
    b.on('tile.restored', ({ tile }) => this.waymark.done(['park', 'spot'], tile));
    b.on('machine.built', ({ machine }) => this.waymark.done(['machine', 'spot'], machine));
    b.on('machine.built', ({ machine }) => {
      for (const t of s.grid.footprint(machine.roofId, machine.x, machine.z, machine.size)) if (t) this.chunks.markTile(t);
    });
    // E23.6.5: an Assembler's choice shows at once in its panel
    b.on('assembler.changed', ({ id }) => {
      if (this.selected === id) this.renderInspect();
    });
    b.on('area.revealed', ({ areaId }) => {
      this.chunks.markArea(areaId);
      const lm = s.areas.landmark(areaId);
      if (lm && !this.machines.view(lm.id)) this.machines.add(lm, true);
      this.updateCityBounds();
    });
    b.on('area.fogChanged', ({ areaId }) => this.chunks.markArea(areaId));
    b.on('area.unlocked', ({ areaId }) => {
      this.hedgeLine.reducedMotion = !!this.settings.reducedMotion;
      this.hedgeLine.sync(); // its hedge withers back
      this.chunks.markArea(areaId);
      for (const nb of s.areas.info(areaId).neighbours) this.chunks.markArea(nb); // soft fog edges
      const info = s.areas.info(areaId);
      // E21.5: an Old City region names itself; its backstreets open quietly
      if (info.region) this.hud.toast(`🔓 ${s.gates.regionById(info.region)!.name} is open!<small>The clouds lift. Find the Keeper there and bring the place back to life.</small>`, 'gold', 4);
      else if (!info.noLandmark) this.hud.toast(`🔓 ${AREA_TYPES[info.type].name} unlocked!<small>Press {pulse} on the dead ground there to turn it green, and the ${info.landmarkName} will wake.</small>`, 'gold', 4);
      if (!info.noLandmark) this.sfx.areaOpen();
      this.save();
    });
    // a raised layer added to the world gets its roof drawn
    b.on('layer.added', ({ layerId }) => {
      const l = s.grid.layer(layerId);
      if (l) this.grid.addRoof(l);
    });
    b.on('area.ready', ({ areaId }) => {
      const lm = s.areas.landmark(areaId);
      if (lm) this.machines.setLandmarkState(lm.id, 'ready');
      if (areaId !== PARK) this.hud.toast(`✨ ${s.areas.info(areaId).landmarkName} is ready to wake!<small>Walk up and press ${this.hudKey('interact')} to clear this ${AREA_TYPES[s.areas.info(areaId).type].name.toLowerCase()}'s fog.</small>`, 'gold', 4);
    });
    b.on('area.cleared', ({ areaId }) => {
      this.onAreaCleared(areaId);
      this.hedgeLine.sync(); // the newly sealed neighbours get their hedges
    });
    b.on('fauna.unlocked', ({ id }) => {
      // Phase 5 E16 (cosmetic; pays nothing): a creature kind arrives
      const f = FAUNA_INFO[id];
      this.hud.toast(`${f.icon} ${f.name} have arrived!<small>${f.line}</small>`, 'gold', 4.5);
    });
    // City 09.1: the landmark's specialty action is done (the wake itself has its own toast once ready).
    b.on('area.specialty', ({ areaId, met }) => {
      if (!met || s.areas.ready(areaId) || this.specialtyToasted.has(areaId)) return;
      this.specialtyToasted.add(areaId);
      this.hud.toast(`✓ ${s.areas.info(areaId).landmarkName}: that's the hard part done<small>Press {pulse} on the last dead ground nearby and it wakes.</small>`, 'gold', 3.5);
    });
    b.on('tile.restoring', ({ tile, source }) => {
      this.grid.refresh(tile, true);
      const p = this.tileVec(tile);
      // VFX 1: a pulse's own ground (pulse, broad) gets its fire (pulse.fired), not a ring spilling past it
      if (source === 'pulse') {
        this.vfx.burst(p, 6, { up: 1.5, speed: 1.4, size: 0.05 });
        // Look 6.4: the slab fractures under your tap: a short, punchy shake and a burst of grit.
        this.vfx.burst(p, 8, { up: 1.1, speed: 1.6, size: 0.045, life: 0.6, hex: PALETTE.debris });
        if (!this.settings.reducedMotion) this.camera.shake(0.035);
        this.botSays('pulse');
        this.sfx.at(p, (q) => q.pulse());
      } else if (source === 'condenser') this.vfx.ring(p, PALETTE.water, 0.8, 0.5);
      else if (source === 'overflow') this.vfx.ring(p, '#a8ecff', 0.9, 0.5);
      else if (source === 'drone') this.vfx.ring(p, PALETTE.leafFin, 0.8, 0.5);
    });
    b.on('mega.ready', () => {
      this.hud.toast('💥 Mega Pulse is ready<small>Hold {pulse} to bring the ground all around you to life.</small>', 'gold', 4);
      this.hud.nudge('[data-tool="pulse"]', 4);
    });
    // VFX 1: the Mega Pulse bursts out of Bloombot, up in the air, and rolls out across the ground all round it in
    // time with the restore wave (each tile a chain step later than the one inside it); then Bloombot settles
    b.on('mega.released', ({ tileId }) => {
      const t = s.grid.byTileId(tileId);
      if (t) {
        // one burst over all the ground it heals, from its middle; the wave is slow enough that its rim reaches each
        // tile just after the chain does, and turns it green
        const { core } = this.pulseOrigin(t, true);
        const area = this.pulseArea(this.megaFx?.targets.map((m) => m.tile) ?? [t]);
        const seconds = 0.2 + LOOK.pulseFx.front.ease * TUNING.chain.stepDelay * area.R;
        this.megaWave = { cx: area.centre.x, cz: area.centre.z, R: area.R, seconds, t0: s.time };
        this.vfx.megaBurst(core, area.centre, area.R, seconds, area.inside);
      }
      this.megaBurstAt = this.clock;
      this.bot?.visuals.floatTo(0, LOOK.pulseFx.mega.settle);
      this.sfx.megaPulse?.();
      this.camera.shake?.(0.25);
    });
    // E23.2.2.3: the reveal ripple: a wide soft ring, then what it found glows for a few seconds (never a cat:
    // its targets come from the salvage data alone)
    b.on('pulse.ripple', ({ tileId, targets }) => {
      const t = s.grid.byTileId(tileId);
      if (!t) return;
      this.vfx.ring(this.tileVec(t), PALETTE[RIPPLE.tint], this.sim.upgrades.rippleRadius, RIPPLE.ringSeconds);
      for (const g of targets) {
        const at = s.grid.get(GROUND, g.x, g.z);
        if (!at) continue;
        const d = Math.hypot(g.x - t.x, g.z - t.z);
        const hex = PALETTE[RIPPLE.found[g.kind]];
        for (let i = 0; i < RIPPLE.pings; i++)
          this.tweens.add(0.01, () => {}, {
            delay: RIPPLE.delayPerTile * d + i * (RIPPLE.seconds / RIPPLE.pings),
            done: () => (this.vfx.ring(this.tileVec(at), hex, RIPPLE.pingRadius, RIPPLE.pingSeconds), this.vfx.sparkles(this.tileVec(at), RIPPLE.sparkles, true)),
          });
      }
    });
    // #624 Lucky pulse: what the pulse turned up pops out of the ground, and a short line says what it was
    b.on('pulse.lucky', ({ tileId, material, n }) => {
      const t = s.grid.byTileId(tileId);
      if (t) {
        const v = this.tileVec(t);
        v.y += 0.3;
        this.vfx.burst(v, this.settings.reducedMotion ? 4 : 10, { up: 1.6, speed: 0.7, size: 0.07, life: 0.9, gravity: 3, hex: PALETTE.gold, glow: 1.2 });
      }
      this.sfx.coin?.();
      this.hud.toast(WORDS.bloombot.lucky(n, MATERIALS[material].name), '', 2.5);
    });
    b.on('pulse.fired', ({ tileId, extra, overcharged }) => {
      const t = s.grid.byTileId(tileId);
      if (!t) return;
      if (this.megaBurstAt === this.clock) return; // a Mega Pulse: its own burst (mega.released)
      const p = this.tileVec(t);
      // VFX 1: Bloombot gathers the power, and one fire swirls out from the middle of the ground it heals, over that
      // ground alone (one tile: just that tile); that ground turns green as the fire's rim passes over it
      const { feet, core } = this.pulseOrigin(t);
      const tiles = [t, ...extra.map((id) => s.grid.byTileId(id)).filter((x): x is TileData => !!x)];
      const { centre, R, inside } = this.pulseArea(tiles);
      this.vfx.pulse(feet, core, centre, R, overcharged ? 1.35 : 1, inside);
      const F = LOOK.pulseFx;
      for (const nb of tiles) {
        const [x, , z] = s.grid.tileWorld(nb);
        s.transitions.wash(nb, centre.x - x, centre.z - z, R, F.seconds + F.perTile * R, this.vfx.reducedMotion ? 0 : F.gather);
      }
      if (!overcharged) return;
      this.vfx.ring(p, PALETTE.gold, 2.8, 0.8);
      this.tweens.add(0.01, () => {}, { delay: 0.15, done: () => this.vfx.ring(p, '#fff3a0', 2.2, 0.7) });
      this.vfx.burst(p, 30, { up: 3.5, speed: 2.2, size: 0.07 });
      this.camera.shake(0.07);
      this.sfx.chainEnd(5);
    });
    b.on('tile.restored', ({ tile, source }) => {
      this.grid.refresh(tile, true);
      const p = this.tileVec(tile);
      // Player actions get the full burst; automation (drones, machines, chains) is quieter.
      const manual = source === 'pulse' || source === 'broad';
      this.vfx.scatter(p, source === 'condenser' ? 'water' : 'leaf', manual ? 12 : 6, manual ? 1.15 : 0.8);
      // Look 3.14: sparkles, a shockwave and drifting petals (VFX 1: a pulse's ground had its fire: no shockwave)
      this.vfx.restoreBloom(p, manual ? 1 : 0.6, !manual && source !== 'mega');
      const mw = this.megaWave;
      if (source === 'mega' && mw && s.time < mw.t0 + mw.seconds + 2) {
        const [x, , z] = s.grid.tileWorld(tile);
        s.transitions.wash(tile, mw.cx - x, mw.cz - z, mw.R, mw.seconds, mw.t0 - s.time);
      }
      // Drone redesign D05: a drone's restore ends in a small bloom burst (petals above, plus a cyan puff and a
      // leaf-green ring). Visual only: the reward was paid by the sim.
      if (source === 'drone') {
        this.vfx.burst(p, 4, { up: 1.3, speed: 0.8, size: 0.04, life: 0.7, hex: PALETTE.eyeCyan });
        this.vfx.ring(p, PALETTE.leafFin, 1.0, 0.6);
      }
      if (manual && this.clock - this.lastRestoreSound > 0.06) {
        this.lastRestoreSound = this.clock;
        this.botSays('restored');
        this.sfx.at(p, (q) => q.restored(this.restoreSoundIdx++));
      }
      for (const n of s.grid.neighbors(tile)) this.grid.refresh(n, true); // neighbours may have softened
      if (this.selected) this.inspectTimer = 0;
    });
    b.on('tile.softened', ({ tile }) => this.tileFx.flash(tile, '#7fcf5a', 0.22, 0.5, 0.1));
    // Look 6.10: a tap on a tile mid-process: a satisfying knock (crack burst, a tiny shake, a crack sound).
    b.on('tile.knocked', ({ tile }) => {
      const p = this.tileVec(tile);
      this.vfx.scatter(p, 'soil', 7, 0.8);
      this.vfx.ring(p, '#c8ffa8', 0.6, 0.25);
      if (!this.settings.reducedMotion) this.camera.shake(0.02);
      this.sfx.at(p, (q) => q.stage('crack'));
    });
    // Look 6.10: each restore stage has its own sound as it plays (rate-limited, so chains layer, never roar).
    const stageSounds = (tile: TileData) => {
      const tr = tile.tr;
      if (!tr || tr.k !== 'restore' || Math.abs(tr.t0 - s.time) > 0.3) return;
      const now = performance.now();
      if (now - this.stageSoundAt < 150) return;
      this.stageSoundAt = now;
      const S = TUNING.transitions.restoreStages;
      const at = (share: number, kind: Parameters<typeof this.sfx.stage>[0]) => this.tweens.add(0.01, () => {}, { delay: Math.max(0, tr.t0 + tr.d * share - s.time), done: () => this.sfx.at(this.tileVec(tile), (q) => q.stage(kind)) });
      at(0, 'crack');
      at(S.heave[0] + 0.02, 'grind');
      at(S.heave[0] + 0.1, 'creak');
      at(S.crumble[0] + 0.05, 'thud');
      at(S.sprout[0] + 0.02, 'sprout');
      at(S.knit[0] + 0.05, 'rustle');
    };
    b.on('tile.restoring', ({ tile }) => stageSounds(tile));
    b.on('tile.restored', ({ tile, source }) => source !== 'pulse' && source !== 'broad' && stageSounds(tile));
    // #608: greening the park counts toward the fountain, and the count shows where the player is looking
    b.on('tile.restored', ({ tile }) => {
      const t = s.fountain.next();
      if (!t || t.needs.parkTiles === undefined || tile.roofId !== GROUND || s.areas.areaOf(tile) !== PARK || this.cinematic) return;
      const c = s.fountain.condition(t);
      this.hud.guide.tally(WORDS.objective.park, Math.min(c.have, c.need), c.need);
    });
    b.on('tile.prepared', ({ tile }) => {
      this.grid.refresh(tile, true);
      this.tileFx.flash(tile, '#6cc24a', 0.35, 0.7, 0.1);
      this.vfx.scatter(this.tileVec(tile), 'soil', 5, 0.7);
    });
    b.on('tile.nurtured', ({ tile, level }) => {
      this.grid.refresh(tile, true);
      const p = this.tileVec(tile, 0.3);
      this.vfx.scatter(this.tileVec(tile), level > 1 ? 'petal' : 'leaf', 8 + level * 3);
      this.vfx.ring(this.tileVec(tile), PALETTE.pink, 0.9, 0.5);
      this.sfx.at(p, (q) => q.nurture(level));
      this.botSays('grown');
    });
    b.on('machine.built', ({ machine }) => {
      const p = new pc.Vec3(...this.machines.worldOf(machine));
      const cost = machine.buildCost ?? (machine.type === 'core' ? undefined : s.build.recipe(machine.type));
      let arrival = 0;
      if (this.bot && cost && !this.vfx.reducedMotion) {
        const [x, y, z] = this.bot.world();
        const start = new pc.Vec3(x, y + 0.49, z);
        const end = p.clone();
        end.y += 0.09;
        const [item, n] = Object.entries(cost)[0] ?? [];
        if (item && n && (isMaterial(item) || isComponent(item))) {
          arrival = this.vfx.deliver(start, end, item, n, 'spark');
        }
      }
      this.machines.add(machine, true, arrival);
      for (const t of s.grid.footprint(machine.roofId, machine.x, machine.z, machine.size)) if (t) this.grid.refresh(t, false);
      this.vfx.ring(p, PALETTE.white, machine.size * 1.1, 0.6);
      this.vfx.scatter(p, 'soil', 10);
      this.camera.shake(0.05);
      this.sfx.at(p, (q) => q.build());
      if ((machine.tier ?? 1) >= 3) return; // a superstructure's foundation: its own messages (super.stage)
      const first = s.state.machines.filter((m) => m.type === machine.type && !m.starter).length === 1;
      const msg: Partial<Record<MachineData['type'], string>> = {
        solar: '☀️ Put a Charger right beside this Solar Panel to give Bloombot a place to fill its Charge.',
        charger: '🔌 In daylight, press {interact} beside your powered Charger to sit and refill Charge.',
        condenser: '💧 Your Water Condenser is running, pulling water out of the air all on its own.',
        pollinator: '🌸 Pollinator Garden planted. Turn the ground beside it green and watch the flowers spread.',
        droneHub: '🛸 Drone Hub built. A little drone flies out and helps turn the ground green nearby.',
        motherTree: '🌳 Mother Tree planted. Turn the ground around it green and, in time, everything nearby bursts into flower.',
        relay: '📡 Bloom Relay built. Build a second one nearby, and flowers reaching one will bloom at the other too.',
        reservoirGarden: '⛲ Reservoir Garden built. Put a Water Condenser right next to the garden to fill the basin.',
      };
      if (first && this.settings.hints !== false && !this.settings.potter && msg[machine.type]) this.hud.toast(msg[machine.type]!, 'gold', 4);
    });
    b.on('chain.started', ({ chainId, originTileId }) => {
      const o = s.grid.byTileId(originTileId);
      if (o && !this.quietEffects) this.tileFx.hold(`chain${chainId}`, o);
    });
    b.on('chain.event', ({ event: ev, combo }) => this.presentChainEvent(ev, combo));
    b.on('tree.discharged', ({ machineId }) => {
      const m = s.machine(machineId);
      if (!m) return;
      this.machines.pulseTree(machineId);
      if (this.quietEffects) return;
      const w = this.machines.worldOf(m);
      const p = new pc.Vec3(w[0], w[1], w[2]);
      for (let i = 0; i < 3; i++) this.tweens.add(0.01, () => {}, { delay: i * 0.18, done: () => this.vfx.ring(p, i % 2 ? PALETTE.gold : '#7cf7c8', (s.upgrades.treeRadius(m) + 1.2) * (0.6 + i * 0.25), 0.9) });
      this.vfx.burst(new pc.Vec3(p.x, p.y + 1.4, p.z), 30, { up: 4, speed: 2.2, size: 0.08, life: 1.3 });
      this.sfx.chainEnd(10);
      if (!s.state.stats.firsts.treePulse || s.state.stats.firsts.treePulse === Math.round(s.time)) this.hud.toast('🌳 The Mother Tree is full!<small>Everything around it bursts into flower.</small>', 'gold', 3);
    });
    b.on('chain.ended', ({ chainId, combo, areas }) => {
      this.tileFx.release(`chain${chainId}`);
      if (combo < 2 || this.quietEffects) return;
      this.sfx.chainEnd(combo);
      // Let the flowers themselves tell the story. Save the announcement for an island-wide wave.
      if (areas >= 6) this.hud.toast('🌸 A wave of flowers swept across the island!', 'gold', 3);
    });
    b.on('solar.boost', ({ machineId }) => {
      if (this.quietEffects) return;
      const m = s.machine(machineId);
      if (!m) return;
      const w = this.machines.worldOf(m);
      this.vfx.ring(new pc.Vec3(w[0], w[1] + 0.3, w[2]), PALETTE.gold, 0.7, 0.5);
    });
    b.on('action.failed', ({ reason, tileId }) => {
      const ft = tileId ? s.grid.byTileId(tileId) : undefined;
      if (ft) this.grid.shake(ft);
      this.hud.showFail(reason, this.pointer.x, this.pointer.y);
      this.botSays('cantDo');
      this.sfx.error();
    });
    b.on('upgrade.granted', ({ id, level, machineId }) => {
      if (id === 'droneSpeed') this.drones.restyle();
      this.machines.refreshUpgrades();
      const def = UPGRADE_BY_ID[id];
      this.celebrateUpgrade(id, `${def.icon} ${def.name} · level ${level}<small>${def.describe(level)}</small>`, machineId);
    });
    b.on('drone.spawned', ({ droneId }) => {
      const d = s.state.drones.find((x) => x.id === droneId);
      if (d) this.drones.add(d, true);
    });
    b.on('drone.despawned', ({ droneId }) => this.drones.remove(droneId));
    // the old drone wakes: it lights up, chirps and lifts off its lamp, and from now on keeps Bloombot company
    b.on('drone.woken', ({ droneId }) => {
      const d = s.state.drones.find((x) => x.id === droneId);
      const w = d && s.drones.worldOf(d);
      const p = w ? new pc.Vec3(w[0], w[1], w[2]) : undefined;
      if (p) {
        this.vfx.ring(p, PALETTE.eyeCyan, 1.1, 0.6);
        this.vfx.burst(p, 14, { up: 1.8, speed: 1.1, size: 0.05, life: 0.9, hex: PALETTE.leafFin });
      }
      this.drones.wake(droneId);
      this.sfx.at(p, (q) => q.powerUp());
      this.botSays('droneWoke');
      this.tweens.add(0.01, () => {}, { delay: 0.45, done: () => this.sfx.at(p, (q) => q.drone('restorer')) });
      this.hud.toast('🛸 The old drone wakes up<small>The maker built this little drone to help in the park. The drone follows Bloombot and greens the ground nearby.</small>', 'gold', 5);
      this.save();
    });
    b.on('drone.jobStarted', ({ droneId }) => {
      if (this.quietEffects) return;
      const d = s.state.drones.find((x) => x.id === droneId);
      const w = d && this.sim.drones.worldOf(d);
      this.sfx.at(w && { x: w[0], y: w[1], z: w[2] }, (q) => q.drone(d?.role));
    });
    b.on('drone.roleChanged', () => {
      this.drones.sync(); // drones between jobs take their new look now; the rest as they finish
      this.renderInspect();
    });
    b.on('cat.spawned', ({ catId }) => {
      const spot = catId ? this.sim.cat.find(catId) : this.sim.state.cat.active;
      if (spot) this.cat.show(spot, true);
      this.meowTimer = 20;
      this.save();
    });
    b.on('cat.found', ({ reward, summary, extras, catId, variant }) => {
      const id = catId ?? this.cat.ids()[0];
      const p = id ? this.cat.targetWorld(id) : undefined;
      const rare = variant === 'golden' || variant === 'rainbow';
      if (p) {
        const soft = this.cat.softSparkle;
        this.vfx.burst(p, soft ? 12 : rare ? 60 : 40, { up: soft ? 2 : 4, speed: soft ? 1 : 2, size: soft ? 0.05 : 0.07, life: soft ? 1 : 1.4 });
        this.vfx.ring(p, PALETTE.gold, soft ? 0.9 : 1.6, 0.8);
        if (variant === 'rainbow') this.vfx.ring(p, PALETTE.pink, soft ? 1.1 : 2.2, 1);
      }
      if (id) this.cat.hide(id, true);
      this.hud.hideTip();
      this.sfx.at(p, (q) => q.catFound(variant === 'golden' || variant === 'rainbow' ? variant : 'plain'));
      this.botSays('catFound');
      // Rarer cats are named in words (and shaped differently), never told apart by colour alone.
      const label = variant === 'rainbow' ? '🌈 You found a Rainbow Cat!' : variant === 'golden' ? '👑 You found a Golden Cat!' : '🐱 You found a Lucky Cat!';
      this.hud.toast(label, 'cat', 2.4);
      const kind = variant === 'rainbow' ? 'Rainbow Cat: ' : variant === 'golden' ? 'Golden Cat: ' : '';
      this.hud.catReward(`${kind}${CAT_REWARD_NAMES[reward]}${extras ? ' + saved-up gifts' : ''}`, summary);
      this.save();
    });
    b.on('cat.moved', ({ catId }) => {
      const spot = catId ? this.sim.cat.find(catId) : this.sim.state.cat.active;
      if (spot) this.cat.show(spot, true);
      this.save();
    });
    b.on('cat.goldenRelay', () => this.machines.refreshUpgrades());
    // E23.2.1: the charge is a new concept: one short introduction the first time it runs out, then the meter shows it
    // #985 (script section 4): the first-hour lines that say why, each once, when its thing first comes up
    const once = (id: string, html: string, secs = 7) => {
      const f = s.state.stats.firsts;
      if (f[id] !== undefined) return;
      f[id] = Math.round(s.time);
      this.hud.toast(html, '', secs);
    };
    // pulsing has just taken Charge below half, the first time: what the meter is and how to top it up
    b.on('pulse.fired', () => {
      // the first pulse on park ground: a sparrow lands on the new green beside Bloombot for a moment (the line just
      // said "Birds and bees only stop where the ground is green")
      const f = s.state.stats.firsts;
      if (f.firstGreenBird === undefined && s.bot && s.areas.areaOf(s.bot) === PARK && !this.story?.playing) {
        f.firstGreenBird = Math.round(s.time);
        // on the ground beside Bloombot when that's open ground; with a machine, pile or prop standing there it would
        // land out of sight inside it, so it comes down on Bloombot's shoulder instead
        const near = this.bot?.visuals.visitPoint('perchNear', new pc.Vec3());
        this.sceneVisitor('songbird', near && this.openGround(near.x, near.z) ? 'perchNear' : 'shoulderL', 5, 'side'); // (it stays 5 s, then flies off)
      }
      if (s.charge.share < 0.5) once('chargeHalf', `Pulsing uses Bloombot's Charge, the meter that's running down on screen now.<small>To top it up, press ${this.hudKeys('eat')} to eat Greens from your backpack, or press ${this.hudKeys('interact')} beside a mended bench to sit for a while.</small>`, 8);
    });
    // the first dig spot dug: what its Sand and Stone are for
    b.on('pile.salvaged', ({ pileId }) => {
      if (pileById(pileId)?.dig) once('digSpot', "Sand becomes Glass at the maker's workbench in the park, and Stone makes paths you can lay from the Build menu.<small>A dig spot fills up again after a while.</small>");
    });
    // the first Water Condenser, planter and compost bin placed (their own keys: Metrics stamps `firsts[type]` as a
    // machine is built, before this hears it)
    b.on('machine.built', ({ machine }) => {
      if (machine.type === 'condenser') once('whyCondenser', 'A Water Condenser pulls water out of the air.<small>Anything planted near it gets a drink.</small>');
      else if (machine.type === 'planter') once('whyPlanter', 'Food you grow keeps Bloombot charged, and the Keepers love it as a gift.');
      else if (machine.type === 'compostBin') once('whyCompostBin', 'Put old Greens and leftover food in the compost bin, and they turn into Compost that helps your planters grow.');
    });
    // the first mended bench
    b.on('bench.mended', () => once('benchMended', 'Sitting on a bench makes the day go by faster, and animals come closer while Bloombot is still.'));
    // after the first meeting scene of the game (the scene holds toasts back till it ends)
    b.on('story.played', ({ sceneId }) => {
      if (sceneId.startsWith('meet-')) once('gifts', `Keepers like gifts.<small>Press ${this.hudKeys('interact')} beside a Keeper while you carry something they'd like. Every Keeper loves a tomato, and you can grow tomatoes in a planter.</small>`, 9);
    });
    b.on('charge.empty', () => {
      const f = s.state.stats.firsts;
      if (f.chargeEmpty !== undefined) return;
      f.chargeEmpty = Math.round(s.time);
      this.hud.toast(`Bloombot is out of Charge<small>Bloombot runs on sunlight and a little green. Press ${this.hudKeys('eat')} to eat Greens or food from your backpack, or walk slowly to a bench and press ${this.hudKeys('interact')} to sit and rest.</small>`, '', 6);
    });
    // E23.2.2.1: the load wheel is a new concept: one short introduction the first time bloombot carries something
    // to load (the ring shows with it); after that the wheel and the chip show it
    const introWheel = () => {
      if (this.resting?.active || this.settings.potter || this.settings.hints === false || !s.pulseLoad.introDue()) return;
      // not while the fountain's first step still wants the Seeds Bloombot carries (a ring offering to spend them on
      // pulses would argue with the card), nor over an open panel: it comes with the next find after that
      if (s.fountain.tier === 0 || this.panelOpen()) return;
      s.pulseLoad.introduced();
      this.hud.loadWheel.show(LOAD_WHEEL.introSeconds);
      this.hud.toast(`Bloombot can choose what its pulse grows<small>Press ${this.hudKeys('loadNext')} or ${this.hudKeys('loadPrev')} to pick a card from the ring on screen: grass, flowers, crops and more. Each pulse uses one card.</small>`, '', LOAD_WHEEL.introSeconds);
    };
    b.on('pack.changed', introWheel);
    introWheel();
    // E21.6: the Old City's fountain tiers: tier 1 is the water returning (the old fountain sequence); later tiers a toast
    // E21.22: the first time a region's gate opens, the camera rises for 2 s over it (a setting; off with reduced motion)
    b.on('gate.opened', ({ region }) => {
      const r = REGIONS.find((q) => q.id === region);
      if (!r || r.gate.opensRegion === false || this.settings.potter || this.settings.noVistas || this.settings.reducedMotion) return;
      if (!s.salvage.see(`vista:${region}`)) return;
      setTimeout(() => {
        if (!this.quietMoment) this.vista(r.landmark.x + 1, r.landmark.z + 1, 2, () => {});
      }, 300);
    });
    // #787: a region's works start running: the piece lights up (its tile redraws), a ring and a burst of sparks in the
    // works' own colour, its sound and a chime, and a toast saying what it means for the landmark
    b.on('works.running', ({ region, x, z }) => {
      const w = s.works.def(region);
      const t = s.grid.get(GROUND, x, z);
      if (!w || !t) return;
      this.chunks.markTile(t); // redraw it running: lamp lit, water in, gears bright
      const [wx, wy, wz] = s.grid.tileWorld(t);
      const at = new pc.Vec3(wx, wy + 0.6, wz);
      const hex = w.kind === 'power' ? PALETTE.works.lampOn : w.kind === 'water' ? PALETTE.works.waterHi : PALETTE.works.brass;
      this.vfx.ring(new pc.Vec3(wx, wy + 0.1, wz), hex, 1.8, 0.8);
      this.vfx.burst(at, 18, { up: 2.6, size: 0.06, life: 1.4, hex, glow: 1 });
      this.vfx.sparkles(at, 12, this.vfx.reducedMotion);
      this.sfx.at(at, (q) => (w.kind === 'power' ? q.powerUp() : w.kind === 'water' ? q.areaOpen() : q.drone('restorer')));
      this.fanfare();
      this.hud.toast(`${w.running}<small>${w.then}</small>`, 'gold', 6);
    });
    // E23.9.2: a Keeper finished tending a tile: a little burst of green where it worked
    b.on('keeper.tended', ({ x, z }) => {
      const t = this.sim.grid.get(GROUND, x, z);
      if (!t) return;
      const [wx, wy, wz] = this.sim.grid.tileWorld(t);
      this.vfx.scatter(new pc.Vec3(wx, wy + SLAB_TOP, wz), 'leaf', 9);
    });
    // #620: Bloombot grows: a move from the fountain, a level from the workshop
    b.on('fountain.tier', ({ tier }) => {
      // the fountain flows: the park side of its hedges comes into leaf and flower (clearing the park has usually
      // rebuilt them already; this covers a park that was clear before)
      if (tier === 1) this.hedgeLine.syncGrowth();
      const a = TIERS[tier - 1]?.ability;
      if (a) this.grown.push(WORDS.bloombot.learned[a] ?? `Bloombot can ${a} now`);
      if (tier === 1) {
        const key = this.hudKeys('sprint');
        const hint = key === '—' ? 'Set a sprint button in Controls.' : `Hold ${esc(key)} while moving.`;
        this.grown.push(`Sprint unlocked<small>${hint} Sprinting uses Charge.</small>`);
      }
    });
    // #622: the park grew Bloombot
    b.on('bloombot.parkGrew', ({ id }) => {
      const d = PARK_GROWTH.find((x) => x.id === id);
      // #985: Nimble hands waits for the first hedge, once the fountain is awake
      if (d) (id === 'quick' && hedgeFirst(s) ? this.grownLater : this.grown).push(WORDS.bloombot.park(d.name, d.does));
    });
    // E25 (#626): the workshop worked out a move's second level
    b.on('research.done', ({ id }) => {
      const g = this.sim.research.project(id)?.gives;
      if (g && 'move' in g) this.grown.push(WORDS.bloombot.levelTwo[g.move]);
    });
    // #625: a Keeper taught Bloombot its knack
    b.on('bloombot.knack', ({ keeper }) => {
      const k = s.knacks.of(keeper);
      if (k) this.grown.push(WORDS.bloombot.knack(s.keepers.def(keeper).name, k.name, k.does));
    });
    b.on('research.upgraded', ({ id, level }) => {
      const u = RESEARCH_UPGRADES.find((x) => x.id === id);
      if (u?.branch === 'bloombot') this.grown.push(WORDS.bloombot.upgraded(u.name, level, u.levels.length));
    });
    // #855: a piece of furniture moved: a tall one may have uncovered a window (or covered one a curtain hangs on), so
    // a wall piece now in the way moves along its wall, or comes back to the build menu with a toast
    b.on('house.furnitureMoved', () => {
      const back = this.cozy.settleWalls();
      this.handBack(back.map((p) => ({ roofId: p.roofId, x: p.x, z: p.z, key: p.key, kind: p.kind, rot: 0 })));
    });
    // #782: the house grew: it is drawn anew, its room's furniture moves any decoration out of its way, and a toast says so
    b.on('house.level', ({ level }) => {
      this.handBack(this.cozy.settleHouse());
      const sh = PARK_SET.shed;
      for (let z = sh.z - 2; z <= sh.z + sh.size + 2; z++) for (let x = sh.x - 2; x <= sh.x + sh.size + 2; x++) {
        const t = s.grid.get(GROUND, x, z);
        if (t) this.chunks.markTile(t);
      }
      const lv = HOUSE[level - 1];
      if (lv) this.hud.toast(WORDS.house.grew(lv.name, WORDS.house.gives(lv.gives), lv.decor, level === 1, level === HOUSE_GROWTH.goHomeLevel), 'gold', 7);
      const [wx, wy, wz] = s.grid.tileWorld(s.grid.get(GROUND, sh.x + 1, sh.z + 1)!);
      this.vfx.ring(new pc.Vec3(wx, wy + 0.1, wz), PALETTE.gold, 3, 0.9);
      this.vfx.burst(new pc.Vec3(wx, wy + 1.4, wz), 20, { up: 3, speed: 1.6, size: 0.07, life: 1.3 });
      this.fanfare();
      this.save();
    });
    b.on('fountain.tier', ({ tier }) => {
      this.updateCityBounds(); // (the Great Bloom's causeway)
      this.applyFountainLook(false);
      this.celebrateTier(tier);
      if (tier === 1) return this.playCoreSequence();
      const t = TIERS[tier - 1];
      // #689: the Great Bloom: once its rings have gone up, a flock flies in from both sides and makes a heart
      // #982: unless its story scene plays it: then the heart, the light and the risen causeway wait for its beats
      const scene = bloomGetsHeart(t.look) && !!this.story && !this.sim.storyLog.hasPlayed('great-bloom');
      if (scene) this.holdCauseway(true);
      else if (bloomGetsHeart(t.look)) this.tweens.add(0.01, () => {}, { delay: BIRD_HEART.delay, done: () => this.playBirdHeart() });
      this.hud.toast(`⛲ ${t.name}!<small>${fountainStepNews(t)}</small>`, 'gold', 6);
      this.fanfare();
      this.save();
    });
    // City 10.4: a pulse arcs from one Bloom Relay to the next, landing as a ring.
    b.on('relay.city', ({ from, to, travel }) => {
      const a = this.posOf(from);
      const b2 = this.posOf(to);
      if (!a || !b2) return;
      this.machines.splash(from);
      if (!this.quietEffects) this.vfx.arc(new pc.Vec3(a.x, a.y + 1.2, a.z), new pc.Vec3(b2.x, b2.y + 1.2, b2.z), '#9ff7ff', travel);
      this.tweens.add(0.01, () => {}, { delay: travel, done: () => {
        if (!this.quietEffects) this.vfx.ring(new pc.Vec3(b2.x, b2.y + 0.05, b2.z), '#9ff7ff', 2.2, 0.6);
        this.machines.splash(to);
      } });
    });
    b.on('machine.boosted', ({ machineId }) => {
      const m = s.machine(machineId);
      if (!m) return;
      const w = this.machines.worldOf(m);
      if (!this.quietEffects) this.vfx.ring(new pc.Vec3(w[0], w[1] + 0.05, w[2]), '#6ff3ff', 0.9 * m.size, 0.5);
      if (this.selected === machineId) this.inspectTimer = 0;
    });
    b.on('machine.boostUsed', ({ machineId }) => {
      if (this.quietEffects) return;
      const m = s.machine(machineId);
      if (!m) return;
      const w = this.machines.worldOf(m);
      this.vfx.ring(new pc.Vec3(w[0], w[1] + 0.05, w[2]), PALETTE.gold, 1.3 * m.size, 0.6);
      this.vfx.burst(new pc.Vec3(w[0], w[1] + 0.5, w[2]), 10, { up: 2, size: 0.06 });
    });
    b.on('reservoir.fill', ({ machineId, from }) => {
      if (this.quietEffects) return;
      const a = this.posOf(from);
      const b2 = this.posOf(machineId);
      if (a && b2) this.vfx.arc(a, b2, PALETTE.water, 0.6);
      if (b2) this.vfx.scatter(b2, 'water', 6);
    });
    b.on('reservoir.overflow', ({ machineId }) => {
      const p = this.posOf(machineId);
      this.machines.splash(machineId);
      if (this.quietEffects) return;
      if (p) {
        for (let i = 0; i < 3; i++) this.tweens.add(0.01, () => {}, { delay: i * 0.15, done: () => this.vfx.ring(p, i % 2 ? '#a8ecff' : PALETTE.water, 1.4 + i * 0.9, 0.7) });
        this.vfx.scatter(p, 'water', 24, 1.5);
      }
      this.sfx.at(p, (q) => q.pulse());
      if ((s.state.progression.overflows ?? 0) <= 1) this.hud.toast('⛲ The reservoir spills over!<small>Water runs into the dry planters, and they grow lush for a while.</small>', 'gold', 3.5);
    });
    b.on('canopy.burst', ({ machineId, radius, gardens }) => {
      const p = this.posOf(machineId);
      this.machines.burstTree(machineId);
      if (this.quietEffects) return;
      if (p) {
        const base = new pc.Vec3(p.x, p.y - 0.2, p.z);
        for (let i = 0; i < 4; i++) this.tweens.add(0.01, () => {}, { delay: i * 0.18, done: () => this.vfx.ring(base, i % 2 ? PALETTE.gold : '#7cf7c8', (radius + 1.2) * (0.5 + i * 0.25), 0.9) });
        this.vfx.burst(new pc.Vec3(p.x, p.y + 2.2, p.z), 36, { up: 4.2, speed: 2.4, size: 0.09, life: 1.4 });
        for (const g of gardens) {
          const gp = this.posOf(g);
          if (gp) this.vfx.arc(p, gp, PALETTE.pink, 0.7);
        }
      }
      this.sfx.chainEnd(10);
      if ((s.state.progression.canopyBursts ?? 0) <= 1) this.hud.toast(`🌳 The Elder Tree bursts into flower!<small>${gardens.length ? 'Your gardens nearby carried the flowers even further.' : 'Plant 🌸 gardens near it and the flowers will travel further.'}</small>`, 'gold', 3.5);
    });
  }

  /** A purchase's moment: toast, coin, and sparkles where it changed the world (one machine, or all it affects). */
  private celebrateUpgrade(id: string, text: string, machineId?: string) {
    const s = this.sim;
    this.hud.toast(text, 'gold', 2.6);
    this.botSays('delivered');
    this.sfx.coin();
    const one = machineId ? s.machine(machineId) : undefined;
    const spots = (one ? [{ roofId: one.roofId, x: one.x + one.size / 2, z: one.z + one.size / 2 }] : upgradeHighlights(s, id))
      .map((p) => ({ p, d: Math.hypot(p.x - this.camera.target.x, p.z - this.camera.target.z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 24);
    for (const { p } of spots) {
      const r = s.grid.roof(p.roofId);
      if (!r) continue;
      this.vfx.burst(new pc.Vec3(r.origin[0] + p.x, r.origin[1] + r.height + 0.5, r.origin[2] + p.z), 12, { up: 2.5 });
    }
    if (this.selected) this.inspectTimer = 0;
    this.save();
  }

  /** World position of a tile or machine id (chain sources/targets can be either). */
  private posOf(id: string | undefined, _towardRoof?: string): pc.Vec3 | undefined {
    if (!id) return undefined;
    const t = this.sim.grid.byTileId(id);
    if (t) return this.tileVec(t);
    const m = this.sim.machine(id);
    if (!m) return undefined;
    const w = this.machines.worldOf(m);
    return new pc.Vec3(w[0], w[1] + 0.25, w[2]);
  }

  /** Replays one deterministic chain event as light, motion and sound. */
  private lastPanAt = 0;
  private followAt = 0;
  /** City 10.6: per-area chain summaries, the wave front and a per-frame VFX budget. */
  private chainSummary!: ChainSummary;
  private vfxBudget = new VfxBudget(18);
  private frameNo = 0;
  private frontAt = 0;

  /** Wave front ring and per-area summary lines for the biggest running chain (throttled). */
  private updateChainPresentation(dt: number) {
    this.frontAt -= dt;
    const tr = this.chainSummary.biggest();
    if (this.quietEffects || !tr || tr.total < 20 || this.frontAt > 0 || this.settings.reducedMotion) return;
    this.frontAt = 0.3;
    this.vfx.ring(new pc.Vec3(tr.fx, 0.12, tr.fz), tr.total >= 100 ? '#ff5fb8' : '#ffd25e', 3.2, 0.6);
  }

  private presentChainEvent(ev: ChainEvent, combo: number) {
    const s = this.sim;
    // The underlying growth and machine animations continue without the score effects.
    if (this.quietEffects) return;
    // Camera follows big chains (setting): glide toward the wave front now and then, never against the player.
    if (this.settings.followChains && !this.settings.reducedMotion && combo >= 20) {
      const now = performance.now();
      const tr = this.chainSummary.tracks.get(ev.chainId);
      if (tr && this.city && now - this.followAt > 1500 && now - this.lastPanAt > 4000) {
        this.followAt = now;
        this.camera.glide(tr.fx, 0, tr.fz); // the smoothed wave front, not each bloom
      }
    }
    // Huge chains: beyond the per-frame budget, events only flash their tile (no arcs or bursts).
    if (combo >= 30 && !this.vfxBudget.take(this.frameNo)) {
      const t = s.grid.byTileId(ev.target);
      if (t && (ev.type === 'RESTORE' || ev.type === 'GROW' || ev.type === 'LUSH')) {
        this.tileFx.flash(t, combo >= 100 ? '#ff5fb8' : '#ffb81f', 0.45, 0.9);
        this.sfx.at(this.tileVec(t), (q) => q.bloom(combo));
      }
      return;
    }
    const targetRoof = s.grid.byTileId(ev.target)?.roofId;
    const from = this.posOf(ev.source, targetRoof);
    const to = this.posOf(ev.target);
    const wave = combo >= 10 ? '#ff5fb8' : combo >= 5 ? '#ffb81f' : '#38d94a';
    switch (ev.type) {
      case 'RESTORE':
      case 'GROW':
      case 'LUSH': {
        const t = s.grid.byTileId(ev.target);
        if (t && ev.type === 'LUSH') this.vfx.burst(this.tileVec(t, 0.3), 8, { up: 1.6, size: 0.06 });
        if (t && ev.cause !== 'mega') this.tileFx.flash(t, wave, 0.45, 0.9); // VFX 1: a Mega Pulse's wave is its flash
        // VFX 1: a Mega Pulse's own wave shows where its tiles come from (no streak from Bloombot to each one)
        if (from && to && ev.cause !== 'motherTree' && ev.cause !== 'canopy' && ev.cause !== 'mega')
          this.vfx.arc(from, to, ev.cause === 'overflow' ? PALETTE.water : ev.cause === 'relay' ? PALETTE.coreGlow : combo >= 5 ? PALETTE.pink : PALETTE.flowerCore, 0.5);
        this.sfx.at(t && this.tileVec(t), (q) => q.bloom(combo));
        if (combo >= 5) this.botSays('bloom');
        break;
      }
      case 'CORRIDOR':
        if (from && to) {
          this.vfx.arc(from, to, '#7fe07a', 0.7);
          this.vfx.burst(to, 8, { up: 1.6, size: 0.05 });
        }
        break;
      case 'POLLINATE':
        if (from && to) {
          this.vfx.arc(from, to, PALETTE.pink, 0.6);
          this.vfx.burst(to, 6, { up: 1.2, size: 0.04, speed: 0.6 });
        }
        break;
      case 'PRODUCE_ENERGY':
        if (from && to) this.vfx.arc(from, to, PALETTE.gold, 0.5);
        break;
      case 'PRODUCE_WATER':
        if (to) this.vfx.ring(to, PALETTE.water, 1.4, 0.6);
        this.sfx.at(to, (q) => q.pulse());
        break;
      case 'CHARGE':
        if (from && to && !this.settings.reducedMotion) this.vfx.arc(from, to, '#7cf7c8', 0.35);
        break;
      case 'RELAY': {
        // A Bloom Relay pulse arrives (the arc itself is drawn on relay.city).
        const dest = this.sim.relays.otherEnd(ev.target, ev.source ?? '');
        const arrive = this.posOf(dest?.id);
        if (arrive) this.vfx.burst(new pc.Vec3(arrive.x, arrive.y + 1, arrive.z), 16, { up: 2.5, size: 0.07 });
        this.sfx.chainEnd(Math.min(10, 3 + combo));
        break;
      }
      default:
        break;
    }
  }

  // ───────────────────────── core sequence ─────────────────────────

  /**
   * E21.24: a vista from a lookout: the camera pulls up and out over the city for `secs`, then returns to bloombot.
   * Any Cancel skips it; with reduced motion it cuts to the view and back (a still frame). `done` gets the Old City
   * regions whose landmark was on screen at the top of the view.
   */
  private vista(x: number, z: number, secs: number, done: (seen: string[]) => void, sweep = 0) {
    if (this.cinematic) return;
    const cam = this.camera;
    const before = { zoom: cam.zoom, yaw: cam.heading };
    const rm = !!this.settings.reducedMotion;
    this.cinematic = true;
    if (this.bot) this.bot.following = false;
    // look away from the park when far from it, toward the city centre when near it
    const toward = Math.atan2(x - 8, -(z - 8)) * (180 / Math.PI);
    cam.turnTo(Math.hypot(x - 8, z - 8) > 12 ? toward + 180 : before.yaw, rm);
    if (rm) cam.jumpZoom(0.35);
    cam.glide(x, this.sim.areas.map.gen === ISLAND_GEN ? this.sim.grid.surfaceY(GROUND,x,z) : 0, z, Math.max(cam.minZoom, 0.35));
    const seen = () => {
      const out: string[] = [];
      for (const r of REGIONS) {
        const t = this.sim.grid.get(GROUND, r.landmark.x, r.landmark.z);
        const y = t ? this.sim.grid.tileWorld(t)[1] + 3 : 3;
        if (cam.onScreen(new pc.Vec3(r.landmark.x + 1, y, r.landmark.z + 1), 0)) out.push(r.id);
      }
      return out;
    };
    let finished = false;
    const end = () => {
      if (finished) return;
      finished = true;
      done(seen());
      this.cinematic = false;
      cam.turnTo(before.yaw, rm);
      if (this.bot) {
        this.bot.following = true;
        const [bx, , bz] = this.bot.world();
        cam.glide(bx, this.sim.areas.map.gen === ISLAND_GEN ? this.bot.world()[1] : 0, bz, before.zoom);
      }
      this.cinematicEnd = undefined;
    };
    this.cinematicEnd = end;
    // E21.12: a sweep turns the view past what's around (a still frame with reduced motion)
    if (sweep && !rm) {
      const from = cam.heading;
      this.tweens.add(secs, (k) => cam.turnTo(from + sweep * k));
    }
    this.tweens.add(0.01, () => {}, { delay: secs, done: end });
  }

  /** E21.6: the Old City fountain shows its tier (dry, trickle, flowing, lit, in bloom). */
  private applyFountainLook(instant: boolean) {
    const tier = this.sim.state.salvage?.tier ?? 0;
    const park = this.sim.areas.landmark(PARK);
    if (!park || tier < 1) return;
    this.machines.setFountainLook(park.id, TIERS[tier - 1].look, instant);
  }

  /** E21.6: a short celebration per tier: rings and sparks from the fountain, a fanfare. */
  /**
   * #689: the heart of birds, laid out on screen so it reads from whatever camera the bloom is seen through: a third of
   * the screen wide, centred and as high as it goes clear of the HUD (its cards, the minimap, the prompt, the bloom
   * message and the other toasts) and of Bloombot.
   */
  /** #982: the risen causeway drawn under the sea until the Great Bloom's scene raises it (or as it is) */
  private holdCauseway(on: boolean) {
    if (this.chunks.causewayHeld === on) return;
    this.chunks.causewayHeld = on;
    for (const [x, z] of brokenCells()) {
      const t = this.sim.grid.get(GROUND, x, z);
      if (t) this.chunks.markTile(t);
    }
  }

  /** the fountain's middle, a little over the water (where the Great Bloom's light starts) */
  private fountainTop(): pc.Vec3 | undefined {
    const park = this.sim.areas.landmark(PARK);
    if (!park) return undefined;
    const [x, y, z] = this.sim.grid.tileWorld(this.sim.grid.get(GROUND, park.x + 1, park.z + 1)!);
    return new pc.Vec3(x - 0.5, y + 0.5, z - 0.5);
  }

  /** #982 scene 53: the first sun through the Star Lens, one bright point on the water */
  private bloomLens() {
    const at = this.fountainTop();
    if (!at) return;
    this.vfx.burst(new pc.Vec3(at.x, at.y + 0.8, at.z), 22, { up: 0.6, speed: 0.4, size: 0.08, life: 1.6, hex: PALETTE.gold, glow: 1 });
    this.vfx.ring(at, PALETTE.gold, 0.9, 1.2);
    this.vfx.sparkles(at, 16, this.vfx.reducedMotion);
    this.sfx.at(at, (q) => q.powerUp());
  }

  /** #982 scene 53: light runs out from the fountain along the ground in every direction, flowers opening as it goes */
  private bloomLight() {
    const at = this.fountainTop();
    if (!at) return;
    const ground = new pc.Vec3(at.x, at.y - 0.4, at.z);
    for (let i = 0; i < 7; i++)
      this.tweens.add(0.01, () => {}, {
        delay: i * 0.35,
        done: () => {
          this.vfx.ring(ground, i % 2 ? PALETTE.gold : PALETTE.coreGlow, 4 + i * 7, 1.6);
          this.vfx.burst(new pc.Vec3(at.x, at.y + 0.6, at.z), 14, { up: 3, speed: 2.4, size: 0.07, life: 1.5 });
        },
      });
    this.camera.shake(0.06);
    this.fanfare();
  }

  /** #982 scene 53: the old causeway comes up out of the bay (drawn as the road it is, in a spray of water) */
  private causewayRises() {
    const cells = brokenCells();
    cells.forEach(([x, z], i) => {
      if (i % 3) return;
      const t = this.sim.grid.get(GROUND, x, z);
      if (!t) return;
      const [wx, wy, wz] = this.sim.grid.tileWorld(t);
      this.tweens.add(0.01, () => {}, {
        delay: (i / cells.length) * 1.4,
        done: () => this.vfx.burst(new pc.Vec3(wx, wy + 0.1, wz), 10, { up: 2.2, speed: 1.2, size: 0.07, life: 1.2, hex: PALETTE.works.waterHi }),
      });
    });
    this.fanfare();
  }

  private playBirdHeart() {
    const c = this.app.graphicsDevice.canvas as HTMLCanvasElement;
    const cr = c.getBoundingClientRect();
    const blockers: Rect[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('#obj, #res, #minimap, #prompt, #dock, #toasts .toast')) {
      if (el.hidden || el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height) blockers.push({ left: r.left - cr.left, top: r.top - cr.top, right: r.right - cr.left, bottom: r.bottom - cr.top });
    }
    // Bloombot: its feet to above its head, a little wider than it is
    if (this.bot) {
      const p = this.bot.pose;
      const y = this.groundY(p.x, p.z);
      const pts = [
        [0, 0, 0],
        [0, 1.3, 0],
        [-0.5, 0.6, 0],
        [0.5, 0.6, 0],
        [0, 0.6, -0.5],
        [0, 0.6, 0.5],
      ].map(([dx, dy, dz]) => this.camera.cam.worldToScreen(new pc.Vec3(p.x + dx, y + dy, p.z + dz)));
      blockers.push({ left: Math.min(...pts.map((q) => q.x)), top: Math.min(...pts.map((q) => q.y)), right: Math.max(...pts.map((q) => q.x)), bottom: Math.max(...pts.map((q) => q.y)) });
    }
    this.birdHeart.play(cr.width, cr.height, heartBox(cr.width, cr.height, blockers), this.settings.reducedMotion);
  }

  private celebrateTier(tier: number) {
    const park = this.sim.areas.landmark(PARK);
    if (!park) return;
    const [x, y, z] = this.sim.grid.tileWorld(this.sim.grid.get(GROUND, park.x + 1, park.z + 1)!);
    const at = new pc.Vec3(x - 0.5, y + 0.3, z - 0.5);
    for (let i = 0; i < 2 + tier; i++)
      this.tweens.add(0.01, () => {}, {
        delay: i * 0.3,
        done: () => {
          this.vfx.ring(at, i % 2 ? PALETTE.gold : PALETTE.coreGlow, 2 + i * 1.6, 1.1);
          this.vfx.burst(new pc.Vec3(at.x, at.y + 1, at.z), 16, { up: 4, speed: 2, size: 0.07, life: 1.4 });
        },
      });
    this.fanfare();
  }

  private playCoreSequence() {
    this.cinematic = true;
    this.select(undefined);
    this.overlays.hideFrame();
    this.overlays.hideGhost();
    this.hud.hideTip();
    const park = this.sim.areas.landmark(PARK);
    this.hud.cinematic(true, 'The fountain flows again!');
    if (park) this.machines.setLandmarkState(park.id, 'awake');
    else this.machines.setCoreState('awake');
    this.fanfare();
    const core = park ? this.machines.coreWorld(GROUND, park.id) : this.machines.coreWorld();
    const cp = core ? new pc.Vec3(core[0], core[1], core[2]) : new pc.Vec3(1, 1.5, 1);
    const base = new pc.Vec3(cp.x, 0.1, cp.z);
    this.camera.shake(0.12);
    for (let i = 0; i < 5; i++)
      this.tweens.add(0.01, () => {}, {
        delay: i * 0.35,
        done: () => {
          this.vfx.ring(base, i % 2 ? PALETTE.gold : PALETTE.coreGlow, 3 + i * 2.2, 1.2);
          this.vfx.burst(cp, 24, { up: 4.5, speed: 2.4, size: 0.08, life: 1.5 });
        },
      });
    this.tweens.add(0.01, () => {}, { delay: 2.2, done: () => this.camera.focus(8, 0, 8, Math.max(this.camera.minZoom, 0.5), 2.4) });
    this.cinematicEnd = () => {
      if (!this.cinematic) return;
      this.cinematic = false;
      this.hud.cinematic(false);
      // #982: with the scene still to come (shot D and his tag turned over), its end brings this news instead
      if (!this.story?.due('water-returns')) this.hud.toast('⛲ Water returns!<small>Dead hedges still wall in the park. Walk up to the green glow in one and hold {interact} to prune a way through.</small>', 'gold', 7);
      // E21.12: a 4 s vista turning past the beacons around the park (skippable; a still with reduced motion)
      if (!this.settings.noVistas) {
        // #982: the scene after it (shot D) waits for this look round the park, not just for the fountain
        this.vistaSoon = true;
        setTimeout(() => {
          this.vistaSoon = false;
          this.vista(8, 8, 4, (seen) => seen.forEach((r) => this.sim.salvage.see(`beacon:${r}`)), 300);
        }, 200);
      }
      this.save();
    };
    this.tweens.add(0.01, () => {}, { delay: TUNING.core.sequenceSeconds, done: () => this.cinematicEnd?.() });
    this.save();
  }

  /**
   * #976: conversation scenes. The memory (which scenes played, the replies picked) is in memory only until #977
   * keeps it in the save; Bloombot's acting is a stand-in until #978.
   */
  private createStory(bot: BotController) {
    const oc = this.oc!;
    this.storyWorld = new StoryWorld({
      sim: this.sim,
      parent: this.scene.world,
      device: this.app.graphicsDevice,
      eye: () => this.camera.entity.getPosition(),
      played: (id) => this.sim.storyLog.hasPlayed(id),
      reducedMotion: () => !!this.settings.reducedMotion,
      bloom: {
        hold: (on) => this.holdCauseway(on),
        lens: () => this.bloomLens(),
        light: () => this.bloomLight(),
        birds: () => this.playBirdHeart(),
        causeway: () => this.causewayRises(),
      },
      critters: this.critters,
      greenhouseOpenings: () => this.machines.greenhouseOpenings(),
    });
    // #978: Bloombot's chirps and gestures, the Keepers facing it; spots are the runner's
    // #982: Bloombot's moves in a scene (hover, climb, glide, a few steps), through its own trips and walks
    // (#981: never onto a square a Keeper stands on: walking up beside Tock at the plaza's flower)
    const keeperOn = (x: number, z: number) =>
      KEEPERS.some((k) => {
        if (!this.sim.keepers.visible(k.id)) return false;
        const p = this.sim.keepers.pose(k.id);
        return Math.floor(p.x) === x && Math.floor(p.z) === z;
      });
    const moves = new StoryMoves(
      bot,
      (x, z) => bot.walker.walkable(GROUND, x, z) && !keeperOn(x, z),
      (x, z) => this.sim.grid.get(GROUND, x, z)?.level,
      // #981: sat on the kerb by Atlas or the old bench: its sitting pose (as on a bench, Resting.sitBench), up as the scene ends
      (height) => {
        bot.visuals.setPose('sit', height + REST.seat.raise);
        this.actors?.satBot();
      },
    );
    const cellOf = (at: PerformerLookAt | undefined): { x: number; z: number } | undefined => {
      if (at === undefined) return undefined;
      if (typeof at === 'string') return at === 'bloombot' ? bot.pose : this.sim.keepers.pose(at);
      if ('spot' in at) {
        // (a spot is a point already: the patch's middle, the plaza's flower)
        const c = this.story?.spot(at.spot);
        return c && { x: c.x, z: c.z };
      }
      return { x: at.x + 0.5, z: at.z + 0.5 };
    };
    const performer = (this.performer = new StoryPerformer(
      this.actors!,
      // #981: { spot: 'visitors' } is where the scene's animals are now (the middle of them; a cell, as a spot is). The
      // runner's spots are points (the patch's middle, the plaza's flower): the cell they sit in the middle of
      (n) => {
        if (n === 'visitors') return this.sceneVisitorsAt();
        const c = this.story?.spot(n);
        return c && { x: c.x - 0.5, z: c.z - 0.5 };
      },
      // (the climb goes up the nearest post standing: in an older save one may have given way, gameplay/ParkLamps)
      (name, at, stand, seat) => moves.play(name as StoryMoveName, name === 'climbPost' ? this.sim.parkLamps.post(cellOf(at)) : cellOf(at), cellOf(stand), seat),
      (v) => this.sceneVisitor(v.kind, v.perch as Perch, v.seconds, v.from, v.count, v.beat),
      () => bot.walking,
    ));
    // #982, scene 40: when the bridge to the Glasshouse Gardens is mended, the hedgehog that turned back at it crosses
    // first, on ahead of Bloombot, and Bloombot trills
    this.sim.bus.on('gate.opened', ({ gateId }) => {
      if (gateId !== BRIDGE_GATE || !this.bot) return;
      performer.perform('bloombot', { chirp: 'trill', eyes: 'happy', visitor: { kind: 'hedgehog', perch: 'passBy', seconds: 0, from: 'behind' } });
    });
    // #984: a page found gets its small sting (his last page comes inside the Great Bloom's scene, which has its own)
    this.sim.bus.on('journal.page', ({ id }) => {
      if (id !== LAST_PAGE) this.sfx.sting('page');
    });
    this.story = new StoryScenes(
      {
        sim: this.sim,
        hud: this.hud,
        bot,
        camera: this.camera,
        bindings: this.bindings,
        bubble: oc.bubble,
        settings: () => this.settings,
        glyph: (a) => this.glyph(a),
        aspect: () => {
          const c = this.app.graphicsDevice.canvas as HTMLCanvasElement;
          return c.clientWidth / Math.max(1, c.clientHeight);
        },
        quietEffects: () => this.waymark.quiet(),
        clearing: (region) => this.transitions.waving(region),
        solidAt: (x, y, z) => this.solidAt(x, y, z),
        boxedAt: (cx, cz) => {
          const t = this.sim.grid.peek(GROUND, cx, cz);
          if (!t) return false;
          const area = this.sim.areas.map.areaOfCell(cx, cz);
          if (area === 'oldMarket' && orchardBox(t)) return true;
          return !!treeSpot(t, this.sim.areas.info(area).type, treeWorldOf(this.sim))?.planter;
        },
        gate: () => this.sceneGate(),
        ended: () => this.save(),
        cue: (c, s, replay) => (isIntroScene(s.id) ? this.introWorld?.cue(c, replay) : this.storyWorld?.cue(c, s, replay)),
        settle: (s) => (isIntroScene(s.id) ? this.introWorld?.settle() : this.storyWorld?.settle(s)),
        voice: this.narration,
        introOver: () => this.introOver(),
        heldItem: () => this.actors?.heldItem,
      },
      this.sim.storyLog, // #977: the memory kept in the save
      // #984: the scene's sound over its acting: the maker's voice, each Keeper's sound, stings and the scene's piece
      new StorySound(performer, this.sfx),
    );
    this.introWorld = new IntroWorld({
      sim: this.sim,
      parent: this.scene.world,
      device: this.app.graphicsDevice,
      bot,
      camera: this.camera,
      critters: this.critters,
      model: (name) => this.models?.instantiate(name),
      seaY: () => this.chunks?.seaY,
      reducedMotion: () => !!this.settings.reducedMotion,
      knock: () => this.sfx.at(this.introWorld?.boatWorld, (s) => s.stage('thud')),
      chirp: (id) => {
        const [x, y, z] = bot.world();
        this.sfx.at({ x, y: y + 0.6, z }, (s) => s.chirp(id));
      },
    });
    this.startIntro();
  }

  /**
   * #980: a new garden opens on the intro (the panels, the boat's arrival, the first page) when the title asked for
   * it; one that skips it counts it as played, so the journal can still show it. A garden left in the middle of the
   * intro plays it again from the start. The first panel covers the screen from now, under the loading screen.
   */
  private startIntro() {
    const st = this.story;
    const log = this.sim.storyLog;
    if (!st) return;
    if (this.introAsked === true) st.runner.queue(INTRO_PANELS_ID);
    else if (this.introAsked === false) for (const id of [INTRO_PANELS_ID, INTRO_WORLD_ID]) log.markPlayed(id);
    const due = (id: string) => st.due(id);
    if (!due(INTRO_PANELS_ID) && !due(INTRO_WORLD_ID)) return;
    this.narration.preload(INTRO_VOICE);
    st.coverIntro();
    this.introWorld?.prepare();
  }

  /** #980: the intro is over (played or skipped): this device has seen it, and Bloombot reads the page it carried. */
  private introOver() {
    try {
      localStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      /* no storage: the title asks nothing next time */
    }
    if (!this.sim.journal.found(FIRST_PAGE)) this.readFirstPage();
  }

  /**
   * #977: Watch again, from the journal's moments. The backpack has closed; far from its speakers the scene plays as
   * a memory (#1086: Bloombot shown beside them where it played, then back where it stood), with the words it filled in the first time. A scene that woke a Keeper before
   * the game kept those words reads "five things". Nothing is saved: a replay never counts as played and never
   * changes a reply (the reply picked the first time plays by itself).
   */
  private replayScene(id: string) {
    this.syncPanelPause();
    // the player asked for it: a Keeper's passing chatter gives way (it would otherwise hold the scene back)
    this.oc?.bubble.hush();
    const vars = { gift: REPLAY_GIFT, ...this.sim.storyLog.varsOf(id) };
    if (!this.story?.runner.replay(id, vars, { anywhere: true })) this.hud.toast(REPLAY_BUSY, '', 3);
  }

  /** #976: what the game is in the middle of, for a scene waiting to start (StoryScenes adds "far"). */
  private sceneGate() {
    const b = this.bot;
    return {
      loading: !this.onScreen || document.body.classList.contains('loading-on'),
      paused: this.pause.paused,
      panel: this.panelOpen(),
      modal: this.hud.modalOpen || !!this.wallPicker?.open || !!this.photoShot?.open,
      building: this.building(),
      photo: !!this.photo?.active,
      resting: !!this.resting?.active,
      cinematic: this.cineOn || this.vistaSoon,
      holding: !!this.oc?.busy || !!this.megaHold || !!this.drag || b?.visuals.busy === 'assemble',
      map: this.overviewOn,
      page: this.firstPageOpenAt > 0,
      waking: !!this.waymark?.blooming,
      talking: !!this.oc?.bubble.speaking(),
      indoors: !!b && this.sim.house.isInside(b.pose.roofId),
    };
  }

  private skipCinematic() {
    if (!this.cinematic) return;
    for (let i = 0; i < 4; i++) this.tweens.update(10);
    this.cinematicEnd?.();
  }

  // ───────────────────────── the city ─────────────────────────

  /** A landmark Core (on the ground or a city rooftop) that can be woken now. */
  private landmarkReady(m: MachineData): boolean {
    const id = this.sim.areas.areaOf(m)!;
    return id !== PARK && this.sim.areas.ready(id); // E21.6: the fountain wakes by its tiers, at the fountain
  }

  /** Something big: the fanfare, and Bloombot's delight. */
  private fanfare(bell = false) {
    this.sfx.fanfare(bell);
    this.botSays('milestone');
  }

  /** Something happened that Bloombot may chirp about (data/botVoice: now and then, never over itself). */
  private botSays(o: VoiceOccasion) {
    this.botVoice?.react(o);
  }

  private wakeLandmark(m: MachineData) {
    if (this.cinematic) return;
    const id = this.sim.areas.areaOf(m)!;
    // E21.9: a landmark is woken by bloombot's own delivery, by hand (the fountain by its tiers)
    if (id === PARK) this.oc?.openFountain();
    // #981: the Clock Tower rings its bell as its hands start to move (script 31)
    else if (this.sim.landmarks.interact(id) === 'woke') this.fanfare(this.sim.gates.regionById(id)?.landmark?.kind === 'clock');
  }

  private landmarkHtml(m: MachineData): string {
    return areaPanelHtml(this.sim, this.sim.areas.areaOf(m)!, m.id);
  }

  /** Opens an area's panel (from its label in the overview): selects its landmark and flies there. */
  private openArea(id: string) {
    const lm = this.sim.areas.landmark(id);
    if (!lm) return;
    this.select(lm.id);
    this.focusArea(id);
  }

  /** Flies the camera to an area's landmark (never during a cinematic; player input takes over). */
  private focusArea(id: string) {
    if (this.cinematic) return;
    const [x, z] = this.sim.areas.info(id).landmark;
    this.camera.glide(x + 1, 0, z + 1, Math.max(this.camera.zoom, 0.8));
  }

  private attentionIndex = 0;
  /** F: cycle through areas that need attention (landmark ready, then fog in progress). */
  private focusNextArea() {
    const s = this.sim;
    const open = s.areas.revealed().filter((id) => s.areas.fog(id) !== 'cleared' && id !== PARK);
    const list = [...open.filter((id) => s.areas.ready(id)), ...open.filter((id) => !s.areas.ready(id)).sort((a, b) => s.areas.share(b) - s.areas.share(a))];
    if (!list.length) return this.focusArea(PARK);
    this.focusArea(list[this.attentionIndex++ % list.length]);
  }

  private arrivingRegion?: string;
  private arrivalTime = 0;

  /** Briefly show ground restoration progress when Bloombot enters a different region. */
  private updateRegionArrival(dt: number) {
    const pose = this.bot?.pose;
    if (!pose || pose.roofId !== GROUND || !this.city || this.cinematic || this.overviewOn) {
      this.hud.regionArrival(undefined);
      this.arrivalTime = 0;
      return;
    }

    const id = this.sim.areas.map.areaOfCell(Math.floor(pose.x), Math.floor(pose.z));
    if (id !== this.arrivingRegion) {
      this.arrivingRegion = id;
      const open = this.sim.areas.fog(id) !== 'hidden' && !this.sim.areas.info(id).noLandmark;
      this.arrivalTime = open ? 3.8 : 0;
    }
    this.arrivalTime = Math.max(0, this.arrivalTime - dt);
    if (this.arrivalTime === 0) {
      this.hud.regionArrival(undefined);
      return;
    }
    const progress = regionProgress(this.sim, id);
    this.hud.regionArrival(`<strong>${esc(progress.name)}</strong>${regionProgressHtml(progress)}`);
  }

  /** Labels over revealed city areas: a ready landmark always; names and progress when zoomed out. */
  private updateAreaLabels() {
    const s = this.sim;
    const show = this.city && !this.cinematic;
    const zoomedOut = this.camera.zoom < 0.6;
    const live = new Set<string>();
    if (show) {
      const island = s.areas.map.gen === ISLAND_GEN;
      const occupied: {x:number; y:number}[] = [];
      // Overview icons: a chain blooming there now, and where you've found the Lucky Cat.
      const chaining = zoomedOut ? s.chains.activeAreas() : new Set<string>();
      const catAreas = new Set<string>();
      if (zoomedOut)
        for (const e of s.state.cat.log ?? []) {
          const a = s.cat.anchor(e.anchorId);
          if (a?.roofId === GROUND && a.needsFreeTile) {
            const ar = s.areas.areaOf({ roofId: GROUND, x: a.needsFreeTile[0], z: a.needsFreeTile[1] });
            if (ar) catAreas.add(ar);
          }
        }
      for (const id of s.areas.revealed()) {
        const a = s.areas.info(id);
        if (a.noLandmark) continue; // E21: Old City backstreets carry no label
        if (s.areas.fog(id) === 'hidden') continue;
        const ready = id !== PARK && s.areas.ready(id);
        if (!ready && !zoomedOut) continue;
        // Look 4.6: never behind the camera or past the haze; sized by distance close up.
        const lift = island ? heightAt(a.landmark[0]+.5,a.landmark[1]+.5, ISLAND_GEN) * OLD_CITY.levelHeight : 0;
        const sp = this.camera.onScreen(new pc.Vec3(a.landmark[0] + 1, lift + 2.4, a.landmark[1] + 1), 50);
        if (!sp) continue;
        if (island && this.overviewOn) occupied.push(sp);
        // E21: an Old City region is labelled with its own name
        const def = AREA_TYPES[a.type];
        const progress = regionProgress(s, id);
        const key = `areaLabel-${id}`;
        live.add(key);
        const lm = s.areas.landmark(id);
        const icons = `${chaining.has(id) ? ' 🔗' : ''}${catAreas.has(id) ? ' 🐱' : ''}`;
        const title = `<span data-area="${esc(id)}">${def.icon} ${esc(progress.name)}${icons}${regionProgressHtml(progress)}</span>`;
        const html = ready && lm ? `${title}<button data-wake="${esc(lm.id)}">Wake it</button>` : title;
        // Zoomed out, every label is a button to its area's panel.
        this.hud.worldLabel(key, html, sp.x, sp.y, ready || zoomedOut, zoomedOut ? 1 : sp.scale);
      }
      if (island && this.overviewOn) for (const {x,z,text} of islandRoutes(s)) {
        const y = heightAt(x,z,ISLAND_GEN) * OLD_CITY.levelHeight;
        const sp = this.camera.onScreen(new pc.Vec3(x,y+.65,z), 50);
        if (!sp || occupied.some(p => Math.abs(p.x-sp.x)<148 && Math.abs(p.y-sp.y)<50)) continue;
        occupied.push(sp);
        const key = 'route-' + (x*2) + '-' + (z*2);
        live.add(key);
        this.hud.worldLabel(key, esc(text), sp.x, sp.y, false, .83);
      }
    }
    for (const key of this.areaLabels) if (!live.has(key)) this.hud.worldLabel(key, null);
    this.areaLabels = live;
  }
  private areaLabels = new Set<string>();

  /** Region unlocks: the sealed area just ahead of bloombot (the tile in front, or one more step), if any. */
  private sealedAhead(): string | undefined {
    const b = this.bot;
    if (!b || b.pose.roofId !== GROUND) return undefined;
    const f = b.front();
    const dx = Math.sign(Math.round(Math.sin(b.pose.facing)));
    const dz = Math.sign(Math.round(Math.cos(b.pose.facing)));
    for (const [x, z] of [[f.x, f.z], [f.x + dx, f.z + dz]]) {
      const id = this.sim.areas.map.areaOfCell(x, z);
      if (this.sim.areas.sealed(id)) return id;
    }
    return undefined;
  }

  private onAreaCleared(id: string) {
    const s = this.sim;
    this.chunks.markArea(id, true);
    for (const nb of s.areas.info(id).neighbours) this.chunks.markArea(nb);
    this.updateCityBounds();
    this.bot?.visuals.play('cheer');
    if (id === PARK) return; // the fountain has its own finale
    const lm = s.areas.landmark(id);
    if (lm) {
      this.machines.setLandmarkState(lm.id, 'awake');
      const w = this.machines.coreWorld(GROUND, lm.id);
      if (w) {
        const p = new pc.Vec3(w[0], 0.1, w[2]);
        for (let i = 0; i < 3; i++) this.tweens.add(0.01, () => {}, { delay: i * 0.25, done: () => this.vfx.ring(p, i % 2 ? PALETTE.gold : PALETTE.coreGlow, 4 + i * 4, 1.2) });
        this.vfx.burst(new pc.Vec3(w[0], w[1], w[2]), 30, { up: 4, speed: 2.2, size: 0.08, life: 1.4 });
      }
    }
    this.fanfare();
    this.camera.shake(0.06);
    const a = s.areas.info(id);
    const fresh = a.neighbours.filter((n) => s.areas.fog(n) === 'frontier').length;
    this.hud.toast(`🌫️ The fog lifts from the ${AREA_TYPES[a.type].name.toLowerCase()}!<small>${a.landmarkName} is awake.${fresh ? ' New places have opened nearby: go and look.' : ''}</small>`, 'gold', 4.5);
    this.save();
  }

  private boostPulseT = 0;
  /** A soft cyan ring keeps pulsing on machines your taps have boosted. */
  /** Why a raised layer can't be played yet (city rooftops wait for a Bloom Relay). */
  private lockedReason(_id: string): string {
    return 'This rooftop is still closed. Build a 📡 Bloom Relay on the street close by to open it.';
  }

  private updateBoostRings(dt: number) {
    if (this.quietEffects) return;
    this.boostPulseT -= dt;
    if (this.boostPulseT > 0) return;
    this.boostPulseT = 1.1;
    for (const m of this.sim.state.machines) {
      if ((m.overchargeUntil ?? 0) <= this.sim.time) continue;
      const w = this.machines.worldOf(m);
      this.vfx.ring(new pc.Vec3(w[0], w[1] + 0.05, w[2]), '#6ff3ff', 0.75 * m.size, 0.8);
    }
  }

  // ───────────────────────── frame loop ─────────────────────────

  /** Drops render resolution when frames are slow for a while, and restores it when there's headroom. */
  private adaptQuality(rawDt: number) {
    if (document.hidden || rawDt > 0.5) return;
    const dev = this.app.graphicsDevice;
    if (rawDt > 1 / 40) {
      this.slowFor += rawDt;
      this.fastFor = 0;
    } else if (rawDt < 1 / 55) {
      this.fastFor += rawDt;
      this.slowFor = Math.max(0, this.slowFor - rawDt);
    }
    if (this.slowFor > 1.5 && dev.maxPixelRatio > 1) {
      dev.maxPixelRatio = Math.max(1, dev.maxPixelRatio - 0.25);
      this.app.resizeCanvas();
      this.slowFor = 0;
    } else if (this.slowFor > 3 && (this.settings.gfx ?? 'auto') === 'auto' && !urlTier() && !this.deck && this.gfxTier !== 'low') {
      // Look 1.11: already at the lowest resolution and still slow: Auto steps down a graphics tier.
      this.autoTier = lowerTier(this.gfxTier);
      this.applySettings();
      this.slowFor = 0;
    } else if (this.fastFor > 8 && dev.maxPixelRatio < this.maxDpr) {
      dev.maxPixelRatio = Math.min(this.maxDpr, dev.maxPixelRatio + 0.25);
      this.app.resizeCanvas();
      this.fastFor = 0;
    }
  }

  /**
   * #982: animals that come to Bloombot in a story scene (the sparrow on its head in scene 5), with their own clock:
   * the world's clock stands still while a scene plays.
   */
  private sceneVisits: Visit[] = [];
  private sceneVisitNow = 0;
  /** #985: open ground at a world point: nothing built, no pile, prop or set piece on its cell or just round it. */
  openGround(x: number, z: number): boolean {
    for (const dx of [-0.4, 0, 0.4])
      for (const dz of [-0.4, 0, 0.4]) {
        const cx = Math.floor(x + dx);
        const cz = Math.floor(z + dz);
        const t = this.sim.grid.peek(GROUND, cx, cz);
        if (!t || t.blocked || t.occupantId || t.prop || setPieceAt(cx, cz)) return false;
      }
    return true;
  }

  private sceneVisitor(kind: string, perch: Perch, seconds: number, way?: 'side' | 'behind', count = 1, beat?: 'arrive'): number {
    if (!this.sceneVisits.length) this.sceneVisitNow = this.sim.time;
    const now = this.sceneVisitNow;
    const stay = perch === 'passBy' ? VISIT.passSeconds : seconds;
    // #981: several on one perch sit side by side (a slot each, past those still there)
    const taken = this.sceneVisits.filter((v) => v.perch === perch && now < (v.leave ?? 0)).length;
    for (let i = 0; i < count; i++)
      this.sceneVisits.push({ id: kind, perch, slot: taken + i, from: visitFrom(this.bot?.pose.facing ?? 0, way), start: now, arrive: now + VISIT.approach, leave: now + VISIT.approach + stay });
    // the beat lasts while it comes and stays ("the sparrow stays a few seconds and flies off" as the scene goes on);
    // #981: or only while it comes, when it stays on through the lines after (beat: 'arrive')
    return beat === 'arrive' ? VISIT.approach : VISIT.approach + stay;
  }

  /** #981: the scene's animals now, where they are drawn and whether they have landed (the e2e reads it). */
  sceneVisitorsNow(): { kind: string; perch: string; landed: boolean; x: number; y: number; z: number; length: number }[] {
    const now = this.sceneVisitNow;
    return this.sceneVisits
      .filter((v) => now < (v.leave ?? 0))
      .map((v) => {
        const p = this.visitors?.where(v);
        return { kind: v.id, perch: v.perch, landed: now >= v.arrive, x: p?.x ?? NaN, y: p?.y ?? NaN, z: p?.z ?? NaN, length: VISITOR_LOOK[v.id]?.length ?? 0.2 };
      })
      .filter((v) => Number.isFinite(v.x));
  }

  /** #981: the middle of the scene's animals (as a ground cell with a height, like a spot), or none. */
  private sceneVisitorsAt(): { x: number; z: number; y: number } | undefined {
    const vs = this.sceneVisitorsNow();
    if (!vs.length) return undefined;
    const m = (k: 'x' | 'y' | 'z') => vs.reduce((s, v) => s + v[k], 0) / vs.length;
    return { x: m('x') - 0.5, z: m('z') - 0.5, y: m('y') };
  }

  /**
   * #985 (script section 4, "Night falls the first time"): no words. The first time night falls with Bloombot
   * standing still on its own (no scene, panel or photo), it tips its head back and looks up at the first stars.
   */
  private firstStars() {
    const s = this.sim;
    const b = this.bot;
    const f = s.state.stats.firsts;
    if (f.firstStars !== undefined || !b || !s.clock.isNight()) return;
    if (this.story?.playing || this.panelOpen() || this.photo.active || this.building() || s.rest.sitting || b.walking || this.stillFor < 1) return;
    f.firstStars = Math.round(s.time);
    const v = b.visuals;
    // up into the sky ahead of it, as a scene's look "up" is (StoryActors: 4 ahead, 7 up)
    const a = lookAngles(0, Math.atan2(7, 4));
    v.gestureAim.yaw = 0;
    v.gestureAim.pitch = a.pitch;
    v.gesture('look', { speed: 0.5 });
  }

  /** E23.2.4.2: places the animals visiting bloombot (they ride its rig while it sits). */
  private updateVisitors(dt: number) {
    const b = this.bot;
    if (!this.visitors || !b) return;
    // #982: a scene's visitor keeps its own time, and is gone once it has flown off
    let now = drawTime(this.sim.time, this, TUNING.simStep);
    let visits: readonly Visit[] = this.sim.wildlife.visits;
    if (this.sceneVisits.length) {
      this.sceneVisitNow += dt;
      now = this.sceneVisitNow;
      this.sceneVisits = this.sceneVisits.filter((v) => now < (v.leave ?? 0) + VISIT.leave + 0.5);
      visits = this.sceneVisits;
    }
    const [, by] = b.world();
    const r = this.sim.rest.sitting;
    const pad = r?.kind === 'charger' ? this.sim.machine(r.machineId) : undefined;
    // a frog on its knees: it keeps its legs still
    b.visuals.lapFull = this.sim.wildlife.visits.some((v) => v.perch === 'lap' && this.sim.time >= v.arrive - 1 && (v.leave === undefined || this.sim.time < v.leave));
    // the bench under it (SeatBox: turned with it): its footprint, which animals on the ground keep off; its solid
    // parts (or the pad), which the animals on bloombot keep out of too; and the seat and backrest, which bloombot
    // settles onto and keeps out of, from its real surface
    const bb = r?.kind === 'bench' ? benchBoxes(r.bench, by) : undefined;
    const bench = bb?.footprint;
    const solids: WorldBox[] = bb ? bb.solids : pad ? [{ x0: pad.x, x1: pad.x + pad.size, y0: by, y1: by + 0.1, z0: pad.z, z1: pad.z + pad.size }] : [];
    b.visuals.restingOn = bb ? bb.seat : pad ? { cx: pad.x, cz: pad.z, facing: 0, x: [0, pad.size], z: [0, pad.size], y: [by, by + 0.1] } : undefined;
    b.visuals.keepOutOf = bb?.back;
    // between ticks too (drawTime), so they move every frame rather than ten times a second (a scene's visitor
    // keeps the scene's own clock, set above)
    this.visitors.update(dt, now, visits, {
      point: (p, out) => b.visuals.visitPoint(p, out),
      facing: b.pose.facing,
      groundY: () => by,
      surface: () => b.visuals.surface(),
      corners: () => b.visuals.corners(),
      bones: () => b.visuals.skinBones(),
      // up on the seat beside bloombot when there is room (Resting keeps the free end for it)
      benchSpot: r?.kind === 'bench' ? this.resting?.benchSpot : undefined,
      // what it sits on (the charger's pad, the bench), which animals on the ground keep off
      raised: pad ? { x0: pad.x, x1: pad.x + pad.size, z0: pad.z, z1: pad.z + pad.size } : bench,
      solids,
      posing: !!r && b.visuals.busy !== undefined, // (sitting: only the clip into the pose; gestures wait)
      reducedMotion: !!this.settings.reducedMotion,
    });
  }

  /** Runs simulation ticks within the frame budget: the frame's own time (E23.1: nothing owed is ever paid back). */
  private runSim(dt: number) {
    const t0 = performance.now();
    runSimFrame(this.sim, this, dt, { pause: this.pause, speed: this.speed * (this.sim.rest.fast ? REST.fastTime : 1), step: TUNING.simStep, budgetMs: TUNING.frameSimBudgetMs });
    this.simMs = performance.now() - t0;
    this.simMsWorst = Math.max(this.simMsWorst, this.simMs);
  }

  /** this frame's dt (holds read it) */
  private frameDt = 0;
  private lastReal = 0;
  /**
   * Seconds of wall time since the last frame (the engine's dt is 0 while paused). Not clamped to a frame's worth:
   * the crafting table counts real seconds even when frames are slow, up to a second at a time (a long stall, such as
   * a hidden window, doesn't finish a queue at once).
   */
  /** The first controller button press starts the sound (a browser only allows it after a press). */
  private padUnlock() {
    if (this.sfx.director.ready && this.sfx.director.ctx?.state === 'running') return;
    const pads = readGamepads();
    if ([...pads].some((p) => p?.buttons.some((b) => b.pressed))) this.sfx.unlock();
  }

  /** Settings › Sound: is the sound running? In plain words, so a silent Deck can be told apart from a muted one. */
  private soundStatus(): string {
    const st = this.sfx.director.ctx?.state;
    if (!st) return 'The sound starts when you press any key or button.';
    if (st !== 'running') return 'The sound is waiting: press any key or button to start it.';
    const s = this.settings;
    if ((s.masterVolume ?? 100) === 0) return 'The sound is running, but the master volume is at 0.';
    return 'The sound is running.';
  }

  private realDt(): number {
    const now = performance.now();
    const d = this.lastReal ? (now - this.lastReal) / 1000 : 0;
    this.lastReal = now;
    return Math.min(d, 1);
  }
  /**
   * Stability: each system of a frame runs on its own (FrameGuard), so one that throws doesn't stop the rest or the
   * autosave. One that keeps throwing has stopped the game: then the garden is saved and the calm card shows.
   */
  readonly guard = new FrameGuard({ onError: (system, err) => reportRecovery(err, `frame: ${system}`), onStuck: (system, err) => crash(err, `frame: ${system}`) });
  /** Test hook: a system that throws every frame (the stability e2e injects one to show the card). */
  declare injectFault?: string;

  private update(rawDt: number) {
    if (crashed()) return;
    const g = this.guard;
    if (testHooks && this.injectFault) g.run(this.injectFault, () => {
      throw new Error(`Injected fault in ${this.injectFault}`);
    });
    if (!this.pause.paused) this.lastReal = performance.now();
    const dt = Math.min(rawDt, TUNING.maxFrameDt);
    this.frameDt = dt;
    this.clock += dt;
    let view: ReturnType<Game['groundRect']> | undefined;
    g.run('pacing', () => {
      this.adaptQuality(rawDt);
      // City 11.4: drones well outside the view fly by the clock (no per-tick moves); near ones fly for real.
      view = this.city ? this.groundRect() : undefined;
      this.sim.drones.focus = view ? { x: (view.x0 + view.x1) / 2, z: (view.z0 + view.z1) / 2, radius: Math.hypot(view.x1 - view.x0, view.z1 - view.z0) / 2 + 24 } : undefined;
      // E22.11: a full-screen panel (the backpack, Settings) pauses the game while it is open.
      this.syncPanelPause();
      this.padFocus?.tick(); // #616: a menu that just opened starts with its first control in focus
    });
    const paused = this.pause.paused;
    // E23.6.1: the table keeps working while its panel holds the game paused (the engine's clock is stopped then)
    const realDt = paused ? this.realDt() : dt;
    g.run('crafting', () => this.hud.craft.update(realDt, paused));
    // #976: while a conversation scene plays the world waits: no clock, weather or charge (it still draws and moves)
    if (!paused && !this.photo.frozen && !this.story?.holdsWorld) {
      g.run('sim', () => this.runSim(dt));
    }
    /** the world's own time: nothing moves while paused (the camera, streaming and the HUD still run) */
    const wdt = paused ? 0 : dt;
    const rect = view;
    const wind = this.weatherVisuals.wind;
    const camP = this.camera.entity.getPosition();
    g.run('world', () => this.updateWorld(wdt, rect, wind));
    g.run('machines', () => this.updateMachines(dt, wdt, rect, paused));
    g.run('audio', () => this.updateAudio(dt, realDt));
    g.run('creatures', () => this.updateCreatures(dt, wdt, rect, paused));
    this.frameNo++;
    g.run('warmup', () => this.updateWarmup());
    g.run('presentation', () => this.updatePresentation(dt, wdt, rect, wind, camP));
    if (this.bot) g.run('bloombot', () => this.updateBloombot(dt, wdt, camP));
    g.run('camera', () => this.updateCameraAndSky(dt, wdt));
    g.run('look', () => {
      this.updateMood(dt);
      this.look.update(dt);
      this.updateTreeCursor(dt);
    });
    g.run('hud', () => this.hud.update(dt));
    g.run('sound', () => {
      const restored = this.sim.progression.restoredCount(HOME);
      this.sfx.layers = Math.min(3, Math.floor(restored / 12));
      this.sfx.life = Math.min(1, restored / 48);
      this.sfx.update(realDt); // #673: the music plays on through a pause (its fallback pad counts real time)
    });
    g.run('details', () => this.updateDetails(dt, wdt));

    // the autosave runs whatever else failed this frame
    if (!paused) this.saveTimer += dt; // E22.11: a pause writes nothing (savedAt doesn't move)
    if (this.saveTimer >= TUNING.autosaveSeconds) {
      this.saveTimer = 0;
      g.run('autosave', () => this.save());
    }
    if (this.settings.debug) g.run('debug', () => this.updateDebug(rawDt));
    g.endFrame();
  }

  private updateWorld(wdt: number, rect: ReturnType<Game['groundRect']> | undefined, wind: number) {
    this.tweens.update(wdt);
    this.scene.update(wdt);
    this.grid.update(wdt);
    if (rect) this.grid.stream(rect);
    this.transitions.sync(this.sim.time + Math.min(this.acc, TUNING.simStep));
    // #960: long build slices behind the loading screen, once the models are in (they rebuild every chunk when they
    // arrive, so ground built before is thrown away) and until the warm-up (whose waits are counted in frames)
    this.chunks.loading = !this.onScreen && this.warmup.state === 'idle' && (!this.models || !useModels() || this.models.waitOver());
    // #960: shaders link in parallel for the first seconds of play too, until the far ground is built (30 s at most)
    if (this.onScreen && this.warmup.parallel) {
      const since = performance.now() - this.shownAt;
      if ((since > Game.PARALLEL_AFTER_FADE.least && this.chunks.pending === 0) || since > Game.PARALLEL_AFTER_FADE.most) this.warmup.endParallel();
    }
    if (rect) this.chunks.update(wdt, rect, this.camera.target, this.camera.zoom, wind); // streams while paused; the wind and growth wait
    this.giants.update(this.camera.target, this.camera.entity.getPosition(), !!this.settings.reducedMotion);
    detailTextures.step(); // Look 3.1: builds the detail maps a slice per frame after first paint
    const camP = this.camera.entity.getPosition();
    detailTextures.setCamera(camP.x, camP.y, camP.z);
  }

  private updateMachines(dt: number, wdt: number, rect: ReturnType<Game['groundRect']> | undefined, paused: boolean) {
    this.machines.update(wdt, rect);
    this.powerLines.update();
    const powerOn = this.powerView && this.building();
    this.powerOverlay.show(powerOn);
    this.powerOverlay.update(wdt, this.powerFocus);
    // E23.7.5: lamps cast real light: fewer at once on the low tier, and they dim with the scene in the Power view
    this.lightVisuals.maxCast = this.gfxTier === 'low' ? LIGHTING.cast.maxLow : LIGHTING.cast.max;
    this.lightVisuals.share = this.dayNight.lightShare;
    // E23.7.5: photo mode's own time or weather lights the lamps as that hour would (on screen only)
    const ownScene = this.photo.lightOverride() !== undefined || this.photo.weatherOverride() !== undefined;
    if (ownScene) {
      const sc = sceneNow(this.sim, this.photo);
      this.lightVisuals.dark = Math.max(1 - daylightAt(sc.f), GLOOMY.has(sc.weather) ? 1 : 0);
    } else this.lightVisuals.dark = undefined;
    this.lightVisuals.update(wdt, this.camera.entity.getPosition(), dt);
    // E23.3.4: in the Power view, powered electrical machines become yellow holograms and the rest of the world darkens
    this.machines.powerHolo(powerOn ? this.poweredMachines() : undefined, wdt);
    // E23.4.5: in the Water view, pumps, tanks and pipes holding water become blue holograms, in the same dimmed world
    const waterOn = this.waterView && this.building();
    this.machines.waterHolo(waterOn ? WaterOverlay.holoMachines(this.sim) : undefined, wdt);
    this.pipes.holo(waterOn ? this.machines.holoMat('water') : undefined);
    const D = POWER.view.darken;
    const dimTo = powerOn || waterOn ? D.night + (D.day - D.night) * this.dayNight.light : 0;
    const k = Math.min(1, wdt / POWER.view.fade);
    this.dayNight.dim = Math.abs(dimTo - this.dayNight.dim) < 1e-3 ? dimTo : this.dayNight.dim + (dimTo - this.dayNight.dim) * k;
    this.powerOverlay.setBoost(this.dayNight.boost);
    this.machines.setHoloBoost(this.dayNight.boost);
    this.tillers.update(paused || this.photo.frozen ? 0 : dt);
    this.crops.update(dt);
    this.rings.update(this.camera.zoom, this.camera.target);
    // Look 6.10: a working tiller near the view hums.
    if (!this.paused && this.camera.zoom > 0.9) {
      const f = this.camera.target;
      const tiller = this.sim.cultivators.working().find((t) => Math.abs(t.x - f.x) < 10 && Math.abs(t.z - f.z) < 8);
      if (tiller) this.sfx.at(this.tileVec(tiller), (q) => q.stage('hum'));
    }
  }

  private updateAudio(dt: number, realDt: number) {
    // 3D audio: the listener rides the camera; the brook sits at the clean water near the view.
    const camE = this.camera.entity;
    this.sfx.setListener(camE.getPosition(), camE.forward, camE.up);
    this.brookScan -= dt;
    if (this.brookScan <= 0) {
      this.brookScan = 0.25;
      this.placeBrook();
      this.placeBirds();
      this.senseSoundscape();
    }
    this.audioHud.update(realDt);
    this.padUnlock();
  }

  private updateCreatures(dt: number, wdt: number, rect: ReturnType<Game['groundRect']> | undefined, paused: boolean) {
    this.drones.update(paused || this.photo.frozen ? 0 : dt); // drone personality freezes with the game
    this.cat.update(wdt);
    // Phase 5 E16: fauna by unlock, capped per quality tier ("Fewer particles" = low).
    const eco = this.sim.ecosystem;
    const quality = this.faunaTier ?? (this.settings.lowVfx ? 'low' : 'high');
    this.butterflies.enabled = eco.has('butterflies');
    this.butterflies.cap = TUNING.ecosystem.caps[quality].butterflies;
    // Fauna live around where the camera looks (the ground rect of a low perspective view reaches far beyond it).
    const ct = this.camera.target;
    const near = rect ? { x0: ct.x - 12, x1: ct.x + 12, z0: ct.z - 12, z1: ct.z + 12 } : undefined;
    const walker = this.bot && !this.cinematic && !this.vfx.reducedMotion ? this.walkerAt : undefined;
    if (this.bot) {
      const [x, y, z] = this.bot.world();
      // Prefetch before reaching the park, or immediately if building from the dock.
      if (this.dockOrigin && (this.hud.trayOpen || Math.hypot(x - this.dockOrigin[0], z - this.dockOrigin[2]) > 1)) {
        this.dockOrigin = undefined;
        this.models?.prefetchLater(names => {
          this.machines.rebuildAll(names);
          this.tillers.rebuildAll();
        });
      }
      this.grassContact.update(wdt, x, y, z, !!walker);
      this.vfx.pickupTarget.set(x, y + 0.54, z);
      walker?.set(x, y, z);
    }
    this.butterflies.update(wdt, near, walker);
    this.pollinators.enabled = !this.settings.reducedMotion && !ChunkRenderer.still;
    this.pollinators.quality = quality;
    this.pollinators.update(wdt, near);
    this.birds.resident = eco.has('birds');
    // #856: never while the room's inside view shows (a flock passes just over the camera there, huge in front of the room)
    this.birds.update(wdt, this.camera.goalPoint, (this.sim.progression.parkStage() >= 2 || this.birds.resident) && !this.camera.isIndoors);
    this.birdHeart.update(wdt, this.camera.cam);
    this.fauna.update(wdt, near, { walker, quality, reducedMotion: this.settings.reducedMotion, fireflies: this.settings.fireflies !== false && !this.settings.highContrast && this.dayNight.light < 0.5, fog: WEATHER[this.weatherLook().kind].fogFinds });
    this.nightFindVisuals.reducedMotion = this.settings.reducedMotion;
    this.nightFindVisuals.update(wdt);
    this.tileFx.update(wdt);
  }

  private updateWarmup() {
    if (this.readyFrames < 4 || this.warmup.state !== 'done') {
      const s = this.loadSteps();
      const ready = s.models === 1 && s.view === 1;
      if (ready) this.app.autoRender = true;
      // #596: once the view is complete, every shader it could need is compiled behind the loading screen
      if (ready && this.warmup.state === 'idle') this.warmup.start(this.app.root, [...this.chunks.warmupSamples(), ...surfaceWarmupSamples(this.app.graphicsDevice), ...edgingWarmupSamples(this.app.graphicsDevice), ...(this.models?.warmupSamples() ?? [])], [pc.LAYERID_WORLD]);
      // #922: then two with the water's reflection on, where it draws (its own variants)
      this.warmup.update(2, this.waterReflection && waterReflectOn(this.gfxTier, this.deck) ? 2 : 0);
      this.readyFrames = ready ? this.readyFrames + 1 : 0;
    }
  }

  private updatePresentation(dt: number, wdt: number, rect: ReturnType<Game['groundRect']> | undefined, wind: number, camP: pc.Vec3) {
    this.updateChainPresentation(wdt);
    this.updateFirstPage();
    this.updateGuideLines();
    this.updatePlotGrowth();
    this.updatePileGlints();
    // #627: every upgrade, move and park growth as a part (data/botParts); rebuilt only when something changes
    if (this.bot) this.bot.visuals.setGrowth(this.botGrowth());
    this.turntable?.update();
    // #624 Lantern: Bloombot's own light at night, from its research level (none before it)
    if (this.bot) this.bot.visuals.setLantern(this.sim.upgrades.lanternReach, 1 - this.dayNight.light, this.dayNight.lightShare, RESEARCH.lanternIntensity);
    // #613 / #784: charging from anything (the fountain, a bench, a Charger, a snack, the sun): show it
    if (this.bot && !this.cinematic) this.showCharging(wdt);
    if (!this.cinematic) this.checkCozyUnlocks();
    this.updateHouse();
    if (rect) this.updateFallingLeaves(wdt, wind, rect);
    this.vfx.update(wdt, wind);
    // E24 (#609): the old gold arrow is retired; the waymark (a soft light on the goal spot) took its place
    this.overlays.update(dt, camP, 1 - this.dayNight.light,
      this.goal?.kind === 'pile' && !this.settings.highContrast && !this.building() && !this.megaHold);
    this.waterLevels.update();
    this.pipes.update(dt);
    this.edgingVis.update();
    if (!this.building()) this.edgingVis.hidePreview();
    this.waterOverlay.visible = this.waterView && this.building();
    if (this.bot) this.waterOverlay.update(dt, this.bot.pose);
    for (const r of this.sim.water.takeFadeChanges()) this.chunks.markRect(...r); // E23.4.4: land around low water
  }

  private updateBloombot(dt: number, wdt: number, camP: pc.Vec3) {
    if (this.bot) {
      this.bot.update(wdt); // still reads the pad (the menu's focus ring), but nothing moves
      this.updateExploreCamera(wdt);
      this.updateMouseCapture();
      this.oc?.update(wdt);
      if (!this.pause.paused) this.story?.update(dt);
      if (!this.pause.paused) this.narration.update(dt);
      this.introWorld?.update(wdt);
      this.hud.root.classList.toggle('listening', !!this.sim.keepers.speaker && !this.panelOpen() && !this.building() && !this.settings.highContrast);
      this.keepers?.update(wdt, this.sim.clock.isNight());
      if (!this.pause.paused) this.firstStars();
      this.actors?.update(wdt);
      this.botVoice?.update(dt, {
        moving: this.bot.speed > 0.4,
        seated: !!this.bot.seat,
        charge: this.sim.charge.share,
        night: this.sim.clock.isNight(),
        hushed: this.pause.paused || this.cinematic || !!this.sim.keepers.speaker || !!this.introWorld?.active || this.sfx.maker.speaking || this.hud.modalOpen || !!this.photo?.active || this.building(),
      });
      // #981: and only once Meeting Tide has played (the script: photo mode opens after the conversation)
      if (this.tidePhotoIntroQueued && !this.oc?.bubble.speaking() && !this.photo.active && !this.panelOpen() &&
          !this.paused && !this.cinematic && !this.story?.busyWith('meet-tide')) {
        this.tidePhotoIntroQueued = false;
        this.startTidePhotoIntro();
      }
      if (!this.settings.reducedMotion) this.resting?.update(wdt);
      this.updateVisitors(wdt);
      if (!this.photoShot.open) this.photo.update(dt);
      this.updateBotZoom();
      this.updateBotPreview();
      // E24 (#609): the way to the goal spot (the one #605's card and Show me where use), on the map and in the world.
      // The potter-about pace never nudges: the map keeps its pin, and the world stays unmarked unless asked.
      const marked = this.wayMarked();
      const pinned = this.wayMark?.pile;
      this.hud.root.classList.toggle('following-pile', !!pinned && !this.building());
      this.goalT -= dt;
      if (this.goalT <= 0) {
        this.goalT = WAYMARK.every;
        this.goal = pinned ?? goalSpot(this.sim, this.hud.objective.current);
      }
      this.minimap?.update(dt, this.bot.pose, this.goal);
      this.waymark.reducedMotion = !!this.settings.reducedMotion;
      // a Bloom Pulse waits for a cutscene; a conversation scene starts only once the pulse is over (the gate's
      // "waking") and clears its glow away (StoryScenes), so that never freezes it
      this.waymark.held = this.cineOn;
      const exploring = !this.quietMoment && !this.building();
      // #976: and not back on a Keeper who just woke while its meeting scene waits out the pulse to start
      const shown = exploring && !this.watching && !this.cinematic && !this.introWorld?.active && !this.story?.waitingOnPulse && !this.photo.active && (!this.settings.potter || marked);
      const patchId = this.goal?.patchKeeperId;
      const canSeePatch = shown && patchId && this.goal && this.bot.pose.roofId === GROUND
        && this.sim.keepers.step(patchId) === 'request2'
        && Math.hypot(this.goal.x - this.bot.pose.x, this.goal.z - this.bot.pose.z) < 9
        && !this.cinematic && !this.photo.active && !this.building();
      this.storyWorld?.update(dt);
      this.waymark.update(dt, this.goal, shown && !canSeePatch, this.bot.pose, this.camera.entity.getPosition(), 1 - this.dayNight.light);
      this.hud.objective.placeBeacon(shown && !canSeePatch ? this.waymark.projectBeam(this.camera.cam) : undefined);
      this.tileFx.showObjectiveTiles(canSeePatch && patchId
        ? [...this.sim.keepers.patchTiles(patchId)].filter(tile => tile.ground !== 'restored')
        : [], (tile) => this.overlays.framesTile(tile), camP);
      this.trail.reducedMotion = !!this.settings.reducedMotion;
      this.trail.update(dt, exploring, this.bot.pose, 1 - this.dayNight.light, this.camera.entity.getPosition());
      this.fountainMark.reducedMotion = !!this.settings.reducedMotion;
      this.fountainMark.update(dt, !!this.oc && shown && this.sim.fountain.marked(), 1 - this.dayNight.light);
      const [cx, cy, cz] = this.bot.world();
      this.drones.companion = { x: cx, y: cy, z: cz, facing: this.bot.pose.facing };
    }
  }

  private updateCameraAndSky(dt: number, wdt: number) {
    this.camera.update(dt);
    this.sky.clarity += (this.skyClarity() - this.sky.clarity) * Math.min(1, dt * 0.8);
    this.sky.reducedMotion = this.settings.reducedMotion;
    {
      const wv = this.weatherVisuals;
      wv.reducedMotion = this.settings.reducedMotion;
      wv.lowVfx = !!this.settings.lowVfx;
      wv.lowTier = this.gfxTier === 'low'; // #830: fewer snowflakes on Low
      wv.update(wdt, this.weatherLook(), this.camera.target);
      this.showerStream.update();
      this.updateSeasonLook();
      this.sky.wind = wv.wind;
      this.clouds.gust = wv.wind;
    }
    this.dayNight.apply(this.lightMoment());
    this.look.rimShare = this.dayNight.rim;
    this.look.twilight = this.dayNight.twilight;
    this.look.night = 1 - this.dayNight.light;
    this.chunks.fogTint.copy(this.dayNight.cloudTint);
    this.chunks.tintFog();
    // #563: night water darkens to moonlit navy on every tier (the slabs under the water's surface; WaterSurface
    // takes its own night in waterFrame)
    this.transitions?.setSeaNight(1 - this.dayNight.daylight);
    this.sky.update(wdt, this.camera.entity.getPosition(), this.camera.cam.farClip);
    this.ruins.view = this.weatherVisuals?.view ?? 1;
    this.syncView();
    // P7-E32: the ruins stand where the fogged distance (set by syncView) has gone to haze
    this.ruins.update(this.camera.entity.getPosition(), this.camera.entity.forward, this.app.scene.fog.start, this.app.scene.fog.end, this.camera.cam.fov);
    {
      const c = this.camera;
      const cv = this.app.graphicsDevice.canvas as HTMLCanvasElement;
      this.hedgeLine.update(wdt);
      this.clouds.update(wdt, { zoom: c.zoom, yaw: c.yaw, dist: c.dist, viewHeight: c.viewHeight, aspect: cv.clientWidth / Math.max(1, cv.clientHeight), position: c.entity.getPosition(), forward: c.entity.forward });
    }
  }

  private updateDetails(dt: number, wdt: number) {
    if (this.selected) {
      this.inspectTimer -= dt;
      if (this.inspectTimer <= 0) {
        this.inspectTimer = 0.3;
        this.renderInspect();
        this.showDroneTasks();
      }
    }
    if (this.sim.cat.spots().length && !this.paused) {
      // Phase 5 E15: paw prints appear beside a cat that has been hiding a while.
      for (const c of this.sim.cat.spots()) this.cat.setHint(c.id, this.sim.cat.hinted(c));
      this.meowTimer -= dt;
      // E23.12.3: the hint meow waits for the first find (the first cat is a surprise)
      if (this.meowTimer <= 0 && this.sim.cat.known) {
        this.meowTimer = 30 + Math.random() * 20;
        const spots = this.sim.cat.spots();
        // The hint meow comes from where a cat actually hides, so a listener can turn toward it.
        this.sfx.at(this.cat.targetWorld(spots[Math.floor(Math.random() * spots.length)].id), (q) => q.meow(true));
      }
    }
    this.updateAreaLabels();
    this.updateRegionArrival(wdt);
    this.updateBoostRings(dt);
  }

  private updateDebug(rawDt: number) {
    {
      this.fpsAcc.t += rawDt;
      this.fpsAcc.n++;
      if (this.fpsAcc.t >= 0.5) {
        this.fpsAcc.fps = this.fpsAcc.n / this.fpsAcc.t;
        this.fpsAcc.t = 0;
        this.fpsAcc.n = 0;
        const st = this.sim.state;
        this.hud.setDebug(
          `FPS ${this.fpsAcc.fps.toFixed(0)}  dpr ${this.app.graphicsDevice.maxPixelRatio}  sim ${st.time.toFixed(1)}s ×${this.speed}\n` +
            `draw calls ${this.app.stats.drawCalls.total} (budget 400)  chunks ${this.chunks?.loadedCount ?? 0}\n` +
            `chains ${this.sim.chains.activeRuns} queued ${this.sim.chains.pendingSteps}\n` +
            `drones ${st.drones.length}  machines ${st.machines.length}\n` +
            `fauna ${Object.entries(this.fauna.active).map(([k, n]) => `${k[0]}${n}`).join(' ')} b${this.butterflies.count}  bio ${this.sim.ecosystem.score().score}\n` +
            `cat ${st.cat.active ? st.cat.active.anchorId : `next ${st.cat.firstSpawned ? st.cat.nextSpawnAt.toFixed(0) : 'first'}`}\n` +
            `restored ${this.sim.progression.restoredCount(HOME)} full ${this.sim.progression.fullBloomCount(HOME)}`,
        );
      }
    }
  }
}

/** E22.11: what the desktop (Steam Deck) build's preload offers the page, if anything. */
export function desktopApi(): { quit?: () => void; onPower?: (cb: (state: 'suspend' | 'resume') => void) => void; deck?: boolean } | undefined {
  return (globalThis as { solarbloomDesktop?: { quit?: () => void; onPower?: (cb: (state: 'suspend' | 'resume') => void) => void; deck?: boolean } }).solarbloomDesktop;
}

/**
 * #857: a photo's small copy for a frame on the wall: no bigger than WALL.photoSide along its longest side, a JPEG
 * as a data URL within WALL.photoMaxChars (a little lower quality each try until it fits). Undefined if none fits.
 */
async function smallPhoto(blob: Blob): Promise<string | undefined> {
  for (const q of [WALL.photoQuality, 0.6, 0.5, 0.4]) {
    const e = await shrinkBlob(blob, WALL.photoSide, q);
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(e.blob);
    });
    if (data.length <= WALL.photoMaxChars) return data;
  }
  return undefined;
}
