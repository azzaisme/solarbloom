import { FAUNA, FAUNA_INFO, faunaGoal } from '../../src/gameplay/Ecosystem';
import { catSpots, hash01, idHash, localSlots, parkCheer, pickTile, supersIn, tilesIn, visitorSlots, wanderStop } from '../../src/rendering/FaunaPlan';
import { WORKS } from '../../src/data/works';
import { TUNING } from '../../src/data/tuning';
import { GROUND } from '../../src/core/GameState';
import type { Session, Point, Row } from './session';
import { dist, line, section } from './session';

type Type=keyof typeof TUNING.ecosystem.caps.high;
type Colony={type:Type; key:string; home:Point; stops:Point[]; water?:boolean; lift?:number; rot?:number; coat?:number};

export function populations(g:Session):Row[] {
  const eco=g.sim.ecosystem;
  return [section('Returning to the island'),...FAUNA.map(id=>{
    const {name,line:note}=FAUNA_INFO[id];
    const {have,need,label}=faunaGoal(id,eco.bio);
    if(eco.has(id))return line(name,note,{badge:'Back'});
    return line(name,label,{badge:have+' / '+need,bar:Math.min(1,have/need)});
  })];
}

export function habitats(g:Session) {
  const s=g.sim, eco=s.ecosystem,grid=s.grid;
  const cx=Math.floor(g.p.x),cz=Math.floor(g.p.z);
  const rect={x0:cx-11,x1:cx+11,z0:cz-11,z1:cz+11};
  const night=s.clock.isNight(),fog=s.weather.effects().fogFinds;
  const cap=TUNING.ecosystem.caps.high,count:Partial<Record<Type,number>>={};
  const places:Colony[]=[];
  const active=eco.unlocked();
  const out={active,places,night,fog,park:s.progression.parkStage()};
  if(!g.ground)return out;
  const frozen=s.seasons.snowCover()>.04;
  const visit=(type:Type,key:string,home:Point,extra:Partial<Colony>={})=>{
    if((count[type]??0)>=cap[type] || dist(home,g.p)>13.5)return;
    if(type==='cats'&&!s.cat.known)return;
    if(extra.water){
      const t=grid.peek(GROUND,Math.floor(home.x),Math.floor(home.z));
      if(!t||!s.water.covered(t))return;
    } else if(!extra.lift && type!=='cats'&&!g.walker.fits(GROUND,home.x,home.z))return;
    const stop:Point[]=[];
    const flight=['mistMoths','butterflies','fireflies'].includes(type);
    const still=type==='cats'||flight||extra.lift;
    const size=type==='robots'?3.17:type==='koi'?1.57:1.64;
    const valid=(x:number,z:number)=>{
      const t=grid.peek(GROUND,x,z);
      if(!t||t.occupantId||t.blocked||t.ground!=='restored')return false;
      if(extra.water)return t.feature==='water'&&s.water.covered(t);
      return t.feature!=='water';
    };
    if(!still)for(let i=0;i<5;i++){
      const p=wanderStop(s.state.seed,idHash(key),i,home,size,valid);
      const steps=Math.ceil(dist(p,home)*5);
      if(steps<2)continue;
      // Wander out and back. Test the whole path so a rabbit can't hop
      // through a repaired fence or over a channel to another lawn.
      let path=true;
      for(let j=1;j<=steps;j++){
        const x=home.x+(p.x-home.x)*j/steps,z=home.z+(p.z-home.z)*j/steps;
        if(!valid(Math.floor(x),Math.floor(z))||(!extra.water&&!g.walker.fits(GROUND,x,z))){path=false;break;}
      }
      if(path)stop.push(p);
    }
    places.push({type,key,home,stops:stop,...extra});
    count[type]=(count[type]??0)+1;
  };
  // Locals and plot visitors keep their own home. A garden chosen by the
  // player takes precedence over an equally close stretch of wild ground.
  const cheer=parkCheer(s);
  for(const c of cheer.sparrow)visit('groundBirds',c.key,c.home,{lift:c.lift,rot:c.rot});
  for(const c of cheer.rabbits)visit('rabbits',c.key,c.home);
  if(night)for(const c of cheer.moths)visit('mistMoths',c.key,c.home,{lift:c.lift});
  for(const c of visitorSlots(s,rect))visit(c.kind,c.key,c.home,{water:c.water});
  for(const c of catSpots(s,rect,cap.cats))visit('cats','nap:'+c.machineId,{x:c.x,z:c.z},{rot:c.rot,coat:c.coat});
  for(const c of localSlots(s,rect)){
    visit(c.species,c.key,c.home,{water:c.water});
  }
  if(eco.has('robots')){
    const around=supersIn(s,rect).map(({id,x,z,size})=>({id,x,z,size}));
    for(const work of WORKS){
      if(s.works.running(work.region)&&dist(work,g.p)<15.)around.push({id:work.region,x:work.x,z:work.z,size:1});
    }
    for(const m of around)for(let i=0;i<2;i++){
      const p={x:m.x+m.size/2,z:m.z+m.size/2};
      const key='works:'+m.id+':'+i;
      const seat=wanderStop(s.state.seed,idHash(key),7,p,m.size+.9,(x,z)=>{
        const t=grid.peek(GROUND,x,z);
        return !!t&&!t.blocked&&!t.occupantId&&t.feature!=='water'&&t.ground==='restored';
      });
      if(dist(seat,p)>.2)visit('robots',key,seat);
    }
  }
  const beds=tilesIn(s,rect,t=>!t.blocked&&!t.occupantId&&(fog||t.ground==='restored'),350,12);
  for(const t of beds){
    const x=t.x,z=t.z;
    const at={x:x+.5,z:z+.5};
    const key=x+':'+z;
    const park=x>=0&&x<16&&z>=0&&z<16;
    const water=t.feature==='water';
    if(fog && !water && pickTile(x,z,14,7))visit('mistMoths','fog:'+key,at,{lift:.488});
    if(t.ground!=='restored')continue;
    if(water) {
      // The park pond already owns a persistent school that follows its
      // water level and spring. Don't layer a second school on top.
      if(!park&&eco.has('koi')&&s.water.covered(t)&&pickTile(x,z,11,3))visit('koi','pond:'+key,at,{water:true});
      continue;
    }
    const stage=s.water.bloomShown(t);
    if(!frozen&&night&&stage>=3&&pickTile(x,z,13,4))visit('fireflies','firefly:'+key,at,{lift:.362});
    if(!frozen&&!night&&stage>=2&&eco.has('butterflies')&&!park&&pickTile(x,z,21,4))visit('butterflies','visit:'+key,at,{lift:.394});
    if(!night&&stage>=2&&eco.has('birds')&&(t.feature??'lawn')==='lawn'&&pickTile(x,z,12,5))
      visit('groundBirds','bird:'+key,at,{rot:hash01(s.state.seed,x,z)*360});
  }
  return out;
}
