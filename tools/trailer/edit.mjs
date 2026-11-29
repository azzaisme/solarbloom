// Cuts the trailer: the recorded shots end to end in the shot list's order, the words over them, the end card,
// and the music (docs/audio lists it: "I think I'd stay", Emmntt, CC0), which runs at 90 beats a minute so every
// cut lands on a beat.
//   node tools/trailer/edit.mjs <framesDir> <cardsDir> <out.mp4> [crf]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { SHOTS, END, BEAT } from './shots.mjs';
const [frames, cards, out, crf = '17'] = process.argv.slice(2);
const FPS = 30;
const MUSIC = new URL('../../assets/raw/audio/music/kalimba-think-id-stay-clean.ogg', import.meta.url).pathname;
const all = resolve(frames, '_all');
rmSync(all, { recursive: true, force: true });
mkdirSync(all, { recursive: true });
let n = 0;
const over = []; // { png, from, to } in seconds
for (const s of SHOTS) {
  const dir = resolve(frames, s.id);
  const want = Math.round(s.beats * BEAT);
  const have = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort() : [];
  if (have.length < want) {
    console.log(`  (left out: ${s.id}, ${have.length} of ${want} frames)`);
    continue;
  }
  if (s.card && existsSync(resolve(cards, `${s.id}.png`))) {
    const from = (n + (s.card.from ?? 0) * BEAT) / FPS;
    const to = (n + (s.card.to ?? s.beats) * BEAT) / FPS;
    over.push({ png: resolve(cards, `${s.id}.png`), from, to });
  }
  for (let i = 0; i < want; i++) symlinkSync(resolve(dir, have[i]), resolve(all, `${String(n++).padStart(6, '0')}.jpg`));
}
const body = n / FPS;
const endFor = (END.beats * BEAT) / FPS;
const total = body + endFor;
console.log(`  ${n} frames (${body.toFixed(2)} s) + end card ${endFor.toFixed(2)} s`);
const args = ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${all}/%06d.jpg`];
for (const o of over) args.push('-loop', '1', '-framerate', String(FPS), '-t', total.toFixed(3), '-i', o.png);
args.push('-loop', '1', '-framerate', String(FPS), '-t', total.toFixed(3), '-i', resolve(cards, 'end.png'));
args.push('-stream_loop', '-1', '-i', MUSIC);
const f = [`[0:v]tpad=stop_mode=clone:stop_duration=${endFor.toFixed(3)},format=yuv420p[v0]`];
let v = 'v0';
over.forEach((o, i) => {
  const fade = 0.25;
  f.push(`[${i + 1}:v]format=rgba,fade=in:st=${o.from.toFixed(3)}:d=${fade}:alpha=1,fade=out:st=${(o.to - fade).toFixed(3)}:d=${fade}:alpha=1[c${i}]`);
  f.push(`[${v}][c${i}]overlay=enable='between(t,${o.from.toFixed(3)},${o.to.toFixed(3)})'[v${i + 1}]`);
  v = `v${i + 1}`;
});
const e = over.length + 1;
f.push(`[${e}:v]format=rgba,fade=in:st=${body.toFixed(3)}:d=0.5:alpha=1[end]`);
f.push(`[${v}][end]overlay=enable='gte(t,${body.toFixed(3)})',fade=out:st=${(total - 0.8).toFixed(3)}:d=0.8[vout]`);
// the piece is dark and soft: a little air on top, the sub-bass eased, and a fade at the end
f.push(`[${e + 1}:a]atrim=0:${total.toFixed(3)},highpass=f=45,equalizer=f=120:t=q:w=1:g=-3,equalizer=f=3500:t=q:w=0.8:g=5,highshelf=f=7000:g=6,volume=1.6,alimiter=limit=0.9,afade=in:st=0:d=0.05,afade=out:st=${(total - 2.2).toFixed(3)}:d=2.2[aout]`);
args.push('-filter_complex', f.join(';'), '-map', '[vout]', '-map', '[aout]', '-r', String(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', total.toFixed(3), out);
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('wrote', out);
