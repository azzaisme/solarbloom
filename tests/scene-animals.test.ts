// #981: the animals a Keeper names are really there. Tally's three butterflies land one by one as Tally counts,
// a pair of swallows lands at the tram stop, and a bumblebee comes on Pylon's "bees!" (the staging, not the drawing:
// the e2e checks they are in the shot).
import { describe, expect, it } from 'vitest';
import { SCENES } from '../src/data/scenes';
import { StoryPerformer } from '../src/app/StoryPerformer';
import type { StoryActors } from '../src/app/StoryActors';
import type { Act, SceneDef } from '../src/story/SceneTypes';

const scene = (id: string) => SCENES.find((s) => s.id === id) as SceneDef;
/** the animals each step brings, in order (an act's or a line's), as "step: kind xN" */
const animals = (s: SceneDef) =>
  s.steps.flatMap((st) => {
    const act: Act | undefined = st.kind === 'act' ? st.act : st.kind === 'say' ? st.act : undefined;
    const v = act?.visitor;
    return v ? [`${st.id}: ${v.kind} x${v.count ?? 1}`] : [];
  });
const said = (s: SceneDef, id: string) => {
  const st = s.steps.find((x) => x.id === id);
  return st?.kind === 'say' ? st.text : '';
};

describe('#981 the animals in the Keepers\' lines are staged', () => {
  it('Tally counts the butterflies that have landed: two at "two butterflies", a third before "Three!"', () => {
    const s = scene('patch-tally');
    expect(animals(s)).toEqual(['flutter: butterfly x1', 'count: butterfly x1', 'butterfly: butterfly x1']);
    const order = s.steps.map((st) => st.id);
    expect(order.indexOf('count')).toBeLessThan(order.indexOf('butterfly'));
    expect(order.indexOf('butterfly')).toBeLessThan(order.indexOf('hall'));
    expect(said(s, 'count')).toBe('One butterfly. Two. Hold still, you... two butterflies.');
    expect(said(s, 'hall').startsWith('Three!')).toBe(true);
    // they stay on through the lines after (the beat ends as each lands), long enough to be there at "Three!"
    for (const st of s.steps) {
      const v = st.kind === 'act' ? st.act.visitor : st.kind === 'say' ? st.act?.visitor : undefined;
      if (v) expect(v.beat, st.id).toBe('arrive');
      if (v) expect(v.seconds, st.id).toBeGreaterThanOrEqual(20);
    }
  });

  it('a pair of robins lands, apart, before Pylon says "robins", and Bloombot points at them', () => {
    const s = scene('patch-pylon');
    expect(animals(s)).toEqual(['landing: songbird x1', 'landing-2: songbird x1']);
    const order = s.steps.map((st) => st.id);
    expect(order.indexOf('landing')).toBeLessThan(order.indexOf('robins'));
    const point = s.steps.find((st) => st.id === 'robins');
    expect(point?.kind === 'act' && point.act.gestures?.[0]).toEqual({ name: 'point', at: { spot: 'visitors' } });
  });

  it('the "bees!" callback brings a bumblebee as Pylon says it', () => {
    const meet = scene('meet-pylon');
    const later = meet.steps.flatMap((st) => (st.kind === 'reply' ? st.choices : [])).find((c) => c.later?.text.endsWith('bees!'))?.later;
    expect(later?.scene).toBe('patch-pylon');
    expect(later?.act?.visitor).toMatchObject({ kind: 'bumblebee', beat: 'arrive' });
  });

  it("a Keeper's line can bring an animal (it comes to Bloombot); Bloombot's can too", () => {
    const actors = { play: () => 0.5, perform: () => 1, begin() {}, end() {}, stop() {}, speak() {} } as unknown as StoryActors;
    const came: string[] = [];
    const p = new StoryPerformer(actors, () => undefined, undefined, (v) => (came.push(`${v.kind} ${v.count ?? 1} ${v.beat ?? 'stay'}`), 2.4));
    expect(p.perform('pylon', { gestures: [{ name: 'look', at: { spot: 'visitors' } }], visitor: { kind: 'bumblebee', perch: 'landOn', seconds: 14, beat: 'arrive' } })).toBe(2.4);
    expect(p.perform('bloombot', { visitor: { kind: 'songbird', perch: 'perchNear', seconds: 30, count: 2, beat: 'arrive' } })).toBe(2.4);
    expect(came).toEqual(['bumblebee 1 arrive', 'songbird 2 arrive']);
  });
});
