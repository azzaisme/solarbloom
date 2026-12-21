import * as pc from 'playcanvas';

/**
 * #981 (script 44, the owner's pick C1): a keepsake drawn as one mesh whose roof comes off as a lid (the terrarium:
 * "Leave the lid off", and Bloombot lifts it off and sets it down). The model's triangles are shared out by height:
 * those whose middle is over `seam` (model units) are the lid, the rest the body.
 */
export function splitLid(positions: ArrayLike<number>, indices: ArrayLike<number>, seam: number): { body: number[]; lid: number[] } {
  const body: number[] = [];
  const lid: number[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const a = indices[t];
    const b = indices[t + 1];
    const c = indices[t + 2];
    const y = (positions[a * 3 + 1] + positions[b * 3 + 1] + positions[c * 3 + 1]) / 3;
    (y > seam ? lid : body).push(a, b, c);
  }
  return { body, lid };
}

const cache = new Map<pc.Mesh, { body: pc.Mesh; lid: pc.Mesh } | null>();

/** The two meshes `mesh` splits into at `seam` (cached; null when its vertices can't be read back or nothing is over it). */
export function lidMeshes(mesh: pc.Mesh, seam: number): { body: pc.Mesh; lid: pc.Mesh } | null {
  const hit = cache.get(mesh);
  if (hit !== undefined) return hit;
  let out: { body: pc.Mesh; lid: pc.Mesh } | null = null;
  try {
    const pos: number[] = [];
    const idx: number[] = [];
    mesh.getPositions(pos);
    mesh.getIndices(idx);
    const parts = pos.length && idx.length ? splitLid(pos, idx, seam) : undefined;
    if (parts && parts.lid.length && parts.body.length) {
      const nrm: number[] = [];
      const uv: number[] = [];
      mesh.getNormals(nrm);
      mesh.getUvs(0, uv);
      const make = (tris: number[]) => {
        const m = new pc.Mesh(mesh.device);
        m.setPositions(pos);
        if (nrm.length) m.setNormals(nrm);
        if (uv.length) m.setUvs(0, uv);
        m.setIndices(tris);
        m.update();
        return m;
      };
      out = { body: make(parts.body), lid: make(parts.lid) };
    }
  } catch {
    out = null;
  }
  cache.set(mesh, out);
  return out;
}
