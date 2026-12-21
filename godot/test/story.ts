import { garden, Client, face, assert } from './support';
import { ATLAS_YARD, FERN_FRAME, SCENES } from '../../src/data/scenes';
import { ALL_KEEPERS } from '../../src/data/scenesMain';
import type { StoryInput } from '../sim/story';
import type { Input } from '../sim/session';

export function story(){
  const c=new Client();
  const g=garden();
  const k=g.sim.keepers;
  const p=k.def('tide');
  g.sv.tier=1;
  g.sim.areas.clear('saltwind',true);
  g.sv.pack={scrap:5};
  face(g,p);
  const tick=(args:Input&StoryInput={})=>c.act('story',{seconds:.24,...args});
  const go=()=>{for(let i=0;i<4;i++)tick();return tick({command:'advance'});};
  c.load(g,'sleeping-tide');
  assert.equal(tick().id,'tide-asleep');
  assert.equal(tick({command:'abort'}).active,false);
  c.load(c.read());
  assert.equal(tick().id,'tide-asleep');
  tick({command:'skip'});
  assert(c.read().sim.storyLog.hasPlayed('tide-asleep'));
  c.act('pulse',{x:p.x,z:p.z});
  c.step(5);
  c.use();
  const morning=c.read();
  assert(morning.sim.storyLog.pending().some(s=>s.id==='meet-tide'));
  c.load(morning,'meet-tide');
  c.act('field');
  assert(!tick().active,'No scene behind a menu');
  c.act('close');
  assert.equal(tick().id,'meet-tide');
  let a=tick();
  for(let j=0;j<5;j++)a=tick();
  assert(a.view.text.includes('Five ')&&!a.view.text.includes('{gift}'));
  for(let j=0;j<17&&a.view.kind!=='reply';j++)a=go();
  assert.equal(a.view.kind,'reply');
  assert.equal(tick({command:'choose',row:1}).view.kind,'reply','Ignore a stray press');
  tick();tick();tick();
  const pick=tick({command:'choose',row:0});
  assert(pick.commands.some((v:any)=>v.kind==='act'&&v.gestures[0].name==='sit'));
  let finish;
  for(let j=0;j<22;j++){
    a=go();
    if(!a.active){finish=a;break;}
  }
  assert(finish?.commands.some((v:any)=>v.kind==='end'&&v.lesson));
  const save=c.read(),m=save.sim.storyLog;
  assert.equal(m.reply('meet-tide','sea'),'sit');
  assert(m.hasPlayed('meet-tide'));
  c.load(save);
  const replay=tick({command:'replay',id:'meet-tide'});
  assert(replay.replay);
  tick({command:'skip'});
  assert.deepEqual(c.read().s.story,save.s.story,'Memory unchanged');
  console.log('Story • walk up, abort, save, wake, material, choose, lesson, replay passed');
}

// Visit every script through the same replay and beat API as the journal.
// This covers dynamic casting, on-screen words, voice IDs and all cues.
// A separate test above checks that play actually queues the scenes.
export function repertoire(){
  const g=garden(),c=new Client();
  for(const id of ALL_KEEPERS){
    g.sv.keepers[id]={step:'settled'};
    g.sim.areas.clear(g.sim.keepers.def(id).region,true);
  }
  const roster=SCENES.filter(s=>!s.intro);
  for(const s of roster){
    g.sim.storyLog.queue(s.id,{gift:'bolts',guide:'tide'});
    g.sim.storyLog.markPlayed(s.id);
    g.sim.storyLog.dequeue(s.id);
  }
  const loaded=c.load(g,'memories');
  const {block,bench}=ATLAS_YARD;
  for(const [x,z] of [[FERN_FRAME.x,FERN_FRAME.z],[block.x,block.z],[bench.x,bench.z0],[bench.x,bench.z1]]){
    assert(!g.walker.walkable('g',x,z),'Walked through a story fixture at '+[x,z]);
  }
  const {places}=loaded.island;
  assert(places.open&&places.fruit&&places.dial&&places.lamps&&places.page&&!places.read);
  const updated=c.read();
  updated.sim.gates.openRegion('cistern');
  const p={x:Math.floor(places.basinPage.x),z:Math.floor(places.basinPage.z)};
  face(updated,p);
  c.load(updated,'before-the-page');
  assert.equal(c.data.action.id,'page:p-cistern-1');
  const after=c.use().island.places;
  assert(after.read&&!after.page,'Reading the page should put out the light this frame');
  c.load(c.read(),'read-the-page');
  c.load(g);
  let beats=0;
  const moves=new Set(),cues=new Set(),voices=new Set();
  for(const s of roster){
    const tick=(input:Input&StoryInput)=>c.act('story',{seconds:.25,motion:true,...input});
    let a=tick({command:'replay',id:s.id});
    assert.equal(a.id,s.id);
    for(let j=0;j<127&&a.active;j++){
      for(const v of a.commands){
        if(v.kind==='act')for(const q of v.gestures)moves.add(q.name);
        if(v.kind==='cue')cues.add(v.cue);
        if(v.kind==='voice')voices.add(v.id);
      }
      assert(!a.view.text?.includes('{gift}'),s.id);
      beats++;
      a=tick({command:j%2?'advance':''});
    }
    assert(!a.active,'Stuck in '+s.id);
  }
  assert.equal(roster.length,51);
  assert(cues.has('bee-in')&&cues.has('causeway'));
  assert(voices.has('V31')&&voices.has('V29'));
  assert(moves.has('climbPost')&&moves.has('heave'));
  console.log('Repertoire • '+roster.length+' scenes, '+beats+' beats and transitions, '+moves.size+' gestures, '+cues.size+' cues, '+voices.size+' recordings');
}
