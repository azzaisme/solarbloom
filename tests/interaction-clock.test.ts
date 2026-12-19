import { afterEach, expect, it, vi } from 'vitest';
import { Bindings } from '../src/app/Bindings';
import { OldCityController, type OldCityHost } from '../src/app/OldCity';

vi.mock('../src/ui/OldCityPanel', () => ({ OldCityPanel: class {}, SpeechBubble: class {} }));
afterEach(() => { vi.unstubAllGlobals(); });

function setup() {
  const events = new EventTarget();
  vi.stubGlobal('window', events);
  vi.stubGlobal('document', { hidden: false });
  const controller = new OldCityController({
    hud: {}, bindings: new Bindings(), sim: { bus: { on: vi.fn() } },
    bot: { visuals: { startAct: vi.fn(), endAct: vi.fn(), play: vi.fn() } },
  } as unknown as OldCityHost);
  const done = vi.fn();
  const key = (type: string, timeStamp: number) => {
    const event = Object.assign(new Event(type), { code: 'KeyE' });
    Object.defineProperty(event, 'timeStamp', { value: timeStamp });
    events.dispatchEvent(event);
  };
  key('keydown', 1000);
  controller.startHold('salvage', 0.6, done);
  return { key, done, controller };
}

it('collects exactly once if an entire hold lands between two frames', () => {
  const { key, done } = setup();
  key('keyup', 1700);
  key('keyup', 1800);
  expect(done).toHaveBeenCalledTimes(1);
});

it('rejects a short tap even if the next frame is very late', () => {
  const { key, done, controller } = setup();
  key('keyup', 1090);
  expect(controller.holdProgress()).toBeUndefined();
  expect(done).not.toHaveBeenCalled();
});

it('does not credit a hold that lost focus before release', () => {
  const { key, done } = setup();
  window.dispatchEvent(new Event('blur'));
  key('keyup', 3000);
  expect(done).not.toHaveBeenCalled();
});
