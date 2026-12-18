import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brokenGlass, CLOCK_FACE, CLOCK_KEEPER, clockGlassBroken, dialTime, fallenGlass, handBearing, handTurn, LOCK_OPEN_DEG, lockLeafAngle, lockOpenFor, lockOpens, STOPPED_CLOCK } from '../src/rendering/LandmarkPose';
import { KEEPERS } from '../src/data/oldcity';

/** the node names in a model file (the JSON chunk of a GLB) */
function glbNodes(file: string): { name: string; translation?: number[]; rotation?: number[] }[] {
  const b = readFileSync(file);
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8')).nodes;
}

describe('the Clock Tower stands at twenty past four until it wakes', () => {
  it('asleep, the faces read 4:20 whatever the game clock says', () => {
    for (const [h, m] of [[0, 0], [10, 10], [16, 20], [23, 59]]) {
      const t = dialTime(0, h, m);
      expect(t.minutes).toBeCloseTo(20);
      expect(t.hours).toBeCloseTo(4 + 20 / 60);
    }
    expect(STOPPED_CLOCK).toEqual({ hour: 4, minute: 20 });
  });

  it('asleep, the minute hand points at the 4 and the hour hand a third of the way from 4 to 5', () => {
    const t = dialTime(0, 12, 0);
    expect(handBearing(true, t)).toBeCloseTo(120); // 20 minutes
    expect(handBearing(false, t)).toBeCloseTo(130); // 4 h 20
    // not the ten past ten the model is built at (a turn of 0 leaves a hand where it was built)
    expect(handTurn(true, t)).toBeCloseTo(-60);
    expect(handTurn(false, t)).toBeCloseTo(-185);
  });

  it('the model is built at ten past ten, which the turns are measured from', () => {
    const built = { hours: 10 + 10 / 60, minutes: 10 };
    expect(handTurn(true, built)).toBeCloseTo(0);
    expect(handTurn(false, built) % 360).toBeCloseTo(0);
  });

  it('awake, the faces show the game clock', () => {
    const t = dialTime(1, 15, 45);
    expect(t.minutes).toBeCloseTo(45);
    expect(t.hours).toBeCloseTo(3.75);
    expect(handBearing(true, t)).toBeCloseTo(270);
    expect(handBearing(false, t)).toBeCloseTo(112.5);
  });

  it('as it wakes the hands run forward from 4:20, never back', () => {
    // 3:00 is before 4:20 on the dial, so the hands go the long way round
    let last = STOPPED_CLOCK.hour * 60 + STOPPED_CLOCK.minute;
    let travelled = 0;
    for (let i = 1; i <= 20; i++) {
      const t = dialTime(i / 20, 3, 0);
      const total = t.hours * 60;
      const step = (total - last + 720) % 720;
      expect(step).toBeLessThan(360);
      travelled += step;
      last = total;
    }
    expect(travelled).toBeCloseTo(720 - 80);
    expect(dialTime(1, 3, 0).hours).toBeCloseTo(3);
  });

  it('the clock-tower model has an hour and a minute hand on each face', () => {
    const names = glbNodes('assets/raw/models/final/clock-tower.glb').map((n) => n.name);
    for (const side of ['front', 'right', 'back', 'left']) {
      expect(names).toContain('hour_' + side);
      expect(names).toContain('minute_' + side);
    }
  });
});

describe('the Sea Lock opens when it wakes and stays open', () => {
  it('the doors are open exactly when the lock is awake', () => {
    expect(lockOpenFor('dormant')).toBe(0);
    expect(lockOpenFor('ready')).toBe(0);
    expect(lockOpenFor('awake')).toBe(1);
  });

  it('a reload keeps them open: the pose comes from the state alone, with no memory of the swing', () => {
    // Game sets a cleared area's landmark 'awake' on load; the doors' pose is a function of that state
    const loaded = lockOpenFor('awake');
    expect(lockLeafAngle('left', loaded)).toBe(-LOCK_OPEN_DEG);
    expect(lockLeafAngle('right', loaded)).toBe(LOCK_OPEN_DEG);
  });

  it('shut doors are untouched, and the two swing as a mirrored pair', () => {
    expect(lockLeafAngle('left', 0)).toBeCloseTo(0);
    expect(lockLeafAngle('right', 0)).toBeCloseTo(0);
    for (const k of [0.25, 0.5, 1]) expect(lockLeafAngle('left', k)).toBeCloseTo(-lockLeafAngle('right', k));
    expect(lockLeafAngle('right', 2)).toBe(LOCK_OPEN_DEG);
    expect(LOCK_OPEN_DEG).toBeGreaterThan(60);
    expect(LOCK_OPEN_DEG).toBeLessThanOrEqual(90);
  });

  it('only the Sea Lock opens (the park lock is a basin that fills)', () => {
    expect(lockOpens('sealock')).toBe(true);
    expect(lockOpens('lock')).toBe(false);
    expect(lockOpens('clock')).toBe(false);
  });

  it('the lock-gate model has two doors hinged at the piers, unrotated, and a winding gear', () => {
    const nodes = glbNodes('assets/raw/models/final/lock-gate.glb');
    const left = nodes.find((n) => n.name === 'leaf_left')!;
    const right = nodes.find((n) => n.name === 'leaf_right')!;
    expect(left.translation![0]).toBeCloseTo(-0.66);
    expect(right.translation![0]).toBeCloseTo(0.66);
    expect(left.rotation).toBeUndefined();
    expect(right.rotation).toBeUndefined();
    expect(nodes.some((n) => n.name === 'gear')).toBe(true);
  });
});

/** how far out each hand of the clock-tower model reaches from the tower's middle, along its face's normal */
function handReach(): number {
  const b = readFileSync('assets/raw/models/final/clock-tower.glb');
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  let far = 0;
  for (const n of j.nodes) {
    if (!/^(hour|minute)_/.test(n.name)) continue;
    const t: number[] = n.translation;
    for (const p of j.meshes[n.mesh].primitives) {
      const a = j.accessors[p.attributes.POSITION];
      for (const k of [0, 2]) far = Math.max(far, Math.abs(t[k] + a.max[k]), Math.abs(t[k] + a.min[k]));
    }
  }
  return far;
}

describe('the Clock Tower glass is smashed until Tock has the Glass to mend it', () => {
  it('the clock belongs to Tock, who asks for Glass first', () => {
    expect(CLOCK_KEEPER).toBe('tock');
    const tock = KEEPERS.find((k) => k.id === CLOCK_KEEPER)!;
    expect(tock.request1.glass).toBeGreaterThan(0);
  });

  it('broken while Tock sleeps or waits for the Glass; mended once it is given, and always once the tower wakes', () => {
    for (const state of ['dormant', 'ready'] as const) {
      expect(clockGlassBroken(undefined, state)).toBe(true);
      expect(clockGlassBroken('asleep', state)).toBe(true);
      expect(clockGlassBroken('request1', state)).toBe(true);
      expect(clockGlassBroken('request2', state)).toBe(false);
      expect(clockGlassBroken('landmark', state)).toBe(false);
      expect(clockGlassBroken('settled', state)).toBe(false);
    }
    for (const step of [undefined, 'asleep', 'request1', 'settled'] as const) expect(clockGlassBroken(step, 'awake')).toBe(false);
  });

  it('every face has jagged pieces left in its rim round a hole, with cracks, and each face breaks its own way', () => {
    const faces = [0, 1, 2, 3].map(brokenGlass);
    for (const g of faces) {
      expect(g.shards.length).toBeGreaterThanOrEqual(7 * 4); // most of the 11 pieces, four triangles each
      expect(g.shards.length).toBeLessThan(11 * 4); // and at least one gone
      expect(g.cracks.length).toBeGreaterThan(10);
      for (const t of g.shards) {
        expect(t).toHaveLength(3);
        for (const [u, v] of t) {
          const r = Math.hypot(u, v);
          expect(r).toBeLessThanOrEqual(CLOCK_FACE.ringRadius + 1e-9); // inside the gold ring
          expect(r).toBeGreaterThanOrEqual(0.1); // the middle is gone
        }
      }
    }
    expect(JSON.stringify(faces[0])).not.toBe(JSON.stringify(faces[1]));
    expect(JSON.stringify(brokenGlass(2))).toBe(JSON.stringify(faces[2])); // the same on every load
  });

  it('the glass stands in front of the hands, and the cracks on the glass', () => {
    const reach = handReach();
    expect(reach).toBeGreaterThan(0.85);
    expect(CLOCK_FACE.glassOut).toBeGreaterThan(reach);
    expect(CLOCK_FACE.crackOut).toBeGreaterThan(CLOCK_FACE.glassOut);
    expect(CLOCK_FACE.crackOut - reach).toBeLessThan(0.03); // still sitting in the rim, not floating off the face
  });

  it('bits of glass lie on the ground off the plinth, most in front of the front face', () => {
    const bits = fallenGlass();
    expect(bits.length).toBeGreaterThanOrEqual(25);
    let front = 0;
    for (const t of bits) {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
      const cz = (t[0][1] + t[1][1] + t[2][1]) / 3;
      expect(Math.max(Math.abs(cx), Math.abs(cz))).toBeGreaterThan(1.0);
      if (cz > 1.0) front++;
    }
    expect(front).toBeGreaterThan(bits.length / 2 - 1);
  });
});
