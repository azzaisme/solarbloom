// Standalone PlayCanvas review scene. No Game, simulation, save or profile.
import * as pc from 'playcanvas';
import { Sky } from '../../../../src/rendering/Sky';
import rows from './terrain.json';

const $ = (selector) => document.querySelector(selector);
const capture = location.search.includes('capture');
if (capture) document.body.className = 'capture';
const app = new pc.Application($('canvas'), {
  graphicsDeviceOptions: { antialias: true, preserveDrawingBuffer: true },
});
app.autoRender = false;
const entity = (name, parent = app.root) => {
  const e = new pc.Entity(name);
  parent.addChild(e);
  return e;
};
const sun = entity('sun');
sun.addComponent('light', { type: 'directional', color: new pc.Color(1, 0.86, 0.68), intensity: 1.65 });
sun.setEulerAngles(48, 32, 0);
app.scene.ambientLight = new pc.Color(0.66, 0.68, 0.74);
const sky = new Sky(app, sun);
const camera = entity('Review camera');
camera.addComponent('camera', { fov: 53, farClip: 185, nearClip: 0.04 });
camera.camera.layers = [sky.layer.id, ...camera.camera.layers];
Object.assign(app.scene.fog, { type: pc.FOG_LINEAR, start: 18, end: 137, color: new pc.Color(0.78, 0.84, 0.9) });
const folder = '/assets/raw/models/final/';
function load(path) {
  return new Promise((resolve, reject) =>
    app.assets.loadFromUrl(path, 'container', (err, asset) => (err ? reject(err) : resolve(asset.resource))),
  );
}
const names = ['dry-fountain', 'sky-observatory', 'solar-spire', 'lamp-post', 'bench', 'market-stall'];
const [rig, ...models] = await Promise.all([
  load('/assets/raw/bloombot/bloombot.glb'),
  ...names.map((n) => load(folder + n + '.glb')),
]);
const bot = entity('Bloombot');
const body = rig.instantiateRenderEntity();
bot.addChild(body);
bot.setLocalScale(0.95, 0.95, 0.95);
body.addComponent('anim', { activate: true });
for (const a of rig.animations) {
  const t = a.resource;
  if (['hover', 'walk', 'idle'].includes(t.name)) body.anim.assignAnimation(t.name, t, undefined, 1, true);
}
body.anim.baseLayer.transition('walk', 0);
const at = (x, z) => rows[z + 90]?.[x + 32] ?? '~';
const wet = (x, z) => /[a-q]/.test(at(x, z));
const height = (x, z) => {
  if (at(x, z) === '~') return -0.14;
  if (z === 8 || z === 9) {
    if (x >= 11 && x <= 38) return 3.6;
    if (x >= 39 && x <= 41) return 3.6 + (x - 38.5) * 0.4;
    if (x >= 42 && x <= 46) return 4.8;
  }
  if (x === 8 || x === 9)
    for (const start of [43, 35, 15]) {
      if (z <= start && z > start - 3) return [43, 35, 15].indexOf(start) * 1.2 + (start - z + 0.5) * 0.4;
    }
  return 1.2 * (at(x, z).toUpperCase().charCodeAt(0) - 65);
};
function model(name, x, z, size, yaw = 0) {
  const obj = models[names.indexOf(name)].instantiateRenderEntity();
  app.root.addChild(obj);
  obj.setEulerAngles(0, yaw, 0);
  const bounds = () =>
    obj
      .findComponents('render')
      .flatMap((r) => r.meshInstances)
      .map((m) => m.aabb)
      .reduce((a, b) => {
        const r = a.clone();
        r.add(b);
        return r;
      });
  const b = bounds();
  obj.setLocalScale(
    ...[1, 1, 1].map(() => size / (2 * Math.max(b.halfExtents.x, b.halfExtents.y, b.halfExtents.z))),
  );
  const box = bounds();
  obj.setPosition(x - box.center.x, height(x, z) - box.getMin().y, z - box.center.z);
  return obj;
}
model('dry-fountain', 8, 8, 2.9);
model('sky-observatory', 60, -66, 9);
model('solar-spire', -25, -60, 9);
for (const x of [6, 12]) {
  model('lamp-post', x, 11, 2.25);
  model('bench', x, 7, 1.8, x === 6 ? 90 : -90);
}
for (const x of [21, 27, 32]) model('market-stall', x, 5, 3);
let seed = 931;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (items) => items[Math.floor(rand() * items.length)];
const mat = new pc.StandardMaterial();
mat.useLighting = false;
mat.diffuse.set(0, 0, 0);
mat.specular.set(0, 0, 0);
mat.emissive.set(1, 1, 1);
mat.emissiveVertexColor = true;
mat.cull = pc.CULLFACE_NONE;
mat.update();
const groups = new Map();
let batch;
function use(id) {
  if (!groups.has(id)) groups.set(id, { p: [], c: [], i: [] });
  batch = groups.get(id);
}
const rgb = new Map();
function face(points, tint, light = 1) {
  if (!rgb.has(tint))
    rgb.set(
      tint,
      [16, 8, 0].map((k) => 255 * (((tint >> k) & 255) / 255) ** 2.2),
    );
  const col = rgb.get(tint).map((v) => Math.min(255, Math.round(v * light)));
  const { p, c, i } = batch,
    base = p.length / 3;
  for (const point of points) {
    p.push(...point);
    c.push(...col, 255);
  }
  for (let k = 2; k < points.length; k++) i.push(base, base + k - 1, base + k);
}
function patch(x, y, z, w, d, color, shade = 1) {
  face(
    [
      [x - w, y, z - d],
      [x + w, y, z - d],
      [x + w, y, z + d],
      [x - w, y, z + d],
    ],
    color,
    shade,
  );
}
function ring(x, y, z, r, tint, n = 8, stretch = 1) {
  const points = Array.from({ length: n }, (_, k) => [
    x + r * Math.cos((k * 6.283) / n),
    y,
    z + r * stretch * Math.sin((k * 6.283) / n),
  ]);
  face(points, tint);
}
function stem(x, y, z, r, h, top, color, dx = 0, dz = 0, n = 5) {
  const point = (k, t) => [
    x + t * dx + (t ? top : r) * Math.cos((k * 2 * Math.PI) / n),
    y + t * h,
    z + t * dz + (t ? top : r) * Math.sin((k * 2 * Math.PI) / n),
  ];
  for (let k = 0; k < n; k++)
    face(
      [point(k, 0), point(k + 1, 0), point(k + 1, 1), point(k, 1)],
      color,
      0.64 + 0.3 * Math.cos((k * 2 * Math.PI) / n),
    );
  if (top) ring(x + dx, y + h, z + dz, top, color, n);
}
function tree(x, y, z, alive) {
  const s = 1.3 + rand() * 1.5;
  ring(x, y + 0.012, z, 0.46, alive ? 0x58753c : 0x8f6954);
  stem(x, y, z, 0.14, s, 0.045, 0x6b4735, 0.09);
  const leaf = pick([0x76ad39, 0x408457, 0xe88c9e, 0x95bc41]);
  for (let i = 0; i < 6; i++) {
    const dx = Math.sin(i * 2.4) * s * 0.36,
      dz = Math.cos(i * 2.4) * s * 0.36,
      b = y + s * (0.36 + i * 0.09);
    stem(x, b, z, 0.066, 0.55, 0.023, 0x68432d, dx, dz);
    stem(x + dx, b + 0.54, z + dz, 0.026, 0.45, 0.004, 0x68432d, dx * 0.36, -0.12);
    if (alive) {
      stem(x + dx, b + 0.35, z + dz, 0.32, 0.47, 0.69, leaf, 0, 0, 7);
      stem(x + dx, b + 0.82, z + dz, 0.69, 0.53, 0.25, leaf, 0, 0, 7);
    }
  }
}
const ramps = [43, 35, 15];
for (let z = -88; z <= 55; z++)
  for (let x = -31; x <= 86; x++) {
    const y = height(x, z);
    if (y < 0) continue;
    const channel = wet(x, z);
    const lane =
      (z >= 10 && z <= 45 && [8, 9].includes(x)) ||
      (x >= 10 && x <= 46 && [8, 9].includes(z)) ||
      (z === 10 && x === 10);
    const court = x >= 5 && x <= 11 && z >= 5 && z <= 11;
    const near = x >= -3 && x <= 56 && z >= -6 && z <= 47;
    const zone = channel
      ? 'bed'
      : x > 46 || x < 0 || z < 0
        ? 'locked'
        : x > 34
          ? 'bank'
          : x > 15
            ? 'street'
            : z > 17
              ? 'beach'
              : 'park';
    const ground = channel ? y - 0.65 : y;
    use('base');
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const low = height(x + dx, z + dz) - (wet(x + dx, z + dz) ? 0.65 : 0);
      if (low >= ground - 0.001) continue;
      const side = (v) => [x + dx * 0.5 + dz * v, z + dz * 0.5 + dx * v];
      const [u, v] = side(-0.5),
        [a, b] = side(0.5);
      face(
        [
          [u, ground, v],
          [a, ground, b],
          [a, low, b],
          [u, low, v],
        ],
        channel ? 0x815b45 : 0x93684c,
        dx ? 0.63 : 0.92,
      );
    }
    if (channel) {
      patch(x, ground, z, 0.501, 0.501, 0x966a4c, 0.75 + rand() * 0.45);
      if (near)
        for (let k = 0; k < 5; k++) stem(x + rand() - 0.5, ground, z + rand() - 0.5, 0.11, 0.1, 0.065, 0xcaa588);
      use('water' + Math.floor(z / 2));
      patch(x, y - 0.09, z, 0.501, 0.501, 0x25bdc3, 0.87 + rand() * 0.23);
      for (let k = 0; k < 4; k++)
        patch(x + rand() * 0.7 - 0.35, y - 0.08, z + rand() - 0.5, 0.11, 0.016, 0x93eee2);
      for (const [dx, dz] of [
        [0, 1],
        [1, 0],
        [-1, 0],
        [0, -1],
      ]) {
        const low = height(x + dx, z + dz);
        if (!wet(x + dx, z + dz) || low >= y) continue;
        for (let k = 0; k < 10; k++) {
          const edge = (p, t) => [x + dx * 0.501 + dz * (p - 0.5), t, z + dz * 0.501 + dx * (p - 0.5)];
          face(
            [
              edge(k / 10, y - 0.09),
              edge(k / 10 + 0.1, y - 0.09),
              edge(k / 10 + 0.1, low - 0.09),
              edge(k / 10, low - 0.09),
            ],
            pick([0x66dce2, 0xcefafa, 0x39abc6]),
          );
        }
      }
      continue;
    }
    if (!near) {
      patch(x, y, z, 0.501, 0.501, 0x9c7562, 0.85 + rand() * 0.25);
      if (rand() < 0.025) tree(x, y, z, false);
      continue;
    }
    const foliage = !court && !lane && Math.abs(x - 10) > 1 && Math.abs(z - 8) > 1;
    const placeTree = foliage && rand() < 0.067 && x !== 46 && Math.abs(x - 8) > 3 && Math.abs(z - 8) > 3;
    const north = lane && ramps.some((t) => z <= t && z > t - 3);
    const east = lane && x >= 39 && x <= 41;
    for (const alive of zone === 'locked' ? [false] : [false, true]) {
      use(zone + Number(alive));
      const color =
        lane || court
          ? alive
            ? 0xecd2a5
            : 0xac8970
          : alive
            ? pick([0x88b549, 0x90bc4c, 0x89b342])
            : pick([0xb3835f, 0xbf916d, 0xad805f]);
      patch(x, y - 0.008, z, 0.502, 0.502, alive ? 0x73844d : 0x755341);
      if (north || east) {
        for (let k = -1; k <= 1; k++) {
          const u = x + (east ? k / 3 : 0),
            v = z - (north ? k / 3 : 0),
            top = y + (k * 0.4) / 3;
          patch(u, top, v, east ? 0.168 : 0.5, north ? 0.168 : 0.5, color);
          const left = u - (east ? 1 / 6 : 0.5),
            right = u + (east ? -1 / 6 : 0.5);
          const front = v + (north ? 1 / 6 : 0.5),
            back = v + (north ? 1 / 6 : -0.5);
          face(
            [
              [left, top, front],
              [right, top, back],
              [right, top - 0.25, back],
              [left, top - 0.25, front],
            ],
            0x856348,
          );
        }
      } else
        patch(x, y, z, lane || court ? 0.489 : 0.501, lane || court ? 0.489 : 0.501, color, 0.84 + rand() * 0.26);
      if (placeTree) tree(x, y, z, alive);
      if (!alive && !lane) {
        for (let i = 0; i < 3; i++) {
          const u = x + rand() - 0.5,
            v = z + rand() - 0.5;
          face(
            [
              [u, y + 0.006, v],
              [u + 0.02, y + 0.006, v],
              [u + 0.13, y + 0.006, v + 0.19],
            ],
            0x805440,
          );
        }
      }
      if (alive && foliage)
        for (let k = 0; k < 4; k++) {
          const u = x + rand() - 0.5,
            v = z + rand() - 0.5;
          for (let j = -1; j <= 1; j++)
            face(
              [
                [u - 0.035, y, v],
                [u + 0.035, y, v + 0.035],
                [u + j * 0.11, y + 0.09 + rand() * 0.16, v + 0.06],
              ],
              pick([0x4c902b, 0xbbdc51, 0x72ab26]),
            );
          if (rand() < 0.22)
            stem(u, y + 0.13, v, 0.035, 0.06, 0.072, pick([0xffdf4a, 0xff7582, 0xfff7da, 0xce91eb]));
        }
    }
  }
use('base');
patch(8, -0.15, 12, 200, 200, 0x399da5);
use('park1');
ring(8, 4.06, 8, 1.12, 0x52ced6, 24);
for (let i = 0; i < 16; i++) {
  const a = (i * Math.PI) / 8;
  stem(
    8 + 0.58 * Math.cos(a),
    4,
    8 + 0.58 * Math.sin(a),
    0.035,
    0.72,
    0.024,
    0x94ebfa,
    -0.28 * Math.cos(a),
    -0.28 * Math.sin(a),
  );
}
use('shadow');
ring(0, 0, 0, 0.34, 0x634d39, 16, 0.64);
for (const [name, b] of groups) {
  const mesh = new pc.Mesh(app.graphicsDevice);
  mesh.setPositions(b.p);
  mesh.setColors32(b.c);
  mesh.setIndices(b.i);
  mesh.update();
  const e = entity(name);
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)] });
  groups.set(name, e);
}
const clamp = (v) => Math.max(0, Math.min(v, 1));
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const slider = $('input');
let stage = -1,
  distance = 0,
  playing = false,
  time = 0;
function draw(s, state, t, dt = 0) {
  const x = 8 + Math.min(2, Math.max(0, s - 35)) + Math.max(0, s - 39);
  const z = 45 - Math.min(35, s) - 2 * clamp((s - 37) / 2);
  const y =
    height(Math.floor(x), Math.floor(z)) * (1 - (x % 1)) * (1 - (z % 1)) +
    height(Math.ceil(x), Math.floor(z)) * (x % 1) * (1 - (z % 1)) +
    height(Math.floor(x), Math.ceil(z)) * (1 - (x % 1)) * (z % 1) +
    height(Math.ceil(x), Math.ceil(z)) * (x % 1) * (z % 1);
  const clip = dt > 0 && (state !== -1 ? playing : t < 6.42 || (t >= 8 && t < 15.45)) ? 'walk' : 'idle';
  if (body.anim.baseLayer.activeState !== clip) body.anim.baseLayer.transition(clip, 0.14);
  bot.setPosition(x, y + 0.005, z);
  bot.setEulerAngles(0, 180 - 90 * (ease(s - 34.5) - ease(s - 36.5) + ease(s - 38.5)), 0);
  groups.get('shadow').setPosition(x, y + 0.022, z);
  const turn = ease((s - 32) / 12) * 1.57 - ease((s - 65) / 10) * 1.18;
  const end = ease((s - 65) / 10);
  camera.setPosition(x - Math.sin(turn) * 4.4, y + 2.3 + end * 0.64, z + Math.cos(turn) * 4.4);
  camera.lookAt(x + Math.sin(turn) * 2.8, y + 1.21 + end * 0.44, z - Math.cos(turn) * 2.8);
  sky.update(dt, camera.getPosition(), 185);
  const bloom = state === -1 ? t >= 7 : state > 0;
  const release = state === -1 ? clamp((t - 17) / 3) : Number(state === 2);
  for (const [id, e] of groups) {
    if (id.startsWith('water')) e.enabled = release > 0 && Number(id.slice(5)) <= -6 + release * 36;
    else if (/^(beach|park|street|bank)/.test(id)) {
      const alive = id.startsWith('bank')
        ? state === -1
          ? t >= 14
          : bloom
        : id.startsWith('street') && state === -1
          ? t >= 9.2
          : bloom;
      e.enabled = id.endsWith(alive ? '1' : '0');
    }
  }
  const place = s < 23 ? 'Saltwind' : s < 45 ? 'Fountain Park' : s < 65 ? 'Old Market' : 'Cistern channel';
  $('header span').textContent = place;
  $('small').textContent =
    release > 0.32 ? '03   /   River restored' : bloom ? '02   /   Park bloomed' : '01   /   Before bloom';
  $('#story').textContent =
    state === -1
      ? t < 3
        ? 'The valley has gone quiet.'
        : t < 6
          ? ''
          : t < 8.8
            ? 'Bloom the path home.'
            : t < 12
              ? 'Restore the old market road.'
              : t < 15
                ? 'Bloom the spillway. The river is still dry.'
                : t < 17
                  ? 'Help Sluice wake the Old Cistern.'
                  : t < 20
                    ? 'The seized valves turn again.'
                    : 'Water reaches the valley.'
      : '';
  slider.value = s;
  app.update(dt);
  app.render();
}
function frame(t, dt) {
  time = t;
  distance = t < 7 ? Math.min(34, t * 5.3) : Math.min(75, 34 + Math.max(0, t - 8) * 5.5);
  draw(distance, -1, t, dt);
}
window.review = { draw, frame };
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) {
    if (stage === -1) frame((time + dt) % 22, dt);
    else {
      distance = (distance + 5 * dt) % 75;
      draw(distance, stage, time, dt);
    }
  }
  requestAnimationFrame(loop);
}
function pause() {
  playing = false;
  $('#play').textContent = 'Walk';
}
$('#play').onclick = () => {
  if (playing) pause();
  else {
    playing = true;
    $('#play').textContent = 'Pause';
  }
};
for (const btn of document.querySelectorAll('[data-stage]'))
  btn.onclick = () => {
    stage = Number(btn.dataset.stage);
    draw(distance, stage, time);
  };
$('#auto').onclick = () => {
  stage = -1;
  time = 0;
  playing = true;
  $('#play').textContent = 'Pause';
};
slider.oninput = () => {
  pause();
  if (stage === -1) stage = 0;
  distance = Number(slider.value);
  draw(distance, stage, time);
};
draw(0, 0, 0, 0.02);
if (!capture) requestAnimationFrame(loop);
