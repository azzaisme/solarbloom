import { describe, expect, it } from 'vitest';
import { beaconEdge } from '../src/ui/BeaconEdge';

const p = (x: number, y: number, z = 10) => ({ x, y, z });
const card = { left: 20, right: 320, top: 20, bottom: 200 };
describe('waypoint under the objective card', () => {
  it('intersects a slanted beam at the card edge, including scaled HUDs', () => {
    for (const k of [.75, 1, 1.25, 1.5]) {
      expect(beaconEdge(p(180*k,240*k), p(140*k,80*k), {left:20*k,right:320*k,top:20*k,bottom:200*k})).toBeCloseTo(.5);
    }
  });
  it('uses a hidden foot and stays clear of the rounded corners', () => {
    expect(beaconEdge(p(21,130), p(0,60), card)).toBe(.08);
    expect(beaconEdge(p(319,130), p(0,60), card)).toBe(.92);
  });
  it('leaves a visible, behind-camera or off-axis waypoint alone', () => {
    expect(beaconEdge(p(90,350), p(90,230), card)).toBeUndefined();
    expect(beaconEdge(p(90,220,-1), p(90,100), card)).toBeUndefined();
    expect(beaconEdge(p(400,220), p(380,100), card)).toBeUndefined();
    expect(beaconEdge(p(90,10), p(90,-10), card)).toBeUndefined();
  });
});
