import * as pc from 'playcanvas';

type V3 = [number, number, number];

/**
 * Epic #843: the pictures on the house's walls: the paintings a framed picture shows, the pennant's felt and a photo
 * frame's own picture, all painted by hand in klad (assets/raw/textures/walls, `paint.py` there), and the photos from
 * Photo Mode a photo frame shows (#857, their small copies from the save, as data URLs). Each picture is a flat quad
 * with its own texture, lit like the wall it hangs on.
 */
const FILES = import.meta.glob('../../assets/raw/textures/walls/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

/** A painted picture's URL by name (`painting-hills`), or the photo's own data URL. */
export function picUrl(img: string): string | undefined {
  if (img.startsWith('data:')) return img;
  for (const [path, url] of Object.entries(FILES)) if (path.split('/').pop() === `${img}.png`) return url;
  return undefined;
}

interface PicGeo {
  pos: number[];
  nrm: number[];
  uv: number[];
  idx: number[];
}

/** Collects the pictures of a room, one geometry per image, and builds a mesh of each. */
export class PicBuilder {
  readonly geo = new Map<string, PicGeo>();

  /** A picture `w` × `h` about `p`, facing `n`, its right edge toward `r`; a pennant is a triangle pointing right. */
  add(img: string, p: V3, w: number, h: number, r: V3, n: V3, shape: 'quad' | 'pennant' = 'quad') {
    let g = this.geo.get(img);
    if (!g) this.geo.set(img, (g = { pos: [], nrm: [], uv: [], idx: [] }));
    const at = (u: number, v: number): V3 => [p[0] + r[0] * u, p[1] + v, p[2] + r[2] * u];
    const base = g.pos.length / 3;
    const corners: [number, number, number, number][] =
      shape === 'pennant'
        ? [[-w / 2, -h / 2, 0, 0], [w / 2, 0, 1, 0.5], [-w / 2, h / 2, 0, 1]]
        : [[-w / 2, -h / 2, 0, 0], [w / 2, -h / 2, 1, 0], [w / 2, h / 2, 1, 1], [-w / 2, h / 2, 0, 1]];
    for (const [u, v, tu, tv] of corners) {
      g.pos.push(...at(u, v));
      g.nrm.push(...n);
      g.uv.push(tu, tv);
    }
    // wound to face along n: (right × up) is n for a viewer in front
    if (shape === 'pennant') g.idx.push(base, base + 1, base + 2);
    else g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  build(device: pc.GraphicsDevice): { img: string; mesh: pc.Mesh }[] {
    const out: { img: string; mesh: pc.Mesh }[] = [];
    for (const [img, g] of this.geo) {
      if (!g.idx.length) continue;
      const m = new pc.Mesh(device);
      m.setPositions(g.pos);
      m.setNormals(g.nrm);
      m.setUvs(0, g.uv);
      m.setIndices(g.idx);
      m.update(pc.PRIMITIVE_TRIANGLES);
      out.push({ img, mesh: m });
    }
    return out;
  }
}

const materials = new Map<string, pc.StandardMaterial>();

/** The material of one picture: its texture once loaded (cream until then), lit like the walls. */
/** #857: whether a picture's image has loaded onto its material (tests and the review). */
export function picLoaded(img: string): boolean {
  return !!materials.get(img)?.diffuseMap;
}

export function picMaterial(device: pc.GraphicsDevice, img: string): pc.StandardMaterial {
  const have = materials.get(img);
  if (have) return have;
  const m = new pc.StandardMaterial();
  m.diffuse = new pc.Color(0.95, 0.92, 0.86);
  m.useMetalness = true;
  m.metalness = 0;
  m.gloss = 0.2;
  m.cull = pc.CULLFACE_NONE;
  m.update();
  materials.set(img, m);
  // photos come and go: keep the cache to the paintings plus a dozen or so photos
  if (materials.size > 40) for (const k of materials.keys()) if (k.startsWith('data:') && k !== img) {
    materials.delete(k);
    break;
  }
  const url = picUrl(img);
  if (url) {
    const el = new Image();
    el.onload = () => {
      const tex = new pc.Texture(device, { name: `wall-pic`, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
      tex.setSource(el);
      m.diffuse = new pc.Color(1, 1, 1);
      m.diffuseMap = tex;
      m.update();
    };
    el.src = url;
  }
  return m;
}

/** Has a picture's texture loaded (tests and the review)? */
export function picLoaded(img: string): boolean {
  return !!materials.get(img)?.diffuseMap;
}
