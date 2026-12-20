// Renders the bridge-power explainer (?film=1) to an MP4, frame by frame.
//
//   npm run build
//   npm run film -- --customer "Acme AI" --mw 100 --unit FT8 --n1
//
// Every frame is posed with window.film.renderAt(t) and captured with a
// screenshot, so the result is smooth and exact however slow the machine is.
// Options (all optional):
//   --mw 100 --unit FT8 --n1 --derate     plant configuration (data center site)
//   --customer "Name" --brand "Name"      end card text
//   --fps 30 --width 1920 --height 1080   output format
//   --workers 3                           parallel browsers
//   --out video/bridge-power.mp4          output file (a -silent copy is also written)
//   --swiftshader                         software WebGL (servers without a GPU)
//   --keep                                keep the frame images afterwards
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { writeSoundtrack } from './soundtrack.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));

function args(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) o[k] = true;
    else {
      o[k] = v;
      i++;
    }
  }
  return o;
}
const A = args(process.argv.slice(2));
const fps = +(A.fps || 30);
const W = +(A.width || 1920);
const H = +(A.height || 1080);
const workers = Math.max(1, +(A.workers || 3));
const out = path.resolve(root, A.out || 'video/bridge-power.mp4');
const frameDir = path.join(path.dirname(out), '.frames-' + path.basename(out, '.mp4'));

const q = new URLSearchParams({ film: '1', type: 'dc', mw: String(A.mw || 100), unit: String(A.unit || 'FT8') });
if (A.n1) q.set('n1', '1');
if (A.derate) q.set('derate', '1');
if (A.customer) q.set('customer', String(A.customer));
if (A.brand) q.set('brand', String(A.brand));

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = await import('playwright'));
}
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
if (spawnSync(ffmpeg, ['-version']).status !== 0) throw new Error('ffmpeg not found (set FFMPEG=/path/to/ffmpeg)');
if (!fs.existsSync(path.join(root, 'dist/index.html'))) throw new Error('Run "npm run build" first.');

const server = await preview({ root, preview: { port: 0, open: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const url = base + '?' + q.toString();
const launchArgs = A.swiftshader ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.film && window.film.ready, null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

fs.mkdirSync(frameDir, { recursive: true });
const probe = await chromium.launch({ args: launchArgs });
const meta = await (await openPage(probe)).evaluate(() => ({ duration: window.film.duration, marks: window.film.marks }));
await probe.close();
const N = Math.ceil(meta.duration * fps);
console.log(`${url}\n${meta.duration.toFixed(1)} s, ${N} frames at ${W}x${H}, ${workers} workers`);

const t0 = Date.now();
let done = 0;
const name = (i) => path.join(frameDir, String(i).padStart(5, '0') + '.jpg');
async function work(w) {
  const browser = await chromium.launch({ args: launchArgs });
  const page = await openPage(browser);
  for (let i = w; i < N; i += workers) {
    if (!fs.existsSync(name(i))) {
      await page.evaluate((t) => window.film.renderAt(t), i / fps);
      await page.screenshot({ path: name(i), type: 'jpeg', quality: 94 });
    }
    done++;
    if (done % 60 === 0) {
      const s = (Date.now() - t0) / 1000;
      console.log(`  ${done}/${N} frames, ${s.toFixed(0)} s elapsed, ~${((s / done) * (N - done)).toFixed(0)} s left`);
    }
  }
  await browser.close();
}
await Promise.all(Array.from({ length: workers }, (_, w) => work(w)));
await server.close();

// soundtrack, scored to the film's own timeline marks
const wav = path.join(frameDir, 'soundtrack.wav');
writeSoundtrack(wav, meta.duration, meta.marks);

const silent = out.replace(/\.mp4$/, '-silent.mp4');
const enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
const run = (a) => {
  const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed');
};
run(['-framerate', String(fps), '-i', path.join(frameDir, '%05d.jpg'), ...enc, silent]);
run(['-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
if (!A.keep) fs.rmSync(frameDir, { recursive: true, force: true });
console.log(`wrote ${path.relative(root, out)} and ${path.relative(root, silent)} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
