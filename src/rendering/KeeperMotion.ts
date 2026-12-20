import * as pc from 'playcanvas';
import { KEEPER_HELP } from '../data/keepers';

// Keeper GLBs use centimetres, +Z forward. Build the two missing loops once
// from each rig's own idle keys. Keep all bind offsets, scales and joint axes.
export function keeperMotion(idle: pc.AnimTrack, modelScale: number): pc.AnimTrack[] {
  const keys = idle.curves.flatMap(curve => curve.paths.map(path => {
    const data = idle.outputs[curve.output];
    return { path, bone: path.entityPath.at(-1)!, prop: path.propertyPath[0], value: Array.from(data.data.slice(0, data.components)) };
  }));
  const rotations = new Map<string, pc.Quat>();
  const positions = new Map<string, pc.Vec3>();
  const parents = new Map<string, string>();
  for (const { path, bone, prop, value } of keys) {
    parents.set(bone, path.entityPath.at(-2)!);
    if (prop === 'localRotation') rotations.set(bone, new pc.Quat(value).normalize());
    if (prop === 'localPosition') positions.set(bone, new pc.Vec3(value));
  }
  const sides = ['Left', 'Right'];
  const required = ['Hips', ...sides.flatMap(side => ['UpLeg', 'Leg', 'Foot', 'Arm'].map(part => side + part))];
  if (required.some(b => !rotations.has(b) || !positions.has(b))) return [];

  function world(bone: string): pc.Quat {
    const q = rotations.get(bone);
    return q ? world(parents.get(bone)!).mul(q) : new pc.Quat();
  }
  const offset = (bone: string) => world(parents.get(bone)!).transformVector(positions.get(bone)!);
  const legs = sides.map(side => {
    const upper = offset(side + 'Leg'), lower = offset(side + 'Foot');
    return { side, upper, lower, a: Math.hypot(upper.y, upper.z), b: Math.hypot(lower.y, lower.z) };
  });
  const period = 0.56;
  const reach = KEEPER_HELP.walkSpeed * period / 4 * 100 / modelScale;
  const frames = 24;
  function build(name: 'walk' | 'interact', duration: number) {
    const times = Array.from({ length: frames + 1 }, (_, i) => duration * i / frames);
    const outputs = keys.map(() => [] as number[]);
    for (let frame = 0; frame <= frames; frame++) {
      const phase = (frame % frames) / frames;
      const pitch = new Map<string, number>();
      let drop = 0;
      if (name === 'walk') {
        // Feet travel backwards at ground speed in stance. Both feet reach
        // their extremes together. Lower the pelvis just enough for the shorter leg.
        const u = (phase * 2) % 1;
        const planted = reach * (1 - 2 * u);
        const stride = legs.map((leg, i) => {
          const stance = i === Math.floor(phase * 2);
          const z = leg.upper.z + leg.lower.z + (stance ? planted : reach * (2 * u * u * (3 - 2 * u) - 1));
          const height = -leg.upper.y - leg.lower.y;
          const lift = stance ? 0 : 3.4 * Math.sin(Math.PI * u) ** 2;
          const limit = Math.sqrt(Math.max(0, (leg.a + leg.b - 0.15) ** 2 - z * z));
          drop = Math.max(drop, height - lift - limit);
          return { ...leg, z, height, lift };
        });
        for (const { side, upper, lower, a, b, z, height, lift } of stride) {
          const y = height - drop - lift;
          const distance = Math.hypot(y, z);
          const axis = Math.atan2(z, y);
          const bend = (l: number, other: number) =>
            Math.acos(pc.math.clamp((distance ** 2 + l ** 2 - other ** 2) / (2 * l * distance), -1, 1));
          const thigh = Math.atan2(upper.z, -upper.y) - axis - bend(a, b);
          const shin = Math.atan2(lower.z, -lower.y) - axis + bend(b, a);
          pitch.set(side + 'UpLeg', thigh);
          pitch.set(side + 'Leg', shin - thigh);
          pitch.set(side + 'Foot', -shin);
          pitch.set(side + 'Arm', 0.19 * Math.cos(phase * 2 * Math.PI) * (side === 'Left' ? 1 : -1));
        }
      } else {
        // Both hands reach, then draw back. The body lean belongs to KeeperVisuals.
        const reachOut = Math.sin(Math.PI * phase) ** 2;
        pitch.set('LeftArm', -0.15 - 0.28 * reachOut);
        pitch.set('RightArm', -0.22 - 0.48 * reachOut);
      }
      keys.forEach(({ bone, prop, value }, i) => {
        if (prop === 'localRotation' && pitch.has(bone)) {
          const axis = world(parents.get(bone)!).invert().transformVector(pc.Vec3.RIGHT);
          const q = new pc.Quat().setFromAxisAngle(axis, pitch.get(bone)! * 180 / Math.PI).mul(rotations.get(bone)!);
          outputs[i].push(q.x, q.y, q.z, q.w);
        } else if (bone === 'Hips' && prop === 'localPosition') outputs[i].push(value[0], value[1] - drop, value[2]);
        else outputs[i].push(...value);
      });
    }
    return new pc.AnimTrack(name, duration, [new pc.AnimData(1, times)],
      outputs.map((data, i) => new pc.AnimData(keys[i].value.length, data)),
      keys.map(({ path }, i) => new pc.AnimCurve([path], 0, i, pc.INTERPOLATION_LINEAR)));
  }
  return [build('walk', period), build('interact', 1.05)];
}
