import * as pc from 'playcanvas';
import { color } from './Materials';
import { PALETTE } from './Palette';
import { worldLightLayers } from './WaterSurface';

/**
 * #982, story scene 24: "The page post nearby glows." A warm, slowly breathing glow round one of the maker's page
 * posts, so the player sees where his page is: a soft halo turned to the camera (additive, a radial fade drawn in its
 * shader) and a small warm light on the ground round the post. One at a time; gone once the page is read.
 */

const VS = /* glsl */ `
attribute vec3 aPosition;
attribute vec2 aUv0;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
varying vec2 vUv;
void main(void) {
	vUv = aUv0;
	gl_Position = matrix_viewProjection * matrix_model * vec4(aPosition, 1.0);
}
`;

const FS = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uAlpha;
uniform vec3 uColour;
void main(void) {
	float r = length(vUv * 2.0 - 1.0);
	float a = pow(max(0.0, 1.0 - r), 2.2) * uAlpha;
	gl_FragColor = vec4(uColour * a, a);
}
`;

export const POST_GLOW = {
  colour: PALETTE.postGlow,
  /** the halo's size across, in tiles, and how high its middle stands over the ground */
  size: 1.5,
  height: 0.62,
  alpha: 0.9,
  /** seconds a breath takes */
  breath: 2.4,
  light: 1.4,
  range: 3,
};

function linear(hex: string): number[] {
  const c = new pc.Color().fromString(hex);
  return [c.r, c.g, c.b].map((v) => Math.pow(v, 2.2));
}

export class PostGlow {
  private root: pc.Entity;
  private halo: pc.Entity;
  private mat: pc.ShaderMaterial;
  private light: pc.Entity;
  private t = 0;
  /** fades in when shown */
  private k = 0;
  /** the page it marks, or undefined */
  page?: string;
  eye?: () => pc.Vec3 | undefined;
  reducedMotion = false;

  constructor(parent: pc.Entity, device: pc.GraphicsDevice) {
    this.root = new pc.Entity('postGlow');
    parent.addChild(this.root);
    this.root.enabled = false;
    const mesh = new pc.Mesh(device);
    mesh.setPositions([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    mesh.setUvs(0, [0, 0, 1, 0, 1, 1, 0, 1]);
    mesh.setIndices([0, 1, 2, 0, 2, 3]);
    mesh.update();
    this.mat = new pc.ShaderMaterial({ uniqueName: 'post-glow', vertexGLSL: VS, fragmentGLSL: FS, attributes: { aPosition: pc.SEMANTIC_POSITION, aUv0: pc.SEMANTIC_TEXCOORD0 } });
    this.mat.blendType = pc.BLEND_ADDITIVE;
    this.mat.depthWrite = false;
    this.mat.cull = pc.CULLFACE_NONE;
    this.mat.setParameter('uColour', linear(POST_GLOW.colour));
    this.mat.update();
    this.halo = new pc.Entity('postGlowHalo');
    this.halo.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, this.mat)], castShadows: false, receiveShadows: false });
    this.halo.setLocalScale(POST_GLOW.size, POST_GLOW.size, 1);
    this.root.addChild(this.halo);
    this.light = new pc.Entity('postGlowLight');
    this.light.addComponent('light', { type: 'omni', castShadows: false, falloffMode: pc.LIGHTFALLOFF_LINEAR, affectSpecularity: false, color: color(POST_GLOW.colour), intensity: 0, range: POST_GLOW.range, layers: worldLightLayers() });
    this.root.addChild(this.light);
  }

  /** Glows round the post at world (x, y, z) (the post's foot), marking `page`; undefined puts it out. */
  show(page: string | undefined, at?: { x: number; y: number; z: number }) {
    if (page === this.page) return;
    this.page = page;
    this.root.enabled = !!page && !!at;
    this.k = 0;
    if (page && at) this.root.setPosition(at.x, at.y, at.z);
  }

  update(dt: number) {
    if (!this.root.enabled) return;
    this.t += dt;
    this.k = Math.min(1, this.k + dt / 1.2);
    const breath = this.reducedMotion ? 1 : 0.7 + 0.3 * Math.sin((this.t / POST_GLOW.breath) * Math.PI * 2);
    const a = this.k * breath;
    this.halo.setLocalPosition(0, POST_GLOW.height, 0);
    const eye = this.eye?.();
    if (eye) this.halo.lookAt(eye);
    this.mat.setParameter('uAlpha', POST_GLOW.alpha * a);
    this.light.light!.intensity = POST_GLOW.light * a;
    this.light.setLocalPosition(0, 0.8, 0);
  }
}
