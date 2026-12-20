// Assemble the recovered Derek Take 2 and ElevenLabs score. Source boundaries
// fall in quiet gaps and the spoken material runs at its original speed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [narration, score, output] = process.argv.slice(2);
if (!narration || !score || !output) {
  throw new Error('Usage: node scripts/mix-film-v2.mjs <Derek Take 2 MP3> <ElevenLabs score MP3> <output.m4a>');
}

// These edit decisions are tied to the two recovered source files. A change
// in generation or format needs a new timing review, even at the same duration.
const sourceHashes = ['a4cd1e3ddc3b52abc8efac7d7d2da89e0bba48e078bd0d92822a9575a0cc50c1', '1f9c0f999f60457394098519b44d5011728cfdbad50071331e0b5bfd5916bb2f'];
[narration, score].forEach((file, i) => {
  const actual = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (actual !== sourceHashes[i]) throw new Error(`Unexpected source file: ${file}`);
});

const duration = 92.36;
const rate = 48000;
// [Source trim point, position of that point in the film] (seconds).
const phrases = [
  [0, 0.4984], [2.36, 4.0918], [5.16, 8.53], [7.75, 12.4324],
  [10.77, 18.2269], [15.62, 29.2312], [20.34, 35.9908],
  [23.48, 43.0398], [25.32, 45.9744], [27.55, 48.8326],
  [29.68, 52.0559], [32.63, 55.532], [34.72, 58.67],
  [37.86, 64.8389], [40.20, 68.1651], [42.70, 71.7915],
  [46.39, 79.8154], [49.64, 85.42596],
];
const voiceLabels = phrases.map((_, i) => `[phrase${i}]`);
const mixedLabels = phrases.map((_, i) => `[voice${i}]`);
const graph = [
  `[0:a]aresample=${rate},asplit=${phrases.length}${voiceLabels.join('')}`,
];
const clip = (n) => Math.round(n * rate);
const duck = [];
// Smooth score gain changes on the phrase edges. Each expression is unity
// outside of its window. Put the pickup at the original score's impact.
function attenuation(start, end, level, attack = 0.28, release = 0.40) {
  return `(1-(1-${level})*max(0,min(1,min((t-${start})/${attack},(${end}-t)/${release}))))`;
}
phrases.forEach(([source, target], i) => {
  const end = phrases[i + 1]?.[0] ?? 53.36;
  const count = clip(end) - clip(source);
  const edge = clip(0.008);
  graph.push(`${voiceLabels[i]}atrim=start_sample=${clip(source)}:end_sample=${clip(end)},` +
    `asetpts=PTS-STARTPTS,afade=start_sample=0:nb_samples=${edge},` +
    `afade=t=out:start_sample=${count - edge}:nb_samples=${edge},` +
    `pan=stereo|c0=c0|c1=c0,adelay=${clip(target)}S:all=1${mixedLabels[i]}`);
  if (i === 8) {
    // The score's transient leads this phrase and decays naturally behind it.
    duck.push(attenuation(46.20, 48.60, 0.30, 0.27));
  } else {
    duck.push(attenuation(Math.max(0, target - 0.22), (target + end - source + 0.20).toFixed(5), 0.30));
  }
});
// Additional dip on the run-up to the 46.1-second impact.
duck.push(attenuation(44.78, 46.08, 0.43, 0.32, 0.25));
graph.push(`[1:a]aresample=${rate},volume='0.72*${duck.join('*')}':eval=frame[score]`);
graph.push(`[score]${mixedLabels.join('')}amix=inputs=${phrases.length + 1}:duration=first:normalize=0:dropout_transition=0,`
  + `alimiter=limit=0.84:attack=5:release=45:level=0:latency=1,atrim=end_sample=${clip(duration)}[master]`);

execFileSync(process.env.FFMPEG || 'ffmpeg', [
  '-v', 'error', '-n', '-i', narration, '-i', score,
  '-filter_complex', graph.join(';'), '-map', '[master]', '-c:a', 'aac',
  '-b:a', '256k', '-movflags', '+faststart', output,
], { stdio: 'inherit' });
