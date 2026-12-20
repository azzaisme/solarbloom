import * as pc from 'playcanvas';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraController } from '../src/rendering/CameraController';
import { InputController } from '../src/rendering/InputController';
import { Tweens, ease } from '../src/rendering/Tween';
import { Vfx } from '../src/rendering/Vfx';

afterEach(() => vi.unstubAllGlobals());

function pointerRig() {
  const canvas = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  const win = new EventTarget();
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', new EventTarget());
  const click = vi.fn(), holdLookEnd = vi.fn(), pan = vi.fn(), cancelPress = vi.fn(), release = vi.fn();
  new InputController(canvas as unknown as HTMLElement, {
    click, holdLookEnd, pan, cancelPress, release,
    holdLook: b => b === 2, press: b => b === 1, leave() {}, zoom() {}, hover() {},
  });
  const send = (name: string, button = 0, pointerId = 1, pointerType = 'mouse') =>
    canvas.dispatchEvent(Object.assign(new Event(name), { pointerType, button, pointerId, clientX: 20, clientY: 80 }));
  return { send, win, click, holdLookEnd, cancelPress, release };
}

describe('interrupted gestures', () => {
  it('cancels a hold on pointer cancellation, leaving the next click intact', () => {
    const { send, click, holdLookEnd } = pointerRig();
    send('pointerdown', 2);
    send('pointercancel', 2);
    send('pointerdown');
    send('pointerup');
    expect(holdLookEnd).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('abandons a stale touch when the tab loses focus, without swallowing the next tap', () => {
    const { send, win, click } = pointerRig();
    send('pointerdown', 0, 1, 'touch');
    win.dispatchEvent(new Event('blur'));
    send('pointerdown', 0, 2, 'touch');
    send('pointerup', 0, 2, 'touch');
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('releases a claimed press once outside the canvas and suppresses canceled releases', () => {
    const { send, win, cancelPress, release } = pointerRig();
    const up = () => win.dispatchEvent(Object.assign(new Event('mouseup'), { button: 1 }));
    send('pointerdown', 1);
    up();
    up();
    send('pointerdown', 1);
    send('pointercancel', 1);
    up();
    expect(release).toHaveBeenCalledTimes(1);
    expect(cancelPress).toHaveBeenCalledTimes(1);
  });
});

function cameraRig() {
  const c = Object.create(CameraController.prototype) as CameraController;
  const pos = new pc.Vec3();
  const camera = { nearClip: 1, farClip: 5, screenToWorld: (_x: number, _y: number, z: number) => pos.clone().add(new pc.Vec3(0, 0, z)) };
  Object.assign(c, {
    cinematic: true, shakeT: 0, shakeAmp: 0, shakePhase: 0, shakeOffset: new pc.Vec3(),
    entity: { camera, getPosition: () => pos, setPosition: pos.set.bind(pos) },
    apply: () => pos.set(0, 0, 0),
  });
  return { c, pos };
}

describe('pulse camera motion', () => {
  it('keeps picking still and clears residual shake as soon as reduced motion is enabled', () => {
    const { c, pos } = cameraRig();
    c.shake(0.25);
    c.update(1 / 60);
    expect(pos.length()).toBeGreaterThan(0);
    expect(c.ray(0, 0).o.distance(new pc.Vec3(0, 0, 1))).toBeLessThan(1e-8);
    c.reducedMotion = true;
    c.update(1 / 60);
    expect(pos.length()).toBe(0);
    c.reducedMotion = false;
    c.update(1 / 60);
    expect(pos.length()).toBe(0);
  });

  it('matches at equal elapsed times across refresh rates, then forgets the previous impact', () => {
    const run = (fps: number) => {
      const { c, pos } = cameraRig();
      c.shake(0.25);
      for (let i = 0; i < fps / 6; i++) c.update(1 / fps);
      const sample = pos.clone();
      c.update(0.3);
      expect(pos.length()).toBe(0);
      c.shake(0.004);
      c.update(1 / fps);
      expect(pos.length()).toBeLessThan(0.004);
      return sample;
    };
    const p = run(30);
    for (const fps of [60, 144]) expect(run(fps).distance(p)).toBeLessThan(1e-8);
  });
});

describe('effect time', () => {
  it('a delayed tween consumes only the part of a frame after its start', () => {
    const t = new Tweens();
    let k = 0;
    t.add(0.1, n => k = n, { delay: 0.09, ease: ease.linear });
    t.update(0.1);
    expect(k).toBeCloseTo(0.1);
    t.update(0.09);
    expect(k).toBeCloseTo(1);
  });

  it('keeps the charge light steady and hides the existing orbits under reduced motion', () => {
    const fx = Object.assign(Object.create(Vfx.prototype), {
      charge: 1, reducedMotion: true, chargeSeen: 1, clock: 1, chargeAt: new pc.Vec3(),
      chargeLight: { setPosition() {}, light: {} }, orbits: [{ e: { enabled: true } }],
    });
    fx.updateCharge(0.01);
    expect(fx.orbits[0].e.enabled).toBe(false);
    const first = fx.chargeLight.light.intensity;
    fx.clock += 0.05;
    fx.updateCharge(0.05);
    expect(first).toBeGreaterThan(0);
    expect(fx.chargeLight.light.intensity).toBe(first);
  });

  it('saturates lucky reward brightness instead of wrapping a byte to a dimmer value', () => {
    const fx = Object.assign(Object.create(Vfx.prototype), {
      particles: [{ active: false, base: [255, 255, 255] }], density: 1,
      pPos: new Float32Array(18), pNrm: new Float32Array(18), pCol: new Uint8Array(24),
      pMesh: { setPositions() {}, setNormals() {}, setColors32() {}, update() {} },
    });
    fx.burst(new pc.Vec3(), 1, { glow: 1.2 });
    fx.updateParticles(1 / 60, 0);
    expect(fx.pCol[3]).toBe(255);
  });

  it('the pulse ribbon covers the same path through a hitch at 30, 60 and 144 Hz', () => {
    for (const fps of [30, 60, 144]) {
      const ribbon = {
        active: false, e: { enabled: false }, mesh: { setPositions() {}, setColors32() {}, update() {} },
        trail: new Float32Array(26 * 3), pos: new Float32Array(26 * 6), col: new Uint8Array(26 * 8), count: 0,
      };
      const fx = Object.assign(Object.create(Vfx.prototype), {
        ribbons: [ribbon], density: 1, rA: new pc.Vec3(), rB: new pc.Vec3(), rC: new pc.Vec3(),
      });
      (fx as Vfx).tendril((k, out) => out.set(k, 0, 0), 1);
      for (let i = 0; i < fps / 2; i++) fx.updateRibbons(1 / fps);
      fx.updateRibbons(0.1);
      expect(ribbon.count).toBe(26);
      expect(ribbon.trail[0]).toBeCloseTo(0.6);
      expect(ribbon.trail[75]).toBeCloseTo(0.1);
      fx.reducedMotion = true;
      fx.updateRibbons(1 / fps);
      expect(ribbon.e.enabled).toBe(false);
    }
  });
});
