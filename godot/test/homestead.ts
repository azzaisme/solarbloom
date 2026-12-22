import { assert, garden, face, Client } from './support';
import { HOUSE, PARK_SET, KEEPSAKES } from '../../src/data/oldcity';
import { PARK } from '../../src/core/Areas';
import { DAY_SECONDS } from '../../src/data/time';
import { MEAL_IDS, RECIPES } from '../../src/data/cooking';

export function lodge(level:number,inside=true){
  const g=garden();
  g.sv.tier=1;
  g.sv.house=level;
  g.sim.areas.clear(PARK,true);
  g.sim.house.sync();
  g.sim.journal.readNote('shed');
  if(inside){
    const h=g.sim.house;
    const [x,z]=h.doorInside();
    g.changeLayer(h.layerId,x+.5,z-.5,Math.PI);
  }else face(g,{x:3,z:4},{x:3,z:5});
  return g;
}

export function homestead(){
  const c=new Client();
  const g=lodge(0,false);
  g.sv.pack={scrap:8,timber:10};
  c.load(g,'delivering');
  c.use();
  assert.equal(c.page.id,'house');
  c.choose('Bring what I have');
  const part=c.read();
  assert.deepEqual(part.sv.houseDelivered,{scrap:8,timber:10});
  assert(!part.sim.house.hasInside());
  part.sv.pack={scrap:7};
  c.load(part);
  c.use();
  const raised=c.choose('Bring what I have');
  assert.equal(raised.island.home.level,1);
  assert(!c.read().sv.houseDelivered);
  for(const target of HOUSE){
    const l=lodge(target.level,false);
    const [x,z]=PARK_SET.shed.door;
    face(l,{x,z:z-1},{x,z});
    c.load(l,'home-'+target.level);
    const arrived=c.use();
    assert.equal(arrived.pose.roofId,'house');
    assert.equal(arrived.island.home.room,target.room);
    const inner=c.read();
    assert(inner.sim.house.isInside(inner.layer));
    const [dx,dz]=inner.sim.house.doorInside();
    face(inner,{x:dx,z:dz},{x:dx,z:dz-1});
    c.load(inner);
    assert.equal(c.use().pose.roofId,'g');
    if(l.sim.house.next()){
      const next=l.sim.house.next()!;
      l.sv.pack={...next.delivery};
      face(l,{x:3,z:4},{x:3,z:5});
      c.load(l);c.use();
      c.choose('Bring what I have');
      assert.equal(c.read().sv.house,next.level);
    }
  }
  const top=lodge(4,false);
  c.load(top);
  c.act('field');
  const outside=c.choose('Go home');
  assert.equal(outside.pose.x,PARK_SET.shed.door[0]+.5);
  console.log('House • part delivery, all four improvements, doors both ways, go home passed');
}
export function rooms(){
  const g=lodge(4),c=new Client();
  const h=g.sim.house;
  g.sv.items=KEEPSAKES.map(k=>k.id);
  g.sv.pack={food:3,honey:1,apple:1,lemon:1};
  g.sv.basket={sweetcorn:2,pumpkin:1,tomato:2,lettuce:1,potato:2,radish:1};
  const kitchen=h.furniture().find(p=>p.id==='stove')!;
  face(g,kitchen,{x:0,z:1});
  c.load(g,'kitchen');
  c.use();
  assert.equal(c.page.id,'kitchen');
  for(const id of MEAL_IDS) {
    c.choose(RECIPES[id].name);
    c.choose(/^Cook /);
    const done=c.read();
    assert.equal(done.sim.inventory.count(id),1);
    assert(c.page.rows.some((r:any)=>r.name.startsWith('Cook ')&&r.why));
    c.act('back');
  }
  const dinner=c.read();
  assert.equal(dinner.sim.inventory.count('apple'),1);
  assert.equal(dinner.sim.inventory.count('lemon'),0);
  const aim=(id:string)=>face(g,h.furniture().find(f=>f.id===id)!);
  aim('radio');c.load(g,'radio');c.use();
  assert.equal(c.act('cozy',{on:true}).info.cozy,true);
  assert.equal(c.act('real',{on:true}).info.real,true);
  assert.equal(c.act('cozy',{on:false}).info.cozy,false);
  assert.equal(c.act('real',{on:false}).info.real,false);
  assert.equal(c.page.id,'weather');
  aim('fireplace');c.load(g,'hearth');
  assert.equal(c.use().info.sleeping.kind,'fire');
  assert(!c.act('stand').info.sleeping);
  aim('shelf');c.load(g,'gifts');c.use();
  assert.equal(c.page.rows.length,KEEPSAKES.length);
  const bed=h.furniture().find(f=>f.id==='bed')!;
  face(g,bed,{x:bed.x-1,z:bed.z});
  c.load(g);
  assert(c.data.action.refused);
  g.s.time=DAY_SECONDS*.708;
  c.load(g,'goodnight');
  const day=g.sim.clock.gameDay();
  const awake=c.use();
  assert.equal(awake.info.day,day+1);
  assert.equal(awake.info.charge,1);
  assert(!awake.info.night);
  const before=c.read();
  assert.equal(before.sim.time,g.sim.time,'No farm or decay tick overnight');
  c.act('pulse');
  assert.equal(c.data.native.data.id,'furniture:bed');
  const proposal=c.act('preview',{x:10,z:3,turn:1});
  assert.equal(proposal.preview.points[0].w,2);
  const at=[9,3];
  c.act('place',{x:at[0],z:at[1],turn:1});
  assert.equal(c.read().sim.house.furnitureAt(9,3)?.id,'bed');
  const dressed=lodge(4);
  const kinds=['curtains','wallclock','mirror','hangingplant','picture','stringlights','wallshelf','pennant'];
  dressed.sv.decorMade=kinds;
  for(const kind of kinds){
    let hung=false;
    for(const side of ['n','w','e','s'] as const){
      for(let i=0;i<12&&!hung;i++){
        const x=side==='e'?11:side==='w'?0:i;
        const z=side==='n'?0:side==='s'?11:i;
        hung=!dressed.cozy.hang(kind,{x,z,side,roofId:dressed.layer,high:false});
      }
    }
    assert(hung,'Room to hang '+kind);
  }
  const decorated=c.load(dressed,'decorated');
  assert.equal(decorated.island.home.hung.length,kinds.length);
  console.log('Rooms • cooking, missing ingredients, keepsakes, weather, sitting, dawn, rotated bed passed');
}
