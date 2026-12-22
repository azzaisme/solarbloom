import { mkdirSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Session, type Input, type Point } from '../sim/session';
import { solarRequest } from '../sim/main';
import type { MachineData, MachineType } from '../../src/core/types';

export { assert, Session };
const out=process.argv[2];
export function record(id:string,text:string) {
  if(!out||out==='-') return;
  mkdirSync(out,{recursive:true});
  writeFileSync(out+'/'+id+'.json',text);
}

export function garden(){
  const g=new Session();
  g.intro();
  return g;
}
export function face(g:Session,t:Point,by?:Point) {
  for(const p of by?[by]:[{x:t.x,z:t.z+1},{x:t.x+1,z:t.z},{x:t.x,z:t.z-1},{x:t.x-1,z:t.z}]){
    if(!g.walker.fits(g.layer,p.x+.5,p.z+.5))continue;
    Object.assign(g.pose,{x:p.x+.5,z:p.z+.5,facing:Math.atan2(t.x-p.x,t.z-p.z)});
    if(g.front.x===t.x&&g.front.z===t.z){g.refreshRegion();return;}
  }
  throw Error('Cannot face '+t.x+','+t.z);
}
export function put(g:Session,type:MachineType,x:number,z:number,size=1){
  const m:MachineData={id:g.sim.newId('m'),type,roofId:g.layer,x,z,size,boostUntil:0,timer:0,charge:0};
  g.s.machines.push(m);
  for(const t of g.sim.grid.footprint(g.layer,x,z,size)){
    assert(t&&!t.occupantId,'Occupied test cell '+x+', '+z);
    t.occupantId=m.id;
  }
  g.sim.grid.indexMachine(m);
  return m;
}

// Test the same marshalled objects that arrive in Godot, including shapes,
// labels, disabled reasons and stale menu versions.
type Result=Record<string,any>;
export class Client {
  data:Result={};
  act(op:string,more:Input={}){
    const value=JSON.parse(solarRequest(JSON.stringify({op,...more})));
    assert(!value.error,value.error+' '+value.stack);
    Object.assign(this.data,value);
    return value;
  }
  load(g:Session,name?:string) {
    const save=g.save();
    if(name)record(name,save);
    return this.act('load',{save});
  }
  use(){
    return this.act('use',{held:8});
  }
  read(){
    return Session.read(this.act('save').text);
  }
  step(count=1,seconds=.25) {
    let out:Result={};
    for(let i=0;i<count;i++)out=this.act('step',{seconds});
    return out;
  }
  get page(){
    assert(this.data.menu,'Expected a page. Last action was '+JSON.stringify(this.data.action));
    return this.data.menu;
  }
  row(name:string|RegExp){
    return this.page.rows.findIndex((r:Result)=>typeof name==='string'?r.name===name:name.test(r.name));
  }
  choose(name:string|RegExp|number){
    const row=typeof name==='number'?name:this.row(name);
    assert(row>=0&&row<this.page.rows.length,'Missing '+String(name)+' on '+this.page.id+' '+this.page.rows.map((r:Result)=>r.name));
    const r=this.page.rows[row];
    assert(r.button&&!r.why,'Cannot activate '+r.name+' '+r.why);
    return this.act('pick',{row,version:this.page.version});
  }
}
