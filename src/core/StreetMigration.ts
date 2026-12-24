import { CHUNK } from './Hash';
import { formerIslandPlots, generateTile } from './Generation';
import { GROUND } from './GameState';
import { ISLAND_GEN } from './OldCityLayout';
import { houseAt } from './Streets';
import { levelEnough, tileLevel } from './Height';
import { AREA_TYPES } from '../data/city';
import type { GameState } from './types';

const N = CHUNK * CHUNK;
const REACH = 24;
const POSTS = new Set(Object.values(AREA_TYPES).map((d) => d.prop));

/**
 * A garden saved before the island's streets were drawn by hand. Its buildings now stand somewhere else, so what the
 * player had put on those squares moves to the nearest free ground about as high, and the ground an old building
 * leaves behind is healed when the ground round it already was. Nothing the player made is lost.
 */
export function migrateStreets(state: GameState): GameState {
  if (state.streets) return state;
  const layer = state.layers.find((l) => l.id === GROUND);
  if (layer?.gen !== ISLAND_GEN) return state;
  state.streets = 1;
  const tiles = (state.tiles ??= {});
  const where = (x: number, z: number) => {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    return { key: `${GROUND}|${cx}|${cz}`, i: (z - cz * CHUNK) * CHUNK + x - cx * CHUNK };
  };
  const ground = (x: number, z: number) => {
    const { key, i } = where(x, z);
    return tiles[key]?.[i] ?? 'p';
  };

  const used = new Set<string>();
  const k = (x: number, z: number) => `${x},${z}`;
  const cells = (x: number, z: number, size: number) => Array.from({ length: size * size }, (_, i) => [x + (i % size), z + Math.floor(i / size)] as const);
  for (const m of state.machines) if (m.roofId === GROUND) for (const [x, z] of cells(m.x, m.z, m.size)) used.add(k(x, z));
  const decor = state.cozy?.decor;
  for (const id of Object.keys(decor ?? {})) {
    const [l, x, z] = id.split('|');
    if (l === GROUND) used.add(`${x},${z}`);
  }
  for (const list of Object.values(state.laid ?? {})) for (const at of list) used.add(at);
  for (const at of state.water?.pipes ?? []) used.add(at);

  const open = (x: number, z: number, healed: boolean) => {
    if (houseAt(x, z) !== undefined || used.has(k(x, z))) return false;
    const t = generateTile(state.seed, layer, x, z);
    return !!t && !t.blocked && !t.prop && t.feature !== 'water' && (!healed || ground(x, z) === 'r');
  };
  /** The nearest free ground of this size, about as high; healed ground first, since that is where things can be built. */
  const spot = (x: number, z: number, size: number): [number, number] | undefined => {
    const level = tileLevel(x, z, ISLAND_GEN);
    for (const healed of [true, false])
      for (let r = 1; r <= REACH; r++) {
        let best: [number, number] | undefined;
        let near = Infinity;
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const far = dx * dx + dz * dz;
            if (far >= near) continue;
            if (cells(x + dx, z + dz, size).every(([u, v]) => open(u, v, healed) && Math.abs(tileLevel(u, v, ISLAND_GEN) - level) <= 1) && levelEnough(cells(x + dx, z + dz, size).map(([u, v]) => tileLevel(u, v, ISLAND_GEN)))) {
              best = [x + dx, z + dz];
              near = far;
            }
          }
        if (best) return best;
      }
    return undefined;
  };
  /** A building, or a post at the kerb of a street that used to run somewhere else. The park was laid out by hand and has not changed. */
  const taken = (x: number, z: number) => {
    if (houseAt(x, z) !== undefined) return true;
    if (x >= 0 && x < CHUNK && z >= 0 && z < CHUNK) return false;
    const t = generateTile(state.seed, layer, x, z);
    return !!t?.blocked && !!t.prop && POSTS.has(t.prop);
  };
  const inside = (x: number, z: number, size = 1) => cells(x, z, size).some(([u, v]) => taken(u, v));
  const stepped = (x: number, z: number, size: number) => size > 1 && !levelEnough(cells(x, z, size).map(([u, v]) => tileLevel(u, v, ISLAND_GEN)));

  for (const m of state.machines) {
    if (m.roofId !== GROUND || (!inside(m.x, m.z, m.size) && !stepped(m.x, m.z, m.size))) continue;
    const to = spot(m.x, m.z, m.size);
    if (!to) continue;
    for (const [x, z] of cells(m.x, m.z, m.size)) used.delete(k(x, z));
    [m.x, m.z] = to;
    for (const [x, z] of cells(m.x, m.z, m.size)) used.add(k(x, z));
  }
  if (decor) {
    let moved = false;
    for (const [id, what] of Object.entries(decor)) {
      const [l, sx, sz] = id.split('|');
      if (l !== GROUND || !inside(Number(sx), Number(sz))) continue;
      const to = spot(Number(sx), Number(sz), 1);
      if (!to) continue;
      delete decor[id];
      decor[`${GROUND}|${to[0]}|${to[1]}`] = what;
      used.add(k(...to));
      moved = true;
    }
    if (moved) state.cozy!.decor = Object.fromEntries(Object.entries(decor).sort(([a], [b]) => (a < b ? -1 : 1)));
  }
  // Paving and pipes under a new building or post are taken up.
  const clear = (list: string[]) => list.filter((at) => !taken(...(at.split(',').map(Number) as [number, number])));
  if (state.laid) for (const [style, list] of Object.entries(state.laid)) state.laid[style] = clear(list);
  if (state.laidDir) state.laidDir = clear(state.laidDir);
  if (state.laidFree) state.laidFree = clear(state.laidFree);
  if (state.water?.pipes) state.water.pipes = clear(state.water.pipes);
  if (state.bot?.roofId === GROUND && inside(Math.floor(state.bot.x), Math.floor(state.bot.z))) {
    const to = spot(Math.floor(state.bot.x), Math.floor(state.bot.z), 1);
    if (to) [state.bot.x, state.bot.z] = [to[0] + 0.5, to[1] + 0.5];
  }

  for (const key of Object.keys(tiles)) {
    const [id, cx, cz] = key.split('|').map((v, i) => (i ? Number(v) : v)) as [string, number, number];
    const packed = tiles[key];
    if (id !== GROUND || !packed || packed.length < N * 4) continue;
    let g = packed.slice(0, N).split('');
    const b = packed.slice(N, 2 * N).split('');
    const p = packed.slice(2 * N, 4 * N).match(/../g)!;
    // Old squares under a new building go back to being the building's.
    const bar = packed.indexOf('|', N * 4);
    const extras = bar < 0 ? [] : packed.slice(bar + 1).split(';').filter((e) => {
      const i = Number(e.split(',')[0]);
      return e && houseAt(cx * CHUNK + (i % CHUNK), cz * CHUNK + Math.floor(i / CHUNK)) === undefined;
    });
    g = g.map((c, i) => (c === 'g' && houseAt(cx * CHUNK + (i % CHUNK), cz * CHUNK + Math.floor(i / CHUNK)) !== undefined ? 'r' : c));
    for (const q of formerIslandPlots(cx, cz)) {
      let healed = 0;
      let round = 0;
      for (let j = -1; j <= q.d; j++)
        for (let i = -1; i <= q.w; i++) {
          if (i >= 0 && i < q.w && j >= 0 && j < q.d) continue;
          round++;
          if (ground(q.x + i, q.z + j) === 'r') healed++;
        }
      if (healed * 2 < round) continue;
      for (const [x, z] of cells(q.x, q.z, Math.max(q.w, q.d))) {
        if (x >= q.x + q.w || z >= q.z + q.d) continue;
        const { i } = where(x, z);
        if (g[i] !== 'p') continue;
        g[i] = 'r';
        b[i] = '1';
        p[i] = '00';
      }
    }
    tiles[key] = [g.join(''), b.join(''), p.join(''), '|', extras.join(';')].join('');
  }
  return state;
}
