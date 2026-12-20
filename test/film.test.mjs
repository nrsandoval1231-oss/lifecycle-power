import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { computePlan } from '../src/plan.js';
import { buildSequence, newJobOut } from '../src/sequence.js';
import { buildDemobilization, demobilizationJobState, filmArrivalState } from '../src/demobilization.js';
import { deploymentTime, filmCapacity, filmCues, filmFlowBeats } from '../src/film-timeline.js';
import { filmPowerRoutes } from '../src/film-power.js';

const base = { mw: 100, unit: 'FT8', n1: true, derate: false, site: 'dc' };
const cues = filmCues();
const scoredCues = filmCues(JSON.parse(readFileSync(new URL('../src/film-v2-cues.json', import.meta.url))));

test('film capacity derives the full-load and outage values from each configured fleet', () => {
  const result = filmCapacity(computePlan(base));
  assert.deepEqual([result.demand, result.fleet, result.installed, result.remaining, result.basis],
    ['100', '5 × 30', '150', '120', 'nominal']);
  const derated = filmCapacity(computePlan({ ...base, mw: 150, n1: false, derate: true }));
  assert.equal(derated.fleet, '7 × 24');
  assert.equal(derated.installed, '168');
  assert.equal(derated.remaining, '144');
  assert.equal(derated.basis, 'site-rated');
  assert.match(derated.reliabilityLine, /Below the 150 MW target/);
  assert.doesNotMatch(derated.reliabilityTitle, /N\+1/);
});

test('the master cue sheet governs the deployment clock, without rewind', () => {
  assert.throws(() => filmCues({ start: 36 }), /start must follow/);
  assert.throws(() => filmCues({ marker: 24 }), /Unknown film cue/);
  const plan = computePlan(base);
  const seq = buildSequence(plan);
  const updated = filmCues({ start: 43.2, energize: 46.2 });
  assert.equal(deploymentTime(updated.start, seq, updated), seq.T.spool[0]);
  assert.equal(deploymentTime(updated.synchronize, seq, updated), seq.T.spool[1]);
  assert.equal(deploymentTime(updated.energize, seq, updated), seq.T.load[0]);
  assert.equal(deploymentTime(updated.powered, seq, updated), seq.T.load[1]);
  let previous = 0;
  for (let frame = 0; frame <= updated.duration * 60; frame++) {
    const now = deploymentTime(frame / 60, seq, updated);
    assert(now >= previous);
    previous = now;
  }
  assert.equal(previous, seq.T.end);
});

test('the customer substation and parallel battery are distinct electrical segments', () => {
  const plan = computePlan(base);
  const paths = filmPowerRoutes(plan);
  assert.deepEqual(paths.delivery.at(-1), [plan.layout.custSub.x - 28, plan.layout.custSub.z]);
  assert.deepEqual(paths.customer[0], [plan.layout.custSub.x + 28, plan.layout.custSub.z]);
  assert.deepEqual(paths.battery[0], [plan.layout.island.switchgear[0].x, plan.layout.island.switchgear[0].z - 17]);
  assert.equal(paths.taps.length, plan.count);
  assert.equal(filmPowerRoutes(computePlan({ ...base, site: 'frac' })).battery.length, 0);
});

test('the scored edit aligns start, energization and grouped electrical highlights', () => {
  const seq = buildSequence(computePlan(base));
  assert.equal(scoredCues.start, 43.25);
  assert.equal(scoredCues.energize, 46.1);
  assert.equal(scoredCues.duration, 92.36);
  assert.equal(deploymentTime(scoredCues.fuel, seq, scoredCues), seq.T.gas[0]);
  assert.equal(deploymentTime(scoredCues.start, seq, scoredCues), seq.T.spool[0]);
  assert.equal(deploymentTime(scoredCues.energize, seq, scoredCues), seq.T.load[0]);
  const distribution = filmFlowBeats(scoredCues, true).find((beat) => beat.start === 59.05);
  assert.deepEqual(distribution.nodes, [3, 4]);
  assert.equal(distribution.end, scoredCues.substation);
  assert.equal(filmFlowBeats(scoredCues, false).at(-2).end, scoredCues.delivery);
  for (const hasSubstation of [true, false]) {
    const beats = filmFlowBeats(scoredCues, hasSubstation);
    assert(beats.every((beat, i) => i === 0 || beat.start === beats[i - 1].end));
    assert.equal(beats.at(-1).end, scoredCues.reliability);
  }
});

const dot = (x, y) => x[0] * y[0] + x[1] * y[1];

function body(pose, length, width, offset, job) {
  const u = [Math.cos(pose.yaw), -Math.sin(pose.yaw)];
  return {
    job, u, v: [-u[1], u[0]], l: length / 2, w: width / 2,
    x: pose.x + u[0] * offset, z: pose.z + u[1] * offset,
  };
}

function intersects(a, b) {
  const d = [b.x - a.x, b.z - a.z];
  return [a.u, a.v, b.u, b.v].every((axis) => {
    const extent = (box) => box.l * Math.abs(dot(box.u, axis)) + box.w * Math.abs(dot(box.v, axis));
    return Math.abs(dot(d, axis)) + 0.05 < extent(a) + extent(b);
  });
}

function assertCoupled(job, pose, t) {
  const kingpin = job.Lt / 2 - 3;
  const x = pose.trailer.x + Math.cos(pose.trailer.yaw) * kingpin;
  const z = pose.trailer.z - Math.sin(pose.trailer.yaw) * kingpin;
  assert(Math.hypot(x - pose.tractor.x, z - pose.tractor.z) < 0.01, `job ${job.k} at ${t}`);
}

for (const config of [base, { ...base, mw: 5, unit: 'NG2.5' }, { ...base, mw: 150, derate: true }]) {
  test(`film clearance, coupling and forward convoy at 60 Hz · ${config.mw} MW ${config.unit}`, () => {
    const cues = scoredCues;
    const plan = computePlan(config);
    const seq = buildSequence(plan);
    const paths = buildDemobilization(seq, plan.layout);
    const prevRoad = new Map();
    const { load, custSub, island } = plan.layout;
    const fixed = [
      body({ x: load.cx, z: load.cz, yaw: 0 }, load.sx, load.sz, 0),
      body({ x: (island.x0 + island.x1) / 2, z: (island.z0 + island.z1) / 2, yaw: 0 },
        island.x1 - island.x0, island.z1 - island.z0, 0),
      ...(custSub ? [body({ ...custSub, yaw: 0 }, custSub.sx, custSub.sz, 0)] : []),
    ];
    for (let frame = 0; frame <= cues.duration * 60; frame++) {
      const t = frame / 60;
      const bodies = [];
      for (const job of seq.jobs) {
        const st = deploymentTime(t, seq, cues);
        const pose = t < cues.unload
          ? filmArrivalState(job, paths.hero, seq, cues, st, t, newJobOut())
          : demobilizationJobState(job, paths, cues, t, newJobOut());
        if (pose.visible) bodies.push(body(pose.trailer, job.Lt, job.spec.width, 0, job.k));
        if (pose.tractor.visible) bodies.push(body(pose.tractor, 17.5, 8.4, 7.25, job.k));
        if (t < cues.setFleet && pose.visible && pose.speed > 0 && pose.gear === 1) {
          assert(pose.tractor.visible);
          assertCoupled(job, pose, t);
        }
        if (t < cues.unload && pose.visible && (pose.raiseStack > 0 || pose.raiseInlet > 0)) {
          assert.equal(pose.gear, 0);
          assert.equal(pose.trailer.x, job.cx);
          assert.equal(pose.trailer.z, job.cz);
        }
        if (t >= cues.convoy && t < cues.clear) {
          assertCoupled(job, pose, t);
          assert.equal(pose.tractor.yaw, 0);
          assert(pose.tractor.x >= (prevRoad.get(job.k) ?? -Infinity));
          prevRoad.set(job.k, pose.tractor.x);
          assert.equal(pose.raiseStack, 0);
          assert.equal(pose.raiseInlet, 0);
        }
        if (t >= cues.clear) assert(!pose.visible && !pose.tractor.visible);
      }
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        assert(a.job === b.job || !intersects(a, b), `rigs ${a.job} and ${b.job} overlap at ${t} s`);
      }
      for (const rig of bodies) {
        assert(fixed.every((obstacle) => !intersects(rig, obstacle)), `rig ${rig.job} crosses fixed infrastructure at ${t} s`);
      }
    }
  });
}

test('rendered copy and relevant application sources use data center terminology', () => {
  const files = ['film.js', 'film-timeline.js', 'film-power.js', 'plan.js', 'ui.js', 'models/skids.js'];
  for (const file of files) {
    assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /data\s+hall/i, file);
  }
});
