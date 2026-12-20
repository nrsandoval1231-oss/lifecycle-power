// Deploy timeline: haul rails for every trailer, the schedule of every event,
// and pure functions of time t so the scrubber can jump anywhere.
import { RULES } from './plan.js';

export const ease = {
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  outQuad: (x) => 1 - (1 - x) * (1 - x),
  in: (x) => x * x,
  smooth: (x) => x * x * (3 - 2 * x),
};
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const prog = (t, a, b) => clamp01((t - a) / (b - a));

// Polyline rail with arc-length lookup (extrapolates linearly past the ends).
export class Rail {
  constructor() {
    this.x = [];
    this.z = [];
    this.s = [];
  }
  add(x, z) {
    const n = this.x.length;
    if (n) {
      const d = Math.hypot(x - this.x[n - 1], z - this.z[n - 1]);
      if (d < 1e-6) return this;
      this.s.push(this.s[n - 1] + d);
    } else this.s.push(0);
    this.x.push(x);
    this.z.push(z);
    return this;
  }
  arc(cx, cz, r, fx, fz, a0, a1, steps = 18) {
    // point = (cx + r*fx(a), cz + r*fz(a))
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      this.add(cx + r * fx(a), cz + r * fz(a));
    }
    return this;
  }
  get length() {
    return this.s[this.s.length - 1];
  }
  at(s, out) {
    const S = this.s;
    const n = S.length;
    let i;
    if (s <= 0) i = 0;
    else if (s >= S[n - 1]) i = n - 2;
    else {
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (S[m] <= s) lo = m;
        else hi = m;
      }
      i = lo;
    }
    const seg = S[i + 1] - S[i] || 1;
    const u = (s - S[i]) / seg;
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * u;
    out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * u;
    return out;
  }
  reversedFrom(sStart) {
    // New rail tracing this one backwards from sStart to 0.
    const r = new Rail();
    const p = { x: 0, z: 0 };
    this.at(sStart, p);
    r.add(p.x, p.z);
    for (let i = this.s.length - 1; i >= 0; i--) if (this.s[i] < sStart) r.add(this.x[i], this.z[i]);
    return r;
  }
}

const D_A = 3.3; // drive in along the road
const D_B = 2.7; // back into the slot
const D_GEAR = 0.5;
const D_C = 4.6; // tractor drives out
const PAL = ['#f4f4f1', '#c8322b', '#2f5f9e', '#f4f4f1', '#1f1f22', '#d9a32a', '#f4f4f1', '#5a6d4a'];

export function buildSequence(plan) {
  const L = plan.layout;
  const specs = L.trailers;
  const rail = RULES.tractorRail;
  const roadZ = L.roadZ;
  const off = RULES.laneLineOffset;

  // ---- order: lanes round-robin (far lane first), deepest rows first ------
  const queues = new Map();
  for (const s of L.slots) {
    if (!queues.has(s.pair)) queues.set(s.pair, []);
    queues.get(s.pair).push(s);
  }
  const pairs = [...queues.keys()].sort((a, b) => b - a);
  for (const p of pairs) queues.get(p).sort((a, b) => b.row - a.row || a.col - b.col);
  const unitOrder = [];
  let any = true;
  while (any) {
    any = false;
    for (const p of pairs) {
      const q = queues.get(p);
      if (q.length) {
        unitOrder.push(q.shift());
        any = true;
      }
    }
  }

  // main trailers first, then auxiliary trailers in a second pass
  const jobOrder = [];
  specs.forEach((spec, ti) => unitOrder.forEach((slot) => jobOrder.push({ slot, ti })));

  const nLanes = Math.max(1, pairs.length);
  const nJobs = jobOrder.length;
  const window = 10.5;
  const stagger = nJobs > 1 ? Math.min(Math.max(0.3, 2.6 / nLanes), window / (nJobs - 1), 1.6) : 0;
  const t0 = 2.0;

  const jobs = jobOrder.map(({ slot, ti }, k) => {
    const spec = specs[ti];
    const side = slot.side;
    const Lt = spec.length;
    const Lk = Lt - 3;
    // world-ish (site) final trailer centre
    const cx = slot.x + side * spec.x;
    const cz = slot.z + side * spec.z;
    const xl = slot.laneX + side * off; // haul line in the lane
    const xo = slot.laneX - side * off; // tractor return line
    const R = Math.abs(xl - (cx + side * (Lt / 2 - 3)));
    const Rt = 32;
    const pass = roadZ + 6; // through line: rigs bound for farther lanes
    const stop = roadZ - 6; // pad-side line where a rig stops to back in

    // P_B: one continuous reverse (rear leads): back off the road into the
    // lane, down the lane, then swing into the slot.
    const B = new Rail();
    B.add(xl + Rt + 18, stop);
    B.add(xl + Rt, stop);
    B.arc(xl + Rt, stop - Rt, Rt, (a) => -Math.sin(a), (a) => Math.cos(a), 0, Math.PI / 2, 14);
    B.add(xl, cz + R);
    B.arc(xl - side * R, cz + R, R, (a) => side * Math.cos(a), (a) => -Math.sin(a), 0, Math.PI / 2, 20);
    B.add(cx - side * (Lt / 2), cz);

    // P_A: along the road on the through line, then ease over to the
    // pad-side line just past the lane mouth (front leads)
    const A = new Rail();
    const stopX = xl + Rt + 18 + Lk + rail;
    A.add(stopX - 1100, pass);
    A.add(xl + Rt - 40, pass);
    A.add(xl + Rt + 12, stop);
    A.add(stopX, stop);

    // P_C: the empty tractor pulls out, runs east along the front drive and
    // leaves on the road beyond the site, clear of incoming rigs.
    const sEnd = B.length;
    const Cr = B.reversedFrom(sEnd - Lk);
    const C = new Rail();
    for (let i = 0; i < Cr.x.length; i++) {
      if (Cr.z[i] > cz + R + 0.5) break;
      C.add(Cr.x[i], Cr.z[i]);
    }
    const Rr = 22;
    const zs = Math.max(cz + R + 10, 12);
    C.add(xo, zs);
    C.arc(xo + Rr, zs, Rr, (a) => -Math.cos(a), (a) => Math.sin(a), 0, Math.PI / 2, 10);
    const zd = zs + Rr;
    const xE = L.sitePad.x1 - 70;
    const R2 = 24;
    C.add(xE, zd);
    C.arc(xE, zd + R2, R2, (a) => Math.sin(a), (a) => -Math.cos(a), 0, Math.PI / 2, 10);
    const R3 = 20;
    C.add(xE + R2, pass - R3);
    C.arc(xE + R2 + R3, pass - R3, R3, (a) => -Math.cos(a), (a) => Math.sin(a), 0, Math.PI / 2, 10);
    C.add(xE + R2 + R3 + 1600, pass);
    const Cfinal = C;

    return {
      k,
      unit: slot.index,
      ti,
      spec,
      slot,
      Lt,
      Lk,
      cx,
      cz,
      yaw: slot.yaw,
      A,
      B,
      C: Cfinal,
      sEnd,
      t0: t0 + k * stagger,
      color: PAL[(k * 5 + slot.index) % PAL.length],
    };
  });

  let lastPlaced = 0;
  for (const j of jobs) {
    j.tPlaced = j.t0 + D_A + D_B; // trailer in final position
    j.tGear = j.tPlaced + D_GEAR;
    lastPlaced = Math.max(lastPlaced, j.tGear + (j.ti === 0 ? 1.4 : 0));
  }
  const H = Math.max(lastPlaced, 11.5);
  const T = {
    haul0: t0,
    H,
    skids: [H - 3.0, H + 0.2],
    gasBuild: [H - 3.0, H + 0.6],
    trench: [H + 0.3, H + 3.8],
    gas: [H + 3.0, H + 5.8],
    spool: [H + 5.4, H + 8.4],
    load: [H + 8.4, H + 9.8],
    end: H + 13.2,
  };

  // per-unit times
  const unitT = L.slots.map(() => ({ placed: 0, raise: 0, spool: 0 }));
  for (const j of jobs) {
    const u = unitT[j.unit];
    u.placed = Math.max(u.placed, j.tGear);
    if (j.ti === 0) u.raise = j.tGear;
  }
  // stagger spool-up across units
  const order = [...L.slots].sort((a, b) => a.index - b.index);
  order.forEach((s, i) => {
    unitT[s.index].spool = T.spool[0] + (order.length > 1 ? (i / (order.length - 1)) * 1.6 : 0);
  });

  // skids land one after another
  const skids = [];
  const isl = L.island;
  isl.transformers.forEach((p) => skids.push({ type: 'transformer', x: p.x, z: p.z }));
  isl.switchgear.forEach((p) => skids.push({ type: 'switchgear', x: p.x, z: p.z }));
  skids.push({ type: 'gasSkid', x: L.gas.skid.x, z: L.gas.skid.z });
  skids.push({ type: 'control', x: L.bop.control.x, z: L.bop.control.z });
  skids.push({ type: 'blackstart', x: L.bop.blackstart.x, z: L.bop.blackstart.z });
  L.bop.bess.forEach((p) => skids.push({ type: 'bess', x: p.x, z: p.z }));
  if (L.custSub) skids.push({ type: 'custSub', x: L.custSub.x, z: L.custSub.z });
  const sk = T.skids;
  skids.forEach((s, i) => {
    s.t0 = sk[0] + (skids.length > 1 ? (i / (skids.length - 1)) * (sk[1] - sk[0] - 1.1) : 0);
    s.t1 = s.t0 + 1.1;
  });

  return { jobs, T, unitT, skids, stagger };
}

const _p = { x: 0, z: 0 };
const _q = { x: 0, z: 0 };
const _r = { x: 0, z: 0 };

function poseFrom(rear, king, out, len) {
  let dx = king.x - rear.x;
  let dz = king.z - rear.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  out.x = rear.x + (dx * len) / 2;
  out.z = rear.z + (dz * len) / 2;
  out.yaw = Math.atan2(-dz, dx);
  out.dx = dx;
  out.dz = dz;
}

// Evaluates one haul job at time t.
// out = { visible, trailer:{x,z,yaw}, tractor:{visible,x,z,yaw}, gear, speed, trail:{x,z}, raise }
export function jobState(job, t, out) {
  const rail = RULES.tractorRail;
  const tau = t - job.t0;
  out.speed = 0;
  out.raiseInlet = 0;
  out.raiseStack = 0;
  if (tau < 0) {
    out.visible = false;
    out.tractor.visible = false;
    return out;
  }
  out.visible = true;
  const tr = out.trailer;
  const tc = out.tractor;
  const Lk = job.Lk;
  if (tau < D_A) {
    const A = job.A;
    const s0 = Lk + rail;
    const u = tau / D_A;
    const s = s0 + (A.length - s0) * ease.outQuad(u);
    out.speed = ((A.length - s0) * 2 * (1 - u)) / D_A;
    A.at(s - Lk - rail, _p);
    A.at(s - rail, _q);
    A.at(s, _r);
    poseFrom(_p, _q, tr, job.Lt);
    out.trail.x = _p.x;
    out.trail.z = _p.z;
    out.trail.dx = -tr.dx;
    out.trail.dz = -tr.dz;
    out.gear = 1;
    tc.visible = true;
  } else if (tau < D_A + D_B) {
    const B = job.B;
    const s0 = 0;
    const u = (tau - D_A) / D_B;
    const s = s0 + (job.sEnd - s0) * ease.inOut(u);
    out.speed = ((job.sEnd - s0) / D_B) * 1.5 * Math.sin(Math.PI * u) * 0.5;
    B.at(s, _p);
    B.at(s - Lk, _q);
    B.at(s - Lk - rail, _r);
    poseFrom(_p, _q, tr, job.Lt);
    out.trail.x = _r.x;
    out.trail.z = _r.z;
    out.trail.dx = tr.dx;
    out.trail.dz = tr.dz;
    out.gear = 1;
    tc.visible = true;
  } else {
    tr.x = job.cx;
    tr.z = job.cz;
    tr.yaw = job.yaw;
    const g = (tau - D_A - D_B) / D_GEAR;
    out.gear = 1 - ease.inOut(clamp01(g));
    const tExit = tau - D_A - D_B - D_GEAR - 0.05;
    const C = job.C;
    if (tExit < 0) {
      job.B.at(job.sEnd - Lk, _q);
      job.B.at(job.sEnd - Lk - rail, _r);
    } else if (tExit < D_C) {
      const u = tExit / D_C;
      const s = rail + (C.length - rail) * ease.in(u);
      out.speed = ((C.length - rail) * 2 * u) / D_C;
      C.at(s - rail, _q);
      C.at(s, _r);
      out.trail.x = _q.x;
      out.trail.z = _q.z;
    } else {
      tc.visible = false;
    }
    if (tExit < D_C) {
      tc.visible = true;
      let dx = _r.x - _q.x;
      let dz = _r.z - _q.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      tc.x = _q.x;
      tc.z = _q.z;
      tc.yaw = Math.atan2(-dz, dx);
      out.trail.dx = -dx;
      out.trail.dz = -dz;
    }
    const tr0 = tau - D_A - D_B - D_GEAR;
    out.raiseInlet = ease.inOut(clamp01(tr0 / 0.9));
    out.raiseStack = ease.inOut(clamp01((tr0 - 0.4) / 1.0));
    return out;
  }
  // tractor while hauling: fifth wheel at kingpin, nose at _r
  let dx = _r.x - _q.x;
  let dz = _r.z - _q.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  tc.x = _q.x;
  tc.z = _q.z;
  tc.yaw = Math.atan2(-dz, dx);
  return out;
}

export function newJobOut() {
  return { visible: false, trailer: { x: 0, z: 0, yaw: 0, dx: 1, dz: 0 }, tractor: { visible: false, x: 0, z: 0, yaw: 0 }, gear: 1, speed: 0, trail: { x: 0, z: 0, dx: 0, dz: 0 }, raiseInlet: 0, raiseStack: 0 };
}

// Time-to-power clock: maps sequence time to estimated real hours.
export function clockHours(seq, plan, t) {
  const a = seq.T.haul0;
  const b = seq.T.load[1];
  return plan.hours * ease.smooth(prog(t, a, b));
}

export function phaseLabel(seq, t) {
  const T = seq.T;
  if (t <= 0.01) return 'Ready to deploy';
  if (t < T.haul0) return 'Mobilizing crews';
  if (t < T.skids[0]) return 'Hauling and setting units';
  if (t < T.trench[0]) return 'Landing switchgear and transformers';
  if (t < T.gas[0]) return 'Trenching cable to the load';
  if (t < T.spool[0]) return 'Gas in';
  if (t < T.load[0]) return 'Spooling up turbines';
  if (t < T.load[1]) return 'Energizing the load';
  return 'Load powered';
}
