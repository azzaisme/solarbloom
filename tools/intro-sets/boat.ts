// Panel 4, "The boat": dawn, mist on flat water. A small wooden boat with a lantern on its bow drifts away from the
// workshop's slipway on the mainland shore, out towards the island. Bloombot sits asleep in the bottom of the boat
// with a folded page tucked under one arm. No people.
//
// The workshop and its slipway are the game's own (#982, src/data/makerWorkshop.ts): the same footing, walls, roof,
// boat doors, sage-framed window in the west gable and timber rails, built here to the same numbers (one unit a
// ground cell). The boat is the game's boat.glb at the intro's size (half), its lantern lit as the intro lights it.
import * as pc from 'playcanvas';
import { MAKER_WORKSHOP as W } from '../../src/data/makerWorkshop';
import { depth, loadModel, mat, MODEL, mottle, noiseNormal, place, prim, rng } from './kit';
import { aimBone, boxOf, filmPost, light, mistCard, placeH, puffTexture, seaMaterial, setSky, skyTexture, sleepingBot } from './common';
import type { SetBuilder } from './render';

/**
 * The boat as the intro sails it (src/app/IntroWorld.ts, INTRO_BOAT; copied, as that module pulls in the whole game):
 * half size, how deep it sits, where its floor is, and the middle of its lantern's glass in the model's own metres.
 */
const B = { scale: 0.5, sink: 0.16, deck: -0.04, astern: 0.3, lantern: { x: -0.815, y: 1.57, z: -0.465, glass: 0.11 } };

export const buildBoat: SetBuilder = async (app, root, camera, frame) => {
  const Q = new URLSearchParams(location.search);
  const sunU = Number(Q.get('sunu') ?? 0.25);
  // dawn: a pale gold glow low in the east behind the workshop, the sky above going from rose to a clear blue
  const sky = skyTexture(
    app,
    [
      [0, '#4a6a9a'],
      [0.3, '#8aa2c4'],
      [0.42, '#d9c2c4'],
      [0.48, '#f4d2a8'],
      [0.5, '#fbe4c0'],
      [0.505, '#c8c2c4'],
      [0.6, '#8c96a8'],
      [1, '#4c5464'],
    ],
    { glow: { u: sunU, v: 0.49, r: 0.1, color: 'rgba(255,214,150,0.7)' }, seed: 21 },
  );
  setSky(app, camera, sky, '#7c8496', { color: '#c9c4c4', density: Number(Q.get('fog') ?? 0.016) });
  const skyG = depth(new pc.Entity('sky'), 'sky');
  const far = depth(new pc.Entity('far'), 'far');
  const middle = depth(new pc.Entity('middle'), 'middle');
  const subject = depth(new pc.Entity('subject'), 'subject');
  const near = depth(new pc.Entity('near'), 'near');
  for (const e of [skyG, far, middle, subject, near]) root.addChild(e);
  const debug: Record<string, unknown> = {};
  const r = rng(404);

  // flat water, barely a ripple
  const SEA = 0;
  prim(app, near, 'plane', seaMaterial(app, '#3c4658', { ripple: 0.3, tiling: 700, gloss: 0.94 }), [130, SEA, 0], [2000, 1, 2000], [0, 0, 0], false).render!.castShadows = false;

  // ---- the workshop on its footing, as #982 builds it
  const C = W.colours;
  const stone = mat({ color: C.stone, map: mottle(app, '#8a847a', ['#6e6a62aa', '#9a948aaa', '#5e5a54aa'], 71), normalMap: noiseNormal(app, 256, 5, 260, 3, 14), bumpiness: 0.6, gloss: 0.15 });
  const plaster = mat({ color: '#7c8a96', map: mottle(app, '#8a96a2', ['#76828eaa', '#9aa6b0aa', '#6a7680aa'], 72), gloss: 0.12 });
  const trim = mat({ color: C.trim, map: mottle(app, '#4a3c32', ['#3a2e26aa', '#5a4a3eaa'], 73, 256, 120), gloss: 0.3 });
  const roof = mat({ color: C.roof, map: mottle(app, '#4a4b52', ['#3a3b42aa', '#5a5b62aa'], 74), gloss: 0.25 });
  const slipWood = mat({ color: C.slip, map: mottle(app, '#5a4a3e', ['#4a3c32aa', '#6a584aaa'], 75, 256, 120), gloss: 0.55 });
  const frameWood = mat({ color: C.frame, gloss: 0.3 });
  const glass = mat({ color: C.glass, gloss: 0.9 });
  const top = SEA + W.footingTop;
  const f = W.footing;
  const box = (m: pc.Material, p: number[], s: number[], parent = middle) => prim(app, parent, 'box', m, p, s);
  box(stone, [f.x + f.w / 2, top - (W.footingTop + 0.9) / 2, f.z + f.d / 2], [f.w, W.footingTop + 0.9, f.d]);
  for (let i = 0; i < 5; i++) box(stone, [f.x + 0.5 + i * ((f.w - 1) / 4), top + 0.05, f.z + 0.25 + (i % 2) * 0.2], [0.7, 0.1, 0.4]);
  // rocks at the footing's foot, half in the water
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const s = 0.3 + r() * 0.6;
    prim(app, middle, 'sphere', stone, [f.x + f.w / 2 + Math.cos(a) * (f.w / 2 + 0.2), SEA - s * 0.2, f.z + f.d / 2 + Math.sin(a) * (f.d / 2 + 0.2)], [s * 1.4, s, s * 1.2]);
  }
  const h = W.house;
  const cx = h.x + h.w / 2;
  const cz = h.z + h.d / 2;
  box(plaster, [cx, top + W.wall / 2, cz], [h.w, W.wall, h.d]);
  for (let i = 0; i < 7; i++) {
    const k = 1 - (i + 0.5) / 7;
    const sh = W.ridge / 7;
    box(plaster, [cx, top + W.wall + sh * (i + 0.5), cz], [h.w, sh, h.d * k]);
  }
  for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) box(trim, [h.x + dx * h.w + (dx ? -0.06 : 0.06), top + W.wall / 2, h.z + dz * h.d + (dz ? -0.06 : 0.06)], [0.16, W.wall + 0.02, 0.16]);
  box(trim, [cx, top + W.wall, cz], [h.w + 0.04, 0.1, h.d + 0.04]);
  // the boat doors at the foot of the west gable, standing open (the boat has just gone out through them)
  const dw = 1.5;
  box(mat({ color: '#141210' }), [h.x - 0.01, top + 0.62, cz], [0.04, 1.24, dw]);
  box(trim, [h.x - 0.07, top + 1.28, cz], [0.1, 0.12, dw + 0.2]);
  for (const s of [-1, 1]) {
    const d = box(trim, [0, 0, 0], [0.06, 1.2, dw / 2]);
    d.setPosition(h.x - 0.36, top + 0.62, cz + s * (dw / 2 + 0.25));
    d.setLocalEulerAngles(0, s * 62, 0);
  }
  // the roof
  const half = h.d / 2 + 0.22;
  const pitch = Math.atan2(W.ridge, h.d / 2);
  const len = half / Math.cos(pitch);
  const deg = (pitch * 180) / Math.PI;
  for (const side of [-1, 1]) {
    const z = cz + (side * (len * Math.cos(pitch))) / 2;
    const y = top + W.wall + W.ridge - (len * Math.sin(pitch)) / 2 + 0.06;
    prim(app, middle, 'box', roof, [cx, y, z], [h.w + 0.5, 0.12, len], [side * deg, 0, 0]);
  }
  box(trim, [cx, top + W.wall + W.ridge + 0.1, cz], [h.w + 0.56, 0.12, 0.16]);
  // the window high in the west gable, its sage frame: dark, nobody home
  const win = W.window;
  const wy = top + win.sill + win.h / 2;
  box(glass, [h.x - 0.03, wy, cz], [0.04, win.h, win.w]);
  box(frameWood, [h.x - 0.06, wy - win.h / 2 - 0.05, cz], [0.14, 0.1, win.w + 0.2]);
  box(frameWood, [h.x - 0.05, wy + win.h / 2 + 0.04, cz], [0.1, 0.08, win.w + 0.16]);
  for (const s of [-1, 0, 1]) box(frameWood, [h.x - 0.05, wy, cz + (s * win.w) / 2], [0.1, win.h, s ? 0.08 : 0.05]);
  box(frameWood, [h.x - 0.05, wy, cz], [0.1, 0.05, win.w]);
  // the slipway: two timber rails on cross planks running from the doors down into the water
  const sl = W.slip;
  const run = sl.from - sl.to;
  const slope = Math.atan2(sl.drop, run);
  const slen = run / Math.cos(slope);
  const slip = new pc.Entity('slipway');
  middle.addChild(slip);
  slip.setLocalPosition((sl.from + sl.to) / 2, top - sl.drop / 2 - 0.02, sl.z + sl.d / 2);
  slip.setLocalEulerAngles(0, 0, (slope * 180) / Math.PI);
  for (const s of [-1, 1]) prim(app, slip, 'box', slipWood, [0, 0.06, (s * sl.d) / 2.6], [slen, 0.1, 0.14]);
  const n = Math.round(slen / 0.42);
  for (let i = 0; i < n; i++) prim(app, slip, 'box', trim, [-slen / 2 + (i + 0.5) * (slen / n), -0.02, 0], [0.16, 0.06, sl.d]);
  // a mooring post at the slipway's foot, its rope trailing in the water
  const models = Object.fromEntries(await Promise.all(['boat', 'mooring-post', 'lantern', 'crate', 'barrel', 'sea-cliff'].map((m) => loadModel(app, MODEL(m)).then((res) => [m, res] as const))));
  placeH(models['mooring-post'], middle, [sl.to + 0.9, top - sl.drop + 0.12, sl.z - 0.4], 0.55, 0);
  placeH(models.barrel, middle, [f.x + 4.3, top, f.z + 0.5], 0.6, 20);
  placeH(models.crate, middle, [f.x + 4.4, top, f.z + 3.4], 0.55, -15);

  // the mainland behind: low wooded headlands in the mist, the shore running away north and south
  const land = mat({ color: '#5a6470', gloss: 0.05 });
  for (const [x, z, sx, sy, sz] of [
    [175, -40, 120, 26, 60],
    [190, 30, 140, 34, 70],
    [160, 90, 90, 18, 50],
    [152, -6, 18, 5, 26],
  ]) prim(app, far, 'sphere', land, [x, SEA - sy * 0.15, z], [sx, sy, sz]);
  // pines on the near headland, dark against the dawn
  const pine = mat({ color: '#3a4450', gloss: 0.05 });
  for (let i = 0; i < 40; i++) {
    const x = 146 + r() * 12;
    const z = -16 + r() * 22;
    const hh = 2 + r() * 2.5;
    prim(app, far, 'cone', pine, [x, SEA + 1 + hh / 2 + r() * 0.6, z], [hh * 0.4, hh, hh * 0.4]);
  }
  // the island, far off across the bay to the west, a faint low shape in the mist
  const isl = mat({ color: '#8c94a2', gloss: 0.05, noFog: false });
  prim(app, far, 'sphere', isl, [-260, SEA - 6, -60], [260, 38, 60]);
  prim(app, far, 'sphere', isl, [-230, SEA - 4, -70], [80, 52, 40]);

  // ---- the boat, drifting out from the slipway's foot, bow to the island (bow at -x in the model)
  const boatAt = new pc.Vec3(Number(Q.get('bx') ?? 132.2), SEA - B.sink, Number(Q.get('bz') ?? 4.3));
  const boatYaw = Number(Q.get('byaw') ?? 12);
  const boat = place(models.boat, subject, [boatAt.x, boatAt.y, boatAt.z], B.scale, boatYaw, [0, 0, -1.2]);
  // its lantern, lit: a warm bulb in the glass, a soft glow round it, its light on the boat and the water
  const L = B.lantern;
  boat.syncHierarchy();
  const lanternAt = boat.getWorldTransform().transformPoint(new pc.Vec3(L.x, L.y, L.z));
  prim(app, subject, 'sphere', mat({ color: '#000000', emissive: '#ffd08a', emissiveIntensity: 9, unlit: true }), [lanternAt.x, lanternAt.y, lanternAt.z], [L.glass * B.scale * 1.2, L.glass * B.scale * 1.2, L.glass * B.scale * 1.2], [0, 0, 0], false);
  const puff = puffTexture(app, 4);
  mistCard(subject, puff, camera, lanternAt, [0.9, 0.9], '#ffc070', 0.6, 2);
  light(root, 'omni', '#ffb868', 1.4, lanternAt, undefined, { range: 4 });

  // ---- Bloombot asleep in the bottom of the boat, sat with its back to the stern, a folded page under one arm
  const sb = await sleepingBot(app, subject, Q.get('clip') ?? 'sit');
  const deck = boat.getWorldTransform().transformPoint(new pc.Vec3(B.astern / B.scale * 0.5, (B.deck + B.sink) / B.scale, 0));
  sb.root.setLocalEulerAngles(0, boatYaw + Number(Q.get('botyaw') ?? -46), 0);
  sb.root.setLocalPosition(deck.x, deck.y, deck.z);
  app.update(0);
  app.render();
  const bb = boxOf(sb.model);
  sb.root.translate(0, deck.y - bb.getMin().y - Number(Q.get('sit') ?? -0.1), 0);
  // its head dropped forward a little in sleep
  for (const [name, a] of [['neck', 4], ['Head', 6]] as const) {
    const bone = sb.model.findByName(name);
    if (bone) bone.setRotation(new pc.Quat().setFromEulerAngles(0, 0, 0).mul(bone.getRotation()).mul(new pc.Quat().setFromEulerAngles(a, 0, 0)));
  }
  // the folded page: a cream sheet folded in four, held against its side under the left arm
  const arm = sb.model.findByName('LeftArm');
  const fore = sb.model.findByName('LeftForeArm');
  const hand = sb.model.findByName('LeftHand');
  if (arm && fore && hand) {
    const side = new pc.Vec3();
    sb.root.getWorldTransform().transformVector(new pc.Vec3(0.3, -1, 0.35), side);
    aimBone(arm, fore, side.normalize());
  }
  app.render();
  const shoulder = (arm ?? sb.model).getPosition();
  const pageMat = mat({ color: '#efe6cf', gloss: 0.1, twoSided: true });
  const page = prim(app, subject, 'box', pageMat, [shoulder.x, shoulder.y - 0.05, shoulder.z], [0.12, 0.012, 0.16]);
  page.setRotation(sb.root.getRotation().clone().mul(new pc.Quat().setFromEulerAngles(80, 0, 10)));
  page.translateLocal(0.04, 0, 0);
  debug.deck = deck.toArray();
  debug.bot = [bb.getMin().toArray(), bb.getMax().toArray()];

  // ---- mist on the water: low drifting banks, thicker towards the far shore
  for (let i = 0; i < 60; i++) {
    const x = 110 + r() * 60;
    const z = -30 + r() * 50;
    const dist = Math.hypot(x - boatAt.x, z - boatAt.z);
    if (dist < 2.2) continue;
    mistCard(dist > 12 ? far : middle, puff, camera, new pc.Vec3(x, 0.2 + r() * 0.8, z), [4 + r() * 8, 0.8 + r() * 1.4], '#efe4dc', 0.18 + Math.min(0.32, dist / 70), 1.05);
  }

  // ---- light: the low sun behind the workshop (east), cool sky light from overhead, a warm bounce off the water
  const sun = light(root, 'directional', '#ffd4a0', 1.6, new pc.Vec3(0, 0, 0), undefined, { castShadows: true, shadowResolution: 4096, shadowDistance: 40, shadowBias: 0.2, normalOffsetBias: 0.04, numCascades: 1 });
  sun.lookAt(new pc.Vec3(-1, -0.22, 0.35));
  sun.rotateLocal(90, 0, 0);
  light(root, 'directional', '#a8b8d8', 0.4, new pc.Vec3(0, 0, 0)).lookAt(new pc.Vec3(0.3, -1, -0.2));
  // a soft key on Bloombot from the camera side, so its face reads against the bright sky
  light(root, 'spot', '#ffe0c0', 1.2, bb.center.clone().add(new pc.Vec3(-1.6, 1.2, 2.2)), bb.center, { range: 6, innerConeAngle: 10, outerConeAngle: 24 });

  // ---- the camera: on the water south-west of the boat, looking back past it at the slipway and the workshop
  const cam = new pc.Vec3(Number(Q.get('cx') ?? 130.3), Number(Q.get('cy') ?? 1.35), Number(Q.get('cz') ?? 7.1));
  camera.setPosition(cam);
  camera.lookAt(new pc.Vec3(Number(Q.get('lx') ?? 134.6), Number(Q.get('ly') ?? 0.85), Number(Q.get('lz') ?? 2.8)));
  camera.camera!.fov = Number(Q.get('fov') ?? 38);
  camera.camera!.nearClip = 0.05;
  camera.camera!.farClip = 2000;
  filmPost(frame, { bloom: 0.03, blur: 3, range: 3, vignette: 0.35, saturation: 1.02 });
  const focus = cam.distance(bb.center);
  debug.focus = focus;
  return { debug, focus, layers: ['sky', 'far', 'middle', 'subject', 'near'] };
};

