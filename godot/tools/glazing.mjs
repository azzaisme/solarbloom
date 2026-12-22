// Cut the side glazing from the checked-in greenhouse before Godot imports
// it. Doorways and domes keep the original sculpt, UVs and surface normals.
// Each convex triangle is clipped against the six planes of the sash. The
// outside pieces remain part of the wall. The inside becomes empty space.
import {strict as assert} from 'node:assert';
const pad=n=>(n+3)&~3;

function subtract(points,bounds){
  if(bounds.some(([axis,sign,d])=>points.every(v=>sign*v[axis]<=d)))return [points];
  const keep=[];
  for(const [axis,sign,d] of bounds){
    const outside=[],inside=[];
    let a=points.at(-1);
    let da=a[axis]*sign-d;
    for(const b of points){
      const db=b[axis]*sign-d;
      if(da*db<0){
        const cut=a.map((v,i)=>v+(b[i]-v)*(da/(da-db)));
        cut[axis]=d*sign;
        inside.push(cut);
        outside.push(cut);
      }
      if(db>=0)inside.push(b);
      if(db<=0)outside.push(b);
      a=b;
      da=db;
    }
    if(outside.length>=3)keep.push(outside);
    if(inside.length<3)break;
    points=inside;
  }
  return keep;
}

function planes({hinge:[x,z],along:[u,v],out:[nx,nz],width},vent){
  const reach=width-.012;
  const ends=[[x+.006*u-.956*nx,vent.y0+.006,z+.006*v-.956*nz],
              [x+u*reach+.241*nx,vent.y0+vent.height-.006,z+v*reach+.241*nz]];
  return [0,1,2].flatMap(i=>[[i,1,Math.min(ends[0][i],ends[1][i])],[i,-1,-Math.max(ends[0][i],ends[1][i])]]);
}

function complete(header,views){
  let cursor=0;
  const chunks=[];
  for(const [i,bytes] of views.entries()){
    const view=header.bufferViews[i];
    view.byteOffset=cursor;
    view.byteLength=bytes.length;
    cursor+=pad(bytes.length);
    chunks.push(bytes,Buffer.alloc(pad(bytes.length)-bytes.length));
  }
  header.buffers[0].byteLength=cursor;
  const json=Buffer.from(JSON.stringify(header));
  const head=Buffer.alloc(20);
  head.write('glTF');
  head.writeUInt32LE(2,4);
  head.writeUInt32LE(28+pad(json.length)+cursor,8);
  head.writeUInt32LE(pad(json.length),12);
  head.write('JSON',16);
  const binary=Buffer.alloc(8);
  binary.writeUInt32LE(cursor);
  binary.write('BIN',4);
  return Buffer.concat([head,json,Buffer.alloc(pad(json.length)-json.length,32),binary,...chunks]);
}

export function openWindows(glb,vent){
  const tail=20+glb.readUInt32LE(12);
  const h=JSON.parse(glb.subarray(20,tail).toString());
  const data=glb.subarray(tail+8);
  const buffers=h.bufferViews.map(({byteOffset=0,byteLength})=>data.subarray(byteOffset,byteOffset+byteLength));
  const mesh=h.meshes[0].primitives[0];
  // The source is an indexed, unskinned mesh. Check its layout
  // here so an art change can never quietly corrupt the desktop build.
  const {POSITION,NORMAL,TEXCOORD_0}=mesh.attributes;
  const ids=[POSITION,NORMAL,TEXCOORD_0,mesh.indices];
  const access=ids.map(i=>h.accessors[i]);
  assert.equal(h.meshes.length,1);
  assert.equal(h.meshes[0].primitives.length,1);
  assert.equal(Object.keys(mesh.attributes).length,3);
  assert.deepEqual(access.map(a=>a.componentType),[5126,5126,5126,5123]);
  assert(access.every(a=>!a.byteOffset&&!h.bufferViews[a.bufferView].byteStride));
  const [pos,norm,uv,index]=access.map((a,i)=>{
    const b=buffers[a.bufferView];
    const ArrayType=i===3?Uint16Array:Float32Array;
    return new ArrayType(b.buffer,b.byteOffset,b.byteLength/ArrayType.BYTES_PER_ELEMENT);
  });
  const initial=Array.from({length:pos.length/3},(_,i)=>[...pos.subarray(i*3,i*3+3),...norm.subarray(i*3,i*3+3),uv[i*2],uv[i*2+1]]);
  const [xyz,axes,coords,faces]=[[],[],[],[]];
  const used=new Map();
  function submit(p){
    if(used.has(p))return used.get(p);
    const id=xyz.length/3;
    used.set(p,id);
    xyz.push(p[0],p[1],p[2]);
    const length=Math.hypot(p[3],p[4],p[5])||1;
    axes.push(p[3]/length,p[4]/length,p[5]/length);
    coords.push(p[6],p[7]);
    return id;
  }
  const masks=vent.panels.map(o=>planes(o,vent));
  for(let i=0;i<index.length;i+=3){
    const tri=[initial[index[i]],initial[index[i+1]],initial[index[i+2]]];
    let pieces=[tri];
    if(tri.some(p=>p[1]>vent.y0)&&tri.some(p=>p[1]<vent.y0+vent.height))
      for(const m of masks)pieces=pieces.flatMap(r=>subtract(r,m));
    for(const r of pieces)for(let j=1;j+1<r.length;j++){
      const a=r[0],b=r[j],c=r[j+1];
      const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],ac=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      if(Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0])<1e-10)continue;
      faces.push(submit(a),submit(b),submit(c));
    }
  }
  assert(xyz.length/3<65536&&xyz.length!==pos.length);
  for(const [i,source] of [xyz,axes,coords,faces].entries()){
    const accessor=access[i];
    const width=[3,3,2,1][i];
    accessor.count=source.length/width;
    if(accessor.min||accessor.max){
      const lo=Array(width).fill(Infinity),hi=lo.map(()=>-Infinity);
      source.forEach((x,j)=>{const n=j%width;lo[n]=Math.min(lo[n],x);hi[n]=Math.max(hi[n],x);});
      accessor.min=lo;
      accessor.max=hi;
    }
    buffers[accessor.bufferView]=Buffer.from((i===3?Uint16Array:Float32Array).from(source).buffer);
  }
  return complete(h,buffers);
}
