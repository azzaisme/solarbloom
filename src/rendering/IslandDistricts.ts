import type { TileData } from '../core/types';
import type { GeoSink, Sink } from './transitions/TransitionRenderer';
import type { MeshBuilder } from './ChunkRenderer';
import { grassGeo } from './Flora';

// Only replace existing solid obstacles. All terrain details below live in
// the non-solid chunk batch, outside building plots and the walking lanes.
export function repeater(b: Sink, t: TileData, y: number, live: boolean) {
  const x = t.x + 0.5, z = t.z + 0.5;
  const metal = live ? '#325763' : '#763e2b', trim = live ? '#f4b345' : '#ab6943';
  b.add('cylinder', metal, [x, y+0.17, z], [0.58,0.34,0.58]);
  b.add('cylinder', trim, [x, y+0.32, z], [0.61,0.07,0.61]);
  const height = live ? 1.65 : 0.65;
  b.add('cylinder', metal, [x, y+height/2+0.32, z], [0.095,height,0.095]);
  for (const side of [-1,1]) {
    const h = y + height + (side === 1 || live ? 0.24 : 0.01);
    b.add('box', trim, [x+side*0.18,h,z], [0.4,0.055,0.09]);
    for (let i=0;i<3;i++)
      b.add('cylinder', live ? '#dbf7ec' : '#8c7963', [x+side*0.31,h+0.06*i+0.05,z], [0.11,0.045,0.11]);
    // Loop of insulated cable hanging from the crossbar.
    for(let i=0;i<=9;i++){
      const k=i/9;
      b.add('sphere', '#463a37',[x+side*(0.03+0.28*k),h-0.18*Math.sin(Math.PI*k),z],[0.05,0.078,0.046]);
    }
  }
  if(live) b.add('sphere','#83ffff',[x,y+height+0.39,z],0.14,0.88);
}

export function districtDetail(b: MeshBuilder, fb: GeoSink, t: TileData, y: number, area: string, bloom: number) {
  if(t.blocked || t.ramp || t.occupantId || t.prop || t.laid || t.feature==='water') return;
  const {x,z,variant:v}=t;
  const u=x+0.5,w=z+0.5,alive=t.ground==='restored';
  if(area==='mastRow' && x>=12 && x<=24) {
    if(z===-27 || z===-24) {
      const side = z===-27 ? 1 : -1;
      const edge=w+side*0.34;
      b.add('box',alive?'#34505b':'#734333',[u,y+0.044,edge],[0.995,0.08,0.19]);
      for(let i=0;i<4;i++) b.add('box',alive?'#ffc34a':'#ac7953',[x+0.125+i*0.25,y+0.092,edge],[0.12,0.021,0.16]);
      b.add('box',alive?'#85fcff':'#413b38',[u,y+0.099,edge],[0.83,0.025,0.031],alive?0.7:0);
      for(let i=0;i<3;i++)
        fb.add(grassGeo(alive?bloom:0,v+i,2),x+0.19+i*0.31,y,w-side*0.05,v,1.65);
    }
  }
}
