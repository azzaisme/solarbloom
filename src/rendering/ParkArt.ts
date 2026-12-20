import { PALETTE, islandTones as T } from './Palette';
import { bevelBox } from './Props';
import { Buf, hex, plate, scaleC, tube, type TreeGeo, type V } from './TreeGen';

const { wood, stone, metal } = PALETTE;
const brass = T.sand22;
const tau = 2 * Math.PI;

function board(b: Buf, p: V, size: V, colour: string, rot?: V, chip?: number) {
  bevelBox(b, p, [size[0]/2, size[1]/2, size[2]/2], .012, hex(colour), { rot, chip, chipD: .024 });
}

function pipe(b: Buf, pts: V[], radius: number, tone: string, sides = 8) {
  const c = hex(tone);
  tube(b, pts, pts.map(() => radius), sides, pts.map((_, i) => scaleC(c, i ? 1 : .72)), pts.map(() => 0));
}

// A dismantled potting shed. The open bay lines up with the player's future front door.
function shed(b: Buf) {
  const planks = [T.oak21, T.oak25, T.oak17, T.oak24, T.oak14];
  const tiles = [T.clay24, T.clay27, T.clay22, T.clay32, T.clay36];
  for (const s of [-1, 1]) {
    for (const z of [-1.29, 1.29]) {
      board(b, [1.29*s,.59,z], [.135,1.18,.135], wood.post);
      board(b, [1.29*s,.1,z], [.2,.2,.2], stone.shadow);
    }
    // Siding and the triangular end walls under the ridge.
    for (let j=0; j<14; j++) {
      const z=(j-6.5)*.18;
      const h=1.66-Math.abs(z)*.4;
      board(b, [s*1.294,h/2,z], [.064,h,.177], planks[(j+3)%5]);
      if (j<9 || s<0) board(b, [z,.565,s*1.294], [.176,1.13,.07], planks[j%5]);
    }
    board(b,[s*1.34,.19,0],[.07,.11,2.6],wood.deep);
    board(b,[0,1.09,s*1.31],[2.77,.15,.13],wood.post);
    board(b,[0,1.36,s*.72],[2.92,.081,1.6],wood.deep,[s*22,0,0]);
    for (let row=0;row<5;row++) {
      const z=.15+row*.29;
      for(let i=0;i<11;i++) {
        if(s===1 && ((row===4 && i===8) || (row===3 && i===7))) continue;
        const k=(row*17+i*7)%13;
        board(b,[(i-5)*.266,1.74-z*.403+k*.001,s*z],
          [.264,.065,.36+(k%4)*.014],tiles[k%5],[s*(25+k%3),0,(k%3)-1], k%4);
      }
    }
    pipe(b,[[-1.47,1.11,s*1.46],[1.47,1.11,s*1.46]],.048,metal.rust);
  }
  for(let i=0;i<10;i++) pipe(b,[[-1.46+i*.29,1.74,0],[-1.19+i*.29,1.74,0]],.073,tiles[i%5],12);
  // A cracked transom, sill and two boards nailed across the panes.
  board(b,[-.48,.64,1.34],[1.06,.55,.05],T.lagoon1);
  for(const x of [-1,-.48,.04]) board(b,[x,.64,1.38],[.052,.64,.07],wood.light);
  for(const y of [.34,.64,.94]) board(b,[-.48,y,1.38],[1.1,.052,.08],wood.light);
  board(b,[-.48,.29,1.4],[1.23,.08,.18],wood.trunk);
  for(const [x,h,angle] of [[-.47,.61,16],[-.75,.57,-38]]) {
    board(b,[x,h,x<-.5?1.48:1.434],[x<-.5?.7:1.22,.115,.04],T.oak31,[0,0,angle]);
    for (const s of [-1,1]) {
      const d=s*(x<-.5?.28:.52);
      plate(b,[x+d*Math.cos(angle*tau/360),h+d*Math.sin(angle*tau/360),x<-.5?1.502:1.456],.016,[0,0,1],hex(metal.dark),0);
    }
  }
  board(b,[.31,.55,1.32],[.115,1.1,.13],wood.deep);
  for(let j=0;j<4;j++) board(b,[.41+j*.123,.45,1.17-j*.04],[.124,.89,.06],j%2?T.lagoon3:T.lagoon1,[0,18,-4]);
  board(b,[.7,.07,1.31],[1.06,.13,.34],stone.mid);
  pipe(b,[[1.32,1.12,1.46],[1.4,.99,1.39],[1.4,.18,1.39],[1.4,.13,1.49]],.041,T.clay21);
  for (const y of [.29,.9]) board(b,[1.397,y,1.39],[.108,.05,.108],brass);
  // Dormant sun collector on the ridge.
  for (const [y,r,tone] of [[1.69,.16,metal.iron],[1.89,.19,brass],[2.005,.055,metal.rust]] as const)
    pipe(b,[[-.86,y,-.36],[-.86,y+.105,-.36]],r,tone,16);
  pipe(b,[[-.86,1.58,-.36],[-.86,1.93,-.36]],.126,T.lagoon1,16);
}

function bench(b: Buf, broken: boolean) {
  const seat = broken ? .16 : .215;
  for (let j=0;j<4;j++) {
    if (broken && j===2) continue;
    board(b,[0,seat,(j-1.5)*.072],[.9,.04,.068],broken?T.oak22:j%2?T.oak35:T.oak31);
  }
  for(let j=0;j<3;j++)
    board(b,[0,seat+.09+j*.077,-.154-j*.012],[.9,.073,.037],broken?T.oak21:T.oak31,[-9,0,broken&&j===2?5:0]);
  for(const x of [-.36,.36]) {
    for(const s of [-1,1]) {
      const z=s*.125;
      pipe(b,[[x,.012,z],[x,.07,z*.68],[x,seat-.02,z*.77]],.023,T.lagoon1);
      board(b,[x,.014,z],[.077,.028,.076],metal.dark);
    }
    pipe(b,[[x,seat-.03,.145],[x,seat-.03,-.16],[x,seat+.25,-.212]],.021,metal.dark);
    pipe(b,[[x,seat+.074,.059],[x,seat+.05,.1],[x,seat+.085,.141],[x,seat+.139,.105],[x,seat+.15,-.15]],.016,metal.dark);
    board(b,[x,seat+.164,-.02],[.052,.025,.217],brass);
    for (let j=0;j<3;j++) plate(b,[x,seat+.09+j*.077,-.132-j*.012],.011,[0,0,1],hex(brass),0);
  }
}

function bandstand(b: Buf, worn: boolean) {
  const ring = (a:number,r:number,h:number):V => [Math.cos(a)*r,h,Math.sin(a)*r];
  for (const [y,r,tone] of [[0,.97,stone.mid],[.09,.92,stone.cream],[.17,.88,wood.light]] as const) {
    tube(b,[[0,y,0],[0,y+.08,0]],[r,r],32,[hex(tone),hex(tone)],[0,0],false);
    plate(b,[0,y+.08,0],r,[0,1,0],hex(tone),0,32);
  }
  const roof = worn ? metal.slate : T.lagoon2;
  for(let j=0;j<8;j++) {
    const a=(j+.5)*tau/8;
    if (!(worn && j===4)) {
      pipe(b,[ring(a,.79,.24),ring(a,.79,1.2)],.048,stone.cream,12);
      for(const h of [.25,1.06]) {
        pipe(b,[ring(a,.79,h),ring(a,.79,h+.111)],.082,stone.light);
        pipe(b,[ring(a,.79,h+.1),ring(a,.79,h+.13)],.085,brass);
      }
    }
    if(j!==1 && !(worn && (j===3 || j===4)))
      pipe(b,[ring(a,.79,.55),ring(a+tau/8,.79,.55)],.021,brass);
    pipe(b,[ring(a,1.01,1.2),ring(a,.91,1.37),ring(a,.71,1.51),ring(a,.41,1.616),ring(a,.05,1.67)],.019,brass);
  }
  const levels=[[1.14,.99],[1.18,1.02],[1.22,1.01],[1.36,.91],[1.5,.71],[1.61,.41],[1.66,.08]];
  tube(b,levels.map(([h])=>[0,h,0]),levels.map(([,r])=>r),48,
    levels.map((_,i)=>hex(i<2?brass:roof)),levels.map(()=>0),false);
  plate(b,[0,1.14,0],.99,[0,-1,0],hex(wood.dark),0,48);
  pipe(b,[[0,1.59,0],[0,1.79,0]],.087,brass,16);
  pipe(b,[[0,1.76,0],[0,1.89,0]],.032,brass);
}

const cache = new Map<string, TreeGeo>();
export function parkGeo(kind: 'shed'|'bench'|'bandstand', worn = false): TreeGeo {
  const key = kind + Number(worn);
  const cached = cache.get(key);
  if (cached) return cached;
  const b = new Buf();
  if (kind === 'shed') shed(b);
  else if (kind === 'bench') bench(b,worn);
  else bandstand(b,worn);
  const mesh = b.done();
  cache.set(key,mesh);
  return mesh;
}
