// Shared pieces for the intro panel sets (tools/intro-sets): materials, painted canvas textures, the game's models,
// simple built shapes and the depth-layer tags. Each set (workshop.ts, ...) builds its scene from these.
import * as pc from 'playcanvas';

/** A panel's depth layers, farthest first. #980 drifts the camera over them for parallax. */
export const DEPTHS = ['sky', 'far', 'middle', 'subject', 'near'] as const;
export type Depth = (typeof DEPTHS)[number];

/** Tags an entity (and everything under it) with its depth layer. */
export function depth(e: pc.Entity, d: Depth): pc.Entity {
  e.tags.add(`depth:${d}`);
  return e;
}

/** The depth layer an entity belongs to: its own tag or its nearest tagged parent's. */
export function depthOf(e: pc.GraphNode): Depth | undefined {
  for (let n: pc.GraphNode | null = e; n; n = n.parent) for (const d of DEPTHS) if (n.tags.has(`depth:${d}`)) return d;
  return undefined;
}

export function rgb(hex: string, k = 1): pc.Color {
  const v = parseInt(hex.slice(1), 16);
  return new pc.Color((((v >> 16) & 255) / 255) * k, (((v >> 8) & 255) / 255) * k, ((v & 255) / 255) * k);
}

export interface MatOpts {
  color?: string;
  gloss?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  map?: pc.Texture;
  normalMap?: pc.Texture;
  bumpiness?: number;
  tiling?: [number, number];
  twoSided?: boolean;
  opacity?: number;
  unlit?: boolean;
  noFog?: boolean;
}

export function mat(o: MatOpts): pc.StandardMaterial {
  const m = new pc.StandardMaterial();
  m.diffuse = rgb(o.color ?? '#ffffff');
  m.gloss = o.gloss ?? 0.25;
  m.useMetalness = true;
  m.metalness = o.metal ?? 0;
  if (o.map) {
    m.diffuseMap = o.map;
    if (o.tiling) m.diffuseMapTiling = new pc.Vec2(...o.tiling);
  }
  if (o.normalMap) {
    m.normalMap = o.normalMap;
    m.bumpiness = o.bumpiness ?? 1;
    if (o.tiling) m.normalMapTiling = new pc.Vec2(...o.tiling);
  }
  if (o.emissive) {
    m.emissive = rgb(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? 1;
  }
  if (o.twoSided) m.cull = pc.CULLFACE_NONE;
  if (o.opacity !== undefined && o.opacity < 1) {
    m.opacity = o.opacity;
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
  }
  if (o.unlit) m.useLighting = false;
  if (o.noFog) m.useFog = false;
  m.update();
  return m;
}

/** A box (or other primitive) entity. */
export function prim(_app: pc.AppBase, parent: pc.Entity, type: string, m: pc.Material, pos: number[], scale: number[], rot: number[] = [0, 0, 0], shadows = true): pc.Entity {
  const e = new pc.Entity(type);
  e.addComponent('render', { type: type as 'box', material: m, castShadows: shadows, receiveShadows: true });
  e.setLocalPosition(pos[0], pos[1], pos[2]);
  e.setLocalScale(scale[0], scale[1], scale[2]);
  e.setLocalEulerAngles(rot[0], rot[1], rot[2]);
  parent.addChild(e);
  return e;
}

/** A mesh entity from raw arrays (normals computed when not given). */
export function meshEntity(app: pc.AppBase, parent: pc.Entity, name: string, positions: number[], uvs: number[], indices: number[], m: pc.Material, shadows = true): pc.Entity {
  const mesh = new pc.Mesh(app.graphicsDevice);
  mesh.setPositions(positions);
  mesh.setNormals(pc.calculateNormals(positions, indices));
  mesh.setUvs(0, uvs);
  mesh.setIndices(indices);
  mesh.update();
  const e = new pc.Entity(name);
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, m)], castShadows: shadows, receiveShadows: true });
  parent.addChild(e);
  return e;
}

/** A texture from a 2D canvas painter. */
export function canvasTexture(app: pc.AppBase, w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, opts: { srgb?: boolean; repeat?: boolean; equirect?: boolean } = {}): pc.Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!, w, h);
  const t = new pc.Texture(app.graphicsDevice, {
    width: w,
    height: h,
    format: opts.srgb === false ? pc.PIXELFORMAT_RGBA8 : pc.PIXELFORMAT_SRGBA8,
    mipmaps: !opts.equirect,
    addressU: opts.repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: opts.repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    minFilter: opts.equirect ? pc.FILTER_LINEAR : pc.FILTER_LINEAR_MIPMAP_LINEAR,
    projection: opts.equirect ? pc.TEXTUREPROJECTION_EQUIRECT : undefined,
  });
  t.setSource(c);
  return t;
}

/** A seeded random number generator, so every render of a set is the same. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tangent-space normal map of soft random bumps (for water ripples, plaster, cloth weave). */
export function noiseNormal(app: pc.AppBase, size: number, seed: number, blobs: number, r0: number, r1: number, stretch = 1): pc.Texture {
  const r = rng(seed);
  // a height field painted as soft blobs, then turned into normals
  const hc = document.createElement('canvas');
  hc.width = hc.height = size;
  const g = hc.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < blobs; i++) {
    const x = r() * size;
    const y = r() * size;
    const rad = r0 + r() * (r1 - r0);
    const up = r() < 0.5;
    for (const ox of [-size, 0, size])
      for (const oy of [-size, 0, size]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        gr.addColorStop(0, up ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)');
        gr.addColorStop(1, 'rgba(128,128,128,0)');
        g.save();
        g.translate(x + ox, y + oy);
        g.scale(stretch, 1);
        g.translate(-(x + ox), -(y + oy));
        g.fillStyle = gr;
        g.fillRect(x + ox - rad * 2, y + oy - rad, rad * 4, rad * 2);
        g.restore();
      }
  }
  const hd = g.getImageData(0, 0, size, size).data;
  const h = (x: number, y: number) => hd[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  return canvasTexture(
    app,
    size,
    size,
    (o) => {
      const img = o.createImageData(size, size);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const dx = (h(x + 1, y) - h(x - 1, y)) * 4;
          const dy = (h(x, y + 1) - h(x, y - 1)) * 4;
          const l = Math.hypot(dx, dy, 1);
          const k = (y * size + x) * 4;
          img.data[k] = (-dx / l) * 127 + 128;
          img.data[k + 1] = (dy / l) * 127 + 128;
          img.data[k + 2] = (1 / l) * 127 + 128;
          img.data[k + 3] = 255;
        }
      o.putImageData(img, 0, 0);
    },
    { srgb: false, repeat: true },
  );
}

/** Plain colour with painted variation: mottled plaster, stone, cloth. */
export function mottle(app: pc.AppBase, base: string, spots: string[], seed: number, size = 512, n = 260): pc.Texture {
  const r = rng(seed);
  return canvasTexture(
    app,
    size,
    size,
    (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = 8 + r() * 60;
        const c = spots[Math.floor(r() * spots.length)];
        for (const ox of [-w, 0, w])
          for (const oy of [-h, 0, h]) {
            const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
            gr.addColorStop(0, c);
            gr.addColorStop(1, c.slice(0, 7) + '00');
            g.fillStyle = gr;
            g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
          }
      }
    },
    { repeat: true },
  );
}

/** Worn floorboards running along v. */
export function planks(app: pc.AppBase, seed: number, tones: string[], boards = 6): pc.Texture {
  const r = rng(seed);
  return canvasTexture(
    app,
    1024,
    1024,
    (g, w, h) => {
      const bw = w / boards;
      for (let b = 0; b < boards; b++) {
        let y = -r() * h;
        while (y < h) {
          const len = h * (0.45 + r() * 0.6);
          g.fillStyle = tones[Math.floor(r() * tones.length)];
          g.fillRect(b * bw, y, bw, len);
          // grain
          for (let k = 0; k < 26; k++) {
            g.strokeStyle = `rgba(40,22,10,${0.04 + r() * 0.07})`;
            g.lineWidth = 1 + r() * 2;
            const x = b * bw + r() * bw;
            g.beginPath();
            g.moveTo(x, y);
            g.bezierCurveTo(x + (r() - 0.5) * 12, y + len * 0.33, x + (r() - 0.5) * 12, y + len * 0.66, x + (r() - 0.5) * 6, y + len);
            g.stroke();
          }
          // butt joint
          g.fillStyle = 'rgba(30,16,8,0.55)';
          g.fillRect(b * bw, y + len - 3, bw, 3);
          y += len;
        }
        g.fillStyle = 'rgba(25,12,6,0.7)';
        g.fillRect(b * bw, 0, 4, h);
      }
    },
    { repeat: true },
  );
}

/** Loads one of the game's models (assets/raw/models/final/<name>.glb, or a full URL). */
export function loadModel(app: pc.AppBase, url: string): Promise<pc.ContainerResource> {
  return new Promise((ok, fail) => {
    app.assets.loadFromUrl(url, 'container', (err, asset) => (err || !asset ? fail(err ?? new Error(url)) : ok(asset.resource as pc.ContainerResource)));
  });
}

export const MODEL = (name: string) => new URL(`../../assets/raw/models/final/${name}.glb`, import.meta.url).href;
export const FAUNA = (name: string) => new URL(`../../assets/raw/models/fauna/${name}.glb`, import.meta.url).href;

/** Places an instance of a loaded model. */
export function place(res: pc.ContainerResource, parent: pc.Entity, pos: number[], s: number | number[], yaw = 0, extraRot: number[] = [0, 0, 0]): pc.Entity {
  const e = res.instantiateRenderEntity({ castShadows: true, receiveShadows: true });
  const holder = new pc.Entity('model');
  holder.addChild(e);
  holder.setLocalPosition(pos[0], pos[1], pos[2]);
  const sc = typeof s === 'number' ? [s, s, s] : s;
  holder.setLocalScale(sc[0], sc[1], sc[2]);
  holder.setLocalEulerAngles(extraRot[0], yaw + extraRot[1], extraRot[2]);
  parent.addChild(holder);
  return holder;
}

/** Every mesh instance under an entity. */
export function meshInstances(e: pc.Entity): pc.MeshInstance[] {
  return (e.findComponents('render') as pc.RenderComponent[]).flatMap((r) => r.meshInstances);
}

/** Recolours every material of a model (keeps maps), e.g. to darken it or tint it. */
export function tintModel(e: pc.Entity, f: (m: pc.StandardMaterial) => void) {
  const done = new Map<pc.Material, pc.StandardMaterial>();
  for (const mi of meshInstances(e)) {
    const old = mi.material as pc.StandardMaterial;
    let m = done.get(old);
    if (!m) {
      m = old.clone();
      f(m);
      m.update();
      done.set(old, m);
    }
    mi.material = m;
  }
}

/** World-space bounds of everything under an entity. */
export function bounds(e: pc.Entity): pc.BoundingBox {
  const b = new pc.BoundingBox();
  let first = true;
  for (const mi of meshInstances(e)) {
    if (first) b.copy(mi.aabb);
    else b.add(mi.aabb);
    first = false;
  }
  return b;
}
