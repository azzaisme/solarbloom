import { expect, it } from 'vitest';
import { LIGHT, PARK_LAMP_LIGHT } from '../src/data/lights';
import { lampBody, lampOffset, lampShade, podSockets } from '../src/rendering/LampArt';
import { drawDecor } from '../src/rendering/DecorArt';

const lamps = Object.keys(LIGHT).filter((id) => id !== 'festoon' && id !== 'fairylights');

it('gives every lantern its own cached fittings and a finite, indexed diffuser', () => {
  const profiles = new Set<string>();
  for (const id of lamps) {
    for (const geo of [lampBody(id), lampShade(id)]) {
      expect(geo.pos.every(Number.isFinite), id).toBe(true);
      expect(geo.nrm.every(Number.isFinite), id).toBe(true);
      expect(
        geo.idx.every((i) => i < geo.pos.length / 4),
        id,
      ).toBe(true);
      expect(geo.tris, id).toBeGreaterThan(0);
    }
    expect(lampBody(id)).toBe(lampBody(id));
    profiles.add(lampShade(id).pos.join(','));
  }
  expect(profiles.size).toBe(lamps.length);
});

it('keeps each unlit diffuser aligned with its night mesh and each pod on its stem', () => {
  for (const id of lamps.filter((id) => !LIGHT[id].line)) {
    const [x, y, z] = lampOffset(id);
    const body = lampBody(id),
      shade = lampShade(id);
    for (const [u, h, v] of id === 'glowpod' ? podSockets : [[0, 0, 0]]) {
      const shift = [x + u, y + h, z + v];
      // Locate the first vertex of this glass surface, then check the whole profile.
      const start = body.pos.findIndex((_, i) => i % 4 === 0 && shift.every((delta, axis) => Math.abs(body.pos[i + axis] - delta - shade.pos[axis]) < 1e-6));
      expect(start, id).toBeGreaterThanOrEqual(0);
      const aligned = shade.pos.every((p, i) => i % 4 === 3 || Math.abs(body.pos[start + i] - shift[i % 4] - p) < 1e-6);
      expect(aligned, id).toBe(true);
    }
  }
});

it('turns the fixture with the tile and uses the same parts in the lantern previews', () => {
  for (const id of lamps) {
    const parts: unknown[] = [];
    drawDecor(
      {
        add() {},
        model: () => false,
        lod: 2,
        foliage: () => {
          throw Error('unexpected foliage');
        },
        addGeo: (g, _x, _y, _z, yaw) => {
          parts.push(g);
          if (!LIGHT[id].line) expect(yaw).toBe(-Math.PI / 2);
        },
      },
      id,
      0,
      0,
      0,
      1,
      false,
    );
    expect(parts).toContain(lampBody(id));
    if (LIGHT[id].line) expect(parts).toContain(lampShade(id));
  }
});

it("#1086: the park's old lamp posts (not in LIGHT) still get a lantern and a bulb where their light shines from", () => {
  // the light system builds every lamp Lights.all gives it from these: one it can't look up built none at all, and
  // the park's lamps cast no pool at night
  expect(LIGHT[PARK_LAMP_LIGHT.id]).toBeUndefined();
  const [, y] = lampOffset(PARK_LAMP_LIGHT.id);
  expect(y).toBe(PARK_LAMP_LIGHT.bulbY);
  const shade = lampShade(PARK_LAMP_LIGHT.id);
  expect(shade.pos.length).toBeGreaterThan(0);
  expect(shade.pos.every(Number.isFinite)).toBe(true);
});
