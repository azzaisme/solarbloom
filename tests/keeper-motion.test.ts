import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as pc from 'playcanvas';
import { GlbParser } from 'playcanvas/build/playcanvas/src/framework/parsers/glb-parser.js';
import { keeperMotion } from '../src/rendering/KeeperMotion';
import { KEEPER_HELP } from '../src/data/keepers';
import { KEEPERS } from '../src/data/oldcity';
import { headlessApp } from './helpers';

type Rig = { nodes: pc.GraphNode[]; animations: pc.AnimTrack[] };

it('loads every Keeper, keeps the native waist intact and plants each foot through its half stride', async () => {
  const { app, device, destroy } = headlessApp();
  const scale = 0.95;
  try {
    for (const { id } of KEEPERS) for (const lod of ['', '.lod1']) {
      const file = `assets/raw/models/final/keeper-${id}${lod}.glb`;
      const bytes = readFileSync(file);
      const rig = await new Promise<Rig>((resolve, reject) =>
        GlbParser.parse(file, '', bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), device, app.assets, {}, [],
          (error: unknown, rig: Rig) => error ? reject(error) : resolve(rig)));
      expect(rig.animations.map(t => t.name).sort(), file).toEqual(['idle', 'sit', 'sit-down', 'sleep', 'stand-up', 'wave']);
      const nodes = new Map(rig.nodes.map(n => [n.name, n]));
      const idle = rig.animations.find(t => t.name === 'idle')!;
      const [walk, tend] = keeperMotion(idle, scale);
      expect([walk?.name, tend?.name], file).toEqual(['walk', 'interact']);
      for (const track of [walk, tend]) {
        let waist = 0;
        const contacts = new Map<string, pc.Vec3>();
        const times = track.inputs[0].data;
        for (let frame = 0; frame < times.length; frame++) {
          for (const curve of track.curves) {
            const path = curve.paths[0], node = nodes.get(path.entityPath.at(-1)!)!;
            const { data, components } = track.outputs[curve.output];
            const i = frame * components;
            if (frame === times.length - 1)
              for (let j = 0; j < components; j++) expect(data[i + j], file).toBeCloseTo(data[j], 5);
            if (path.propertyPath[0] === 'localPosition') node.setLocalPosition(data[i], data[i+1], data[i+2]);
            if (path.propertyPath[0] === 'localRotation') node.setLocalRotation(data[i], data[i+1], data[i+2], data[i+3]);
            if (path.propertyPath[0] === 'localScale') node.setLocalScale(data[i], data[i+1], data[i+2]);
          }
          const span = nodes.get('Hips')!.getPosition().distance(nodes.get('Spine02')!.getPosition());
          if (!frame) waist = span;
          expect(span, file).toBeCloseTo(waist, 5);
          for (const side of ['Left', 'Right']) {
            const t = times[frame];
            if (track === walk && (side === 'Left' ? t > track.duration / 2 : t < track.duration / 2)) continue;
            const foot = nodes.get(side + 'ToeBase')!.getPosition().clone().mulScalar(scale);
            if (track === walk) foot.z += KEEPER_HELP.walkSpeed * t;
            if (!contacts.has(side)) contacts.set(side, foot);
            expect(foot.distance(contacts.get(side)!), file + ' ' + side + ' ' + t).toBeLessThan(0.001);
          }
        }
      }
    }
  } finally {
    destroy();
  }
}, 30000);
