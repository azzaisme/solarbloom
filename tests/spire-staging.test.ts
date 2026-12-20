import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newGarden } from '../src/app/NewGarden';
import { SaveService } from '../src/app/SaveService';
import { StoryScenes } from '../src/app/StoryScenes';
import { GROUND } from '../src/core/GameState';
import { levelY } from '../src/core/Height';
import { KEEPERS, REGIONS } from '../src/data/oldcity';
import { FRIENDSHIP, KEEPER_STORIES } from '../src/data/keepers';
import { ATLAS_YARD, FRIENDS_ATLAS, LANDMARK_ATLAS, MEET_ATLAS, PATCH_ATLAS } from '../src/data/scenes';
import { faceDir, liftDoor, ROOF_TOWER, SPIRE_TOWERS, TOWER_ROOF_ID, towerAt } from '../src/data/spireTowers';
import { WORKS } from '../src/data/works';
import { Sim } from '../src/gameplay/Sim';
import { openTowerRoof } from '../src/gameplay/TowerRoof';
import { yardSolid } from '../src/rendering/AtlasYard';
import { balconies, carHeight, TOWERS_LOOK } from '../src/rendering/SpireTowers';
import type { MachineData } from '../src/core/types';
import { EXPLORE } from '../src/rendering/CameraController';
import type { BeatShot } from '../src/story/SceneTypes';

// #981, Spire Heights: what Atlas's four scenes say is there is there. Towers stand round Spire Square (planters bare
// until the Clay comes, lifts running once the Spire wakes, swallows round the tops), one of them rideable up to a roof
// that's a travel stop; the fallen skybridge lies over Atlas, who sleeps with a lamp post across their shoulders; the
// fallen block, the kerb and the old bench stand on the avenue; Gardener drones wash the lift gear.

SaveService.clock = () => 0;
const saver = new SaveService(undefined);
const island = () => new Sim(newGarden(7)!);
const spire = REGIONS.find((r) => r.id === 'spireHeights')!;
const atlas = KEEPERS.find((k) => k.id === 'atlas')!;
const script = readFileSync('docs/story/script.md', 'utf8');
const gateOf = (id: string) => REGIONS.find((r) => r.gate.id === id)!.gate;

describe('#981 scripts 49–51: the towers round Spire Square', () => {
  const sim = island();
  const cell = (x: number, z: number) => sim.grid.get(GROUND, x, z)!;

  it('every tower stands on its own level, its squares solid and marked as it, clear of piles, water, ramps and the landmark', () => {
    for (const t of SPIRE_TOWERS)
      for (let dz = 0; dz < t.d; dz++)
        for (let dx = 0; dx < t.w; dx++) {
          const c = cell(t.x + dx, t.z + dz);
          expect(c.level, `${t.id} ${c.x},${c.z}`).toBe(t.level);
          expect(c.blocked, `${t.id} ${c.x},${c.z}`).toBe(true);
          expect(c.prop).toBe(`tower:${t.id}`);
          expect(towerAt(c.x, c.z)?.id).toBe(t.id);
          const L = spire.landmark;
          expect(c.x >= L.x && c.x <= L.x + 1 && c.z >= L.z && c.z <= L.z + 1, `${t.id} on the Spire`).toBe(false);
        }
  });

  it('each lift door opens onto open ground on the tower\'s level (Bloombot can walk up to it)', () => {
    for (const t of SPIRE_TOWERS) {
      const d = liftDoor(t);
      const f = faceDir(t);
      const c = cell(Math.floor(d.x + f.x * 0.5), Math.floor(d.z + f.z * 0.5));
      expect(c.blocked, t.id).toBe(false);
      expect(c.feature, t.id).not.toBe('water');
      expect(Math.abs((c.level ?? 0) - t.level), t.id).toBeLessThanOrEqual(1);
    }
  });

  it('every tower is shorter than the Solar Spire, and has balconies for its planters', () => {
    const spireTop = levelY(14) + 7.5;
    for (const t of SPIRE_TOWERS) {
      expect(levelY(t.level) + t.height, t.id).toBeLessThan(spireTop);
      expect(balconies(t).length, t.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('a lift car waits at the bottom, rides up, waits at the top and rides back down', () => {
    const top = 6;
    const ride = top / TOWERS_LOOK.carSpeed;
    expect(carHeight(top, 0)).toBe(0);
    expect(carHeight(top, TOWERS_LOOK.carWait + ride / 2)).toBeCloseTo(top / 2, 5);
    expect(carHeight(top, TOWERS_LOOK.carWait + ride + 0.1)).toBe(top);
    expect(carHeight(top, 2 * TOWERS_LOOK.carWait + ride * 1.5)).toBeCloseTo(top / 2, 5);
    expect(carHeight(top, 2 * (TOWERS_LOOK.carWait + ride))).toBe(0);
  });

  it('a save with something of the player\'s on a tower\'s squares leaves that tower out (and only that one)', () => {
    const st = newGarden(7)!;
    const g = ROOF_TOWER;
    const m: MachineData = { id: 'm-x', type: 'solar', roofId: GROUND, x: g.x + 1, z: g.z + 1, size: 1, boostUntil: 0, timer: 0, charge: 0 };
    st.machines.push(m);
    const s2 = new Sim(st);
    const ground = s2.state.layers.find((l) => l.kind === 'ground')!;
    expect(ground.towerSkip).toEqual([g.id]);
    expect(s2.grid.get(GROUND, g.x + 1, g.z + 1)!.prop).toBeUndefined();
    const other = SPIRE_TOWERS.find((t) => t.id !== g.id)!;
    expect(s2.grid.get(GROUND, other.x, other.z)!.prop).toBe(`tower:${other.id}`);
    // and no roof to ride up to, even with the Spire awake
    s2.state.salvage!.rewards = ['lifts'];
    expect(openTowerRoof(s2)).toBe(false);
  });
});

describe('#981 script 51: "Ride one up if you like": the Glass Tower\'s roof', () => {
  it('there is no roof while the Spire sleeps; its reward opens it, once, and the save keeps it', () => {
    const sim = island();
    expect(sim.state.layers.some((l) => l.id === TOWER_ROOF_ID)).toBe(false);
    const added: string[] = [];
    sim.bus.on('layer.added', ({ layerId }) => added.push(layerId));
    sim.landmarks.reward('lifts');
    const roof = sim.state.layers.find((l) => l.id === TOWER_ROOF_ID)!;
    expect(roof.kind).toBe('raised');
    expect(roof.cluster).toBe('spireHeights');
    expect(roof.tower).toBe(ROOF_TOWER.id);
    // (its slabs lie on the tower's top: the layer stands on the tower's level, as tall as the tower)
    expect(roof.origin[1]).toBeCloseTo(levelY(ROOF_TOWER.level), 5);
    expect(roof.height).toBeCloseTo(ROOF_TOWER.height, 5);
    expect(added).toEqual([TOWER_ROOF_ID]);
    // its squares are there to walk on
    expect(sim.grid.get(TOWER_ROOF_ID, 0, 0)).toBeDefined();
    expect(sim.grid.get(TOWER_ROOF_ID, roof.width - 1, roof.depth - 1)).toBeDefined();
    expect(openTowerRoof(sim)).toBe(true);
    expect(sim.state.layers.filter((l) => l.id === TOWER_ROOF_ID)).toHaveLength(1);
    const back = new Sim(saver.deserialize(saver.serialize(sim.state))!);
    expect(back.state.layers.filter((l) => l.id === TOWER_ROOF_ID)).toHaveLength(1);
  });

  it('an older save that woke the Spire before the roof came gets it on its next load', () => {
    const st = newGarden(7)!;
    st.salvage!.rewards = ['lifts'];
    const sim = new Sim(st);
    expect(sim.state.layers.filter((l) => l.id === TOWER_ROOF_ID)).toHaveLength(1);
  });
});

describe('#981 script 49: the fallen skybridge, the lamp post, the block, the kerb and the bench', () => {
  const sim = island();
  const cell = (x: number, z: number) => sim.grid.get(GROUND, x, z)!;

  it('the climb gates carry their fallen skybridge (Spire Heights\' over Atlas, and the Terraces\' one)', () => {
    for (const id of ['g-spireHeights', 'g-terraces']) {
      const g = gateOf(id);
      expect(g.skybridge, id).toBeDefined();
      expect(cell(g.cells[0][0], g.cells[0][1]).prop, id).toBe(`gate:${id}`);
    }
    const sb = gateOf('g-spireHeights').skybridge!;
    // Atlas sleeps under its south end
    expect(Math.hypot(sb.x - atlas.x, sb.z - atlas.z)).toBeLessThan(4);
  });

  it('the block, the kerb and the bench stand on Atlas\'s level, on open ground', () => {
    const lv = cell(atlas.x, atlas.z).level;
    const Y = ATLAS_YARD;
    const cells: [number, number][] = [[Y.block.x, Y.block.z], [Y.kerb.front.x, Y.kerb.front.z], [Y.bench.atlasFront.x, Y.bench.atlasFront.z], [Y.bench.botFront.x, Y.bench.botFront.z]];
    // (the kerb runs along the avenue's west edge, past Atlas's own square, where Atlas stands: solid with them)
    for (let z = Y.kerb.z0; z <= Y.kerb.z1; z++) if (z !== atlas.z || Y.kerb.x !== atlas.x) cells.push([Y.kerb.x, z]);
    for (let z = Y.bench.z0; z <= Y.bench.z1; z++) cells.push([Y.bench.x, z]);
    for (const [x, z] of cells) {
      const c = cell(x, z);
      expect(c.level, `${x},${z}`).toBe(lv);
      expect(c.blocked, `${x},${z}`).toBe(false);
      expect(c.feature, `${x},${z}`).not.toBe('water');
    }
    // the block and the bench are solid (StoryWorld.solidAt); the kerb and the squares in front aren't
    expect(yardSolid(Y.block.x, Y.block.z)).toBe(true);
    for (let z = Y.bench.z0; z <= Y.bench.z1; z++) expect(yardSolid(Y.bench.x, z)).toBe(true);
    expect(yardSolid(Y.kerb.front.x, Y.kerb.front.z)).toBe(false);
    expect(yardSolid(Y.bench.atlasFront.x, Y.bench.atlasFront.z)).toBe(false);
    expect(yardSolid(Y.bench.botFront.x, Y.bench.botFront.z)).toBe(false);
    // and the bench's two seats sit on its squares
    for (const s of [Y.bench.atlas, Y.bench.bot]) {
      expect(Math.floor(s.x)).toBe(Y.bench.x);
      expect(Math.floor(s.z) >= Y.bench.z0 && Math.floor(s.z) <= Y.bench.z1).toBe(true);
    }
  });

  it('the scenes\' spots find the yard and the towers', () => {
    const where = (spot: string) => StoryScenes.prototype.spot.call({ runner: { scene: MEET_ATLAS }, host: { sim, bot: { pose: { x: 0, z: 0 } } }, where: (StoryScenes.prototype as never as { where: unknown }).where } as never, spot);
    for (const spot of ['block', 'kerb', 'kerbFront', 'bench', 'benchAtlas', 'benchAtlasSeat', 'benchBot', 'benchBotFront', 'towers', 'lift']) expect(where(spot), spot).toBeDefined();
    expect(where('lift')!.x).not.toBeNaN();
  });
});

describe('#981 scripts 49–52: the scenes and the words', () => {
  it('the four scenes are in, with both replies brought up later', () => {
    expect([MEET_ATLAS, PATCH_ATLAS, LANDMARK_ATLAS, FRIENDS_ATLAS].map((s) => s.id)).toEqual(['meet-atlas', 'patch-atlas', 'landmark-atlas', 'friends-atlas']);
    const text = JSON.stringify([LANDMARK_ATLAS, FRIENDS_ATLAS]);
    expect(text).toContain('{"kind":"callback","id":"sit"');
    expect(text).toContain('{"kind":"callback","id":"lift"');
  });

  it('the friends scene plays at the bench by Atlas\'s kerb, and the script says so', () => {
    expect(FRIENDS_ATLAS.frame.note).toBe("a bench by Atlas's kerb, below the towers.");
    expect(script).toContain("**In frame:** a bench by Atlas's kerb, below the towers.");
  });

  it('Atlas likes tomatoes too (script 52: every Keeper does), and their stirred line is the script\'s', () => {
    expect(KEEPER_STORIES.atlas.likes).toEqual(expect.arrayContaining(['pumpkin', 'gears']));
    expect(FRIENDSHIP.everyoneLikes).toBe('tomato');
    expect(atlas.say.stirred[0]).toBe('…heavy… so heavy… five of the same thing from your backpack… five Scrap, five Stone… any one kind… and I\'ll stand up…');
    expect(script).toContain(atlas.say.stirred[0]);
  });
});

describe('#981 script 50: "They\'ll wash the gear clean": Gardener drones go to the lift gear', () => {
  const gear = WORKS.find((w) => w.region === 'spireHeights')!;

  function withHub() {
    const sim = island();
    sim.state.progression.coreActivated = true;
    sim.state.areas.spireHeights = { fog: 'thinning', revealedAt: 0 };
    const x = gear.x + 2;
    const z = gear.z + 1;
    for (const c of sim.grid.footprint(GROUND, x, z, 2)) {
      c!.blocked = false;
      c!.ground = 'restored';
    }
    const hub: MachineData = { id: sim.newId('m'), type: 'droneHub', roofId: GROUND, x, z, size: 2, boostUntil: 0, timer: 0, charge: 0 };
    sim.state.machines.push(hub);
    sim.grid.indexMachine(hub);
    return { sim, hub };
  }

  it('a Gardener near the gear flies to it first, while the Spire sleeps, and washes it', () => {
    const { sim, hub } = withHub();
    const t = sim.roles.washTarget(hub)!;
    expect([t.x, t.z]).toEqual([gear.x, gear.z]);
    const washed: string[] = [];
    sim.bus.on('works.washed', ({ region }) => washed.push(region));
    const d = sim.state.drones.find((q) => q.hubId === hub.id) ?? { id: 'd', hubId: hub.id, px: hub.x, pz: hub.z } as never;
    sim.roles.complete(d, { role: 'gardener', tileId: t.id });
    expect(washed).toEqual(['spireHeights']);
  });

  it('once the Spire is awake, it goes back to watering the ground', () => {
    const { sim, hub } = withHub();
    sim.state.areas.spireHeights = { fog: 'cleared', revealedAt: 0 };
    expect(sim.roles.washTarget(hub)).toBeUndefined();
  });
});

describe('#981: a shot of a spot alone frames it from its own ground, not Bloombot\'s', () => {
  /** StoryScenes' place shot with a stand-in camera: Bloombot on a terrace at 14.4 up, the spot on ground at 12 */
  function framed(shot: BeatShot, again?: { botY: number }) {
    const glides: number[][] = [];
    let botY = 14.4;
    const fake = {
      floorY: 0,
      where: () => ({ x: -58.7, z: -58 }),
      host: {
        settings: () => ({}),
        bot: { pose: { x: -50, z: -63 }, world: () => [-50, botY, -63] },
        camera: { minZoom: 10, maxZoom: 100, heading: 0, pitchGoal: 0, ground: (x: number) => (x < -55 ? 12 : 14.4), glide: (...a: number[]) => glides.push(a), turnTo() {}, target: { set() {} }, jumpZoom() {} },
      },
    };
    const wide = (StoryScenes.prototype as never as { wideShot: (sh: BeatShot, sc: unknown, again?: boolean) => void }).wideShot;
    wide.call(fake, shot, MEET_ATLAS);
    if (again) {
      botY = again.botY;
      wide.call(fake, shot, MEET_ATLAS, true);
    }
    return glides.map((g) => +g[1].toFixed(3));
  }

  it('a close look at a spot on a lower level aims at its height over that spot\'s ground', () => {
    const [y] = framed({ look: { spot: 'lift' }, alone: true, from: 90, close: { pitch: 12, lens: 55, height: 2 } });
    expect(y).toBeCloseTo(12 + 2 - EXPLORE.pivot, 3);
  });

  it('a look at a spot alone with no close height aims at that spot\'s ground', () => {
    const [y] = framed({ look: { spot: 'lift' }, alone: true });
    expect(y).toBeCloseTo(12, 3);
  });

  it('a close shot of Bloombot keeps the floor it stood on as it began, put back mid-move (a glide down off a terrace)', () => {
    const ys = framed({ look: 'bloombot', alone: true, close: { pitch: 10, lens: 50, height: 0.75 } }, { botY: 13 });
    expect(ys).toEqual([+(14.4 + 0.75 - EXPLORE.pivot).toFixed(3), +(14.4 + 0.75 - EXPLORE.pivot).toFixed(3)]);
  });
});
