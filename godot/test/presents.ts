import { assert, Client, face, garden } from './support';
import { lodge } from './homestead';
import { REGIONS } from '../../src/data/oldcity';
import { GROUND_STYLES } from '../../src/data/ground';

const gifts=(e:any)=>e.events?.filter((a:any)=>a.kind==='garden.present')??[];
export function presents(){
  const c=new Client();
  const gate=REGIONS.find(r=>r.gate.needs.ability==='prune')!.gate.id;
  const g=lodge(4);
  for(const id of ['moss','tock','tally'])g.sv.keepers[id]={step:'request1'};
  c.load(g);
  const early=gifts(c.step());
  assert.equal(early[0].body.pieces.length,7);
  assert(!c.read().sv.decorGift,'Wait until Bloombot has pruned the first hedge');
  g.sv.opened.push(gate);
  c.load(g,'parcels');
  const news=gifts(c.step());
  assert.equal(news.length,1);
  assert.equal(news[0].body.pieces.length,8);
  assert.equal(c.read().sv.decorGift,'pot');
  assert(c.read().s.cozy?.unlocked?.includes('arbour'));
  c.act('build');
  c.choose('Gifts from the island');
  assert.equal(c.page.rows.length,8);
  assert(c.page.rows.every((r:any)=>r.badge==='New'&&!r.why));
  for(const [item,name] of [['Clock','Tock'],['Patterned rug','Tally'],['Little potted tree','Moss']])
    assert(c.page.rows[c.row(item)].info.includes('From '+name));
  c.choose('Armchair');
  c.act('place',{x:-5,z:-9});
  assert(c.read().gifts.fresh('decor:armchair'));
  c.act('place',{x:3.5,z:1.5});
  const after=c.read();
  assert(!after.gifts.fresh('decor:armchair'));
  assert(after.gifts.fresh('decor:pot'));
  c.load(after,'unwrapped');
  assert.equal(gifts(c.step()).length,0);
  c.act('build');
  c.choose('Gifts from the island');
  assert(c.page.rows[c.row('Armchair')].badge!=='New');
  assert(c.page.rows[c.row('Clock')].badge==='New');
  c.choose('Clock');
  c.act('place',{x:3.5,z:1.5});
  assert(c.read().gifts.fresh('decor:clock'),'Picking up an armchair is not placing a clock');
  c.act('putAway');
  c.load(after);
  c.act('build');
  c.choose('Gifts from the island');
  c.choose('Clock');
  c.act('place',{x:4.5,z:1.5});
  const clock=c.read();
  assert(!clock.gifts.fresh('decor:clock'));
  assert(clock.cozy.decorations().some(d=>d.kind==='clock'));
  c.load(clock,'ticktock');
  // Simulate a visit to each Keeper, with gifts from the earlier walks
  // already in the bag. One new piece should arrive, with its own note.
  for(const id of ['moss','tock','tally']){
    const d=garden(),k=d.sim.keepers.def(id);
    d.sv.tier=1;
    d.sim.areas.clear(k.region,true);
    d.sv.keepers[id]={step:'asleep'};
    d.gifts.check(true);
    d.sv.keepers[id]={step:'request1'};
    face(d,k);
    c.load(d,'gift-'+id);
    const parcels=gifts(c.step());
    assert.equal(parcels.length,1,id);
    assert.equal(parcels[0].body.pieces.length,1,id);
    assert.equal(parcels[0].body.pieces[0].from,k.name);
  }
  const h=garden(),v=h.sim.keepers.def('fern');
  h.sv.keepers[v.id]={step:'settled'};
  h.gifts.check(true);
  for(const id of ['mossy-lawn','clover-lawn']){
    assert(GROUND_STYLES.some(s=>s.id===id));
    assert(h.gifts.fresh(`ground:${id}`));
  }
  h.gifts.placed('ground:mossy-lawn');
  assert(!h.gifts.fresh('ground:mossy-lawn'));
  assert(h.gifts.fresh('ground:clover-lawn'));
  console.log('Gifts • first hedge, four rooms, three senders, new plot choices, lawns, placement and return visits passed');
}
