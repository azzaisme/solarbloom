import * as pc from 'playcanvas';

/** A single batch of depth-tested light halos. The corners expand in view space so
 * changing the camera or entering photo mode needs no CPU billboard updates. */
export class LampGlow {
  private root = new pc.Entity('lamp-halos');
  private mesh: pc.Mesh;
  private material: pc.ShaderMaterial;
  private pos: number[] = [];
  private uv: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  constructor(parent: pc.Entity, device: pc.GraphicsDevice) {
    this.mesh = new pc.Mesh(device);
    this.material = new pc.ShaderMaterial({
      uniqueName: 'lamp-glow',
      attributes: { centre: pc.SEMANTIC_POSITION, corner: pc.SEMANTIC_TEXCOORD0, tint: pc.SEMANTIC_COLOR },
      vertexGLSL: `
        attribute vec3 centre;
        attribute vec2 corner;
        attribute vec4 tint;
        uniform mat4 matrix_view;
        uniform mat4 matrix_projection;
        varying vec2 uv;
        varying vec3 energy;
        void main() {
          vec4 eye = matrix_view * vec4(centre, 1.);
          float dist = -eye.z;
          float visible = smoothstep(.18, .75, dist) * (1. - smoothstep(10., 24., dist));
          energy = tint.rgb * tint.a * visible;
          uv = sign(corner);
          eye.xy += corner;
          eye.z += .015;
          gl_Position = matrix_projection * eye;
        }`,
      fragmentGLSL: `
        precision highp float;
        varying vec2 uv;
        varying vec3 energy;
        void main() {
          float r2 = dot(uv, uv);
          float glow = .56 * exp(-26. * r2) + .095 * exp(-5.5 * r2);
          vec2 ray = exp(-abs(uv) * 78.);
          float glint = (ray.x + ray.y) * .32 * exp(-7. * r2);
          gl_FragColor = vec4(energy * (glow + glint), 0.);
        }`,
    });
    this.material.blendType = pc.BLEND_ADDITIVE;
    this.material.depthWrite = false;
    this.material.update();
    this.root.enabled = false;
    parent.addChild(this.root);
  }

  add(p: pc.Vec3, radius: number, tint: pc.Color, strength: number) {
    const n = this.pos.length / 3;
    this.indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    for (let i = 0; i < 4; i++) {
      this.pos.push(p.x, p.y, p.z);
      this.uv.push(i === 0 || i === 3 ? -radius : radius, i < 2 ? -radius : radius);
      this.colors.push(tint.r * tint.r, tint.g * tint.g, tint.b * tint.b, strength);
    }
  }

  /** Upload only when lights change or cross a brightness step. */
  commit() {
    this.root.enabled = this.pos.length > 0;
    if (!this.root.enabled) return;
    this.mesh.setPositions(this.pos);
    this.mesh.setUvs(0, this.uv);
    this.mesh.setColors(this.colors);
    this.mesh.setIndices(this.indices);
    this.mesh.update();
    if (!this.root.render) {
      const mi = new pc.MeshInstance(this.mesh, this.material);
      mi.cull = false;
      this.root.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
    }
    this.pos.length = this.uv.length = this.colors.length = this.indices.length = 0;
  }
}
