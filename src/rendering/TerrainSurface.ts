import { lin } from './LinearColor';
import type { BankGeo } from './Shore';

type V = [number, number, number];
// Sample tangents in surface space, including across tile boundaries.
// This keeps lighting and tint continuous even when chunks rebuild separately.
export function surface(
  b: { patch(g: BankGeo): void },
  cols: number,
  rows: number,
  point: (u: number, v: number) => V,
  palette: string[],
  tone: (u: number, v: number) => number,
  reverse = false,
  // Wider tangent samples filter ridges finer than the rendered grid.
  [du, dv]: [number, number] = [0.001, 0.001],
) {
  const pos: number[] = [],
    nrm: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  const colors = palette.map(lin);
  for (let i = 0; i <= cols; i++)
    for (let j = 0; j <= rows; j++) {
      const u = i / cols,
        v = j / rows;
      pos.push(...point(u, v));
      const l = point(u - du, v),
        r = point(u + du, v);
      const a = point(u, Math.max(0, v - dv)),
        d = point(u, Math.min(1, v + dv));
      const x = d[0] - a[0],
        y = d[1] - a[1],
        z = d[2] - a[2];
      const X = r[0] - l[0],
        Y = r[1] - l[1],
        Z = r[2] - l[2];
      const nx = y * Z - z * Y,
        ny = z * X - x * Z,
        nz = x * Y - y * X;
      const length = Math.hypot(nx, ny, nz);
      const k = (reverse ? -1 : 1) / length;
      if (length < 1e-13) nrm.push(0, 1, 0);
      else nrm.push(nx * k, ny * k, nz * k);
      const t = Math.min(colors.length - 1, Math.max(0, tone(u, v)));
      const f = Math.floor(t);
      for (let c = 0; c < 3; c++) col.push(colors[f][c] + (colors[Math.ceil(t)][c] - colors[f][c]) * (t - f));
      if (i === cols || j === rows) continue;
      const p = i * (rows + 1) + j,
        q = p + rows + 1;
      if (reverse) idx.push(p, q + 1, p + 1, p, q, q + 1);
      else idx.push(p, p + 1, q + 1, p, q + 1, q);
    }
  b.patch({ pos, nrm, col, idx });
  return pos;
}
