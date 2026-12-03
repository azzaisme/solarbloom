import { type GroundStyle } from '../data/ground';
import { esc } from './HudPart';

/**
 * #915: the build menu's thumbnail of a ground style: its first klad texture (`assets/raw/textures/ground/<id>/0.png`)
 * as a small square tile, laid over the style's map colour. A style whose textures are still being painted shows the
 * colour alone, so a new catalogue entry has a thumbnail with no change here.
 */
// only the looks: klad's height maps (`height.png`, `<n>-height.png`) and the normal maps (`normal.png`, `<n>-normal.png`)
// are never a thumbnail, nor #923's pattern sheets (`centre.png`, `stripe-<n>.png`, `edge-<n>.png`); a file globbed
// here ships in the build
const FILES = import.meta.glob(['../../assets/raw/textures/ground/*/[0-9]*.png', '!**/*height.png', '!**/*normal.png'], {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** The files the thumbnails bundle, as `<style>/<file>` (for the test that no height or normal map ships here). */
export const THUMB_FILES: readonly string[] = Object.keys(FILES).map((p) => p.replace(/\\/g, '/').split('/').slice(-2).join('/'));

/** The served url of one of a style's texture paths (as data/ground lists them), if that file exists. */
export function groundTextureUrl(path: string): string | undefined {
  return FILES[`../../${path}`];
}

/** Thumbnail markup for a style (the build menu's cell icon). */
export function groundThumb(style: GroundStyle): string {
  const url = style.textures.length ? groundTextureUrl(style.textures[0]) : undefined;
  const img = url ? `url(&quot;${esc(url)}&quot;) center / cover, ` : '';
  return `<span class="bm-thumb" data-style="${esc(style.id)}" style="background: ${img}${esc(style.mapColour)}"></span>`;
}
