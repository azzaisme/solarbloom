import { assert,Client,record } from './support';
import type { StoryInput } from '../sim/story';
import type { Input } from '../sim/session';
import { abroad,unlock,mend } from './repairs';
import { PARK } from '../../src/core/Areas';
import { REGIONS } from '../../src/data/oldcity';
import { LAST_PAGE } from '../../src/data/journal';
import { MAINLAND } from '../../src/data/mainland';
import { DAY_SECONDS } from '../../src/data/time';
import { SCENES } from '../../src/data/scenes';
import { mainlandClosedAt } from '../../src/core/Mainland';

export function ending(){
  const g=abroad(),s=g.sim,c=new Client();
  for(const r of REGIONS){
    unlock(g,r.id);
    s.areas.clear(r.id,true);
    g.sv.keepers[r.keeper]={step:'settled'};
  }
  mend(g,PARK);
  for(const r of SCENES) {
    s.storyLog.dequeue(r.id);
    if(r.id!=='great-bloom'&&r.id!=='landmark-fern')s.storyLog.markPlayed(r.id);
  }
  // Walk away before Fern reaches the lawn. Her conversation must stay
  // available there without keeping the island from gathering here.
  s.storyLog.queue('landmark-fern',{keeper:'fern'});
  g.s.time=.874*DAY_SECONDS;
  g.changeLayer('g',8.5,9.5,Math.PI);
  g.sv.items=[];
  c.load(g);
  c.use();
  assert.match(JSON.stringify(c.page),/Heart Seed/);
  assert.match(JSON.stringify(c.page),/Star Lens/);
  assert.doesNotMatch(JSON.stringify(c.page),/Big Battery/);
  c.choose(/^Hand over/);
  assert.equal(c.read().sim.fountain.tier,4,'The two things in the story really are needed');
  g.sv.items=['heartSeed','starLens'];
  const first=c.load(g,'fern-tin');
  assert.equal(first.info.tier,4);
  assert.match(first.action.id,/fountain/);
  assert(!s.mainland.opened);
  c.use();
  assert.equal(c.page.id,'fountain');
  c.choose(/^Hand over/);
  const h=c.read();
  assert.equal(h.sim.fountain.tier,5);
  assert.equal(h.sim.fountain.landmarksAwake(),10);
  assert(h.sim.mainland.opened);
  assert(h.sim.journal.found(LAST_PAGE));
  assert(h.sim.storyLog.pending().some(scene=>scene.id==='great-bloom'));
  record('great-bloom',h.save());
  const start=c.act('story',{seconds:.1});
  assert.equal(start.id,'great-bloom');
  const skip:Input&StoryInput={seconds:.1,command:'skip'};
  c.act('story',skip);
  const done=c.read();
  assert.equal(done.sim.fountain.tier,5);
  assert(done.sim.storyLog.hasPlayed('great-bloom'));
  assert(done.sim.storyLog.pending().some(row=>row.id==='landmark-fern'));
  assert(!done.sim.storyLog.pending().some(row=>row.id==='great-bloom'));
  record('homecoming',done.save());
  const road=MAINLAND.causeway;
  assert(mainlandClosedAt(road.x0,road.z0));
  for(const [state,name] of [[g,'flooded-road'],[done,'raised-road']] as const){
    state.changeLayer('g',road.x0-.5,road.z0+.5,Math.PI*.5);
    const street=c.load(state,name);
    assert.equal(street.island.causeway.raised,name==='raised-road');
    assert(!street.island.causeway.waiting);
    assert.equal(street.pose.x,road.x0-.5);
    let turned=0;
    let spoke=0;
    for(let i=0;i<36;i++){
      const result=c.act('step',{dx:1,dz:0,seconds:.086});
      assert(result.pose.x<road.x0,'Stop at the gate');
      if(result.pose.facing<0)turned++;
      if(result.feedback?.text)spoke++;
    }
    assert(turned>0&&spoke===1,JSON.stringify({turned,spoke}));
  }
  console.log('Great Bloom • final delivery, journal, scene queue, skipping, causeway and the turn back passed');
}
