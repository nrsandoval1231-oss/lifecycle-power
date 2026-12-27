// Capture the existing Three.js film at deterministic frame times and mux the
// approved mix. A silent workprint can be rendered before the master arrives.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { filmCues } from '../src/film-timeline.js';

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

function numberOption(value, fallback, name) {
  const n = Number(value ?? fallback);
  if (!Number.isFinite(n) || n <= 0 || value === true) throw new Error(`Invalid --${name}.`);
  return n;
}

const A = args(process.argv.slice(2));
if (A.silent === true && A['master-audio']) throw new Error('Choose either --silent or --master-audio.');
if (A.silent !== true && (typeof A['master-audio'] !== 'string' || typeof A['cue-sheet'] !== 'string')) {
  throw new Error('Supply --master-audio <approved mix or Derek Take 2 MP4> and --cue-sheet <reviewed JSON>, or use --silent for a workprint.');
}
if (A['cue-sheet'] === true) throw new Error('Supply the path to the cue sheet JSON.');
const fps = numberOption(A.fps, 30, 'fps');
const W = numberOption(A.width, 1920, 'width');
const H = numberOption(A.height, 1080, 'height');
const workers = numberOption(A.workers, 3, 'workers');
if (![W, H].every((n) => n % 2 === 0) || !Number.isInteger(workers)) throw new Error('Use even dimensions and a whole number of workers.');
const out = path.resolve(root, A.out || (A.silent ? 'video/bridge-power-v2-workprint.mp4' : 'video/bridge-power-v2.mp4'));
const mobile = A['mobile-out'] ? path.resolve(root, A['mobile-out']) : null;
const master = A.silent ? null : path.resolve(root, A['master-audio']);
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const ffprobe = process.env.FFPROBE || 'ffprobe';
if ((master && (master === out || master === mobile)) || out === mobile) throw new Error('Keep input and output paths distinct.');
if (fs.existsSync(out) || mobile && fs.existsSync(mobile)) throw new Error('Output already exists. Choose a new path.');
if (!fs.existsSync(path.join(root, 'dist/index.html'))) throw new Error('Run "npm run build" first.');

function run(binary, argv, capture = false) {
  const result = spawnSync(binary, argv, { encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${binary} failed${result.stderr ? `: ${result.stderr.trim()}` : ''}`);
  return result.stdout;
}

let cues = A['cue-sheet'] ? JSON.parse(fs.readFileSync(path.resolve(root, A['cue-sheet']), 'utf8')) : {};
if (master) {
  const audio = JSON.parse(run(ffprobe, ['-v', 'error', '-select_streams', 'a:0', '-show_entries',
    'stream=codec_name,duration:format=duration', '-of', 'json', master], true));
  if (!audio.streams?.length) throw new Error('The supplied master has no audio track.');
  const duration = Number(audio.streams[0].duration || audio.format.duration);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Cannot determine the master audio duration.');
  for (const key of Object.keys(filmCues()).filter((k) => k !== 'duration')) {
    if (!Object.hasOwn(cues, key)) throw new Error(`Reviewed cue sheet is missing ${key}.`);
  }
  if (cues.duration != null && Math.abs(cues.duration - duration) > 1 / fps) {
    throw new Error('Cue-sheet duration differs from the master audio by more than one frame.');
  }
  cues = { ...cues, duration };
}
cues = filmCues(cues);

const q = new URLSearchParams({ film: '1', type: 'dc', mw: String(A.mw || 100), unit: String(A.unit || 'FT8') });
q.set('n1', A.n1 === false || A.n1 === '0' ? '0' : '1');
if (A.derate) q.set('derate', '1');
if (A.customer) q.set('customer', String(A.customer));
if (A.brand) q.set('brand', String(A.brand));

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = await import('playwright'));
}
const server = await preview({ root, preview: { port: 0, open: false }, logLevel: 'error' });
const url = server.resolvedUrls.local[0] + '?' + q.toString();
const launchArgs = A.swiftshader ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
const N = Math.ceil(cues.duration * fps);
fs.mkdirSync(path.dirname(out), { recursive: true });
const frameDir = fs.mkdtempSync(path.join(path.dirname(out), '.frames-v2-'));
console.log(`${cues.duration.toFixed(3)} s, ${N} frames at ${W}×${H}, ${workers} workers`);
let done = 0;

async function work(w) {
  const browser = await chromium.launch({ args: launchArgs, executablePath: process.env.LCP_CHROMIUM });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    let browserError = null;
    page.on('pageerror', (error) => { browserError ??= error; });
    await page.addInitScript((values) => { window.lcpFilmCueOverrides = values; }, cues);
    await page.goto(url);
    await page.waitForFunction(() => window.film?.ready, null, { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    for (let i = w; i < N; i += workers) {
      await page.evaluate((t) => window.film.renderAt(t), i / fps);
      if (browserError) throw browserError;
      const filename = path.join(frameDir, String(i).padStart(6, '0') + '.jpg');
      await page.screenshot({ path: filename, type: 'jpeg', quality: 94, timeout: 60000 });
      done++;
      if (done % 120 === 0) console.log(`${done}/${N} frames`);
    }
  } finally {
    await browser.close();
  }
}

try {
  const captures = await Promise.allSettled(Array.from({ length: workers }, (_, w) => work(w)));
  const failure = captures.find((result) => result.status === 'rejected');
  if (failure) throw failure.reason;
  const enc = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  const video = ['-hide_banner', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frameDir, '%06d.jpg')];
  const audio = master ? ['-i', master, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'copy'] : ['-an'];
  // Keep AAC packets from an approved MP4 unchanged. Non-AAC stems are
  // encoded once, without mixing, gain, padding, or truncation.
  if (master) {
    const codec = run(ffprobe, ['-v', 'error', '-select_streams', 'a:0', '-show_entries',
      'stream=codec_name', '-of', 'default=nw=1:nk=1', master], true).trim();
    if (codec !== 'aac') audio.splice(-1, 1, 'aac', '-b:a', '256k');
  }
  run(ffmpeg, [...video, ...audio, ...enc, out]);
  if (mobile) {
    fs.mkdirSync(path.dirname(mobile), { recursive: true });
    run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', out, '-vf', 'scale=-2:720',
      '-c:a', 'copy', ...enc, '-crf', '23', mobile]);
  }
  console.log(`Wrote ${out}${mobile ? ` and ${mobile}` : ''}`);
} finally {
  await server.close();
  if (!A.keep) fs.rmSync(frameDir, { recursive: true, force: true });
}
