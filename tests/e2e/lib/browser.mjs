// One way for every e2e, screenshot and perf script to start Chrome.
//
// The game is drawn on the graphics card by default. Drawn in software (SwiftShader) it ran at 0.8 fps and took
// 130 s to load on the owner's PC, against 51 fps and 22 s on the GPU, and it kept about 9 CPU cores busy: a single
// e2e script took 30 to 70 minutes. SOFTWARE=1 still draws in software, for a machine with no usable GPU.
//
//   const browser = await launchBrowser();                       // the GPU
//   const browser = await launchBrowser({ args: ['--js-flags=--expose-gc'] });   // plus your own flags
//   SOFTWARE=1 node tests/e2e/run.mjs ground                     // in software
//
// CHROME (or CHROME_PATH) picks the Chrome to run, as before.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** The flags that draw WebGL on the real GPU (ANGLE on Direct3D 11 on Windows, the platform default elsewhere). */
export const GPU_ARGS = ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist'];
/** The flags that draw WebGL on the CPU (SwiftShader): slow, but it runs anywhere. */
export const SOFTWARE_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

/** True when this run draws in software (SOFTWARE=1). */
export const inSoftware = () => process.env.SOFTWARE === '1';

/** The renderer flags for this run, then `extra`. */
export const browserArgs = (extra = []) => [...(inSoftware() ? SOFTWARE_ARGS : GPU_ARGS), ...extra];

/**
 * Starts Chromium with this run's renderer. `args` are added after the renderer flags; every other option goes to
 * Playwright's `chromium.launch` unchanged.
 */
export async function launchBrowser({ args = [], ...options } = {}) {
  const { chromium } = require('playwright');
  return chromium.launch({
    executablePath: process.env.CHROME || process.env.CHROME_PATH || undefined,
    ...options,
    args: browserArgs(args),
  });
}

/** The WebGL renderer a page is drawing with (to tell the GPU from SwiftShader in a log). */
export async function rendererOf(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
}
