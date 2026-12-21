// The intro's painted panels start as small 3D sets built in the game's own renderer (PlayCanvas) from the game's
// real models, lit like film stills. This page builds one set (?panel=3), renders the whole frame at 1920 × 1200 and
// then each depth layer (sky, far, middle, subject, near) on its own with an alpha mask, for #980's parallax drift.
// tools/intro-sets/shoot.mjs opens it and saves the PNGs; assets/tools/klad_intro_panels.sh paints over them in klad.
import * as pc from 'playcanvas';
import { DEPTHS, depthOf, type Depth } from './kit';
import { buildBoat } from './boat';
import { buildCity, buildFog } from './city';
import { buildWorkshop } from './workshop';

export const W = 1920;
export const H = 1200;

export interface SetInfo {
  /** distance from the camera to what is in focus */
  focus: number;
  /** how many pixels a layer's mask is softened by (its depth-of-field blur) */
  maskBlur?: Partial<Record<Depth, number>>;
  /** called once a frame before rendering (animation poses, held faces) */
  tick?: (dt: number) => void;
  /** whether a layer is in this set at all */
  layers: Depth[];
  /** anything worth printing while setting a set up */
  debug?: unknown;
}

export type SetBuilder = (app: pc.AppBase, root: pc.Entity, camera: pc.Entity, frame: pc.CameraFrame) => Promise<SetInfo>;

const SETS: Record<string, SetBuilder> = { '1': buildCity, '2': buildFog, '3': buildWorkshop, '4': buildBoat };

const canvas = document.getElementById('c') as HTMLCanvasElement;
canvas.width = W;
canvas.height = H;
canvas.style.width = `${W}px`;
canvas.style.height = `${H}px`;
const app = new pc.Application(canvas, { graphicsDeviceOptions: { alpha: true, preserveDrawingBuffer: true, antialias: false } });
app.setCanvasFillMode(pc.FILLMODE_NONE);
app.setCanvasResolution(pc.RESOLUTION_FIXED, W, H);
app.graphicsDevice.maxPixelRatio = 1;

const camera = new pc.Entity('camera');
camera.addComponent('camera', { clearColor: new pc.Color(0, 0, 0, 1), nearClip: 0.05, farClip: 2000, fov: 34 });
app.root.addChild(camera);
const frame = new pc.CameraFrame(app, camera.camera!);
frame.rendering.renderFormats = [pc.PIXELFORMAT_RGBA16F, pc.PIXELFORMAT_RGBA32F];
frame.rendering.samples = 4;
frame.rendering.toneMapping = pc.TONEMAP_ACES2;
const root = new pc.Entity('set');
app.root.addChild(root);
app.start();
app.timeScale = 0;

const step = (info: SetInfo, n = 1) => {
  for (let i = 0; i < n; i++) {
    info.tick?.(1 / 30);
    app.update(1 / 30);
    app.render();
  }
};

const unlitWhite = new pc.StandardMaterial();
unlitWhite.useLighting = false;
unlitWhite.diffuse.set(0, 0, 0);
unlitWhite.emissive.set(1, 1, 1);
unlitWhite.useSkybox = false;
unlitWhite.useFog = false;
unlitWhite.cull = pc.CULLFACE_NONE;
unlitWhite.update();

function grab(): string {
  return canvas.toDataURL('image/png');
}

/** Turns on only the depth layers in `on` (sky stands for the skybox and anything tagged sky). */
function show(on: Set<Depth>) {
  for (const r of app.root.findComponents('render') as pc.RenderComponent[]) {
    const d = depthOf(r.entity) ?? 'middle';
    r.enabled = on.has(d);
  }
  const layers: number[] = [pc.LAYERID_WORLD, pc.LAYERID_DEPTH, pc.LAYERID_IMMEDIATE, pc.LAYERID_UI];
  if (on.has('sky')) layers.splice(1, 0, pc.LAYERID_SKYBOX);
  camera.camera!.layers = layers;
}

/** Merges a colour render and a mask render into one transparent PNG (the mask softened by `blur` pixels). */
async function mergeAlpha(colour: string, mask: string, blur: number): Promise<string> {
  const load = (src: string) =>
    new Promise<HTMLImageElement>((ok) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.src = src;
    });
  const [ci, mi] = await Promise.all([load(colour), load(mask)]);
  const m = document.createElement('canvas');
  m.width = W;
  m.height = H;
  const mg = m.getContext('2d')!;
  if (blur > 0) mg.filter = `blur(${blur}px)`;
  mg.drawImage(mi, 0, 0);
  const md = mg.getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const cg = c.getContext('2d')!;
  cg.drawImage(ci, 0, 0);
  const img = cg.getImageData(0, 0, W, H);
  // the mask is white on transparent: its coverage is the alpha (whichever of red or alpha says more)
  for (let i = 0; i < W * H; i++) img.data[i * 4 + 3] = Math.max(md[i * 4], md[i * 4 + 3]) === 0 ? 0 : Math.min(255, Math.round((md[i * 4] * md[i * 4 + 3]) / 255));
  cg.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

async function renderPanel(id: string, opts: { layers?: boolean } = {}) {
  const build = SETS[id];
  if (!build) throw new Error(`no set for panel ${id}`);
  const info = await build(app, root, camera, frame);
  frame.dof.focusDistance = info.focus;
  frame.update();
  // let shadows, the skinned poses and the volumetric fog settle
  step(info, 8);
  const out: { full: string; layers: Partial<Record<Depth, string>>; debug?: unknown } = { full: '', layers: {}, debug: info.debug };
  show(new Set(DEPTHS));
  step(info, 2);
  out.full = grab();
  if (!opts.layers) return out;

  const camLayersWas = camera.camera!.layers.slice();
  for (let k = 0; k < DEPTHS.length; k++) {
    const d = DEPTHS[k];
    if (!info.layers.includes(d)) continue;
    // colour: this layer and everything behind it, so the layer is whole where nearer things hid it
    show(new Set(DEPTHS.slice(0, k + 1)));
    step(info, 2);
    const colour = grab();
    if (d === 'sky') {
      out.layers[d] = colour;
      continue;
    }
    // mask: this layer alone, unlit white on transparent, no post
    show(new Set([d]));
    const swapped: [pc.MeshInstance, pc.Material | null][] = [];
    for (const r of app.root.findComponents('render') as pc.RenderComponent[]) {
      if (!r.enabled) continue;
      for (const mi of r.meshInstances) {
        swapped.push([mi, mi.material]);
        mi.material = unlitWhite;
      }
    }
    frame.enabled = false;
    const clearWas = camera.camera!.clearColor.clone();
    camera.camera!.clearColor = new pc.Color(0, 0, 0, 0);
    step(info, 1);
    const mask = grab();
    camera.camera!.clearColor = clearWas;
    frame.enabled = true;
    for (const [mi, m] of swapped) if (m) mi.material = m;
    out.layers[d] = await mergeAlpha(colour, mask, info.maskBlur?.[d] ?? 0);
  }
  camera.camera!.layers = camLayersWas;
  show(new Set(DEPTHS));
  return out;
}

(window as unknown as { renderPanel: typeof renderPanel }).renderPanel = renderPanel;
(window as unknown as { pcApp: pc.AppBase }).pcApp = app;

