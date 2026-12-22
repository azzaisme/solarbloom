// Small stereo textures for rain, the fire grate and a distant thunderclap.
// Bake at build time to keep synthesis out of the player's frame budget.
import { writeFileSync } from 'node:fs';

const hz=22050, tau=2*Math.PI;
let seed=132405816;
const roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

function wave(file,seconds,emit,loop=true){
  const n=hz*seconds, raw=Buffer.alloc(44+4*n);
  raw.write('RIFF');raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);
  raw.writeUInt32LE(16,16);raw.writeUInt16LE(1,20);raw.writeUInt16LE(2,22);
  raw.writeUInt32LE(hz,24);raw.writeUInt32LE(4*hz,28);
  raw.writeUInt16LE(4,32);raw.writeUInt16LE(16,34);
  raw.write('data',36);raw.writeUInt32LE(4*n,40);
  const signal=[new Float64Array(n),new Float64Array(n)];
  const add=(i,x,pan)=>{if(i>=n&&!loop)return;signal[0][i%n]+=x*Math.sqrt(1-pan);signal[1][i%n]+=x*Math.sqrt(pan);};
  emit(n,add);
  let peak=.001;
  for(const channel of signal)for(const x of channel)peak=Math.max(peak,Math.abs(x));
  for(let i=0;i<n;i++){
    const envelope=loop?1:Math.min(1,i/427,(n-i)/8013);
    for(let j=0;j<2;j++)raw.writeInt16LE(Math.round(25800*envelope*signal[j][i]/peak),44+4*i+2*j);
  }
  writeFileSync('art/island/'+file+'.wav',raw);
}

function noise(n,add,amp,speed,tone=.4){
  for(const pan of [.08,.68,.43,.96]){
    let low=0,sub=0;
    const start=(n*roll())|0;
    for(let i=0;i<n;i++){
      low+=(roll()-.5-low)*speed;
      sub+=(low-sub)*speed*.16;
      const t=i/hz;
      const strength=amp(t)*(1+.12*Math.sin(.73*t+pan*9.21));
      add((start+i)%n,(low-sub*tone)*strength,pan);
    }
  }
}

export function foley(){
  wave('shower',11,(n,add)=>{
    noise(n,add,()=>.152,.529,.987);
    // Close drops on leaves and the high ring of the occasional hollow pot.
    for(let i=0;i<3791;i++){
      const hit=Math.floor(roll()*n),pan=roll(),loud=Math.pow(roll(),2);
      const pitch=tau*(500+roll()*2610)/hz;
      const release=.006+.013*roll();
      for(let k=0;k<1536;k++){
        const rate=k/hz;
        add(hit+k,Math.exp(-rate/release)*loud*((roll()-.5)*.36+.073*Math.sin(pitch*k*(1.+1.8*rate))),pan);
      }
    }
  });
  wave('hearth',9,(n,add)=>{
    noise(n,add,()=>.48,.038);
    for(let i=0;i<126;i++){
      const hit=Math.floor(roll()*n),pan=.21+.58*roll(),loud=.1+roll()*.84;
      const release=.002+.013*roll();
      for(let k=0;k<1550;k++)add(hit+k,Math.exp(-k/(release*hz))*loud*((roll()-.5)*.71+.19*Math.cos(.089*k)),pan);
    }
  });
  wave('thunder',6,(n,add)=>{
    for(let i=0;i<27;i++){
      const hit=Math.floor(n*Math.pow(roll(),2)*.779),pan=roll(),loud=1-hit/n;
      let low=0,sub=0;
      const delay=roll()*.46;
      for(let j=0;j<1.34*hz;j++){
        low+=(roll()-.5-low)*(.129-.11*(hit/n));
        sub+=(low-sub)*(.026+delay*.017);
        const t=j/hz;
        add(hit+j,(sub+.061*low)*loud*Math.exp(-3.7*t)*Math.min(1,t/.042),pan);
      }
    }
  },false);
  // Footfalls in fresh snow. Each step has a heel and a much softer
  // toe, each made of short, differently pitched ice fractures.
  for(let v=1;v<=4;v++){
    wave('crunch-'+v,1,(n,add)=>{
      for(let k=0;k<461;k++){
        const start=Math.floor(hz*((k%3?.019:.132)+roll()**2*.092));
        const pan=.22+.55*roll(), life=54+roll()**2*511;
        const pitch=tau*(131+roll()**2*2386)/hz;
        const power=roll()**2*(k%3?1:.57);
        let low=0;
        for(let j=0;j<life*4;j++){
          low+=(roll()-.5-low)*.29;
          add(j+start,power*Math.exp(-j/life)*Math.min(1,j/27)*(low+.037*Math.sin(pitch*j)),pan);
        }
      }
    },false);
  }
  wave('wade',1,(n,add)=>{
    for(let i=0;i<114;i++){
      const hit=roll()**2*.272,pan=roll(),freq=tau*(182+roll()**2*1824)/hz;
      for(let j=0;j<4831;j++)add(Math.floor(hit*hz)+j,(.26-hit)*Math.exp(-j/587)*Math.sin(freq*j*(1+j/6901)),pan);
    }
  },false);
}
