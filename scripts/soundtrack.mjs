// Synthesized score for the bridge-power film, cut to the film's timeline marks.
// No samples or third-party audio: every sound is generated here, so the
// result is free to use anywhere.
//   writeSoundtrack('out.wav', duration, marks)
import fs from 'node:fs';

const SR = 48000;

export function writeSoundtrack(file, duration, m) {
  const n = Math.ceil((duration + 0.05) * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const sendL = new Float32Array(n); // reverb send
  const sendR = new Float32Array(n);
  const idx = (t) => Math.max(0, Math.min(n, Math.round(t * SR)));

  // deterministic noise
  let seed = 22222;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

  const put = (i, v, pan = 0, send = 0.25) => {
    const l = v * Math.cos(((pan + 1) * Math.PI) / 4);
    const r = v * Math.sin(((pan + 1) * Math.PI) / 4);
    L[i] += l;
    R[i] += r;
    sendL[i] += l * send;
    sendR[i] += r * send;
  };

  // ---- instruments -----------------------------------------------------
  // warm pad: a few soft harmonics per voice, two detuned copies, slow attack
  function pad(t0, t1, freqs, amp, att = 1.5, rel = 2.0, bright = 0.5) {
    const a = idx(t0);
    const b = idx(t1 + rel);
    freqs.forEach((f, vi) => {
      const pan = (vi / Math.max(1, freqs.length - 1)) * 1.2 - 0.6;
      for (const det of [-0.0035, 0.0035]) {
        const ff = f * (1 + det);
        let ph = rnd() * 7;
        for (let i = a; i < b; i++) {
          const t = i / SR;
          const env = Math.min(1, (t - t0) / att) * (t > t1 ? Math.max(0, 1 - (t - t1) / rel) : 1);
          ph += (2 * Math.PI * ff) / SR;
          const s = Math.sin(ph) + bright * 0.5 * Math.sin(2 * ph) + bright * 0.28 * Math.sin(3 * ph) + bright * 0.12 * Math.sin(5 * ph);
          const lfo = 0.85 + 0.15 * Math.sin(t * 0.9 + vi);
          put(i, s * env * env * amp * lfo * 0.5, pan * (det > 0 ? 1 : -1), 0.5);
        }
      }
    });
  }
  function kick(t, amp = 1, f0 = 130, f1 = 42, dec = 0.32) {
    const a = idx(t);
    const b = Math.min(n, a + Math.round(dec * 3 * SR));
    let ph = 0;
    for (let i = a; i < b; i++) {
      const u = (i - a) / SR;
      const f = f1 + (f0 - f1) * Math.exp(-u / 0.035);
      ph += (2 * Math.PI * f) / SR;
      put(i, Math.sin(ph) * Math.exp(-u / dec) * amp * 0.9, 0, 0.05);
    }
  }
  function hat(t, amp = 0.12, dec = 0.035, pan = 0.25) {
    const a = idx(t);
    const b = Math.min(n, a + Math.round(dec * 6 * SR));
    let prev = 0;
    for (let i = a; i < b; i++) {
      const u = (i - a) / SR;
      const w = rnd();
      const hp = w - prev; // crude high-pass
      prev = w;
      put(i, hp * Math.exp(-u / dec) * amp, pan, 0.2);
    }
  }
  function bass(t, f, len, amp = 0.35) {
    const a = idx(t);
    const b = idx(t + len);
    let ph = 0;
    for (let i = a; i < b; i++) {
      const u = (i - a) / SR;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.min(1, u / 0.006) * Math.exp(-u / (len * 0.6));
      put(i, (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) * env * amp, 0, 0.03);
    }
  }
  function pluck(t, f, amp = 0.22, dec = 0.9, pan = 0) {
    const a = idx(t);
    const b = Math.min(n, a + Math.round(dec * 5 * SR));
    let ph = 0;
    for (let i = a; i < b; i++) {
      const u = (i - a) / SR;
      ph += (2 * Math.PI * f) / SR;
      const s = Math.sin(ph) + 0.35 * Math.exp(-u / 0.15) * Math.sin(2 * ph) + 0.12 * Math.exp(-u / 0.08) * Math.sin(3 * ph);
      put(i, s * Math.min(1, u / 0.003) * Math.exp(-u / dec) * amp, pan, 0.55);
    }
  }
  function riser(t0, t1, amp = 0.25) {
    const a = idx(t0);
    const b = idx(t1);
    let lp = 0;
    let ph = 0;
    for (let i = a; i < b; i++) {
      const u = (i / SR - t0) / (t1 - t0);
      const k = 0.02 + 0.5 * u * u; // opening filter
      lp += k * (rnd() - lp);
      ph += (2 * Math.PI * (180 + 700 * u * u)) / SR;
      const env = Math.pow(u, 2.2) * amp;
      put(i, (lp * 0.9 + 0.15 * Math.sin(ph)) * env, Math.sin(u * 9) * 0.4, 0.6);
    }
  }
  function hit(t, amp = 1) {
    kick(t, 1.2 * amp, 160, 36, 0.55);
    const a = idx(t);
    const b = Math.min(n, a + Math.round(3.5 * SR));
    let lp = 0;
    let ph = 0;
    for (let i = a; i < b; i++) {
      const u = (i - a) / SR;
      lp += 0.08 * (rnd() - lp);
      ph += (2 * Math.PI * 41) / SR;
      put(i, (lp * 1.6 * Math.exp(-u / 0.45) + 0.55 * Math.sin(ph) * Math.exp(-u / 1.6)) * amp, 0, 0.7);
    }
  }
  function tick(t, amp = 0.15) {
    pluck(t, 1760, amp, 0.05, 0.3);
  }

  // ---- score ------------------------------------------------------------
  const N = (s) => 440 * Math.pow(2, (s - 69) / 12); // midi -> Hz
  const Dm = [50, 53, 57, 62].map(N);
  const Bb = [46, 50, 53, 58].map(N);
  const F = [41, 53, 57, 60].map(N);
  const C = [48, 52, 55, 60].map(N);
  const Dmaj = [50, 54, 57, 62, 66].map(N);
  const G = [43, 55, 59, 62].map(N);
  const { tB, tC, tD, tE, tF, tG, tH, powered, gridOn } = m;

  // A: the problem. Low pad, a slow heartbeat.
  pad(0, tB + 1, Dm, 0.09, 2.5, 2, 0.3);
  for (let t = 0.6; t < tB + 0.2; t += 1.1) {
    kick(t, 0.45, 90, 38, 0.22);
    kick(t + 0.26, 0.25, 90, 38, 0.18);
  }
  // B: the power gap. Tension pulse, ticks on each bar.
  pad(tB, tC - 0.3, Bb, 0.09, 1.5, 1.2, 0.35);
  for (let t = tB; t < tC - 0.4; t += 0.25) hat(t, 0.05 + 0.05 * ((t - tB) / (tC - tB)), 0.03);
  for (let t = tB; t < tC - 0.4; t += 1.0) bass(t, N(38), 0.5, 0.25);
  [0.4, 1.7, 2.0, 4.0, 4.6].forEach((d) => tick(tB + d, 0.12));
  riser(tC - 2.6, tC, 0.3);
  // C: the answer.
  hit(tC, 0.9);
  pad(tC, tD - 0.2, F, 0.12, 0.25, 1.5, 0.7);
  [69, 72, 76, 81].forEach((s, i) => pluck(tC + 0.4 + i * 0.32, N(s), 0.13, 1.2, (i % 2 ? 0.3 : -0.3)));

  // D: deployment, 120 bpm drive, building to power.
  const beat = 0.5;
  const prog = [Dm, Bb, F, C];
  const roots = [38, 34, 41, 36];
  const driveEnd = powered;
  for (let k = 0, t = tD; t < driveEnd - 0.01; k++, t += 4 * beat * 2) {
    const ci = k % 4;
    const t1 = Math.min(t + 4 * beat * 2, driveEnd);
    pad(t, t1, prog[ci], 0.075 + 0.03 * Math.min(1, (t - tD) / 20), 0.4, 0.6, 0.55);
    for (let s = t; s < t1 - 0.01; s += beat / 2) bass(s, N(roots[ci]), beat * 0.45, 0.22);
  }
  for (let t = tD, b = 0; t < driveEnd - 0.01; t += beat, b++) {
    const build = Math.min(1, (t - tD) / 16);
    kick(t, 0.55 + 0.25 * build);
    if (t - tD > 4) hat(t + beat / 2, 0.08 + 0.06 * build, 0.04, 0.25);
    if (t - tD > 12) hat(t + beat / 4, 0.04 * build, 0.02, -0.3), hat(t + (3 * beat) / 4, 0.04 * build, 0.02, -0.3);
    if (b % 4 === 3 && t - tD > 8) pluck(t + beat / 2, N([74, 77, 81, 79][(b >> 2) % 4]), 0.08, 0.5, 0.4);
  }
  riser(powered - 3, powered, 0.38);
  // power on
  hit(powered, 1.1);
  pad(powered, tF, Dmaj, 0.13, 0.3, 2.5, 0.75);
  // E: how it works. Half-time pulse and a chime on each step of the chain.
  for (let t = tE; t < tF - 0.5; t += 1.0) kick(t, 0.35, 110, 40, 0.25);
  for (let t = tE + 0.5; t < tF - 0.5; t += 1.0) hat(t, 0.06, 0.04);
  const scale = [62, 64, 66, 69, 71, 74, 76, 78];
  for (let k = 0; tE + 2.2 + k * 1.75 < tF - 1; k++) pluck(tE + 2.2 + k * 1.75, N(scale[k % scale.length] + 12), 0.14, 1.1, k % 2 ? 0.35 : -0.35);
  // F: reliability
  pad(tF, tG + 0.5, G, 0.1, 1.0, 1.5, 0.5);
  pluck(tF + 0.3, N(79), 0.1, 1.4, -0.3);
  pluck(tF + 1.3, N(83), 0.1, 1.4, 0.3);
  // G: the grid arrives, the bridge rolls on.
  pad(tG, gridOn, Bb, 0.09, 1.0, 1.0, 0.4);
  riser(gridOn - 3.6, gridOn, 0.28);
  hit(gridOn, 0.7);
  pad(gridOn, tH, [43, 50, 55, 59, 62].map(N), 0.11, 0.4, 1.5, 0.6);
  for (let t = gridOn + 1; t < tH - 0.5; t += 1.0) kick(t, 0.28, 100, 40, 0.22);
  // H: end card
  hit(tH, 0.8);
  pad(tH, duration - 1.5, [38, 50, 57, 62, 66, 69].map(N), 0.14, 0.3, 2.5, 0.65);
  [74, 78, 81, 86].forEach((s, i) => pluck(tH + 0.5 + i * 0.4, N(s), 0.1, 1.8, i % 2 ? 0.3 : -0.3));

  // ---- reverb (Schroeder: 4 combs + 2 all-passes per side) -------------
  function reverb(x, combs, aps, fb = 0.8, damp = 0.35) {
    const y = new Float32Array(n);
    for (const d of combs) {
      const buf = new Float32Array(d);
      let p = 0;
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const o = buf[p];
        lp = o * (1 - damp) + lp * damp;
        buf[p] = x[i] + lp * fb;
        y[i] += o * 0.25;
        p = (p + 1) % d;
      }
    }
    for (const d of aps) {
      const buf = new Float32Array(d);
      let p = 0;
      for (let i = 0; i < n; i++) {
        const bo = buf[p];
        const v = y[i] + bo * 0.5;
        buf[p] = v;
        y[i] = bo - v * 0.5;
        p = (p + 1) % d;
      }
    }
    return y;
  }
  const s = SR / 44100;
  const rl = reverb(sendL, [1557, 1617, 1491, 1422].map((d) => Math.round(d * s * 1.6)), [225, 556].map((d) => Math.round(d * s)));
  const rr = reverb(sendR, [1277, 1356, 1188, 1116].map((d) => Math.round(d * s * 1.6)), [341, 441].map((d) => Math.round(d * s)));

  // ---- master: mix, soft clip, normalize, fades ---------------------------
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh((L[i] + rl[i] * 0.55) * 0.9);
    R[i] = Math.tanh((R[i] + rr[i] * 0.55) * 0.9);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = 0.89 / peak; // about -1 dBFS
  const fadeIn = 0.3 * SR;
  const fadeOut = 1.6 * SR;
  const buf = Buffer.alloc(44 + n * 4);
  for (let i = 0; i < n; i++) {
    const f = Math.min(1, i / fadeIn, (n - i) / fadeOut);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g * f)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g * f)) * 32767), 46 + i * 4);
  }
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  fs.writeFileSync(file, buf);
}

// CLI: node scripts/soundtrack.mjs out.wav marks.json
if (import.meta.url === `file://${process.argv[1]}`) {
  const m = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  writeSoundtrack(process.argv[2], m.duration, m);
}
