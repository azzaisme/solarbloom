// Panel 3, "One lamp": the maker's workshop on the mainland at night. A desk lamp over a page of drawings of a small
// round robot and a pencil; on the bench under the window Bloombot lies asleep under a folded cloth, eyes dark; a
// sparrow on the sill looks in; through the window, across the bay, the dark island and the old causeway sinking
// into the water between. The chair is pushed back, empty. No people.
//
// Built from the game's own models (Bloombot, the workbench, the journal desk, the shelf and keepsakes, the causeway,
// the towers, the Clock Tower, the Signal Mast, the pigeon recoloured as a sparrow) plus the new pieces this panel
// needs: the room, its window, the chair, the cloth, the page and pencil, the sea and the island's shore.
import * as pc from 'playcanvas';
import { BloombotVisuals } from '../../src/rendering/BloombotVisuals';
import { surfacePoints } from '../../src/rendering/SkinSurface';
import { bounds, canvasTexture, depth, FAUNA, loadModel, mat, meshEntity, meshInstances, MODEL, mottle, noiseNormal, place, planks, prim, rgb, rng, tintModel } from './kit';
import type { SetBuilder } from './render';

/** the room: floor at y 0, back wall's inner face at z -3, camera looking towards -z */
const WALL_Z = -3;
const WALL_T = 0.28;
const WIN = { x0: -1.05, x1: 1.55, y0: 1.45, y1: 3.15 };
/** props are scaled from the game's island scale up to the maker's (a person's furniture beside a small robot) */
const S = 1.25;
/** the workbench's top, as a share of its model height scale (measured) */
const BENCH_TOP = 0.92;
/** the sea's level, below the bluff the workshop stands on */
const SEA = -9;
/** the moon: where its disc hangs (seen through the window) and where its light comes from */
const MOON_DIR = new pc.Vec3(0.2, 0.15, -1).normalize();
/** which way the moonlight travels: down, into the room and to the right, so its shafts cross the frame */
const MOONLIGHT_TRAVEL = new pc.Vec3(-0.55, -0.28, 1);

/** The night sky behind everything: deep blue overhead, a pale band at the horizon, stars. */
function skyTexture(app: pc.AppBase): pc.Texture {
  const r = rng(31);
  return canvasTexture(
    app,
    2048,
    1024,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#060b1c');
      gr.addColorStop(0.3, '#0d1a36');
      gr.addColorStop(0.44, '#25406a');
      gr.addColorStop(0.49, '#5a7c9e');
      gr.addColorStop(0.5, '#3c5878');
      gr.addColorStop(0.53, '#14243a');
      gr.addColorStop(1, '#070d18');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const y = Math.pow(r(), 1.4) * h * 0.46;
        const a = 0.25 + r() * 0.7 * (1 - y / (h * 0.5));
        g.fillStyle = `rgba(225,235,255,${a.toFixed(2)})`;
        const s = r() < 0.06 ? 2.2 : 1.1;
        g.fillRect(r() * w, y, s, s);
      }
    },
    { equirect: true },
  );
}

/** The page of drawings: Bloombot sketched front and side, its leaves, a few measuring lines. */
function pageTexture(app: pc.AppBase): pc.Texture {
  const r = rng(7);
  return canvasTexture(app, 1024, 1400, (g, w, h) => {
    g.fillStyle = '#efe4cc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(150,120,80,${0.02 + r() * 0.04})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 20 + r() * 120, 0, Math.PI * 2);
      g.fill();
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const pencil = (a: number, lw = 3) => {
      g.strokeStyle = `rgba(52,46,44,${a})`;
      g.lineWidth = lw;
    };
    const sketchEgg = (cx: number, cy: number, s: number) => {
      for (let pass = 0; pass < 3; pass++) {
        pencil(0.55 - pass * 0.12, 3.2 - pass * 0.6);
        g.beginPath();
        for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.05) {
          const x = cx + Math.sin(t) * s * (0.82 + 0.06 * Math.cos(t)) + (r() - 0.5) * 2;
          const y = cy - Math.cos(t) * s + (r() - 0.5) * 2;
          if (t === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      // the visor
      pencil(0.6, 3);
      g.beginPath();
      g.ellipse(cx, cy + s * 0.05, s * 0.6, s * 0.42, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(52,46,44,0.18)';
      g.fill();
      // eyes
      g.fillStyle = 'rgba(52,46,44,0.7)';
      g.beginPath();
      g.ellipse(cx - s * 0.22, cy + s * 0.02, s * 0.07, s * 0.11, 0, 0, Math.PI * 2);
      g.ellipse(cx + s * 0.22, cy + s * 0.02, s * 0.07, s * 0.11, 0, 0, Math.PI * 2);
      g.fill();
      // leaves and antenna
      pencil(0.55, 2.6);
      g.beginPath();
      g.moveTo(cx, cy - s);
      g.quadraticCurveTo(cx - s * 0.5, cy - s * 1.5, cx - s * 0.62, cy - s * 1.2);
      g.quadraticCurveTo(cx - s * 0.3, cy - s * 1.05, cx, cy - s);
      g.moveTo(cx, cy - s);
      g.quadraticCurveTo(cx + s * 0.5, cy - s * 1.5, cx + s * 0.62, cy - s * 1.2);
      g.quadraticCurveTo(cx + s * 0.3, cy - s * 1.05, cx, cy - s);
      g.stroke();
      // side rings
      g.beginPath();
      g.arc(cx - s * 0.84, cy + s * 0.05, s * 0.12, 0, Math.PI * 2);
      g.arc(cx + s * 0.84, cy + s * 0.05, s * 0.12, 0, Math.PI * 2);
      g.stroke();
    };
    sketchEgg(330, 420, 190);
    // the body, small, under the head
    pencil(0.5, 3);
    g.beginPath();
    g.ellipse(330, 760, 120, 140, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(330, 740, 38, 0, Math.PI * 2);
    g.stroke();
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(330 + sx * 90, 870);
      g.lineTo(330 + sx * 85, 980);
      g.lineTo(330 + sx * 120, 990);
      g.stroke();
    }
    // a second, smaller head turned to the side
    sketchEgg(780, 330, 110);
    // a leaf study
    pencil(0.5, 2.4);
    g.beginPath();
    g.moveTo(700, 820);
    g.bezierCurveTo(780, 680, 900, 700, 920, 760);
    g.bezierCurveTo(880, 840, 780, 860, 700, 820);
    g.moveTo(700, 820);
    g.lineTo(900, 750);
    g.stroke();
    // measuring lines and scribbled notes (unreadable at this size)
    pencil(0.35, 2);
    g.beginPath();
    g.moveTo(90, 200);
    g.lineTo(90, 1000);
    g.moveTo(75, 200);
    g.lineTo(105, 200);
    g.moveTo(75, 1000);
    g.lineTo(105, 1000);
    g.stroke();
    for (let line = 0; line < 9; line++) {
      const y = 1080 + line * 30;
      let x = 90 + r() * 30;
      pencil(0.3, 2);
      g.beginPath();
      g.moveTo(x, y);
      const end = 380 + r() * 500;
      while (x < end) {
        x += 6 + r() * 10;
        g.lineTo(x, y + (r() - 0.5) * 9);
      }
      g.stroke();
    }
    // a circled detail
    pencil(0.45, 2.4);
    g.beginPath();
    g.arc(800, 1000, 80, 0, Math.PI * 2);
    g.stroke();
  });
}

/** A rod (cylinder) from a to b. */
function rod(app: pc.AppBase, parent: pc.Entity, m: pc.Material, a: pc.Vec3, b: pc.Vec3, r: number): pc.Entity {
  const e = prim(app, parent, 'cylinder', m, [0, 0, 0], [r * 2, a.distance(b), r * 2]);
  e.setPosition(a.clone().add(b).mulScalar(0.5));
  e.lookAt(b);
  e.rotateLocal(-90, 0, 0);
  return e;
}

/**
 * The maker's desk lamp (a new piece): a weighted round foot, two arms with a spring between, and a deep shade aimed
 * at `aim`, a warm bulb glowing inside. Returns where the bulb is and where the lamp points.
 */
function deskLamp(app: pc.AppBase, parent: pc.Entity, base: pc.Vec3, aim: pc.Vec3): { pos: pc.Vec3; aim: pc.Vec3 } {
  const metal = mat({ color: '#2f4a3e', gloss: 0.62, metal: 0.55 });
  const brass = mat({ color: '#c79a4a', gloss: 0.7, metal: 0.9 });
  const inner = mat({ color: '#f4e2c0', gloss: 0.3, twoSided: true });
  const e = new pc.Entity('desk-lamp');
  parent.addChild(e);
  prim(app, e, 'cylinder', metal, [base.x, base.y + 0.025, base.z], [0.24, 0.05, 0.24]);
  prim(app, e, 'cylinder', brass, [base.x, base.y + 0.055, base.z], [0.06, 0.02, 0.06]);
  const elbow = base.clone().add(new pc.Vec3(0.05, 0.5, -0.12));
  const headAt = elbow.clone().add(new pc.Vec3(-0.22, 0.12, 0.2));
  rod(app, e, brass, base.clone().add(new pc.Vec3(0, 0.06, 0)), elbow, 0.012);
  rod(app, e, brass, base.clone().add(new pc.Vec3(0.03, 0.06, 0)), elbow.clone().add(new pc.Vec3(0.03, 0, 0)), 0.006);
  prim(app, e, 'sphere', brass, [elbow.x, elbow.y, elbow.z], [0.045, 0.045, 0.045]);
  rod(app, e, brass, elbow, headAt, 0.011);
  // the shade: an open cone, its mouth towards `aim`
  const shade = new pc.Entity('shade');
  e.addChild(shade);
  shade.setPosition(headAt);
  shade.lookAt(aim);
  shade.rotateLocal(90, 0, 0);
  prim(app, shade, 'cone', metal, [0, -0.07, 0], [0.24, 0.17, 0.24]);
  prim(app, shade, 'cone', inner, [0, -0.08, 0], [0.225, 0.16, 0.225], [0, 0, 0], false);
  prim(app, shade, 'cylinder', metal, [0, 0.02, 0], [0.08, 0.05, 0.08]);
  const bulbAt = new pc.Vec3();
  shade.getWorldTransform().transformPoint(new pc.Vec3(0, -0.08, 0), bulbAt);
  prim(app, e, 'sphere', mat({ color: '#000000', emissive: '#ffe2b0', emissiveIntensity: 30 }), [bulbAt.x, bulbAt.y, bulbAt.z], [0.075, 0.075, 0.075], [0, 0, 0], false);
  // the light sits just below the bulb so the shade does not shadow it
  const dir = aim.clone().sub(bulbAt).normalize();
  return { pos: bulbAt.clone().add(dir.clone().mulScalar(0.06)), aim };
}

/** A plain wooden chair, pushed back from the desk. */
function chair(app: pc.AppBase, parent: pc.Entity, wood: pc.Material): pc.Entity {
  const c = new pc.Entity('chair');
  parent.addChild(c);
  const seatY = 0.74;
  prim(app, c, 'box', wood, [0, seatY, 0], [0.62, 0.06, 0.58]);
  for (const [x, z] of [
    [-0.27, -0.25],
    [0.27, -0.25],
    [-0.27, 0.25],
    [0.27, 0.25],
  ])
    prim(app, c, 'cylinder', wood, [x, seatY / 2, z], [0.06, seatY, 0.06], [z > 0 ? 3 : -3, 0, x > 0 ? -3 : 3]);
  // stretchers
  prim(app, c, 'box', wood, [0, 0.22, -0.25], [0.5, 0.035, 0.035]);
  prim(app, c, 'box', wood, [0, 0.22, 0.25], [0.5, 0.035, 0.035]);
  // the back: two posts, a top rail and three spindles
  for (const x of [-0.27, 0.27]) prim(app, c, 'cylinder', wood, [x, seatY + 0.42, -0.27], [0.065, 0.86, 0.065], [-6, 0, 0]);
  prim(app, c, 'box', wood, [0, seatY + 0.8, -0.31], [0.66, 0.12, 0.05], [-6, 0, 0]);
  for (const x of [-0.13, 0, 0.13]) prim(app, c, 'cylinder', wood, [x, seatY + 0.42, -0.29], [0.03, 0.7, 0.03], [-6, 0, 0]);
  return c;
}

/**
 * The folded cloth over Bloombot: a sheet draped over its body from the shoulders to the feet (the head stays out,
 * resting on a folded pad), tenting over it, lying flat on the bench and hanging over the bench's front edge.
 */
function cloth(app: pc.AppBase, parent: pc.Entity, body: pc.BoundingBox, pts: number[], top: number, front: number, m: pc.Material, headAtMinX: boolean): pc.Entity {
  const N = 72;
  const len = body.halfExtents.x * 2;
  const neck = headAtMinX ? body.getMin().x + len * 0.5 : body.getMax().x - len * 0.5;
  const x0 = headAtMinX ? neck : body.getMin().x - 0.28;
  const x1 = headAtMinX ? body.getMax().x + 0.26 : neck;
  const z0 = body.getMin().z - 0.3;
  // a short, neat fold over the bench's front edge (a long fall read as legs under a sheet)
  const hang = 0.13;
  const z1 = front + hang;
  // body as an ellipsoid on the bench
  const c = body.center;
  const he = body.halfExtents;
  // centred on the body under the cloth (neck to feet, not the head), long enough to cover the feet
  const bodyMid = (neck + (headAtMinX ? body.getMax().x : body.getMin().x)) / 2;
  const rx = Math.abs((headAtMinX ? body.getMax().x : body.getMin().x) - neck) * 0.5 * 1.45;
  const rz = he.z * 0.95;
  // the bounds take in the head, the tallest part: the body under the cloth is about half as high
  const bodyTop = top + (body.getMax().y - top) * 0.7 + 0.04;
  const hgt: number[][] = [];
  for (let j = 0; j <= N; j++) {
    hgt.push([]);
    for (let i = 0; i <= N; i++) {
      const x = x0 + ((x1 - x0) * i) / N;
      const z = z0 + ((z1 - z0) * j) / N;
      const q = ((x - bodyMid) / rx) ** 2 + ((z - c.z) / rz) ** 2;
      // a flattened dome: level over the body, falling away at its edges
      hgt[j].push(q < 1 ? top + (bodyTop - top) * Math.sqrt(1 - q * q) : top);
    }
  }
  // and never lower than Bloombot's own body under it (its vertices past the neck, the head left out), so no part of
  // it pokes through the cloth
  {
    const cx = (x1 - x0) / N;
    const cz = (z1 - z0) / N;
    for (let k = 0; k < pts.length; k += 3) {
      const x = pts[k];
      // the neck end is left to the tent: the propped-up head's collar stands tall there
      if (headAtMinX ? x < neck + 0.1 : x > neck - 0.1) continue;
      const i0 = Math.round((x - x0) / cx);
      const j0 = Math.round((pts[k + 2] - z0) / cz);
      for (let dj = -2; dj <= 2; dj++)
        for (let di = -2; di <= 2; di++) {
          const i = i0 + di;
          const j = j0 + dj;
          if (i < 0 || j < 0 || i > N || j > N) continue;
          hgt[j][i] = Math.max(hgt[j][i], Math.min(pts[k + 1] + 0.04, bodyTop + 0.03));
        }
    }
  }
  // tent it: the cloth spans from the body's top out to the bench, so blur upwards a few times
  for (let pass = 0; pass < 14; pass++) {
    const nb = hgt.map((row) => row.slice());
    for (let j = 1; j < N; j++)
      for (let i = 1; i < N; i++) {
        const avg = (hgt[j][i - 1] + hgt[j][i + 1] + hgt[j - 1][i] + hgt[j + 1][i]) / 4;
        nb[j][i] = Math.max(hgt[j][i], avg * 0.985 + top * 0.015);
      }
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) hgt[j][i] = nb[j][i];
  }
  const r = rng(11);
  const folds = Array.from({ length: 7 }, () => ({ f: 9 + r() * 22, p: r() * 6.28, a: 0.004 + r() * 0.009, dir: r() - 0.5 }));
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = x0 + ((x1 - x0) * i) / N;
      const z = z0 + ((z1 - z0) * j) / N;
      let wrinkle = 0;
      for (const f of folds) wrinkle += f.a * Math.sin((x + z * f.dir) * f.f + f.p);
      // on the bench it lies just above the boards, wrinkles and all (a wrinkle below the top let the wood show through)
      let y = Math.max(top + 0.008, hgt[j][i] + 0.006 + wrinkle * (hgt[j][i] > top + 0.02 ? 1 : 0.5));
      let zz = z;
      let xx = x;
      if (z > front) {
        // over the edge: the cloth falls, swinging a little and gathering in soft folds
        const d = z - front;
        zz = front + 0.012 + Math.max(0, wrinkle) * 0.6;
        y = Math.min(top + 0.008, top + 0.008 - d * 1.0 + wrinkle * 0.3);
        xx = x + Math.sin(d * 4 + x * 2) * 0.01;
      }
      // a folded hem at the shoulder end: lift the edge row so it reads as a fold
      const edge = headAtMinX ? i / N : 1 - i / N;
      if (edge < 0.04) y += 0.025 * (1 - edge / 0.04);
      pos.push(xx, y, zz);
      uv.push(i / N, j / N);
    }
  const idx: number[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
    }
  return meshEntity(app, parent, 'cloth', pos, uv, idx, m);
}

/** A tea-towel weave: soft blue-grey with a band of darker stripes near one end. */
function clothTexture(app: pc.AppBase): pc.Texture {
  const r = rng(5);
  return canvasTexture(app, 1024, 1024, (g, w, h) => {
    g.fillStyle = '#8d9fb2';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,30,0.05)';
      g.fillRect(r() * w, r() * h, 1 + r() * 30, 1);
    }
    for (const [x, ww] of [
      [0.1, 0.035],
      [0.16, 0.012],
      [0.19, 0.012],
      [0.86, 0.035],
    ]) {
      g.fillStyle = '#2f4766';
      g.fillRect(x * w, 0, ww * w, h);
    }
    g.fillStyle = '#e6dcc6';
    g.fillRect(0.135 * w, 0, 0.01 * w, h);
  });
}

/**
 * Bloombot's vertices below the head (x, y, z triples): the head is a ball between its Head and head_end bones, and
 * every vertex inside that ball (with a margin) is left out, so the cloth drapes the body only.
 */
function bodyPoints(model: pc.Entity): number[] {
  const all = surfacePoints(model);
  const a = model.findByName('Head')?.getPosition();
  const b = model.findByName('head_end')?.getPosition();
  if (!a || !b) return all;
  const c = a.clone().add(b).mulScalar(0.5);
  const r = a.distance(b) * 0.62 + 0.04;
  const out: number[] = [];
  for (let k = 0; k < all.length; k += 3) {
    const dx = all[k] - c.x;
    const dy = all[k + 1] - c.y;
    const dz = all[k + 2] - c.z;
    if (dx * dx + dy * dy + dz * dz > r * r) out.push(all[k], all[k + 1], all[k + 2]);
  }
  return out;
}

export const buildWorkshop: SetBuilder = async (app, root, camera, frame) => {
  const scene = app.scene;
  // ---- the sky, the fog and the air
  const sky = skyTexture(app);
  scene.skybox = pc.EnvLighting.generateSkyboxCubemap(sky);
  const lighting = pc.EnvLighting.generateLightingSource(sky);
  scene.envAtlas = pc.EnvLighting.generateAtlas(lighting);
  scene.skyboxIntensity = 1;
  scene.skyboxMip = 0;
  scene.ambientLight = new pc.Color(0.06, 0.075, 0.12);
  scene.fog.type = pc.FOG_EXP2;
  scene.fog.color = rgb('#1f3452');
  scene.fog.density = 0.0105;
  scene.exposure = 1;
  // the camera's own fog settings, or the forward pass under CameraFrame draws without fog
  camera.camera!.fog = scene.fog;

  const debug: Record<string, unknown> = { fog: [scene.fog.type, scene.fog.density] };
  const room = depth(new pc.Entity('room'), 'middle');
  const outside = depth(new pc.Entity('outside'), 'far');
  const near = depth(new pc.Entity('near'), 'near');
  const subject = depth(new pc.Entity('subject'), 'subject');
  const skyGroup = depth(new pc.Entity('sky'), 'sky');
  for (const e of [room, outside, near, subject, skyGroup]) root.addChild(e);

  // ---- materials
  const plaster = mat({ color: '#e2cfae', map: mottle(app, '#e8d8bb', ['#d4bc97aa', '#f3e6cc99', '#c9ad86aa', '#bfa27c66'], 3), tiling: [2, 2], normalMap: noiseNormal(app, 256, 4, 300, 4, 22), bumpiness: 0.6, gloss: 0.12 });
  const floorWood = mat({ color: '#ffffff', map: planks(app, 9, ['#7a4d2e', '#6e4428', '#835636', '#704a2d', '#62402a']), tiling: [2.2, 2.2], gloss: 0.38 });
  const darkWood = mat({ color: '#5a3a24', map: mottle(app, '#6a4429', ['#5a361faa', '#7a5234aa', '#4c2e1a88'], 8, 256, 120), gloss: 0.3 });
  // faded sage green, as the workshop's window frame looks from outside (#982 builds the outside on the mainland shore)
  const frameWood = mat({ color: '#8a9a7e', map: mottle(app, '#8a9a7e', ['#7a8a6eaa', '#9aaa8caa', '#6e7a64aa'], 12, 256, 120), gloss: 0.3 });
  const chairWood = mat({ color: '#8a5a36', map: mottle(app, '#8a5a36', ['#7a4c2caa', '#9a6a44aa', '#6a3e22aa'], 13, 256, 160), gloss: 0.42 });
  const rock = mat({ color: '#2a2a30', map: mottle(app, '#3a3634', ['#2a2624aa', '#4a4440aa'], 21), gloss: 0.15 });
  const seaNormal = noiseNormal(app, 512, 17, 900, 3, 14, 3);
  const sea = mat({ color: '#0e1d30', gloss: 0.93, metal: 0.0, normalMap: seaNormal, bumpiness: 0.55, tiling: [260, 260] });
  (sea as pc.StandardMaterial).useMetalnessSpecularColor = false;

  // ---- the room
  const L = -3.4;
  const R = 3.8;
  const TOP = 4.2;
  // floor and ceiling
  prim(app, room, 'box', floorWood, [0.2, -0.05, 0.5], [R - L, 0.1, 8]);
  prim(app, room, 'box', plaster, [0.2, TOP + 0.05, 0.5], [R - L, 0.1, 8]);
  // the back wall around the window opening
  const wz = WALL_Z - WALL_T / 2;
  prim(app, room, 'box', plaster, [(L + WIN.x0) / 2, TOP / 2, wz], [WIN.x0 - L, TOP, WALL_T]);
  prim(app, room, 'box', plaster, [(WIN.x1 + R) / 2, TOP / 2, wz], [R - WIN.x1, TOP, WALL_T]);
  prim(app, room, 'box', plaster, [(WIN.x0 + WIN.x1) / 2, WIN.y0 / 2, wz], [WIN.x1 - WIN.x0, WIN.y0, WALL_T]);
  prim(app, room, 'box', plaster, [(WIN.x0 + WIN.x1) / 2, (WIN.y1 + TOP) / 2, wz], [WIN.x1 - WIN.x0, TOP - WIN.y1, WALL_T]);
  // side walls
  prim(app, room, 'box', plaster, [L - 0.1, TOP / 2, 0.5], [0.2, TOP, 8]);
  prim(app, room, 'box', plaster, [R + 0.1, TOP / 2, 0.5], [0.2, TOP, 8]);
  // skirting and a rafter
  prim(app, room, 'box', darkWood, [0.2, 0.09, WALL_Z + 0.02], [R - L, 0.18, 0.05]);
  prim(app, room, 'box', darkWood, [0.2, TOP - 0.2, WALL_Z + 0.25], [R - L, 0.32, 0.26]);
  prim(app, room, 'box', darkWood, [0.2, TOP - 0.2, 0.4], [R - L, 0.32, 0.26]);
  prim(app, room, 'box', darkWood, [-1.6, TOP - 0.35, -1.3], [0.22, 0.22, 4.2]);
  // the window: a deep frame, a cross of glazing bars, a sill inside and out
  const fx = (WIN.x0 + WIN.x1) / 2;
  const fy = (WIN.y0 + WIN.y1) / 2;
  const fw = WIN.x1 - WIN.x0;
  const fh = WIN.y1 - WIN.y0;
  for (const [x, w] of [
    [WIN.x0 + 0.04, 0.08],
    [WIN.x1 - 0.04, 0.08],
  ])
    prim(app, room, 'box', frameWood, [x, fy, wz], [w, fh, WALL_T + 0.02]);
  prim(app, room, 'box', frameWood, [fx, WIN.y1 - 0.04, wz], [fw, 0.08, WALL_T + 0.02]);
  prim(app, room, 'box', frameWood, [fx, fy, wz - 0.05], [0.05, fh, 0.05]);
  prim(app, room, 'box', frameWood, [fx, WIN.y0 + fh * 0.62, wz - 0.05], [fw, 0.05, 0.05]);
  prim(app, room, 'box', frameWood, [fx, WIN.y0 - 0.03, WALL_Z + 0.1], [fw + 0.2, 0.06, 0.28]);
  prim(app, room, 'box', frameWood, [fx, WIN.y0 - 0.04, WALL_Z - WALL_T - 0.1], [fw + 0.16, 0.06, 0.26]);
  // a lantern hanging from the beam, unlit
  const models = await Promise.all(
    ['keepsake-shelf', 'keepsake-orrery', 'keepsake-cuckoo-clock', 'keepsake-water-jug', 'crate', 'storage-chest', 'lantern', 'causeway-span', 'causeway-broken', 'clock-tower', 'signal-mast', 'solar-spire', 'sky-observatory', 'house-cottage', 'house-two-storey', 'salvage-gears', 'salvage-copper'].map((n) => loadModel(app, MODEL(n)).then((res) => [n, res] as const)),
  );
  const M = Object.fromEntries(models) as Record<string, pc.ContainerResource>;

  // the bench under the window, where Bloombot lies
  const benchX = 0.05;
  const benchZ = WALL_Z + 0.43 * S + 0.02;
  // a plain plank bench (new: the game's workbench has its own lamp built in, whose dark shade against the window
  // read as a person's head and shoulders)
  const BW = 2.3;
  const BD = 0.95;
  const bench = new pc.Entity('bench');
  room.addChild(bench);
  const benchWood = mat({ color: '#ffffff', map: planks(app, 31, ['#9a6a42', '#8e603a', '#a3734a', '#875a36']), tiling: [1, 0.5], gloss: 0.35 });
  prim(app, bench, 'box', benchWood, [benchX, BENCH_TOP * S - 0.03, benchZ], [BW, 0.06, BD]);
  prim(app, bench, 'box', darkWood, [benchX, BENCH_TOP * S - 0.12, benchZ + BD / 2 - 0.04], [BW - 0.1, 0.12, 0.04]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) prim(app, bench, 'box', darkWood, [benchX + sx * (BW / 2 - 0.08), (BENCH_TOP * S - 0.06) / 2, benchZ + sz * (BD / 2 - 0.08)], [0.08, BENCH_TOP * S - 0.06, 0.08]);
  // the shelf on the left wall, keepsakes on it and about
  place(M['keepsake-shelf'], room, [L + 0.42, 0, -1.9], S, 90);
  place(M['keepsake-cuckoo-clock'], room, [-2.3, 2.62, WALL_Z + 0.02], 1.1, 0, [0, 0, 0]).setLocalPosition(-2.25, 2.4, WALL_Z + 0.25);
  place(M['storage-chest'], room, [-2.3, 0, -2.3], S * 0.85, 12);
  place(M.crate, room, [2.4, 0, -2.45], S * 0.9, -8);
  place(M.crate, room, [2.55, 0.98, -2.5], S * 0.6, 20);
  place(M['salvage-gears'], room, [2.55, 1.6, -2.45], 0.9, 30);
  place(M['keepsake-water-jug'], room, [WIN.x1 - 0.3, WIN.y0, WALL_Z + 0.12], 0.7, -30);
  place(M.lantern, room, [-1.6, TOP - 0.46, -1.0], 1.5);

  // ---- Bloombot, asleep on the bench, under its cloth
  const botRoot = new pc.Entity('bot-holder');
  subject.addChild(botRoot);
  const bot = new BloombotVisuals(app, botRoot);
  const bi = bot as unknown as { loaded: boolean; model?: pc.Entity; faceMat?: pc.StandardMaterial; root: pc.Entity };
  while (!bi.loaded) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 900));
  const anim = bi.model!.anim!;
  anim.baseLayer!.transition('doze', 0);
  app.timeScale = 1;
  app.update(1.2);
  app.timeScale = 0;
  // asleep: the visor shows two closed, curved eyes, softly lit. The game's own closed-eye frame (the face sheet's
  // first, the happy arcs) drawn upside down, so the arcs bow down as a sleeper's do
  const face = bi.faceMat!;
  bot.setFace('happy', 1e9);
  for (let i = 0; i < 100 && !face.emissiveMap; i++) await new Promise((r) => setTimeout(r, 50));
  face.emissiveMapTiling.set(1 / 7, -1);
  face.emissiveMapOffset.set(0, 1);
  face.emissiveIntensity = 1.1;
  face.gloss = 0.92;
  face.update();
  for (const mi of meshInstances(bi.model!)) {
    const m = mi.material as pc.StandardMaterial;
    // asleep: the cyan trim (chest light, ear lights, seams) and the antenna bulb glow only faintly
    if (m.name === 'bloombot_glow' || m.name === 'bloombot_glow_green' || m.name === 'bloombot_bulb') {
      const d = m.clone();
      d.name = m.name;
      d.emissiveIntensity = m.name === 'bloombot_glow' ? 0.35 : 0.15;
      d.update();
      mi.material = d;
    }
  }
  // lying on its side along the bench, head to the left, face to the room
  app.render();
  const benchB = new pc.BoundingBox(new pc.Vec3(benchX, (BENCH_TOP * S) / 2, benchZ), new pc.Vec3(BW / 2, (BENCH_TOP * S) / 2, BD / 2));
  const benchTop = BENCH_TOP * S;
  const botAt = new pc.Vec3(benchX - 0.05, benchTop, benchZ - 0.08);
  // laid on its side (roll), then turned a little so its face and head come round towards the room
  const Q = new URLSearchParams(location.search);
  const yawQ = Number(Q.get('yaw') ?? 0);
  const rollQ = Number(Q.get('roll') ?? 84);
  const lay = new pc.Quat().setFromEulerAngles(0, yawQ, 0).mul(new pc.Quat().setFromEulerAngles(0, 0, rollQ)).mul(new pc.Quat().setFromEulerAngles(-6, 0, 0));
  bi.root.setLocalRotation(lay);
  bi.root.setLocalPosition(botAt.x, botAt.y + 0.3, botAt.z);
  app.update(0);
  app.render();
  // settle it onto the bench top
  const bb = bounds(bi.model!);
  bi.root.translate(0, benchTop - bb.getMin().y + 0.01, 0);
  app.update(0);
  app.render();
  // the upper arm (its left, facing up once it lies on its side) lowered to lie along its body, as a sleeper's does,
  // so the cloth lies smooth over it; the pose is frozen first so the clip does not put it back
  anim.enabled = false;
  const arm = bi.model!.findByName('LeftArm');
  const fore = bi.model!.findByName('LeftForeArm');
  const hand = bi.model!.findByName('LeftHand');
  if (arm && fore && hand) {
    const turn = (bone: pc.GraphNode, child: pc.GraphNode, want: pc.Vec3) => {
      const now = child.getPosition().clone().sub(bone.getPosition()).normalize();
      const axis = new pc.Vec3().cross(now, want);
      const ang = Math.acos(Math.max(-1, Math.min(1, now.dot(want))));
      if (axis.length() < 1e-6) return;
      const q = new pc.Quat().setFromAxisAngle(axis.normalize(), (ang * 180) / Math.PI);
      bone.setRotation(q.mul(bone.getRotation()));
    };
    turn(arm, fore, new pc.Vec3(1, -0.95, 0.2).normalize());
    turn(fore, hand, new pc.Vec3(1, -0.9, 0.3).normalize());
  }
  app.render();
  const body = bounds(bi.model!);
  // its head propped up a little on the pad, turned towards the room, so the sleeping eyes sit nearer level
  const tilt = Number(Q.get('tilt') ?? 38);
  for (const [name, share] of [['neck', 0.45], ['Head', 0.55]] as const) {
    const bone = bi.model!.findByName(name);
    if (!bone) continue;
    const q = new pc.Quat().setFromEulerAngles(0, 0, -tilt * share);
    bone.setRotation(q.mul(bone.getRotation()));
  }
  app.render();
  // the pad under the head reaches up to it: the lowest point of the head (its vertices past the neck)
  let headLow = Infinity;
  {
    const pts = surfacePoints(bi.model!);
    const neckX = body.getMin().x + (body.getMax().x - body.getMin().x) * 0.42;
    for (let k = 0; k < pts.length; k += 3) if (pts[k] < neckX) headLow = Math.min(headLow, pts[k + 1]);
  }
  const padH = Math.max(0.06, Math.min(0.3, headLow - benchTop + 0.01));
  debug.body = [body.getMin().toArray(), body.getMax().toArray()];
  debug.benchB = [benchB.getMin().toArray(), benchB.getMax().toArray()];
  // a folded pad under the head
  const clothMat = mat({ color: '#a9abb0', map: clothTexture(app), twoSided: true, gloss: 0.12, normalMap: noiseNormal(app, 256, 6, 500, 2, 6, 2.5), bumpiness: 0.5, tiling: [1, 1] });
  const padMat = mat({ color: '#e9dfc9', map: mottle(app, '#e9dfc9', ['#d9ccb2aa', '#f4ecdaaa'], 14, 256, 80), gloss: 0.1 });
  // a soft folded pillow (a squashed sphere), its top where the head rests
  prim(app, subject, 'sphere', padMat, [body.getMin().x + 0.2, benchTop + padH * 0.42, body.center.z + 0.02], [0.5, padH * 1.2, 0.44], [0, 6, 0]);
  const benchFront = benchB.getMax().z - 0.04;
  if (Q.get('cloth') !== '0') cloth(app, subject, body, bodyPoints(bi.model!), benchTop, benchFront, clothMat, true);

  // ---- the lamp, the page and the pencil on the bench to Bloombot's right; the chair pushed back, foreground left
  // the desk lamp at the bench's left end, in front of the plaster beside the window (lit wall behind it, so it reads
  // as a lamp), leaning over Bloombot's head and the page
  const head = deskLamp(app, subject, new pc.Vec3(body.getMin().x - 0.3, benchTop, benchZ - 0.12), new pc.Vec3(body.getMax().x + 0.05, benchTop, body.center.z + 0.25));
  const page = prim(app, subject, 'plane', mat({ color: '#ffffff', map: pageTexture(app), gloss: 0.05 }), [body.getMax().x + 0.42, benchTop + 0.006, benchZ + 0.3], [0.3, 1, 0.41], [0, 12, 0], false);
  page.render!.receiveShadows = true;
  // the maker's mug, gone cold: cream glaze with a blue band, a handle
  const mug = new pc.Entity('mug');
  subject.addChild(mug);
  const glaze = mat({ color: '#efe4cc', gloss: 0.75 });
  prim(app, mug, 'cylinder', glaze, [0, 0.055, 0], [0.085, 0.11, 0.085]);
  prim(app, mug, 'cylinder', mat({ color: '#3d5f8a', gloss: 0.75 }), [0, 0.075, 0], [0.087, 0.022, 0.087]);
  prim(app, mug, 'cylinder', mat({ color: '#3a2416', gloss: 0.9 }), [0, 0.1, 0], [0.074, 0.004, 0.074]);
  prim(app, mug, 'torus', glaze, [0.05, 0.055, 0], [0.05, 0.05, 0.05], [90, 0, 0]);
  mug.setLocalPosition(body.getMax().x + 0.7, benchTop, benchZ - 0.12);
  mug.setLocalEulerAngles(0, -30, 0);
  const pencilMat = mat({ color: '#d9a531', gloss: 0.4 });
  const pencil = new pc.Entity('pencil');
  subject.addChild(pencil);
  prim(app, pencil, 'cylinder', pencilMat, [0, 0, 0], [0.016, 0.19, 0.016]);
  prim(app, pencil, 'cone', mat({ color: '#d8b48a' }), [0, 0.106, 0], [0.016, 0.022, 0.016]);
  pencil.setLocalPosition(body.getMax().x + 0.5, benchTop + 0.017, benchZ + 0.32);
  pencil.setLocalEulerAngles(90, 0, 70);
  // the chair pushed back from the bench and turned aside, empty: he has just stepped away
  const chairE = chair(app, near, chairWood);
  chairE.setLocalPosition(body.getMax().x + 0.92, 0, benchZ + 0.95);
  chairE.setLocalEulerAngles(0, 215, 0);

  // ---- the camera: standing in the room, a little above the bench: Bloombot, the lamp, the page, the empty chair
  // and the window with the island over them
  const focusAt = new pc.Vec3(body.center.x + 0.42, benchTop + 0.2, body.center.z);
  camera.setPosition(focusAt.x + 0.1, focusAt.y + 0.55, focusAt.z + 3.1);
  camera.lookAt(new pc.Vec3(focusAt.x + 0.12, focusAt.y + 0.28, focusAt.z - 1));
  camera.camera!.fov = 36;

  // the lamp's light: a warm cone on the page and Bloombot
  const lamp = new pc.Entity('lamp');
  lamp.addComponent('light', {
    type: 'spot',
    color: rgb('#ffc27e'),
    intensity: 5,
    range: 6,
    innerConeAngle: 20,
    outerConeAngle: 52,
    castShadows: true,
    shadowResolution: 2048,
    shadowBias: 0.1,
    normalOffsetBias: 0.03,
    falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED,
    shadowType: pc.SHADOW_PCF5_32F,
  });
  lamp.setPosition(head.pos);
  lamp.lookAt(head.aim);
  lamp.rotateLocal(90, 0, 0);
  root.addChild(lamp);
  // Bloombot's key: a narrow warm beam from the lamp's side onto its head, so the glossy shell and visor catch the
  // light (a broad lamp alone lights the matte cloth and leaves the shiny robot dark)
  const headAt = new pc.Vec3(body.getMin().x + 0.24, body.center.y + 0.06, body.center.z + 0.08);
  const key = new pc.Entity('head-key');
  key.addComponent('light', { type: 'spot', color: rgb('#ffcf94'), intensity: 1.8, range: 4, innerConeAngle: 7, outerConeAngle: 15, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
  key.setPosition(headAt.x + 0.75, headAt.y + 0.65, headAt.z + 1.1);
  key.lookAt(headAt);
  key.rotateLocal(90, 0, 0);
  root.addChild(key);
  // the lamp's spill across the bench to the page and the mug (the cloth would shadow them from the bulb)
  const spillPage = new pc.Entity('page-light');
  spillPage.addComponent('light', { type: 'spot', color: rgb('#ffc890'), intensity: 2.2, range: 4, innerConeAngle: 14, outerConeAngle: 34, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
  spillPage.setPosition(head.pos.x + 0.5, head.pos.y + 0.35, head.pos.z + 0.3);
  spillPage.lookAt(new pc.Vec3(body.getMax().x + 0.5, benchTop, benchZ + 0.15));
  spillPage.rotateLocal(90, 0, 0);
  root.addChild(spillPage);
  // a soft warm bounce off the bench and the page, so the room's near side is not black
  const bounce = new pc.Entity('bounce');
  bounce.addComponent('light', { type: 'omni', color: rgb('#ff9a5a'), intensity: 0.3, range: 4, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, castShadows: false });
  bounce.setPosition(focusAt.x + 0.3, benchTop + 0.35, benchZ + 1.2);
  root.addChild(bounce);

  // the bulb's spill: lights the inside of the shade and the plaster behind the lamp, so the lamp reads as a lamp
  const spill = new pc.Entity('spill');
  spill.addComponent('light', { type: 'omni', color: rgb('#ffc88a'), intensity: 0.35, range: 1.2, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, castShadows: false });
  spill.setPosition(head.pos.x - 0.05, head.pos.y + 0.08, head.pos.z - 0.05);
  root.addChild(spill);
  // a cool rim on Bloombot from the window side, as the moonlight would give it (no shadows: it only edges the subject)
  const rim = new pc.Entity('rim');
  rim.addComponent('light', { type: 'spot', color: rgb('#8fb4ff'), intensity: 3.5, range: 5, innerConeAngle: 8, outerConeAngle: 22, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
  rim.setPosition(body.center.x + 0.9, body.getMax().y + 0.9, WALL_Z - 0.6);
  rim.lookAt(body.center);
  rim.rotateLocal(90, 0, 0);
  root.addChild(rim);

  // ---- the moon and its light: cool, from behind and left, through the window
  const moon = new pc.Entity('moonlight');
  moon.addComponent('light', {
    type: 'directional',
    color: rgb('#9ab8ff'),
    intensity: 2.6,
    castShadows: true,
    shadowResolution: 4096,
    shadowDistance: 14,
    shadowBias: 0.2,
    normalOffsetBias: 0.05,
    shadowType: pc.SHADOW_PCF5_32F,
    numCascades: 1,
  });
  moon.lookAt(MOONLIGHT_TRAVEL);
  moon.rotateLocal(90, 0, 0);
  root.addChild(moon);
  const eye = camera.getPosition();
  const disc = prim(app, skyGroup, 'sphere', mat({ color: '#000000', emissive: '#f6f1df', emissiveIntensity: 9, unlit: true, noFog: true }), [0, 0, 0], [9, 9, 9], [0, 0, 0], false);
  disc.setPosition(eye.clone().add(MOON_DIR.clone().mulScalar(700)));
  const halo = prim(app, skyGroup, 'sphere', mat({ color: '#000000', emissive: '#8fb2e8', emissiveIntensity: 0.5, unlit: true, noFog: true, opacity: 0.2 }), [0, 0, 0], [46, 46, 46], [0, 0, 0], false);
  halo.setPosition(disc.getPosition());

  // ---- outside: the bluff under the window, the bay, the causeway, the island
  prim(app, outside, 'box', rock, [0, -4.6, -6.5], [16, 9, 7]);
  const seaE = prim(app, outside, 'plane', sea, [0, SEA, -400], [2400, 1, 2400], [0, 0, 0], false);
  seaE.render!.castShadows = false;
  // the island as it is now (redesigned 16 Dec): long and low, terraces of old streets stepping up to two rounded
  // hills, the summit with the Sky Observatory on the right and the mill crest on the left; the Solar Spire, the Clock
  // Tower and the Signal Mast stand up out of it. Not a city of towers: the island, dark across the bay.
  const islandZ = -420;
  const islandX = -25;
  const night = (m: pc.StandardMaterial) => {
    m.diffuse = new pc.Color(0.035, 0.045, 0.075);
    m.diffuseMap = null;
    m.normalMap = null;
    m.gloss = 0.05;
    m.metalness = 0;
    m.useSkybox = false;
    m.useFog = false;
    m.emissive = new pc.Color(0, 0, 0);
    m.emissiveMap = null;
    m.update();
  };
  const land = mat({ color: '#090c14', gloss: 0.05, noFog: true });
  land.useSkybox = false;
  land.update();
  // the shore: a long low base
  prim(app, outside, 'cylinder', land, [islandX, SEA + 0.5, islandZ], [190, 4, 70]);
  // a hill as stepped terraces: each step a flattened cylinder a little narrower and higher than the last
  const hill = (dx: number, dz: number, w: number, h: number, steps: number) => {
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const ww = w * (1 - t * 0.82);
      const y = SEA + 2.5 + h * Math.sin((t * Math.PI) / 2);
      prim(app, outside, 'cylinder', land, [islandX + dx + t * 3, y - 1.6, islandZ + dz], [ww, 3.2, ww * 0.45]);
    }
    return SEA + 2.5 + h;
  };
  const summitTop = hill(26, 4, 110, 11, 7);
  const crestTop = hill(-40, 8, 80, 7, 5);
  hill(-6, 10, 70, 4, 3);
  const T = 2.1;
  const marks: [string, number, number, number, number, number][] = [
    ['sky-observatory', 28, 4, summitTop - 1, T * 1.1, 20],
    ['solar-spire', 6, 6, SEA + 6, T * 0.8, 0],
    ['clock-tower', -18, 8, SEA + 5, T * 1.0, 35],
    ['signal-mast', -44, 8, crestTop - 1, T * 1.2, 0],
    ['house-two-storey', -6, 2, SEA + 6, T, 15],
    ['house-cottage', 14, 0, SEA + 10, T, -10],
    ['house-cottage', -30, 4, SEA + 9, T, 30],
    ['house-two-storey', 40, -2, SEA + 14, T, 5],
  ];
  for (const [n, dx, dz, y, sc, yw] of marks) tintModel(place(M[n], outside, [islandX + dx, y, islandZ + dz], sc, yw), night);
  // the old causeway: spans from the mainland shore to the island, sinking deeper the further out
  const from = new pc.Vec3(-10, SEA, -150);
  const to = new pc.Vec3(islandX - 40, SEA, islandZ + 20);
  const dir = to.clone().sub(from);
  const spanLen = 8 * 3.4;
  const n = Math.floor(dir.length() / spanLen);
  const yaw = (Math.atan2(dir.x, dir.z) * 180) / Math.PI + 90;
  const cr = rng(41);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    const p = from.clone().add(dir.clone().mulScalar(k));
    const sink = 1.5 + Math.sin(k * Math.PI) * 4.5 + cr() * 1.2;
    if (i === 3 || i === 6) continue; // gone entirely
    const broken = i % 2 === 1;
    const span = place(broken ? M['causeway-broken'] : M['causeway-span'], outside, [p.x, SEA - sink, p.z], 3.4, yaw, [(cr() - 0.5) * 6, 0, (cr() - 0.5) * 8]);
    // dark wet stone at night, a touch lighter than the island so the line of it still reads
    tintModel(span, (m) => {
      m.diffuse = new pc.Color(0.05, 0.06, 0.09);
      m.diffuseMap = null;
      m.gloss = 0.1;
      m.useSkybox = false;
      m.useFog = false;
      m.metalness = 0;
      m.emissive = new pc.Color(0, 0, 0);
      m.emissiveMap = null;
    });
  }

  // the moon's path on the water: a strip of broken glints from the horizon under the moon towards the shore
  const glintTex = canvasTexture(app, 256, 1024, (g, w, h) => {
    const gr = rng(77);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = i / 900;
      const y = Math.pow(gr(), 0.7) * h;
      const spread = 0.12 + (y / h) * 0.38;
      const x = w / 2 + (gr() + gr() + gr() - 1.5) * w * spread;
      const a = 0.25 + gr() * 0.75;
      g.fillStyle = `rgba(220,230,255,${a * (1 - v * 0.3)})`;
      g.fillRect(x, y, 2 + gr() * (8 + (y / h) * 26), 1 + (y / h) * 3);
    }
  });
  const glint = new pc.StandardMaterial();
  glint.useLighting = false;
  glint.useFog = false;
  glint.diffuse = new pc.Color(0, 0, 0);
  glint.emissive = rgb('#c8d6ff');
  glint.emissiveMap = glintTex;
  glint.emissiveIntensity = 1.4;
  glint.blendType = pc.BLEND_ADDITIVE;
  glint.depthWrite = false;
  glint.update();
  {
    const md = MOON_DIR.clone().normalize();
    const along = new pc.Vec3(md.x, 0, md.z).normalize();
    const mid = eye.clone().add(along.clone().mulScalar(160));
    const path = prim(app, outside, 'plane', glint, [mid.x, SEA + 0.05, mid.z], [26, 1, 300], [0, (Math.atan2(along.x, along.z) * 180) / Math.PI, 0], false);
    path.render!.castShadows = false;
  }

  // ---- the sparrow on the outer sill, looking in
  const pigeon = await loadModel(app, FAUNA('pigeon'));
  const sparrow = place(pigeon, room, [0.72, WIN.y0 - 0.01, WALL_Z - WALL_T - 0.12], 1, 180 + 35);
  app.update(0);
  const pb = bounds(sparrow);
  const ps = 0.26 / Math.max(pb.halfExtents.x * 2, pb.halfExtents.z * 2);
  sparrow.setLocalScale(ps, ps, ps);
  tintModel(sparrow, (m) => {
    m.diffuse = new pc.Color(m.diffuse.r * 0.95, m.diffuse.g * 0.72, m.diffuse.b * 0.5);
  });

  // ---- the post stack: a film still
  frame.bloom.intensity = 0.012;
  frame.bloom.blurLevel = 14;
  frame.dof.enabled = true;
  frame.dof.nearBlur = true;
  frame.dof.highQuality = true;
  frame.dof.focusRange = 1.4;
  frame.dof.blurRadius = 6;
  frame.ssao.type = pc.SSAOTYPE_COMBINE;
  frame.ssao.intensity = 0.55;
  frame.ssao.radius = 40;
  frame.ssao.samples = 16;
  frame.vignette.intensity = 0.45;
  frame.vignette.inner = 0.35;
  frame.vignette.outer = 1.25;
  frame.grading.enabled = true;
  frame.grading.contrast = 1.06;
  frame.grading.saturation = 1.08;
  // the volumetric fog lifted the far island into pale haze and made no visible shafts: off (the paint-over adds them)
  frame.volumetricFog.enabled = new URLSearchParams(location.search).get('vol') === '1';
  frame.volumetricFog.light = moon.light!;
  frame.volumetricFog.localSpotLights = true;
  frame.volumetricFog.localIntensity = 0.2;
  frame.volumetricFog.density = 0.06;
  frame.volumetricFog.heightBase = 0;
  frame.volumetricFog.heightFalloff = 0.02;
  frame.volumetricFog.anisotropy = 0.3;
  frame.volumetricFog.intensity = 0.8;
  frame.volumetricFog.tint = rgb('#c8d8ff');
  frame.volumetricFog.ambientIntensity = 0.0;
  frame.volumetricFog.maxDistance = 9;
  frame.volumetricFog.steps = 64;
  frame.volumetricFog.scale = 1;
  frame.updateOptions?.();
  frame.update?.();

  const focus = camera.getPosition().distance(body.center);
  return { debug, focus, layers: ['sky', 'far', 'middle', 'subject', 'near'], maskBlur: { near: 6 } };
};
