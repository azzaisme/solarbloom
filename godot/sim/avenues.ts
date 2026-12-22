import { FRIENDSHIP } from '../../src/data/keepers';
import type { TileData } from '../../src/core/types';
import type { Sim } from '../../src/gameplay/Sim';
import { islandPatch } from '../../src/core/IslandRelief';

// A furrow and its water reading use the same address. A player's own
// equipment, paved path or plot can take over a bed and later leave it bare.
const seedRows=[-55,-53,-50,-46,-44,-41];
const nursery=[-12,-6,-2,3];
function furrow(x:number,z:number) {
  return seedRows.includes(z)&&x>=3&&x<=22&&x!==10&&x!==11;
}
function frame(x:number,z:number) {
  return nursery.includes(z)&&x>=-55&&x<=-38&&x%5!==0;
}
const irrigation:[number,number][]=[];
for(const z of seedRows)for(let x=3;x<=22;x++)if(furrow(x,z))irrigation.push([x,z]);
for(const z of nursery)for(let x=-55;x<=-38;x++)if(frame(x,z))irrigation.push([x,z]);
export function channels(sim:Sim){
  const fed:[number,number,boolean][]=[];
  for(const [x,z] of irrigation){
    const t=sim.grid.get('g',x,z);
    if(t&&t.ground==='restored'&&sim.water.isWatered(t))fed.push([x,z,hasTomatoes(sim,t)]);
  }
  return fed;
}

function hasTomatoes(sim:Sim,t:TileData){
  return furrow(t.x,t.z)&&!t.laid&&sim.gather.canGather(t)&&
    verge(t,sim.areas.map.areaOfCell(t.x,t.z),false)==='Furrow'&&!sim.trees.hasTree(t);
}
export function shareTomato(sim:Sim,t:TileData){
  return hasTomatoes(sim,t)&&sim.water.isWatered(t)&&sim.keepers.carrying('tomato')<FRIENDSHIP.basketMax;
}

// The original walking lanes are the source of truth. Only the atlas
// knows about the shape of the island. Animated pieces are local to a cell.
export function verge(t:TileData,area:string,tree:boolean){
  if(t.blocked||t.ramp||t.prop||t.feature==='water')return;
  const {x,z}=t;
  const u=x+.5,w=z+.5;
  if(area==='mastRow'&&x>=12&&x<=24&&(z===-27||z===-24))return 'Signal';
  if(area==='terraces'&&furrow(x,z))return 'Furrow';
  if(area==='glasshouse'&&frame(x,z))return 'Nursery';
  if(area==='elderGrove'){
    if(x>=-21&&x<=-17&&(z===7||z===8))return 'Grove bridge';
    if((x===-19||x===-18)&&[3,6,9,12].includes(z))return 'Grove path';
    if(islandPatch(x,z)?.lane||t.feature==='road')return;
    if(!tree&&z>=-2&&z<=3&&Math.abs(u+19-1.2*Math.sin(z*.76))<=.8)return 'Grove steps';
    if(tree)return 'Roots';
    if(Math.abs(x+19)<=4&&Math.abs(z-7)<=5||t.variant%3===0)return 'Woodland';
  }
  if(t.feature!=='paving')return;
  const r=Math.hypot(u-65,w-5);
  if(area==='clockPlaza'&&r>=3.8&&r<=5.5)return 'Clock face';
  if(area==='spireHeights'&&(x===-54||x===-46)&&z>=-72&&z<=-59)return 'Sun rail';
  if(area==='observatory'){
    const d=Math.hypot(u-61,w+65);
    if(d>4.9&&d<6.2&&Math.abs(u-61)>1.5&&Math.abs(w+65)>1)return 'Moon flowers';
    if(d>2&&d<4.6)return 'Star chart';
  }
}
