// Run from the repo root with Node. Keep the inventory usable in a sparse checkout.
import ts from 'typescript';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const git = (...args) => execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024 });
const files = git('ls-files', '-z').toString().split('\0').filter(Boolean);
const read = (path) => (existsSync(path) ? readFileSync(path) : git('show', 'HEAD:' + path));
const output = 'docs/review/mesh-audit/';
mkdirSync(output, { recursive: true });
const rows = [];
const literal = /^(box|sphere|sphereHi|cone|cylinder|capsule|disc|plane|torus|quad)$/;
const helper =
  /^(plainBox|bevelBox|strip|rbox|rcyl|latheAuto|lathe|puff|tube|plate|box|cylinder|cyl|ball|orb|sphere|dome|ring|disc|beam|slab|slabInto|block|quad|rod|bar|sleeve|stoneShape|facetedStoneMesh|cone|ellipsoid|cuboid|capsule|wedge|prism|cube|torus|card|blade|leafShell|(?:create)?(?:Box|Sphere|Plane|Cone|Cylinder|Torus|Capsule)(?:Geometry)?|[a-zA-Z]+Geo)$/;
const clean = (s) => s.replace(/\s+/g, ' ').slice(0, 230);
function category(path) {
  if (/PlotArt|Decor|Clutter|House|Courtyard|OldMarket|Building|Furniture|Shelter/.test(path))
    return 'Buildings and furnishings';
  if (/Tree|Flora|Foliage|Grass|Garden|Hedge|Grove|Crop|BloomArt/.test(path)) return 'Planting';
  if (/Machine|Drone|Farm|Pipe|Wire|Cultivator|Power|Pump/.test(path)) return 'Machines and utilities';
  if (/CatVisual|Visitor|Fauna|Keeper|[Bb]ot|Animal|Critter|Birds|Butterflies|Pollinators/.test(path))
    return 'Characters and wildlife';
  if (/Water|Terrain|Cliff|Island|Falls|Shore|Pond|Ruin|Beach|Digs?Spot|Salvage|Rock/.test(path))
    return 'Terrain, water and salvage';
  if (/ChunkRenderer|GridRenderer|Surface|Road|Fence/.test(path)) return 'World and street props';
  if (
    /Game.ts|Effect|Particle|Guide|Guidance|Sky|Rain|Hologram|Marker|Waymark|Highlight|Preview|Selection|Ribbon|Light|Cursor|Atmosphere|Shadow|ui\//.test(
      path,
    )
  )
    return 'Effects and interface';
  return 'Other and shared geometry';
}
function context(node, source) {
  const names = [];
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isCaseClause(p)) names.push(p.expression.getText(source).replaceAll("'", ''));
    if (
      (ts.isFunctionLike(p) ||
        ts.isClassDeclaration(p) ||
        ts.isPropertyAssignment(p) ||
        ts.isVariableDeclaration(p) ||
        ts.isPropertyDeclaration(p)) &&
      p.name
    )
      names.push(p.name.getText(source));
    if (ts.isIfStatement(p) && p.expression.getWidth(source) < 75 && /===\s*['"]/.test(p.expression.getText(source)))
      names.push(p.expression.getText(source));
  }
  return names.reverse().join(' / ') || 'module';
}
const tsFiles = files.filter((p) => p.startsWith('src/') && p.endsWith('.ts'));
for (const path of tsFiles) {
  const source = ts.createSourceFile(path, read(path).toString(), ts.ScriptTarget.Latest, true);
  function scan(n) {
    let kind, shape;
    if (
      path !== 'src/ui/Icons.ts' &&
      ts.isStringLiteralLike(n) &&
      literal.test(n.text) &&
      !ts.isLiteralTypeNode(n.parent)
    ) {
      shape = n.text;
      kind = ts.isCaseClause(n.parent) || ts.isBinaryExpression(n.parent) ? 'Selector' : 'Primitive';
    } else if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const id = n.expression.getText(source).split('.').at(-1);
      if (helper.test(id) && (path.startsWith('src/rendering/') || n.expression.getText(source).includes('vfx.'))) {
        shape = id;
        kind = id.endsWith('Geo') ? 'Template' : 'Helper';
      } else if (
        ['shape', 'vshape', 'lowGeometry', 'vcMesh'].includes(id) &&
        !n.arguments?.some((a) => ts.isStringLiteralLike(a) && literal.test(a.text))
      ) {
        kind = 'Variable shape';
        shape = id;
      }
    }
    if (kind) {
      const pos = source.getLineAndCharacterOfPosition(n.getStart(source));
      const where = context(n, source);
      const excerpt = clean((ts.isStringLiteralLike(n) ? n.parent : n).getText(source));
      rows.push([kind, category(path), where, shape, path, pos.line + 1, pos.character + 1, '', excerpt]);
    }
    ts.forEachChild(n, scan);
  }
  scan(source);
}
const glbs = files.filter((f) => f.endsWith('.glb'));
for (const path of glbs) {
  const buf = read(path);
  if (buf.toString('ascii', 0, 4) !== 'glTF') throw Error(path);
  const g = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
  const group = /\/(retired|pending)\//.test(path)
    ? 'Pending or retired'
    : path.includes('.lod')
      ? 'Distant asset'
      : path.includes('/final/')
        ? 'Final asset'
        : 'Other asset';
  if (!g.meshes?.length)
    rows.push(['No mesh', group, path.split('/').at(-1), '', path, '', '', '', 'Animation or metadata']);
  for (const [i, m] of (g.meshes || []).entries()) {
    let faces = 0;
    const mats = new Set();
    for (const p of m.primitives) {
      const count = g.accessors[p.indices ?? p.attributes.POSITION].count;
      const mode = p.mode ?? 4;
      faces += mode === 4 ? Math.floor(count / 3) : mode === 5 || mode === 6 ? Math.max(count - 2, 0) : 0;
      mats.add(g.materials?.[p.material]?.name ?? 'default');
    }
    const name = m.name || 'mesh ' + i;
    const nodes = g.nodes.filter((n) => n.mesh === i).map((n) => n.name || 'unnamed');
    const signal = /^(box|cube|sphere|cone|cylinder|plane|torus|icosphere|capsule)([._ 0-9-]|$)/i.test(name)
      ? 'Basic name'
      : faces <= 120
        ? 'Low count'
        : 'Inspect';
    rows.push([
      'GLB mesh',
      group,
      name,
      signal,
      path,
      '',
      i,
      faces,
      clean(nodes.join(', ') + ' · ' + [...mats].join(', ')),
    ]);
  }
}
const columns = [
  'Kind',
  'Group',
  'Object or function',
  'Shape or signal',
  'File',
  'Line',
  'Column or mesh index',
  'Triangles',
  'Source or node and material names',
];
const csv = (v) => '"' + String(v).replaceAll('"', '""') + '"';
writeFileSync(output + 'meshes.csv', [columns, ...rows].map((row) => row.map(csv).join(',')).join('\n') + '\n');
const counts = {};
for (const r of rows) counts[r[0]] = (counts[r[0]] || 0) + 1;
console.log({ sources: tsFiles.length, assets: glbs.length, counts });
const data = JSON.stringify(rows).replaceAll('<', '\\u003c');
const html = readFileSync('scripts/mesh-audit.template.html', 'utf8')
  .replace('/*ROWS*/', () => data)
  .replace('/*TOTALS*/', () => tsFiles.length + ' source files · ' + glbs.length + ' GLB files');
writeFileSync(output + 'index.html', html);

// A directly readable list for GitHub. Preserve the full path and source in the CSV.
const listing = [
  '# Shape references by object',
  '',
  'Each entry links to the first source line in its group. Counts show references within the same scope. The [full inventory](meshes.csv) includes helpers, selectors, template calls and individual imported meshes.',
  '',
];
const direct = rows.filter((r) => r[0] === 'Primitive');
for (const file of [...new Set(direct.map((r) => r[4]))]) {
  const refs = direct.filter((r) => r[4] === file);
  listing.push(
    '## ' + file.split('/').at(-1) + ' · ' + refs.length,
    '',
    '| Object or function | Shape references |',
    '|---|---|',
  );
  for (const name of [...new Set(refs.map((r) => r[2]))]) {
    const items = refs.filter((r) => r[2] === name);
    const counts = new Map();
    for (const item of items) counts.set(item[3], 1 + (counts.get(item[3]) || 0));
    const shapes = [...counts].map(([shape, n]) => shape + (n === 1 ? '' : ' × ' + n)).join(', ');
    const label = name.replaceAll('|', '&#124;').replaceAll('[', '(').replaceAll(']', ')');
    listing.push('| [`' + label + '`](../../../' + file + '#L' + items[0][5] + ') | ' + shapes + ' |');
  }
  listing.push('');
}
listing.push(
  '## Imported meshes with at most 120 triangles',
  '',
  'This includes intentional low-detail models and small parts of detailed objects.',
  '',
  '| File | Mesh | Triangles | Group |',
  '|---|---|---:|---|',
);
for (const [, group, name, , file, , , tris] of rows.filter((r) => r[0] === 'GLB mesh' && r[3] === 'Low count')) {
  listing.push(
    '| [' + file.split('/').at(-1) + '](../../../' + file + ') | ' + name + ' | ' + tris + ' | ' + group + ' |',
  );
}
writeFileSync(output + 'objects.md', listing.join('\n') + '\n');
