import { CAT_REWARD_NAMES } from '../../src/gameplay/LuckyCatSystem';
import { TUNING } from '../../src/data/tuning';
import { type CatAnchor } from '../../src/data/templates';
import type { Offer } from './interact';
import { button, line, section, type Session, type Row } from './session';

type Sight = {seen:string[]; view:number[]};

// Only the view of the player is relevant here. A photo preview or a
// portrait camera must never give away a hiding place.
export class Eyes {
  private watching='';
  private view:number[]=[];
  private identified=new Set<string>();
  constructor(readonly g:Session) {
    g.sim.cat.anchorView=a=>this.classify(a);
  }
  tick(sight?:Sight) {
    if(!sight)return;
    const read=sight.seen.join('/');
    if(read!==this.watching) {
      this.g.refresh=true;
      this.identified=new Set(sight.seen);
      this.watching=read;
    }
    this.view=sight.view;
  }
  classify(a:CatAnchor):'offscreen'|'visible'|'covered' {
    const g=this.g;
    if(!this.view.length||a.roofId!==g.layer)return 'offscreen';
    const [x,,z]=a.pos;
    if(Math.hypot(x-g.p.x,z-g.p.z)>TUNING.cat.inViewTiles)return 'offscreen';
    const [cx,cy,cz,dx,dy,dz,rx,rz,ux,uy,uz,h,w]=this.view;
    const xx=x-cx, yy=g.sim.grid.groundOffset(a.roofId,Math.floor(x),Math.floor(z))-2.4+.21-cy, zz=z-cz;
    const d=dx*xx+dy*yy+dz*zz;
    if(d<=.061)return 'offscreen';
    const u=.5+.5*(rx*xx+rz*zz)/(w*d);
    const v=.5-.5*(ux*xx+uy*yy+uz*zz)/(h*d);
    if(u<.034||u>.966||v<.049||v>.951)return 'offscreen';
    if((u<.28&&v<.252)||(u>.786&&v<.151)||v>.83)return 'covered';
    return 'visible';
  }
  offer(add:Offer) {
    const g=this.g, cats=g.sim.cat;
    for(const spot of cats.spots()){
      if(!cats.known&&!this.identified.has(spot.id))continue;
      const a=cats.anchor(spot.anchorId);
      if(!a||a.roofId!==g.layer)continue;
      const [x,,z]=a.pos,dx=x-g.p.x,dz=z-g.p.z,distance=Math.hypot(dx,dz);
      if(distance>1.85)continue;
      if(distance>.56&&Math.sin(g.p.facing)*dx+Math.cos(g.p.facing)*dz<.325*distance)continue;
      add('cat','cat:'+spot.id,'Say hello',cats.known?'Lucky Cat':'',()=>{
        const result=cats.claim(spot.id);
        if(result) {
          const title=CAT_REWARD_NAMES[result.type];
          g.say(title+'   ·   '+result.summary.replace(/[\u2600-\u27ff\ufe0f\ud800-\udfff]/g,'').trim(),5.5);
          g.refreshWorld=true;
        }
      },{x:Math.floor(x),z:Math.floor(z),distance});
    }
  }
  snapshot(){
    const cats=this.g.sim.cat;
    const spots=cats.spots().flatMap(spot=>{
      const a=cats.anchor(spot.anchorId);
      if(!a)return [];
      const [x,,z]=a.pos;
      return [{id:spot.id,layer:a.roofId,x,z,turn:a.rotY,variant:spot.variant??'standard',hinted:cats.hinted(spot)}];
    });
    return {spots,known:cats.known};
  }
}

export type {Sight};

function visits(g:Session){
  const all=g.sim.cat.discoveries();
  const rows:Row[]=[section('Little gifts')];
  for(const [key,name] of Object.entries(CAT_REWARD_NAMES)){
    const count=all.rewards[key as keyof typeof all.rewards]??0;
    if(count>0)rows.push(line(name,undefined,{badge:'× '+count}));
  }
  const found=rows.length-1;
  const total=Object.keys(CAT_REWARD_NAMES).length;
  rows.push(line('Kinds of gift',undefined,{badge:found+' / '+total,bar:found/total}),section('Favourite hiding places'));
  const log=g.s.cat.log??[];
  const places=new Map<string,number>();
  for(const entry of log){
    const a=g.sim.cat.anchor(entry.anchorId);
    const name=a?.hint??'in the gardens';
    places.set(name,(places.get(name)??0)+1);
  }
  for(const [name,count] of places)rows.push(line(name.charAt(0).toUpperCase()+name.slice(1),undefined,{badge:'× '+count}));
  for(const row of all.byType)if(row.cats>0)rows.push(line(row.name,row.nooks+' hiding places   ·   '+row.kinds+' kinds of gift',{badge:'× '+row.cats}));
  rows.push(section('The last few visitors'));
  for(const item of log.slice(-6).reverse()){
    const variant=item.variant==='rainbow'?'Rainbow':item.variant==='golden'?'Golden':'Ivory';
    rows.push(line(variant+' cat   ·   '+CAT_REWARD_NAMES[item.reward],g.sim.cat.anchor(item.anchorId)?.hint));
  }
  g.show({id:'lucky',name:'Lucky cats',info:all.found===1?'One little cat. I wonder if it’ll come back.':all.found+' visits so far. Look for tiny paw prints.',rows});
}

export const catEntry=(g:Session)=>g.sim.cat.known?[button('Lucky cats','Gifts and hiding places',()=>visits(g))]:[];
