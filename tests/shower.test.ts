import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/GameState';
import { SHOWERS, WEATHER } from '../src/data/weather';
import { gameDays } from '../src/data/time';
import { Sim } from '../src/gameplay/Sim';
import { STREAM, ShowerStream, streamSpots } from '../src/rendering/ShowerStream';
import { waterLifeCount, resetWaterLife } from '../src/rendering/WaterLife';

/** #981 (owner's pick A, 17 Dec 2026): Sluice's spillway, turning green, brings a light shower and a thin stream. */
const fresh = () => new Sim(createInitialState(7));
const spillway = SHOWERS.spillway;

describe('#981 a story shower: real rain, once in a save, then the day carries on', () => {
  it('starts as Sluice\'s patch turns green: the weather is rain, with all that rain does', () => {
    const sim = fresh();
    const day = sim.weather.kind();
    expect(WEATHER[day].rain).toBe(0); // the first day is sunny
    expect(sim.weather.showerFor('sluice')).toBe(true);
    expect(sim.weather.shower()).toEqual({ id: 'spillway', left: spillway.seconds });
    expect(sim.weather.kind()).toBe('rain');
    expect(sim.weather.rain()).toBe(WEATHER.rain.rain);
    expect(sim.weather.current().kind).toBe('rain');
  });

  it('only Sluice has one: another Keeper\'s patch brings nothing', () => {
    const sim = fresh();
    for (const k of ['pylon', 'tally', 'tide', 'moss', 'tock', 'gable', 'fern', 'vega', 'atlas']) expect(sim.weather.showerFor(k)).toBe(false);
    expect(sim.weather.shower()).toBeUndefined();
    expect(sim.state.showers).toBeUndefined();
  });

  it('falls once in a save: a second call (the patch greening again) brings no second shower', () => {
    const sim = fresh();
    sim.weather.showerFor('sluice');
    sim.state.time += spillway.seconds + 1;
    sim.weather.tick();
    expect(sim.weather.shower()).toBeUndefined();
    expect(sim.weather.showerFor('sluice')).toBe(false);
    expect(sim.weather.shower()).toBeUndefined();
  });

  it('ends after its seconds, and the day\'s own weather carries on (it never sticks)', () => {
    const sim = fresh();
    const day = sim.weather.kind();
    sim.weather.showerFor('sluice');
    sim.state.time += spillway.seconds - 1;
    expect(sim.weather.kind()).toBe('rain');
    sim.state.time += 2;
    expect(sim.weather.kind()).toBe(day);
    sim.weather.tick();
    expect(sim.state.showers).toEqual({ done: ['spillway'] }); // forgotten once over; done remembers it
  });

  it('never fights a wetter day: a storm stays a storm', () => {
    const sim = fresh();
    sim.weather.forceForTest('storm', gameDays(1));
    sim.weather.showerFor('sluice');
    expect(sim.weather.kind()).toBe('storm');
  });

  it('keeps through a save: mid-shower it carries on to the same end; after, it is done', () => {
    const sim = fresh();
    sim.weather.showerFor('sluice');
    sim.state.time += 100;
    const back = new Sim(JSON.parse(JSON.stringify(sim.state)));
    expect(back.weather.shower()).toEqual({ id: 'spillway', left: spillway.seconds - 100 });
    expect(back.weather.kind()).toBe('rain');
    back.state.time += spillway.seconds;
    expect(back.weather.shower()).toBeUndefined();
    expect(back.weather.showerFor('sluice')).toBe(false);
  });
});

describe('#981 the shower\'s stream down the spillway', () => {
  const flat = () => 1;

  it('runs the course as flowing E28 water: a sheet along each stretch, foam where it meets the pond', () => {
    const course = spillway.stream.island;
    const s = streamSpots(course, 1, flat);
    expect(s.filter((x) => x.kind === 'sheet')).toHaveLength(course.length - 1);
    expect(s.at(-1)!.kind).toBe('foam');
    // each sheet starts at its point and reaches the next, the way it points (local +x is world (cos yaw, -sin yaw))
    for (const [i, sh] of s.filter((x) => x.kind === 'sheet').entries()) {
      const [bx, bz] = course[i + 1];
      expect(sh.x + Math.cos(sh.yaw) * sh.reach!).toBeCloseTo(bx + 0.5, 5);
      expect(sh.z - Math.sin(sh.yaw) * sh.reach!).toBeCloseTo(bz + 0.5, 5);
      expect(sh.y).toBeCloseTo(1 + STREAM.lift, 5);
      expect(sh.size).toBeCloseTo(STREAM.width, 5);
    }
    // within WaterLife's sheet budget in one view
    expect(s.filter((x) => x.kind === 'sheet').length).toBeLessThanOrEqual(12);
    // (conductor, 17 Dec) white water along it, so it reads against the grass: on the course, about every
    // STREAM.foamEvery tiles, and within the foam budget with room left for the pond's own
    const foam = s.filter((x) => x.kind === 'foam');
    const length = course.slice(1).reduce((n, [x, z], i) => n + Math.hypot(x - course[i][0], z - course[i][1]), 0);
    expect(foam.length).toBeGreaterThanOrEqual(Math.floor(length / STREAM.foamEvery));
    expect(foam.length).toBeLessThanOrEqual(22); // (the foam budget is 24 in one view)
    for (const f of foam) {
      const near = course.slice(1).some(([x, z], i) => {
        const [ax, az] = course[i];
        const t = Math.max(0, Math.min(1, ((f.x - 0.5 - ax) * (x - ax) + (f.z - 0.5 - az) * (z - az)) / ((x - ax) ** 2 + (z - az) ** 2)));
        return Math.hypot(f.x - 0.5 - (ax + (x - ax) * t), f.z - 0.5 - (az + (z - az) * t)) < 0.01;
      });
      expect(near, `foam at ${f.x.toFixed(2)}, ${f.z.toFixed(2)} on the course`).toBe(true);
    }
  });

  it('runs down the middle of the green spillway (the patch it greens)', () => {
    const p = { x: 44, z: 52, w: 4, d: 6 }; // data/oldcity Cistern Basin's patch
    for (const course of [spillway.stream.island, spillway.stream.standard]) {
      const [x0, z0] = course[0];
      const [x1, z1] = course[1];
      for (const [x, z] of [[x0, z0], [x1, z1]]) {
        expect(x).toBeGreaterThanOrEqual(p.x);
        expect(x).toBeLessThan(p.x + p.w);
        expect(z).toBeGreaterThanOrEqual(p.z);
        expect(z).toBeLessThanOrEqual(p.z + p.d);
      }
    }
  });

  it('dry, it is nothing', () => {
    expect(streamSpots(spillway.stream.island, 0, flat)).toEqual([]);
  });

  it('follows the shower: in as it starts, full, drying at the end, gone once over (never stuck on)', () => {
    resetWaterLife();
    const sim = fresh();
    const s = new ShowerStream({ shower: () => sim.weather.shower() }, flat, () => true);
    s.update();
    expect(s.shown).toBeUndefined();
    expect(waterLifeCount('sheet')).toBe(0);
    sim.weather.showerFor('sluice');
    s.update();
    expect(s.shown?.k).toBe(0); // just started: it runs in
    sim.state.time += STREAM.fillSeconds;
    s.update();
    expect(s.shown?.k).toBe(1);
    expect(waterLifeCount('sheet')).toBe(spillway.stream.island.length - 1);
    sim.state.time += spillway.seconds - STREAM.fillSeconds - STREAM.drySeconds / 2;
    s.update();
    expect(s.shown!.k).toBeCloseTo(0.5, 2); // drying
    sim.state.time += STREAM.drySeconds;
    s.update();
    expect(s.shown).toBeUndefined();
    expect(waterLifeCount('sheet')).toBe(0);
    expect(waterLifeCount('foam')).toBe(0);
  });

  it('a save loaded after the shower shows no stream', () => {
    resetWaterLife();
    const sim = fresh();
    sim.weather.showerFor('sluice');
    sim.state.time += spillway.seconds + 5;
    const back = new Sim(JSON.parse(JSON.stringify(sim.state)));
    const s = new ShowerStream({ shower: () => back.weather.shower() }, flat, () => true);
    s.update();
    expect(s.shown).toBeUndefined();
    expect(waterLifeCount()).toBe(0);
  });
});
