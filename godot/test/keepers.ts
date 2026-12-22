import { assert, Client, garden, face } from './support';
import { ALL_KEEPERS } from '../../src/data/scenesMain';
import { FRIENDSHIP } from '../../src/data/keepers';
import { KEEPSAKES } from '../../src/data/oldcity';
import { MATERIALS } from '../../src/data/salvage';
import { MEAL_IDS } from '../../src/data/cooking';

function beside(id:string){
  const g=garden();
  const d=g.sim.keepers.def(id);
  g.sv.tier=1;
  g.sim.areas.clear(d.region,true);
  g.sv.keepers[id]={step:'settled'};
  face(g,d);
  return g;
}
export function friends(){
  const c=new Client();
  for(const id of ALL_KEEPERS){
    const who=beside(id);
    who.sv.basket={tomato:4};
    const d=who.sim.keepers.def(id);
    const a=c.load(who,id+'-gift');
    assert.equal(a.action?.id,'keeper:'+id);
    c.use();
    assert.equal(c.page.id,'keeper');
    const chat=c.choose('Chat');
    assert(chat.events.some((e:any)=>e.kind==='keeper.said'));
    assert.equal(c.read().sv.basket!.tomato,4,'Chat keeps the meal');
    for(let n=1;n<=FRIENDSHIP.giftsToFriend;n++){
      c.use();
      c.choose(/^Give .* 1 /);
      const updated=c.read();
      assert.equal(updated.sv.basket!.tomato,4-n);
      assert.equal(updated.sim.keepers.hearts(id),n);
      assert(!updated.sim.keepers.giftFor(id),'Wait until tomorrow');
      if(n===FRIENDSHIP.giftsToFriend){
        assert(updated.sim.keepers.isFriend(id));
        assert.equal(updated.sim.keepers.benchFriend(d.region),id);
        assert(updated.sv.items?.includes(KEEPSAKES.find(k=>k.region===d.region)!.id));
        assert(updated.sim.storyLog.pending().some(p=>p.id==='friends-'+id));
        c.load(updated,id+'-friends');
      }else{
        updated.s.time+=FRIENDSHIP.giftEverySeconds+1;
        c.load(updated);
      }
    }
  }
  const tide=beside('tide');
  tide.s.tidePhoto={introPending:true,misses:0};
  c.load(tide);
  c.use();
  assert.equal(c.choose('Take our first picture').native.id,'lesson');
  c.use();
  assert.equal(c.choose('Show me your sketches').native.id,'study');
  assert.equal(c.page.id,'keeper');
  const p=garden();
  p.sv.tier=1;
  p.sim.areas.clear('saltwind',true);
  p.sv.keepers.tide={step:'request1'};
  const d=p.sim.keepers.def('tide');
  const [first,count]=Object.entries(d.request1)[0];
  face(p,d);
  p.sv.pack={[first]:1};
  c.load(p,'tide-supplies');
  c.use();
  c.choose('Bring what I have');
  const remaining=c.read();
  assert.equal((remaining.sim.keepers.wants('tide') as Record<string,number>)?.[first]??0,count-1);
  remaining.sv.pack={...remaining.sim.keepers.wants('tide')};
  c.load(remaining);
  c.use();
  c.choose('Bring what I have');
  assert.notEqual(c.read().sim.keepers.step('tide'),'request1');
  console.log('Friends • all ten Keepsakes, daily gift limits, chat, photo invitation and requests passed');
}

export function market(){
  const c=new Client();
  const g=beside('tally');
  g.sv.pack={scrap:11,food:4,pie:4};
  c.load(g);
  c.use();
  assert.equal(c.row('Trade with Tally'),-1);
  g.sv.rewards=['trade'];
  c.load(g,'counter');
  c.use();
  c.choose('Trade with Tally');
  assert.equal(c.row(MATERIALS.pie.name),-1);
  c.choose(MATERIALS.scrap.name);
  assert.equal(c.row(MATERIALS.steel.name),-1);
  for(const m of MEAL_IDS)assert.equal(c.row(MATERIALS[m].name),-1);
  const version=c.page.version;
  const row=c.row(MATERIALS.clay.name);
  assert(row>=0);
  c.choose(row);
  c.act('pick',{row,version});
  assert.equal(c.read().sv.pack.clay,1);
  c.choose(row);c.choose(row);
  const done=c.read();
  assert.equal(done.sv.pack.scrap,2);
  assert.equal(done.sv.pack.clay,3);
  assert(c.page.rows[row].why);
  console.log('Market • trade unlocked, stock, meals, stale choices and limits passed');
}
