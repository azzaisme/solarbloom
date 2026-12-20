import { surface } from './TerrainSurface';
import { islandTones as tones } from './Palette';
import type { TileData } from '../core/types';
import type { GeoSink, Sink } from './transitions/TransitionRenderer';
import type { MeshBuilder } from './ChunkRenderer';
import { grassGeo, leafyShrubGeo, vineGeo, flowerGeo } from './Flora';

// Only replace existing solid obstacles. All terrain details below live in
// the non-solid chunk batch, outside building plots and the walking lanes.
export function repeater(b: Sink, t: TileData, y: number, live: boolean) {
  const x = t.x + 0.5,
    z = t.z + 0.5;
  const metal = live ? tones.sky2 : tones.clay9,
    trim = live ? tones.honey19 : tones.cedar30;
  b.add('cylinder', metal, [x, y + 0.17, z], [0.58, 0.34, 0.58]);
  b.add('cylinder', trim, [x, y + 0.32, z], [0.61, 0.07, 0.61]);
  const height = live ? 1.65 : 0.65;
  b.add('cylinder', metal, [x, y + height / 2 + 0.32, z], [0.095, height, 0.095]);
  for (const side of [-1, 1]) {
    const h = y + height + (side === 1 || live ? 0.24 : 0.01);
    b.add('box', trim, [x + side * 0.18, h, z], [0.4, 0.055, 0.09]);
    for (let i = 0; i < 3; i++)
      b.add(
        'cylinder',
        live ? tones.jade5 : tones.sand9,
        [x + side * 0.31, h + 0.06 * i + 0.05, z],
        [0.11, 0.045, 0.11],
      );
    // Loop of insulated cable hanging from the crossbar.
    for (let i = 0; i <= 9; i++) {
      const k = i / 9;
      b.add(
        'sphere',
        tones.slate4,
        [x + side * (0.03 + 0.28 * k), h - 0.18 * Math.sin(Math.PI * k), z],
        [0.05, 0.078, 0.046],
      );
    }
  }
  if (live) b.add('sphere', tones.lagoon10, [x, y + height + 0.39, z], 0.14, 0.88);
}

export function districtDetail(
  b: MeshBuilder,
  fb: GeoSink,
  t: TileData,
  y: number,
  area: string,
  bloom: number,
  irrigated: (tile: TileData) => boolean,
) {
  if (t.blocked || t.ramp || t.occupantId || t.prop || t.laid || t.feature === 'water') return;
  const { x, z, variant: v } = t;
  const u = x + 0.5,
    w = z + 0.5,
    alive = t.ground === 'restored';
  if (area === 'mastRow' && x >= 12 && x <= 24) {
    if (z === -27 || z === -24) {
      const side = z === -27 ? 1 : -1;
      const edge = w + side * 0.34;
      b.add('box', alive ? tones.sky1 : tones.clay10, [u, y + 0.044, edge], [0.995, 0.08, 0.19]);
      for (let i = 0; i < 4; i++)
        b.add(
          'box',
          alive ? tones.honey23 : tones.cedar42,
          [x + 0.125 + i * 0.25, y + 0.092, edge],
          [0.12, 0.021, 0.16],
        );
      b.add('box', alive ? tones.lagoon11 : tones.slate2, [u, y + 0.099, edge], [0.83, 0.025, 0.031], alive ? 0.7 : 0);
      for (let i = 0; i < 3; i++)
        fb.add(grassGeo(alive ? bloom : 0, v + i, 2), x + 0.19 + i * 0.31, y, w - side * 0.05, v, 1.65);
    }
  }
  // Leave the complete switchback and both landing strips clear.
  if (area === 'terraces' && x >= 3 && x <= 22 && x !== 10 && x !== 11 && [-55, -53, -50, -46, -44, -41].includes(z)) {
    const wet = alive && irrigated(t);
    // The furrow is continuous across cells. Let the soil roll down
    // into the turf beside the irrigation channel.
    surface(
      b,
      6,
      6,
      (a, c) => {
        const s = x + a;
        const edge = Math.max(0, Math.min(1, 5 * (s - (x < 10 ? 3 : 12)), 5 * ((x < 10 ? 10 : 23) - s)));
        const ridge = Math.sin(Math.PI * c) * edge;
        const breadth = 0.316 + 0.023 * Math.sin(s * 5 + z);
        return [
          s,
          y - 0.006 + ridge * (0.158 + 0.012 * Math.sin(8 * s + z)),
          w + (2 * c - 1) * breadth + 0.019 * Math.sin(s * 4),
        ];
      },
      wet ? [tones.clay12, tones.cedar1, tones.cedar12] : [tones.cedar15, tones.clay25, tones.cedar34],
      (a, c) => 1 + 0.62 * Math.sin(3 * Math.PI * c) + 0.32 * Math.sin(11 * (a + x) + z),
    );
    b.add('box', wet ? tones.lagoon6 : tones.clay11, [u, y + 0.047, w + 0.39], [alive ? 1 : 0.75, 0.042, 0.114]);
    for (let i = 0; i < 3; i++) {
      const px = x + 0.17 + i / 3;
      if (!alive) fb.add(grassGeo(0, v + i, 1), px, y + 0.08, w, v, 0.58);
      else {
        fb.add(leafyShrubGeo(v + i, 1, wet), px, y + 0.137, w + 0.048 * Math.sin(px * 5), i, wet ? 0.72 : 0.54);
        if (wet) b.add('sphere', i === 0 ? tones.honey9 : tones.coral5, [px, y + 0.29, w + 0.09], 0.113);
      }
    }
  }
  if (area === 'glasshouse' && (z === -2 || z === 3 || z === -12 || z === -6) && x >= -55 && x <= -38 && x % 5 !== 0) {
    // Nursery glass catches the light in narrow strips. Frames sit to the
    // back of each bed with a copper irrigation trough below the vines.
    const rim = alive ? tones.lagoon2 : tones.oak12;
    const h = alive ? 1.09 : 0.68 + (v % 4) * 0.095;
    for (const dx of [-0.46, 0.46]) b.add('cylinder', rim, [u + dx, y + h / 2, z + 0.08], [0.046, h, 0.046]);
    b.add('box', rim, [u, y + h, z + 0.08], [0.98, 0.046, 0.051]);
    for (let i = 0; i < 4; i++) {
      if (!alive && (i + v) % 3 !== 0) continue;
      b.add('box', alive ? tones.jade2 : tones.slate22, [x + 0.14 + i * 0.24, y + h, z + 0.21], [0.226, 0.027, 0.295]);
      if (alive)
        fb.add(vineGeo(4, 0.41 + 0.13 * ((v + i) % 4), v + i, 1), x + 0.14 + i * 0.24, y + h, z + 0.33, 0, 0.86);
    }
    b.add('box', rim, [u, y + 0.12, z + 0.19], [0.965, 0.2, 0.33]);
    b.add('box', alive && irrigated(t) ? tones.lagoon7 : tones.cedar4, [u, y + 0.22, z + 0.19], [0.87, 0.035, 0.255]);
    if (alive)
      for (let i = 0; i < 3; i++)
        fb.add(flowerGeo(i ? 'lavender' : 'daisy', v, true, v + i, 1), x + 0.2 + i * 0.29, y + 0.19, z + 0.25, i, 1.2);
    else fb.add(grassGeo(0, v, 1), u, y + 0.18, z + 0.2, v, 0.94);
  }
  if (area === 'clockPlaza' && t.feature === 'paving') {
    // Project the dial onto individual paving cells. A single pulse only
    // fills the strip inside its own cell, even across the chunk seam.
    const r = Math.hypot(u - 65, w - 5);
    if (r < 3.8 || r > 5.5) return;
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const px = 65 + 4.68 * Math.cos(a),
        pz = 5 + 4.68 * Math.sin(a);
      if (Math.floor(px) === x && Math.floor(pz) === z) {
        b.add('cylinder', alive ? tones.honey2 : tones.oak15, [px, y + 0.069, pz], [0.32, 0.031, 0.32]);
        b.add(
          'cylinder',
          alive ? tones.gold5 : tones.sand1,
          [px, y + 0.09, pz],
          [0.217, 0.03, 0.217],
          alive ? 0.58 : 0,
        );
      }
    }
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const px = x + (i + 0.5) / 6,
          pz = z + (j + 0.5) / 6;
        const d = Math.abs(Math.hypot(px - 65, pz - 5) - 4.68);
        if (d > 0.28) continue;
        if (d > 0.16) b.add('box', alive ? tones.honey11 : tones.honey1, [px, y + 0.041, pz], [0.17, 0.032, 0.17]);
        else if (alive) {
          b.add('sphere', tones.moss13, [px, y + 0.055, pz], [0.24, 0.09, 0.24]);
          if ((i + j + v) % 5 === 0) fb.add(flowerGeo('daisy', v, true, v, 1), px, y + 0.092, pz, v, 0.78);
        }
      }
  }
  if (area === 'spireHeights' && (x === -54 || x === -46) && z >= -72 && z <= -59 && t.feature === 'paving') {
    const copper = alive ? tones.oak39 : tones.clay15;
    b.add('box', copper, [u, y + 0.069, w], [0.58, 0.101, 0.985]);
    for (const side of [-1, 1])
      b.add('box', alive ? tones.lagoon3 : tones.clay2, [u + side * 0.26, y + 0.12, w], [0.06, 0.18, 0.995]);
    if (alive) {
      fb.add(leafyShrubGeo(v, 1, true), u, y + 0.14, w, v, 0.79);
      if (z % 3 === 0) {
        b.add('cylinder', copper, [u, y + 0.43, w], [0.08, 0.66, 0.08]);
        b.add('cylinder', tones.gold6, [u, y + 0.78, w], [0.16, 0.27, 0.16], 0.8);
        b.add('sphere', copper, [u, y + 0.928, w], [0.209, 0.092, 0.209]);
      }
    } else
      for (let i = 0; i < 5; i++) b.add('box', tones.slate3, [u, y + 0.125, z + 0.1 + i * 0.193], [0.36, 0.026, 0.06]);
  }
  if (area === 'observatory' && t.feature === 'paving') {
    const radius = Math.hypot(u - 61, w + 65);
    if (radius > 4.9 && radius < 6.2 && Math.abs(u - 61) > 1.5 && Math.abs(w + 65) > 1) {
      for (let j = 0; j < 4; j++) {
        const px = u + 0.28 * Math.cos(v + j * 1.57),
          pz = w + 0.28 * Math.sin(v + j * 1.57);
        fb.add(grassGeo(alive ? 2 : 0, v + j, 1), px, y, pz, v + j, 0.82);
        if (alive) fb.add(flowerGeo(j % 3 ? 'daisy' : 'lavender', v + j, true, v, 1), px, y, pz, v, 1.13);
      }
    }
    if (radius > 2 && radius < 4.6) {
      // Inlaid star chart, sampled in world coordinates to continue across cells.
      for (let j = 0; j < 72; j++) {
        const a = (Math.PI * j) / 36;
        const px = 61 + 3.35 * Math.cos(a),
          pz = -65 + 3.35 * Math.sin(a);
        if (Math.floor(px) !== x || Math.floor(pz) !== z) continue;
        b.add('cylinder', alive ? tones.sand5 : tones.sand2, [px, y + 0.055, pz], [0.17, 0.037, 0.17]);
        if (j % 6 === 0) {
          for (const d of [-1, 1]) {
            b.add(
              'box',
              alive ? tones.honey26 : tones.sand11,
              [px, y + 0.078, pz],
              d === 1 ? [0.47, 0.018, 0.059] : [0.059, 0.018, 0.47],
            );
          }
          b.add(
            'sphere',
            alive ? tones.lagoon12 : tones.slate9,
            [px, y + 0.094, pz],
            [0.149, 0.084, 0.149],
            alive ? 0.88 : 0,
          );
        }
      }
    }
  }
}
