// Panels 1 and 2: the island when it was a city.
//
// Panel 1, "The city that ran all night": the island seen from the sea at dusk, crowded with grey towers. Chimneys
// smoke. The Signal Mast blinks red at the top of Mast Row. Pipes run down into the ground like roots, pulling water
// up. Small lit windows, and in the streets small robot shapes hard at work (the Keepers, too small to make out).
//
// Panel 2, "The fog": the same city, years on, seen the same way but from inside it: a dry, cracked bowl (the Old
// Cistern) with fog pouring over its rim into the streets, the Clock Tower showing twenty past four, dark windows, one
// robot slumped against a lamp post, asleep.
//
// No people. Built from the game's own models (the towers, the Clock Tower, the Signal Mast, the Sky Observatory, the
// basin, the lamp post, the Keepers) tinted grey, on a terraced island of the same shape panel 3 sees across the bay.
import * as pc from 'playcanvas';
import { canvasTexture, depth, loadModel, mat, meshEntity, meshInstances, MODEL, mottle, noiseNormal, prim, rng, tintModel } from './kit';
import { boxOf, filmPost, light, poseClip, mistCard, placeH, puffTexture, seaMaterial, setSky, skyTexture } from './common';
import type { SetBuilder } from './render';

const TOWERS = ['glass-tower', 'twin-tower', 'tower-lift', 'old-exchange', 'house-two-storey', 'rooftop-core', 'market-hall'];
const LANDMARKS = ['clock-tower', 'signal-mast', 'sky-observatory', 'reservoir-basin', 'lamp-post', 'keeper-tock', 'keeper-sluice', 'keeper-gable', 'keeper-pylon', 'crate', 'barrel', 'rubble-pile', 'copper-pipe', 'water-condenser'];

async function loadAll(app: pc.AppBase, names: string[]): Promise<Record<string, pc.ContainerResource>> {
  const got = await Promise.all(names.map((n) => loadModel(app, MODEL(n)).then((r) => [n, r] as const)));
  return Object.fromEntries(got);
}

/** City grey: the model's own maps kept (its windows, stone courses) under a cool grey, its glows turned off. */
function grey(k: number, lit = false, plain = false) {
  return (m: pc.StandardMaterial) => {
    m.diffuse = new pc.Color(0.5 * k, 0.52 * k, 0.57 * k);
    if (plain) m.diffuseMap = null;
    m.gloss = Math.min(m.gloss, 0.3);
    if (!lit) {
      m.emissive = new pc.Color(0, 0, 0);
      m.emissiveMap = null;
    }
  };
}

/** The island's ground: an oval of terraces stepping up to two hills, cliffs where it meets the sea. */
function islandHeight(x: number, z: number): number {
  const d = Math.hypot(x / 150, z / 72);
  if (d >= 1.05) return -6;
  const g = (cx: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  let h = 7 + 12 * Math.max(0, 1 - d) ** 0.8 + 22 * g(40, -25, 48) + 15 * g(-62, -18, 42);
  // terraces: level streets with short steep steps between them
  const step = 3.4;
  const q = h / step;
  const f = q - Math.floor(q);
  const s = Math.min(1, Math.max(0, (f - 0.78) / 0.22));
  h = (Math.floor(q) + s * s * (3 - 2 * s)) * step;
  if (d > 1) h = h + (-6 - h) * ((d - 1) / 0.05);
  return h;
}

function islandMesh(app: pc.AppBase, parent: pc.Entity, m: pc.Material) {
  const x0 = -170;
  const x1 = 170;
  const z0 = -85;
  const z1 = 85;
  const st = 2;
  const nx = Math.round((x1 - x0) / st);
  const nz = Math.round((z1 - z0) / st);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * st;
      const z = z0 + j * st;
      pos.push(x, islandHeight(x, z), z);
      uv.push(x / 24, z / 24);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  return meshEntity(app, parent, 'island', pos, uv, idx, m);
}

/** A pipe between two points (a cylinder along the segment). */
function pipe(app: pc.AppBase, parent: pc.Entity, m: pc.Material, a: pc.Vec3, b: pc.Vec3, r: number) {
  const e = prim(app, parent, 'cylinder', m, [0, 0, 0], [r * 2, a.distance(b), r * 2]);
  e.setPosition(a.clone().add(b).mulScalar(0.5));
  e.lookAt(b);
  e.rotateLocal(-90, 0, 0);
  return e;
}

/** Pipes down the cliff face like roots: a trunk from the street down the rock, splitting as it goes into the ground. */
function rootPipes(app: pc.AppBase, parent: pc.Entity, m: pc.Material, top: pc.Vec3, r: () => number, depthDown: number) {
  let tips: [pc.Vec3, pc.Vec3, number][] = [[top, new pc.Vec3((r() - 0.5) * 0.3, -1, 0.15).normalize(), 0.75]];
  for (let gen = 0; gen < 4; gen++) {
    const next: [pc.Vec3, pc.Vec3, number][] = [];
    for (const [p, dir, rad] of tips) {
      const len = depthDown / 4 + r() * 2;
      const q = p.clone().add(dir.clone().mulScalar(len));
      pipe(app, parent, m, p, q, rad);
      prim(app, parent, 'sphere', m, [q.x, q.y, q.z], [rad * 2.6, rad * 2.6, rad * 2.6]);
      const kids = gen < 3 ? (r() < 0.6 ? 2 : 1) : 0;
      for (let k = 0; k < kids; k++) {
        const nd = new pc.Vec3(dir.x + (r() - 0.5) * 0.9 + (k ? 0.35 : -0.35), dir.y, dir.z + (r() - 0.5) * 0.2).normalize();
        next.push([q, nd, rad * 0.7]);
      }
    }
    tips = next;
  }
}

/** Lit (or dark) windows on the face of a building turned towards +z. */
function windows(app: pc.AppBase, parent: pc.Entity, b: pc.BoundingBox, on: pc.Material, off: pc.Material | null, share: number, r: () => number) {
  const w = b.halfExtents.x * 2;
  const h = b.halfExtents.y * 2;
  const cols = Math.max(2, Math.floor((w * 0.8) / 2.4));
  const rows = Math.max(2, Math.floor((h * 0.82) / 3.2));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const lit = r() < share;
      if (!lit && !off) continue;
      const x = b.center.x - w * 0.38 + (i + 0.5) * ((w * 0.76) / cols);
      const y = b.getMin().y + h * 0.1 + (j + 0.5) * ((h * 0.72) / rows);
      prim(app, parent, 'plane', lit ? on : off!, [x, y, b.getMax().z + 0.08], [0.9, 1, 1.3], [90, 0, 0], false);
    }
}

/** Panel 1: the city at dusk, seen from the sea. */
export const buildCity: SetBuilder = async (app, root, camera, frame) => {
  const Q = new URLSearchParams(location.search);
  const sunU = Number(Q.get('sunu') ?? 0.62);
  const sky = skyTexture(
    app,
    [
      [0, '#141c42'],
      [0.28, '#2c3466'],
      [0.4, '#6a4f7c'],
      [0.46, '#c9727a'],
      [0.49, '#f2a272'],
      [0.5, '#f7c48e'],
      [0.505, '#5a4a62'],
      [0.56, '#1e2236'],
      [1, '#0d101c'],
    ],
    { glow: { u: sunU, v: 0.49, r: 0.12, color: 'rgba(255,190,120,0.55)' }, stars: 160, seed: 12 },
  );
  setSky(app, camera, sky, '#2b2e48', { color: '#6e5a78', density: 0.0018 });
  const skyG = depth(new pc.Entity('sky'), 'sky');
  const far = depth(new pc.Entity('far'), 'far');
  const middle = depth(new pc.Entity('middle'), 'middle');
  const near = depth(new pc.Entity('near'), 'near');
  for (const e of [skyG, far, middle, near]) root.addChild(e);
  const M = await loadAll(app, [...TOWERS, ...LANDMARKS]);
  const r = rng(101);

  // the sea, and the island
  const sea = prim(app, near, 'plane', seaMaterial(app, '#5a4a6e', { ripple: 0.35, tiling: 320, gloss: 0.97 }), [0, 0, 0], [3000, 1, 3000], [0, 0, 0], false);
  sea.render!.castShadows = false;
  const stone = mat({ color: '#7d7a80', map: mottle(app, '#8a8790', ['#6e6a72aa', '#9a96a0aa', '#5e5a62aa'], 41), tiling: [1, 1], normalMap: noiseNormal(app, 256, 9, 300, 3, 16), bumpiness: 0.5, gloss: 0.12 });
  islandMesh(app, middle, stone);

  const windowOn = mat({ color: '#000000', emissive: '#ffc874', emissiveIntensity: 3.2, unlit: true });
  const windowOff = mat({ color: '#1a1d26', gloss: 0.6 });
  const debug: Record<string, unknown> = {};

  // the towers: crowded on every terrace, taller towards the hills
  const placed: pc.Vec3[] = [];
  const free = (x: number, z: number, gap: number) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > gap);
  for (let tries = 0; tries < 2600 && placed.length < 150; tries++) {
    const x = (r() * 2 - 1) * 140;
    const z = (r() * 2 - 1) * 66;
    if (Math.hypot(x / 150, z / 72) > 0.9) continue;
    if (!free(x, z, 11) || Math.hypot(x + 62, z + 18) < 40) continue;
    const y = islandHeight(x, z);
    const lift = Math.max(0, y - 7) / 30;
    const name = TOWERS[Math.floor(r() * TOWERS.length)];
    const tall = name === 'glass-tower' || name === 'twin-tower' || name === 'tower-lift';
    const h = (tall ? 26 + r() * 26 : 13 + r() * 10) * (0.85 + lift * 0.5);
    const e = placeH(M[name], middle, [x, y - 0.5, z], h, (r() - 0.5) * 16);
    tintModel(e, grey(0.55 + r() * 0.35, false, true));
    windows(app, middle, boxOf(e), windowOn, windowOff, 0.2, r);
    placed.push(new pc.Vec3(x, y, z));
  }
  debug.towers = placed.length;

  // the landmarks: the Clock Tower in the middle, the Sky Observatory on the summit, the Signal Mast on Mast Row
  const clock = placeH(M['clock-tower'], middle, [-8, islandHeight(-8, 18), 18], 30, 0);
  tintModel(clock, grey(0.8, false, true));
  const obs = placeH(M['sky-observatory'], middle, [40, islandHeight(40, -25) - 0.5, -25], 30, 15);
  tintModel(obs, grey(0.75, false, true));
  const mastAt = new pc.Vec3(-62, islandHeight(-62, -18), -18);
  const mast = placeH(M['signal-mast'], middle, [mastAt.x, mastAt.y - 0.5, mastAt.z], 80, 0);
  tintModel(mast, grey(0.9));
  // Mast Row: a line of towers along the crest beside the mast
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const x = mastAt.x + k * 11;
    const z = mastAt.z + 6 + (r() - 0.5) * 4;
    const e = placeH(M['twin-tower'], middle, [x, islandHeight(x, z) - 0.5, z], 22 + r() * 8, (r() - 0.5) * 10);
    tintModel(e, grey(0.6, false, true));
    windows(app, middle, boxOf(e), windowOn, windowOff, 0.2, r);
  }
  // the red light blinking at the mast's top
  const mb = boxOf(mast);
  const top = new pc.Vec3(mb.center.x, mb.getMax().y + 0.6, mb.center.z);
  prim(app, middle, 'sphere', mat({ color: '#000000', emissive: '#ff2a1e', emissiveIntensity: 14, unlit: true, noFog: true }), [top.x, top.y, top.z], [1.6, 1.6, 1.6], [0, 0, 0], false);
  const puff = puffTexture(app, 7);
  mistCard(middle, puff, camera, top, [16, 16], '#ff3a26', 0.9, 2.2);

  // chimneys, smoking: tall brick stacks, their smoke leaning away on the evening wind
  const brick = mat({ color: '#4a3a36', map: mottle(app, '#4a3a36', ['#3a2c28aa', '#5a4642aa'], 44, 256, 120), gloss: 0.15 });
  const smokeAt: pc.Vec3[] = [];
  for (const [cx, cz, ch] of [
    [-110, 8, 62],
    [-86, -30, 70],
    [-30, -6, 66],
    [8, -40, 78],
    [62, 4, 64],
    [96, -20, 74],
    [120, 22, 58],
  ]) {
    const y = islandHeight(cx, cz);
    prim(app, middle, 'cylinder', brick, [cx, y + ch / 2, cz], [4.4, ch, 4.4]);
    prim(app, middle, 'cylinder', brick, [cx, y + ch, cz], [4, 1.2, 4]);
    smokeAt.push(new pc.Vec3(cx, y + ch + 1, cz));
  }
  for (const s of smokeAt)
    for (let k = 0; k < 26; k++) {
      const t = k / 25;
      const p = s.clone().add(new pc.Vec3(t * 46, t * 24 + t * t * 6, -t * 10));
      mistCard(middle, puff, camera, p, [10 + t * 34, 8 + t * 24], k < 2 ? '#4e4650' : '#6e626c', 0.95 - t * 0.5, 1);
    }

  // the pipes: down the cliff along the shore facing us, splitting like roots as they go into the ground
  const copper = mat({ color: '#7a4a2e', gloss: 0.45, metal: 0.6 });
  for (let x = -126; x <= 126; x += 9 + r() * 6) {
    // the cliff's top along the front shore, where the street ends
    let z = 72;
    while (z > 0 && islandHeight(x, z) < 4) z -= 1;
    if (z <= 0) continue;
    rootPipes(app, middle, copper, new pc.Vec3(x, islandHeight(x, z) + 2, z + 1.2), r, islandHeight(x, z) + 8);
    pipe(app, middle, copper, new pc.Vec3(x, islandHeight(x, z) + 2, z + 1.2), new pc.Vec3(x, islandHeight(x, z - 10) + 6, z - 10), 0.6);
  }

  // the Keepers in the streets along the front, small robot shapes at work, their eyes lit
  const keeperNames = ['keeper-tock', 'keeper-sluice', 'keeper-gable', 'keeper-pylon'];
  const eye = mat({ color: '#000000', emissive: '#7ff2ff', emissiveIntensity: 8, unlit: true });
  for (let k = 0; k < 22; k++) {
    const x = (r() * 2 - 1) * 120;
    let z = 70;
    while (z > 0 && islandHeight(x, z) < 4) z -= 1;
    z -= 2 + r() * 6;
    const e = placeH(M[keeperNames[k % keeperNames.length]], middle, [x, islandHeight(x, z), z], 2.2, (r() - 0.5) * 120);
    tintModel(e, grey(1.2, true));
    const b = boxOf(e);
    prim(app, middle, 'sphere', eye, [b.center.x, b.getMax().y - 0.4, b.getMax().z + 0.05], [0.4, 0.4, 0.4], [0, 0, 0], false);
  }

  // the light: the sun gone down behind the island's left end, its last warm light raking the towers' fronts
  const sun = light(root, 'directional', '#ff9e72', 1.6, new pc.Vec3(0, 0, 0), undefined, { castShadows: true, shadowResolution: 4096, shadowDistance: 600, shadowBias: 0.3, normalOffsetBias: 0.1, numCascades: 2 });
  sun.lookAt(new pc.Vec3(0.8, -0.18, -0.55));
  sun.rotateLocal(90, 0, 0);
  light(root, 'directional', '#5a6ab0', 0.45, new pc.Vec3(0, 0, 0)).lookAt(new pc.Vec3(-0.3, -0.6, -0.7));

  // the camera: out on the water, the whole island across the frame
  camera.setPosition(Number(Q.get('cx') ?? 0), Number(Q.get('cy') ?? 16), Number(Q.get('cz') ?? 360));
  camera.lookAt(new pc.Vec3(0, Number(Q.get('ly') ?? 34), 0));
  camera.camera!.fov = Number(Q.get('fov') ?? 30);
  camera.camera!.farClip = 4000;
  filmPost(frame, { bloom: 0.03, blur: 0, vignette: 0.4, saturation: 1.05 });
  return { debug, focus: 290, layers: ['sky', 'middle', 'near'] };
};

/** A cracked dry bed for the cistern's floor. */
function crackedTexture(app: pc.AppBase): pc.Texture {
  const r = rng(55);
  return canvasTexture(app, 1024, 1024, (g, w, h) => {
    g.fillStyle = '#a89a86';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${120 + r() * 60},${110 + r() * 50},${95 + r() * 40},0.25)`;
      g.fillRect(r() * w, r() * h, 6 + r() * 30, 6 + r() * 30);
    }
    g.strokeStyle = 'rgba(40,32,26,0.85)';
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      let x = r() * w;
      let y = r() * h;
      let a = r() * Math.PI * 2;
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        a += (r() - 0.5) * 1.4;
        x += Math.cos(a) * (14 + r() * 20);
        y += Math.sin(a) * (14 + r() * 20);
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/** The clock's face for 4:20: a cream dial, twelve marks and two hands. */
function clockFace(app: pc.AppBase): pc.Texture {
  return canvasTexture(app, 512, 512, (g, w) => {
    const c = w / 2;
    g.clearRect(0, 0, w, w);
    g.fillStyle = '#e9e2cf';
    g.beginPath();
    g.arc(c, c, c * 0.96, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#b8932e';
    g.lineWidth = w * 0.05;
    g.stroke();
    g.strokeStyle = '#1e1c1a';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineWidth = i % 3 === 0 ? w * 0.03 : w * 0.016;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * c * 0.7, c - Math.cos(a) * c * 0.7);
      g.lineTo(c + Math.sin(a) * c * 0.84, c - Math.cos(a) * c * 0.84);
      g.stroke();
    }
    // twenty past four: the minute hand on the four, the hour hand a third of the way from four to five
    const hand = (turn: number, len: number, wd: number) => {
      const a = turn * Math.PI * 2;
      g.lineWidth = wd;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.sin(a) * c * len, c - Math.cos(a) * c * len);
      g.stroke();
    };
    hand((4 + 20 / 60) / 12, 0.5, w * 0.045);
    hand(20 / 60, 0.78, w * 0.028);
    g.fillStyle = '#1e1c1a';
    g.beginPath();
    g.arc(c, c, w * 0.035, 0, Math.PI * 2);
    g.fill();
  });
}

/** Panel 2: the fog, from inside the city: the dry cistern, the stopped clock, a Keeper asleep by a lamp post. */
export const buildFog: SetBuilder = async (app, root, camera, frame) => {
  const Q = new URLSearchParams(location.search);
  const sky = skyTexture(app, [
    [0, '#3c424e'],
    [0.35, '#5a616c'],
    [0.5, '#80858a'],
    [0.52, '#6a6f74'],
    [1, '#33373c'],
  ]);
  setSky(app, camera, sky, '#353b45', { color: '#6f767d', density: Number(Q.get('fog') ?? 0.011) });
  const skyG = depth(new pc.Entity('sky'), 'sky');
  const far = depth(new pc.Entity('far'), 'far');
  const middle = depth(new pc.Entity('middle'), 'middle');
  const subject = depth(new pc.Entity('subject'), 'subject');
  const near = depth(new pc.Entity('near'), 'near');
  for (const e of [skyG, far, middle, subject, near]) root.addChild(e);
  const M = await loadAll(app, [...TOWERS, ...LANDMARKS]);
  const r = rng(202);
  const debug: Record<string, unknown> = {};

  // the square: worn grey paving
  const paving = mat({ color: '#6a6660', map: mottle(app, '#8c8780', ['#77726caa', '#9c978faa', '#6a655faa', '#a8a39aaa'], 61, 512, 500), tiling: [30, 30], normalMap: noiseNormal(app, 256, 12, 400, 2, 9), bumpiness: 0.6, gloss: 0.18 });
  prim(app, middle, 'plane', paving, [0, 0, -60], [400, 1, 400], [0, 0, 0], false).render!.castShadows = false;

  // the Old Cistern: a wide dry basin, its floor cracked
  const basinAt = new pc.Vec3(5, 0, -30);
  const basin = placeH(M['reservoir-basin'], middle, [basinAt.x, 0, basinAt.z], 3.2, 0);
  const bb0 = boxOf(basin);
  const k = 26 / (bb0.halfExtents.x * 2);
  const s0 = basin.getLocalScale().clone().mulScalar(k);
  basin.setLocalScale(s0.x, s0.y * (1.6 / (bb0.halfExtents.y * 2 * k)), s0.z);
  basin.setLocalPosition(basinAt.x, basin.getLocalPosition().y * 1, basinAt.z);
  tintModel(basin, (m) => {
    m.diffuse = new pc.Color(0.6, 0.58, 0.55);
    m.gloss = 0.15;
  });
  const bb = boxOf(basin);
  basin.translate(0, -bb.getMin().y, 0);
  const bb2 = boxOf(basin);
  debug.basin = [bb2.getMin().toArray(), bb2.getMax().toArray()];
  prim(app, middle, 'cylinder', mat({ color: '#ffffff', map: crackedTexture(app), gloss: 0.08 }), [basinAt.x, bb2.getMin().y + 0.5, basinAt.z], [bb2.halfExtents.x * 1.84, 0.1, bb2.halfExtents.z * 1.84]);

  // the Clock Tower behind it, stopped at twenty past four
  const clock = placeH(M['clock-tower'], far, [-15, 0, -60], 34, 0);
  tintModel(clock, grey(1.1));
  const cb = boxOf(clock);
  const faceY = cb.getMin().y + (cb.getMax().y - cb.getMin().y) * Number(Q.get('facey') ?? 0.43);
  const faceR = (cb.halfExtents.x * 2) * Number(Q.get('facer') ?? 0.2);
  const dial = new pc.StandardMaterial();
  dial.diffuseMap = clockFace(app);
  dial.opacityMap = dial.diffuseMap;
  dial.opacityMapChannel = 'a';
  dial.alphaTest = 0.5;
  dial.gloss = 0.3;
  dial.update();
  prim(app, far, 'plane', dial, [cb.center.x, faceY, cb.getMax().z + 0.35], [faceR * 2, 1, faceR * 2], [90, 0, 0], false);

  // the streets round the square: grey towers, every window dark
  const windowOff = mat({ color: '#15171c', gloss: 0.7 });
  const ring: [number, number, string, number, number][] = [
    [-34, -20, 'old-exchange', 16, 70],
    [-38, -46, 'twin-tower', 30, 70],
    [-26, -78, 'glass-tower', 40, 10],
    [16, -84, 'tower-lift', 36, -10],
    [40, -60, 'twin-tower', 32, -60],
    [44, -30, 'house-two-storey', 15, -80],
    [48, -6, 'market-hall', 12, -90],
    [-44, 6, 'house-two-storey', 14, 90],
    [-60, -96, 'glass-tower', 46, 0],
    [60, -100, 'twin-tower', 42, 0],
    [0, -120, 'glass-tower', 50, 0],
  ];
  for (const [x, z, n, h, yaw] of ring) {
    const e = placeH(M[n], z < -50 ? far : middle, [x, 0, z], h, yaw);
    tintModel(e, grey(0.85 + r() * 0.2));
    if (Math.abs(yaw) < 20) windows(app, z < -50 ? far : middle, boxOf(e), windowOff, null, 0, r);
  }
  // clutter left behind: crates, barrels, a rubble heap, a pipe
  for (const [n, x, z, h, yaw] of [
    ['crate', -9, -14, 1.1, 20],
    ['crate', -10.2, -13.2, 0.8, -10],
    ['barrel', 12, -12, 1.2, 0],
    ['rubble-pile', 20, -16, 1.6, 30],
    ['water-condenser', 26, -44, 4, -20],
  ] as [string, number, number, number, number][]) {
    tintModel(placeH(M[n], middle, [x, 0, z], h, yaw), grey(1));
  }

  // the lamp post at the left, dark, and a Keeper asleep against it
  const post = placeH(M['lamp-post'], subject, [-5, 0, -11], 4.6, 20);
  tintModel(post, grey(0.9));
  const pb = boxOf(post);
  const keeper = placeH(M['keeper-tock'], subject, [0, 0, 0], 1.7, 0);
  tintModel(keeper, grey(1.7));
  // slumped: its own sleep clip, sat at the post's foot with its back to it, turned a little towards us
  debug.sleep = poseClip(app, keeper, M['keeper-tock'], Q.get('clip') ?? 'sleep', 2.5);
  keeper.setLocalEulerAngles(Number(Q.get('kpitch') ?? -8), Number(Q.get('kyaw') ?? 30), Number(Q.get('kroll') ?? 10));
  keeper.setLocalPosition(pb.center.x + 0.45, 0, pb.center.z + 0.5);
  const kb = boxOf(keeper);
  keeper.translate(0, -kb.getMin().y, 0);

  // the fog: welling up in the far half of the dry bowl, pouring over its rim and rolling away low into the streets;
  // the near half of the cracked bed left clear so the dry bowl reads
  const puff = puffTexture(app, 9);
  const rim = bb2.halfExtents.x * 0.95;
  const top = bb2.getMax().y;
  for (let i = 0; i < 34; i++) {
    const a = Math.PI + r() * Math.PI;
    const rr = rim * (0.35 + r() * 0.65);
    const p = new pc.Vec3(basinAt.x + Math.cos(a) * rr, top * (0.8 + r() * 2.4), basinAt.z + Math.sin(a) * rr);
    mistCard(middle, puff, camera, p, [9 + r() * 8, 5 + r() * 5], '#e4e8ea', 0.75, 1.05);
  }
  // over the rim all round, falling to the paving and spreading out from it
  for (let i = 0; i < 64; i++) {
    const a = r() * Math.PI * 2;
    const out = 1 + r() * 0.7;
    const p = new pc.Vec3(basinAt.x + Math.cos(a) * rim * out, Math.max(0.5, top * (1.3 - (out - 1) * 1.6)), basinAt.z + Math.sin(a) * rim * out);
    mistCard(middle, puff, camera, p, [6 + r() * 6, 2.5 + r() * 2.5], '#dde1e4', 0.7, 1.02);
  }
  // streams of it down the streets beyond and to the sides
  for (let i = 0; i < 40; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const p = new pc.Vec3(side * (18 + r() * 30), 0.4 + r() * 1.6, -14 - r() * 60);
    mistCard(middle, puff, camera, p, [12 + r() * 12, 2.5 + r() * 2.5], '#cfd3d6', 0.55, 0.98);
  }
  for (let i = 0; i < 16; i++) {
    const p = new pc.Vec3((r() - 0.5) * 60, 0.6 + r() * 3, -60 - r() * 40);
    mistCard(far, puff, camera, p, [24 + r() * 20, 6 + r() * 5], '#c6cacd', 0.5, 0.95);
  }

  // the light: grey and flat, a pale sun lost in the fog
  const sun = light(root, 'directional', '#c8ccd4', 0.6, new pc.Vec3(0, 0, 0), undefined, { castShadows: true, shadowResolution: 4096, shadowDistance: 120, shadowBias: 0.2, normalOffsetBias: 0.05, numCascades: 2 });
  sun.lookAt(new pc.Vec3(0.45, -0.7, -0.35));
  sun.rotateLocal(90, 0, 0);

  // the camera: standing at the square's edge, the sleeper at left, the basin beyond, the clock over it
  camera.setPosition(Number(Q.get('cx') ?? 1.5), Number(Q.get('cy') ?? 4), Number(Q.get('cz') ?? 6));
  camera.lookAt(new pc.Vec3(2, Number(Q.get('ly') ?? 6), -50));
  camera.camera!.fov = 42;
  camera.camera!.farClip = 1200;
  filmPost(frame, { bloom: 0.01, blur: 2, range: 40, vignette: 0.35, saturation: 0.85, contrast: 1.02 });
  debug.meshes = meshInstances(root).length;
  return { debug, focus: 30, layers: ['sky', 'far', 'middle', 'subject', 'near'] };
};

