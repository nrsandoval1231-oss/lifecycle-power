import { ease, jobState, prog } from './sequence.js';
import { RULES } from './plan.js';

// The film uses a representative arrival and coupling close-up, with a cut
// to the full fleet at each change of coverage. Interactive deployment
// continues to use all of its existing transport jobs.
export function filmArrivalState(job, hero, seq, cue, st, t, out) {
  if (t >= cue.setFleet) {
    jobState(job, Math.max(st, job.tGear + 0.06), out);
    out.tractor.visible = false;
    out.speed = 0;
    return out;
  }
  if (job !== hero) return hide(out);
  const arrival = st * (hero.tGear + 4) / (seq.T.skids[0] - 0.5);
  jobState(job, arrival, out);
  if (out.visible && arrival < hero.tPlaced) {
    lockTrailer(job, out);
  }
  return out;
}

export function buildDemobilization(seq, layout) {
  const hero = seq.jobs[0];
  const outbound = hero.B.reversedFrom(hero.sEnd);
  const park = hero.Lk;
  const rigs = [...seq.jobs].reverse();
  const distance = new Map();
  let gap = 0;
  for (const job of rigs) {
    distance.set(job.k, gap);
    gap += job.Lt + RULES.tractorRail + 40;
  }
  return { hero, outbound, park, distance, roadZ: layout.roadZ - 6, east: layout.sitePad.x1 };
}

const hitch = { x: 0, z: 0 };
const front = { x: 0, z: 0 };

function hide(out) {
  out.visible = false;
  out.tractor.visible = false;
  out.speed = 0;
  return out;
}

function lockTrailer(job, out) {
  const tr = out.trailer;
  const tc = out.tractor;
  tr.dx = Math.cos(tr.yaw);
  tr.dz = -Math.sin(tr.yaw);
  tr.x = tc.x - tr.dx * (job.Lt / 2 - 3);
  tr.z = tc.z - tr.dz * (job.Lt / 2 - 3);
}

export function demobilizationJobState(job, paths, cue, time, out) {
  if (time >= cue.clear) return hide(out);
  out.visible = true;
  out.speed = 0;
  const tr = out.trailer;
  const tc = out.tractor;
  const folded = ease.smooth(prog(time, cue.disconnect, cue.prepare));
  out.raiseStack = 1 - folded;
  out.raiseInlet = 1 - folded;
  out.gear = 0;
  tc.visible = false;
  tr.x = job.cx;
  tr.z = job.cz;
  tr.yaw = job.yaw;
  if (time < cue.prepare) return out;

  if (time >= cue.convoy) {
    // A separate shot compresses the unseen departures. Every rig on the
    // road has a coupled tractor and moves in the forward direction.
    tc.visible = true;
    tc.x = paths.east + 160 + 55 * (time - cue.convoy) - paths.distance.get(job.k);
    tc.z = paths.roadZ;
    tc.yaw = tr.yaw = 0;
    out.gear = 1;
    lockTrailer(job, out);
    return out;
  }

  if (job !== paths.hero) return hide(out);
  const { outbound, park } = paths;
  const settle = cue.prepare + (cue.convoy - cue.prepare) * 0.64;
  const engage = cue.prepare + (cue.convoy - cue.prepare) * 0.75;
  const motion = time < settle
    ? 28 * (1 - ease.inOut(prog(time, cue.prepare, settle)))
    : 18 * ease.in(prog(time, engage, cue.convoy));
  outbound.at(park + motion, hitch);
  outbound.at(park + motion + RULES.tractorRail, front);
  tc.visible = true;
  tc.x = hitch.x;
  tc.z = hitch.z;
  tc.yaw = Math.atan2(hitch.z - front.z, front.x - hitch.x);
  out.gear = ease.inOut(prog(time, settle, engage));
  if (time >= engage) {
    const rear = outbound.at(motion, out.trail);
    tr.yaw = Math.atan2(rear.z - hitch.z, hitch.x - rear.x);
    out.gear = 1;
    lockTrailer(job, out);
  }
  return out;
}
