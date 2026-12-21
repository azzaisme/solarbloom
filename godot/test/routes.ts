import {assert,Client,face,garden,type Session} from './support';
import {abroad,mend} from './repairs';
import {REGIONS} from '../../src/data/oldcity';
import {launches} from '../sim/journeys';
import {PARK} from '../../src/core/Areas';

function stand(g:Session,t:[number,number],by:[number,number]){
  face(g,{x:t[0],z:t[1]},{x:by[0],z:by[1]});
}
export const approaches:Record<string,[number,number,number,number,string?]>={
  mastRow:[7,-1,7,0],oldMarket:[16,7,15,7],elderGrove:[-1,7,0,7],
  saltwind:[-2,36,-1,36],cistern:[40,32,40,31,'oldMarket'],
  clockPlaza:[48,7,47,7,'oldMarket'],terraces:[8,-33,8,-32,'mastRow'],
  glasshouse:[-33,0,-32,0,'elderGrove'],observatory:[32,-48,31,-48,'terraces'],
  spireHeights:[-24,-33,-24,-32,'elderGrove']
};
function entry(id:string){
  const g=abroad();
  const [x,z,ax,az,from]=approaches[id];
  if(from)g.sim.gates.openRegion(from);
  stand(g,[x,z],[ax,az]);
  return g;
}
function land(c:Client,x:number,z:number){
  const start=c.data.journey;
  assert(start?.kind,JSON.stringify(c.data.action)+' '+JSON.stringify(c.data.feedback));
  const live=c.act('step',{dx:1,dz:0,seconds:.23});
  assert(live.journey.u>0 && live.journey.u<1);
  assert.equal(live.pose.x,start.x);
  c.act('use',{held:40});
  assert.equal(c.data.journey.id,start.id,'No interrupt');
  for(let i=0;i<20;i++){
    const now=c.step();
    if(now.journey)continue;
    assert.equal(now.pose.x,x+.5,start.id+' x');
    assert.equal(now.pose.z,z+.5,start.id+' z');
    assert.equal(c.read().p.x,now.pose.x);
    return;
  }
  assert.fail('Never landed '+start.id);
}
export function gates(){
  const c=new Client();
  c.load(garden(),'first-morning');
  for(const r of REGIONS){
    const id=r.id;
    const g=entry(id);
    const gate=r.gate;
    const label='gate:'+gate.id;
    if(gate.kind==='hedge'){
      const shut=c.load(g,'roots-'+id);
      assert.equal(shut.action?.id,label,id);
      assert(shut.action.refused);
      c.use();assert(!c.read().sim.gates.isOpen(gate.id));
      mend(g,id==='saltwind'?id:PARK);
    }
    const side=c.load(g,'gate-'+id);
    assert.equal(side.action?.id,label,id+' '+JSON.stringify(side.action));
    assert(!side.action.refused,id+' '+side.action.refused);
    if(gate.kind==='hedge'){
      c.act('use',{held:.1});
      assert(!c.read().sim.gates.isOpen(gate.id));
    }
    if(id==='terraces'||id==='observatory'||id==='cistern'){
      const low=entry(id);
      low.sv.abilities=[];
      assert(c.load(low).action.refused,id);
      c.use();
      assert(!c.read().sim.gates.isOpen(gate.id));
      c.load(g);
    }
    if(id==='glasshouse'){
      const low=entry(id);
      low.sv.pack.timber=7;
      assert(c.load(low).action.refused);
      c.use();
      assert.equal(c.read().sv.pack.timber,7);
      c.load(g);
    }
    const done=c.use();
    assert(done.island.gates.includes(gate.id),id);
    assert(done.events.some((e:any)=>e.kind==='gate.opened'&&e.body.region===id),id);
    if(id==='observatory')land(c,33,-48);
    if(id==='cistern')land(c,40,35);
    if(id==='terraces')land(c,8,-33);
    if(id==='spireHeights')land(c,-24,-33);
    const back=c.read();
    assert(back.sim.gates.isOpen(gate.id));
    assert(back.sim.areas.fog(id)!=='hidden');
    assert(back.walker.fits('g',gate.cells[0][0]+.5,gate.cells[0][1]+.5),'Passable '+id);
    if(id==='glasshouse'){
      for(const item of ['timber','copper','gears'] as const)
        assert.equal(back.sv.pack[item],g.sv.pack[item]!-gate.needs.repair![item]!);
    }
    c.load(back,'open-'+id);
    if(id==='observatory'){
      stand(back,[32,-48],[33,-48]);
      back.sim.charge.use('sprint',100000);
      assert(back.sim.charge.empty);
      assert.equal(c.load(back,'perch-back').action?.id,'return:perch');
      c.use();land(c,31,-48);
    }
    console.log('Crossed',id);
  }
}

export function routes(){
  const c=new Client();
  const g=abroad();
  for(const id of ['oldMarket','cistern'])g.sim.gates.openRegion(id);
  const coast=launches.find(o=>o.x===22)!;
  const way:[string,[number,number],[number,number],[number,number],boolean?][]=[
    ['jetty-sandbar',[8,48],[8,49],[8,54]],
    ['sandbar-jetty',[8,54],[8,53],[8,48],true],
    ['cliff-pier',[coast.x,coast.z],[coast.x,coast.z+1],[22,53]],
    ['pier-sandbar',[21,54],[20,54],[10,55],true],
    ['climb:boathouseRoof',[-6,25],[-6,26],[-6,26]],
    ['climb:marketRoof',[30,19],[30,20],[30,20]],
    ['climb:marketRoofTop',[32,21],[33,21],[33,21]],
    ['down:marketRoofTop',[33,21],[32,21],[32,21],true],
    ['down:marketRoof',[31,20],[31,19],[31,19],true]
  ];
  for(const [id,by,t,destination,back] of way){
    g.sv.research={done:[],running:[],levels:{},analysed:[]};
    g.sim.charge.recharge(200);
    stand(g,t,by);
    if(!back){
      const info=c.load(g);
      assert.equal(info.action?.id,'trip:'+id,id+' '+JSON.stringify(info.action));
      assert(info.action.refused,id+' needs research');
      assert(!c.use().journey);
      if(id.startsWith('climb:'))assert(!g.walker.stepOk('g',...by,...t),'Requires climbing');
      if(id.startsWith('climb:marketRoof')){
        const route=g.walker.pathOrNearest('g',g.p.x,g.p.z,(x,z)=>x===t[0]&&z===t[1],{x:t[0],z:t[1]},200);
        assert(!route.reached,'The trail led through the side of the roof');
      }
    }else g.sim.charge.use('sprint',100000);
    g.sv.research.done=['rb-climb2','rb-glide2','rb-hover2'];
    const info=c.load(g,'travel-'+id.replace(':','-'));
    assert.equal(info.action?.id,'trip:'+id,id+' '+JSON.stringify(info.action));
    assert(!info.action.refused,id+' '+info.action.refused);
    c.use();
    const home=c.read();
    assert.deepEqual(home.here,{x:by[0],z:by[1]});
    const cost=g.sim.charge.share-home.sim.charge.share;
    const due=back?0:g.sim.charge.cost(c.data.journey.kind)/g.sim.charge.max;
    assert(Math.abs(cost-due)<.00001,'Pay once '+id+' '+cost+' expected '+due);
    land(c,...destination);
    console.log('Journey',id);
  }
}
