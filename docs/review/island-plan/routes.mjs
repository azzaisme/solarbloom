// Render the measured Walker paths and an elevation profile from network.ts.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.setContent('<body style="margin:0"><canvas width=1280 height=720></canvas>');
await p.evaluate((data) => {
  const canvas = document.querySelector('canvas'),
    c = canvas.getContext('2d');
  const ink = '#123541',
    sun = '#ffcc5d',
    white = '#fff3d9';
  const text = (t, x, y, size, color = white) => {
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px sans-serif';
    c.fillText(t, x, y);
  };
  const path = (points, width, col) => {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  };
  const dot = (x, y, r, col) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  };
  const [old, world] = data;
  const route = world.trips.at(-1).points;
  const map = (info, left, top, scale, oblique = false) => {
    const pt = (x, z, h = 0) => [
      left + (x + 96) * scale,
      top + (z + 96) * scale * (oblique ? 0.76 : 1) - (oblique ? h * scale * 1.45 : 0),
    ];
    const col = (h) =>
      h === -2 ? '#165369' : h === -1 ? '#67d2de' : 'hsl(' + (30 + h * 3) + ' 36% ' + (40 + h * 2.6) + '%)';
    info.grid.forEach((row, j) =>
      row.forEach((h, i) => {
        const [x, y] = pt(i - 96, j - 96, Math.max(h, 0));
        if (h >= 0 && oblique) {
          c.fillStyle = '#775648';
          c.fillRect(x, y, scale + 0.6, (h * 1.45 + 1) * scale);
        }
        c.fillStyle = col(h);
        c.fillRect(x, y, scale + 0.65, scale * (oblique ? 0.76 : 1) + 0.7);
      }),
    );
    return pt;
  };
  window.compare = (angled) => {
    c.fillStyle = ink;
    c.fillRect(0, 0, 1280, 720);
    data.forEach((info, i) => {
      const x = 40 + i * 640;
      text(i ? 'Island study   /   0–16' : 'Old City   /   0–4', x, 60, 26);
      map(info, x, angled ? 175 : 91, 2.72, angled);
    });
  };
  c.fillStyle = ink;
  c.fillRect(0, 0, 1280, 720);
  const point = map(world, 24, 24, 3.23);
  for (const trip of world.trips)
    path(
      trip.points.map((q) => point(...q)),
      2.3,
      '#f7e9b9',
    );
  path(
    route.map((q) => point(...q)),
    4,
    sun,
  );
  text('N ↑', 48, 64, 21);
  text('Saltwind to the summit', 728, 68, 34);
  text('WALKER   /   OPEN GATES   /   NORTH UP', 730, 102, 15, '#89cfbf');
  world.marks.forEach(([name, x, z], i) => {
    const [u, v] = point(x, z);
    dot(u, v, 13, ink);
    text(String(i + 1), u - (i >= 9 ? 9 : 5), v + 5, 15);
    const a = 733 + (i % 2) * 273,
      b = 158 + Math.floor(i / 2) * 44;
    text(String(i + 1).padStart(2, '0'), a, b, 17, sun);
    text(name, a + 36, b, 17);
  });
  text('Elevation along the route', 730, 461, 22);
  const chart = route.map((q, i) => [731 + (i / (route.length - 1)) * 494, 621 - q[2] * 7.9]);
  for (const n of [0, 8, 16])
    path(
      [
        [730, 621 - n * 7.9],
        [1226, 621 - n * 7.9],
      ],
      1,
      '#49747a',
    );
  path(chart, 3, sun);
  const base = c.getImageData(0, 0, 1280, 720);
  window.frame = (k) => {
    c.putImageData(base, 0, 0);
    const i = Math.round((1 - Math.abs(2 * k - 1)) * (route.length - 1));
    const q = route[i];
    for (const [x, y] of [point(...q), chart[i]]) {
      dot(x, y, 10, ink);
      dot(x, y, 7, '#ff8958');
      dot(x, y, 3, white);
    }
    text(
      (k <= 0.5 ? 'Ascent' : 'Return') +
        '    /    Level ' +
        q[2].toFixed(1) +
        '    /    (' +
        Math.floor(q[0]) +
        ', ' +
        Math.floor(q[1]) +
        ')',
      730,
      677,
      19,
    );
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  };
}, data);
const dir = 'docs/review/island-plan/';
for (const tilt of [false, true]) {
  await p.evaluate((x) => window.compare(x), tilt);
  await p.screenshot({ path: dir + (tilt ? 'angled' : 'north') + '.png' });
}
const video = spawn(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    '20',
    '-i',
    '-',
    '-c:v',
    'libx264',
    '-threads',
    '2',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    dir + 'route.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
);
for (let i = 0; i <= 320; i++) {
  const data = await p.evaluate((k) => window.frame(k), i / 320);
  if (!i) await p.screenshot({ path: dir + 'route.png' });
  if (!video.stdin.write(Buffer.from(data, 'base64'))) await once(video.stdin, 'drain');
}
video.stdin.end();
await once(video, 'exit');
await browser.close();
